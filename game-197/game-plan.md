# Lucky Tilt

**Genre:** cosy match-3 crossed with 1980s pinball
**Engine:** three.js r165; art painted with fal, announcer voiced with fal (Eleven v4), every other sound made in code
**Status:** v1.0.0

## Concept

A small arcade at the end of a seaside pier, 1986 or so. The power has come back on and ten old pinball machines need fixing. Each machine's playfield is a match-3 board: line up tokens to ring bumpers, knock down targets and feed the animatronic that lives in the machine, then pull the plunger and send a silver ball through the board while you work the flippers. Tilt, the lucky cat from the change booth, watches from every apron.

## Core loop

A machine gives you three balls. Each ball is 11 or 12 swaps. Clear three missions, in order, before the last ball runs out. Clearing tokens charges the plunger; at 100% you can launch a ball, at 200% two. The ball clears every token it touches, and whatever then falls carries on as one combo. When a ball's swaps run out its bonus is counted (100 a token, times bonus X). Clear the last mission and Last Call turns the swaps you have left into specials and sets them all off. Clearing a machine lights the next one.

Out of balls? The machine draws a number, as they did. If it matches the end of your score you get a ball back (the cat leans on it: 35%).

## Rules

| Thing | Rule |
|---|---|
| Match | Three or more in a line. 4 makes a **lane** (row or column), an L or T a **pop bumper** (3x3), 5 a **silverball** (a whole colour) |
| Two specials swapped | lane+lane cross, lane+bumper three lanes each way, bumper+bumper 5x5, silver+special fires that special from every token of the colour, silver+silver the board |
| Fire by hand | Tap a lane or bumper twice; costs a swap |
| Multiplier | (chain step + half the streak) x playfield X. Streak: swaps in a row that chained or used a special |
| Combo | Counts every match, special, toy and ball hit in one go. Calls at 4, 7, 11, 16 and 24: Nice Shot, Super Combo, Jackpot, Super Jackpot, Wizard |
| Playfield X | Up to 6, for a few swaps: letters, skill shots, some kickout awards, Roxy |
| Bonus X | Up to 8, until the ball ends: target banks and letters |
| Toy | Eats one colour. When full, its mode runs once the board is still. Toys, the ball and Last Call never feed a toy or the plunger |
| Nudge | Shuffles the board (or shoves the ball). The third soon after two others is a TILT: three swaps gone, or dead flippers |

Gadgets: **pop bumper** (every third hit clears the eight round it), **drop targets** (a full bank pays, raises bonus X and charges the plunger), **spinner** (turns as tokens fall through it), **kickout hole** (second hit pays a mystery award), **magnet** (four hits charge it, tap it to turn its neighbours one colour), **turntable** (tap to spin four tokens, free, rests two swaps), **currents**, **ice**, **lamps**, **rollover letters**.

## Machines

| # | Machine | Its own thing | Toy, and what it does |
|---|---|---|---|
| 1 | Sunny Side Up | pop bumpers, a spinner | Henrietta the hen lays three pop bumpers |
| 2 | Camp Firefly | two drop-target banks | Bruno the bear fires four lanes |
| 3 | Koi Pond | lamps to light, K-O-I | Gama the frog eats a colour |
| 4 | Starlight Rink | turntables | Roxy the fox: playfield X +2 and a silverball |
| 5 | Snowed Inn | ice that comes back, a kickout | Morris the yeti ploughs two rows |
| 6 | Deep Sea Disco | two currents | Otto the octopus drums on eight tokens |
| 7 | Tea with Ghosts | ghosts that take seats | Miss Vapour clears them and gathers a colour |
| 8 | Moon Mice | tokens fall up, magnets | Captain Crumb launches three free balls |
| 9 | Dragon Drop | eggs to bring down | Cinder burns two rows and a column |
| 10 | Lucky Tilt | some of everything | Tilt grants two wishes |

Stars: one for clearing, two and three at the scores in `js/sim/machines.js`. Stars pay tickets, tickets buy balls (eight of them). Each machine keeps five high scores with initials.

## Controls

| Action | Mouse / touch | Keyboard | Gamepad |
|---|---|---|---|
| Swap | Drag, or tap two neighbours | Arrows, Space, arrow | D-pad, A |
| Magnet / turntable | Tap it | Space on it / T | A |
| Plunger | Hold and let go | Hold X | |
| Flippers | Tap left or right of the screen | ← → , Z / , Space for both | Shoulders |
| Nudge | Button | N | Y |
| Pause, hint | Button | P or Esc, H | Start |

## Look and sound

The table leans away under a fixed camera that fits the whole cabinet into the space the controls leave. On a short landscape phone it looks at the board alone and pulls back to the flippers when the ball is out. Tokens are bevelled plastic with a different outline for each colour, topped with the machine's painted icon. The scoreboard is a real 14-segment table drawn to a canvas (`js/view/seg.js`). The toys are built from primitives and move on stepped "servos" twelve times a second (`dev/toys.html` shows them on a plain background).

Chimes, solenoids and music are two-operator FM; each machine has a tempo, key, groove and lead voice, and the band plays more as the multiplier climbs. The announcer goes through a band-limited 8-bit filter to sound like a speech chip.

## Modules

| Path | What |
|---|---|
| `js/sim/machines.js` | The ten machines as data |
| `js/sim/board.js` | Matches, gravity, blasts, gadgets |
| `js/sim/game.js` | Commands (`act`), missions, toys, balls, `step`, saving |
| `js/sim/ball.js` | Ball and flipper physics at 240 Hz |
| `js/sim/bot.js` | The test player, hints, automatic flippers and the title demo |
| `js/view/view.js` | Plays the sim's events one after another |
| `js/view/{stage,table,tokens,gadgets,toys,fx,seg,kit}.js` | Camera and post, cabinet, tokens, gadgets, animatronics, particles, scoreboard, materials |
| `js/ui/`, `js/audio.js`, `js/main.js`, `js/save.js` | HUD and sheets, sound, input and flow, storage |

## Balance (from the bot, `dev/bal.mjs`)

A careful bot clears every machine in 9 to 24 swaps; one that plays half its moves at random clears nearly all of them, using most of three balls; a random one clears between none and all, depending on whether the machine needs a gadget tapped. First pass, before toys and the ball were stopped from feeding the plunger and each other, a run could go on for ever (one game reached 18 billion).

## Open

- Tuned by a bot and drawn by a software renderer. It needs a person, a GPU and a real phone.
- No keyboard way to aim a nudge.

## Changelog

### v1.0.0 (2026-12-29)
- First release: ten machines, ten animatronics, plunger and flippers, high scores, ball shelf, cloud save.
