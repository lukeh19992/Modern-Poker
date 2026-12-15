import { describe, expect, it } from 'vitest';
import { BALANCE, type Street } from '../src/config/balance';
import { act, advance, chipsInPlay, legalActions } from '../src/engine/game';
import { POWER_UP_IDS, powerOptions, usePower } from '../src/engine/powers';
import type { MatchState, PowerUse } from '../src/engine/types';
import { allCards, newMatch } from './helpers';

const ORDER: Street[] = ['preflop', 'flop', 'turn', 'river'];

/** Check/call until the given street is open for betting. */
function toStreet(s: MatchState, street: Street): MatchState {
  while (!(s.street === street && s.phase === 'betting')) {
    if (s.phase === 'betting') {
      const l = legalActions(s, s.toAct);
      s = act(s, s.toAct, l.canCheck ? { kind: 'check' } : { kind: 'call' });
    } else if (s.phase === 'streetDone') s = advance(s);
    else throw new Error(`Stuck in ${s.phase} before ${street}`);
    if (ORDER.indexOf(s.street) > ORDER.indexOf(street)) throw new Error('Went past the street');
  }
  return s;
}

function opt(s: MatchState, seat: number, id: string) {
  return powerOptions(s, seat).find((o) => o.id === id)!;
}

function fill(s: MatchState, energy = 10): MatchState {
  for (const p of s.players) p.energy = energy;
  return s;
}

const everyPower = { powerUps: Array.from({ length: 6 }, () => ['fire', 'earthquake', 'tide'] as const).map((x) => [...x]) };

describe('energy', () => {
  it('starts low and fills one per hand up to the cap', () => {
    let s = newMatch(2, 1);
    expect(s.players[0].energy).toBe(BALANCE.energy.start + BALANCE.energy.perHand);
    s.players[0].energy = BALANCE.energy.max - 0.5;
    s = act(s, s.toAct, { kind: 'fold' });
    s = advance(s);
    expect(s.players[0].energy).toBe(BALANCE.energy.max);
  });
});

describe('power-up limits', () => {
  it('only works on your own turn', () => {
    const s = fill(newMatch(3, 2));
    const notMe = (s.toAct + 1) % 3;
    const o = opt(s, notMe, 'shield');
    expect(o.usable).toBe(false);
    expect(o.reason).toBe('Wait for your turn');
    expect(() => usePower(s, notMe, { id: 'shield' })).toThrow();
  });

  it('allows one power-up per street, then resets on the next street', () => {
    let s = fill(newMatch(2, 3));
    const me = s.toAct;
    s = usePower(s, me, { id: 'shield' });
    expect(opt(s, me, 'tide').usable).toBe(false);
    expect(opt(s, me, 'tide').reason).toBe('One power-up per street');
    s = toStreet(s, 'flop');
    s = fill(s);
    // whoever acts first on the flop
    expect(opt(s, s.toAct, 'tide').usable).toBe(true);
  });

  it('needs enough energy', () => {
    const s = newMatch(2, 4);
    s.players[s.toAct].energy = 2;
    expect(opt(s, s.toAct, 'tide').reason).toBe('Needs 3 energy');
  });

  it('nothing can be played once betting on the street is closed', () => {
    let s = fill(newMatch(2, 5, everyPower));
    s = toStreet(s, 'river');
    while (s.phase === 'betting') s = act(s, s.toAct, { kind: 'check' });
    expect(s.phase).toBe('streetDone');
    for (const p of s.players) for (const o of powerOptions(s, p.seat)) expect(o.usable).toBe(false);
  });
});

describe('Tide and Shield', () => {
  it('Tide shows one of the target’s cards to the user only', () => {
    let s = fill(newMatch(2, 6));
    const me = s.toAct;
    const opp = 1 - me;
    s = usePower(s, me, { id: 'tide', target: opp });
    expect(s.players[me].energy).toBe(10 - BALANCE.powerUps.tide.cost);
    const seen = s.players[me].knows[opp];
    expect(seen).toHaveLength(1);
    expect(s.players[opp].hole).toContain(seen[0]);
    const ev = s.events.find((e) => e.t === 'power');
    expect(ev && ev.t === 'power' && ev.secret?.seats).toEqual([me]);
  });

  it('Shield blocks the next effect aimed at you and is used up', () => {
    let s = fill(newMatch(2, 7));
    const me = s.toAct;
    const opp = 1 - me;
    s.players[opp].shield = true;
    s = usePower(s, me, { id: 'tide', target: opp });
    expect(s.players[opp].shield).toBe(false);
    expect(s.players[me].knows[opp]).toBeUndefined();
    expect(s.players[me].energy).toBe(10 - BALANCE.powerUps.tide.cost);
    const ev = s.events.find((e) => e.t === 'power');
    expect(ev && ev.t === 'power' && ev.blocked).toBe('shield');
  });

  it('can’t put up a second shield', () => {
    let s = fill(newMatch(2, 8));
    s.players[s.toAct].shield = true;
    expect(opt(s, s.toAct, 'shield').reason).toBe('Shield already up');
  });
});

