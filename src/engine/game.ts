/**
 * The Hold'em engine. Pure functions: every exported function takes a match
 * state and returns a NEW state (the input is never changed). No DOM, no
 * timers, no React, so the same code can run on a server later and is easy to test.
 *
 * Flow:
 *   createMatch() -> first hand dealt, phase 'betting'
 *   act(seat, action) while phase === 'betting'
 *   advance() moves through 'streetDone' -> next street / 'showdown' -> 'handDone' -> next hand
 */

import { BALANCE, blindsForHand } from '../config/balance';
import { fullDeck } from './cards';
import { evaluateHand } from './evaluator';
import { buildPots, splitPot } from './pots';
import { nextRandom, shuffleInPlace } from './rng';
import type {
  ActKind,
  BetAction,
  GameEvent,
  HandResult,
  Legal,
  MatchOptions,
  MatchState,
  Player,
  PlayerSetup,
  PotResult,
} from './types';

type NewEvent = GameEvent extends infer E ? (E extends unknown ? Omit<E, 'seq'> : never) : never;

export function clone<T>(x: T): T {
  return structuredClone(x);
}

export function emit(s: MatchState, ev: NewEvent): void {
  s.events.push({ ...ev, seq: ++s.seq } as GameEvent);
}

export const isLive = (p: Player): boolean => !p.out && !p.folded;
export const canActNow = (p: Player): boolean => !p.out && !p.folded && !p.allIn;

export function nextSeat(s: MatchState, from: number, pred: (p: Player) => boolean): number {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const p = s.players[(((from + i) % n) + n) % n];
    if (pred(p)) return p.seat;
  }
  return -1;
}

export function potTotal(s: MatchState): number {
  let t = 0;
  for (const p of s.players) t += p.total;
  return t;
}

/** Chips already collected into the pot from previous streets (excludes current street bets). */
export function collectedPot(s: MatchState): number {
  let t = 0;
  for (const p of s.players) t += p.total - p.bet;
  return t;
}

export function rand(s: MatchState): number {
  return nextRandom(s);
}

// ---------------------------------------------------------------------------
// Match setup
// ---------------------------------------------------------------------------

export function createMatch(setups: PlayerSetup[], options: MatchOptions): MatchState {
  const { minPlayers, maxPlayers, startingStack } = BALANCE.table;
  if (setups.length < minPlayers || setups.length > maxPlayers) {
    throw new Error(`A table needs ${minPlayers} to ${maxPlayers} players`);
  }
  const s: MatchState = {
    v: 1,
    rng: options.seed | 0 || 1,
    options,
    handNo: 0,
    level: 0,
    sb: 0,
    bb: 0,
    players: setups.map((ps, seat) => ({
      ...ps,
      powerUps: ps.powerUps.slice(0, BALANCE.loadoutSize),
      seat,
      stack: startingStack,
      hole: [],
      folded: false,
      allIn: false,
      out: false,
      bet: 0,
      total: 0,
      acted: false,
      actedAt: -1,
      energy: BALANCE.energy.start,
      usedPowerThisStreet: false,
      shield: ps.pet === 'turtle' && BALANCE.pets.turtleStartsShielded,
      bulldogBlocks: ps.pet === 'bulldog' ? BALANCE.pets.bulldogBlocksPerMatch : 0,
      ultReadyHand: BALANCE.ultimateFirstHand,
      luckyStreak: false,
      knows: {},
      revealed: false,
      startStack: startingStack,
      place: 0,
      lastAct: null,
      stats: {
        handsPlayed: 0,
        potsWon: 0,
        chipsWon: 0,
        biggestPot: 0,
        powerUpsUsed: 0,
        ultimatesUsed: 0,
        luckyXp: 0,
        bestHand: -1,
      },
    })),
    dealer: 0,
    sbSeat: -1,
    bbSeat: -1,
    street: 'preflop',
    phase: 'handDone',
    deck: [],
    board: [],
    burned: [],
    currentBet: 0,
    minRaise: 0,
    toAct: -1,
    lastAggressor: -1,
    runout: false,
    events: [],
    seq: 0,
    result: null,
  };
  s.dealer = Math.floor(nextRandom(s) * setups.length);
  startHand(s);
  return s;
}

