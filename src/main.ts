import '@fontsource/cinzel/latin-400.css';
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-600.css';
import './base.css';
import { GameEngine } from './game/engine';
import { CHAPTERS } from './game/content';
import { DungeonRenderer } from './engine/renderer';
import { GameInput } from './engine/input';
import { AudioEngine } from './engine/audio';
import { GameUI, type Settings } from './ui/interface';

const SAVE_KEY = 'endless-dungeon:checkpoint:v1';
const SETTINGS_KEY = 'endless-dungeon:settings:v1';

function readStorage(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
function writeStorage(key: string, value: string): boolean { try { localStorage.setItem(key, value); return true; } catch { return false; } }

function loadSettings(): Settings {
  const defaults: Settings = { volume: 0.45, quality: 'high', reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches, hudScale: 1, cameraShake: 1, cameraZoom: 1 };
  try {
    const value = JSON.parse(readStorage(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    if (typeof value.volume === 'number' && Number.isFinite(value.volume)) defaults.volume = Math.min(1, Math.max(0, value.volume));
    if (['high', 'balanced', 'low'].includes(value.quality ?? '')) defaults.quality = value.quality!;
    if (typeof value.reducedMotion === 'boolean') defaults.reducedMotion = value.reducedMotion;
    if (typeof value.hudScale === 'number' && Number.isFinite(value.hudScale)) defaults.hudScale = Math.min(1.2, Math.max(0.85, value.hudScale));
    if (typeof value.cameraShake === 'number' && Number.isFinite(value.cameraShake)) defaults.cameraShake = Math.min(1, Math.max(0, value.cameraShake));
    if (typeof value.cameraZoom === 'number' && Number.isFinite(value.cameraZoom)) defaults.cameraZoom = Math.min(1.25, Math.max(0.85, value.cameraZoom));
  } catch { /* A damaged preference never prevents a new game. */ }
  return defaults;
}

function showFailure(message: string): void {
  document.getElementById('boot')?.remove();
  const root = document.createElement('div');
  root.className = 'fatal-message';
  root.setAttribute('role', 'alert');
  const title = document.createElement('h1'); title.textContent = 'The fire needs a little help.';
  const copy = document.createElement('p'); copy.textContent = message;
  const button = document.createElement('button'); button.textContent = 'Try again'; button.onclick = () => location.reload();
  root.append(title, copy, button); document.body.append(root);
}

async function boot(): Promise<void> {
  const settings = loadSettings();
  const engine = new GameEngine(71931);
  const audio = new AudioEngine();
  audio.setVolume(settings.volume);
  let input: GameInput;
  let ui: GameUI;
  let contextLost = false;
  let saveWarningShown = false;
  let userStarted = false;
  let raf = 0;
  let frameCount = 0;
  let lastFrame = performance.now();
  let uiElapsed = 0;
  let saveElapsed = 0;
  const renderer = new DungeonRenderer(document.getElementById('game')!, settings, lost => {
    contextLost = lost;
    if (lost) {
      input?.clear(); engine.pause();
      ui?.toast('Graphics paused while the browser restores the scene.', 'warning');
    } else { ui?.toast('Graphics restored. Press Escape to resume.'); ui?.togglePanel('pause'); }
  });

  const save = (): void => {
    if (!userStarted || engine.state.phase === 'menu') return;
    const success = writeStorage(SAVE_KEY, engine.serialize());
    if (success) ui.setHasSave(true);
    else if (!saveWarningShown) { ui.toast('Browser storage is unavailable. You can play, but this descent cannot be saved.', 'warning'); saveWarningShown = true; }
  };
  const refresh = () => ui.update(engine.state, 0);
  const focusWorld = () => { input?.clear(); if (engine.state.phase === 'playing') renderer.canvas.focus({ preventScroll: true }); };
  ui = new GameUI(document.getElementById('interface')!, {
    start: () => { void audio.unlock(); input?.clear(); engine.startNew(); userStarted = true; save(); refresh(); focusWorld(); },
    continue: () => {
      void audio.unlock();
      const stored = readStorage(SAVE_KEY);
      if (stored && engine.loadSave(stored)) { userStarted = true; input?.clear(); refresh(); focusWorld(); }
      else { ui.toast('This checkpoint could not be read. Begin a new descent to start safely.', 'warning'); ui.setHasSave(false); }
    },
    pause: () => { engine.pause(); input?.clear(); save(); audio.setActive(false); refresh(); },
    resume: () => { engine.resume(); input?.clear(); refresh(); focusWorld(); },
    retry: () => { engine.restartCheckpoint(); input?.clear(); save(); refresh(); focusWorld(); },
    advance: () => { engine.advanceChapter(); input?.clear(); save(); refresh(); focusWorld(); },
    quit: () => { save(); input?.clear(); engine.pause(); engine.state.phase = 'menu'; audio.setActive(false); refresh(); },
    equip: id => { engine.equipItem(id); audio.ui(); save(); refresh(); },
    salvage: id => { engine.salvageItem(id); audio.ui(); save(); refresh(); },
    toggleItemLock: id => { engine.toggleItemLock(id); audio.ui(); save(); refresh(); },
    spendTalent: id => { engine.spendTalent(id); audio.ui(); save(); refresh(); },
    refillFlasks: () => { engine.refillFlasks(); audio.ui(); save(); refresh(); },
    settings: value => {
      const renderChanged = settings.quality !== value.quality || settings.reducedMotion !== value.reducedMotion || settings.cameraShake !== value.cameraShake || settings.cameraZoom !== value.cameraZoom;
      Object.assign(settings, value);
      if (renderChanged) renderer.setSettings(value);
      audio.setVolume(value.volume); void audio.unlock();
      if (!writeStorage(SETTINGS_KEY, JSON.stringify(value)) && !saveWarningShown) {
        ui.toast('Settings apply for this session; browser storage is unavailable.', 'warning'); saveWarningShown = true;
      }
    },
    onPanelChanged: () => { input?.clear(); audio.ui(); },
  }, settings);
  ui.setHasSave(readStorage(SAVE_KEY) !== null);
  refresh();
  input = new GameInput(renderer.canvas, renderer, () => contextLost || ui.isBlockingInput, shortcut => {
    if (shortcut === 'escape') ui.handleEscape();
    else if (engine.state.phase !== 'dead') ui.togglePanel(shortcut);
    refresh();
  }, () => {
    if (engine.state.phase === 'playing') { ui.togglePanel('pause'); refresh(); }
  });

  const visibility = () => {
    input.clear(); lastFrame = performance.now();
    if (document.hidden && engine.state.phase === 'playing') { ui.togglePanel('pause'); save(); refresh(); }
  };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', save);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (now - lastFrame) / 1000));
    lastFrame = now;
    if (document.hidden || contextLost) return;
    engine.tick(dt, input.sample(engine.state));
    for (const event of engine.drainEvents()) {
      renderer.handleEvent(event); audio.play(event);
      ui.handleEvent(event);
      if (event.type === 'hit' || event.type === 'player-hit') {
        const point = renderer.project(event.x ?? engine.state.player.x, event.z ?? engine.state.player.z, 2.1);
        if (point.visible && event.amount) ui.damageNumber(point.x, point.y, event.type === 'player-hit' ? `−${Math.round(event.amount)}` : Math.round(event.amount), event.critical);
      }
      if (event.type === 'toast' && event.text) ui.toast(event.text, 'warning');
      if (['seal', 'boss-kill', 'level-up', 'boss-awake'].includes(event.type) && event.text) ui.toast(event.text, event.type === 'boss-awake' ? 'warning' : 'success');
      if (event.type === 'pickup' && event.kind === 'item' && event.text) ui.toast(`${event.text} · Added to your equipment`, 'success');
      if (event.type === 'chapter') ui.toast(`Chapter ${CHAPTERS[engine.state.chapter].numeral} · ${event.text}`);
      if (event.type === 'save') save();
    }
    renderer.render(engine.state, dt);
    audio.setActive(engine.state.phase === 'playing'); audio.update(engine.state, dt);
    uiElapsed += dt; saveElapsed += dt;
    if (uiElapsed >= 0.045) { ui.update(engine.state, uiElapsed); uiElapsed = 0; }
    if (saveElapsed >= 20 && engine.state.phase === 'playing') { save(); saveElapsed = 0; }
    frameCount++;
    if (frameCount === 2) { const boot = document.getElementById('boot'); boot?.classList.add('ready'); setTimeout(() => boot?.remove(), 400); }
  };

  // Read-only diagnostics support browser smoke checks without shipping a mutation/cheat API.
  Object.defineProperty(window, '__ENDLESS_DUNGEON__', {
    value: Object.freeze({
      snapshot: () => ({ phase: engine.state.phase, chapter: engine.state.chapter, time: engine.state.time, player: { x: engine.state.player.x, z: engine.state.player.z, hp: engine.state.player.hp, mana: engine.state.player.mana, level: engine.state.player.level, cooldowns: { ...engine.state.player.cooldowns } }, enemies: engine.state.enemies.length, seals: engine.state.objective.seals, frames: frameCount, render: renderer.getStats() }),
      project: (x: number, z: number, y = 0) => renderer.project(x, z, y),
    }), configurable: true,
  });
  if (import.meta.env.DEV) Object.defineProperty(window, '__ED_DEV__', { value: { engine, renderer }, configurable: true });
  if (import.meta.hot) import.meta.hot.dispose(() => {
    cancelAnimationFrame(raf); input.dispose(); ui.destroy(); renderer.dispose(); audio.dispose();
    document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', save);
    delete (window as unknown as Record<string, unknown>).__ENDLESS_DUNGEON__;
    delete (window as unknown as Record<string, unknown>).__ED_DEV__;
  });
  // Let the loading label paint before creating the first chapter's GPU resources.
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  raf = requestAnimationFrame(frame);
}

boot().catch(error => {
  console.error('Game initialization failed:', error);
  showFailure('The game could not initialize WebGL2. Try a current desktop browser with hardware acceleration enabled. Your saved checkpoint has not been changed.');
});
