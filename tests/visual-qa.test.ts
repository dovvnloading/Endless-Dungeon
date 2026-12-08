import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Vector3 } from 'three';
import { CombatEffectFactory, type EffectVisual } from '../src/engine/combat-effects';
import { heightNormals } from '../src/engine/material-textures';
import { meshVoxels, VoxelVolume } from '../src/engine/voxel';
import type { AreaEffect } from '../src/game/types';

const cue = (overrides: Partial<AreaEffect> = {}): AreaEffect => ({
  id: 1, kind: 'telegraph', x: 4, z: -3, radius: 5.7, innerRadius: 2.6,
  angle: 0, arc: Math.PI * 2, duration: 1.5, remaining: 1.5, delay: 1.15,
  hostile: true, damage: 20, color: 0xe38874, sourceId: 2, pulse: 0,
  interval: 0, triggered: false, ...overrides,
});

function fillVertices(visual: EffectVisual): Vector3[] {
  visual.group.updateMatrixWorld(true);
  const fill = visual.group.children[1] as Mesh;
  const positions = fill.geometry.getAttribute('position');
  return Array.from({ length: positions.count }, (_, i) => new Vector3().fromBufferAttribute(positions, i).applyMatrix4(fill.matrixWorld));
}

test('damage cues retain their committed ring, range, and facing through warning and contact', () => {
  const factory = new CombatEffectFactory();
  try {
    for (const arc of [Math.PI * 2, Math.PI * 0.8]) for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const effect = cue({ arc, angle });
      const visual = factory.create(effect);
      for (const phase of ['warning', 'impact', 'fade'] as const) {
        if (phase !== 'warning') { effect.kind = 'shockwave'; effect.delay = 0; effect.remaining = phase === 'impact' ? 0.35 : 0.08; }
        factory.update(visual, effect);
        const vertices = fillVertices(visual);
        const radii = vertices.map(v => Math.hypot(v.x - effect.x, v.z - effect.z));
        assert.ok(Math.abs(Math.max(...radii) - effect.radius) < 0.00001, `${phase}: full hit radius`);
        assert.ok(Math.abs(Math.min(...radii) - effect.innerRadius) < 0.00001, `${phase}: exact safe hole`);
        assert.ok(vertices.every(v => v.y > 0.012), 'cue stays above the highest floor tile');
        if (arc < Math.PI * 2) for (const v of vertices) {
          const a = Math.atan2(v.x - effect.x, v.z - effect.z) - angle;
          const difference = Math.atan2(Math.sin(a), Math.cos(a));
          assert.ok(Math.abs(difference) <= arc / 2 + 0.00001, 'arc faces the simulation direction at every cardinal angle');
        }
      }
      factory.disposeVisual(visual);
    }
    const slash = cue({ kind: 'slash', radius: 2.55, innerRadius: 0, arc: 2.3, damage: 0, delay: 0, duration: 0.24, remaining: 0.24, hostile: false });
    const visual = factory.create(slash);
    assert.ok(Math.abs(Math.max(...fillVertices(visual).map(v => Math.hypot(v.x - slash.x, v.z - slash.z))) - 2.55) < 0.00001,
      'melee contact shows its full reach on the first frame');
    factory.disposeVisual(visual);
    const nova = cue({ kind: 'nova', radius: 5.4, innerRadius: 0, damage: 0, delay: 0, duration: 0.65, remaining: 0.65, hostile: false });
    const novaVisual = factory.create(nova);
    assert.ok(Math.abs(Math.max(...fillVertices(novaVisual).map(v => Math.hypot(v.x - nova.x, v.z - nova.z))) - 5.4) < 0.00001,
      'immediate Nova damage shows its full reach on the first frame');
    factory.disposeVisual(novaVisual);
  } finally { factory.dispose(); }
});

test('warning intensity reaches contact based on its delay, independent of hazard linger', () => {
  const factory = new CombatEffectFactory();
  const effect = cue({ duration: 4.5, remaining: 4.5, delay: 1, interval: 0.75 });
  const visual = factory.create(effect);
  const initial = visual.fillMaterial.opacity;
  effect.delay = 0.1; effect.remaining = 3.6;
  factory.update(visual, effect);
  assert.ok(visual.fillMaterial.opacity > initial * 2.5, 'a lingering hazard still has a strong final warning');
  const geometries = visual.ownedGeometry;
  let disposals = 0;
  geometries.forEach(geometry => geometry.addEventListener('dispose', () => disposals++));
  factory.disposeVisual(visual);
  assert.equal(disposals, geometries.length, 'per-cue geometry is released');
  const next = factory.create(cue({ innerRadius: 0 }));
  assert.ok(fillVertices(next).length > 0, 'shared geometry remains usable after another cue expires');
  factory.disposeVisual(next); factory.dispose();
});

