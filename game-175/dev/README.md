# MIDWAY MORTIS — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-175/dev/simtest.mjs` | Headless, in Node, about 30 s. **purity**: `js/sim/`, `js/rng.js`, `js/story.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock, and import nothing from the front end. **data**: every spoken line has its clip, every effect and music track its file, every speaker a portrait; the skill tree is connected and every charm changes something; the souls add up to 300. **rules**: the shelf shoves the pile over the lip; a creep that falls sprouts legs and walks; tickets spill as pickups; the glass shields the back of the tray; the popgun and every weapon charm, the dodge, getting hurt, dying, the revive; prizes; the jackpot; the shop. **flow**: a show starts, clears, opens the shop and the next begins; a lost show is replayed from its start with half the tickets; the teddy and Ringmaster Bleak arrive, change phases and fall; the last show wins and frees every soul. **determinism**: the same seed and inputs give the same game, and a save made mid-show plays on identically; an unknown save version is refused. **bot**: whole nights at `SKILLS` (default `1,0.6,0.3`) on `SEEDS` seeds (default 2), invariants checked every step, and the balance table (replays, minutes, kills, seconds per show and deaths). `ONLY=purity,data,rules,flow,determinism,bot`, `VERBOSE=1`. |
| `node game-175/dev/browsertest.mjs` | Real Chromium, about 3 minutes. **desktop**: title and back link, the fonts → a real click on New Game unlocks the sound, every effect loads, Madame Zola speaks and the music plays → Space moves the intro on, Skip starts show 1 with the HUD and the show music → the arrows walk the lantern, Space dodges → the machine drops creeps, they sprout legs, the popgun pops them → Escape pauses and the game stops → Settings sits on top of Pause and Escape closes it from a slider → Space presses the focused Resume (and doesn't dodge) → Save & Quit → Continue restores the show → a cleared show opens the shop to its music; a click selects a charm, a second learns it → Next show → a lost lantern, the dead sheet, "Light it again" → the last show: the boss music, Bleak and his bar → he falls, the ending story to the ending music, the ending sheet with stats, no save left → the title. **phones** (touch only) at 390×844 and 844×390: How to Play keeps Got it on screen however long it is, taps through the story, the whole field on screen, DODGE and ❚❚ at least 44 px, on screen and uncovered, the stick walks the lantern, DODGE dodges, ❚❚ pauses and stays paused after the lift, every charm in the tree is at least 44 px and Next show is on screen, a tap learns a charm. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error, failed request or HTTP error. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/` (git-ignored). |
| `node game-175/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value) and saves `dev/shots/name.png`. |

The browser scripts need `playwright` and a static server at the repo root:

```bash
python3 -m http.server 8175
```

`BASE` points them at another server.

## Debug hooks (`?debug=1`)

`window.__mm` has:

- **State:** `G` (the live game), `mode` (`title` or `play`; `G.phase` says `intro`, `wave`, `shop`, `dead` or
  `won`) and `seen` (a count of every sim event drained).
- **Modules:** `view`, `ui` (`ui.top()` is the open screen, `ui.storyQ` the story playing), `audio`
  (`audio.played` counts every sound and voice played; `audio.loaded` and `audio.failed` count effects) and `input`.
- **Calls:**
  - `start(seed)` starts a new game, intro story and all.
  - `show(n, owned, seed)` skips to show `n` (0-based) with the charms in `owned`.
  - `autoplay(on)` lets the bot play in real time, menus included (it skips stories, shops by its plan and
    retries a lost show).
  - `ff(seconds)` runs the show ahead synchronously with a bot playing; events still reach the view and the sound.
  - `later()` is the pending beat after a show ends (`{ t, fn }`), `save()` and `hasSave()`.

`&fast=N` runs the simulation N× faster. For example, the teddy's show with a few charms, played by the bot:

```bash
node game-175/dev/play.mjs teddy "__mm.show(4, ['quick','magnet','belly','double']); __mm.autoplay(true)" 12000
```

## Assets

Every picture, track, effect and voice came from ElevenLabs. How they were made, and how to remake them, is in
[art/README.md](art/README.md) and [audio/README.md](audio/README.md). The icon's prompt is game-175's entry in the
repo's `dev/game-icons.json` (painted with ElevenLabs' Nano Banana 2, cropped to its centre square by
`dev/make-icons.py`).
