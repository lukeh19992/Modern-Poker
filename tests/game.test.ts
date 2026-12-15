import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { parseCards as c } from '../src/engine/cards';
import { act, advance, chipsInPlay, legalActions } from '../src/engine/game';
import type { MatchState } from '../src/engine/types';
import { allCards, newMatch, rig } from './helpers';

/** Call or check until the betting round is over, then advance until `street` (or showdown). */
function passive(s: MatchState): MatchState {
  while (s.phase === 'betting') {
    const l = legalActions(s, s.toAct);
    s = act(s, s.toAct, l.canCheck ? { kind: 'check' } : { kind: 'call' });
  }
  return s;
}

function runToEnd(s: MatchState): MatchState {
  for (let i = 0; i < 50 && s.phase !== 'handDone'; i++) {
    s = passive(s);
    if (s.phase !== 'handDone') s = advance(s);
  }
  return s;
}

describe('blinds and turn order', () => {
  it('heads-up: the dealer posts the small blind, acts first preflop and last after the flop', () => {
    let s = newMatch(2, 7);
    expect(s.sbSeat).toBe(s.dealer);
    expect(s.players[s.sbSeat].bet).toBe(10);
    expect(s.players[s.bbSeat].bet).toBe(20);
    expect(s.toAct).toBe(s.dealer);
    s = act(s, s.dealer, { kind: 'call' });
    expect(s.toAct).toBe(s.bbSeat); // big blind gets the option
    expect(legalActions(s, s.bbSeat).canRaise).toBe(true);
    s = act(s, s.bbSeat, { kind: 'check' });
    expect(s.phase).toBe('streetDone');
    s = advance(s);
    expect(s.street).toBe('flop');
    expect(s.board).toHaveLength(3);
    expect(s.toAct).toBe(s.bbSeat);
  });

  it('full table: first to act preflop is left of the big blind, after the flop left of the dealer', () => {
    let s = newMatch(5, 3);
    const n = 5;
    expect(s.sbSeat).toBe((s.dealer + 1) % n);
    expect(s.bbSeat).toBe((s.dealer + 2) % n);
    expect(s.toAct).toBe((s.dealer + 3) % n);
    s = passive(s);
    s = advance(s);
    expect(s.toAct).toBe(s.sbSeat);
  });

  it('every hole card and board card is unique', () => {
    let s = newMatch(6, 11);
    s = runToEnd(s);
    const s2 = newMatch(6, 12);
    for (const st of [s2]) {
      const cards = allCards(st);
      expect(new Set(cards).size).toBe(52);
    }
  });

  it('moves the button and raises the blinds on schedule', () => {
    let s = newMatch(3, 21);
    const first = s.dealer;
    s = runToEnd(s);
    s = advance(s);
    expect(s.handNo).toBe(2);
    expect(s.dealer).toBe((first + 1) % 3);
    const per = BALANCE.table.handsPerLevel.normal;
    while (s.handNo <= per) {
      s = runToEnd(s);
      s = advance(s);
      if (s.phase === 'matchOver') break;
    }
    expect(s.bb).toBe(BALANCE.table.blindLevels[1][1]);
    expect(s.events.some((e) => e.t === 'blindsUp')).toBe(true);
  });
});

