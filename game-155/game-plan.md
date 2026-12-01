# THRESHOLD

**Genre:** document-checking interview game with a story (Papers, Please by way of a fairy tale)
**Engine:** Vanilla JS, Canvas 2D view plus a DOM panel, ElevenLabs art, music and sound effects
**Status:** v1.0.0

---

## Concept

You wake in a plain stone room, chained to a wooden desk, with no idea who you are. In front of you is a magical portal.
Behind you is a staircase your chain will not let you climb. Every so often a soul steps out of the portal (a farmer, a
cybernetic mercenary, an undead elven prince, a demon lawyer) and wants in. You read their Writ against the Registry's
Edicts, question them with the wicks of a candle, and decide: **admit** them up the stairs or **turn them back** into the
portal. Quotas, liars and an ever-changing rule list make it a puzzle; a mystery about who you are makes it a story.

Nothing before the climb says who the player is, what the portal is, or what the souls are. The reveal (a page of
`CLIMB` in `js/sim/data/days.js`) is the only place the words appear, and `simtest.mjs` fails if any earlier text
contains them.

### The secret (spoilers)

The player is **Charon**, ferryman of the dead. Every soul who came through the portal had just died and did not know it.
**Hypnos**, god of sleep, wanted a quiet kingdom: he put Charon to sleep at the desk, gave him amnesia and a chain, and
issued the "Registry's" Edicts himself. Coins are the fare. Asking for one gives the desk strength, which breaks the
chain link by link, and each link returns a memory (a pole, a boat, a coin bitten on one side, a voice sweet as poppies).
At the top of the stairs Hypnos is on the throne. Every soul the player admitted fights for them, and every soul whose
Writ lied fights for Hypnos.

## Core loop

