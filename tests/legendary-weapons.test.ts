import assert from 'node:assert/strict';
import test from 'node:test';
import { GameEngine } from '../src/game/engine';
import { createLegendaryWeapon, equippedLegendaryWeapon, LEGENDARY_WEAPONS, legendaryWeaponDefinition } from '../src/game/legendary-weapons';
import { decodeSave } from '../src/game/save';
import { EMPTY_INPUT, type Enemy, type InputFrame } from '../src/game/types';
import { createStarterGeometry } from '../src/engine/starter-sculpt';
import { ActorFactory } from '../src/engine/actor-motion';

function fixture(chapter: number, z = 23): { game: GameEngine; enemy: Enemy } {
  const game = new GameEngine(84021);
  game.startNew();
  const player = game.state.player;
  const weapon = createLegendaryWeapon(chapter, 1, 'legendary-fixture');
  player.inventory.push(weapon);
  assert.ok(game.equipItem(weapon.id));
  Object.assign(player, { x: 0, z: 25, critChance: 0, hp: 75 });
  const enemy: Enemy = { ...game.state.enemies[0]!, x: 0, z, spawnX: 0, spawnZ: z, hp: 1000, maxHp: 1000, speed: 0, cooldown: 100 };
  game.state.enemies = [enemy];
  game.drainEvents();
  return { game, enemy };
}
function advance(game: GameEngine, seconds: number, input: Partial<InputFrame> = {}): void {
  for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) game.tick(1 / 60, { ...EMPTY_INPUT, ...input });
}

test('seven distinct legendary weapon identities scale and survive version-two save validation', () => {
  assert.equal(LEGENDARY_WEAPONS.length, 7);
  assert.equal(new Set(LEGENDARY_WEAPONS.map(def => def.id)).size, 7);
  assert.equal(legendaryWeaponDefinition('__proto__'), undefined);
  for (const def of LEGENDARY_WEAPONS) {
    const game = new GameEngine(23); game.startNew();
    const item = createLegendaryWeapon(def.chapter, 30, def.id);
    assert.equal(item.rarity, 'legendary'); assert.equal(item.slot, 'weapon');
    assert.ok(item.stats.damage! > createLegendaryWeapon(def.chapter, 1, def.id).stats.damage!);
    game.state.player.inventory.push(item);
    assert.ok(game.equipItem(item.id));
    const saved = game.serialize();
    assert.ok(decodeSave(saved));
    const restored = new GameEngine(55);
    assert.ok(restored.loadSave(saved));
    assert.deepEqual(restored.state.player.equipment.weapon, item);
    assert.equal(equippedLegendaryWeapon(restored.state.player)?.id, def.id);
    for (const bad of ['unknown', null, 7]) {
      const raw = JSON.parse(saved);
      raw.player.inventory.find((entry: { id: string }) => entry.id === item.id).legendaryWeaponId = bad;
      assert.equal(decodeSave(JSON.stringify(raw)), null);
    }
    const raw = JSON.parse(saved);
    raw.player.inventory.find((entry: { id: string }) => entry.id === item.id).rarity = 'rare';
    assert.equal(decodeSave(JSON.stringify(raw)), null);
  }
});

test('Bellrender extends actual contact and the displayed slash footprint; unequipping removes it', () => {
  const { game, enemy } = fixture(0, 21.6);
  advance(game, 0.2, { attack: true, aimZ: 20 });
  assert.ok(enemy.hp < 1000);
  const slash = game.state.effects.find(effect => effect.kind === 'slash')!;
  assert.ok(Math.abs(slash.radius - 3.2) < 1e-8); assert.ok(Math.abs(slash.arc - 2.75) < 1e-8);
  assert.equal(slash.color, LEGENDARY_WEAPONS[0]!.color);
  assert.ok(game.drainEvents().some(event => event.type === 'weapon' && event.kind === 'bellrender'));
  assert.ok(game.equipItem(game.state.player.inventory[0]!.id));
  game.state.player.cooldowns.attack = 0; game.state.player.attackTimer = 0;
  const hp = enemy.hp;
  advance(game, 0.2, { attack: true, aimZ: 20 });
  assert.equal(enemy.hp, hp);
});

test('Drowned Fang modifies lance travel/pierce and Starless Verdict modifies damage/pierce', () => {
  for (const chapter of [1, 5]) {
    const { game } = fixture(chapter, 20);
    const damage = game.state.player.damage;
    advance(game, 1 / 60, { lance: true, aimZ: 20 });
    const projectile = game.state.projectiles.find(p => !p.hostile)!;
    assert.ok(projectile);
    assert.equal(projectile.pierce, chapter === 1 ? 5 : 4);
    assert.ok(Math.abs(Math.hypot(projectile.vx, projectile.vz) - (chapter === 1 ? 25 : 20)) < 1e-8);
    assert.ok(Math.abs(projectile.damage - damage * 1.75 * (chapter === 5 ? 1.30 : 1)) < 1e-8);
  }
});

test('Furnaceheart and Crownfall modify Nova damage and exact footprint', () => {
  for (const chapter of [2, 6]) {
    const { game, enemy } = fixture(chapter);
    const damage = game.state.player.damage;
    advance(game, 1 / 60, { nova: true, aimZ: 20 });
    assert.equal(enemy.hp, 1000 - Math.round(damage * 1.8 * (chapter === 2 ? 1.35 : 1.15)));
    const nova = game.state.effects.find(effect => effect.kind === 'nova')!;
    assert.ok(Math.abs(nova.radius - (chapter === 2 ? 4.2 : 5.4)) < 1e-8);
  }
});

test('Marrow heals from actual contact with a bounded total; Thornwake staggers non-boss targets', () => {
  const marrow = fixture(3);
  const damage = marrow.game.state.player.damage;
  advance(marrow.game, 0.2, { attack: true, aimZ: 20 });
  assert.equal(marrow.game.state.player.hp, 75 + Math.min(15, Math.round(Math.round(damage) * 0.12)));
  const thorn = fixture(4);
  advance(thorn.game, 0.2, { attack: true, aimZ: 20 });
  assert.ok(thorn.enemy.stun > 0.4);
});

test('all seven original weapon volumes expose emissive surfaces and can be cached in the existing actor rig', () => {
  const factory = new ActorFactory();
  const actor = factory.create('player');
  const signatures = new Set<string>();
  try {
    for (const def of LEGENDARY_WEAPONS) {
      const geometry = createStarterGeometry(def.id);
      try {
        const position = geometry.getAttribute('position');
        const params = geometry.getAttribute('surfaceParams');
        assert.ok(position.count > 100 && position.count === params.count);
        assert.ok(geometry.boundingSphere && geometry.boundingSphere.radius < 1.1);
        assert.ok(Array.from({ length: params.count }, (_, i) => params.getZ(i)).some(value => value > 1));
        signatures.add(position.count + ':' + geometry.boundingBox!.max.x.toFixed(3) + ':' + geometry.boundingBox!.max.y.toFixed(3));
        const rig = factory.weaponRig(def);
        assert.equal(factory.weaponRig(def), rig);
        actor.setWeaponRig(rig);
        assert.equal(actor.group.userData.sculptTriangles, rig.triangles);
      } finally { geometry.dispose(); }
    }
    assert.equal(signatures.size, 7);
    actor.setWeaponRig();
  } finally { actor.dispose(); factory.dispose(); }
});
