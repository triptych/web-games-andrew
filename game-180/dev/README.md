# Hearthbloom: dev

The game ships as one file, [`../index.html`](../index.html): HTML, CSS, every script, and every ElevenLabs picture
and sound as a `data:` URL. It is built from the sources here; never edit `index.html` by hand.

```
dev/
├── build.mjs        # src/ + media/ → ../index.html (and media/ back out of it, see below)
├── src/
│   ├── shell.html   # the page: top bar, stage, map layer, d-pad, panel, title, creator, sheet, day card
│   ├── style.css    # parchment and woodland-blue UI; wide (side panel) and narrow (panel below) layouts
│   ├── data.js      # items (56), monsters (8), villagers (8), zones, milestones, creator options  ┐ the sim:
│   ├── sim.js       # Sim.act(G, cmd): pure, seeded, turn based; maps, battles, bot               ┘ pure
│   ├── art.js       # procedural pixel art: icons, chibis (16 and 32 px, 4 facings), monsters, tiles, textures
│   ├── audio.js     # ElevenLabs recordings ("Storybook") or a Web Audio synth ("Chiptune"); music, voices
│   ├── view.js      # the 320×192 canvas: village, outdoor zones, the dungeon raycaster, battles, effects
│   └── app.js       # boot, saves, the panel and sheets, the creator, input, the loop, debug hooks
├── media/           # not in git: written back out of ../index.html by the build (see below)
├── art/README.md    # the ElevenLabs pictures: model, prompts, how they were made
├── audio/README.md  # the ElevenLabs music, effects and voices: prompts, voice cast, processing
├── simtest.mjs      # Node: purity, data, rules, battles, dungeon maps, determinism, save, bot balance
├── browsertest.mjs  # Chromium: desktop flow, touch phones both ways, blocked storage
└── play.mjs         # one screenshot after a snippet, for iterating on visuals
```

## Build

```bash
node game-180/dev/build.mjs            # writes game-180/index.html
node game-180/dev/build.mjs --extract  # first rewrites dev/media/ from index.html, then builds
```

The scripts are concatenated in the order data, sim, art, audio, view, app inside one IIFE. The build keeps the
`share-meta` and `pwa` head blocks that `dev/add-meta.mjs` and `dev/add-pwa.mjs` put into `index.html`.

`dev/media/` is gitignored so the 9 MB of media is stored once, inside `index.html`. On a fresh checkout the build
notices the folder is missing and extracts it from `index.html` byte for byte. Change a picture or a sound by
putting the new file in `dev/media/` and building.

**The art is never resized.** The portraits (1024²), the title and the world map (1376×768) are embedded as
lossless WebP, pixel-identical to what ElevenLabs returned, and shown in `<img>` elements with
`image-rendering: pixelated`. Don't draw them into the 320×192 canvas, which would downsample them.

## Run

Serve the repo root (not `npx serve`, which redirects `index.html` to the launcher):

```bash
python3 -m http.server 8180
```

Then open http://127.0.0.1:8180/game-180/index.html. Add `?debug=1` for the hooks below.

## Tests

Playwright comes from the global install, linked once:

```bash
mkdir -p dev/node_modules && ln -sfn "$(npm root -g)/playwright" dev/node_modules/playwright
ln -sfn ../../dev/node_modules game-180/dev/node_modules
```

```bash
node game-180/dev/simtest.mjs        # 451 checks and a balance table
node game-180/dev/browsertest.mjs    # 109 checks; ONLY=desktop|phone|phone-l|nostorage
BASE=http://127.0.0.1:8180 ONLY=game-180 node dev/smoketest.mjs
BASE=http://127.0.0.1:8180 NOSTORAGE=1 ONLY=game-180 node dev/smoketest.mjs
```

- **simtest** loads `data.js` and `sim.js` with `new Function` (the same text the page runs). It checks that the
  sim never touches the DOM, `Math.random` or the clock; that the data tables are complete (40+ items in four
  categories, every item obtainable, every request obtainable when it is asked); battles, naps and befriending;
  that every dungeon floor has stairs, chests and a reachable layout; that a seed replays exactly and a save
  round-trips; and a bot plays six seeds for 45 days with a balance table.
- **browsertest** plays the built page: the creator, the village, the map, the forest, sheets (Escape from a
  focused slider, Space on a focused button, pinned head and foot with 2000 px of filler), the dungeon, a battle won
  with the number keys, save and Continue after a reload, and autoplay to the next day. It checks that every
  embedded picture decodes at its full size, that the recorded effects decode and the music plays. On touch-only
  phones (390×844 and 844×390) the d-pad is up before the first tap, nothing covers its buttons, and tapping it
  walks and turns. With storage blocked the game still plays.

## play.mjs

```bash
node game-180/dev/play.mjs village "__hb.start(3)" 800
node game-180/dev/play.mjs forest "__hb.start(3); __hb.act({t:'setOut'}); __hb.act({t:'travel',zone:'forest'})" 800
node game-180/dev/play.mjs dungeon "__hb.start(3); __hb.G.unlocked.push('dungeon'); __hb.act({t:'setOut'}); __hb.act({t:'travel',zone:'dungeon',floor:1})" 800
node game-180/dev/play.mjs phone "__hb.start(3)" 800 390 844 touch
```

Screenshots go to `game-180/dev/shots/` (gitignored). `DPR=2` for a sharper one.

## Debug hooks (`?debug=1`)

`window.__hb`:

| | |
|---|---|
| `G` | the live game state (read it; change it only through `act`) |
| `act(cmd)` | run one sim command, e.g. `{t:'setOut'}`, `{t:'travel', zone:'beach'}`, `{t:'move', dir:0}`, `{t:'step', rel:'f'}`, `{t:'bonk'}` |
| `seen` | a count of every sim event the page has drained |
| `busy()` | true while an animation runs or events wait to be drained |
| `start(seed, look)` | a new game with no title, creator or day card |
| `load(data)` | load a serialized game |
| `auto(on)` | let the bot play (closes sheets and day cards as it goes) |
| `Sim`, `View`, `Sound`, `UI`, `MEDIA`, `settings` | the modules |

## The sim

Turn based: every player action is one `Sim.act(G, cmd)`, which returns whether it did anything and pushes
events onto `G.events`. The page drains them once a frame into the view (effects), the sound and the UI (toasts,
sheets). The RNG state lives in `G.rs`, so a save is `JSON.stringify(G)` without the events. Maps are not saved:
outdoor zones and dungeon floors are rebuilt from the seed with their own hash-seeded RNG, and only what changed
(opened chests, gathered spots, explored cells, revealed secrets) is stored.
