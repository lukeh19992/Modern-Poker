import { cardLabel } from '../engine/cards';
import type { MatchState } from '../engine/types';

export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

export function shortChips(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return fmt(n);
}

export const HUMAN = 0;

export function nameOf(m: MatchState, seat: number): string {
  return seat === HUMAN ? 'You' : m.players[seat]?.name ?? 'Someone';
}

/** "You raise" vs "Sparky raises". */
export function verb(seat: number, base: string, third: string = `${base}s`): string {
  return seat === HUMAN ? base : third;
}

export function possessive(m: MatchState, seat: number): string {
  return seat === HUMAN ? 'your' : `${m.players[seat].name}’s`;
}

export function objectName(m: MatchState, seat: number): string {
  return seat === HUMAN ? 'you' : m.players[seat].name;
}

export function cardsText(cards: number[]): string {
  return cards.map(cardLabel).join(' and ');
}
