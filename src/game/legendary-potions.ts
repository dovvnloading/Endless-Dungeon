import type { Random } from '../core/math';
import { distance } from '../core/math';
import { hasLineOfSight } from '../core/navigation';
import type { Enemy, GameState, Item, Player, RelicPower, SkillId } from './types';

// ID, name, role, life %, critical-life bonus %, ember %, ward seconds,
// affected skills, cooldown reduction seconds, burst damage multiplier, radius,
// authored vessel silhouette, enamel tint, provenance. Stable IDs are save identities.
const POTION_DATA = [
  ["last-hearth","Flask of the Last Hearth","renewal",70,20,0,0,[],0,0,0,0,14191417,"Mara warmed the last cup over embers that could no longer light a room."],
  ["bellkeepers-blood","Bellkeeper’s Blood","ward",45,0,0,1.1,[],0,0,0,4,10435894,"The bell’s bronze lip carries a dark seam where the keeper swore his oath."],
  ["penitents-fire","Penitent’s Fire","ember",40,0,55,0,[],0,0,0,2,15445573,"One spark for each name the penitents were forbidden to speak."],
  ["vespers-last-light","Vesper’s Last Light","rupture",45,0,0,0,["dodge"],1.55,1,3.2,5,16042868,"A little daylight sealed against the century of dark."],
  ["drowned-sun","Tincture of the Drowned Sun","renewal",65,15,25,0,[],0,0,0,1,7973042,"Sunlight caught on a bronze shelf beneath the flood line."],
  ["archivists-ink","Archivist’s Living Ink","tempo",35,0,65,0,["lance"],1.05,0,0,2,3169692,"The names return whenever the ink is shaken."],
  ["blackwater-pearl","Blackwater Pearl Elixir","ward",50,0,0,1.25,[],0,0,0,0,6520192,"A pearl polished by a hundred years of water that never flowed."],
  ["tidebreak","Tidebreak Draught","rupture",40,0,0,0,[],0,1.45,4,4,4632241,"A bronze decanter bears the crest of the lost dry causeways."],
  ["saints-ichor","Furnace Saint’s Ichor","rupture",45,0,25,0,[],0,1.25,2.8,6,13325354,"The workers whispered that the Saint’s blood was warmer than the kiln."],
  ["molten-oath","Molten Oath","tempo",35,0,0,0,["nova"],4,1.1,3,3,16746292,"A heat-blackened flask welded shut during the final shift."],
  ["banked-inferno","Banked Inferno","ember",30,0,100,0,[],0,0,0,2,15639615,"The flame has no air, yet never runs out of breath."],
  ["cold-iron","Cold Iron Cordial","ward",60,0,0,0.8,[],0,0,0,5,9151152,"A laborer’s last ration, carried in a cold wrought-iron shell."],
  ["regents-mercy","The Regent’s Mercy","renewal",65,35,0,0,[],0,0,0,4,14866092,"The court granted no other mercy, not even burial."],
  ["bone-ward","Bone Ward Tincture","ward",40,15,0,1.35,[],0,0,0,6,11842976,"Ivory ribs protect the small vessel like a silent funeral guard."],
  ["last-burial","Draught of the Last Burial","tempo",55,0,0,0,["dodge","lance"],1.55,0,0,1,10393727,"The undertaker kept one measure for the journey home."],
  ["ossuary-choir","Ossuary Choir Distillate","rupture",35,0,35,0,[],0,1.7,3.4,3,12240554,"Seven voices resonate inside the sealed reliquary."],
  ["first-seed","Nectar of the First Seed","renewal",60,25,30,0,[],0,0,0,0,10532437,"The first seed found a crack in the mortar and refused the circuit."],
  ["thornblood","Thornblood","rupture",30,20,0,0,[],0,1.95,3,6,9413175,"Every thorn turned toward the wound at the heart of the garden."],
  ["garden-heart","Heart of the Garden","ward",45,0,0,1,["dodge"],1.55,0,0,1,6401139,"A green heart rests in a cage of roots that are no longer growing."],
  ["verdant-rebirth","Verdant Rebirth","renewal",55,40,0,0,["dodge"],1.55,0,0,5,12900482,"The gardener’s final proof that life must be allowed to change."],
  ["fallen-star","Fallen Star Elixir","tempo",35,0,55,0,["nova"],3.5,0,0,3,10065377,"The astronomer caught a false star in the glass of her sextant."],
  ["false-firmament","Tincture of the False Firmament","ward",50,0,0,1.5,[],0,0,0,2,7108038,"Seven etched lines map the prison that the king called heaven."],
  ["astral-step","Astral Step","tempo",40,0,20,0.65,["dodge","lance"],1.55,0,0,5,11574504,"A traveler marked a step between the fixed constellations."],
  ["starless-comet","Starless Comet","rupture",35,0,0,0,["lance"],1.05,2.2,3.6,1,12292560,"A tail of cold silver follows the vessel’s violet heart."],
  ["hollow-ambrosia","Hollow Ambrosia","ember",60,40,70,0,[],0,0,0,0,15051088,"The king’s draught promises a whole world and leaves a hollow crown."],
  ["kings-last-vow","The King’s Last Vow","ward",55,15,0,1.35,["dodge"],1.55,0,0,4,11955023,"An iron crown was folded around a single, impossible promise."],
  ["choirs-end","Choir’s End","tempo",40,0,40,0,["lance","nova"],4.5,0,0,6,13016167,"The final chord is written on a seal that will never ring again."],
  ["dawn-unbound","Dawn Unbound","rupture",45,20,0,0,["dodge","nova"],2.6,1.5,4,3,16043911,"The first light of morning enters a city that is finally free."],
] as const;

