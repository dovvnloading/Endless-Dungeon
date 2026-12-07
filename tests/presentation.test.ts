import assert from 'node:assert/strict';
import test from 'node:test';
import { SkinnedMesh, Vector3 } from 'three';
import { ActorFactory, type ActorKind } from '../src/engine/actors';
import { AudioEngine } from '../src/engine/audio';
import { CHAPTER_SOUND, encounterPressure } from '../src/engine/audio-score';
import { GameEngine } from '../src/game/engine';
import type { Actor, Enemy, Player } from '../src/game/types';

const ACTOR_KINDS: readonly ActorKind[] = ['player', 'husk', 'stalker', 'acolyte', 'brute', 'boss'];

test('sculpted rigs keep weighted vertices finite and in bounds through action, death, and revival', () => {
  const factory = new ActorFactory();
  const point = new Vector3();
  const game = new GameEngine(1937); game.startNew();
  try {
    for (const kind of ACTOR_KINDS) {
      const visual = factory.create(kind);
      const mesh = visual.body.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
      assert.ok(mesh?.isSkinnedMesh, `${kind}: the authored surface must be skinned`);
      const indices = mesh.geometry.getAttribute('skinIndex'), weights = mesh.geometry.getAttribute('skinWeight');
      const positions = mesh.geometry.getAttribute('position');
      assert.equal(indices.count, positions.count); assert.equal(weights.count, positions.count);
      for (let i = 0; i < indices.count; i++) {
        const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
        assert.ok(Math.abs(sum - 1) < 0.0001, `${kind}: normalized skin weights`);
        for (let component = 0; component < 4; component++) {
          assert.ok(indices.getComponent(i, component) < mesh.skeleton.bones.length, `${kind}: valid joint index`);
        }
      }
      const actor: Player | Enemy = kind === 'player' ? { ...game.state.player } : { ...game.state.enemies[0], kind, hp: 100, maxHp: 100 };
      actor.hp = 100; actor.angle = 0.5;
      for (let frame = 0; frame < 230; frame++) {
        actor.x += frame < 60 ? 0.055 : 0;
        actor.attackTimer = frame >= 60 && frame < 87 ? Math.max(0, 0.44 - (frame - 60) / 60) : 0;
        actor.hurtTimer = frame >= 90 && frame < 100 ? 0.17 - (frame - 90) / 60 : 0;
        actor.hp = frame >= 130 && frame < 200 ? 0 : 100;
        if ('dodgeTimer' in actor) { actor.lastAction = 'attack'; actor.dodgeTimer = frame >= 105 && frame < 124 ? 0.32 - (frame - 105) / 60 : 0; }
        else { actor.windup = frame < 60 ? 1 - frame / 60 : 0; actor.stun = 0; }
        visual.update(actor, 1 / 60, frame / 60, true);
        visual.group.updateMatrixWorld(true); mesh.skeleton.update();
        if (frame % 7 === 0 || frame === 199 || frame === 200) {
          for (let i = 0; i < positions.count; i += 71) {
            mesh.getVertexPosition(i, point);
            assert.ok(Number.isFinite(point.x + point.y + point.z), `${kind}: finite posed vertex`);
            assert.ok(mesh.boundingSphere!.containsPoint(point), `${kind}: conservative sphere at frame ${frame}`);
            assert.ok(mesh.boundingBox!.containsPoint(point), `${kind}: conservative box at frame ${frame}`);
          }
        }
        if (frame === 200) assert.equal(visual.group.rotation.x, 0, `${kind}: checkpoint revival clears death tilt`);
      }
      visual.dispose();
    }
  } finally { factory.dispose(); }
});

test('actor instances share sculpt resources while skeleton textures have independent lifetimes', () => {
  const factory = new ActorFactory();
  const a = factory.create('player'), b = factory.create('player');
  const first = a.body.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  const second = b.body.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  assert.equal(first.geometry, second.geometry); assert.equal(first.material, second.material);
  assert.notEqual(first.skeleton, second.skeleton);
  assert.notEqual(first.skeleton.bones[0], second.skeleton.bones[0]);
  assert.equal(first.geometry.groups.length, 0, 'surface material variations do not multiply draw groups');
  let geometryDisposals = 0, materialDisposals = 0, skeletonDisposals = 0;
  first.geometry.addEventListener('dispose', () => geometryDisposals++);
  assert.ok(!Array.isArray(first.material));
  first.material.addEventListener('dispose', () => materialDisposals++);
  first.skeleton.computeBoneTexture(); second.skeleton.computeBoneTexture();
  assert.notEqual(first.skeleton.boneTexture, second.skeleton.boneTexture);
  first.skeleton.boneTexture!.addEventListener('dispose', () => skeletonDisposals++);
  a.dispose(); a.dispose();
  assert.equal(skeletonDisposals, 1); assert.equal(first.skeleton.boneTexture, null);
  assert.ok(second.skeleton.boneTexture, 'a living twin retains its skeleton');
  assert.equal(geometryDisposals, 0); assert.equal(materialDisposals, 0);
  const actor: Actor = { id: 1, x: 0, z: 0, angle: 0, radius: 0.4, hp: 100, maxHp: 100, attackTimer: 0, hurtTimer: 0 };
  b.update(actor, 1 / 60, 1, true);
  const c = factory.create('player');
  assert.equal((c.body.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh).geometry, second.geometry);
  b.dispose(); c.dispose(); factory.dispose(); factory.dispose();
  assert.equal(geometryDisposals, 1); assert.equal(materialDisposals, 1);
  assert.throws(() => factory.create('player'), /after disposal/);
});

