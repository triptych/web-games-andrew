# PAGEFORGE dev harnesses

Serve the repo root (`python3 -m http.server 8163`), then:

| Command | What it does |
|---|---|
| `node game-163/dev/simtest.mjs` | Node: purity (no DOM, random, clock, storage in `js/sim`), data sanity, every page's reference solution wins within par and unlocks the next part, per-part rules, jam detection, determinism, real-time pacing, save round trip, bad saves (416 checks) |
| `node game-163/dev/browsertest.mjs` | Chromium: desktop flow with real clicks and keys, two touch phones (390×844, 844×390), blocked storage. `SHOTS=1` keeps screenshots in `dev/shots/`, `ONLY=desktop,phones,nostorage` picks runs |
| `node game-163/dev/play.mjs name "snippet" [waitMs] [w h] [touch]` | One screenshot after a snippet run through the debug hooks |
| `node game-163/dev/preview.mjs` | The Garden preview picture |

`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` points Playwright at the installed Chromium.

## Debug hooks (`?debug=1`, `&fast=N` runs N× the simulation per frame)

`window.__pf`: `G` (live game), `counts` (events seen), `view`, `audio`, `start(seed)`, `open(id)`, `solve(id)` (builds the reference solution), `autoplay(true)` (solves every available page), `ff(seconds)`, `solutionOf(id)`, `playAll()`, `toggleRun()`, `setMode(m)`.
