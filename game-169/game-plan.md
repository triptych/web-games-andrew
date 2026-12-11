# The Trapped Apprentice — game plan

You wake on the top floor of your teacher's tower with no memory of the night before. Ten floors, five
puzzles on each, all the way down to a Great Door that will not open. Five guardians, demon women bound
into the tower's machinery by a curse, sleep in seals along the way. Free one and she lends you her power,
which opens parts of the tower you could not reach before. At night, by the hearth, you talk with the ones
you have freed, and if you like you can fall for one of them, or several.

Gothic and cute: deep shadows, warm candlelight, big-eyed anime guardians (spooky-cute in the vein of a
dark dungeon-crawler visual novel, but every character and painting is original).

## Pillars

1. **Every puzzle is part of the story.** Each has an intro and outro; solving one gives a clue, a key or
   an item that another puzzle, often on another floor, needs.
2. **Clever, not cruel.** Ten small 2D puzzle kinds, each with an exact solver. The Hint button runs it
   and plays the next correct move. Undo and reset are unlimited. Boards are small: the longest shortest
   solution is 51 moves (6d), most are under 20.
3. **Powers open the tower.** Fire, chasms, veils, deep water and heavy idols block tiles until the
   guardian who rules them is free. The level search proves each needed power is *necessary*, not just
   sufficient.
4. **Nights are a visual novel.** Each guardian has three night scenes gated by affection, four chats,
   loved and liked gifts, and a confession with a choice.
5. **Crisp on every screen.** Paintings are 4K/2K with `srcset`; portraits are cut-outs shown as DOM
   images; puzzle boards and text are drawn as vectors at the device's pixel ratio (up to 3).

## The cast

| Guardian | Floor freed | Power | Opens | Loves |
|---|---|---|---|---|
| Cinder, the Ember Warden | 9 | ember | fire `f` | pepper, drumsticks |
| Vesper, the Belfry Bat | 7 | wings | chasm `c` | comet, sonnets |
| Lenore, the Chapel Veil | 6 | veil | veil `v` | music box, moonflower |
| Nerys, the Cistern Siren | 4 | tide | water `w` | moonshell, ice fox |
| Bryony, the Conservatory Thorn | 2 | grip | heavy idol `H` | seeds, yarn |

Also Orrin (the teacher) and Ysolde, the Moth Duchess, who bound the tower. Backstories, interests and
dislikes are in `js/sim/data/cast.js`.

## Puzzle kinds

| Kind | What you do | Solver |
|---|---|---|
| runes | push rune-stones onto sigils (stones fill chasms) | BFS |
| ice | slide on ice until something stops you | BFS |
| ghosts | sneak past patrolling ghosts (sight 3, broken by walls and veils) | BFS on (x, y, t mod period) |
| lights | Lights-Out with plus / cross / ring / line patterns | linear algebra over GF(2) |
| rings | two-way levers turn linked astrolabe rings | BFS |
| pour | water jugs: reach an amount, or an exact set | BFS |
| cipher | turn glyph wheels to a code found elsewhere | direct |
| slide | sliding-tile picture | IDA* |
| beam | turn mirrors so coloured light reaches matching gems (splitters, walls) | 2^m enumeration |
| pipes | rotate pipe pieces into one sealed network | rotate to the seeded tree |

The grid levels (runes, ice, ghosts) were found by an offline search (`dev/levels/gen.mjs`,
`beamgen.mjs`) and baked into `js/sim/data/levels.js` by `dev/levels/bake.py`. Shortest solutions add up
to 947 moves over the 50 puzzles.

## Rules

- **Modes:** `scene`, `tower`, `puzzle`, `night`, `gift`, `end`.
- **Blocks** (`blocked(G, id)`): floor not reached, an `after` puzzle unsolved, a power missing, an item
  missing, or (the Great Door) a guardian still bound.
- **Stairs:** solving a stair puzzle opens the floor below (10c, 9b, 8d, 7c, 6c, 5d, 4d, 3d, 2d).
- **Seals:** 9e Cinder (coal + quicksilver), 7e Vesper (belfry key), 6e Lenore (oil), 4e Nerys (pearl),
  2e Bryony (tonic). Freeing one plays her `free:` scene and a memory (`mem:`).
- **The Great Door** (1e) needs the four mirror shards and all five guardians.
- **Night** falls every `NIGHT_EVERY = 2` solves and after each freeing. Visit one guardian: if her
  next scene's affection gate (`SCENE_AFF = [0, 3, 6]`) is met, it plays; otherwise a chat, +1. A gift is
  +3 if loved, +1 otherwise. Before anyone is free, nights are dreams.
- **Ending** branches on how many guardians you romanced (none, one, several) and adds the true-name
  bonus if all 50 puzzles are solved.
