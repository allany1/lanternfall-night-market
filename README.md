# 🏮 Lanternfall — Night Market Deckbuilder

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261211-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261211-1600/allany1/lanternfall-night-market/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261211-1600/allany1/lanternfall-night-market/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600)

Entered in [make.fun's best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600) bounty.

The Tempest Sovereign has come to drown the night market in rain. You are its
lantern keeper. Build a deck of lanterns, skewers, steamer baskets and
fireworks, climb 15 floors of branching stalls, and relight the sky.

## The game

- **Complete roguelike loop** — seeded runs, a branching 15-floor map
  (fights, elites, shops, rests, events, a treasure stall, and the Tempest
  Sovereign on floor 15), card rewards, relics, snacks, upgrades, card
  removal, and win/lose endings with run stats.
- **Real deckbuilding combat** — draw/discard/exhaust piles, energy,
  Block, Strength/Dexterity/Regen/Thorns, Weak/Vulnerable/Ember, enemy
  intents shown as icon + number badges, targeted attacks, and a boss
  that summons minions.
- **26 original cards, 12 relics, 8 storm spirits, 4 events** — every name,
  rule and picture invented for this market; all art is hand-drawn SVG
  generated in `game/src/art.js`, no image files and no network requests.
- **Save & seeds** — the run auto-saves to localStorage; any seed string
  reproduces the same map, encounters and rewards.

## Play

Serve the folder statically and open the game, or just open the file:

```sh
npx serve game        # then visit the printed URL
# or open game/index.html in a desktop browser
```

Click cards (or press 1–9), click a glowing foe to target, press **E** or
END TURN when done. Screenshot presets live at `?shot=combat|map|reward|boss`.

## Layout

- `game/index.html` — page shell and styles
- `game/src/data.js` — cards, foes, relics, snacks, events (pure data)
- `game/src/engine.js` — seeded RNG, map generation, combat, rewards, save/load
- `game/src/art.js` — all SVG art: street, keeper, storm spirits, card emblems
- `game/src/ui.js` — screens, input, sound, screenshot presets
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