test('impact stays readable after long windups and fades over its own contact phase', () => {
  const factory = new CombatEffectFactory();
  try {
    const contactDuration = 0.35;
    for (const delay of [0.25, 1.15, 3]) {
      // The renderer may see a tell a few simulation ticks after its creation.
      const elapsed = 0.05;
      const effect = cue({ duration: delay + contactDuration, remaining: delay + contactDuration - elapsed, delay: delay - elapsed });
      const visual = factory.create(effect);
      effect.kind = 'shockwave'; effect.delay = 0; effect.remaining = contactDuration;
      factory.update(visual, effect);
      assert.ok(visual.material.opacity >= 0.85, 'contact outline is readable regardless of windup duration');
      assert.ok(visual.fillMaterial.opacity >= 0.22, 'contact retains its dangerous area fill');
      const initialOutline = visual.material.opacity, initialFill = visual.fillMaterial.opacity;
      effect.remaining = contactDuration / 2;
      factory.update(visual, effect);
      assert.ok(Math.abs(visual.material.opacity - initialOutline / 2) < 0.00001, 'outline fades over contact lifetime');
      assert.ok(Math.abs(visual.fillMaterial.opacity - initialFill / 2) < 0.00001, 'fill fades over the same contact lifetime');
      effect.remaining = 0;
      factory.update(visual, effect);
      assert.equal(visual.material.opacity, 0); assert.equal(visual.fillMaterial.opacity, 0);
      factory.disposeVisual(visual);
    }
  } finally { factory.dispose(); }
});

test('voxel surface grain is continuous in metres and independent of cell resolution', () => {
  for (const cell of [0.25, 0.125]) {
    const mesh = meshVoxels(new VoxelVolume([0, 0, 0], [1, 1, 1], cell).fill(() => true, 1));
    const p = mesh.getAttribute('position'), n = mesh.getAttribute('normal'), uv = mesh.getAttribute('uv');
    const seen = new Map<string, [number, number]>();
    let sharedVertices = 0;
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)].join(',');
      const current: [number, number] = [uv.getX(i), uv.getY(i)];
      const previous = seen.get(key);
      if (previous) { assert.deepEqual(current, previous, 'neighboring coplanar voxels share UVs'); sharedVertices++; }
      else seen.set(key, current);
      if (n.getY(i) === 1) {
        assert.equal(uv.getX(i), p.getZ(i)); assert.equal(uv.getY(i), p.getX(i));
      }
    }
    assert.ok(sharedVertices > 0);
    assert.equal(Math.max(...Array.from({ length: uv.count }, (_, i) => uv.getX(i))), 1, 'one map repeat per metre, at either resolution');
    mesh.dispose();
  }
});

test('generated normal maps light a height bump consistently on both texture axes', () => {
  const size = 9;
  const heights = Float32Array.from({ length: size * size }, (_, i) => Math.exp(-((i % size - 4) ** 2 + (Math.floor(i / size) - 4) ** 2) / 6));
  const normals = heightNormals(heights, size, 2);
  const component = (x: number, y: number, channel: number) => normals[(y * size + x) * 4 + channel];
  assert.ok(component(3, 4, 0) < 128 && component(5, 4, 0) > 128, 'left and right sides slope away from the peak');
  assert.ok(component(4, 3, 1) > 128 && component(4, 5, 1) < 128, 'canvas top maps to positive V; green slope is not inverted');
  for (let i = 0; i < normals.length; i += 4) {
    const length = Math.hypot(normals[i] / 127.5 - 1, normals[i + 1] / 127.5 - 1, normals[i + 2] / 127.5 - 1);
    assert.ok(Math.abs(length - 1) < 0.015, 'quantized tangent normals stay normalized');
    assert.equal(normals[i + 3], 255);
  }
  assert.deepEqual(Array.from(heightNormals(new Float32Array(16), 4, 2).slice(0, 4)), [128, 128, 255, 255]);
  assert.throws(() => heightNormals(new Float32Array(15), 4, 2));
});