test('a shorter spell animation interrupts the cleave facing lock using the actual action ID', () => {
  const factory = new ActorFactory(), visual = factory.create('player');
  const game = new GameEngine(77); game.startNew();
  const player = game.state.player;
  player.angle = 0; player.attackTimer = 0.44; player.lastAction = 'attack';
  visual.update(player, 1 / 60, 0, true);
  player.angle = Math.PI / 2; player.attackTimer = 0.25; player.lastAction = 'lance';
  visual.update(player, 1 / 60, 1 / 60, true);
  assert.equal(visual.group.rotation.y, player.angle, 'lance facing follows its actual projectile direction');
  const mesh = visual.body.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  assert.ok(mesh.skeleton.getBoneByName('shoulder-left')!.rotation.x < -0.7, 'spell casting arm extends instead of retaining the sword sweep');
  visual.dispose(); factory.dispose();
});

// These Web Audio mocks verify scheduling and ownership, never audible mix quality.
class MockParam {
  value = 0;
  lastRamp: { value: number; time: number } | null = null;
  cancelScheduledValues(_time: number): this { return this; }
  setValueAtTime(value: number, _time: number): this { this.value = value; return this; }
  setTargetAtTime(value: number, _time: number, _constant: number): this { this.value = value; return this; }
  linearRampToValueAtTime(value: number, time: number): this { this.value = value; this.lastRamp = { value, time }; return this; }
  exponentialRampToValueAtTime(value: number, _time: number): this { assert.ok(value > 0); this.value = value; return this; }
}
class MockNode {
  readonly connections = new Set<MockNode>();
  readonly gain = new MockParam(); readonly frequency = new MockParam(); readonly Q = new MockParam();
  readonly pan = new MockParam(); readonly detune = new MockParam();
  readonly threshold = new MockParam(); readonly knee = new MockParam(); readonly ratio = new MockParam();
  readonly attack = new MockParam(); readonly release = new MockParam();
  type = ''; buffer: unknown; loop = false;
  connect(node: MockNode): MockNode { this.connections.add(node); return node; }
  disconnect(): void { this.connections.clear(); }
}
class MockSource extends MockNode {
  onended: (() => void) | null = null;
  startAt = Infinity; stopAt = Infinity; ended = false;
  start(time = 0): void { this.startAt = time; }
  stop(time = 0): void { this.stopAt = time; }
}
class MockContext {
  static instances: MockContext[] = [];
  static denyResume = false;
  static failGraph = false;
  readonly nodes: MockNode[] = [];
  readonly sources: MockSource[] = [];
  readonly sampleRate = 8000;
  readonly destination = new MockNode();
  currentTime = 0;
  state = 'suspended';
  constructor() { MockContext.instances.push(this); }
  private node(): MockNode { const node = new MockNode(); this.nodes.push(node); return node; }
  private source(): MockSource { const source = new MockSource(); this.nodes.push(source); this.sources.push(source); return source; }
  createGain(): MockNode { return this.node(); }
  createDynamicsCompressor(): MockNode { return this.node(); }
  createBiquadFilter(): MockNode { return this.node(); }
  createStereoPanner(): MockNode { return this.node(); }
  createConvolver(): MockNode { if (MockContext.failGraph) throw new Error('Device graph unavailable'); return this.node(); }
  createOscillator(): MockSource { return this.source(); }
  createBufferSource(): MockSource { return this.source(); }
  createBuffer(channels: number, length: number, rate: number): { duration: number; getChannelData(channel: number): Float32Array } {
    const samples = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / rate, getChannelData: channel => samples[channel] };
  }
  async resume(): Promise<void> { if (MockContext.denyResume) throw new Error('Gesture denied'); this.state = 'running'; }
  async close(): Promise<void> { this.state = 'closed'; }
  advance(dt: number): void {
    this.currentTime += dt;
    for (const source of this.sources) if (!source.ended && source.stopAt <= this.currentTime) {
      source.ended = true; source.onended?.();
    }
  }
  get shortVoices(): number { return this.sources.filter(source => source.startAt < Infinity && source.stopAt < Infinity && !source.ended).length; }
  get starts(): number { return this.sources.filter(source => source.startAt < Infinity).length; }
}

async function withMockAudio(run: () => Promise<void>, constructor: unknown = MockContext): Promise<void> {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  MockContext.instances = []; MockContext.denyResume = false; MockContext.failGraph = false;
  Object.defineProperty(globalThis, 'window', { value: { AudioContext: constructor }, writable: true, configurable: true });
  try { await run(); }
  finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}

