# Night School for Magic

**Genre:** romantic visual novel and dating sim with four mini-games
**Engine:** vanilla HTML, CSS and JavaScript: a DOM stage and panels, mini-games in Canvas 2D. Sim/view split.
**Media:** every picture painted with fal ([dev/art/README.md](dev/art/README.md)); music, effects and voices made with ElevenLabs ([dev/audio/README.md](dev/audio/README.md))
**Status:** v1.0.0

## Concept

You sort undeliverable parcels by day and have a knack for magic but no licence. The guilds pay certified sorcerers a
fortune, so you go to the only school that fits round a day job: Mondays, eight till late, tea provided. There are five in
the class. Eight weeks later there is an exam, and after it a roof, a sunrise, and somebody to tell.

The tone is warm and dry. Nobody is mean, being tired is real, and the magic runs on courtesy: *ask, pay, thank*.
Everybody is an adult; it is a college for people with jobs.

## The class

| | Age | By day | Why night school | Teaches | Loves |
|---|---|---|---|---|---|
| **Marigold "Mari" Fenwick** | 24 | Baker, up at four | The family oven has a salamander in it, and bound fire now needs a certificate | Brewing | Saffron |
| **Isolde Vane** | 26 | Copies ledgers | Expelled from the Royal Athenaeum for a mistake that was not hers | Runes | *The Duke of Thornmere*, vol. III |
| **Tamsin "Tam" Rook** | 23 | Street musician | Her singing charms people by accident; the magistrate says certify or be silenced | Charms | Silver strings |
| **Odette Nightingale** | 212, and 27 | Mends lace by post | A vampire. She wants the daylight ward, to see one more sunrise | Wards | Moon-dyed wool |

Also: Professor Oddlot, who teaches; Mrs Grubb, who is owed rent; Examiner Pell, who has an hourglass. In week four Pell
says that if any of the five fails, evening classes close. That is why four people who passed will drill you for a week.

## A term

1. **Monday**: a story scene with one fact in it, a seat beside somebody (+bond; +skill if it is her subject), a practical.
2. **Three evenings**: study (2 energy, a mini-game), a late shift (3 energy, 24 coins), an early night (+4 energy), or see
   somebody (once each a week). The night market takes no time.
3. **Friday**: a study date. Each girl has four scenes in order, then a quieter one that repeats, and each ends with her
   teaching you her subject. It is the best lesson of the week, and better the closer you are.
4. **Sunday**: wages in, rent out (it rises from 30 to 42 against a wage of 40). If you are short you do the gutters, and
   go into Monday less rested.

**The exam**: five theory questions from the eight lectures, then a paper in each school. A paper is 62% skill and 38%
performance, plus 6 if the girl who teaches it has two hearts for you. The papers make 90% of the mark and theory 10%.
Pass 53, merit 72, distinction 86. A first fail earns a week of drilling (study is worth 1.8×) and one resit.

**Afterwards**: from a bond of 50 you can tell her. Your grade decides which guild has written to you. If all four have a
bond of 65 and you have a merit, you can found a guild of five instead.

Endings: Mari, Isolde, Tam, Odette, all of them as friends, the guild of five (with any partner), and next term.

## Mini-games

| School | Game | Keyboard | Touch, mouse |
|---|---|---|---|
| Runes | Watch a path of dots, draw it back. Three glyphs, three slips each | Arrows, Space | Drag or tap |
| Brewing | Hold to pour, let go on the line. Four bottles, each with its own flow | Hold Space | Hold anywhere |
| Charms | Notes fall on four strings; press as each reaches its ring | D F J K or arrows | Tap the string |
| Wards | Turn tiles so moonlight reaches every candle before time runs out | Arrows, Space | Tap a tile |

Four levels, rising through the term; the exam is level 4. **Settings → Mini-games** has *Gentle* (windows 1.6× wider) and
*Read as a story* (a fixed 60%), and any single game can be read as a story while it runs.

## Controls

Tap, Space or Enter to go on; 1 to 3 to answer; A auto, Tab skip, L log, N notebook, Esc menu. Arrows move between buttons.

## Look and sound

Midnight indigo, lamp amber, and a colour for each girl, used for her name, her school and her mini-game. Kaisei Decol for
headings, Nunito for text. Seven small pieces of music come from a look-ahead sequencer (pad, bass, plucked arpeggio, bell
tune); the charms game turns it off and lets you play the tune. *Less motion* follows the system setting.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, commands and events, story controls, keys, the frame loop, debug hooks |
| `js/sim/game.js` | The rules: `act(G, cmd)` for everything, `step(G, dt)` for a running mini-game, saves |
| `js/sim/minigames.js` | The four mini-games as pure state machines |
| `js/sim/scene.js`, `rules.js` | The script runner; effects and conditions |
| `js/sim/data/` | Cast and presents, the main story and exam questions, dates, small scenes, endings, the script compiler |
| `js/sim/bot.js` | The auto-player: routes, how good its hands are, idling |
| `js/view/vn.js`, `mini.js` | The painted stage and dialogue box; the mini-game canvas and its input |
| `js/ui.js` | HUD, planner panels, notebook, market, album, saves |
| `js/synth.js`, `voices.js`, `voice-key.js` | The code-made stand-in for any recording that fails to load; which lines are recorded, and the name of a line's clip |
| `js/audio.js`, `assets.js`, `save.js`, `config.js` | Sound, pictures, guarded storage, every number |

To add a scene, write it in `js/sim/data/` (the format is at the top of `script.js`) and run the sim test.

## Balance notes

From `simtest.mjs` (`routes`), marks by how good the hands are (0.9 / 0.6 / 0.25):

- Spending time on everybody: 91 / 79 / 61. Courting one girl: 83 / 72 / 55. Nobody at all: 92 / 78 / 58.
- Resting every evening does not pass first time. The first numbers let it.
- Wards were too kind (a clumsy player scored full marks); less time and a longer tail fixed it, and then a clumsy
  one-girl route could fail twice, which is why resit week is worth more.
- The guild of five needs a plan: two visits a week and dates shared out.

## Open questions

- A human pass: the bot is not a person, and only Chromium in a container has run it.
- The narration is not voiced.
- A second outfit for each girl on date four.

## Changelog

### v1.1.0 (2026-12-30)
- Everybody you meet has a voice, with a slider of its own. Auto waits until she has finished.
- Recorded music and effects. The code-made ones play if a recording fails to load.

### v1.0.0 (2026-12-30)
- First release: eight weeks, four girls, sixteen dates, four mini-games, the exam and a resit, seven endings, cloud save.
