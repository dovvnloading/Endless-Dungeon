import assert from 'node:assert/strict';
import { CHAPTERS, MEMORIES } from '../src/game/content';
import { GameEngine } from '../src/game/engine';
import type { SavePayload } from '../src/game/save';
import { STARTER_ITEMS } from '../src/game/starter-items';

// A deliberately constructed UI fixture, not earned campaign progress. The real
// decoder/load path must accept it before a browser is allowed to use it.
const game = new GameEngine(172);
game.startNew();
const saved: SavePayload = JSON.parse(game.serialize());
saved.player.level = 2;
saved.player.talentPoints = 1;
saved.discovery.memoryIds = MEMORIES.filter(memory => memory.chapter === 0).map(memory => memory.id);
for (const definition of STARTER_ITEMS) {
  saved.player.inventory.push({
    id: `ui-review-${definition.id}`, assetId: definition.id, name: definition.name,
    description: definition.description, slot: definition.slot,
    rarity: definition.id === 'banked-coal' ? 'rare' : 'common', level: 1,
    stats: { ...definition.stats }, locked: false,
  });
}
const save = JSON.stringify(saved);
assert.equal(new GameEngine(42).loadSave(save), true, 'UI fixture must pass the production checkpoint validator');
console.log(JSON.stringify({ save, chapterTitle: CHAPTERS[0]!.title,
  memories: MEMORIES.filter(memory => saved.discovery.memoryIds.includes(memory.id)).map(memory => ({ id: memory.id, title: memory.title })),
}));