describe('raising rules', () => {
  it('enforces the minimum raise', () => {
    let s = newMatch(3, 1);
    const first = s.toAct;
    expect(legalActions(s, first).minTo).toBe(40);
    expect(() => act(s, first, { kind: 'raise', to: 30 })).toThrow();
    s = act(s, first, { kind: 'raise', to: 60 });
    expect(s.minRaise).toBe(40);
    expect(legalActions(s, s.toAct).minTo).toBe(100);
  });

  it('a short all-in does not reopen raising for players who already acted', () => {
    let s = newMatch(4, 5);
    const utg = s.toAct;
    const D = s.dealer;
    const SB = s.sbSeat;
    const BB = s.bbSeat;
    s.players[SB].stack = 140; // can reach 150 total
    s = act(s, utg, { kind: 'raise', to: 100 });
    s = act(s, D, { kind: 'call' });
    s = act(s, SB, { kind: 'allin' });
    expect(s.players[SB].bet).toBe(150);
    expect(s.currentBet).toBe(150);
    expect(s.minRaise).toBe(80);
    expect(legalActions(s, BB).canRaise).toBe(true); // hasn't acted yet
    s = act(s, BB, { kind: 'fold' });
    const l = legalActions(s, utg);
    expect(l.canCall).toBe(true);
    expect(l.callAmount).toBe(50);
    expect(l.canRaise).toBe(false);
  });

  it('short all-ins that add up to a full raise do reopen raising', () => {
    let s = newMatch(4, 5);
    const utg = s.toAct;
    const D = s.dealer;
    const SB = s.sbSeat;
    const BB = s.bbSeat;
    s.players[SB].stack = 140;
    s.players[BB].stack = 180;
    s = act(s, utg, { kind: 'raise', to: 100 });
    s = act(s, D, { kind: 'call' });
    s = act(s, SB, { kind: 'allin' }); // 150
    s = act(s, BB, { kind: 'allin' }); // 200: +100 over the 100 utg faced
    expect(legalActions(s, utg).canRaise).toBe(true);
  });

  it('cannot raise when everyone else is all-in', () => {
    let s = newMatch(2, 9);
    const other = s.bbSeat;
    s.players[other].stack = 100;
    s = act(s, s.dealer, { kind: 'raise', to: 60 });
    s = act(s, other, { kind: 'allin' });
    const l = legalActions(s, s.dealer);
    expect(l.canRaise).toBe(false);
    expect(l.canCall).toBe(true);
  });
});

describe('winning pots', () => {
  it('everyone folds: the last player wins the blinds and the uncalled bet comes back', () => {
    let s = newMatch(3, 2);
    const before = s.players.map((p) => p.stack + p.total);
    const raiser = s.toAct;
    s = act(s, raiser, { kind: 'raise', to: 80 });
    s = act(s, s.toAct, { kind: 'fold' });
    s = act(s, s.toAct, { kind: 'fold' });
    expect(s.phase).toBe('handDone');
    expect(s.result?.uncontested).toBe(true);
    expect(s.players[raiser].stack).toBe(before[raiser] + 30);
    expect(chipsInPlay(s)).toBe(3000);
  });

  it('splits the pot when the board plays', () => {
    let s = newMatch(2, 4);
    s = rig(s, { 0: c('2f 3w'), 1: c('2e 3a') }, c('Af Kw Qe Ja Tf'));
    s = runToEnd(s);
    expect(s.result?.pots[0].winners.sort()).toEqual([0, 1]);
    expect(s.players[0].stack).toBe(1000);
    expect(s.players[1].stack).toBe(1000);
  });

  it('pays the main pot and the side pot to different players', () => {
    let s = newMatch(3, 8);
    // Seat order is whatever the dealer is; give seat-specific hands.
    s = rig(s, { 0: c('Af Aw'), 1: c('Kf Kw'), 2: c('7e 2a') }, c('Ae Ke 9w 5f 3e'));
    // Seat 0 is short: 200 chips total.
    const p0 = s.players[0];
    const shortTotal = 200;
    p0.stack = shortTotal - p0.total;
    // Everyone goes all-in or calls.
    while (s.phase === 'betting') {
      const seat = s.toAct;
      const l = legalActions(s, seat);
      if (seat === 2) s = act(s, seat, l.canCheck ? { kind: 'check' } : { kind: 'call' });
      else s = act(s, seat, l.canRaise ? { kind: 'allin' } : { kind: 'call' });
    }
    s = runToEnd(s);
    const res = s.result!;
    expect(res.pots.length).toBe(2);
    expect(res.pots[0].winners).toEqual([0]); // trips aces take the main pot
    expect(res.pots[1].winners).toEqual([1]); // trips kings take the side pot
    expect(res.won[0]).toBe(res.pots[0].amount);
    const total = s.players.reduce((a, p) => a + p.stack, 0);
    expect(total).toBe(3000 - (1000 - shortTotal));
  });

  it('reveals hands and runs the board out when players are all-in', () => {
    let s = newMatch(2, 13);
    s = act(s, s.dealer, { kind: 'allin' });
    s = act(s, s.bbSeat, { kind: 'call' });
    expect(s.phase).toBe('streetDone');
    s = advance(s);
    expect(s.runout).toBe(true);
    expect(s.events.filter((e) => e.t === 'reveal')).toHaveLength(2);
    expect(s.phase).toBe('streetDone');
    s = advance(s);
    s = advance(s);
    expect(s.board).toHaveLength(5);
    s = advance(s);
    expect(s.phase).toBe('showdown');
    s = advance(s);
    expect(s.phase).toBe('handDone');
  });
});

