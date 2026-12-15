/**
 * Bot brains. Each decision runs a Monte Carlo equity estimate (respecting any
 * cards the bot has peeked), then weighs pot odds, bet pressure, stack depth and
 * the bot's personality. Power-ups are used on clear triggers: Fire when behind
 * on the river, Tide when facing a big bet, Shield when holding something worth
 * protecting, and so on.
 *
 * Bots only read what a real player at the table could know: their own cards,
 * the board, public loadouts and energy, and cards they peeked.
 */

import { BALANCE, type BotLevel } from '../config/balance';
import { estimateEquity } from './equity';
import { isLive, legalActions, potTotal } from './game';
import { powerOptions } from './powers';
import type { BetAction, BotPersona, MatchState, PowerUse } from './types';

export const DEFAULT_PERSONA: BotPersona = { tight: 0.5, aggro: 0.5, bluff: 0.08, powerLust: 0.5 };

function opponentKnowledge(s: MatchState, seat: number): number[][] {
  const me = s.players[seat];
  return s.players
    .filter((o) => o.seat !== seat && isLive(o))
    .map((o) => (o.revealed ? o.hole.slice() : (me.knows[o.seat] ?? []).slice(0, 2)));
}

export function botEquity(s: MatchState, seat: number, samples: number, rand: () => number): number {
  const me = s.players[seat];
  return estimateEquity({ hole: me.hole, board: s.board, opponents: opponentKnowledge(s, seat), samples, rand });
}

/** Equity relative to a fair share: 1 = average hand against this many opponents. */
function relative(eq: number, opponents: number): number {
  return eq * (opponents + 1);
}

function niceAmount(x: number, s: MatchState): number {
  const step = s.bb >= 100 ? 10 : 5;
  return Math.round(x / step) * step;
}

function raiseTarget(s: MatchState, seat: number, potFraction: number, rand: () => number): number {
  const l = legalActions(s, seat);
  const pot = potTotal(s);
  let to: number;
  if (s.street === 'preflop' && s.currentBet <= s.bb) {
    to = s.bb * (2.3 + rand() * 0.9); // open raise
  } else if (s.street === 'preflop') {
    to = s.currentBet * (2.6 + rand() * 0.8); // re-raise
  } else {
    to = s.currentBet + Math.max(s.minRaise, (pot + l.callAmount) * potFraction);
  }
  to = Math.max(l.minTo, Math.min(l.maxTo, niceAmount(to, s)));
  // If the raise commits most of the stack, just move all-in.
  if (to >= l.maxTo * 0.72) to = l.maxTo;
  return to;
}

export interface BotContext {
  rand: () => number;
  level: BotLevel;
}

export function decideBet(s: MatchState, seat: number, ctx: BotContext): BetAction {
  const p = s.players[seat];
  const persona = p.persona ?? DEFAULT_PERSONA;
  const { rand, level } = ctx;
  const l = legalActions(s, seat);
  if (!l.canCheck && !l.canCall && !l.canRaise) return { kind: 'fold' };

  const eq = botEquity(s, seat, BALANCE.bots.equitySamples[level], rand);
  const nOpp = s.players.filter((o) => o.seat !== seat && isLive(o)).length;
  const noise = (rand() - 0.5) * 2 * BALANCE.bots.noise[level];
  const pot = potTotal(s);
  const toCall = l.callAmount;
  const potBefore = Math.max(s.bb, pot - toCall);
  const pressure = Math.min(1.5, toCall / potBefore);
  const eAdj = eq - pressure * 0.07 * (0.6 + persona.tight) + noise;
  const rel = relative(eAdj, nOpp);
  const potOdds = toCall / (pot + toCall);
  const bbStack = p.stack / s.bb;
  const aggro = persona.aggro;
  const roll = rand();

  // Short stack preflop: push or fold.
  if (s.street === 'preflop' && bbStack <= 10 && l.canRaise) {
    const pushRel = 1.25 - aggro * 0.25 + persona.tight * 0.2 - Math.min(0.25, (10 - bbStack) * 0.03);
    if (rel >= pushRel) return { kind: 'allin' };
    if (l.canCheck) return { kind: 'check' };
    if (toCall <= s.bb / 2 && rel > 0.8) return { kind: 'call' };
    return { kind: 'fold' };
  }

  if (toCall > 0) {
    // Preflop, don't limp along with junk.
    const playable = s.street !== 'preflop' || rel >= 0.78 + persona.tight * 0.35 - aggro * 0.1;
    const calling = eAdj > potOdds * (1 + persona.tight * 0.25) && playable;
    const callsAllIn = toCall >= p.stack;
    const raiseRel = 1.85 - aggro * 0.45 + persona.tight * 0.2;

    if (rel >= raiseRel && l.canRaise && roll < 0.5 + aggro * 0.4) {
      return { kind: 'raise', to: raiseTarget(s, seat, 0.6 + rand() * 0.4, rand) };
    }
    if (calling) {
      if (callsAllIn && eAdj < potOdds + 0.04) return { kind: 'fold' };
      return { kind: 'call' };
    }
    // Occasional bluff raise when few players remain.
    if (l.canRaise && nOpp <= 2 && s.street !== 'river' && roll < persona.bluff * 0.5 && pressure < 0.8) {
      return { kind: 'raise', to: raiseTarget(s, seat, 0.7, rand) };
    }
    return { kind: 'fold' };
  }

  // Nobody has bet (or we're the big blind with the option).
  const betRel = 1.4 - aggro * 0.3 + persona.tight * 0.15;
  if (l.canRaise && rel >= betRel && roll < 0.55 + aggro * 0.35) {
    return { kind: 'raise', to: raiseTarget(s, seat, 0.45 + rand() * 0.35, rand) };
  }
  const bluffChance = persona.bluff * (nOpp <= 1 ? 1.6 : 0.6) * (s.street === 'preflop' ? 0.5 : 1);
  if (l.canRaise && roll < bluffChance) {
    return { kind: 'raise', to: raiseTarget(s, seat, 0.5, rand) };
  }
  return l.canCheck ? { kind: 'check' } : { kind: 'call' };
}

