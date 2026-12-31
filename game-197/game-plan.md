# Lucky Tilt

**Genre:** cosy match-3 crossed with 1980s pinball
**Engine:** three.js r165; art painted with fal, announcer voiced with fal (Eleven v4), toy voices and three ball sounds from fal (Eleven sound effects v3), every other sound made in code
**Status:** v1.1.0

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
| Specials attract | Drag a special at another one two cells off and it jumps the gap; pairs in reach glow. Chains of three, target banks and kickouts leave a new special beside one already there |
| Hurry-up | Every mission carries a bonus that starts to fall after three swaps |
| Fire by hand | Tap a lane or bumper twice; costs a swap |
| Multiplier | (chain step + half the streak) x playfield X. Streak: swaps in a row that chained or used a special |
| Combo | Counts every match, special and toy in one go (a special made is worth two more). One call, the biggest earned: 7 Nice Shot, 14 Super Combo, 22 Jackpot, 32 Super Jackpot, 46 Wizard |
| Playfield X | Up to 6, for a few swaps: letters, skill shots, some kickout awards, Roxy |
| Bonus X | Up to 8, until the ball ends: target banks and letters |
| Toy | Eats one colour. When full, its mode runs once the board is still. Toys, the ball and Last Call never feed a toy or the plunger |
| Nudge | Shuffles the board (or shoves the ball). The third soon after two others is a TILT: three swaps gone, or dead flippers |

Gadgets: **pop bumper** (every third hit clears the eight round it), **drop targets** (a full bank pays, raises bonus X and charges the plunger), **spinner** (turns as tokens fall through it), **kickout hole** (second hit pays a mystery award), **magnet** (four hits charge it, tap it to turn its neighbours one colour), **turntable** (tap to spin four tokens, free, rests two swaps), **currents**, **ice**, **lamps**, **rollover letters**.

## The ball run

The ball rides up the lane and over the arch, and drops where the plunger's strength puts it. It ploughs through tokens and slows a little on each. Below the board are two **slingshots**, two **ramps** and two flippers.

