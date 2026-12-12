import assert from 'node:assert/strict';
import test from 'node:test';
import { Random } from '../src/core/math';
import { GameEngine } from '../src/game/engine';
import { activeSetBonuses, equipmentSet, equippedSetPieces, EQUIPMENT_SETS, makeWearable, missingSetPieces, rollWearableReward, wearableDefinition, WEARABLES } from '../src/game/equipment-sets';
import { createPlayer, deriveStats, skillCooldown } from '../src/game/progression';
import { decodeSave } from '../src/game/save';
import { EMPTY_INPUT, type WearableId } from '../src/game/types';

const set = EQUIPMENT_SETS[0]!;
function piece(id: WearableId, chapter = 2) { return makeWearable(wearableDefinition(id)!, chapter, 5, id + '-instance'); }

test('nine authored wearables have distinct identities and bounded stats', () => {
  assert.equal(WEARABLES.length, 9);
  assert.equal(new Set(WEARABLES.map(def => def.id)).size, 9);
  for (const def of WEARABLES) {
    const item = makeWearable(def, 6, 30, def.id);
    assert.equal(item.slot, def.slot);
    assert.ok(Object.values(item.stats).every(stat => Number.isFinite(stat) && stat > 0));
    assert.equal(item.locked, Boolean(equipmentSet(item)));
  }
  assert.equal(wearableDefinition('__proto__'), undefined);
});

test('only distinct equipped pieces activate cumulative thresholds and replacement removes them', () => {
  const p = createPlayer();
  const [helm, chest, boots] = set.pieces.map(id => piece(id));
  p.inventory.push(helm!, chest!, boots!);
  assert.equal(equippedSetPieces(p.equipment, set).length, 0);
  assert.equal(skillCooldown(p, 'nova'), 6.8);
  p.equipment.helmet = helm!;
  deriveStats(p);
  assert.equal(p.armor, 2 + helm!.stats.armor!);
  p.equipment.armor = chest!;
  deriveStats(p);
  assert.equal(p.armor, 2 + helm!.stats.armor! + chest!.stats.armor! + 3);
  assert.equal(skillCooldown(p, 'nova'), 6.8);
  p.equipment.boots = boots!;
  deriveStats(p);
  assert.equal(equippedSetPieces(p.equipment, set).length, 3);
  assert.ok(Math.abs(skillCooldown(p, 'nova') - 5.1) < 1e-10);
  assert.equal(activeSetBonuses(p.equipment).armor, 3);
  p.equipment.helmet = piece('archive-visor');
  deriveStats(p);
  assert.equal(skillCooldown(p, 'nova'), 6.8);
  assert.equal(activeSetBonuses(p.equipment).armor, 3);
  p.equipment.boots = piece('sounding-boots');
  deriveStats(p);
  assert.equal(activeSetBonuses(p.equipment).armor, 0);
});

test('eligible boss rewards prefer missing set pieces and respect inventory, ground and chapter', () => {
  const p = createPlayer();
  const state = { chapter: 0, player: p, loot: [] as GameEngine['state']['loot'] };
  const boss = { boss: true, elite: true };
  const random = new Random(42);
  assert.equal(rollWearableReward(random, state, boss)?.id, 'vigil-helm');
  const helm = piece('vigil-helm', 0);
  state.loot.push({ id: 12, kind: 'item', x: 0, z: 0, item: helm, amount: 1 });
  assert.equal(missingSetPieces(state).length, 0);
  assert.equal(rollWearableReward(random, state, boss)?.chapter, 0);
  state.chapter = 2;
  assert.equal(rollWearableReward(random, state, boss)?.id, 'vigil-aegis');
  p.inventory.push(piece('vigil-aegis'));
  assert.equal(rollWearableReward(random, state, boss)?.id, 'vigil-sabatons');
  p.inventory.push(piece('vigil-sabatons'));
  assert.equal(missingSetPieces(state).length, 0);
  assert.equal(equipmentSet(makeWearable(rollWearableReward(random, state, boss)!, 2, 5, 'other')), undefined);
  for (let chapter = 0; chapter < 7; chapter++) {
    state.chapter = chapter;
    for (let i = 0; i < 100; i++) {
      const drop = rollWearableReward(random, state, { boss: false, elite: i % 2 === 0 });
      if (drop) assert.ok(drop.chapter <= chapter);
    }
  }
});

test('actual equipment actions protect pieces and set cooldown survives checkpoint restoration', () => {
  const game = new GameEngine(42); game.startNew();
  const p = game.state.player;
  const pieces = set.pieces.map(id => piece(id));
  p.inventory.push(...pieces);
  for (const item of pieces) {
    assert.equal(game.salvageItem(item.id), false);
    assert.equal(game.equipItem(item.id), true);
  }
  assert.ok(game.drainEvents().some(event => event.text?.includes('The Final Bell active')));
  game.tick(1 / 60, { ...EMPTY_INPUT, nova: true });
  assert.ok(p.cooldowns.nova > 5 && p.cooldowns.nova <= 5.1 + 1e-9);
  const serialized = game.serialize();
  const restored = new GameEngine(1);
  assert.equal(restored.loadSave(serialized), true);
  assert.equal(equippedSetPieces(restored.state.player.equipment, set).length, 3);
  assert.ok(Math.abs(skillCooldown(restored.state.player, 'nova') - 5.1) < 1e-10);
  const ordinary = piece('furnace-greaves');
  p.inventory.push(ordinary);
  const remaining = p.cooldowns.nova;
  assert.equal(game.equipItem(ordinary.id), true);
  assert.equal(p.cooldowns.nova, remaining, 'swapping cannot reset an in-progress cooldown');
  assert.equal(skillCooldown(p, 'nova'), 6.8);
  assert.ok(game.drainEvents().some(event => event.text?.includes('The Final Bell lost')));
});

test('legacy checkpoints default new slots to null and invalid identities/references are rejected', () => {
  const game = new GameEngine(12); game.startNew();
  const old = JSON.parse(game.serialize());
  delete old.player.equipment.helmet; delete old.player.equipment.boots;
  const migrated = decodeSave(JSON.stringify(old));
  assert.ok(migrated);
  assert.equal(migrated.player.equipment.helmet, null);
  assert.equal(migrated.player.equipment.boots, null);
  const item = piece('vigil-helm');
  game.state.player.inventory.push(item);
  game.equipItem(item.id);
  const valid = JSON.parse(game.serialize());
  for (const mutate of [
    (save: typeof valid) => { save.player.inventory[1].wearableId = 'forged'; },
    (save: typeof valid) => { save.player.inventory[1].wearableId = 'vigil-sabatons'; },
    (save: typeof valid) => { save.player.equipment.boots = item.id; },
    (save: typeof valid) => { delete save.player.inventory[1].wearableId; },
  ]) {
    const invalid = structuredClone(valid); mutate(invalid);
    assert.equal(decodeSave(JSON.stringify(invalid)), null);
  }
});
