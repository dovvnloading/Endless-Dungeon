/** The simulation contract. Coordinates are meters on the X/Z ground plane. */
export interface Vec2 { x: number; z: number }
export type Phase = 'menu' | 'playing' | 'paused' | 'dead' | 'chapter-complete' | 'victory';
export type EnemyKind = 'husk' | 'stalker' | 'acolyte' | 'brute' | 'boss';
export type Biome = 'ash' | 'tide' | 'ember' | 'bone' | 'thorn' | 'astral' | 'crown';
export type SkillId = 'attack' | 'lance' | 'nova' | 'dodge' | 'potion';
export type ItemSlot = 'weapon' | 'armor' | 'relic';
export type Rarity = 'common' | 'magic' | 'rare' | 'legendary';

export interface InputFrame {
  moveX: number; moveZ: number; aimX: number; aimZ: number;
  attack: boolean; lance: boolean; nova: boolean; dodge: boolean;
  potion: boolean; interact: boolean; moveTarget?: Vec2;
}
export const EMPTY_INPUT: Readonly<InputFrame> = Object.freeze({
  moveX: 0, moveZ: 0, aimX: 0, aimZ: -1, attack: false, lance: false,
  nova: false, dodge: false, potion: false, interact: false,
});

export interface Chapter {
  id: number; numeral: string; title: string; subtitle: string; biome: Biome;
  bossName: string; bossTitle: string; description: string; intro: string; revelation: string;
  accent: string;
  palette: { stone: number; secondary: number; fog: number; light: number; emissive: number };
}
export interface Room extends Vec2 {
  id: string; w: number; d: number;
  kind: 'entrance' | 'nave' | 'crossing' | 'sanctum' | 'side' | 'corridor';
}
export interface Obstacle extends Vec2 {
  id: string; radius: number; kind: 'pillar' | 'rubble' | 'sarcophagus' | 'crystal';
}
export interface Shrine extends Vec2 { id: string; name: string; activated: boolean }
export interface Encounter extends Vec2 { kind: EnemyKind; elite?: boolean; count: number }
export interface WorldLayout {
  chapter: number; seed: number; rooms: Room[]; obstacles: Obstacle[];
  spawn: Vec2; bossSpawn: Vec2; exit: Vec2 & { active: boolean };
  shrines: Shrine[]; encounters: Encounter[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
export interface ItemStats {
  damage?: number; maxHp?: number; armor?: number;
  critChance?: number; manaRegen?: number; moveSpeed?: number;
}
export interface Item {
  id: string; name: string; slot: ItemSlot; rarity: Rarity;
  level: number; description: string; stats: ItemStats;
}
export interface Talent {
  id: string; name: string; branch: 'steel' | 'ember' | 'veil';
  description: string; maxRank: number; effect: string;
}
export interface Skill {
  id: SkillId; name: string; key: string; description: string; cooldown: number; cost: number;
}
export interface Actor extends Vec2 {
  id: number; angle: number; radius: number; hp: number; maxHp: number;
  hurtTimer: number; attackTimer: number;
}
export interface Player extends Actor {
  kind: 'player'; mana: number; maxMana: number; manaRegen: number;
  level: number; xp: number; xpToNext: number; gold: number;
  potions: number; maxPotions: number; talentPoints: number;
  inventory: Item[]; equipment: Record<ItemSlot, Item | null>; talents: Record<string, number>;
  cooldowns: Record<SkillId, number>; invulnerable: number; dodgeTimer: number;
  damage: number; armor: number; critChance: number; moveSpeed: number;
}
export interface Enemy extends Actor {
  kind: EnemyKind; name: string; elite: boolean; boss: boolean;
  damage: number; speed: number; cooldown: number; windup: number; stun: number;
  spawnX: number; spawnZ: number; phase: number; pattern: number;
  mode: 'idle' | 'move' | 'windup' | 'attack' | 'stunned';
}
export interface Projectile extends Vec2 {
  id: number; kind: 'ember' | 'bolt' | 'tide' | 'thorn' | 'star';
  vx: number; vz: number; radius: number; life: number; damage: number;
  hostile: boolean; sourceId: number; pierce: number; hitIds: number[]; color: number;
}
export type EffectKind = 'slash' | 'nova' | 'telegraph' | 'impact' | 'heal' | 'seal' | 'dodge' | 'shockwave' | 'hazard';
export interface AreaEffect extends Vec2 {
  id: number; kind: EffectKind; radius: number; innerRadius: number;
  angle: number; arc: number; duration: number; remaining: number; delay: number;
  hostile: boolean; damage: number; color: number; sourceId: number;
  pulse: number; interval: number; triggered: boolean;
}
export interface LootDrop extends Vec2 {
  id: number; kind: 'item' | 'gold' | 'flask'; item?: Item; amount: number;
}
export interface Objective { seals: number; totalSeals: number; bossAwake: boolean; bossDefeated: boolean }
export interface RunStats {
  kills: number; damageDealt: number; damageTaken: number; itemsFound: number;
  sealsBound: number; elapsed: number; deaths: number; chaptersCleared: number;
}
export interface GameState {
  phase: Phase; chapter: number; time: number; seed: number;
  player: Player; enemies: Enemy[]; projectiles: Projectile[]; effects: AreaEffect[];
  loot: LootDrop[]; world: WorldLayout; objective: Objective; stats: RunStats;
  checkpoint: Vec2; journal: string[];
}
export type GameEventType = 'hit' | 'kill' | 'player-hit' | 'cast' | 'pickup' | 'level-up' | 'seal' | 'boss-awake' | 'boss-kill' | 'chapter' | 'death' | 'toast' | 'save';
export interface GameEvent {
  type: GameEventType; x?: number; z?: number; amount?: number; text?: string;
  color?: string; critical?: boolean; kind?: string;
}