- **Lit shot.** One of left ramp, right ramp and toy flashes, and the scoreboard says which. Making it lights another. Two of the three are lit at a time. Shots made within five seconds of each other are worth up to four times as much. Shots 3, 6 and 9 are Jackpot, Super Jackpot and Wizard, and the count carries on to the next ball run of that ball.
- **Refills.** A lit shot drops the columns and fills the board while the ball is out. What lines up goes off under the ball and counts in the run, but feeds neither toy nor plunger.
- **Back to the flipper.** Every other ramp shot comes straight down the side to a flipper, so shots can follow one another. The ball can't rattle on a toy: over it there is only a narrow head, and one hit counts at a time (`dev/simtest.mjs` tries every pull).
- **Encore.** Finish the last mission with balls or swaps to spare and the game asks: last call now, or play on for score with every shot lit. An encore can't be lost.
- **Errands.** While the ball is out, the run card, the scoreboard and a teal light on the table show what the ball can do for the mission (`errand()` in `js/sim/ball.js`).
- **Slow machines and slow lines.** `Stage.tune` steps down shadows, edges and bloom before pixels, and undoes steps that didn't help. `View.set` waits six seconds at most for art; the pictures follow when they come.
- **Balls have traits** (`TRAIT` in `js/config.js`): small ones, and none in the daily machine, so its scores compare.
- **The lean.** On a phone `view.lean` brings the camera in while every ball is below the board. `field` checks the flippers stay whole.
- **The pull shows in three places.** `pullLight()` lights the marked lane and the one the ball would reach now, draws the path, and gives the scoreboard its gauge (`board.power`); the button's spring follows `--p`.
- **Wide screens don't chase the ball.** A run shows the whole table from the scoreboard to the flippers, so nothing is cut and nothing is shown twice. The small scoreboard is for short screens and close-ups.
- **The coach** (`guide()`): early warning from `incoming()`, a closing ring, and a near-stop at the first two good flips. Each message stays at least 0.6 s.
- **The small scoreboard has its own place** on wide screens, low on the right. Nothing may move to make room for it or lie over it (`field` checks both).
- **Cards and plates.** `tint()` sets `--m1`, `--m2` and `--m3` from the machine's `TRIM`; missions are cream instruction cards, the other panels apron plates.
- **The phone's panel stands still.** Mission left, appetite right, and the appetite's place becomes Showtime. Tips cover the mission, never the board (`field` in `browsertest` measures it).
- **Shared corners.** On a phone the flipper pads sit where Nudge and the plunger are between balls. A corner tap within a second of the drain, or in the same burst of tapping, counts as more flipping and does nothing. During a run Nudge acts on finger-down, because a second finger makes no click.
- **Nothing holds a ball up.** Once the launch has been shown, `view.live` is true until the drain, and no event may make the queue wait. `browsertest` (`runs`) counts frozen frames.
- **Kind refills.** `kind()` in `js/sim/board.js`: while a chain runs (its first four steps), a falling token may take a colour that lines up. Each machine has its own `luck`. About a third of swaps now stop after one match, and one in six reaches a chain of four.
- **Length.** Missions are tuned on the median number of swaps a careful bot needs (`TURNS` in `dev/bal.mjs`, checked by `simtest`), not only on how often it wins.
- **What a run may give back.** Banks and kickouts charge the plunger 6 and 10 during a run, 30 and 50 otherwise. The ball can take a magnet to three of four; the last turn needs a match, and a fired magnet rests three swaps.
- **Landmarks.** Each table has a standee under the arch (`art/marks`, cut by `dev/art/marks.py`) that jumps and flares with hits. Every match sends a pulse down the rail and makes its neighbours hop, more with each step of a chain.
- **The cat's coin.** After two losses in a row on a machine, the next game there has two more swaps a ball, until it is won.
- **What aiming pays.** Averages for one ball (`flips(G, 0, true)` in `js/sim/bot.js` aims): timing beats mashing everywhere, and swinging the flipper with no ball on it costs the clean streak.
- **Your cue.** A full toy waits. Tap it (or press T), then point: the cells it will touch light up, and it goes when you let go. Say the colour Gama eats, the rows Morris ploughs, the column Cinder burns. It costs no swap, and an unused one goes off by itself before a ball is lost.
- **Own specials.** On five machines the L or T special is something else: a firefly jar, a record, a snowball, a potion, a rocket (`SIG` in `js/sim/board.js`).
- **Board and ball.** `live` in `js/sim/machines.js` sets what ball runs pay, so that the board earns about 40 to 50% of a good score everywhere.
- **Finales.** Each machine's last mission asks for something only it has: the toaster, the orbit, the pond, a chain of four, the ploughed road, the drum solo, the teacups, the crater, the bridge, jackpots.
- **Pay.** Each machine has a pay rate (`pay` in `js/sim/machines.js`), so three stars climb evenly from 40 million to 225 million.
- **Aim help** eases off from the fourth machine on, and most in wizard mode (`help` in `js/sim/ball.js`).
- **Power shot.** With the toy lit, a clean flip headed for it carves straight up the table through everything. Any other clean flip keeps its speed through up to nine tokens. `dev/simtest.mjs` checks that every shot the scoreboard asks for can be made.
- **Wizard time.** The Wizard lights every shot for fifteen seconds, doubled if you don't repeat the last one. After that each jackpot lamp takes two shots, then three.
- **Records.** B sides, wizard mode and the daily machine each keep their own best score and names; only the A and B sides give stars.
- **Target.** One token up the board is ringed for the first seven seconds; steer into it and it counts as a lit shot. On four machines the ramps cross over.
- **Loaded ball.** The best combo since the last launch sets what the run's points are multiplied by: X1, and one more for each call it earned (7, 14, 22, 32, 46). The board loads the ball, so the two halves feed each other.
- **Aim.** Where the ball sits on the flipper sets where it goes: near the pivot up its own side, at the tip right across. Flips that hit nothing heat the coil, and a hot coil is weak and lifts less, so timing beats mashing.
- **Below the board** every machine differs: a pop bumper (Sunny Side Up), an orbit up the outside lanes (Camp Firefly), a side hole (Koi Pond), a third flipper (Starlight Rink), a post that lasts five saves (Snowed Inn), a caged ball (Deep Sea Disco), a post that comes and goes (Tea with Ghosts), a crater that throws the ball back (Moon Mice), one wide drawbridge ramp (Dragon Drop) and a wishing well (Lucky Tilt).
- **Clean flips.** A flip that meets the ball with a cool coil doubles the next lit shot. Nudges go left or right; three warnings, then tilt.
- **While it is up top** a press turns the rollover lamps and leans the ball that way.
- **Never still.** Plastics that touch the top row are raised and the ball runs under them; those in the bottom corners slope to the middle; a ball that stays in one spot for 1.4 s is thrown off it. `dev/simtest.mjs` checks both on all twenty boards.
- **Lanes.** Rolling over all seven top lanes raises playfield X.
- **Ball save** for the first seconds, shown by the lamp between the flippers. Nothing cuts a run short: from 18 s the flippers get shorter ("Last shot").
- **Its own trick** on each machine: hit Henrietta twice for a second ball, a fireball off Bruno, Gama swallows it and spits it out, a mirrorball to hit, a ball that grows through snow, drums, a teapot that leads to another cup, low gravity, eggs knocked down a row, a wish.

