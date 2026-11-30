# Gemcore — Match-3 Puzzle

**Genre:** Match-three puzzle with a level map, obstacles, special gems, boosters and daily and weekly quests
**Engine:** Vanilla HTML, CSS, Canvas 2D and JavaScript modules; no framework or runtime dependency
**Status:** v3.0.7 — a full game: 30 levels in five worlds, Jewel the gem fairy as mascot, ElevenLabs art, music, effects and voice

## Concept and loop

Swap adjacent jewels on an 8×8 board, make matches of three or more, and chain falling gems into cascades. Each level sets goals — reach a score, collect a colour, melt the ice, break the crates, or a mix — inside a move limit. Winning earns one to three stars, gems and the next level; stars open new worlds. Between levels there is a daily and weekly quest board, a seven-day gift calendar, a shop for boosters, and the Daily Run, one shared board per date.

Jewel, the gem fairy from the Pocket Garden avatar, stands beside the board, reacts to your play with four poses, gives tips, and grants a wish (three special gems) when her meter fills.

## Rules

1. A swap must make a line of three or more of one colour, or involve a special gem. A swap that does neither bounces back and costs nothing.
2. **4 in a line** forges a line blaster (clears its row or column, matching the line's direction). **An L, T or +** forges a bomb (3×3). **5 in a line** forges a prism.
3. **A special swapped with any neighbour goes off.** Combos: blaster + blaster = a cross; bomb + blaster = a cross three lines wide; bomb + bomb = 7×7; prism + gem = every gem of that colour; prism + blaster or bomb = every gem of that colour turns into that special and fires; prism + prism = the whole board.
4. Specials caught in another special's blast chain-react, with a short delay per link.
5. **Ice** lies under a gem and melts when the gem on it clears (thick ice needs two clears). **Crates** (one or two hits) take a knock from every clear beside them or through them. **Holes** are not part of the board; gems fall around them.
6. Scoring: 50 per gem, 100 per special fired, extra for 5+ matches, ×1.0 to ×4.0 for cascade depth. Refills avoid completing a match on arrival most of the time (`state.lucky`), so scores come from play.
7. A level whose only goal is a score plays every move (stars come from the score). A level with an objective ends when it is met, and the moves left become blasters and bombs that fire for a bonus (×1.5).
8. A board without a legal move is remixed. 1 star = goals met; 2 and 3 stars = score thresholds calibrated by bots.
9. **Jewel's wish** fills as gems clear (60 gems) and turns three plain gems into two blasters and a bomb.

## Meta

- **Worlds:** Crystal Garden (1–6), Moonlit Caverns (7–12), Ember Forge (13–18), Frostveil Peaks (19–24), Aurora Throne (25–30). Boss levels end each world. A world needs stars to open (0, 6, 16, 28, 42).
- **Boosters:** Hammer, Shuffle, +5 Moves, Prism. Two can be armed before a level (+5, Prism). Earned from quests and gifts or bought with gems (30–60).
- **Gems (currency):** levels give 12 + 6 per star, +25 on a first clear, +20 for a first boss clear. 30 gems buy five more moves after a loss.
- **Quests** ([js/quests.js](js/quests.js)): 3 daily (reset at local midnight), 3 weekly (reset Monday), picked from seeded pools filtered by how far the player has got (no ice quest before the ice levels); a chest for finishing all three dailies; a 7-day gift calendar that restarts after a missed day. `?date=YYYY-MM-DD` pretends it is another day.
- **Daily Run:** seeded from the date, so everyone sees the same board; the day's best score is kept.
- **Saves:** one guarded `localStorage` key, `gemcore.save.v2`, with `level` and `starTotal` as plain numbers so Jewel in Pocket Garden can talk about progress. The old `gemcore.best` is read once.

## Inputs

- Pointer or touch: swipe a gem toward a neighbour (it follows your finger and commits at 45% of a cell), or tap two adjacent gems. Hover lifts and lights a gem (mouse).
- Keyboard: arrows move a cursor, Enter or Space picks a gem, arrows then swap it. `H` hint, `R` shuffle, `B` hammer, `1`–`4` boosters, `P` or Escape pause.
- Jewel stands idle for nine seconds and then points at a move.

## Structure

- `index.html`: shell with title, map and game screens, HUD, Jewel card, and the Games link first in the body.
- `style.css`: phone-first responsive layout, safe-area spacing, world colour tokens, hover and press effects, reduced-motion support.
- `js/sim.js`: the rules, as a pure seeded simulation (no DOM, no timers, no `Math.random`). A move returns **steps** (`swap`, `clear`, `fall`, `shuffle`, `transform`, `hammer`, `bonus`, `won`, `lost`) that the view plays back.
- `js/levels.js`: gems, worlds, 30 levels as ASCII maps, the bot-calibrated `TUNE` table, the Daily Run.
- `js/quests.js`, `js/save.js`: quests, gifts, the clock, and storage.
- `js/board.js`: the canvas view, input, hover, hints, and all step animation. `js/screenfx.js`: page-wide effects (gems flying to goals, confetti, star bursts). `js/art.js`: pictures, special-gem overlays, ice and crates. `js/audio.js`: Web Audio engine with music crossfade, ducking and synth fallbacks.
- `js/ui.js`: DOM screens and modals. `js/main.js`: the controller.
- `art/`, `audio/`: ElevenLabs output, processed by [dev/art/process.py](dev/art/process.py) and [dev/audio/process.py](dev/audio/process.py) (see [dev/README.md](dev/README.md)).
- `dev/`: `simtest.mjs` (rules, quests, bots), `bot.mjs`, `calibrate.mjs`, `browsertest.mjs` (real clicks and swipes, desktop and phone).
- `manifest.webmanifest`, `manifest.json`, `gemcore.config.json`: synchronized web install and desktop packaging metadata. `icons/`, `avatar/`: Pocket Garden character and icons.

## Version history

- **3.0.7 (2026-11-30):** The game's preview picture (`garden/img/games/game-002.jpg`, shown in the Pocket Garden library) was still the old Kaplay-era screenshot, and the page had no share-image tags at all, so shared links showed no picture either. The picture is now the new title screen with Jewel, and `dev/add-meta.mjs` has restored the Open Graph and Twitter card tags (title "Gemcore").
- **3.0.6 (2026-11-30):** The board takes all the height the other rows leave (a CSS size container) instead of a guessed `100dvh - Npx`, so it is about 91% of a portrait phone's width; a slimmer phone layout with ← Games in the top bar and Jewel in one strip; a sideways-phone layout; the desktop screen no longer scrolls; ← Games above dialogs.
- **3.0.5 (2026-11-30):** The whole layout jumped up and down during play. Jewel's speech bubble grew and shrank with her words (one line for a hint, three for a level introduction) and pushed everything below it. The bubble now has a fixed height (five lines on desktop, three on a phone, longer text is clipped), the title block has a fixed height, and the board's size accounts for the goal row, so levels with goals fit a phone screen too.
- **3.0.4 (2026-11-30):** Tests: a fuzz of every level with each move's steps replayed as the view plays them. Fixed: shuffles that left a match, a continued board with no move, quest stats counted twice after a continue, the result dialog appearing after leaving, a second swap starting mid-animation.
- **3.0.3 (2026-11-30):** After coming back from a pause, tapping a booster could leave the game unresponsive. Any exception in a move (found: a phone's suspended or closed audio context throwing from `createBufferSource`) left the controller's `busy` flag set for good. Audio calls now swallow their own errors, a failing animation step no longer aborts a move, every move is guarded and puts the board right if it fails, and a watchdog frees a move still running after 20 s.
- **3.0.2 (2026-11-30):** A tiny gem stayed on screen after a gem had flown up to its goal: the page-wide effects canvas was only cleared on the next animation frame, and none came once the last effect had landed. It is now wiped when the last effect finishes.
- **3.0.1 (2026-11-30):** On a portrait phone the bottom of the board was cut off: the board now shrinks to the height left under the Jewel strip and HUD, the hint button moves to the top bar and the extra goal row is hidden on score-only levels, so the board and boosters fit without scrolling.
- **3.0.0 (2026-11-30):** 30 levels in five worlds with score, collect, ice and crate goals; line blasters, bombs, prisms and their combos; boosters, shop, Jewel's wish; daily and weekly quests, gift calendar and Daily Run; the mascot, ElevenLabs gem art, backdrops, title art, music, effects and voice; rewritten as a pure sim and a view.
- **2.0.0 (2026-11-29):** Removed Kaplay, rebuilt the board in Canvas 2D, added mobile responsive layout, swipe controls, cascades, special gems, missions, combo feedback, procedural sound, pause, hints, shuffle, and updated metadata.
