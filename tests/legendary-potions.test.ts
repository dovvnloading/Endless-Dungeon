import assert from 'node:assert/strict';
import test from 'node:test';
import { Random } from '../src/core/math';
import { hasLineOfSight, isWalkable } from '../src/core/navigation';
import { GameEngine } from '../src/game/engine';
import { LEGENDARY_POTIONS, availablePotionPool, equippedPotion, makeLegendaryPotion, potionBlockedReason, rollLegendaryPotion } from '../src/game/legendary-potions';
import { decodeSave } from '../src/game/save';
import { EMPTY_INPUT, type Item, type Enemy } from '../src/game/types';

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
    assert.ok(Math.abs(player.hp - Math.min(player.maxHp, player.maxHp * (0.1 + potion.heal + potion.criticalBonus))) < 1e-6);
    assert.ok(Math.abs(player.mana - Math.min(player.maxMana, player.maxMana * potion.ember + player.manaRegen / 60)) < 1e-6);
    assert.equal(player.cooldowns.potion, 3);
    assert.equal(player.invulnerable, potion.guard);
    for (const skill of ['dodge', 'lance', 'nova'] as const) {
      assert.equal(player.cooldowns[skill], potion.reset.includes(skill) ? Math.max(0, 1 - 1 / 60 - potion.recharge) : 1 - 1 / 60);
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
  assert.ok(potionBlockedReason(game.state));
  player.mana = 0;
  assert.equal(potionBlockedReason(game.state), undefined);
  assert.ok(game.equipItem(ordinary.id));
  assert.equal(equippedPotion(player), undefined);
  assert.equal(potionBlockedReason(game.state), 'Life is full');
  player.potions = 0;
  assert.equal(potionBlockedReason(game.state), 'No flasks remaining');
});

function equip(game: GameEngine, id: string) {
  const potion = LEGENDARY_POTIONS.find(p => p.id === id)!;
  const item = makeLegendaryPotion(potion, 1, 'test-' + id);
  game.state.player.inventory.push(item);
  assert.ok(game.equipItem(item.id));
  return potion;
}

test('critical healing checks the pre-drink health threshold, not missing-health fraction', () => {
  for (const fraction of [0.35, 0.351]) {
    const game = new GameEngine(4); game.startNew(); game.state.enemies = [];
    const potion = equip(game, 'last-hearth');
    const p = game.state.player; p.hp = p.maxHp * fraction;
    game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
    // Use a deliberately smaller conditional-heal vessel below to distinguish the clamp.
    assert.ok(p.hp <= p.maxHp);
    assert.equal(p.potions, 3);
    assert.equal(potion.criticalBonus, 0.2);
  }
  const game = new GameEngine(4); game.startNew(); game.state.enemies = [];
  const potion = equip(game, 'thornblood');
  const p = game.state.player;
  p.hp = p.maxHp * 0.35;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.ok(Math.abs(p.hp / p.maxHp - (0.35 + potion.heal + potion.criticalBonus)) < 1e-6);
  p.cooldowns.potion = 0; p.hp = p.maxHp * 0.351;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.ok(Math.abs(p.hp / p.maxHp - (0.351 + potion.heal)) < 1e-6);
});

test('full-life burst requires a real reachable target and inflicts its authored damage', () => {
  const game = new GameEngine(12345); game.startNew();
  const potion = equip(game, 'vespers-last-light');
  const p = game.state.player;
  p.x = 0; p.z = 25; p.hp = p.maxHp; p.critChance = 0;
  const template = { ...game.state.enemies[0]! };
  game.state.enemies = [];
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.equal(p.potions, 4);
  const target: Enemy = { ...template, x: 0, z: 23.4, hp: 1000, maxHp: 1000, cooldown: 100 };
  const distant: Enemy = { ...target, id: target.id + 10000, z: 16 };
  game.state.enemies = [target, distant];
  assert.equal(potionBlockedReason(game.state), undefined);
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.equal(p.potions, 3);
  assert.equal(target.hp, 1000 - Math.round(p.damage * potion.burst));
  assert.equal(distant.hp, 1000);
  assert.ok(target.stun > 0.4);
  assert.ok(game.state.effects.some(e => e.kind === 'nova' && e.radius === potion.radius && e.color === potion.color));
  assert.ok(game.drainEvents().some(e => e.type === 'hit' && e.kind === 'potion-burst'));
});

test('ward cannot shorten existing immunity, follows the player and survives a dodge without stacking', () => {
  const game = new GameEngine(8); game.startNew(); game.state.enemies = [];
  const potion = equip(game, 'bellkeepers-blood');
  const p = game.state.player; p.hp = p.maxHp * 0.5; p.invulnerable = 2;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.ok(p.invulnerable > 1.9);
  assert.equal(game.state.effects.some(e => e.kind === 'potion-ward'), false);
  p.cooldowns.potion = 0; p.invulnerable = 0; p.hp = p.maxHp * 0.5;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true, dodge: true, moveX: 1 });
  assert.equal(p.invulnerable, potion.guard);
  game.tick(1 / 60, { ...EMPTY_INPUT, moveX: 1 });
  const ward = game.state.effects.find(e => e.kind === 'potion-ward')!;
  assert.equal(ward.x, p.x); assert.equal(ward.z, p.z);
  for (let i = 0; i < 100; i++) game.tick(1 / 60, { ...EMPTY_INPUT });
  assert.equal(p.invulnerable, 0);
  assert.equal(game.state.effects.some(e => e.kind === 'potion-ward'), false);
  const charges = p.potions;
  p.cooldowns.potion = 0; p.hp = p.maxHp;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.equal(p.potions, charges, 'no threat, no unnecessary ward expenditure');
});

