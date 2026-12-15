/**
 * Monte Carlo equity: deal out the unknown cards many times and count how
 * often a hand wins (ties count as a share). Bots use this; known cards from
 * Tide / X-Ray / Swap Hands are respected.
 */

import { scoreHand } from './evaluator';

export interface EquityInput {
  hole: number[];
  board: number[];
  /** One entry per live opponent: the cards of theirs we know (0, 1 or 2). */
  opponents: number[][];
  /** Cards known to be out of play. */
  dead?: number[];
  samples: number;
  rand: () => number;
}

const hand = new Int32Array(7);
const oppHand = new Int32Array(7);

export function estimateEquity({ hole, board, opponents, dead = [], samples, rand }: EquityInput): number {
  if (opponents.length === 0) return 1;
  const used = new Uint8Array(52);
  for (const c of hole) used[c] = 1;
  for (const c of board) used[c] = 1;
  for (const c of dead) used[c] = 1;
  for (const o of opponents) for (const c of o) used[c] = 1;
  const pool = new Int32Array(52);
  let n = 0;
  for (let c = 0; c < 52; c++) if (!used[c]) pool[n++] = c;

  const needBoard = 5 - board.length;
  const nOpp = opponents.length;
  const fullBoard = new Int32Array(5);
  for (let i = 0; i < board.length; i++) fullBoard[i] = board[i];

  let total = 0;
  for (let it = 0; it < samples; it++) {
    let drawn = 0;
    for (let b = 0; b < needBoard; b++) {
      const j = drawn + Math.floor(rand() * (n - drawn));
      const tmp = pool[drawn];
      pool[drawn] = pool[j];
      pool[j] = tmp;
      fullBoard[board.length + b] = pool[drawn++];
    }
    hand[0] = hole[0];
    hand[1] = hole[1];
    for (let i = 0; i < 5; i++) hand[2 + i] = fullBoard[i];
    const mine = scoreHand(hand, 7);

    let ties = 0;
    let lost = false;
    for (let o = 0; o < nOpp; o++) {
      const known = opponents[o];
      for (let i = 0; i < 2; i++) {
        if (i < known.length) oppHand[i] = known[i];
        else {
          const j = drawn + Math.floor(rand() * (n - drawn));
          const tmp = pool[drawn];
          pool[drawn] = pool[j];
          pool[j] = tmp;
          oppHand[i] = pool[drawn++];
        }
      }
      for (let i = 0; i < 5; i++) oppHand[2 + i] = fullBoard[i];
      const theirs = scoreHand(oppHand, 7);
      if (theirs > mine) {
        lost = true;
        break;
      }
      if (theirs === mine) ties++;
    }
    if (!lost) total += ties > 0 ? 1 / (ties + 1) : 1;
  }
  return total / samples;
}
