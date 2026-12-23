# Lanterns of the Deepwood — game plan

A cozy top-down action RPG. Wick, a fox with a lantern, dives into procedurally built forest ruins
and caverns for gold, materials and gear, then comes home to Oakhaven Outpost to spend it: better
stalls, permanent blessings, potions, and five Beacon Lanterns that push back the mist. Lighting the
fifth beacon ends the tale, and opens the Mistdeep: a post-game with no bottom.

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
   **Checkpoints (1.6):** every fifth floor counted from the top (5, 10, 15, ...) is a checkpoint. Clear it
   (every foe defeated, every chest opened, every lantern post lit) and later expeditions may start on the floor
   below it (`meta.startFloors`, `meta.checkpoints`). Nothing else needs clearing, and the stairs always lead on,
   so nothing locks. The HUD counts what is left on a checkpoint; the generation test proves every foe, post
   and chest on one is in reach.
3. **Death** sends you home with half of what you carried, and each newly found item has an even
   chance to be lost. Gear you wore and everything already banked is safe.

## The opening talk and the quests (1.1)

A new game opens on a short talk in Oakhaven: a narrator line about the mist, then Fennick, Brun and Pip
in turn (portraits, typed text, a voiced clip each), ending on Pip's first task. Next (Enter) finishes the
typing, then moves on; Skip ends it. It plays once (`meta.intro`).

Then sixteen quests, one at a time, walk a player through everything the game has, in the order they
need it. Each comes from one villager, is shown on a quest card (top left; a tap opens the giver in
Oakhaven) and on the giver's spot (! for new, ✔ for done), and is handed in at the giver's sheet for a
small reward. Then the next one is offered.

| # | Giver | Quest | Teaches |
|---|---|---|---|
| 1 | Pip | First Light | light a lantern post (interacting) |
| 2 | Brun | Blade Practice | defeat eight foes (combat) |
| 3 | Pip | The Way Home | come home by the homestone or a waystone |
| 4 | Brun | Something Better | wear a found piece of gear |
| 5 | Fennick | A Wiser Fox | spend a skill point |
| 6 | Fennick | The Hearth Beacon | light the first beacon |
| 7 | Fennick | The Old Oak | buy a blessing at the shrine |
| 8 | Pip | The Old Stairs | reach the second floor |
| 9 | Brun | Mossback | beat the first guardian |
| 10 | Brun | Fixing Up | upgrade a stall |
| 11–16 | all three | Rootdeep, The Gearmother, Three Lights, The Hollow Heart, The Hollow Warden, Lift the Mist | the rest of the campaign, ending on the fifth beacon |

`js/sim/quests.js` is pure. A quest either counts sim events (`on: { type }`) or reads the game's
state (`have(G)`), so progress made before a quest started still counts. `step`, `act` and `startRun`
run `updateQuests` over the events they just pushed. A save from 1.0 skips the intro and starts at the
first quest it has not already done, without paying rewards for the earlier ones. The rewards are
small, and the beacons cost a little more gold to match (140/280/450/650/880).

## The Mistdeep: the endless post-game (1.5)

The mist the beacons drive off sinks into the Deepwood. Every depth past the third (`MISTDEEP = 4`) is the
Mistdeep, and it never ends: `config.depthMul` keeps growing foe health and damage in a straight line, the
biomes and guardians keep cycling, and item level keeps climbing with the floor. What keeps a player going
is in `js/sim/data.js` (tables) and the places that read them:

- **Omens** (`OMENS`, rolled in `game.js makeRun`): one a floor, two from depth 7, three from depth 10.
  Thick Mist, Swarming, Ironbark and Frenzied make a floor harder and richer; Starlit and Glittering are kind.
  `combat.omen(G, k)` is how the rules ask.
- **Champions** (`CHAMPIONS`, `combat.makeChampion`): 7–22% of a floor's foes, one at least. Mighty,
  Swift, Stoneskin or Vampiric; 2.3–2.6× health, a quarter bigger, three times the experience. Each drops
  Starlight, Enchanted or Relic gear and more gold. The view draws a turning ring and the trait's name.
- **Starlight** (`star`, a material) from champions and Mistdeep guardians, spent at the **Starwell** in the
  Oak Shrine sheet once the mist lifts. Its four constellations (`CONSTELLATIONS`: +4% damage, +8 health,
  +5% spell damage, +6% gold and luck) have no top rank; rank r costs `100 + 45r` gold and `2 + r` Starlight.
- **Endless bounties** (`quests.js makeBounty`): after the sixteenth quest, Pip, Brun and Fennick take turns,
  for ever. Six kinds: reach the next depth, beat its guardian, champions, lantern posts in the Mistdeep,
  Starlight gathered, or a hunt for one foe kind. The numbers are fixed when a bounty is offered (stored in
  `M.quest.b`) and its words picked by a hash of the seed, so a save reloads the same task. Rewards grow
  with the bounty's number (gold, Starlight and the giver's material).

The pacing target: a skilled bot that has finished the story keeps busy for 30 more minutes (simtest
asserts at least 3 bounties, depth 5, 5 champions and 2 constellation ranks; it does about 3 bounties,
depth 4 → 7, 80 champions and 20 ranks). The wall moves as Starwell ranks and better gear come in, so
there is always a deeper record to chase.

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
                    beacons, skills, cast; the Mistdeep's omens, champions and constellations
  dungeon.js        floor generator: a 4×3 grid of rooms, spanning-tree corridors plus loops,
                    chasm islands, props, chests, posts, boss arena with gates; connectivity proofs
  world.js          circle-vs-tile movement, line of sight, rays, free spots
  hero.js           movement, combo, dash/leap, spells, potions, pickups, interaction, fog reveal
  foes.js           foe AI (state machine + vision cone + flow field) and the three bosses
  combat.js         damage both ways, crits, status effects, kills, drops, xp, projectiles
  loot.js           item rolls, names, scores, salvage, upgrade costs, derived hero stats
  meta.js           Oakhaven actions (buy, stall, bless, beacon, learn, equip, salvage, upgrade, quest, ...)
  quests.js         the quest chain, then endless bounties: data, progress, hand-in, old-save migration
  game.js           newGame, step, act, runs and floors, death, boss arenas, save/load
  bot.js            an auto-player for tests, balance and the title screen's attract mode
  path.js           click-to-move paths over explored tiles (Dijkstra, 8 directions, no corner cutting)
