import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../src/core/math';
import { GameEngine } from '../src/game/engine';
import { skillCooldown } from '../src/game/progression';
import { EMPTY_INPUT, type AreaEffect, type Enemy, type InputFrame, type Projectile } from '../src/game/types';

const STEP = 1 / 60;

function fixture(overrides: Partial<Enemy> = {}): { game: GameEngine; enemy: Enemy } {
  const game = new GameEngine(84021);
  game.startNew();
  Object.assign(game.state.player, { x: 0, z: 25, critChance: 0, invulnerable: 0 });
  const enemy: Enemy = { ...game.state.enemies[0]!, x: 0, z: 23, spawnX: 0, spawnZ: 23, hp: 1000, maxHp: 1000, speed: 0, cooldown: 100, ...overrides };
  game.state.enemies = [enemy];
  game.drainEvents();
  return { game, enemy };
}

function advance(game: GameEngine, seconds: number, input: Partial<InputFrame> = {}): void {
  for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) game.tick(STEP, { ...EMPTY_INPUT, ...input });
}

function projectile(id: number, x: number, z: number, hostile: boolean): Projectile {
  return { id, x, z, hostile, kind: hostile ? 'bolt' : 'ember', vx: 0, vz: 0, radius: 0.22, life: 1, damage: 100, sourceId: hostile ? 1 : 0, pierce: 1, hitIds: [], color: 0xffb967 };
}

function hazard(id: number, x: number, z: number, hostile: boolean, values: Partial<AreaEffect> = {}): AreaEffect {
  return { id, x, z, hostile, kind: 'hazard', radius: 0.8, innerRadius: 0, angle: 0, arc: Math.PI * 2, duration: 1, remaining: 1, delay: 0, damage: 100, color: 0xffb967, sourceId: hostile ? 1 : 0, pulse: 0, interval: 0.5, triggered: false, ...values };
}

for (const source of ['projectiles', 'effects'] as const) {
  test(`lethal ${source} stop the step before friendly damage, on-kill healing, and nearby loot`, () => {
    const { game, enemy } = fixture({ hp: 1 });
    const player = game.state.player;
    player.hp = 1;
    player.talents.mercy = 1;
    player.xp = player.xpToNext - 1;
    game.state.loot = [{ id: 8100, kind: 'gold', x: player.x, z: player.z, amount: 37 }];
    if (source === 'projectiles') game.state.projectiles = [projectile(8101, player.x, player.z, true), projectile(8102, enemy.x, enemy.z, false)];
    else game.state.effects = [hazard(8101, player.x, player.z, true), hazard(8102, enemy.x, enemy.z, false)];

    game.tick(STEP);

    assert.equal(game.state.phase, 'dead');
    assert.equal(player.hp, 0, 'post-death kills must not heal or level the defeated player');
    assert.equal(enemy.hp, 1, 'the remainder of the world cannot keep attacking after death');
    assert.equal(game.state.stats.kills, 0);
    assert.equal(player.level, 1);
    assert.equal(player.gold, 0);
    assert.equal(game.state.loot.length, 1, 'nearby rewards remain available after checkpoint recovery');
    const events = game.drainEvents();
    assert.equal(events.filter(event => event.type === 'death').length, 1);
    assert.equal(events.filter(event => ['kill', 'level-up', 'pickup'].includes(event.type)).length, 0);
    const stopped = structuredClone(game.state);
    advance(game, 1, { attack: true, lance: true, nova: true, potion: true });
    assert.deepEqual(game.state, stopped);
    game.restartCheckpoint();
    assert.equal(game.state.phase, 'playing');
    assert.equal(game.state.enemies[0]?.hp, enemy.maxHp);
    assert.equal(game.state.loot.length, 1);
  });
}

test('Cinder Nova interrupts a running charge instead of storing a surprise lunge until stun ends', () => {
  const { game, enemy } = fixture({ kind: 'stalker', x: 0, z: 20, spawnZ: 20, radius: 0.4, cooldown: 0 });
  game.state.player.invulnerable = 100;
  advance(game, 0.82);
  assert.ok(enemy.z > 20.5, 'the enemy must have begun its actual warned charge');
  game.tick(STEP, { ...EMPTY_INPUT, nova: true });
  assert.ok(enemy.stun > 0.7);
  const interrupted = { x: enemy.x, z: enemy.z };
  advance(game, 1.25);
  assert.equal(enemy.stun, 0, 'the review extends beyond the stun window');
  assert.ok(distance(enemy.x, enemy.z, interrupted.x, interrupted.z) < 0.001, 'the interrupted charge cannot restart without another attack warning');
  assert.equal(game.state.player.hp, game.state.player.maxHp);
});

