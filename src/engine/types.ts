import type {
  BotLevel,
  CharacterId,
  PetId,
  PowerUpId,
  Street,
  TableSpeed,
  UltimateId,
} from '../config/balance';

export type Phase = 'betting' | 'streetDone' | 'showdown' | 'handDone' | 'matchOver';

export type BetAction =
  | { kind: 'fold' }
  | { kind: 'check' }
  | { kind: 'call' }
  | { kind: 'raise'; to: number }
  | { kind: 'allin' };

export type ActKind = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin';

export interface BotPersona {
  /** 0 loose .. 1 tight */
  tight: number;
  /** 0 passive .. 1 aggressive */
  aggro: number;
  /** chance of a pure bluff when it fits */
  bluff: number;
  /** 0 hoards energy .. 1 uses power-ups eagerly */
  powerLust: number;
}

export interface PlayerSetup {
  name: string;
  human: boolean;
  character: CharacterId;
  pet: PetId | null;
  powerUps: PowerUpId[];
  ultimate: UltimateId | null;
  persona?: BotPersona;
}

export interface PlayerStats {
  handsPlayed: number;
  potsWon: number;
  chipsWon: number;
  biggestPot: number;
  powerUpsUsed: number;
  ultimatesUsed: number;
  luckyXp: number;
  bestHand: number;
}

export interface Player extends PlayerSetup {
  seat: number;
  stack: number;
  hole: number[];
  folded: boolean;
  allIn: boolean;
  /** Busted out of the match. */
  out: boolean;
  /** Chips put in on the current street. */
  bet: number;
  /** Chips put in this hand. */
  total: number;
  /** True once the player has acted since the last bet/raise they face. */
  acted: boolean;
  /** Current bet level when this player last acted this street (-1 = not yet). Used for the re-raise rule. */
  actedAt: number;
  energy: number;
  usedPowerThisStreet: boolean;
  shield: boolean;
  bulldogBlocks: number;
  /** Hand number from which the ultimate can be used again. */
  ultReadyHand: number;
  luckyStreak: boolean;
  /** Cards of other seats this player knows this hand (from Tide, X-Ray, Swap Hands). */
  knows: Record<number, number[]>;
  /** Cards shown face up to everyone (showdown / all-in). */
  revealed: boolean;
  startStack: number;
  /** Finishing place once out (1 = winner). 0 while still playing. */
  place: number;
  lastAct: { kind: ActKind; amount: number } | null;
  stats: PlayerStats;
}

export type GameEvent = { seq: number } & (
  | { t: 'hand'; hand: number; dealer: number; sbSeat: number; bbSeat: number; sb: number; bb: number; level: number }
  | { t: 'blindsUp'; level: number; sb: number; bb: number }
  | { t: 'post'; seat: number; amount: number; blind: 'sb' | 'bb' }
  | { t: 'act'; seat: number; kind: ActKind; amount: number; to: number }
  | { t: 'street'; street: Street; cards: number[] }
  | {
      t: 'power';
      seat: number;
      id: PowerUpId | UltimateId;
      ult: boolean;
      target?: number;
      blocked?: 'shield' | 'bulldog';
      /** Details only the listed seats may see (peeked cards, swapped cards). */
      secret?: { seats: number[]; cards: number[]; replaced?: number[] };
      /** Public card changes (board effects). */
      board?: { removed: number[]; added: number[] };
    }
  | { t: 'energy'; seat: number; amount: number; reason: 'phoenix' }
  | { t: 'return'; seat: number; amount: number }
  | { t: 'reveal'; seat: number; cards: number[] }
  | { t: 'win'; seats: number[]; amount: number; potIndex: number; hand?: string; uncontested: boolean }
  | { t: 'lucky'; seat: number; xp: number }
  | { t: 'bust'; seat: number; place: number }
  | { t: 'matchOver'; winner: number }
);

export type GameEventOf<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>;

export interface PotResult {
  amount: number;
  eligible: number[];
  winners: number[];
  hand?: string;
}

export interface HandResult {
  uncontested: boolean;
  pots: PotResult[];
  /** Chips won per seat this hand. */
  won: Record<number, number>;
  /** Showdown hands by seat. */
  hands: Record<number, { name: string; short: string; best: number[]; score: number }>;
  potTotal: number;
  luckyPaid: number[];
}

export interface MatchOptions {
  seed: number;
  speed: TableSpeed;
  botLevel: BotLevel;
}

export interface MatchState {
  v: 1;
  rng: number;
  options: MatchOptions;
  handNo: number;
  level: number;
  sb: number;
  bb: number;
  players: Player[];
  dealer: number;
  sbSeat: number;
  bbSeat: number;
  street: Street;
  phase: Phase;
  deck: number[];
  board: number[];
  burned: number[];
  currentBet: number;
  /** Size of the last full raise this street (the minimum raise increment). */
  minRaise: number;
  /** Seat whose turn it is, -1 if nobody. */
  toAct: number;
  lastAggressor: number;
  /** All remaining players are all-in: the board runs out with hands face up. */
  runout: boolean;
  /** Events from the current hand. */
  events: GameEvent[];
  seq: number;
  result: HandResult | null;
}

export interface Legal {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  /** Chips needed to call (already capped at the player's stack). */
  callAmount: number;
  canRaise: boolean;
  /** Raise targets are the total street bet ("raise to"). */
  minTo: number;
  maxTo: number;
  /** True when a raise would be the first bet of the street. */
  isOpen: boolean;
}

export interface PowerUse {
  id: PowerUpId | UltimateId;
  target?: number;
  /** For Gust: which hole card (0 or 1) to swap. */
  cardIndex?: number;
}

export interface PowerOption {
  id: PowerUpId | UltimateId;
  ult: boolean;
  cost: number;
  usable: boolean;
  reason?: string;
  needsTarget: boolean;
  needsCard: boolean;
  targets: number[];
  /** Hands left before an ultimate is ready again. */
  cooldownLeft: number;
}
