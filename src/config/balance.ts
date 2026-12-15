/**
 * BALANCE CONFIG
 * Every tunable number in the game lives here: energy, costs, cooldowns,
 * blinds, rewards, prices, unlock levels and bot behaviour.
 * Change a number, rebuild, and the whole game follows.
 */

export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export const ALL_STREETS: Street[] = ['preflop', 'flop', 'turn', 'river'];

export type PowerUpId = 'fire' | 'earthquake' | 'tide' | 'gust' | 'shield';
export type UltimateId = 'swapHands' | 'mulliganCurse' | 'xray' | 'luckyStreak';
export type PetId = 'bulldog' | 'phoenix' | 'turtle' | 'fox';
export type CharacterId = 'knight' | 'archer' | 'fireSpirit' | 'iceMage' | 'windSpirit' | 'rockGolem';
export type TableSpeed = 'normal' | 'turbo';
export type BotLevel = 'easy' | 'normal' | 'hard';

/**
 * Who can be targeted while all-in.
 * 'peekOnly' = Tide and X-Ray can look at an all-in player's cards, but nothing can swap or replace them.
 * 'all'      = every effect works on all-in players.
 * 'none'     = all-in players can't be targeted at all.
 */
export type AllInTargeting = 'peekOnly' | 'all' | 'none';