- **Replay:** the spellbook lists every solved puzzle by floor; replays change nothing in the story.

## State, commands, events

`G` is plain JSON (`serialize` drops the rng and the event list, keeps `rngState`; `SAVE_V` guards the
format). Main fields: `name, floor, floors, solved, items, treasures, given, freed, romance, flags, aff,
seenScenes, seenCg, chat, day, sinceNight, nightDue, queue, scene, stage, pz, won, stats`.

Commands go through `act(G, cmd)`:

| Mode | Commands |
|---|---|
| scene | `{t:'next'}`, `{t:'choose', i}` |
| tower | `{t:'enter', id}`, `{t:'replay', id}`, `{t:'floor', n}` |
| puzzle | `{t:'p', c}`, `{t:'undo'}`, `{t:'reset'}`, `{t:'hint'}`, `{t:'leave'}` |
| night | `{t:'visit', g}`, `{t:'sleep'}` |
| gift | `{t:'gift', item}` (or `null`) |

Events: `pz-*` (from the board), `bump`, `hint`, `enter`, `solved`, `leave`, `found`, `stairs`, `freed`,
`night`, `morning`, `visit`, `gift`, `aff`, `romance`, `sceneStart`, `sceneEnd`, `music`, `sfx`, `over`.

## Scenes

The VN runner is in `js/sim/scene.js`. A line is `who.expr: text` (`*` after the expression marks a
voiced line); directives are `@bg @cg @music @sfx @show @hide @fx @label @goto @if @end`. Scripts live
in `js/sim/data/story.js`, `nights-a.js` and `nights-b.js`; per-puzzle and per-floor scenes are built
from the puzzle table by `linesOf`.

## Module overview

```
js/config.js            VERSION, SAVE_KEY, tuning
js/rng.js               mulberry32, hash3, hashSeed
js/voice-key.js         voiceKey(who, text): the file name of a voiced line
js/sim/game.js          newGame, act, blocked, linesOf, serialize/deserialize
js/sim/scene.js         VN script runner (pure); pushes music, bg and sfx events
js/sim/bot.js           auto-player: choice, romance and gift policies
js/sim/kinds/*.js       the ten puzzle kinds: init, apply, won, solve
js/sim/data/*.js        levels, cast, world (floors, items, puzzles), story, nights
js/view/stage.js        the painted layers: backdrop, CG and up to three portraits, crossfaded,
                        each file picked by size × devicePixelRatio (≤ 3) from its srcset widths
js/view/board.js        the ten boards drawn as canvas vectors at the screen's own resolution;
                        hit() and dirCmd() turn taps, clicks and swipes into commands
js/ui.js                DOM screens, the bar, the tower map, dialogue with typewriter and log,
                        nights, gifts, the spellbook, the floors sheet, the end screen
js/input.js             key queue, board taps and swipes, gamepad
js/audio.js             ElevenLabs music, effects and voices with a synth fallback
js/main.js              boot, the mode machine, send → drain → render, keys, debug hooks
art/, audio/            the generated media (dev/art/README.md, dev/audio/README.md)
dev/levels/             level search and baking
dev/simtest.mjs         purity, kinds, levels, world, scripts, rules, determinism, bot
dev/browsertest.mjs     assets, desktop, two touch phones, blocked storage
```

## Balance (bot, `node dev/simtest.mjs`)

Every policy reaches the ending with all five guardians free, in 27 days.

| Policy | Night scenes seen | Note |
|---|---|---|
| warm, romance everyone | 15 | |
| warm, romance no one | 15 | |
| courts only Cinder | 3 | the first freed gets the fewest nights |
| courts only Vesper / Lenore / Nerys / Bryony | 6 / 9 / 12 / 15 | |
| first choice every time | 15 | |
| random choices | 15 | |
| door first | 15 | ending with 45 of 50 solved |

Guardians are freed at solve 7 (Cinder), 15 (Vesper), 24 (Lenore), 33 (Nerys) and 40 (Bryony).

## Testing

- `node dev/simtest.mjs` (`ONLY=rules,bot` to pick sections): 702 checks, about 35 s.
- `node dev/browsertest.mjs`: every asset the scripts name exists; desktop from the name screen through a
  hand-solved board, the spellbook, Save & Quit, Continue and the bot to the ending; two touch-only phones
  (390×844 at 3×, 844×390) with the sharpest art checked; blocked storage.
- `cd dev/levels && node check.mjs ./boards.mjs`: re-proves the hand-made boards.

See [dev/README.md](dev/README.md).

## Changelog

- **1.0.0** — first release: ten floors, fifty contraptions of ten kinds, five guardians to free, nights by
  the hearth with romance for any of them, a spellbook to replay every solved contraption. ElevenLabs art in
  four sizes up to 3840 wide, music, effects and 47 voiced lines.