for (const skill of ['lance', 'nova'] as const) {
  test(`${skill} accepts input immediately and cancels a replaced cleave windup`, () => {
    const { game, enemy } = fixture();
    game.tick(STEP, { ...EMPTY_INPUT, attack: true, aimX: 0, aimZ: 20 });
    assert.equal(enemy.hp, 1000, 'the sword has not contacted during anticipation');
    game.tick(STEP, { ...EMPTY_INPUT, [skill]: true, aimX: 0, aimZ: 20 });
    assert.equal(game.state.player.lastAction, skill);
    assert.ok(game.state.player.cooldowns[skill] > 0, 'a tapped spell must not be swallowed by an invisible recovery gate');
    advance(game, 0.3, { aimX: 0, aimZ: 20 });
    const events = game.drainEvents();
    assert.ok(events.some(event => event.type === 'cast' && event.kind === skill));
    assert.ok(events.some(event => event.type === 'hit' && event.kind === skill));
    assert.equal(events.filter(event => event.type === 'hit' && event.kind === 'attack').length, 0, 'a spell pose cannot conceal a later sword hit');
    assert.ok(game.state.player.cooldowns.attack > 0, 'cancelling is not a way to bypass the sword cooldown');
  });
}

test('cleave contact and the visible sector share one arc, including bodies crossing its edge', () => {
  const { game, enemy } = fixture();
  const angle = 1.25;
  enemy.x = Math.sin(angle) * 2.3;
  enemy.z = 25 + Math.cos(angle) * 2.3;
  game.tick(STEP, { ...EMPTY_INPUT, attack: true, aimX: 0, aimZ: 30 });
  advance(game, 0.15, { aimX: 0, aimZ: 30 });
  const slash = game.state.effects.find(effect => effect.kind === 'slash');
  assert.ok(slash);
  assert.equal(slash.arc, 2.3, 'the slash depicts the same 1.15-radian half-angle used for contact');
  assert.equal(enemy.hp, 974, 'a target whose collision body overlaps the visible sword sector is struck');

  const beyond = fixture();
  beyond.enemy.x = Math.sin(1.6) * 2.3;
  beyond.enemy.z = 25 + Math.cos(1.6) * 2.3;
  advance(beyond.game, 0.2, { attack: true, aimX: 0, aimZ: 30 });
  assert.equal(beyond.enemy.hp, 1000, 'a body wholly outside the visible arc remains safe');
});

test('sector corners do not damage a player whose entire body lies outside the warning', () => {
  for (const touching of [false, true]) {
    const { game } = fixture();
    const radius = 3;
    const d = radius + 0.4;
    const angle = Math.PI / 4 + (touching ? 0 : Math.asin(game.state.player.radius / d) * 0.95);
    game.state.player.x = Math.sin(angle) * d;
    game.state.player.z = 25 + Math.cos(angle) * d;
    game.state.effects = [hazard(8200, 0, 25, true, { radius, arc: Math.PI / 2 })];
    game.tick(STEP);
    assert.equal(game.state.player.hp < game.state.player.maxHp, touching, touching
      ? 'a body overlapping the end of the visible sector is hit'
      : 'independent radius and angle tolerances must not create a hidden diagonal corner');
  }
});

test('Afterimage cooldowns agree with the shared skill calculation for every supported rank', () => {
  for (let rank = 0; rank <= 3; rank++) {
    const { game } = fixture();
    game.state.enemies = [];
    game.state.player.talents.afterimage = rank;
    game.tick(STEP, { ...EMPTY_INPUT, dodge: true, moveX: 1 });
    assert.equal(game.state.player.cooldowns.dodge, skillCooldown(game.state.player, 'dodge'));
    assert.equal(game.state.player.cooldowns.dodge, 1.55 * (1 - rank * 0.1));
  }
});