function startHand(s: MatchState): void {
  s.handNo++;
  s.result = null;
  s.board = [];
  s.burned = [];
  s.runout = false;
  const prevLevel = s.level;
  const { level, sb, bb } = blindsForHand(s.handNo, s.options.speed);
  s.level = level;
  s.sb = sb;
  s.bb = bb;

  for (const p of s.players) {
    p.hole = [];
    p.folded = p.out;
    p.allIn = false;
    p.bet = 0;
    p.total = 0;
    p.acted = false;
    p.actedAt = -1;
    p.usedPowerThisStreet = false;
    p.knows = {};
    p.revealed = false;
    p.lastAct = null;
    p.startStack = p.stack;
    if (!p.out) {
      p.energy = Math.min(BALANCE.energy.max, p.energy + BALANCE.energy.perHand);
      p.stats.handsPlayed++;
    }
  }

  const seated = s.players.filter((p) => !p.out);
  if (s.handNo > 1 || s.players[s.dealer].out) s.dealer = nextSeat(s, s.dealer, (p) => !p.out);
  const headsUp = seated.length === 2;
  s.sbSeat = headsUp ? s.dealer : nextSeat(s, s.dealer, (p) => !p.out);
  s.bbSeat = nextSeat(s, s.sbSeat, (p) => !p.out);

  emit(s, { t: 'hand', hand: s.handNo, dealer: s.dealer, sbSeat: s.sbSeat, bbSeat: s.bbSeat, sb, bb, level });
  if (s.handNo > 1 && level !== prevLevel) emit(s, { t: 'blindsUp', level, sb, bb });

  s.deck = shuffleInPlace(fullDeck(), () => nextRandom(s));

  postBlind(s, s.sbSeat, sb, 'sb');
  postBlind(s, s.bbSeat, bb, 'bb');

  for (let round = 0; round < 2; round++) {
    let seat = s.dealer;
    for (let i = 0; i < seated.length; i++) {
      seat = nextSeat(s, seat, (p) => !p.out);
      s.players[seat].hole.push(s.deck.pop()!);
    }
  }

  s.street = 'preflop';
  s.currentBet = bb;
  s.minRaise = bb;
  s.lastAggressor = -1;
  s.phase = 'betting';
  s.toAct = nextSeat(s, s.bbSeat, canActNow);
  if (s.toAct === -1 || bettingDone(s)) {
    s.phase = 'streetDone';
    s.toAct = -1;
  }
}

function postBlind(s: MatchState, seat: number, amount: number, blind: 'sb' | 'bb'): void {
  const p = s.players[seat];
  const amt = Math.min(amount, p.stack);
  put(p, amt);
  emit(s, { t: 'post', seat, amount: amt, blind });
}

function put(p: Player, amount: number): void {
  const amt = Math.max(0, Math.min(amount, p.stack));
  p.stack -= amt;
  p.bet += amt;
  p.total += amt;
  if (p.stack === 0) p.allIn = true;
}

// ---------------------------------------------------------------------------
// Betting
// ---------------------------------------------------------------------------

const NO_ACTIONS: Legal = {
  canFold: false,
  canCheck: false,
  canCall: false,
  callAmount: 0,
  canRaise: false,
  minTo: 0,
  maxTo: 0,
  isOpen: false,
};

export function legalActions(s: MatchState, seat: number): Legal {
  const p = s.players[seat];
  if (!p || s.phase !== 'betting' || s.toAct !== seat || !canActNow(p)) return NO_ACTIONS;
  const toCall = Math.max(0, Math.min(s.currentBet - p.bet, p.stack));
  const maxTo = p.bet + p.stack;
  const othersCanRespond = s.players.some((o) => o.seat !== seat && canActNow(o));
  // A player who already acted may only re-raise if the bet has gone up by at least a full raise since then.
  const reopened = p.actedAt < 0 || s.currentBet - p.actedAt >= s.minRaise;
  const canRaise = othersCanRespond && reopened && maxTo > s.currentBet;
  const fullMin = s.currentBet + s.minRaise;
  return {
    canFold: toCall > 0,
    canCheck: toCall === 0,
    canCall: toCall > 0,
    callAmount: toCall,
    canRaise,
    minTo: canRaise ? Math.min(fullMin, maxTo) : 0,
    maxTo: canRaise ? maxTo : 0,
    isOpen: s.currentBet === 0,
  };
}

