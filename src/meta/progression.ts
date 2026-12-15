/**
 * Progression: XP, levels, coins, gems, unlocks, shop purchases and chests.
 * Pure functions over SaveData so they are easy to test and to move to a server.
 * Chips are play money only and can never be cashed out.
 */

import {
  BALANCE,
  type BotLevel,
  type CharacterId,
  type ChestId,
  type PetId,
  type PowerUpId,
  type TableSpeed,
  type UltimateId,
  xpForLevel,
} from '../config/balance';
import { CHARACTER_IDS, PET_IDS } from '../engine/content';
import { POWER_UP_IDS, ULTIMATE_IDS } from '../engine/powers';

export interface Loadout {
  character: CharacterId;
  pet: PetId | null;
  powerUps: PowerUpId[];
  ultimate: UltimateId | null;
}

export interface SaveData {
  v: 1;
  savedAt: number;
  name: string;
  level: number;
  /** XP into the current level. */
  xp: number;
  totalXp: number;
  coins: number;
  gems: number;
  owned: { characters: CharacterId[]; pets: PetId[] };
  loadout: Loadout;
  table: { size: number; speed: TableSpeed; bots: BotLevel };
  stats: {
    matches: number;
    wins: number;
    handsPlayed: number;
    potsWon: number;
    biggestPot: number;
    bestHand: number;
    chestsOpened: number;
    powerUpsUsed: number;
  };
  settings: { sound: boolean; fast: boolean; reduceMotion: boolean };
  flags: { tutorialDone: boolean; seenHints: string[]; newUnlocks: string[] };
}

export function defaultSave(): SaveData {
  return {
    v: 1,
    savedAt: 0,
    name: 'You',
    level: 1,
    xp: 0,
    totalXp: 0,
    coins: 150,
    gems: 0,
    owned: { characters: ['knight'], pets: ['bulldog'] },
    loadout: { character: 'knight', pet: 'bulldog', powerUps: ['tide', 'gust', 'shield'], ultimate: 'luckyStreak' },
    table: { size: 4, speed: 'normal', bots: 'normal' },
    stats: {
      matches: 0,
      wins: 0,
      handsPlayed: 0,
      potsWon: 0,
      biggestPot: 0,
      bestHand: -1,
      chestsOpened: 0,
      powerUpsUsed: 0,
    },
    settings: { sound: true, fast: false, reduceMotion: false },
    flags: { tutorialDone: false, seenHints: [], newUnlocks: [] },
  };
}

