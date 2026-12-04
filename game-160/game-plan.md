# Hazelmoor — game plan

A cozy walking sim. You are Master Orrin's apprentice in the valley of Hazelmoor: walk the meadows, the Elderwood, the river,
the beach and two caves, pick the things that sparkle, take them home, and grind, brew, distil and fire them into powders,
potions and spells. Every day brings errands; every rank brings a trial and a new page of the spellbook. Five magical folk live
in the valley and can become friends, and three of them more than friends. Nothing can hurt you and nothing is timed.

Engine: **sim/view layout** (scaffold-game skill, section 2S), `RENDERER = three` (three.js r165 from a CDN import map). Layer
rules: `js/sim/` is pure (no DOM, renderer, storage, clock or `Math.random`); the view reads `G` and drains `G.events`; one fixed
step of 1/120 s. Generated media: Meshy models, fal paintings, ElevenLabs music, sound and voices.

## The valley

- **Overworld**: 384 × 384 units on a 2-unit grid, built from the seed (`js/sim/world.js`). fBm height and moisture give seven
  biomes: the Glade (the tower), the Elderwood, the deep Elderwood, Willowrun (a river traced downhill from the hills to the
  sea), Saltmere Shore, the sea, and Cragside hills. Paths are A* routes from the tower to every place, cut into the ground and
  walked a little faster. Places: Hazel Tower, the Great Oak, Pip's Garden, the ford, Cragside Stall, Saltmere Cove, the
  Tidepools, the Standing Stones, the dunes, the heron pool and the cave mouth.
- **Caves**: Glimmerdeep and the Underglass Grotto beneath it, each a cellular-automata grid with crystals and stalagmites,
  checked to run from entrance to far end. They need a rank and a light (a Glowlight Draught, then a Starlamp).
- **Time**: about 13 real minutes from 6 am to bed. Bed from 5 pm. Stay out till 2 am and Puck walks you home and you sleep
  late. Weather each day (clear, cloudy, mist, rain); a full moon every eighth day; tides low late morning and near midnight.

## The loop

1. **Forage.** About 48 kinds of found things (herbs, flowers, mushrooms, moss, feathers, resin, shells, scales, gems, ore…)
   grow at nodes by biome, in common / uncommon / rare / legendary. A node shows on a given day by chance and regrows after
   1–3 days. Some only show at night, at low tide, in rain or under the full moon. Each pick has a quality of 1–3 stars
   (better with Foraging skill).
2. **The satchel** holds 12 kinds (99 of each); Grubnik sells 16, 20 and 24. At home, everything can go into the pantry.
3. **The workshop** has four devices: the mortar (grind, 3 slots), the cauldron (brew, 5 slots), the alembic (distil, 90 game
   minutes, Initiate) and the moon kiln (fire, 180 minutes, Journeyman). A recipe names some ingredients and asks for
   **aspects** (six: earth, water, air, fire, moon, life) that any matching ingredients can supply. Crafting runs a
   short stir game: a needle swings, press in the gold for a better result. 35 recipes in four spellbook pages, some hidden
   until found in the Experiment tab.
4. **Spells** are drunk for the day: Glowlight (see in the dark, enter Glimmerdeep), Featherstep (walk faster), Bloom (more
   flowers), Seeker's Eye (rares show more), Tidecall (low tide all day), Raincaller (rain tomorrow), Starlamp (the Grotto).
5. **Errands**: three a day on the board by the door, asking for found or made things; they pay silver, XP and friendship.
6. **Ranks**: Novice → Initiate (level 3) → Journeyman (6) → Adept (10) → Magus (14). Each trial asks for a level, a brew and a
   few things for Orrin; the Adept trial also asks for three friends at four hearts. Each rank opens a device, a page, a cave.
7. **Growth**: apprentice level (to 20) from every pick, craft, discovery, errand and scene; four skills (Foraging, Alchemy,
   Wayfaring, Charm) to level 10, each with small, felt perks.

## Friends

| Friend | Who | Where | Romance |
|---|---|---|---|
| Elowen | a dryad | her great oak in the Elderwood | yes |
| Pip Mossbottom | a garden gnome | Pip's Garden | no |
| Sylas Thornwhistle | a wood elf ranger | the ford on Willowrun | yes |
| Grubnik | a goblin pedlar | Cragside Stall (the shop), 9 am to 10 pm | no |
| Nerissa | a selkie | Saltmere Cove, ashore from 3 pm (all day in rain) | yes |

