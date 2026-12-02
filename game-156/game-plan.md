# HOTSLICE HIGHWAY

**Genre:** retro arcade action: a 3D lane-dodging delivery run with boss fights (Out Run meets Paperboy meets Crazy Taxi)
**Engine:** three.js r165, drawn at 540 px and scaled up with nearest-neighbour (a 1991 cabinet), with Meshy 3D models and ElevenLabs music, effects and art
**Status:** v1.0.2

---

## Concept

Neon Bay, 1991. You are **Dash Okoro**, the courier of **Cosmic Crust Pizza**, on a rocket-powered skateboard.
The **Anchovy Syndicate** has bought every oven on the strip but Pops Pepperoni's, and tonight's orders decide whether
Cosmic Crust goes cold for good. Skate five districts of neon highway, fling hot pizzas at glowing doorsteps, hop the
cones, dodge the traffic and beat a boss van at the end of every district. Thirty minutes or it's free.

It is built to be picked up in ten seconds: **drag to steer, tap THROW, tap OLLIE.** Everything else is juice.

Nothing else in the collection is a skateboard, a delivery run or a 1991 arcade cabinet, and nothing else is drawn at
540 px with scanlines. (Searching `js/gamedata.js` for skate, delivery, pizza and rodeo finds nothing before this game.)

## Core loop

Every district (and every retry or Continue) opens with a **3, 2, 1, GO!** countdown over the road, with the controls listed (keys or touch buttons, whichever you are using), before the road moves.

One **district** is about a minute of road (900 to 1800 units, faster each district) and then a boss:

1. Skate forward on a three-lane road. Rows of obstacles scroll toward you; houses line both sidewalks.
2. About half the houses have **ordered**: they glow gold. When a glowing doorstep is 2.5 to 21 units ahead, **THROW**
   sends a pizza at the nearest one. A throw from 8 to 13.5 units out (the ring turns green) is **PERFECT**.
3. Every delivery in a row raises the **streak**; the score multiplier is `1 + floor(streak / 3)` up to x5.
   Driving past an ordered house, or crashing, breaks the streak.
4. Every **4th delivery in a row sets the board on fire** for 4.6 s: faster, and you smash cones and cars for points.
5. At the end of the road a **boss van** rolls in. Pizzas are free in a boss fight: line up and throw while dodging
   telegraphed torpedoes. When it dies the district is clear: 1 to 3 stars.
6. Lose all three hearts and you restart the district (score back to the checkpoint). Five districts, then the ending.

## Mechanics

### Steering
`x` in [-1, 1] (stick, keys, pad) sets a target sideways speed (12 u/s); the courier eases toward it (rate 16/s,
2.6/s on oil). The road is 7.2 wide, three lanes 2.4 apart. Forward speed is the district's, eased (x1.38 on fire,
x0.55 while stumbling after a crash, x0.78 in a boss fight).

### Ollie and tricks
B jumps (v 9.6, gravity 30, apex 1.5). Low things (cones, barrels, ramps, oil) can be hopped: clear them by being
higher than `h - 0.1`. Cars, trucks and torpedoes are tall and cannot. A **second press while above 1.2 and 0.18 s into
the jump is a trick** (+150 x multiplier, once per jump). Ramps launch at 15.5 for a big air.

### Throwing
A needs a pizza (bag 6 at the start, cap 9) and an ordered, unclaimed doorstep in `[2.5, 21]` ahead; it picks the nearest.
Cooldown 0.28 s. The pizza flies 0.42 s on an arc and lands where the house was: **delivered**, +100 (+100 PERFECT)
x multiplier. With nothing in range nothing is thrown and no pizza is spent. In a boss fight A throws straight ahead
for free (cooldown 0.4 s); it hits if it meets the van's 2.1-wide body.

### Pickups
Pizza stack +3 (one at least every 3 rows), coin +25 x multiplier, heart +1 (rare, cap 5).

### Hazards
| Kind | Size | Hop? | Effect |
|---|---|---|---|
| cone, barrel | 0.75 x 0.8, h 1.1 | yes | crash |
| car | 1.05 x 2.3, h 1.7 | no | crash (some move in later districts) |
| truck | 1.25 x 3.2, h 2.6 | no | crash |
| oil | 1.4 x 2 | n/a | steering goes slippery for 1.3 s |
| ramp | 1.3 x 2.2 | n/a | launches you; coins hang in the air beyond it |
| torpedo | 0.85 x 1.5 | no | boss attack: crash |

A crash costs a heart, ends the streak, gives 1.7 s of invulnerability and a 0.9 s stumble.
Every obstacle row leaves at least one lane free of tall things (`levels` in simtest checks it).

### Bosses
The van holds 34 units ahead, weaves, and fires **volleys** after a 0.85 s red lane warning. Patterns: `single`,
`double` (one lane free), `sweep` (staggered), `rush` (a pair, then a car and another torpedo). At half health it
weaves faster and fires 20% more often.

## Content

