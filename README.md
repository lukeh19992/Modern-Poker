# Modern Poker

No-limit Texas Hold'em with a Clash Royale look. Toy-style 3D characters sit around a table on a floating island, the cards stay flat and readable, and an energy bar, power-ups, ultimates and pets shake up each match. Poker stays the core: no effect decides a hand on its own, and every loadout is public so a good player can play around it.

This version is single-player against bots. It runs in any modern browser on desktop or phone.

## Running it

```bash
npm install
npm run dev        # local dev server with hot reload
npm test           # 67 unit and simulation tests
npm run build      # type-check, then build to dist/
npm run preview    # serve the built game
```

The `dist/` folder is a static site. Upload it to any static host (Netlify, Vercel, GitHub Pages, S3) and it works as is.

## What's in the game

**Poker.** 2 to 6 players, elemental suits (Fire, Water, Earth, Wind), blinds that rise on a schedule, correct minimum raises, short all-ins that don't reopen betting, side pots, split pots with odd chips, all-in runouts with cards face up, busting out with proper finishing places.

**Energy and power-ups.** Energy fills by 1 per hand up to 10. Power-ups are used on your own turn before you bet, one per street. Nothing can be played once the last river bet is in.

| Power-up | Cost | When | Effect |
| --- | --- | --- | --- |
| Fire | 5 | River | Burns the river and deals a new one |
| Earthquake | 5 | Flop | Shuffles the flop back into the deck and deals a new flop |
| Tide | 3 | Any street | Peek at one random card of an opponent you pick |
| Gust | 3 | Any street | Swap one of your hole cards for the top of the deck |
| Shield | 2 | Any street | Blocks the next effect aimed at you, stays up until it does |

When Fire or Earthquake changes the board, everyone who already acted that street gets to act again (including raising).

**Ultimates** (one equipped, cooldown in hands): Swap Hands (preflop, random opponent, both players then know each other's hand), Mulligan Curse (preflop, random opponent gets a new hand), X-Ray (see both cards of an opponent you pick), Lucky Streak (next pot pays bonus XP).

**Pets** (one small passive each): Bulldog blocks the first hand swap or curse each match, Phoenix refunds half an energy when you fold preflop, Turtle starts every match shielded, Fox earns 20% more coins.

**Progression.** XP for hands played, pots won and finishing place. Levels unlock Fire, Earthquake and the stronger ultimates. Coins buy characters and pets; gems come from level-ups and chests. Chests drop after every match and their odds are shown in the shop. Characters are cosmetic only.

**Everything else.** Sound effects (synthesised, no audio files), a 4-page tutorial, full rules screen, hand history, opponent loadout viewer, keyboard shortcuts (F fold, C check or call, R raise, 1 to 3 power-ups, 4 ultimate), a "skip ahead" button after you fold, fast mode, reduce-motion mode, and a layout that adapts from phones to wide screens.

## Decisions made for this build

These were open questions in the design outline. All of them are one line in the config if you want to change them.

- Characters are cosmetic only.
- Players who are all-in can be peeked at (Tide, X-Ray) but nothing can swap or replace their cards (`allInTargeting: 'peekOnly'`).
- X-Ray shows both of the target's cards, so it is clearly stronger than Tide.
- Shield lasts until it blocks something rather than for one hand.
- Bots only bring power-ups you have unlocked plus one level ahead, so new effects appear gradually.
- Chips are play money and can never be cashed out. Nothing costs real money.

## Changing the balance

Every tunable number lives in [`src/config/balance.ts`](src/config/balance.ts): starting stacks, blind levels and speed, energy gain and cap, power-up costs and allowed streets, ultimate cooldowns, pet values, XP and coin rewards, level curve, unlock levels, shop prices, chest odds, bot strength and the pacing of the table. Change a number and rebuild.

## How the code is organised

```
src/
  config/balance.ts     all tunable numbers
  engine/               pure game rules: no DOM, no React, no timers
    cards.ts            cards as integers 0..51, elemental suits
    evaluator.ts        7-card hand evaluator (allocation-free)
    pots.ts             side pots and odd-chip splitting
    game.ts             blinds, betting, streets, showdown, busting
    powers.ts           power-ups, ultimates, pet passives
    equity.ts           Monte Carlo equity
    bots.ts             bot decisions (betting and power-ups)
    content.ts          names, descriptions, bot roster
  meta/                 progression, rewards, shop, chests, saving
  state/store.ts        the match driver (timing, bots, announcements, rewards)
  scene/                React Three Fiber: island, table, characters, pets, cards, chips, effects
  ui/                   HUD, menus, results, tutorial
tests/                  engine, evaluator, side pots, power-ups, bots, progression
```

The engine is a set of pure functions: `createMatch`, `act`, `advance` and `usePower` each take a match state and return a new one, plus a list of events for that step. The match RNG is seeded and stored inside the state, so any match can be replayed exactly.

## Tests

`npm test` runs 67 tests, including:

- the hand evaluator checked against an independent brute-force evaluator on thousands of random hands;
- betting rules (minimum raise, short all-ins, cumulative re-opening, heads-up order);
- side pots, split pots and odd chips;
- every power-up, ultimate and pet rule, including Shield and Bulldog blocks and the all-in targeting rule;
- thousands of random actions with random power-ups, checking that chips are never created or lost and no card is ever duplicated;
- full 2 to 6 player bot matches at every difficulty, plus a check that the normal bot beats a player who always calls.

## Art

Characters, pets and scenery are built from simple shapes as placeholders. Each character is one component in `src/scene/characters/Character.tsx`, so swapping in a custom GLTF model later doesn't touch any game logic. A small merge step combines each character's static parts into a few meshes, which keeps a full six-player table around 170 draw calls so it runs on phones.

## Saving

Progress is kept in the browser's local storage. When the game runs as a Claude artifact and the player is signed in, it is also stored in that artifact's per-person database, so it follows them across devices. If you host it yourself, replace `CloudSave` in `src/meta/save.ts` with calls to your own backend.

## Next steps toward the full outline

1. **Online multiplayer.** Run the same `engine/` on a server (Colyseus or Socket.io). Clients send intents (`act`, `usePower`); the server applies them and sends each player the new state with other players' hole cards removed. Power-up events already mark private details with `secret.seats`, which is exactly what the server needs to filter per player. Shuffling already happens inside the engine with a server-held seed.
2. **Accounts** on that server (Postgres for profiles, inventory and levels).
3. **Custom art and animation** to replace the placeholder models.
4. **Real-money gems, if ever.** That brings app store payment rules, regional loot-box laws and age ratings into play. Chest odds are already displayed.
