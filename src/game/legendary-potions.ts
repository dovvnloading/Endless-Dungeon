import type { Random } from '../core/math';
import type { Item, Player, RelicPower, SkillId } from './types';

// Four authored flasks per chapter. Percentages apply to maximum resources;
// the burst multiplier applies to weapon damage via the existing nova simulation.
const POTION_DATA = [
  ["last-hearth","Flask of the Last Hearth",90,0,0,[],0],
  ["bellkeepers-blood","Bellkeeper’s Blood",60,0,1.5,[],0],
  ["penitents-fire","Penitent’s Fire",60,35,0,[],0],
  ["vespers-last-light","Vesper’s Last Light",50,0,0,["dodge"],0.9],
  ["drowned-sun","Tincture of the Drowned Sun",75,45,0,[],0],
  ["archivists-ink","Archivist’s Living Ink",50,70,0,["lance"],0],
  ["blackwater-pearl","Blackwater Pearl Elixir",55,0,2,[],0],
  ["tidebreak","Tidebreak Draught",50,0,0,[],1.6],
  ["saints-ichor","Furnace Saint’s Ichor",70,30,0,[],1],
  ["molten-oath","Molten Oath",40,0,0,["nova"],1.3],
  ["banked-inferno","Banked Inferno",60,100,0,[],0],
  ["cold-iron","Cold Iron Cordial",85,0,1.2,[],0],
  ["regents-mercy","The Regent’s Mercy",100,0,0,[],0],
  ["bone-ward","Bone Ward Tincture",65,0,2.5,[],0],
  ["last-burial","Draught of the Last Burial",55,0,0,["dodge","lance"],0],
  ["ossuary-choir","Ossuary Choir Distillate",50,25,0,[],1.8],
  ["first-seed","Nectar of the First Seed",85,55,0,[],0],
  ["thornblood","Thornblood",60,0,0,[],2],
  ["garden-heart","Heart of the Garden",70,0,1.8,["dodge"],0],
  ["verdant-rebirth","Verdant Rebirth",100,0,0,["dodge"],0],
  ["fallen-star","Fallen Star Elixir",55,80,0,["nova"],0],
  ["false-firmament","Tincture of the False Firmament",65,0,3,[],0],
  ["astral-step","Astral Step",55,25,1,["dodge","lance"],0],
  ["starless-comet","Starless Comet",50,0,0,["lance"],2.2],
  ["hollow-ambrosia","Hollow Ambrosia",100,100,0,[],0],
  ["kings-last-vow","The King’s Last Vow",80,0,3,["dodge"],0],
  ["choirs-end","Choir’s End",60,50,0,["lance","nova"],0],
  ["dawn-unbound","Dawn Unbound",70,0,0,["dodge","lance","nova"],1.5],
] as const;

export type LegendaryPotionId = typeof POTION_DATA[number][0];
type ResettableSkill = Exclude<SkillId, 'attack' | 'potion'>;
export interface LegendaryPotion extends RelicPower {
  id: LegendaryPotionId;
  skill: 'potion';
  chapter: number;
  heal: number;
  ember: number;
  guard: number;
  reset: readonly ResettableSkill[];
  burst: number;
  color: number;
}

const COLORS = [0xeab979, 0x70d5df, 0xff8b4d, 0xd9dbc5, 0x9bd775, 0xc2a3f5, 0xffb574] as const;
const RESET_NAMES = { dodge: 'Ashstep', lance: 'Ember Lance', nova: 'Cinder Nova' } as const;
export const POTION_BURST_RADIUS = 3.2;

export const LEGENDARY_POTIONS: readonly LegendaryPotion[] = POTION_DATA.map(
  ([id, name, heal, ember, guard, reset, burst], index) => {
    const chapter = Math.floor(index / 4);
    const effects = [
      `Restore ${heal}% maximum life`,
      ember ? `restore ${ember}% maximum ember` : '',
      guard ? `gain up to ${guard}s damage immunity` : '',
      reset.length ? `reset ${reset.map(skill => RESET_NAMES[skill]).join(' and ')} cooldowns` : '',
      burst ? `release a ${POTION_BURST_RADIUS}m burst for ${Math.round(burst * 100)}% weapon damage, staggering non-bosses` : '',
    ].filter(Boolean);
    return { id, name, skill: 'potion', chapter, heal: heal / 100, ember: ember / 100,
      guard, reset, burst, color: COLORS[chapter]!, description: effects.join('; ') + '. Uses one flask charge.' };
  },
);

const byId = new Map<string, LegendaryPotion>(LEGENDARY_POTIONS.map(potion => [potion.id, potion]));
export function getLegendaryPotion(power: unknown): LegendaryPotion | undefined {
  return typeof power === 'string' ? byId.get(power) : undefined;
}
export function equippedPotion(player: Player): LegendaryPotion | undefined {
  return getLegendaryPotion(player.equipment.relic?.power);
}

/** Shared by the HUD and simulation. Secondary resource/recovery effects may be useful at full life. */
export function potionBlockedReason(player: Player): string | undefined {
  if (player.potions <= 0) return 'No flasks remaining';
  if (player.hp < player.maxHp) return undefined;
  const potion = equippedPotion(player);
  if (potion && (
    (potion.ember > 0 && player.mana < player.maxMana) ||
    (potion.guard > player.invulnerable) ||
    potion.reset.some(skill => player.cooldowns[skill] > 0)
  )) return undefined;
  return potion ? 'Life is full; no recovery effect needed' : 'Life is full';
}

/** The flask is a reusable relic, not a fifth consumable or an extra equipment slot. */
export function rollLegendaryPotion(random: Random, chapter: number, level: number, id: string): Item {
  const pool = LEGENDARY_POTIONS.filter(potion => potion.chapter === chapter);
  if (!pool.length) throw new RangeError('Unknown legendary flask chapter');
  const potion = random.pick(pool);
  return { id, name: potion.name, slot: 'relic', rarity: 'legendary', level, power: potion.id,
    stats: { maxHp: 6 + chapter * 3 + level, manaRegen: (5 + chapter) / 10 },
    description: 'A rare vessel from the buried city. Equip in your relic slot to transform the F-key flask; ward refills restore its charges.' };
}
