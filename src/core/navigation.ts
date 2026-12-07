import type { Vec2, WorldLayout } from '../game/types';
import { distance } from './math';

const SAMPLE_DIRECTIONS = Array.from({ length: 12 }, (_, i) => ({ x: Math.sin(i * Math.PI / 6), z: Math.cos(i * Math.PI / 6) }));

function onFloor(world: WorldLayout, x: number, z: number): boolean {
  return world.rooms.some(room => Math.abs(x - room.x) <= room.w / 2 && Math.abs(z - room.z) <= room.d / 2);
}

/** Circle occupancy against the union of room floors and the same obstacles rendered by the client. */
export function isWalkable(world: WorldLayout, x: number, z: number, radius = 0.48): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !onFloor(world, x, z)) return false;
  for (const direction of SAMPLE_DIRECTIONS) {
    if (!onFloor(world, x + direction.x * radius, z + direction.z * radius)) return false;
  }
  return !world.obstacles.some(obstacle => distance(x, z, obstacle.x, obstacle.z) < radius + obstacle.radius);
}

export function hasLineOfSight(world: WorldLayout, from: Vec2, to: Vec2, radius = 0.18): boolean {
  const steps = Math.max(1, Math.ceil(distance(from.x, from.z, to.x, to.z) / 0.35));
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    if (!isWalkable(world, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, radius)) return false;
  }
  return true;
}

/** Substeps prevent a dodge or a low frame rate from tunneling through a pillar or wall. */
export function moveWithCollision(world: WorldLayout, from: Vec2, dx: number, dz: number, radius = 0.48): Vec2 {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.16));
  let { x, z } = from;
  const sx = dx / steps;
  const sz = dz / steps;
  for (let i = 0; i < steps; i++) {
    if (isWalkable(world, x + sx, z + sz, radius)) { x += sx; z += sz; continue; }
    if (isWalkable(world, x + sx, z, radius)) x += sx;
    if (isWalkable(world, x, z + sz, radius)) z += sz;
  }
  return { x, z };
}

export function nearestWalkable(world: WorldLayout, point: Vec2, radius = 0.48, searchRadius = 5): Vec2 | null {
  if (isWalkable(world, point.x, point.z, radius)) return { x: point.x, z: point.z };
  for (let ring = 0.35; ring <= searchRadius; ring += 0.35) {
    const count = Math.ceil(ring * 18);
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2;
      const x = point.x + Math.sin(angle) * ring;
      const z = point.z + Math.cos(angle) * ring;
      if (isWalkable(world, x, z, radius)) return { x, z };
    }
  }
  return null;
}

interface Grid { width: number; depth: number; minX: number; minZ: number; cell: number; walkable: Uint8Array }
const grids = new WeakMap<WorldLayout, Map<number, Grid>>();

function getGrid(world: WorldLayout, radius: number): Grid {
  const bucket = Math.ceil(radius * 10) / 10;
  let cache = grids.get(world);
  if (!cache) { cache = new Map(); grids.set(world, cache); }
  const previous = cache.get(bucket);
  if (previous) return previous;
  const cell = 1;
  const width = Math.ceil((world.bounds.maxX - world.bounds.minX) / cell) + 1;
  const depth = Math.ceil((world.bounds.maxZ - world.bounds.minZ) / cell) + 1;
  const grid: Grid = { width, depth, minX: world.bounds.minX, minZ: world.bounds.minZ, cell, walkable: new Uint8Array(width * depth) };
  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) grid.walkable[z * width + x] = isWalkable(world, grid.minX + x * cell, grid.minZ + z * cell, bucket) ? 1 : 0;
  }
  cache.set(bucket, grid);
  return grid;
}

