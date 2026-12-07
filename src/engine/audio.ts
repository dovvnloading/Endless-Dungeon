import type { GameEvent, GameState } from '../game/types';

type SoundSource = OscillatorNode | AudioBufferSourceNode;

interface Voice {
  source: SoundSource;
  nodes: AudioNode[];
}

interface SoundShape {
  duration: number;
  gain: number;
  frequency: number;
  endFrequency?: number;
  delay?: number;
  attack?: number;
  pan?: number;
  priority?: number;
}

/**
 * Original, restrained Web Audio synthesis. Audio is presentation-only: it never
 * advances game state, owns a timer, or assumes autoplay permission was granted.
 */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private ambience: GainNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly ambientSources: SoundSource[] = [];
  private readonly ambientNodes: AudioNode[] = [];
  private readonly drones: OscillatorNode[] = [];
  private readonly voices = new Set<Voice>();
  private readonly lastEvent = new Map<string, number>();
  private volume = 0.55;
  private active = false;
  private disposed = false;
  private unlockPending: Promise<void> | null = null;
  private lastPosition: { x: number; z: number } | null = null;
  private stepDistance = 0;
  private stepCooldown = 0;
  private lastChapter = -1;
  private listenerX = 0;
  private listenerZ = 0;

  /** Call from a user gesture. Unsupported, denied, and suspended audio are safe. */
  async unlock(): Promise<void> {
    if (this.disposed) return;
    if (this.unlockPending) return this.unlockPending;
    this.unlockPending = this.initialize();
    try {
      await this.unlockPending;
    } finally {
      this.unlockPending = null;
    }
  }

  private async initialize(): Promise<void> {
    try {
      if (!this.context) {
        if (typeof window === 'undefined') return;
        const audioWindow = window as Window & {
          webkitAudioContext?: typeof AudioContext;
        };
        const Constructor = window.AudioContext ?? audioWindow.webkitAudioContext;
        if (!Constructor) return;
        const context = new Constructor({ latencyHint: 'interactive' });
        this.context = context;
        this.buildGraph(context);
      }
      if (this.context.state === 'suspended') await this.context.resume();
      if (!this.disposed && this.context.state === 'running') {
        this.applyVolume();
        this.applyAmbience();
      }
    } catch {
      // Playback permission and device availability are not game-fatal errors.
      // A later gesture may retry resuming a suspended context.
    }
  }

  setVolume(value0to1: number): void {
    if (!Number.isFinite(value0to1)) return;
    this.volume = Math.max(0, Math.min(1, value0to1));
    this.applyVolume();
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.stepDistance = 0;
    this.applyAmbience();
  }

  private applyVolume(): void {
    if (!this.context || !this.master || this.context.state === 'closed') return;
    const now = this.context.currentTime;
    const gain = this.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    // A finite ramp reaches exactly zero: mute is not a merely quiet floor.
    gain.linearRampToValueAtTime(this.volume, now + 0.025);
  }

  private applyAmbience(): void {
    if (!this.context || !this.ambience || this.context.state === 'closed') return;
    const now = this.context.currentTime;
    this.ambience.gain.cancelScheduledValues(now);
    this.ambience.gain.setTargetAtTime(this.active ? 0.7 : 0.22, now, 0.35);
  }

  private buildGraph(context: AudioContext): void {
    this.master = context.createGain();
    this.master.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 10;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.22;
    this.effects = context.createGain();
    this.effects.gain.value = 0.8;
    this.ambience = context.createGain();
    this.ambience.gain.value = this.active ? 0.7 : 0.22;
    this.effects.connect(limiter);
    this.ambience.connect(limiter);
    limiter.connect(this.master);
    this.master.connect(context.destination);
    this.ambientNodes.push(this.master, limiter, this.effects, this.ambience);

    // One shared noise buffer serves every short sound. No fetches or assets.
    this.noiseBuffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    // A low, slow air bed and two nearly pure harmonics leave space for combat.
    const air = context.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const highPass = context.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 90;
    this.airFilter = context.createBiquadFilter();
    this.airFilter.type = 'lowpass';
    this.airFilter.frequency.value = 480;
    this.airFilter.Q.value = 0.4;
    const airGain = context.createGain();
    airGain.gain.value = 0.075;
    air.connect(highPass).connect(this.airFilter).connect(airGain).connect(this.ambience);
    this.ambientSources.push(air);
    this.ambientNodes.push(highPass, this.airFilter, airGain);
    air.start();

    for (const [index, frequency] of [55, 82.51].entries()) {
      const drone = context.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.value = index === 0 ? 0.035 : 0.014;
      drone.connect(gain).connect(this.ambience);
      this.drones.push(drone);
      this.ambientSources.push(drone);
      this.ambientNodes.push(gain);
      drone.start();
    }
  }

  private get ready(): boolean {
    return !this.disposed && this.volume > 0 && this.context?.state === 'running';
  }

  private allow(key: string, interval: number): boolean {
    if (!this.context) return false;
    const now = this.context.currentTime;
    const previous = this.lastEvent.get(key) ?? -Infinity;
    if (now - previous < interval) return false;
    this.lastEvent.set(key, now);
    return true;
  }

  private pan(event: GameEvent): number {
    if (event.x === undefined || event.z === undefined) return 0;
    // Camera-facing stereo, restrained enough to retain important distant cues.
    return Math.max(-0.65, Math.min(0.65,
      ((event.x - this.listenerX) - (event.z - this.listenerZ)) * 0.045));
  }

  play(event: GameEvent): void {
    if (!this.ready) return;
    const pan = this.pan(event);
    switch (event.type) {
      case 'cast':
        this.cast(event.kind ?? 'attack', pan);
        break;
      case 'hit':
        if (!this.allow('hit', 0.045)) break;
        this.noise({ duration: 0.075, gain: 0.12, frequency: 1800, pan }, 'highpass');
        this.tone({ duration: 0.17, gain: 0.055, frequency: 760, endFrequency: 590, pan }, 'triangle');
        this.tone({ duration: 0.11, gain: 0.035, frequency: 1411, endFrequency: 1050, pan });
        if (event.critical) this.tone({ duration: 0.19, gain: 0.12, frequency: 115, endFrequency: 45, pan, priority: 1 });
        break;
      case 'kill':
        if (this.allow('kill', 0.1)) {
          this.noise({ duration: 0.19, gain: 0.075, frequency: 600, endFrequency: 180, pan }, 'lowpass');
        }
        break;
      case 'player-hit':
        if (!this.allow('player-hit', 0.12)) break;
        this.tone({ duration: 0.28, gain: 0.15, frequency: 95, endFrequency: 36, priority: 2 });
        this.noise({ duration: 0.17, gain: 0.13, frequency: 680, endFrequency: 250, priority: 2 }, 'bandpass');
        break;
      case 'pickup':
        if (!this.allow('pickup', 0.075)) break;
        if (event.kind === 'gold') {
          this.tone({ duration: 0.14, gain: 0.035, frequency: 1850, endFrequency: 1520, pan });
          this.noise({ duration: 0.035, gain: 0.035, frequency: 3600, pan }, 'highpass');
        } else {
          this.tone({ duration: 0.22, gain: 0.045, frequency: 659.25, pan });
          this.tone({ duration: 0.26, gain: 0.032, frequency: 987.77, delay: 0.055, pan });
        }
        break;
      case 'level-up':
        this.chime([329.63, 440, 659.25], 0.095, 0.65, 0.065);
        break;
      case 'seal':
        this.chime([220, 329.63, 440, 659.25], 0.13, 1.1, 0.06);
        this.noise({ duration: 0.9, gain: 0.075, frequency: 950, endFrequency: 270, attack: 0.12, pan, priority: 2 }, 'bandpass');
        break;
      case 'boss-awake':
        this.tone({ duration: 1.1, gain: 0.15, frequency: 49, endFrequency: 41.2, attack: 0.09, priority: 3 });
        this.tone({ duration: 0.9, gain: 0.065, frequency: 73.42, endFrequency: 61.74, attack: 0.1, priority: 3 });
        this.noise({ duration: 1.1, gain: 0.12, frequency: 370, endFrequency: 150, attack: 0.12, priority: 3 }, 'bandpass');
        break;
      case 'boss-kill':
        this.chime([164.81, 220, 329.63, 440], 0.16, 1.4, 0.075);
        this.noise({ duration: 1.2, gain: 0.11, frequency: 1000, endFrequency: 140, attack: 0.08, priority: 3 }, 'lowpass');
        break;
      case 'chapter':
        this.chime([220, 329.63, 493.88], 0.18, 1.3, 0.06);
        this.lastPosition = null;
        this.stepDistance = 0;
        break;
      case 'death':
        this.tone({ duration: 1.2, gain: 0.12, frequency: 110, endFrequency: 41.2, attack: 0.025, priority: 3 });
        this.tone({ duration: 0.9, gain: 0.055, frequency: 164.81, endFrequency: 61.74, attack: 0.03, priority: 3 });
        this.noise({ duration: 0.55, gain: 0.065, frequency: 380, endFrequency: 90, priority: 3 }, 'lowpass');
        break;
      case 'toast':
      case 'save':
        break;
    }
  }

  private cast(kind: string, pan: number): void {
    switch (kind) {
      case 'lance':
        this.noise({ duration: 0.34, gain: 0.13, frequency: 1800, endFrequency: 450, attack: 0.018, pan, priority: 1 }, 'bandpass');
        this.tone({ duration: 0.19, gain: 0.055, frequency: 220, endFrequency: 900, pan, priority: 1 });
        break;
      case 'nova':
        this.tone({ duration: 0.55, gain: 0.19, frequency: 130, endFrequency: 32, attack: 0.01, priority: 2 });
        this.noise({ duration: 0.72, gain: 0.22, frequency: 1800, endFrequency: 180, attack: 0.025, priority: 2 }, 'lowpass');
        this.tone({ duration: 0.42, gain: 0.035, frequency: 470, endFrequency: 130, priority: 2 }, 'triangle');
        break;
      case 'dodge':
        this.noise({ duration: 0.19, gain: 0.1, frequency: 1200, endFrequency: 380, attack: 0.025, pan }, 'bandpass');
        break;
      case 'potion':
        this.chime([440, 587.33], 0.065, 0.38, 0.04);
        this.noise({ duration: 0.23, gain: 0.045, frequency: 1150, endFrequency: 400, pan }, 'bandpass');
        break;
      case 'attack':
        if (!this.allow('attack', 0.08)) return;
        this.noise({ duration: 0.17, gain: 0.13, frequency: 1500, endFrequency: 500, attack: 0.025, pan }, 'bandpass');
        this.tone({ duration: 0.13, gain: 0.06, frequency: 160, endFrequency: 70, pan });
        break;
    }
  }

  private chime(notes: number[], spacing: number, duration: number, gain: number): void {
    for (const [i, frequency] of notes.entries()) {
      this.tone({
        duration, gain: gain * (1 - i * 0.12), frequency,
        delay: i * spacing, attack: 0.012, priority: 2,
      });
    }
  }

  ui(): void {
    if (!this.ready || !this.allow('ui', 0.06)) return;
    this.tone({ duration: 0.07, gain: 0.025, frequency: 660, endFrequency: 590 });
    this.noise({ duration: 0.028, gain: 0.025, frequency: 2100 }, 'bandpass');
  }

  update(state: GameState, dt: number): void {
    this.listenerX = state.player.x;
    this.listenerZ = state.player.z;
    const previous = this.lastPosition;
    this.lastPosition = { x: state.player.x, z: state.player.z };
    this.stepCooldown = Math.max(0, this.stepCooldown - Math.max(0, Math.min(dt, 0.1)));
    if (!this.ready || state.phase !== 'playing') {
      this.stepDistance = 0;
      return;
    }
    if (state.chapter !== this.lastChapter && this.context) {
      this.lastChapter = state.chapter;
      const roots = [55, 49, 58.27, 43.65, 51.91, 61.74, 55];
      const root = roots[Math.max(0, Math.min(roots.length - 1, state.chapter))] ?? 55;
      this.drones.forEach((drone, i) => {
        drone.frequency.setTargetAtTime(root * (i === 0 ? 1 : 1.5002), this.context!.currentTime, 1.1);
      });
      this.airFilter?.frequency.setTargetAtTime(430 + state.chapter * 22, this.context.currentTime, 1.1);
      this.stepDistance = 0;
      return;
    }
    if (!previous || state.player.dodgeTimer > 0) {
      this.stepDistance = 0;
      return;
    }
    const distance = Math.hypot(state.player.x - previous.x, state.player.z - previous.z);
    // Teleports and checkpoint restores do not turn into a burst of footsteps.
    if (distance > 1.25 || distance < 0.0001) {
      if (distance > 1.25) this.stepDistance = 0;
      return;
    }
    this.stepDistance += distance;
    if (this.stepDistance < 1.15 || this.stepCooldown > 0) return;
    this.stepDistance %= 1.15;
    this.stepCooldown = 0.27;
    this.noise({ duration: 0.075, gain: 0.055, frequency: 700, endFrequency: 260 }, 'lowpass');
    this.tone({ duration: 0.07, gain: 0.032, frequency: 87, endFrequency: 48 });
  }

  private tone(shape: SoundShape, type: OscillatorType = 'sine'): void {
    if (!this.ready || !this.context) return;
    const source = this.context.createOscillator();
    source.type = type;
    const start = this.context.currentTime + (shape.delay ?? 0);
    source.frequency.setValueAtTime(shape.frequency, start);
    if (shape.endFrequency !== undefined) {
      source.frequency.exponentialRampToValueAtTime(Math.max(10, shape.endFrequency), start + shape.duration);
    }
    this.schedule(source, [], shape);
  }

  private noise(shape: SoundShape, type: BiquadFilterType): void {
    if (!this.ready || !this.context || !this.noiseBuffer) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 0.65;
    const start = this.context.currentTime + (shape.delay ?? 0);
    filter.frequency.setValueAtTime(shape.frequency, start);
    if (shape.endFrequency !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, shape.endFrequency), start + shape.duration);
    }
    source.connect(filter);
    this.schedule(source, [filter], shape);
  }

  private schedule(source: SoundSource, processing: AudioNode[], shape: SoundShape): void {
    const context = this.context;
    const bus = this.effects;
    if (!context || !bus || !this.ready) {
      source.disconnect();
      processing.forEach(node => node.disconnect());
      return;
    }
    const priority = shape.priority ?? 0;
    // Reserve headroom for significant cues. Do not abruptly steal a sounding
    // voice: allowing its release to finish avoids clicks during dense combat.
    const limit = priority >= 2 ? 24 : priority === 1 ? 21 : 18;
    if (this.voices.size >= limit) {
      source.disconnect();
      processing.forEach(node => node.disconnect());
      return;
    }
    const start = context.currentTime + (shape.delay ?? 0);
    const end = start + Math.max(0.025, shape.duration);
    const envelope = context.createGain();
    const pan = context.createStereoPanner();
    pan.pan.value = shape.pan ?? 0;
    const output = processing.at(-1) ?? source;
    output.connect(envelope).connect(pan).connect(bus);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(shape.gain, start + Math.min(shape.attack ?? 0.004, shape.duration * 0.4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.gain.linearRampToValueAtTime(0, end + 0.01);
    const voice: Voice = { source, nodes: [...processing, envelope, pan] };
    this.voices.add(voice);
    source.onended = () => this.finishVoice(voice, false);
    source.start(start);
    source.stop(end + 0.015);
  }

  private finishVoice(voice: Voice, stop: boolean): void {
    if (!this.voices.delete(voice)) return;
    voice.source.onended = null;
    if (stop) {
      try { voice.source.stop(); } catch { /* Already stopped or closed. */ }
    }
    voice.source.disconnect();
    voice.nodes.forEach(node => node.disconnect());
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const voice of [...this.voices]) this.finishVoice(voice, true);
    for (const source of this.ambientSources) {
      try { source.stop(); } catch { /* Context may already be closed. */ }
      source.disconnect();
    }
    this.ambientNodes.forEach(node => node.disconnect());
    this.ambientNodes.length = 0;
    this.ambientSources.length = 0;
    this.drones.length = 0;
    this.lastEvent.clear();
    this.noiseBuffer = null;
    this.master = null;
    this.effects = null;
    this.ambience = null;
    this.airFilter = null;
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
  }
}
