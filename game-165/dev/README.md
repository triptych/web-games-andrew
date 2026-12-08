# LEXEUM — dev harnesses

Everything runs from the **repo root**. The browser harnesses need `playwright` (link a global install in once:
`mkdir -p node_modules && ln -s "$(npm root -g)/playwright" node_modules/playwright`) and a static server:

```bash
python3 -m http.server 8165          # from the repo root
```

| Command | What |
|---|---|
| `node game-165/dev/simtest.mjs` | Node only, about 2 s. Purity (no DOM, clock, `Math.random` or view imports in `js/sim/`), the data (every verb and walkthrough word is in the dictionary), the board rules and scoring, the parser (gates, bare verbs, flavour, DAWN locked until four golden tiles), determinism and a mid-game save round trip on three seeds, and the bot escaping on every seed at skills 1, 0.6 and 0.35 inside asserted turn bands. `SEEDS=200` for more. |
| `node game-165/dev/browsertest.mjs` | Chromium. **desktop** 1280×760: title, New Game, LOOK spelled by clicking a square and typing, chip + Do it, a typed command and a refused one, a real mouse drag, Recall, the hint, Save & Quit → Continue, a reload → Continue, a full bot game to the dawn screen, every picture and the audio files load. **phones** 390×844 and 844×390, touch only: every control ≥ 44 px (chips ≥ 32) and on screen, no sideways scroll, the board fits, LOOK spelled with real taps, the Story badge, the chip and Do it, the menu stays open. **nostorage**: localStorage throws; it still plays. Fails on any console error, page error, failed request or HTTP error. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-165/dev/play.mjs <name> "<js>" [waitMs] [w h] [touch]` | One screenshot after a snippet: `node game-165/dev/play.mjs mid "__lx.start(3); __lx.bot(12)" 1200`. |
| `python3 -I game-165/dev/art/export.py RAW [SQ]` | Raw paintings → `art/*.webp` ([art/README.md](art/README.md)). |
| `python3 -I game-165/dev/audio/process.py RAW` | Raw ElevenLabs audio → `audio/*.mp3` ([audio/README.md](audio/README.md)). |

Repo-wide checks that cover this game: `ONLY=game-165 node dev/smoketest.mjs` (also with `NOSTORAGE=1`),
`node dev/check-avatars.mjs`.

## Debug hooks (`?debug=1`)

`window.__lx`:

| | |
|---|---|
| `G` | the live game (read it, don't write it) |
| `mode` | `title` or `play` |
| `seen` | a count of every sim event drained, by type |
| `start(seed)` | a new game on that seed |
| `act(cmd)` | run any `act()` command (`{ t: 'say', words: ['look'] }`) and drain its events |
| `bot(n, skill)` | the bot plays n turns at once |
| `autoplay(on, skill)` | the bot plays on a timer (`&fast=N` makes it N× faster) |
| `hint()` | the hint text, without spending a hint |
| `screen()` | the screen on top, or null |
| `play` | the play-screen controller (cursor, selection, pane) |
