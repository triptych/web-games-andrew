# SUPERNOVA SQUADRON — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-169/dev/simtest.mjs` | Headless, in Node, about 40 s. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock, and import nothing from the front end. **data**: every enemy, boss, item and backdrop has its picture; every one of the 63 story lines, every announcer call, effect and music track has its sound file; every speaker has a portrait; no voice id is used twice. **rules**: the stick and the drag (capped), auto-fire and rapid fire, every item, shields, losing a ship (the screen clears, a power crystal drops), respawning, game over and Continue, bombs, the Supernova (it waits for a full meter, burns through a big ship, eats bullets, ends on time), star medal chains, extends, kills, chains and the multiplier. **flow**: the waves of a sector come in order, then the boss, the sector clear and the next sector; the last boss wins the game; every enemy kind and every boss runs a minute with no NaN, several attacks and the bullet cap kept; a boss changes phase as it weakens. **determinism**: the same seed plays the same game, and a save made mid-fight plays on identically; an unknown save version is refused. **bot**: whole games at `SKILLS` (default `1,0.6,0.35`) on `SEEDS` seeds (default 3), invariants checked as they play, and the balance table. Loose bands: the best pilot wins at least half its games, a weaker one loses at least as many ships, a won game takes 10–33 minutes, every boss 10 s to 3 min. `ONLY=purity,data,rules,flow,determinism,bot`, `VERBOSE=1`. |
| `node game-169/dev/browsertest.mjs` | Real Chromium, about 2 minutes. **desktop**: title and back link, the fonts → a real click on LAUNCH! unlocks the sound and every effect loads → the intro scene types, Space moves it on, Pip speaks, Skip ends it → the stage music plays → the arrows and a mouse drag fly the ship, which fires on its own → X bombs, C fires a full Supernova → Escape pauses and the game stops → Resume → Save & Quit → Continue restores the game without replaying a scene → a boss: its scene, the boss music, its bullets, Pip's radio call when the ship is hit → game over: Vorgoth's scene, the sheet, Continue → the last boss falls: the bossdown scene, the victory, the ending scene over its picture, the victory sheet with stats and no save left → the title shows the best score. **phones** (touch only, real CDP touches) at 390×844 and 844×390: taps through the intro, the whole field on screen, Bomb, Nova and ❚❚ at least 44 px and on screen, a finger dragged anywhere on the field moves the ship the same way, a tap on Bomb bombs, ❚❚ pauses and stays paused after the lift, and the radio panel is clear of the buttons (and beside the field when the phone is on its side). **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error, failed request or HTTP error. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-169/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value) and saves a screenshot to `dev/shots/name.png`. |

The browser scripts need `playwright` and a static server at the repo root:

```bash
python3 -m http.server 8169
```

`BASE` points them at another server.

## Debug hooks (`?debug=1`)

`window.__ss` has:

- **State:** `G` (the live game), `mode` (`title`, `play`, `over` or `victory`), `seen` (a count of every sim
  event drained) and `story` (the scenes already shown this game).
- **Modules:** `view`, `ui`, `audio` (`audio.played` counts every sound and voice played) and `input`.
- **Calls:**
  - `start(seed)` starts a new game, intro scene and all.
  - `autoplay(on, skill)` lets the bot fly in real time.
  - `ff(seconds, skill)` runs the game ahead synchronously with the bot flying; events still reach the view, the
    sound and the story.
  - `jump(sector, wave)` cuts to a wave, or to a sector's boss with `wave = 'boss'`.
  - `scenes(on)` turns the story scenes off or on (`&noscenes=1` starts with them off); `skipScene()` ends the
    one playing.
  - `save()` and `hasSave()`.

`&fast=N` runs the simulation N× faster (scene delays follow it; banners and particles don't). For example, the
Frostfang fight, flown by the bot for four seconds:

```bash
node game-169/dev/play.mjs frost "__ss.scenes(false); __ss.start(3); __ss.jump(2, 'boss'); __ss.autoplay(true)" 4000
```

## Assets

Every picture, track, effect and voice came from ElevenLabs. How they were made, and how to remake them, is in
[art/README.md](art/README.md) and [audio/README.md](audio/README.md).
