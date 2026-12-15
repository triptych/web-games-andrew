# Moss & Marigold — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-173/dev/simtest.mjs` | Headless, in Node, about 1200 checks in a few seconds. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: every scene line has a real speaker, every customer has all their counter lines, three story chapters (numbered, hearts rising, a `req` flag that something can set, a hint when it is locked, real rewards) and two evenings out, every favour names real people, items, flowers and upgrades, every flower can be unlocked (favours, chapters, Corvin's cart) and fed, and every icon is a real, unique cell of the sheet. **rules**: sowing, watering, growth at night, the perfect-bed bonus, feeds (ember ash, moonwater, the ones flowers need), harvests, orders, shipping, upgrades (the copper can, new beds), bouquets, every counter answer, a favour from offer to reward, evening friend scenes, the festival on day 28 (friends cheering, capped) and the game going on after it. **requests**: the morning hint (what to sow for each favour, beds that bloom too late not counted, seeds and feeds missing, bouquet kinds, the festival row), and every open favour listed each morning of a whole bot game. **stories**: chapters play one at a time, CHAPTER_GAP days apart and only once hearts and flags allow; newcomers arrive on their day; an evening out plays a ready chapter, else a hangout worth hearts, once an evening; staying in with Biscuit rests you for the morning; choices set flags that later lines and chapters read; a chapter's reward (seeds, an unlock, Juniper's Saturdays, Sorrel's barge and its better shipping rate). **kits**: raised beds yield one more, a cloche waters itself at dawn, a cold frame starts seeds a day ahead, kits survive harvest and clearing, the frame only once Pebble has built it, a v1 save migrates. **determinism**: same seed and moves → same game; a save round trip every few moves in every mode changes nothing; an unknown save version is refused. **bot**: whole runs to the festival at skill 1, 0.6 and 0.3 on 12 seeds each, never stuck, with the balance table below. `ONLY=purity,data,rules,requests,stories,kits,determinism,bot`, `SEEDS=N`, `VERBOSE=1`. |
| `node game-173/dev/browsertest.mjs` | Real Chromium. **assets**: every backdrop (the river lane too), portrait (both looks, the four newcomers too), track, effect and the item sheet exist in every size. **desktop**: the name screen, Space through the intro (the name appears), a favour's requests card (what to sow, the wanted seeds first in the picker, a tap opens the favours list, gone in the shop), a mouse click on a bed opens the seed picker and doesn't move the beds, sowing and the cursor hopping on, keys through a whole afternoon, L for the ledger and an order, Enter to sleep, an evening out (✦ on the button when a chapter is ready, E opens the sheet, Pip's chapter plays, the button greys after, the Friends tab shows the story line), building a raised bed from the Feed picker, all fifteen beds between the HUD and the bar, the menu by keys (Space on a focused button, Escape out of Settings with a slider focused), Save & Quit → Continue, the bot to the festival and its ribbon card. **phones** (touch only, real touches) at 390×844 (3×) and 844×390: taps through everything, every control ≥ 44 px, on screen and on top, the beds between the HUD and the garden bar and still when the picker opens or the info wraps, the requests card clear of the beds and the bar, all fifteen beds on screen and ≥ 44 px, the canvas at device resolution, the 2752 backdrop and ≥ 800 px portraits at 3×, the ledger's tabs and Close pinned over a 2000 px list, Settings over the menu, no sideways scroll. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=assets,desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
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

| skill | gold | silver | bronze | rosette | avg score | avg bouquet | friends | favours done | scenes seen |
|---|---|---|---|---|---|---|---|---|---|
| 1 (careful) | 4 | 7 | 1 | 0 | 253 | 149c | 9.1 | 10.8 | 28.8 |
| 0.6 | 6 | 5 | 1 | 0 | 269 | 171c | 8.8 | 11.1 | 28.3 |
| 0.3 (careless) | 0 | 10 | 2 | 0 | 230 | 135c | 7.3 | 10.7 | 21.3 |

The ribbon is gold at 265, silver at 205, bronze at 130: the best bouquet's value, plus 10 for every friend you have
met (at most six count), plus half the shop's reputation. The careless bot forgets to water, sows at random, goes out
on fewer evenings and brings a smaller bouquet. The careful bot spends on raised beds and visits whoever has a chapter
ready, so it sees more of the stories; the 0.6 bot keeps more coins for its bouquet and edges ahead on gold.