export type LegendaryPotionId = typeof POTION_DATA[number][0];
export type PotionRole = typeof POTION_DATA[number][2];
type ResettableSkill = Exclude<SkillId, 'attack' | 'potion'>;
export const CRITICAL_LIFE = 0.35;
export const POTION_DROP_CHANCE = { ordinary: 0.08, elite: 0.35, boss: 1 } as const;
export interface LegendaryPotion extends RelicPower {
  id: LegendaryPotionId;
  skill: 'potion';
  chapter: number;
  role: PotionRole;
  heal: number;
  criticalBonus: number;
  ember: number;
  guard: number;
  reset: readonly ResettableSkill[];
  recharge: number;
  burst: number;
  radius: number;
  shape: number;
  trim: number;
  color: number;
  flavor: string;
  effects: readonly string[];
}
const SKILL_NAMES = { dodge: 'Ashstep', lance: 'Ember Lance', nova: 'Cinder Nova' } as const;
export const POTION_ROLES: Record<PotionRole, string> = {
  renewal: 'Renewal', ward: 'Ward', ember: 'Ember', tempo: 'Tempo', rupture: 'Rupture',
};
export const LEGENDARY_POTIONS: readonly LegendaryPotion[] = POTION_DATA.map(
  ([id, name, role, heal, bonus, ember, guard, reset, recharge, burst, radius, shape, color, flavor], index) => {
    const effects = [
      `Restore ${heal}% maximum life${bonus ? ` (${heal + bonus}% at or below 35% life)` : ''}.`,
      ember ? `Restore ${ember}% maximum ember.` : '',
      guard ? `Gain ${guard}s damage immunity; never shortens existing immunity.` : '',
      reset.length ? `Reduce ${reset.map(skill => SKILL_NAMES[skill]).join(' and ')} cooldowns by ${recharge}s.` : '',
      burst ? `${radius}m burst for ${Math.round(burst * 100)}% weapon damage; staggers non-bosses for 0.5s. Requires line of sight.` : '',
    ].filter(Boolean);
    return { id, name, skill: 'potion', chapter: Math.floor(index / 4), role, heal: heal / 100,
      criticalBonus: bonus / 100, ember: ember / 100, guard, reset, recharge, burst, radius, shape,
      trim: index % 4, color, flavor, effects, description: effects.join(' ') };
  },
);
const byId = new Map<string, LegendaryPotion>(LEGENDARY_POTIONS.map(potion => [potion.id, potion]));
export function getLegendaryPotion(power: unknown): LegendaryPotion | undefined {
  return typeof power === 'string' ? byId.get(power) : undefined;
}
export function equippedPotion(player: Player): LegendaryPotion | undefined {
  return getLegendaryPotion(player.equipment.relic?.power);
}
export function potionHealing(player: Player, potion?: LegendaryPotion): number {
  return potion ? potion.heal + (player.hp <= player.maxHp * CRITICAL_LIFE ? potion.criticalBonus : 0) : 0.6;
}
export function potionCanReach(state: GameState, enemy: Enemy, radius: number): boolean {
  const p = state.player;
  return enemy.hp > 0 && distance(p.x, p.z, enemy.x, enemy.z) <= radius + enemy.radius
    && hasLineOfSight(state.world, p, enemy, 0.1);
}

