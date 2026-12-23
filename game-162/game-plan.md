# SAGEBOUND

**Genre:** 16-bit roguelike RPG: procedural dungeon crawling, turn-based party battles, and village life
**Engine:** Vanilla JS, Canvas 2D at 384×216 for the world and battles, DOM sheets for menus; ElevenLabs art and audio
**Status:** v1.0.9

---

## Concept

Long ago seven sages sang the world of Elyndra into colour. The seventh, Vesper, sang of silence, and one autumn he
stopped singing: wherever his silence spreads, the colour drains out of the world. The people call it the Hush.
Maribel, the innkeeper of Hearthmere, sends for help, and you answer.

You walk a 16-bit village, travel a world map and dive into procedural dungeons in the spirit of the old roguelikes,
but battles are the turn-based party fights of early Final Fantasy, and death is not the end: a wiped party wakes at
the inn, healed, a fifth of its gold lost (none before the first sage is free), everything else kept. Between dives the village is a life of its own:
cook, craft, forge, fish, farm and trade. The aim is a long game, the kind you come back to for weeks.

## Core loop

1. In a town: rest, cook a meal for the next fight, buy, forge and socket gear, inscribe glyphs into spells, take
   guild jobs, plant and harvest, fish, and buy goods cheap to sell dear in another town.
2. On the world map: walk the roads to a dungeon (or an outpost town).
3. In a dungeon: walk floor by floor in the dark with a torch, past traps, locked doors, riddle doors, boulder-and-
   plate rooms, chests, gathering spots and roaming monsters, toward the stairs. Touch a monster and the battle
   starts. A checkpoint every few floors lets you go home and come back.
4. Floor 9 is the boss. Beat it and meet the sage in the sanctum: a legendary weapon, a field gift and a Sage Art
   for the whole party. The story moves on and the dungeon opens its **Echo Depths**, an endless mode.
5. Home, spend, plan, and out again.

## Mechanics

### Party and classes
- A hero and up to three companions hired at the guild hall (more can wait in reserve). Each hero has a level and,
  for every class they have trained, a class level with class points (cp) and skill points.
- **Eight base classes** (fighter, knight, thief, ranger, monk, mage, cleric, druid), each with a 12-node skill tree
  of actions and passives in tiers that open at class levels 1, 8, 16 and 26.
- **A second class** opens at class level 10: the hero gains its actions and a quarter of its stat growth.
- **Five advanced classes** with 9-node trees: spellblade (fighter 15 + mage 15), paladin (knight 15 + cleric 15),
  shadow (thief 15 + monk 15), warden (ranger 15 + druid 15) and sagecaller (all six sages freed, any class 30).
- Gear: nine weapon types and three armour types in eight tiers, five rarities with up to three affixes, gem sockets
  (seven gems in four grades), smithy forging to +10 (past +6 needs Ignar's Forgeflame) and masterworks.

### Battles
- Every hero gets a command (attack, a skill, an item, defend, flee, or auto), then the round plays out in speed order.
- Nine elements (fire, frost, storm, earth, tide, gale, light, shadow, arcane). A weakness takes ×1.5, a resistance
  ×0.5, an absorption heals. Elemental statuses linger on a target, and the right element on top sets off one of 12
  **reactions** (Melt, Shatter, Conduct, Wildfire, Steam Burst, Eclipse, Dawnbreak, …). Casting the same element
  again builds **resonance**, +10% a stack up to five.
- 34 statuses (poison, sleep, haste, regen, barrier, doom, …), crits, stealing, bosses that can't be fled.
- **Glyphs** (17): carved into a spell at the arcanum, they change how it works: Amplify, Spread (hits all), Echo
  (casts twice), Siphon (drains MP), Linger, Thrift, Hex, Ward, Pierce, and eight element infusions. A spell holds one
  glyph, two once Quillon is freed.

### Dungeons
- Six sage dungeons and two for the ending, eight procedural floors and a boss floor each, built from the seed, the
  dungeon, the floor and the visit. Each region has a hazard (thorns, deep water, lava, chasms, cursed shelves,
  quicksand) that blocks some of the floor until an earlier sage's gift lets you cross it.
- Darkness and a torch, traps (seen in torchlight, disarmed with the right skills, or sprung), locked doors (keys, lockpicks), riddle doors
  (16 riddles), boulder rooms whose plates open a gate (proved solvable by a solver), gathering spots, chests, a
  guardian on a treasure room.
- **Echo Depths**: after a dungeon's sage is free, its endless floors start at the dungeon's base level + 10 and climb
  one a floor, with echo monsters and echo shards to spend at the arcanum.

### Life
- **Cooking** (34 meals from tagged ingredients): a meal blesses the next battles.
- **Crafting** (76 recipes at the workshop): potions, bombs, tools, accessories, gear.
- **Fishing** (24 fish in seven spots, rods and bait): a timing minigame of three strikes.
- **Farming** (18 plots, 13 crops): water daily, harvest, some regrow; a sprinkler waters them all.
- **Trading** (six markets, 13 goods): each town buys and sells at its own prices, which move when you trade and
  settle back over the days.
- **Jobs**: the guild board's bounties and deliveries for gold and items.

## Content

All in [js/sim/data/](js/sim/data/): 13 classes, 139 abilities, 34 statuses, 12 reactions, 17 glyphs
([classes.js](js/sim/data/classes.js), [skills.js](js/sim/data/skills.js)); 72 monsters in eight lands
([monsters.js](js/sim/data/monsters.js)); 231 items and 112 pieces of gear ([items.js](js/sim/data/items.js)); 34
meals and 76 crafts ([recipes.js](js/sim/data/recipes.js)); six towns, eight dungeons, the world map, shops, markets,
riddles, Hearthmere's map and townsfolk ([regions.js](js/sim/data/regions.js)); the story ([story.js](js/sim/data/story.js)).

| Dungeon | Town | Base level | Hazard | Sage | Gift |
|---|---|---|---|---|---|
| Thornwood Deep | Hearthmere | 3 | thorns | Sylvara, Sage of the Green | Thornpath |
| The Sunken Choir | Saltreach | 14 | deep water | Maelis, Sage of the Deep Choir | Tidebreath |
| Cinderheart Forge | Emberfall | 16 | lava | Ignar, Sage of the Forge | Forgeflame |
| Gale Spire | Skyharbor | 26 | chasms | Aeris, Sage of the High Wind | Windstep |
| The Endless Athenaeum | Quillhaven | 34 | cursed shelves | Quillon, Sage of the Written Word | Lore |
| The Glass Tombs | Sunscar | 36 | quicksand | Sahra, Sage of the Hourglass | Timesand |
| Hushspire | | 48 | all of them | | |
| The Starwell | | 60 | all of them | Vesper | |

## Story

A prologue, the hero's arrival, a scene for each sage freed (with Maribel's news from home between them), Jory the
tinker building the sky-skiff that reaches Gale Spire, Hushspire, and Vesper at the bottom of the Starwell. 44 lines
are voiced (the narrator, Maribel, the six sages, Vesper, Jory and eight shopkeepers); the rest is text. The story ends when
Vesper sings again; the Echo Depths and the life of the towns go on after.

