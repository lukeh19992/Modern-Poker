/**
 * Side pots. Given what each seat put in this hand and who is still live,
 * split the chips into a main pot and side pots with the right eligibility.
 */

export interface Pot {
  amount: number;
  /** Seats that can win this pot. */
  eligible: number[];
}

/**
 * @param contrib chips each seat put in this hand (uncalled bets already returned)
 * @param live    true for seats still in the hand (not folded)
 */
export function buildPots(contrib: number[], live: boolean[]): Pot[] {
  const rem = contrib.slice();
  const pots: Pot[] = [];
  for (let guard = 0; guard < 32; guard++) {
    let left = 0;
    for (const v of rem) left += v;
    if (left <= 0) break;

    let level = Infinity;
    for (let i = 0; i < rem.length; i++) {
      if (live[i] && rem[i] > 0 && rem[i] < level) level = rem[i];
    }
    if (level === Infinity) {
      // Only dead money is left (folded players' chips): it goes to the last pot.
      if (pots.length) pots[pots.length - 1].amount += left;
      else {
        const eligible = live.map((l, i) => (l ? i : -1)).filter((i) => i >= 0);
        pots.push({ amount: left, eligible });
      }
      break;
    }

    let amount = 0;
    const eligible: number[] = [];
    for (let i = 0; i < rem.length; i++) {
      if (rem[i] <= 0) continue;
      if (live[i]) eligible.push(i);
      const take = Math.min(rem[i], level);
      amount += take;
      rem[i] -= take;
    }
    const prev = pots[pots.length - 1];
    if (prev && sameSeats(prev.eligible, eligible)) prev.amount += amount;
    else pots.push({ amount, eligible });
  }
  return pots;
}

function sameSeats(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Split one pot between tied winners. Odd chips go one at a time to winners
 * in seat order starting left of the dealer.
 */
export function splitPot(amount: number, winners: number[], dealer: number, seats: number): Map<number, number> {
  const order = winners
    .slice()
    .sort((a, b) => ((a - dealer - 1 + seats) % seats) - ((b - dealer - 1 + seats) % seats));
  const share = Math.floor(amount / order.length);
  let odd = amount - share * order.length;
  const out = new Map<number, number>();
  for (const s of order) {
    out.set(s, share + (odd > 0 ? 1 : 0));
    if (odd > 0) odd--;
  }
  return out;
}
