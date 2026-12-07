import { CHAPTERS, FLASK_REFILL_COST, INVENTORY_CAPACITY, SKILLS, TALENTS } from '../game/content';
import { salvageValue } from '../game/progression';
import type { GameState, Item } from '../game/types';
import { crest, icon, type IconName } from './icons';
import './styles.css';

export interface Settings {
  volume: number;
  quality: 'high' | 'balanced' | 'low';
  reducedMotion: boolean;
}

export interface UIActions {
  start(): void;
  continue(): void;
  pause(): void;
  resume(): void;
  retry(): void;
  advance(): void;
  quit(): void;
  equip(id: string): void;
  salvage(id: string): void;
  spendTalent(id: string): void;
  refillFlasks(): void;
  settings(value: Settings): void;
  onPanelChanged?(panel: string | null): void;
}

type Panel = 'inventory' | 'talents' | 'journal' | 'settings' | 'pause' | 'new-game';
type ToastTone = 'info' | 'success' | 'warning';

const skillIcons: Record<string, IconName> = {
  attack: 'sword', lance: 'lance', nova: 'nova', dodge: 'dodge', potion: 'flask',
};
const slotIcons: Record<string, IconName> = { weapon: 'sword', armor: 'shield', relic: 'relic' };
const statLabels: Record<string, string> = {
  damage: 'Damage', maxHp: 'Maximum life', armor: 'Armor', critChance: 'Critical chance',
  manaRegen: 'Ember regeneration', moveSpeed: 'Movement speed',
};

function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

function percent(value: number, max: number): number {
  return Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
}

function formatStat(key: string, value: number): string {
  if (key === 'critChance') return `${Math.round(value * 100)}%`;
  if (key === 'moveSpeed' || key === 'manaRegen') return `${Math.round(value * 100) / 100}`;
  return `${Math.round(value)}`;
}

function clock(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return `${minutes}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, '0')}`;
}

/** DOM presentation only. All progression and combat remain authoritative in GameEngine. */
export class GameUI {
  private readonly root: HTMLElement;
  private readonly actions: UIActions;
  private state: GameState | null = null;
  private panel: Panel | null = null;
  private resumeOnClose = false;
  private previousFocus: HTMLElement | null = null;
  private hasSave = false;
  private settingsValue: Settings;
  private selectedItem: string | null = null;
  private selectedChapter = 0;
  private inventoryFilter = 'all';
  private previousPhase = '';
  private previousObjectiveIcon = '';
  private panelSignature = '';
  private mapElapsed = 0;
  private mapChapter = -1;
  private revealedRooms = new Set<string>();
  private hintElapsed = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly nodes = new Map<string, HTMLElement>();
  private readonly skillNodes = new Map<string, { slot: HTMLElement; overlay: HTMLElement; seconds: HTMLElement }>();
  private readonly onClickBound = (event: MouseEvent) => this.onClick(event);
  private readonly onInputBound = (event: Event) => this.onSettingInput(event);
  private readonly onKeyBound = (event: KeyboardEvent) => this.trapFocus(event);
  private readonly onPointerBound = (event: PointerEvent) => event.stopPropagation();

