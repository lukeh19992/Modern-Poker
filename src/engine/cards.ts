/**
 * Cards are plain integers 0..51 so the engine is fast and easy to serialize.
 *   rank = (card >> 2) + 2   -> 2..14 (14 = Ace)
 *   suit = card & 3          -> 0 Fire, 1 Water, 2 Earth, 3 Wind
 * Elemental suits replace hearts/diamonds/clubs/spades; the rules are unchanged.
 */

export const SUITS = ['fire', 'water', 'earth', 'wind'] as const;
export type SuitName = (typeof SUITS)[number];

export const SUIT_LABEL: Record<SuitName, string> = {
  fire: 'Fire',
  water: 'Water',
  earth: 'Earth',
  wind: 'Wind',
};

export const RANK_LABEL: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

export const RANK_NAME: Record<number, string> = {
  2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine',
  10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace',
};

export const RANK_PLURAL: Record<number, string> = {
  2: 'Twos', 3: 'Threes', 4: 'Fours', 5: 'Fives', 6: 'Sixes', 7: 'Sevens', 8: 'Eights', 9: 'Nines',
  10: 'Tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces',
};

export const rankOf = (c: number): number => (c >> 2) + 2;
export const suitOf = (c: number): number => c & 3;
export const suitNameOf = (c: number): SuitName => SUITS[c & 3];
export const makeCard = (rank: number, suit: number): number => ((rank - 2) << 2) | suit;

export function cardLabel(c: number): string {
  return `${RANK_NAME[rankOf(c)]} of ${SUIT_LABEL[suitNameOf(c)]}`;
}

export function cardShort(c: number): string {
  return `${RANK_LABEL[rankOf(c)]}${SUIT_LABEL[suitNameOf(c)][0]}`;
}

export function fullDeck(): number[] {
  const d: number[] = [];
  for (let c = 0; c < 52; c++) d.push(c);
  return d;
}

/**
 * Parse compact notation for tests and tools: rank (2-9, T, J, Q, K, A) + suit
 * letter (f fire, w water, e earth, a air/wind). Example: "Af Kw Te".
 */
export function parseCards(text: string): number[] {
  const suitMap: Record<string, number> = { f: 0, w: 1, e: 2, a: 3 };
  const rankMap: Record<string, number> = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const r = tok.slice(0, -1);
      const s = tok.slice(-1).toLowerCase();
      const rank = rankMap[r.toUpperCase()] ?? Number(r);
      if (!(rank >= 2 && rank <= 14) || !(s in suitMap)) throw new Error(`Bad card: ${tok}`);
      return makeCard(rank, suitMap[s]);
    });
}
