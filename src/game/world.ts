import type { Room, Vec2, WorldLayout } from './types';
import { distance, Random } from '../core/math';

type RoomSpec = [Room['kind'], number, number, number, number];
const LAYOUTS: readonly (readonly RoomSpec[])[] = [
  [['entrance', 0, 25, 14, 14], ['nave', 0, 11, 18, 22], ['crossing', 0, -3, 42, 12], ['side', -18, -4, 14, 18], ['side', 18, -4, 14, 18], ['corridor', 0, -16, 12, 18], ['sanctum', 0, -29, 28, 18]],
  [['entrance', 0, 25, 14, 12], ['nave', 0, 11, 14, 20], ['crossing', 0, 0, 38, 10], ['side', -16, -8, 12, 26], ['side', 16, -8, 12, 26], ['crossing', 0, -18, 38, 10], ['sanctum', 0, -29, 24, 18]],
  [['entrance', 0, 26, 14, 12], ['nave', 0, 12, 16, 22], ['crossing', 0, 0, 44, 10], ['side', -18, 0, 14, 18], ['side', 18, -5, 14, 24], ['crossing', 8, -15, 28, 10], ['corridor', 0, -18, 10, 18], ['sanctum', 0, -28, 30, 18]],
  [['entrance', 0, 25, 14, 12], ['nave', 0, 2, 10, 40], ['side', -14, 11, 22, 14], ['side', 14, 11, 22, 14], ['crossing', 0, -13, 46, 12], ['side', -19, -13, 12, 18], ['side', 19, -13, 12, 18], ['corridor', 0, -21, 10, 16], ['sanctum', 0, -30, 28, 18]],
  [['entrance', 0, 25, 14, 14], ['nave', -6, 12, 20, 20], ['corridor', 10, 12, 20, 8], ['side', 20, 5, 12, 22], ['crossing', 0, -5, 44, 10], ['side', -18, -10, 14, 20], ['corridor', 0, -17, 10, 24], ['sanctum', 0, -30, 30, 18]],
  [['entrance', 0, 26, 12, 12], ['nave', 0, 13, 16, 20], ['crossing', 0, 0, 44, 10], ['side', -18, -8, 12, 24], ['side', 18, -8, 12, 24], ['crossing', 0, -16, 44, 8], ['corridor', 0, -23, 10, 14], ['sanctum', 0, -31, 28, 18]],
  [['entrance', 0, 26, 16, 12], ['nave', 0, 12, 20, 24], ['crossing', 0, -2, 46, 12], ['side', -20, -5, 12, 20], ['side', 20, -5, 12, 20], ['corridor', 0, -17, 14, 22], ['sanctum', 0, -31, 34, 22]],
];
const SEALS: readonly (readonly Vec2[])[] = [
  [{ x: -18, z: -7 }, { x: 18, z: -7 }, { x: 0, z: -17 }],
  [{ x: -16, z: -12 }, { x: 16, z: -12 }, { x: 0, z: -19 }],
  [{ x: -19, z: 2 }, { x: 19, z: -11 }, { x: -8, z: -26 }],
  [{ x: -19, z: -15 }, { x: 19, z: -15 }, { x: 0, z: 3 }],
  [{ x: 20, z: 1 }, { x: -19, z: -14 }, { x: 0, z: -19 }],
  [{ x: -18, z: -11 }, { x: 18, z: -11 }, { x: 0, z: -17 }],
  [{ x: -20, z: -10 }, { x: 20, z: -10 }, { x: 0, z: -18 }],
];

/** Authored spatial grammar with seeded dressing; generation never invents disconnected rooms. */
export function createWorld(chapter: number, seed: number): WorldLayout {
  const rooms: Room[] = LAYOUTS[chapter]!.map(([kind, x, z, w, d], index) => ({ id: `room-${chapter}-${index}`, kind, x, z, w, d }));
  const sanctum = rooms.find(room => room.kind === 'sanctum')!;
  const spawn = { x: 0, z: 25 };
  const bossSpawn = { x: 0, z: sanctum.z };
  const world: WorldLayout = {
    chapter, seed, rooms, spawn, bossSpawn,
    exit: { x: 0, z: sanctum.z - sanctum.d / 2 + 3, active: false },
    bounds: {
      minX: Math.min(...rooms.map(room => room.x - room.w / 2)), maxX: Math.max(...rooms.map(room => room.x + room.w / 2)),
      minZ: Math.min(...rooms.map(room => room.z - room.d / 2)), maxZ: Math.max(...rooms.map(room => room.z + room.d / 2)),
    },
    shrines: SEALS[chapter]!.map((position, index) => ({ ...position, id: `seal-${index}`, name: ['Ward of Memory', 'Ward of Sacrifice', 'Ward of Silence'][index]!, activated: false })),
    obstacles: [], encounters: [],
  };
  const random = new Random(seed ^ (chapter * 9719));
  for (const room of rooms) {
    if (room.kind === 'crossing' || room.kind === 'corridor') continue;
    const offsets = room.kind === 'nave' ? [-room.d * 0.28, room.d * 0.28] : [0];
    for (const dz of offsets) for (const side of [-1, 1]) {
      const position = { x: room.x + side * (room.w / 2 - 1.7), z: room.z + dz };
      if ([spawn, bossSpawn, ...world.shrines].some(point => distance(point.x, point.z, position.x, position.z) < 3)) continue;
      if (world.obstacles.some(obstacle => distance(position.x, position.z, obstacle.x, obstacle.z) < 2.5)) continue;
      world.obstacles.push({ ...position, id: `prop-${world.obstacles.length}`, radius: 0.6 + random.next() * 0.15, kind: chapter === 5 ? 'crystal' : room.kind === 'side' && chapter === 3 ? 'sarcophagus' : 'pillar' });
    }
  }
  world.encounters.push({ x: chapter === 4 ? -3 : 0, z: 14, kind: 'husk', count: 3 });
  world.encounters.push({ x: chapter === 4 ? -2 : 0, z: chapter === 3 ? 11 : 4, kind: chapter >= 2 ? 'stalker' : 'husk', count: 3 });
  world.shrines.forEach((shrine, index) => {
    world.encounters.push({ x: shrine.x, z: shrine.z + 2.5, kind: index === 1 ? 'stalker' : 'husk', count: 3 + (chapter > 2 ? 1 : 0) });
    world.encounters.push({ x: shrine.x + (index % 2 ? -1.8 : 1.8), z: shrine.z - 2, kind: chapter === 0 && index === 0 ? 'husk' : 'acolyte', count: 1 + (chapter > 3 ? 1 : 0) });
    if (index === 2 || chapter > 1) world.encounters.push({ x: shrine.x - 2, z: shrine.z, kind: 'brute', elite: index === 2, count: 1 });
  });
  return world;
}