| # | District | Speed | Length | Quota | Boss (hp) | Look |
|---|---|---|---|---|---|---|
| 1 | Sunset Strip | 23 | 1200 | 12 | Big Bruno (8) | magenta dusk, palms |
| 2 | Boardwalk Rush | 25.5 | 1350 | 14 | Calamari Kev (10) | teal sea, piers; oil appears |
| 3 | Suburbia Loop | 28 | 1500 | 16 | Mama Marinara (12) | pink evening, trees, walls of cars |
| 4 | Chrome Downtown | 30.5 | 1650 | 18 | The Sardine King (14) | purple night, neon towers, trucks |
| 5 | Anchovy Tower Freeway | 33 | 1800 | 20 | Don Anchovy (18) | red alert, everything at once |

Numbers live in `js/config.js` and `js/sim/data/districts.js`.

**Stars:** 1 for clearing, +1 for meeting the order quota, +1 for no crashes. Names: Cold Slice, Lukewarm, Hot, Scorching.

## Story

Told in short typed cards (`js/sim/data/story.js`): an opening, a card before each district, a boss taunt, a line on each
result card and an ending. Cast: **Dash Okoro** (courier, never stops grinning), **Pops Pepperoni** (owner, worried
mustache), **Don Anchovy** (the Syndicate, a pinstripe anchovy). The Don is finally persuaded to try one slice. No
anchovies. The game ends after the fifth boss; a finished game is replayable for stars and the high score.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Steer | Arrows / A D | Stick / d-pad | Drag anywhere on the left half |
| THROW | Space / Z / J | A | THROW button |
| OLLIE (and tricks) | X / K / Up / W | X or B | OLLIE button |
| Pause | P / Esc | Start | pause button |

## Look and sound

- **Style:** the picture is rendered at 540 px on its long side and scaled with `image-rendering: pixelated`, over a CRT
  overlay (scanlines and vignette, switchable). A striped sunset sun, a gradient sky, fog that matches it, per-district
  palettes. Particles are chunky cubes. Effects: screen shake, popups for every score, a speed-line burst on fire, a
  white flash on a crash and a boss kill.
- **Models:** six **Meshy** text-to-3D models (courier, anchovy van, hatchback, house, pizza box, cone-on-bin),
  textured at 2k with no PBR, decimated and compressed to about 380 kB each (`dev/meshy/README.md`). Every one has a
  blocky procedural stand-in in `js/view/models.js` that is used until (or if) the GLB loads.
- **Art:** key art and three story portraits painted with ElevenLabs (`dev/art/README.md`).
- **Sound:** three music loops (title, stage, boss) and eight effects from ElevenLabs (`dev/audio/README.md`); each
  effect has a Web Audio fallback, so the game is never silent because of a slow connection.
- **Accessibility:** Calm effects (and `prefers-reduced-motion`) turn off shake, the flash and the speed-line spin;
  CRT scanlines can be turned off; every control is 44 px or bigger; the whole game is playable by keyboard, pad or touch.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, modes (title, story, play, result, over), the fixed-step loop, input routing, debug hooks |
| `js/sim/game.js` | The pure rules: steering, jumping, throwing, deliveries, hazards, pickups, bosses, saves |
| `js/sim/bot.js` | The auto-player (tests, balance, the title's attract demo) |
| `js/sim/data/` | District and story tables |
| `js/view/view.js`, `fx.js`, `models.js` | three.js scene, particles, GLB loading with stand-ins |
| `js/ui.js` | DOM screens, HUD, banners, popups, story cards, result card |
| `js/input.js`, `js/audio.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Input merge, sound, guarded storage, seeded RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` checks purity, every rule, determinism (including a save round trip
in the middle of a boss fight), the fairness of every generated road, a balance table from a good and a reckless bot,
and the story tables. `browsertest.mjs` drives the real game on desktop, two touch-only phones and with storage blocked.

## Balance notes

Tuned with the bot (`SEEDS=10`): the good bot clears Strip, Boardwalk and Suburbia every time and Downtown and Tower
about 80% of the time (it dies to torpedoes); the reckless bot (skill 0.3) clears 0 to 40% and never the last two.
It delivers 2 to 3 times the quota, so the quota is a **star** goal, not a gate: a person on a phone will meet it in the
first three districts and have to work for it in the last two. Throws are limited by the pizza supply, not by orders.
Districts take 53 to 71 s for the bot; a person will take longer.

## Open questions / next steps

- A human pass on real phones and real GPUs: the bot is not a person, and SwiftShader is not a GPU.
- The Meshy models face +z and were fitted by eye; a dev gallery page (`dev/models.html`) would make that easier.
- An endless "Rush Hour" mode after the ending would use everything already here.

## Changelog

### v1.0.2 (2026-12-02)
- The title screen's key art is repainted: the rider was a white man, but Dash Okoro is a Black teenager with dark brown skin. The new painting is made from his portrait, with the teal anchovy van chasing him.

### v1.0.1 (2026-12-01)
- Ramps are wedges that climb away from the courier to a lip (they were tilted the wrong way); a 3-2-1-GO countdown with a controls list before each district.

### v1.0.0 (2026-12-01)
- First release: five districts, five bosses, a story, the streak and fire mechanic, tricks, Meshy models,
  ElevenLabs music, effects and art, a CRT look, touch controls, simtest and browsertest.