/** Returns a power-up or ultimate to use before betting, or null. */
export function decidePower(s: MatchState, seat: number, ctx: BotContext): PowerUse | null {
  const p = s.players[seat];
  const persona = p.persona ?? DEFAULT_PERSONA;
  const { rand } = ctx;
  const usable = powerOptions(s, seat).filter((o) => o.usable);
  if (!usable.length) return null;

  const eq = botEquity(s, seat, 160, rand);
  const nOpp = s.players.filter((o) => o.seat !== seat && isLive(o)).length;
  const rel = relative(eq, nOpp);
  const pot = potTotal(s);
  const l = legalActions(s, seat);
  const toCall = l.callAmount;
  const bigBet = toCall > 0 && toCall >= 0.3 * Math.max(pot - toCall, s.bb);
  const willing = () => rand() < 0.3 + persona.powerLust * 0.6;

  const pickTarget = (targets: number[]): number | undefined => {
    const fresh = targets.filter((t) => (p.knows[t]?.length ?? 0) < 2);
    if (!fresh.length) return undefined;
    const unshielded = fresh.filter((t) => !s.players[t].shield);
    const pool = unshielded.length ? unshielded : rand() < 0.25 ? fresh : [];
    if (!pool.length) return undefined;
    if (s.lastAggressor >= 0 && pool.includes(s.lastAggressor)) return s.lastAggressor;
    return pool[Math.floor(rand() * pool.length)];
  };

  type Cand = { use: PowerUse; priority: number };
  const cands: Cand[] = [];
  for (const o of usable) {
    switch (o.id) {
      case 'fire':
        if (rel < 0.8 && pot >= 6 * s.bb) cands.push({ use: { id: 'fire' }, priority: 3 });
        break;
      case 'earthquake':
        if (rel < 0.7 && pot >= 4 * s.bb) cands.push({ use: { id: 'earthquake' }, priority: 3 });
        break;
      case 'xray': {
        const t = pickTarget(o.targets);
        if (t !== undefined && bigBet && eq > 0.2 && eq < 0.7) cands.push({ use: { id: 'xray', target: t }, priority: 2.6 });
        break;
      }
      case 'tide': {
        const t = pickTarget(o.targets);
        if (t !== undefined && (bigBet || (s.street === 'river' && rand() < 0.3)) && eq > 0.18 && eq < 0.72) {
          cands.push({ use: { id: 'tide', target: t }, priority: 2 });
        }
        break;
      }
      case 'swapHands':
        if (rel < 0.65 && toCall <= 3 * s.bb) cands.push({ use: { id: 'swapHands' }, priority: 2 });
        break;
      case 'mulliganCurse':
        if (rel >= 1 && (s.lastAggressor >= 0 || rand() < 0.3)) cands.push({ use: { id: 'mulliganCurse' }, priority: 1.5 });
        break;
      case 'gust': {
        if (rel < 0.95 && s.street !== 'river') {
          const best = bestGust(s, seat, rand);
          if (best && best.gain > 0.07) cands.push({ use: { id: 'gust', cardIndex: best.index }, priority: 1.6 });
        }
        break;
      }
      case 'shield': {
        const threatened = s.players.some(
          (o2) =>
            o2.seat !== seat &&
            isLive(o2) &&
            ((o2.powerUps.includes('tide') && o2.energy >= BALANCE.powerUps.tide.cost) ||
              (o2.ultimate !== null && o2.ultimate !== 'luckyStreak' && o2.ultReadyHand <= s.handNo)),
        );
        if (threatened && (rel >= 1.3 || rand() < 0.08) && p.energy >= o.cost + 1) {
          cands.push({ use: { id: 'shield' }, priority: 1 });
        }
        break;
      }
      case 'luckyStreak':
        if (rel > 1.6) cands.push({ use: { id: 'luckyStreak' }, priority: 1.2 });
        break;
    }
  }
  cands.sort((a, b) => b.priority - a.priority);
  for (const c of cands) if (willing()) return c.use;
  return null;
}

/** Estimate how much swapping each hole card would help. */
function bestGust(s: MatchState, seat: number, rand: () => number): { index: number; gain: number } | null {
  const me = s.players[seat];
  const base = botEquity(s, seat, 160, rand);
  const opponents = opponentKnowledge(s, seat);
  const used = new Set<number>([...me.hole, ...s.board, ...opponents.flat()]);
  const pool: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) pool.push(c);
  let best: { index: number; gain: number } | null = null;
  for (let index = 0; index < 2; index++) {
    let sum = 0;
    const tries = 8;
    for (let t = 0; t < tries; t++) {
      const repl = pool[Math.floor(rand() * pool.length)];
      const hole = index === 0 ? [repl, me.hole[1]] : [me.hole[0], repl];
      sum += estimateEquity({ hole, board: s.board, opponents, samples: 50, rand });
    }
    const gain = sum / tries - base;
    if (!best || gain > best.gain) best = { index, gain };
  }
  return best;
}