One **shift**: a brief (story, today's Edicts and quests) → each soul arrives in the portal → read the Writ, spend wicks
on questions, optionally ask for a coin → admit or turn back → a debrief that names every call and why → the next
shift. Nine shifts, then the climb and the Rally.

## Mechanics

### Souls (`js/sim/data/cast.js`)
42 souls, each with a **truth** (name, trade, origin, what they carry) and a **Writ** (what the paper claims). Where they
differ the soul is lying (11 of them). Every lie has a **tell**, a line in the greeting that points at the question that
exposes it; two honest souls have a tell too (red herrings). Origins map to Marks (Ashfields-Ember, Frostmarch-Frost,
Verdance-Verdant, Gloaming-Umbral, Gilt Coast-Gilded, Cogworks-Static).

### Questions and the candle
Four questions: **Name** (the true name), **Purpose** (the true trade), **Mark** (the true origin), **Satchel** (the true
item). Each costs one wick. **Every soul still waiting keeps one wick for the decision**, so you can never be starved of the
means to decide, only of the means to ask. A shift's candle is the wicks a careful clerk needs (`plan()`), plus one per
soul, plus slack, plus (once coins are learned) a few to spend on coins.

### Edicts and faults (`faultsOf` in `js/sim/game.js`)
An Edict bans an item category, an origin, a Mark, a kind (construct, undead, demon) or a trade. A soul is **faulty** if
they lie (any field) or the truth breaks an Edict; the right call is objective. `plan(soul, edicts, links)` is what a
careful clerk asks, in order, stopping as soon as a fault is proved; the bot, the candle and the tests all use it.

### Unrest and failing a shift
A wrongly admitted soul costs 2 Unrest, a wrongly refused one 1, an unmet quest 2; a night's rest takes 2 off.
At 8 the shift fails and can be retried from its start (`snap`).

### Quests
Quotas on trades ("The granaries ask for a farmer") and on counts ("let in at least 3"). Only clean admissions count.

### Coins and the chain (`LINKS` in `config.js`)
From shift 3 a soul can be asked for a coin (one wick; 20% of souls have none). Obols break the next link: **Long Wick**
(+2 wicks a shift, 2 obols), **Mark-Sight** (the Mark is read free, 3), **Plain Speech** (name and purpose free, 3), **True
Weight** (the satchel free, 4), **The Last Link** (5). Links you have not broken when the ninth shift ends give way on
their own, but without the +3 army strength each true link gives.

### The Rally
Hypnos has 120 health, a fog that thickens by one each round (and dulls your charge by 40%), and a wave that deals 10
plus 3 per sleepwalker. Your army: 10 + 4 per true soul + 3 per link you broke yourself (+6 after each defeat, up to 6
times). Souls count by trade: vanguard (soldier, hunter, miner, smith) raise **Charge**, healers (healer, priest, cook,
farmer) raise **Mend**, casters (mage, scholar, bard, scribe) raise **Rouse**, rogues (thief, sailor, merchant, noble) add
to Charge. **Obol strike** spends 3 obols for 22 damage that ignores the fog. The numbers were chosen with an exact
search of every command sequence: a flawless army (20 true souls) wins with 90 of 102 health to spare, one sleepwalker
leaves 79, two leave 30, three lose even with perfect play.

## The nine shifts

| # | Title | New | Edicts | Souls |
|---|---|---|---|---|
| 1 | The First Shift | the tutorial | no weapons | 3 |
| 2 | Ashes on the Wind | origins | + nobody from the Ashfields | 4 |
| 3 | The Coin | coins | + no constructs | 4 |
| 4 | The Quiet Mark | Marks | weapons, constructs, the Umbral Mark, flame | 5 |
| 5 | Light Fingers | trades | weapons, flame, Umbral, thieves | 5 |
| 6 | Cold Roads | undead | + Frostmarch, undead | 5 |
| 7 | Brass and Brine | weapons allowed | flame, relics, demons, thieves, Static | 5 |
| 8 | The Last Ledger | | flame, relics, thieves, Gilded, Gloaming | 5 |
| 9 | The Longest Shift | | thieves, constructs, Ember | 6 |

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Ask Name, Purpose, Mark, Satchel, Coin | 1 2 3 4 C | stick or d-pad + A | tap |
| Admit / Turn back | A / T | stick or d-pad + A | tap |
| The Desk (edicts, quests, chain) | L | | Desk button |
| Pause | P, Esc | Start | ❚❚ |
| The Rally | 1 Charge, 2 Mend, 3 Rouse, 4 Obol strike | | tap |

## Look and sound

Cel-shaded and moody: bold ink outlines, hard two-tone shadows, deep teal and indigo with one amber candle. The room, the
portal and the 42 portraits are all ElevenLabs art; the Canvas 2D view draws the room "cover" into the art region, puts
each soul in an arch-shaped window in the portal, and animates arrivals (a fade up in the portal), admissions (a warm
swell toward you) and refusals (a cold shrink into the portal). Candle light flickers and the room darkens as the wicks
run out. A wide window puts the Writ panel in a right column; a tall one puts it in a bottom sheet. Four music tracks
(desk, deep, battle, end) and 14 effects, with Web Audio tones as a fallback. See [dev/art/README.md](dev/art/README.md).

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, commands, events, the screens, keys, debug hooks |
| `js/sim/game.js` | Pure rules: `newGame`, `act`, `faultsOf`, `plan`, `knownFaults`, `dayCandle`, the Rally, save |
| `js/sim/bot.js` | The auto-player (skill, coin and chain options) |
| `js/sim/data/cast.js`, `days.js` | The 42 souls; the nine shifts, edicts, quests, memories, climb and endings |
| `js/view/view.js` | Canvas 2D: art cover, the arch, animations, candle, the hall and the army |
| `js/ui.js` | HUD, the desk panel, the Desk sheet, story cards, toasts |
| `js/input.js`, `js/audio.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Key queue, sound, guarded storage, seeded RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` checks purity, the data, the rules, solvability by the bot,
determinism and save round trips. `browsertest.mjs` plays the real game with real keys, clicks and touches.

## Balance notes

- The bot at skill 1 wins every seed and restores the river; at 0.8 it usually wins; at 0.5 (two to four liars admitted)
  it loses the Rally with the greedy battle bot, as intended (a human choosing commands can still win with two).
- The first Rally was far too easy (a bot that admitted four liars won); an exact search of every command sequence set
  the final numbers.

## Open questions / next steps

- A human pass: the bot is not a person. The Rally is short, and lies are 11 of 42 souls, which may be too few.
- More shifts, or a New Game+ with the cast shuffled and new Edicts.
- Voices for the souls (ElevenLabs text-to-speech) would suit the cast.

## Changelog

### v1.0.0 (2026-12-01)
- First release: nine shifts, 42 souls, the chain, the climb and the Rally; all art, music and sound by ElevenLabs.