export const BALANCE = {
  table: {
    startingStack: 1000,
    /** [small blind, big blind] per level. The last level repeats. */
    blindLevels: [
      [10, 20], [15, 30], [25, 50], [40, 80], [60, 120], [100, 200], [150, 300],
      [250, 500], [400, 800], [600, 1200], [1000, 2000], [1500, 3000], [2500, 5000], [4000, 8000],
    ] as [number, number][],
    /** How many hands are played before the blinds go up. */
    handsPerLevel: { normal: 6, turbo: 4 } as Record<TableSpeed, number>,
    minPlayers: 2,
    maxPlayers: 6,
  },

  energy: {
    /** Energy at the start of a match (one hand's worth is added before hand 1). */
    start: 2,
    perHand: 1,
    max: 10,
  },

  /** Power-ups: in-match items paid for with energy. */
  powerUps: {
    fire: { cost: 5, streets: ['river'] as Street[] },
    earthquake: { cost: 5, streets: ['flop'] as Street[] },
    tide: { cost: 3, streets: ALL_STREETS },
    gust: { cost: 3, streets: ALL_STREETS },
    shield: { cost: 2, streets: ALL_STREETS },
  } as Record<PowerUpId, { cost: number; streets: Street[] }>,

  /** Max power-ups one player can use per street. */
  powerUpsPerStreet: 1,
  /** How many power-ups a loadout holds. Loadouts are public, so opponents can play around them. */
  loadoutSize: 3,
  /** When Fire or Earthquake changes the board, everyone who already acted this street acts again. */
  boardChangeReopensAction: true,
  allInTargeting: 'peekOnly' as AllInTargeting,

  /** Ultimates (level-up abilities): strongest effects, strictest limits. */
  ultimates: {
    swapHands: { cooldownHands: 15, streets: ['preflop'] as Street[] },
    mulliganCurse: { cooldownHands: 10, streets: ['preflop'] as Street[] },
    xray: { cooldownHands: 10, streets: ALL_STREETS },
    luckyStreak: { cooldownHands: 8, streets: ALL_STREETS },
  } as Record<UltimateId, { cooldownHands: number; streets: Street[] }>,
  /** First hand number on which ultimates can be used. */
  ultimateFirstHand: 2,
  luckyStreakBonusXp: 40,

  pets: {
    /** Bulldog blocks this many Swap Hands / Mulligan Curse effects per match. */
    bulldogBlocksPerMatch: 1,
    /** Phoenix refunds this much energy when you fold before the flop. */
    phoenixPreflopFoldEnergy: 0.5,
    /** Turtle starts every match with a Shield up. */
    turtleStartsShielded: true,
    /** Fox adds this share to coins earned from matches. */
    foxCoinBonus: 0.2,
  },

  progression: {
    xpPerHandPlayed: 2,
    xpPerPotWon: 6,
    /** XP for finishing 1st, 2nd, 3rd... */
    placementXp: [70, 40, 25, 15, 10, 8],
    placementCoins: [120, 70, 45, 30, 25, 20],
    /** Size of the table scales rewards a little: bigger tables pay more. */
    tableSizeRewardBonus: { 2: 0.6, 3: 0.8, 4: 1, 5: 1.1, 6: 1.25 } as Record<number, number>,
    /** XP needed to go from level L to L+1 is levelXpBase + (L - 1) * levelXpStep. */
    levelXpBase: 120,
    levelXpStep: 60,
    maxLevel: 30,
    levelUpCoins: 100,
    levelUpGems: 5,
  },

  /** Level at which each power-up / ultimate becomes available. */
  unlockLevels: {
    powerUps: { tide: 1, gust: 1, shield: 1, fire: 2, earthquake: 3 } as Record<PowerUpId, number>,
    ultimates: { luckyStreak: 1, xray: 2, mulliganCurse: 4, swapHands: 6 } as Record<UltimateId, number>,
  },

  shop: {
    characters: { knight: 0, archer: 300, iceMage: 500, fireSpirit: 800, windSpirit: 800, rockGolem: 1200 } as Record<CharacterId, number>,
    pets: { bulldog: 0, phoenix: 400, turtle: 450, fox: 600 } as Record<PetId, number>,
    chests: {
      silver: { coins: 150, gems: 0 },
      gold: { coins: 400, gems: 0 },
      magic: { coins: 0, gems: 30 },
    },
  },

  /** What each chest can contain. Odds are shown to players in the shop. */
  chests: {
    wooden: { coins: [25, 45], gemChance: 0.08, gems: [1, 3], itemChance: 0.04 },
    silver: { coins: [60, 110], gemChance: 0.2, gems: [2, 5], itemChance: 0.12 },
    gold: { coins: [150, 260], gemChance: 0.45, gems: [3, 8], itemChance: 0.3 },
    magic: { coins: [250, 400], gemChance: 1, gems: [5, 10], itemChance: 1 },
  } as Record<ChestId, { coins: [number, number]; gemChance: number; gems: [number, number]; itemChance: number }>,

  /** Coins you get instead when a chest rolls an item you already own everything of. */
  duplicateItemCoins: 150,

  bots: {
    /** Monte Carlo samples per decision. More = stronger and slower. */
    equitySamples: { easy: 120, normal: 320, hard: 700 } as Record<BotLevel, number>,
    /** Extra randomness in decisions (0 = robotic). */
    noise: { easy: 0.14, normal: 0.07, hard: 0.03 } as Record<BotLevel, number>,
    /** How long bots "think", in milliseconds, before acting. */
    thinkMs: [650, 1400] as [number, number],
  },

  /** Pacing of the table, in milliseconds (multiplied by the speed setting). */
  timing: {
    afterStreet: 700,
    allInRunout: 1300,
    showdownReveal: 900,
    handResult: 2600,
    afterPower: 1100,
  },
};

export type ChestId = 'wooden' | 'silver' | 'gold' | 'magic';

export function xpForLevel(level: number): number {
  const p = BALANCE.progression;
  return p.levelXpBase + (level - 1) * p.levelXpStep;
}

export function blindsForHand(handNo: number, speed: TableSpeed): { level: number; sb: number; bb: number } {
  const per = BALANCE.table.handsPerLevel[speed];
  const levels = BALANCE.table.blindLevels;
  const level = Math.min(Math.floor(Math.max(0, handNo - 1) / per), levels.length - 1);
  const [sb, bb] = levels[level];
  return { level, sb, bb };
}
