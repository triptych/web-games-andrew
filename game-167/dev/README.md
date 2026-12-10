# WORLDBREAK: Champions of the Garden — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-167/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a canvas, storage, `Math.random` or the clock, and import nothing from the front end. **roster**: 166 playable fighters and 2 bosses, every kit valid (every move does something, no repeated move names), every fighter and stage has art, movesets vary, every story line names a real fighter, twelve chapters ending with the Final Build. **rules**: ↓L L H →S super chains and spends its bar for real damage, a special pressed in hitstop cancels a heavy, standing and crouching guard against highs, lows and overheads, L+H and →H throw and L techs it, a time-out goes to the healthier side, solo is best of three and teams one elimination round, the training dummy stays at 1 HP. **tag**: T tags the next fighter in (with a cooldown), ↓T calls an assist that attacks and goes back, T after a hit is a tag cancel for a bar, T during a super brings the partner in with their own super, red health recovers on the bench, a KO brings in the next teammate and the last KO wins. **determinism**: the same seed and inputs give the same fight; a save round trip plays on identically; an unknown save version is refused. **bot**: whole CPU-vs-CPU matches finish with per-step invariants (positions, meter, one point fighter per side), and a level 8 bot beats a level 1 bot. **trainer**: every lesson of every fighter passes when played as written. **controls**: a double tap back is a backdash well past walking speed (forward, a dash), taps too far apart aren't, holding back walks away from a CPU, L+H throws, and two buttons a frame or two apart count as together (throw, super, ultimate) while five frames apart don't. **response**: a press starts its move on the same frame, a light connects within 4 frames and a heavy within 7, a heavy's hitstop is short, up is airborne within 2 frames, forward moves on the first frame, a press buffered late in a recovery comes out on the first free frame, and a second tap dashes at once. **pace**: the CPU attacks less than half the time at Normal, and each level is busier than the one below. **tutorial**: doing what each of the fifteen tutorial lessons says passes it, and the player can't be knocked out meanwhile. |
| `node game-167/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link → Versus → character select by keys (Enter picks, never presses Back) → a stage → the VS splash → the fight; D walks, J attacks, a key press shows the attack pose within 2 display frames, Escape pauses and the sim stops, O tags, the match ends on the result sheet; Story: the scenes step with Enter and skip with Escape into Chapter 1's fight, Quit to Title; How to Play and Settings open and close. **phones** (touch only, real CDP touches) at 844×390 and 390×844: taps through Versus, select and the stages, the touch deck appears, the stick walks, L attacks, every control is ≥ 44 px and on screen, no sideways scroll, the canvas matches the visible viewport. **tutorial**: a new player's Story starts the tutorial and real keys pass all fifteen lessons, TUTORIAL CLEAR continues to Story and is saved; another new player skips it into Arcade; on a landscape phone the title's buttons all fit and the lesson strip stays above the fighters. **nostorage**: boots and fights with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,poses,trainer,tutorial,nostorage`. Screenshots in `dev/shots/`. |
| `node game-167/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-167/dev/build-fighters.mjs` | Rebuilds `js/sim/fighters.js` (names, games, archetype, element, motif, bios) from `dev/art/roster-src.json` and its own style table. |

The browser scripts need `playwright`. They serve the repo from disk through Playwright's request routing, so
no web server is needed; set `BASE=http://127.0.0.1:8167` to test a real static server at the repo root
instead.

## Debug hooks (`?debug=1`)

`window.__wb` has `G` (the live match), `mode`, `run` (the fight in progress: teams, bots, players), `seen` (a
count of every sim event drained), `view`, `ui`, `audio`, `input`, `progress()`, and:

- `fight(teams, { stage, players, cpu, bot, training, glitchSide })` starts a fight straight away; `bot: n`
  puts a level-n bot on both sides.
- `autoplay(level)` lets a bot play side 1 in real time; `ff(seconds)` runs the match ahead synchronously.
- `point(side)` is that side's point fighter.
- `toTitle()`, `openStory()`, `playChapter(i)`, `startVersus()`, `startArcade()`, `startTraining()`.

`&fast=N` runs N× the simulation a frame. For example, a whole CPU match:

```bash
node game-167/dev/play.mjs cpu "__wb.fight([['c001','c028','c137'],['c022','c064','c014']], { bot: 7 }); await new Promise((r) => setTimeout(r, 3000)); __wb.ff(300); return __wb.G.winner" 1500
```

## Assets

The fighters, stages, music, effects and announcer were made with ElevenLabs; how, and how to remake them,
is in [art/README.md](art/README.md) and [audio/README.md](audio/README.md).
