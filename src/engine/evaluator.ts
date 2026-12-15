/**
 * Hand evaluator: scores the best 5-card hand out of 5, 6 or 7 cards.
 * Scores are plain integers, so a higher score always wins:
 *   score = category << 20 | k1 << 16 | k2 << 12 | k3 << 8 | k4 << 4 | k5
 * The fast path allocates nothing, because bots call it thousands of times per decision.
 */

import { RANK_NAME, RANK_PLURAL, SUIT_LABEL, suitNameOf } from './cards';

export const CATEGORY = {
  HIGH: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
} as const;

export const CATEGORY_NAMES = [
  'High Card',
  'Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
];

const rankCount = new Int8Array(15);
const suitCount = new Int8Array(4);
const suitMask = new Int32Array(4);
const singles = new Int8Array(8);

function pack(cat: number, a: number, b: number, c: number, d: number, e: number): number {
  return (cat << 20) | (a << 16) | (b << 12) | (c << 8) | (d << 4) | e;
}

/** Highest straight in a rank bitmask (bit r set = rank r present), or 0. Handles the A-2-3-4-5 wheel. */
function straightHigh(mask: number): number {
  const m = mask | (((mask >> 14) & 1) << 1);
  for (let h = 14; h >= 5; h--) {
    const need = 31 << (h - 4);
    if ((m & need) === need) return h;
  }
  return 0;
}

export function scoreHand(cards: ArrayLike<number>, count: number = cards.length): number {
  rankCount.fill(0);
  suitCount.fill(0);
  suitMask.fill(0);
  singles.fill(0);
  let all = 0;
  for (let i = 0; i < count; i++) {
    const c = cards[i];
    const r = (c >> 2) + 2;
    const s = c & 3;
    rankCount[r]++;
    suitCount[s]++;
    suitMask[s] |= 1 << r;
    all |= 1 << r;
  }

  let flushSuit = -1;
  for (let s = 0; s < 4; s++) {
    if (suitCount[s] >= 5) {
      flushSuit = s;
      break;
    }
  }
  if (flushSuit >= 0) {
    const sf = straightHigh(suitMask[flushSuit]);
    if (sf) return pack(8, sf, 0, 0, 0, 0);
  }

  let quad = 0;
  let trip1 = 0;
  let trip2 = 0;
  let pair1 = 0;
  let pair2 = 0;
  let pair3 = 0;
  let ns = 0;
  for (let r = 14; r >= 2; r--) {
    const k = rankCount[r];
    if (k === 4) quad = r;
    else if (k === 3) {
      if (!trip1) trip1 = r;
      else if (!trip2) trip2 = r;
    } else if (k === 2) {
      if (!pair1) pair1 = r;
      else if (!pair2) pair2 = r;
      else if (!pair3) pair3 = r;
    } else if (k === 1) singles[ns++] = r;
  }

  if (quad) {
    let kicker = 0;
    for (let r = 14; r >= 2; r--) {
      if (r !== quad && rankCount[r] > 0) {
        kicker = r;
        break;
      }
    }
    return pack(7, quad, kicker, 0, 0, 0);
  }
  if (trip1 && (trip2 || pair1)) {
    return pack(6, trip1, trip2 > pair1 ? trip2 : pair1, 0, 0, 0);
  }
  if (flushSuit >= 0) {
    const m = suitMask[flushSuit];
    let a = 0, b = 0, c = 0, d = 0, e = 0;
    let n = 0;
    for (let r = 14; r >= 2 && n < 5; r--) {
      if (m & (1 << r)) {
        if (n === 0) a = r;
        else if (n === 1) b = r;
        else if (n === 2) c = r;
        else if (n === 3) d = r;
        else e = r;
        n++;
      }
    }
    return pack(5, a, b, c, d, e);
  }
  const st = straightHigh(all);
  if (st) return pack(4, st, 0, 0, 0, 0);
  if (trip1) return pack(3, trip1, singles[0], singles[1], 0, 0);
  if (pair1 && pair2) {
    const kicker = pair3 > singles[0] ? pair3 : singles[0];
    return pack(2, pair1, pair2, kicker, 0, 0);
  }
  if (pair1) return pack(1, pair1, singles[0], singles[1], singles[2], 0);
  return pack(0, singles[0], singles[1], singles[2], singles[3], singles[4]);
}

export const categoryOf = (score: number): number => score >> 20;

export interface HandEval {
  score: number;
  category: number;
  /** Short category name, e.g. "Two Pair". */
  short: string;
  /** Full description, e.g. "Two Pair, Kings and Fives". */
  name: string;
  /** The five cards that make the hand (fewer if fewer cards were given). */
  best: number[];
}

/** Finds which 5 cards produce the given score (for highlighting at showdown). */
function bestFive(cards: number[], target: number): number[] {
  const n = cards.length;
  if (n <= 5) return cards.slice();
  const pick = new Array<number>(5);
  for (let a = 0; a < n - 4; a++)
    for (let b = a + 1; b < n - 3; b++)
      for (let c = b + 1; c < n - 2; c++)
        for (let d = c + 1; d < n - 1; d++)
          for (let e = d + 1; e < n; e++) {
            pick[0] = cards[a];
            pick[1] = cards[b];
            pick[2] = cards[c];
            pick[3] = cards[d];
            pick[4] = cards[e];
            if (scoreHand(pick, 5) === target) return pick.slice();
          }
  return cards.slice(0, 5);
}

function k(score: number, i: number): number {
  return (score >> (16 - i * 4)) & 15;
}

export function describeScore(score: number, best: number[]): string {
  const cat = categoryOf(score);
  const k1 = k(score, 0);
  const k2 = k(score, 1);
  const element = best.length ? SUIT_LABEL[suitNameOf(best[0])] : '';
  switch (cat) {
    case 8:
      return k1 === 14 ? `Royal Flush (${element})` : `Straight Flush (${element}), ${RANK_NAME[k1]}-high`;
    case 7:
      return `Four ${RANK_PLURAL[k1]}`;
    case 6:
      return `Full House, ${RANK_PLURAL[k1]} full of ${RANK_PLURAL[k2]}`;
    case 5:
      return `${element} Flush, ${RANK_NAME[k1]}-high`;
    case 4:
      return `Straight, ${RANK_NAME[k1]}-high`;
    case 3:
      return `Three ${RANK_PLURAL[k1]}`;
    case 2:
      return `Two Pair, ${RANK_PLURAL[k1]} and ${RANK_PLURAL[k2]}`;
    case 1:
      return `Pair of ${RANK_PLURAL[k1]}`;
    default:
      return k1 ? `${RANK_NAME[k1]}-high` : 'High Card';
  }
}

export function evaluateHand(cards: number[]): HandEval {
  const score = scoreHand(cards);
  const best = bestFive(cards, score);
  const category = categoryOf(score);
  return {
    score,
    category,
    short: category === 8 && k(score, 0) === 14 ? 'Royal Flush' : CATEGORY_NAMES[category],
    name: describeScore(score, best),
    best,
  };
}
