# Moss & Marigold — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-173/dev/simtest.mjs` | Headless, in Node, about 540 checks in under a second. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: every scene line has a real speaker, every customer has all their counter lines and two friendship scenes, every favour names real people, items, flowers and upgrades, and every flower can be unlocked and fed. **rules**: sowing, watering, growth at night, the perfect-bed bonus, feeds (ember ash, moonwater, the ones flowers need), harvests, orders, shipping, upgrades (the copper can, new beds), bouquets, every counter answer, a favour from offer to reward, evening friend scenes, the festival on day 28 and the game going on after it. **requests**: the morning hint (what to sow for each favour, beds that bloom too late not counted, seeds and feeds missing, bouquet kinds, the festival row), and every open favour listed each morning of a whole bot game. **determinism**: same seed and moves → same game; a save round trip every few moves in every mode changes nothing; an unknown save version is refused. **bot**: whole runs to the festival at skill 1, 0.6 and 0.3 on 12 seeds each, never stuck, with the balance table below. `ONLY=purity,data,rules,requests,determinism,bot`, `SEEDS=N`, `VERBOSE=1`. |
| `node game-173/dev/browsertest.mjs` | Real Chromium. **assets**: every backdrop, portrait (both looks), track, effect and the item sheet exist in every size. **desktop**: the name screen, Space through the intro (the name appears), a favour's requests card (what to sow, the wanted seeds first in the picker, a tap opens the favours list, gone in the shop), a mouse click on a bed opens the seed picker and doesn't move the beds, sowing and the cursor hopping on, keys through a whole afternoon, L for the ledger and an order, Enter to sleep, the menu by keys (Space on a focused button, Escape out of Settings with a slider focused), Save & Quit → Continue, the bot to the festival and its ribbon card. **phones** (touch only, real touches) at 390×844 (3×) and 844×390: taps through everything, every control ≥ 44 px, on screen and on top, the beds between the HUD and the garden bar and still when the picker opens or the info wraps, the requests card clear of the beds and the bar, the canvas at device resolution, the 2752 backdrop and ≥ 800 px portraits at 3×, the ledger's tabs and Close pinned over a 2000 px list, Settings over the menu, no sideways scroll. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=assets,desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-173/dev/play.mjs name "js" [waitMs] [w h] [touch] [dpr]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-173/dev/preview.mjs` | The Garden's 1200×630 picture, `garden/img/games/game-173.jpg`: an afternoon customer at the counter with the answers up (`WHO=pip` for someone else). |

The media pipelines are in [art/README.md](art/README.md) and [audio/README.md](audio/README.md).

The browser scripts need `playwright` and a static server on port 8173:

```bash
python3 -m http.server 8173          # repo root
mkdir -p node_modules && ln -s "$(npm root -g)/playwright" node_modules/playwright
```

Chromium somewhere unusual? Set `PW_CHROMIUM_PATH`. The tests wait on state, never on the clock. Passing tests don't
mean the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__mm`:

- `G` (the game), `mode` (`title` or `play`; the sim's own mode is `G.mode`: `scene`, `garden`, `shop`, `evening`),
  `sel` (the selected bed), `seen` (a count of every sim event drained).
- `ui`, `audio`, `stage`, `garden`: the client objects. `garden.rects` is where each bed sits on screen, which the
  browser test uses to click and tap beds.
- `start(seed, name)` skips the title and the name sheet.
- `act(cmd)` sends a command exactly as a click or a key would (`{ t: 'plant', bed: 0, flower: 'daisy' }`,
  `{ t: 'serve', opt: 'sell' }`, `{ t: 'sleep' }` …; the list is at `act()` in [game.js](../js/sim/game.js)).
- `ff(days)`: the bot plays that many days at once (it stops at the end of the festival so the card shows).
- `stepUntil(pred, n)`: bot moves until `pred(G)` holds, to reach a particular moment.
- `autoplay(on, ms)`: the bot plays a move every `ms` through the real view.

## Balance (bot, 12 seeds each)

| skill | gold | silver | bronze | rosette | avg score | avg bouquet | friends cheering | favours done |
|---|---|---|---|---|---|---|---|---|
| 1 (careful) | 4 | 6 | 2 | 0 | 230 | 146c | 4.7 | 7.3 |
| 0.6 | 5 | 6 | 1 | 0 | 230 | 152c | 4.2 | 7.3 |
| 0.3 (careless) | 2 | 4 | 1 | 5 | 165 | 75c | 4.8 | 7.4 |

The ribbon is gold at 250, silver at 180, bronze at 110: the best bouquet's value, plus 12 for every friend at five
hearts, plus half the shop's reputation. The careless bot forgets to water, sows at random and sells its festival
flowers, and five times in twelve brings a poor bouquet or none.