export function act(state: MatchState, seat: number, action: BetAction): MatchState {
  const s = clone(state);
  s.events = [];
  if (s.phase !== 'betting' || s.toAct !== seat) throw new Error('It is not this seat’s turn');
  const p = s.players[seat];
  const legal = legalActions(s, seat);

  switch (action.kind) {
    case 'fold': {
      p.folded = true;
      p.acted = true;
      p.lastAct = { kind: 'fold', amount: 0 };
      emit(s, { t: 'act', seat, kind: 'fold', amount: 0, to: p.bet });
      if (s.street === 'preflop' && p.pet === 'phoenix') {
        const before = p.energy;
        p.energy = Math.min(BALANCE.energy.max, p.energy + BALANCE.pets.phoenixPreflopFoldEnergy);
        if (p.energy > before) emit(s, { t: 'energy', seat, amount: p.energy - before, reason: 'phoenix' });
      }
      break;
    }
    case 'check': {
      if (!legal.canCheck) throw new Error('Cannot check facing a bet');
      p.acted = true;
      p.actedAt = s.currentBet;
      p.lastAct = { kind: 'check', amount: 0 };
      emit(s, { t: 'act', seat, kind: 'check', amount: 0, to: p.bet });
      break;
    }
    case 'call': {
      if (!legal.canCall) throw new Error('Nothing to call');
      doCall(s, p, legal.callAmount);
      break;
    }
    case 'allin': {
      const to = p.bet + p.stack;
      if (to <= s.currentBet || !legal.canRaise) {
        if (!legal.canCall && !legal.canRaise) throw new Error('Cannot go all-in now');
        if (legal.canCall) doCall(s, p, legal.callAmount);
        else doRaise(s, p, to);
      } else doRaise(s, p, to);
      break;
    }
    case 'raise': {
      const to = Math.floor(action.to);
      if (!legal.canRaise) throw new Error('Raising is not allowed now');
      const okAmount = to === legal.maxTo || (to >= legal.minTo && to <= legal.maxTo);
      if (!okAmount || to <= s.currentBet) throw new Error(`Raise must be between ${legal.minTo} and ${legal.maxTo}`);
      doRaise(s, p, to);
      break;
    }
    default:
      throw new Error('Unknown action');
  }

  afterAction(s, seat);
  return s;
}

function doCall(s: MatchState, p: Player, amount: number): void {
  put(p, amount);
  p.acted = true;
  p.actedAt = s.currentBet;
  const kind: ActKind = p.allIn ? 'allin' : 'call';
  p.lastAct = { kind, amount: p.bet };
  emit(s, { t: 'act', seat: p.seat, kind, amount, to: p.bet });
}

function doRaise(s: MatchState, p: Player, to: number): void {
  const prev = s.currentBet;
  const added = to - p.bet;
  put(p, added);
  const increment = to - prev;
  if (increment >= s.minRaise) s.minRaise = increment;
  s.currentBet = Math.max(s.currentBet, to);
  s.lastAggressor = p.seat;
  for (const o of s.players) if (o.seat !== p.seat && canActNow(o)) o.acted = false;
  p.acted = true;
  p.actedAt = s.currentBet;
  const kind: ActKind = p.allIn ? 'allin' : prev === 0 ? 'bet' : 'raise';
  p.lastAct = { kind, amount: p.bet };
  emit(s, { t: 'act', seat: p.seat, kind, amount: added, to: p.bet });
}

export function bettingDone(s: MatchState): boolean {
  const live = s.players.filter(isLive);
  if (live.length <= 1) return true;
  const actors = live.filter((p) => !p.allIn);
  if (actors.length === 0) return true;
  if (actors.length === 1) {
    const p = actors[0];
    let maxOther = 0;
    for (const o of live) if (o !== p && o.bet > maxOther) maxOther = o.bet;
    return p.bet >= maxOther;
  }
  return actors.every((p) => p.acted && p.bet === s.currentBet);
}

