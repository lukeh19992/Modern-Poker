import { describe, expect, it } from 'vitest';
import { parseCards as c, rankOf, suitOf } from '../src/engine/cards';
import { CATEGORY, categoryOf, evaluateHand, scoreHand } from '../src/engine/evaluator';
import { makeRng, shuffleInPlace } from '../src/engine/rng';

const cat = (cards: string) => categoryOf(scoreHand(c(cards)));
const beats = (a: string, b: string) => scoreHand(c(a)) > scoreHand(c(b));
const ties = (a: string, b: string) => scoreHand(c(a)) === scoreHand(c(b));

describe('hand categories', () => {
  it('recognises every category from 7 cards', () => {
    expect(cat('Af Kf Qf Jf Tf 2w 3e')).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(cat('9w 9f 9e 9a Kf 2w 3e')).toBe(CATEGORY.QUADS);
    expect(cat('9w 9f 9e Kf Kw 2w 3e')).toBe(CATEGORY.FULL_HOUSE);
    expect(cat('2w 7w 9w Jw Kw 3f 3e')).toBe(CATEGORY.FLUSH);
    expect(cat('5f 6w 7e 8a 9f Kw Ke')).toBe(CATEGORY.STRAIGHT);
    expect(cat('7f 7w 7e 2a 9f Kw Je')).toBe(CATEGORY.TRIPS);
    expect(cat('7f 7w 9e 9a 2f Kw Je')).toBe(CATEGORY.TWO_PAIR);
    expect(cat('7f 7w 3e 9a 2f Kw Je')).toBe(CATEGORY.PAIR);
    expect(cat('7f 4w 3e 9a 2f Kw Je')).toBe(CATEGORY.HIGH);
  });

  it('handles the wheel and the steel wheel', () => {
    expect(cat('Af 2w 3e 4a 5f Kw Ke')).toBe(CATEGORY.STRAIGHT);
    expect(cat('Af 2f 3f 4f 5f Kw Ke')).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(beats('2f 3w 4e 5a 6f Kw Qe', 'Af 2w 3e 4a 5f Kw Qe')).toBe(true);
    expect(beats('Af Kw Qe Ja Tf 2w 3e', 'Kf Qw Je Ta 9f 2w 3e')).toBe(true);
  });

  it('does not count wrap-around straights', () => {
    expect(cat('Qf Kw Ae 2a 3f 8w 9e')).toBe(CATEGORY.HIGH);
  });

  it('prefers a straight flush over a higher plain straight', () => {
    expect(cat('5f 6f 7f 8f 9f Tw 2e')).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(scoreHand(c('5f 6f 7f 8f 9f Tw 2e')) >> 16 & 15).toBe(9);
  });

  it('picks the best full house from two trips', () => {
    const a = c('9w 9f 9e Kf Kw Ke 3e');
    const ev = evaluateHand(a);
    expect(ev.category).toBe(CATEGORY.FULL_HOUSE);
    expect(ev.name).toBe('Full House, Kings full of Nines');
  });

  it('uses the third pair as a kicker when it is high', () => {
    expect(beats('7f 7w 9e 9a Kf Kw 2e', '7f 7w 9e 9a Kf Kw 2e'.replace('2e', '3e'))).toBe(false);
    // Two pair KK99 with a 7-pair kicker vs KK99 with Q kicker
    expect(beats('Kf Kw 9e 9a 7f 7w 2e', 'Kf Kw 9e 9a Qf 3w 2e')).toBe(false);
    expect(beats('Kf Kw 9e 9a Af 3w 2e', 'Kf Kw 9e 9a Qf 3w 2e')).toBe(true);
  });

  it('compares kickers correctly', () => {
    expect(beats('Af Aw Ke 7a 5f 3w 2e', 'Af Aw Qe 7a 5f 3w 2e')).toBe(true);
    expect(ties('Af Aw Ke Qa Jf 3w 2e', 'Af Aw Ke Qa Jf 4w 2e')).toBe(true); // 5th kicker is J in both
    expect(beats('9f 9w 9e Aa 2f 3w 5e', '9f 9w 9e Ka Qf 3w 5e')).toBe(true);
    expect(beats('Af Kf 8f 6f 2f 3w 4e', 'Af Kf 8f 5f 2f 3w 4e')).toBe(true);
  });

  it('describes hands in plain words with elements', () => {
    expect(evaluateHand(c('Af Kf Qf Jf Tf 2w 3e')).name).toBe('Royal Flush (Fire)');
    expect(evaluateHand(c('2w 7w 9w Jw Kw 3f 3e')).name).toBe('Water Flush, King-high');
    expect(evaluateHand(c('Af 2w 3e 4a 5f Kw Qe')).name).toBe('Straight, Five-high');
    expect(evaluateHand(c('7f 7w 3e 9a 2f Kw Je')).name).toBe('Pair of Sevens');
    expect(evaluateHand(c('Kf Kw')).name).toBe('Pair of Kings');
    expect(evaluateHand(c('Af 7w')).name).toBe('Ace-high');
  });

  it('returns the five cards that make the hand', () => {
    const cards = c('Af Kf Qf Jf Tf 2w 3e');
    const ev = evaluateHand(cards);
    expect(ev.best.sort()).toEqual(c('Af Kf Qf Jf Tf').sort());
  });
});

