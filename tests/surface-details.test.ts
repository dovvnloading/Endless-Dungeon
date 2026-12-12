import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTERS } from '../src/game/content';
import { createWorld } from '../src/game/world';
import { planSurfaceDetails, SURFACE_DETAIL_HEIGHT, SURFACE_DETAIL_LIMIT, SURFACE_DETAIL_Y } from '../src/engine/surface-details';

test('every realm has deterministic, bounded inlays and seeded wear independent of progression state', () => {
  const identities = new Set<string>();
  for (const chapter of CHAPTERS) {
    const world = createWorld(chapter.id, 24601);
    const original = JSON.stringify(world);
    const first = planSurfaceDetails(world, chapter.biome);
    assert.deepEqual(planSurfaceDetails(world, chapter.biome), first);
    assert.equal(JSON.stringify(world), original, 'presentation never mutates the layout');
    assert.ok(first.length > 80 && first.length <= SURFACE_DETAIL_LIMIT);
    assert.ok(first.some(d => d.kind === 'inlay'));
    assert.ok(first.some(d => d.kind === 'wear'));
    const next = planSurfaceDetails(createWorld(chapter.id, 24602), chapter.biome);
    assert.deepEqual(next.filter(d => d.kind === 'inlay'), first.filter(d => d.kind === 'inlay'));
    assert.notDeepEqual(next.filter(d => d.kind === 'wear'), first.filter(d => d.kind === 'wear'));
    world.shrines.forEach(s => { s.activated = true; });
    world.interactables.forEach(s => { s.used = true; });
    world.exit.active = true;
    assert.deepEqual(planSurfaceDetails(world, chapter.biome), first);
    identities.add(JSON.stringify([...new Set(first.filter(d => d.kind === 'inlay').map(d => d.surface))].sort()));
  }
  assert.ok(identities.size >= 5, 'architectural palettes distinguish the realms');
});

test('surface marks fit real paving tops, reserve interaction space and never become solid obstacles', () => {
  assert.ok(SURFACE_DETAIL_Y - SURFACE_DETAIL_HEIGHT / 2 > .012);
  assert.ok(SURFACE_DETAIL_Y + SURFACE_DETAIL_HEIGHT / 2 < .035);
  for (const chapter of CHAPTERS) for (const seed of [0, 17, 24601, 0xffffffff]) {
    const world = createWorld(chapter.id, seed);
    const details = planSurfaceDetails(world, chapter.biome);
    assert.ok(details.length <= SURFACE_DETAIL_LIMIT);
    for (const detail of details) {
      const { x, z, width, depth, yaw, tint } = detail;
      assert.ok([x, z, width, depth, yaw, tint].every(Number.isFinite));
      assert.ok(width > 0 && depth > 0 && tint > 0 && tint <= 1);
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
      const ex = (c * width + s * depth) / 2, ez = (s * width + c * depth) / 2;
      const radius = Math.hypot(ex, ez);
      assert.ok(Math.abs(x - Math.floor(x) - .5) + ex <= .460001);
      assert.ok(Math.abs(z - Math.floor(z) - .5) + ez <= .460001);
      assert.ok(world.rooms.some(r => Math.abs(x-r.x)+ex <= r.w/2 && Math.abs(z-r.z)+ez <= r.d/2));
      assert.ok(Math.abs(x) >= .62 + ex - .000001);
      for (const p of [
        { ...world.spawn, radius: 1.4 }, { ...world.bossSpawn, radius: 6.1 }, { ...world.exit, radius: 2.8 },
        ...world.shrines.map(s => ({ ...s, radius: 1.65 })),
        ...world.interactables.map(s => ({ ...s, radius: 1.5 })),
        ...world.obstacles.map(o => ({ ...o, radius: o.radius + .45 })),
      ]) assert.ok(Math.hypot(x-p.x, z-p.z) + .000001 >= p.radius + radius);
    }
    const tiles = new Map<string, string>();
    for (const d of details) {
      const key = Math.floor(d.x) + ':' + Math.floor(d.z);
      assert.ok(!tiles.has(key) || tiles.get(key) === d.kind, 'wear and ornament do not overlap');
      tiles.set(key, d.kind);
    }
  }
});
