# WYRM ROM: game plan

**game-177.** A virtual pet, a first-person dungeon crawler and a fantasy computer, all in one. A baby dragon
hatches inside a 1987 home computer and lives on its desktop, eating stray files. You take it down into the
computer's folders, which are dungeons, to find data fragments that change what it looks like and what its breath
does. Bytes you bring back buy hardware, and new hardware opens new drives. Rescued Bitlings build a kingdom
between the icons. The last drive is a CD-ROM called WYRM ROM, and something at the bottom of it is eating the
computer.

Pitch: `future_games.md` § "177. WYRM ROM".

## The loop

1. **The desktop (real time).** The dragon has three needs, hunger, mood and energy, shown in the status bar. Feed
   it (a fragment or a junk file), pet it (click or tap it), let it sleep. It falls asleep by itself when left
   alone, eats a junk file now and then when starving, and sneezes pixel flames across the windows. Time away
   counts too, at a gentle rate, capped at three days: come back to a hungry dragon, new junk files, and with
   PAINT.EXE a drawing the dragon made of you.
2. **The dungeon (turn based).** Opening a folder in FILES.EXE drops you and the dragon into a grid dungeon, seen in
   first person: a raycaster with the folder's own wall texture. Every move is a turn; monsters move when you do.
   Bump to attack, B to breathe (it costs dragon energy), 1–5 for spells (MP). Pick up fragments, spells, keys,
   eggs and chips; open chests; free a Bitling from each floor's cage. The ladder (L) takes you home with
   everything; dying is a **General Protection Fault**: back to the desktop with half the bytes.
3. **Back home.** Spend bytes (KB) in CONTROL.EXE on hardware, in CASTLE.EXE on buildings, and in MERGE.EXE on
   breeding. Each piece of hardware does something you can feel: RAM is HP, the CPU is hit strength and MP, the disk
   holds more dragons and buildings, VGA turns the EGA dither into 256 colours and shows foes' health, a CD-ROM
   drive reads the last disc.

## Regions

| Drive | Name | Floors | Opens with | Boss |
|---|---|---|---|---|
| C:\DOCS | The Paper Halls | 3 | from the start | The Shredder |
| C:\GAMES | The Arcade Crypt | 3 | 1 MB RAM | The High Score Lich |
| C:\SYSTEM | The Kernel Forge | 4 | a 386 CPU | The Blue Screen Behemoth |
| A:\ | The Floppy Barrows | 4 | three boot floppies, one at the bottom of each C: folder | The Bad Sector |
| D:\ | The WYRM ROM | 5 | a CD-ROM drive, and the disc from the bottom of A:\ | The Null Wyrm |

Floors grow with depth (13 + 2·region + 2·floor cells, odd). The generator is a seeded maze with loops and rooms;
`dev/simtest.mjs` proves on 1,140 floors that every item, cage and the stairs can be reached from the ladder. Some
finds are fixed per floor (`guaranteed` in `REGIONS`), so the story never depends on luck: HEAL.SPL on the first
floor, PAINT.EXE on the second, and so on.

## The dragon

- **Elements.** Fragments come in five elements: Ember (hits hardest), Frost (freezes for two turns), Spark (jumps to
  every foe nearby), Moss (heals you as it hits) and Void (huge, but costs more). What the dragon has eaten most of
  sets its element and its breath. Feed two in near-equal measure (60 % or closer, at least five each) and it
  grows into one of ten rare **hybrids** (Steam, Plasma, Aurora, Quasar...). Monsters are weak to one element and
  resist another.
- **Growth.** Four stages, each a different drawing: Hatchling, Wyrmling (level 3), Drake (6), Wyrm (10). Level 15 is
  the top.
- **Breeding and the sanctuary.** Eggs are found in dungeons or made in MERGE.EXE from two dragons of level 5 and up
  (200 KB). The egg always carries two different elements (one from each parent where it can), so a bred dragon is
  always a hybrid.
  Eggs hatch in INCUB.EXE, faster while you crawl. Dragons that aren't active live in the sanctuary on the
  desktop; the disk sets how many you can keep.
- **The Bitlings.** Each rescued Bitling is a worker for CASTLE.EXE. Buildings line the bottom of the desktop with
  Bitlings walking between them, and each one does something: a mill earns KB, a library adds XP, a market makes
  hardware cheaper. The Castle crowns it all.
- **PAINT.EXE.** The dragon draws you: seeded crayon pictures of you and it, made while you were away, kept in a
  gallery of twelve.
- **Old Dot**, the eldest Bitling, speaks at the turning points (twelve voiced lines).

## The ending

The Null Wyrm at the bottom of D:\ is a dragon made of deleted files. Beating it shows the ending; the game carries
on afterwards, with the dragon, the sanctuary and the kingdom intact.

## Balance (bot, 8 seeds)

| Bot skill | Reaches the ending | Trips (median, range) | Crashes (median) | Final level |
|---|---|---|---|---|
| 1 | 8/8 | 12 (8–14) | 6 | 15 |
| 0.8 | 8/8 | 11 | 5 | 14 |
| 0.6 | 8/8 | 21 (11–42) | 7 | 15 |

## Modules

```
js/config.js        VERSION, save keys, every tuning number (shared with the tests)
js/rng.js           seeded mulberry32 + hash
js/sim/data.js      the tables: elements, hybrids, enemies, bosses, regions, apps, spells, hardware, buildings, Old Dot
js/sim/dungeon.js   the floor generator (pure)
js/sim/game.js      newGame, step(G, dt) for the desktop clock, act(G, cmd) for every command, serialize, summary
js/sim/bot.js       plays whole games through act(): the desktop between trips and every dungeon turn
js/view/sprites.js  sheet loading, cells, element tints, silhouettes and fog
js/view/crawl.js    the first-person dungeon: a grid raycaster into a 320 px buffer, billboards, EGA dither, minimap
js/view/desk.js     the desktop: the dragon, sneezes, the sanctuary, eggs, the kingdom band
js/view/paint.js    the dragon's crayon drawings
js/ui.js            windows (the apps), message boxes, the screen stack, the HUDs, toasts, the ending
js/audio.js         ElevenLabs music, effects and voice as files, with a Web Audio synth fallback for each
js/input.js         one press queue for keys, the gamepad and the touch deck
js/save.js          guarded localStorage
js/main.js          boot, the title, the layers (desktop or dungeon), input routing, the frame loop, cloud save, ?debug=1
```

Rules the code keeps: `js/sim/` is pure (no DOM, no clock, no `Math.random`); the view reads `G` and drains
`G.events`; one press is handled per frame, and a dungeon press waits until the camera has finished its glide and
the last turn's messages are shown, so nothing is lost or merged; storage is guarded everywhere; events never
carry a field called `type`.

## Art and sound

All from ElevenLabs: pixel-art sheets (gemini-nano-banana-2.1), five music tracks, 33 effects and Old Dot's voice.
See `dev/art/README.md` and `dev/audio/README.md`. Every picture and sound has a code-made fallback.

## Testing

See `dev/README.md`: `simtest.mjs` (260 checks: purity, data, rules, reach, determinism, the bot and balance),
`browsertest.mjs` (desktop, two touch-only phone layouts, blocked storage), `play.mjs` for screenshots.

## Changelog

- **1.0.0** (2026-12-16): first release.