/** Exact shared full-life eligibility, avoiding accidental spending on negligible resource deficits.
 * At injured life any flask can heal. At full life a tactical flask needs a real benefit. */
export function potionBlockedReason(state: GameState): string | undefined {
  const p = state.player;
  if (p.potions <= 0) return 'No flasks remaining';
  if (p.hp < p.maxHp) return undefined;
  const potion = equippedPotion(p);
  if (!potion) return 'Life is full';
  if (potion.ember > 0 && p.maxMana - p.mana >= p.maxMana * 0.1) return undefined;
  if (potion.reset.some(skill => p.cooldowns[skill] >= 0.25)) return undefined;
  if (potion.burst && state.enemies.some(enemy => potionCanReach(state, enemy, potion.radius))) return undefined;
  if (potion.guard > p.invulnerable + 0.15 && (
    state.enemies.some(enemy => potionCanReach(state, enemy, 8)) ||
    state.projectiles.some(projectile => projectile.hostile && projectile.life > 0 && distance(p.x, p.z, projectile.x, projectile.z) <= 4) ||
    state.effects.some(effect => effect.hostile && effect.remaining > 0 && distance(p.x, p.z, effect.x, effect.z) <= effect.radius + p.radius)
  )) return undefined;
  return 'Life is full; no useful tactical effect';
}

/** Prefer missing native vessels, then missing earlier vessels. Never replace normal equipment,
 * leak future chapters, or create duplicate copies already carried/on the floor. */
export function availablePotionPool(state: GameState): readonly LegendaryPotion[] {
  const owned = new Set([
    ...state.player.inventory.map(item => item.power),
    ...state.loot.map(drop => drop.item?.power),
  ]);
  const missing = LEGENDARY_POTIONS.filter(potion => potion.chapter <= state.chapter && !owned.has(potion.id));
  const native = missing.filter(potion => potion.chapter === state.chapter);
  return native.length ? native : missing;
}

export function makeLegendaryPotion(potion: LegendaryPotion, level: number, id: string): Item {
  const tier = 1 + potion.chapter * 0.28 + level * 0.055;
  const stats = {
    renewal: { maxHp: Math.round(13 * tier) },
    ward: { armor: Math.round(3 * tier), maxHp: Math.round(5 * tier) },
    ember: { manaRegen: Math.round(8 * tier) / 10 },
    tempo: { moveSpeed: Math.round(25 * tier) / 1000 },
    rupture: { damage: Math.round(3 * tier) },
  }[potion.role];
  return { id, name: potion.name, slot: 'relic', rarity: 'legendary', level, power: potion.id,
    stats, description: potion.flavor };
}

export function rollLegendaryPotion(random: Random, chapter: number, level: number, id: string,
  pool = LEGENDARY_POTIONS.filter(potion => potion.chapter === chapter)): Item {
  if (!pool.length) throw new RangeError('Empty legendary flask loot pool');
  return makeLegendaryPotion(random.pick(pool), level, id);
}
