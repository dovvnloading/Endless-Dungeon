import assert from 'node:assert/strict';
import test from 'node:test';
import { Random } from '../src/core/math';
import { GameEngine } from '../src/game/engine';
import { LEGENDARY_POTIONS, equippedPotion, potionBlockedReason, rollLegendaryPotion } from '../src/game/legendary-potions';
import { decodeSave } from '../src/game/save';
import { EMPTY_INPUT, type Item } from '../src/game/types';

test('28 stable legendary vessels are divided equally across seven seeded loot pools', () => {
  assert.equal(LEGENDARY_POTIONS.length, 28);
  assert.equal(new Set(LEGENDARY_POTIONS.map(p => p.id)).size, 28);
  for (let chapter = 0; chapter < 7; chapter++) {
    const expected = LEGENDARY_POTIONS.filter(p => p.chapter === chapter);
    assert.equal(expected.length, 4);
    const rng = new Random(193 + chapter);
    const replay = new Random(193 + chapter);
    const seen = new Set<string>();
    for (let i = 0; i < 128; i++) {
      const item = rollLegendaryPotion(rng, chapter, 10, `test-${i}`);
      assert.deepEqual(item, rollLegendaryPotion(replay, chapter, 10, `test-${i}`));
      assert.equal(item.rarity, 'legendary');
      assert.equal(item.slot, 'relic');
      assert.ok(expected.some(p => p.id === item.power));
      seen.add(item.power!);
    }
    assert.equal(seen.size, 4);
  }
});

for (const potion of LEGENDARY_POTIONS) {
  test(`${potion.name}: F uses a real charge, heals, grants its effects and survives save/load`, () => {
    const game = new GameEngine(1024);
    game.startNew();
    const player = game.state.player;
    const item: Item = { id: 'flask-test', name: potion.name, description: 'Test vessel',
      level: 1, rarity: 'legendary', slot: 'relic', stats: { maxHp: 1 }, power: potion.id };
    player.inventory.push(item);
    assert.ok(game.equipItem(item.id));
    assert.equal(equippedPotion(player)?.id, potion.id);
    const checkpoint = game.serialize();
    assert.ok(decodeSave(checkpoint));
    const restored = new GameEngine();
    assert.ok(restored.loadSave(checkpoint));
    assert.equal(equippedPotion(restored.state.player)?.id, potion.id);
    game.state.enemies = [];
    player.hp = player.maxHp * 0.1;
    player.mana = 0;
    player.invulnerable = 0;
    player.cooldowns.dodge = 1;
    player.cooldowns.lance = 1;
    player.cooldowns.nova = 1;
    game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
    assert.equal(player.potions, 3);
    assert.ok(Math.abs(player.hp - Math.min(player.maxHp, player.maxHp * (0.1 + potion.heal))) < 1e-6);
    assert.ok(Math.abs(player.mana - Math.min(player.maxMana, player.maxMana * potion.ember + player.manaRegen / 60)) < 1e-6);
    assert.equal(player.cooldowns.potion, 3);
    assert.equal(player.invulnerable, potion.guard);
    for (const skill of ['dodge', 'lance', 'nova'] as const) {
      assert.equal(player.cooldowns[skill], (potion.reset as readonly string[]).includes(skill) ? 0 : 1 - 1 / 60);
    }
    assert.equal(game.state.effects.some(effect => effect.kind === 'nova'), potion.burst > 0);
    assert.ok(game.drainEvents().some(event => event.type === 'relic' && event.kind === potion.id));
    game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
    assert.equal(player.potions, 3);
    const invalid = JSON.parse(checkpoint);
    invalid.player.inventory.find((entry: Item) => entry.id === item.id).rarity = 'rare';
    assert.equal(decodeSave(JSON.stringify(invalid)), null);
  });
}

test('full-life eligibility and relic replacement are shared with the HUD', () => {
  const game = new GameEngine(7);
  game.startNew();
  const player = game.state.player;
  const potion = LEGENDARY_POTIONS.find(p => p.id === 'banked-inferno')!;
  const item: Item = { id: 'inferno', name: potion.name, description: 'Test vessel', level: 1,
    rarity: 'legendary', slot: 'relic', stats: { manaRegen: 1 }, power: potion.id };
  const ordinary: Item = { id: 'ordinary', name: 'Ordinary relic', description: 'Test relic', level: 1,
    rarity: 'common', slot: 'relic', stats: { manaRegen: 1 } };
  player.inventory.push(item, ordinary);
  assert.ok(game.equipItem(item.id));
  assert.ok(potionBlockedReason(player));
  player.mana = 0;
  assert.equal(potionBlockedReason(player), undefined);
  assert.ok(game.equipItem(ordinary.id));
  assert.equal(equippedPotion(player), undefined);
  assert.equal(potionBlockedReason(player), 'Life is full');
  player.potions = 0;
  assert.equal(potionBlockedReason(player), 'No flasks remaining');
});
