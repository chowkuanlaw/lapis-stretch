/* Kampung Kuih. Uses the app's own kuih engine: data.js, mascot.js and mascot3d.js from renderer/. */
(function () {
  'use strict';
  const D = window.LapisData, S = window.KUIH_STORIES, L3 = window.lapis3d;
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fest = D.festivalOn(new Date());
  const OUTFITS = [null, 'raya', 'cny', 'deepavali', 'kaamatan', 'gawai', 'merdeka', 'xmas'];
  const OUTFIT_NAMES = { raya: 'Hari Raya', cny: 'Chinese New Year', deepavali: 'Deepavali', kaamatan: 'Kaamatan', gawai: 'Gawai', merdeka: 'Merdeka', malaysiaday: 'Malaysia Day', xmas: 'Christmas' };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  const met = new Set(read('kk.met', []).filter(id => D.KUIH_BY[id]));

  let use3d = false;
  function draw(el, pose, id, outfit, live) {
    const golden = met.size === D.KUIH.length && el.id === 'doll';
    el.innerHTML = (use3d ? L3.svg : window.lapisSVG)(pose, D.KUIH_BY[id].name, live, id, outfit === undefined ? fest && fest.id : outfit, golden);
  }

  /* ---------- little sounds and confetti ---------- */
  let audio = null, soundOn = false;
  function boop(...notes) {
    if (!soundOn) return;
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.09;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    });
  }
  const BITS = ['bunga', 'kilau', 'kelapa', 'daun', 'heart', 'onde', 'lapis', 'star'];
  const icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  function burst(x, y, n, host) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const b = document.createElement('i');
      b.innerHTML = icon(BITS[i % BITS.length]);
      b.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.random() - 0.5) * 280}px;--dy:${-60 - Math.random() * 170}px;--r:${(Math.random() - 0.5) * 540}deg`;
      (host || $('#fx')).appendChild(b);
      setTimeout(() => b.remove(), 1200);
    }
  }
  let toastT = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
  }

  /* ---------- stalls ---------- */
  const STALL = {
    malay: ['Gerai Melayu', 'Pandan, santan and gula melaka'],
    chinese: ['Gerai Cina & Nyonya', 'Festival and kopitiam favourites'],
    indian: ['Gerai India', 'Deepavali and mamak treats'],
    borneo: ['Gerai Borneo', 'From Sabah and Sarawak']
  };
  const seen = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        seen.unobserve(e.target); e.target.classList.add('in');
        const pic = e.target.querySelector('.pic'); draw(pic, 'idle', e.target.dataset.id);
      }), { rootMargin: '150px' })
    : null;

  function buildStalls() {
    $('#stalls').innerHTML = D.KUIH_GROUPS.map(g => `
      <section class="stall ${g.id}" id="${g.id}">
        <div class="awning" aria-hidden="true"></div>
        <h2>${STALL[g.id][0]}</h2><p>${STALL[g.id][1]}</p>
        <ul>${D.KUIH.filter(k => k.group === g.id).map((k, i) => `
          <li><button type="button" class="card${met.has(k.id) ? ' met' : ''}" data-id="${k.id}" style="--i:${i % 4}">
            <span class="pic"></span><span class="name">${k.name}</span><span class="stamp" aria-label="visited">Jumpa!</span>
          </button></li>`).join('')}
        </ul>
      </section>`).join('');
    $('#nav').innerHTML = D.KUIH_GROUPS.map(g => `<a href="#${g.id}">${g.title}</a>`).join('');
    $$('.card').forEach(c => {
      if (seen) seen.observe(c); else { c.classList.add('in'); draw(c.querySelector('.pic'), 'idle', c.dataset.id); }
      let t = 0;
      const wave = () => { if (!c.querySelector('svg')) return; clearTimeout(t); draw(c.querySelector('.pic'), 'wave', c.dataset.id); };
      const rest = () => { clearTimeout(t); t = setTimeout(() => draw(c.querySelector('.pic'), 'idle', c.dataset.id), 250); };
      c.addEventListener('pointerenter', () => { wave(); boop(520); }); c.addEventListener('pointerleave', rest);
      c.addEventListener('focus', wave); c.addEventListener('blur', rest);
      c.addEventListener('click', () => open(c.dataset.id));
    });
  }

  /* ---------- the story card ---------- */
  const dlg = $('#story'), doll = $('#doll');
  let cur = null, outfit = fest ? fest.id : null, timers = [], raf = 0;
  const stop = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); raf = 0; $('#timer').hidden = true; if (use3d) L3.turn(doll, 0); };
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const show = (pose, live) => draw(doll, pose, cur, outfit, live);
  function say(text) { const b = $('#bubble'); b.textContent = text; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }

  function open(id) {
    stop(); cur = id;
    const k = D.KUIH_BY[id], s = S[id], ex = D.BY[s.move];
    dlg.className = k.group;
    $('#sTag').textContent = k.origin; $('#sName').textContent = k.name; $('#sNote').textContent = k.note;
    $('#sStory').textContent = s.story; $('#sMe').textContent = s.me;
    $('#sLoreBox').hidden = !s.lore; $('#sLore').textContent = s.lore || '';
    $('#sStretch').textContent = ex.name; $('#sBuddy').textContent = D.KUIH_BY[s.buddy].name;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0; $('.page').scrollTop = 0;
    show('wave', true); say(s.hi); boop(523, 659, 784);
    doll.classList.remove('hop'); void doll.offsetWidth; doll.classList.add('hop');
    later(2200, () => show('idle', true));
    if (!met.has(id)) {
      met.add(id); save('kk.met', Array.from(met)); count();
      const c = $(`.card[data-id="${id}"]`); if (c) c.classList.add('met');
      if (met.size === D.KUIH.length) toast('You met all 28 kuih! They turn golden for you!');
    }
  }

  const ACT = {
    wave() { show('wave', true); say(S[cur].hi); boop(659, 880); later(2000, () => show('idle', true)); },
    dance() {
      say('Jom menari!');
      const steps = ['wingsUp', 'wingsDown', 'wingsUp', 'wingsDown', 'mudraL', 'mudraR', 'horse', 'kick', 'salute', 'cheer'];
      steps.forEach((p, i) => later(i * 420, () => { show(p, true); boop([523, 587, 659, 784][i % 4]); if (use3d && i === 7) L3.twirl(doll, 1); }));
      later(steps.length * 420 + 200, () => { show('idle', true); say('Fuh, penat! Hehe.'); });
    },
    stretch() {
      const ex = D.BY[S[cur].move], move = window.lapisMove(ex.id), T = 12, t0 = performance.now();
      say(ex.cue); show('idle', false);
      const t = $('#timer'); t.hidden = false;
      let last = 0;
      const tick = now => {
        const secs = (now - t0) / 1000;
        if (secs >= T) { stop(); show('cheer', true); say('Good job! Bagus!'); boop(523, 659, 784, 1046); const r = doll.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 24, dlg); later(2000, () => show('idle', true)); return; }
        t.textContent = `${ex.name} · ${Math.ceil(T - secs)}s`;
        if (move && now - last > 40) {
          last = now;
          const pose = move.at(secs);
          if (!(use3d && L3.frame(doll, pose, ex.id))) show(pose, false);
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    dress() {
      outfit = OUTFITS[(OUTFITS.indexOf(outfit) + 1) % OUTFITS.length];
      show('cheer', true); say(outfit ? `${OUTFIT_NAMES[outfit]} outfit! Cantik tak?` : 'Just me, as I am.'); boop(784, 988);
      later(1600, () => show('idle', true));
    }
  };
  $$('[data-act]').forEach(b => b.addEventListener('click', () => { stop(); ACT[b.dataset.act](); }));

  const step = n => { const i = D.KUIH.findIndex(k => k.id === cur); open(D.KUIH[(i + n + D.KUIH.length) % D.KUIH.length].id); };
  $('#prev').addEventListener('click', () => step(-1));
  $('#next').addEventListener('click', () => step(1));
  $('#sBuddy').addEventListener('click', () => open(S[cur].buddy));
  $('#close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { stop(); doll.innerHTML = ''; });
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });

  /* ---------- hero ---------- */
  const TRIO = ['onde', 'lapis', 'angku'], WALKERS = ['karipap', 'ladoo', 'keklapis', 'serimuka', 'vadai'];
  function buildHero() {
    $('#trio').innerHTML = TRIO.map(id => `<button type="button" data-id="${id}" aria-label="Say hello to ${D.KUIH_BY[id].name}"><span></span></button>`).join('');
    $$('#trio button').forEach(b => {
      const pic = b.firstChild; draw(pic, 'idle', b.dataset.id, undefined, true);
      // mouse only: on touch these fire during the tap, and redrawing then would swallow the click
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; draw(pic, 'cheer', b.dataset.id, undefined, true); boop(700); });
      b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') draw(pic, 'idle', b.dataset.id, undefined, true); });
      b.addEventListener('click', () => open(b.dataset.id));
    });
    $('#parade').innerHTML = WALKERS.map((id, i) => `<span class="walker" data-id="${id}" style="--n:${i}"></span>`).join('');
    $$('.walker').forEach(w => draw(w, calm ? 'idle' : 'walk', w.dataset.id));
  }
  // the parade walks only while the street is on screen
  let streetOn = true, lastStep = 0;
  const walk = window.lapisMove('walk');
  function march(now) {
    requestAnimationFrame(march);
    if (!streetOn || dlg.open || document.hidden || now - lastStep < 66) return;
    lastStep = now;
    $$('.walker').forEach((w, i) => {
      const pose = walk.at(now / 1000 + i * 0.23);
      if (!(use3d && L3.frame(w, pose, 'walk'))) draw(w, pose, w.dataset.id);
    });
  }
  if (typeof IntersectionObserver === 'function') new IntersectionObserver(es => { streetOn = es[0].isIntersecting; }).observe($('.street'));

  document.addEventListener('pointermove', e => {
    if (!use3d) return;
    $$('#trio span').forEach(el => {
      const r = el.getBoundingClientRect();
      L3.look(el, (e.clientX - (r.left + r.width / 2)) / 320, (e.clientY - (r.top + r.height * 0.4)) / 320);
    });
    if (dlg.open && !raf) {
      const r = doll.getBoundingClientRect();
      L3.look(doll, (e.clientX - (r.left + r.width / 2)) / 260, (e.clientY - (r.top + r.height * 0.4)) / 260);
    }
  });

  /* ---------- header ---------- */
  const count = () => { $('#stampCount').textContent = met.size; };
  $('#stamps').addEventListener('click', () => toast(met.size === 28 ? 'Stamp book full. Terima kasih!' : `Meet ${28 - met.size} more kuih to fill your stamp book.`));
  $('#surprise').addEventListener('click', e => {
    const fresh = D.KUIH.filter(k => !met.has(k.id)), pool = fresh.length ? fresh : D.KUIH;
    open(pool[Math.floor(Math.random() * pool.length)].id);
    setTimeout(() => { const r = doll.getBoundingClientRect(); if (dlg.open) burst(r.left + r.width / 2, r.top + r.height / 2, 18, dlg); }, 550);
  });
  function setNight(on) { document.body.classList.toggle('night', on); $('#night').setAttribute('aria-pressed', on); $('#night').innerHTML = icon(on ? 'sun' : 'moon'); }
  $('#night').addEventListener('click', () => { const on = !document.body.classList.contains('night'); setNight(on); save('kk.night', on); });
  setNight(read('kk.night', window.matchMedia('(prefers-color-scheme: dark)').matches));
  $('#sound').addEventListener('click', () => {
    soundOn = !soundOn; $('#sound').setAttribute('aria-pressed', soundOn); $('#sound').innerHTML = icon(soundOn ? 'sound-on' : 'sound-off'); boop(523, 784);
  });

  count();
  // 3D kuih where the device can draw them, the flat drawings everywhere else
  L3.want().catch(() => false).then(ok => {
    use3d = !!ok; buildStalls(); buildHero(); requestAnimationFrame(march);
    if (fest) toast(`${OUTFIT_NAMES[fest.id]} is near, so the kuih dressed up!`);
  });
})();