Talk once a day (+10), give one gift a day (loved +45, liked +25, neutral +8, disliked −15, +5 a star). 100 points a heart, up
to ten. Heart scenes at 2, 4, 6, 8 and 10; each friend gives a rare heirloom at six hearts and trades their own goods. A
sweetheart is asked with a Moonlit Locket (brewed from moonsalt, sea glass and moonpetal) at eight hearts, the cap without
one; one at a time. Each friend keeps hours
and goes to bed.

## Modules

```
js/config.js            tuning (world, player, time, satchel, XP, friendship, nodes)
js/rng.js               seeded mulberry32 + hash
js/sim/world.js         the overworld and caves from a seed: biomes, river, paths, places, nodes, walkability
js/sim/game.js          newGame, step, act (craft, gift, deliver, sleep…), serialize/deserialize
js/sim/data/items.js    items, aspects, devices, recipes, spells
js/sim/data/friends.js  the five friends: tastes, trades, hours, lines, heart scenes
js/sim/data/story.js    the prologue, ranks and trials, Orrin's hints, the epilogue
js/sim/bot.js           an auto-player: balance tests and the attract camera
js/sim/guide.js         the next goal for the errands and trial (the arrow), and what a click on the world means
js/view/view.js         renderer, camera, zones, actors, effects, the guide arrow and routes; answers G.events
js/view/world3d.js      the overworld mesh: terrain splat weights, water, instanced trees (near/far LOD), the grass ring, ground cover, rocks, nodes
js/view/caves.js        the two caves
js/view/sky.js          sky dome, sun/moon, day-night keyframes, stars, rain, mist
js/view/actors.js       Meshy models with primitive stand-ins; skinned clips (idle/walk/run) for the rigged cast
js/view/look.js         merged low-poly geometry for everything that isn't a model, tagged with a painted detail
js/view/paint.js        painted textures, the terrain splat shader and the shared model material (sway, fade, triplanar detail)
js/ui/core.js           screens, HUD, toasts, the hint line
js/ui/panels.js         satchel, spellbook, journal, map, workshop, shop
js/ui/talk.js           the talk box: portraits, typed lines, choices
js/ui/flows.js          conversations, gifts, trades, errands, trials, bed, letters
js/ui/stir.js           the stir game
js/ui/icons.js          item icons and shared bits of text
js/input.js, audio.js, save.js, main.js
```

## Generated media

- **Meshy**: 14 models (the apprentice, Orrin, Puck, five friends, three devices, three animals). The seven people are
  rigged (24 bones) with idle, walk and run clips crossfaded by speed; the rest bob procedurally. `dev/meshy/README.md`.
- **fal** (`nano-banana-2`): eight talk portraits, the title painting, 84 item icons from six sheets. `dev/art/README.md`.
  Ten seamless painted textures (five ground layers, six model details packed into two maps). `dev/tex/README.md`.
- **ElevenLabs**: six music tracks (title, meadow, forest, shore, night, cave), 13 sound effects, a greeting and a warm line
  for each of seven speakers. `dev/audio/README.md`.

Every model has a stand-in, every texture a noise canvas made in code, every icon a lettered disc and every sound a Web Audio fallback, so a missing file never breaks play.

## Testing

`node game-160/dev/simtest.mjs` (purity, data, world, rules, determinism, bot) and `node game-160/dev/browsertest.mjs`
(desktop, two touch phones, blocked storage). See `dev/README.md`.

## Balance

Tuned with the bot only. On four seeds it reaches Initiate on day 2, Journeyman on day 5–22, Adept on day 12–24 and Magus on day
21–35, at level 14, with a sweetheart. A person who stops to look around will be slower, which is the point. Not tuned by human
playtest.

## Changelog

- 1.3.0 — a detail pass: painted ground layers and triplanar detail on models (`js/view/paint.js`), tree LOD near the apprentice, a grass ring, ground cover, glinting water.
- 1.2.0 — click or tap to walk (A* routes, use on arrival); a guide arrow, beacon and goal chip to the next errand or trial step.
- 1.1.2 — signposts are fingerposts lettered on both faces, so they no longer read mirrored from behind.
- 1.1.1 — the apprentice, Orrin, Grubnik and Elowen remade in a T-pose with empty hands and re-rigged; they no longer distort when they walk.
- 1.1.0 — the seven people are rigged (Meshy auto-rig) with idle, walk and run clips crossfaded by speed.
- 1.0.0 — first release.
