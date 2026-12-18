# Tideline — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-181/dev/simtest.mjs` | Headless, in Node (about 2,700 checks, under ten seconds). **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, three.js, storage, `Math.random` or the clock, and never import the view, UI, audio or storage. **data**: every find and creature is unique, has a real kind and zone, and has its painted icon; the journal is every find and creature; five letters; the bases need real finds. **shore**: the tide stays in range, the still waterline is where sand meets sea, the swash runs up the sand, never past its longest run, and falls back; the dunes stand above the beach; the hut is solid. **rules**: walking and footsteps, the wade limit, the dunes and the hut stop you, kneeling picks up the nearest find into the bag and the journal, kneeling by a creature sketches it, the golden hour, dusk sends you home, waves all day and things washed up, the door asks to go in. **evening**: crafting refuses empty pieces, treasures, more than you have, an unaffordable base, an unknown base and too many parts, consumes what it uses, clamps parts to the board, titles the piece; rename; sleep brings a new morning with new finds. **determinism**: one seed plays two days the same twice. **save**: a round trip, play continuing identically, an unknown version refused. **bot**: on `SEEDS` seeds (default 6) the bot stays on the beach and finite, fills the 48-entry journal and reads every letter within 30 days, and makes art. `ONLY=purity,data,shore,rules,evening,determinism,save,bot`. |
| `node game-181/dev/browsertest.mjs` | Real Chromium + WebGL (SwiftShader). **desktop**: the title painting and the demo walker, How to play and Settings open and close with Escape, a new walk and its morning card, ↑ walks toward the sea and → along it, footprints, standing by a find shows the prompt, Space picks it up and the find card shows its painting, pause stops time; the bot walks out the day; the evening: letters fold away, every evening button on screen, the bench (tap the tray, drag a part, turn it, Finish), naming the piece, it hangs on the wall, the shelf and journal, the window and back, Sleep to day 2 and its morning card; the save; a reload offers Continue, which restores day 2 and the piece. **phones** (touch only) at 390×844 and 844×390: tap through the title and morning, the touch deck, a drag on the stick walks, ✋ picks up, the HUD fits, then the whole evening by taps. **nostorage**: `localStorage` throws, the game still plays to the next morning. Fails on any console error, page error, failed request or HTTP 4xx. `ONLY=desktop,portrait,landscape,nostorage`. Screenshots in `dev/shots/bt-*.png`. |
| `node game-181/dev/play.mjs name "js" [waitMs]` | Starts a game with `?debug=1`, runs a snippet in the page, screenshots to `dev/shots/name.png`. `W`, `H` set the viewport, `Q=low` the graphics, `TITLE=1` shoots the title, `TOUCH=1` a touch device, `SEED=n`. |
| `node game-181/dev/preview.mjs` | The 1200×630 Garden preview (`garden/img/games/game-181.jpg`): mid-afternoon, clear, at the water's edge, HUD hidden. `SEED`, `HOUR`, `X`. |
| `dev/art/`, `dev/audio/` | How the paintings and sounds were made with ElevenLabs, and how to rebuild `assets/`. |

## Serving

The browser scripts serve the repo **from disk** through Playwright routing at `http://tideline.local`, so no HTTP
server is needed. Set `BASE=http://localhost:8181` to test a real server instead (`python3 -m http.server 8181` at the
repo root). When unpkg.com is unreachable, three.js is served from `dev/package` (repo root) or `THREE_PKG`:

```bash
npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package
```

The scripts need `playwright`: `ln -s ../../dev/node_modules game-181/dev/node_modules` (with `npm i playwright` in the repo's `dev/`).

SwiftShader draws a few frames a second, so the tests wait on state, never on the clock, and fast-forward the day with
`__tl.ff(seconds)`. Passing tests don't mean the screen looks right: look at the screenshots.

## Debug hooks (`?debug=1`, `&fast=N`)

`window.__tl`: `G` (the sim state), `mode` (`title`, `walk`, `evening`), `demo`, `view`, `ui`, `audio`, `input`,
`bench`; `start(seed)` begins a new game, `autoplay(on)` lets the bot walk, `ff(sec)` runs the walk ahead with the bot,
`act(cmd)` sends a sim command, `evening()` goes home now, `shot(name)` points the workshop camera (`bench`, `window`,
`shelf`, `board`, `wall`), `place(x, y, face)` moves the walker, `save()`, `hasSave()`, `setWindow(on)`, `closeAll()`.
`view.hourOverride` and `view.weatherOverride` change the light without touching the sim.

`&q=low` halves the water and sand grids (phones get 0.7 automatically).