test('mock audio stays within its voice budget, reaches exact mute, and disposes its graph', async () => withMockAudio(async () => {
  const audio = new AudioEngine();
  const game = new GameEngine(781); game.startNew();
  await Promise.all([audio.unlock(), audio.unlock()]);
  assert.equal(MockContext.instances.length, 1, 'concurrent gestures create one context');
  const context = MockContext.instances[0];
  assert.equal(context.sources.filter(source => source.stopAt === Infinity && source.startAt < Infinity).length, 6, 'persistent layer count is fixed');
  audio.setActive(true);
  for (let i = 0; i < 30; i++) audio.play({ type: 'boss-awake' });
  assert.equal(context.shortVoices, 24, 'dense high-priority cues hit the hard cap');
  context.advance(3); assert.equal(context.shortVoices, 0, 'ended notes release their voices');
  const enemy = game.state.enemies[0]; enemy.x = game.state.player.x; enemy.z = game.state.player.z; enemy.mode = 'move';
  for (let frame = 0; frame < 600; frame++) {
    context.advance(1 / 30); game.state.player.x += 0.04;
    audio.update(game.state, 1 / 30);
    if (frame % 3 === 0) audio.play({ type: 'hit' });
    if (frame % 5 === 0) audio.play({ type: 'cast', kind: 'attack' });
    if (frame % 13 === 0) audio.play({ type: 'relic', kind: 'lance-chain' });
    assert.ok(context.shortVoices <= 24, 'footsteps, score and combat share the cap');
  }
  audio.setVolume(0);
  const master = context.nodes.find(node => node.connections.has(context.destination))!;
  assert.equal(master.gain.lastRamp?.value, 0); assert.equal(master.gain.value, 0);
  const mutedStarts = context.starts;
  audio.play({ type: 'seal' }); audio.ui(); audio.update(game.state, 0.1);
  assert.equal(context.starts, mutedStarts, 'mute does not schedule inaudible future cues');
  context.advance(5); assert.equal(context.shortVoices, 0);
  audio.setVolume(0.55); audio.setActive(false);
  const pausedStarts = context.starts;
  for (let i = 0; i < 100; i++) { game.state.player.x += 0.2; audio.update(game.state, 0.1); context.advance(0.1); }
  assert.equal(context.starts, pausedStarts, 'inactive updates cannot schedule steps or score phrases');
  audio.setActive(true); context.state = 'suspended';
  audio.play({ type: 'boss-kill' }); audio.update(game.state, 0.1);
  assert.equal(context.starts, pausedStarts, 'suspended contexts do not accumulate scheduled notes');
  await audio.unlock(); audio.play({ type: 'memory' });
  assert.ok(context.shortVoices > 0);
  audio.dispose(); audio.dispose(); context.advance(10);
  assert.equal(context.state, 'closed'); assert.equal(context.shortVoices, 0);
  assert.ok(context.nodes.every(node => node.connections.size === 0), 'all one-shot and ambient routes disconnect');
}));

test('mock audio handles unavailable devices, denied gestures, and partial graph failure without leaks', async () => {
  await withMockAudio(async () => { const audio = new AudioEngine(); await audio.unlock(); audio.ui(); audio.dispose(); assert.equal(MockContext.instances.length, 0); }, null);
  await withMockAudio(async () => {
    MockContext.denyResume = true;
    const audio = new AudioEngine(); await audio.unlock();
    assert.equal(MockContext.instances.length, 1); assert.equal(MockContext.instances[0].state, 'suspended');
    MockContext.denyResume = false; await audio.unlock();
    assert.equal(MockContext.instances.length, 1); assert.equal(MockContext.instances[0].state, 'running');
    audio.dispose();
  });
  await withMockAudio(async () => {
    MockContext.failGraph = true;
    const audio = new AudioEngine(); await audio.unlock();
    const failed = MockContext.instances[0];
    assert.equal(failed.state, 'closed'); assert.ok(failed.nodes.every(node => node.connections.size === 0));
    MockContext.failGraph = false; await audio.unlock();
    assert.equal(MockContext.instances.length, 2); assert.equal(MockContext.instances[1].state, 'running');
    audio.dispose();
  });
});

test('adaptive audio pressure is local, bounded, and does not modify simulation state', () => {
  const game = new GameEngine(93); game.startNew();
  const before = JSON.stringify(game.state);
  assert.ok(encounterPressure(game.state) >= 0); assert.equal(JSON.stringify(game.state), before);
  const enemy = { ...game.state.enemies[0], x: game.state.player.x + 50, z: game.state.player.z, boss: true, mode: 'move' as const };
  game.state.enemies = [enemy]; assert.equal(encounterPressure(game.state), 0);
  enemy.x = game.state.player.x; assert.equal(encounterPressure(game.state), 1);
  enemy.hp = 0; assert.equal(encounterPressure(game.state), 0);
  assert.equal(CHAPTER_SOUND.length, 7);
  for (const sketch of CHAPTER_SOUND) {
    assert.ok(sketch.root > 20 && sketch.root < 100);
    assert.ok(sketch.phraseGap >= 10, 'discovery motifs leave intentional quiet space');
  }
});
