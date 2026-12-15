/** Names and descriptions shown to players, plus the bot roster. Numbers come from BALANCE. */

import { BALANCE, type CharacterId, type PetId, type PowerUpId, type UltimateId } from '../config/balance';
import type { BotPersona } from './types';

export interface ItemInfo {
  name: string;
  blurb: string;
  /** Main colour used for cards, buttons and effects. */
  color: string;
}

export const POWER_INFO: Record<PowerUpId, ItemInfo> = {
  fire: {
    name: 'Fire',
    blurb: 'Burn the river card and deal a new one. River only.',
    color: '#ff5a1f',
  },
  earthquake: {
    name: 'Earthquake',
    blurb: 'Shuffle the flop back into the deck and deal a new flop. Flop only.',
    color: '#a86b32',
  },
  tide: {
    name: 'Tide',
    blurb: 'Peek at one random card in an opponent’s hand.',
    color: '#1e88e5',
  },
  gust: {
    name: 'Gust',
    blurb: 'Swap one of your hole cards for the top card of the deck.',
    color: '#21b38a',
  },
  shield: {
    name: 'Shield',
    blurb: 'Blocks the next effect aimed at you. Stays up until it blocks something.',
    color: '#8c6cf0',
  },
};

export const ULT_INFO: Record<UltimateId, ItemInfo> = {
  swapHands: {
    name: 'Swap Hands',
    blurb: 'Before the flop, trade hole cards with a random opponent. You both see what the other now holds.',
    color: '#ff8a1f',
  },
  mulliganCurse: {
    name: 'Mulligan Curse',
    blurb: 'Before the flop, a random opponent’s hand is thrown away and they get two new cards.',
    color: '#9b4dff',
  },
  xray: {
    name: 'X-Ray',
    blurb: 'See both hole cards of the opponent you pick.',
    color: '#22c55e',
  },
  luckyStreak: {
    name: 'Lucky Streak',
    blurb: `Your next pot win pays +${BALANCE.luckyStreakBonusXp} bonus XP.`,
    color: '#f5b700',
  },
};

export const PET_INFO: Record<PetId, ItemInfo> = {
  bulldog: {
    name: 'Bulldog',
    blurb: 'Blocks the first Swap Hands or Mulligan Curse aimed at you each match.',
    color: '#b5773d',
  },
  phoenix: {
    name: 'Phoenix',
    blurb: 'Get half an energy back whenever you fold before the flop.',
    color: '#ff7a1a',
  },
  turtle: {
    name: 'Turtle',
    blurb: 'Start every match with a Shield up.',
    color: '#3e8f4f',
  },
  fox: {
    name: 'Fox',
    blurb: `Earn ${Math.round(BALANCE.pets.foxCoinBonus * 100)}% more coins from matches.`,
    color: '#ff8a2b',
  },
};

export const CHARACTER_INFO: Record<CharacterId, ItemInfo> = {
  knight: { name: 'Knight', blurb: 'A steady hero with a red scarf and a gold pauldron.', color: '#3f6fd8' },
  archer: { name: 'Archer', blurb: 'Hood up, eyes sharp, quiver full.', color: '#3c9a4a' },
  iceMage: { name: 'Ice Mage', blurb: 'Cool head, cooler beard, crystal staff.', color: '#4aa3e8' },
  fireSpirit: { name: 'Fire Spirit', blurb: 'Hot-headed and proud of it.', color: '#ff6b2c' },
  windSpirit: { name: 'Wind Spirit', blurb: 'A grumpy little storm that never sits still.', color: '#5cc8ff' },
  rockGolem: { name: 'Rock Golem', blurb: 'Patient as a mountain, with a mossy hat.', color: '#8a7f73' },
};

export const CHARACTER_IDS = Object.keys(CHARACTER_INFO) as CharacterId[];
export const PET_IDS = Object.keys(PET_INFO) as PetId[];

export interface BotProfile {
  name: string;
  character: CharacterId;
  pet: PetId | null;
  persona: BotPersona;
}

/** Each bot has a fixed look and personality, so regulars become familiar. */
export const BOT_ROSTER: BotProfile[] = [
  { name: 'Sparky', character: 'fireSpirit', pet: 'phoenix', persona: { tight: 0.3, aggro: 0.8, bluff: 0.15, powerLust: 0.85 } },
  { name: 'Frost', character: 'iceMage', pet: 'turtle', persona: { tight: 0.75, aggro: 0.4, bluff: 0.05, powerLust: 0.5 } },
  { name: 'Gale', character: 'windSpirit', pet: 'fox', persona: { tight: 0.45, aggro: 0.6, bluff: 0.12, powerLust: 0.7 } },
  { name: 'Robin', character: 'archer', pet: 'fox', persona: { tight: 0.55, aggro: 0.55, bluff: 0.08, powerLust: 0.45 } },
  { name: 'Boulder', character: 'rockGolem', pet: 'turtle', persona: { tight: 0.65, aggro: 0.25, bluff: 0.04, powerLust: 0.3 } },
  { name: 'Sir Clank', character: 'knight', pet: 'bulldog', persona: { tight: 0.5, aggro: 0.5, bluff: 0.1, powerLust: 0.55 } },
];
