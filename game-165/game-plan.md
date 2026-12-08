# LEXEUM — game plan

**Pitch.** A text adventure meets a word-tile board. The left half of the screen is the adventure; the right half is
a crossword board. You can only type commands made of words you have spelled on the board, and every word you
spell is yours for good, to use as often as you like. You wake up locked in an abandoned museum at midnight; solve
its puzzles to escape.

**Fiction.** You wake on a bench in the Lexington Museum (the "Lexeum") with no memory and no words except the one
spelled on the board in your lap: WAKE. A note from "A.L." (Professor Ada Lexington, whose portrait hangs in the
gallery) says: *Spell a word and it is yours again. Use it as often as you like.* The doors are chained with a
four-wheel letter padlock and a plaque: THESE DOORS OPEN AT ____. Four golden tiles hidden in the museum's
wonders spell the answer, DAWN. At the end, walking out into the morning, you remember your name.

Built from the user's brief: "A text adventure meets scrabble where the left side shows the adventure and the right
is a scrabble board and the words you spell are the commands you give the text adventure. Every word you spell you
can re use unlimited times to advance the story. The plot is around you waking up in an abandoned museum and you
must solve puzzles to be able to escape. Use elevenlabs for art and sound."

## How it plays

- **The board** (11×11, premium squares in a classic pattern, the centre is a double word). WAKE starts across the
  centre; the first rack is `LOOTKES`, so LOOK fits down through the K. A play is a straight line of new tiles with no
  gaps that joins the board (or covers the ★ on an empty board); every word it forms must be in the dictionary.
  Scores are the classic letter values with premiums on new tiles only and +50 for all seven tiles.
- **Every word formed** (the main word and every crossword) enters the lexicon. Score is a side dish; the lexicon is
  the point.
- **The rack** holds seven plain tiles, plus any golden tiles found. The bag never empties: draws are weighted by a
  98-tile distribution, balanced toward vowels when the rack has fewer than two and away from them at five, and with
  chance `MUSE = 0.35` a draw is a letter the *next needed word* is missing (see the planner).
- **Swap** (trade chosen tiles) and **Sweep** (clear the board; you keep every word) each cost a turn. Shuffle is free.
- **Commands** are built by tapping word chips (grouped Actions, Ways, Things, Others) or typed. Any word not yet in
  the lexicon is refused with a nudge to spell it. Italic words in the story can be tapped to add them.
- **The parser** reads `VERB [filler] [NOUN]`. A verb alone picks the one thing here it can mean (room things before
  carried ones), so TAKE, OPEN, FEED, WIND, PULL, PUT, GAZE, LIGHT all work bare at the right moment. A bare direction
  moves; CLIMB goes up or down; GO/WALK/RUN + direction moves. 200 verb words in 29 groups, about 150 noun words for 26
  things, plus directions and fillers. Any other dictionary word gets a flavour line (picked by a hash of the word).
- **Hint** (💡 button, or the word HINT/HELP/CLUE): the next step's text, the way there, and the word you need with
  some alternatives; it also ghosts a placement for that word on the board if your rack can make it. Riddle and
  password answers are only named on the second hint for that step.

## The museum

```
          Observatory
              | up/down
          Clock Tower  (oak door: needs the brass key)
              |
  Egypt — Hall of Giants — Portrait Gallery
              |
 Security — Rotunda — Gift Shop
              | down (dark: needs the lit lantern)
          The Stores
```

The walkthrough (`STEPS` in [world.js](js/sim/data/world.js), in order): LOOK in the Rotunda → take the lantern
and matches (Security) → LIGHT → down to the Stores, take the crank → take the sardines and the lens (Gift Shop) →
FEED the cat in the Gallery (golden **A**) → OPEN the case → take the key → OPEN the oak door → WIND the clock (golden
**W**) → up, PULL the lever → PUT the lens in the telescope → GAZE (golden **N**) → in Egypt, SAY MAP to the riddle
(cities, forests, water: golden **D**) → SAY DAWN at the front doors. SAY DAWN before all four golden tiles are found
jams the wheels with a line saying how many are still missing.

## Modules

| File | What |
|---|---|
| [js/config.js](js/config.js) | version, save key, board size, rack, bingo, values and frequencies, premiums, the opening, the muse |
| [js/rng.js](js/rng.js) | mulberry32 with saveable state, `hashSeed`, `hashStr` |
| [js/sim/dict.js](js/sim/dict.js), [data/words.js](js/sim/data/words.js) | 55,131 words (SCOWL sizes 10–50, en_US + en_GB, slurs removed) |
| [js/sim/board.js](js/sim/board.js) | `evaluate` (the rules and the score), `commit`, `placementsFor` (every legal placement of a word) |
| [js/sim/data/world.js](js/sim/data/world.js) | rooms, things, verbs, read texts, answers, the walkthrough |
| [js/sim/adventure.js](js/sim/adventure.js) | `perform(G, words)`: the parser, the handlers, movement gates, golden tiles, the win |
| [js/sim/game.js](js/sim/game.js) | `newGame`, `act(G, cmd)`, the bag and the muse, the planner (`plan`, `nextCommand`, `museWord`, `hintText`), saves |
| [js/sim/bot.js](js/sim/bot.js) | `botTurn`: say the next command if known, else spell its easiest word, else sweep or swap toward it |
| [js/ui.js](js/ui.js) | the play screen: log, scene cross-fade, chips, board, rack, tap/drag/keyboard placement, layout |
| [js/main.js](js/main.js) | screens, settings, keyboard routing, save, autoplay, `window.__lx` |
| [js/audio.js](js/audio.js) | ElevenLabs music and effects with synth stand-ins |
| [js/save.js](js/save.js) | guarded localStorage |

The sim is pure and turn-based (game-097 style): `act()` changes `G` and pushes `G.events`; main.js drains them once
per act to the UI and the audio. There is no frame loop.

**One planner, three users.** `plan(G)` finds the first undone step, a BFS path to its room under the current gates
(`canGo`, shared with the movement code), and the word slots each command needs. The hint reads it, the bot follows
it, and the bag's muse leans toward the letters of `museWord(G)`, the cheapest option for the first slot the player
can't fill yet.

## Layout

Wide screens (≥ 900 px): story left, board right. Narrower: one pane at a time with Story / Board tabs; the Story tab
shows a badge for new words, and a toast offers "Use it". Phones held sideways put the command builder beside the
log and the rack beside the board. The board is sized in px from the pane it sits in; the app height comes from
`visualViewport`.

## Balance (bot, 60 seeds, `node dev/simtest.mjs`)

| Skill (chance it sees a play) | Escapes | Turns avg | p90 | max | Plays | Swaps | Sweeps | Words known |
|---|---|---|---|---|---|---|---|---|
| 1.0 | 60/60 | 40.9 | 45 | 46 | 18 | 17.9 | 5.0 | 26.6 |
| 0.6 | 60/60 | 52.4 | 62 | 65 | 17.9 | 25.4 | 9.1 | 24.3 |
| 0.35 | 60/60 | 75.8 | 90 | 106 | 17.9 | 45.4 | 12.4 | 22.8 |

31 commands finish the game. The bot only ever spells the word it needs, so a person, who spells freely and picks up
spare words, will know more words and need fewer plays per command, but will spend turns on words the story doesn't
want.

## Testing

See [dev/README.md](dev/README.md).

## Changelog

- **1.0.0** (2026-12-08): first release.