class MinHeap {
  private data: { id: number; score: number }[] = [];
  get length(): number { return this.data.length; }
  push(id: number, score: number): void {
    const item = { id, score };
    let index = this.data.length;
    this.data.push(item);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.data[parent]!.score <= score) break;
      this.data[index] = this.data[parent]!;
      index = parent;
    }
    this.data[index] = item;
  }
  pop(): number {
    const first = this.data[0]!.id;
    const last = this.data.pop()!;
    if (this.data.length === 0) return first;
    let index = 0;
    while (index * 2 + 1 < this.data.length) {
      let child = index * 2 + 1;
      if (child + 1 < this.data.length && this.data[child + 1]!.score < this.data[child]!.score) child++;
      if (this.data[child]!.score >= last.score) break;
      this.data[index] = this.data[child]!;
      index = child;
    }
    this.data[index] = last;
    return first;
  }
}

/** A* uses eight-connected cells without corner cutting, then removes redundant waypoints. */
export function findPath(world: WorldLayout, from: Vec2, requested: Vec2, radius = 0.48): Vec2[] {
  const goal = nearestWalkable(world, requested, radius);
  if (!goal) return [];
  if (hasLineOfSight(world, from, goal, radius)) return [goal];
  const grid = getGrid(world, radius);
  const toPoint = (id: number): Vec2 => ({ x: grid.minX + (id % grid.width) * grid.cell, z: grid.minZ + Math.floor(id / grid.width) * grid.cell });
  const nearestId = (point: Vec2): number => {
    const cx = Math.round((point.x - grid.minX) / grid.cell);
    const cz = Math.round((point.z - grid.minZ) / grid.cell);
    let best = -1;
    let bestDistance = Infinity;
    for (let oz = -3; oz <= 3; oz++) for (let ox = -3; ox <= 3; ox++) {
      const x = cx + ox; const z = cz + oz;
      if (x < 0 || z < 0 || x >= grid.width || z >= grid.depth) continue;
      const id = z * grid.width + x;
      if (!grid.walkable[id]) continue;
      const pos = toPoint(id);
      const d = distance(point.x, point.z, pos.x, pos.z);
      if (d < bestDistance && hasLineOfSight(world, point, pos, radius)) { best = id; bestDistance = d; }
    }
    return best;
  };
  const start = nearestId(from); const end = nearestId(goal);
  if (start < 0 || end < 0) return [];
  const costs = new Float64Array(grid.walkable.length).fill(Infinity);
  const previous = new Int32Array(grid.walkable.length).fill(-1);
  const closed = new Uint8Array(grid.walkable.length);
  const queue = new MinHeap();
  costs[start] = 0; queue.push(start, 0);
  const endX = end % grid.width; const endZ = Math.floor(end / grid.width);
  while (queue.length) {
    const current = queue.pop();
    if (closed[current]) continue;
    if (current === end) break;
    closed[current] = 1;
    const x = current % grid.width; const z = Math.floor(current / grid.width);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dz) || x + dx < 0 || z + dz < 0 || x + dx >= grid.width || z + dz >= grid.depth) continue;
      const next = (z + dz) * grid.width + x + dx;
      if (!grid.walkable[next] || closed[next]) continue;
      if (dx && dz && (!grid.walkable[z * grid.width + x + dx] || !grid.walkable[(z + dz) * grid.width + x])) continue;
      if (!hasLineOfSight(world, toPoint(current), toPoint(next), radius)) continue;
      const nextCost = costs[current]! + (dx && dz ? Math.SQRT2 : 1);
      if (nextCost >= costs[next]!) continue;
      costs[next] = nextCost; previous[next] = current;
      queue.push(next, nextCost + Math.hypot(endX - x - dx, endZ - z - dz));
    }
  }
  if (start !== end && previous[end] < 0) return [];
  const reversed: Vec2[] = [goal];
  let cursor = end;
  while (cursor !== start) { reversed.push(toPoint(cursor)); cursor = previous[cursor]!; }
  const path = reversed.reverse();
  const smoothed: Vec2[] = [];
  let anchor = from;
  for (let i = 0; i < path.length;) {
    let furthest = i;
    while (furthest + 1 < path.length && hasLineOfSight(world, anchor, path[furthest + 1]!, radius)) furthest++;
    anchor = path[furthest]!; smoothed.push(anchor); i = furthest + 1;
  }
  return smoothed;
}
