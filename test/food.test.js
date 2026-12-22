'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const THREE = require('../renderer/vendor/three.min.js');
const { KUIH } = require('../renderer/data.js');
global.window = {};
require('../renderer/food.js');
require('../renderer/models/index.js');
const food = window.LapisFood(THREE, .05);
const models = path.join(__dirname, '../renderer/models');

test('each kuih has a food material, with and without clothes', () => {
  for (const { id } of KUIH) for (const clothes of [null, new THREE.Texture()]) {
    const material = food.material(id, clothes, false);
    const shader = { ...THREE.ShaderLib.phong, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.ok(material.vertexColors, id);
    assert.ok(Number.isFinite(shader.uniforms.grain.value), id);
    assert.equal(shader.uniforms.dressed.value, clothes ? 1 : 0, id);
    assert.match(shader.fragmentShader, /vec3 food = diffuseColor.rgb/, id);
    assert.match(shader.vertexShader, /foodPosition = vec3/, id);
  }
});

test('each kuih has a complete 3D model, light enough to run smoothly', () => {
  for (const { id } of KUIH) {
    delete window.LapisModels;
    const file = path.join(models, id + '.js');
    delete require.cache[file]; require(file);
    const m = window.LapisModels[id], b = Buffer.from(m.mesh, 'base64'), nv = b.readUInt32LE(0), ni = b.readUInt32LE(4);
    assert.equal(b.length, 8 + nv * 10 + ni * 2, id + ': the whole mesh is there');
    assert.ok(ni / 3 > 2000 && ni / 3 <= 12500, `${id}: ${ni / 3} triangles`);
    assert.equal(m.runs.reduce((a, n) => a + n), ni, id + ': every triangle belongs to a part');
    assert.equal(m.colors.length, m.runs.length, id);
    for (const c of m.colors) assert.match(c, /^#[0-9a-f]{6}$/, id);
    for (let i = 0; i < nv; i++) assert.ok(b.readInt8(8 + nv * 6 + i * 4 + 3) < m.colors.length, id + ': part number');
    for (let i = 0; i < ni; i++) assert.ok(b.readUInt16LE(8 + nv * 10 + i * 2) < nv, id + ': corner number');
  }
});

test('the size table covers every kuih: its face and shoulders are on its body', () => {
  assert.deepEqual(Object.keys(window.LapisModelIndex).sort(), KUIH.map(k => k.id).sort());
  for (const { id } of KUIH) {
    const M = window.LapisModelIndex[id], at = y => M.rows[Math.round(y) - M.top];
    assert.ok(M.rows.every(r => r.length === 2 && r.every(n => n >= 0 && n < 60)), id + ' rows');
    assert.ok(at(M.eye)[0] > 17 && at(M.eye + 12)[0] > 6, id + ': the face fits');
    assert.ok(M.shoulder[0] <= at(M.shoulder[1])[0] + 6, id + ': the arms touch the body');
    assert.ok([M.face.z, M.face.eye, M.face.mouth, M.face.corner, ...M.face.cheek].every(Number.isFinite), id + ' face');
  }
  assert.equal(fs.readdirSync(models).length, KUIH.length + 1, 'no stray model files');
});
