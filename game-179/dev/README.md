# LANTERNFALL — dev harnesses

Plain Node scripts, no build step, no test framework. Run them from the repo root.

| Command | What it does |
|---|---|
| `node game-179/dev/simtest.mjs` | Runs headless in Node, about a minute. It has eight sections. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a renderer, storage, `Math.random` or the clock, and never import the view, UI or audio. **levels**: every mission type in every biome generates a valid map on many seeds, with every objective and the landing zone reachable on foot and back, no enemy on the pad, and Sable only at the TEMPEST site. **rules** (surface): Quake movement (ground acceleration to run speed, friction, jumps, air control that strafe-jumps past the ground speed), USE completes objectives, a rescue turns into an extraction, the dropship hold, lava and an empty suit hurt, downed and aborted drops, ammo and the fallback to the pistol. **campaign** (orbit): stations and the away-team limit, ward capacity, upgrades, refining, research gating and progress, the cure, the TEMPEST choice, launch fuel, a night's illness and decline, the Corsairs' search, the day limit. **endings**: each of the five endings from a built campaign. **determinism**: the same seed and bots give the same campaign; a save round trip mid-campaign plays on identically; an unknown save version is rejected. **expeditions**: the surface bot plays every mission type in every biome. **balance**: the ship and surface bots play whole campaigns in three styles (hope, balance, corp), print the table, and the endings must vary. Options: `ONLY=purity,levels,rules,campaign,endings,determinism,expeditions,balance`, `SEEDS=n` (4), `VERBOSE=1`. |
| `node game-179/dev/browsertest.mjs` | Runs the real game in Chromium with WebGL (SwiftShader). It has three sections. **desktop**: the title and back link → New Campaign → Space on the focused comms button → every ship tab → reassign a crew member → the briefing (Escape closes it) → Launch → real keys move, turn, jump and fire → Escape pauses and the sim stops → Space resumes without jumping → the bot finishes the drop → debrief → night → day 2 → Save & Quit → Continue · Day 2 → Break orbit → the ending with sixteen epilogues → the title with no save. **phones** (touch only, real CDP touches) at 390×844 and 844×390: taps through the menus, the ship fits, the briefing, the touch deck, stick, look pad, FIRE, JUMP, ⇄, ❚❚ and Resume; controls are at least 44 px, on screen and not overlapping; no sideways scroll; the canvas matches the viewport. **nostorage**: `localStorage` throws, and the game still boots, plays a drop and fails to save quietly. Any console error, page error or failed request fails the run. `ONLY=desktop,phones,nostorage`. Screenshots go in `dev/shots/`. |
| `node game-179/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value) and saves a screenshot to `dev/shots/name.png`. `Q='&fast=4'` adds URL parameters. |
| `dev/art/`, `dev/audio/`, `dev/meshy/` | Shows how the fal pictures, ElevenLabs sound and Meshy models were made, with prompts, scripts and spend. See each folder's README. |

The browser scripts need `playwright` and a static server on port 8179:

```bash
python3 -m http.server 8179          # repo root
```

```bash
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
```

```bash
ln -s ../../dev/node_modules game-179/dev/node_modules
```

No network to unpkg.com? Run `npm pack three@0.165.0 && tar xzf three-0.165.0.tgz && mv package dev/package` at the repo root. The scripts serve three.js from there, or from `THREE_PKG`. If Chromium is installed somewhere unusual, set `PW_CHROMIUM_PATH`.

SwiftShader draws a surface drop at a few frames a second, and the loop caps a frame at 0.05 s. So the tests open the game with `&fast=4`, wait on state rather than the clock, and run long stretches ahead with `__lf.ff()`. Passing tests don't prove the screen shows anything: look at the screenshots.

## Debug hooks (`?debug=1`)

`window.__lf` has:

- **State:** `game` (the campaign `G`; its `E` is the live expedition), `ui` (title, ship, expedition, debrief, night, end), `paused`, `seen` (a count of every sim event drained).
- **Actions:** `start(seed)` skips the title. `act(action)` runs a ship action, as the buttons do. `launch(k)` drops on mission `k`.
- **Bot and time:** `autoplay(on, style)` lets the bots play the real game. The surface bot shoots, dodges and does objectives; the ship bot handles the debrief, night and day, in style `hope`, `balance` or `corp`. `ff(seconds)` runs the expedition ahead synchronously, with the bot if autoplay is on.
- **Other:** `save()`, plus `menus`, `ship` and `stage`.

`&fast=N` runs the simulation N times per frame.

## Balance (simtest, 4 seeds per style)

| Bot style | Saved of 16 | Endings |
|---|---|---|
| hope | ~10 | Lantern Light ×4 |
| balance | ~9.5 | Company Commendation 1, Lantern Light 3 |
| corp | ~10 | Both Hands Full 3, Ash Tide 1 |

Surface-bot win rates (10 tries each):

| Drop | Win rate |
|---|---|
| Rescue / recon, threat 3 | 8/8 |
| Resource, threat 3 | 7/8 |
| Pirate clash, threat 3 | 9/10 |
| Sable's final drop, threat 3, no armour | 4/10 |
| Sable's final drop, threat 4, armour and rifle | 6/10 |

The final drop is meant to need preparation.