const num = (v: unknown, d: number, min = -Infinity, max = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : d;
const listOf = <T extends string>(v: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(v) ? ([...new Set(v.filter((x) => (allowed as readonly string[]).includes(x)))] as T[]) : [];

/** Accepts anything (old saves, corrupted data) and returns a valid save. */
export function migrate(raw: unknown): SaveData {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, any>;
  const owned = {
    characters: listOf<CharacterId>(r.owned?.characters, CHARACTER_IDS),
    pets: listOf<PetId>(r.owned?.pets, PET_IDS),
  };
  if (!owned.characters.includes('knight')) owned.characters.unshift('knight');
  if (!owned.pets.includes('bulldog')) owned.pets.unshift('bulldog');
  const level = Math.round(num(r.level, 1, 1, BALANCE.progression.maxLevel));
  const save: SaveData = {
    v: 1,
    savedAt: num(r.savedAt, 0, 0),
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 16) : d.name,
    level,
    xp: Math.round(num(r.xp, 0, 0)),
    totalXp: Math.round(num(r.totalXp, 0, 0)),
    coins: Math.round(num(r.coins, d.coins, 0)),
    gems: Math.round(num(r.gems, 0, 0)),
    owned,
    loadout: d.loadout,
    table: {
      size: Math.round(num(r.table?.size, d.table.size, BALANCE.table.minPlayers, BALANCE.table.maxPlayers)),
      speed: pick<TableSpeed>(r.table?.speed, ['normal', 'turbo'], d.table.speed),
      bots: pick<BotLevel>(r.table?.bots, ['easy', 'normal', 'hard'], d.table.bots),
    },
    stats: {
      matches: num(r.stats?.matches, 0, 0),
      wins: num(r.stats?.wins, 0, 0),
      handsPlayed: num(r.stats?.handsPlayed, 0, 0),
      potsWon: num(r.stats?.potsWon, 0, 0),
      biggestPot: num(r.stats?.biggestPot, 0, 0),
      bestHand: num(r.stats?.bestHand, -1, -1),
      chestsOpened: num(r.stats?.chestsOpened, 0, 0),
      powerUpsUsed: num(r.stats?.powerUpsUsed, 0, 0),
    },
    settings: {
      sound: bool(r.settings?.sound, true),
      fast: bool(r.settings?.fast, false),
      reduceMotion: bool(r.settings?.reduceMotion, false),
    },
    flags: {
      tutorialDone: bool(r.flags?.tutorialDone, false),
      seenHints: Array.isArray(r.flags?.seenHints) ? r.flags.seenHints.filter((x: unknown) => typeof x === 'string').slice(0, 50) : [],
      newUnlocks: Array.isArray(r.flags?.newUnlocks) ? r.flags.newUnlocks.filter((x: unknown) => typeof x === 'string').slice(0, 20) : [],
    },
  };
  save.loadout = sanitizeLoadout(r.loadout, save);
  return save;
}

export function unlockedPowerUps(level: number): PowerUpId[] {
  return POWER_UP_IDS.filter((id) => BALANCE.unlockLevels.powerUps[id] <= level);
}

export function unlockedUltimates(level: number): UltimateId[] {
  return ULTIMATE_IDS.filter((id) => BALANCE.unlockLevels.ultimates[id] <= level);
}

export function sanitizeLoadout(raw: unknown, save: Pick<SaveData, 'level' | 'owned'>): Loadout {
  const d = defaultSave().loadout;
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const powers = unlockedPowerUps(save.level);
  const ults = unlockedUltimates(save.level);
  let powerUps = listOf<PowerUpId>(r.powerUps, powers).slice(0, BALANCE.loadoutSize);
  for (const p of powers) if (powerUps.length < BALANCE.loadoutSize && !powerUps.includes(p)) powerUps.push(p);
  powerUps = powerUps.slice(0, BALANCE.loadoutSize);
  const character = pick<CharacterId>(r.character, save.owned.characters, d.character);
  const pet = r.pet === null ? null : pick<PetId>(r.pet, save.owned.pets, d.pet ?? 'bulldog');
  let ultimate: UltimateId | null = null;
  if (r.ultimate !== null) {
    ultimate = typeof r.ultimate === 'string' && (ults as string[]).includes(r.ultimate) ? (r.ultimate as UltimateId) : (ults[0] ?? null);
  }
  return { character, pet, powerUps, ultimate };
}

// ---------------------------------------------------------------------------
// XP and levels
// ---------------------------------------------------------------------------

export interface LevelUp {
  level: number;
  coins: number;
  gems: number;
  unlocks: string[];
}

export function unlocksAtLevel(level: number): string[] {
  const out: string[] = [];
  for (const id of POWER_UP_IDS) if (BALANCE.unlockLevels.powerUps[id] === level) out.push(`power:${id}`);
  for (const id of ULTIMATE_IDS) if (BALANCE.unlockLevels.ultimates[id] === level) out.push(`ult:${id}`);
  return out;
}

export function addXp(save: SaveData, amount: number): { save: SaveData; levelUps: LevelUp[] } {
  const s = structuredClone(save);
  const levelUps: LevelUp[] = [];
  s.xp += Math.max(0, Math.round(amount));
  s.totalXp += Math.max(0, Math.round(amount));
  while (s.level < BALANCE.progression.maxLevel && s.xp >= xpForLevel(s.level)) {
    s.xp -= xpForLevel(s.level);
    s.level++;
    const coins = BALANCE.progression.levelUpCoins;
    const gems = BALANCE.progression.levelUpGems;
    s.coins += coins;
    s.gems += gems;
    const unlocks = unlocksAtLevel(s.level);
    s.flags.newUnlocks = [...new Set([...s.flags.newUnlocks, ...unlocks])];
    levelUps.push({ level: s.level, coins, gems, unlocks });
  }
  if (s.level >= BALANCE.progression.maxLevel) s.xp = Math.min(s.xp, xpForLevel(s.level));
  return { save: s, levelUps };
}

// ---------------------------------------------------------------------------
// Match rewards
// ---------------------------------------------------------------------------

export interface MatchSummary {
  place: number;
  tableSize: number;
  handsPlayed: number;
  potsWon: number;
  biggestPot: number;
  bestHand: number;
  luckyXp: number;
  powerUpsUsed: number;
  forfeited: boolean;
}

export interface MatchReward {
  summary: MatchSummary;
  xp: number;
  xpBreakdown: { label: string; amount: number }[];
  coins: number;
  chest: ChestId | null;
  levelUps: LevelUp[];
  levelBefore: number;
  xpBefore: number;
}

export function chestForPlace(place: number, tableSize: number): ChestId {
  if (tableSize >= 4) return place === 1 ? 'gold' : place <= 3 ? 'silver' : 'wooden';
  return place === 1 ? 'silver' : 'wooden';
}

export function computeReward(summary: MatchSummary, pet: PetId | null): Omit<MatchReward, 'levelUps' | 'levelBefore' | 'xpBefore'> {
  const p = BALANCE.progression;
  const scale = p.tableSizeRewardBonus[summary.tableSize] ?? 1;
  const xpBreakdown: { label: string; amount: number }[] = [];
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  xpBreakdown.push({ label: `${plural(summary.handsPlayed, 'hand')} played`, amount: summary.handsPlayed * p.xpPerHandPlayed });
  if (summary.potsWon) xpBreakdown.push({ label: `${plural(summary.potsWon, 'pot')} won`, amount: summary.potsWon * p.xpPerPotWon });
  if (!summary.forfeited) {
    const placeXp = Math.round((p.placementXp[summary.place - 1] ?? 0) * scale);
    xpBreakdown.push({ label: `${ordinal(summary.place)} place`, amount: placeXp });
  }
  if (summary.luckyXp) xpBreakdown.push({ label: 'Lucky Streak bonus', amount: summary.luckyXp });
  const xp = xpBreakdown.reduce((a, b) => a + b.amount, 0);
  let coins = 0;
  let chest: ChestId | null = null;
  if (!summary.forfeited) {
    coins = Math.round((p.placementCoins[summary.place - 1] ?? 0) * scale);
    if (pet === 'fox') coins = Math.round(coins * (1 + BALANCE.pets.foxCoinBonus));
    chest = chestForPlace(summary.place, summary.tableSize);
  }
  return { summary, xp, xpBreakdown, coins, chest };
}

export function applyMatch(save: SaveData, summary: MatchSummary): { save: SaveData; reward: MatchReward } {
  const base = computeReward(summary, save.loadout.pet);
  const before = { level: save.level, xp: save.xp };
  const s = structuredClone(save);
  s.coins += base.coins;
  s.stats.matches++;
  if (summary.place === 1 && !summary.forfeited) s.stats.wins++;
  s.stats.handsPlayed += summary.handsPlayed;
  s.stats.potsWon += summary.potsWon;
  s.stats.biggestPot = Math.max(s.stats.biggestPot, summary.biggestPot);
  s.stats.bestHand = Math.max(s.stats.bestHand, summary.bestHand);
  s.stats.powerUpsUsed += summary.powerUpsUsed;
  const { save: leveled, levelUps } = addXp(s, base.xp);
  return {
    save: leveled,
    reward: { ...base, levelUps, levelBefore: before.level, xpBefore: before.xp },
  };
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ---------------------------------------------------------------------------
// Shop and chests
// ---------------------------------------------------------------------------

export type ShopItem = { kind: 'character'; id: CharacterId } | { kind: 'pet'; id: PetId };

export function priceOf(item: ShopItem): number {
  return item.kind === 'character' ? BALANCE.shop.characters[item.id] : BALANCE.shop.pets[item.id];
}

export function owns(save: SaveData, item: ShopItem): boolean {
  return item.kind === 'character' ? save.owned.characters.includes(item.id) : save.owned.pets.includes(item.id);
}

export function buyItem(save: SaveData, item: ShopItem): SaveData {
  if (owns(save, item)) throw new Error('You already own that');
  const price = priceOf(item);
  if (save.coins < price) throw new Error('Not enough coins');
  const s = structuredClone(save);
  s.coins -= price;
  grant(s, item);
  return s;
}

function grant(s: SaveData, item: ShopItem): void {
  if (item.kind === 'character') s.owned.characters.push(item.id);
  else s.owned.pets.push(item.id);
}

export function canBuyChest(save: SaveData, chest: 'silver' | 'gold' | 'magic'): boolean {
  const price = BALANCE.shop.chests[chest];
  return save.coins >= price.coins && save.gems >= price.gems;
}

export function payForChest(save: SaveData, chest: 'silver' | 'gold' | 'magic'): SaveData {
  if (!canBuyChest(save, chest)) throw new Error('Not enough to buy that chest');
  const s = structuredClone(save);
  s.coins -= BALANCE.shop.chests[chest].coins;
  s.gems -= BALANCE.shop.chests[chest].gems;
  return s;
}

export interface ChestContents {
  chest: ChestId;
  coins: number;
  gems: number;
  item: ShopItem | null;
  /** Coins given instead because everything is already owned. */
  duplicateCoins: number;
}

export function rollChest(save: SaveData, chest: ChestId, rand: () => number = Math.random): ChestContents {
  const cfg = BALANCE.chests[chest];
  const coins = Math.round(cfg.coins[0] + rand() * (cfg.coins[1] - cfg.coins[0]));
  const gems = rand() < cfg.gemChance ? Math.round(cfg.gems[0] + rand() * (cfg.gems[1] - cfg.gems[0])) : 0;
  let item: ShopItem | null = null;
  let duplicateCoins = 0;
  if (rand() < cfg.itemChance) {
    const pool: ShopItem[] = [
      ...CHARACTER_IDS.filter((id) => !save.owned.characters.includes(id)).map((id) => ({ kind: 'character' as const, id })),
      ...PET_IDS.filter((id) => !save.owned.pets.includes(id)).map((id) => ({ kind: 'pet' as const, id })),
    ];
    if (pool.length) item = pool[Math.floor(rand() * pool.length)];
    else duplicateCoins = BALANCE.duplicateItemCoins;
  }
  return { chest, coins, gems, item, duplicateCoins };
}

export function applyChest(save: SaveData, c: ChestContents): SaveData {
  const s = structuredClone(save);
  s.coins += c.coins + c.duplicateCoins;
  s.gems += c.gems;
  if (c.item && !owns(s, c.item)) grant(s, c.item);
  s.stats.chestsOpened++;
  return s;
}

/** Odds shown to players before they open or buy a chest. */
export function chestOdds(chest: ChestId): string[] {
  const c = BALANCE.chests[chest];
  return [
    `${c.coins[0]}–${c.coins[1]} coins`,
    `${Math.round(c.gemChance * 100)}% chance of ${c.gems[0]}–${c.gems[1]} gems`,
    `${Math.round(c.itemChance * 100)}% chance of a character or pet you don’t own`,
  ];
}
