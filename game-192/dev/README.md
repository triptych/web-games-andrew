# Dead Still: dev harnesses

Plain Node, run from the repo root. The browser scripts serve the repo from disk, so no server is needed. Set up once: `playwright` linked into `dev/node_modules` and `dev/package` (three.js r165) as in [dev/README.md](../../dev/README.md), then `ln -s ../../dev/node_modules game-192/dev/node_modules`.

| Command | What it does |
|---|---|
| `node game-192/dev/simtest.mjs` | The rules in Node. `ONLY=purity,map,rules,cat,menu,forecast,save,words,story,long`. **menu**: every legal command has a button. **forecast**: the dotted line is exactly what happens, over random play. **save**: same seed same game, round trips, undo of every command. **story**: the bot plays all nine nights at three skills. |
| `node game-192/dev/browsertest.mjs` | The real page. `ONLY=desktop,flow,phone,land,nostorage`; each part has its own browser, so run them side by side. Real clicks, keys and touches; every button big enough, on screen and uncovered; fails on any console error. |
| `node game-192/dev/balance.mjs` | The balance table. `SEEDS=n SKILL=1,0.4 LEVEL=grim LONG=1 CAP=16`. |
| `NIGHT=5 node game-192/dev/trace.mjs` | What the bot does in one night, turn by turn. |
| `node game-192/dev/play.mjs name "js" [ms] [w h] [touch]` | Run a snippet, take a picture in `dev/shots/`. |
| `SET=a node game-192/dev/tour.mjs` | Pictures of every creature (`a`) and the effects (`b`). |
| `node game-192/dev/preview.mjs` | The launcher and share picture. |

`?debug=1` gives `window.__ds`: `G`, `mode`, `busy`, `view`, `seen`, `act(cmd)`, `legal()`, `select(room)`, `night(n)` (straight into a night), `day(n)`, `bot(turns, skill)`. `&fast=N` speeds up the animation.
