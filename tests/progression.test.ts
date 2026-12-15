import { describe, expect, it } from 'vitest';
import { BALANCE, xpForLevel } from '../src/config/balance';
import { CHARACTER_IDS, PET_IDS } from '../src/engine/content';
import { makeRng } from '../src/engine/rng';
import {
  addXp,
  applyChest,
  applyMatch,
  buyItem,
  defaultSave,
  migrate,
  rollChest,
  sanitizeLoadout,
  type MatchSummary,
} from '../src/meta/progression';

const summary = (over: Partial<MatchSummary> = {}): MatchSummary => ({
  place: 1,
  tableSize: 4,
  handsPlayed: 20,
  potsWon: 5,
  biggestPot: 900,
  bestHand: 0,
  luckyXp: 0,
  powerUpsUsed: 3,
  forfeited: false,
  ...over,
});

describe('saves', () => {
  it('turns garbage into a fresh save', () => {
    expect(migrate(null)).toEqual(defaultSave());
    expect(migrate('nope')).toEqual(defaultSave());
    expect(migrate({ coins: -50, level: 999, owned: { characters: ['dragon'] } }).coins).toBe(0);
  });

  it('keeps valid progress and always owns the starters', () => {
    const s = migrate({ level: 3, coins: 900, owned: { characters: ['archer'], pets: ['fox'] }, loadout: { character: 'archer', pet: 'fox' } });
    expect(s.level).toBe(3);
    expect(s.coins).toBe(900);
    expect(s.owned.characters).toEqual(['knight', 'archer']);
    expect(s.owned.pets).toEqual(['bulldog', 'fox']);
    expect(s.loadout.character).toBe('archer');
    expect(s.loadout.pet).toBe('fox');
  });

  it('drops locked or unowned items from the loadout and fills empty slots', () => {
    const save = defaultSave();
    const l = sanitizeLoadout({ character: 'rockGolem', powerUps: ['fire', 'earthquake'], ultimate: 'swapHands' }, save);
    expect(l.character).toBe('knight');
    expect(l.powerUps).toHaveLength(BALANCE.loadoutSize);
    expect(l.powerUps).not.toContain('fire');
    expect(l.ultimate).toBe('luckyStreak');
  });
});

describe('levels', () => {
  it('levels up, pays the level-up reward and lists unlocks', () => {
    const save = defaultSave();
    const { save: s, levelUps } = addXp(save, xpForLevel(1) + 5);
    expect(s.level).toBe(2);
    expect(s.xp).toBe(5);
    expect(s.coins).toBe(save.coins + BALANCE.progression.levelUpCoins);
    expect(levelUps[0].unlocks).toContain('power:fire');
    expect(s.flags.newUnlocks).toContain('power:fire');
  });

  it('can gain several levels at once', () => {
    const { save: s, levelUps } = addXp(defaultSave(), xpForLevel(1) + xpForLevel(2) + xpForLevel(3));
    expect(s.level).toBe(4);
    expect(levelUps).toHaveLength(3);
  });
});

describe('match rewards', () => {
  it('pays more for better places and gives the right chest', () => {
    const first = applyMatch(defaultSave(), summary({ place: 1 })).reward;
    const last = applyMatch(defaultSave(), summary({ place: 4 })).reward;
    expect(first.xp).toBeGreaterThan(last.xp);
    expect(first.coins).toBeGreaterThan(last.coins);
    expect(first.chest).toBe('gold');
    expect(last.chest).toBe('wooden');
  });

  it('Fox adds its coin bonus', () => {
    const plain = applyMatch(defaultSave(), summary()).reward.coins;
    const save = defaultSave();
    save.owned.pets.push('fox');
    save.loadout.pet = 'fox';
    const fox = applyMatch(save, summary()).reward.coins;
    expect(fox).toBe(Math.round(plain * (1 + BALANCE.pets.foxCoinBonus)));
  });

  it('forfeiting keeps hand XP but no placement, coins or chest', () => {
    const r = applyMatch(defaultSave(), summary({ forfeited: true })).reward;
    expect(r.coins).toBe(0);
    expect(r.chest).toBeNull();
    expect(r.xp).toBe(20 * BALANCE.progression.xpPerHandPlayed + 5 * BALANCE.progression.xpPerPotWon);
  });
});

describe('shop and chests', () => {
  it('buys items with coins only when affordable', () => {
    const save = defaultSave();
    expect(() => buyItem(save, { kind: 'character', id: 'rockGolem' })).toThrow('Not enough coins');
    save.coins = 5000;
    const s = buyItem(save, { kind: 'character', id: 'rockGolem' });
    expect(s.owned.characters).toContain('rockGolem');
    expect(s.coins).toBe(5000 - BALANCE.shop.characters.rockGolem);
    expect(() => buyItem(s, { kind: 'character', id: 'rockGolem' })).toThrow('already own');
  });

  it('chests only award things you don’t own, and coins once you own everything', () => {
    const rand = makeRng(5);
    let save = defaultSave();
    for (let i = 0; i < 40; i++) {
      const c = rollChest(save, 'magic', rand);
      if (c.item) {
        const ownedBefore = c.item.kind === 'character' ? save.owned.characters : save.owned.pets;
        expect(ownedBefore).not.toContain(c.item.id);
      }
      save = applyChest(save, c);
    }
    expect(save.owned.characters.length).toBe(CHARACTER_IDS.length);
    expect(save.owned.pets.length).toBe(PET_IDS.length);
    const c = rollChest(save, 'magic', rand);
    expect(c.item).toBeNull();
    expect(c.duplicateCoins).toBe(BALANCE.duplicateItemCoins);
  });
});
