import { CHAPTERS } from '../game/content';
import { GameEngine } from '../game/engine';

/** The decoder caps JSON at 180k characters; UTF-8 can use up to four bytes each. */
export const MAX_CHECKPOINT_FILE_BYTES = 720_000;

export interface PreparedCheckpoint {
  serialized: string;
  chapter: number;
  chapterName: string;
  level: number;
  memories: number;
  memoryIds: string[];
  bossDefeated: boolean;
  completed: boolean;
}

export type CheckpointInspection = { ok: true; checkpoint: PreparedCheckpoint } | { ok: false; message: string };
export interface CheckpointResult { ok: boolean; message: string }

/** Validate the full load contract in an isolated simulation before offering replacement. */
export function prepareCheckpoint(serialized: string): CheckpointInspection {
  const source = serialized.replace(/^\uFEFF/, '');
  if (!source.length || source.length > 180_000) {
    return { ok: false, message: 'This file is empty or too large to be a checkpoint. Choose a save downloaded from the game.' };
  }
  const candidate = new GameEngine(0);
  if (!candidate.loadSave(source)) {
    return { ok: false, message: 'This file is not a supported, valid checkpoint. Your current descent has not been changed.' };
  }
  const state = candidate.state;
  return {
    ok: true,
    checkpoint: {
      // Re-encode validated state: legacy saves receive the existing migration once.
      serialized: candidate.serialize(),
      chapter: state.chapter,
      chapterName: `Chapter ${CHAPTERS[state.chapter]!.numeral} · ${CHAPTERS[state.chapter]!.title}`,
      level: state.player.level,
      memories: state.discovery.memoryIds.length,
      memoryIds: [...state.discovery.memoryIds],
      bossDefeated: state.objective.bossDefeated,
      completed: state.phase === 'victory',
    },
  };
}

export async function inspectCheckpointFile(file: Pick<File, 'size' | 'text'>): Promise<CheckpointInspection> {
  if (file.size === 0 || file.size > MAX_CHECKPOINT_FILE_BYTES) {
    return { ok: false, message: 'Choose a non-empty game save smaller than 720 KB. Your current descent has not been changed.' };
  }
  try {
    return prepareCheckpoint(await file.text());
  } catch {
    return { ok: false, message: 'The file could not be read. Choose it again; your current descent has not been changed.' };
  }
}
