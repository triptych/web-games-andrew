# Twilight Midway: dev scripts

Plain Node, no build step. Run from the repo root. The browser scripts need a server and `playwright`:

```bash
python3 -m http.server 8201
```

```bash
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright; ln -s ../../dev/node_modules game-201/dev/node_modules
```

| Command | What it does |
|---|---|
| `node game-201/dev/simtest.mjs` | In Node, about 12 s. **purity**, **data** (every girl, monster and booth is complete and painted), **rules**, **skills** (each of the seven does what its card says; an Encore is worth 20%), **troupe** (tags, talents, props, friendship, relics), **night** (events, acts, wishes, matching doubles takings, the stage lifts its neighbours), **determinism** (saves in the middle of a battle and a carnival play on identically), **bot** (whole campaigns by four kinds of player, with a balance table). `ONLY=skills,bot`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-201/dev/browsertest.mjs` | Real Chromium, about 25 s. **film** (the opening: once, captions, three screens, Skip, a broken film), **desktop** by mouse and keys, **loop** (four boss fights, the Gala, a grand night), **phones** by touch at 390×844, 390×664 and 844×390, **story** (scenes, the booth act and wishes on three screens), **auto,nostorage**. `ONLY=phones`, `VERBOSE=1`. Pictures in `dev/shots/bt-*.png`: look at them. |
| `node game-201/dev/balance.mjs [stage]` | The level every squad of four needs to win a stage, and what each girl adds. |
| `node game-201/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game, runs a snippet, takes a screenshot. |
| `node game-201/dev/session.mjs start name w h [touch]`, then `do name "js"` | A game that stays open between commands, for playing by hand from a shell in real time. |
| `node game-201/dev/preview.mjs` | The launcher and share picture. |

`?debug=1` puts `window.__tm` on the page: `G`, `mode`, `seen` (a count of every event), `view`, `ui`, `audio`, `settings`, `act(command)`, `start(seed)`, `ff(seconds)`, `until(fn)` (the bot plays until `fn(G)`), `autoplay(on)`, `everyone(star, level)`, `save()`. `&story=1` lets the scenes play (off in debug), `&fast=N` runs N times the simulation.

Music and voices: [audio/README.md](audio/README.md). The paintings: [art/README.md](art/README.md). The opening film: [trailer/README.md](trailer/README.md).