The **Quest** page (the first page of the menu, and an entry on the world map and in the outposts) says what the story
asks next and where: hire companions and free Sylvara, the two sages in the east in either order, the parts for Jory's
sky-skiff, Aeris, the last two sages, Hushspire, the Starwell, then the Echo Depths. Its steps tick off as you go, with
the deepest checkpoint reached. It is worked out from the game state ([js/sim/quest.js](js/sim/quest.js)), never
stored, and every new quest is announced with a banner once the story scenes end.

## Controls

| Keyboard | Gamepad | Touch | |
|---|---|---|---|
| Arrows / WASD | d-pad, stick | d-pad | walk, choose |
| click | | tap the picture | walk there; talk, open a door, charge a monster |
| Enter / Space / Z | A | A, or tap a choice | confirm, talk, advance, use what is beside the hero |
| Esc / X | B | B | back, open the menu |

## Look and sound

Painted with ElevenLabs (`gemini-nano-banana-2.1`) and cut into pixel art: 99 battle sprites, Hearthmere's eight
villagers, 9 portraits, 32 icons, battle backgrounds, shops, towns, the world map, the title and the ending
([dev/art/README.md](dev/art/README.md)). The field is 384×216 (taller while the screen has height to spare, `View.setTall`), but the canvas holds as many pixels as the screen shows
and the art is stored at up to 4× its field size, so it stays sharp on a large screen or a phone.
The village and the eight dungeons are painted (fal, `dev/art/field.py`). 21 music tracks, 29 effects and 44 voiced lines, all ElevenLabs
([dev/audio/README.md](dev/audio/README.md)), with a Web Audio synth for any effect that won't load.

## Module overview

| Module | What |
|---|---|
| [js/sim/game.js](js/sim/game.js) | `newGame(seed)`, `act(G, cmd)` (every command), `mode(G)`, the story queue, travel, save/load |
| [js/sim/battle.js](js/sim/battle.js) | the battle: commands, the round in speed order, damage, statuses, reactions, resonance, glyphs, monster AI |
| [js/sim/party.js](js/sim/party.js) | heroes, stats, levels and class levels, skill trees, gear and sockets |
| [js/sim/dungeon.js](js/sim/dungeon.js) | floor generation, moving, light, traps, doors, puzzles, monsters, chests, the boss and the sanctum, the Echo Depths |
| [js/sim/quest.js](js/sim/quest.js) | the current quest and its steps, worked out from the story so far |
| [js/sim/life.js](js/sim/life.js) | days, shops, prices, forging, crafting, cooking, farming, fishing, trading, jobs |
| [js/sim/core.js](js/sim/core.js) | shared helpers (rng draws, events, inventory) |
| [js/sim/bot.js](js/sim/bot.js) | the bot that plays the whole game |
| [js/view/view.js](js/view/view.js), [tiles.js](js/view/tiles.js) | the canvas: town, world, dungeon and battle, animations queued from events |
| [js/ui/ui.js](js/ui/ui.js), [walk.js](js/ui/walk.js), [sheets.js](js/ui/sheets.js), [dom.js](js/ui/dom.js) | tap to walk; the dock (story, talk, battle commands, fishing), the menu and shop sheets |
| [js/main.js](js/main.js), [input.js](js/input.js), [audio.js](js/audio.js), [save.js](js/save.js) | boot, layout, the loop; keys, pad and touch; sound; guarded storage |

