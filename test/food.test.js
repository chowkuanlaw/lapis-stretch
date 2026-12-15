'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const THREE = require('../renderer/vendor/three.min.js');
const { KUIH } = require('../renderer/data.js');
global.window = {};
require('../renderer/food.js');
const food = window.LapisFood(THREE, .05);

test('each kuih has a food material and valid 3D details', () => {
  for (const { id } of KUIH) {
    const material = food.material(id, new THREE.Texture(), false);
    const shader = { ...THREE.ShaderLib.phong, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.ok(material.color.getHex() > 0, id);
    assert.ok(Number.isFinite(shader.uniforms.grain.value), id);
    assert.match(shader.fragmentShader, /vec3 food = diffuseColor.rgb/, id);
    assert.match(shader.vertexShader, /foodPosition = vec3/, id);
    const group = food.dress(id, { front: .7 }, false, null);
    group.traverse(mesh => {
      if (!mesh.geometry) return;
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), id);
      if (mesh.instanceMatrix) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), id);
    });
  }
});
