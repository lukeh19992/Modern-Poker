/**
 * App state and the match driver. The engine is pure; this file decides WHEN
 * things happen: bot thinking time, pauses between streets, announcements,
 * effects, sounds, rewards and saving.
 */

import { create } from 'zustand';
import { sfx, setSoundEnabled } from '../audio/sfx';
import { BALANCE, type ChestId, type PowerUpId, type UltimateId } from '../config/balance';
import { decideBet, decidePower } from '../engine/bots';
import { cardLabel } from '../engine/cards';
import { BOT_ROSTER, POWER_INFO, ULT_INFO } from '../engine/content';
import { act, advance, createMatch, legalActions } from '../engine/game';
import { POWER_UP_IDS, ULTIMATE_IDS, usePower } from '../engine/powers';
import { newSeed, shuffleInPlace } from '../engine/rng';
import type { BetAction, GameEvent, MatchState, PlayerSetup, PowerUse } from '../engine/types';
import {
  applyChest,
  applyMatch,
  buyItem,
  defaultSave,
  migrate,
  ordinal,
  payForChest,
  rollChest,
  sanitizeLoadout,
  type ChestContents,
  type MatchReward,
  type MatchSummary,
  type SaveData,
  type ShopItem,
} from '../meta/progression';
import { CloudSave, clearLocal, loadLocal, saveLocal, type CloudStatus } from '../meta/save';
import { HUMAN, cardsText, fmt, nameOf, objectName, possessive, verb } from '../ui/text';

export type Screen = 'home' | 'loadout' | 'shop' | 'rules' | 'settings' | 'game' | 'results';

export type FxKind =
  | PowerUpId
  | UltimateId
  | 'blocked'
  | 'win'
  | 'bigWin';

export interface Fx {
  id: number;
  kind: FxKind;
  seat: number;
  target?: number;
  cards?: number[];
  at: number;
}

export interface Banner {
  id: number;
  kind: 'power' | 'info' | 'win' | 'lose' | 'bust' | 'lucky' | 'blocked';
  icon?: string;
  title: string;
  text?: string;
  color?: string;
}

export type ReactionKind = 'win' | 'lose' | 'hit' | 'allin' | 'cheer' | 'blocked';
export interface Reaction {
  kind: ReactionKind;
  at: number;
}

export interface LogLine {
  id: number;
  text: string;
  tone?: 'power' | 'win' | 'info' | 'street';
}

interface Store {
  screen: Screen;
  save: SaveData;
  cloud: CloudStatus;
  match: MatchState | null;
  matchLive: boolean;
  banners: Banner[];
  fx: Fx[];
  reactions: Record<number, Reaction>;
  log: LogLine[];
  thinking: number;
  reward: MatchReward | null;
  rewardChestOpened: boolean;
  chest: ChestContents | null;
  toast: { id: number; text: string } | null;
  confirmLeave: boolean;
  confirmReset: boolean;
  tutorialOpen: boolean;

  go(screen: Screen): void;
  updateSave(fn: (s: SaveData) => SaveData): void;
  startMatch(): void;
  humanAct(a: BetAction): void;
  humanPower(use: PowerUse): void;
  askLeave(open: boolean): void;
  leaveMatch(): void;
  showToast(text: string): void;
  openRewardChest(): void;
  buyChest(kind: 'silver' | 'gold' | 'magic'): void;
  buy(item: ShopItem): void;
  closeChest(): void;
  setTutorial(open: boolean): void;
  markHint(id: string): boolean;
  resetProgress(confirmed: boolean): void;
  dismissBanner(id: number): void;
  /** Speed through the rest of a hand you've folded. */
  skipHand(): void;
  skipping: number;
}

// ---------------------------------------------------------------------------
// Timers: every scheduled step belongs to a "generation"; starting or leaving a
// match bumps the generation so stale timers do nothing.
// ---------------------------------------------------------------------------

let gen = 0;
const timers = new Set<ReturnType<typeof setTimeout>>();
let uid = 1;
const nextId = () => uid++;

function speed(): number {
  const st = useGame.getState();
  if (st.match && st.skipping === st.match.handNo) return 0.12;
  return st.save.settings.fast ? 0.55 : 1;
}


