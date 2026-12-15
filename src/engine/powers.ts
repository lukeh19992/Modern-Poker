/**
 * Power-ups (energy items), ultimates (level-up abilities) and pet passives.
 *
 * Rules that keep poker the core:
 *  - Effects can only be used on your own turn, before your betting action.
 *  - At most one power-up per player per street.
 *  - Nothing can be played once the final river bet is in (there are no turns left).
 *  - Everyone sees who used what (events are public; only peeked cards stay secret).
 *  - Loadouts and energy are public, so a good player can play around them.
 *  - When Fire or Earthquake changes the board, everyone who already acted gets to act again.
 */

import { BALANCE, type PowerUpId, type Street, type UltimateId } from '../config/balance';
import { canActNow, clone, emit, isLive, rand } from './game';
import { shuffleInPlace } from './rng';
import type { MatchState, Player, PowerOption, PowerUse } from './types';

export const POWER_UP_IDS: PowerUpId[] = ['fire', 'earthquake', 'tide', 'gust', 'shield'];
export const ULTIMATE_IDS: UltimateId[] = ['swapHands', 'mulliganCurse', 'xray', 'luckyStreak'];

export function isUltimate(id: string): id is UltimateId {
  return (ULTIMATE_IDS as string[]).includes(id);
}

/** Effects that replace an opponent's hole cards. */
const HAND_CHANGING = new Set<string>(['swapHands', 'mulliganCurse']);
/** Effects where the user picks the target. */
const PICK_TARGET = new Set<string>(['tide', 'xray']);
/** Effects that hit a random eligible opponent. */
const RANDOM_TARGET = new Set<string>(['swapHands', 'mulliganCurse']);

export function eligibleTargets(s: MatchState, seat: number, id: string): number[] {
  const mode = BALANCE.allInTargeting;
  return s.players
    .filter((o) => {
      if (o.seat === seat || !isLive(o)) return false;
      if (!o.allIn) return true;
      if (mode === 'all') return true;
      if (mode === 'none') return false;
      return !HAND_CHANGING.has(id); // peekOnly
    })
    .map((o) => o.seat);
}

function streetReason(streets: Street[]): string {
  if (streets.length === 1) {
    const name = { preflop: 'Before the flop', flop: 'Flop', turn: 'Turn', river: 'River' }[streets[0]];
    return `${name} only`;
  }
  return 'Not on this street';
}

export function powerOptions(s: MatchState, seat: number): PowerOption[] {
  const p = s.players[seat];
  if (!p) return [];
  const myTurn = s.phase === 'betting' && s.toAct === seat && canActNow(p);
  const out: PowerOption[] = [];

  for (const id of p.powerUps) {
    const cfg = BALANCE.powerUps[id];
    const targets = PICK_TARGET.has(id) ? eligibleTargets(s, seat, id) : [];
    let reason: string | undefined;
    if (!myTurn) reason = 'Wait for your turn';
    else if (p.usedPowerThisStreet) reason = 'One power-up per street';
    else if (!cfg.streets.includes(s.street)) reason = streetReason(cfg.streets);
    else if (p.energy < cfg.cost) reason = `Needs ${cfg.cost} energy`;
    else if (PICK_TARGET.has(id) && targets.length === 0) reason = 'No one to target';
    else if (id === 'shield' && p.shield) reason = 'Shield already up';
    out.push({
      id,
      ult: false,
      cost: cfg.cost,
      usable: !reason,
      reason,
      needsTarget: PICK_TARGET.has(id),
      needsCard: id === 'gust',
      targets,
      cooldownLeft: 0,
    });
  }

  if (p.ultimate) {
    const id = p.ultimate;
    const cfg = BALANCE.ultimates[id];
    const cooldownLeft = Math.max(0, p.ultReadyHand - s.handNo);
    const targets = PICK_TARGET.has(id) || RANDOM_TARGET.has(id) ? eligibleTargets(s, seat, id) : [];
    let reason: string | undefined;
    if (cooldownLeft > 0) reason = `Ready in ${cooldownLeft} hand${cooldownLeft === 1 ? '' : 's'}`;
    else if (!myTurn) reason = 'Wait for your turn';
    else if (!cfg.streets.includes(s.street)) reason = streetReason(cfg.streets);
    else if ((PICK_TARGET.has(id) || RANDOM_TARGET.has(id)) && targets.length === 0) reason = 'No one to target';
    else if (id === 'luckyStreak' && p.luckyStreak) reason = 'Already active';
    out.push({
      id,
      ult: true,
      cost: 0,
      usable: !reason,
      reason,
      needsTarget: PICK_TARGET.has(id),
      needsCard: false,
      targets,
      cooldownLeft,
    });
  }
  return out;
}

/** Shield blocks the next effect aimed at you; Bulldog blocks hand swaps first (it's free). */
function tryBlock(t: Player, kind: 'peek' | 'swap'): 'shield' | 'bulldog' | undefined {
  if (kind === 'swap' && t.pet === 'bulldog' && t.bulldogBlocks > 0) {
    t.bulldogBlocks--;
    return 'bulldog';
  }
  if (t.shield) {
    t.shield = false;
    return 'shield';
  }
  return undefined;
}

function learn(p: Player, seat: number, cards: number[]): void {
  const known = new Set(p.knows[seat] ?? []);
  for (const c of cards) known.add(c);
  p.knows[seat] = [...known];
}