function afterAction(s: MatchState, seat: number): void {
  const live = s.players.filter(isLive);
  if (live.length === 1) {
    finishUncontested(s, live[0]);
    return;
  }
  if (bettingDone(s)) {
    s.phase = 'streetDone';
    s.toAct = -1;
    return;
  }
  s.toAct = nextSeat(s, seat, (p) => canActNow(p) && (!p.acted || p.bet < s.currentBet));
  if (s.toAct === -1) s.phase = 'streetDone';
}

/** Give back the part of the biggest bet nobody matched. */
function returnUncalled(s: MatchState): void {
  let top: Player | null = null;
  let topAmt = -1;
  let second = 0;
  for (const p of s.players) {
    if (p.out) continue;
    if (p.total > topAmt) {
      second = Math.max(second, topAmt);
      top = p;
      topAmt = p.total;
    } else if (p.total > second) second = p.total;
  }
  if (top && topAmt > second) {
    const r = topAmt - second;
    top.total -= r;
    top.stack += r;
    top.bet = Math.max(0, top.bet - r);
    top.allIn = top.stack === 0;
    emit(s, { t: 'return', seat: top.seat, amount: r });
  }
}

/** Once the pot is paid out, nobody has chips in front of them any more. */
function clearBets(s: MatchState): void {
  for (const p of s.players) {
    p.bet = 0;
    p.total = 0;
  }
}

function payLucky(s: MatchState, p: Player, result: HandResult): void {
  if (!p.luckyStreak) return;
  p.luckyStreak = false;
  p.stats.luckyXp += BALANCE.luckyStreakBonusXp;
  result.luckyPaid.push(p.seat);
  emit(s, { t: 'lucky', seat: p.seat, xp: BALANCE.luckyStreakBonusXp });
}

function finishUncontested(s: MatchState, winner: Player): void {
  returnUncalled(s);
  const amount = potTotal(s);
  winner.stack += amount;
  clearBets(s);
  winner.stats.potsWon++;
  winner.stats.chipsWon += amount;
  winner.stats.biggestPot = Math.max(winner.stats.biggestPot, amount);
  const result: HandResult = {
    uncontested: true,
    pots: [{ amount, eligible: [winner.seat], winners: [winner.seat] }],
    won: { [winner.seat]: amount },
    hands: {},
    potTotal: amount,
    luckyPaid: [],
  };
  emit(s, { t: 'win', seats: [winner.seat], amount, potIndex: 0, uncontested: true });
  payLucky(s, winner, result);
  s.result = result;
  s.phase = 'handDone';
  s.toAct = -1;
}

// ---------------------------------------------------------------------------
// Advancing streets, showdown and hands
// ---------------------------------------------------------------------------

export function advance(state: MatchState): MatchState {
  const s = clone(state);
  s.events = [];
  switch (s.phase) {
    case 'streetDone':
      advanceStreet(s);
      break;
    case 'showdown':
      showdown(s);
      break;
    case 'handDone':
      endHand(s);
      break;
    default:
      throw new Error(`Nothing to advance in phase ${s.phase}`);
  }
  return s;
}

function advanceStreet(s: MatchState): void {
  returnUncalled(s);
  for (const p of s.players) {
    p.bet = 0;
    p.acted = false;
    p.actedAt = -1;
    p.usedPowerThisStreet = false;
    if (!p.folded && !p.allIn) p.lastAct = null;
  }
  s.currentBet = 0;
  s.minRaise = s.bb;
  s.lastAggressor = -1;

  const live = s.players.filter(isLive);
  const actors = live.filter((p) => !p.allIn);
  if (!s.runout && live.length >= 2 && actors.length <= 1) {
    s.runout = true;
    for (const p of live) {
      if (!p.revealed) {
        p.revealed = true;
        emit(s, { t: 'reveal', seat: p.seat, cards: p.hole.slice() });
      }
    }
  }

  if (s.street === 'river') {
    s.phase = 'showdown';
    s.toAct = -1;
    return;
  }

  const next = s.street === 'preflop' ? 'flop' : s.street === 'flop' ? 'turn' : 'river';
  s.burned.push(s.deck.pop()!);
  const count = next === 'flop' ? 3 : 1;
  const cards: number[] = [];
  for (let i = 0; i < count; i++) cards.push(s.deck.pop()!);
  s.board.push(...cards);
  s.street = next;
  emit(s, { t: 'street', street: next, cards });

  if (s.runout) {
    s.phase = 'streetDone';
    s.toAct = -1;
    return;
  }
  s.phase = 'betting';
  s.toAct = nextSeat(s, s.dealer, canActNow);
  if (s.toAct === -1 || bettingDone(s)) {
    s.phase = 'streetDone';
    s.toAct = -1;
  }
}