test('chapter pools prioritize unowned native vessels, then earlier vessels, never future ones', () => {
  const game = new GameEngine(11); game.startNew();
  game.state.chapter = 1;
  const native = LEGENDARY_POTIONS.filter(p => p.chapter === 1);
  assert.deepEqual(availablePotionPool(game.state).map(p => p.id), native.map(p => p.id));
  for (const potion of native) game.state.player.inventory.push(makeLegendaryPotion(potion, 5, potion.id));
  assert.ok(availablePotionPool(game.state).every(p => p.chapter === 0));
  const first = availablePotionPool(game.state)[0]!;
  game.state.loot.push({ id: 100, kind: 'item', x: 0, z: 25, amount: 1, item: makeLegendaryPotion(first, 5, 'floor') });
  assert.ok(!availablePotionPool(game.state).some(p => p.id === first.id));
});

test('a real elite kill retains the ordinary drop; bonus flasks stay unique and do not auto-equip', () => {
  const game = new GameEngine(123); game.startNew();
  const p = game.state.player; p.x = 0; p.z = 25; p.critChance = 0;
  const template = { ...game.state.enemies[0]! };
  for (let i = 0; i < 32; i++) {
    game.state.enemies = [{ ...template, x: 0, z: 23, hp: 1, elite: true, cooldown: 100 }];
    p.cooldowns.attack = 0; p.attackTimer = 0;
    for (let frame = 0; frame < 30; frame++) game.tick(1 / 60, { ...EMPTY_INPUT, attack: true, aimX: 0, aimZ: 23 });
  }
  const drops = game.state.loot.filter(d => d.item);
  const rewards = [...p.inventory, ...drops.map(drop => drop.item!)];
  const flaskRewards = rewards.filter(item => LEGENDARY_POTIONS.some(potion => potion.id === item.power));
  assert.equal(game.state.stats.kills, 32);
  assert.ok(drops.some(d => d.item?.assetId), 'authored equipment remains in ordinary loot');
  assert.equal(flaskRewards.length, 4, 'count both grounded and immediately collected bonus vessels');
  assert.equal(new Set(flaskRewards.map(item => item.power)).size, 4);
  assert.ok(p.inventory.some(item => LEGENDARY_POTIONS.some(potion => potion.id === item.power)), 'normal pickup collects real flask loot');
  assert.equal(equippedPotion(p), undefined, 'picking up a legendary flask must not silently change F');
  assert.ok(decodeSave(game.serialize()), 'bonus items preserve the ordinary save cap and identity namespace');
});

test('a pillar blocks a full-life rupture even when the enemy is within the advertised radius', () => {
  const game = new GameEngine(123); game.startNew();
  const potion = equip(game, 'vespers-last-light');
  const pillar = game.state.world.obstacles.find(o => o.z === 25 && o.x > 0)!;
  const p = game.state.player; p.x = pillar.x - pillar.radius - 0.52; p.z = pillar.z;
  p.hp = p.maxHp; p.critChance = 0;
  const enemy: Enemy = { ...game.state.enemies[0]!, x: pillar.x + pillar.radius + 0.5, z: pillar.z, hp: 1000, maxHp: 1000, cooldown: 100 };
  game.state.enemies = [enemy];
  assert.ok(isWalkable(game.state.world, p.x, p.z, p.radius));
  assert.ok(isWalkable(game.state.world, enemy.x, enemy.z, enemy.radius));
  assert.ok(Math.abs(enemy.x - p.x) < potion.radius);
  assert.equal(hasLineOfSight(game.state.world, p, enemy, 0.1), false);
  assert.ok(potionBlockedReason(game.state));
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.equal(p.potions, 4);
  assert.equal(enemy.hp, 1000);
  p.hp *= 0.5;
  game.tick(1 / 60, { ...EMPTY_INPUT, potion: true });
  assert.equal(p.potions, 3, 'healing remains useful even with a blocked burst');
  assert.equal(enemy.hp, 1000, 'burst never damages through the pillar');
});

test('catalog values remain bounded and roles preserve meaningful costs', () => {
  const art = new Set<string>();
  for (const potion of LEGENDARY_POTIONS) {
    assert.ok(potion.heal > 0 && potion.heal + potion.criticalBonus <= 1.000001);
    assert.ok(potion.ember >= 0 && potion.ember <= 1);
    assert.ok(potion.guard >= 0 && potion.guard <= 1.5);
    assert.ok(potion.recharge <= 4.5);
    assert.ok(potion.burst <= 2.2 && potion.radius <= 4);
    assert.equal(potion.burst > 0, potion.radius > 0);
    assert.equal(potion.reset.length > 0, potion.recharge > 0);
    assert.ok(!art.has(potion.shape + ':' + potion.trim), 'every physical profile/fitting pair is exclusive');
    art.add(potion.shape + ':' + potion.trim);
    if (potion.role === 'renewal') assert.ok(potion.criticalBonus > 0);
    if (potion.role === 'rupture') assert.ok(potion.burst > 0 && potion.heal <= 0.45);
    if (potion.role === 'ward') assert.ok(potion.guard > 0);
    if (potion.role === 'tempo') assert.ok(potion.recharge > 0);
  }
});