/** Board changed: everyone else who can still act gets a fresh decision (including raising). */
function reopenAction(s: MatchState, seat: number): void {
  if (!BALANCE.boardChangeReopensAction) return;
  for (const o of s.players) {
    if (o.seat !== seat && canActNow(o)) {
      o.acted = false;
      o.actedAt = -1;
    }
  }
}

export function usePower(state: MatchState, seat: number, use: PowerUse): MatchState {
  const s = clone(state);
  s.events = [];
  const p = s.players[seat];
  const opt = powerOptions(s, seat).find((o) => o.id === use.id);
  if (!opt) throw new Error('That isn’t in your loadout');
  if (!opt.usable) throw new Error(opt.reason ?? 'Not available right now');
  if (opt.needsTarget && (use.target === undefined || !opt.targets.includes(use.target))) {
    throw new Error('Pick a valid target');
  }
  if (opt.needsCard && use.cardIndex !== 0 && use.cardIndex !== 1) throw new Error('Pick one of your two cards');

  if (opt.ult) {
    p.ultReadyHand = s.handNo + BALANCE.ultimates[use.id as UltimateId].cooldownHands;
    p.stats.ultimatesUsed++;
  } else {
    p.energy = Math.round((p.energy - opt.cost) * 100) / 100;
    p.usedPowerThisStreet = true;
    p.stats.powerUpsUsed++;
  }

  const r = () => rand(s);

  switch (use.id) {
    case 'fire': {
      const old = s.board[4];
      s.burned.push(old);
      const added = s.deck.pop()!;
      s.board[4] = added;
      emit(s, { t: 'power', seat, id: 'fire', ult: false, board: { removed: [old], added: [added] } });
      reopenAction(s, seat);
      break;
    }
    case 'earthquake': {
      const old = s.board.slice(0, 3);
      s.deck.push(...old);
      shuffleInPlace(s.deck, r);
      const added = [s.deck.pop()!, s.deck.pop()!, s.deck.pop()!];
      s.board.splice(0, 3, ...added);
      emit(s, { t: 'power', seat, id: 'earthquake', ult: false, board: { removed: old, added } });
      reopenAction(s, seat);
      break;
    }
    case 'tide':
    case 'xray': {
      const t = s.players[use.target!];
      const blocked = tryBlock(t, 'peek');
      if (blocked) {
        emit(s, { t: 'power', seat, id: use.id, ult: opt.ult, target: t.seat, blocked });
      } else {
        const cards = use.id === 'xray' ? t.hole.slice() : [t.hole[Math.floor(r() * t.hole.length)]];
        learn(p, t.seat, cards);
        emit(s, { t: 'power', seat, id: use.id, ult: opt.ult, target: t.seat, secret: { seats: [seat], cards } });
      }
      break;
    }
    case 'gust': {
      const idx = use.cardIndex!;
      const old = p.hole[idx];
      s.burned.push(old);
      const added = s.deck.pop()!;
      p.hole[idx] = added;
      for (const o of s.players) {
        if (o.knows[seat]) o.knows[seat] = o.knows[seat].filter((c) => c !== old);
      }
      emit(s, { t: 'power', seat, id: 'gust', ult: false, secret: { seats: [seat], cards: [added], replaced: [old] } });
      break;
    }
    case 'shield': {
      p.shield = true;
      emit(s, { t: 'power', seat, id: 'shield', ult: false });
      break;
    }
    case 'swapHands': {
      const t = s.players[opt.targets[Math.floor(r() * opt.targets.length)]];
      const blocked = tryBlock(t, 'swap');
      if (blocked) {
        emit(s, { t: 'power', seat, id: 'swapHands', ult: true, target: t.seat, blocked });
        break;
      }
      const mine = p.hole;
      p.hole = t.hole;
      t.hole = mine;
      // Third parties' knowledge follows the cards.
      for (const o of s.players) {
        if (o === p || o === t) continue;
        const kp = o.knows[p.seat];
        const kt = o.knows[t.seat];
        delete o.knows[p.seat];
        delete o.knows[t.seat];
        if (kt) o.knows[p.seat] = kt;
        if (kp) o.knows[t.seat] = kp;
      }
      // Both sides know exactly what the other now holds: the price of swapping.
      p.knows[t.seat] = t.hole.slice();
      t.knows[p.seat] = p.hole.slice();
      emit(s, {
        t: 'power',
        seat,
        id: 'swapHands',
        ult: true,
        target: t.seat,
        secret: { seats: [seat, t.seat], cards: p.hole.slice(), replaced: t.hole.slice() },
      });
      break;
    }
    case 'mulliganCurse': {
      const t = s.players[opt.targets[Math.floor(r() * opt.targets.length)]];
      const blocked = tryBlock(t, 'swap');
      if (blocked) {
        emit(s, { t: 'power', seat, id: 'mulliganCurse', ult: true, target: t.seat, blocked });
        break;
      }
      const old = t.hole;
      s.burned.push(...old);
      t.hole = [s.deck.pop()!, s.deck.pop()!];
      for (const o of s.players) delete o.knows[t.seat];
      emit(s, {
        t: 'power',
        seat,
        id: 'mulliganCurse',
        ult: true,
        target: t.seat,
        secret: { seats: [t.seat], cards: t.hole.slice(), replaced: old },
      });
      break;
    }
    case 'luckyStreak': {
      p.luckyStreak = true;
      emit(s, { t: 'power', seat, id: 'luckyStreak', ult: true });
      break;
    }
  }
  return s;
}