## Testing

[dev/README.md](dev/README.md): `simtest.mjs` (purity, data, dungeons, rules, determinism, bots; `LONG=7` plays the
whole story) and `browsertest.mjs` (desktop, three touch-only phone sizes, blocked storage).

## Balance notes

The bot (`LONG=7`) frees the sages at these points and reaches the ending on day 211:

| Sage | Day | Party level | Wipes so far |
|---|---|---|---|
| Sylvara | 36 | 17 | 7 |
| Maelis | 53 | 25 | 10 |
| Ignar | 82 | 33 | 13 |
| Aeris | 113 | 41 | 17 |
| Quillon | 123 | 43 | 17 |
| Sahra | 133 | 46 | 17 |
| Vesper | 211 | 65 | 31 |

The bot fights every fight and plays the life systems lightly, so a person who cooks, forges and builds a party with
care should find it easier. The Hushspire and Starwell stretch is the hardest part by design (the Starwell wyrm).

## Open questions / next steps

- [playtest-1.1.md](playtest-1.1.md): the full list from the 1.1.0 playtest, with what is done and what is next.
- Nobody has played it by hand for hours; balance is the bot's. It has only run under SwiftShader.
- The bot never solves riddle doors or dives the Echo Depths, so those are covered by tests, not by play.
- More voiced scenes: the outposts' keepers and the townsfolk speak in text only.

## Changelog

- **1.1.0**: a playtest pass ([playtest-1.1.md](playtest-1.1.md)). Hearthmere and all eight dungeons are painted; the five
  outposts each have their own music; battles show a cut for each blow and an effect for each element. Tap to walk, in the
  village, the dungeons and on the large map; A uses what is beside the hero. On a phone held upright the picture is up to
  twice as tall; on a wide screen the battle, map and outpost windows sit beside the picture, not over it.
- **1.0.9**: the battle field keeps one size for the whole fight; it no longer shrinks to fit above the battle window
  (whose height changes between the commands and the moves playing out, so the party jumped between two sizes).
- **1.0.8**: a mobile polish pass. On a tall screen the touch deck steps aside for windows that are all taps (a
  battle, the world map, an outpost, a question, the title), so every battle command fits; Settings and How to Play
  open over the in-game menu instead of behind it; thumb-sized sliders and lists; tabs in an even grid; trading-post
  lines with their own Buy and Sell buttons; the menu heading on two lines; compact sheets on a phone held sideways; the
  place name kept clear of the gold.
- **1.0.7**: map zoom (1×, 1.5×, 2×; 1.5× by default on a phone) for Hearthmere, dungeons and the world map, with a
  zoom button and a Settings option; the hero glides between tiles and the camera follows; the dungeon automap opens
  large over the picture (tap the corner map, the ▦ button, or M).
- **1.0.6**: "Sell all junk" in every Sell list and "Equip best" (one hero, or the whole party) on the Equip page and the
  Party list. Every choice is drawn as a raised button, and rows that open a page end in a chevron. Auto-battle's Stop
  button stays on screen while the fight plays (it used to wait for a pause that never came), and auto-battle ends with
  its fight.
- **1.0.5**: the portrait party window cut off its menu buttons on a phone. The touch deck is smaller (still ≥ 44 px a
  button), the rows are trimmed, and the menu buttons are pinned to the bottom of the window.
- **1.0.4**: dungeons drew dark on an Android phone (the cached tile canvases came back empty after the phone reclaimed
  graphics memory). Tiles now live in ordinary memory and are repainted when the page returns. The party window is
  tighter, and the Guild no longer suggests a name already in the party. A phone on its side shows battles, the map and
  the story in a column beside the picture, with the touch deck put away; heroes stand a third taller in battle.
- **1.0.3**: on a tall screen, walking about in Hearthmere or a dungeon, the space under the picture shows the party
  (sprite, level, class, HP and MP; tap a hero for their page), the current quest, the supplies in the pack and buttons
  for the menu's pages. The touch deck stays at the bottom of the screen whatever the dock shows.
- **1.0.2**: sharp graphics: the canvas is drawn at the screen's own resolution and the art re-cut at up to 4× from the
  paintings (it was a 384×216 canvas stretched by CSS). Hearthmere's villagers are painted like the heroes and turn to
  face them.
- **1.0.1**: walking out of the south gate with a held d-pad or key froze the game (a frame drew the town's menu after
  the step had put the party on the map; the exception stopped the frame loop). A finger lifting off the d-pad no
  longer clicks the dock that appears under it (a villager's words closed at once; on the map it could start a
  journey). The Quest page and new-quest banners.
- **1.0.0**: the first release.