Saving in the middle of a run gives the launch back.

## Machines

Each board has its own outline: solid plastics (`#`) and open pieces of playfield (`~`) in `js/sim/machines.js`.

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

Stars: one for clearing, two and three at the scores in `js/sim/machines.js`. Stars, three **feats** a machine and the **daily machine** (the same board and twist for everybody, by UTC date) pay tickets. The prize counter sells one-use extras (a loaded ball, a full plunger, three swaps), balls, flipper colours, a topper for the backbox and things to stand in the arcade. Two stars open a machine's **B side**, a second board with other missions, its own stars and high scores (`SIDES` in `js/sim/machines.js`), so there are twenty boards. Three stars open its **wizard mode**. Each machine keeps five high scores with initials.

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

The table leans away under a fixed camera that fits the whole cabinet into the space the controls leave. On a short landscape phone it looks at the board alone and pulls back to the flippers when the ball is out. Tokens are bevelled plastic with a different outline for each colour, topped with the machine's painted icon. The scoreboard is a real 14-segment table drawn to a canvas (`js/view/seg.js`). The toys were painted, turned into meshes and cut out by fal; the game projects the painting onto the mesh from the front, lined up by optical flow, and bends neck and shoulders in the vertex shader (`js/view/toys.js`), so ten of them weigh 1.3 MB. They blink, talk and wag from the same shader (`FACE` and `TAIL`). In a show the house lights dip, the camera leans in, and the toy winds up, does the job itself and bows.

Chimes, solenoids and music are two-operator FM; each machine has a written eight-bar tune and bridge, with a chord for every bar chosen to fit it (`harmony` in `js/audio.js`; `dev/simtest.mjs` checks the clashes), a tempo, key, groove and lead voice, and the band plays more as the multiplier climbs. The announcer goes through a band-limited 8-bit filter to sound like a speech chip.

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

A careful bot clears every machine. One that plays half its moves at random wins between about two thirds and all of its games, and 54 to 100% on the B sides (24 seeds). A bot that aims its flips makes about twice what one that mashes both does. Ball runs make about 55% of the points. First pass, before toys and the ball were stopped from feeding the plunger and each other, a run could go on for ever (one game reached 18 billion).

## Open

- Tuned by a bot and drawn by a software renderer. It needs a person, a GPU and a real phone.

## Changelog

### v1.1.0 (2026-12-29)
Made by running a critic over v1.0.0 and doing everything on its list.
- Henrietta hops about laying her bumpers, Otto's arms reach for the tokens, Roxy skates a lap. Super jackpots bring each machine's own weather. The backglass hangs beside the table on wide screens. Recorded flipper, bumper, target, knocker and drain sounds. Three swaps from the end the machine's heart beats.
- Each call takes over something bigger, from the lamps to the whole machine; the scoreboard has shows of its own. The first ball is coached at half speed. The match is drawn on the real scoreboard.
- Lit shots refill the board mid-run, so it cascades under the ball. A Silver Storm sets off every gadget and loads the ball to X6. Losing scores can make the high-score table.
- Ten painted rooms, second and third takes of the calls, two spoken lines for each toy, vibration, and a picture-quality setting.
- On a wide screen the camera follows the ball. Nine inserts count the lit shots to the jackpots. Each machine colours the room and brings something to stand in it. A fixed machine lights up in front of you.
- Ten B sides, a hurry-up bonus on every mission, and a different lower playfield on every machine.
- Clear plastics with their own art fill the gaps in the boards. The camera sits closer while you swap, and the first show on each machine starts with a close-up.
- Combos load the next ball, aimed flips beat mashing, and two shots are lit at a time.
- The arcade is a row of cabinets to walk along (or a grid). Three eras of sound effects, a voice for each machine's bumpers, and a title tune.
- The ball run is a pinball game: launch lane and arch, slingshots, ramps, lit shots and jackpots, ball save, tiring flippers in place of a cut-off, and a trick for each machine.
- Ten new sculpted animatronics that act out their modes; a feed meter of lamps round each.
- Boards of ten different shapes, a falling win curve, fewer and rarer callouts.
- Wizard modes, a daily machine, feats, and a prize counter with flippers, toppers and arcade props.
- Written tunes, toy voices, a rolling ball you can hear, multiball music.
- Wide backglass art, painted goal icons, shards of the tokens' own art, gold coins, callouts that keep off the ball, results beside the machine.
- A swipe made while tokens fall is kept and played. A save in mid-run gives the launch back. Saved games from v1.0.0 in progress are dropped (scores, stars and tickets stay).

### v1.0.0 (2026-12-29)
- First release: ten machines, ten animatronics, plunger and flippers, high scores, ball shelf, cloud save.