  constructor(root: HTMLElement, actions: UIActions, settings?: Partial<Settings>) {
    this.root = root;
    this.actions = actions;
    this.settingsValue = {
      volume: settings?.volume ?? 0.55,
      quality: settings?.quality ?? 'high',
      reducedMotion: settings?.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
    root.classList.add('ed-ui');
    root.innerHTML = this.shell();
    root.querySelectorAll<HTMLElement>('[data-node]').forEach((node) => {
      this.nodes.set(node.dataset.node!, node);
    });
    root.querySelectorAll<HTMLElement>('[data-skill]').forEach((slot) => {
      this.skillNodes.set(slot.dataset.skill!, {
        slot,
        overlay: slot.querySelector<HTMLElement>('.ed-skill-cooldown')!,
        seconds: slot.querySelector<HTMLElement>('.ed-skill-seconds')!,
      });
    });
    root.classList.toggle('ed-reduced-motion', this.settingsValue.reducedMotion);
    root.addEventListener('click', this.onClickBound);
    root.addEventListener('input', this.onInputBound);
    root.addEventListener('change', this.onInputBound);
    root.addEventListener('keydown', this.onKeyBound);
    root.addEventListener('pointerdown', this.onPointerBound);
  }

  get isBlockingInput(): boolean {
    return this.panel !== null || this.state?.phase !== 'playing';
  }

  get panelOpen(): string | null { return this.panel; }
  get currentSettings(): Settings { return { ...this.settingsValue }; }

  setHasSave(value: boolean): void {
    this.hasSave = value;
    this.node('continue').hidden = !value;
    this.node('new-game-label').textContent = value ? 'Begin a new descent' : 'Begin the descent';
  }

  update(state: GameState, delta: number): void {
    this.state = state;
    const isMenu = state.phase === 'menu';
    const chapter = CHAPTERS[state.chapter]!;
    if (this.previousPhase !== state.phase) {
      this.node('menu').hidden = !isMenu;
      this.node('hud').hidden = isMenu;
      this.root.classList.toggle('ed-in-menu', isMenu);
      this.root.classList.toggle('ed-outcome-open', ['dead', 'chapter-complete', 'victory'].includes(state.phase));
      if (state.phase === 'playing' && this.previousPhase === 'menu') this.hintElapsed = 0;
      if (['dead', 'chapter-complete', 'victory', 'menu'].includes(state.phase) && this.panel) {
        this.closePanel(false);
      }
      this.renderOutcome();
      this.syncInputIsolation();
      this.previousPhase = state.phase;
    }
    this.text('chapter-name', chapter.title);
    this.text('chapter-number', `CHAPTER ${chapter.numeral}`);
    this.text('chapter-subtitle', chapter.subtitle);
    this.text('menu-location-current', chapter.numeral);
    this.text('menu-location-name', chapter.title);
    this.text('menu-location-eyebrow', state.chapter > 0 ? 'THE CHRONICLE CONTINUES' : 'THE DESCENT BEGINS');
    const player = state.player;
    this.text('level', String(player.level).padStart(2, '0'));
    this.text('hp', String(Math.ceil(player.hp)));
    this.text('hp-max', `/ ${Math.round(player.maxHp)}`);
    this.text('mana', String(Math.floor(player.mana)));
    this.text('mana-max', `/ ${Math.round(player.maxMana)}`);
    this.node('hp-fill').style.height = `${percent(player.hp, player.maxHp)}%`;
    this.node('mana-fill').style.height = `${percent(player.mana, player.maxMana)}%`;
    this.node('xp-fill').style.width = `${percent(player.xp, player.xpToNext)}%`;
    this.node('xp-track').setAttribute('aria-valuenow', String(Math.floor(player.xp)));
    this.node('xp-track').setAttribute('aria-valuemax', String(player.xpToNext));
    this.node('xp-track').setAttribute('aria-label', `Level ${player.level}. ${Math.floor(player.xp)} of ${player.xpToNext} experience`);
    this.node('hp-orb').setAttribute('aria-label', `Life ${Math.ceil(player.hp)} of ${Math.round(player.maxHp)}`);
    this.node('mana-orb').setAttribute('aria-label', `Ember ${Math.floor(player.mana)} of ${Math.round(player.maxMana)}`);
    for (const [name, value, max] of [['hp-orb', player.hp, player.maxHp], ['mana-orb', player.mana, player.maxMana], ['xp-track', player.xp, player.xpToNext]] as const) {
      this.node(name).setAttribute('aria-valuemin', '0');
      this.node(name).setAttribute('aria-valuemax', String(Math.round(max)));
      this.node(name).setAttribute('aria-valuenow', String(Math.floor(value)));
    }
    this.text('talent-count', player.talentPoints ? String(player.talentPoints) : '');
    this.node('talent-count').hidden = player.talentPoints < 1;
    this.text('flasks', String(player.potions));
    this.text('seals', `${state.objective.seals} / ${state.objective.totalSeals}`);
    this.text('objective-title', state.objective.bossDefeated ? 'The way below is open' : state.objective.bossAwake ? `Defeat ${chapter.bossName}` : 'Kindle the three ward-seals');
    this.text('objective-copy', state.objective.bossDefeated ? 'Reach the descent gate and press E.' : state.objective.bossAwake ? 'The guardian has answered your fire.' : 'Clear their guardians. Bind each seal with E.');
    this.node('objective-seals').hidden = state.objective.bossAwake || state.objective.bossDefeated;
    const objectiveIcon = state.objective.bossDefeated ? 'arrow' : state.objective.bossAwake ? 'skull' : 'sigil';
    if (objectiveIcon !== this.previousObjectiveIcon) {
      this.node('objective-icon').innerHTML = icon(objectiveIcon);
      this.previousObjectiveIcon = objectiveIcon;
    }
    this.node('objective').classList.toggle('ed-objective-ready', state.objective.bossDefeated);
    for (const skill of SKILLS) {
      const remaining = player.cooldowns[skill.id];
      const nodes = this.skillNodes.get(skill.id);
      if (!nodes) continue;
      const { slot, overlay, seconds } = nodes;
      overlay.style.transform = `scaleY(${Math.min(1, remaining / Math.max(0.01, skill.cooldown))})`;
      slot.classList.toggle('ed-skill-unavailable', remaining > 0 || player.mana < skill.cost || (skill.id === 'potion' && player.potions < 1));
      seconds.textContent = remaining > 0.1 ? (remaining > 1 ? Math.ceil(remaining).toString() : remaining.toFixed(1)) : '';
    }
    const boss = state.enemies.find((enemy) => enemy.boss && enemy.hp > 0);
    this.node('boss').hidden = !boss || isMenu;
    if (boss) {
      this.text('boss-name', boss.name);
      this.text('boss-title', chapter.bossTitle);
      this.node('boss-fill').style.width = `${percent(boss.hp, boss.maxHp)}%`;
      this.node('boss-hp').setAttribute('aria-label', `${boss.name}, ${Math.ceil(percent(boss.hp, boss.maxHp))} percent health`);
      this.node('boss-hp').setAttribute('aria-valuemin', '0');
      this.node('boss-hp').setAttribute('aria-valuemax', '100');
      this.node('boss-hp').setAttribute('aria-valuenow', String(Math.ceil(percent(boss.hp, boss.maxHp))));
    }
    this.updateInteraction();
    if (state.phase === 'playing') this.hintElapsed += delta;
    this.node('controls-hint').hidden = this.hintElapsed > 22 || state.chapter > 0 || isMenu;
    this.node('hurt').style.opacity = this.settingsValue.reducedMotion ? '0' : String(Math.min(0.34, player.hurtTimer * 0.7));
    this.mapElapsed += delta;
    if (this.mapElapsed >= 0.12 && !isMenu) {
      this.drawMap();
      this.mapElapsed = 0;
    }
    if (this.panel && ['inventory', 'talents', 'journal'].includes(this.panel)) {
      const signature = `${this.panel}|${state.chapter}|${player.level}|${player.gold}|${player.potions}|${player.talentPoints}|${player.inventory.map((item) => item.id).join(',')}|${Object.values(player.equipment).map((item) => item?.id).join(',')}|${JSON.stringify(player.talents)}`;
      if (signature !== this.panelSignature) {
        this.panelSignature = signature;
        this.renderPanel(false);
      }
    }
  }

  togglePanel(panel: Exclude<Panel, 'new-game'>): void {
    if (this.panel === panel) this.closePanel();
    else this.openPanel(panel);
  }

  handleEscape(): void {
    if (this.panel) this.closePanel();
    else if (this.state?.phase === 'playing' || this.state?.phase === 'paused') this.openPanel('pause');
  }

  closePanel(resume = true): void {
    if (!this.panel) return;
    this.panel = null;
    this.panelSignature = '';
    this.node('dialog-layer').hidden = true;
    this.root.classList.remove('ed-panel-open');
    this.syncInputIsolation();
    this.actions.onPanelChanged?.(null);
    if (resume && this.state?.phase === 'paused') this.actions.resume();
    this.resumeOnClose = false;
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  toast(message: string, tone: ToastTone = 'info'): void {
    const stack = this.node('toasts');
    while (stack.children.length >= 4) stack.firstElementChild?.remove();
    const item = document.createElement('div');
    item.className = `ed-toast ed-toast-${tone}`;
    item.innerHTML = `${icon(tone === 'success' ? 'check' : tone === 'warning' ? 'shield' : 'spark')}<span>${escape(message)}</span>`;
    stack.append(item);
    this.schedule(() => item.remove(), 4300);
  }

  damageNumber(x: number, y: number, text: string | number, critical = false): void {
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return;
    const holder = this.node('numbers');
    while (holder.children.length >= 48) holder.firstElementChild?.remove();
    const number = document.createElement('span');
    number.className = `ed-damage-number${critical ? ' ed-critical' : ''}${String(text).startsWith('−') ? ' ed-player-damage' : ''}`;
    number.textContent = String(text);
    number.style.left = `${x}px`;
    number.style.top = `${y}px`;
    holder.append(number);
    this.schedule(() => number.remove(), 900);
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClickBound);
    this.root.removeEventListener('input', this.onInputBound);
    this.root.removeEventListener('change', this.onInputBound);
    this.root.removeEventListener('keydown', this.onKeyBound);
    this.root.removeEventListener('pointerdown', this.onPointerBound);
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.root.replaceChildren();
  }

  private node(name: string): HTMLElement { return this.nodes.get(name)!; }

  private text(name: string, value: string): void {
    const node = this.node(name);
    if (node.textContent !== value) node.textContent = value;
  }

  private schedule(callback: () => void, delay: number): void {
    const timer = setTimeout(() => { this.timers.delete(timer); callback(); }, delay);
    this.timers.add(timer);
  }

  private openPanel(panel: Panel): void {
    if (!this.panel) {
      this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      this.resumeOnClose = this.state?.phase === 'playing';
      if (this.resumeOnClose) this.actions.pause();
    }
    this.panel = panel;
    this.panelSignature = '';
    if (panel === 'journal') this.selectedChapter = this.state?.chapter ?? 0;
    this.node('dialog-layer').hidden = false;
    this.root.classList.add('ed-panel-open');
    this.syncInputIsolation();
    this.actions.onPanelChanged?.(panel);
    this.renderPanel(true);
  }

  private renderPanel(focus: boolean): void {
    if (!this.panel) return;
    const dialog = this.node('dialog');
    const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focusKey : undefined;
    const scroll = dialog.querySelector<HTMLElement>('.ed-inventory-grid')?.scrollTop ?? 0;
    const titles: Record<Panel, [string, string]> = {
      inventory: ['The Ashwarden', 'EQUIPMENT & RELICS'],
      talents: ['The living ember', 'PATHS OF ASCENDANCY'],
      journal: ['The descent', 'A CHRONICLE IN SEVEN CHAPTERS'],
      settings: ['Attunement', 'SETTINGS & CONTROLS'],
      pause: ['A moment in the dark', 'THE DESCENT IS PAUSED'],
      'new-game': ['Begin again?', 'A NEW DESCENT'],
    };
    const [title, eyebrow] = titles[this.panel];
    dialog.className = `ed-dialog ed-dialog-${this.panel}`;
    dialog.innerHTML = `<div class="ed-dialog-header"><div><div class="ed-eyebrow">${eyebrow}</div><h2 id="ed-dialog-title">${title}</h2></div><button class="ed-icon-button ed-close" data-action="close" aria-label="Close panel" data-focus-key="close">${icon('close')}<kbd>ESC</kbd></button></div><div class="ed-dialog-content">${this.panelContent()}</div>`;
    const grid = dialog.querySelector<HTMLElement>('.ed-inventory-grid');
    if (grid) grid.scrollTop = scroll;
    if (focus) {
      requestAnimationFrame(() => dialog.querySelector<HTMLElement>('button:not([disabled]), input, select')?.focus({ preventScroll: true }));
    } else if (active) {
      const equivalent = [...dialog.querySelectorAll<HTMLElement>('[data-focus-key]')].find((node) => node.dataset.focusKey === active);
      equivalent?.focus({ preventScroll: true });
    }
  }

  private panelContent(): string {
    switch (this.panel) {
      case 'inventory': return this.inventory();
      case 'talents': return this.talents();
      case 'journal': return this.journal();
      case 'settings': return this.settingsPanel();
      case 'pause': return `<div class="ed-pause-mark">${crest}</div><p class="ed-panel-intro">Even a dying fire remembers the warmth.</p><div class="ed-pause-actions"><button class="ed-button ed-primary" data-action="resume">Return to the descent ${icon('arrow')}</button><button class="ed-button" data-action="journal">Chronicle ${icon('book')}</button><button class="ed-button" data-action="settings">Settings & controls ${icon('settings')}</button><button class="ed-text-button" data-action="quit">Save & return to title</button></div><p class="ed-footnote">Progress is saved at checkpoints. Returning restores the current chapter.</p>`;
      case 'new-game': return `<div class="ed-pause-mark">${crest}</div><p class="ed-panel-intro">Your existing checkpoint will be replaced.<br>A new Ashwarden will enter the cathedral.</p><div class="ed-confirm-actions"><button class="ed-button" data-action="close">Keep my descent</button><button class="ed-button ed-primary" data-action="confirm-start">Begin anew ${icon('arrow')}</button></div>`;
      default: return '';
    }
  }

  private inventory(): string {
    const state = this.state;
    if (!state) return '';
    const player = state.player;
    const items = player.inventory.filter((item) => this.inventoryFilter === 'all' || item.slot === this.inventoryFilter);
    let selected = player.inventory.find((item) => item.id === this.selectedItem);
    if (!selected || (this.inventoryFilter !== 'all' && selected.slot !== this.inventoryFilter)) {
      selected = items[0];
      this.selectedItem = selected?.id ?? null;
    }
    const equippedIds = new Set(Object.values(player.equipment).map((item) => item?.id));
    const nearShrine = state.world.shrines.some((shrine) => shrine.activated && Math.hypot(shrine.x - player.x, shrine.z - player.z) <= 3);
    const safe = !state.enemies.some((enemy) => enemy.hp > 0 && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 8);
    const canRefill = nearShrine && safe && player.gold >= FLASK_REFILL_COST && player.potions < player.maxPotions;
    return `<div class="ed-character-strip"><span class="ed-character-level">${String(player.level).padStart(2, '0')}<small>LEVEL</small></span><div class="ed-character-stat">${icon('sword')}<strong>${Math.round(player.damage)}</strong><span>Damage</span></div><div class="ed-character-stat">${icon('shield')}<strong>${Math.round(player.armor)}</strong><span>Armor</span></div><div class="ed-character-stat">${icon('ash')}<strong>${Math.round(player.maxHp)}</strong><span>Life</span></div><div class="ed-character-stat">${icon('spark')}<strong>${Math.round(player.critChance * 100)}%</strong><span>Critical</span></div><div class="ed-gold">${icon('coin')}<strong>${player.gold.toLocaleString()}</strong><span>gold</span></div></div>
      <div class="ed-loadout">${(['weapon', 'armor', 'relic'] as const).map((slot) => {
        const item = player.equipment[slot];
        return `<button class="ed-equipment-slot ${item ? `ed-rarity-${item.rarity}` : ''}" data-action="select-equipped" data-id="${escape(item?.id ?? '')}" data-focus-key="slot-${slot}" ${item ? '' : 'disabled'}><span class="ed-equipment-icon">${icon(slotIcons[slot]!)}</span><span><small>${slot}</small><strong>${escape(item?.name ?? 'Empty slot')}</strong></span>${item ? icon('check', 'ed-equipped-check') : ''}</button>`;
      }).join('')}</div>
      <div class="ed-inventory-layout"><div class="ed-inventory-list"><div class="ed-inventory-heading"><div class="ed-filters" aria-label="Item filters">${['all', 'weapon', 'armor', 'relic'].map((filter) => `<button class="ed-filter${this.inventoryFilter === filter ? ' ed-selected' : ''}" data-action="filter" data-id="${filter}" data-focus-key="filter-${filter}" aria-pressed="${this.inventoryFilter === filter}">${filter === 'all' ? 'All items' : filter}</button>`).join('')}</div><span>${player.inventory.length} / ${INVENTORY_CAPACITY}</span></div><div class="ed-inventory-grid">${items.length ? items.map((item) => `<button class="ed-item-card ed-rarity-${item.rarity}${selected?.id === item.id ? ' ed-selected' : ''}" data-action="select-item" data-id="${escape(item.id)}" data-focus-key="item-${escape(item.id)}" aria-pressed="${selected?.id === item.id}"><span class="ed-item-card-icon">${icon(slotIcons[item.slot]!)}</span><span class="ed-item-card-name">${escape(item.name)}</span><span class="ed-item-card-meta">${escape(item.rarity)} · L${item.level}</span>${equippedIds.has(item.id) ? `<span class="ed-item-equipped" title="Equipped">${icon('check')}</span>` : ''}</button>`).join('') : '<div class="ed-empty-state">The pack is light.<br><span>Defeat enemies to discover equipment.</span></div>'}</div></div><aside class="ed-item-detail">${selected ? this.itemDetail(selected, equippedIds.has(selected.id)) : `<div class="ed-empty-inspect">${icon('relic')}<p>Select an item to inspect its properties.</p></div>`}</aside></div>
      <div class="ed-inventory-footer"><span>${icon('flask')} ${player.potions} / ${player.maxPotions} restorative flasks</span><div><span class="ed-footnote">${nearShrine ? safe ? 'An awakened ward can replenish your flasks.' : 'Defeat nearby threats to replenish flasks.' : 'Return to an awakened ward to replenish flasks.'}</span><button class="ed-button ed-button-small" data-action="refill" ${canRefill ? '' : 'disabled'} data-focus-key="refill">Refill · ${FLASK_REFILL_COST} gold</button></div></div>`;
  }

  private itemDetail(item: Item, equipped: boolean): string {
    const current = this.state?.player.equipment[item.slot];
    return `<div class="ed-item-detail-mark ed-rarity-${item.rarity}">${icon(slotIcons[item.slot]!)}</div><div class="ed-eyebrow ed-rarity-${item.rarity}">${escape(item.rarity)} ${escape(item.slot)} · LEVEL ${item.level}</div><h3 class="ed-rarity-${item.rarity}">${escape(item.name)}</h3><p class="ed-item-flavor">${escape(item.description)}</p><div class="ed-item-stats">${Object.keys({ ...current?.stats, ...item.stats }).filter((key) => ((item.stats as Record<string, number | undefined>)[key] ?? 0) !== 0 || (!equipped && ((current?.stats as Record<string, number | undefined> | undefined)?.[key] ?? 0) !== 0)).map((key) => {
      const number = (item.stats as Record<string, number | undefined>)[key] ?? 0;
      const previous = (current?.stats as Record<string, number | undefined> | undefined)?.[key] ?? 0;
      const difference = number - previous;
      return `<div><span>${statLabels[key] ?? escape(key)}</span><strong>+${formatStat(key, number)}</strong>${current && !equipped ? `<small class="${difference > 0 ? 'ed-positive' : difference < 0 ? 'ed-negative' : ''}">${difference === 0 ? '—' : `${difference > 0 ? '+' : ''}${formatStat(key, difference)}`}</small>` : ''}</div>`;
    }).join('')}</div>${current && !equipped ? `<p class="ed-comparison-note">Compared with ${escape(current.name)}</p>` : ''}<div class="ed-item-actions">${equipped ? `<div class="ed-equipped-label">${icon('check')} Currently equipped</div>` : `<button class="ed-button ed-primary" data-action="equip" data-id="${escape(item.id)}" data-focus-key="equip-${escape(item.id)}">Equip ${icon('arrow')}</button><button class="ed-text-button" data-action="salvage" data-id="${escape(item.id)}" data-focus-key="salvage-${escape(item.id)}">${icon('salvage')} Salvage · ${salvageValue(item)} gold</button>`}</div>`;
  }

  private talents(): string {
    const player = this.state?.player;
    if (!player) return '';
    const branchLabels = {
      steel: { title: 'Steel', subtitle: 'The will to strike', icon: 'sword' as IconName },
      ember: { title: 'Ember', subtitle: 'The fire within', icon: 'ash' as IconName },
      veil: { title: 'Veil', subtitle: 'The art of survival', icon: 'dodge' as IconName },
    };
    return `<div class="ed-talents-intro"><p>What survives the dark is shaped by it.<br><span>Earn a talent point each time you gain a level.</span></p><div class="ed-points"><strong>${player.talentPoints}</strong><span>POINT${player.talentPoints === 1 ? '' : 'S'} TO SPEND</span></div></div><div class="ed-talent-branches">${(['steel', 'ember', 'veil'] as const).map((branch) => {
      const style = branchLabels[branch];
      return `<section class="ed-talent-branch ed-branch-${branch}"><div class="ed-talent-branch-head">${icon(style.icon)}<h3>${style.title}</h3><p>${style.subtitle}</p></div><div class="ed-talent-cards">${TALENTS.filter((talent) => talent.branch === branch).map((talent) => {
        const rank = player.talents[talent.id] ?? 0;
        return `<button class="ed-talent-card${rank ? ' ed-invested' : ''}" data-action="talent" data-id="${escape(talent.id)}" data-focus-key="talent-${escape(talent.id)}" ${rank >= talent.maxRank || player.talentPoints < 1 ? 'disabled' : ''} aria-label="${escape(talent.name)}, rank ${rank} of ${talent.maxRank}. ${escape(talent.effect)}."><span class="ed-talent-card-top"><strong>${escape(talent.name)}</strong><span>${rank}/${talent.maxRank}</span></span><span class="ed-talent-description">${escape(talent.description)}</span><span class="ed-talent-effect">${escape(talent.effect)}</span><span class="ed-talent-ranks">${Array.from({ length: talent.maxRank }, (_, index) => `<i class="${index < rank ? 'ed-filled' : ''}"></i>`).join('')}</span><span class="ed-talent-cost">${rank >= talent.maxRank ? 'MASTERED' : player.talentPoints > 0 ? '+ INVEST ONE POINT' : 'GAIN A LEVEL TO INVEST'}</span></button>`;
      }).join('')}</div></section>`;
    }).join('')}</div><p class="ed-footnote ed-centered">Talents are permanent for this descent. Each rank changes the statistics used in combat.</p>`;
  }

  private journal(): string {
    const current = this.state?.chapter ?? 0;
    const chapter = CHAPTERS[this.selectedChapter]!;
    const seen = this.selectedChapter <= current;
    const completed = this.selectedChapter < current || (this.state?.phase === 'victory' && this.selectedChapter === 6);
    return `<div class="ed-journal-layout"><nav class="ed-chapter-list" aria-label="Campaign chapters">${CHAPTERS.map((entry, index) => `<button class="ed-chapter-tab${index === this.selectedChapter ? ' ed-selected' : ''}${index > current ? ' ed-uncharted' : ''}" data-action="chapter" data-id="${index}" data-focus-key="chapter-${index}" aria-pressed="${index === this.selectedChapter}"><span class="ed-chapter-roman">${entry.numeral}</span><span><small>${index < current ? 'SEAL RECOVERED' : index === current ? 'CURRENT CHAPTER' : 'BEYOND THE VEIL'}</small><strong>${escape(entry.title)}</strong></span>${icon(index < current ? 'check' : index === current ? 'chevron' : 'lock')}</button>`).join('')}</nav><article class="ed-chapter-page" style="--chapter-accent:${escape(chapter.accent)}"><div class="ed-journal-emblem">${crest}<span>${chapter.numeral}</span></div><div class="ed-eyebrow">CHAPTER ${chapter.numeral} · ${completed ? 'REMEMBERED' : seen ? 'THE CURRENT DESCENT' : 'UNCHARTED'}</div><h3>${escape(chapter.title)}</h3><div class="ed-journal-subtitle">${escape(chapter.subtitle)}</div><p class="ed-chapter-description">${escape(chapter.description)}</p><blockquote>${escape(completed ? chapter.revelation : chapter.intro)}</blockquote><div class="ed-chapter-guardian">${icon(seen ? 'skull' : 'lock')}<div><small>GUARDIAN OF THE SEAL</small><strong>${seen ? escape(chapter.bossName) : 'A presence yet unknown'}</strong></div></div><p class="ed-footnote">${completed ? 'The recovered seal remembers what the city tried to forget.' : seen ? 'Bind the three ward-seals, confront the guardian, and find the descent gate.' : 'Continue the descent to uncover this chapter and its guardian.'}</p></article></div>`;
  }

  private settingsPanel(): string {
    const value = this.settingsValue;
    return `<div class="ed-settings-layout"><section class="ed-settings-options"><h3>Presentation</h3><label class="ed-setting-row" for="ed-volume"><span><strong>Master volume</strong><small>Ambience, music, and combat</small></span><span class="ed-volume-value" data-volume-value>${value.volume === 0 ? 'Muted' : `${Math.round(value.volume * 100)}%`}</span></label><input id="ed-volume" type="range" min="0" max="100" step="1" value="${Math.round(value.volume * 100)}" data-setting="volume" aria-label="Master volume"/><label class="ed-setting-row" for="ed-quality"><span><strong>Rendering quality</strong><small>Balance atmosphere and frame rate</small></span><select id="ed-quality" data-setting="quality">${(['high', 'balanced', 'low'] as const).map((quality) => `<option value="${quality}" ${value.quality === quality ? 'selected' : ''}>${quality[0]!.toUpperCase()}${quality.slice(1)}</option>`).join('')}</select></label><label class="ed-setting-row ed-toggle-row" for="ed-reduced-motion"><span><strong>Reduced motion</strong><small>Reduce camera motion and interface animation</small></span><input id="ed-reduced-motion" type="checkbox" data-setting="reducedMotion" ${value.reducedMotion ? 'checked' : ''}/><span class="ed-toggle" aria-hidden="true"></span></label><p class="ed-footnote">Settings apply immediately. Audio begins after your first interaction.</p><div class="ed-settings-note">${icon('keyboard')}<p>Designed for a desktop keyboard and mouse.<br><span>Click the world to move, or use WASD.</span></p></div></section><section class="ed-controls-list"><h3>The Ashwarden’s field guide</h3>${[
      ['W A S D', 'Move', 'Move relative to the camera'],
      ['LMB', 'Cleave / move', 'Attack a target or move to a location'],
      ['RMB', 'Ember Lance', 'Aim with the cursor and release fire'],
      ['Q', 'Cinder Nova', 'Ignite the ground around you'],
      ['SPACE', 'Ashstep', 'Dodge toward movement or the cursor'],
      ['F', 'Restorative flask', 'Recover life from a limited supply'],
      ['E', 'Interact', 'Bind a ward or enter the descent gate'],
      ['I / T / J', 'Equipment / talents / chronicle', 'Opening a panel pauses the descent'],
      ['ESC', 'Pause / close', 'Return to the game at your own pace'],
    ].map(([key, title, description]) => `<div class="ed-control"><kbd>${key}</kbd><span><strong>${title}</strong><small>${description}</small></span></div>`).join('')}</section></div>`;
  }

  private renderOutcome(): void {
    const state = this.state;
    if (!state) return;
    const layer = this.node('outcome');
    const shown = ['dead', 'chapter-complete', 'victory'].includes(state.phase);
    layer.hidden = !shown;
    if (!shown) return;
    const chapter = CHAPTERS[state.chapter]!;
    const victory = state.phase === 'victory';
    const death = state.phase === 'dead';
    layer.innerHTML = `<div class="ed-outcome-panel" role="dialog" aria-modal="true" aria-labelledby="ed-outcome-title"><div class="ed-outcome-crest">${death ? icon('skull') : crest}</div><div class="ed-eyebrow">${death ? 'THE FIRE FALTERS' : victory ? 'SEVEN SEALS · ONE LAST DAWN' : `CHAPTER ${chapter.numeral} COMPLETE`}</div><h2 id="ed-outcome-title">${death ? 'Ash returns to ash.' : victory ? 'The crown is hollow.' : 'A seal remembered.'}</h2><p>${death ? 'The cathedral has not finished with you.<br>Rise at the chapter’s threshold and carry the fire onward.' : victory ? 'The Choir falls silent. Beneath a city that has forgotten morning,<br>the last furnace goes dark. At last, something can begin.' : escape(chapter.revelation)}</p><div class="ed-outcome-stats"><span><strong>${state.player.level}</strong>LEVEL</span><span><strong>${state.stats.kills}</strong>FOES VANQUISHED</span><span><strong>${clock(state.stats.elapsed)}</strong>TIME IN THE DEEP</span></div><button class="ed-button ed-primary" data-action="${death ? 'retry' : victory ? 'quit' : 'advance'}">${death ? 'Rekindle at the threshold' : victory ? 'Return to the surface' : `Descend to chapter ${CHAPTERS[state.chapter + 1]!.numeral}`} ${icon('arrow')}</button>${!death ? `<button class="ed-text-button" data-action="journal">Read the chronicle ${icon('book')}</button>` : ''}<span class="ed-footnote">${death ? 'Your character progression is retained. Encounters begin anew.' : victory ? 'The Hollow King has fallen. The descent is complete.' : 'The next chapter awaits. Continue when you are ready.'}</span></div>`;
    requestAnimationFrame(() => layer.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }));
  }

  private updateInteraction(): void {
    const state = this.state;
    if (!state || state.phase !== 'playing' || this.panel) {
      this.node('interaction').hidden = true;
      return;
    }
    const p = state.player;
    let message = '';
    if (state.world.exit.active && Math.hypot(state.world.exit.x - p.x, state.world.exit.z - p.z) <= 3) {
      message = state.chapter === 6 ? 'End the king’s vigil' : 'Enter the descent gate';
    } else {
      const shrine = state.world.shrines.find((entry) => !entry.activated && Math.hypot(entry.x - p.x, entry.z - p.z) <= 3);
      if (shrine) message = 'Bind the ward-seal';
    }
    this.node('interaction').hidden = !message;
    this.text('interaction-text', message);
  }

  private drawMap(): void {
    const state = this.state;
    if (!state) return;
    const canvas = this.node('map') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (this.mapChapter !== state.chapter) {
      this.revealedRooms.clear();
      this.mapChapter = state.chapter;
    }
    const size = 260;
    const { bounds, rooms, shrines, exit } = state.world;
    const scale = Math.min((size - 36) / (bounds.maxX - bounds.minX), (size - 36) / (bounds.maxZ - bounds.minZ));
    const centerX = (bounds.maxX + bounds.minX) / 2;
    const centerZ = (bounds.maxZ + bounds.minZ) / 2;
    const x = (position: number) => size / 2 + (position - centerX) * scale;
    const z = (position: number) => size / 2 + (position - centerZ) * scale;
    ctx.clearRect(0, 0, size, size);
    for (const room of rooms) {
      if (Math.abs(state.player.x - room.x) < room.w / 2 + 2 && Math.abs(state.player.z - room.z) < room.d / 2 + 2) this.revealedRooms.add(String(room.id));
      const revealed = this.revealedRooms.has(String(room.id));
      ctx.fillStyle = revealed ? 'rgba(133,128,112,.16)' : 'rgba(133,128,112,.035)';
      ctx.strokeStyle = revealed ? 'rgba(194,181,146,.37)' : 'rgba(194,181,146,.12)';
      ctx.lineWidth = 0.8;
      ctx.fillRect(x(room.x - room.w / 2), z(room.z - room.d / 2), room.w * scale, room.d * scale);
      ctx.strokeRect(x(room.x - room.w / 2), z(room.z - room.d / 2), room.w * scale, room.d * scale);
    }
    for (const shrine of shrines) {
      ctx.save();
      ctx.translate(x(shrine.x), z(shrine.z));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = shrine.activated ? '#d8bd75' : '#8b7c5c';
      ctx.strokeStyle = '#e0c88c';
      ctx.fillRect(-2.5, -2.5, 5, 5);
      if (shrine.activated) ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || Math.hypot(enemy.x - state.player.x, enemy.z - state.player.z) > 15) continue;
      ctx.beginPath();
      ctx.arc(x(enemy.x), z(enemy.z), enemy.boss ? 3 : 1.5, 0, Math.PI * 2);
      ctx.fillStyle = enemy.boss ? '#e19b6e' : '#b77b6f';
      ctx.fill();
    }
    if (exit.active) {
      ctx.beginPath();
      ctx.arc(x(exit.x), z(exit.z), 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#e6d6aa';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x(state.player.x), z(state.player.z));
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(225,209,169,.13)';
    ctx.fill();
    ctx.rotate(Math.PI - state.player.angle);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.3, 3.4);
    ctx.lineTo(0, 1.6);
    ctx.lineTo(-3.3, 3.4);
    ctx.closePath();
    ctx.fillStyle = '#f4e6be';
    ctx.fill();
    ctx.restore();
  }

  private onClick(event: MouseEvent): void {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
    if (!button || button.disabled) return;
    event.stopPropagation();
    const id = button.dataset.id ?? '';
    switch (button.dataset.action) {
      case 'start': if (this.hasSave) this.openPanel('new-game'); else this.actions.start(); break;
      case 'confirm-start': this.closePanel(false); this.actions.start(); break;
      case 'continue': this.actions.continue(); break;
      case 'close': case 'resume': this.closePanel(); break;
      case 'inventory': case 'talents': case 'journal': case 'settings': case 'pause': this.togglePanel(button.dataset.action); break;
      case 'retry': this.closePanel(false); this.actions.retry(); break;
      case 'advance': this.closePanel(false); this.actions.advance(); break;
      case 'quit': this.closePanel(false); this.actions.quit(); break;
      case 'select-item': this.selectedItem = id; this.renderPanel(false); break;
      case 'select-equipped': this.selectedItem = id; this.inventoryFilter = 'all'; this.renderPanel(false); break;
      case 'filter': this.inventoryFilter = id; this.renderPanel(false); break;
      case 'equip': this.actions.equip(id); this.renderPanel(false); break;
      case 'salvage': this.actions.salvage(id); this.renderPanel(false); break;
      case 'refill': this.actions.refillFlasks(); this.renderPanel(false); break;
      case 'talent': this.actions.spendTalent(id); this.renderPanel(false); break;
      case 'chapter': this.selectedChapter = Number(id); this.renderPanel(false); break;
      case 'dismiss-hint': this.hintElapsed = 100; this.node('controls-hint').hidden = true; break;
    }
  }

  private onSettingInput(event: Event): void {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    if (!input.dataset.setting) return;
    const previous = JSON.stringify(this.settingsValue);
    switch (input.dataset.setting) {
      case 'volume': this.settingsValue.volume = Number(input.value) / 100; break;
      case 'quality': this.settingsValue.quality = input.value as Settings['quality']; break;
      case 'reducedMotion': this.settingsValue.reducedMotion = (input as HTMLInputElement).checked; break;
    }
    if (JSON.stringify(this.settingsValue) === previous) return;
    this.root.classList.toggle('ed-reduced-motion', this.settingsValue.reducedMotion);
    const volume = this.root.querySelector<HTMLElement>('[data-volume-value]');
    if (volume) volume.textContent = this.settingsValue.volume === 0 ? 'Muted' : `${Math.round(this.settingsValue.volume * 100)}%`;
    this.actions.settings(this.currentSettings);
  }

  private trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const holder = this.panel ? this.node('dialog') : !this.node('outcome').hidden ? this.node('outcome') : null;
    if (!holder) return;
    const focusable = [...holder.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, [tabindex="0"]')].filter((element) => !element.hidden);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !holder.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !holder.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  }

  private syncInputIsolation(): void {
    const modalOpen = this.panel !== null;
    const outcomeOpen = ['dead', 'chapter-complete', 'victory'].includes(this.state?.phase ?? '');
    this.node('menu').inert = modalOpen;
    this.node('hud').inert = modalOpen || outcomeOpen;
    this.node('outcome').inert = modalOpen;
  }

  private shell(): string {
    return `<div class="ed-vignette"></div><div class="ed-hurt" data-node="hurt"></div>
      <section class="ed-menu" data-node="menu" aria-label="Main menu"><header class="ed-menu-header"><div class="ed-studio-mark">${icon('sigil')}<span>AN ASHWARDEN CHRONICLE</span></div><span class="ed-build-label">FIRST PLAYABLE · 0.1</span></header><div class="ed-menu-content"><div class="ed-menu-eyebrow"><span></span>A CHRONICLE IN SEVEN CHAPTERS</div><h1><span>Endless</span><span>Dungeon</span></h1><div class="ed-title-rule"><i></i>${icon('spark')}<i></i></div><h2>The Hollow Crown</h2><p class="ed-menu-description">Beneath the cathedral, a kingdom still burns.<br>Carry its last fire into the dark.</p><div class="ed-menu-actions"><button class="ed-button ed-primary ed-begin" data-action="start"><span data-node="new-game-label">Begin the descent</span>${icon('arrow')}</button><button class="ed-button ed-continue" data-action="continue" data-node="continue" hidden>Continue your descent ${icon('ash')}</button><div class="ed-menu-secondary"><button class="ed-text-button" data-action="journal">${icon('book')}Chronicle</button><span></span><button class="ed-text-button" data-action="settings">${icon('settings')}Settings</button></div></div><div class="ed-menu-note">${icon('keyboard')}<span>KEYBOARD & MOUSE<span class="ed-note-dot">·</span>HEADPHONES RECOMMENDED</span></div></div><div class="ed-menu-location"><span class="ed-menu-location-number"><span data-node="menu-location-current">I</span> <i>/ VII</i></span><div><span data-node="menu-location-eyebrow">THE DESCENT BEGINS</span><strong data-node="menu-location-name">The Ashen Threshold</strong></div></div><footer class="ed-menu-footer"><span>SEVEN SEALS. ONE LAST FIRE.</span><span>AN ORIGINAL VOXEL ACTION RPG</span></footer></section>
      <section class="ed-hud" data-node="hud" aria-label="Game interface" hidden><div class="ed-hud-left"><div class="ed-character-badge">${icon('sigil')}<div><span>ASHWARDEN</span><strong>LEVEL <b data-node="level">01</b></strong></div><div class="ed-hud-tools"><button class="ed-icon-button" data-action="inventory" aria-label="Equipment (I)" title="Equipment · I">${icon('bag')}<kbd>I</kbd></button><button class="ed-icon-button" data-action="talents" aria-label="Talents (T)" title="Talents · T">${icon('sigil')}<kbd>T</kbd><span class="ed-button-badge" data-node="talent-count" hidden></span></button><button class="ed-icon-button" data-action="journal" aria-label="Chronicle (J)" title="Chronicle · J">${icon('book')}<kbd>J</kbd></button></div></div><div class="ed-location-heading"><span data-node="chapter-number">CHAPTER I</span><h2 data-node="chapter-name">The Ashen Threshold</h2><p data-node="chapter-subtitle"></p></div><div class="ed-objective" data-node="objective"><div class="ed-objective-mark" data-node="objective-icon">${icon('sigil')}</div><div><strong data-node="objective-title">Kindle the three ward-seals</strong><p data-node="objective-copy">Clear their guardians. Bind each seal with E.</p><span class="ed-objective-progress" data-node="objective-seals"><i></i><span data-node="seals">0 / 3</span> WARD-SEALS BOUND</span></div></div></div><div class="ed-hud-right"><div class="ed-map-frame"><span class="ed-map-north">N</span><canvas class="ed-map" data-node="map" width="260" height="260" aria-label="Map showing rooms, ward-seals, nearby enemies, and your position"></canvas><span class="ed-map-caption">${icon('compass')} THE DESCENT</span></div><button class="ed-pause-button" data-action="pause" aria-label="Pause (Escape)">${icon('pause')}<kbd>ESC</kbd></button></div><div class="ed-boss" data-node="boss" hidden><span data-node="boss-title"></span><h3 data-node="boss-name"></h3><div class="ed-boss-hp" data-node="boss-hp" role="meter"><i data-node="boss-fill"></i></div><b>${icon('spark')}</b></div><div class="ed-context-prompt" data-node="interaction" hidden><kbd>E</kbd><span data-node="interaction-text"></span></div><div class="ed-controls-hint" data-node="controls-hint"><button data-action="dismiss-hint" aria-label="Dismiss control hint">${icon('close')}</button><span><kbd>WASD</kbd> Move <i>·</i> <kbd>LMB</kbd> Cleave / move</span><span><kbd>RMB</kbd> Ember Lance <i>·</i> <kbd>SPACE</kbd> Dodge</span></div><div class="ed-action-bar"><div class="ed-orb ed-health" data-node="hp-orb" role="meter"><div class="ed-orb-frame"><div class="ed-orb-bowl"><div class="ed-orb-liquid" data-node="hp-fill"></div></div><div class="ed-orb-shine"></div><div class="ed-orb-values"><strong data-node="hp">100</strong><span data-node="hp-max">/ 100</span></div></div><span class="ed-orb-label">VITALITY</span></div><div class="ed-skills-wrap"><div class="ed-skill-row">${SKILLS.map((skill) => `<div class="ed-skill-slot" data-skill="${skill.id}" tabindex="0" role="img" aria-label="${escape(skill.name)}. ${escape(skill.key)}. ${escape(skill.description)}" title="${escape(skill.name)} · ${escape(skill.key)}\n${escape(skill.description)}${skill.cost ? `\n${skill.cost} ember` : ''}"><div class="ed-skill-cooldown"></div><div class="ed-skill-icon">${icon(skillIcons[skill.id]!)}</div><span class="ed-skill-seconds"></span><kbd>${escape(skill.key)}</kbd>${skill.id === 'potion' ? '<span class="ed-flask-count" data-node="flasks">3</span>' : ''}<span class="ed-skill-tooltip"><strong>${escape(skill.name)}</strong><span>${escape(skill.description)}</span>${skill.cost ? `<small>${skill.cost} EMBER · ${skill.cooldown}s COOLDOWN</small>` : ''}</span></div>`).join('')}</div><div class="ed-xp-track" data-node="xp-track" role="meter" aria-label="Experience"><span data-node="xp-fill"></span></div><span class="ed-skill-bar-caption">KEEP THE FIRE ALIVE</span></div><div class="ed-orb ed-mana" data-node="mana-orb" role="meter"><div class="ed-orb-frame"><div class="ed-orb-bowl"><div class="ed-orb-liquid" data-node="mana-fill"></div></div><div class="ed-orb-shine"></div><div class="ed-orb-values"><strong data-node="mana">100</strong><span data-node="mana-max">/ 100</span></div></div><span class="ed-orb-label">EMBER</span></div></div></section>
      <div class="ed-world-numbers" data-node="numbers" aria-hidden="true"></div><div class="ed-toasts" data-node="toasts" role="status" aria-live="polite" aria-atomic="false"></div><div class="ed-outcome" data-node="outcome" hidden></div><div class="ed-dialog-layer" data-node="dialog-layer" hidden><section class="ed-dialog" data-node="dialog" role="dialog" aria-modal="true" aria-labelledby="ed-dialog-title"></section></div>`;
  }
}
