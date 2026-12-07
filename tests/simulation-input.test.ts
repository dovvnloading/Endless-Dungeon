import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../src/core/math';
import { GameEngine } from '../src/game/engine';
import { EMPTY_INPUT, type InputFrame } from '../src/game/types';

function fresh(): GameEngine {
  const game = new GameEngine(71931);
  game.startNew();
  game.state.enemies = [];
  return game;
}

function advance(game: GameEngine, frames: number, input: Partial<InputFrame> = {}): void {
  for (let frame = 0; frame < frames; frame++) game.tick(1 / 60, { ...EMPTY_INPUT, ...input });
}

test('click movement continues while its current destination is supplied, and stops when intent clears', () => {
  const game = fresh();
  const start = { ...game.state.world.spawn };
  const destination = { x: 0, z: 35 };
  advance(game, 12, { moveTarget: destination });
  assert.ok(distance(start.x, start.z, game.state.player.x, game.state.player.z) > 0.5);
  const stopped = { x: game.state.player.x, z: game.state.player.z };
  advance(game, 30);
  assert.deepEqual({ x: game.state.player.x, z: game.state.player.z }, stopped, 'a stale route cannot survive cleared input');
  advance(game, 120, { moveTarget: destination });
  assert.ok(distance(game.state.player.x, game.state.player.z, destination.x, destination.z) < 0.05, 'a fresh click still reaches its destination');
});

test('standing attacks and ranged casts cancel a previous ground route before moving', () => {
  for (const action of ['attack', 'lance'] as const) {
    const game = fresh();
    advance(game, 12, { moveTarget: { x: 0, z: 35 } });
    const stopped = { x: game.state.player.x, z: game.state.player.z };
    advance(game, 30, { [action]: true, aimX: 0, aimZ: 20 });
    assert.deepEqual({ x: game.state.player.x, z: game.state.player.z }, stopped, `${action} must not carry the player along an old route`);
    assert.ok(game.drainEvents().some(event => event.type === 'cast' && event.kind === action), 'the intended attack still executes');
  }
});

test('pause and focus recovery require a new destination before click movement resumes', () => {
  const game = fresh();
  advance(game, 12, { moveTarget: { x: 0, z: 35 } });
  game.pause();
  const stopped = { x: game.state.player.x, z: game.state.player.z };
  advance(game, 30, { moveTarget: { x: 0, z: 25 } });
  game.resume();
  advance(game, 30);
  assert.deepEqual({ x: game.state.player.x, z: game.state.player.z }, stopped, 'an old or paused click cannot restart movement');
  advance(game, 12, { moveTarget: { x: 0, z: 35 } });
  assert.ok(distance(game.state.player.x, game.state.player.z, stopped.x, stopped.z) > 0.5);
});

test('keyboard movement can replace and then release a click route without restoring it', () => {
  const game = fresh();
  advance(game, 12, { moveTarget: { x: 0, z: 35 } });
  advance(game, 12, { moveX: 1 });
  const stopped = { x: game.state.player.x, z: game.state.player.z };
  advance(game, 30);
  assert.deepEqual({ x: game.state.player.x, z: game.state.player.z }, stopped);
});
