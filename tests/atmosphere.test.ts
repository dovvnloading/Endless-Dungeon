import assert from 'node:assert/strict';
import test from 'node:test';
import { Points, type BufferGeometry, type ShaderMaterial } from 'three';
import { createAtmospherePlan, OpeningAtmosphere, type LandmarkAtmosphereAnchor } from '../src/engine/atmosphere';
import { CHAPTERS } from '../src/game/content';
import { createWorld } from '../src/game/world';

const anchors = Array.from({ length: 110 }, (_, i) => ({ x: i % 11, y: 1.2, z: Math.floor(i / 11) }));

test('opening ambience is deterministic, anchored, tiered, and bounded', () => {
  for (let chapter = 0; chapter < 3; chapter++) {
    const layout = createWorld(chapter, 1937);
    const plan = createAtmospherePlan(layout, anchors);
    assert.deepEqual(plan, createAtmospherePlan(layout, anchors));
    assert.notDeepEqual(plan, createAtmospherePlan(createWorld(chapter, 1938), anchors));
    assert.equal(plan.flame.filter(s => s.tier === 0).length, 96);
    assert.equal(plan.flame.length, 96 * 3);
    assert.ok(plan.smoke.length <= 96 * 5);
    assert.ok(plan.ember.length <= 96 * 7);
    assert.ok(plan.dust.length <= 16 * 24);
    assert.ok(plan.haze.length <= 16 * 6);
    for (const samples of Object.values(plan)) {
      assert.ok(samples.length > 0);
      samples.forEach((s, i) => {
        assert.ok(Object.values(s).every(Number.isFinite));
        assert.ok(s.size > 0 && s.opacity > 0);
        if (i > 0) assert.ok(s.tier >= samples[i - 1].tier);
      });
    }
    for (const s of [...plan.flame, ...plan.smoke, ...plan.ember])
      assert.ok(anchors.some(a => a.x === s.x && a.y === s.y && a.z === s.z));
    for (const s of [...plan.dust, ...plan.haze])
      assert.ok(layout.rooms.some(room => Math.abs(s.x - room.x) <= room.w / 2 && Math.abs(s.z - room.z) <= room.d / 2));
  }
  for (let chapter = 3; chapter < CHAPTERS.length; chapter++)
    assert.ok(Object.values(createAtmospherePlan(createWorld(chapter, 1937), anchors)).every(s => s.length === 0));
});

test('quality, reduced motion, pause and disposal affect the real atmosphere batches', () => {
  const fx = new OpeningAtmosphere(createWorld(0, 1937), CHAPTERS[0], anchors.slice(0, 10));
  const batches = fx.group.children as Points<BufferGeometry, ShaderMaterial>[];
  assert.equal(batches.length, 5);
  assert.ok(batches.every(p => p.isPoints && !p.material.depthWrite && p.material.depthTest));
  fx.update(0, true, true, 0, 40, 'high', 900);
  const high = batches.map(p => p.geometry.drawRange.count);
  assert.ok(batches.every(p => p.material.uniforms.pointLimit.value === 96));
  fx.update(0.05, true, true, 0, 40, 'balanced', 720);
  const balanced = batches.map(p => p.geometry.drawRange.count);
  assert.ok(batches.every(p => p.material.uniforms.pointLimit.value === 64));
  fx.update(0.1, true, true, 0, 40, 'low', 540);
  assert.ok(batches.every((p, i) => high[i] > balanced[i] && balanced[i] > p.geometry.drawRange.count));
  assert.ok(batches.every(p => p.material.uniforms.pointLimit.value === 48));
  const time = batches[0].material.uniforms.time.value;
  fx.update(0.2, true, false, 3, 39, 'high', 900);
  assert.equal(batches[0].material.uniforms.time.value, time);
  assert.equal(batches[0].material.uniforms.focus.value.x, 3);
  fx.update(0.3, false, true, 3, 39, 'high', 900);
  assert.equal(batches[0].material.uniforms.time.value, 0);
  assert.ok(batches.filter(p => !p.visible).every(p => ['atmosphere-ember', 'atmosphere-dust'].includes(p.name)));
  assert.equal(batches.filter(p => !p.visible).length, 2);
  fx.update(0.4, true, true, 3, 39, 'high', 900);
  assert.ok(batches.every(p => p.visible));
  let geometries = 0, materials = 0;
  for (const p of batches) {
    p.geometry.addEventListener('dispose', () => geometries++);
    p.material.addEventListener('dispose', () => materials++);
  }
  fx.dispose(); fx.dispose();
  assert.equal(geometries, 5);
  assert.equal(materials, 5);
  assert.equal(fx.group.children.length, 0);
});


test('macro plumes rise from architectural emitters while lit dust remains inside a shaft', () => {
  const sources: LandmarkAtmosphereAnchor[] = [
    { kind: 'chimney', x: 32, y: 5.3, z: 18, span: 3.8 },
    { kind: 'steam', x: -25, y: -0.16, z: 9, span: 1.1 },
    { kind: 'shaft', x: 4, y: 3.2, z: 37, span: 6.4 },
  ];
  const layout = createWorld(0, 1937);
  const plan = createAtmospherePlan(layout, [], sources);
  assert.equal(plan.smoke.length, 14);
  for (const source of sources.slice(0, 2)) {
    const samples = plan.smoke.filter(s => s.x === source.x && s.y === source.y && s.z === source.z);
    assert.equal(samples.length, source.kind === 'chimney' ? 8 : 6);
    assert.equal(samples.filter(s => s.tier === 0).length, 2);
    assert.ok(samples.every(s => s.lift === source.span));
  }
  const shaftMotes = plan.dust.filter(s => s.opacity === 1.12);
  assert.equal(shaftMotes.length, 18);
  assert.ok(shaftMotes.every(s => s.y > 0 && s.y < 6.4 && Math.abs(s.x - 4) < 1.4 && Math.abs(s.z - 37) <= .55));
  assert.equal(createAtmospherePlan(layout, [], Array.from({ length: 40 }, () => sources[0])).smoke.length, 24 * 8);
});
