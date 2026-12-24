# Starfallow: harnesses

```bash
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright   # once, from the repo root
ln -s ../../dev/node_modules game-190/dev/node_modules
node game-190/dev/simtest.mjs          # Node only, about 40 s. ONLY=purity,data,world,rules,story,saves,bot  SEEDS=1,2,3  DAYS=60  VERBOSE=1
node game-190/dev/browsertest.mjs      # Chromium, about 40 s. ONLY=desktop,phone,wide,small,nostorage,pages
node game-190/dev/play.mjs out.png "demo(0, 11)" 1280x720 -- phone.png "demo(2, 20)" 390x844 touch
node game-190/dev/preview.mjs          # garden/img/games/game-190.jpg
```

Pages are served from disk by [harness.mjs](harness.mjs); no server is needed. Screenshots go to `shots/`. [state.js](state.js) gives `demo(season, hour, day)`, a lived-in colony.

`?debug=1` exposes `window.__sf`: `G`, `mode`, `seen` (event counts), `view`, `ui`, `audio`, `input`, `act(command)`, `start(seed, options)`, `load(G)`, `autoplay(on)`, `ff(seconds)` (the bot plays), `save()`. `&fast=N` runs N times the simulation per frame.
