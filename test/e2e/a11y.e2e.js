'use strict';
// Accessibility scan (axe-core) of every page, in light and dark. Fails on serious or critical problems.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright');
const ROOT = path.join(__dirname, '..', '..');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function launch(state) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'lapis-a11y-'));
  const dir = path.join(home, 'Lapis'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state));
  const env = Object.assign({}, process.env, { XDG_CONFIG_HOME: home }); delete env.NODE_OPTIONS;
  const app = await electron.launch({ args: [ROOT, '--no-sandbox'], env, timeout: 60000 });
  return { app, close: async () => { await app.close().catch(() => {}); fs.rmSync(home, { recursive: true, force: true }); } };
}
async function win(app, name) {
  for (let i = 0; i < 100; i++) { const w = app.windows().find(p => p.url().includes('view=' + name)); if (w) { await w.waitForLoadState('domcontentloaded'); return w; } await wait(150); }
  throw new Error('no ' + name + ' window');
}
async function scan(w, label) {
  // Let entrance animations finish first (the reminder card fades in over half a second), so the scan sees the text
  // as people do. Scanned mid-fade, its half-transparent text fails colour contrast. Endless ones (the kuih's bob) aren't waited for.
  await w.evaluate(() => Promise.all(document.getAnimations()
    .filter(a => Number.isFinite(a.effect.getComputedTiming().endTime))
    .map(a => a.finished.catch(() => {}))));
  await w.evaluate(AXE);
  const r = await w.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }));
  return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
    .map(v => `${label}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
}

for (const theme of ['light', 'dark']) {
  test(`accessibility scan, ${theme} mode`, async () => {
    const history = {};
    for (let i = 1; i <= 25; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; history[k] = { total: i % 10, by: { chin: i % 10 }, water: i % 9 }; }
    const L = await launch({ onboarded: true, firstRun: false, workOn: false, theme, history, seenVersion: require('../../package.json').version });
    try {
      const w = await win(L.app, 'main');
      const found = [];
      await w.emulateMedia({ colorScheme: theme }); // the same switch Windows makes in Dark mode
      assert.equal(await w.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches), theme === 'dark', 'theme applied');
      for (const page of ['today', 'progress', 'stretches', 'kuih', 'settings']) {
        await w.locator(`.nav-item[data-page="${page}"]`).click();
        await w.locator(`.nav-item[data-page="${page}"][aria-current="page"]`).waitFor({ timeout: 3000 });
        await wait(400);
        found.push(...await scan(w, page));
        if (page === 'progress') { await w.locator('#tab-water').click(); await wait(300); found.push(...await scan(w, 'progress-water')); await w.locator('#tab-stretches').click(); }
        if (page === 'settings') for (const t of ['health', 'display', 'about']) { await w.locator(`[data-stab="${t}"]`).click(); await wait(200); found.push(...await scan(w, 'settings-' + t)); }
        if (page === 'settings') {
          // Arm "Reset my data" (About tab, still open) with one click only: a second click would really reset. It disarms itself after 5 seconds.
          await w.locator('#resetBtn').click();
          await w.locator('#resetBtn.danger').waitFor({ timeout: 3000 });
          found.push(...await scan(w, 'settings-reset-armed'));
          assert.equal(await w.locator('#resetBtn.danger').count(), 1, 'the reset button was still armed when the scan ended');
        }
      }
      await w.locator('.nav-item[data-page="today"]').click();
      await w.locator('#card [data-act="now"], [data-act="now"]').first().click();
      const pop = await win(L.app, 'popup');
      await pop.locator('#card [data-act="start"]').waitFor({ timeout: 5000 });
      await pop.emulateMedia({ colorScheme: theme });
      found.push(...await scan(pop, 'reminder'));
      await pop.locator('#card [data-act="start"]').click();
      await pop.locator('#card [data-act="done"]').waitFor({ timeout: 5000 });
      found.push(...await scan(pop, 'reminder-active'));
      assert.equal(await pop.locator('#card [data-act="done"]').count(), 1, 'the stretch was still active when the scan ended');
      assert.deepEqual(found, []);
    } finally { await L.close(); }
  });
}

const focusedOn = (w, sel) => w.evaluate(q => { const a = document.activeElement; return a.matches(q) ? 'yes' : `no, on ${a.tagName} ${a.id || a.className}`; }, sel);
test('keyboard only: the sidebar and the stretch switches work without a mouse', async () => {
  const L = await launch({ onboarded: true, firstRun: false, workOn: false, seenVersion: require('../../package.json').version });
  try {
    const w = await win(L.app, 'main');
    await w.locator('.nav-item[data-page="stretches"]').focus();
    await w.keyboard.press('Enter');
    await w.locator('.nav-item[data-page="stretches"][aria-current="page"]').waitFor({ timeout: 3000 });
    const sw = w.locator('[data-exon="wrist"]');
    await sw.focus();
    await w.keyboard.press('Space');
    await w.locator('[data-exon="wrist"][aria-checked="false"]').waitFor({ timeout: 3000 });
    // the cards are drawn again after each change: the focus must stay on the switch, so a second Space (without focusing again) turns it back on
    assert.equal(await focusedOn(w, '[data-exon="wrist"]'), 'yes', 'after turning it off');
    await w.keyboard.press('Space');
    await w.locator('[data-exon="wrist"][aria-checked="true"]').waitFor({ timeout: 3000 });
    assert.equal(await focusedOn(w, '[data-exon="wrist"]'), 'yes', 'after turning it back on');
    // every switch has a readable name for a screen reader
    const names = await w.locator('[data-exon]').evaluateAll(n => n.map(x => (x.getAttribute('aria-labelledby') || '').split(' ').map(id => (document.getElementById(id) || {}).textContent || '').join(' ').trim()));
    assert.ok(names.length >= 9 && names.every(n => n.length > 8), 'switches are named: ' + names.join(' | '));
  } finally { await L.close(); }
});

test('keyboard only: "different stretch" keeps the focus when the reminder card is drawn again', async () => {
  const L = await launch({ onboarded: true, firstRun: false, workOn: false, seenVersion: require('../../package.json').version });
  try {
    const w = await win(L.app, 'main');
    await w.locator('#heroActions .work-only[data-act="now"]').click();
    const pop = await win(L.app, 'popup');
    // the same card is on the Today page and in the pop-up
    for (const [v, name] of [[w, 'Today page'], [pop, 'pop-up']]) {
      const btn = '#card [data-act="different"]';
      await v.locator(btn).waitFor({ timeout: 5000 });
      await v.locator(btn).focus();
      for (const nth of ['first', 'second']) { // without focusing again: the second press only works if focus was kept
        const before = await v.locator('#card h3').textContent();
        await v.keyboard.press('Enter');
        await v.waitForFunction(t => document.querySelector('#card h3').textContent !== t, before, { timeout: 3000 });
        assert.equal(await focusedOn(v, btn), 'yes', `${name}, ${nth} press`);
      }
    }
  } finally { await L.close(); }
});

test('keyboard only: the month arrows on the Progress page keep the focus when the calendar is drawn again', async () => {
  const L = await launch({ onboarded: true, firstRun: false, workOn: false, seenVersion: require('../../package.json').version });
  try {
    const w = await win(L.app, 'main');
    await w.locator('.nav-item[data-page="progress"]').click();
    for (const [tab, box] of [['stretches', '#monthStretches'], ['water', '#monthWater']]) {
      await w.locator('#tab-' + tab).click();
      const prev = box + ' [data-mon="-1"]', next = box + ' [data-mon="1"]', title = w.locator(box + ' h2');
      const press = async (n, label) => { // never focuses again: each press only works if the focus was kept
        for (let i = 1; i <= n; i++) {
          const before = await title.textContent();
          await w.keyboard.press('Enter');
          await w.waitForFunction(([q, t]) => document.querySelector(q).textContent !== t, [box + ' h2', before], { timeout: 3000 })
            .catch(() => assert.fail(`${tab}, ${label}: press ${i} did not change the month`));
        }
      };
      const thisMonth = await title.textContent();
      await w.locator(prev).focus();
      for (const nth of ['first', 'second']) {
        await press(1, nth + ' press');
        assert.equal(await focusedOn(w, prev), 'yes', `${tab}, ${nth} press`);
      }
      // any change in Lapis draws the calendar again too
      const old = await w.locator(prev).elementHandle();
      await w.evaluate(() => window.lapis.act('water-add'));
      await w.waitForFunction(([q, o]) => document.querySelector(q) !== o, [prev, old], { timeout: 3000 });
      assert.equal(await focusedOn(w, prev), 'yes', tab + ', after a glass of water');
      // at each end the arrow is disabled and can't hold the focus: it goes to the other arrow, which works straight away
      await press(10, 'back to the first month');
      assert.ok(await w.locator(prev).isDisabled(), tab + ': 12 months back is the end');
      assert.equal(await focusedOn(w, next), 'yes', tab + ', 12 months back');
      await press(12, 'forward to this month');
      assert.equal(await title.textContent(), thisMonth);
      assert.ok(await w.locator(next).isDisabled(), tab + ': this month is the end');
      assert.equal(await focusedOn(w, prev), 'yes', tab + ', this month');
    }
  } finally { await L.close(); }
});
