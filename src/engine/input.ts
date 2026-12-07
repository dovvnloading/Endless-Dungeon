import type { GameState, InputFrame, Vec2 } from '../game/types';
import { EMPTY_INPUT } from '../game/types';
import type { DungeonRenderer } from './renderer';

export type Shortcut = 'inventory' | 'talents' | 'journal' | 'escape';

/** Converts screen-relative intent into ground-plane commands; clears on every focus boundary. */
export class GameInput {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private left = false;
  private right = false;
  private leftPressed = false;
  private rightPressed = false;
  private pointerX = window.innerWidth / 2;
  private pointerY = window.innerHeight / 2;
  private pointerKnown = false;
  private target: Vec2 | undefined;
  private readonly cleanups: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly renderer: DungeonRenderer,
    private readonly blocked: () => boolean,
    shortcut: (key: Shortcut) => void,
    onBlur: () => void,
  ) {
    const on = <K extends keyof WindowEventMap>(type: K, listener: (event: WindowEventMap[K]) => void) => {
      window.addEventListener(type, listener);
      this.cleanups.push(() => window.removeEventListener(type, listener));
    };
    on('keydown', event => {
      const node = event.target as HTMLElement;
      if (node instanceof HTMLInputElement || node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement) {
        if (event.code === 'Escape') { event.preventDefault(); shortcut('escape'); }
        return;
      }
      const shortcuts: Record<string, Shortcut> = { KeyI: 'inventory', KeyT: 'talents', KeyJ: 'journal', Escape: 'escape' };
      const action = shortcuts[event.code];
      if (action && !event.repeat) { event.preventDefault(); this.clear(); shortcut(action); return; }
      if (node.closest('button') && (event.code === 'Space' || event.code === 'Enter')) return;
      if (this.blocked()) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyF', 'KeyE'].includes(event.code)) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    on('keyup', event => this.keys.delete(event.code));
    on('pointermove', event => { this.pointerX = event.clientX; this.pointerY = event.clientY; this.pointerKnown = true; });
    on('pointerup', event => { if (event.button === 0) this.left = false; if (event.button === 2) this.right = false; });
    on('blur', () => { this.clear(); onBlur(); });
    const down = (event: PointerEvent) => {
      if (this.blocked()) return;
      event.preventDefault();
      this.canvas.focus({ preventScroll: true });
      this.pointerX = event.clientX; this.pointerY = event.clientY; this.pointerKnown = true;
      if (event.button === 0) { this.left = true; this.leftPressed = true; }
      if (event.button === 2) { this.right = true; this.rightPressed = true; }
    };
    const context = (event: MouseEvent) => event.preventDefault();
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('contextmenu', context);
    this.cleanups.push(() => canvas.removeEventListener('pointerdown', down), () => canvas.removeEventListener('contextmenu', context));
  }

  sample(state: GameState): InputFrame {
    if (this.blocked()) { this.clear(); return { ...EMPTY_INPUT, aimX: state.player.x, aimZ: state.player.z - 1 }; }
    const horizontal = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
    const vertical = Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) - Number(this.keys.has('KeyW') || this.keys.has('ArrowUp'));
    const aim = this.pointerKnown ? this.renderer.groundPoint(this.pointerX, this.pointerY) : null;
    let aimX = aim?.x ?? state.player.x + Math.sin(state.player.angle) * 5;
    let aimZ = aim?.z ?? state.player.z + Math.cos(state.player.angle) * 5;
    const enemy = aim ? this.renderer.enemyAt(aim, state.enemies) : null;
    const forceAttack = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const left = this.left || this.leftPressed;
    const right = this.right || this.rightPressed;
    let attack = false;
    if (left && enemy) {
      aimX = enemy.x; aimZ = enemy.z;
      const range = Math.hypot(enemy.x - state.player.x, enemy.z - state.player.z);
      attack = range < 2.5 || forceAttack || horizontal !== 0 || vertical !== 0;
      if (!attack) this.target = { x: enemy.x, z: enemy.z };
      else this.target = undefined;
    } else if (left && (forceAttack || horizontal !== 0 || vertical !== 0)) { attack = true; this.target = undefined; }
    else if (left && aim) this.target = { ...aim };
    if (horizontal || vertical || right) this.target = undefined;
    const frame: InputFrame = {
      moveX: (horizontal + vertical) * Math.SQRT1_2,
      moveZ: (vertical - horizontal) * Math.SQRT1_2,
      aimX, aimZ, attack, lance: right,
      nova: this.pressed.has('KeyQ'), dodge: this.pressed.has('Space'),
      potion: this.pressed.has('KeyF'), interact: this.pressed.has('KeyE'),
      ...(this.target ? { moveTarget: this.target } : {}),
    };
    this.pressed.clear();
    this.leftPressed = this.rightPressed = false;
    return frame;
  }

  clear(): void { this.keys.clear(); this.pressed.clear(); this.left = false; this.right = false; this.leftPressed = false; this.rightPressed = false; this.target = undefined; }
  dispose(): void { this.cleanups.forEach(cleanup => cleanup()); this.clear(); }
}
