import type { Random } from '../core/math';
import type { Item, ItemSlot, ItemStats, Rarity, StarterAssetId } from './types';

export interface StarterItemDefinition {
  readonly id: StarterAssetId;
  readonly chapter: 0 | 1 | 2;
  readonly slot: ItemSlot;
  readonly name: string;
  readonly description: string;
  readonly stats: Readonly<ItemStats>;
}

/** Twelve authored families, four per opening chapter. Statistics are unscaled common bases.
 * Lore describes physical construction, not unimplemented magical abilities. */
export const STARTER_ITEMS: readonly StarterItemDefinition[] = [
  { id: 'vigil-longsword', chapter: 0, slot: 'weapon', name: 'Vigilkeeper’s Longsword',
    description: 'A narrow fuller runs to the worn point. Three brass rings on the hilt mark the watches its keeper survived.',
    stats: { damage: 9, critChance: 0.025 } },
  { id: 'navebreaker', chapter: 0, slot: 'weapon', name: 'Navebreaker',
    description: 'The cathedral masons cut fallen hinges into blades. Its broad, nicked edge was never meant for ceremony.',
    stats: { damage: 11 } },
  { id: 'pilgrim-jack', chapter: 0, slot: 'armor', name: 'Pilgrim’s Jack',
    description: 'Cross-stitched ash linen over waxed hide, patched beneath the arms where the road wore it thin.',
    stats: { armor: 3, maxHp: 15, moveSpeed: 0.025 } },
  { id: 'hearth-lantern', chapter: 0, slot: 'relic', name: 'Last Hearth Lantern',
    description: 'Mara’s order carried these little brass lamps beneath their cloaks. The amber glass still holds a patient coal.',
    stats: { maxHp: 10, manaRegen: 1.4 } },
  { id: 'sounding-sabre', chapter: 1, slot: 'weapon', name: 'Sounding Sabre',
    description: 'A shallow curve slides between bronze shelf braces. The guard bears green salt stains from the flooded stacks.',
    stats: { damage: 8, critChance: 0.055, moveSpeed: 0.015 } },
  { id: 'archive-lamellar', chapter: 1, slot: 'armor', name: 'Archive Lamellar',
    description: 'Small overlapping bronze scales are laced onto water-darkened cloth, each stamped with a shelf number.',
    stats: { armor: 4, maxHp: 10, moveSpeed: 0.04 } },
  { id: 'diver-halfplate', chapter: 1, slot: 'armor', name: 'Diver’s Halfplate',
    description: 'A ribbed bronze breastplate and high collar once kept the crushing shelves clear of a salvage diver’s ribs.',
    stats: { armor: 7, maxHp: 13 } },
  { id: 'sounding-weight', chapter: 1, slot: 'relic', name: 'Sounding Weight',
    description: 'A notched bronze plummet with a blue ceramic witness seal. The last depth marked on it lies beneath the city.',
    stats: { maxHp: 17, critChance: 0.035 } },
  { id: 'shift-falchion', chapter: 2, slot: 'weapon', name: 'Shift-End Falchion',
    description: 'A clipped furnace blade, repeatedly quenched until the steel took a blue-black spine and a pale cutting edge.',
    stats: { damage: 10, manaRegen: 1 } },
  { id: 'kilnward-cuirass', chapter: 2, slot: 'armor', name: 'Kilnward Cuirass',
    description: 'Soot-black overlapping plates, copper rivets and a heat shield on the left shoulder. An old worker’s protection.',
    stats: { armor: 5, maxHp: 20, manaRegen: 0.55 } },
  { id: 'shift-bell', chapter: 2, slot: 'relic', name: 'Shift Bell',
    description: 'A small iron bell with a split copper lip. It marked the end of a shift, before the furnaces stopped allowing one.',
    stats: { damage: 3, maxHp: 8, critChance: 0.04 } },
  { id: 'banked-coal', chapter: 2, slot: 'relic', name: 'Banked Coal Reliquary',
    description: 'A hinged cage lined with fireclay. The furnace workers used it to carry one living coal home in the cold.',
    stats: { maxHp: 8, manaRegen: 1.8, moveSpeed: 0.02 } },
];
const BY_ID = new Map<string, StarterItemDefinition>(STARTER_ITEMS.map(definition => [definition.id, definition]));
const POOLS = [0, 1, 2].map(chapter => STARTER_ITEMS.filter(definition => definition.chapter === chapter));
const PRIOR_POOLS = [0, 1, 2].map(chapter => STARTER_ITEMS.filter(definition => definition.chapter < chapter));

export function starterDefinition(id: unknown): StarterItemDefinition | undefined {
  return typeof id === 'string' ? BY_ID.get(id) : undefined;
}

export function starterArt(item: Pick<Item, 'assetId' | 'slot'>): StarterItemDefinition | undefined {
  const definition = starterDefinition(item.assetId);
  return definition?.slot === item.slot ? definition : undefined;
}

/** Current chapter receives 80% of later opening rolls; the remaining 20% revisit earlier families.
 * Revisited families scale at the actual drop depth, not their origin. No new drop slots or extra RNG streams. */
export function rollStarterItem(random: Random, chapter: number, level: number, id: string): Item | undefined {
  if (!Number.isInteger(chapter) || chapter < 0 || chapter > 2) return undefined;
  const pool = chapter > 0 && random.chance(0.2) ? PRIOR_POOLS[chapter] : POOLS[chapter];
  const definition = random.pick(pool);
  const roll = random.next();
  const rarity: Exclude<Rarity, 'legendary'> = roll < 0.16 ? 'rare' : roll < 0.58 ? 'magic' : 'common';
  const tier = { common: 1, magic: 1.2, rare: 1.5 }[rarity];
  const power = 1 + chapter * 0.35 + level * 0.055;
  const regenPower = 1 + chapter * 0.12 + level * 0.015;
  const stats: ItemStats = {};
  for (const key of Object.keys(definition.stats) as (keyof ItemStats)[]) {
    const base = definition.stats[key]!;
    stats[key] = key === 'critChance' || key === 'moveSpeed'
      ? Math.round(base * tier * 1000) / 1000
      : key === 'manaRegen'
        ? Math.round(base * tier * regenPower * 10) / 10
        : Math.round(base * tier * power);
  }
  return { id, assetId: definition.id, name: definition.name, description: definition.description,
    slot: definition.slot, rarity, level, stats, locked: false };
}
