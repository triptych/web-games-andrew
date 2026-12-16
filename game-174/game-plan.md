# Lowlight Courier — game plan

A moody, software-rendered driving game. The world ended in a plague (the grey fever) and a machine (CANTOR) that took
what was left. You are Spark, a courier: carry what people need from the havens, the last lit places, to the towns
across a country generated from the run's seed, with too little fuel and too few rounds. Ivy, the dispatcher on the
radio (callsign Lighthouse), talks you through it, and the two of you grow close. At the end CANTOR takes her, and you
drive into its city, the Choir, to bring her home.

The mood is the point: low-poly and grainy, dusk and night, fog, rain and ash, lo-fi music, a voice on the radio. The
player is the one moving light on the map.

## The loop

1. **The stop** (a haven or a town, between legs). A folded map of the country, the roads out with their length, biome,
   danger and the fuel they take, and tabs: **Supplies** (fuel, repairs, ammo), **Garage** (eight upgrades, havens only),
   **Jobs** (the cargo aboard, side jobs offered at havens), **Radio** (late talks with Ivy). Pick a road and drive.
2. **The leg** (real time). Drive the road: gas, brake, steer. Fuel burns with distance, more with the throttle down,
   off the tarmac and in the desert heat. The roof gun fires by itself: **AUTO** shoots everything in range, **GUARD**
   only what is about to hit you, **OFF** saves every round. On the road: shamblers, runners, brutes (don't ram them),
   wraiths (pale, they drink the fuel out of the tank), CANTOR's drones late in the story, wrecks, and cans of fuel,
   ammo and scrap. Fragile cargo (medicine, insulin, the cure) loses condition in crashes, and pays less.
3. **Arrive.** Deliveries pay scrap and bring Ivy closer. Run dry or wreck the car and you are towed back to the last
   haven for a third of your scrap; a haven never leaves a broke courier stranded (it patches you to half).

## The story (six chapters)

| Ch | Title | Job |
|---|---|---|
| 1 | First Light | antibiotics, one town over |
| 2 | Bread and Salt | grain and salt fish to the coast |
| 3 | The Seed Vault | seed cases to a far town |
| 4 | Long Wave | radio relay parts to the farthest haven |
| 5 | The Cure | the cure, from the desert lab to the plague ward |
| 6 | Into the Choir | CANTOR takes Ivy; the sealed road opens; drive in, shoot the heart |

Five late-night talks at havens, unlocked by the bond (deliveries and warm answers): Gerald the tomato plant, the
overnight radio show, what it's all for, counting the haven fires, coming up to the tower. Answer warmly at least
three times and the ending is a closer one. Every failed run at the Choir, Ivy jams a little more of it from the
inside (fewer guards, more pickups), so the end can always be reached.

## Modules

```
js/config.js          tuning shared by the sim, the view and the tests
js/rng.js             seeded mulberry32, hash3, mix
js/sim/               pure: no DOM, no clock, no Math.random
  world.js            the country: places, roads (a planar graph), biomes, danger, names, chapter stops, checkWorld()
  track.js            a leg's road: a smooth seeded ribbon sampled every 8 m; road (s, d) → world (x, z)
  drive.js            one leg: the car, fuel, the ditch, enemies, the gun, pickups, wrecks, the Choir's barrier and heart
  car.js              upgrade levels → capacities; time of day and darkness; gun range
  game.js             newGame, act(G, cmd) at the stop, step(G, inp, dt) on the road, saves
  bot.js              plans stops and drives legs; used by the tests, the balance table and the title's attract mode
  data/story.js       chapters, every voiced line, talks, cargo, names
js/view/              reads G, never writes it
  raster.js           the software rasterizer: scanline triangles, 1/z depth, Gouraud light, fog, a headlight cone,
                      the muzzle flash, near clipping, screen-door transparency, dither, grain and vignette
  models.js           the car, the cockpit (the first-person camera's interior), the dead, wraiths, drones, sentinels, the heart, pickups, wrecks (boxes and cones)
  scene.js            per-biome props along the road, the ground strips, the skyline ring
  view.js             camera (chase, or the driver's seat),  sky by the hour, weather, effects from events, the yard at a stop
  oddities.js         things by the road that are only scenery: paper, crows, pale deer, moths, sky jellyfish, a tortoise
                      with a candle; and lightning (a flash, a bolt behind the hills, thunder later by distance)
js/stations.js        the radio dial: seven stations (Ivy's Lighthouse, news, lost and found, numbers, three records)
                      and the subtitles of every station clip
js/tuner.js           the dial: R or a tap changes station; Ivy's lines wait while you're away, with an alert
js/ui.js              HUD, the stop screen and its map, the radio (Ivy's face, subtitles, voice), toasts, the end
js/audio.js           ElevenLabs music, effects, beds and voices; the engine and every fallback in Web Audio
js/input.js           keys, gamepad, touch stick and pedals → { x, y, a }; a FIFO of menu presses
js/main.js            modes (title, stop, drive, over), the fixed-step loop, saves, the debug hooks
```

The picture is drawn into a small ImageData (36, 60 or 100 thousand pixels by the Picture setting, whatever the
screen's shape) and the canvas is scaled up with `image-rendering: pixelated`. A leg holds about 1,000 to 1,800
triangles in view; a frame takes about 2 ms in Chromium.

## Testing

`dev/simtest.mjs` (370 checks: purity, 60 worlds, rules, story, determinism, bots at three skills with a balance
table), `dev/browsertest.mjs` (desktop, two touch-only phones, blocked storage, a full bot run to the end card) and the
repo's `dev/smoketest.mjs`. See [dev/README.md](dev/README.md).

Balance (10 seeds each, from simtest):

| Bot skill | Won | Drive time (median) | Legs | Tows |
|---|---|---|---|---|
| 1 | 10/10 | 27 min | 19 | 0.7 |
| 0.6 | 9/10 | 31 min | 41 | 10 |
| 0.3 | 9/10 | 39 min | 64 | 26 |

## Changelog

- **1.2.0** — a radio dial: seven stations (Ivy on 104.1; Dead Air News; Night Owl's lost and found; a numbers station; a ghost polka, a doo-wop hour and CHOIR FM's too-calm muzak with CANTOR's ads). R, gamepad RB or a tap on the dial. Ivy's lines wait while you listen elsewhere, with an "Ivy is calling" note and a blinking dash light; R goes straight back. Roadside oddities: paper, crows, pale deer, giant moths, sky jellyfish over the sea, a tortoise with a candle, and lightning with thunder. View and audio only.
- **1.1.0** — a first-person camera: sit in the driver's seat, with the hood, dashboard, gauges, Ivy's radio light, pillars, mirror and a steering wheel that turns with you. C, gamepad Y, the 🎥 button or Settings → Camera; the choice is saved.
- **1.0.1** — the stop screen's tab row no longer clips its buttons on shorter phones; the five tabs fit a 360 px screen.
- **1.0.0** — first release.
