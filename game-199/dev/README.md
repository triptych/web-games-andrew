# Strikebreak: dev harnesses

Plain Node scripts, run from the repo root.

| Command | What it does |
|---|---|
| `node game-199/dev/simtest.mjs` | Headless, about 10 s. **purity**; **walls**: every wall is well formed, stands by itself when jolted awake, and each brick on its floor can be hit with some aim and hook; endless walls never hang in the air; **rules**: breaking, falling, steel, the special balls, dynamite, power, bonuses, stars; **lane**: the aim arrives where it points and the ball follows its line; **save**: round trips play on identically, damaged saves are refused; **bot**: every wall cleared near par, with a table; **endless**. `ONLY=walls,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-199/dev/browsertest.mjs` | Chromium with SwiftShader, three browsers at a time, about a minute. **trailer** with the real film (add `&intro=1` to see the offer in debug mode); **desktop** with real keys; **portrait**, **landscape**, **small** with real touches only (aim under the finger, hold, tap-tap, sizes, overlaps, the lane fits between the controls); **sheets**: each dialog's way out stays on screen; **nostorage** and damaged saves. `ONLY=desktop,portrait`. Pictures in `dev/shots/`: look at them. |
| `node game-199/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet, takes a picture. |
| `node game-199/dev/preview.mjs` | The picture for the launcher and share cards. |
| `node game-199/dev/trailer/capture.mjs`, `python3 game-199/dev/trailer/cut.py` | The trailer ([trailer/README.md](trailer/README.md)). |
| `sh game-199/dev/art/get.sh`, `python3 game-199/dev/art/export.py` | The art ([art/README.md](art/README.md)). |

The browser scripts need a server and Playwright:

```bash
python3 -m http.server 8199
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-199/dev/node_modules
```

No unpkg.com? `npm pack three@0.165.0`, unpack it and move `package` to `dev/package`.

## Debug hooks (`?debug=1`, and `&fast=N` for N× the simulation per frame)

`window.__sb`: `G`, `P` (progress), `mode`, `hold` (the meter), `seen` (events since the wall started), `view`, `ui`, `audio`, `input`, `settings`, `start(wall)`, `endless(seed)`, `auto(on)` (the bot plays), `aim(x, hook)`, `ball(id)`, `throw(power)`, `botThrow()`, `ff(seconds)`, `win()`, `open(action)`.

## Balance

Par is the fewest balls that the bot, or a few hundred random plays, managed reliably enough to be fair. A full throw breaks about 40% more than the weakest.
