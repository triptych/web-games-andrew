# Island Walker

**Genre:** First-person walking simulator
**Engine:** None: a software 3D rasterizer written for this game (vanilla HTML, CSS and JS modules, no WebGL)
**Status:** v2.0.2

## Concept

An island nobody has walked before, and nothing you have to do on it. You walk, you look, you sit on a bench until the
stars come out. Trails join a lit library, a museum with a whale hanging in it, a lighthouse with a stair round the
outside, a crystal cave, ruins, a garden, a cemetery, standing stones, a pier, a wreck and somebody's camp.

Eighteen things can be read on each island, if you stop and look closer; three of them are curiosities set down beside
the trails. All are drawn by the seed from a larger set ([notes.js](js/world/notes.js)).

People left things behind: ten books and eight keepsakes. If you come across one you can carry it home, and it takes its
place on a shelf or a plinth for good. Nothing asks you to, and nothing ends when you have.

Every island comes from a seed; `?seed=<anything>` returns to a particular one.

## What keeps the spell

- **An empty screen.** No counters, objectives, crosshair or map in the corner. A place's name fades in as you arrive, a
  find shows its name and its line of lore, a signpost reads out its boards, and all of it fades. The small map is a setting, off by default.
- **The world leads.** Trails are the only guide, plus what you can see from where you stand: the lighthouse, lamps at
  dusk, the glow in the cave mouth, a fleck of light over something lost.
- **Time passes.** A day takes 24 minutes, and nights go by twice as fast. Sitting on a bench hurries it along, but lingers over sunrise and sunset.
- **Things are alive and mind their own business.** Walk slowly and a deer lets you come close; run and it bolts.

## How a frame is made

| Step | Where |
|---|---|
| Move, animate, decide the light | main thread, [main.js](js/main.js) |
| Send camera, colours and moving things to every worker | [renderer.js](js/engine/renderer.js) |
| Each worker draws one horizontal band | [scene.js](js/engine/scene.js), [raster.js](js/engine/raster.js) |
| Copy finished bands to the canvas | main thread |

Two passes per band: first 1/z and a triangle number for every pixel, then one colour for every pixel, worked out from
its world position. Ground, sea, sky and everything else have separate shading loops. The sea has no geometry: a pixel
is water when its ray reaches y = 0 before it reaches land.

The band edges move so the workers finish together, and the resolution follows how long a frame takes. Sunlight on the
ground is a map baked by one more worker every time the sun has moved about a degree ([bake.js](js/world/bake.js)).
Without module workers the same code draws on the main thread.

## How an island is made

[world.js](js/world/world.js) runs once, in about 0.6 s:

1. Raw height from noise, eased into shelves ([heightmap.js](js/world/heightmap.js)); regions placed on it in an
   order drawn from the seed ([regions.js](js/world/regions.js)).
2. Level ground for each place, a hill raised over the cave, stream beds cut down to the sea.
3. Trails: cheapest routes joining every place, then two loops, worn into the ground ([land.js](js/world/land.js)).
4. Trees, undergrowth and stones from a jittered grid; hand-placed things around each site; benches where a trail has a
   view.
5. A 1024×1024 colour map of the whole island.

Models are code ([protos.js](js/world/protos.js), [structures.js](js/world/structures.js), [cave.js](js/world/cave.js)).
Sound is code ([sounds.js](js/sounds.js)): beds of surf, wind, leaves, water and insects that follow where you are,
birds and drips on top, footsteps by surface, and slow music that rests for long stretches.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Walk | W A S D or arrows | left thumb |
| Look | mouse | right thumb |
| Hurry, jump | Shift, Space | push the stick to its edge |
| Sit, stand, look closer | E | tap the words |
| Map, journal, menu | M, Tab, Esc | buttons |
| Small map | N | menu |

## Saving

[save.js](js/game/save.js) keeps only what the walker did: seed, position, hour, pack, what is on the shelves, the map so
far. Everything else is rebuilt from the seed. Saves from before v2.0.1 keep what was found and shelved, but the same seed now grows a
different island, so the walk begins again from its start and the map is blank.

## Testing

| Command | What it does |
|---|---|
| `node game-036/dev/simtest.mjs [seed …]` | Builds islands in Node and walks them with the real player: every trail both ways, both buildings, the lighthouse up and down, the pier, the sea, the cave, every item (3 s) |
| `node game-036/dev/browsertest.mjs` | Plays the page: desktop, phone, finishing the collection, no storage or workers (about 20 s) |
| `node game-036/dev/audiotest.mjs` | Loudness of ten places, after the limiter (about 20 s) |
| `node game-036/dev/tour.mjs [seed]` | 35 screenshots at a fixed resolution (about 20 s) |
| `node game-036/dev/perf.mjs [seed]` | Pictures a second in eight places; run it alone (about 25 s) |
| `node game-036/dev/steady.mjs [seed]` | Whether the resolution settles on a 35 s walk; run it alone |

`?debug=1` shows frame figures and exposes `window.__debug…`; `?hour=18` sets the time; `?sharp=1` pins the resolution.

## Not checked

- Nobody has listened to the sound; its loudness is measured, its character is not.
- It has run in headless Chromium on a four-core machine without a graphics card, and in emulated phones. Speed on a
  real phone is unknown.