function stopTimers(): void {
  gen++;
  for (const t of timers) clearTimeout(t);
  timers.clear();
  pendingStep = null;
}

/**
 * The match driver keeps exactly ONE pending step (bot turn, deal, showdown,
 * next hand). Scheduling a new step replaces the old one, so a fast click can
 * never leave two steps racing each other.
 */
let pendingStep: ReturnType<typeof setTimeout> | null = null;

function schedule(fn: () => void, ms: number): void {
  cancelStep();
  const g = gen;
  const t = setTimeout(() => {
    timers.delete(t);
    if (pendingStep === t) pendingStep = null;
    if (g === gen) fn();
  }, ms * speed());
  pendingStep = t;
  timers.add(t);
}

function cancelStep(): void {
  if (pendingStep) {
    clearTimeout(pendingStep);
    timers.delete(pendingStep);
    pendingStep = null;
  }
}

const cloud = new CloudSave();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingRemote: SaveData | null = null;

function persist(save: SaveData): void {
  saveLocal(save);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => cloud.write(save), 400);
}

function initialSave(): SaveData {
  const s = loadLocal() ?? defaultSave();
  setSoundEnabled(s.settings.sound);
  return s;
}

export const useGame = create<Store>((set, get) => ({
  screen: 'home',
  save: initialSave(),
  cloud: 'off',
  match: null,
  matchLive: false,
  banners: [],
  fx: [],
  reactions: {},
  log: [],
  thinking: -1,
  reward: null,
  rewardChestOpened: false,
  chest: null,
  toast: null,
  confirmLeave: false,
  confirmReset: false,
  tutorialOpen: false,
  skipping: 0,

  go(screen) {
    set({ screen });
  },

  updateSave(fn) {
    const next = { ...fn(structuredClone(get().save)), savedAt: Date.now() };
    next.loadout = sanitizeLoadout(next.loadout, next);
    setSoundEnabled(next.settings.sound);
    set({ save: next });
    persist(next);
  },

  startMatch() {
    stopTimers();
    const save = get().save;
    const m = createMatch(buildSetups(save), {
      seed: newSeed(),
      speed: save.table.speed,
      botLevel: save.table.bots,
    });
    set({
      match: m,
      matchLive: true,
      screen: 'game',
      banners: [],
      fx: [],
      reactions: {},
      log: [],
      thinking: -1,
      reward: null,
      rewardChestOpened: false,
      confirmLeave: false,
    });
    processEvents(m);
    schedule(pump, 900);
  },

  humanAct(a) {
    const m = get().match;
    if (!m || !get().matchLive || m.phase !== 'betting' || m.toAct !== HUMAN) return;
    try {
      apply(act(m, HUMAN, a));
      pump();
    } catch (e) {
      sfx.error();
      get().showToast((e as Error).message);
    }
  },

  humanPower(use) {
    const m = get().match;
    if (!m || !get().matchLive) return;
    try {
      apply(usePower(m, HUMAN, use));
    } catch (e) {
      sfx.error();
      get().showToast((e as Error).message);
    }
  },

  askLeave(open) {
    set({ confirmLeave: open });
  },

  leaveMatch() {
    const m = get().match;
    set({ confirmLeave: false });
    if (!m || !get().matchLive) {
      stopTimers();
      set({ match: null, matchLive: false, screen: 'home' });
      return;
    }
    const me = m.players[HUMAN];
    const remaining = m.players.filter((p) => !p.out).length;
    finishMatch(m, { forfeited: true, place: me.place || remaining });
  },

  showToast(text) {
    const id = nextId();
    set({ toast: { id, text } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2600);
  },

  openRewardChest() {
    const { reward, rewardChestOpened } = get();
    if (!reward?.chest || rewardChestOpened) return;
    openChest(reward.chest);
    set({ rewardChestOpened: true });
  },

  buyChest(kind) {
    try {
      const paid = payForChest(get().save, kind);
      get().updateSave(() => paid);
      openChest(kind);
    } catch (e) {
      sfx.error();
      get().showToast((e as Error).message);
    }
  },

  buy(item) {
    try {
      const next = buyItem(get().save, item);
      get().updateSave(() => next);
      sfx.coin();
    } catch (e) {
      sfx.error();
      get().showToast((e as Error).message);
    }
  },

  closeChest() {
    set({ chest: null });
  },

  setTutorial(open) {
    set({ tutorialOpen: open });
    if (!open && !get().save.flags.tutorialDone) {
      get().updateSave((s) => ({ ...s, flags: { ...s.flags, tutorialDone: true } }));
    }
  },

  /** Returns true the first time a hint id is seen. */
  markHint(id) {
    if (get().save.flags.seenHints.includes(id)) return false;
    get().updateSave((s) => ({ ...s, flags: { ...s.flags, seenHints: [...s.flags.seenHints, id] } }));
    return true;
  },

  resetProgress(confirmed) {
    if (!confirmed) {
      set({ confirmReset: true });
      return;
    }
    stopTimers();
    clearLocal();
    const fresh = { ...defaultSave(), savedAt: Date.now(), flags: { ...defaultSave().flags, tutorialDone: true } };
    set({ save: fresh, confirmReset: false, match: null, matchLive: false, screen: 'home' });
    persist(fresh);
  },

  dismissBanner(id) {
    set({ banners: get().banners.filter((b) => b.id !== id) });
  },

  skipHand() {
    const m = get().match;
    if (m) set({ skipping: m.handNo });
  },
}));

// ---------------------------------------------------------------------------
// Match setup
// ---------------------------------------------------------------------------

function buildSetups(save: SaveData): PlayerSetup[] {
  const human: PlayerSetup = {
    name: save.name || 'You',
    human: true,
    character: save.loadout.character,
    pet: save.loadout.pet,
    powerUps: save.loadout.powerUps,
    ultimate: save.loadout.ultimate,
  };
  // Bots use what the player has unlocked, plus one level ahead, so new things appear gradually.
  const lvl = save.level + 1;
  const powers = POWER_UP_IDS.filter((id) => BALANCE.unlockLevels.powerUps[id] <= lvl);
  const ults = ULTIMATE_IDS.filter((id) => BALANCE.unlockLevels.ultimates[id] <= lvl);
  const roster = shuffleInPlace(
    BOT_ROSTER.filter((b) => b.character !== save.loadout.character),
    Math.random,
  );
  const bots: PlayerSetup[] = roster.slice(0, save.table.size - 1).map((b) => ({
    name: b.name,
    human: false,
    character: b.character,
    pet: b.pet,
    powerUps: shuffleInPlace(powers.slice(), Math.random).slice(0, BALANCE.loadoutSize),
    ultimate: ults[Math.floor(Math.random() * ults.length)] ?? null,
    persona: b.persona,
  }));
  return [human, ...bots];
}

// ---------------------------------------------------------------------------
// The driver
// ---------------------------------------------------------------------------

const get = () => useGame.getState();
const set = (partial: Partial<Store>) => useGame.setState(partial);

function apply(next: MatchState): void {
  set({ match: next });
  processEvents(next);
}

function pump(): void {
  const m = get().match;
  if (!m || !get().matchLive) return;
  const T = BALANCE.timing;
  switch (m.phase) {
    case 'betting':
      if (m.toAct === HUMAN) {
        cancelStep();
        set({ thinking: -1 });
        sfx.yourTurn();
        if (get().markHint('first-turn')) get().showToast('Your turn: check, call, raise or fold. Power-ups go first.');
      } else botTurn(m.toAct);
      break;
    case 'streetDone':
      schedule(() => advanceFrom('streetDone'), m.runout ? T.allInRunout : T.afterStreet);
      break;
    case 'showdown':
      schedule(() => advanceFrom('showdown'), T.showdownReveal);
      break;
    case 'handDone':
      schedule(endOfHand, T.handResult);
      break;
    case 'matchOver':
      finishMatch(m, { forfeited: false });
      break;
  }
}

/** Advance only if the match is still in the phase this step was scheduled for. */
function advanceFrom(expected: MatchState['phase']): void {
  const m = get().match;
  if (!m) return;
  if (m.phase === expected) apply(advance(m));
  pump();
}

function endOfHand(): void {
  const m = get().match;
  if (!m) return;
  if (m.phase !== 'handDone') {
    pump();
    return;
  }
  const next = advance(m);
  apply(next);
  const me = next.players[HUMAN];
  if (me.out || next.phase === 'matchOver') {
    set({ thinking: -1 });
    schedule(() => finishMatch(next, { forfeited: false }), 1600);
    return;
  }
  schedule(pump, 700);
}

function botTurn(seat: number): void {
  set({ thinking: seat });
  const [lo, hi] = BALANCE.bots.thinkMs;
  schedule(() => {
    const m = get().match;
    if (!m || m.phase !== 'betting' || m.toAct !== seat) {
      pump();
      return;
    }
    const ctx = { rand: Math.random, level: m.options.botLevel };
    let power: PowerUse | null = null;
    try {
      power = decidePower(m, seat, ctx);
    } catch {
      power = null;
    }
    if (power) {
      try {
        apply(usePower(m, seat, power));
      } catch {
        power = null;
      }
    }
    const bet = () => {
      const cur = get().match;
      if (!cur || cur.phase !== 'betting' || cur.toAct !== seat) {
        pump();
        return;
      }
      let next: MatchState;
      try {
        next = act(cur, seat, decideBet(cur, seat, ctx));
      } catch {
        const l = legalActions(cur, seat);
        next = act(cur, seat, l.canCheck ? { kind: 'check' } : { kind: 'fold' });
      }
      set({ thinking: -1 });
      apply(next);
      pump();
    };
    if (power) schedule(bet, BALANCE.timing.afterPower);
    else bet();
  }, lo + Math.random() * (hi - lo));
}

function finishMatch(m: MatchState, opts: { forfeited: boolean; place?: number }): void {
  stopTimers();
  const me = m.players[HUMAN];
  const summary: MatchSummary = {
    place: opts.place ?? (me.place || 1),
    tableSize: m.players.length,
    handsPlayed: me.stats.handsPlayed,
    potsWon: me.stats.potsWon,
    biggestPot: me.stats.biggestPot,
    bestHand: me.stats.bestHand,
    luckyXp: me.stats.luckyXp,
    powerUpsUsed: me.stats.powerUpsUsed + me.stats.ultimatesUsed,
    forfeited: opts.forfeited,
  };
  const base = pendingRemote && pendingRemote.savedAt > get().save.savedAt ? pendingRemote : get().save;
  pendingRemote = null;
  const { save, reward } = applyMatch(base, summary);
  get().updateSave(() => save);
  set({ reward, rewardChestOpened: false, matchLive: false, thinking: -1, screen: 'results' });
  if (summary.place === 1 && !summary.forfeited) sfx.win();
  if (reward.levelUps.length) setTimeout(() => sfx.levelUp(), 900);
}

function openChest(chest: ChestId): void {
  const contents = rollChest(get().save, chest);
  get().updateSave((s) => applyChest(s, contents));
  set({ chest: contents });
  sfx.chest();
}

// ---------------------------------------------------------------------------
// Turning engine events into announcements, effects, sounds and the log
// ---------------------------------------------------------------------------

function pushBanner(b: Omit<Banner, 'id'>): void {
  const banner = { ...b, id: nextId() };
  set({ banners: [...get().banners.slice(-2), banner] });
  setTimeout(() => get().dismissBanner(banner.id), b.kind === 'win' || b.kind === 'lose' ? 2600 : 2300);
}

function pushFx(f: Omit<Fx, 'id' | 'at'>): void {
  const now = performance.now();
  set({ fx: [...get().fx.filter((x) => now - x.at < 5000), { ...f, id: nextId(), at: now }] });
}

function react(seat: number, kind: ReactionKind): void {
  set({ reactions: { ...get().reactions, [seat]: { kind, at: performance.now() } } });
}

function log(text: string, tone?: LogLine['tone']): void {
  set({ log: [...get().log.slice(-60), { id: nextId(), text, tone }] });
}

function processEvents(m: MatchState): void {
  for (const e of m.events) handleEvent(m, e);
}

function handleEvent(m: MatchState, e: GameEvent): void {
  const n = (seat: number) => nameOf(m, seat);
  switch (e.t) {
    case 'hand':
      log(`Hand ${e.hand} · blinds ${fmt(e.sb)}/${fmt(e.bb)}`, 'info');
      for (let i = 0; i < 4; i++) setTimeout(() => sfx.deal(), i * 90);
      set({ reactions: {} });
      break;
    case 'blindsUp':
      pushBanner({ kind: 'info', icon: 'chips', title: 'Blinds up!', text: `Now ${fmt(e.sb)} / ${fmt(e.bb)}` });
      log(`Blinds go up to ${fmt(e.sb)}/${fmt(e.bb)}`, 'info');
      break;
    case 'act': {
      const who = n(e.seat);
      if (e.kind === 'fold') {
        log(`${who} ${verb(e.seat, 'fold')}`);
        sfx.fold();
      } else if (e.kind === 'check') {
        log(`${who} ${verb(e.seat, 'check')}`);
        sfx.check();
      } else if (e.kind === 'call') {
        log(`${who} ${verb(e.seat, 'call')} ${fmt(e.amount)}`);
        sfx.chips();
      } else if (e.kind === 'bet') {
        log(`${who} ${verb(e.seat, 'bet')} ${fmt(e.to)}`);
        sfx.chips();
      } else if (e.kind === 'raise') {
        log(`${who} ${verb(e.seat, 'raise')} to ${fmt(e.to)}`);
        sfx.chips();
      } else {
        log(`${who} ${verb(e.seat, 'go', 'goes')} all-in for ${fmt(e.to)}`);
        sfx.allIn();
        react(e.seat, 'allin');
      }
      break;
    }
    case 'street':
      log(`${e.street[0].toUpperCase()}${e.street.slice(1)}: ${e.cards.map(cardLabel).join(', ')}`, 'street');
      e.cards.forEach((_, i) => setTimeout(() => sfx.deal(), i * 110));
      break;
    case 'power':
      handlePower(m, e);
      break;
    case 'energy':
      if (e.seat === HUMAN) log(`Phoenix gives you ${e.amount} energy back`, 'power');
      break;
    case 'return':
      log(`${n(e.seat)} ${verb(e.seat, 'take')} back ${fmt(e.amount)} uncalled`);
      break;
    case 'win': {
      const humanWon = e.seats.includes(HUMAN);
      const names = e.seats.map(n).join(' and ');
      const split = e.seats.length > 1;
      const how = e.uncontested ? '' : e.hand ? ` with ${e.hand}` : '';
      const potName = e.potIndex === 0 ? 'the pot' : `side pot ${e.potIndex}`;
      log(`${names} ${split ? 'split' : verb(e.seats[0], 'win')} ${potName} (${fmt(e.amount)})${how}`, 'win');
      if (e.potIndex === 0) {
        const big = e.amount >= m.bb * 20;
        if (humanWon) {
          pushBanner({ kind: 'win', icon: 'trophy', title: split ? `Split pot!` : `You win ${fmt(e.amount)}!`, text: e.hand });
          sfx.win();
        } else {
          pushBanner({ kind: 'lose', icon: 'trophy', title: `${names} ${split ? 'split' : 'wins'} ${fmt(e.amount)}`, text: e.hand });
          if (m.players[HUMAN] && !m.players[HUMAN].folded && !m.players[HUMAN].out) sfx.lose();
        }
        for (const s of e.seats) {
          react(s, 'win');
          pushFx({ kind: big ? 'bigWin' : 'win', seat: s });
        }
        for (const p of m.players) {
          if (!p.out && !p.folded && !e.seats.includes(p.seat)) react(p.seat, 'lose');
        }
      }
      break;
    }
    case 'lucky':
      if (e.seat === HUMAN) pushBanner({ kind: 'lucky', icon: 'luckyStreak', title: 'Lucky Streak!', text: `+${e.xp} bonus XP` });
      log(`${n(e.seat)} ${verb(e.seat, 'cash', 'cashes')} in a Lucky Streak (+${e.xp} XP)`, 'power');
      break;
    case 'bust':
      pushBanner({
        kind: 'bust',
        icon: 'skull',
        title: e.seat === HUMAN ? 'You’re out!' : `${n(e.seat)} is out`,
        text: `Finished ${ordinal(e.place)}`,
      });
      log(`${n(e.seat)} ${e.seat === HUMAN ? 'are' : 'is'} out in ${ordinal(e.place)} place`, 'info');
      react(e.seat, 'lose');
      break;
    case 'matchOver':
      break;
    default:
      break;
  }
}

function handlePower(m: MatchState, e: Extract<GameEvent, { t: 'power' }>): void {
  const info = e.ult ? ULT_INFO[e.id as UltimateId] : POWER_INFO[e.id as PowerUpId];
  const who = nameOf(m, e.seat);
  const target = e.target;
  const tName = target !== undefined ? objectName(m, target) : '';
  const tPoss = target !== undefined ? possessive(m, target) : '';
  const iSee = e.secret?.seats.includes(HUMAN) ?? false;
  let text = '';
  switch (e.id) {
    case 'fire':
      text = `${who} ${verb(e.seat, 'burn')} the river!`;
      break;
    case 'earthquake':
      text = `${who} ${verb(e.seat, 'shake')} up the flop!`;
      break;
    case 'tide':
      text = `${who} ${verb(e.seat, 'peek')} at one of ${tPoss} cards`;
      break;
    case 'xray':
      text = `${who} ${verb(e.seat, 'X-ray')} ${tPoss} hand`;
      break;
    case 'gust':
      text = `${who} ${verb(e.seat, 'swap')} a card`;
      break;
    case 'shield':
      text = `${who} ${verb(e.seat, 'raise')} a Shield`;
      break;
    case 'swapHands':
      text = `${who} ${verb(e.seat, 'swap')} hands with ${tName}!`;
      break;
    case 'mulliganCurse':
      text = `${who} ${verb(e.seat, 'curse')} ${tName} with a new hand`;
      break;
    case 'luckyStreak':
      text = `${who} ${e.seat === HUMAN ? 'are' : 'is'} on a Lucky Streak`;
      break;
  }
  if (e.blocked) {
    text += ` … but ${e.blocked === 'shield' ? 'a Shield' : 'Bulldog'} blocked it!`;
  }
  pushBanner({ kind: e.blocked ? 'blocked' : 'power', icon: e.id, title: info.name, text, color: info.color });
  log(text, 'power');

  // Private details for the human.
  if (iSee && e.secret && !e.blocked) {
    if (e.id === 'tide' || e.id === 'xray') {
      const msg = `You saw ${cardsText(e.secret.cards)}`;
      log(msg, 'power');
      get().showToast(msg);
    } else if (e.id === 'gust' && e.seat === HUMAN) {
      const msg = `Out: ${cardsText(e.secret.replaced ?? [])}. In: ${cardsText(e.secret.cards)}`;
      log(msg, 'power');
      get().showToast(msg);
    } else if (e.id === 'swapHands') {
      const mine = m.players[HUMAN].hole;
      get().showToast(`You now hold ${cardsText(mine)}`);
    } else if (e.id === 'mulliganCurse' && target === HUMAN) {
      get().showToast(`Your new hand: ${cardsText(m.players[HUMAN].hole)}`);
    }
  }
  if (target === HUMAN && e.id !== 'swapHands' && get().markHint('loadouts-public')) {
    setTimeout(() => get().showToast('Tip: tap any player to see their power-ups and energy.'), 2700);
  }

  sfx.power(e.blocked ? 'blocked' : e.id);
  pushFx({ kind: e.blocked ? 'blocked' : (e.id as FxKind), seat: e.seat, target, cards: e.board?.removed });
  if (target !== undefined) react(target, e.blocked ? 'blocked' : 'hit');
  react(e.seat, 'cheer');
}

// ---------------------------------------------------------------------------
// Cloud save (artifact per-person storage) once the page is running.
// ---------------------------------------------------------------------------

export function connectCloud(): void {
  cloud
    .connect(
      (remote) => {
        const local = get().save;
        if (remote.savedAt > local.savedAt) {
          if (get().matchLive) pendingRemote = remote;
          else {
            const s = migrate(remote);
            setSoundEnabled(s.settings.sound);
            set({ save: s });
            saveLocal(s);
          }
        } else if (local.savedAt > remote.savedAt) {
          cloud.write(local);
        }
      },
      (status) => set({ cloud: status }),
    )
    .catch(() => set({ cloud: 'error' }));
}

/** Test hook: lets automated checks drive the game without clicking. */
export const debug = { get, set, pump, stopTimers };