describe('board effects', () => {
  it('Fire only works on the river, replaces it, and reopens the action', () => {
    let s = fill(newMatch(3, 9, everyPower));
    expect(opt(s, s.toAct, 'fire').reason).toBe('River only');
    s = toStreet(s, 'river');
    s = fill(s);
    const first = s.toAct;
    s = act(s, first, { kind: 'check' });
    const second = s.toAct;
    const old = s.board[4];
    s = usePower(s, second, { id: 'fire' });
    expect(s.board[4]).not.toBe(old);
    expect(s.burned).toContain(old);
    expect(s.players[first].acted).toBe(false);
    expect(s.toAct).toBe(second);
    expect(new Set(allCards(s)).size).toBe(52);
    // Second checks; the third player and then the first player both act again.
    s = act(s, second, { kind: 'check' });
    const third = s.toAct;
    expect(third).not.toBe(second);
    s = act(s, third, { kind: 'check' });
    expect(s.toAct).toBe(first);
    s = act(s, first, { kind: 'check' });
    expect(s.phase).toBe('streetDone');
  });

  it('a player who already bet may raise after the board changes', () => {
    let s = fill(newMatch(2, 10, everyPower));
    s = toStreet(s, 'river');
    s = fill(s);
    const first = s.toAct;
    s = act(s, first, { kind: 'raise', to: s.bb * 2 });
    const second = s.toAct;
    s = usePower(s, second, { id: 'fire' });
    s = act(s, second, { kind: 'call' });
    expect(s.phase).toBe('betting');
    expect(s.toAct).toBe(first);
    expect(legalActions(s, first).canRaise).toBe(true);
  });

  it('Earthquake only works on the flop and deals a fresh flop from a reshuffled deck', () => {
    let s = fill(newMatch(2, 11, everyPower));
    expect(opt(s, s.toAct, 'earthquake').reason).toBe('Flop only');
    s = toStreet(s, 'flop');
    s = fill(s);
    const old = s.board.slice();
    s = usePower(s, s.toAct, { id: 'earthquake' });
    expect(s.board).toHaveLength(3);
    const ev = s.events.find((e) => e.t === 'power');
    expect(ev && ev.t === 'power' && ev.board?.removed).toEqual(old);
    expect(new Set(allCards(s)).size).toBe(52);
  });
});

describe('Gust', () => {
  it('swaps the chosen hole card for the top of the deck', () => {
    let s = fill(newMatch(2, 12));
    const me = s.toAct;
    const keep = s.players[me].hole[0];
    const toss = s.players[me].hole[1];
    s = usePower(s, me, { id: 'gust', cardIndex: 1 });
    expect(s.players[me].hole[0]).toBe(keep);
    expect(s.players[me].hole[1]).not.toBe(toss);
    expect(s.burned).toContain(toss);
    expect(new Set(allCards(s)).size).toBe(52);
  });

  it('forgets cards others had peeked once they are gone', () => {
    let s = fill(newMatch(2, 13));
    const me = s.toAct;
    const opp = 1 - me;
    const old = s.players[me].hole[0];
    s.players[opp].knows[me] = [old];
    s = usePower(s, me, { id: 'gust', cardIndex: 0 });
    expect(s.players[opp].knows[me]).toEqual([]);
  });
});