function showdown(s: MatchState): void {
  returnUncalled(s);
  const live = s.players.filter(isLive);
  for (const p of live) {
    if (!p.revealed) {
      p.revealed = true;
      emit(s, { t: 'reveal', seat: p.seat, cards: p.hole.slice() });
    }
  }

  const hands: HandResult['hands'] = {};
  for (const p of live) {
    const ev = evaluateHand([...p.hole, ...s.board]);
    hands[p.seat] = { name: ev.name, short: ev.short, best: ev.best, score: ev.score };
    p.stats.bestHand = Math.max(p.stats.bestHand, ev.score);
  }

  const contrib = s.players.map((p) => (p.out ? 0 : p.total));
  const liveFlags = s.players.map((p) => isLive(p));
  const pots = buildPots(contrib, liveFlags);
  const won: Record<number, number> = {};
  const potResults: PotResult[] = [];

  pots.forEach((pot, i) => {
    let best = -1;
    for (const seat of pot.eligible) best = Math.max(best, hands[seat].score);
    const winners = pot.eligible.filter((seat) => hands[seat].score === best);
    const split = splitPot(pot.amount, winners, s.dealer, s.players.length);
    for (const [seat, amt] of split) won[seat] = (won[seat] ?? 0) + amt;
    const handName = hands[winners[0]].name;
    potResults.push({ amount: pot.amount, eligible: pot.eligible, winners, hand: handName });
    emit(s, { t: 'win', seats: winners, amount: pot.amount, potIndex: i, hand: handName, uncontested: false });
  });

  const result: HandResult = {
    uncontested: false,
    pots: potResults,
    won,
    hands,
    potTotal: pots.reduce((a, p) => a + p.amount, 0),
    luckyPaid: [],
  };
  clearBets(s);
  for (const [seatStr, amt] of Object.entries(won)) {
    const p = s.players[Number(seatStr)];
    p.stack += amt;
    p.stats.potsWon++;
    p.stats.chipsWon += amt;
    p.stats.biggestPot = Math.max(p.stats.biggestPot, amt);
    payLucky(s, p, result);
  }
  s.result = result;
  s.phase = 'handDone';
  s.toAct = -1;
}

function endHand(s: MatchState): void {
  const busted = s.players.filter((p) => !p.out && p.stack <= 0);
  if (busted.length) {
    let remaining = s.players.filter((p) => !p.out).length;
    // Whoever started the hand with fewer chips finishes lower.
    busted.sort((a, b) => a.startStack - b.startStack || b.seat - a.seat);
    for (const b of busted) {
      b.out = true;
      b.folded = true;
      b.place = remaining;
      remaining--;
      emit(s, { t: 'bust', seat: b.seat, place: b.place });
    }
  }
  const left = s.players.filter((p) => !p.out);
  if (left.length <= 1) {
    if (left[0]) left[0].place = 1;
    s.phase = 'matchOver';
    s.toAct = -1;
    emit(s, { t: 'matchOver', winner: left[0]?.seat ?? -1 });
    return;
  }
  startHand(s);
}

// ---------------------------------------------------------------------------
// Queries used by the UI and bots
// ---------------------------------------------------------------------------

export function playersInHand(s: MatchState): Player[] {
  return s.players.filter(isLive);
}

/** Seats ordered for display of results: current standings by chips, busted players by place. */
export function standings(s: MatchState): Player[] {
  return s.players.slice().sort((a, b) => {
    if (a.out !== b.out) return a.out ? 1 : -1;
    if (a.out && b.out) return a.place - b.place;
    return b.stack - a.stack;
  });
}

export function chipsInPlay(s: MatchState): number {
  let t = 0;
  for (const p of s.players) t += p.stack + p.total;
  return t;
}