// Independent, slow reference evaluator used to cross-check the fast one.
function naive5(cards: number[]): number[] {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const suits = cards.map(suitOf);
  const flush = suits.every((s) => s === suits[0]);
  const uniq = [...new Set(ranks)];
  let straight = 0;
  if (uniq.length === 5) {
    if (ranks[0] - ranks[4] === 4) straight = ranks[0];
    else if (ranks.join() === '14,5,4,3,2') straight = 5;
  }
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const g = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  if (straight && flush) return [8, straight];
  if (g[0][1] === 4) return [7, g[0][0], g[1][0]];
  if (g[0][1] === 3 && g[1][1] === 2) return [6, g[0][0], g[1][0]];
  if (flush) return [5, ...ranks];
  if (straight) return [4, straight];
  if (g[0][1] === 3) return [3, g[0][0], g[1][0], g[2][0]];
  if (g[0][1] === 2 && g[1][1] === 2) return [2, g[0][0], g[1][0], g[2][0]];
  if (g[0][1] === 2) return [1, g[0][0], g[1][0], g[2][0], g[3][0]];
  return [0, ...ranks];
}

function cmp(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

function naiveBest7(cards: number[]): number[] {
  let best: number[] = [-1];
  for (let a = 0; a < 7; a++)
    for (let b = a + 1; b < 7; b++) {
      const five = cards.filter((_, i) => i !== a && i !== b);
      const v = naive5(five);
      if (cmp(v, best) > 0) best = v;
    }
  return best;
}

describe('fast evaluator matches a brute-force reference', () => {
  it('agrees on category and ordering for thousands of random hands', () => {
    const rand = makeRng(1234);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 0; i < 4000; i++) {
      shuffleInPlace(deck, rand);
      const a = deck.slice(0, 7);
      const b = deck.slice(7, 14);
      const na = naiveBest7(a);
      const nb = naiveBest7(b);
      const sa = scoreHand(a);
      const sb = scoreHand(b);
      expect(categoryOf(sa)).toBe(na[0]);
      expect(Math.sign(sa - sb)).toBe(cmp(na, nb));
    }
  });

  it('agrees on boards that share cards (the case that matters at showdown)', () => {
    const rand = makeRng(99);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 0; i < 4000; i++) {
      shuffleInPlace(deck, rand);
      const board = deck.slice(0, 5);
      const a = [deck[5], deck[6], ...board];
      const b = [deck[7], deck[8], ...board];
      expect(Math.sign(scoreHand(a) - scoreHand(b))).toBe(cmp(naiveBest7(a), naiveBest7(b)));
    }
  });
});
