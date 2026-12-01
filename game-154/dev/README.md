# Trinket Trove — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-154/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **catalog**: every item has its picture, names and ids are unique, set counts, every find helps six sets, every set can fill. **story**: twelve chapters, every line's speaker and mood has a picture, every goal type, rewards, scenes watched, met goals cascade in order, an old save catches up, and when the bot (two skills) reaches each chapter, with bands. **rules**: open, keep, sell, the quick choice, the satchel, sets pay once, ranks, the ending, upgrades, chest tiers (odds measured over 20,000 draws), focus, the lens, lucky opens, trade-ups and their climbing price, the store, wanted items, restocks. **determinism**: same seed and commands → same game; a save round trip plays on identically; bad and old saves. **bot**: 10,000 opens on `SEEDS` seeds at skill 1 and 0.5 with invariants every command, the balance table, pacing bands. `ONLY=purity,catalog,rules,story,determinism,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-154/dev/balance.mjs` | The bot plays longer games (`OPENS=20000 SEEDS=3`) and prints finds, items, sets and chest tier at each milestone. |
| `node game-154/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, the painted art loads, Bixie's prologue (real Space, Escape skips), a real K meets her first goal and chapter 2's scene plays and is clicked through, the story journal and a replay, poking Bixie, real Space/K/mouse on the chest, the quick choice, the find is painted, the sell guard, the Scrapbook (tabs, a set, an item, Escape), the Workshop, the Satchel, the Store, the menu with a real Space, Save & Quit → Continue, New over a save asks. **phones** (touch only, real CDP touches) at 390×844 and 844×390: the prologue's Next and Skip by touch, the chest under the finger, five quick taps make five opens, the card on screen and off the chest, controls ≥ 44 px and on top, the Scrapbook's Close and tabs stay pinned, no sideways scroll. **nostorage**: plays with `localStorage` throwing. Fails on any console error. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-154/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `python3 game-154/dev/art/harvest.py [--sheet]` | Rebuilds `art/items/*.webp` and `js/sim/data/items.js` from `dev/art/manifest.txt` (see [art/README.md](art/README.md)). |
| `python3 game-154/dev/art/chests.py` | Rebuilds the six chests (closed and open) and the backdrop. |
| `python3 game-154/dev/art/cast.py` | Rebuilds Bixie's poses and portraits, the Queen, Vex, Opaline and the coronation (`art/cast/`). |

The browser scripts need `playwright` and a static server on port 8154:

```bash
python3 -m http.server 8154          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-154/dev/node_modules
```

Passing tests don't mean the screen looks right: open the screenshots.

## Debug hooks (`?debug=1`)

`window.__tt`: `G` (the game), `mode`, `seen` (a count of every sim event), `view`, `ui`, `audio`,
`start(seed)` (skips the title), `act(cmd)` (any command, as a button would send it),
`autoplay(on)` (the bot plays the real page, four commands a second), `ff(n)` (the bot plays n opens
at once), `save()`, `hasSave()`, `scenes(on)` (turn the story's automatic scenes off for a test that isn't about the story). `ui.playScene(k, { replay: true })` plays any chapter's scene; `ui.say(text, { force: true })` makes Bixie talk.
