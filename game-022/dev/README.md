# Depths Unknown — dev harness

Plain Node scripts, no build step, no test framework.

| Command (from the repo root) | What it does |
|---|---|
| `node game-022/dev/browsertest.mjs` | Real Chromium on desktop (1280×760) and a touch-only phone (390×844). Uses keyboard or touch to drill real ore, winch home, sell it, and buy Hardened Bit. Checks fog after reload at base and mid-trip, including a Seismic Scan. Seeds Singing Vein ore to exercise the ending, keep mining, reload, and New Game. Also checks legacy, invalid, and unavailable storage on desktop. Fails on console or page errors and failed requests. Screenshots go to `dev/shots/`. Needs `playwright` and a static server (`python3 -m http.server 8000` from the repo root). |

Phaser's clock runs slower than wall time under software WebGL, so the test waits for buttons to become interactive rather than sleeping a fixed time.

## Debug hooks

Load the game with `?debug=1` to get `window.__du`:

| Hook | Effect |
|---|---|
| `__du.game` | The `Phaser.Game` (scenes via `__du.game.scene`) |
| `__du.GameState` | The persistent state singleton (credits, cargo, stats incl. `missionComplete`) |
| `__du.SCENE` | Scene keys |
