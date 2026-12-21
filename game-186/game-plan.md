# A Witch on the Line

**Genre:** thriller text adventure (story)
**Engine:** vanilla JS, Canvas 2D for the picture, DOM for the text; no asset files, no dependencies
**Status:** v1.0.0

From the novel *A Witch on the Line* by Andrew Wooldridge. The game follows the book's eighteen chapters.

---

## Concept

You are Thomas Walker, a widowed history teacher in Millfield, Virginia. You buy an old flip phone at a yard sale. It has no service and no battery to speak of. At 2:17 in the morning it buzzes: *Please help me. They're coming back.* The voice on the line is Willow, a witch held by the Order of the Lantern in a cell under a lighthouse, and answering her puts you on their map.

It should feel like a 1987 disk nobody remembers: one colour, 720 by 348, a speaker that can beep, and a story that gets under your skin anyway. The dread comes from small ordinary things (a car with its engine off, a kettle, a third board that creaks), and the magic is quiet: things asked to be more themselves.

## Core loop

Look, examine, talk, take; find what the scene needs; move on. Some scenes put someone close behind you: **TIME** shows in the top line and each thing you do uses a turn. Getting caught shows what happens to you, then time folds back to the last checkpoint.

## Mechanics

### Commands
`act(G, line)` in [js/sim/game.js](js/sim/game.js) is the whole input. The parser ([lex.js](js/sim/lex.js)) turns a line into verb, two nouns and a direction; synonyms are wide, a bare noun means "examine", a bare exit means "go there", and `. ; then` chain commands. Looking, thinking, talking to the machine and typing nonsense never use a turn. `HINT` nudges, `HINT` again gives the exact words. `TEXT WILLOW` asks her, from the same list.

### Taps
`suggest(G)` offers everything the page's buttons need: exits, things (then what to do with one), acts, answers. The test proves the whole story can be finished with nothing else.

### Enchanting (from chapter 4)
Pick a thing, then one of up to twelve intentions (protection, concealment, warmth, connection, light, access, harmony, passage, cold, force, lightness, time). The right one matches **what the thing is for**, which its `nature` line hints at. Right costs 2 energy or so, wrong costs 1 and fizzles in words that nudge. Energy comes back with `REST` or, once Thomas can feel the thread to Willow, `FOCUS`. People are not for enchanting.

### Clocks and captures
`G.timer` runs down with each spent turn and its chapter's `timers` say what happens at each count. Twelve ways to be caught are tested, each with its way back.

### Score and trust
555 points (the only prefix a phone in a story may have). The hints' own road scores 550; the rest are for curiosity. Trust and a handful of choices (telling the police, the pact, what you say about faith) change lines later and the epilogue, never whether you can finish.

## Content

66 rooms, 130 things, 123 conversation nodes; 271 commands and about 14,400 words on the straight road.

| Ch | Title | What happens |
|---|---|---|
| 1 | The Yard Sale | Sarah's third anniversary, a dead phone, the first text |
| 2 | The Voice | Who is Willow; her name in an old newspaper; the first lesson |
| 3 | The Decision | The house is searched; over the fence and gone |
| 4 | First Steps | West by back roads, a black SUV, the first enchantment, Elijah at the roadside |
| 5 | The Hunter | Voss's voice on the phone; a rest stop goes wrong |
| 6 | Pursuit | A town post office, a pond in the dark, a barn |
| 7 | The Safehouse | A question asked by the air; Iris and Gabriel |
| 8 | The Network | Haven behind the cliff, and the night it is raided |
| 9 | Healing | The safehouse, and a dream of the cell that isn't quite a dream |
| 10 | The Plan | The table, the workshop, what each tool is for |
| 11 | Infiltration | The aquarium after hours, the elevator, the cell, the way out |
| 12 | Face to Face | A rowing boat, a helicopter, and Willow in daylight |
| 13 | The Truth | What the Order did, and to whom |
| 14 | Awakening | Learning to do it on purpose |
| 15 | Escape | A gate, a landscaping van, a very odd flight |
| 16 | Aftermath | Cascade, the chapel, who is still missing |
| 17 | The Signal | Back under the lighthouse for the records |
| 18 | The Next Call | The phone buzzes again |

Each chapter is in [js/sim/story/](js/sim/story/): its rooms, things, conversations, `timers`, and `steps`, the ordered list of `[when, hint, command]` that hints, Willow and the bot all read.

### Where the game leaves the book
- Elijah's early mentions in chapter 4 are moved into the order things happen.
- The phone is found on Sarah's anniversary, the same day as the first text.
- Gabriel stays free after chapter 12 and carries copied files, so chapter 18 doesn't need his escape.
- The second trip under the Lighthouse, which the book steps over, is playable (chapter 17). It is titled "The Signal" because the book uses "The Network" twice.
- Marcus is still missing at the end, with one clue to follow.

## Look

- **Picture** ([js/view/view.js](js/view/view.js)): scenes are drawn in greys in 720 by 272 square units ([scenes.js](js/view/scenes.js), on the small [kit](js/view/kit.js)), then turned into dots with a fixed 4 by 4 Bayer pattern. A dot is a whole number of device pixels, about 1.55 times taller than wide as on the real tube, so the pattern never beats against the screen. Eight redraws a second. A new picture is drawn over the old one from the top down.
- **Faces** ([faces.js](js/view/faces.js)): one head, many settings; whoever spoke last looks out of a frame in the corner, and the phone gets its own.
- **Text**: VT323, typed out, about 460 letters a second. An answer is shown from its first line and the rest waits behind MORE.
- **Colour**: green, amber or paper white. The page mixes everything from one variable.

## Sound

[js/audio.js](js/audio.js): one square wave through a two-inch cone. A new effect cuts off the last. A second quiet voice plays the title tune, a chapter figure and, under a clock, a low tick that closes in.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Command | type, Enter | tap an exit, a thing, an act |
| Answer | 1 to 9, or words | tap the answer |
| Next page, or finish typing out | Space or Enter on an empty line | tap the text or MORE |
| Recall a command | ↑ ↓ | |
| Menu / close | Esc | ≡ |
| How to Play | F1 | menu |

## Saving

`witch-on-the-line.v1` holds `auto` (after every command) and `slot` (from SAVE); `.settings` beside it. Cloud Save copies the first.

## Changelog

- **1.0.0** First release.
