import { describe, expect, it } from 'vitest';
import { buildPots, splitPot } from '../src/engine/pots';

describe('side pots', () => {
  it('makes one pot when everyone put in the same', () => {
    expect(buildPots([100, 100, 100], [true, true, true])).toEqual([{ amount: 300, eligible: [0, 1, 2] }]);
  });

  it('builds a side pot when a short stack is all-in', () => {
    const pots = buildPots([50, 200, 200], [true, true, true]);
    expect(pots).toEqual([
      { amount: 150, eligible: [0, 1, 2] },
      { amount: 300, eligible: [1, 2] },
    ]);
  });

  it('builds several side pots', () => {
    const pots = buildPots([50, 120, 300, 300], [true, true, true, true]);
    expect(pots).toEqual([
      { amount: 200, eligible: [0, 1, 2, 3] },
      { amount: 210, eligible: [1, 2, 3] },
      { amount: 360, eligible: [2, 3] },
    ]);
    expect(pots.reduce((a, p) => a + p.amount, 0)).toBe(770);
  });

  it('puts folded players’ chips in as dead money without making them eligible', () => {
    const pots = buildPots([100, 300, 200], [true, true, false]);
    expect(pots).toEqual([
      { amount: 300, eligible: [0, 1] },
      { amount: 300, eligible: [1] },
    ]);
  });

  it('never loses chips', () => {
    for (let i = 0; i < 500; i++) {
      const n = 2 + (i % 5);
      const contrib = Array.from({ length: n }, () => Math.floor(Math.random() * 500));
      const live = contrib.map(() => Math.random() > 0.3);
      if (!live.some(Boolean)) live[0] = true;
      const pots = buildPots(contrib, live);
      expect(pots.reduce((a, p) => a + p.amount, 0)).toBe(contrib.reduce((a, b) => a + b, 0));
      for (const p of pots) for (const s of p.eligible) expect(live[s]).toBe(true);
    }
  });
});

describe('splitting a pot', () => {
  it('splits evenly', () => {
    expect([...splitPot(300, [1, 2], 0, 4).entries()].sort()).toEqual([
      [1, 150],
      [2, 150],
    ]);
  });

  it('gives the odd chip to the first winner left of the dealer', () => {
    const m = splitPot(101, [0, 2], 1, 4); // left of dealer(1): seat 2 first, then 0
    expect(m.get(2)).toBe(51);
    expect(m.get(0)).toBe(50);
  });
});
