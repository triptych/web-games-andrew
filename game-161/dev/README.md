# Little Caldera dev harness

Serve the repo root, then run a harness from the root:

```bash
python3 -m http.server 8161
node game-161/dev/simtest.mjs
node game-161/dev/browsertest.mjs        # ONLY=desktop|phones|storage|media
node game-161/dev/play.mjs name "__lc.start(3); __lc.ff(24*12-8); return __lc.G.day" 1500
```

Playwright must be importable (`mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright`). three.js comes from unpkg in the page; the harnesses serve it from `dev/package` (`npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package`).

- **simtest.mjs**: `ONLY=quests` runs just the story checks. `SEEDS=8` sets how many seeds the bot plays. Fails if `js/sim/` touches the DOM, `Math.random`, the clock or storage.
- **browsertest.mjs**: any console error, page error, failed request or 4xx is a failure.
- **play.mjs**: one screenshot after a snippet, into `dev/shots/`. Args: name, async code, wait ms, width, height, `touch`.

## Debug hooks (`?debug=1`, `&fast=N`)

`window.__lc` has `G`, `mode`, `tool`, `meta`, `view`, `ui`, `audio`, `input`, `start(seed, opts)`, `autoplay(on)`, `ff(seconds)` (the bot plays ahead), `act(cmd)`, `select(tool)`, `tileXY(x, y)` (screen position of a tile, for real clicks), `tap`, `save`, `hasSave`, `hint` (the tile the tutorial marks), `openJournal()`.

## Media

See [../assets/README.md](../assets/README.md).
