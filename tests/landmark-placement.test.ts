import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BufferGeometry, Group, InstancedMesh, Material, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { RealmLandmarks, type LandmarkContext } from '../src/engine/world-landmarks';
import type { LandmarkAtmosphereAnchor } from '../src/engine/atmosphere';
import type { MaterialSet } from '../src/engine/materials';
import { CHAPTERS } from '../src/game/content';
import type { WorldLayout } from '../src/game/types';
import { createWorld } from '../src/game/world';

const SURFACES = ['stone', 'darkStone', 'floor', 'metal', 'gold', 'wood', 'bone', 'glass', 'ember', 'ash', 'cloth'] as const;
interface PlacedBlock { surface: string; x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; rz: number }

/** Exercise the actual geometry generator, without a canvas, renderer, or GPU. */
function generate(chapter: number): { layout: WorldLayout; group: Group; blocks: PlacedBlock[]; sources: LandmarkAtmosphereAnchor[]; dispose(): void } {
  const layout = createWorld(chapter, 4815), group = new Group(), blocks: PlacedBlock[] = [];
  const geometries = new Set<BufferGeometry>(), ownedMaterials = new Set<Material>();
  const sources: LandmarkAtmosphereAnchor[] = [];
  const family = Object.fromEntries(SURFACES.map(surface => [surface, new MeshStandardMaterial()])) as Record<(typeof SURFACES)[number], MeshStandardMaterial>;
  const materials: MaterialSet = { ...family, dispose: () => Object.values(family).forEach(material => material.dispose()) };
  const context: LandmarkContext = {
    layout, chapter: CHAPTERS[chapter], group, materials,
    geometry: geometry => { geometries.add(geometry); return geometry; },
    material: material => { ownedMaterials.add(material); return material; },
    block: (surface, x, y, z, sx, sy, sz, ry = 0, rz = 0) => blocks.push({ surface, x, y, z, sx, sy, sz, ry, rz }),
    brazier: () => undefined,
    atmosphere: anchor => sources.push(anchor),
  };
  new RealmLandmarks(context); group.updateMatrixWorld(true);
  return {
    layout, group, blocks, sources,
    dispose: () => {
      group.traverse(object => { if (object instanceof InstancedMesh) object.dispose(); });
      geometries.forEach(geometry => geometry.dispose()); ownedMaterials.forEach(material => material.dispose()); materials.dispose();
    },
  };
}

function assertOutsideFloor(bounds: Box3, layout: WorldLayout, label: string): void {
  const overlap = layout.rooms.find(room => bounds.max.x > room.x - room.w / 2
    && bounds.min.x < room.x + room.w / 2 && bounds.max.z > room.z - room.d / 2 && bounds.min.z < room.z + room.d / 2);
  assert.ok(!overlap, `${label}: physical support overlaps ${overlap?.id} at ${bounds.min.toArray()} to ${bounds.max.toArray()}`);
}

test('tall emitted landmark supports and boiler bodies clear the union of playable rooms', () => {
  const transform = new Object3D();
  for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
    const result = generate(chapter);
    try {
      for (const block of result.blocks) {
        transform.position.set(block.x, block.y, block.z); transform.rotation.set(0, block.ry, block.rz);
        transform.scale.set(block.sx, block.sy, block.sz); transform.updateMatrix();
        const bounds = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)).applyMatrix4(transform.matrix);
        // Shallow loose fragments, floor inlays, and candles are dressing. This
        // regression concerns substantial walls, grilles, and supports at body height.
        if (bounds.max.y <= 0.8 || bounds.min.y >= 2.2) continue;
        assertOutsideFloor(bounds, result.layout, `Chapter ${chapter + 1} ${block.surface} support`);
      }
      result.group.traverse(object => {
        if (!(object instanceof Mesh)) return;
        const parameters = (object.geometry as BufferGeometry & { parameters?: { height?: number; radiusTop?: number } }).parameters;
        if (parameters?.height !== 3.8 || parameters.radiusTop !== 0.94) return;
        assertOutsideFloor(new Box3().setFromObject(object), result.layout, `Chapter ${chapter + 1} boiler`);
      });
    } finally { result.dispose(); }
  }
});

test('the affected rose wall and crossing boiler are retained with bounded local corrections', () => {
  for (const chapter of [0, 2, 6]) {
    const result = generate(chapter);
    try {
      if (chapter === 2) {
        let boiler: Mesh | undefined;
        result.group.traverse(object => {
          if (object instanceof Mesh && Math.abs(object.position.x - 9.3) < 0.001 && object.position.y === 2) boiler = object;
        });
        assert.ok(boiler, 'the crossing boiler remains part of the chapter');
        assert.ok(boiler.position.z <= -6.5 && boiler.position.z >= -8, 'boiler shifts up the wall by at most three meters');
      } else {
        const z = chapter === 0 ? 38 : 23;
        const originalX = chapter === 0 ? -10.5 : -8.5;
        const wall = result.blocks.find(block => block.surface === 'stone' && block.sy === 3.2 && block.sz === 0.54 && block.z === z);
        assert.ok(wall, 'the arrival rose-window wall is retained');
        assert.ok(wall.x <= originalX && wall.x >= originalX - 3, 'window stays near its original wall');
        if (chapter === 0) assert.ok(originalX - wall.x <= 0.5, 'the reviewed opening composition moves only enough to clear its trim');
      }
    } finally { result.dispose(); }
  }
});


test('landmark atmosphere originates at real shafts, archive mechanisms and boiler pipes', () => {
  for (const chapter of [0, 1, 2, 3, 4, 5, 6]) {
    const result = generate(chapter);
    try {
      if (chapter > 2) { assert.equal(result.sources.length, 0); continue; }
      assert.ok(result.sources.length > 0 && result.sources.length <= 24);
      const expected = ['shaft', 'steam', 'chimney'][chapter];
      for (const source of result.sources) {
        assert.equal(source.kind, expected);
        if (chapter === 0) {
          assert.ok(result.group.children.some(object => object instanceof Mesh && object.position.x === source.x && object.position.y === source.y && object.position.z === source.z), 'shaft source follows its actual mesh');
        } else if (chapter === 1) {
          assert.ok(result.blocks.some(block => block.surface === 'wood' && block.y === 3.15 && Math.abs(block.x + .8 - source.x) < .001 && Math.abs(block.z + .8 - source.z) < .001), 'steam source belongs to an actual archive mechanism');
        } else {
          assert.ok(result.group.children.some(object => object instanceof Mesh && Math.abs(object.position.y - 2.9) < .001
            && Math.abs(object.position.x - Math.sin(object.rotation.z) * 2.4 - source.x) < .001
            && Math.abs(object.position.y + Math.cos(object.rotation.z) * 2.4 - source.y) < .001
            && Math.abs(object.position.z - source.z) < .001), 'chimney source follows the tilted pipe tip');
        }
      }
    } finally { result.dispose(); }
  }
});
