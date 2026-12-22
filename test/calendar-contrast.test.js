'use strict';
// The accessibility scan only sees the shades that today's date happens to show, so check every one here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '../renderer/app.css'), 'utf8');

const vars = re => { const m = css.match(re); assert.ok(m, String(re)); return Object.fromEntries([...m[1].matchAll(/(--[\w-]+):([^;}]+)/g)].map(v => [v[1], v[2].trim()])); };
const light = { ...vars(/\n:root\{([^}]+)\}/), ...vars(/\n\.month-panel\{([^}]+)\}/) };
const dark = { ...light, ...vars(/prefers-color-scheme:dark\)\{:root\{([^}]+)\}/), ...vars(/prefers-color-scheme:dark\)\{\.month-panel\{([^}]+)\}/) };
const water = vars(/\n#monthWater\{([^}]+)\}/);
const rgb = hex => { const h = hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'); assert.match(h, /^#[0-9a-f]{6}$/i); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = c => c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const rule = sel => { const at = css.indexOf('\n' + sel + '{'); assert.ok(at >= 0, sel); return css.slice(at + sel.length + 2, css.indexOf('}', at)); };
function paint(body, T) {
  let flat = body; while (/var\(/.test(flat)) flat = flat.replace(/var\((--[\w-]+)\)/g, (_, n) => { assert.ok(T[n], n); return T[n]; });
  const text = rgb(flat.match(/(?:^|;)color:([^;]+)/)[1]), bg = flat.match(/background:([^;]+)/)[1];
  const m = bg.match(/^color-mix\(in srgb,(#\w+) (\d+)%,(#\w+)\)$/);
  if (!m) return { text, bg: rgb(bg) };
  const a = rgb(m[1]), b = rgb(m[3]), p = m[2] / 100;
  return { text, bg: a.map((v, i) => v * p + b[i] * (1 - p)) };
}

for (const [theme, T] of [['light', light], ['dark', dark]]) for (const [tab, own] of [['stretches', {}], ['water', water]]) {
  test(`month calendar, ${theme}, ${tab}: day numbers are readable on every shade`, () => {
    const shades = ['.mc', '.mc.l1', '.mc.l2', '.mc.l3', '.mc.l4'].map(sel => paint(rule(sel), { ...T, ...own }));
    shades.forEach((s, l) => { const c = contrast(s.text, s.bg); assert.ok(c >= 4.5, `level ${l}: ${c.toFixed(2)}`); });
    for (let l = 2; l <= 4; l++) assert.ok(contrast(shades[l].bg, shades[l - 1].bg) > 1.2, `level ${l} looks different from level ${l - 1}`);
  });
}
