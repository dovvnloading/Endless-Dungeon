import assert from 'node:assert/strict';
import test from 'node:test';
import { Random } from '../src/core/math';
import { GameEngine } from '../src/game/engine';
import { createPlayer, deriveStats, rollItem, createRelic } from '../src/game/progression';
import { STARTER_ITEMS, starterDefinition, rollStarterItem } from '../src/game/starter-items';
import { decodeSave } from '../src/game/save';
import type { ItemSlot, StarterAssetId } from '../src/game/types';

test('twelve original families cover four pieces per slot and four per origin chapter', () => {
  assert.equal(STARTER_ITEMS.length, 12);
  assert.equal(new Set(STARTER_ITEMS.map(item => item.id)).size, 12);
  assert.equal(new Set(STARTER_ITEMS.map(item => item.name)).size, 12);
  for (const chapter of [0, 1, 2]) assert.equal(STARTER_ITEMS.filter(item => item.chapter === chapter).length, 4);
  for (const slot of ['weapon', 'armor', 'relic'] as ItemSlot[]) assert.equal(STARTER_ITEMS.filter(item => item.slot === slot).length, 4);
  assert.equal(starterDefinition('__proto__'), undefined);
});

test('seeded opening rolls reach all available families without leaking future items or legendary powers', () => {
  const seen = new Set<StarterAssetId>();
  for (const chapter of [0, 1, 2]) {
    const random = new Random(0x37d2 + chapter);
    const repeat = new Random(0x37d2 + chapter);
    const localSeen = new Set<StarterAssetId>();
    let local = 0, rare = 0, magic = 0;
    for (let i = 0; i < 2400; i++) {
      const item = rollItem(random, chapter, 1 + chapter * 3, 'drop-' + i);
      assert.deepEqual(item, rollItem(repeat, chapter, 1 + chapter * 3, 'drop-' + i));
      const def = starterDefinition(item.assetId);
      assert.ok(def && def.chapter <= chapter);
      assert.equal(def.slot, item.slot);
      assert.equal(item.name, def.name);
      assert.equal(item.power, undefined);
      seen.add(def.id); localSeen.add(def.id);
      if (def.chapter === chapter) local++;
      if (item.rarity === 'rare') rare++;
      if (item.rarity === 'magic') magic++;
      assert.ok(Object.values(item.stats).every(value => Number.isFinite(value) && value > 0));
    }
    assert.equal(localSeen.size, 4 * (chapter + 1));
    assert.ok(chapter === 0 ? local === 2400 : local > 1800 && local < 2040);
    assert.ok(rare > 300 && rare < 470);
    assert.ok(magic > 900 && magic < 1120);
    const boss = rollItem(random, chapter, 4, 'boss', true);
    assert.equal(boss.rarity, 'legendary'); assert.ok(boss.power); assert.equal(boss.assetId, undefined);
    const cache = createRelic(random, chapter, 4, 'cache', 'nova-echo');
    assert.equal(cache.power, 'nova-echo'); assert.equal(cache.assetId, undefined);
  }
  assert.equal(seen.size, 12);
  assert.equal(rollStarterItem(new Random(1), 3, 10, 'late'), undefined);
  assert.equal(rollItem(new Random(1), 3, 10, 'late').assetId, undefined);
});

test('every family changes live derived equipment statistics and remains within save bounds at level 30', () => {
  const found = new Set<string>();
  const random = new Random(83);
  for (let i = 0; i < 600; i++) {
    const item = rollItem(random, 2, 30, 'end-' + i);
    if (found.has(item.assetId!)) continue;
    found.add(item.assetId!);
    const player = createPlayer();
    player.equipment[item.slot] = item;
    deriveStats(player);
    assert.ok(Number.isFinite(player.damage + player.maxHp + player.armor + player.critChance + player.manaRegen + player.moveSpeed));
    if (item.stats.damage) assert.equal(player.damage, 20 + (item.slot === 'weapon' ? 0 : 6) + item.stats.damage);
    if (item.stats.maxHp) assert.equal(player.maxHp, 140 + item.stats.maxHp);
    if (item.stats.armor) assert.equal(player.armor, 2 + item.stats.armor);
    if (item.stats.critChance) assert.ok(Math.abs(player.critChance - 0.08 - item.stats.critChance) < 1e-8);
    if (item.stats.manaRegen) assert.equal(player.manaRegen, 7 + item.stats.manaRegen);
    if (item.stats.moveSpeed) assert.equal(player.moveSpeed, 6.4 * (1 + item.stats.moveSpeed));
    const game = new GameEngine(42); game.startNew();
    game.state.player.inventory.push(item);
    assert.ok(decodeSave(game.serialize()));
  }
  assert.equal(found.size, 12);
});

test('art identity survives a save round-trip and invalid or cross-slot identities are rejected', () => {
  const game = new GameEngine(172); game.startNew();
  const item = rollItem(new Random(9), 0, 1, 'opening-item');
  game.state.player.inventory.push(item);
  assert.equal(game.equipItem(item.id), true);
  const save = game.serialize();
  const restored = new GameEngine(999);
  assert.equal(restored.loadSave(save), true);
  assert.deepEqual(restored.state.player.equipment[item.slot], item);
  const raw = JSON.parse(save);
  const savedItem = raw.player.inventory.find((entry: { id: string }) => entry.id === item.id);
  savedItem.assetId = 'missing-mesh';
  assert.equal(decodeSave(JSON.stringify(raw)), null);
  savedItem.assetId = STARTER_ITEMS.find(def => def.slot !== item.slot)!.id;
  assert.equal(decodeSave(JSON.stringify(raw)), null);
  delete savedItem.assetId;
  assert.ok(decodeSave(JSON.stringify(raw)), 'older v2 items without art identity are unchanged');
});
