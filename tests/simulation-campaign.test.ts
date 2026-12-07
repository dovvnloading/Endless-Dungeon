import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../src/core/math';
import { hasLineOfSight } from '../src/core/navigation';
import { TALENTS } from '../src/game/content';
import { GameEngine } from '../src/game/engine';
import { EMPTY_INPUT, type InputFrame, type Item, type Shrine } from '../src/game/types';

function itemScore(item: Item | null): number {
  if (!item) return 0;
  const stats = item.stats;
  return (stats.damage ?? 0) * 3 + (stats.maxHp ?? 0) * 0.18 + (stats.armor ?? 0) * 1.4
    + (stats.critChance ?? 0) * 100 + (stats.manaRegen ?? 0) * 2 + (stats.moveSpeed ?? 0) * 50;
}

/**
 * This agent has perfect knowledge of nearby simulation state, but uses only ordinary input
 * and public equipment/talent/retry/transition actions. It never edits health, damage, positions,
 * enemies, objective flags, or rewards. It is a progression regression, not a human balance study.
 */
test('an ordinary-action agent completes and saves the full seven-chapter campaign', { timeout: 60_000 }, context => {
  const game = new GameEngine(84021);
  game.startNew();
  let wardTarget: Shrine | null = null;
  let nextManagement = 0;
  let chapterStart = 0;
  let chapterDeaths = 0;
  const chapters: { chapter: number; seconds: number; deaths: number; level: number }[] = [];

  for (let frame = 0; frame < 1200 * 60; frame++) {
    const state = game.state;
    const player = state.player;
    if (state.phase === 'dead') {
      chapterDeaths++;
      assert.ok(chapterDeaths <= 15, `Chapter ${state.chapter + 1} repeatedly defeated the ordinary-action agent`);
      game.restartCheckpoint();
      wardTarget = null;
    }
    if (state.phase === 'chapter-complete' || state.phase === 'victory') {
      chapters.push({ chapter: state.chapter + 1, seconds: Math.round(state.time - chapterStart), deaths: chapterDeaths, level: player.level });
      chapterStart = state.time; chapterDeaths = 0; wardTarget = null;
      if (state.phase === 'victory') break;
      assert.equal(game.advanceChapter(), true);
      continue;
    }

    if (state.time > nextManagement) {
      nextManagement = state.time + 1;
      for (const slot of ['weapon', 'armor', 'relic'] as const) {
        const choices = player.inventory.filter(item => item.slot === slot).sort((a, b) => itemScore(b) - itemScore(a));
        if (choices[0] && itemScore(choices[0]) > itemScore(player.equipment[slot])) game.equipItem(choices[0].id);
      }
      for (const item of [...player.inventory]) {
        if (player.inventory.length > 28 && !Object.values(player.equipment).some(equipped => equipped?.id === item.id)) game.salvageItem(item.id);
      }
      const priorities = ['tempered-edge', 'iron-vow', 'conflagration', 'rekindling', 'executioner', 'mercy', 'afterimage', 'deep-coal', 'light-step'];
      while (player.talentPoints > 0) {
        const id = priorities.find(candidate => (player.talents[candidate] ?? 0) < TALENTS.find(talent => talent.id === candidate)!.maxRank);
        if (!id || !game.spendTalent(id)) break;
      }
    }

    if (!wardTarget || wardTarget.activated) {
      wardTarget = state.world.shrines.filter(shrine => !shrine.activated)
        .sort((a, b) => distance(player.x, player.z, a.x, a.z) - distance(player.x, player.z, b.x, b.z))[0] ?? null;
    }
    const destination = state.objective.bossDefeated ? state.world.exit : wardTarget ?? state.world.bossSpawn;
    const nearby = state.enemies.filter(enemy => enemy.hp > 0 && distance(enemy.x, enemy.z, player.x, player.z) < 13)
      .sort((a, b) => distance(a.x, a.z, player.x, player.z) - distance(b.x, b.z, player.x, player.z));
    const target = nearby[0];
    const targetDistance = target ? distance(player.x, player.z, target.x, target.z) : Infinity;
    const input: InputFrame = {
      ...EMPTY_INPUT, aimX: target?.x ?? destination.x, aimZ: target?.z ?? destination.z,
      potion: player.hp < player.maxHp * 0.48,
      moveTarget: target && targetDistance > 2 ? target : target ? { x: player.x, z: player.z } : destination,
      interact: distance(player.x, player.z, destination.x, destination.z) < 2.8 && frame % 20 === 0,
    };
    if (target) {
      input.attack = targetDistance < 3;
      input.lance = targetDistance < 11 && hasLineOfSight(state.world, player, target, 0.1);
      input.nova = targetDistance < 4 && (nearby.filter(enemy => distance(enemy.x, enemy.z, player.x, player.z) < 4).length >= 3 || target.boss);
    }

    const dangers = state.effects.filter(effect => effect.hostile
      && ((effect.damage > 0 && effect.delay < 0.65) || (effect.kind === 'telegraph' && effect.delay < 0.3))
      && distance(player.x, player.z, effect.x, effect.z) < effect.radius + 0.65
      && distance(player.x, player.z, effect.x, effect.z) > Math.max(0, effect.innerRadius - 0.65));
    if (dangers.length) {
      let best: { dx: number; dz: number; value: number } | null = null;
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const dx = Math.sin(angle); const dz = Math.cos(angle);
        const travel = player.cooldowns.dodge <= 0 ? 4.5 : 2.4;
        const point = { x: player.x + dx * travel, z: player.z + dz * travel };
        if (!hasLineOfSight(state.world, player, point, player.radius)) continue;
        let value = 0;
        for (const danger of dangers) {
          const d = distance(point.x, point.z, danger.x, danger.z);
          value += d > danger.radius + 1 ? 10 : d < danger.innerRadius - 1 ? 12 : -10 + d - danger.radius;
        }
        value -= nearby.reduce((sum, enemy) => sum + Math.max(0, 2 - distance(point.x, point.z, enemy.x, enemy.z)), 0) * 3;
        if (!best || value > best.value) best = { dx, dz, value };
      }
      if (best) {
        input.moveX = best.dx; input.moveZ = best.dz; input.moveTarget = undefined;
        input.dodge = player.cooldowns.dodge <= 0;
      }
    }
    game.tick(1 / 60, input);
    game.drainEvents();
  }

  assert.equal(game.state.phase, 'victory', `Agent stalled in chapter ${game.state.chapter + 1} with ${game.state.objective.seals} wards`);
  assert.equal(game.state.stats.chaptersCleared, 7);
  assert.equal(game.state.stats.sealsBound, 21);
  assert.ok(game.state.stats.kills >= 150);
  assert.ok(game.state.stats.itemsFound > 0);
  assert.ok(game.state.stats.damageTaken > 0);
  assert.ok(game.state.player.level > 10);
  const restored = new GameEngine(1);
  assert.equal(restored.loadSave(game.serialize()), true);
  assert.equal(restored.state.phase, 'victory');
  context.diagnostic(`Ordinary-action campaign trace: ${JSON.stringify(chapters)}`);
});
