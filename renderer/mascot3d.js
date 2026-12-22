/* Lapis 3D kuih (1.14.0).
   lapis3d.svg(pose, label, bob, skin, outfit, golden) returns the same <svg class="lapis"> as lapisSVG(), so every place
   that shows a kuih (and its CSS sizes, silhouettes and animations) works unchanged. Inside it, a 3D kuih is drawn on a
   <canvas> in a <foreignObject>; until that is ready the flat drawing shows, and it stays if 3D graphics are unavailable.
   - The body is a model baked from the kuih's 3D design (models/, made by scripts/bake-kuih.mjs); food.js supplies its
     grain, gloss, festive clothes and golden look.
   - Arms and legs use the same pose data as the drawing, fitted to each kuih's shape: arms that cross the body pass in
     front of it and below the smile. Hats and held props are 3D too; arrows and sparkles stay flat, on top.
   - One WebGL renderer per window draws every kuih in turn and copies each picture to its own canvas, so any number of
     kuih can be on screen. Still pictures are drawn once; only kuih that move (bob = true, a pose change, a stretch
     move) are redrawn, at most 24 times a second when idle. */
(function () {
  'use strict';
  const none = () => false;
  const api = { can: none, ok: none, svg: null, frame: none, turn: none, twirl: none, tumble: none, look: none, powerSave: () => {}, want: () => Promise.resolve(false) };
  window.lapis3d = api;
  if (!window.LapisRig || typeof document === 'undefined') return;

  /* 1.14.0: three.js (about 600 KB) and the kuih models load only when a window is about to show a 3D kuih, and never with
     Classic 2D or on a PC without 3D graphics. want() starts it and resolves true once 3D kuih can be drawn. */
  let loading = null;
  /* Without a usable graphics card, Chromium can still offer WebGL drawn by the processor (on Windows, through Microsoft's
     WARP). That is slow and heavy on the battery, so ask for WebGL only if it isn't: such PCs keep the flat drawings. */
  const FAST = { failIfMajorPerformanceCaveat: true };
  const hasWebGL = () => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2', FAST) || c.getContext('webgl', FAST)); };
  const load = src => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
  // Can this PC draw 3D kuih? Checked once per window, without loading anything, so Settings can offer 3D in Classic 2D too.
  let able = null;
  api.can = () => {
    if (able === null) { try { able = hasWebGL(); } catch (e) { able = false; } }
    return able;
  };
  api.want = () => {
    if (loading) return loading;
    if (!api.can()) return (loading = Promise.resolve(false));
    const T = () => window.THREE;
    return (loading = (T() ? Promise.resolve() : load('vendor/three.min.js'))
      .then(() => window.LapisFood ? null : load('food.js'))
      .then(() => window.LapisModelIndex ? null : load('models/index.js'))
      .then(() => { init(); return api.ok(); }, () => false));
  };

  // 1.14.0: battery saver. While on battery, kuih don't breathe, bob, sway or blink when idle;
  // they still move for reminders, stretch moves, the dance, and when dragged.
  let saver = false, onSaver = null;
  api.powerSave = on => { on = !!on; if (on !== saver) { saver = on; if (onSaver) onSaver(); } };

  function init() {
    if (api.svg) return;
    const R = window.LapisRig, T3 = window.THREE;

    const S = 0.05;                                   // world units per drawing unit
    const food = window.LapisFood(T3, S);
    const MAXW = 600, MAXH = 820;                     // largest picture drawn, in pixels (the egg dance is the biggest)
    // room at the sides of the drawing's frame for hands that reach past it (arm circles reach about 5 units out).
    // Kept small: the 3D picture lies over the page, and a wide one would cover the text next to the kuih.
    const PAD = 6;
    const ARM = 5, LEG = 6.2, HAND = 8;               // thickness of arms and legs, size of hands (radius, drawing units)
    const padded = vb => [vb[0] - PAD, vb[1], vb[2] + 2 * PAD, vb[3]];
    const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

    /* ---------- the shared renderer ---------- */
    let renderer = null, glOK = null, scene, camera, limbMat, ballGeo, shoeGeo;
    function gl() {
      if (glOK !== null) return glOK;
      try {
        const c = document.createElement('canvas'); c.width = MAXW; c.height = MAXH;
        // ask quietly first: on a PC without 3D graphics the flat drawings stay, with no errors in the log
        if (!hasWebGL()) { glOK = false; return false; }
        renderer = new T3.WebGLRenderer(Object.assign({ canvas: c, antialias: true, alpha: true }, FAST));
        renderer.setPixelRatio(1); renderer.setSize(MAXW, MAXH, false);
        renderer.outputEncoding = T3.sRGBEncoding; renderer.setClearColor(0x000000, 0); renderer.setScissorTest(true);
        c.addEventListener('webglcontextlost', e => { e.preventDefault(); lost(); });
        scene = new T3.Scene();
        camera = new T3.PerspectiveCamera(15, 1, 1, 100);
        scene.add(new T3.AmbientLight(0xfff4ed, 0.42));
        const sun = new T3.DirectionalLight(0xfff9ed, .94); sun.position.set(-3, 6, 7); scene.add(sun);
        const rim = new T3.DirectionalLight(0xffecd1, 0.81); rim.position.set(5, 2, -4); scene.add(rim);
        limbMat = vinyl('#7d4a38');
        ballGeo = new T3.SphereGeometry(1, 20, 14);
        // a rounded shoe, toe to the front; its top is where the leg goes in
        const sole = new T3.Shape(), w = 8.2 * S, back = 4 * S, toe = 10.5 * S;
        sole.moveTo(-w, -toe + w * .4); sole.absarc(0, -toe + w * .4, w, Math.PI, 2 * Math.PI, false); sole.lineTo(w, back); sole.absarc(0, back, w, 0, Math.PI, false);
        shoeGeo = new T3.ExtrudeGeometry(sole, { depth: 3.4 * S, bevelEnabled: true, bevelThickness: 4.6 * S, bevelSize: 4.2 * S, bevelOffset: -2.4 * S, bevelSegments: 8, curveSegments: 18 });
        shoeGeo.rotateX(-Math.PI / 2); shoeGeo.translate(0, -1.4 * S, 0);
        glOK = true;
      } catch (e) { glOK = false; }
      return glOK;
    }
    // If the graphics card resets, every kuih goes back to its flat drawing.
    function lost() {
      glOK = false;
      ALL.forEach(v => { if (v.svg.isConnected) v.svg.classList.remove('k3on'); });
      ALL.clear();
    }
    api.ok = () => gl();
    onSaver = () => { ALL.forEach(v => { v.dirty = true; }); wake(); };   // redraw once, still

    /* ---------- body shapes: the models in models/, one per kuih ----------
       Baked from the approved 3D design by scripts/bake-kuih.mjs; the size table (models/index.js) is there from the start,
       each model loads the first time its kuih is shown. Measurements are in drawing units, y down as in the drawing. */
    const INDEX = window.LapisModelIndex, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    // half-width [0] and half-depth [1] of a kuih at a height
    const girthAt = (sid, y, c) => { const M = INDEX[sid], r = M.rows[Math.round(y) - M.top]; return r ? r[c || 0] : 0; };
    // the pose data, fitted to a kuih's real shape: where its face is, and how far its shoulders are from the drawing's
    const FIT = {};
    const fit = sid => FIT[sid] || (FIT[sid] = Object.assign({}, R.KUIH[sid], {
      half: INDEX[sid].shoulder[0] + 1, faceDy: INDEX[sid].eye - 47, armDy: INDEX[sid].shoulder[1] - 60, d: INDEX[sid].shoulder[0] - 27, mouth: undefined }));
    const SHAPES = {};
    function shape(sid) {
      return SHAPES[sid] || (SHAPES[sid] = load('models/' + sid + '.js').then(() => {
        const m = window.LapisModels[sid]; delete window.LapisModels[sid];
        const s = atob(m.mesh), bytes = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
        const dv8 = new DataView(bytes.buffer), nv = dv8.getUint32(0, true), ni = dv8.getUint32(4, true);
        const xyz = new Int16Array(bytes.buffer, 8, nv * 3), nrm = new Int8Array(bytes.buffer, 8 + nv * 6, nv * 4), idx = new Uint16Array(bytes.buffer, 8 + nv * 10, ni);
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), cols = m.colors.map(h => lin(h));
        for (let i = 0; i < nv; i++) {
          for (let k = 0; k < 3; k++) { pos[i * 3 + k] = xyz[i * 3 + k] / 200 * S; nor[i * 3 + k] = nrm[i * 4 + k] / 127; }
          cols[nrm[i * 4 + 3]].toArray(col, i * 3);
        }
        const geo = new T3.BufferGeometry();
        geo.setAttribute('position', new T3.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T3.BufferAttribute(nor, 3)); geo.setAttribute('color', new T3.BufferAttribute(col, 3));
        geo.setIndex(new T3.BufferAttribute(idx, 1));
        const M = INDEX[sid];
        // the middle and half depth of the body where a limb joins it, so limbs stay hidden inside thin kuih
        const depth = (x, y) => { let lo = 99, hi = -99; for (let i = 0; i < nv; i++) if (Math.hypot(Math.abs(xyz[i * 3] / 200) - x, xyz[i * 3 + 1] / 200 - y) < 5) { const z = xyz[i * 3 + 2] / 200; lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi > lo ? [(lo + hi) / 2, (hi - lo) / 2] : [0, 99]; };
        return { geo, hip: depth(9, 8), arm: depth(M.shoulder[0] - 3, 100 - M.shoulder[1]), over: overMap(pos, idx), band: (y, h, out) => bandShape(pos, idx, y, h, out), wrap: bandShape(pos, idx, (M.shoulder[1] + M.eye) / 2 + 9, 12, 0) };
      }));
    }
    // How far forward an arm must be to pass in front of the body at a point: the front surface, widened by the arm and blurred,
    // so an arm that moves across slides over the edge instead of jumping.
    const OW = 64, OH = 80;   // cells of 2.5 units; x from -80, y from -40
    function overMap(pos, idx) {
      const cell = 2.5, raw = new Float32Array(OW * OH), P3 = [0, 1, 2].map(() => [0, 0, 0]);
      for (let t = 0; t < idx.length; t += 3) {
        for (let q = 0; q < 3; q++) { const i = idx[t + q] * 3; P3[q][0] = pos[i] / S; P3[q][1] = 100 - pos[i + 1] / S; P3[q][2] = pos[i + 2] / S; }
        const [a, b, c] = P3, n = Math.min(24, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(a[0] - c[0], a[1] - c[1])) / 2) || 1);
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const u = i / n, w = j / n, k = 1 - u - w, at = Math.round((a[0] * k + b[0] * u + c[0] * w + 80) / cell) + OW * Math.round((a[1] * k + b[1] * u + c[1] * w + 40) / cell);
          if (at >= 0 && at < raw.length) raw[at] = Math.max(raw[at], a[2] * k + b[2] * u + c[2] * w);
        }
      }
      const pass = (src, r, fn) => { const out = new Float32Array(src.length); for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) { let v = 0, n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const p = y + j, q = x + i; const z = p < 0 || q < 0 || p >= OH || q >= OW ? 0 : src[p * OW + q]; v = fn ? Math.max(v, z) : v + z; n++; } out[y * OW + x] = fn ? v : v / n; } return out; };
      const map = pass(pass(raw, 3, true), 2, false).map(z => (z > 0.5 ? z + ARM + 0.5 * Math.min(1, z / 6) : 0) * Math.min(1, z / 8));
      return (x, y) => {   // x from the centre line; smooth between cells
        const gx = clamp((x + 80) / cell, 0, OW - 1.01), gy = clamp((y + 40) / cell, 0, OH - 1.01), i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, o = j * OW + i;
        return (map[o] * (1 - fx) + map[o + 1] * fx) * (1 - fy) + (map[o + OW] * (1 - fx) + map[o + OW + 1] * fx) * fy;
      };
    }
    // A band round the body at a height, following its real outline: headbands sit snugly on round, square and ring-shaped kuih.
    function bandShape(pos, idx, y, h, out) {
      const N2 = 72, rad = new Float32Array(N2);
      for (const yy of [y - h / 2, y - h / 4, y, y + h / 4, y + h / 2]) {
        const w = (100 - yy) * S;
        for (let t = 0; t < idx.length; t += 3) {
          const cut = [];
          for (let q = 0; q < 3; q++) {
            const i = idx[t + q] * 3, j = idx[t + (q + 1) % 3] * 3, a = pos[i + 1] - w, b = pos[j + 1] - w;
            if (a > 0 !== b > 0) { const f = a / (a - b); cut.push([(pos[i] + (pos[j] - pos[i]) * f) / S, (pos[i + 2] + (pos[j + 2] - pos[i + 2]) * f) / S]); }
          }
          if (cut.length < 2) continue;
          const n = Math.ceil(Math.hypot(cut[0][0] - cut[1][0], cut[0][1] - cut[1][1])) + 1;
          for (let k = 0; k <= n; k++) { const x = cut[0][0] + (cut[1][0] - cut[0][0]) * k / n, z = cut[0][1] + (cut[1][1] - cut[0][1]) * k / n, s = Math.round(Math.atan2(x, z) / (2 * Math.PI) * N2 + N2) % N2; rad[s] = Math.max(rad[s], Math.hypot(x, z)); }
        }
      }
      const max = Array.from(rad, (r, i) => Math.max(rad[(i + N2 - 2) % N2], rad[(i + N2 - 1) % N2], r, rad[(i + 1) % N2], rad[(i + 2) % N2]) || 20);
      const r2 = max.map((r, i) => (max[(i + N2 - 1) % N2] + 2 * r + max[(i + 1) % N2]) / 4);   // tight, but smooth over bumps and petals
      const at = a => { const f = (a / (2 * Math.PI) * N2 + N2 * 4) % N2, i = Math.floor(f); return (r2[i] * (1 - (f - i)) + r2[(i + 1) % N2] * (f - i)) + out; };
      return { at, y, point: (a, dy, more) => [Math.sin(a) * (at(a) + (more || 0)), y + (dy || 0), Math.cos(a) * (at(a) + (more || 0))] };
    }

    /* ---------- clothing overlays shared across colour variants ---------- */
    function picture(svg) {
      return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    }
    const clothes = new Map();
    function art(sid, outfit) {
      if (!outfit) return Promise.resolve(null);
      const key = sid + '|' + outfit;
      if (!clothes.has(key)) clothes.set(key, picture(R.clothesSVG(sid, outfit, INDEX[sid].eye + 21, 512)).then(img => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
        canvas.getContext('2d').drawImage(img, 0, 0);
        const texture = new T3.CanvasTexture(canvas);
        texture.wrapS = T3.MirroredRepeatWrapping;   // sRGB is decoded in the shader (food.js)
        return texture;
      }));
      return clothes.get(key);
    }

    /* ---------- festive hats, in 3D ----------
       Built in drawing units. Caps sit on top of the head; bands follow the kuih's own outline just above its eyes. */
    const lin = hex => new T3.Color(hex).convertSRGBToLinear();
    const vinyl = (hex, opts) => new T3.MeshPhongMaterial(Object.assign({ color: lin(hex), shininess: 34, specular: new T3.Color(0x222222) }, opts));
    function hat3d(outfit, sid, sh) {
      if (!outfit) return null;
      const M = INDEX[sid], g = new T3.Group(), Z = 1.22;   // Z: hat size
      const add = (geo, hex, opts) => { const m = new T3.Mesh(geo, vinyl(hex, opts)); g.add(m); return m; };
      const V = p => new T3.Vector3(p[0] * S, (100 - p[1]) * S, p[2] * S);
      // a cap sits where the head is as wide as the cap, or near the top of a pointed kuih; no deeper than the head
      const base = r => { let i = M.rows.findIndex(w => w[0] >= r * 0.92); if (i < 0) i = 99; return M.top + Math.min(i, 9) + 0.5; };
      const deep = (r, y) => clamp((girthAt(sid, y + 3, 1) + 2) / r, 0.62, 1);
      const ball = (p, r, hex) => { const geo = new T3.SphereGeometry(r * S, 14, 10); const m = add(geo, hex); m.position.copy(V(p)); return m; };
      const ring = (y, r, tube, hex, z) => { const geo = new T3.TorusGeometry(r * S, tube * S, 12, 44); geo.rotateX(Math.PI / 2); geo.scale(1, 1, z); geo.translate(0, (100 - y) * S, 0); return add(geo, hex); };
      const cap = (r0, r1, h, hex) => { const b = base(r1), z = deep(r1, b), geo = new T3.CylinderGeometry(r0 * S, r1 * S, h * S, 40); geo.scale(1, 1, z); geo.translate(0, (100 - b + h / 2) * S, 0); add(geo, hex); return [b, z]; };
      const texture = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.wrapS = T3.RepeatWrapping; return t; };
      // a flat strip round the head, h tall and 1.6 thick
      function strap(B, h, map, hex) {
        const n = 72, prof = [[0, h / 2], [1.2, h / 2 - .3], [1.6, h / 2 - 1], [1.6, 1 - h / 2], [1.2, .3 - h / 2], [0, -h / 2]], pos = [], uv = [], idx = [];
        for (let i = 0; i <= n; i++) prof.forEach(([o, dy]) => { const p = V(B.point(i / n * 2 * Math.PI, dy, o)); pos.push(p.x, p.y, p.z); uv.push(i / n, .5 - dy / h); });
        const k = prof.length;
        for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
        return add(geo, map ? '#ffffff' : hex, { map: map || null, side: T3.DoubleSide });
      }
      const brow = (h, low) => sh.band(Math.max(M.top + h / 2 + 1, M.eye - 9 - h / 2 - (low || 0)), h, 0.3);
      function cone(pts, r0, r1, hex, z, map) {   // a cone that bends along a curve (Santa hat, nightcap)
        const curve = new T3.CatmullRomCurve3(pts.map(p => V([p[0], p[1], 0]))), segs = 30, rad = 26, fr = curve.computeFrenetFrames(segs, false), pos = [], uv = [], idx = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs, p = curve.getPointAt(t), r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * S, n = fr.normals[i], b = fr.binormals[i];
          for (let j = 0; j <= rad; j++) {
            const a = j / rad * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
            pos.push(p.x + r * (c * n.x + sn * b.x), p.y + r * (c * n.y + sn * b.y), (p.z + r * (c * n.z + sn * b.z)) * z); uv.push(j / rad, t);
          }
        }
        for (let i = 0; i < segs; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
        const p1 = new T3.Vector3().fromBufferAttribute(geo.attributes.position, (rad + 1) * 3), n1 = new T3.Vector3().fromBufferAttribute(geo.attributes.normal, (rad + 1) * 3);
        if (p1.sub(curve.getPointAt(3 / segs)).dot(n1) < 0) { for (let i = 0; i < idx.length; i += 3) { const k = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = k; } geo.setIndex(idx); geo.computeVertexNormals(); }
        return add(geo, map ? '#ffffff' : hex, { map: map || null, side: T3.DoubleSide });
      }
      if (outfit === 'raya') {   // songkok: black velvet, a little narrower at the top
        const [b, z] = cap(15 * Z, 17 * Z, 13 * Z, '#1C1A1F'); ring(b - 10 * Z, 15.35 * Z, .4, '#3A3642', z);
      } else if (outfit === 'cny') {   // black cap with a red knot and a gold rim
        const r = 16 * Z, b = base(r), z = deep(r, b), geo = new T3.SphereGeometry(r * S, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
        geo.scale(1, .92, z); geo.translate(0, (100 - b) * S, 0); add(geo, '#1C1A1F', { side: T3.DoubleSide });
        ring(b, r, 1.5, '#D7263D', z); ball([0, b - r * .92 - 2.5, 0], 4.2, '#D7263D');
      } else if (outfit === 'kaamatan') {   // siga: woven black band with gold and red, and a pointed flap
        const B = brow(11), tx = texture(256, 64, x => {
          x.fillStyle = '#1F1A17'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#E2B43A'; x.fillRect(0, 10, 256, 5); x.fillRect(0, 22, 256, 5);
          x.strokeStyle = '#D7263D'; x.lineWidth = 5; x.beginPath(); for (let k = 0; k <= 16; k++) x.lineTo(k * 16, k % 2 ? 36 : 50); x.stroke();
        });
        tx.repeat.set(4, 1); strap(B, 11, tx);
        const flap = new T3.Shape([[-7, 0], [8, 0], [13, 21], [3, 11]].map(p => new T3.Vector2(p[0] * S, p[1] * S)));
        const fg = new T3.ExtrudeGeometry(flap, { depth: 1.6 * S, bevelEnabled: true, bevelThickness: .4 * S, bevelSize: .5 * S, bevelSegments: 2 }), a = .75, p = V(B.point(a, -3, .2));
        fg.rotateY(a); fg.translate(p.x, p.y, p.z); add(fg, '#1F1A17');
        const gl2 = new T3.TubeGeometry(new T3.LineCurve3(V([0, 100, 0]).add(new T3.Vector3(8.5 * S, 1 * S, 1.6 * S)), new T3.Vector3(13 * S, 20 * S, 1.6 * S)), 1, .8 * S, 6); gl2.rotateY(a); gl2.translate(p.x, p.y, p.z); add(gl2, '#E2B43A');
      } else if (outfit === 'xmas' || outfit === 'pyjama') {   // Santa hat, or the floppy nightcap (it droops the other way)
        const santa = outfit === 'xmas', r = (santa ? 18 : 18.5) * Z, b = base(r), z = deep(r, b), m = santa ? 1 : -1, P2 = (dx, dy) => [m * dx * Z, b + dy * Z];
        cone(santa ? [P2(0, 1), P2(3, -13), P2(11, -21), P2(23, -14), P2(28, -5)] : [P2(0, 1), P2(3, -13), P2(11, -19), P2(26, -14), P2(31, 1)], r, 2.4, santa ? '#D7263D' : '#5C6BC0', z,
          santa ? null : texture(64, 256, x => { x.fillStyle = '#5C6BC0'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#C5CAE9'; for (let k = 0; k < 6; k++) x.fillRect(0, k * 44 + 16, 64, 14); }));
        ring(b, r, santa ? 4.4 : 3.2, santa ? '#FFFDF5' : '#C5CAE9', z);
        const tip = santa ? P2(29.5, -2) : P2(32, 5); ball([tip[0], tip[1], 0], 5.4, santa ? '#FFFDF5' : '#FFF3B0');
      } else if (outfit === 'merdeka') {   // red and white headband, knotted at the side with two ribbons
        const B = brow(7), a = 1.5;
        strap(B, 7, texture(8, 64, x => { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 8, 64); x.fillStyle = '#CC0001'; x.fillRect(0, 20, 8, 24); }));
        const k = B.point(a, 0, 1.5); ball(k, 3.4, '#CC0001');
        [[9, -2, 14, 8, '#CC0001'], [7, 4, 8, 17, '#FFFFFF']].forEach(([x1, y1, x2, y2, hex]) => {
          const c = new T3.QuadraticBezierCurve3(V(k), V([k[0] + x1, k[1] + y1, k[2]]), V([k[0] + x2, k[1] + y2, k[2]])), geo = new T3.TubeGeometry(c, 14, 1.9 * S, 10, false);
          add(geo, hex); const e = ball([k[0] + x2, k[1] + y2, k[2]], 1.9, hex); e.scale.z = 1;
        });
      } else if (outfit === 'gawai') {   // beaded band and three hornbill feathers behind it
        const B = brow(7), n = 26;
        strap(B, 7, null, '#D7263D');
        for (let i = 0; i < n; i++) ball(B.point(i / n * Math.PI * 2, 0, 1.4), 1.7, ['#F4C542', '#1F1A17', '#FFFDF5'][i % 3]);
        const back = -B.at(Math.PI) * .55, h = B.y - M.top;
        [[-11, 26, 16], [0, 33, 0], [11, 26, -16]].forEach(([dx, up, r]) => {
          const H = h + up, W = 5.2, fs = new T3.Shape().moveTo(-W * .6 * S, 0).quadraticCurveTo(-W * 1.5 * S, H * .62 * S, 0, H * S).quadraticCurveTo(W * 1.5 * S, H * .62 * S, W * .6 * S, 0).lineTo(-W * .6 * S, 0);
          const tip = new T3.Shape().moveTo(-W * .93 * S, H * .66 * S).quadraticCurveTo(-W * .6 * S, H * .85 * S, 0, H * 1.01 * S).quadraticCurveTo(W * .6 * S, H * .85 * S, W * .93 * S, H * .66 * S).lineTo(-W * .93 * S, H * .66 * S);
          const put = (s, d, hex) => { const geo = new T3.ExtrudeGeometry(s, { depth: d * S, bevelEnabled: true, bevelThickness: .3 * S, bevelSize: .4 * S, bevelSegments: 2 }); geo.translate(0, 0, -d / 2 * S); geo.rotateZ(r * Math.PI / 180); geo.translate(dx * S, (100 - B.y) * S, back * S); add(geo, hex); };
          put(fs, 1, '#FFFDF5'); put(tip, 1.9, '#1F1A17');
        });
      } else if (outfit === 'deepavali') {   // a jasmine garland round the head, and a pottu between the eyes
        const B = brow(6), round = 2 * B.at(1) * Math.PI, n = Math.round(round / 6.2);
        for (let i = 0; i < n; i++) { const m = ball(B.point(i / n * Math.PI * 2, i % 2 ? .8 : -.8, 1.6), i ? 3.5 : 4.4, i ? '#FFFDF5' : '#F7931E'); m.scale.y = .92; }
        const f = M.face, dot = ball([0, M.eye - 5.5, f.z - f.mouth * .5 + .3], 2.4, '#D7263D'); dot.scale.z = .6;
      } else return null;
      return g;
    }

    /* ---------- 1.14.0: what the kuih holds, in 3D ----------
       Built round the hand, in drawing units, from the drawn props in mascot.js; one of each per kuih character. */
    const OUTFIT_PROP = { raya: 'ketupat', cny: 'orange', deepavali: 'diya', merdeka: 'flag', malaysiaday: 'flag', xmas: 'present' };
    let flagTex = null;
    function prop3d(name) {
      const g = new T3.Group();
      const add = (geo, hex, mat) => { const m = new T3.Mesh(geo, mat || vinyl(hex)); g.add(m); return m; };
      const at = (geo, x, y, z) => { geo.translate(x * S, -y * S, (z || 0) * S); return geo; };
      const glass = tilt => {   // a tumbler, with water in the lower part that stays level when it tips
        add(at(new T3.CylinderGeometry(8 * S, 6.6 * S, 15 * S, 24), 0, 3.2), '#4FB8EA');
        const wall = add(new T3.CylinderGeometry(9.2 * S, 7.4 * S, 24 * S, 28, 1, true), '', vinyl('#EAF6FB', { side: T3.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false })); wall.renderOrder = 2;
        const rim = new T3.TorusGeometry(9.2 * S, .7 * S, 8, 30); rim.rotateX(Math.PI / 2); add(at(rim, 0, -12), '#DDF0F8');
        const foot = new T3.CylinderGeometry(7.4 * S, 7.2 * S, 2 * S, 28); add(at(foot, 0, 12), '#DDF0F8');
        if (tilt) g.rotation.z = tilt * Math.PI / 180;
      };
      if (name === 'glass') { glass(0); g.position.set(0, 9 * S, HAND * .9 * S); }
      else if (name === 'sip') { glass(58); g.position.set(-10 * S, 5 * S, 3 * S); }
      else if (name === 'flag') {   // pole, gold knob and the Jalur Gemilang, waving a little
        // the pole leans in over the shoulder, so the whole flag stays in the picture
        const lean = .34, pole = new T3.CylinderGeometry(1.4 * S, 1.4 * S, 60 * S, 10); pole.translate(0, 17 * S, 0); pole.rotateZ(Math.atan(lean)); add(pole, '#7A4A22');
        const knob = add(new T3.SphereGeometry(2.6 * S, 12, 10), '#F4C542'); knob.position.set(-46 * lean * S, 45 * S, 0);
        const cloth = new T3.PlaneGeometry(34 * S, 17 * S, 16, 4); cloth.translate(17 * S + 1.2 * S, (42 - 8.5) * S, 0);
        const p = cloth.attributes.position;
        for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - 1.2 * S) / (34 * S), h = p.getY(i); p.setX(i, p.getX(i) - h * lean); p.setZ(i, Math.sin(u * Math.PI * 1.7) * 2.6 * S * u); p.setY(i, h - u * 1.6 * S); }
        cloth.computeVertexNormals();
        const mat = new T3.MeshBasicMaterial({ color: 0xffffff, side: T3.DoubleSide });
        if (flagTex) mat.map = flagTex;
        else picture(R.flagSVG(32, 256)).then(img => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; c.getContext('2d').drawImage(img, 0, 0, 256, 128); flagTex = new T3.CanvasTexture(c); flagTex.encoding = T3.sRGBEncoding; mat.map = flagTex; mat.needsUpdate = true; ALL.forEach(v => { v.dirty = true; }); wake(); }, () => {});
        g.add(new T3.Mesh(cloth, mat));
      } else if (name === 'ketupat') {   // woven palm-leaf parcel with its tail
        const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#9BC45A' : '#6E9C38'; x.fillRect(i * 16, j * 16, 16, 16); }
        const map = new T3.CanvasTexture(c); map.encoding = T3.sRGBEncoding;
        const d = new T3.BoxGeometry(18 * S, 18 * S, 11 * S, 6, 6, 4), q = d.attributes.position;   // a cushion: thinner towards its edges
        for (let i = 0; i < q.count; i++) { const e = Math.max(Math.abs(q.getX(i)), Math.abs(q.getY(i))) / (9 * S); q.setZ(i, q.getZ(i) * (1 - .55 * e * e)); }
        d.computeVertexNormals(); d.rotateZ(Math.PI / 4); add(d, '', vinyl('#ffffff', { map }));
        [2.5, -3.5].forEach(k => add(new T3.TubeGeometry(new T3.QuadraticBezierCurve3(new T3.Vector3(0, -12 * S, 0), new T3.Vector3(k * S, -19 * S, 0), new T3.Vector3(-k * S, -26 * S, 0)), 12, 1.2 * S, 8), '#9BC45A'));
        g.position.set(0, -11 * S, HAND * .8 * S);
      } else if (name === 'orange') {   // mandarin orange with a leaf
        const o = new T3.SphereGeometry(10.5 * S, 24, 18); o.scale(1, .9, 1); add(o, '#F7931E');
        const leaf = new T3.SphereGeometry(4.4 * S, 12, 8); leaf.scale(1.4, 0.35, 0.8); leaf.rotateZ(.4); add(at(leaf, 5, -10), '#5FA046');
        add(at(new T3.CylinderGeometry(.9 * S, .9 * S, 4 * S, 8), 0, -10), '#5E7A34');
        g.position.set(0, 13 * S, 3 * S);
      } else if (name === 'diya') {   // clay lamp with its flame
        const bowl = new T3.SphereGeometry(12.5 * S, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); bowl.scale(1, 0.62, 1); add(bowl, '#B5652B');
        const rim = new T3.TorusGeometry(12 * S, 1.3 * S, 8, 32); rim.rotateX(Math.PI / 2); add(rim, '#CF7F3E');
        const oil = new T3.CylinderGeometry(11.4 * S, 11.4 * S, 1 * S, 28); add(oil, '#F0C24B');
        const drop = (r, hex, z) => { const f = new T3.LatheGeometry([[0, 0], [.75, .25], [1, .7], [.7, 1.4], [.3, 2.1], [0, 2.7]].map(p => new T3.Vector2(p[0] * r * S, p[1] * r * S)), 16); add(at(f, 0, -1, z), '', new T3.MeshBasicMaterial({ color: lin(hex) })); };
        drop(4.6, '#FF9A1F', 0); drop(2.6, '#FFE27A', 2.6);
        g.position.set(0, 15 * S, 2 * S);
      } else if (name === 'present') {   // wrapped box with a ribbon and bow
        add(new T3.BoxGeometry(20 * S, 18 * S, 18 * S), '#2E8B57');
        add(new T3.BoxGeometry(20.6 * S, 18.6 * S, 3.4 * S), '#F4C542'); add(new T3.BoxGeometry(3.4 * S, 18.6 * S, 18.6 * S), '#F4C542');
        [-1, 1].forEach(k => { const b = new T3.TorusGeometry(3.4 * S, 1.3 * S, 8, 18); b.scale(1.2, .8, 1); b.rotateZ(k * -.5); add(at(b, k * 4, -11.5), '#F4C542'); });
        g.position.set(0, 16 * S, 2 * S);
      } else return null;
      const holder = new T3.Group(); holder.add(g);
      return holder;
    }
    function holding(c, name, hand) {
      c.props = c.props || {};
      if (name && !(name in c.props)) { c.props[name] = prop3d(name); if (c.props[name]) c.body.add(c.props[name]); }
      for (const k in c.props) if (c.props[k]) c.props[k].visible = k === name;
      if (name && c.props[name]) c.props[name].position.copy(hand);
    }

    /* ---------- the face: eyes, mouth and cheeks as small shapes on the surface; each expression shows its own set ---------- */
    function face3d(sid) {
      const M = INDEX[sid], f = M.face, g = new T3.Group(), sets = {}, ink = vinyl('#2a1b18', { shininess: 80, specular: new T3.Color(0x444444) });
      // how far back the surface is at |x|, through the measured points
      const marks = [[0, f.mouth], [6.5, f.corner], [12.5, f.eye], [f.cheek[0], Math.max(f.eye, f.cheek[2])]];
      const depth = x => { x = Math.abs(x); let i = 1; while (i < marks.length - 1 && x > marks[i][0]) i++; const [a, b] = [marks[i - 1], marks[i]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1.2); };
      const V = (x, y, up) => new T3.Vector3(x * S, (100 - M.eye - y) * S, (f.z - depth(x) + up) * S);   // y down from the eyes
      const group = (kind, name) => { const s = new T3.Group(); s.visible = false; g.add(s); (sets[kind] = sets[kind] || {})[name] = s; return s; };
      const line = (s, pts, r) => {
        const c = new T3.CatmullRomCurve3(pts.map(p => V(p[0], p[1], .5))); s.add(new T3.Mesh(new T3.TubeGeometry(c, 20, (r || 1.4) * S, 10, false), ink));
        [0, 1].forEach(t => { const b = new T3.Mesh(new T3.SphereGeometry((r || 1.4) * S, 10, 8), ink); b.position.copy(c.getPoint(t)); s.add(b); });
      };
      const orb = (s, x, y, up, r, mat) => { const m = new T3.Mesh(new T3.SphereGeometry(1, 22, 16), mat); m.position.copy(V(x, y, up)); m.scale.set(r[0] * S, r[1] * S, r[2] * S); s.add(m); return m; };
      const white = vinyl('#ffffff', { emissive: new T3.Color(0x666666) }), rosy = vinyl(sid === 'huat' ? '#f0507a' : '#ff7f9b', { shininess: 8 }), tongue = vinyl('#E86A8A');
      const open = group('eyes', ''), happy = group('eyes', 'happy'), shut = group('eyes', 'closed'), droopy = group('eyes', 'droopy');
      for (const k of [-1, 1]) {
        const x = k * 12.5;
        orb(open, x, 0, -1, [4.75, 6.5, 4.75], ink); orb(open, x - 1.5, -2.6, 2.6, [1.9, 1.9, 1.5], white);
        line(happy, [[x - 5, 1.6], [x - 2.8, -1.8], [x, -3], [x + 2.8, -1.8], [x + 5, 1.6]], 1.6);
        line(shut, [[x - 5, .6], [x, 2.2], [x + 5, .6]], 1.6);
        orb(droopy, x, 2.4, -1.6, [4.4, 3.4, 4], ink); line(droopy, [[x - k * 5.4, -1.6], [x, -.2], [x + k * 5.6, 2.6]], 1.6);   // heavy lids, lower at the outside
        const c = orb(g, k * f.cheek[0], f.cheek[1], 0, [5.2, 3.5, 1.5], rosy); c.position.z = (f.z - f.cheek[2] + .1) * S; c.rotation.y = k * f.cheek[3] * Math.PI / 180;
      }
      line(group('mouth', 'smile'), [[-6.5, 7.5], [-3.8, 11], [0, 12.4], [3.8, 11], [6.5, 7.5]]);
      line(group('mouth', 'flat'), [[-5, 10.5], [0, 10.7], [5, 10.5]]);
      line(group('mouth', 'sad'), [[-6, 12.6], [-3.4, 10.2], [0, 9.2], [3.4, 10.2], [6, 12.6]]);
      const yawn = group('mouth', 'yawn'); orb(yawn, 0, 12, -.6, [5.2, 6.8, 2.6], ink); orb(yawn, 0, 15, .6, [3.2, 2.5, 1.8], tongue);
      group('mouth', 'none');
      return { g, show(eyes, mouth) { for (const k in sets.eyes) sets.eyes[k].visible = k === (sets.eyes[eyes] ? eyes : ''); for (const k in sets.mouth) sets.mouth[k].visible = k === (sets.mouth[mouth] ? mouth : 'smile'); } };
    }

    /* ---------- a kuih character, one per kuih + outfit + golden look, shared by all its pictures ---------- */
    // An arm or a leg: a soft tube that bends at the elbow or knee, with a mitten hand (and thumb) or a shoe.
    const RINGS = 14, SIDES = 12;
    function limb(foot, side) {
      const g = new T3.Group(), n = RINGS + 1, geo = new T3.BufferGeometry(), idx = [], r = foot ? LEG : ARM;
      geo.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * SIDES * 3), 3)); geo.setAttribute('normal', new T3.BufferAttribute(new Float32Array(n * SIDES * 3), 3));
      for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
      geo.setIndex(idx);
      const tube = new T3.Mesh(geo, limbMat); tube.frustumCulled = false; g.add(tube);
      const cap = new T3.Mesh(ballGeo, limbMat); cap.scale.setScalar(r * S); g.add(cap);
      const end = new T3.Mesh(foot ? shoeGeo : ballGeo, limbMat); if (!foot) end.scale.setScalar(HAND * S); g.add(end);
      let thumb = null; if (!foot) { thumb = new T3.Mesh(ballGeo, limbMat); g.add(thumb); }
      return { g, geo, cap, end, thumb, foot, side, r, pts: Array.from({ length: n }, () => new T3.Vector3()) };
    }
    // The model and clothes load in the background straight away; the character is put together later, one per frame (see loop).
    const CHARS = {};
    function character(sid, outfit, golden) {
      const key = sid + '|' + (outfit || '') + '|' + (golden ? 1 : 0);
      if (!CHARS[key]) {
        const c = CHARS[key] = { key, sid, outfit, golden, ready: false };
        Promise.all([shape(sid), art(sid, outfit)]).then(([sh, tex]) => { c.sh = sh; c.tex = tex; c.loaded = true; wake(); }, () => { c.failed = true; });
      }
      return CHARS[key];
    }
    function build(c) {
      const sid = c.sid, sh = c.sh, wear = c.outfit === 'malaysiaday' ? 'merdeka' : c.outfit;
      c.root = new T3.Group(); c.body = new T3.Group(); c.squash = new T3.Group();
      c.body.matrixAutoUpdate = false;
      c.root.add(c.body); c.body.add(c.squash);
      c.squash.add(new T3.Mesh(sh.geo, food.material(sid, c.tex, c.golden)));
      const hat = hat3d(wear, sid, sh); if (hat) c.squash.add(hat);
      c.face = face3d(sid); c.squash.add(c.face.g);
      c.arms = [limb(false, -1), limb(false, 1)]; c.legs = [limb(true, -1), limb(true, 1)];
      c.arms.forEach(l => c.body.add(l.g)); c.legs.forEach(l => c.root.add(l.g));
      c.root.visible = false; scene.add(c.root);
      c.ready = true;
    }

    /* ---------- poses ---------- */
    const N = 44;   // arms 2x3 points x (x, y, z), legs the same, then the body: translate x, y, rotation, scale x, y; then (1.14.0) depth, turn, lean
    const three = a => (a.length >= 3 ? a.slice(0, 3) : [a[0], [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], a[1]]);
    // an SVG transform list as a matrix [a, b, c, d, e, f]
    const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
    function svgMatrix(str) {
      let M = [1, 0, 0, 1, 0, 0];
      String(str || '').replace(/(translate|rotate|scale)\s*\(([^)]*)\)/g, (_, f, args) => {
        const n = args.trim().split(/[\s,]+/).map(Number);
        if (f === 'translate') M = mul(M, [1, 0, 0, 1, n[0] || 0, n[1] || 0]);
        else if (f === 'scale') M = mul(M, [n[0], 0, 0, n.length > 1 ? n[1] : n[0], 0, 0]);
        else {
          const a = (n[0] || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), cx = n[1] || 0, cy = n[2] || 0;
          M = mul(mul(mul(M, [1, 0, 0, 1, cx, cy]), [co, si, -si, co, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
        }
        return '';
      });
      return M;
    }
    const TO_W = [S, 0, 0, -S, -60 * S, 100 * S], FROM_W = [1 / S, 0, 0, -1 / S, 60, 100];
    // Fit one arm point to a kuih's shape (x from the centre line, y down). q: 0 shoulder, 1 elbow, 2 hand.
    function fitArm(v, q, x, y, front) {
      const M = INDEX[v.sid], K = v.K, r = q === 2 ? HAND : ARM;
      const drawn = y;
      x += K.d * clamp(x / 27, -1, 1); y += K.armDy;
      if (!q) return [x, y];
      if (q === 2 && !front) {
        y -= smooth(26, 18, Math.abs(x)) * Math.max(0, y - (M.top + M.rows.length - 17));   // hands on the belly
        const brow = smooth(26, 34, drawn) * smooth(50, 42, drawn) * smooth(27, 21, Math.abs(x) - K.d);   // a hand shading the eyes
        y += (M.eye - 16 - y) * brow; x += ((x < 0 ? -21 : 21) - x) * brow;
      }
      let w = Math.max(girthAt(v.sid, y - 7), girthAt(v.sid, y)), ax = Math.abs(x);
      const sgn = x < 0 ? -1 : 1;
      // a hand on the head rests on top of it, not inside
      const over = q === 2 && !front ? smooth(M.eye - 24, M.eye - 34, y) * smooth(w + 4, w - 6, ax) : 0;
      if (over) { y += (Math.min(y, M.top - 1) - y) * over; w *= 1 - over; }
      // beside the body: clear of its side
      if (w && !front) x = sgn * (ax += smooth(.7 * w, .95 * w, ax) * Math.max(0, w + r + 1 - ax));
      // across the front: below the smile
      if (!front) y += smooth(w + 10, w - 2, ax) * smooth(M.eye - 14, M.eye - 4, y) * Math.max(0, M.eye + 15 + r - y);
      else if (q === 2 && ax < 7 && y > M.eye + 20) x = sgn * 7;   // palms together
      return [x, y];
    }
    const FLAG_ARM = [[87, 60], [100, 48], [104, 34]];
    function setTarget(v, p) {
      const T = v.T, arms = p.arms || R.IDLE_ARMS, legs = p.legs || R.IDLE_LEGS;
      // what the right hand holds: the pose's own prop wins over a festive one (as in the drawing)
      v.prop = p.prop || (!p.front && OUTFIT_PROP[v.outfit]) || null;
      const rh = arms[1][arms[1].length - 1], lift = v.prop === 'flag' ? smooth(24, 6, Math.hypot(rh[0] - 97, rh[1] - 88)) : 0;
      let o = 0;
      for (let l = 0; l < 2; l++) {
        const a = three(arms[l]);
        for (let q = 0; q < 3; q++) {
          let [ax, ay] = a[q];
          // a flag is held up, where it can fly clear of the face
          if (l && lift) { ax += (FLAG_ARM[q][0] - ax) * lift; ay += (FLAG_ARM[q][1] - ay) * lift; }
          let [x, y] = fitArm(v, q, ax - 60, ay, !!p.front);
          if (l && q === 2 && (lift || p.prop === 'flag')) x += (Math.min(x, 42) - x) * (lift || 1);
          T[o++] = 60 + clamp(x, -66, 66); T[o++] = y; T[o++] = 0;   // wide pastries reach past the frame during arm circles
        }
      }
      for (let l = 0; l < 2; l++) { const a = three(legs[l]); for (let q = 0; q < 3; q++) { T[o++] = a[q][0] + (l ? 1 : -1); T[o++] = a[q][1]; T[o++] = 0; } }
      const M = mul(mul(TO_W, svgMatrix(p.body)), FROM_W), sx = Math.hypot(M[0], M[1]) || 1;
      T[36] = M[4]; T[37] = M[5]; T[38] = Math.atan2(M[1], M[0]); T[39] = sx; T[40] = (M[0] * M[3] - M[1] * M[2]) / sx;
      T[41] = 0; T[42] = 0; T[43] = 0;
      v.face = p.face || ''; v.mouth = p.mouth || 'smile';
    }

    /* ---------- drawing one picture ---------- */
    const M3a = new T3.Matrix4(), M3b = new T3.Matrix4();
    const UP = new T3.Vector3(0, 1, 0), dv = new T3.Vector3(), side = new T3.Vector3(), nx = new T3.Vector3(), nz = new T3.Vector3(), P = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
    // Lay a limb along its three points (drawing units), with a soft bend at the middle one. Arms also drape over the body.
    function place(l, X, off, c, front) {
      for (let q = 0; q < 3; q++) P[q].set(X[off + q * 3] - 60, 100 - X[off + q * 3 + 1], X[off + q * 3 + 2]);
      const n = RINGS, [A, B, C] = P, soft = .62, M = INDEX[c.sid], low = M.eye + 15 + l.r;
      let over = null, cross = 0;
      const [mid, half] = l.foot ? c.sh.hip : c.sh.arm, slim = clamp((half - 1.6) / l.r, .4, 1); if (half < 10) A.z += mid;
      if (l.foot) { A.x = Math.sign(A.x) * Math.min(Math.abs(A.x), girthAt(c.sid, 100) - LEG); A.y += half < 10 ? 1.5 : 7; }   // hips well inside the body (just inside a thin, lacy one, or they show through)
      else {   // how much the arm comes in over the body, rather than hanging beside it
        const w = girthAt(c.sid, 100 - A.y), inner = q => l.side * P[q].x + 6 * Math.max(0, P[q].y - 94 + M.top);
        cross = smooth(w + 9, w - 18, Math.min(inner(1), inner(2))); if (cross) over = c.sh.over;
      }
      l.pts.forEach((p, i) => {   // straight, a rounded corner, straight
        const t = i / n, a = 1 - soft, b = soft;
        if (t < .3) p.copy(A).lerp(B, t / .3 * a);
        else if (t > .7) p.copy(B).lerp(C, b + (t - .7) / .3 * a);
        else { const u = (t - .3) / .4; dv.copy(A).lerp(B, a); side.copy(B).lerp(C, b); p.copy(dv).multiplyScalar((1 - u) * (1 - u)).addScaledVector(B, 2 * u * (1 - u)).addScaledVector(side, u * u); }
        if (!over) return;
        const y = 100 - p.y, bend = clamp(t / .3, 0, 1) * cross;
        if (!front) p.y -= smooth(40, 24, Math.abs(p.x)) * smooth(M.eye - 14, M.eye - 4, y) * Math.max(0, low - y) * bend;   // below the smile
      });
      if (over) {
        const L = l.pts;
        for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) { L[i].x = (L[i - 1].x + 2 * L[i].x + L[i + 1].x) / 4; L[i].y = (L[i - 1].y + 2 * L[i].y + L[i + 1].y) / 4; }   // rounder bends
        // from the shoulder, round the side of the body to the front
        const m = Math.round(n * .4), Q = L[m], qz = Math.max(Q.z, over(Q.x, 100 - Q.y), 1), a1 = Math.atan2(Q.x, qz);
        const gap = Math.max(0, Math.hypot(Q.x, qz) - c.sh.wrap.at(a1) - ARM);   // easing out to an elbow held wider than the body (a brim)
        for (let i = 1; i < m; i++) {
          const a = l.side * Math.PI / 2 + (a1 - l.side * Math.PI / 2) * i / m, rad = c.sh.wrap.at(a) + ARM + gap * i / m, k = cross * smooth(0, .07, i / n);
          L[i].x += (Math.sin(a) * rad - L[i].x) * k; L[i].z += (Math.cos(a) * rad - L[i].z) * k;
        }
        for (let i = m; i <= n; i++) L[i].z = Math.max(L[i].z, over(L[i].x, 100 - L[i].y) * cross);
        for (let k = 0; k < 2; k++) for (let i = 1; i < n; i++) L[i].z = Math.max(L[i].z, (L[i - 1].z + L[i + 1].z) / 2);   // no dents
      }
      const pos = l.geo.attributes.position, nor = l.geo.attributes.normal;
      for (let i = 0; i <= n; i++) {
        dv.subVectors(l.pts[Math.min(n, i + 1)], l.pts[Math.max(0, i - 1)]).normalize();
        nx.set(0, 0, 1).addScaledVector(dv, -dv.z); if (nx.lengthSq() < .01) nx.set(1, 0, 0); nx.normalize(); nz.crossVectors(dv, nx);
        const r = l.r * (1 - (1 - slim) * smooth(.42, .22, i / n));   // slimmer inside a thin body
        for (let j = 0; j < SIDES; j++) {
          const a = j / SIDES * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = i * SIDES + j, x = nx.x * c + nz.x * s, y = nx.y * c + nz.y * s, z = nx.z * c + nz.z * s;
          nor.setXYZ(k, x, y, z); pos.setXYZ(k, (l.pts[i].x + x * r) * S, (l.pts[i].y + y * r) * S, (l.pts[i].z + z * r) * S);
        }
      }
      pos.needsUpdate = nor.needsUpdate = true;
      l.cap.position.copy(l.pts[0]).multiplyScalar(S); l.cap.scale.setScalar(l.r * slim * S);
      dv.subVectors(l.pts[n], l.pts[n - 2]).normalize();
      l.end.position.copy(l.pts[n]);
      if (l.foot) { side.copy(dv).negate().addScaledVector(UP, .35).normalize(); l.end.quaternion.setFromUnitVectors(UP, side); l.end.position.addScaledVector(side, -2.2); }
      else {
        l.end.position.z += Math.min(3, l.pts[n].z);
        side.set(-l.side, 0, .7); side.addScaledVector(dv, -side.dot(dv)).normalize();   // the thumb, on the inner side
        l.thumb.position.copy(l.end.position).addScaledVector(side, HAND * .92).addScaledVector(dv, HAND * .1).multiplyScalar(S);
        l.thumb.scale.set(3.2 * S, 4.6 * S, 3.2 * S); l.thumb.quaternion.setFromUnitVectors(UP, side.addScaledVector(dv, .9).normalize());
      }
      l.end.position.multiplyScalar(S);
    }
    function draw(v, now) {
      const c = v.ch, r = v.svg.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(r.width / v.vb[2], r.height / v.vb[3]) * dpr, vb = padded(v.vb);
      let w = Math.max(8, Math.round(vb[2] * k)), h = Math.max(8, Math.round(vb[3] * k));
      if (w > MAXW || h > MAXH) { const f = Math.min(MAXW / w, MAXH / h); w = Math.round(w * f); h = Math.round(h * f); }
      if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; }
      // pose the shared character as this picture
      const X = v.X, t = (now - v.t0) / 1000, live = v.live && !reduce() && !saver;
      const co = Math.cos(X[38]), si = Math.sin(X[38]);
      c.body.matrix.set(co * X[39], -si * X[40], 0, X[36], si * X[39], co * X[40], 0, X[37], 0, 0, 1, 0, 0, 0, 0, 1);
      if (X[41] || X[42] || X[43]) {   // a stretch shown in depth: slide back, turn the body, lean back
        M3a.makeRotationX(X[43]); M3b.makeRotationY(X[42]).multiply(M3a).setPosition(0, 0, X[41]);
        c.body.matrix.premultiply(M3b);
      }
      c.body.matrixWorldNeedsUpdate = true;
      const breath = live ? Math.sin(t * 1.8) * 0.01 : 0, sy = 1 + v.sq * 0.05 + breath, sw = 1 / Math.sqrt(sy);
      c.squash.scale.set(sw, sy, sw);
      const bob = live ? 0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 2.6) : 0;   // the drawing's gentle bob, every 2.6 s
      c.root.position.set(0, bob * 3 * S, 0);
      c.root.rotation.set(.14 + v.lookY * 0.2, -.23 + (v.sway && live && !v.lookTX ? Math.sin(t * 0.7) * 0.16 : 0) + v.yaw + v.lookX * 0.45, bob * -0.026);
      // hats, props and arrows are flat, so they fade out while the kuih is turned away and come back as it faces you
      const away = Math.abs(Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw))), fade = away < 0.45 ? '' : String(Math.max(0, 1 - (away - 0.45) / 0.35));
      if (v.fade !== fade) { v.fade = fade; v.svg.querySelectorAll('.k3over,.k3under').forEach(g => { g.style.opacity = fade; }); }
      place(c.arms[0], X, 0, c, v.p.front); place(c.arms[1], X, 9, c, v.p.front); place(c.legs[0], X, 18, c); place(c.legs[1], X, 27, c);
      holding(c, v.prop, c.arms[1].end.position);
      const blink = live && !v.face && v.blinking > now;
      c.face.show(blink ? 'closed' : v.face, v.mouth);
      // a camera that frames the drawing's viewBox exactly, so the flat layers line up
      const D = 40, cx = (vb[0] + vb[2] / 2 - 60) * S, cy = (100 - vb[1] - vb[3] / 2) * S;
      camera.fov = 2 * Math.atan(vb[3] * S / 2 / D) * 180 / Math.PI; camera.aspect = vb[2] / vb[3];
      camera.position.set(cx, cy, D); camera.lookAt(cx, cy, 0); camera.updateProjectionMatrix();
      c.root.visible = true;
      renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.clear();
      renderer.render(scene, camera);
      c.root.visible = false;
      v.ctx.clearRect(0, 0, w, h);
      v.ctx.drawImage(renderer.domElement, 0, MAXH - h, w, h, 0, 0, w, h);
      if (!v.shown) { v.shown = true; v.fo.appendChild(v.canvas); const two = v.svg.querySelector('.k2d'); if (two) two.remove(); v.svg.classList.add('k3on'); }
      return true;
    }

    /* ---------- pictures on the page ---------- */
    const SPECS = new Map();   // what each <svg> returned by lapis3d.svg() should show, until it is on the page
    const VIEWS = new WeakMap(); // the container an <svg> sits in -> its picture, so a new pose in the same place moves smoothly
    const ALL = new Set();
    let seq = 0, raf = 0, last = 0;
    const queue = [];
    const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(es => { es.forEach(e => { const v = e.target.__k3; if (v) v.dirty = true; }); wake(); }) : null;

    function newView(svg, spec) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'display:block;width:100%;height:100%';
      const v = { svg, canvas, ctx: canvas.getContext('2d'), X: new Float32Array(N), V: new Float32Array(N), T: new Float32Array(N), sq: 0, sqv: 0, t0: performance.now(),
        blinkAt: performance.now() + 1500 + Math.random() * 3000, blinking: 0, settle: 0, last: 0, dirty: true, shown: false,
        yaw: 0, yawV: 0, spin: false, yawHome: 0, fric: 1.6, forever: false, lookX: 0, lookY: 0, lookTX: 0, lookTY: 0, looking: false };
      return Object.assign(v, spec);
    }
    function hydrate(svg) {
      const spec = SPECS.get(svg.dataset.k3id);
      SPECS.delete(svg.dataset.k3id);
      svg.dataset.k3id = '';
      if (!spec || !svg.isConnected) return;
      const fo = svg.querySelector('.k3fo'), cont = svg.parentElement, ckey = spec.sid + '|' + (spec.outfit || '') + '|' + (spec.golden ? 1 : 0);
      let v = cont && VIEWS.get(cont);
      const now = performance.now();
      if (v && v.ckey === ckey && v.shown && !v.svg.isConnected && glOK) {
        // the same kuih in the same place with a new pose: keep its picture and move it there
        Object.assign(v, { svg, fo, live: spec.live, sway: spec.sway, vb: spec.vb });
        fo.appendChild(v.canvas);
        const two = svg.querySelector('.k2d'); if (two) two.remove();
        svg.classList.add('k3on');
        setTarget(v, spec.p);
        if (reduce()) v.X.set(v.T); else { v.settle = now + 1600; v.sqv = -3; }
      } else {
        v = newView(svg, Object.assign({}, spec, { fo, ckey }));
        setTarget(v, spec.p); v.X.set(v.T);
        const ask = cont && WANT.get(cont);
        if (ask) { WANT.delete(cont); ask(v); }
      }
      v.p = spec.p; v.dirty = true;
      svg.__k3 = v;
      if (cont) VIEWS.set(cont, v);
      ALL.add(v);
      if (resized) resized.observe(svg);
    }
    function step(v, dt) {
      const X = v.X, V = v.V, T = v.T, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      for (let s = 0; s < n; s++) {
        for (let i = 0; i < N; i++) { const a = 150 * (T[i] - X[i]) - 13 * V[i]; V[i] += a * h; X[i] += V[i] * h; }
        const aq = 220 * -v.sq - 11 * v.sqv; v.sqv += aq * h; v.sq += v.sqv * h;
      }
    }
    function loop(now) {
      raf = 0;
      // dt is capped so springs stay steady after a slow frame; rdt is the real time passed (up to 0.5 s)
      const rdt = Math.min(0.5, (now - (last || now)) / 1000), dt = Math.min(0.05, rdt); last = now;
      let again = false;
      // bring new pictures in, a few milliseconds' worth per frame so the window stays responsive
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 8) hydrate(queue.shift());
      if (queue.length) again = true;
      let built = 0, buildMs = 0;
      ALL.forEach(v => {
        if (!v.svg.isConnected) { ALL.delete(v); if (resized) resized.unobserve(v.svg); return; }
        if (!v.ch) {
          const c = character(v.sid, v.outfit, v.golden);
          if (!c.ready) {
            if (!c.loaded) return;                               // its model is still loading; it wakes the loop when done
            if (built > 0 && buildMs > 8) { again = true; return; }   // build at least one new kuih per frame, more if they are quick
            const b0 = performance.now(); build(c); built++; buildMs += performance.now() - b0;
          }
          v.ch = c;
        }
        const moving = v.settle > now, live = v.live && !reduce() && !saver;
        if (live && now > v.blinkAt) { v.blinking = now + 130; v.blinkAt = now + 2600 + Math.random() * 2600; }
        if (moving) step(v, dt);
        if (v.spin) { spinStep(v, dt, rdt); v.dirty = true; }
        if (v.looking) {   // turning to follow the mouse, eased
          const k = Math.min(1, dt * 7); v.lookX += (v.lookTX - v.lookX) * k; v.lookY += (v.lookTY - v.lookY) * k; v.dirty = true;
          if (Math.abs(v.lookTX - v.lookX) < 0.002 && Math.abs(v.lookTY - v.lookY) < 0.002) { v.lookX = v.lookTX; v.lookY = v.lookTY; v.looking = false; }
        }
        if (moving || live || v.spin || v.looking) again = true;
        if (!v.dirty && !moving && !(live && now - v.last >= 1000 / 24)) return;
        if (draw(v, now)) { v.dirty = false; v.last = now; }
      });
      if (again) wake();
    }
    // Watch the page for new kuih pictures.
    function scan(node) {
      if (node.nodeType !== 1) return;
      if (node.matches && node.matches('svg.k3d[data-k3id]:not([data-k3id=""])')) queue.push(node);
      else if (node.querySelectorAll) node.querySelectorAll('svg.k3d[data-k3id]:not([data-k3id=""])').forEach(s => queue.push(s));
    }
    let watching = false;
    function watch() {
      if (watching || !document.body) return;
      watching = true;
      new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(scan)); if (queue.length) wake(); }).observe(document.body, { childList: true, subtree: true });
      scan(document.body); if (queue.length) wake();
    }

    /* ---------- drag a kuih to turn it; flick it to spin ----------
       It spins on, slows down, and settles facing you again. A drag never counts as a click on the button around it. */
    const TURN = 0.022;   // radians per pixel dragged
    let grab = null, eatClick = 0;
    function spinStep(v, dt, rdt) {
      if (grab && grab.v === v) return;            // the pointer is holding it
      // tumbling for as long as it is asked to (the egg's falling kuih), at its real speed even when frames are slow
      if (v.forever) { v.yaw += v.yawV * (rdt || dt); return; }
      if (Math.abs(v.yawV) > 2.2) { v.yaw += v.yawV * dt; v.yawV *= Math.exp(-v.fric * dt); return; }   // free spin, slowing down
      // then it settles at the nearest whole turn of where it should face (straight on, or turned for a dance step)
      const T = 2 * Math.PI, home = v.yawHome + Math.round((v.yaw - v.yawHome) / T) * T;
      v.yawV += (60 * (home - v.yaw) - 11 * v.yawV) * dt; v.yaw += v.yawV * dt;
      if (Math.abs(home - v.yaw) < 0.002 && Math.abs(v.yawV) < 0.02) { v.yaw = v.yawHome; v.yawV = 0; v.spin = false; v.fric = 1.6; }
    }
    document.addEventListener('pointerdown', e => {
      if (e.button !== 0 || grab) return;
      const svg = e.target.closest && e.target.closest('svg.k3on'), v = svg && svg.__k3;
      if (!v || !v.ch) return;
      grab = { v, svg, id: e.pointerId, x: e.clientX, yaw: v.yaw, lastX: e.clientX, lastT: performance.now(), vel: 0, moved: false };
    }, true);
    document.addEventListener('pointermove', e => {
      if (!grab || e.pointerId !== grab.id) return;
      const dx = e.clientX - grab.x;
      if (!grab.moved && Math.abs(dx) < 5) return;
      if (!grab.moved) { grab.moved = true; try { grab.svg.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } grab.svg.classList.add('k3grab'); }
      const now = performance.now(), dt = Math.max(1, now - grab.lastT);
      grab.vel = grab.vel * 0.6 + ((e.clientX - grab.lastX) * TURN / (dt / 1000)) * 0.4;
      grab.lastX = e.clientX; grab.lastT = now;
      grab.v.yaw = grab.yaw + dx * TURN; grab.v.spin = true; grab.v.dirty = true; wake();
      e.preventDefault();
    }, true);
    const letGo = e => {
      if (!grab || e.pointerId !== grab.id) return;
      const g = grab; grab = null;
      g.svg.classList.remove('k3grab');
      if (!g.moved) return;
      eatClick = performance.now() + 400;           // the click that follows a drag is not a click
      const still = performance.now() - g.lastT > 80; // let go after stopping: no flick
      g.v.yawV = reduce() || still ? 0 : Math.max(-40, Math.min(40, g.vel));
      g.v.spin = true; wake();
    };
    document.addEventListener('pointerup', letGo, true);
    document.addEventListener('pointercancel', letGo, true);
    document.addEventListener('click', e => { if (performance.now() < eatClick) { eatClick = 0; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('svg.k3on')) e.preventDefault(); }, true);

    /* ---------- what app.js calls ---------- */
    api.svg = function (pose, label, bob, skin, outfit, golden) {
      const flat = window.lapisSVG(pose, label, bob, skin, outfit, golden);
      if (!gl()) return flat;
      watch();
      const sid = own(INDEX, skin) ? skin : 'lapis', L = R.layers(pose, sid, outfit, golden, { noHat: true, noProp: true, K: fit(sid) }), id = String(++seq), vb = L.viewBox;
      SPECS.set(id, { sid: L.sid, K: L.K, p: L.p, outfit: L.outfit, golden: L.golden, live: !!bob, sway: !L.over, vb });
      if (SPECS.size > 400) SPECS.delete(SPECS.keys().next().value);   // pictures made but never shown
      const inner = flat.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
      const label2 = (/aria-label="([^"]*)"/.exec(flat) || [])[1] || '';
      return `<svg class="lapis k3d${L.golden ? ' golden' : ''}" data-k3id="${id}" viewBox="${vb.join(' ')}" role="img" aria-label="${label2}">` +
        `<g class="k3under">${L.under}</g><g class="k2d">${inner}</g><foreignObject class="k3fo" x="${vb[0] - PAD}" y="${vb[1]}" width="${vb[2] + 2 * PAD}" height="${vb[3]}"></foreignObject>` +
        `<g class="k3over">${L.over}</g></svg>`;
    };
    // A stretch move on the reminder card: pose the picture already in `el` frame by frame. False if `el` has no 3D kuih.
    /* For the easter-egg dance: turn a kuih to face a side, twirl it, or keep it tumbling.
       el is the element the kuih sits in; if its 3D picture isn't ready yet, the wish waits for it. */
    const WANT = new WeakMap();
    function ask(el, fn) {
      if (!el) return false;
      const svg = el.querySelector('svg.k3d'), v = (svg && svg.__k3) || VIEWS.get(el);
      if (!svg && !v) return false;
      if (v) { fn(v); v.spin = true; v.dirty = true; wake(); } else WANT.set(el, w => { fn(w); w.spin = true; });
      return true;
    }
    api.turn = (el, yaw) => ask(el, v => { v.yawHome = yaw; v.forever = false; });
    api.twirl = (el, dir) => ask(el, v => { v.forever = false; v.fric = 4; v.yawV = (dir < 0 ? -1 : 1) * 22; });   // about one full turn in half a second
    api.tumble = (el, speed) => ask(el, v => { v.forever = !!speed; v.yawV = speed; v.live = true; });

    /* 1.14.0: each stretch shown from the angle that makes it clearest. The flat drawings show some moves from the
       side (sliding back for chin tucks) or fake a turn (narrowing for the seated twist); in 3D those become real depth. */
    const VIEW = { twist: 0.23, chin: 1.1, thoracic: 0.85, calf: 0.9, walk: 0.75, legs: 0.7, wrist: 0.55, shoulders: 0.5, eyes: 0.6, arms: 0.35 };
    function inDepth(v, id) {
      const T = v.T;
      if (id === 'chin') { T[41] = T[36]; T[36] = 0; }   // the slide back goes backwards, not sideways
      else if (id === 'twist') {   // narrowing becomes a real turn of the body, towards the side it leans
        const turn = Math.acos(Math.max(0, Math.min(1, T[39] / (T[40] || 1))));
        T[42] = (T[38] < 0 ? 1 : -1) * turn * 1.6; T[39] = T[40];
      } else if (id === 'thoracic') T[43] = -Math.max(0, T[37]) * 0.6;   // lifting tall leans back a little
    }
    // 1.14.0: turn a kuih a little towards a point. x and y run from -1 (left, up) to 1 (right, down); 0, 0 faces front.
    api.look = function (el, x, y) {
      const svg = el && el.querySelector('svg.k3d'), v = (svg && svg.__k3) || (el && VIEWS.get(el));
      if (!v || reduce()) return false;
      const cl = n => Math.max(-1, Math.min(1, n || 0));
      if (Math.abs(cl(x) - v.lookTX) < 0.01 && Math.abs(cl(y) - v.lookTY) < 0.01) return true;
      v.lookTX = cl(x); v.lookTY = cl(y); v.looking = true; wake();
      return true;
    };
    api.frame = function (el, pose, id) {
      const svg = el && el.querySelector('svg.k3d');
      if (!svg) return false;
      const v = svg.__k3;
      if (v && v.ch) {
        setTarget(v, R.resolve(pose, v.sid, v.K)); inDepth(v, id); v.X.set(v.T); v.dirty = true; wake();
        if (id && v.moveId !== id && !reduce()) { v.moveId = id; v.yawHome = VIEW[id] || 0; v.spin = true; }   // turn to the best angle
        // the flat layer (hat, arrows) moves with the body, as in the drawing
        const over = svg.querySelector('.k3over'), L = R.layers(pose, v.sid, v.outfit, v.golden, { noHat: true, noProp: true, K: v.K });
        if (over && over.__html !== L.over) { over.innerHTML = L.over; over.__html = L.over; }
      }
      return true;
    };
  }
})();

