import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_ITEMS } from '../src/game/starter-items';
import { createStarterGeometry, StarterAssetFactory } from '../src/engine/starter-sculpt';

test('each of the twelve sculpts has unique, finite, centered exposed geometry and physically distinct materials', () => {
  const signatures = new Set<string>();
  for (const definition of STARTER_ITEMS) {
    const geometry = createStarterGeometry(definition.id);
    try {
      const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
      const color = geometry.getAttribute('color'), params = geometry.getAttribute('surfaceParams');
      assert.equal(position.count % 4, 0);
      assert.equal(position.count, normal.count); assert.equal(position.count, color.count); assert.equal(position.count, params.count);
      assert.ok(geometry.index);
      assert.ok(geometry.index.count / 3 > 100 && geometry.index.count / 3 < 32_000, definition.id);
      assert.equal(geometry.groups.length, 0, 'one color pass per item');
      assert.ok(geometry.userData.cellSize <= 0.017);
      assert.ok(geometry.boundingSphere && geometry.boundingSphere.radius > 0.15 && geometry.boundingSphere.radius < 0.85);
      const box = geometry.boundingBox!;
      assert.ok(Math.abs(box.min.x + box.max.x) < 1e-6 && Math.abs(box.min.y + box.max.y) < 1e-6 && Math.abs(box.min.z + box.max.z) < 1e-6);
      assert.ok(box.max.z - box.min.z > 0.03, 'real depth, not a flat sprite');
      const materials = new Set<string>();
      for (let i = 0; i < position.count; i++) {
        assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
        assert.ok(params.getX(i) >= 0 && params.getX(i) <= 1 && params.getY(i) >= 0 && params.getY(i) <= 1);
        materials.add(params.getX(i) + '/' + params.getY(i) + '/' + params.getZ(i));
      }
      assert.ok(materials.size >= 3, definition.id + ' needs distinguishable material surfaces');
      signatures.add(position.count + ':' + box.max.x.toFixed(4) + ':' + box.max.y.toFixed(4) + ':' + box.max.z.toFixed(4));
    } finally { geometry.dispose(); }
  }
  assert.equal(signatures.size, 12, 'distinct geometry, not recolors');
});

test('same asset shares resources, dropped instances ground correctly, and factory disposes resources exactly once', () => {
  const factory = new StarterAssetFactory();
  const a = factory.create('vigil-longsword'), b = factory.create('vigil-longsword');
  const c = factory.create('hearth-lantern');
  assert.notEqual(a, b); assert.equal(a.geometry, b.geometry); assert.equal(a.material, b.material);
  assert.notEqual(a.geometry, c.geometry); assert.equal(a.material, c.material);
  for (const mesh of [a, b, c]) {
    assert.equal(mesh.rotation.x, -Math.PI / 2);
    assert.ok(mesh.position.y > 0);
    assert.equal(mesh.userData.sharedStarterSurface, true);
  }
  let geometryDisposals = 0, materialDisposals = 0;
  a.geometry.addEventListener('dispose', () => geometryDisposals++);
  c.geometry.addEventListener('dispose', () => geometryDisposals++);
  a.material.addEventListener('dispose', () => materialDisposals++);
  factory.dispose(); factory.dispose();
  assert.equal(geometryDisposals, 2); assert.equal(materialDisposals, 1);
  assert.throws(() => factory.create('vigil-longsword'));
});

test('the Shift Bell clapper remains physically joined to its crown after voxel sampling', () => {
  const geometry = createStarterGeometry('shift-bell');
  try {
    const positions = geometry.getAttribute('position');
    // Weld coincident face vertices for this inspection; material and normal seams
    // must not disguise a detached clapper as a continuous physical sculpture.
    const keys = Array.from({ length: positions.count }, (_, i) =>
      [positions.getX(i), positions.getY(i), positions.getZ(i)].map(value => Math.round(value * 1e6)).join(','));
    const neighbors = new Map<string, Set<string>>();
    const indices = geometry.index!;
    for (let i = 0; i < indices.count; i += 3) {
      const triangle = [keys[indices.getX(i)], keys[indices.getX(i + 1)], keys[indices.getX(i + 2)]];
      for (let j = 0; j < 3; j++) {
        const key = triangle[j], next = triangle[(j + 1) % 3];
        if (!neighbors.has(key)) neighbors.set(key, new Set());
        if (!neighbors.has(next)) neighbors.set(next, new Set());
        neighbors.get(key)!.add(next); neighbors.get(next)!.add(key);
      }
    }
    const first = keys[0];
    const reached = new Set([first]);
    const pending = [first];
    while (pending.length) {
      for (const neighbor of neighbors.get(pending.pop()!)!) {
        if (!reached.has(neighbor)) { reached.add(neighbor); pending.push(neighbor); }
      }
    }
    assert.equal(reached.size, neighbors.size, 'bell shell, hanging stem and clapper form one connected surface');
  } finally { geometry.dispose(); }
});