describe('ultimates', () => {
  function ready(s: MatchState) {
    for (const p of s.players) p.ultReadyHand = 0;
    return s;
  }

  it('are not ready on the first hand', () => {
    const s = newMatch(2, 14, { ultimates: ['xray', 'xray'] });
    expect(opt(s, s.toAct, 'xray').reason).toMatch(/Ready in/);
  });

  it('Swap Hands trades hands preflop and both players learn what the other holds', () => {
    let s = ready(newMatch(2, 15, { ultimates: ['swapHands', 'swapHands'] }));
    const me = s.toAct;
    const opp = 1 - me;
    const mine = s.players[me].hole.slice();
    const theirs = s.players[opp].hole.slice();
    s = usePower(s, me, { id: 'swapHands' });
    expect(s.players[me].hole).toEqual(theirs);
    expect(s.players[opp].hole).toEqual(mine);
    expect(s.players[me].knows[opp]).toEqual(mine);
    expect(s.players[opp].knows[me]).toEqual(theirs);
    expect(opt(s, me, 'swapHands').cooldownLeft).toBe(BALANCE.ultimates.swapHands.cooldownHands + s.handNo - s.handNo);
  });

  it('Bulldog blocks a hand swap once per match', () => {
    let s = ready(newMatch(2, 16, { ultimates: ['swapHands', 'swapHands'], pets: [null, null] }));
    const me = s.toAct;
    const opp = 1 - me;
    s.players[opp].pet = 'bulldog';
    s.players[opp].bulldogBlocks = 1;
    const theirs = s.players[opp].hole.slice();
    s = usePower(s, me, { id: 'swapHands' });
    expect(s.players[opp].hole).toEqual(theirs);
    expect(s.players[opp].bulldogBlocks).toBe(0);
  });

  it('Mulligan Curse can’t hit an all-in player, but X-Ray can peek at one', () => {
    let s = ready(newMatch(3, 17, { ultimates: ['mulliganCurse', 'mulliganCurse', 'mulliganCurse'] }));
    const shover = s.toAct;
    s = act(s, shover, { kind: 'allin' });
    const me = s.toAct;
    const curse = opt(s, me, 'mulliganCurse');
    expect(curse.targets).not.toContain(shover);
    expect(curse.targets.length).toBe(1);
    s.players[me].ultimate = 'xray';
    expect(opt(s, me, 'xray').targets).toContain(shover);
    const victim = curse.targets[0];
    s.players[me].ultimate = 'mulliganCurse';
    const before = s.players[victim].hole.slice();
    s = usePower(s, me, { id: 'mulliganCurse' });
    expect(s.players[victim].hole).not.toEqual(before);
    expect(new Set(allCards(s)).size).toBe(52);
  });

  it('X-Ray shows both of the target’s cards', () => {
    let s = ready(newMatch(2, 18, { ultimates: ['xray', 'xray'] }));
    const me = s.toAct;
    const opp = 1 - me;
    s = usePower(s, me, { id: 'xray', target: opp });
    expect(s.players[me].knows[opp].sort()).toEqual(s.players[opp].hole.slice().sort());
  });

  it('Lucky Streak pays bonus XP on the next pot won', () => {
    let s = ready(newMatch(2, 19, { ultimates: ['luckyStreak', 'luckyStreak'] }));
    const me = s.toAct;
    s = usePower(s, me, { id: 'luckyStreak' });
    s = act(s, me, { kind: 'raise', to: 60 });
    s = act(s, s.toAct, { kind: 'fold' });
    expect(s.result?.luckyPaid).toEqual([me]);
    expect(s.players[me].stats.luckyXp).toBe(BALANCE.luckyStreakBonusXp);
    expect(s.players[me].luckyStreak).toBe(false);
  });
});

describe('random play with every power-up never breaks the game', () => {
  it('keeps chips and cards consistent across many hands', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let m = 0; m < 6; m++) {
      let s = newMatch(3 + (m % 4), 500 + m, {
        powerUps: Array.from({ length: 6 }, (_, i) => [POWER_UP_IDS[i % 5], POWER_UP_IDS[(i + 1) % 5], POWER_UP_IDS[(i + 2) % 5]]),
        ultimates: ['swapHands', 'mulliganCurse', 'xray', 'luckyStreak', 'swapHands', 'xray'],
        pets: ['bulldog', 'phoenix', 'turtle', 'fox', null, 'bulldog'],
      });
      const start = chipsInPlay(s);
      for (let step = 0; step < 4000 && s.phase !== 'matchOver'; step++) {
        if (s.phase === 'betting') {
          const seat = s.toAct;
          const usable = powerOptions(s, seat).filter((o) => o.usable);
          if (usable.length && rnd() < 0.5) {
            const o = usable[Math.floor(rnd() * usable.length)];
            const use: PowerUse = { id: o.id };
            if (o.needsTarget) use.target = o.targets[Math.floor(rnd() * o.targets.length)];
            if (o.needsCard) use.cardIndex = rnd() < 0.5 ? 0 : 1;
            s = usePower(s, seat, use);
          } else {
            const l = legalActions(s, seat);
            const r = rnd();
            if (r < 0.15 && l.canFold) s = act(s, seat, { kind: 'fold' });
            else if (r < 0.3 && l.canRaise) s = act(s, seat, { kind: 'raise', to: l.minTo });
            else if (r < 0.36 && l.canRaise) s = act(s, seat, { kind: 'allin' });
            else s = act(s, seat, l.canCheck ? { kind: 'check' } : { kind: 'call' });
          }
        } else s = advance(s);
        expect(chipsInPlay(s)).toBe(start);
        if (s.phase !== 'matchOver') expect(new Set(allCards(s)).size).toBe(52);
        for (const p of s.players) {
          expect(p.energy).toBeLessThanOrEqual(BALANCE.energy.max);
          expect(p.energy).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});
