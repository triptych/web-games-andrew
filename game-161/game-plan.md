# Little Caldera: game plan

A cozy island builder with a 4X heart. You are a tiny volcano god who has just risen from the sea. Raise land, grow forests and rivers, welcome villagers, make friends of four gods and strike deals with them, and keep your island safe from Ashmaw, a rival volcano who wants nothing but ash. Engine: sim/view with three.js r165 (import map from unpkg), vanilla JS modules, no build step.

## Design pillars

1. **Everything feeds everything.** Lava pays for every action. Villagers and faith warm the crater (more lava). Land type decides what you can build. Buildings need villagers to work (unstaffed ones make 25%). Gods' wishes depend on what the island has. Their deals pay for fish, rain, shields and herds, and cost resources every dawn. Friendship unlocks tools, and tools open more land and buildings.
2. **Cozy, but with stakes.** Nothing is timed except the month (30 days of 24 seconds) and Ashmaw's bombs, which start on day 5 and grow. A bad day loses some trees and huts, not the game; only the crater's heart can lose it.
3. **Defence is a conversation.** Totems (radius 3, 70% block), the sea wall, the storm shield deal (50%) and the tide deal (shore tiles) all come from friends. Striking back (15 lava) hits for 4 + 2 per ally and angers Ashmaw (extra bombs at dawn, up to 3).
4. **Progress carries over.** Tools and friends unlocked in the story are kept. The Sandbox starts a new island from a seed with them and a stock scaled from lifetime totals; the rival is off by default.

## Rules in numbers (all in [js/config.js](js/config.js))

- Map 32 / 40 / 48 tiles square. Tile terrain: sea, sand, grass, forest, rock, lava, ash, river. The player's volcano is in the middle; Ashmaw's island is about 0.34 n away.
- Time: a tick is one game second, a day is 24 ticks, a month is 30 days. The sim steps 0.1 s; `?fast=N` runs N steps per frame.
- Start stock: lava 14, wood 12, food 8. Lava income = base × heart factor + 0.012 × villagers + 0.004 × faith.
- Gods: Cirra (sky), Old Tidewick (ocean), Mossmother Burr (land), Fennel (animals). Each is met when a census condition holds, has two wishes (+15 friendship), takes gifts (liked +6, other +2, pearls +8, three a day), and offers deals (rain, shield, fish, pearls, tide, regrow, ward, herds, guard) paid up front and every dawn; one you can't pay lapses.
- Ashmaw: 80 hp, regen 2 a day. Bombs start day 5 and grow with the day; days 8, 16 and 24 are big (+2). A bomb aims at the crater 30% of the time, a building 35%, otherwise a random land tile. The heart starts at 8, loses 1 per bomb within 2 tiles of the crater and regrows 1 every 3 days.
- Endings: defeat Ashmaw (win), reach day 30 (peace), or heart 0 (lose).

## Modules

| Path | Role |
|---|---|
| `js/sim/` | Pure and seeded (`rng.js`): `data.js` tables, `world.js` terrain, `game.js` rules (`newGame`, `check`, `act`, `step`, `suggest`, save/load, meta), `quests.js` the story (chapters, 23 quests, bonus quests, 34 achievements, `stepQuests`), `bot.js` the player used by tests and the title's demo. |
| `js/view/view.js` | three.js: tile-quad terrain with vertex colours, instanced trees, primitive-built models, villagers, animals, gods, particles, bombs, day/night, orbit camera, picking. Reads `G`, never writes it. |
| `js/ui.js`, `js/main.js` | DOM screens, HUD, toolbar, dialogue; mode machine, fixed-step loop, event drain, debug hooks (`window.__lc` under `?debug=1`). |
| `js/audio.js` | Web Audio: a synth for every sound, replaced by the ElevenLabs recordings in [assets/audio/manifest.json](assets/audio/manifest.json) when they load. |
| `js/input.js`, `js/save.js` | Pointer and key input (tap vs drag at 9 px, pinch zoom); guarded localStorage. |

## The story, tutorial and achievements

`G.q = { n, ch, done, side }` holds progress (null in the sandbox). Quests are a fixed chain of state tests (`test(census, G)`, `prog` for the bar, a `hint` tool, a reward, an achievement); `stepQuests` runs each tick, completes them in order and queues `{ kind: 'story', ch, part }` dialogue when a chapter opens or closes. Events `quest` and `chapter` carry the achievement; `main.js` keeps them in `meta.ach` at once. `suggest(G, tool)` finds the tile nearest home where a tool works, for the map marker. Ember (the narrator) is a flame, not a portrait, so no asset request is made. Chapters: First Light, Old Friends, The Rumble, Strength in Friends, Ashes and Embers.

## Testing

- `SEEDS=8 node game-161/dev/simtest.mjs` (215 checks; 151 with two seeds): purity, data, rules, quests (the tutorial by following hints, chapters, achievements, old saves), determinism, save round trip, the bot ladder and balance.
- `node game-161/dev/browsertest.mjs` with `python3 -m http.server 8161` from the repo root: desktop flow, two touch phones, blocked storage, media decode. See [dev/README.md](dev/README.md).

## Balance notes

The first tuning had a single scarce resource and a perfect bot that never struck. Villagers and faith now add lava, bombs aim at the crater and buildings, and striking provokes wrath. A perfect bot wins by defeating Ashmaw around day 19 to 23; weaker bots reach the peace ending or lose.

## Changelog

- **1.1.0 (2026-12-05)**: tutorial, quests, five-chapter story, achievements and the journal.
- **1.0.0 (2026-12-04)**: first release.

## Ideas not done

Recorded voice lines and a portrait for Ember, per-god music stings, gods who visit the island as models walking on the shore, a larger sandbox map and sandbox goals.
