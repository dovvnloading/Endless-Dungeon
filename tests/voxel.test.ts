import test from 'node:test';
import assert from 'node:assert/strict';
import { meshVoxels, VoxelVolume } from '../src/engine/voxel';
import { chamferedCell, dressedSlab } from '../src/engine/geometry';

test('voxel mesher removes internal faces and preserves material groups', () => {
  const field = new VoxelVolume([0, 0, 0], [2, 1, 1], 1);
  field.set(0, 0, 0, 1);
  field.set(1, 0, 0, 2);
  const geometry = meshVoxels(field);
  assert.equal(geometry.index?.count, 60);
  assert.equal(geometry.userData.exposedFaces, 10);
  assert.equal(geometry.groups.length, 2);
  assert.deepEqual(geometry.boundingBox?.min.toArray(), [0, 0, 0]);
  assert.deepEqual(geometry.boundingBox?.max.toArray(), [2, 1, 1]);
  geometry.dispose();
});

test('surface winding is outward on all axes', () => {
  const field = new VoxelVolume([0, 0, 0], [1, 1, 1], 1).box(0.5, 0.5, 0.5, 1, 1, 1, 1);
  const mesh = meshVoxels(field);
  const p = mesh.getAttribute('position');
  const n = mesh.getAttribute('normal');
  const index = mesh.index!;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const ab = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)];
    const ac = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    assert.ok(cross[0] * n.getX(a) + cross[1] * n.getY(a) + cross[2] * n.getZ(a) > 0);
  }
  mesh.dispose();
});

test('invalid volumes fail before allocation', () => {
  assert.throws(() => new VoxelVolume([0, 0, 0], [1, 1, 1], 0));
  assert.throws(() => new VoxelVolume([0, 0, 0], [100, 100, 100], 0.01));
});

for (const [name, create, budget] of [['chamfered stone cells', chamferedCell, 108], ['dressed floor slabs', dressedSlab, 24]] as const) test(`${name} form a closed surface with outward faces`, () => {
  const geometry = create();
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const indices = geometry.index!;
  const edges = new Map<string, number>();
  const point = (i: number) => [positions.getX(i), positions.getY(i), positions.getZ(i)].map(n => n.toFixed(5)).join(',');
  for (let i = 0; i < indices.count; i += 3) {
    const triangle = [indices.getX(i), indices.getX(i + 1), indices.getX(i + 2)];
    triangle.forEach((vertex, edge) => {
      assert.ok(positions.getX(vertex) * normals.getX(vertex) + positions.getY(vertex) * normals.getY(vertex) + positions.getZ(vertex) * normals.getZ(vertex) > 0);
      const key = [point(vertex), point(triangle[(edge + 1) % 3])].sort().join('|');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    });
  }
  assert.ok([...edges.values()].every(count => count === 2), 'Every surface edge must be shared by exactly two triangles');
  assert.ok(indices.count / 3 < budget, 'Architectural cells must remain inside their intended geometry budget');
  geometry.dispose();
});
