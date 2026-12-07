import type { GameState } from '../game/types';

/** Original tonal sketches, kept small enough to leave combat cues intelligible. */
export interface ChapterSound {
  root: number;
  air: number;
  airGain: number;
  intervals: readonly [number, number, number, number, number];
  motif: readonly number[];
  phraseGap: number;
  footFilter: number;
}

export const CHAPTER_SOUND: readonly ChapterSound[] = [
  { root: 55, air: 440, airGain: 0.065, intervals: [0, 7, 15, 26, 25], motif: [19, 15, 14, 12], phraseGap: 14, footFilter: 700 },
  { root: 49, air: 310, airGain: 0.09, intervals: [0, 7, 14, 22, 25], motif: [26, 22, 19, 14], phraseGap: 16, footFilter: 430 },
  { root: 58.27, air: 600, airGain: 0.07, intervals: [0, 7, 12, 19, 18], motif: [12, 19, 15, 12], phraseGap: 12, footFilter: 940 },
  { root: 43.65, air: 370, airGain: 0.055, intervals: [0, 7, 15, 22, 25], motif: [24, 19, 15, 14], phraseGap: 18, footFilter: 600 },
  { root: 51.91, air: 720, airGain: 0.075, intervals: [0, 7, 14, 21, 25], motif: [21, 19, 14, 12], phraseGap: 15, footFilter: 350 },
  { root: 61.74, air: 530, airGain: 0.05, intervals: [0, 7, 16, 26, 25], motif: [26, 23, 19, 16], phraseGap: 17, footFilter: 760 },
  { root: 55, air: 420, airGain: 0.065, intervals: [0, 7, 15, 22, 18], motif: [19, 18, 15, 12], phraseGap: 13, footFilter: 820 },
];

export function chapterSound(chapter: number): ChapterSound {
  return CHAPTER_SOUND[Math.max(0, Math.min(CHAPTER_SOUND.length - 1, Math.floor(chapter)))] ?? CHAPTER_SOUND[0];
}

/** Presentation-only pressure: neither mutates nor drives enemy behaviour. */
export function encounterPressure(state: GameState): number {
  let pressure = 0;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const distanceSquared = (enemy.x - state.player.x) ** 2 + (enemy.z - state.player.z) ** 2;
    const reach = enemy.boss ? 24 : 14;
    if (distanceSquared > reach * reach || (enemy.mode === 'idle' && distanceSquared > 49)) continue;
    const proximity = 1 - Math.sqrt(distanceSquared) / reach;
    pressure += proximity * (enemy.boss ? 1.35 : enemy.elite ? 0.48 : 0.2);
    if (pressure >= 1) return 1;
  }
  return Math.max(0, Math.min(1, pressure));
}
