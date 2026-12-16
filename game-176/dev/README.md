# DEAD AIR '89 — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-176/dev/simtest.mjs` | Headless, in Node, about a minute. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock, and import nothing from the front end; the bot never reads a station's frequency, drift, bearing or power, nor where Hollow Pine is. **rules**: the receiver (lock, clarity, the filters, the beam's nulls, drift, the static floor on snow nights), the tape (record, erase, full, clean, backward and half-speed playback, clue decoding), COMPARE, bearings and the pin, keying the mike and the phone, the clock, dawn and WAIT, the last night's warning, strange signals (every crossover's game folder exists), the event cap. **world**: 60 seeds of the valley and the band, each proved: the two bearing lines cross at 35–145°, the source is on the map, every story window holds two clean readings, every script fits a tape, the chart matches the stations. **determinism**: the same seed and commands give the same game; a save made mid-night plays on identically; an unknown save version is refused. **bot**: whole games at skills 1, 0.6 and 0.3 on `SEEDS` seeds (default 8), invariants checked every step, and the balance table (wins, minutes, dawns, recordings, minutes per night). `ONLY=purity,rules,world,determinism,bot`, `VERBOSE=1`. |
| `node game-176/dev/browsertest.mjs` | Real Chromium, about four minutes. **desktop** 1280×760: title and back link, no night card behind the title → New Game, the night card (Escape doesn't skip it) → all four panels fit → real keys tune (→ 0.5 kHz, Shift+← 0.1 kHz, held →), turn the beam, switch the filter, switch the computer's screens → a mouse drag on the dial tunes → K on Dale's net opens the conversation, 1 answers it to the end → R records, S stops, Space plays back and the deck shows the words → a click on the map pins under the pointer → Escape pauses and the night stops → Escape closes Settings with a slider focused → Space presses the focused Resume → Save & Quit → Continue restores → the autoplayer finishes the five nights → the ending, no save left → the title. **phones** (touch only, real CDP touches) at 390×844 and 844×390: the night card survives the finger lifting, the desk fits, every knob, switch, tab and ❚❚ is at least 44 px, on screen and not covered, a touch drag on the dial tunes and on the BEAM knob turns it, FILTER, REC and STOP work, a tap on the map pins under the finger, ❚❚ stays paused after the lift. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/` (git-ignored). |
| `node game-176/dev/seeds.mjs [from to skill]` | The bot plays whole games on many seeds (default 1–60 at skill 1, about 40 s) and lists every seed it loses or needs a dawn for. Exits 1 on any loss at skill ≥ 0.6, or more than 1 in 20 below. The simtest's table uses a few seeds; this is what found a valley where the bot pinned the map with the preacher's bearing. |
| `node game-176/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value) and saves `dev/shots/name.png`. |

The browser scripts need `playwright` and a static server at the repo root:

```bash
python3 -m http.server 8176
```

`BASE` points them at another server. If `import 'playwright'` fails, link the globally installed copy:
`mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright` at the repo root, and
`ln -s ../../dev/node_modules game-176/dev/node_modules` (both are git-ignored).

## Debug hooks (`?debug=1`)

`window.__da` has:

- **State:** `G` (the live game), `mode` (`title`, `play` or `over`) and `seen` (a count of every sim event drained).
- **Modules:** `view` (`view.map.toClient(x, y)` turns map kilometres into page pixels, `view.dial.layout()` the
  dial's geometry), `ui` (`ui.top()` is the open screen, `ui.setScreen('live'|'case'|'chart'|'log')`,
  `ui.setPane('pc'|'deck'|'mapp')`), `audio` and `input`.
- **Calls:**
  - `start(seed)` starts a new game (the first night's card is up: `ui.closeTop()` closes it).
  - `night(n)` jumps to night `n` (earlier goals are not marked done).
  - `send(cmd)` sends a command as the controls do (`{ t: 'tune', f: 7185 }`, `{ t: 'key' }`, …; see
    `act()` in `js/sim/game.js`). Ignored while a screen is open.
  - `autoplay(on, skill)` lets the bot play in real time; it skips the night cards.
  - `ff(seconds)` runs ahead synchronously with the bot playing; events still reach the UI.
  - `save()` and `hasSave()`.

`&fast=N` runs the simulation N× faster. For example, night 4 played by the bot, the computer on its log:

```bash
node game-176/dev/play.mjs night4 "__da.start(2); __da.night(4); __da.ui.closeTop(); __da.ui.setScreen('log'); __da.autoplay(true)" 6000
```

## Sound and pictures

Everything is drawn and synthesised in code: no image or audio files. The voices are formant babble
(`js/audio.js`), shaped per speaker and played backward or at half speed from tape.
