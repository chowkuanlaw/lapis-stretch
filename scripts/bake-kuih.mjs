// Turn the approved kuih mock-up (exported as one STL per coloured part) into the light models the app loads.
//   npm i --no-save meshoptimizer
//   node scripts/bake-kuih.mjs <folder with meta.json and stl/>
// Writes renderer/models/<kuih>.js (one per kuih, loaded on demand) and renderer/models/index.js (sizes, for poses and hats).
// The page's security policy forbids fetch(), so each model is a small script holding its mesh as base64:
//   header: Uint32 vertex count, Uint32 index count; then Int16 x, y, z (1/200 drawing unit); Int8 normal x, y, z + part number;
//   then Uint16 indices, grouped by part (`runs` says how many each part has).
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier as MS, MeshoptEncoder as ME } from 'meshoptimizer';
await MS.ready; await ME.ready;
const src = process.argv[2], out = path.resolve(import.meta.dirname, '../renderer/models');
const BUDGET = 12000, UNIT = 200, CREASE = Math.cos(48 * Math.PI / 180);   // triangles per kuih
const meta = JSON.parse(fs.readFileSync(path.join(src, 'meta.json')));
fs.mkdirSync(out, { recursive: true });

function weld(file) {   // binary STL -> shared vertices
  const b = fs.readFileSync(file), n = b.readUInt32LE(80), map = new Map(), pos = [], idx = new Uint32Array(n * 3);
  for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) {
    const o = 84 + t * 50 + 12 + c * 12, x = b.readFloatLE(o), y = b.readFloatLE(o + 4), z = b.readFloatLE(o + 8);
    const key = Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500);
    let i = map.get(key); if (i === undefined) { map.set(key, i = pos.length / 3); pos.push(x, y, z); }
    idx[t * 3 + c] = i;
  }
  const keep = []; for (let t = 0; t < n; t++) { const [a, c, d] = idx.subarray(t * 3, t * 3 + 3); if (a !== c && c !== d && a !== d) keep.push(a, c, d); }
  return { pos: new Float32Array(pos), idx: new Uint32Array(keep) };
}
const faceN = (p, a, b, c) => {
  const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const index = {}; let bytes = 0, tris = 0;
for (const [id, k] of Object.entries(meta)) {
  const parts = k.parts.map(([f, color]) => Object.assign(weld(path.join(src, 'stl', f + '.stl')), { f, color }));
  // share the budget by the square root of size, so small toppings keep their shape
  const share = parts.map(p => Math.sqrt(p.idx.length)), all = share.reduce((a, b) => a + b);
  const verts = [], order = [], runs = [];
  parts.forEach((p, pi) => {
    const want = Math.min(p.idx.length, Math.round(BUDGET * share[pi] / all) * 3), near = Array.from({ length: p.pos.length / 3 }, () => []);
    const smooth = new Float32Array(p.pos.length);
    for (let t = 0; t < p.idx.length; t += 3) {
      const tri = p.idx.subarray(t, t + 3), n = faceN(p.pos, ...tri);
      tri.forEach(i => { near[i].push(n); for (let c = 0; c < 3; c++) smooth[i * 3 + c] += n[c]; });
    }
    for (let i = 0; i < smooth.length; i += 3) { const u = unit([smooth[i], smooth[i + 1], smooth[i + 2]]); smooth.set(u, i); }
    let idx = p.idx;
    if (want < idx.length) [idx] = MS.simplifyWithAttributes(idx, p.pos, 3, smooth, 3, [0.35, 0.35, 0.35], null, want, 1, []);
    // pieces buried inside the kuih are never seen; the mesh keeps only what the simplifier left
    const seen = new Map(), start = order.length;
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [idx[t], idx[t + 1], idx[t + 2]], fn = unit(faceN(p.pos, ...tri));
      for (const i of tri) {
        let n = [smooth[i * 3], smooth[i * 3 + 1], smooth[i * 3 + 2]];   // the full-detail surface's own normal, split only at real creases
        if (n[0] * fn[0] + n[1] * fn[1] + n[2] * fn[2] < CREASE) {
          n = [0, 0, 0];
          for (const m of near[i]) { const u = unit(m); if (u[0] * fn[0] + u[1] * fn[1] + u[2] * fn[2] > CREASE) n = n.map((x, c) => x + m[c]); }
          n = unit(n.some(Boolean) ? n : fn);
        }
        // mock-up axes (x right, y back, z up, mm) -> drawing axes (x right of centre, y up from the hips, z to the front)
        const v = [p.pos[i * 3], p.pos[i * 3 + 2] - k.hip, -p.pos[i * 3 + 1]].map(x => Math.round(x * UNIT)), q = [n[0], n[2], -n[1]].map(x => Math.round(x * 127));
        const key = v + '|' + q.map(x => Math.round(x / 10)) + '|' + pi;
        let j = seen.get(key); if (j === undefined) { seen.set(key, j = verts.length); verts.push([...v, ...q, pi]); }
        order.push(j);
      }
    }
    runs.push(order.length - start);
  });
  if (verts.length > 65535) throw Error(id + ' has too many vertices');
  const buf = Buffer.alloc(8 + verts.length * 10 + order.length * 2); let o = 0;
  buf.writeUInt32LE(verts.length, 0); buf.writeUInt32LE(order.length, 4); o = 8;
  for (const v of verts) for (let c = 0; c < 3; c++) { buf.writeInt16LE(v[c], o); o += 2; }
  for (const v of verts) for (let c = 3; c < 7; c++) buf.writeInt8(v[c], o++);
  for (const i of order) { buf.writeUInt16LE(i, o); o += 2; }
  const colors = parts.map(p => p.color), names = parts.map(p => p.f.slice(id.length + 1));
  const js = `(window.LapisModels = window.LapisModels || {})['${id}'] = ${JSON.stringify({ colors, names, runs, mesh: buf.toString('base64') })};\n`;
  fs.writeFileSync(path.join(out, id + '.js'), js); bytes += js.length; tris += order.length / 3;
  // half-width and half-depth at each drawing height, from the top down, for shoulders and hats
  const rows = Array.from({ length: 140 }, () => [0, 0]);
  for (let t = 0; t < order.length; t += 3) for (let c = 0; c < 3; c++) {   // where every edge crosses each height
    const [a, b] = [c, (c + 1) % 3].map(q => verts[order[t + q]].slice(0, 3).map(x => x / UNIT)), ya = 100 - a[1], yb = 100 - b[1];
    for (let y = Math.max(-30, Math.ceil(Math.min(ya, yb) - .5)); y <= Math.min(109, Math.max(ya, yb) + .5); y++) {
      const f = Math.abs(yb - ya) < 1e-6 ? 0 : Math.min(1, Math.max(0, (y - ya) / (yb - ya))), r = rows[y + 30];
      r[0] = Math.max(r[0], Math.abs(a[0] + (b[0] - a[0]) * f)); r[1] = Math.max(r[1], Math.abs(a[2] + (b[2] - a[2]) * f));
    }
  }
  const top = rows.findIndex(r => r[0] > 0), end = rows.length - 1 - [...rows].reverse().findIndex(r => r[0] > 0);
  index[id] = { top: top - 30, rows: rows.slice(top, end + 1).map(r => r.map(x => Math.round(x * 10) / 10)), eye: Math.round((100 - k.zf + k.hip) * 10) / 10,
    shoulder: [k.sx, 100 - k.sz + k.hip], face: k.face };
  console.log(id.padEnd(11), order.length / 3, 'triangles', verts.length, 'vertices', (js.length / 1024 | 0) + ' KB', 'top', index[id].top, 'eye', index[id].eye, 'shoulder', index[id].shoulder.join());
}
fs.writeFileSync(path.join(out, 'index.js'), '// Generated by scripts/bake-kuih.mjs. Sizes of the 3D kuih in drawing units (see mascot3d.js).\nwindow.LapisModelIndex = ' + JSON.stringify(index).replace(/"(\w+)":\{"top/g, '\n"$1":{"top') + ';\n');
console.log(tris, 'triangles', (bytes / 1048576).toFixed(1), 'MB');