describe('busting out and finishing a match', () => {
  it('assigns places and ends when one player is left', () => {
    let s = newMatch(3, 31);
    const bb = s.bbSeat;
    const [x, y] = [0, 1, 2].filter((seat) => seat !== bb);
    s = rig(s, { [bb]: c('Af Aw'), [x]: c('7e 2a'), [y]: c('8e 3a') }, c('Ae Ka 9w 5f Je'));
    while (s.phase === 'betting') {
      const l = legalActions(s, s.toAct);
      s = act(s, s.toAct, l.canRaise ? { kind: 'allin' } : { kind: 'call' });
    }
    s = runToEnd(s);
    expect(s.result?.won[bb]).toBe(3000);
    s = advance(s);
    expect(s.phase).toBe('matchOver');
    expect(s.players[bb].place).toBe(1);
    expect([s.players[x].place, s.players[y].place].sort()).toEqual([2, 3]);
    expect(s.events.filter((e) => e.t === 'bust')).toHaveLength(2);
  });

  it('plays whole matches to a single winner without losing chips', () => {
    for (let seed = 1; seed <= 4; seed++) {
      let s = newMatch(4, seed * 101);
      const start = chipsInPlay(s);
      let guard = 0;
      while (s.phase !== 'matchOver' && guard++ < 20000) {
        if (s.phase === 'betting') {
          const l = legalActions(s, s.toAct);
          const r = (s.seq * 7919 + guard) % 10;
          let a: Parameters<typeof act>[2];
          if (r < 2 && l.canFold) a = { kind: 'fold' };
          else if (r < 4 && l.canRaise) a = { kind: 'allin' };
          else if (r < 6 && l.canRaise) a = { kind: 'raise', to: l.minTo };
          else a = l.canCheck ? { kind: 'check' } : { kind: 'call' };
          s = act(s, s.toAct, a);
        } else s = advance(s);
        expect(chipsInPlay(s)).toBe(start);
        for (const p of s.players) expect(p.stack).toBeGreaterThanOrEqual(0);
      }
      expect(s.phase).toBe('matchOver');
      const places = s.players.map((p) => p.place).sort();
      expect(places).toEqual([1, 2, 3, 4]);
    }
  });
});

describe('pets', () => {
  it('Phoenix refunds energy for folding before the flop', () => {
    let s = newMatch(3, 17, { pets: [null, null, null] });
    const seat = s.toAct;
    s.players[seat].pet = 'phoenix';
    const before = s.players[seat].energy;
    s = act(s, seat, { kind: 'fold' });
    expect(s.players[seat].energy).toBe(before + BALANCE.pets.phoenixPreflopFoldEnergy);
    expect(s.events.some((e) => e.t === 'energy')).toBe(true);
  });

  it('Turtle starts shielded and Bulldog starts with a block', () => {
    const s = newMatch(2, 3, { pets: ['turtle', 'bulldog'] });
    expect(s.players[0].shield).toBe(true);
    expect(s.players[1].bulldogBlocks).toBe(1);
  });
});
