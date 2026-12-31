# Parlor of Curios: Appraisal Night

**Genre:** Tactile narrative deduction and shopkeeping
**Engine:** none. One `index.html`: HTML, CSS, inline SVG, Web Audio, and the patrons' portraits embedded as WebP
**Status:** v1.0.0

## Concept

October 1889, rain, one lamp in the window. You keep a curio shop for three nights. Four patrons call each night, each with one object. You turn it over, light it, strike it and brush it, check it against the ledger, and stamp a verdict. Under the twelve small stories runs one larger one: who is the Heron, and what happened to the evenings at Harrowmere?

It was asked for as a single file, so it does not use the repo's `js/sim` and `js/view` folders. The same split is kept inside the script: `GameState` holds the rules and draws nothing, `Renderer` draws and decides nothing.

## One patron

1. They speak, and you may ask **two of three** questions. Mood runs from -2 to 2, and the portrait is cross, calm or warm to match. At +1 or more, prices fall 10% and fees rise by 2; at -1 or less, the reverse.
2. Four tools on ringed places, in three views.
   - **Loupe**: a lens that magnifies the drawing 2.1 times and shows a layer of engraving you cannot see otherwise.
   - **Candle**: darkens the desk and shows a hidden layer inside a cone of light.
   - **Tuning fork**: a different sound for glass, silver, brass, porcelain, wood, bone, lead and hollow.
   - **Brush**: rubs a grid of grime away. A grimy place gives the loupe nothing until it is clean.
3. Five pieces stay shut until the right place has been tried with the right tool. A brass catch then appears.
4. The verdict: condition, value and action. Your estimate sets the price you pay.

Every clue is worth 1 insight. Intuition costs 3 and points out a missed clue.

## The twelve

| Night | Curio | Patron | Truth | Value | Best | Also fine |
|---|---|---|---|---|---|---|
| 1 | Amberina Fairy Lamp | Mrs Odette Marlow | Authentic | High | Purchase | Restore |
| 1 | Clockwork Apiary Box | Dr Percival Thorne | Authentic | High | Purchase | Restore |
| 1 | Celtic Tree Pendant | Mr Fergus Quill | Forgery | Low | Report | |
| 1 | Porcelain Moon-Cat | Miss Nell Harrow | Authentic | Medium | Purchase | Restore |
| 2 | Surveyor's Theodolite | Captain Josiah Bram | Altered | Medium | Restore | Purchase |
| 2 | Brass Astrolabe | Professor Lucian Ambrose | Forgery | Low | Report | |
| 2 | Mourning Locket | Miss Adeline Frost | Authentic | Low | Restore | |
| 2 | Nightingale Box | Madame Zélie Corvane | Altered | Medium | Report | |
| 3 | Carved Reliquary | "Brother Anselm" | Authentic, stolen | High | Report | |
| 3 | Weathered Talisman | Tamsin Vale | Authentic | Medium | Restore | |
| 3 | Enamelled Watch | Mr H. Smith | Forgery | Low | Report | |
| 3 | The Vesper | Mr Silas Heron | Authentic, stolen | High | Report | |

## The story underneath

Silas Heron mended things at Harrowmere. In October 1869 his wife Elspeth was dying, and he turned the Vesper at dusk to have the evening again, two hundred times. The evenings were taken from Lady Harrowmere, who has lost every evening since. He took the glass and ran, and has been losing his own evenings too. He sells forgeries marked with a heron because he wants to be caught. Nell Harrow is Lady Harrowmere's daughter. Adeline Frost is Elspeth's niece.

There are 15 threads of this to find, nine from clues and six from questions (at most 13 in one run, since only two questions can be asked). The endings:

| Ending | When |
|---|---|
| The Evening Returned | Vesper reported, 8 or more threads |
| The Case Is Closed | Vesper reported, fewer |
| The Keeper's Evenings | Vesper bought |
| One More Turn | Vesper given back to Heron |

## Money and reputation

Start with 120 coins. You pay 10, 26 or 48 by your estimate; fees are 6, 12 or 20 by the true value, plus 5 for a polished piece; a rightly refused piece brings 8. All three purchases on the first night come to 122 at full price, so buying everything takes some kindness. Reputation runs from 1 to 5 stars and starts at 2.5.

Six scripted ways to play (`dev/browsertest.mjs`): perfect play ends at 5 stars with 107 coins, buying everything at 1 star with 30, and the till never goes below zero.

## Inside index.html

| Section | Job |
|---|---|
| `AudioEngine` | All sound, made on the first press of Enter the Parlor |
| Drawing kit | Shared gradients, grime patterns, shape helpers |
| `CURIOS_DATA`, `MARKS`, `MATERIALS`, `NOTICES` | Every curio, patron, clue and ledger entry, as data |
| `GameState` | Rules |
| `#patron-art` | The twelve portraits, three moods each, painted with fal ([dev/art](dev/art/README.md)) |
| `Storage` | `parlor_of_curios_v1`, saved after every change |
| `Renderer` | Desk layers, portraits, ledger, sheets |
| `Parlor` | Input and the order of the evening |

A desk view is a stack: `art`, then `dust` under a mask of wiped cells, with `fine` only inside the lens and `glow` only inside the candle's cone. The lens redraws the same layers with `<use>`, so what it shows is always what is there.

## Open

- Nobody has played it start to finish by hand, or listened to it on speakers.
- Balance was checked by script, not by people.

## Changelog

### v1.0.0 (2026-12-31)
- First release.
