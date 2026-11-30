# SPIKEFALL — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-153/dev/simtest.mjs` | Headless, in Node (~5 s). **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, storage, `Math.random` or the clock. **data**: worlds, creatures, bosses, sprite cells, the skill tree, protocols. **rules**: waves, shooting, rewards, upgrades, skills and respec, taps (every tap pays, the combo, Harvest Pulse, reach, the Auto-Tapper, a tap achievement) and comets, armour, shields, splitting, fog, bosses and assimilation, deploy slots, defender trees, respawns, drones, going down, rage, abilities, takeover and launch, legacy, research and time away, adaptation, protocols, auto-buy. **determinism**: same seed and commands → same game; a save round trip plays on identically. **bot**: 20 minutes per seed with per-step invariants. **balance**: the bot plays the six worlds at two skills; the takeover times must sit in their bands. `ONLY=purity,data,rules,determinism,bot,balance`, `SEEDS=n`, `VERBOSE=1`. |
| `node game-153/dev/pressure.mjs` | Not a test: how much threat each wave carries. Per 10-wave band, the average lowest integrity, how many waves dipped below half, and what share of enemy damage reached the probe rather than the units. `SUMMARY=1` prints one line per world. Same `SKILL`, `HOURS`, `SEED`, `OV` as balance.mjs. |
| `ONLY=game-153 node dev/cloudtest.mjs` | The repo's cloud-save test (mock Supabase): sign-in, Save and Load from cloud, a phone/desktop clash, sign out. Needs a server on 8147. |
| `node game-153/dev/balance.mjs` | Not a test: the macro bot plays and prints a line every 10 minutes and at every takeover. `HOURS=8 SKILL=1 SEED=1 DT=0.1`; `OV='{"WAVE":{"hpGrowth":1.25}}'` overrides config for a sweep. |
| `node game-153/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, New Probe by a real click, waves and kills, a real click zaps a creature, key 1 casts, a tap upgrade and a core upgrade and a skill by real clicks, real clicks on empty ground pay and build a combo, the Awards tab by click and key U, the 50th click earns Tapper I with a toast and an earned card, tabs by click and key, pause stops the sim, Settings stacks over pause and Escape closes it with a slider focused, a boss falls and is assimilated (Units card, on the field), the Warden, takeover, the Launch dialog, Verdance with cores and the defender kept, Save & Quit → Continue, an old save pays time away, art and icons and backdrop loaded, music playing, effects and voices decoded, sound on the master meter, the canvas not blank. **phones** (touch only, real CDP touches) at 390×844 and 844×390: the arena clear of the panel, every control ≥ 44 px, on screen and not covered, a tap zaps, an ability by finger, tabs and a drone by finger, pause stays open after the finger lifts. **nostorage**. Loads the real Google Fonts (the pixel font is much wider than the fallback) and fails if the logo or any dialog overflows; `NOFONTS=1` stubs the fonts when offline. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-153/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. |
| `node game-153/dev/preview.mjs` | The 1200×630 preview for the Garden (`garden/img/games/game-153.jpg`). |
| `python3 -I game-153/dev/art/export.py RAW` | Rebuilds `art/` from the raw ElevenLabs renders ([art/README.md](art/README.md)). |
| `python3 -I game-153/dev/audio/process.py RAW` | Rebuilds `audio/` from the raw ElevenLabs downloads ([audio/README.md](audio/README.md)). |

The browser scripts need `playwright` and a static server on port 8153:

```bash
python3 -m http.server 8153          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-153/dev/node_modules
```

The tests open the game with `&fast=4` and wait on state, never on the clock. Passing tests don't mean the screen
shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__sf`: `G` (the game), `mode`, `seen` (a count of every sim event drained), `view`, `ui`, `audio`, `input`,
`start(seed)` (skips the title), `autoplay(on, skill)` (the bot plays the real game), `ff(seconds, skill, dt)` (run the
sim ahead with the bot shopping), `cmd(c)` (a command as the UI sends it), `away(seconds)` (pay time away), `save()`,
`hasSave()`, `bossFor(wave)`. `&fast=N` runs N× the simulation per frame; it does nothing without `debug=1`.
