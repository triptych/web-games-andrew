# WYRM ROM: dev tools

Everything here runs from the **repo root**. The browser harnesses need a static server there:

```bash
python3 -m http.server 8177
```

`dev/node_modules` is a symlink to the repo's `dev/node_modules` (Playwright); it is gitignored, as is `dev/shots/`.
Make it once with `ln -s ../../dev/node_modules game-177/dev/node_modules`.

## simtest.mjs (Node, no browser)

```bash
node game-177/dev/simtest.mjs
ONLY=rules,bot SEEDS=20 node game-177/dev/simtest.mjs
```

| Section | Checks |
|---|---|
| `purity` | `js/sim`, `js/rng.js`, `js/config.js` never touch the DOM, storage, `Math.random`, the clock, or import the view |
| `data` | every table is consistent: enemies and bosses have sprites, weaknesses are elements, every region's boss exists, every Old Dot line, effect, song and art sheet has its file |
| `rules` | the desktop (hunger, mood, sleep, petting, feeding, eating files, sneezes, time away, drawings, hardware, buildings, incubating, merging, hybrids) and the dungeon (moves, turns, walls, attacks, breath by element, spells, chests, cages, keys, the ladder, crashes, bosses, the ending) |
| `reach` | `REACH` seeds (default 60) × every floor of every region: the stairs (or the boss), every item, cage, chest and monster are reachable from the ladder; one cage a floor; no monster starts within 4 steps |
| `determinism` | the same seed and commands give the same game; a save round trip mid-dungeon plays on identically |
| `bot` | the bot plays whole games on `SEEDS` seeds (default 8) at each skill in `SKILLS` (default `1,0.8,0.6`) with per-turn invariants, and prints the balance table: endings, runs, crashes, level |

## browsertest.mjs (Chromium)

```bash
node game-177/dev/browsertest.mjs
ONLY=phones node game-177/dev/browsertest.mjs
```

`desktop` (1280×760), `phones` (touch-only at 390×844 and 844×390, real CDP touches) and `nostorage` (localStorage
throws). The file's header lists every step. It fails on any console error, page error or failed request. Env:
`BASE` (default `http://127.0.0.1:8177`), `ONLY`.

## play.mjs (one screenshot)

```bash
node game-177/dev/play.mjs "__wr.start(3); __wr.enter(0)" dungeon.png
W=390 H=844 TOUCH=1 node game-177/dev/play.mjs "__wr.start(3); __wr.ff(4)" phone.png
```

Runs the snippet in the page, answers any message box it opened (unless `KEEPMSG=1`), waits `WAIT` ms (default 700)
and writes `dev/shots/<name>`. Env: `W`, `H`, `TOUCH`, `FAST`, `WAIT`, `DPR`, `KEEPMSG`.

## Debug hooks: `?debug=1`

`window.__wr` exists only with `?debug=1`. `&fast=N` speeds up the desktop clock and the dungeon camera.

| Hook | What |
|---|---|
| `G`, `mode`, `layer` | the live game; `title` or `play`; `desk` or `dun` (what is on screen) |
| `seen` | a count of every sim event drained (`{ kill: 12, boss: 1, ... }`) |
| `desk`, `crawl`, `ui`, `audio`, `input` | the view, UI, audio and input objects |
| `start(seed)` | a new game with a quick boot (no boot screen) |
| `cmd(c)`, `enter(ri)` | send any sim command (`{ t: 'feed' }`, `{ t: 'move', d: 0 }`...); open region `ri` (0 = C:\DOCS) |
| `busy()` | true while the dungeon camera glides or events wait to be shown |
| `ff(runs, skill)` | finish the current dungeon, then let the bot play `runs` more trips, synchronously (their events are dropped, not counted in `seen`) |
| `autoplay(on)` | the bot plays through the real UI, a turn a frame |
| `away(sec)` | apply time away, as a closed tab does |
| `save()`, `hasSave()` | save now; is there a save |
| `sprites` | which art sheets loaded |
| `stage()` | `{ mode, top, stack }`: the sim mode and the open screens |

## Assets

`art/README.md` and `audio/README.md` say how the ElevenLabs art, music, effects and voice were made, with every
prompt in `art/prompts.json` and `audio/prompts.json`, and how to rebuild the files (`art/export.py`,
`audio/process.py`).
