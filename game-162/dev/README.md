# SAGEBOUND — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-162/dev/simtest.mjs` | Headless, in Node (198 checks). **purity**: `js/sim/` never touches the DOM, a renderer, storage, `Math.random` or the clock. **walk**: a tap leads to every door, villager and stair, never over a known trap; every prop, house and dungeon floor is painted and every town's track exists. **data**: every id a table names exists (every villager painted and every sprite frame at least its game size, monster moves, drops and sprites, class trees, statuses, sage arts, weapons and portraits, recipes, meals, shops, markets, fish, seeds, glyphs, dungeon pools, roads, scenes, Hearthmere's doors and villagers), and every voice line key is unique. **dungeons**: every floor of every dungeon is walkable from its stairs and every boulder room is solvable. **rules**: a battle won and paid, weaknesses, running (and no running from a boss), levels and class points opening the second class, the inn, a wipe (home, healed, a fifth of the gold lost), forging, cooking, watering and harvesting, reeling a fish, the job board, the road out, freeing Sylvara and the Echo Depths endless mode, Equip best (one hero and the whole party: the best wearable piece, none worn twice) and Sell all junk (worn, better, rare and forged gear kept), and the quest chain from the first errand to the Echo Depths (each new quest announced once, not again after a load). **determinism**: same seed and commands → same game; a save round trip plays on identically; unknown and broken saves are rejected. **bot**: the bot frees Sylvara on three seeds with invariants checked as it goes. `ONLY=purity,data,dungeons,rules,determinism,bot`, `VERBOSE=1`. `LONG=7` (a seed) plays the whole story to the ending and prints the day, level and wipes at each sage, ~6 s. |
| `node game-162/dev/browsertest.mjs` | Real Chromium. **desktop** (1280×760) by real keys: the title and the ← Games link, the prologue with its voice lines, creation, Hearthmere, the first quest's banner and the menu opening at it, a held key into a villager (their words stay up), walking, the party menu and the hero pages, all ten counters, a battle won with Enter alone (the party one size and place all fight), the battle window covering no one, code-drawn tiles kept in ordinary memory and the dungeon drawn again when the page comes back, Save & Quit → Continue, 25 s of autoplay. **phones**, touch only (CDP touches) at 390×844, 390×664 and 844×390, at 3× pixel density (the canvas must match it): taps through the story, the touch deck, the quest banner opens the quest page, the d-pad walks, a held d-pad into a villager, a night at the inn and then the d-pad held out of the south gate (the 1.0.0 freeze), on a tall screen the party window under the picture (a hero opens their page and Equip best puts a better sword on them, Items its page, the menu buttons on screen with a party of four) with the deck at the bottom, Sell all junk at the smithy, and auto-battle's Stop button on screen while the fight plays, handing the next round back (and auto-battle ending with its fight), the map zoom (1.5× on a phone, the button cycling 2×, 1×, 1.5×), the hero gliding a step, and the dungeon map button opening a large automap that a tap closes, a battle with the deck put away and every command on screen (and the deck back for walking), and none on a wide one; on its side, the map's roads in a column beside the picture with the deck put away and the place name clear of the gold, and both given back in the village, B opens the menu, every control ≥ 44 px and on screen, the canvas inside the visible viewport, the menu's tabs and Close pinned over 2000 px of list, Settings opened from the menu's System tab on top of the menu with every slider, list and button ≥ 44 px, and Done going back to the menu. **nostorage**: plays with `localStorage` throwing. Fails on any console error, page error or failed request (a missing voice file included). `ONLY=desktop,phones,nostorage`, `SHOTS=1` keeps screenshots in `dev/shots/`. |
| `node game-162/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-162/dev/preview.mjs` | Stands the party in Hearthmere's plaza and writes the 1200×630 Garden preview to `garden/img/games/game-162.jpg`. |
| [art/](art/README.md), [audio/](audio/README.md) | How the generated pictures and sounds were made and processed. |

The browser scripts need `playwright` and a static server on port 8162:

```bash
python3 -m http.server 8162          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-162/dev/node_modules
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`. The game is turn-based and the tests wait on state (`__sb.mode`,
`__sb.ui.sheets.open`), never on the clock. Passing tests don't mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__sb`: `G` (the game), `mode` (`title`, `scene`, `create`, `town`, `world`, `dungeon`, `battle`, `talk`,
`shop`, `fishing`, …), `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `start(seed)` (skips the
title), `load()`, `act(cmd)` (any sim command, e.g. `{ t: 'scene' }`, `{ t: 'create', name, cls, look }`,
`{ t: 'enter', d: 'forest', floor: 1 }`), `autoplay(on, perFrame)` (the bot plays the real game), `skip()` (finish
the current animation), `serialize()`, `title()`.
