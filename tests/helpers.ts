import type { BotPersona, MatchState, PlayerSetup } from '../src/engine/types';
import { createMatch } from '../src/engine/game';
import type { CharacterId, PetId, PowerUpId, UltimateId } from '../src/config/balance';

const CHARS: CharacterId[] = ['knight', 'archer', 'fireSpirit', 'iceMage', 'windSpirit', 'rockGolem'];

export function setup(
  n: number,
  opts: {
    seed?: number;
    pets?: (PetId | null)[];
    powerUps?: PowerUpId[][];
    ultimates?: (UltimateId | null)[];
    persona?: BotPersona;
  } = {},
): PlayerSetup[] {
  return Array.from({ length: n }, (_, i) => ({
    name: `P${i}`,
    human: i === 0,
    character: CHARS[i % CHARS.length],
    pet: opts.pets?.[i] ?? null,
    powerUps: opts.powerUps?.[i] ?? ['tide', 'gust', 'shield'],
    ultimate: opts.ultimates?.[i] ?? null,
    persona: opts.persona,
  }));
}

export function newMatch(n: number, seed = 42, extra: Parameters<typeof setup>[1] = {}): MatchState {
  return createMatch(setup(n, { seed, ...extra }), { seed, speed: 'normal', botLevel: 'normal' });
}

/**
 * Rig the current hand: give seats specific hole cards and make the board come out
 * as `board` (flop, turn, river in order). Burn cards are taken from the remaining deck.
 */
export function rig(s: MatchState, holes: Record<number, number[]>, board: number[] = []): MatchState {
  const fixed = new Set<number>([...Object.values(holes).flat(), ...board]);
  for (const [seat, cards] of Object.entries(holes)) s.players[Number(seat)].hole = cards.slice();
  // Cards still held by other players stay with them.
  for (const p of s.players) if (!(p.seat in holes)) for (const c of p.hole) fixed.add(c);
  const rest: number[] = [];
  for (let c = 0; c < 52; c++) if (!fixed.has(c) && !s.board.includes(c)) rest.push(c);
  // Re-deal non-rigged players if their cards collide with rigged ones.
  const order: number[] = [];
  const b = board;
  // pop order: burn, f1, f2, f3, burn, turn, burn, river
  const seq: number[] = [];
  const take = () => rest.shift()!;
  if (b.length >= 3) seq.push(take(), b[0], b[1], b[2]);
  if (b.length >= 4) seq.push(take(), b[3]);
  if (b.length >= 5) seq.push(take(), b[4]);
  order.push(...rest, ...seq.reverse());
  s.deck = order;
  return s;
}

export function chips(s: MatchState): number {
  return s.players.reduce((a, p) => a + p.stack + p.total, 0);
}

export function allCards(s: MatchState): number[] {
  return [...s.deck, ...s.board, ...s.burned, ...s.players.flatMap((p) => (p.out ? [] : p.hole))];
}
