import { describe, expect, it } from 'vitest';
import type { BotLevel, PetId, PowerUpId, UltimateId } from '../src/config/balance';
import { decideBet, decidePower } from '../src/engine/bots';
import { act, advance, chipsInPlay, createMatch, legalActions } from '../src/engine/game';
import { POWER_UP_IDS, ULTIMATE_IDS, usePower } from '../src/engine/powers';
import { makeRng } from '../src/engine/rng';
import type { BotPersona, MatchState, PlayerSetup } from '../src/engine/types';
import { allCards } from './helpers';

const PETS: (PetId | null)[] = ['bulldog', 'phoenix', 'turtle', 'fox', null];

function botTable(n: number, seed: number, personas?: BotPersona[]): PlayerSetup[] {
  const r = makeRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const pool = POWER_UP_IDS.slice().sort(() => r() - 0.5);
    return {
      name: `Bot${i}`,
      human: false,
      character: 'knight',
      pet: PETS[Math.floor(r() * PETS.length)],
      powerUps: pool.slice(0, 3) as PowerUpId[],
      ultimate: ULTIMATE_IDS[Math.floor(r() * ULTIMATE_IDS.length)] as UltimateId,
      persona: personas?.[i] ?? { tight: r(), aggro: r(), bluff: r() * 0.2, powerLust: r() },
    };
  });
}

interface Stats {
  hands: number;
  powers: number;
  ults: number;
  winner: number;
}

function play(
  s: MatchState,
  level: BotLevel,
  seed: number,
  station: Set<number> = new Set(),
): { s: MatchState; stats: Stats } {
  const rand = makeRng(seed ^ 0x5bd1e995);
  const ctx = { rand, level };
  const start = chipsInPlay(s);
  let powers = 0;
  let ults = 0;
  for (let step = 0; step < 40000 && s.phase !== 'matchOver'; step++) {
    if (s.phase === 'betting') {
      const seat = s.toAct;
      if (station.has(seat)) {
        const l = legalActions(s, seat);
        s = act(s, seat, l.canCheck ? { kind: 'check' } : { kind: 'call' });
      } else {
        const pw = decidePower(s, seat, ctx);
        if (pw) {
          s = usePower(s, seat, pw);
          if (ULTIMATE_IDS.includes(pw.id as UltimateId)) ults++;
          else powers++;
          expect(s.toAct).toBe(seat);
        }
        s = act(s, seat, decideBet(s, seat, ctx));
      }
    } else s = advance(s);
    expect(chipsInPlay(s)).toBe(start);
    if (s.phase !== 'matchOver') expect(new Set(allCards(s)).size).toBe(52);
  }
  expect(s.phase).toBe('matchOver');
  const winner = s.players.find((p) => p.place === 1)!.seat;
  return { s, stats: { hands: s.handNo, powers, ults, winner } };
}

describe('bots', () => {
  it('play full 6-player matches with power-ups without a single illegal move', () => {
    const totals = { hands: 0, powers: 0, ults: 0 };
    const matches = 10;
    for (let m = 0; m < matches; m++) {
      const seed = 1000 + m;
      const s = createMatch(botTable(6, seed), { seed, speed: 'turbo', botLevel: 'easy' });
      const { stats } = play(s, 'easy', seed);
      totals.hands += stats.hands;
      totals.powers += stats.powers;
      totals.ults += stats.ults;
    }
    console.log(
      `avg hands/match ${(totals.hands / matches).toFixed(1)}, power-ups/match ${(totals.powers / matches).toFixed(1)}, ultimates/match ${(totals.ults / matches).toFixed(1)}`,
    );
    expect(totals.powers).toBeGreaterThan(0);
    expect(totals.ults).toBeGreaterThan(0);
  });

  it('play correctly at every difficulty and table size', () => {
    const levels: BotLevel[] = ['easy', 'normal', 'hard'];
    for (let n = 2; n <= 6; n++) {
      const level = levels[n % 3];
      const seed = 77 + n;
      const s = createMatch(botTable(n, seed), { seed, speed: 'turbo', botLevel: level });
      play(s, level, seed);
    }
  });

  it('beat a player who only checks and calls', () => {
    const steady: BotPersona = { tight: 0.5, aggro: 0.55, bluff: 0.06, powerLust: 0 };
    let wins = 0;
    const matches = 14;
    for (let m = 0; m < matches; m++) {
      const seed = 4000 + m;
      const setups = botTable(2, seed, [steady, steady]).map((p) => ({ ...p, powerUps: [], ultimate: null, pet: null }));
      const s = createMatch(setups, { seed, speed: 'normal', botLevel: 'normal' });
      const { stats } = play(s, 'normal', seed, new Set([1]));
      if (stats.winner === 0) wins++;
    }
    console.log(`bot beat the calling station in ${wins}/${matches} matches`);
    expect(wins).toBeGreaterThanOrEqual(9);
  });
});
