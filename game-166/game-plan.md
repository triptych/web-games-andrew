# Lanterns of the Deepwood — game plan

A cozy top-down action RPG. Wick, a fox with a lantern, dives into procedurally built forest ruins
and caverns for gold, materials and gear, then comes home to Oakhaven Outpost to spend it: better
stalls, permanent blessings, potions, and five Beacon Lanterns that push back the mist. Lighting the
fifth beacon ends the tale.

## The loop

1. **Oakhaven** (the hub). Three villagers, each with a stall:
   - **Mother Fennick**, apothecary: potions for the belt (Hearthberry heal, Moonwell mana,
     Mossmend regeneration, Emberheart damage).
   - **Brun Tallowmane**, blacksmith: salvage, upgrades to +5, reforging affixes.
   - **Pip Quillfeather**, forest cartographer: start at a deeper depth, and maps that show rooms,
     chests and the stairs.

   The shrine sells five permanent blessings. The beacons cost gold, materials and, from the third
   on, a Lantern Heart (each depth's boss drops its heart the first time it falls). Skill points
   from level-ups go into a three-path tree: Blade & Valor, Arcana & Lantern, Craft & Fortune.
2. **The Deepwood.** Depth 1 is the Mossy Ruins, 2 the Rootdeep Caverns, 3 the Hollow Heart.
   After that the biomes loop, harder. Each depth has two floors, and the second ends in a
   multi-phase boss: the Mossback Troll, the Gearmother, the Hollow Warden. The stairs lead
   on; a waystone (after a boss, or the homestone on the first floor) leads home with what you carry.
3. **Death** sends you home with half of what you carried, and each newly found item has an even
   chance to be lost. Gear you wore and everything already banked is safe.

## Combat

- **Combo.** Three presses in rhythm: two blade cuts, then a 360° staff spin carrying the current
  element. Swings turn to meet a foe near the stick direction (aim assist), and they break pots
  and bat back hexer orbs.
- **Dash and leap.** Tap to dash (i-frames, then a cooldown). Hold to charge a leap, release to jump
  up to 5.2 tiles. You are invulnerable in the air, and landing sends out a shockwave. Chasms are
  walls on foot; only a leap crosses them, and a short one drops you back on the edge, bruised.
  Relic chests wait on islands ringed by chasm.
- **Spells.** Fire bursts and burns, Frost pierces and slows, Spark chains. Fire is known from the
  start; Frost and Spark come from the Arcana path. Spells auto-aim and cost mana; swap with Q.
- **Foes.** Slimes (big ones split), Woodland Goblins (lunge), Toadcap Slingers (keep their distance
  and shoot), Clockwork Beetles (armoured; charge in a line), Shadow Wisps (flying; only solid inside
  lantern light) and Antler Hexers (homing orbs, rune circles). Every attack has a telegraph drawn
  on the floor first. Foes have vision cones and line of sight, and an alerted foe calls its pack.
- **Juice.** Hit-stop is a sim timer. The view adds directional screen shake on heavy hits, damage
  numbers, knockback, particles, fireflies, the lantern's light and fog of war.

## Loot

Common, Enchanted and Relic gear for four slots (blade, focus, cloak, charm). Commons have up to one
affix and Enchanted items two or three. A Relic has three or four affixes plus one relic power: chain
lightning on hit, burning hits, or a frost nova on dash. Affixes include damage, health, move speed,
lantern radius, lifesteal, crit, spell power, mana, armour, gold find and thorns. Item level rises
with the floor.

## Architecture (sim/view)

```
js/config.js        tuning shared with the tests (combo, dash, spells, depth scaling, xp)
js/rng.js           seeded mulberry32 + hash
js/sim/             pure: no DOM, no clock, no Math.random
  data.js           every table: depths, foes, bosses, gear, affixes, potions, stalls, blessings,
                    beacons, skills, cast
  dungeon.js        floor generator: a 4×3 grid of rooms, spanning-tree corridors plus loops,
                    chasm islands, props, chests, posts, boss arena with gates; connectivity proofs
  world.js          circle-vs-tile movement, line of sight, rays, free spots
  hero.js           movement, combo, dash/leap, spells, potions, pickups, interaction, fog reveal
  foes.js           foe AI (state machine + vision cone + flow field) and the three bosses
  combat.js         damage both ways, crits, status effects, kills, drops, xp, projectiles
  loot.js           item rolls, names, scores, salvage, upgrade costs, derived hero stats
  meta.js           Oakhaven actions (buy, stall, bless, beacon, learn, equip, salvage, upgrade, ...)
  game.js           newGame, step, act, runs and floors, death, boss arenas, save/load
  bot.js            an auto-player for tests, balance and the title screen's attract mode
js/view/            Canvas 2D: pixel world from the atlas, lighting, fog, particles, the village
js/ui.js            DOM screens, HUD, the villagers' sheets, inventory, skills, beacons
js/audio.js         ElevenLabs music, effects and voices; Web Audio synthesis as the fallback
js/input.js         keyboard, gamepad and the touch deck → the sim's input shape
```

`G.events` carries everything the view, the UI and the audio need (`swing`, `hurt`, `land`, `chest`,
`boss`, `bossDead`, `beacon`, ...). The view never writes `G`.

## Balance targets (asserted by `dev/simtest.mjs`)

- A bot with perfect dodging (skill 1) lights all five beacons in 20–60 minutes of game time with
  at most three deaths. A person, who reads, shops and explores, should take about twice that.
- A middling bot (skill 0.6) finishes too, with a few more deaths.
- A bot that never dodges (skill 0) dies to the first bosses and has not finished after 25 minutes.
- No boss falls in under 12 seconds. They currently last 20–70 s.

Last ladder run:

| seed | skill | minutes | deaths | runs | boss fights (s) |
|---|---|---|---|---|---|
| 1 | 1 | 25.0 | 0 | 5 | 50/31/57 |
| 2 | 1 | 29.1 | 1 | 6 | 45/70/70/41 |
| 3 | 0.6 | 27.7 | 2 | 5 | 33/37/48/25 |
| 4 | 0.6 | 27.9 | 0 | 6 | 22/29/50/34/31 |
| 5 | 0 | 25 (unfinished, 4 beacons) | 2 | 9 | 21/44 |

## Assets

The art, music, effects and voices were generated with ElevenLabs. The prompts and the processing
scripts are in `dev/art/` and `dev/audio/`. Every sound has a Web Audio fallback, and the world can
be drawn without the atlas, so the game still plays if a file fails to load.

## Changelog

- **1.0.0**: first release.
