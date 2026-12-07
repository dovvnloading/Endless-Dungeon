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
