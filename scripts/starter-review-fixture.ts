import assert from 'node:assert/strict';
import { isWalkable } from '../src/core/navigation';
import { GameEngine } from '../src/game/engine';
import { STARTER_ITEMS } from '../src/game/starter-items';
import type { Item, Vec2 } from '../src/game/types';
import type { SavePayload } from '../src/game/save';

// Test-only checkpoint. Never bundled with the game or presented as earned loot.
const game = new GameEngine(172);
game.startNew();
const saved: SavePayload = JSON.parse(game.serialize());
const { world } = game.state;
const points: Vec2[] = [];
for (const radius of [3.4, 5.1, 6.8]) {
  for (let i = 0; i < 24 && points.length < STARTER_ITEMS.length; i++) {
    const angle = i * Math.PI / 12;
    const point = { x: world.spawn.x + radius * Math.cos(angle), z: world.spawn.z + radius * Math.sin(angle) };
    if (isWalkable(world, point.x, point.z, 0.2) && points.every(other => Math.hypot(other.x - point.x, other.z - point.z) > 1.45)) points.push(point);
  }
}
assert.equal(points.length, 12, 'fixture needs twelve separate, walkable locations');
for (const [index, definition] of STARTER_ITEMS.entries()) {
  const item: Item = { id: 'review-pack-' + definition.id, assetId: definition.id, name: definition.name, description: definition.description,
    slot: definition.slot, rarity: 'common', level: 1, stats: { ...definition.stats }, locked: false };
  saved.player.inventory.push(item);
  saved.loot.push({ id: saved.nextId++, kind: 'item', item: { ...item, id: 'review-ground-' + definition.id }, amount: 1, ...points[index] });
}
const save = JSON.stringify(saved);
assert.equal(new GameEngine(42).loadSave(save), true, 'art fixture uses the real checkpoint validator');
console.log(JSON.stringify({ save, names: STARTER_ITEMS.map(definition => definition.name) }));
