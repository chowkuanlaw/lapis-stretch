'use strict';
// Click-through tests: start the real Lapis app (Electron, from this folder) and use it the way
// a person would. They catch what the unit tests can't, such as the 1.6.0-1.11.3 welcome screen
// bug where every choice looked fine but did nothing when clicked.
//
// Run: npm run test:e2e   (Linux needs a display; CI uses xvfb-run)
// Each test gets its own empty settings folder (XDG_CONFIG_HOME), so nothing touches a real install.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const wait = ms => new Promise(r => setTimeout(r, ms));

// Playwright 1.66 turns on Chromium's software 3D in every app it starts, which no real PC without 3D graphics has,
// so tests that don't ask for 3D switch it off.
const NO_3D = ['--disable-software-rasterizer'];
async function launch(state, extraEnv, extraArgs) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'lapis-e2e-'));
  const dir = path.join(home, 'Lapis');
  fs.mkdirSync(dir, { recursive: true });
  if (state) fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state));
  const env = Object.assign({}, process.env, { XDG_CONFIG_HOME: home }, extraEnv || {});
  delete env.NODE_OPTIONS; // Electron refuses some Node options (e.g. --use-openssl-ca)
  const app = await electron.launch({ args: [ROOT, '--no-sandbox', ...(extraArgs || NO_3D)], env, timeout: 60000 });
  const errors = [];
  const watch = page => {
    page.on('pageerror', e => errors.push(String(e && e.message || e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  };
  app.windows().forEach(watch);
  app.on('window', watch);
  const view = async name => {
    for (let i = 0; i < 100; i++) {
      const w = app.windows().find(p => p.url().includes('view=' + name));
      if (w) { await w.waitForLoadState('domcontentloaded'); return w; }
      await wait(150);
    }
    throw new Error('no ' + name + ' window');
  };
  // The app writes state.json 0.3 s after the last change. With `until`, wait (up to 6 s) for the file to show the
  // change, so a slow test machine can't read it too early; without, read it once after a short wait.
  const read = () => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')); } catch (e) { return null; } };
  const saved = async until => {
    await wait(until ? 300 : 900);
    let s = read();
    for (let t = 0; until && !(s && until(s)) && t < 6000; t += 150) { await wait(150); s = read(); }
    return s;
  };
  const close = async () => { await app.close().catch(() => {}); fs.rmSync(home, { recursive: true, force: true }); };
  return { app, view, saved, errors, close };
}

// Working hours off, so reminders behave the same whatever time of day the test runs.
const settled = { onboarded: true, firstRun: false, workOn: false, seenVersion: require('../../package.json').version };

test('welcome screen: every choice can be clicked and is saved', async () => {
  const L = await launch(null); // a brand-new user
  try {
    const w = await L.view('main');
    const ob = w.locator('#onboard');
    await ob.waitFor({ state: 'visible' });

    await ob.locator('[data-set="lang"][data-sval="ms"]').click();
    await assert.doesNotReject(w.locator('#obTitle0', { hasText: 'Hai' }).waitFor({ timeout: 3000 }), 'language switches to Malay');
    await ob.locator('[data-set="lang"][data-sval="en"]').click();

    await w.locator('#obNext').click();
    const tile = ob.locator('.ktile:visible').nth(1);
    const kid = await tile.getAttribute('data-kid');
    await tile.click();
    await assert.doesNotReject(ob.locator(`.ktile[data-kid="${kid}"][aria-pressed="true"]`).waitFor({ timeout: 3000 }), 'kuih can be picked');

    await w.locator('#obNext').click();
    await ob.locator('[data-set="interval"][data-val="45"]').click();
    await w.locator('#obNext').click();
    await ob.locator('select[data-set="workStart"]').selectOption('480');
    await ob.locator('.switch[data-set="lunchOn"]').click();
    await w.locator('#obNext').click();
    await w.locator('#obNext').click();
    await ob.waitFor({ state: 'hidden' });

    const s = await L.saved();
    assert.equal(s.onboarded, true);
    assert.equal(s.kuih, kid);
    assert.equal(s.interval, 45);
    assert.equal(s.workStart, 480);
    assert.equal(s.lunchOn, false);
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('every page opens, and Settings changes are saved', async () => {
  const L = await launch(settled);
  try {
    const w = await L.view('main');
    for (const page of ['progress', 'stretches', 'kuih', 'settings', 'today']) {
      await w.locator(`.nav-item[data-page="${page}"]`).click();
      await assert.doesNotReject(w.locator(`.nav-item[data-page="${page}"][aria-current="page"]`).waitFor({ timeout: 3000 }), page + ' opens');
    }
    await w.locator('.nav-item[data-page="settings"]').click();
    const health = w.locator('[data-stab="health"]');
    if (await health.count()) await health.click();
    await w.locator('button[data-step="goal"][data-d="1"]').click();
    assert.equal((await L.saved(s => s.goal === 9)).goal, 9, 'daily goal + works');
    // 1.14.0: without 3D graphics (as here) the 3D library is never loaded
    assert.equal(await w.evaluate(() => typeof window.THREE), 'undefined', 'three.js not loaded without 3D');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

// 1.14.0: the 3D kuih. Test machines have no graphics card, so Chromium's software renderer stands in for one.
// (Without it, as in the other tests, the app keeps the flat drawings: that fallback is covered everywhere else.)
// --use-angle=swiftshader makes it the main renderer. When Chromium only falls back to it, the app turns it down (next test).
const SOFT_3D = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
test('3D kuih: a PC that can only draw 3D slowly, in software, keeps the flat drawings', async () => {
  // Chromium's fallback when there is no usable graphics card. Windows PCs get one by default (WARP); this is the Linux one.
  const L = await launch(settled, null, ['--enable-unsafe-swiftshader']);
  try {
    const w = await L.view('main');
    await w.locator('#heroMascot svg.lapis').waitFor({ timeout: 5000 });
    assert.equal(await w.evaluate(() => !!document.createElement('canvas').getContext('webgl2')), true, 'software 3D is there to be turned down');
    await wait(1500);   // time enough for the 3D library to load, if it were going to
    assert.equal(await w.evaluate(() => window.lapis3d.ok()), false, '3D is off');
    assert.equal(await w.evaluate(() => typeof window.THREE), 'undefined', 'three.js not loaded');
    assert.equal(await w.locator('svg.k3d').count(), 0, 'every kuih is flat');
    await w.locator('.nav-item[data-page="settings"]').click();
    await w.locator('[data-stab="display"]').click();
    await w.locator('#page-settings .switch[data-set="widget"]').waitFor({ timeout: 3000 });
    assert.equal(await w.locator('.switch[data-set="kuih3d"]').count(), 0, 'no 3D kuih switch in Settings');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('3D kuih: drawn on every page, and Classic 2D in Settings switches them back', async () => {
  const L = await launch(settled, null, SOFT_3D);
  try {
    const w = await L.view('main');
    await assert.doesNotReject(w.locator('#heroMascot svg.k3on').waitFor({ timeout: 15000 }), 'the kuih on Today turns 3D');
    await w.locator('.nav-item[data-page="kuih"]').click();
    await assert.doesNotReject(w.locator('#kuihBig svg.k3on').waitFor({ timeout: 15000 }), 'the big kuih on Your kuih turns 3D');
    const pop = await L.view('popup');
    await w.locator('.nav-item[data-page="today"]').click();
    await w.locator('[data-act="now"]').first().click();
    await assert.doesNotReject(pop.locator('#card .tile svg.k3on').waitFor({ timeout: 15000 }), 'the reminder card kuih turns 3D');
    await w.locator('.nav-item[data-page="settings"]').click();
    await w.locator('[data-stab="display"]').click();
    await w.locator('.switch[data-set="kuih3d"]').click();
    assert.equal((await L.saved(s => s.kuih3d === false)).kuih3d, false, 'Classic 2D is saved');
    await w.locator('.nav-item[data-page="today"]').click();
    await assert.doesNotReject(w.locator('#heroMascot svg.lapis:not(.k3d)').waitFor({ timeout: 5000 }), 'the kuih is flat again');
    assert.equal(await w.locator('svg.k3d').count(), 0, 'no 3D kuih left');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('3D kuih: started in Classic 2D, the switch in Settings is there and turns 3D back on', async () => {
  const L = await launch(Object.assign({}, settled, { kuih3d: false }), null, SOFT_3D);
  try {
    const w = await L.view('main');
    await w.locator('#heroMascot svg.lapis').waitFor({ timeout: 5000 });
    await w.locator('.nav-item[data-page="settings"]').click();
    await w.locator('[data-stab="display"]').click();
    const sw = w.locator('.switch[data-set="kuih3d"]');
    await assert.doesNotReject(sw.waitFor({ timeout: 3000 }), 'the 3D kuih switch is shown');
    assert.equal(await sw.getAttribute('aria-checked'), 'false', 'and is off');
    await wait(1500);   // time enough for the 3D library to load, if it were going to
    assert.equal(await w.evaluate(() => typeof window.THREE), 'undefined', 'three.js not loaded in Classic 2D');
    assert.equal(await w.locator('svg.k3d').count(), 0, 'every kuih is flat');
    await sw.click();
    assert.equal((await L.saved(s => s.kuih3d === true)).kuih3d, true, '3D kuih is saved');
    await w.locator('.nav-item[data-page="today"]').click();
    await assert.doesNotReject(w.locator('#heroMascot svg.k3on').waitFor({ timeout: 15000 }), 'the kuih on Today turns 3D');
    assert.equal(await w.locator('.switch[data-set="kuih3d"][aria-checked="true"]').count(), 1, 'the switch is on');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

// Turning 3D on or off, and changing the language, builds the whole window again. Someone using only the keyboard must
// not be thrown back to the top of the page each time.
test('keyboard: the window keeps your place when it is drawn again', async () => {
  const L = await launch(settled, null, SOFT_3D);
  try {
    const w = await L.view('main');
    await w.locator('#heroMascot svg.k3on').waitFor({ timeout: 15000 });
    await w.locator('.nav-item[data-page="settings"]').click();
    await w.locator('[data-stab="display"]').click();
    const at = async (sel, name) => {
      await w.locator(sel).focus();
      const top = await w.evaluate(() => { const c = document.querySelector('#content'); c.scrollTop = 40; window.oldShell = document.querySelector('.shell'); return c.scrollTop; });
      assert.ok(top > 0, 'the page is long enough to scroll');
      await w.keyboard.press('Space');
      await w.waitForFunction(() => document.querySelector('.shell') !== window.oldShell, null, { timeout: 5000 });
      assert.ok(await w.locator(sel).evaluate(e => e === document.activeElement), name + ': still on the same button');
      assert.equal(await w.evaluate(() => document.querySelector('#content').scrollTop), top, name + ': still scrolled to the same place');
    };
    await at('#page-settings .switch[data-set="kuih3d"]', 'Classic 2D');
    await at('#page-settings [data-set="lang"][data-sval="ms"]', 'language');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

const focused = (w, sel) => w.evaluate(q => { const a = document.activeElement; return a.matches(q) ? 'yes' : `no, on ${a.tagName} ${a.id || a.className}`; }, sel);
test('keyboard focus stays on the sidebar button when 3D becomes ready', async () => {
  const L = await launch(settled, null, SOFT_3D);
  try {
    const w = await L.view('main');
    // Start the page again with the 3D library held back, so the button always gets the focus before 3D is ready, on fast and slow machines.
    await w.addInitScript(() => {
      const append = Node.prototype.appendChild;
      const go = new Promise(ok => { window.__load3d = ok; });
      Node.prototype.appendChild = function (el) {
        if (el.tagName !== 'SCRIPT' || !/three/.test(el.src)) return append.call(this, el);
        window.__held3d = true; go.then(() => append.call(this, el)); return el;
      };
    });
    await w.reload();
    const btn = '.nav-item[data-page="stretches"]';
    await w.locator(btn).focus();
    await w.waitForFunction(() => window.__held3d);
    assert.equal(await w.locator('svg.k3on').count(), 0, '3D is not ready yet');
    assert.equal(await focused(w, btn), 'yes');
    await w.evaluate(() => window.__load3d());
    await w.locator('#heroMascot svg.k3on').waitFor({ timeout: 15000 });
    assert.equal(await focused(w, btn), 'yes', 'focus is still on the button once the kuih are 3D');
    await w.keyboard.press('Enter');
    await assert.doesNotReject(w.locator(btn + '[aria-current="page"]').waitFor({ timeout: 3000 }), 'Enter opens the page');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('keyboard focus stays on the welcome screen when the language is changed there', async () => {
  // Settings has the same language buttons, earlier in the page: focus must not jump to those.
  const L = await launch(null); // a brand-new user
  try {
    const w = await L.view('main');
    const ms = '#onboard [data-set="lang"][data-sval="ms"]';
    await w.locator(ms).focus();
    await w.keyboard.press('Enter');
    await w.locator(ms + '[aria-pressed="true"]').waitFor({ timeout: 3000 });
    assert.equal(await focused(w, ms), 'yes');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('3D kuih: drag one to spin it; a drag is not a click, a click still is', async () => {
  const L = await launch(Object.assign({}, settled, { collect: false }), null, SOFT_3D);
  try {
    const w = await L.view('main');
    await w.locator('.nav-item[data-page="kuih"]').click();
    const tile = w.locator('#page-kuih .ktile[data-sval="onde"]');
    const pic = tile.locator('svg.k3on');
    await pic.waitFor({ timeout: 20000 });
    const yaw = () => pic.evaluate(s => s.__k3.yaw);
    const b = await pic.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await w.mouse.move(x, y); await w.mouse.down();
    for (let i = 1; i <= 8; i++) await w.mouse.move(x + i * 12, y);
    assert.ok(Math.abs(await yaw()) > 1, 'the kuih turns as it is dragged');
    await w.mouse.up();
    assert.notEqual((await L.saved()).kuih, 'onde', 'dragging did not pick the kuih');
    await assert.doesNotReject(w.waitForFunction(s => s.__k3.yaw === 0 && !s.__k3.spin, await pic.elementHandle(), { timeout: 15000 }), 'it settles facing front');
    await tile.click();
    assert.equal((await L.saved(s => s.kuih === 'onde')).kuih, 'onde', 'a plain click still picks it');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('3D kuih: the easter-egg dance turns and twirls in 3D, and the falling kuih tumble', async () => {
  const L = await launch(Object.assign({}, settled, { sound: false, kuih: 'onde' }), null, SOFT_3D);
  try {
    const w = await L.view('main');
    await w.evaluate(() => window.lapis.act('egg', {}));
    const egg = await L.view('egg');
    const dancer = egg.locator('#eggKuih svg.k3on');
    await dancer.waitFor({ timeout: 15000 });
    await egg.locator('#egg.dancing').waitFor({ timeout: 5000 });
    // over a few beats the dancer faces both sides and twirls, rather than being mirrored flat
    // (watched for up to 8 s: a slow test machine draws few frames a second)
    const yaws = [];
    for (let i = 0; i < 40 && !(yaws.length && Math.max(...yaws) - Math.min(...yaws) > 0.5); i++) { await new Promise(r => setTimeout(r, 200)); yaws.push(await dancer.evaluate(s => s.__k3.yaw)); }
    assert.ok(Math.max(...yaws) - Math.min(...yaws) > 0.5, 'the dancer turns: ' + yaws.map(y => y.toFixed(2)).join(' '));
    assert.equal(await egg.locator('#eggFlip.flip').count(), 0, 'no flat mirroring');
    const drop = egg.locator('.egg-drop svg.k3on').first();
    await drop.waitFor({ timeout: 15000 });
    const y0 = await drop.evaluate(s => s.__k3.yaw);
    let turned = 0;
    for (let i = 0; i < 25 && turned <= 0.3; i++) { await new Promise(r => setTimeout(r, 200)); turned = Math.abs(await drop.evaluate(s => s.__k3.yaw) - y0); }
    assert.ok(turned > 0.3, 'a falling kuih tumbles (turned ' + turned.toFixed(2) + ')');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('3D kuih: on battery the idle kuih holds still, and moves again on mains power', async () => {
  // how many times the Today kuih was drawn during one second
  const redraws = async w => { const pic = w.locator('#heroMascot svg.k3on'); await pic.waitFor({ timeout: 15000 }); await new Promise(r => setTimeout(r, 800)); const a = await pic.evaluate(s => s.__k3.last); await new Promise(r => setTimeout(r, 1000)); return (await pic.evaluate(s => s.__k3.last)) !== a; };
  const B = await launch(settled, { LAPIS_TEST_BATTERY: '1' }, SOFT_3D);
  try {
    const w = await B.view('main');
    assert.equal(await redraws(w), false, 'on battery: no idle redraws');
    assert.equal(await w.evaluate(() => document.body.classList.contains('on-battery')), true);
    assert.deepEqual(B.errors, []);
  } finally { await B.close(); }
  const L = await launch(settled, null, SOFT_3D);
  try {
    assert.equal(await redraws(await L.view('main')), true, 'on mains power: the kuih breathes and bobs');
  } finally { await L.close(); }
});

test('3D kuih: the Today kuih looks towards the mouse', async () => {
  const L = await launch(settled, null, SOFT_3D);
  try {
    const w = await L.view('main');
    const pic = w.locator('#heroMascot svg.k3on');
    await pic.waitFor({ timeout: 15000 });
    const b = await pic.boundingBox(), y = b.y + b.height / 2;
    const look = () => pic.evaluate(s => s.__k3.lookX);
    await w.mouse.move(b.x - 300, y); await new Promise(r => setTimeout(r, 900));
    assert.ok(await look() < -0.5, 'turns left towards the mouse');
    await w.mouse.move(b.x + b.width + 300, y); await new Promise(r => setTimeout(r, 900));
    assert.ok(await look() > 0.5, 'turns right towards the mouse');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('a stretch can be started and finished, from the main window and the pop-up', async () => {
  const L = await launch(settled);
  try {
    const w = await L.view('main');
    await w.locator('#card [data-act="now"], [data-act="now"]').first().click();
    const pop = await L.view('popup');
    await pop.locator('#card [data-act="start"]').waitFor({ timeout: 5000 });
    await pop.locator('#card [data-act="start"]').click();
    await pop.locator('#card [data-act="done"]').click();
    const s = await L.saved();
    const today = Object.values(s.history || {}).reduce((n, d) => n + (d.total || 0), 0);
    assert.equal(today, 1, 'one stretch counted');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('a stretch can be switched off for reminders, and the last one stays on', async () => {
  const L = await launch(settled);
  try {
    const w = await L.view('main');
    await w.locator('.nav-item[data-page="stretches"]').click();
    const sw = id => w.locator(`[data-exon="${id}"]`);
    await sw('wrist').waitFor({ timeout: 3000 });
    await sw('wrist').click();
    await assert.doesNotReject(w.locator('[data-exon="wrist"][aria-checked="false"]').waitFor({ timeout: 3000 }), 'switch turns off');
    assert.ok((await L.saved(s => (s.exOff || []).includes('wrist'))).exOff.includes('wrist'), 'saved');
    await sw('wrist').click();
    await assert.doesNotReject(w.locator('[data-exon="wrist"][aria-checked="true"]').waitFor({ timeout: 3000 }), 'switch turns back on');
    assert.deepEqual((await L.saved(s => (s.exOff || []).length === 0)).exOff, []);

    // Switch everything off except one: that one can't be switched off.
    const ids = await w.locator('[data-exon]').evaluateAll(n => n.map(x => x.dataset.exon));
    for (const id of ids.slice(1)) { await sw(id).click(); await wait(80); }
    await assert.doesNotReject(w.locator(`[data-exon="${ids[0]}"][aria-disabled="true"]`).waitFor({ timeout: 3000 }), 'last one is locked on');
    await sw(ids[0]).click({ force: true });
    const s = await L.saved();
    assert.ok(!s.exOff.includes(ids[0]), 'the last stretch stays on');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

// 1.13.0: the Store copy asks for a rating once, after 50 stretches and a 5-day streak. Other copies never ask.
const keen = () => {
  const history = {};
  for (let i = 0; i < 8; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; history[k] = { total: 8, by: { chin: 8 }, water: 8 }; }
  return Object.assign({}, settled, { history });
};

test('Store copy: asks for a rating once, and Rate or No thanks ends it', async () => {
  const L = await launch(Object.assign(keen(), { quietMeetings: false }), { LAPIS_TEST_STORE: '1', LAPIS_TEST_PRESENT: '1' });
  try {
    const pop = await L.view('popup');
    // Other notices can come first (the "go to sleep" one shows when a CI runner's clock is past 11 pm); dismiss them.
    for (let i = 0; i < 100 && !(await pop.locator('[data-w="rate-go"]').isVisible()); i++) {
      if (await pop.locator('[data-w="notice-close"]').isVisible()) await pop.locator('[data-w="notice-close"]').click();
      await wait(250);
    }
    await pop.locator('[data-w="rate-go"]').waitFor({ timeout: 5000 });
    await pop.locator('[data-w="notice-close"]').click();
    assert.equal((await L.saved(s => s.rateAsked === true)).rateAsked, true, 'remembered, so it is never asked again');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('GitHub copy: never asks for a Store rating', async () => {
  const L = await launch(keen());
  try {
    await L.view('main');
    await wait(5000);
    const s = await L.saved();
    assert.ok(!s.rateAsked, 'not asked');
    for (const p of L.app.windows()) assert.equal(await p.locator('[data-w="rate-go"]').count(), 0, 'no rating question');
  } finally { await L.close(); }
});

test('language can be switched between English, Malay, Chinese and Tamil', async () => {
  const L = await launch(settled);
  try {
    const w = await L.view('main');
    await w.locator('.nav-item[data-page="settings"]').click();
    const tab = w.locator('[data-stab="display"]');
    if (await tab.count()) await tab.click();
    const want = { ms: 'Hari Ini', zh: '今天', ta: 'இன்று', en: 'Today' };
    for (const [lang, today] of Object.entries(want)) {
      await w.locator(`[data-set="lang"][data-sval="${lang}"]:visible`).click();
      await assert.doesNotReject(w.locator('.nav-item[data-page="today"]', { hasText: today }).waitFor({ timeout: 3000 }), lang + ' shows in the sidebar');
      assert.equal(await w.evaluate(() => document.documentElement.lang), { en: 'en', ms: 'ms', zh: 'zh-Hans', ta: 'ta' }[lang]);
    }
    assert.equal((await L.saved(s => s.lang === 'en')).lang, 'en');
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});

test('Send feedback opens the GitHub form with only the Lapis and Windows version', async () => {
  const L = await launch(settled);
  try {
    // Catch the link instead of opening a browser.
    await L.app.evaluate(({ shell }) => { shell.openExternal = url => { global.__opened = url; return Promise.resolve(); }; });
    const w = await L.view('main');
    await w.locator('.nav-item[data-page="settings"]').click();
    await w.locator('[data-stab="about"]').click();
    await w.locator('[data-w="feedback"]').click();
    let url = '';
    for (let i = 0; i < 20 && !url; i++) { url = await L.app.evaluate(() => global.__opened || ''); await wait(100); }
    const u = new URL(url);
    assert.equal(u.origin + u.pathname, 'https://github.com/chowkuanlaw/lapis-stretch/issues/new');
    assert.deepEqual([...u.searchParams.keys()].sort(), ['template', 'version', 'windows']);
    assert.equal(u.searchParams.get('template'), 'feedback.yml');
    assert.equal(u.searchParams.get('version'), require('../../package.json').version);
    assert.deepEqual(L.errors, []);
  } finally { await L.close(); }
});