js/view/            Canvas 2D at the screen's resolution: pixel-art tiles and effects, painted sprites with
                    8-way walk cycles (art/actors.png), lighting, fog, particles, the village
js/ui.js            DOM screens, HUD, the villagers' sheets, inventory, skills, beacons
js/audio.js         ElevenLabs music, effects and voices; Web Audio synthesis as the fallback
js/input.js         keyboard, gamepad and the touch deck → the sim's input shape
js/mouse.js         mouse play: click orders (walk, fight, use) steered into the same input shape
```

`G.events` carries everything the view, the UI and the audio need (`swing`, `hurt`, `land`, `chest`,
`boss`, `bossDead`, `beacon`, ...). The view never writes `G`.

## Balance targets (asserted by `dev/simtest.mjs`)

- A bot with perfect dodging (skill 1) lights all five beacons in 20–60 minutes of game time with
  at most three deaths. A person, who reads, shops and explores, should take about twice that.
- A middling bot (skill 0.6) finishes too, with a few more deaths.
- A bot that never dodges (skill 0) needs more than 15 minutes. The first plan was that it would not finish at all; it
  does, about as fast as a perfect dodger, so dodging is not rewarded enough yet ([playtest-1.7.md](playtest-1.7.md)).
- No boss falls in under 12 seconds. They currently last 20–70 s.

Last ladder run:

| seed | skill | quests handed in | minutes | deaths | runs | boss fights (s) |
|---|---|---|---|---|---|---|
| 1 | 1 | 16/16 | 27.4 | 1 | 6 | 50/29/48 |
| 2 | 1 | 16/16 | 29.1 | 0 | 7 | 36/30/66/35 |
| 3 | 0.6 | 16/16 | 22.2 | 2 | 5 | 33/37/54 |
| 4 | 0.6 | 16/16 | 24.1 | 0 | 5 | 18/51/47/29 |
| 5 | 0 | 14 | 25 (unfinished, 4 beacons) | 2 | 6 | 21/37/35 |

## Assets

The art, music, effects and voices were generated with ElevenLabs. The prompts and the processing
scripts are in `dev/art/` and `dev/audio/`. Every sound has a Web Audio fallback, and the world can
be drawn without the atlas, so the game still plays if a file fails to load.

**Walk cycles (1.4).** Wick, the six foes and the three guardians each have a sheet of 15 frames: five
painted directions (down, down-right, right, up-right, up) by three walk steps (two strides and the
passing pose; a slime's are squashed, round and stretched, a wisp's and the Warden's drift). The view
mirrors the right-facing three for the left, which makes eight directions, and picks the step from the
distance walked (tracked by the view, not the sim), so pushing into a wall doesn't walk on the spot and
a foe's cycle matches its pace. The frames, and the props and dropped loot, are stored at 3 sheet pixels
per game pixel and drawn at the screen's own resolution; the tiles and effects stay chunky pixel art.

## Changelog

- **1.0.0**: first release.
- **1.1.0**: an opening talk in Oakhaven (six new voiced lines) and a chain of sixteen quests with a
  quest card, markers on the givers and hand-in rewards; beacons cost a little more gold.
- **1.2.0**: the potion belt is shown in Oakhaven's top bar, in Fennick's sheet and in a satchel tab,
  and Fennick takes a potion back for half its gold to make room.
- **1.3.0**: mouse play in the Deepwood: click to walk (along a path over explored tiles), click a foe to
  fight it, click a chest, post, stairs, waystone, pot or item to use it, right-click to cast; dash, leap
  and E aim at the pointer while the mouse is in use.
- **1.3.1**: the waystones and the stairs ask before they take Wick off a floor (Stay is focused).
- **1.3.2**: the potions in the HUD are buttons (a click drinks that one), with an R hint and a low-health toast;
  How to Play and Settings opened from Pause draw on top of it.
- **1.4.0**: eight-direction walk cycles for Wick, every foe and every guardian, and sharp sprites: the
  characters, props and loot are painted at three times the detail and the Deepwood is drawn at the
  screen's own resolution instead of being scaled up from 16 px a tile.
- **1.4.1**: Wick's staff stays on one shoulder when he walks up or down (two walk frames mirrored).
- **1.5.0**: the Mistdeep, an endless post-game: floor omens, champions with traits, Starlight and the
  Starwell's unbounded constellations, endless bounties from the villagers, and Mistdeep records.
- **1.5.1**: a fireball's burn ticks look and sound like burning (embers, a small orange number, a soft
  crackle) instead of a fresh hit each time.
- **1.5.2**: spells break pots and crates (the one a bolt hits, and those around a fireball's blast).
- **1.6.0**: checkpoints every fifth floor: clear one fully to start on the floor below it next time.
- **1.7.0**: a playtest pass ([playtest-1.7.md](playtest-1.7.md)): painted floors and walls, an upright Oakhaven, painted
  attack, cast and leap poses, music for each guardian and the Mistdeep, tap to move, the phone layout, a Brightness
  setting, New Game asking first, and a sleeping guardian that can no longer be killed from the doorway.
