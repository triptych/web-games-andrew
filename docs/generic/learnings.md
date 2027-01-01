# Web Games Development Learnings

This document captures reusable, repo-tested learnings from the full collection. Early-game notes remain as historical context; later sections record patterns and corrections from subsequent games, including the current 057–124 sim/view era.

## Table of Contents
- [Start here: how a game is built (the sim-first method, for any LLM)](#start-here-how-a-game-is-built-in-this-repo-the-sim-first-method-for-any-llm)
- [Evolution Overview](#evolution-overview)
- [Technical Architecture](#technical-architecture)
- [Framework & Libraries](#framework--libraries)
- [Audio System](#audio-system)
- [Common Bugs & Fixes](#common-bugs--fixes)
- [Performance Optimizations](#performance-optimizations)
- [UI/UX Patterns](#uiux-patterns)
- [Code Organization](#code-organization)
- [Testing & Debugging](#testing--debugging)
- [Game-Specific Insights](#game-specific-insights)
- [Games 057–076: the shared template, and what broke after release](#games-057076-the-shared-template-and-what-broke-after-release)

---

## Start here: how a game is built in this repo (the sim-first method, for any LLM)

*Written 2026-11-08 from games 040–124. Every technique below is already in use in a game here; the links point at a working copy. Nothing in this section needs a particular model: it needs a shell, `node`, Chromium with Playwright, and the discipline to run the checks.*

Most games in this repo were built by a single large model working through the whole job. The method they converged on is not about being clever; it is about **making every claim about the game checkable by a command**, so that a smaller model, or a model with a short context, can always answer "is this right yet?" by running something instead of judging. If you are an LLM about to build or change a game, read this section, then the Step 5 checklist in [scaffold-game.md](../../.claude/commands/scaffold-game.md), then copy the closest game.

### The idea in seven sentences

1. The game's **rules are a pure function**: `step(G, input, dt)` (real time) or `act(G, command)` (turn-based) changes plain data `G` and pushes `G.events`. No DOM, no renderer, no `Math.random`, no clock.
2. Because it is pure, **Node can play it**: a **bot** feeds it the same input a player would, and a whole game runs in seconds.
3. The bot is used three ways: it **proves the game can be finished**, it **balances the numbers** (by printing a table), and it **finds the bugs** nobody would think to look for.
4. Anything **generated** (levels, worlds, puzzles, laws) is **proved** by code over many seeds, using the same rules the game uses, and a bad seed is rejected at generation time.
5. The **view only reads** `G` and answers events; it can be rebuilt, restyled or swapped (three.js ↔ Canvas 2D) without touching a rule.
6. A **browser test** drives the real page with real keys and real touches, waits on state (never on the clock), and fails on any console error. Then someone **looks at the screenshots**.
7. Each thing that goes wrong after release becomes **a symptom, a cause and a test that fails without the fix**, written down here.

### game-201 Twilight Midway

[Twilight Midway](../../game-201/) is an auto-battler and a carnival tycoon on one pure sim, with about sixty paintings.

- **One picture per character, all the poses in it.** "The SAME girl in 6 poses, 3 columns x 2 rows" kept face, hair and costume the same across idle, walk, wind-up, strike, skill and cheer, seven times out of seven. Paint the profile portrait afterwards with `nano-banana-2/edit` from that sheet, and the card matches the figure on the field.
- **Count the figures; don't trust the grid.** Asked for 3 + 3 poses the model drew 4 + 3 or 4 + 4 for three of the girls, and three rows of monsters for two. [export.py](../../game-201/dev/art/export.py) finds the biggest blobs, sorts them into the rows you tell it, and joins loose bits (coins, confetti, a floating orb) to the nearest figure.
- **Anchor every pose at the feet.** Trimmed poses have different widths, so a character drawn by its box slides about as she attacks. The atlas stores where the feet stand, and one scale per sheet.
- **Unmix the key, only where it touches background.** `alpha = 1 - greenness` keeps glows and hair edges soft. Do it only in regions connected to pure key colour, or a green slime inside a blue king turns into a hole.
- **Ask another provider for a transparent sheet.** fal's filter twice declined three candy monsters. ElevenLabs' `gpt-image-2.5-sunburst` painted them, and returned real transparency although the prompt asked for flat green. Check the corner's alpha before keying.
- **Keep a painting with a moon in it from tiling.** Mirrored copies hide the seam in a meadow, but the night had two moons. The midway slides one painting across its whole width instead.
- **Additive light sums to white.** Four Encores, hit flashes and sparks at once erased the boss. Draw glows with `screen`, allow two at a time, and give hit flashes a cooldown. Each looked fine alone; only a boss fight at full tilt showed it.
- **Measure what a button is worth.** A full bar waited 2.4 s for a tap before firing by itself, which cost an idle player a third of all skills: tapping won every campaign and not tapping won none. 1.6 s made it a bonus. [simtest.mjs](../../game-201/dev/simtest.mjs) plays four styles, and [balance.mjs](../../game-201/dev/balance.mjs) finds the level every squad of four needs.
- **Follow a purse to the end.** Every girl had three stars by day 5 and the bot died rich. A sink that scales (rehearsals), and a price that rises within one night, fixed both.
- **`innerHTML` drops the keyboard's place.** Sheets that redraw after each purchase now find the same button again by its `data-` command and focus it.
- **To punish mashing, make the resource scarce.** Combos, boss windows and a guard did nothing while bars refilled every six seconds: a bot that tapped at once got every combo by accident. Halving the refill and raising the power is what made timing matter. Measure it with two bots at the same level, one careless and one careful.
- **Play past the end.** Tests stopped at the Gala, so nobody saw that the "endless" road was a wall eight stages later. Let the bot go on for as many days again.
- **A backdrop mirrored to tile looks like a face.** Walk across the painting once per battle instead (scale the scroll to its width), and flip it on every other stage.
- **Cut the film before animating it.** [cut.py](../../game-201/dev/trailer/cut.py) moves slowly over a painting until its clip exists, so timing, voice and music were settled for the price of the stills. Then hold a clip's first frame to put its big moment on the beat.

### game-200 Parlor of Curios

[Parlor of Curios](../../game-200/) is a hidden-clue game in one HTML file, with SVG curios and painted patrons.

- **A real magnifying glass is one `<use>` away.** Keep the drawing in a group with an id. The lens is a clipped group holding `<use href="#lay-base">`, scaled and shifted against the pointer. Add a layer that only the lens references and it shows engraving nobody can see without it. The candle works the same way with a mask.
- **Give a single-file game its own scope.** A top-level `const Storage` in a plain `<script>` hides the browser's `Storage` from every other script and module on the page. Here it made Cloud Save's `restore()` throw after writing half its work, with no error on the game's side. Wrap the script in a function. `ONLY=game-NNN node dev/cloudtest.mjs` caught it, once it was taught to find single-file games that import `cloud-ui.js`.
- **Paint a character's moods in one picture.** Three panels side by side, "the SAME person, same clothes, same pose", gave twelve patrons three matching faces each on the first take, for a third of the price. The model draws white gutters even when told not to, so [export.py](../../game-200/dev/art/export.py) finds the panels by their gutters instead of cutting at thirds.
- **Store what was brushed as grid cells, not strokes.** Each wiped 20-unit cell is one soft black circle in the mask. Saving, reloading, "is this mark clean yet?" and "is it all polished?" are then the same small set of numbers.
- **`a11y.js` owns `aria-selected` in a tab list.** It sets it, and the tab order, from a class called `on`, `active` or `selected`. Tabs that set only `aria-selected` lose their state, and the keyboard skips the whole list. Toggle the class too.
- **Tab as a game key needs a way out.** Here Tab turns the piece only while the desk has focus, and Escape hands focus to the next panel. The browser test walks the whole page by keyboard to prove nothing is trapped.
- **Playwright waits for ever on `aria-disabled` buttons.** If a button stays pressable so it can say what is missing, click it with `{ force: true }`.
- **Lay out the unwritten part of a typewriter line** in an invisible span. The box has its final height from the first letter, so nothing below it moves.

### game-199 Strikebreak

[Strikebreak](../../game-199/) is a physics bowling game: rigid bodies on the sim/view split, with a one-file prototype to rebuild.

- **Measure whether a control matters.** The power meter looked right, felt right and changed nothing: 40 throws broke 7.83 bricks on average at every power, because the shove's fixed reach stopped short of the next column. [simtest.mjs](../../game-199/dev/simtest.mjs) now demands that weak < medium < full.
- **Build the rigid-body world afresh for each throw.** A physics engine's hidden state (sleep timers, contacts) can't be saved. [game.js](../../game-199/js/sim/game.js) `wake` rebuilds it from the brick list, so save and load are exact and nothing runs between throws.
- **Draw the aim with the integrator that moves the ball.** Rolling up the lane is a small sum of its own ([lane.js](../../game-199/js/sim/lane.js)), and the engine takes over at the bricks. The player points at a spot and the angle is solved for the hook, which suits a finger better than an angle slider.
- **Wake everything at the first knock.** Sleeping bricks stay up in the air when their neighbour is removed.
- **Prove that hand-made walls stand.** Jolt each one awake and count the bricks. Then check each floor brick can be hit: three walls had one hidden behind a pillar.
- **Frame the scene in the space the controls leave.** [view.js](../../game-199/js/view/view.js) `aimCamera` fits the lane to a free rectangle and moves the optical centre there with `setViewOffset`, so one camera serves portrait, landscape and desktop.
- **A trailer from stills, clips and real play.** Paint one still per shot with the character sheet as reference, animate each still, and cut in captured play so it stays honest ([how](../../game-199/dev/trailer/README.md)). Find the music's hit in its loudness curve and cut to that.
- **Film a slow renderer frame by frame.** Stop the game's loop, step the sim by 1/24 s and save the canvas: SwiftShader gives smooth film at any speed ([capture.mjs](../../game-199/dev/trailer/capture.mjs)).
- **Draw captions yourself on phones.** A 16:9 film on an upright phone is 200 px tall, and its built-in captions are unreadable. Keep the track `hidden` and show its cues under the picture.
- **A sheet's cells take their shape from the sheet.** 4 × 3 cells on a 16:9 picture are each 4:3, so a brick face needs no stretching.

### game-198 A dating sim that can be proved

[Night School for Magic](../../game-198/) is a DOM visual novel with four canvas mini-games on the sim/view split. It reuses game-133's scene runner and game-170's portrait method.

- **Write scenes as plain text and compile them.** `? answer >> mari+4` followed by `> reply` lines ([script.js](../../game-198/js/sim/data/script.js)) becomes the runner's choices, labels and gotos. Seventy scenes were written without one hand-made label, and the duplicate-label loop of game-133 can't happen.
- **Lint the story against the art and the sound.** The sim test checks that every speaker has the look a line asks for, every backdrop and picture exists at each width, and every tune and effect has a recipe in `audio.js`. It also checks that each lecture really says the answer the exam wants. A renamed file or a rewritten lecture fails in Node in under a second.
- **A bot that idles is a balance test.** The first numbers let a player who rested every evening pass. "Resting does not pass first time" is now an assertion, next to one bot per route that proves each ending can be reached.
- **Record voices in takes, then prove the cuts.** Twenty lines a generation keep one delivery. Cutting at the longest pauses fails where an actor pauses for effect; [process.py](../../game-198/dev/audio/process.py) picks the cuts by pause length and by how long each line should take. A forced aligner (pocketsphinx, offline) then agreed with all but 3 of 301 cuts, and those three were in real pauses.
- **Name a clip after its words.** With a [hash of speaker and text](../../game-198/js/voice-key.js), an edited line goes quiet instead of saying the old words, and the sim test names it.
- **`python3 -m http.server` cannot seek.** It ignores Range requests, so setting `currentTime` on an `<audio>` jumps back to 0. Test a music loop by raising `playbackRate`.
- **Judge a rhythm press when it was made.** Input handlers call `catchUp()` in [main.js](../../game-198/js/main.js), which steps the simulation to `performance.now()` before the press is applied. Otherwise every hit is judged up to a frame late.
- **Image models read layout words as interface.** "The lower third simple and uncluttered" with "visual novel" in the prompt painted a pale dialogue box, or whole menu buttons, into four of twelve backdrops. An edit ("remove the pale rectangle and paint the floor underneath") fixed each one. Better: describe an empty floor.
- **One good portrait is the style guide.** Four portraits from one style prompt came back in two styles. Repainting the odd ones with `nano-banana-2/edit`, the best portrait attached and "use this picture ONLY as the art style reference … a completely DIFFERENT woman", made the cast match.
- **An `<img>` with alt text and no `src` yet shows its alt text.** Portraits that wait for their picture to load flashed the character's name on the stage. Hide `img:not([src])`. Only the screenshot showed it.
- **Loading a save at a choice needs the line before it.** The dialogue box keeps the last line on screen above the answers, and after a reload there was no last line. The stage looks it up in the script.
- **A test's fast-forward must not replay old events.** The debug hook that lets the bot play ahead drops everything it queued, then sets up whatever is running now, or the view starts a mini-game that ended weeks ago.

### game-197 A match-3 with a real ball in it

[Lucky Tilt](../../game-197/) resolves a swap at once and plays the events as a queue, but its ball runs in real time.

- **Two clocks, one event queue.** `act()` resolves a whole turn; `step()` only runs in the `ball` phase. A turn can end by launching a free ball, so the sim is already in the `ball` phase while the view is still showing the cascade. Step the ball only when the queue is empty, or it plays unseen.
- **Send the counters with the event.** Each event carries a snapshot of score, charge and goals, so the scoreboard follows the show instead of giving away the end of it.
- **Name the things that may not feed the engine.** Specials, toys, the ball and the plunger all fed each other, and one bot game scored 18 billion. Only what the player sets off (`played` in [board.js](../../game-197/js/sim/board.js)) charges anything. The balance table showed it on its first run.
- **Loading counts as busy.** Between Start and the first deal the pictures were loading and `view.busy` was false, so a quick swipe was swallowed.
- **`Date.now() >> 8` can be negative.** Bit operators work on 32 signed bits. It indexed an array with a negative number and the title crashed, but only after a machine had been cleared. The reload step at the end of the browser test found it.
- **To photograph an effect, own the clock.** SwiftShader draws a couple of frames a second. `halt()` and `tick(seconds)` in the debug hooks advance 60 steps a second with rendering muted and draw only the last.
- **A chrome ball needs a sky.** Reflecting a dark room it looks black. Put a gradient (pale top, dark horizon, warm floor) in the environment scene.
- **Project the painting, don't bake it.** A mesh made from a picture came with a blotchy texture at 9,000 vertices. Dropping it and mapping the original picture straight onto the front, with its edge colours spread outwards, looks far better. The two don't agree on where the eyes are, though: run an optical flow from a front view of the baked mesh to the painting and shift the UVs by it, and let painted colours spread along the mesh where the front can't see. About 150 KB a figure ([toys.py](../../game-197/dev/art/toys.py)). Joints are a vertex shader: a neck height and a shoulder line are enough to nod, turn and wave.
- **Never cut a ball run off.** A time limit feels like a fault. Shortening the flippers after a while ends runs just as surely and feels like pressure.
- **Measure where a ball spends its time.** Averages looked fine while one board held the ball on a ledge for seven seconds. A histogram of ball positions and the longest rest in one place found five such ledges in a minute; now it is a test.
- **Check generated harmony against the tune.** A fixed third on every chord clashed with the melody on most songs and nobody could hear it here. Twenty lines that count semitone clashes found it, and the same score now picks the chords.
- **A transparent mesh that fades still writes depth.** Rails at 10% opacity cut slashes through every token icon behind them. `depthWrite: false`.
- **Buttons that swap places need a quiet moment.** When play controls and menu controls share a corner, thumbs still mashing the first will press the second. Ignore the corner until that burst of tapping stops; a fixed delay is too short for some and too long for others.
- **Clamp the frame time at both ends.** `Math.min(MAX, now - last)` lets a stale frame timestamp through as a negative step, and every countdown grows.
- **A second finger makes no click.** Controls used while another is held must act on `pointerdown`.
- **Test with a fresh profile.** Every check ran with the lessons marked as seen, so a tip that blinked several times a second on the first ball was only ever seen by new players. Run the stillness checks once with nothing taught.
- **Entry animations belong to opening, not to rendering.** A sheet that rebuilds its HTML on every tap replays its delayed fade-ins, so the control just pressed vanishes. Change the one node, or add the animation class only when the sheet opens.
- **A catch that only warns hides bugs from the tests.** Log it as an error, so "no console errors" fails.
- **Tests that count what is left can be beaten by a reward.** `swaps < before` failed when the swap finished a mission and earned two back. Count the event, not the balance.
- **`classList.toggle(name, undefined)` flips the class.** A condition like `a && b.ready && c` can be `undefined`, and in a frame loop the class then changes every frame. Write `!!(...)`.
- **Adaptive resolution must check that it helped.** A 30 fps screen looks like a slow machine. Step down once, measure, and go back if the frame time didn't change. Ignore frames while loading.
- **Don't fetch every sound on the first click.** That click usually starts the game, and its pictures wait behind them. Use a small queue with low priority, and put a time limit on any wait for art.
- **A hit test doesn't prove a control is visible.** With `pointer-events: none` on a panel, `elementFromPoint` finds the button underneath it while the player sees only the panel. Check the colour of the pixels in a screenshot as well.
- **Tests must press the button the player sees.** The flipper pads were drawn over a panel that swallowed every touch. The phone test tapped the table beside them, which worked, and checked only that nothing was painted on top. Send a real touch to the middle of each visible control and check what it did.
- **An event queue that waits must never gate the physics.** Pictures were shown one at a time, and the ball only moved while that queue was empty, so every bank, hole or word froze it for up to a second. Twelve reviews missed it because stills look fine. Count frames in which the simulation's own clock stood still.
- **Balance on how long a game takes, not only on how often it is won.** Every machine was won 100% of the time by a careful bot, and one of the last ended in seven swaps: a free gadget fed a free ball run that charged the gadget. Median turns, and what a run gives back, showed it at once.
- **A cascade that always fizzles is a refill problem.** Letting a falling token sometimes take a colour that lines up, only while a chain is running, halved the swaps that end after one match.
- **Tests that write a goal's number go stale.** Read it from the rules.
- **If a generated face looks wrong, change the painting, not the shader.** Four of ten toys kept smeared faces through three rounds of clever projection. Repainting them as smooth, solid vinyl with wide-set eyes, and re-sculpting from that, fixed them in one go.
- **Let the player start the show.** The toys did their trick by themselves on random cells: pretty, but nothing to decide. Now a full one waits to be pointed at something.
- **Clearing a tween list leaves its props on screen.** Whatever a tween shows must also be hidden when the scene is reset.
- **Generated meshes often have a second, inner skin.** Drawn double-sided it pokes through in dark specks. Draw front faces only. Paint what the picture never showed in flat bands by height (`BACK` in `game-197/dev/art/toys.py`).
- **Measure whether the player can do what the screen asks.** "Shoot the toy" was lit half the time and a bot that aimed made it 0 times in some machines' runs. Count each asked-for action per run in a test.
- **Sweep every input, not a typical one.** A launch at exactly half strength wedged the ball between a toy and the ceiling and paid out sixteen hits; 0.54 was fine. The test now tries forty strengths on every machine.
- **A critic needs a base score, not a target.** Tell it what the last version scored and never what you hope for.
- **Speech with timestamps** (`timestamps: true` on Eleven v4) gives character times, so a take of sixteen lines can be cut without detecting silences.

### game-184 Aether Tamer: focus across a rebuilt board

A match-3 cascade replaces the rune buttons, which throws keyboard focus back to the page unless it is restored.
Keep the roving Tab stop as board coordinates rather than a DOM reference, and restore it only if the old board owned
focus. That keeps arrow keys and activation usable across swaps without an automatic match stealing focus from
another control. [The browser test](../../game-184/dev/browsertest.mjs) drives a swap with real keys.

### The loop you repeat (it is the whole job)

```
change one thing → run the narrowest check → read the FIRST failure → fix the cause → rerun → commit
```

- **Run a check after every change**, not at the end of a file. `ONLY=rules node game-NNN/dev/simtest.mjs` takes a second.
- **Fix the first failure and rerun** before reading the rest. Failures cluster: one bad `Escape` handler broke several browser-test lines at once (game-117, game-118).
- **See a new test fail before you trust it.** Write the check, run it against the unfixed code (or break the rule on purpose for one run), watch it go red, then make it green. A test that has never been red may test nothing.
- **Never make a failing test pass by weakening it.** If the rule or the test is wrong, say which and why in your message. If a check is skipped or flaky, say so in the status you report; do not report "all passed" for a run you did not see pass.
- **Commit at the end of each phase below**, with the harness output green. The `game-plan.md` changelog is your memory across context windows: write what is done, what is next and what the bot found.
- **Read the real error.** `node --check file.js` for syntax, the stack trace for the rest. Don't guess a fix for an error you haven't read.

### The phases

Each phase says what to do, the command that shows it is done, and the usual trap. Do them in order; a later phase assumes the earlier one is green.

**Phase 0: choose, read, claim a number.**
Read this file's [Games 057–076](#games-057076-the-shared-template-and-what-broke-after-release) section, the Step 5 list, and the *closest existing game's* `game-plan.md` and `dev/README.md`. Check the next free number against `origin/main` **and every open branch** (five of twenty games had to be renumbered). Pick one genre and one core verb. Done when you can say the core loop in two sentences. *Trap:* starting from a blank file instead of the scaffold; the scaffold's harnesses already pass and give you a baseline.

**Phase 1: scaffold and get a green baseline.**
Run `/scaffold-game game-NNN "Title" "concept"` (sim/view, `three` or `canvas`). Write `index.html` with the Write tool only. Serve with `python3 -m http.server`, never `npx serve`. Done when, **before you change anything**, `node game-NNN/dev/simtest.mjs` and `node game-NNN/dev/browsertest.mjs` pass on the untouched scaffold. *Trap:* editing first and discovering later that a failure was there from the start.

**Phase 2: design the state, the commands and the events on paper (in `game-plan.md`).**
Before code, write three lists:
- **State** `G`: what exists, as plain objects, arrays and numbers. Refer to things by **id**, not by object reference (a reference doesn't survive `JSON.stringify`; the first save round trip will fail). Keep the random generator's state inside `G` (`rngState`).
- **Input**: for real time, `{ x, y, a }` plus held buttons; for turn-based, a list of commands (`{ t: 'move', ... }`). **Everything the player can do is one of these**, so the bot and the tests can do it too.
- **Events**: every moment the view, the sound or the HUD should react to (`pickup`, `hit`, `levelup`, `over`). Name payload fields for what they are (`enemy`, not `type`, or the payload shadows the event name, game-040).

Done when the plan lists every rule you will test. *Trap:* putting a rule in the view ("the flash decides if you are hurt"). If it affects the outcome, it belongs in `js/sim/`.

**Phase 3: the rules, one at a time, test first.**
For each rule in the plan: add a line to `simtest.mjs` under `rules`, see it fail, write the rule, see it pass.

```js
// the test (dev/simtest.mjs, section 'rules'): small, explicit, no randomness you didn't set
G = Gm.newGame(2);
G.player.x = bomb.x; G.player.y = bomb.y;       // set up the exact situation
Gm.step(G, NONE, DT);
ok(G.score === before - C.BOMB.penalty, 'touching a bomb costs the penalty');
ok(G.events.some((e) => e.type === 'boom'), 'and emits a boom event');
```

Keep every tunable number in `config.js` (tests read the same constants as the game). Done when `ONLY=purity,rules` is green and the purity grep still passes. *Traps:* mutating an array while iterating it (loop backwards, or collect then remove); a handler that resets the world (a warp, a game over) and then lets the caller keep iterating the old list, so **return out of the loop** (game-082); dividing by zero or `NaN` in a normalised vector (game-040's invariants test checks `Number.isFinite` every step).

**Phase 4: determinism and saving, early.**
Add the two tests that catch most structural mistakes: same seed + same inputs → identical `serialize(G)`; and play 10 s, `deserialize(JSON.parse(JSON.stringify(serialize(G))))`, play both copies 10 s more and compare. If they differ, something the sim needs is not in `G` (a cache, a closure, a reference into the world, a float that was rounded on save, game-096, game-122). Done when the `determinism` section is green. *Trap:* leaving this to the end, when every system has already hidden state in a module variable.

**Phase 5: the bot (build it as a ladder).**
Write the bot in `js/sim/bot.js` through **the same input** the player uses. Climb one rung at a time and run the balance table at each.

| Rung | What it is | What it tells you |
|---|---|---|
| 0. Idle | sends `NONE` | nothing breaks; the game ends or waits sanely |
| 1. Greedy | nearest goal, committed until it is gone | the core loop can be played at all |
| 2. Perfect | sees everything, aims true, plans | **the game can be won** (a design check: if the perfect bot can't, players can't) |
| 3. Skill dial | `skill ∈ [0,1]`: notices each hazard with probability, aim jitter that grows as skill falls (game-057) | difficulty curve; "fair" means a 0.4 bot dies a few times in the right places |
| 4. Reaction time / blind spots | acts on a delayed copy of the world, sees only what the player sees (game-109, game-116) | whether a human-speed player can survive |
| 5. Planner / look-ahead | clones `G` with `serialize/deserialize`, tries moves, scores the result (game-092, game-105) | solvers for puzzles and for the "Hint" button, same code |

Rules for the bot: **commit to a target** until it is gone or the bot dithers between two across a boundary; **never read information the player can't have** if you want it to test fairness (game-124's simtest greps the bot file to make sure the hidden-laws name never appears in it); **hash the seed** before using it (an LCG seeded 1, 2, 3 returns about 0.236 for all of them, game-095); and when the bot misbehaves, ask whether the *bot* or the *game* is wrong, because both happen (game-080: "two bot bugs that look like design bugs"). Done when the bot finishes the game on `SEEDS` seeds with per-step invariants holding.

**Phase 6: prove anything generated.**
If a seed produces a level, a map, a puzzle or a rule set, write the proof next to the generator and run it over many seeds. Recipes that exist in the repo:

| Content | Proof | Reference |
|---|---|---|
| Tile maps / floors | flood-fill from the spawn reaches every floor tile and the exit; reject and retry (60 tries, then a plain room) | game-032 |
| Platform levels | a jump graph built with the **real body mover**, not geometry; or a bot that plans each jump by simulating it | game-082 `nav.js`, game-096, game-114 |
| Key-and-door / puzzles | a planner over lock states finds a solution; clue text is parsed back and checked against the lock it describes | game-075, game-095 (Hauntly Manor) |
| Gated progression | **sufficient and necessary**: with the ability the gate opens, *and* without it the region is unreachable (same movement rules, flood fill) | game-080, game-124 `gates` |
| Counting | make the number the story promises the budget (211 cadets, not 211 pods) | game-040 |
| Rules engines (chess) | perft on known positions before anything is built on top | game-064 |
| Economy | a macro bot plays the whole progression through the real actions and reports where it stalls | game-061 |

The shape of a reachability proof, which is the same in every game (use the *mover's* rules for `canStep`):

```js
function reach(from, canStep, neighbours) {
    const seen = new Set([key(from)]), q = [from];
    while (q.length) {
        const c = q.pop();
        for (const n of neighbours(c)) if (!seen.has(key(n)) && canStep(c, n)) { seen.add(key(n)); q.push(n); }
    }
    return seen;
}
for (let s = 1; s <= 60; s++) {
    const L = makeLevel(s);
    ok(reach(L.start, canStep, nbrs).has(key(L.exit)), `seed ${s}: the exit is reachable`);
}
```

Done when the proof runs over ≥ 50 seeds in `simtest.mjs`. *Trap:* a proof that uses its own movement rules, so it passes while the real player is stuck.

**Phase 7: balance with a table, then lock the table in as tests.**
Print numbers, don't feel them. For each level/difficulty/skill, play N seeds and print wins, deaths, time and what is left:

```js
const rows = [];
for (const lvl of LEVELS) for (const skill of [1, 0.6, 0.3]) for (let s = 1; s <= SEEDS; s++) {
    const G = Gm.newGame(s, lvl), bot = Bt.makeBot({ skill });
    while (!G.over && G.t < 600) { Gm.step(G, Bt.botInput(G, bot), DT); G.events.length = 0; }
    rows.push({ lvl, skill, won: G.won, t: G.t | 0, hp: G.hp });
}
console.table(summarise(rows));          // by level × skill: win%, median time, median hp
ok(winRate(rows, 'L3', 1) === 1, 'a perfect bot wins level 3');
ok(winRate(rows, 'L3', 0.3) < 0.6, 'a weak bot often loses level 3');
```

What to read in the table: a perfect bot that loses → impossible level; a 0.3 bot that never loses → no challenge; a number that jumps between neighbouring levels → a cliff; **a mechanic the perfect bot never uses → a mechanic that isn't doing anything** (game-106: the damage-by-cause table found the broken threat). Compare **medians over many seeds**, not one run (each new `rand()` call shifts the seeded stream, game-065). Found-by-bot numbers worth remembering: a dodging player lands about **40% of paper DPS** on a moving boss; an XP reward should be a share of the next level, not a constant (game-089); a refinery that eats the ore the builds need stalls the whole economy (game-061); an economy bot finds loops (game-115). When the numbers are right, **assert the bands** in `simtest.mjs` so a later change can't silently break them. Done when the table is in `game-plan.md` and the bands are tests.

**Phase 8: the view, smallest first.**
Only now draw. Read `G`, build or move sprites/meshes, answer events. Start with flat colours and boxes; add models, textures and particles after the screenshot shows the layout works. Make art in code (no asset files): shapes, `fillRect`s, generated textures, a tiny pixel-art DSL (game-086). Put models or sprites on a neutral `dev/gallery.html` page and look at them there before putting them under bloom and coloured lights (game-074). Done when `play.mjs` screenshots show the game, on a 390×844 phone as well as desktop.

**Phase 9: the browser test and the screenshots.**

```bash
python3 -m http.server 8NNN &                       # the game's own port
node game-NNN/dev/browsertest.mjs                  # desktop, two phones, blocked storage
```

The test opens `?debug=1&fast=4&q=low`, uses `window.__xx` (`G`, `start(seed)`, `autoplay(on)`, `ff(seconds)`, `advance`), presses **real keys and real CDP touches**, waits for a *state* ("score > 0", "mode === 'over'"), and fails on any console error, page error or failed request. Under software GL a frame can take a second, so never `waitForTimeout` for a game event. **Then open every PNG in `dev/shots/`.** A browser test that checks state passes on a blank screen (the scaffold's portrait run did, while fog hid the whole field). If you cannot view images, use the machine checks in the next section.

**Phase 10: collect it, write it down.**
Step 3 of the scaffold skill lists the seven places a game must be registered (`gamedata.js`, `css/styles.css`, `README.md`, `status.md`, `CHANGELOG.md`, `docs/`, the preview jpg). `node dev/smoketest.mjs` must pass with and without `NOSTORAGE=1`. Be honest in `status.md` under "Open" (balance tuned by a bot; only run under SwiftShader; not played by a person). Lift each reusable lesson into this file, attributed, symptom first.

**Phase 11: after release.**
A bug report becomes: the **symptom** a player saw, the **cause**, a **test that fails without the fix** (in `simtest` if the sim is wrong, `browsertest` if only a real browser shows it), a version bump, and a line here if the next game could fall into it too.

### Techniques at a glance

| Technique | One line | Where it is used |
|---|---|---|
| Purity grep | `simtest` greps `js/sim` for `document.`, `three`, `Math.random`, `Date.now`; the rule cannot rot | every sim/view game, game-040 |
| Seeded RNG with saved state | `makeRng(seed)` with `state()/setState()`; hash the seed first | scaffold `rng.js` |
| Fixed step + latched edges | `STEP = 1/120`; presses/releases stay set until a step consumes them | scaffold `main.js`, game-059, game-071, game-079 |
| Bounded event queue | the sim pushes events, the loop drains once; cap it (a headless run never drains) | game-040, game-061 |
| Debug hooks | `?debug=1` → `window.__xx`; `&fast=N` multiplies sim steps per frame | scaffold, game-057 `advance` |
| Skill-dial bot | skill, reaction time, blind spots → "fair", not just "possible" | game-057, game-109 |
| Whole-game / macro bot | plays the economy through the real actions; reports where it stalls | game-061, game-115, game-118, game-119 |
| Look-ahead on cloned runs | copy the game (or `deserialize(serialize(G))`), try each move, score, pick | game-084, game-092, game-116 |
| Planner = Hint button = bot | one `nextGoal(G)` / story plan serves the player's hint and the test bot | game-095, game-105 |
| Reachability proofs | flood fill / jump graph with the mover's own rules, over many seeds | game-032, game-082, game-124 |
| Sufficient *and* necessary gates | opens with the key; **stays shut** without it | game-080, game-124 |
| Perft | count the legal-move tree against published numbers | game-064 |
| Property tests over seeds | 50–60 seeds per generator; reject-and-retry at generation | game-075, game-123 |
| Balance table | win%, time, hp by level × skill; assert bands | game-057, game-065, game-106 |
| Count the nouns | the fiction's headline number is the budget | game-040 |
| Per-step invariants | `Number.isFinite`, inside the field, HP ≤ max, every step of a bot run | scaffold `bot` section |
| ASCII dump of art | `0→' '`, outline→`#`; judge silhouettes and maps as text (and render sprites to PNG in Node) | game-038, game-059 |
| Neutral gallery page | characters/models on grey, no bloom | game-074, game-124 |
| Pixel and luminance probes | read the canvas back: not black, not washed out, no flicker | game-088 `flicker.mjs`, game-066 |
| Sound meter | an `AnalyserNode` peak proves sound came out | game-122 |
| Real input in browser tests | `keyboard.press`, CDP touches, never `element.click()` for key paths | game-078, game-118 |
| Fail on console errors | any page error, console error or failed request fails the run | scaffold `browsertest.mjs` |
| Symptom-first write-ups | each bug: symptom → cause → regression test → doc line | this file, Step 6 |

### Checking the screen without eyes

Not every model can look at an image, and none can feel a game. Where you cannot look, assert what you can, and **say in your report which visual judgements nobody made**.

- **Not blank:** read the canvas (`gl.readPixels` right after `composer.render()` in the same task, or `getImageData` for Canvas 2D) and fail if more than ~99% of sampled pixels are within a few levels of one colour, or if the mean luminance is near 0 or 1.
- **Not washed out:** compare luminance with particles/bloom on and off (game-066's phone test).
- **Fits the phone:** `canvas.getBoundingClientRect()` equals `innerWidth × innerHeight`; every control is ≥ 44 px and inside the viewport; no horizontal scroll.
- **Things are on screen:** project the player and each important object through the camera and assert the point is inside the viewport (game-095: hit boxes checked on screen in every room).
- **Not flickering:** sample points over ~40 frames of a still board and count those that swing more than 25% in brightness (game-088).
- **Sound:** the master-bus meter's peak is above zero after a hit.
- **What only a person can tell you:** whether it is fun, whether the art is pleasant, whether text is readable at arm's length. Put these in `status.md` → "Open" instead of claiming them.

### Guardrails that keep a smaller model out of trouble

- **Copy, then change.** Open the closest game and copy its layout, harness and patterns. Inventing a new structure is where weaker plans fall apart; every game here that did well reused game-075's synth, game-070's beam primitive, game-097's command loop, etc.
- **One file, one job, under ~600 lines.** Split by layer (`sim/`, `view/`, `ui/`), not by feature. Writing a 2,000-line file in one go is how the single-file games of 001–003 got stuck. Write a module, `node --check` it, import it from a test, then move on.
- **Don't build the whole game then test it.** The order is rules → bot → proofs → view → browser test, and each is green before the next begins.
- **Put numbers in `config.js`, text in data files, rules in functions.** Tables (`js/sim/data/*.js`) are easy to test and easy for a model to extend without breaking logic.
- **Use `ids`, not references, in saved state.** And restore anything `initWorld` resets (opened gates, crumble states) in `deserialize`; the round-trip test steps both copies on and compares.
- **Don't invent engine APIs.** Check [threejs-api.md](../threejs/threejs-api.md), [kaplay-api.md](../kaplay/kaplay-api.md) or [phaser4-api.md](../phaser/phaser4-api.md) and the copy in `lib/` before writing a call from memory. `Color.copy(0xff8800)` is NaN; `.set()` is right (game-074).
- **No `Math.random`, no `Date.now`, no `100vh`, no bare `localStorage`** in anything but the places the scaffold allows. The purity grep and the browser test catch these; don't make them catch you twice.
- **Interrupt a stuck loop.** If the same check fails three times with three different fixes, stop and print the state: dump `G`, an ASCII map, the bot's chosen action each step. Look for a wrong assumption instead of a fourth patch.
- **Say what you did not verify.** "Passes under SwiftShader; not played on a real phone" is a useful sentence. "All tests pass" with a skipped suite is not.

### A worked mini-example: add one rule the whole way

Starting from the scaffold's pickup game, add **bombs** that cost points when touched. This is the loop at its smallest, and every bigger game is this repeated.

1. **Plan** (`game-plan.md`): state `G.bombs = [{x, y}]`; event `boom`; config `BOMB = { count: 3, radius: 0.6, penalty: 50 }`; the bot must route around them.
2. **Test first** (the snippet in Phase 3). Run `ONLY=rules` → red.
3. **Rule** (`js/sim/game.js`), using only `G.rng` for placement:

```js
for (let i = G.bombs.length - 1; i >= 0; i--) {
    const b = G.bombs[i];
    if (Math.hypot(b.x - p.x, b.y - p.y) < PLAYER.radius + BOMB.radius) {
        G.bombs.splice(i, 1);
        G.score -= BOMB.penalty;
        G.events.push({ type: 'boom', x: b.x, y: b.y });
    }
}
```
   `ONLY=rules` → green. Add `bombs` to `serialize` (they are inside `G`, so they already are) and run `determinism` → green.
4. **Bot**: skip any pickup whose straight line passes within `BOMB.radius + PLAYER.radius` of a bomb.

```js
const segDist = (ax, ay, bx, by, px, py) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    return Math.hypot(ax + t * dx - px, ay + t * dy - py);
};
const safe = (G, c) => G.bombs.every((b) => segDist(G.player.x, G.player.y, c.x, c.y, b.x, b.y) > BOMB.radius + PLAYER.radius);
// choose the nearest pickup for which safe(G, c) is true; if none is safe, take the nearest
```
5. **Table.** Run the bot over 8 seeds at skill 1 and skill 0.6 and count `boom` events. Measured on the real scaffold with exactly the code above (3 bombs, radius 0.6): *skill 1: average score 609, bombs hit 0; skill 0.6: average score 491, bombs hit 0.* The perfect bot hitting 0 is right (the avoidance works). But **the 0.6 bot also hits 0, so the bombs change nothing**: they are decoration. That is the table doing its job: it found a design bug before anyone drew a bomb. The fix is a design change, not a tweak to the test: more bombs, a bigger radius, bombs that drift, or a bot with a reaction time that sometimes misjudges the line. Change one, rerun, and **assert the band you want** (`perfect bot hits 0; skill-0.6 bot hits at least one bomb in 8 seeds`).
6. **View**: draw them (a red circle, then a model), play a `boom` sound and flash on the event. **Browser test**: one step that walks onto a bomb with real keys and asserts the score fell. Screenshot; open it.
7. **Commit**: "game-NNN: bombs (rule, bot avoidance, table bands, view, browser step)".

### A prompt you can give another model

Paste this, with the numbers filled in, to start an LLM on a new game or a change. It points at the files that hold the method rather than restating it.

> You are working in the web-games-andrew repo (vanilla HTML/CSS/JS, ES modules, no build step). Build **game-NNN "Title"**: *two sentences of concept*. Method: read `docs/generic/learnings.md` § "Start here: how a game is built", the Step 5 list in `.claude/commands/scaffold-game.md`, and `game-NNN-closest/game-plan.md` plus its `dev/README.md`. Run `/scaffold-game` (sim/view, `three`|`canvas`), and confirm `node game-NNN/dev/simtest.mjs` and `browsertest.mjs` pass on the untouched scaffold before editing. Then, in order, each with its harness green and a commit: (1) `game-plan.md` listing state, input/commands, events and every rule to test; (2) rules in `js/sim/` with a `simtest` line each, tests seen failing first; (3) determinism and a save round trip; (4) a bot at skill 1 and a skill dial; (5) proofs for anything generated, over ≥ 50 seeds; (6) a balance table in `game-plan.md` with asserted bands; (7) the view, with phone and desktop screenshots that you open and describe; (8) `browsertest.mjs` on desktop, two phones and blocked storage; (9) the seven registration steps and the docs. Never weaken a failing test to pass it, never use `Math.random` in `js/sim/`, and finish with a report that lists what you ran, what passed, and what a human still has to judge.

### Definition of done

- [ ] `node game-NNN/dev/simtest.mjs` passes: purity, rules, determinism and save round trip, generation proofs, bot on `SEEDS` seeds with invariants, balance bands.
- [ ] `node game-NNN/dev/browsertest.mjs` passes: desktop, 390×844 and 844×390 with real touches, blocked storage, no console errors.
- [ ] Every PNG in `dev/shots/` has been opened and looks like the game (or the report says nobody could look).
- [ ] `node dev/smoketest.mjs` passes with and without `NOSTORAGE=1`.
- [ ] The seven collection steps are done, including the preview jpg, and `status.md` says honestly what is open.
- [ ] Reusable lessons are in this file, attributed, symptom first; `docs/README.md`'s index line is refreshed.

---

## Evolution Overview

### Timeline of Architectural Improvements

**Game 001: Space Shooter**
- Pure vanilla JavaScript with Canvas API
- Single HTML file with inline JavaScript (~700 lines)
- Manual sprite rendering and collision detection
- First implementation of Web Audio API for sound
- **Key Learning**: Simple is good for prototyping, but becomes unwieldy quickly

**Game 002: Match-3 Puzzle**
- First adoption of **Kaplay framework**
- Still single-file architecture but more organized
- Discovered scoring bug (continuous increase after first match)
- **Key Learning**: Frameworks save time but require understanding their lifecycle

**Game 003: Procedural Roguelike**
- Complex single-file game (~2000+ lines)
- Implemented save/load system with localStorage
- Advanced algorithms (BSP dungeon generation, shadowcasting FOV, A* pathfinding)
- **Key Learning**: Single-file approach hits limits around 1500-2000 lines

**Game 004: Tower Defense**
- **First modular architecture** with ES6 modules
- Separated concerns: config, state, events, map, towers, enemies, waves, ui
- Event-driven communication between modules
- **Key Learning**: Modular architecture is essential for maintainability

**Game 005: Bullet Heaven Shmup**
- **Refined modular architecture** with EventBus pattern
- Prefab pattern for reusable game objects
- Comprehensive event catalog for cross-module communication
- Event listener cleanup to prevent memory leaks
- **Key Learning**: Proper event management prevents cascading bugs

---

## Technical Architecture

### Recommended Architecture Pattern (Based on Game 004 & 005)

```
project/
├── index.html              # Entry point (minimal)
├── lib/
│   └── kaplay/            # Shared library
│       └── kaplay.mjs
├── js/
│   ├── main.js            # Game initialization
│   ├── config.js          # Constants and definitions
│   ├── events.js          # EventBus system
│   ├── state.js           # Global state management
│   ├── prefabs.js         # Entity factory functions
│   ├── [feature].js       # Feature-specific modules
│   └── sounds.js          # Audio system
├── game-plan.md           # Design document
└── CHANGELOG.md           # Track changes and fixes
```

### EventBus Pattern (Critical Learning from Game 005)

**Implementation:**
```javascript
// events.js
export class EventBus {
    constructor() {
        this._listeners = new Map();
    }

    on(event, fn) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, new Set());
        }
        this._listeners.get(event).add(fn);
        return () => this.off(event, fn);
    }

    off(event, fn) {
        const set = this._listeners.get(event);
        if (set) set.delete(fn);
    }

    emit(event, ...args) {
        const set = this._listeners.get(event);
        if (set) {
            for (const fn of set) fn(...args);
        }
    }
}

export const events = new EventBus();
```

**Benefits:**
- Loose coupling between modules
- Easy to add features without breaking existing code
- Clear data flow for debugging
- Extensible for achievements, analytics, etc.

**Critical Bug Fix (Game 005):**
- **Problem**: Event listeners accumulated on game restart, causing:
  - Multiple enemy deaths from single hit
  - Multiple pickups dropping
  - Incorrect damage calculations
- **Solution**: Store unsubscribe callbacks and clean up on scene restart

```javascript
// Pattern for proper cleanup
let unsubscribeCallbacks = [];

export function initModule(kaplay) {
    k = kaplay;

    // Store cleanup function
    unsubscribeCallbacks.push(
        events.on('someEvent', handleEvent)
    );
}

// Call on scene restart
k.onSceneLeave(() => {
    unsubscribeCallbacks.forEach(unsub => unsub());
    unsubscribeCallbacks = [];
});
```

### Prefab Pattern (Game 005)

Reusable entity factory functions using Kaplay components:

```javascript
export function createEnemyPrefab(k, type, pos) {
    const def = ENEMY_DEFS[type];

    const shadow = k.add([
        k.pos(pos.x + 1, pos.y + 2),
        k.circle(def.size * 0.9),
        k.color(0, 0, 0),
        k.opacity(0.25),
        "enemyShadow",
    ]);

    const enemy = k.add([
        k.pos(pos),
        k.circle(def.size),
        k.color(def.color),
        k.area(),
        "enemy",
    ]);

    enemy.shadow = shadow;
    enemy.hp = def.hp;
    // ... more properties

    return enemy;
}
```

**Benefits:**
- Consistent entity creation
- Easy to modify behavior in one place
- Encapsulates visual, physics, and logic

---

## Framework & Libraries

### Kaplay Framework (Games 002-006)

**Why Kaplay:**
- Modern, actively developed game framework
- Component-based entity system
- Built-in game loop and scene management
- Efficient rendering and collision detection
- Input handling (keyboard, mouse, gamepad)
- Built-in sprite, animation, and particle systems

**Common Pattern:**
```javascript
import kaplay from '../lib/kaplay/kaplay.mjs';

const k = kaplay({
    width: 1280,
    height: 720,
    background: [10, 10, 15],
    scale: 1,
    pixelDensity: window.devicePixelRatio || 1,
});
```

**High-DPI Display Fix (Game 004):**
```javascript
// Always set pixelDensity for crisp rendering on retina displays
pixelDensity: window.devicePixelRatio || 1
```

### Kaplay v4000 Color API ⚠️ CRITICAL

**RGBA Colors in Kaplay v4000:**

Kaplay v4000 does **NOT** have a `k.rgba()` function. Colors with alpha transparency are represented as **arrays**, not function calls.

**Correct Color Syntax:**
```javascript
// ✅ Opaque colors - use k.rgb()
k.rgb(255, 200, 100)      // RGB function
k.rgb("#ff6600")          // Hex string
k.rgb("slateblue")        // CSS color keyword

// ✅ Colors with alpha - use array format [r, g, b, a]
[255, 200, 100, 0.8]      // Array with alpha
[50, 50, 50, 0.5]         // 50% transparent gray
[255, 255, 150, alpha]    // Variable alpha

// ❌ WRONG - This function does not exist!
k.rgba(255, 200, 100, 0.8)  // ERROR: k.rgba is not a function
```

**RGBAValue Type Definition:**
- Format: `[number, number, number, number]`
- RGB values: 0-255
- Alpha value: 0-1 (0 = fully transparent, 1 = fully opaque)

**Common Use Cases:**
```javascript
// Damage flash effect
k.drawRect({
    color: [255, 0, 0, alpha],  // Red with variable alpha
});

// Particle effects
k.drawCircle({
    color: [255, 200, 100, 0.5],  // Semi-transparent orange
});

// Fog/smoke effects
k.drawRect({
    color: [50, 50, 50, 0.3],  // Translucent gray
});
```

**API Documentation:**
- RGB: https://v4000.kaplayjs.com/docs/api/ctx/rgb/
- RGBAValue: https://v4000.kaplayjs.com/docs/api/RGBAValue/

**Bug Example (Game 006):**
```javascript
// ❌ Original (broken)
k.drawCircle({
    color: k.rgba(255, 200, 100, alpha * 0.8),  // ERROR!
});

// ✅ Fixed
k.drawCircle({
    color: [255, 200, 100, alpha * 0.8],  // Works!
});
```

**Important:**
> Every time we mistakenly used `k.rgba()`, it caused engine crashes. Always use array format `[r, g, b, a]` for colors with transparency in Kaplay v4000.

### Alternative: Vanilla Canvas (Game 001)

**When to use:**
- Very simple games (< 500 lines)
- Learning fundamentals
- No dependencies required

**Pros:**
- No framework overhead
- Full control
- Zero dependencies

**Cons:**
- Must implement everything manually
- No component system
- Harder to organize large codebases

---

## Audio System

### Web Audio API Pattern (All Games)

**Zero-asset sound generation** using oscillators and envelopes:

```javascript
// sounds.js module
let audioContext = null;
let masterGain = null;

export function initAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioContext.createGain();
        masterGain.gain.value = 0.3;
        masterGain.connect(audioContext.destination);
    }
}

function playTone(frequency, duration, type = 'sine', volume = 0.3) {
    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gainNode.gain.value = volume;
    gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + duration
    );

    oscillator.connect(gainNode);
    gainNode.connect(masterGain);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);
}
```

**Sound Effect Recipes:**

| Effect | Oscillator Type | Frequency Pattern | Duration |
|--------|----------------|-------------------|----------|
| Laser Shoot | square | 600 Hz constant | 0.08s |
| Enemy Hit | square | 150 Hz constant | 0.08s |
| Enemy Death | sawtooth | 300→50 Hz ramp | 0.3s |
| XP Collect | sine chord | [523, 659, 784] Hz | 0.15s |
| Level Up | triangle chord | [523, 659, 784, 1047] Hz | 0.4s |
| Player Hurt | sawtooth | 200→100 Hz ramp | 0.2s |

**Benefits:**
- No audio file assets needed
- Instant loading
- Small file size
- Full control over parameters
- No copyright issues

**Browser Compatibility Note:**
Always resume audio context on user interaction:
```javascript
resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume();
    }
}
```

---

## Common Bugs & Fixes

### 1. Event Listener Accumulation (Game 005) ⚠️ CRITICAL

**Bug**: Event listeners accumulate on game restart, causing duplicate events

**Symptoms:**
- Multiple enemy deaths from single hit
- Multiple pickups spawning
- Exponentially increasing effects

**Solution:**
```javascript
let unsubscribeCallbacks = [];

export function initModule(k) {
    unsubscribeCallbacks.push(events.on('event', handler));
}

k.onSceneLeave(() => {
    unsubscribeCallbacks.forEach(unsub => unsub());
    unsubscribeCallbacks = [];
});
```

### 2. Scoring Bug (Game 002)

**Bug**: Score continuously increased after first match

**Cause**: Match detection running in update loop without proper state check

**Solution**: Add flag to prevent repeated scoring
```javascript
if (isMatching) return; // Skip if already processing
isMatching = true;
// ... process match
isMatching = false;
```

### 3. Collision Detection Reliability (Game 005)

**Bug**: Kaplay's automatic collision sometimes missed

**Solution**: Implement manual collision detection
```javascript
k.onUpdate(() => {
    const playerBullets = k.get("playerBullet");
    const enemies = k.get("enemy");

    for (const bullet of playerBullets) {
        for (const enemy of enemies) {
            if (bullet.pos.dist(enemy.pos) < enemy.radius + bullet.radius) {
                events.emit('enemyDamaged', enemy, bullet.damage);
                k.destroy(bullet);
                break;
            }
        }
    }
});
```

### 4. UI Clickability Issues (Game 004)

**Bug**: Tower selection panel not clickable

**Cause**: z-index conflicts and area component issues

**Solution**:
- Use proper z-index layering (background: 0, game: 10, UI: 100)
- Add `k.area()` to clickable UI elements
- Use `onClick()` handler with proper event propagation

### 5. Wave Progress Not Updating (Game 005)

**Bug**: Wave counter stuck even when enemies killed

**Cause**: Wave system not listening to enemy death events

**Solution**: Proper event wiring
```javascript
events.on('enemyKilled', (enemy) => {
    state.enemiesKilledThisWave++;
    if (state.enemiesKilledThisWave >= state.enemiesToSpawn) {
        advanceWave();
    }
});
```

### 6. Behavior Component Override Bug (Game 005) ⚠️ CRITICAL

**Bug**: Enemies with custom behaviors (orbit, shoot, teleport, swarm) broke base functionality - collision detection failed, HP bars disappeared, shadows didn't follow, boundary checks stopped working. Only 4 of 5 enemies spawned per wave.

**Symptoms:**
- Enemies not moving correctly
- Collision detection not working
- HP bars not updating
- Shadows disconnected from enemies
- Enemies appearing then immediately vanishing
- Wave completion stalling with "ghost" enemies

**Root Cause**: Behavior components were **replacing** the base `onUpdate` function instead of **adding** to it.

**Broken Pattern:**
```javascript
function addSwarmBehavior(entity, k, def) {
    const originalUpdate = entity.onUpdate;  // ❌ This doesn't work!
    entity.onUpdate = () => {                // ❌ This REPLACES all updates
        if (originalUpdate) originalUpdate();
        // behavior code...
    };
}
```

**Why It Failed:**
- In Kaplay, `entity.onUpdate` is a **registration function**, not the callback itself
- Storing it and calling it doesn't preserve the original behavior
- Assigning a new function to `entity.onUpdate` **replaces** the registration function
- All base functionality (collision, HP bars, shadows, boundaries) gets lost

**Correct Pattern:**
```javascript
function addSwarmBehavior(entity, k, def) {
    // ✅ Just call onUpdate() to ADD another callback
    entity.onUpdate(() => {
        // behavior code...
    });
}
```

**Why It Works:**
- Multiple `onUpdate()` callbacks can be registered on the same entity
- Each callback runs independently
- Base enemy behavior and custom behavior coexist
- No functionality is lost

**Solution Applied:**
- Fixed all behavior component functions (orbit, shoot, teleport, swarm)
- Changed from replacing to adding callbacks
- All enemy functionality now works correctly

**Related Issues Fixed:**
1. **Wave Tracking**: Implemented tag-based system (`wave_1`, `wave_2`) instead of counters
2. **Spawn Speed**: Reduced interval from 2.0s to 0.8s to prevent empty screens
3. **Off-screen Cleanup**: Added automatic killing of enemies beyond 100 pixels off-screen
4. **Enemy Visibility**: Increased swarm size from 9 to 12 pixels with bright colors

**Prevention:**
- ✅ **Never replace** `entity.onUpdate` - always **add** to it
- ✅ Test all custom behaviors thoroughly
- ✅ Verify base functionality (collision, rendering) still works
- ✅ Use Kaplay's component composition as intended

**Key Lesson:**
> In Kaplay's component system, `entity.onUpdate()` **registers** a callback, it doesn't **define** behavior. Multiple callbacks can and should coexist. Replacing the registration function breaks everything.

---

### 4. Programmatic `.focus()` Loses to Native Click-Focus (Game 033, any DOM UI)

**Bug**: Calling `someOtherElement.focus()` synchronously inside a `click` handler on a focusable element (e.g. a `div` with `tabindex="0"`) has no visible effect — focus silently stays on (or returns to) the clicked element.

**Cause**: The browser's native "focus the element that was clicked" behavior for a focusable target runs **after** your click listener returns, not before. A synchronous `.focus()` call inside the handler gets clobbered by that native behavior a tick later.

**Symptoms:**
- Keyboard-accessibility code (auto-focus the next interactive element after a click-driven UI transition) works when triggered from a plain `<button>` click, but silently fails when triggered from a click on something you made focusable for its own keyboard support (e.g. a "click or press space to advance" text box with `tabindex="0"`).
- Only reproduces in a real browser — headless assertions that just check "did `.focus` get called" pass; the bug is specifically about *which element ends up focused after the click completes*.

**Solution**: Defer the `.focus()` call past the click's own focus handling:
```javascript
// Runs inside a click handler on a focusable element (tabindex="0"):
const nextBtn = renderNextInteractiveElement();
setTimeout(() => nextBtn.focus(), 0); // not nextBtn.focus() directly
```

**Prevention:**
- ✅ If a `click` handler on a focusable element re-focuses a *different* element, wrap that `.focus()` in `setTimeout(fn, 0)` (or `requestAnimationFrame`).
- ✅ Verify focus behavior with a real Playwright browser, not just unit tests — this class of bug is invisible to jsdom/unit-level checks.
- ✅ When restoring focus after closing a modal, don't assume "focus the button that opened it" — prefer focusing whatever the *current* on-screen state calls for (see Hearthbound's `restoreStageFocus()` in `vnRenderer.js`, called by every modal's close handler).

---

### 5. A Drag on a `touch-action: none` Canvas Swallows the Next Tap (Game 086, Chromium touch)

**Bug**: On a touch screen, after a one-finger drag on the painting canvas, the *next* tap anywhere on the page (a colour swatch, a tool button) did nothing. The tap after that worked.

**Cause**: `touch-action: none` stops the browser scrolling, but Chromium's gesture detector still turns the drag into a fling. The next tap is spent "stopping the fling" (tap suppression), so it never becomes a `click`. Pointer events for that tap still fire (`pointerdown`/`pointerup` on the button), which makes it look like the button is being hit but ignoring you.

**Solution**: Cancel the touch events on the canvas as well. Pointer events keep working.
```javascript
for (const t of ['touchstart', 'touchmove']) {
    canvas.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}
```

**Prevention:**
- ✅ Any canvas that handles its own drags with pointer events: `touch-action: none` **and** cancel `touchstart`/`touchmove`.
- ✅ Test with real touch input: Playwright `hasTouch` plus CDP `Input.dispatchTouchEvent` for drags and pinches, then `page.touchscreen.tap` on a button. `game-086/dev/browsertest.mjs` does this, and it's how the bug was found.

### 6. Pinch vs Paint: Undo the First Finger (Game 086)

A two-finger pinch always starts with one finger, which looks exactly like a tap-to-paint. Waiting before painting makes every tap feel laggy. Instead, paint at once, and if a second finger lands within ~260 ms, undo the stroke the first finger started and switch to pinching. After a pinch, ignore the remaining finger until every finger has lifted, or the hand coming off the glass paints a stray pixel. See `game-086/js/painter.js`.

## Performance Optimizations

### 1. Object Pooling (Not Yet Implemented)

**Current Approach**: Create/destroy entities dynamically
**Future Optimization**: Reuse bullet/particle objects
```javascript
// Recommended for games with many projectiles
const bulletPool = [];
function getBullet() {
    return bulletPool.pop() || createNewBullet();
}
function returnBullet(bullet) {
    bullet.hidden = true;
    bulletPool.push(bullet);
}
```

### 2. Spatial Partitioning

**Learning**: Kaplay handles this internally, but be aware of:
- Don't check collisions between distant objects manually
- Use Kaplay's built-in collision system when possible
- Tag-based queries are optimized (e.g., `k.get("enemy")`)

### 3. Render Optimization

**Key Insights:**
- Minimize state changes (color, opacity) in render loop
- Use sprite batching when possible
- Limit particle effects (cap at 100-200 particles)
- Remove off-screen entities promptly

### 4. Update Loop Efficiency

**Pattern:**
```javascript
k.onUpdate(() => {
    // Cache frequently accessed collections
    const enemies = k.get("enemy");
    const bullets = k.get("bullet");

    // Early exit conditions
    if (enemies.length === 0) return;

    // Process in chunks if needed
    // ...
});
```

---

## UI/UX Patterns

### 1. HUD Design (Games 003-005)

**Effective Layout:**
```
┌─────────────────────────────────────┐
│ HP: ████████░░ XP: ███░░░░░  Time: 5:32  Kills: 142  Wave: 3 │
│                                                                 │
│                  [Game Area]                                    │
│                                                                 │
│                                                                 │
└─────────────────────────────────────┘
```

**Key Principles:**
- Top-left: Player stats (HP, resources)
- Top-center: Timer/progress
- Top-right: Score/kill count/wave
- Bottom: Inventory/abilities (if needed)
- Avoid center screen clutter

### 2. Visual Feedback (Games 004-005)

**Essential Feedback Elements:**
1. **Hit Feedback**: Flash enemy color, spawn particles, play sound
2. **Damage Numbers**: Floating text showing damage dealt
3. **State Indicators**: Health bars, status icons, cooldown timers
4. **Range Indicators**: Show tower/ability range on hover
5. **Highlighting**: Selected entities, valid placement zones

**Implementation Example (Game 004):**
```javascript
// Hit flash effect
enemy.color = k.rgb(255, 255, 255);
k.wait(0.1, () => {
    enemy.color = originalColor;
});

// Damage numbers
k.add([
    k.text(`-${damage}`, { size: 16 }),
    k.pos(enemy.pos),
    k.color(255, 100, 100),
    k.lifespan(0.5),
    k.move(k.UP, 50),
]);
```

### 3. Menu Systems (Game 005)

**Splash Screen Pattern:**
```javascript
function createSplashScreen() {
    const splash = document.createElement('div');
    // ... styling

    const startBtn = document.createElement('button');
    startBtn.onclick = () => {
        initAudioContext(); // Resume audio context
        splash.style.transition = 'opacity 0.5s';
        splash.style.opacity = '0';
        setTimeout(() => {
            splash.remove();
            startGame();
        }, 500);
    };
}
```

### 4. Game Over Screens

**Good Practice:**
- Show final stats (score, time, kills)
- Provide clear restart option
- Optional: Share/leaderboard buttons
- Smooth transitions in/out

### 5. Back-to-Launcher Link ⚠️ REQUIRED (All Games)

Every game must include a small "← Games" link back to the repo's root launcher (`index.html`), so players aren't stuck once they open a game. This is now baked into `/scaffold-game`'s templates for all three engines (Kaplay, Phaser, Three.js) — no manual step needed for new games. If you're hand-editing a game's `index.html` (not going through the scaffold command), add this as the **first element inside `<body>`**, before any canvas/overlay:

```html
<a href="../index.html" style="position:fixed;top:8px;left:8px;z-index:99999;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#fff;background:rgba(0,0,0,0.55);padding:6px 12px;border-radius:6px;text-decoration:none;pointer-events:auto;border:1px solid rgba(255,255,255,0.25);" onmouseover="this.style.background='rgba(0,0,0,0.8)'" onmouseout="this.style.background='rgba(0,0,0,0.55)'">← Games</a>
```

**Gotchas:**
- **Path is `../index.html`, NOT `../../index.html`.** Every `game-NNN/` folder sits directly under the repo root, so one `../` reaches it. Getting this wrong (using `../../`) 404s silently — verify with `ls ../index.html` from inside the game folder before trusting it.
- Fixed positioning + high `z-index` (`99999`) means it renders above a full-screen WebGL canvas or a `pointer-events:none` HUD overlay div — insert it as a sibling *before* those elements, not inside a `pointer-events:none` container, or clicks won't register.
- Engine-agnostic: this is plain HTML/CSS in `index.html`, so it works identically for Kaplay, Phaser, and Three.js games without touching engine scene code.
- If a game already has its own styled back link, keep one link, not two, and check it is **on screen**, not just that its path resolves. game-031's link sat under a 900 px cabinet, below the fold on a laptop, so it is now pinned to the corner like everyone else's. `dev/smoketest.mjs` checks every game's link is visible and not covered.

### 6. Dialogs: the Buttons and Tabs Never Scroll (REQUIRED, All Games)

**Symptom:** a dialog (the cauldron's Learn list, a shop, a codex, a journal, How to Play, even Settings on a
landscape phone) is taller than the screen. Its **Done / OK / Close / Continue** button is below the fold, so the
player has to scroll to find the way out. Or the dialog has **tabs or a ✕ at the top**, and they scroll away
as soon as the player reads down the page. This was reported by the owner on game-027's cauldron. A sweep then found it in
71 games: the whole card had `max-height: 100%; overflow-y: auto`, with its title, tabs, list and buttons all
inside the one scroller.

**Rule:** only the middle of a dialog scrolls. Its tab bar (and a ✕ or header) stays at the top edge, and its
action row stays at the bottom edge, at every viewport down to a 390 × 664 phone and an 844 × 390 landscape phone.
This holds even when the content is short today, because shops, logs and codices grow.

**Two ways that work** (pick one per game, and use it for every dialog):

1. **Header / body / foot** (best for new games): the card is a flex column that never scrolls. Only the body does.
   game-047, game-076 and game-101 do this.
   ```css
   .card { display: flex; flex-direction: column; max-height: 100%; overflow: hidden; }
   .card-head, .card-tabs, .card-foot { flex: none; }
   .card-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
   ```
2. **Sticky strips** (the retrofit, no markup change if the foot is already a direct child): the card still scrolls,
   but the foot and tab bar are `position: sticky` and bleed to the card's edges over an **opaque** strip.
   This is what the shared `.screen > .sheet` template uses (games 078–139):
   ```css
   .sheet { padding: 18px; --sheet-pt: 18px; --sheet-px: 18px; --sheet-pb: 18px; }   /* set the vars wherever padding is set, media queries too */
   .sheet > .sheet-foot { position: sticky; bottom: calc(-1 * var(--sheet-pb)); z-index: 5;
       margin-inline: calc(-1 * var(--sheet-px)); margin-bottom: calc(-1 * var(--sheet-pb));
       padding: 10px var(--sheet-px) var(--sheet-pb); background: #1d130c; border-top: 1px solid var(--line); }
   .sheet > .tabs { position: sticky; top: calc(-1 * var(--sheet-pt)); z-index: 5;
       margin-inline: calc(-1 * var(--sheet-px)); padding: 8px var(--sheet-px); background: #1d130c; }
   ```

**Gotchas (each one cost a pass):**
- **`bottom: 0` is not the edge.** A sticky child stops at the scroller's *padding* edge, so with `bottom: 0` the
  text scrolls through the padding strip under the button. Use a negative offset equal to the padding, negative
  margins to bleed to the sides, and the same padding inside the strip. Do the same with `top` for tabs.
- **The strip must be opaque.** `var(--panel)` is usually `rgba(…, 0.9)`, and a `transparent → panel` gradient
  shows the list scrolling under the button. Use the solid colour the card actually shows, measured in the browser:
  `--panel` over the screen's scrim. A dark fallback such as `var(--panel, #141018)` painted a dark bar across the
  light paper sheets of games 080, 089, 096, 098, 112, 118, 119 and 135, which have no `--panel`.
- **Hard-coded offsets break in media queries.** Sixteen games shrink the sheet's padding on phones, so a `-18px`
  bleed overhangs a 12px padding. It also makes the sheet scroll sideways, because `overflow-y: auto` makes
  `overflow-x` auto too. Drive the offsets from variables set next to every `padding` declaration.
- **Sticky only works inside its parent.** A foot wrapped in a short `<div>` (a text column, a form, a list
  wrapper) only sticks within that wrapper. Make the foot a **direct child** of the scroller, or give the nested
  case its own rule without the side bleed (`.sheet * > .sheet-foot`).
- **A loose button can't be pinned nicely.** A `<button data-close>` as the last child of the card can be made
  sticky, but the list shows on both sides of it. Wrap it in a foot element (`<div class="card-foot">`) and keep
  its id, so the JS still finds it.
- **A ✕ in an absolutely positioned header scrolls away with the content.** Make the header (and the tabs under it)
  one sticky block (game-056's `.panel-top`), or make the ✕ itself sticky (game-064's help card).
- **Don't pin a menu.** A title or pause screen that *is* a column of buttons doesn't need a foot. Neither does a
  full-screen ending you read to the bottom.

**Check it:** open every dialog at 390 × 664 and 1280 × 640, add 2000 px of filler before the foot, and assert
that the foot's buttons are inside the card's visible rect at the top, that they are still there after
`scrollTop = 1e6`, and that the tabs are still visible after that scroll. Use `document.elementFromPoint` to make
sure nothing covers them.

---

## Code Organization

### 1. Configuration Separation (Games 004-005)

**config.js Pattern:**
```javascript
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const PLAYER_CONFIG = {
    startingHp: 100,
    speed: 200,
    fireRate: 0.5,
};

export const ENEMY_DEFS = {
    basic: { hp: 50, speed: 80, /* ... */ },
    fast: { hp: 30, speed: 150, /* ... */ },
    // ...
};
```

**Benefits:**
- Easy balancing (all numbers in one place)
- No magic numbers scattered in code
- Can load from JSON in future

### 2. State Management (Games 004-005)

**state.js Pattern:**
```javascript
export const state = {
    // Game state
    isPaused: false,
    gameOver: false,

    // Player reference
    player: null,

    // Progression
    wave: 1,
    score: 0,
    kills: 0,

    // Economy
    gold: 500,
    lives: 20,

    // UI state
    selectedTower: null,
    placingTowerType: null,
};
```

**Warning**: Don't abuse global state. Use events for cross-module communication.

### 3. Module Initialization Pattern

**Consistent across all modules:**
```javascript
let k; // Local kaplay reference

export function initModule(kaplay) {
    k = kaplay;

    // Set up event listeners
    events.on('someEvent', handleEvent);

    // Initialize module state
    // ...
}
```

### 4. File Size Guidelines

**Based on experience:**
- Single file: OK up to ~1500 lines
- Module: Keep under 500 lines
- Config file: No limit (data definitions)
- If module > 500 lines: Consider splitting

---

## Testing & Debugging

### 1. Console Logging Strategy

**Game State Logging:**
```javascript
// Add to main.js for debugging
window.debugState = () => {
    console.log('Game State:', state);
    console.log('Entities:', {
        enemies: k.get('enemy').length,
        bullets: k.get('bullet').length,
        pickups: k.get('pickup').length,
    });
};
```

**Event Flow Debugging:**
```javascript
// Temporary event spy
events.on('*', (eventName, ...args) => {
    console.log(`Event: ${eventName}`, args);
});
```

### 2. Visual Debugging

**Collision Boxes (Game 005):**
```javascript
// Add debug outlines
entity.add([
    k.outline(2, k.rgb(255, 0, 0)),
]);
```

**Grid Overlay (Game 004):**
```javascript
// Draw grid for tile-based games
for (let x = 0; x < gridWidth; x++) {
    for (let y = 0; y < gridHeight; y++) {
        k.add([
            k.rect(tileSize, tileSize),
            k.outline(1, k.rgb(50, 50, 50)),
            k.pos(x * tileSize, y * tileSize),
        ]);
    }
}
```

### 3. Common Debug Commands

**Add to window for quick access:**
```javascript
window.debug = {
    // Skip to wave
    setWave: (n) => { state.wave = n; },

    // Add resources
    addGold: (n) => { state.gold += n; },

    // Toggle invincibility
    godMode: () => { state.player.invincible = !state.player.invincible; },

    // Spawn enemy
    spawn: (type) => events.emit('spawnEnemy', type, somePos),
};
```

### 4. Performance Profiling

**Browser DevTools:**
- Performance tab: Record game session, look for long frames
- Memory tab: Check for memory leaks (entities not destroyed)
- Console: `console.time()` / `console.timeEnd()` for specific functions

**Entity Count Monitoring:**
```javascript
k.onUpdate(() => {
    if (k.debug.fps) {
        k.debug.log(`Entities: ${k.get('*').length}`);
    }
});
```

---

## Game-Specific Insights

### Game 001: Space Shooter (Vanilla JS)

**What Worked:**
- Simple collision detection (circle-based)
- Gradual difficulty increase (speed + spawn rate)
- Clear visual design (high contrast)

**What Could Improve:**
- Better sprite handling (use sprite sheets)
- More enemy variety
- Power-up system

**Key Code Pattern:**
```javascript
// Main game loop
function gameLoop() {
    if (gameOver) return;

    update();
    render();

    requestAnimationFrame(gameLoop);
}
```

### Game 002: Match-3 Puzzle (Kaplay Introduction)

**What Worked:**
- Kaplay made animation much easier
- Component-based entities simplified code
- Cascade matching felt great

**What Could Improve:**
- Better gem swap animation (arc motion)
- Special gems (bombs, line clears)
- Combo system

**Critical Bug:**
- Scoring in update loop caused runaway scores
- **Fix**: Use state flags to gate scoring

### Game 003: Procedural Roguelike (Complex Single-File)

**What Worked:**
- BSP dungeon generation created interesting layouts
- Shadowcasting FOV was immersive
- Save/load system with localStorage
- Turn-based system felt strategic

**What Could Improve:**
- Should have used modules (~2000 lines in one file)
- Item identification system was complex
- Needed better UI feedback

**Technical Achievements:**
- A* pathfinding for enemy AI
- Cellular automata for organic caves
- Item enchantment system
- Multi-floor dungeon with stairs

**Architecture Lesson:**
> This was the tipping point. After this game, modular architecture became mandatory.

### Game 004: Tower Defense (First Modular Architecture)

**What Worked:**
- **ES6 modules greatly improved organization**
- Event-driven communication reduced coupling
- Separate config file made balancing easy
- Tower upgrade system added depth

**What Could Improve:**
- More enemy types
- Path variety (multiple maps)
- Active abilities for towers

**Architectural Win:**
```
8 modules × ~200 lines each = maintainable codebase
1 file × 1600 lines = nightmare
```

**Key Features:**
- 5 tower types with unique mechanics
- 4 targeting priorities (First, Last, Strongest, Weakest)
- 3-tier upgrade system with visual progression
- 20 balanced waves with boss encounters
- Modular event system

### Game 005: Bullet Heaven Shmup (Refined Architecture)

**What Worked:**
- **EventBus pattern perfected**
- Prefab factories for consistent entities
- Manual collision detection more reliable
- Wave progression system felt good

**What Could Improve:**
- More weapon variety (only basic shooting so far)
- Upgrade system not yet implemented
- Need more enemy types and patterns

**Critical Bugs Fixed:**
- Event listener cleanup prevents cascading bugs
- Manual collision detection for reliability
- Behavior component override bug (onUpdate replacement)
- Wave tracking with tag-based system instead of counters
- Off-screen enemy cleanup for wave progression
- Spawn rate optimization (2.0s → 0.8s)

**Architectural Refinement:**
- Event catalog documentation
- Cleanup callbacks pattern
- Prefab pattern for reusability
- Web Audio API sound library

**Current Status:**
- ✅ Phase 1-4.5 complete (core gameplay, enemies, waves, health system)
- ⏳ Phase 5: Upgrade system in progress
- 📋 Phases 6-11: UI polish, meta-progression, final polish

---

## Best Practices Summary

### Do's ✅

1. **Use modular architecture** for any game > 1000 lines
2. **Implement event-driven communication** between modules
3. **Centralize configuration** in config.js
4. **Clean up event listeners** on scene restart
5. **Use prefab pattern** for consistent entity creation
6. **Implement Web Audio API** for zero-asset sounds
7. **Add visual feedback** for all player actions
8. **Keep modules under 500 lines** each
9. **Document your event catalog** clearly
10. **Test on high-DPI displays** (set pixelDensity)
11. **Write game plans** before coding (game-plan.md)
12. **Track changes** in CHANGELOG.md
13. **Use git commits** to mark milestones

### Don'ts ❌

1. **Don't accumulate event listeners** without cleanup
2. **Don't put everything in one file** (> 1500 lines)
3. **Don't use magic numbers** (use config instead)
4. **Don't tightly couple modules** (use events instead)
5. **Don't skip audio context resume** (browser requirement)
6. **Don't ignore z-index** for UI clickability
7. **Don't forget collision detection** (manual if needed)
8. **Don't skip visual feedback** (players need it)
9. **Don't hardcode entity properties** (use definitions)
10. **Don't rely only on automatic collision** (test thoroughly)

---

## Future Improvements

### Architecture
- [ ] Implement object pooling for projectiles
- [ ] Add asset loading system (when needed)
- [ ] Create animation system/helper
- [ ] Build component composition helpers

### Tooling
- [ ] Add build system (bundler)
- [ ] Implement hot reload for development
- [ ] Create debugging overlay tool
- [ ] Add automated testing framework

### Features
- [ ] Cloud save system
- [ ] Leaderboards
- [ ] Achievement system
- [ ] Analytics integration

### Performance
- [ ] Benchmark and profile all games
- [ ] Optimize particle systems
- [ ] Implement spatial hashing (if needed)
- [ ] Web Worker for heavy computation

---

## Conclusion

The evolution from Game 001 (vanilla JS single file) to Game 005 (modular EventBus architecture) demonstrates clear patterns:

1. **Start simple** - Vanilla JS is fine for learning
2. **Adopt frameworks early** - Kaplay saved significant time
3. **Modularize at scale** - Essential beyond 1500 lines
4. **Event-driven wins** - Loose coupling prevents bugs
5. **Clean up resources** - Event listeners, entities, timers
6. **Visual feedback matters** - Players need confirmation
7. **Plan before coding** - game-plan.md is invaluable
8. **Document changes** - CHANGELOG.md tracks lessons

**Most Important Learning:**
> Proper architecture isn't over-engineering—it's the difference between maintainable code and a tangled mess. The EventBus pattern with cleanup callbacks (Game 005) solved problems we didn't know we had.

**Next Games Should:**
- Use modular architecture from day 1
- Implement EventBus with cleanup callbacks
- Use prefab pattern for entities
- Centralize configuration
- Plan first, code second

---

---

## Advanced Prefab System (Game 005 Enhancement - 2026-02-14)

### Overview

Enhanced Game 005 with a sophisticated prefab system featuring:
1. RPG-style player classes with distinct archetypes
2. 8 diverse enemy types with unique AI behaviors
3. Component-based behavior system for modular enemy design
4. Interactive class selection UI
5. Progressive difficulty with enemy type unlocks

### Player Class System

**Three Distinct Archetypes:**

| Class | HP | Speed | Damage | Fire Rate | Playstyle |
|-------|-----|-------|--------|-----------|-----------|
| Warrior | 150 | 180 | 15 | 0.7s | Tank/Bruiser - High HP, powerful hits |
| Ranger | 100 | 220 | 10 | 0.35s | Balanced - Fast attacks, mobility |
| Mage | 70 | 200 | 18 | 0.6s | Glass Cannon - High damage, low HP |

**Each class includes:**
- Unique color scheme and visual design
- RPG stat distribution (STR, DEX, INT, VIT)
- Directional indicator pointing at enemies
- Multi-layered character model (shadow, body, core, hitbox)

**Implementation Pattern:**
```javascript
export function createPlayerPrefab(k, pos, playerClass = 'ranger') {
    const classDef = PLAYER_CLASSES[playerClass];

    const player = k.add([
        k.pos(pos),
        k.circle(14),
        k.color(classDef.color),
        k.outline(4, k.rgb(classDef.outlineColor)),
        // ... more components
    ]);

    // Assign class-specific properties
    player.hp = classDef.hp;
    player.speed = classDef.speed;
    player.damage = classDef.damage;
    player.stats = { ...classDef.stats };

    return player;
}
```

### Enemy Behavior Components

**Component-Based AI Architecture:**

Each behavior is a reusable component function that modifies an enemy's update loop:

```javascript
function addOrbitBehavior(entity, k, def) {
    entity.orbitAngle = Math.random() * Math.PI * 2;
    entity.orbitDistance = def.orbitDistance || 150;

    const originalUpdate = entity.onUpdate;
    entity.onUpdate = () => {
        if (originalUpdate) originalUpdate();

        // Calculate circular path around player
        const player = k.get("player")[0];
        entity.orbitAngle += entity.orbitSpeed * k.dt();
        const targetX = player.pos.x + Math.cos(entity.orbitAngle) * entity.orbitDistance;
        const targetY = player.pos.y + Math.sin(entity.orbitAngle) * entity.orbitDistance;
        // Move toward orbit position...
    };
}
```

**Benefits of Component Pattern:**
- ✅ **Reusable** - Behaviors can be applied to any enemy
- ✅ **Maintainable** - Each behavior isolated in its own function
- ✅ **Extensible** - Easy to add new behaviors
- ✅ **Composable** - Could combine multiple behaviors
- ✅ **Clean Code** - Separates behavior logic from entity creation

### Enemy Type Breakdown

| Enemy | Behavior | HP | Speed | Damage | Special Ability | XP | Unlock Wave |
|-------|----------|-----|-------|--------|----------------|-----|-------------|
| Charger | Chase | 50 | 80 | 10 | Basic rush | 5 | 1 |
| Fast | Chase | 30 | 150 | 5 | Speed demon | 8 | 1 |
| Swarm | Erratic | 20 | 120 | 3 | Unpredictable | 3 | 1 |
| Tank | Chase | 200 | 40 | 25 | High HP | 20 | 2 |
| Circler | Orbit | 60 | 100 | 8 | Orbits player | 10 | 3 |
| Shooter | Ranged | 40 | 60 | 5 | Fires projectiles | 12 | 4 |
| Teleporter | Blink | 45 | 0 | 12 | Teleports nearby | 15 | 6 |
| Splitter | Chase | 70 | 70 | 10 | Splits into 3 on death | 18 | 8 |

**Visual Distinctions:**
- **Teleporter**: Cyan with glowing core, fade effect during blink
- **Shooter**: Pink with barrel indicator
- **Splitter**: Lime with segmented appearance
- **Circler**: Purple with orbital ring outline
- **Swarm**: Lavender, small and numerous

### Weighted Spawn System

**Progressive Difficulty:**

Enemies unlock as waves progress, creating natural difficulty curve:

```javascript
function getAvailableEnemyTypes() {
    const wave = state.currentWave;
    const types = ['charger', 'fast', 'swarm']; // Always available

    if (wave >= 2) types.push('tank');
    if (wave >= 3) types.push('circler');
    if (wave >= 4) types.push('shooter');
    if (wave >= 6) types.push('teleporter');
    if (wave >= 8) types.push('splitter');

    return types;
}
```

**Spawn Weights (Higher = More Common):**
```javascript
const weights = {
    swarm: 12,      // Very common (cannon fodder)
    charger: 10,    // Common
    fast: 8,        // Common
    circler: 6,     // Uncommon
    shooter: 5,     // Uncommon
    tank: 4,        // Rare
    teleporter: 3,  // Rare
    splitter: 2,    // Very rare (dangerous when it splits)
};
```

This creates varied enemy compositions while preventing overwhelming difficulty spikes.

### Class Selection UI

**Interactive Card-Based Interface:**

```javascript
function showClassSelection() {
    // Create card for each class
    Object.entries(PLAYER_CLASSES).forEach(([classKey, classDef]) => {
        const card = document.createElement('div');

        // Display:
        // - Class name and description
        // - Base stats (HP, Speed, Damage, Fire Rate)
        // - RPG stats (STR, DEX, INT, VIT)
        // - Hover effects with glow animations

        card.onclick = () => startGame(classKey);
    });
}
```

**Features:**
- Beautiful gradient backgrounds
- Class-specific color schemes
- Hover effects with dynamic glow
- Smooth transitions
- Complete stat breakdown

### Implementation Files Modified

**config.js**
- Added `PLAYER_CLASSES` with 3 class definitions
- Expanded `ENEMY_DEFS` with 5 new enemy types
- Added behavior-specific properties (orbitDistance, shootRange, etc.)

**prefabs.js**
- Enhanced `createPlayerPrefab()` with class parameter
- Added 5 behavior component functions:
  - `addOrbitBehavior()`
  - `addShooterBehavior()`
  - `addTeleportBehavior()`
  - `addSwarmBehavior()`
- Enhanced `createEnemyPrefab()` with behavior components
- Added visual distinctions per enemy type
- Implemented splitter death behavior

**player.js**
- Added `playerClass` parameter to `initPlayer()`
- Passes class selection to prefab creation

**main.js**
- Created `showClassSelection()` UI function
- Modified game flow: Splash → Class Selection → Game
- Updated `startGame()` to accept player class

**waves.js**
- Implemented `getAvailableEnemyTypes()` for progressive unlocks
- Added weighted spawn system with `spawnRandomEnemy()`

**ui.js**
- Added class name display to HUD
- Shows below health bar in top-left

**state.js**
- Added `playerClass` property
- Preserved between game restarts

### Gameplay Impact

**Strategic Depth:**
- Class choice affects viable strategies
- Warrior can facetank, Mage must kite
- Enemy variety requires adaptation
- Splitters punish clustering
- Teleporters disrupt positioning
- Shooters force movement

**Visual Clarity:**
- Each enemy instantly recognizable by color and shape
- Player direction indicator improves awareness
- Class-specific colors aid identification

**Progression:**
- Natural difficulty curve through enemy unlocks
- New mechanics introduced gradually
- Weighted spawns prevent overwhelming compositions

### Performance Considerations

**Efficient Implementation:**
- Behavior components don't create extra objects
- Manual collision detection for reliability
- Event-driven communication minimizes coupling
- Component composition is zero-overhead

**Entity Counts:**
- Swarm enemies are lightweight (small, simple AI)
- Splitters carefully weighted (2/22 probability)
- Projectiles from shooters reuse existing system

### Lessons Learned

**Component Pattern Success:**
> Behavior components proved highly effective. Adding a new enemy behavior takes ~30 lines of isolated code. No modifications to existing enemies needed.

**Visual Design Matters:**
> Distinct enemy appearances (colors, shapes, effects) dramatically improved readability. Players can identify threats at a glance.

**Progressive Unlocks Work:**
> Introducing enemy types gradually (waves 1→2→3→4→6→8) creates natural learning curve without explicit tutorial.

**Class System Adds Replay Value:**
> Three distinct playstyles encourage multiple runs. Each class feels meaningfully different, not just stat tweaks.

### Future Enhancements

**Potential Additions:**
- More classes (Assassin, Paladin, Necromancer)
- Class-specific ultimate abilities
- Enemy variants (Elite versions)
- Boss enemies with complex patterns
- Upgrade synergies with classes
- Class-specific weapon types

### Wave Tracking System (2026-02-14 Fix)

**Problem:**
Original system used simple counters (`enemiesSpawnedThisWave`, `enemiesKilledThisWave`) which failed when:
- Splitter enemies spawned additional enemies on death (not counted)
- Enemies wandered off-screen and became "orphaned"
- Spawn rate too slow caused empty screens mid-wave
- Behavior components broke enemy functionality

**Solution: Tag-Based Tracking**

**1. Wave Number Tags**
```javascript
// Enemy creation with wave tag
const tags = ["enemy"];
if (isWaveEnemy && waveNumber !== null) {
    tags.push(`wave_${waveNumber}`);
}

const enemy = k.add([
    k.pos(pos),
    k.circle(def.size),
    ...tags,  // Adds both "enemy" and "wave_1" tags
]);
```

**Benefits:**
- Query specific wave enemies: `k.get('wave_1')`
- Bonus enemies (splitters) don't interfere: marked as non-wave enemies
- Wave completion checks actual living enemies, not counters

**2. Wave Completion Check**
```javascript
function checkWaveCompletion() {
    const waveTag = `wave_${state.currentWave}`;
    const waveEnemies = k.get(waveTag);

    // Kill off-screen enemies
    waveEnemies.forEach(enemy => {
        if (isOffScreen(enemy, 100)) {
            events.emit('enemyDamaged', enemy, 9999);
        }
    });

    // Complete when all wave-tagged enemies dead
    if (enemiesSpawnedThisWave >= enemiesPerWave &&
        k.get(waveTag).length === 0) {
        completeWave();
    }
}
```

**3. Off-Screen Cleanup**
- Automatically kills enemies >100 pixels beyond screen bounds
- Prevents "ghost" enemies from blocking progression
- Logs which enemies are killed for debugging

**4. Spawn Rate Optimization**
- Reduced from 2.0s to 0.8s between spawns
- 5 enemies now spawn in 4 seconds instead of 10
- Prevents empty screens during active waves

**Results:**
- ✅ Wave progression always completes correctly
- ✅ Splitter enemies don't break tracking
- ✅ No more orphaned enemies
- ✅ Faster, more engaging gameplay
- ✅ Better debugging with detailed logs

### Code Quality Metrics

**Lines Added/Modified:**
- config.js: +120 lines (class/enemy definitions)
- prefabs.js: +180 lines (behaviors and enhancements)
- main.js: +90 lines (class selection UI)
- waves.js: +95 lines (tag tracking + weighted spawning)
- enemies.js: +15 lines (wave number parameters)
- ui.js: +15 lines (class display)
- player.js: +5 lines (class parameter)
- state.js: +5 lines (class property)

**Total Enhancement:** ~525 lines of new code
**Bugs Fixed:** 5 critical bugs (behavior override, wave tracking, spawn rate, off-screen enemies, swarm visibility)
**Breaking Changes:** None (backward compatible)

---

---

## Game 006: Wolfenstein-like Raycasting FPS

### Phase 3: Enemy System & AI (2026-02-15)

**Implementation Overview:**

Game 006 Phase 3 introduced a complete enemy system with AI behaviors, all rendered using Kaplay's drawing API rather than sprites. This was a significant architectural choice that proved highly effective.

### Enemy Rendering with Kaplay Drawing API

**Design Decision:**
Instead of using sprite assets, enemies are rendered as procedurally-generated billboards using Kaplay's primitive drawing functions (`drawRect`, `drawCircle`, `drawEllipse`).

**Benefits:**
- ✅ **Zero Assets**: No image files needed, faster loading
- ✅ **Distinctive Visuals**: Each enemy type has unique color and shape
- ✅ **Billboard Rendering**: Sprites always face camera naturally
- ✅ **Easy Customization**: Change colors/sizes without editing sprites
- ✅ **Depth Sorting**: Integrates seamlessly with raycasting z-buffer

**Implementation Pattern:**
```javascript
// Enemy sprite rendering (renderer.js)
function drawEnemySprite(enemy, screenX, spriteHeight, distance) {
    const spriteWidth = spriteHeight * 0.8;
    const drawY = screenCenterY - spriteHeight / 2;

    // Body (colored rectangle based on enemy type)
    k.drawRect({
        width: spriteWidth,
        height: spriteHeight * 0.7,
        pos: vec2(screenX - spriteWidth / 2, drawY + spriteHeight * 0.3),
        color: k.rgb(enemy.type.color),
    });

    // Head (lighter circle)
    k.drawCircle({
        radius: spriteWidth * 0.3,
        pos: vec2(screenX, drawY + spriteHeight * 0.15),
        color: k.rgb(headColor),
    });

    // Arms (darker rectangles)
    // ... etc
}
```

**Visual Design Per Enemy Type:**
- **Guard**: Green uniform (50 HP, 2 u/s)
- **Officer**: Blue uniform (75 HP, 3 u/s)
- **SS Trooper**: Dark gray uniform (100 HP, 4 u/s)
- **Dog**: Brown, smaller size (30 HP, 5 u/s, melee only)
- **Boss**: Red armor, larger size (500 HP, 2 u/s)

### AI State Machine Implementation

**Four-State FSM:**

1. **PATROL** - Default idle state
   - Rotates slowly (30°/s) scanning for player
   - Checks FOV cone for player detection
   - Transitions to ALERT when player spotted

2. **ALERT** - Investigation state
   - Rotates faster (60°/s) looking around
   - Stores last known player position
   - 5-second timeout returns to PATROL
   - Transitions to CHASE if player found

3. **CHASE** - Active pursuit
   - Direct movement toward player
   - Collision detection with walls
   - Updates facing angle to player direction
   - Transitions to ATTACK when in weapon range

4. **ATTACK** - Combat engagement
   - Stops moving, faces player
   - Fires weapon based on fire rate
   - Occasional strafing (10% chance per frame)
   - Returns to CHASE if player escapes range

**Key AI Features:**
- FOV-based detection (customizable angle per enemy type)
- Line-of-sight raycasting (can't see through walls)
- Distance-based accuracy for enemy shooting
- Smooth state transitions with logging

### Critical Bug: Missing Enemy Reference in Hit Objects

**The Problem:**

During Phase 3 testing, players could shoot enemies (checkEnemyHit was working), but enemies weren't taking damage. Console logs showed:

```
✅✅✅ RETURNING HIT: Officer at 1.28 units
```

But no damage was being applied. The bug was **subtle and easy to miss**.

**Root Cause:**

In `weapons.js`, the hit detection was working perfectly, but when creating the hit object to return, we forgot to copy the `enemy` reference:

```javascript
// ❌ BROKEN CODE (lines 310-317)
if (hit && hit.distance <= weapon.range) {
    const damage = calculateDamage(weapon, hit.distance);

    hits.push({
        target: hit.target,
        // MISSING: enemy: hit.enemy,  ← THIS LINE WAS MISSING!
        damage: damage,
        distance: hit.distance,
        x: hit.x,
        y: hit.y,
        weapon: weapon.id,
    });
}
```

**Why It Failed:**

The call chain was: `raycaster.js` → `weapons.js` → `input.js` → `enemies.js`

1. `castSingleRay()` in raycaster.js correctly returned `{ target: 'enemy', enemy: enemyObj }`
2. `fireWeapon()` in weapons.js received this hit, calculated damage
3. BUT when pushing to `hits` array, it **didn't copy the `enemy` property**
4. `input.js` tried to call `hit.enemy.takeDamage()` on undefined
5. No error thrown (just silent failure), no damage applied

**The Fix:**

```javascript
// ✅ FIXED CODE
hits.push({
    target: hit.target,
    enemy: hit.enemy,  // ← Added this line!
    damage: damage,
    distance: hit.distance,
    x: hit.x,
    y: hit.y,
    weapon: weapon.id,
});
```

**Lessons Learned:**

> **Critical Lesson**: When passing data through multiple function calls, **always verify that all necessary properties are being copied/forwarded correctly**. Silent failures (undefined properties) can be harder to debug than explicit errors.

**Debugging Process:**
1. Added extensive logging to `checkEnemyHit()` - confirmed it was working
2. User provided console output showing hits were being detected
3. Noticed no `takeDamage()` logs despite hit detection working
4. Traced the data flow: raycaster → weapons → input
5. Found the missing property copy in the middle of the chain

**Prevention:**
- ✅ Use TypeScript or JSDoc for type checking
- ✅ Add logging at each step of data transformation
- ✅ Verify object properties are complete after copying/transforming
- ✅ Test integration points between modules thoroughly

### Enemy Hit Detection System

**Hit Detection Algorithm:**

Uses dot product and perpendicular distance for generous hit detection:

```javascript
export function checkEnemyHit(rayDirX, rayDirY, playerX, playerY, maxDistance) {
    for (const enemy of state.enemies) {
        if (!enemy.alive) continue;

        const dx = enemy.x - playerX;
        const dy = enemy.y - playerY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > maxDistance) continue;

        const dirX = dx / distance;
        const dirY = dy / distance;

        // Dot product: 1 = perfect aim, 0 = perpendicular
        const dot = dirX * rayDirX + dirY * rayDirY;

        if (dot > 0.7) {  // Enemy roughly in front
            // Perpendicular distance from ray to enemy
            const perpDist = Math.abs(dirX * rayDirY - dirY * rayDirX) * distance;

            if (perpDist < 0.8) {  // Generous hit radius
                if (distance < closestDist) {
                    closestHit = enemy;
                    closestDist = distance;
                }
            }
        }
    }
    return closestHit;
}
```

**Tuning Notes:**
- Initial dot product threshold of 0.98 was too strict (almost impossible to hit)
- Changed to 0.7 for more forgiving gameplay
- Perpendicular distance of 0.8 provides good balance

### Integration with Weapon System

**All Four Weapons Work with Enemies:**

1. **Pistol**: Hitscan, infinite ammo, reliable damage
2. **Machine Gun**: Rapid hitscan with slight spread
3. **Shotgun**: Multiple pellets (5), wide spread, distance falloff
4. **Rocket Launcher**: Projectile with splash damage to multiple enemies

**Splash Damage Implementation:**

Rockets check all enemies within splash radius on explosion:

```javascript
function handleProjectileExplosion(projectile) {
    if (state.enemies && projectile.splashRadius) {
        for (const enemy of state.enemies) {
            if (!enemy.alive) continue;

            const dx = enemy.x - projectile.x;
            const dy = enemy.y - projectile.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance <= projectile.splashRadius) {
                const distanceFactor = 1 - (distance / projectile.splashRadius);
                const damage = projectile.damage * distanceFactor;
                enemy.takeDamage(damage);
            }
        }
    }
}
```

### Performance Considerations

**Optimizations:**
- Maximum 20 enemies active at once (configurable)
- Enemies beyond 20 units culled (not rendered or updated)
- Enemies behind camera skipped entirely
- Dead enemies removed after 3-second death animation
- Per-column depth testing prevents overdraw

**Frame Rate:**
- Maintains 60 FPS with 6 active enemies
- Raycasting + enemy rendering + AI all complete within 16ms

### Architecture Patterns Used

**1. Separation of Concerns:**
- `enemies.js`: Enemy class, AI logic, spawn system
- `renderer.js`: Enemy rendering, depth sorting, billboarding
- `raycaster.js`: Hit detection integration
- `weapons.js`: Damage application, projectile collision
- `input.js`: Player shooting, damage application

**2. Data Flow:**
```
Player fires → castSingleRay() → checkEnemyHit() → fireWeapon() →
handleShoot() → enemy.takeDamage() → enemy.die() → state.enemiesKilled++
```

**3. Event-Driven Updates:**
- Enemy AI runs in `updateEnemies()` called from main game loop
- Rendering happens in `renderEnemies()` called from player's draw()
- Clean separation between logic and rendering

### Visual Feedback System

**Enemy Rendering Features:**
- Health bars above damaged enemies (green → yellow → red)
- Muzzle flash when enemy shoots (bright yellow circle)
- Death animation (enemy falls to ground as flat ellipse)
- Depth sorting (far to near, painter's algorithm)
- Z-buffering (don't render behind walls)
- Proper 3D perspective scaling

**Console Logging:**
```
✓ Spawned Guard at (5.5, 5.5) - HP: 50, Speed: 2
Guard → PATROL
Guard → ALERT (Player detected!)
Guard → CHASE (Pursuing player!)
Guard → ATTACK (In range!)
Guard hit player for 8 damage! (92 HP remaining)
⚔️ Guard took 18.3 damage! HP: 50.0 → 31.7/50
⚔️ Guard took 22.1 damage! HP: 31.7 → 9.6/50
⚔️ Guard took 17.4 damage! HP: 9.6 → 0.0/50 💀 KILLED!
Guard killed! Total kills: 1
```

### Testing Insights

**Debug Helper:**
```javascript
window.debugEnemies = () => {
    console.log('=== ENEMY STATUS ===');
    state.enemies.forEach((enemy, i) => {
        const dist = Math.sqrt(
            (enemy.x - state.player.x) ** 2 +
            (enemy.y - state.player.y) ** 2
        ).toFixed(1);
        console.log(`${i + 1}. ${enemy.type.name} - HP: ${enemy.hp.toFixed(0)}/${enemy.maxHp} - State: ${enemy.state} - Alive: ${enemy.alive} - Dist: ${dist} units`);
    });
};
```

Call `debugEnemies()` in browser console to inspect all enemy states in real-time.

### Key Takeaways

**What Worked Well:**
✅ Kaplay drawing API for enemy rendering (no sprites needed)
✅ Four-state AI FSM is simple but effective
✅ Billboard rendering integrates perfectly with raycasting
✅ FOV-based detection feels fair and realistic
✅ Extensive logging made debugging much easier

**What Was Challenging:**
❌ Hit detection initially too strict (dot product tuning)
❌ Missing property in object copying caused silent failure
❌ Debugging data flow across 4 modules took careful tracing
❌ Balancing enemy movement speed vs player movement

**Architecture Success:**
> The modular architecture from game-005 proved invaluable. Having enemies, weapons, raycasting, and rendering in separate modules made it easy to debug the missing enemy reference bug by isolating each step of the data flow.

**Phase 3 Complete:** ✅ All 5 enemy types working, AI behaviors functional, weapon integration complete, rendering optimized.

### Phase 4-6 Findings (2026-02-16)

These findings come from reviewing the current `game-006` implementation and its phase docs/changelog.

#### 1) Scene-safe input handlers prevent cross-scene bugs

Issue pattern: Global click/key handlers in menu systems can continue firing after scene changes.

Working pattern (game-006):
- Gate menu actions with a scene check before executing:
  - `if (k.getSceneName() === "menu") { k.go("game"); }`
- This avoids gameplay clicks being interpreted as menu clicks.

Files:
- `game-006/js/menu.js`
- `game-006/CHANGELOG.md`

#### 2) Spawn validation should be mandatory for runtime entities

Issue pattern: Procedural or configured spawns can land inside walls, creating invisible/invalid entities.

Working pattern (game-006):
- Validate tile walkability at spawn time for both enemies and items:
  - Reject spawn when `getTile(x, y) !== 0`
  - Return `null` and log the failure reason
- This gives safe failure behavior and actionable debugging output.

Files:
- `game-006/js/enemies.js`
- `game-006/js/items.js`

#### 3) Gate the update loop until async floor load completes

Issue pattern: Systems update before map/state is initialized, causing transient null/state errors.

Working pattern (game-006):
- Use an explicit `floorLoaded` guard:
  - Start floor load (`loadFloor(1)`), set flag only on completion
  - Early-return in `onUpdate()` until ready
- This keeps startup deterministic and prevents race conditions.

Files:
- `game-006/js/main.js`
- `game-006/js/floor.js`

#### 4) Progression clarity: expose objective state in HUD

Design insight: "Kill all enemies to unlock exit" is clearer when the UI shows remaining count.

Working pattern (game-006):
- Add `Enemies Left` to HUD with color state:
  - Red when enemies remain
  - Green when clear
- Couple this with runtime door spawning when alive enemy count reaches zero.

Files:
- `game-006/js/ui.js`
- `game-006/js/main.js`

#### 5) Large procedural maps require spawn-density tuning, not just size scaling

Issue pattern: Bigger maps alone often reduce engagement density (long downtime between encounters).

Tuning pattern used:
- Reduce map dimensions to improve pacing (`160x160 -> 80x80`)
- Increase enemy baseline and scaling
- Guarantee a nearby-enemy subset on floor start
- Add bonus enemies in larger rooms
- Increase item spawn rate and per-room item cap
- Increase view distance to improve encounter visibility

Files:
- `game-006/js/config.js`
- `game-006/js/procgen.js`
- `game-006/CHANGELOG.md`

#### 6) Keep planning docs synced with implementation values

`game-006/game-plan.md` still describes older targets in several places (for example older map-size/ray-distance assumptions), while current implementation has moved on. For fast-moving game iterations, include a lightweight "current defaults" section in the plan and update it whenever config baselines change.`r`n`r`n---

---

## Game 007: Interactive Fiction Text Adventure (2026-02-19)

### Architecture: DOM-Based Text Engine vs Kaplay

**Design Decision:**
Game 007 uses a pure DOM-based text rendering system instead of Kaplay, despite the game plan originally specifying Kaplay. This is the right call for text-heavy games.

**Why DOM works better for text adventures:**
- ✅ Native text rendering (no manual word-wrap math, just CSS)
- ✅ Scrollable text buffer is trivially a CSS `overflow-y: scroll`
- ✅ Typewriter effect runs on `requestAnimationFrame` without a Kaplay game loop
- ✅ Browser handles accessibility (screen readers, text selection)
- ✅ Simpler module structure — no Kaplay initialization overhead

**Pattern used:**
```javascript
// TextEngine creates DOM elements per line
addLineToBuffer(text, colorClass) {
    const line = document.createElement('div');
    line.className = `text-line ${colorClass}`;
    line.textContent = '';  // Filled by typewriter
    this.textBuffer.appendChild(line);
}
```

**Key Lesson:**
> Kaplay is ideal for sprite/canvas games. For text-heavy interactive fiction, standard DOM + CSS is simpler, more accessible, and equally performant.

---

### Examinable Objects Pattern for Interactive Scenery

**Problem:** Text adventure rooms need interactive scenery (carvings, bookshelves, murals) that isn't a carriable item, but is still examinable and potentially hides secrets.

**Solution:** Add an `examinable` map to room data alongside the items array.

**Room data structure:**
```javascript
{
    id: "library",
    items: ["old_manuscript"],
    examinable: {
        "bookshelf": {
            description: "You notice one section is slightly out of alignment...",
            revealsExit: { direction: "west", roomId: "hidden_passage" },
            aliases: ["bookshelves", "shelves", "shelf"]
        },
        "scroll": {
            description: "The scroll reads: '...'",
            aliases: ["open scroll", "desk"]
        }
    }
}
```

**World method:**
```javascript
examineObject(searchTerm) {
    const room = this.getCurrentRoom();
    for (const [key, obj] of Object.entries(room.examinable)) {
        const match = key.toLowerCase().includes(search) ||
            obj.aliases?.some(a => a.toLowerCase().includes(search));
        if (match) {
            if (obj.revealsExit && !obj.revealed) {
                obj.revealed = true;
                room.exits[obj.revealsExit.direction] = obj.revealsExit.roomId;
            }
            return { description: obj.description, revealedExit: ... };
        }
    }
    return null;
}
```

**Benefits:**
- Scenery stays separate from inventory items
- Aliases allow flexible player input ("shelf", "bookshelves", "west bookshelf" all work)
- `revealsExit` enables hidden passages discovered through exploration
- `revealed` flag prevents double-triggering

---

### Bug: Key Items Never Unlocking Doors (Dead Code Pattern)

**Bug:** `USE iron_key` or `USE bronze_key` printed a generic "You use the Iron Key." but never unlocked any doors.

**Root cause:**
In `parser.js`, `handleItemUse(itemId, targetId)` was only called when `result.target` was truthy:
```javascript
// ❌ BROKEN: handleItemUse only called with a target
if (result.target) {
    this.handleItemUse(itemId, result.target);
}
```

And `inventory.useItem` only sets `result.target` when the item has a `useWith` list that includes the specific target. Keys had empty or missing `useWith`, so `result.target` was always undefined — the key unlock code was **dead code**.

**Fix:** Always call `handleItemUse`, and have it return a boolean indicating whether it handled the interaction:
```javascript
// ✅ FIXED
const specialHandled = this.handleItemUse(itemId, targetId || result.target || null);
if (!specialHandled) {
    this.textEngine.print(result.message);  // Generic fallback
}
```

`handleItemUse` returns `true` if it printed its own message (suppresses generic), `false` to allow generic message.

**Key lesson:**
> When building command handlers that need special-case behavior, always call the special-case handler first and use a return value to control whether the generic fallback runs. Never gate special handling on data that might not be set.

---

### Lock System: Custom Messages and Item Name Display

**Two improvements to the locked exit system:**

**1. Show item name not ID in lock messages:**
```javascript
// ❌ "The way north is locked. You need rope_and_hook."
// ✅ "The way north is locked. You need Rope with Grappling Hook."
const keyName = getItemName(room.locked.requiresKey);
return { success: false, message: `The way ${direction} is locked. You need ${keyName}.` };
```

**2. Custom lock messages for non-key barriers:**
Some "locks" aren't literal locks (e.g., a high window you need to climb). Add an optional `message` field:
```javascript
locked: {
    direction: "north",
    requiresKey: "rope_and_hook",
    message: "The high window is far out of reach. You need something to climb."
}
```
World checks `room.locked.message` first before falling back to the generic format.

---

### Text Adventure World Design: Key Progression Paths

**Pattern for designing interconnected rooms with gated progression:**

Draw out the key chain before writing room descriptions:
```
Player needs:     To get:        Located in:      Which requires:
iron_key       →  temple door  ←  dark_alcove   ←  equip torch (light)
bronze_key     →  library      ←  collapsed_tunnel ← dark_alcove (light)
rope_and_hook  →  upper_balcony ← rope (stream) + hook (armory)
```

**This reveals design requirements before coding:**
- Which rooms MUST have light (dark rooms gating key items)
- Which items must be placed in which rooms for a solvable path
- Whether any items are unreachable (soft-lock check)

**Soft-lock prevention checklist:**
- Every dark room's key item must be reachable with available light sources
- No locked door should require a key that's behind that same door
- Combinable items (rope + hook) must not both be gated by the same lock

---

---

---

## Game 008: Centipede Tower Defense (2026-02-21)

### Bug: Entity Position Not Updating Visually

**Symptom:** Centipede segments appeared frozen at spawn position despite internal state updating correctly. Player ship did not move when arrow/WASD keys were pressed, even though internal coordinate values were changing.

**Root Cause:** `entity.pos` in Kaplay v4000 is a **getter/setter pair**, not a plain Vec2 field. Reading `entity.pos` returns a temporary Vec2 object. Mutating `.x` or `.y` on that temporary object has no effect on the rendered position.

```javascript
// ❌ BROKEN — mutates a throwaway Vec2, no visual effect
ent.pos.x = w.x;
ent.pos.y = w.y;

// ✅ CORRECT — triggers the pos setter, updates rendered position
ent.pos = k.vec2(w.x, w.y);
```

**Prevention:** Always use `entity.pos = k.vec2(x, y)` to move entities. Never use `entity.pos.x = value`.

---

### Bug: Opacity Assignment Silently Ignored

**Symptom:** Invincibility flash effect had no visible effect — `entity.opacity = 0` did nothing.

**Root Cause:** `entity.opacity` is a Kaplay component property that only exists when the entity was created with `k.opacity(initialValue)` in its component list. Without the component, the assignment is silently ignored.

```javascript
// ❌ BROKEN — no opacity component, setting .opacity does nothing
k.add([k.pos(x, y), k.rect(w, h), k.color(r, g, b)]);
entity.opacity = 0;  // silently ignored

// ✅ CORRECT — include k.opacity() so the component is registered
k.add([k.pos(x, y), k.rect(w, h), k.color(r, g, b), k.opacity(1)]);
entity.opacity = 0;  // works
```

**Prevention:** Any entity that will have its `.opacity` changed after creation must include `k.opacity(1)` in its `k.add([...])` component array.

---

### Architecture: Hybrid Canvas + DOM Shop

A shop that needs both quick in-game access and a richer between-wave layout works well as a hybrid:
- **In-game sidebar** (Kaplay canvas): tower buttons drawn as canvas entities with `k.area()` + `onClick()`
- **Between-wave overlay** (DOM): pauses the game, shows full stats table, close button resumes

```javascript
// In-game sidebar (Kaplay canvas)
k.add([k.rect(w, h), k.pos(x, y), k.area(), k.color(...)]);
entity.onClick(() => events.emit('towerTypeSelected', type));

// Between-wave overlay (DOM)
const overlay = document.createElement('div');
overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;...';
document.body.appendChild(overlay);
```

Kaplay canvas buttons are pixel-perfect with the game grid; the DOM overlay can use full CSS layout without z-index conflicts.

---

### Pattern: Tag-Based Temporary Overlay Entities

Decorative entities (range circles, hover highlights) that need easy cleanup should be tagged rather than referenced:

```javascript
function showRangeFor(col, row, range) {
    k.destroyAll('towerRange');
    k.add([
        k.circle(range * TILE_SIZE),
        k.pos(cx, cy),
        k.color(100, 180, 255),
        k.opacity(0.15),
        k.anchor('center'),
        'towerRange',
    ]);
}
// On any cleanup: k.destroyAll('towerRange')
```

No reference variable needed — `k.destroyAll('towerRange')` handles scene restarts and state changes cleanly.

---

### Pattern: Chain-Wide Slow Debuff

For chained enemies (centipede), applying a slow to the entire chain is simpler and feels better than per-segment tracking:

```javascript
// In Centipede class
applySlow(factor, duration) {
    this.slowFactor = factor;   // e.g. 0.4 = 60% slow
    this.slowTimer = duration;
}
// In update():
if (this.slowTimer > 0) {
    this.slowTimer -= dt;
    if (this.slowTimer <= 0) this.slowFactor = 1.0;
}
const effectiveSpeed = this.baseSpeed * this.slowFactor;
```

The visual of the whole centipede crawling slowly is more impactful than individual segments reacting independently.

---

### Pattern: Placement Mode State Flag

UI modes (e.g., tower placement) should be managed with a single module-level flag and a paired ESC cancel:

```javascript
let _placingType = null;
export function enterPlacementMode(type) { _placingType = type; }
export function exitPlacementMode()      { _placingType = null; }

// In main.js
k.onKeyPress('escape', () => { if (_placingType) exitPlacementMode(); });
```

---

---

---

## Game 008: Code Logic Pass — Full Module Review (2026-02-21)

This section captures logic patterns, edge cases, and subtle design decisions observed across all 11 game-008 modules during a full code review.

---

### 1. Smart Bomb Kills Must Snapshot Positions First

**File**: `player.js` — `_detonateSmartBomb()`

When a smart bomb kills all centipede segments, each kill can split the centipede and create new children that inherit the same tile positions. If you call `hitCentipedeAt()` live while iterating, new split children are immediately live and their segments match the same positions from the snapshot — so subsequent calls in the loop naturally kill them too.

The pattern that makes this safe:

```javascript
// Snapshot ALL segment positions first (before any kills trigger splits)
const positions = [];
for (const c of state.centipedes) {
    for (const seg of c.segments) {
        positions.push({ col: seg.col, row: seg.row });
    }
}
// Now kill each snapshot position — split children inherit same positions
for (const { col, row } of positions) {
    hitCentipedeAt(col, row);
}
```

**Key Lesson**: When a kill action creates new entities that share positions with the original, snapshot first and iterate the snapshot. New children will be caught by subsequent hits in the same loop without needing special-case handling.

---

### 2. Spawn Immunity via `growingSteps` Counter

**File**: `centipede.js` — `Centipede.create()` / `hitAt()`

Fresh centipedes spawn with all segments stacked on the same starting tile. Without immunity, a bullet hitting that tile would kill all segments at once before the centipede even starts moving. The solution: track a `growingSteps` countdown equal to `segCount - 1`.

```javascript
// Centipede.create() sets spawn immunity
return new Centipede(k, type, segments, history, dirX, segCount > 1 ? segCount - 1 : 0);

// hitAt() returns false while immune
if (this.growingSteps > 0) return false;
```

`_step()` decrements `growingSteps` each tick. Once it hits 0, the centipede is fully spread and can take damage. Immunity is also signalled visually via an opacity pulse (`_flashTimer`).

**Key Lesson**: For enemies that stack on spawn, use a step-countdown for damage immunity rather than a time-based timer — the countdown naturally synchronises with actual movement.

---

### 3. Module-Level Variables Are NOT Reset Between Scene Restarts

**Files**: `player.js`, `towers.js`, `enemies.js`, `waves.js`, `ui.js`, `shop.js`

Each module uses top-level `let` variables for per-scene state (`_bullets`, `_hoverEnt`, `_placementMode`, etc.). These persist across scene restarts because ES modules are only initialised once. Each `init*()` function must **explicitly reset** these variables:

```javascript
// player.js — explicit reset every scene start
export function initPlayer(k) {
    _invincTimer = 0;
    _flashTimer  = 0;
    _fireTimer   = 0;
    _bullets     = [];
    ...
}
```

`ui.js` additionally uses "last seen" values (`_lastLives`, `_lastScore`, etc.) to avoid redundant text updates. These must also be reset, but `initUI` re-initialises them from `state` on every `_createHUD()` call — so they are correct.

**Key Lesson**: Module-level variables that hold per-scene state MUST be reset inside `init*()`. Forgetting this causes stale data from a previous run to bleed into the new scene.

---

### 4. Dual `onUpdate` Registrations in `towers.js`

**File**: `towers.js` — `initTowers()`

`initTowers()` registers two separate `k.onUpdate()` callbacks — one for tower auto-fire logic and one for the placement hover highlight. Both are registered unconditionally on every scene start. This is safe because `events.clearAll()` is called in `onSceneLeave()`, and Kaplay's own `onUpdate` registrations are also tied to the scene lifecycle (they are automatically removed when the scene exits).

This confirms that **multiple `k.onUpdate()` callbacks on the module level are fine** as long as they are all registered inside the scene init (not at module load time).

---

### 5. `_dealDamage` Loop Has a Hidden Limit

**File**: `towers.js` — `_dealDamage()`

The damage helper applies multiple HP points by calling `hitCentipedeAt` / `hitEnemyAt` in a loop:

```javascript
function _dealDamage(col, row, damage) {
    for (let i = 0; i < damage; i++) {
        if (hitCentipedeAt(col, row)) continue;
        if (hitEnemyAt(col, row)) continue;
        break; // nothing left at this tile
    }
}
```

The `break` exits early when neither call succeeds, preventing wasted iterations. However, this means **overkill damage is silently discarded** — a 40-damage sniper shot against a 1-HP segment only applies 1 damage (the target is gone on the first hit, then the loop breaks). This is the intended behaviour since segments have low HP, but it's a subtle interaction to remember when tuning high-damage towers.

---

### 6. Scatter Tower Uses `pellets` as an Array Slice Count

**File**: `towers.js` — `_fireScatter()`

```javascript
const offsets = [-1, 0, 1];
for (const off of offsets.slice(0, tower.pellets)) {
    ...
}
```

The `offsets` array has 3 entries and `pellets` starts at 3. The T2 upgrade adds 2 more pellets (`pellets += 2`), but `offsets` only has 3 elements — `slice(0, 5)` on a 3-element array just returns all 3. So the upgrade has no visible effect on pellet count beyond 3. This is a latent bug: the upgrade appears to add pellets but the visual/logic cap is `offsets.length` (3).

---

### 7. Shop Overlay Auto-Countdown Uses `setInterval`, Not Kaplay's `k.wait`

**File**: `shop.js` — `openShopOverlay()`

The 15-second auto-close countdown uses `setInterval` (a DOM/browser API), not Kaplay's game-loop time. This means it continues ticking even while the game is paused (`state.isPaused = true`). In practice this is fine for the shop (which itself pauses the game while open), but it's a reminder that **DOM timers are independent of the game's pause state**.

`destroyShopDOM()` properly calls `clearInterval` via `closeShopOverlay()`, and `onSceneLeave` also calls `closeShopOverlay()` — so the interval is always cleaned up.

---

### 8. Wave Completion Requires Both Centipede AND Flea Counts

**File**: `waves.js` — `_checkWaveComplete()`

The wave is considered complete only when:
1. `state.centipedes` is either empty or all entries have 0 segments, AND
2. There are no active fleas in `state.enemies`

Spiders and scorpions do NOT block wave completion. This asymmetry is intentional: fleas drop nodes and can block the spawn area, so they must be cleared. Spiders/scorpions are merely nuisances and are cleared by `_clearLeftoverEnemies()` when the wave ends.

---

### 9. Node March: Destination Occupied = Node Lost (Silent)

**File**: `waves.js` — `_runCleanupSequence()`

When nodes march down one row at wave end, if the destination `(col, newRow)` already has a node or tower, the marching node is silently discarded:

```javascript
} else if (!state.hasNode(n.col, newRow) && !state.hasTower(n.col, newRow)) {
    // Place at new row
    state.setNode(n.col, newRow, nodeData);
    ...
}
// If destination is occupied (tower/node), the node is lost
```

This prevents node pile-ups but means late-game boards with many towers will see node density drop faster than expected. It's correct behaviour, just worth documenting.

---

### 10. `_getPlayerTile()` Reads From Kaplay Entity Tag, Not Shared State

**File**: `enemies.js` — `_getPlayerTile()`

Rather than sharing player position via state or events, `enemies.js` queries the live Kaplay entity:

```javascript
function _getPlayerTile() {
    const ships = _k.get('playerShip');
    if (!ships || ships.length === 0) return null;
    const ship = ships[0];
    return worldToTile(ship.pos.x, ship.pos.y);
}
```

This works because `player.js` calls `_updateShipVisuals()` every frame, keeping the entity's `.pos` in sync with the internal `_shipX / _shipY` values. The pattern avoids coupling `enemies.js` to `player.js` directly, but it relies on the Kaplay entity existing and being current.

**Gotcha**: `k.get('playerShip')` returns an array; only the first element is used. If the player ship is destroyed (game over), `ships.length === 0` and `null` is returned safely.

---

### 11. `state.enemies` Array Is Compacted Each Frame

**File**: `enemies.js` — `initEnemies()` update loop

Dead enemies are not removed immediately on kill — they are flagged `enemy.dead = true` and their visuals are destroyed. A separate filter at the end of the update loop rebuilds the array:

```javascript
const alive = state.enemies.filter(e => !e.dead);
state.enemies.length = 0;
state.enemies.push(...alive);
```

This pattern avoids modifying the array while iterating it (the main loop uses `[...state.enemies]` spread for safety). The trade-off is an allocation per frame, but for the small enemy counts in this game it's negligible.

---

### 12. `goldChanged` Emitted Redundantly After Transactions

**Files**: `towers.js` — `placeTowerAt()`, `sellTowerAt()`, `upgradeTowerAt()`

These functions call `state.earn()` or `state.spend()`, which already triggers `events.emit('goldChanged', ...)` via the state setter. Each function then also explicitly calls `events.emit('goldChanged', state.gold)` a second time. This means the shop panel re-renders twice per transaction — harmless but redundant.

---

### 13. HUD Update Uses Polling + Dirty Check, Not Pure Events

**File**: `ui.js` — `_startUpdateLoop()`

The HUD uses a hybrid pattern: it checks `_lastXxx` vs `state.xxx` every frame and only updates the text entity if something changed. It also subscribes to events for overlays (`gameOver`, `gameWon`, `waveStarted`, `waveComplete`). Both mechanisms are active simultaneously.

The polling approach avoids having to emit events for every property change (e.g., smartBombs is never emitted as an event — it's only polled). This is a pragmatic pattern: use events for complex side effects, use polling for simple display values.

---

### 14. Scatter Upgrade Bug: `pellets` Array Slice Cap

*(Listed as finding #6 above — summary here for quick reference)*

`_fireScatter` uses `offsets.slice(0, tower.pellets)` where `offsets` only has 3 entries. Upgrading `pellets` beyond 3 has no effect. The upgrade definition in `config.js` adds `pellets: 2` at T2, making the total 5 — but visually only 3 shots fire. **Potential fix**: expand `offsets` to 5 entries (e.g., `[-2, -1, 0, 1, 2]`) or clamp the upgrade delta.

---

---

---

## Game 008: Polish, Particles & Production Patterns (2026-02-22)

This section captures the learnings from game-008's v1.0.x polish cycle and architectural patterns not previously documented.

---

### Barrel Rotation via `atan2(dx, -dy)`

Towers that need to rotate a barrel sprite/entity toward a target use this formula:

```javascript
const dx = targetWorld.x - towerWorld.x;
const dy = targetWorld.y - towerWorld.y;
const angleDeg = Math.atan2(dx, -dy) * 180 / Math.PI;
```

The negated `dy` converts from Y-up math to Y-down screen space. Result: 0° = pointing up, 90° = pointing right, 180° = pointing down. Apply with `barrel.angle = angleDeg`.

---

### Particle Burst Pattern (Radial)

Evenly distributed particles with randomness feel natural:

```javascript
const COUNT = 8;
for (let i = 0; i < COUNT; i++) {
    const angle = (i / COUNT) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 60 + Math.random() * 90;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    const p = k.add([k.circle(r), k.pos(cx, cy), k.color(...col), k.opacity(1), 'particle']);
    p.onUpdate(() => {
        p.pos = k.vec2(p.pos.x + vx * k.dt(), p.pos.y + vy * k.dt());
        p.opacity = Math.max(0, p.opacity - k.dt() / lifetime);
        if (p.opacity <= 0) k.destroy(p);
    });
}
```

Key points:
- Add a small random offset to the even angle distribution to prevent mechanical regularity
- Use `k.opacity(1)` in component list so `p.opacity` assignments work
- Destroy the particle when opacity reaches 0 (no leak)

---

### Persistent Flame & Smoke Effect (Per-Tile)

For a permanently burned tile (e.g., a destroyed tower slot), spawn continuous particle controllers:

```javascript
function spawnBurnEffect(k, col, row) {
    const { x, y } = tileToWorld(col, row);

    // Permanent scorched overlay
    k.add([k.rect(TILE_SIZE, TILE_SIZE), k.pos(x, y), k.color(20, 10, 5), k.opacity(0.7), k.z(1), 'burnedOverlay']);

    // Flame controller — fires every 0.10s
    const flame = k.add([k.pos(x, y), 'burnEffect']);
    flame.onUpdate(() => {
        flame._t = (flame._t || 0) + k.dt();
        if (flame._t < 0.10) return;
        flame._t = 0;
        // Spawn a rising orange/yellow particle...
    });

    // Smoke controller — fires every 0.28s (similar pattern, grey, larger, slower)
}
```

The controllers (flame, smoke) are lightweight Kaplay entities with no visuals themselves — they just spawn short-lived child particles on a timer. Tag them (`'burnEffect'`) for cleanup via `k.destroyAll('burnEffect')`.

---

### Click Debounce via `k.wait()`

When a single click should trigger one action but might cascade (e.g., placing a tower opens its popup), use a short debounce:

```javascript
let _clickDebounce = false;

function onTileClick(col, row) {
    if (_clickDebounce) return;

    placeTower(col, row);

    _clickDebounce = true;
    k.wait(0.25, () => { _clickDebounce = false; });
}
```

`k.wait()` integrates with Kaplay's frame timing (respects pause) and is cleaner than `setTimeout` for in-game debouncing.

---

### Chain Mechanic with Visited Set

For chain-lightning or tesla-style effects that jump between targets, use a visited set to prevent infinite loops:

```javascript
function fireChain(startCol, startRow, damage, chainCount) {
    const visited = new Set([`${startCol},${startRow}`]);
    let frontier = [{ col: startCol, row: startRow }];

    for (let chain = 0; chain < chainCount; chain++) {
        const next = findClosestUnvisited(frontier, visited, chainRange);
        if (!next) break;
        visited.add(`${next.col},${next.row}`);
        applyDamage(next.col, next.row, damage);
        spawnArc(frontier[frontier.length - 1], next);  // visual
        frontier.push(next);
    }
}
```

---

### Sniper Piercing: Column-Based Instant Hit

Instead of a projectile, sniper towers find all targets in a column and hit them instantly:

```javascript
function fireSniper(tower) {
    const col = target.col;
    // Find ALL segments in this column within range
    for (const c of state.centipedes) {
        for (const seg of c.segments) {
            if (seg.col === col && inRange(tower, seg)) {
                dealDamage(seg.col, seg.row, tower.damage);
            }
        }
    }
    spawnBeam(tower, col);  // white vertical line
}
```

This avoids projectile collision complexity and feels appropriately powerful.

---

### Smart Bomb: Snapshot Before Kill Loop ⚠️ CRITICAL

When killing all enemies at once may cause splits/spawns during iteration, **snapshot positions first**:

```javascript
function detonateSmartBomb() {
    // 1. Snapshot ALL positions BEFORE any kills
    const positions = [];
    for (const c of state.centipedes) {
        for (const seg of c.segments) {
            positions.push({ col: seg.col, row: seg.row });
        }
    }

    // 2. Kill from snapshot — split children inherit same positions
    //    and will be hit by subsequent iterations
    for (const { col, row } of positions) {
        hitCentipedeAt(col, row);
    }
}
```

If you iterate `state.centipedes` live while killing, splits create new live centipedes mid-loop — unpredictable behavior.

---

### Staggered Column March Effect

For a grid of items that need to descend/march (classic arcade style), stagger per-column with `k.wait()`:

```javascript
const COLS = 24;
const STEP_DELAY = 0.045;  // 45ms per column

for (let col = 0; col < COLS; col++) {
    k.wait(col * STEP_DELAY, () => {
        marchColumn(col);
        playMarchSound(col);  // pitch varies by column for musicality
    });
}
```

Creates a satisfying wave-from-left motion rather than a jarring simultaneous jump.

---

### Map-Based O(1) Tile Lookups

For tile-based games with frequent "is there a tower/node at this tile?" queries, use a `Map` keyed by `"col,row"` strings instead of a 2D array:

```javascript
// In state.js
this._towers = new Map();  // key: "col,row"

hasTower(col, row) { return this._towers.has(`${col},${row}`); }
getTower(col, row) { return this._towers.get(`${col},${row}`); }
setTower(col, row, data) { this._towers.set(`${col},${row}`, data); }
removeTower(col, row) { this._towers.delete(`${col},${row}`); }
```

Benefits: O(1) access, no sparse-array overhead, easy iteration with `.values()`.

---

### Timer-Driven Special Enemy AI

Simple arcade enemies don't need pathfinding — use a per-enemy countdown timer:

```javascript
class SpecialEnemy {
    constructor() {
        this._timer = this.stepInterval;  // e.g. 0.3s
    }

    update(dt) {
        this._timer -= dt;
        if (this._timer <= 0) {
            this._timer = this.stepInterval;
            this._step();
        }
    }

    _step() {
        // Move one tile, change direction, fire, etc.
    }
}
```

The timer-based approach decouples movement from frame rate, makes speed easy to tune, and avoids jitter.

---

### Spawn Immunity via Step Countdown

Enemies that spawn stacked on one tile need immunity to prevent instant kill before spreading:

```javascript
class Centipede {
    constructor(segments) {
        this.growingSteps = segments.length - 1;  // steps until spread
    }

    hitAt(col, row) {
        if (this.growingSteps > 0) return false;  // immune
        // ... normal hit logic
    }

    _step() {
        if (this.growingSteps > 0) this.growingSteps--;
        // ... move logic
    }
}
```

The countdown syncs naturally with actual movement — the entity becomes vulnerable exactly when it finishes spreading. Time-based immunity would be less precise.

---

### Between-Wave DOM Shop + In-Game Kaplay Sidebar (Hybrid UI)

When a game needs both a rich shop screen (between waves) and quick in-game access (during play), a hybrid works well:

- **In-game sidebar**: Kaplay canvas entities with `k.area()` + `onClick()` — pixel-perfect with game grid
- **Between-wave overlay**: DOM `div` with CSS layout, appended to `document.body`

```javascript
// DOM overlay
const overlay = document.createElement('div');
overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;...';
document.body.appendChild(overlay);

// Cleanup on close / scene leave
function closeShop() {
    clearInterval(countdownInterval);
    overlay.remove();
}
k.onSceneLeave(closeShop);
```

Important: DOM timers (`setInterval`) run independently of game pause — always `clearInterval` in `closeShop` and in `onSceneLeave`.

---

### HUD Polling + Dirty Check Pattern

For HUD values that update frequently (score, gold), polling with a dirty-check is simpler than emitting events for every change:

```javascript
let _lastScore = -1;

function _updateLoop() {
    if (state.score !== _lastScore) {
        _lastScore = state.score;
        scoreLabel.text = `SCORE  ${state.score}`;
    }
    // Check other values...
}

k.onUpdate(_updateLoop);
```

Use events for complex side effects (game over overlay, wave banners); use polling for simple display-only values.

---

### `goldChanged` Double-Emit (Anti-Pattern to Avoid)

In game-008, `towers.js` functions (`placeTowerAt`, `sellTowerAt`, `upgradeTowerAt`) call `state.spend()` / `state.earn()` which already emit `goldChanged`, then also manually emit `goldChanged` again. This causes the shop UI to re-render twice per transaction.

**Prevention**: If the state setter already emits the event, don't emit it again in the caller.

---

---

---

---

## Game 009: Chronicles of the Ember Crown — Turn-Based RPG (2026-02-25)

### Architecture: Turn-Based Combat State Machine

Game 009 is a classic turn-based RPG with a party of four heroes. The battle system is built around an explicit state machine in `battle.js` with phases: `idle → player → enemy → resolving → victory → defeat`.

**Why an explicit state machine:**
- Prevents concurrent turns (e.g., player input while enemy is resolving)
- Clear entry/exit conditions for each phase
- Easy to reason about what should happen at any point

```javascript
// Phase guard at the top of every action handler
function _onActionChosen(actor, action) {
    if (_phase !== 'player') return;  // ← Guard prevents double-fire
    _phase = 'resolving';
    // ... resolve action
}
```

**Key insight:** Always check the current phase before processing input. Without the guard, rapid key presses or event re-entrancy can trigger actions mid-resolution.

---

### Pattern: Key Handler Phase Management (commandMenu.js)

The command menu uses a single `_enterPhase()` function as the sole entry point for all menu transitions. This pattern solved "double-fire" bugs where a Space/Enter keypress that confirmed one menu phase would immediately trigger the next.

```javascript
function _enterPhase(phase, extra) {
    _cancelKeyHandlers();   // Always cancel first
    _phase = phase;

    if (phase === 'ability') {
        _renderAbilityMenu();
        _k.wait(0, _registerAbilityKeys);   // ← One-frame defer
    } else if (phase === 'item') {
        _renderItemMenu();
        _k.wait(0, _registerItemKeys);      // ← One-frame defer
    } else if (phase === 'target') {
        _currentTargets = extra ?? [];
        _renderTargetMenu();
        _k.wait(0, _registerTargetKeys);    // ← One-frame defer
    }
}
```

**Critical detail:** Key registration is deferred by one frame (`_k.wait(0, fn)`) whenever a phase is entered via a keypress. Without the defer, the Space/Enter that confirmed "Magic" would immediately confirm the first ability.

**Pattern rules:**
- Cancel all existing key handlers before entering a new phase
- Defer key registration by one frame for phases reached via keypress
- Never register keys from inside a key handler — always route through `_enterPhase`

---

### Pattern: `_done` Action Type for Inline Enemy Abilities

Some enemy abilities (Dragon fire breath, Lich King Death Curse) resolve all their effects inline in the AI function, then return a sentinel action object instead of a real action. The `_resolveAction` dispatcher handles this cleanly:

```javascript
// Enemy AI performs multi-target effect inline, then signals "done"
if (enemy.name === 'Dragon' && Math.random() < 0.35) {
    aliveParty.forEach(t => {
        const dmg = _magDmg(enemy, t, 1.6, 'fire');
        _applyDamage(t, dmg);
    });
    return { type: '_done' };  // ← No-op sentinel
}

// Dispatcher skips resolution and just waits
} else if (action.type === '_done') {
    _k.wait(0.6, done);
}
```

**Benefit:** Avoids creating special cases in the resolver. Inline complex abilities stay in the AI function where they belong; the resolver only handles the "continue turn" callback timing.

---

### Pattern: Branching Journey Map (Slay-the-Spire style)

Game 009 introduced a procedurally generated branching map (v0.4.0) as an alternative to linear encounter sequencing.

**Module split:** Map generation is separated into two modules:
- `mapGen.js` — pure graph generation, no Kaplay dependency, no circular imports
- `mapPanel.js` — Kaplay rendering and keyboard interaction

Separating generation from rendering means `state.js` can call `generateMapGraph()` on reset without importing Kaplay.

**Graph structure:**
```javascript
// 7 columns: Village → 5 branching cols → Boss
// Node: { id, col, row, type, encounterIdx, label, visited, available }
// Edges: [ [fromId, toId], ... ]
```

**Tiered encounter pools per column:**
```javascript
const colPools = [
    null,               // col 0 — start village
    tierPool(0, 1),     // col 1 — early (easy enemies)
    tierPool(0, 3),     // col 2 — early-mid
    tierPool(2, 5),     // col 3 — mid
    tierPool(4, 7),     // col 4 — mid-hard
    tierPool(6, 9),     // col 5 — hard (pre-boss)
    null,               // col 6 — boss
];
```

This creates natural difficulty progression without hand-crafting every run.

**Guarantee no orphan nodes:** After building edges row-by-row, ensure every destination node has at least one incoming edge:
```javascript
for (const t of toSorted) {
    if (!reached.has(t.id)) {
        // Connect nearest source to guarantee reachability
        edges.push([nearest.id, t.id]);
    }
}
```

---

### Pattern: Map Panel Key Defer (One-Frame Rule)

The map panel defers key registration by one frame after opening:

```javascript
export function showMapPanel(onNodeChosen) {
    _buildUI();
    // Defer so the Space/Enter that closed the victory screen
    // doesn't immediately confirm a map choice.
    _k.wait(0, _attachKeys);
}
```

This is the same pattern as the command menu — any overlay opened by a keypress must defer input registration by at least one frame.

**General rule:**
> Any UI panel opened via keypress must use `_k.wait(0, registerKeys)` to defer input registration. Forgetting this causes the opening keypress to immediately trigger an action in the new panel.

---

### Pattern: Line Rendering via Thin Rotated Rect

Kaplay v4000 has no native `drawLine` for persistent entities. Game 009 draws map edges as thin rotated rectangles:

```javascript
function _drawLine(x1, y1, x2, y2, col, opa) {
    const dx  = x2 - x1;
    const dy  = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;

    k.add([
        k.pos(cx, cy),
        k.rect(len, 2),       // length × 1px thick
        k.color(...col),
        k.opacity(opa),
        k.anchor('center'),
        k.rotate(angle * (180 / Math.PI)),
        k.z(MAP_Z + 3),
        'mapOverlay',
    ]);
}
```

`Math.atan2(dy, dx)` gives the angle in radians; Kaplay's `k.rotate()` takes degrees, so multiply by `180 / Math.PI`.

---

### Pattern: Animated Overlay via `onUpdate` on a Dummy Entity

For persistent per-frame animation (pulsing glow) tied to an overlay's lifetime, attach `onUpdate` to a dummy invisible entity that is part of the overlay tag group:

```javascript
// Invisible pulse controller entity
const pulseEnt = _add(k.pos(0, 0), k.rect(0, 0), k.color(0,0,0), k.opacity(0), k.z(MAP_Z));
pulseEnt.onUpdate(() => {
    _pulseTimer += _k.dt();
    const alpha = (Math.sin(_pulseTimer * Math.PI * 2) + 1) / 2;
    for (const { ent } of _pulseCursors) {
        ent.opacity = 0.15 + alpha * 0.35;
    }
});
```

When `k.destroyAll('mapOverlay')` is called to close the panel, the pulse controller is destroyed automatically — no manual cleanup needed.

---

### Pattern: Sprite Flip via `k.scale(-1, 1)`

To mirror a sprite horizontally (face right instead of left), use `k.scale(-1, 1)` as a component. This avoids needing separate left/right sprite sheets:

```javascript
const sprite = k.add([
    k.sprite(def.sprite, { width: heroW, height: heroH }),
    k.scale(def.flip ? -1 : 1, 1),  // ← Horizontal mirror
    k.anchor('center'),
    k.blend('add'),
    // ...
]);
```

`k.blend('add')` makes black backgrounds on JPEG sprites invisible — the sprite blends additively with the background so black pixels disappear.

---

### Pattern: Sprite Animation via `onUpdate` (No `k.tween`)

Game 009 implements three animation helpers in `battleRenderer.js` using `onUpdate` + manual timer, since `k.tween` is unconfirmed in Kaplay v4000:

**Hit flash** (red tint then restore):
```javascript
function _flashSprite(sprite) {
    let timer = 0;
    const orig = [sprite.color.r, sprite.color.g, sprite.color.b];
    const flashColor = isWhiteTint ? [255, 80, 80] : [255, 255, 255];

    const handle = sprite.onUpdate(() => {
        timer += _k.dt();
        if (timer < 0.075) sprite.color = _k.rgb(...flashColor);
        else { sprite.color = _k.rgb(...orig); handle.cancel(); }
    });
}
```

**Attack slide** (move forward then return):
```javascript
function _slideSprite(sprite, dx) {
    const origin = { x: sprite.pos.x, y: sprite.pos.y };
    let timer = 0;
    const DUR = 0.18;

    const handle = sprite.onUpdate(() => {
        timer += _k.dt();
        const t = Math.min(timer / DUR, 1);
        const offset = t < 0.5
            ? dx * (t / 0.5)
            : dx * (1 - (t - 0.5) / 0.5);
        sprite.pos = _k.vec2(origin.x + offset, origin.y);
        if (t >= 1) { sprite.pos = _k.vec2(origin.x, origin.y); handle.cancel(); }
    });
}
```

**Shudder/shake** (decaying oscillation):
```javascript
function _shudderSprite(sprite) {
    const origin = { x: sprite.pos.x, y: sprite.pos.y };
    let timer = 0;
    const DUR = 0.25, AMP = 6;

    const handle = sprite.onUpdate(() => {
        timer += _k.dt();
        const t = Math.min(timer / DUR, 1);
        const offset = Math.sin(timer * 80) * AMP * (1 - t);  // decaying sin
        sprite.pos = _k.vec2(origin.x + offset, origin.y);
        if (t >= 1) { sprite.pos = _k.vec2(origin.x, origin.y); handle.cancel(); }
    });
}
```

Always call `handle.cancel()` when done to prevent stale handlers.

---

### Pattern: Per-Entity Cleanup Tag (`enemySlot_${id}`)

When multiple entities belong to a single logical object (sprite + HP bar + label), tag them all with a unique per-instance tag so they can be destroyed together:

```javascript
const etag = `enemySlot_${enemy.id}`;

k.add([k.sprite(enemy.type, ...), 'enemySprite', etag]);
k.add([k.text(enemy.name, ...), 'enemySprite', etag]);
k.add([k.rect(hpBarW, 8), ..., 'enemySprite', etag]);  // HP bar bg
k.add([k.rect(hpBarW, 8), ..., 'enemySprite', etag]);  // HP bar fill

// On death — removes sprite, label, and HP bar in one call
k.destroyAll(`enemySlot_${combatant.id}`);
```

Benefits: No need to track individual entity references; no risk of orphaned visual elements.

---

### Pattern: New Game+ via `state.newGamePlus()`

Game 009 v0.5.0 introduced NG+ — replay with carried-over party levels and escalating enemy difficulty. The implementation pattern:

```javascript
newGamePlus() {
    // 1. Snapshot the party (levels, stats, HP restored)
    const savedParty = this._party.map(m => ({
        ...m,
        statusEffects: [],
        buffs: {},
        isKO: false,
        hp: m.maxHp,   // ← Full heal on carry-over
        mp: m.maxMp,
    }));
    const prevMultiplier = this.ngPlusMultiplier;

    // 2. Full reset (map, inventory, gold, lives all fresh)
    this.reset();

    // 3. Restore carry-over values
    this.ngPlusMultiplier = prevMultiplier * 1.35;
    this._party = savedParty;
}
```

**Enemy scaling applied at encounter start** (not at definition time):
```javascript
function _scaledEnemy(type) {
    const def = ENEMY_DEFS[type];
    const m = state.ngPlusMultiplier;
    if (m === 1.0) return { ...def, type };  // No-op for first run
    return {
        ...def, type,
        hp:  Math.round(def.hp  * m),
        atk: Math.round(def.atk * m),
        def: Math.round(def.def * m),
        mag: Math.round(def.mag * m),
    };
}
```

**Key insight:** Apply NG+ scaling dynamically at encounter start rather than mutating ENEMY_DEFS. This keeps the config data clean and lets scaling compound correctly across multiple NG+ cycles.

**Win screen guard (`_gameWon` flag):**
The scene-level R key (restart) must not fire while the win screen is up. Add a dedicated flag:
```javascript
let _gameWon = false;

k.onKeyPress('r', () => {
    if (_gameWon) return;  // ← Win screen handles its own R/N keys
    // ... normal restart
});
```

---

### Bug: `opacity(0)` on Border Entity Hides Outline

**Bug (Phase 1 fix):** A border entity was created with `k.opacity(0)` to try to make its fill transparent while keeping its `k.outline()` visible. This silently hides the outline too.

**Root cause:** `k.opacity(0)` makes the entire entity invisible, including its outline.

**Fix:** Either:
- Use an opaque fill with matching background color (effectively invisible fill)
- Or separate the fill entity from the outline entity (two entities, one fill-only, one outline-only)

---

### Pattern: Save/Load with `load()` → `reset()` First

The `state.load()` pattern calls `this.reset()` before applying saved data. This ensures all fields have valid defaults before any saved values are applied, preventing partial-load corruptions if the save format evolves:

```javascript
load() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    try {
        const data = JSON.parse(raw);
        this.reset();                    // ← Establish all defaults first
        this._score = data.score ?? this._score;  // Then override with saved
        // ...
        return true;
    } catch (e) {
        console.warn('Save load failed:', e);
        return false;  // Graceful failure — game continues with default state
    }
}
```

---

### RPG-Specific Design Patterns

**Status effect as object with `turnsLeft`:**
```javascript
member.statusEffects.push({ type: 'poison', turnsLeft: 4 });
// At end of round:
poison.turnsLeft--;
if (poison.turnsLeft <= 0) remove it;
```

**Buff as object with turn countdown (not a flag):**
```javascript
// Apply: actor.buffs.atkUp = 3 (lasts 3 turns)
// Tick:  for (const [buff, turns] of Object.entries(c.buffs)) { c.buffs[buff] = turns - 1; }
// Check: attacker.atk * (attacker.buffs.atkUp ? 1.5 : 1)
```

**Defending half-damage — clear on turn, not on hit:**
```javascript
function _doDefend(actor, done) {
    actor.buffs.defending = 1;   // Set on defend action
    // ... in _tickStatusEffects:
    if (buff === 'defending') delete c.buffs[buff];  // Clear at end of round
}
```

**Revive rebuilds turn order:**
When a revived party member is added back, the turn order must be rebuilt:
```javascript
} else if (item.effect === 'revive') {
    t.isKO = false;
    t.hp = Math.max(1, Math.floor(t.maxHp * (item.amount / 100)));
    state.turnOrder = _buildTurnOrder();  // ← Include revived member
}
```

**XP split only among survivors:**
```javascript
awardXP(total) {
    const share = Math.floor(total / this.aliveParty.length);
    for (const member of this.aliveParty) { ... }
}
```

---

### Lessons Learned

**Sprite rendering insights:**
- Use `k.blend('add')` for JPEG-background sprites — additive blend makes black invisible without needing transparent PNGs
- Use `k.scale(-1, 1)` to mirror sprites for characters facing the wrong direction
- Per-enemy tags (`enemySlot_${id}`) allow one-call cleanup of all related entities
- 2-column party layout (front/back row at different sizes) conveys depth without 3D

**Procedural map design:**
- Separating map generation (`mapGen.js`) from rendering (`mapPanel.js`) prevents circular imports
- Tiered encounter pools per column create natural difficulty curves automatically
- Always guarantee every destination node has an incoming edge to prevent soft-locks
- Diamond = village, circle = battle, H = rest, $ = shop, * = boss (text glyphs as node icons)

**Key handler management:**
- The one-frame defer rule (`k.wait(0, registerKeys)`) is essential for any overlay opened by a keypress
- A single `_enterPhase()` entry point with `_cancelKeyHandlers()` first prevents handler accumulation
- `_ifActive(fn)` wrapper blocks input while paused: `return (...args) => { if (!state.isPaused) fn(...args); }`

**Turn-based combat architecture:**
- State machine phases prevent concurrent turn processing
- `_done` action type lets inline enemy abilities skip the resolver cleanly
- Back-navigation in sub-menus (`_pendingItemId`/`_pendingAbilityId`) enables full depth-first menu traversal with proper back-steps

---

## Game 010: Tiny Town — City Builder Sandbox (2026-02-25)

### Architecture: Grid-Based Placement with Build Panel

Game 010 is a cozy city builder sandbox. The grid is the primary play surface; the right panel is a persistent build tool selector.

**Module layout:**
| File | Responsibility |
|------|---------------|
| `main.js` | Grid rendering, placement logic, hover highlight, drag-to-paint |
| `config.js` | Grid dims (24×16, TILE_SIZE=40), BUILDINGS defs, PANEL_WIDTH |
| `state.js` | Score, gold, 2D grid array (`state._grid[row][col]`), selectedTool |
| `ui.js` | Top HUD bar, right build panel with clickable tool buttons |
| `sounds.js` | Per-building-type placement sounds + "no gold" buzz |

---

### Pattern: 2D Grid State as Plain Array

The entire town is stored as a 2D array of strings (or null):

```javascript
// state.js
this._grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(null));

getTile(col, row) { return this._grid[row][col]; }
setTile(col, row, type) { this._grid[row][col] = type; }
```

Keeping the grid state separate from Kaplay entities makes reset trivial and allows future save/load via JSON.stringify.

---

### Pattern: Tile Entity Map for Redraws

Grid tile visuals are tracked by a `tileEntities` map keyed `"col,row"` → array of Kaplay entities. On redraw, old entities are destroyed and new ones created:

```javascript
function drawTile(col, row, type) {
    const key = `${col},${row}`;
    if (tileEntities[key]) {
        tileEntities[key].forEach(e => e.destroy());
    }
    if (!type) { delete tileEntities[key]; return; }
    // ... create new bg + label entities, store in tileEntities[key]
}
```

This avoids tracking individual entity references in state and keeps rendering fully derived from state.

---

### Pattern: Drag-to-Paint with Last-Placed Deduplication

Holding mouse down and dragging paints multiple tiles. A `lastPlacedKey` string prevents re-placing on the same tile during a single drag stroke:

```javascript
let isMouseDown = false;
let lastPlacedKey = null;

k.onMousePress('left', () => { isMouseDown = true; lastPlacedKey = null; /* place */ });
k.onMouseRelease('left', () => { isMouseDown = false; lastPlacedKey = null; });

k.onUpdate(() => {
    if (!isMouseDown) return;
    const key = `${col},${row}`;
    if (key !== lastPlacedKey) { placeTile(col, row); lastPlacedKey = key; }
});
```

Without `lastPlacedKey`, hovering over one tile while holding would repeatedly spend gold each frame.

---

### Pattern: Screen-to-Grid Coordinate Conversion

```javascript
function screenToGrid(wx, wy) {
    const col = Math.floor((wx - GRID_OFFSET_X) / TILE_SIZE);
    const row = Math.floor((wy - GRID_OFFSET_Y) / TILE_SIZE);
    return { col, row };
}

function isValidTile(col, row) {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}
```

Always validate with `isValidTile` before using col/row — mouse can be over the panel or HUD.

---

### Pattern: Build Panel Tool Buttons with Live Highlight

Panel buttons are Kaplay `k.area()` entities. The `selectedToolChanged` event updates all button backgrounds:

```javascript
events.on('selectedToolChanged', (tool) => {
    for (const [key, bg] of Object.entries(toolButtons)) {
        bg.color = k.Color.fromArray(key === tool ? COLORS.accent : [40, 40, 60]);
    }
});
```

`k.Color.fromArray([r, g, b])` converts a plain array to a Kaplay Color object for direct assignment to `entity.color`.

---

---

---

---

## Game 011: Nonogram Fleet (2026-02-26)

### Bug: `entity.onUpdate()` Returns a `KEventController`, Not a Function ⚠️ CRITICAL

**Symptom:** `off is not a function` error thrown inside a self-cancelling banner animation. The banner displayed correctly but crashed when it tried to stop its own update callback.

**Root Cause:** `entity.onUpdate(fn)` in Kaplay v4000 returns a **`KEventController` object**, not a bare function. The correct way to cancel it is `.cancel()`, not calling the return value directly.

```javascript
// ❌ BROKEN — off is an object, not a function
const off = banner.onUpdate(() => {
    if (t >= duration) { off(); k.destroy(banner); }  // TypeError: off is not a function
});

// ✅ CORRECT — use .cancel() on the returned controller
const ctrl = banner.onUpdate(() => {
    if (t >= duration) { ctrl.cancel(); k.destroy(banner); }
});
```

**Note:** `k.onUpdate(fn)` at the scene level also returns a `KEventController` — the same rule applies. Only `events.on(fn)` (the custom EventBus) returns a plain unsubscribe function.

**Prevention:** Name the return value `ctrl` (not `off` or `unsub`) to signal it's a controller object, and always use `.cancel()` to stop it.

---

---

---

## Game 012: Arcana Pull — Card-Based Auto Battler / Gacha (2026-03-03)

### Overview

Game 012 is a card-based auto battler with a gacha pull system built around the 78-card tarot deck. Five phases were completed: scaffold, gacha system, collection/party builder, auto battler, and "The Reading" (omen system). Key architectural patterns from earlier games were refined here, and several new patterns were introduced.

---

### Gacha / Pity System Implementation

**Pattern: weighted random rarity with pity guarantee**

Pre-index cards by rarity and pre-calculate total weight at module load time — O(1) per pull instead of scanning all 78 cards:

```javascript
// Pre-index at load time
const RARITY_POOL = Object.entries(RARITY).map(([key, def]) => ({
    rarity: key, weight: def.pullWeight,
}));
const TOTAL_WEIGHT = RARITY_POOL.reduce((s, r) => s + r.weight, 0);
const CARDS_BY_RARITY = {};
for (const r of Object.keys(RARITY)) {
    CARDS_BY_RARITY[r] = CARD_DEFS.filter(c => c.rarity === r);
}

function _rollRarity(forceLegendary = false) {
    if (forceLegendary) return 'LEGENDARY';
    let roll = Math.random() * TOTAL_WEIGHT;
    for (const { rarity, weight } of RARITY_POOL) {
        roll -= weight;
        if (roll <= 0) return rarity;
    }
    return 'COMMON'; // fallback
}
```

**10-pull guarantee**: On the last card of a 10-pull, if no Rare+ appeared yet, force minimum Rare:

```javascript
if (i === 9 && !hasRarePlus) {
    if (rarity === 'COMMON' || rarity === 'UNCOMMON') rarity = 'RARE';
}
```

---

### localStorage Persistence Pattern

**Save party by UID, restore by lookup** — store only uid references for party, restore full objects from collection on load:

```javascript
// Save — store uid array, not full card objects
const save = {
    collection: state.collection,
    party: state.party.map(c => c.uid),   // uid references only
    gems: state.gems,
    pullCount: state.pullCount,
};
localStorage.setItem(STORAGE_KEY, JSON.stringify(save));

// Restore — re-link uids to collection objects
const partyCards = save.party
    .map(uid => state.collection.find(c => c.uid === uid))
    .filter(Boolean);  // drops any uid that no longer exists in collection
if (partyCards.length > 0) state.setParty(partyCards);
```

**Guard against load being called twice** with a `_loaded` flag:

```javascript
let _loaded = false;
export function initGacha() {
    if (_loaded) return;
    _loaded = true;
    loadCollection();
}
```

Each scene calls `initGacha()` at its top — the guard makes it safe to call multiple times.

---

### Sprite Asset Loading Pattern

When every entity in a large roster (78 cards) needs a sprite, loop over the definition array at init time:

```javascript
const CARD_IMG_BASE = 'res/tarot/cards/';
for (const card of CARD_DEFS) {
    k.loadSprite(card.img, `${CARD_IMG_BASE}${card.img}.jpg`);
}
```

Card definitions carry an `img` key that matches the filename — no separate asset manifest needed.

---

### Animation State Machine in `onUpdate`

Game-012 uses a multi-stage animation state machine entirely within `k.onUpdate()` — no Kaplay tweens, no external animation library. States advance by timer and set `entity.pos = k.vec2(...)` each frame.

**Gacha summon flow:** `idle → appearing → shaking → reveal`

```javascript
let animState = 'idle';
let animTimer = 0;

k.onUpdate(() => {
    const dt = k.dt();
    animTimer += dt;

    if (animState === 'appearing') {
        const t = Math.min(animTimer / 0.4, 1);
        const eased = 1 - Math.pow(1 - t, 3);  // ease-out cubic
        cardBack.pos = k.vec2(CARD_X, startY + (CARD_Y - startY) * eased);
        cardBack.opacity = eased;
        if (animTimer >= 0.4) { animState = 'shaking'; animTimer = 0; }

    } else if (animState === 'shaking') {
        const intensity = (animTimer / 0.7) * 8;
        cardBack.pos = k.vec2(
            CARD_X + (Math.random() - 0.5) * intensity * 2,
            CARD_Y + (Math.random() - 0.5) * intensity * 2,
        );
        if (animTimer >= 0.7) _showReveal(currentCard);
    }
});
```

**Key lesson**: A plain timer in `onUpdate` with named states is sufficient for multi-stage card reveal animations. Ease-out cubic (`1 - Math.pow(1-t, 3)`) gives a smooth drop-in feel.

---

### Sunburst Effect via Custom `draw()` Component

A rotating sunburst behind a card reveal is cleanly implemented as a custom component with a `draw()` method. This avoids creating and destroying ray entities every frame:

```javascript
k.add([
    k.pos(CARD_X, CARD_Y),
    k.z(3),
    k.opacity(1),
    {
        id: 'sunburst',
        draw() {
            if (burstOpacity <= 0) return;
            k.pushTransform();
            k.pushRotate(burstAngle);
            for (let i = 0; i < BURST_RAYS; i++) {
                const a = (i / BURST_RAYS) * Math.PI * 2;
                const aOff = Math.PI / BURST_RAYS;
                k.drawPolygon({
                    pts: [
                        k.vec2(Math.cos(a - aOff * 0.35) * BURST_INNER, Math.sin(a - aOff * 0.35) * BURST_INNER),
                        k.vec2(Math.cos(a) * BURST_OUTER,               Math.sin(a) * BURST_OUTER),
                        k.vec2(Math.cos(a + aOff * 0.35) * BURST_INNER, Math.sin(a + aOff * 0.35) * BURST_INNER),
                    ],
                    color: k.Color.fromArray([255, 210, 60]),
                    opacity: burstOpacity * 0.35,
                });
            }
            k.popTransform();
        },
    },
]);
```

`burstAngle` increments each frame; `burstOpacity` lerps toward a target. `k.pushTransform()` / `k.popTransform()` scope the rotation to the sunburst only.

**Key lesson**: Use a custom `draw()` component for procedural effects that repeat every frame. No entity creation overhead; `k.pushTransform()` / `k.popTransform()` cleanly isolate transform state.

---

### Particle Pool: Manual Lifetime + Gravity

A simple manual particle pool — no Kaplay particle system — gives full control:

```javascript
const particles = [];

function _spawnParticles(glowColor) {
    for (let i = 0; i < 40; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 80 + Math.random() * 220;
        const life  = 0.5 + Math.random() * 0.6;
        const e = k.add([
            k.pos(CARD_X, CARD_Y),
            k.rect(3 + Math.random() * 7, ...),
            k.color(...glowColor),
            k.opacity(1),
            k.z(9),
            'particle',
        ]);
        particles.push({ e, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, maxLife: life });
    }
}

// In onUpdate:
for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { p.e.destroy(); particles.splice(i, 1); continue; }
    p.e.pos = k.vec2(p.e.pos.x + p.vx * dt, p.e.pos.y + p.vy * dt);
    p.vy   += 120 * dt;         // gravity
    p.e.opacity = (p.life / p.maxLife) ** 2;  // quadratic fade
}

// Cleanup on scene leave:
k.onSceneLeave(() => { for (const p of particles) p.e.destroy(); particles.length = 0; });
```

**Key lesson**: Iterate backwards when splicing a live array during iteration. Clean up particle entities explicitly in `onSceneLeave`.

---

### Multi-Card Reveal Queue

For a 10-pull that reveals cards one at a time, store pending cards in an array and advance after a short delay:

```javascript
let pendingCards = [];
let currentCard  = null;

function doTenPull() {
    const results = pullTen();
    if (!results) return;
    pendingCards = results.slice(1);   // queue remaining 9
    _startSummon(results[0]);          // start first immediately
}

// In reveal state:
} else if (animState === 'reveal') {
    animTimer += dt;
    if (pendingCards.length > 0 && animTimer >= 0.6) {
        _startSummon(pendingCards.shift());  // auto-advance after 0.6s
    }
    // If no pending cards, stay in reveal until next pull
}
```

---

### "New Run Only" Reset Guard

When a hub scene both loads saved data and handles new runs, guard the reset with a collection-empty check:

```javascript
k.scene('game', () => {
    initGacha();   // loads from localStorage
    if (state.collection.length === 0) state.reset();  // only reset if no save
    // ...
});
```

This prevents wiping a saved run when the player navigates back to the hub from battle.

---

### Tick-Based Auto Battle Architecture

The battle loop is timer-driven, not frame-driven. A single `onUpdate` accumulates `dt` until a tick fires:

```javascript
let tickTimer = 0;

k.onUpdate(() => {
    if (battle.phase !== 'fighting') return;
    tickTimer += k.dt();
    if (tickTimer < BATTLE_TICK_S) return;
    tickTimer -= BATTLE_TICK_S;  // subtract rather than reset, prevents drift
    _runTick();
});
```

**`_makePartyCombatant`** snapshots card stats into a fresh combatant object each battle start, applying omen modifiers at that point:

```javascript
function _makePartyCombatant(card) {
    const omen = state.activeOmen;
    let atk = card.atk;
    let spd = card.spd;
    if (omen?.id === 'blaze')    atk = Math.round(atk * 1.2);
    if (omen?.id === 'weakened') atk = Math.round(atk * 0.8);
    if (omen?.id === 'clarity')  spd += 1;
    if (omen?.id === 'slowed')   spd = Math.max(1, spd - 1);
    return { ...card, maxHp: card.hp, currentHp: card.hp, atk, spd, shielded: false, slowed: 0 };
}
```

Snapshotting on battle start means mid-battle omen changes don't retroactively affect stats — a deliberate design choice.

---

### Omen / Reading System: Instant vs Multi-Wave Effects

Some blessings are one-shot (heal, grant item) while others persist for 5 waves. The reading scene distinguishes them with an `instant: true` flag:

```javascript
function _applyInstantEffect(omen) {
    if (omen.id === 'mending') {
        state.applyOmen({ ...omen, instant: true });
        return;
    }
    if (omen.id === 'fortune') {
        if (state.items.length < MAX_ITEMS) {
            const item = LEGENDARY_ITEMS[Math.floor(Math.random() * LEGENDARY_ITEMS.length)];
            state.addItem(item);
        }
        state.applyOmen({ ...omen, instant: true });
        return;
    }
    state.applyOmen(omen);  // persistent omen
}
```

`state.applyOmen` checks for `instant` and skips setting `omenWavesLeft`, so the HUD never shows a duration for instant effects.

---

### Scene Refresh via `k.go('game')`

Items used from the hub need to refresh the UI without a full game reset. The simplest approach: go to the same scene:

```javascript
ibtn.onClick(() => {
    state.useItem(item.id);
    events.clearAll();
    k.go('game');  // reload hub scene — re-reads state.items
});
```

Since `initGacha()` is guarded by `_loaded`, re-entering the hub scene doesn't re-load from localStorage. The state is current in memory, so the new scene render picks up the updated items array.

---

### Battle → Reading Scene Handoff

When a wave that triggers a reading ends, redirect the result overlay to the reading scene instead of back to the hub:

```javascript
// In battle result overlay setup
const isReadingWave = state.isReadingWave(state.wave);
const continueScene = isReadingWave ? 'reading' : 'game';

contBtn.onClick(() => {
    events.clearAll();
    k.go(continueScene);
});
k.onKeyPress('enter', () => { events.clearAll(); k.go(continueScene); });
```

`state.isReadingWave(n)` checks `READING_WAVES.includes(n)`. The reading scene always returns to `game` when confirmed, completing the loop: battle → reading → hub.

---

### `events.clearAll()` as Scene Boundary Contract

Every scene transition uses `events.clearAll()` immediately before `k.go(...)`. This became the consistent pattern across all scenes in game-012:

```javascript
// Pattern used everywhere:
events.clearAll();
k.go('targetScene');

// Also in onSceneLeave:
k.onSceneLeave(() => events.clearAll());
```

This replaces the earlier per-event unsubscribe callback pattern from game-005. `clearAll()` is simpler when the entire event graph is scene-scoped.

---

### Inline Import for Sounds

In scenes where the sound module is imported conditionally (to avoid circular dep issues), use dynamic `import()`:

```javascript
import('./sounds.js').then(s => s.playCardFlip());
```

This defers the sound call without blocking the animation frame. Used in gacha.js where `sounds.js` couldn't be statically imported at the top.

---

**Document Version**: 2.3
**Last Updated**: 2026-05-21
**Games Covered**: 001-023
**Total Lines Analyzed**: ~60,000+
**Latest Enhancement**: Games 013-023 — three.js as a third engine (r165 via import map), Phaser multi-scene Boot/Preload/Game/UI pattern, DOM-canvas CRT overlay, software raycasting in Phaser

---

## Games 013–023 — New Patterns (2026-05-21)

This batch adds **three.js** as a third engine alongside Kaplay and Phaser, plus several cross-cutting patterns worth pulling out.

### Three.js arrives (games 014, 018, 023)

Three games in this batch use three.js for true 3D. We do **not** vendor three.js under `lib/` — it ships from a CDN by version pin. Three loading patterns appear, in increasing order of cleanliness:

1. **Global script tag (game-014, three r128)** — `<script src="https://cdnjs.cloudflare.com/.../three.min.js">`, then code uses the global `THREE.*`. Works but locks out ES modules and `examples/jsm/` addons. Do not copy for new games.
2. **Inline ES module URL in every file (game-018, three r165)** — every module starts with `import * as THREE from 'https://cdn.jsdelivr.net/.../three.module.js'`. Works, but bumping the version requires a project-wide find/replace.
3. **Import map (game-023, three r165) — the recommended pattern** — `index.html` declares an import map that aliases `"three"` to the CDN URL, and every module writes `import * as THREE from 'three'`. Version is pinned in one place.

```html
<script type="importmap">
{
    "imports": {
        "three": "https://unpkg.com/three@0.165.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.165.0/examples/jsm/"
    }
}
</script>
```

Full reference: [threejs/threejs-api.md](../threejs/threejs-api.md).

### Three.js render loop — same shape in all three games

```js
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);   // cap — critical
    update(dt);
    renderer.render(scene, camera);
}
animate();
```

The `Math.min(clock.getDelta(), 0.05)` cap is non-optional. A backgrounded tab returns one giant `getDelta()` on first frame and physics goes through walls. Both game-018 and game-023 cap at 0.05–0.1s.

### Three.js resize — `updateProjectionMatrix()` is the silent killer

```js
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();        // forgetting this = silent stretching
    renderer.setSize(window.innerWidth, window.innerHeight);
});
```

Forgetting `updateProjectionMatrix()` is the equivalent of Kaplay's `entity.pos.x = value` — the line of code looks correct, nothing logs an error, but the visual result is wrong. Always include it.

### Three.js module organization (game-023)

The pattern that scaled best: `scene.js` exports live `renderer / scene / camera / clock` bindings, and every other module imports them and adds to `scene` directly. No DI, no singleton class, no event bus needed for the rendering layer specifically. Game state still uses the existing EventBus + state singleton pattern from Kaplay/Phaser games.

```js
// scene.js
export let renderer, scene, camera;
export const clock = new THREE.Clock();
export function initScene() { /* assign exports */ }

// player.js — just imports and uses
import { scene } from './scene.js';
scene.add(playerMesh);
```

This works because ES module instances are shared across importers.

### Three.js gotchas worth memorizing

- **`new THREE.Color(255, 0, 255)` is white**, not magenta. `Color` constructor takes floats 0..1, not 0..255. Use `0xff00ff` hex or a small `rgb([r,g,b])` helper that bit-shifts.
- **GPU resources don't auto-free** — `geometry.dispose()` and `material.dispose()` matter for procedural worlds (game-018 dungeon). For a fixed set of meshes you don't have to care.
- **`material.depthTest = false` + `mesh.renderOrder = N`** is how game-023 stacks the synthwave-sun stripe cutouts — useful for flat overlay layering without z-fighting.
- **`renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`** is the safe default. Some devices report `devicePixelRatio = 3`+ and a naive setting tanks frame rate.

---

### Phaser multi-scene architecture (games 021, 022)

By game-022 (Depths Unknown), the Phaser scene chain has grown beyond the simple `Splash → Game → UI` of the scaffold. Real game shape:

```
BootScene → PreloadScene → SplashScene → GameScene (+UIScene overlay) → BaseScene (overlay) → GameOverScene
```

- **BootScene**: minimal — sets up Scale plugin, loads font, transitions immediately.
- **PreloadScene**: where procedural world generation runs (slow, blocking) so SplashScene can show a loader bar. Stores generated data in `this.registry` so later scenes pick it up without circular imports.
- **GameScene + UIScene running in parallel** is the same pattern as the scaffold — UIScene listens to the shared EventBus and never knows about GameScene directly.
- **BaseScene** in game-022 is an overlay scene (player home base) that pauses GameScene rather than replacing it.

`this.registry` (Phaser's built-in shared store) is the right place for cross-scene data like a procgen seed or generated tile map — using a module-level singleton works but couples scene files together.

### Phaser CRT post-processing via DOM canvas overlay (game-019)

Game-019 (Synthwave brick-breaker) wanted scanlines + chromatic aberration + vignette. Rather than write a Phaser shader, it layers a second `<canvas id="crt-overlay">` on top of the Phaser canvas at `z-index: 9999` with `pointer-events: none`, and runs its own `requestAnimationFrame` loop drawing 2D effects over everything.

Why this is a good trade-off:
- No need to touch Phaser's render pipeline.
- Engine-agnostic: the same overlay would work over Kaplay or three.js.
- Easy to tune in DevTools without rebuilding shaders.
- One extra `requestAnimationFrame` cost; for a 2D canvas at typical resolutions it's negligible.

The effect anatomy (from game-019):
- **Rolling scanline bar**: linear gradient swept down `(frame * 1.8) % H`.
- **Static scanlines**: fill 1px rows every 3px with 18% black.
- **Chromatic aberration**: red gradient on left edge, blue on right, both ~0.6% of width.
- **Vignette**: radial gradient from transparent center to 55% black at edges.
- **Random flicker**: `if (Math.random() < 0.004) ctx.fillRect(0,0,W,H)` for occasional whole-frame brightness blip.

### Phaser software raycasting (game-021)

Dungeon Blobber renders a first-person dungeon view using a **DDA software raycaster drawing into Phaser's 2D context**, not 3D meshes. The Phaser 2D pipeline carries the column draws. Used because:
- The pixelated art style fit 2D column rasterizing better than GPU 3D.
- No three.js / WebGL dependency needed.
- Procedural brick texturing (mortar lines, cracks, moss) is trivially done per-column in 2D.

Pattern to remember: Phaser doesn't have to mean "sprite-based 2D arcade game" — its 2D context is fine for renderer-pretending-to-be-3D effects.

---

### Touch controls + import map (game-023)

Game-023 ships a working touch control layer: DOM buttons (`.touch-btn`) with `pointer-events: all` overlaid on the three.js canvas. The HUD overlay above uses `pointer-events: none` so taps fall through to the canvas; only the explicit touch buttons consume events. Pattern is engine-agnostic and slots in under any of Kaplay / Phaser / three.js.

### High-score persistence (game-023)

Trivial but standardize on it:

```js
let highScore = parseInt(localStorage.getItem('synthwave_hiscore') || '0', 10);
function saveHighScore(s) {
    if (s > highScore) {
        highScore = s;
        localStorage.setItem('synthwave_hiscore', String(highScore));
    }
}
```

Use a **game-prefixed key** (`synthwave_hiscore`, not `hiscore`). All games share `localStorage` for an origin — generic keys collide between game-001 and game-023.

---

## Game 034: Idle Delve — Idle/Incremental Dungeon Crawler (2026-09-03)

Vanilla HTML/CSS/JS, no engine, no image assets — the first purely idle-genre game in the collection. Same module + EventBus + state-singleton architecture as the Kaplay games, but the "engine" is just a raw `<canvas>` 2D context (`render.js`) plus a fixed-rate combat scheduler running independently of the `requestAnimationFrame` draw loop.

### Two independent loops: render (rAF) vs. simulation (setTimeout)

The visual loop (`requestAnimationFrame`) and the game-logic tick (one auto-battle "beat" per `BASE_TICK_MS / speed`) are deliberately **separate schedulers**:
- `loop(now)` — rAF, draws every frame, decays hit-flash/particle animations by real `dt`.
- `gameTick()` — a **self-rescheduling `setTimeout`**, not `setInterval`, so a speed-toggle click takes effect on the very next tick instead of waiting for a stale interval to fire once more at the old rate:
  ```js
  function scheduleNextTick() {
      setTimeout(() => { gameTick(); scheduleNextTick(); }, tickIntervalMs());
  }
  ```
  `setInterval(gameTick, ms)` would keep firing at whatever `ms` was when it was created — changing a variable it closed over doesn't re-arm it.

### Offline catch-up simulation — the classic idle-game feature, and its sharp edge

On boot, `state.load()` returns `Date.now() - lastSeenAt` from the save. If that's large, `simulateOffline()` fast-forwards a **non-visual** copy of the room loop (capped at a max iteration count as a safety net against a corrupted/absurd timestamp) using the exact same `CombatEngine` class as live play, just spun to completion in a tight loop instead of one tick per beat:
```js
function simulateCombatInstant(party, monsters) {
    const engine = new CombatEngine(party, monsters);
    let guard = 0;
    while (!engine.finished && guard < 500) { engine.tick(); guard++; }
    return engine.result;
}
```
Reusing the real combat class (rather than a separate "fast-forward math" approximation) guarantees the offline result matches what live play would have produced.

**Bug this caught**: the simulation loop advances `simRoomIdx` and only rolls over to the next floor at the *top* of the next iteration (`if (simRoomIdx >= rooms.length) { simFloor++; ... }`). If the iteration budget (`roomsToSim`) runs out on the exact tick that completed a floor's last room, the loop exits with `simRoomIdx === rooms.length` — one past the end — and that out-of-bounds index gets handed to the live scheduler, which immediately throws (`Cannot read properties of undefined (reading 'type')`) trying to read `currentFloor.rooms[roomIdx]`. Fix: normalize the floor/room pointer *after* the loop too, not just inside it:
```js
if (simRoomIdx >= simFloorDef.rooms.length) {
    simFloor += 1; floorsCleared += 1;
    simFloorDef = generateFloor(simFloor);
    simRoomIdx = 0;
}
```
Any "simulate N steps then hand off state to a live scheduler" loop needs this same boundary check on exit, not just mid-loop — a fixed iteration budget can always stop exactly on an edge.

### Testing an idle game's offline path with Playwright — `page.reload()` lies to you

To verify "away summary" behavior, the natural test is: load, mutate the saved `lastSeenAt` backward in `localStorage`, then `page.reload()`. **This doesn't work** — `beforeunload`/`visibilitychange` handlers in the page being reloaded fire *before* navigation completes and re-save `lastSeenAt: Date.now()`, silently overwriting the rewind before the new document ever reads it. `page.close()` has the same problem (Chromium still fires `beforeunload` on it).

The fix is to never let a live page with those listeners attached witness the rewritten timestamp: use `context.addInitScript()` to seed `localStorage` on a **fresh page** in the same browser context, before that page's own `main.js` ever runs:
```js
await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key, value: rewoundSave });
const page2 = await context.newPage();
await page2.goto(url);
```
This generalizes beyond this game: any test of "simulate the app being reopened after time has passed" that goes through `reload()`/`close()` on the same page that owns the save-on-unload logic will get its rewind clobbered. Use a new page/context instead.

### Local static-file serving gotcha: `serve` 301-redirects `index.html` → extensionless, breaking relative paths

Running `npx serve .` and navigating to `/game-034/index.html` gets a `301 Moved Permanently` to `/game-034/index` (no trailing `.html`), and that redirect resolves relative asset URLs (`css/style.css`, `js/main.js`) against a different base path than expected — silently 404ing them (or worse, loading the **launcher's** same-named `css/style.css`/`js/main.js` from the repo root instead, which fails in confusing, unrelated ways). Navigate to the **directory URL** (`/game-034/`) instead, which `serve` serves as `200` directly with no redirect.





---

## Game 036: Island Walker — Save/Load, Inventory & Quests in a Procedural World (2026-09-11)

### Save a procedural world by storing the seed, not the world

When the world is a pure function of a seed, the save file holds **only what the player did**. Terrain, vegetation, structures, item placement and item names are all re-derived on load by re-running the generator. game-036's save is ~0.8 KB after a short walk and 1.5 KB after charting 12% of the island.

```javascript
// Store the raw seed STRING, not the hashed integer — the hash is one-way, and
// boot has to reproduce the same string to regenerate the same world.
{ version: 1, savedAt: Date.now(), seedString,
  player: { pos, yaw, pitch },
  progress: { collectedIds: [...], booksShelved, artifactsDisplayed },
  inventory: inventory.serialize(),
  quests: { completed: [...] },
  collections: { shelvedBooks: 7, displayedArtifacts: 3 },  // counts only
  map: { size, cells: rle, spotted: [...], regions: [0,1,1,...] } }
```

**Refuse a save whose seed does not match the current world.** Restoring a position and a fog-of-war map onto different terrain puts the player inside a hill with a map of somewhere else:
```javascript
if (data.seedString !== seedString) return false;  // leave everything at fresh-start values
```

**Boot has to read the saved seed *before* it can build anything**, because the world must be generated from the saved seed for the save to be loadable at all — and at that point no SaveManager exists yet (constructing one needs the world). Hence a static read:
```javascript
static storedSeedString() {           // called from resolveSeed(), pre-World
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY));
          return (d && d.version === SAVE_VERSION) ? d.seedString : null; } catch { return null; }
}
```

### Derived geometry: persist the count, replay a pure slot function

Deposited items became world geometry placed with `this.rng()`, so the arrangement depended on **deposit order** and could not be reproduced from a count. Replacing the RNG with a pure function of the slot index made the save 2 numbers instead of a list of meshes and positions:

```javascript
// Deterministic pseudo-jitter: fractional part of an irrational multiple of the
// index. Still looks hand-placed, but slot N is always identical.
const j1 = ((slot * 0.7548776662) % 1) - 0.5;
const j2 = ((slot * 0.5698402909) % 1) - 0.5;
// A builder needing an rng gets a per-slot seeded one, not a shared stream:
const blobRng = makeRng(4400 + slot);
```
Test it by comparing geometry across a save/load: `JSON.stringify(before.map(b => b.pos)) === JSON.stringify(after.map(b => b.pos))`.

### Run-length encode fog-of-war grids; re-sample their colours

A 94×94 `Uint8Array` of 0/1 is ~18 KB as JSON. RLE takes it to a few hundred bytes, because revealed area is a disc swept along a walk and therefore strongly contiguous.

```javascript
// Flat array of run lengths, starting from UNKNOWN and alternating. A leading
// 0-length run handles a grid whose first cell is already revealed, so the
// decoder never needs to know the starting value.
function encodeCells(cells) { /* push run, flip value */ }
```
Measured: 0 cells → 0.4 KB · 823 cells (12% charted) → 1.5 KB · **all 8836 cells → 0.4 KB** · pathological alternating (unreachable in play) → 17.7 KB.

**Do not store per-cell map colours.** They are a deterministic sample of the heightmap + region map, so re-derive them on load — it quadruples the save otherwise. The bulk re-sample is the expensive operation the incremental reveal exists to avoid, but it costs a fraction of a second, once, on a frame where the title screen is still up. Recompute the seen-count from the grid rather than trusting the save, so a truncated file cannot desync the percentage.

### "Load" and "New Game" mid-session: reload the page, do not rebuild by hand

Restoring a save without a reload means regenerating the world, item placement, chunk cache and map grid — which is exactly what boot already does. A second construction path that only runs from one button **will** quietly diverge from the page-load path. Instead, put the target seed where boot looks for it and reload:

```javascript
reloadIntoSave() {
    sessionStorage.setItem(SEED_STORAGE_KEY, data.seedString);
    const url = new URL(location.href);
    url.searchParams.delete('seed');  // ?seed= outranks sessionStorage in resolveSeed()
    location.replace(url.toString());
}
```
Two gotchas: **strip `?seed=`**, or the reload lands on a different island than the one being loaded; and set `_enabled = false` before a "New Island" reload so no autosave fires in the gap and resurrects the discarded walk.

### Autosave: immediate on milestones, throttled on movement

Split the triggers by whether the player would be annoyed to lose the event:
```javascript
// Milestones — save immediately.
for (const ev of ['itemCollected','progressChanged','questCompleted','gameComplete'])
    events.on(ev, () => this.save());
// Walking — just mark dirty; the frame loop saves at most every 20s.
events.on('mapExplored', () => { this._dirty = true; });
```
Use `visibilitychange` + `pagehide` for the last-chance save, **not** `beforeunload` — it is unreliable on mobile and never fires when a backgrounded tab is discarded.

Handle a failed write: a blocked/full `localStorage` is not fatal (the game still plays) but the player must be told, or they will assume their walk is being kept.
```javascript
catch (err) { this._enabled = false; events.emit('saveFailed', { message: err.message }); }
```

### Event-driven quests: the active step must always be re-tested ⚠️

Quests as `{ id, title, detail, track, on: [events], test: () => bool }` need no polling — subscribe one listener per distinct event name and re-test only the quests that named it.

**The deadlock:** an ordered chain gated on "is this the active step" will hang if a step's condition gets satisfied by an event it does not subscribe to. It is never re-tested, and because *it* is the blocker, no later step can complete to trigger a cascade. In game-036, `find-library` listened for `mapExplored`/`regionEntered`, but shelving a book satisfied it via `progressChanged` — leaving the HUD on "Find the Library" with the books already on the shelf.

```javascript
// Fix: always fold the active step into the pass, whatever event fired.
const active = this.activeMain;
const pass = (active && !defs.includes(active)) ? [active, ...defs] : defs;
```
Also wrap `def.test()` in try/catch (a predicate reading not-yet-built world data must not kill the frame loop), loop `while (changed)` so a step already satisfied when it becomes active completes immediately, and drop unknown ids on load so deleting a quest cannot corrupt a save.

**Curate the chain against generator guarantees, not the seed.** Templated objectives ("bring 3 artifacts from the ruins") occasionally ask for something a given island cannot provide, or something already done by accident — both read as bugs. Hand-written steps keyed to regions the generator *always* seeds work on every seed.

### Inventory: keep the records, derive the counts

A `carriedBooks++` counter answers "how many do I owe the library" — all the HUD needs — but cannot answer "what did I find", "where", or "what does this say", and those are what make a pickup feel like a discovery. Store full records (id, kind, name, region found in, lore, pickup order) and treat the counts as the derived view; on load, rebuild the counters *from* the restored pack so the two can never disagree:

```javascript
state.restore({ ...saved, carriedBooks: inventory.countOf('book'),
                          carriedArtifacts: inventory.countOf('artifact') });
```
Persist only non-derivable fields — look `lore` up from the name on load, so editing the text never invalidates old saves. Give the pack a single owner: entries live there from pickup until `takeAll(kind)` hands them to the deposit site, so nothing is ever in two places.

### Restoring "on entry" triggers: seed the inside/outside flag

Any mechanic that fires on a *transition* (`if (inside && !wasInside)`) re-fires after a load, because the flag starts false. A player who saved standing in the library had their pack emptied by the first frame. Pass the restored position in and seed the flag:
```javascript
rebuildDisplays(bookCount, artifactCount, playerPos) { /* ... */
    if (playerPos) this._insideLibrary = dist(library, playerPos) < DEPOSIT_RADIUS;
}
```

### Load order at boot matters

```javascript
const resumed = save.load();      // 1. overwrites camera.pos
mapState.updateSilent(camera.pos);// 2. chart around where the player ACTUALLY is
quests.start();                   // 3. re-tests every predicate on subscribe, so a
                                  //    save from an older build completes what it earned
```
Also tell the player which they got: walking back onto a half-explored island unannounced is disorienting, since the fog map and shelves will not match a fresh start.

### Multiple full-screen overlays in a pointer-locked game

Each panel (map, journal, pause) hits the same two problems, so they should share one convention:
1. **Pointer lock** — a readable panel must release the cursor, but that fires `pointerlockchange`, which the main loop reads as "player pressed Esc" and answers with a click-to-resume hint *stacked on the panel*. Each panel exposes `suppressLockHint`, which the handler consults: `setLockHintVisible(started && !locked && !mapUI.suppressLockHint && !panels.suppressLockHint)`.
2. **Pausing** — an open panel must freeze the update phase. The cursor is gone so mouse-look is dead anyway, but letting gravity run drops the player off whatever ledge they stopped on.

Keep the flag set across `close()`: `exitLock()` and `requestLock()` both fire `pointerlockchange`, and clearing it first flashes the hint for a frame. Enforce one overlay at a time (opening any panel closes the others) so there is never a stack to dismiss. `preventDefault()` on `Tab` — otherwise it moves focus to on-page links and buttons, which in a pointer-locked game looks like nothing happening.

### Testing game systems headlessly against the real generator

Save/load, quest chains and inventory are pure logic; they do not need a browser. Stub the handful of globals the modules touch and drive the **real** world generator — which catches seed-dependent bugs a mocked world would hide:

```javascript
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null,
                            setItem: (k,v) => store.set(k,String(v)), removeItem: k => store.delete(k) };
globalThis.sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.location = { search: '', href: 'http://x/', replace() {} };
globalThis.document = { getElementById: () => null, addEventListener: () => {} };
globalThis.window = { addEventListener: () => {}, confirm: () => true };
const { World } = await import('./js/world/world.js');   // real generator, real seed
```
Then snapshot state → save → reset the singletons → rebuild → load → compare field by field. This is what surfaced the quest deadlock and the shelf-geometry nondeterminism. Reserve Playwright for what genuinely needs a DOM (panel rendering, key handling, the reload-driven Load/New-Island paths) — and note that testing "Load" requires **diverging the live session from the save first**, or a no-op load passes trivially.

---

## Game 038: Emberbrood — Procedural Creatures, Turn-Based Battle & Breeding (2026-09-18)

### The genome is the single source of truth — including for the art

The temptation with a creature-collector is to store a sprite (or a sprite id)
next to the stats. Don't. Make the sprite a **pure function of the same genes
that decide the stats**, and a whole class of bugs disappears: a save can never
hold a dragon that looks like one thing and fights like another, breeding
automatically produces a child that *resembles its parents*, and the save file
stays tiny because there is nothing visual in it.

```javascript
// genes decide stats AND pixels; nothing visual is ever persisted
genes: { body, wings, horns, tail, crest, pattern, hue, hue2, sat, light, eye, size }
export const geneKey = d => [d.lineageId, d.stage, d.ashbound ? 'ash' : 'lit',
  g.body, g.wings, /* … */, d.elements[0], d.elements[1] || '-'].join('|');
```

`geneKey` doubles as the sprite cache key and the "have I seen this variation"
key for the collection log. A save of 20 dragons plus eggs is ~30 KB of JSON.

### Drawing a creature from parts: order matters more than the parts do

An indexed pixel buffer (`Uint8Array` of palette indices, 0 = transparent) beats
drawing straight to canvas, because the later passes need to know what a pixel
*is*, not what colour it is:

- the **pattern pass** (bands, spots, veins) paints only pixels already in the
  body mask, so a stripe can never leak outside the silhouette;
- the **outline pass** wraps any drawn pixel that borders empty space — that one
  pass is most of what makes it read as 8-bit;
- the **shade pass** lifts pixels with open space above them and drops ones with
  open space below, which fakes a light source for free.

Draw order that worked, after two rewrites: **wing → tail → far limbs → body →
near limbs → neck → head → jaw → crest → horns → pattern → shade → outline →
eye**. Two mistakes are worth stating outright because both produced garbage:

1. **Horns drawn from inside the skull** swallow the head. Anchor them at the
   top edge and grow outward only.
2. **A wing drawn on top of the body** reads as a smear. A side-on wing goes on
   *first*, so the torso overlaps it and it reads as being behind the shoulder.

Verify silhouettes headlessly with an ASCII dump (`0→' '`, outline→`#`, main→`o`)
rather than by eye in a browser — it is faster, diffable, and catches "drew 40
pixels" long before a screenshot would.

### Two baked frames and one shared clock beats per-frame redraws

Bake wings-up and wings-down into offscreen canvases once per gene key, then
animate by swapping `drawImage` source. Register every animated sprite in one
`Set` driven by a **single** `setInterval`, and drop entries whose canvas is no
longer `isConnected`:

```javascript
function tick() {
  frame ^= 1;
  for (const e of [...animated]) {
    if (!e.canvas.isConnected) { animated.delete(e); continue; }  // GC for free
    drawDragon(e.canvas, e.d, { scale: e.scale, frame, flip: e.flip });
  }
  if (!animated.size) { clearInterval(timer); timer = null; }
}
```

A roster screen with 20 dragons then costs 20 `drawImage` calls every 620ms, and
every wing on screen beats in time, which looks deliberate rather than noisy.

### Turn-based battle: resolve the whole round, then play it back

The engine resolves a complete round and returns an **event list**; the UI plays
that list back with delays. The payoff is that animation can never change what
happened, a "fast text" setting is a one-line change, and — critically — the
whole battle system is testable in node with no DOM:

```javascript
const events = battle.resolveRound();   // model is already final here
playEvents(events, 0);                  // pure presentation
```

This is what made it possible to simulate 200 random fights, every boss against
a matched and a mismatched party, and an entire playthrough, before the battle
UI existed at all. **Balance numbers should be found by simulation, not by
playing.** Three real problems surfaced this way and none would have been
obvious in a play session: fights averaging 3 rounds (HP pools too shallow), the
final boss healing more per turn than a full party could deal (an unwinnable
stalemate that read as "hard"), and levelling raising max HP without granting
it.

Add a hard round limit anyway. A stalemate is a bug, and a UI that waits forever
for a victor is worse than one that says "neither of you can keep this up".

### Balance by simulation: the numbers that mattered

- **Fight length** is set by the ratio of a pool to a hit. Aim for 4–6 rounds of
  regular combat and 8–12 for a boss; measure it, don't guess it.
- **XP rate** is best expressed as *fights per level*, and should stay roughly
  flat across the curve. `fightsPerLevel = toNext(L) / (foes × killXP(L) / party)`
  — solve for the divisor that keeps it near 4 at level 5 **and** level 50.
- **A boss's difficulty should come from its matchup, not its numbers.** The
  final boss here absorbs one element entirely; a party built on that element
  wins 2/12, a matched party wins 12/12. That is a puzzle. The same boss with a
  bigger health bar would just be tedious.

### Creature-collector economy traps, all found by simulation

- **A capture that sets bond to 5 is a soft lock** if bond is also the gate on
  breeding and only party members gain it. Give the reserve a trickle (resting
  at home), make feeding meaningful, and start a dragon you *rescued* higher
  than one you merely beat.
- **A lineage's own signature trait can undo the thing that removes it.** The
  "ashbound" lineage's signature trait was `hollowed`; the cleanse routine
  stripped `hollowed`, found the trait list empty, and helpfully re-added the
  lineage default — permanently re-cursing the dragon you had just saved.
- **Role names must not collide with your other vocabulary.** Breeding roles
  called `ember`/`ash` rendered next to elemental tags called Ember and Ash, so
  a dragon's card showed "EMBER" twice meaning two different things. Renamed to
  kindler/clutcher.

### Quest predicates as data, re-tested on every relevant event

Goals are `{ kind, count, element?, lineage?, node?, … }` and one evaluator
interprets them, so a quest can never depend on a system that is not watching
it. Two details do the heavy lifting:

**Snapshot a baseline when the quest is accepted.** Otherwise "defeat 3 Tide
dragons" completes instantly for a player who already killed 50.

```javascript
acceptQuest(q) { state.quests.active.push({ id: q.id, baseline: snapshot() }); }
const progress = counterNow(path) - (entry.baseline[path] ?? 0);
```

**Count what the player thinks they did, not what the flag says.** "Bring back
three ashbound dragons" was uncompletable, because the intended method —
cleansing one *before* binding it — cleared the `ashbound` flag before the
capture was counted. Keep a `wasAshbound` history and count either.

### Story beats must not live in the UI

Act advancement was originally applied by the dialogue screen when it finished
drawing a scene. That works until anything else needs the story to move — a
headless test, a save loaded mid-scene, a player who closes the tab. Move the
*effects* into a scene runner that applies them the moment a scene is
**requested**, and leave the UI to draw the lines:

```javascript
export function requestScene(id, meta = {}) {
  const s = scene(id);
  if (state.flags[`scene_${id}`] && !meta.replay) return null;   // each scene once
  setFlag(`scene_${id}`);
  applyEffects(s);        // act, key items, flags, ending — now, not on render
  queue.push({ scene: s, meta });
}
```

### Four UI bugs worth never repeating

1. **`display: flex` beats `[hidden]`.** A full-screen overlay panel styled
   `display: flex` stays laid out when you set `hidden`, so it swallows every
   tap on the page while being invisible. This cost an hour of "the button does
   not work". Put `[hidden] { display: none !important; }` in the reset, once.
2. **`pagehide` autosave fires on the title screen**, writing an empty save, so
   a first-time visitor is offered "continue where you left off" into a game
   that never existed. Gate saving on a "a game has actually begun" flag.
3. **A scene that ends in a choice must render the choice as its navigation.**
   The "next line" button was suppressed on the last line of a choice scene and
   the choice list was only built by the button that no longer existed — the
   final decision of the game was unreachable.
4. **Do not ask for a tap that has one possible answer.** Targeting prompts
   should resolve themselves when only one enemy is alive.

### Testing a game like this without a browser

Keep `js/game/` and `js/gen/` free of DOM references and the whole rules layer
runs in node. The suite that paid for itself, in rough order of value:

- **A full simulated playthrough** driving the real state, quests, encounters
  and battles with a crude "competent player" stand-in. It found the quest
  deadlock, the breeding soft lock and the act-gating dependency on the UI.
- **Cross-reference assertions over the data tables**: every move a lineage can
  learn exists, every status a move inflicts exists, every bad status has a cure
  item, every forge recipe and quest reward names a real item, the element chart
  is its own mirror, the map is connected and each act's boss is reachable under
  that act's gating. These are ten lines each and catch typos permanently.
- **Determinism checks**: same seed → same dragon → same sprite bytes; and a
  save round-trip that compares `statsOf()` and the rendered sprite before and
  after, which catches "a balance change silently invalidated old saves".

Then use Playwright for what genuinely needs a DOM. Two lessons there: clear any
open dialog before the next click (`dismiss()` helper) or a modal from step 3
fails step 7 with a confusing timeout; and prefer `locator(...)` over
`elementHandle` in any screen that re-renders, because a refresh detaches the
handle.

---

## Game 040: Starcadet — separating a game's simulation from its renderer (2026-09-22)

### The split that made everything else testable

`js/sim/` is a **pure simulation**: it imports no three.js, touches no DOM, never calls
`Math.random`, and never imports anything from `js/view/` or `js/ui/`. The world is plain arrays of
plain objects; the view reads them once a frame and syncs meshes. `dev/check.mjs` enforces the rule
by grepping the source, so it cannot rot:

```js
for (const file of listFiles(join(jsDir, 'sim'))) {
    const code = stripComments(readFileSync(file, 'utf8'));
    if (/from\s+['"]three/.test(code)) fail(`${file} imports three`);
    if (/\bdocument\.|\bwindow\.|localStorage/.test(code)) fail(`${file} touches the DOM`);
    if (/Math\.random\(/.test(code)) fail(`${file} is non-deterministic`);
}
```

The payoff is that a Node harness can play the actual game: `dev/playthrough.mjs` runs a full
six-level campaign to an ending in about four seconds of wall clock, and `dev/balance.mjs` plays
every level three times with different bots. Neither needs a browser or a mock of the game itself.

To let entities call back into the world without a circular import, the world hangs its API on the
world object (`w.fire()`, `w.spawnEnemy()`, `w.spawnPod()`, `w.fx()`), so `enemies.js` and
`bosses.js` never import `world.js` at all.

### Count the things you care about, not the containers that hold them

Starcadet's story promises 211 cadets. The level data had a `podBudget` totalling 211 — but each pod
carried 1–4 cadets, so a full campaign could return **357 cadets out of a roll of 211**. Nothing in
the code was wrong; the two numbers were just different nouns.

The fix generalises: when a resource has a headline number in the fiction, make that number the
budget, and let the containers draw down from it.

```js
const podsAfterThis = w.podBudget - w.podsSpawned;
const cadetsLeft = w.cadetBudget - w.cadetsAssigned;
cadets = podsAfterThis <= 0
    ? clamp(cadetsLeft, 1, 8)                       // last pod takes the remainder exactly
    : clamp(Math.round(cadetsLeft / (podsAfterThis + 1) + rng.range(-0.8, 0.8)),
            1, Math.max(1, Math.min(4, cadetsLeft - podsAfterThis)));
```

A full sweep now returns exactly the roll, and a unit test asserts it per level.

### Tune boss HP against *measured* DPS, not nominal DPS

The first pass set boss HP from the weapon table's damage-per-second. Three of six levels then could
not be finished inside seven minutes, because a player who is dodging lands roughly **35–45% of
nominal DPS** — they are out of line, out of range, or the boss is invulnerable between phases.

Measure it with a bot, then set HP for the fight length you want at that efficiency. Same lesson as
game-039's "tune difficulty with bots, not vibes", but the specific number is worth having: *assume
a dodging player does about 40% of paper DPS against a moving boss*.

### Fixed timestep + edge-triggered inputs

A `1/120s` accumulator keeps pattern timing identical at 60Hz and 144Hz. The catch: an input that is
an *event* (bomb, special) must only fire on the first sub-step, or one keypress spends four bombs
on a slow frame.

```js
accumulator += dt;
let steps = 0;
while (accumulator >= TICK && steps < 8) {
    stepWorld(world, snapshot, TICK);
    snapshot.flare = false;      // edge-triggered: first sub-step only
    snapshot.od = false;
    accumulator -= TICK;
    steps++;
}
if (steps >= 8) accumulator = 0;   // give up catching up rather than spiral
```

### A bounded event queue between the sim and everything else

The simulation announces events by pushing onto `world.fxQueue`; the frame loop drains it once and
hands each event to the view, the audio and the UI in turn. Two details matter:

1. **Bound the queue** (`if (q.length > 600) q.splice(0, q.length - 600)`). A headless harness never
   drains it, and without the bound a five-minute bot run allocates hundreds of thousands of events.
2. **Don't let the payload shadow the event name.** `w.fx('enemyDeath', { type: e.type })` produced
   events called `"skimmer"` because the payload spread over the `type` key. Name payload fields for
   what they are (`enemy`, not `type`).

### Symptom: "the keyboard stopped working" after touching the mouse

If the ship follows the pointer whenever `pointer.active` is true, a single stray mouse movement
disables the arrow keys forever. Hand control back the moment a movement key is pressed:

```js
if (input.ax !== 0 || input.ay !== 0) input.pointer.active = false;
```

### A state machine's wiring deserves its own test

`main.js` (modes, menu action names, element ids, the accumulator, the event drain) is the most
wiring-heavy module in a game and usually the least tested. Booting it under a fake DOM and walking
title → briefing → launch → pause → resume → level clear caught a real simulation bug in passing: a
boss whose HP reached zero by any path other than `damageBoss()` sat in its final phase forever.
Guard the state transition on the *state*, not on the code path that caused it.


## Making an action game genuinely playable on a phone (game-040 Starcadet, 2026-09-22)

"Responsive layout" is not the same as "playable on mobile". These are the things that decided it,
in the order they mattered.

### Relative dragging, not absolute

The obvious implementation — the ship goes where the finger is — is the wrong one for any game
where you need to *see* what you are flying into:

- the first touch teleports the ship across the arena (measured: 3.3 world units in Starcadet),
  which in a bullet hell means an instant death you did not cause;
- the hand sits on top of the part of the screen you are reading;
- the reachable area is the screen, so precision is whatever your thumb can do at full stretch.

Relative dragging fixes all three: record the finger *and* the ship position when the touch starts,
then move the ship by the finger's delta. Re-anchor on every new touch (that is what stops the
teleport), and also whenever the game moves the ship itself — respawn, level start, unpause —
or the next drag inherits a stale offset and lurches.

```js
if (input.pointer.rebase || !anchor) {
    input.pointer.rebase = false;
    anchor = { wx: p.x, wy: p.y, sx: player.x, sy: player.y };
}
const rawX = anchor.sx + (p.x - anchor.wx);
const tx = clamp(rawX, minX, maxX);
anchor.sx += tx - rawX;    // absorb overshoot: no dead zone on the way back
```

That last line matters more than it looks. Without it, dragging past the wall accumulates an
offset, and the first part of the drag back does nothing — the "sticky edge" feel.

### Test with real touch input, not synthesised TouchEvents

`new TouchEvent(...)` dispatched from `page.evaluate` does **not** make the browser synthesise a
`click`, so every menu button appears broken and you go looking for a bug that isn't there. Drive
CDP instead, which is real input:

```js
const cdp = await ctx.newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
```

Pair it with a context that actually is a phone: `{ hasTouch: true, isMobile: true,
deviceScaleFactor: 3, viewport: { width: 390, height: 844 } }`, and run the whole thing again at
844×390 for landscape.

### Assert the control layout, don't eyeball it

Two bugs in game-040 survived a screenshot review and were caught by geometry assertions:

- every on-screen control ≥44px (a CSS specificity slip — `#touch button` beating `#touch-pause` —
  had the pause button rendering at 64px and covering the ship readouts);
- no control's rect intersecting any HUD readout's rect.

```js
const overlap = await page.evaluate(() => { /* compare getBoundingClientRect() pairs */ });
```

### An overflowing flex row with `space-between` pushes its last child off-screen

The HUD kept landing under the pause button even after the margins "fixed" it. The cause: at 390px
the top row's content (launcher link + score + headcount + ship state + pause) was wider than the
viewport, and once a flex line overflows, `justify-content: space-between` has no free space to
distribute — the last item simply overhangs. Margins do not save you; the fix is to budget the
widths so the row fits, and to write the budget down in a comment next to the media query.

### Two thumbs, two corners

Action buttons in the bottom-left for the left thumb, drag anywhere with the right, pause in the
*top*-right where a thumb does not rest. And force any "auto" input mode the touch build depends
on: Starcadet has no fire button on purpose, so an autofire option left off would have handed a
phone player a ship that cannot shoot.

### Quality tiers, chosen by pointer type and then by measurement

Phone GPUs vary by an order of magnitude, and the expensive work is per-pixel (full-screen shaders,
bloom). Start a coarse-pointer device one tier down, then drop another only after several
consecutive bad frame-rate samples so one hitch never costs a player their visuals:

```js
if (state.fps > 0 && state.fps < 40) slowFrames++; else slowFrames = 0;
if (slowFrames >= 3 && tier < MAX) setQuality(tier + 1);
```

Tiers should move *pixels*, not features: pixel ratio, bloom strength, and shader loop counts (an
FBM at three octaves instead of five reads almost identically). Also drop full-screen blended
overlays (scanlines, grain) on mobile — they are pure fill rate for a subtle effect.

### Measure the simulation separately from the renderer

A headless sandbox only has software GL, so its frame rate says nothing about a real phone. The
simulation, though, is plain JavaScript and costs a phone the same work at a lower clock — so
measure it on its own (game-040: ~0.1ms p95 per frame at 200 live bullets, against a 16.7ms
budget). That splits "will it run on a phone?" into a CPU question you can answer headlessly and a
GPU question you answer with quality tiers.


## Atari 2600-idiom rendering without assets (game-039 Wakeform)

### The look comes from constraints, not filters
Draw into a **160x192** offscreen canvas (the 2600's real visible resolution)
and blit it up with `imageSmoothingEnabled = false` plus
`image-rendering: pixelated`. Give each buffer pixel a **2:1 aspect** when
blitting, because that is the shape a 2600 pixel actually was. Everything is
then forced to integer positions and chunky shapes for free, which no amount of
post-processing will fake.

### Generate the palette from the real hardware ramp
The TIA had 16 hues x 8 luminances. Store the 16 base RGBs and derive a
luminance step by interpolating toward white. Picking a run palette then means
picking hue *families* from that table, which keeps every seeded variation
inside the hardware gamut instead of drifting into arbitrary web colours.

One rule matters more than aesthetics: if two colours encode opposed game
states, force their hues far apart on the wheel (game-039 requires >= 5 of 16
steps). Reading state at a glance is load-bearing; a pretty analogous palette
makes the game unplayable.

### Symmetric bitmask sprites
Generate a left half at random, mirror it, and force the centre column on.
That is both how the 2600 drew playfields and why hand-drawn 2600 sprites read
as creatures rather than noise. Add a highlight value on any pixel whose
up/left neighbour is empty and you get free shading. Bake each mask into a
small offscreen canvas once at load; never draw per-pixel per-frame.

### A blocky font beats a web font
3x5 bitmaps in a lookup table, drawn as one `fillRect` per lit cell. No font
loading, no layout shift, no FOUT, and it matches the idiom. ~40 lines total.

---

## JavaScript `%` is a remainder, not a modulo

`Math.floor(t * 6) % frames.length` returns **-1** when `t` is a hair below
zero, and `drawImage(undefined, ...)` throws. Accumulated frame deltas *will*
land slightly negative (floating-point drift, or a non-monotonic timestamp).
Two defences, use both:

```js
dt = Math.min(Math.max((ts - last) / 1000, 0), 0.05);   // floor at 0, cap for stalls
const i = ((Math.floor(t) % len) + len) % len;          // true modulo for cyclic indices
```

This is invisible until the one frame it is not, and it presents as a crash in
the renderer far from its cause.

---

## Two keydown listeners will fight over one key

Registering game-input and menu-input as separate `window` `keydown`
listeners creates an ordering bug that is hard to read from the symptom. In
game-039, Escape closed the pause menu in the first listener, and the second
listener then observed the same event with **no menu open**, queued another
pause, and reopened it on the next frame: pause became impossible to exit.

Checking `menuOpen()` cannot fix it, because the state legitimately changed
mid-dispatch. Tag the event instead:

```js
// menu listener (runs first)
if (activeScreen) e.__menuHandled = true;
// input listener (runs second)
if (e.__menuHandled || menuOpen()) return;
```

Better still, have one listener and dispatch from it. If that is not practical,
the tag is the reliable fix: decide ownership from state captured *before* any
handler mutated it.

---

## Let the player win, but never let them stop the clock

A wave that ends only when the board is empty can be held open forever by a
player who is good at not-killing things. game-039's balance probe survived the
full 300s cap **at wave 1**: infinite survival, zero progress, unable to lose.
That is worse than dying.

Any "clear the board to advance" rule needs a grace timer. Give the player a
window to finish, then advance anyway and withhold the completion bonus. The
strategy stays viable and becomes a gamble instead of an exploit.

---

## Tune difficulty with bots, not vibes

Write 3-4 scripted players against the real game loop and print wave reached,
score, and death rate over a handful of fixed seeds. It takes about an hour and
replaces every "feels about right" argument with a table.

What it caught in game-039:
- An **idle** bot lost in 16s, leaving no room for a new player to learn. The
  early curve was softened until that was ~30s.
- The naive **chaser** out-scored the strategy the entire game was designed
  around, which is a design failure rather than a balance nit. It surfaced that
  the intended play (use the trail as an active tool while intercepting) had to
  win on *survival* rather than raw score: 2/5 deaths vs 3/5. That trade is the
  actual design, and the numbers are what found it.

Critically, the bot harness must mirror the real state machine. When the loop in
`main.js` changed, the probe kept measuring the old rules and reported a
stall that had already been fixed. Factor out the shared step, or comment loudly
in both places.

---

## Testing a canvas game in Node with a strict fake context

A `Proxy` standing in for `CanvasRenderingContext2D` that **throws** rather
than silently accepting is worth far more than a recording stub:

- unknown method called -> throw (catches typos and API drift)
- any non-finite coordinate -> throw (catches NaN propagation at its source)
- `fillStyle` set to undefined -> throw (catches missing palette keys)
- `drawImage(undefined)` -> throw (catches unbuilt or mis-keyed sprites)

Capturing the `requestAnimationFrame` callback then lets you pump exact frame
counts deterministically and walk every screen. This found the negative-modulo
crash above on a code path a browser would only have hit intermittently.

Two gotchas when faking the DOM for this:
- A real browser dispatches to **every** registered listener. If your fake
  `addEventListener` stores one function per event name you will silently test
  half the app, and worse, mask exactly the multi-listener bugs described above.
  Store an array and fan out.
- Menus that wrap cannot be "homed" by pressing Up a fixed number of times; you
  land on `(sel - n) mod rows`. Press a common multiple of every menu length,
  or expose the selection index for tests.


## A hand-written WebGL sprite renderer for pixel art (game-041 Burrowguard, 2026-09-23)

Burrowguard draws everything — terrain, sprites, text, touch controls, menus — as quads from one
atlas through ~450 lines of WebGL 1. Things worth reusing:

### Sharp bilinear, not nearest-neighbour

Nearest-neighbour at a non-integer scale (16px art at 3.7x on a phone) gives uneven pixel widths
that shimmer as sprites move. Integer-only scaling wastes a lot of a phone screen. The fix is a
few lines in the fragment shader, with the texture on `LINEAR`:

```glsl
vec2 px = vUV * uTexSize;
vec2 seam = floor(px + 0.5);
px = seam + clamp((px - seam) / max(fwidth(px), vec2(1e-4)), -0.5, 0.5);
gl_FragColor = texture2D(uTex, px / uTexSize);
```

Nearest inside each texel, a one-screen-pixel blend at its edges. Needs
`OES_standard_derivatives` in WebGL 1 (universal in practice); fall back to `NEAREST` without it.

### Extrude atlas sprites

Bilinear sampling at a sprite's edge reads the neighbouring atlas pixel. With transparent padding,
opaque tiles laid edge to edge (dirt) show faint seams. Pad each sprite by 2px copied from its own
edge pixels.

### Don't name a field after a method

`this.sprite = program(...)` in the constructor silently replaced the class's `sprite()` method,
and every draw threw "R.sprite is not a function". Name GL resources `spriteProg`, `vbo`, etc.

### Bloom threshold vs. terrain

The bright pass has to sit above the brightest *terrain* colour, or the whole playfield glows. A
sandy top stratum at 0.72 red bloomed into an orange haze at a 0.58 threshold; 0.7 keeps the glow
on neon edges, sparks and highlights only.

### Tint greyscale art, not coloured art

A sprite tinted by multiplication loses its hue if it isn't neutral: a cyan gem tinted magenta came
out a muddy purple. Author tintable sprites in greys.

### Auto-quality will fight your browser tests

Software GL in a sandbox runs at ~12fps, which trips a "drop to LOW after 3 slow seconds" rule
mid-test — changing the device-pixel ratio, the layout, and every coordinate the test computed
earlier. Pin the quality from the test (`ctx.addInitScript(() => localStorage.setItem(...))`).

### Immediate-mode UI for canvas-drawn controls

When the controls are drawn in WebGL too, let each draw call register its hit rect
(`view.buttons.push({ id, x, y, w, h })`) and hit-test pointer-downs against *last frame's* list.
Clearing the list before drawing a modal (pause, game over) makes the controls underneath inert
without any extra state.


## Procedural platformer levels you can prove are beatable (game-042 Popgun Pip, 2026-09-24)

### Validate with the real physics, not a jump table

A table of "max jump height / max gap" drifts from the game the moment someone tweaks gravity,
and it can't see ceilings, one-way platforms, springs or wall jumps. Popgun Pip's `validate.js`
imports the same `stepPlayer()` the game runs and **plays the level**: from every standable cell it
runs a handful of input programs (walk; run off the edge and jump in coyote time; standing jumps
held 3/8/14/∞ frames, with and without a running start; double jumps at three timings; a reactive
wall-climb; a ground pound), records every cell Pip's body passes through and every landing, and
BFSes over landings. ~115ms per level, cheap enough to run **at runtime** behind the level card and
re-roll a sub-seed on failure.

Three details that mattered:

- **Start programs from where Pip actually landed, not the cell centre.** A snapped start can hang
  over a pit edge and fall. Keep the exact landing x; add a centred start only for the programs that
  are sensitive to it (wall climbs).
- **Reactive programs need a way to stop.** The wall-climb program kicked off every wall it
  touched — including the walls of the room at the top of the shaft — so it never landed and the
  room's contents read as unreachable. Run it with a cap on kicks (2/5/8/12/∞) so one variant
  always runs out and lands.
- **Model breakables as what they become.** A cracked floor is "one-way": solid from above until
  you pound it, and a hole you can jump back up through afterwards. Hidden blocks likewise.

The test harness then asserts the ability-gated exploration contract per gate: *unreachable* with every gadget except
the one it needs, *reachable* with all of them. That caught a shaft room whose ceiling loop skipped
the same columns as its floor mouth — a hole in the roof that let Spring Boots in.

### Integer scaling without a blit: size the backing store, not the CSS

Instead of drawing into a fixed 256×240 buffer and scaling it to the screen, pick the scale first:
`s = min(floor(deviceH / 200), floor(deviceW / 300))`, then make the canvas backing store
`floor(deviceW / s) × floor(deviceH / s)` and its CSS size `W*s/dpr × H*s/dpr`, positioned on a
device-pixel boundary. Every game pixel is exactly `s` device pixels — crisp with
`image-rendering: pixelated`, no shimmer, no second canvas — and a wider screen simply sees more of
the level. On a 390×844@3 phone in portrait with a controller deck that is 234×326 at 5×.

### Bottomless pits need to be drawn

Parallax layers extended down to the bottom of the screen made pits look like more green hill.
Draw the pit: from the neighbouring ground height down, two dithered rows into a dark "abyss"
colour. A hazard must never share a colour with a floor.

### Platformer camera: anchor to the ground, chase only outside a band

Following Pip's y directly bobs the screen on every jump. Anchor the camera to the last ground Pip
stood on (feet ~25% up from the bottom edge) and only chase when Pip leaves a band near the top or
bottom of the view.

### Small interaction bugs worth a test each

- A stomped shell must ignore the stomper for a few frames, or the player is still overlapping it
  on the next frame and "kicks" it with the same stomp.
- A goal that triggers on overlap with a thin pole must also trigger on touching the block at its
  base, or a player who walks up to it at ground level just stands there.


## Pinball physics you can trust (game-045 PINBREAK '86, 2026-09-29)

[game-045](../../game-045/) is a pinball × breakout synthesis. Its simulation (`js/sim/world.js`) is
pure JS in the game-040 style, and `dev/simtest.mjs` has a bot play dozens of games, checking every
sub-step for a ball outside the table outline or inside a brick or bumper. Every bug below survived
the "looks fine when I play it" test and was caught by that check within seconds of bot time.

### A fixed 1/480 s sub-step makes capsule collision enough

Walls are capsule segments (closest point on segment, push out along the normal, reflect the normal
velocity). At 480 Hz a 42 u/s ball moves 0.09 units per step, far less than ball radius plus wall
radius, so nothing tunnels and no swept collision is needed. The sim is still ~300× faster than real
time in Node. The cost is one line in the frame loop: cap the sub-steps (`steps < 60`) and drop the
accumulator if you hit the cap.

### Flippers: put the surface velocity into the bounce

A flipper is a tapered capsule rotating about its pivot. The contact point's velocity is `ω × r`, and
the bounce uses the ball's velocity *relative* to that surface:

```js
const qx = cx + nx * r - f.px, qy = cy + ny * r - f.py;   // contact point relative to pivot
const svx = -f.omega * qy, svy = f.omega * qx;             // ω × r (CCW-positive ω)
const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
```

That single formula gives real pinball aiming for free: a ball near the tip leaves faster and at a
different angle than one near the pivot, and a raised, stationary flipper cradles. Mirror the right
flipper with `dir = (-cos a, sin a)`, and remember its CCW angular velocity is `-da/dt`.

### Symptom: the ball appears *outside* the table, just below a funnel

A rising flipper can shove the ball past the centre line of a thin funnel wall. The two-sided capsule
test then sees the ball on the *far* side and pushes it out through the back. The fix is
**one-sided boundary walls**: give each boundary a normal pointing into the field, and whenever the
ball's centre projects inside the segment and sits within a small depth *behind* it, push it back to
the open side:

```js
if (s.nx !== undefined && t > 0 && t < 1) {
    const sd = dx * s.nx + dy * s.ny;          // signed distance from the wall's centre line
    if (sd >= rr || sd < -0.6) continue;       // clear, or far behind (another region entirely)
    nx = s.nx; ny = s.ny;                       // always push toward the open side
}
```

Keep the depth limit tight. With `-1.2` the right funnel's "behind" zone reached into the plunger
lane and grabbed the launching ball. Resolve walls **last** in the step (after flippers, bumpers
and bricks) so the table boundary always wins a squeeze.

### Every spawn point needs a clearance rule

Two more escapes were things *appearing* inside other things:

- **Multiball** cloned balls at the position of the ball that caught the pickup, often in the middle
  of the brick wall. Their overlap push shoved them into bricks. Spawn them from a place that is
  always clear by construction (here, the channel between the top arc and the bricks).
- **A new wave** materialised bricks around a ball that was already in flight. Those bricks start as
  ghosts (no collision) until no ball overlaps them.

A related one: a power-up bar across the drain wider than the gap between the flipper tips kicked a
drained ball up *under* a flipper and out behind the funnel. Close the space under the flippers with
drain guides, so a ball that has passed between the tips can only fall.

### Bots find the degenerate strategies

The first bot re-flipped on the same frame it released, so the flipper never dropped. Two balls sat
cradled on it for four minutes and the stuck-ball detector correctly ignored them (they were touching
a raised flipper). A 0.14 s release cooldown fixed it. The simtest now asserts a minimum number of
bricks and bumper hits per game, which is what flagged it.

### Juice needs a budget, not just intensity knobs

Every effect looked right on its own, but a fireball ploughing through 30 bricks in three frames
stacked 1,500 additive sparks, 30 flares and 30 surface lights into a white screen. Cap the *count*
per frame, not the brightness per effect: game-045 allows 260 sparks, 3 flares, 4 rings and 4 surface
lights per frame. A big chain still reads as a storm, and nothing else changes.

### One juice director, fed by the sim's event queue

The sim pushes events (`brickBreak`, `blast`, `bumper`, `drain`...) and one module, `juice.js`, maps
each to sound, particles, lights, shake, aberration, FOV punch, banners, hit-stop and slow-motion.
Tuning the game's feel happens in one table. A `quiet` flag reuses the same director for the
attract-mode demo behind the title, so you get the visuals without sounds or banners.


## Game 047: Ashes & Aces — a deck-builder with a 100-level campaign (2026-09-30)

### The simulation is done; the view plays catch-up
Every player action resolves instantly in `js/sim/combat.js` and leaves a list of events
(`place`, `fire`, `hitEnemy`, `death`, `seal`…). `battle.js` is a director: it pops one event at a
time and each handler returns how long to wait before the next. HP bars show values carried *in*
the events (`hitEnemy.hp`), not the final state, so bars move in step with the hits. When the queue
drains, one `sync()` reconciles every card, plate and bar with the true state — a flourish that
goes wrong can never leave a card in the wrong place. Input is accepted only while the queue is empty.

### Conserve the cards, and test the conservation
Cards move between draw, hand, table, discard and exhaust. The headless test checks after every
turn that each uid is in exactly one zone and that every deck card is somewhere. Temporary cards
(conjured Jokers, Ash) get uids from a separate range so they can never collide with the deck.

### Balance a long campaign with a per-world table
One win-rate number hides the shape of a 100-level curve. `BALANCE=1 node game-047/dev/simtest.mjs`
prints loss rate, turns and HP lost for battles, elites and Wardens per world. The first table
showed the curve upside down: world 1 was deadly (enemy damage tuned against a player with no
relics) and worlds 6–10 were trivial, because relics and deck upgrades compound faster than a linear
HP scale. The fix was a quadratic HP scale, a gentler damage scale, and per-Warden tuning until the
last two Wardens were the hardest fights. Targets that felt right: ~10–15% HP lost per normal
battle, ~20% per elite, ~35–45% per Warden.

### Make disruptive boss mechanics predictable
The Abbess first washed away the player's *fullest* row: fights ran 18 turns and felt random.
Making the tide rise from the bottom row, one row per cast, shown in the intent and as a red
overlay on the threatened cells, turned it into a puzzle with counterplay; the bot's average fight fell from 17.8 to
13.4 turns.

### Story beats as a queue on the run
The run carries `story: [{ kind, world }]` and `picks: [{ kind, count }]` queues. `advance()` shows
queued story, then queued card choices, then the node. Because they live in the saved run, a
reload in the middle of an interlude or a card removal resumes exactly there. An interlude records
its outcome on the queue item before saving, so it cannot be chosen twice.

### Test init scripts run on reload too
`context.addInitScript(() => localStorage.clear())` also runs on `page.reload()`, so a
"save survives a reload" test fails for the wrong reason. Guard it with a `sessionStorage` flag.


## Game 048: SPINFRAME — a slot machine as an RPG combat system (2026-10-01)

### Make every symbol fire; let lines be the bonus
A classic payline machine with 3 reels × 3 rows and 3 lines hits a line on well under half of spins, which as a
combat system means most turns do nothing. SPINFRAME's rule is that **every symbol that lands fires at base power**
and symbols on a winning line fire at a multiple instead. A dead spin still chips the enemy, raises a little shield,
banks a little energy — and lines, chains, Overdrive and the Jackpot are the spikes on top. Measured with the bot:
~0.5 lines per spin at 3×3/3 lines (with nudges), ~2.2 at 5×4/17 lines. That gap *is* the progression: the machine
upgrades (reels, rows, paylines) are what turn a trickle into chains, so they are gated by chapter and priced in Cores.

### Scroll the real strip
Each reel is a real strip (an array built from the loadout's symbol weights), and the view animates the strip itself,
so what spins past is what the Probability Engine actually wrote — including the Glitches the enemy inserted. A spin
is a tween of a float position: `D = mod(from − to, len) + len × loops`, `p = from − D × ease(u)`, draw indices with
a true modulo. A nudge is the same tween with `D = ±1`. When the sim's grid differs from the strip window (sticky
wilds, expanded reels, cascades) the reel shows an explicit override column until the next spin.

### The balance table is only as good as the bot's shopping
The first campaign table showed bosses that killed the bot half the time while skirmishes cost 4% hull. The enemy
curve was fine — the bot bought machine upgrades first and never touched hull or weapons (hull 67 at chapter 2).
Splitting the purse (half on the cheapest levelled system first, then machine upgrades, then save for the next
machine upgrade) made the table sane and showed the real outliers (Varga and the Determinant), which is where the
remaining tuning went. Check what the bot *owns* before blaming the curve.

### One exception in the render loop freezes the game
A wasp's wing flap computed `0.06 − sin(t) × 0.08` as an ellipse radius; Canvas throws on a negative radius. The
throw escaped `requestAnimationFrame`, the loop never re-armed, and because the fx clock (which resolves every
animation `wait()` the battle director awaits) only advances in that loop, the battle sat "busy" forever. Two fixes:
`Math.abs(...) + ε` on oscillating radii, and a `try/catch` around each frame so one bad draw costs one frame.

### Entrance animations fight positioning transforms
The tutorial tip was centred with `transform: translate(-50%, -100%)` and faded in with a shared `panelIn` keyframe
that animates `transform`. For the animation's duration the centring vanished and the tip jumped right and down.
Give positioned overlays their own keyframes that include the positioning transform.

### Transient overlays need an owner
Battle banners ("MEGA WIN", "VICTORY") sat at a higher z-index than the modal rewards panel and outlived the fight.
Banners now sit between the battle HUD and the screens layer, and leaving a battle clears banners, the chain counter
and the hover tip in one place (`endBattleUi`).

### ESM ignores NODE_PATH
A globally installed `playwright` is not found by `import` from an `.mjs` script, even with `NODE_PATH` set. Symlink
it into a `node_modules/` next to the script (ignored by git).


## Game 049: Lanterndeep — a 100-floor turn-based roguelike in three.js (2026-10-01)

### Fog of war is a texture, not a per-tile visibility flag
One `DataTexture` (one texel per tile: 0 unseen, 0.35 remembered, 1 visible) eased on the CPU every
frame and sampled with `LinearFilter` by **every** level material through one `onBeforeCompile`
patch. The bilinear filter gives soft edges for free, the easing makes the dark peel back instead
of popping, and remembered tiles fall back to a desaturated memory of their albedo
(`dot(diffuseColor.rgb, lum) * coldTint`) rather than going black. Three things to remember:
- Compute the world position yourself in the vertex patch (after `project_vertex`, applying
  `instanceMatrix` under `USE_INSTANCING`) — `worldpos_vertex` only runs for some defines.
- Lit tiles still need a floor: add `diffuseColor * 0.07` on visible fragments, or the far side of
  the light radius reads as unexplored.
- Set `customProgramCacheKey`, or two patched variants (walls with cutaway, floors without) share a
  compiled program.

### Cut walls away in the vertex shader
A tilted camera hides the hero behind any wall south of them. Instead of fading meshes, the wall
material's patch shrinks an instance's height when its centre (`modelMatrix * instanceMatrix * vec4(0,0,0,1)`)
lies just south of a `uHero` uniform. One uniform write per frame; no per-wall CPU work.

### Make the visual light radius match the gameplay radius
The FOV radius was 8 tiles but a physically-decaying point light (decay 1.4–2) made only ~3 tiles
bright, so the hero could "see" monsters standing in what looked like darkness. With `decay = 1`,
intensity `≈ 2 + radius` and `distance ≈ 1.5 × radius + 3`, the edge of the light lands on the edge
of sight. A pool of eight point lights reassigned (with fade-in) to the nearest *seen* static
sources keeps shader light counts constant.

### Teleports into sealed rooms, and other generator traps a bot finds in minutes
Every one of these survived "looks fine when I play it" and was caught by a bot playing 100 floors:
- **A random-floor-tile teleport landed inside a sealed vault** with no key. Exclude sealed rooms
  from random placement *and* let the door open from the inside.
- **Blocking objects (chests, braziers, NPCs) placed in a 1-wide corridor** cut the floor in two.
  Only place blocking things on tiles with ≥ 7 walkable neighbours.
- **Auto-explore that refuses to step on known traps** declares a floor "done" when the only way on
  is past one. Report that case (`{ stop: 'trap' }`) instead of claiming the floor is explored.
- **A bot that chases what it can see dithers** at the edge of sight (step towards, lose sight, step
  back to explore). Give it a short memory of the last target position.

### A per-world damage table beats a single curve
A linear monster-damage curve made worlds 1–7 trivial and 8–10 a wall, because gear and perks
compound. `dmgScale(L) * WORLD_DMG[world]` with values found by the balance table (deaths, lowest
HP %, potions per floor, HP lost to each Warden) flattened it. Two non-numeric fixes mattered more:
crowd-control immunity after a freeze/stun (chained freezes were the top killer in the ice world) and
weakening a boss's summons (the final boss's minions were full-strength floor-100 monsters).

### Software-GL browser tests: wait for state, and beware timers
- A 60 ms touch under SwiftShader can arrive after a 480 ms long-press timer and become an inspect.
  Dispatch `touchStart`/`touchEnd` back to back in the test.
- Camera smoothing and CSS fade-ins progress per frame; at 3 fps a screenshot lands mid-glide or
  mid-fade. Expose a debug `snap()` and wait for the screen, not the clock.
- "Not black" brightness checks should test for 0 (the NaN-bloom failure), not for "bright enough":
  boss arenas are legitimately dark.


## Game 050: Tomebound — a match-3 RPG with an idle town in three.js (2026-10-01)

### Test the event stream, not just the board
The board resolves a move instantly and emits `swap / clear / make / fall / shuffle / morph`
events that the 3D view replays. A board that ends up correct is not enough: if a `fall` names
a gem that isn't where the view thinks it is, the view desyncs even though the sim is right.
`dev/simtest.mjs` keeps a **mirror** (id → x, y, type, special) and applies every event to it
exactly as the view does, then compares it to the board after every action — over thousands of
random moves, spells and potions. It also asserts the usual invariants (full board, unique ids,
no standing match, a legal move exists). The view still calls `sync(board)` when the queue
drains, but with the mirror test passing that sync never has anything to fix.

### Linear curves, then a per-region trim
A quadratic monster-HP curve outgrew the hero's damage per turn (4 → 19 over 30 levels, while
HP grew 21×) and fights stretched to 40+ turns. Making monster HP and damage near-linear fixed
the baseline (`dev/duel.mjs` probes fixed levels with no books), but in the full campaign books,
spell ranks and forged gear compound and late fights dropped to 3 turns. A per-wing trim on top
(`WING_HP`, `WING_DMG`) restored them — weighted towards **HP rather than damage**: the damage
trim made big skull cascades one-shot the low-HP class (9% of max HP per skull), which reads as
unfair, while more HP just makes a fight longer.

### A class balance table, not a single win rate
The first campaign table looked fine overall and hid that the Warrior never lost while the Mage
lost 70% of boss fights. Per-class tables, plus a `BOSSLOG=1` line per boss attempt (turns, HP
left on both sides), showed the cause in minutes: deaths in 2–3 turns (spikes, not attrition),
and fire-resistant bosses walling a fire-heavy spell list. Fixes were a Mage start-of-fight
shield, stun immunity after a stun, and making the bot weigh resistances.

### An event with two paid choices is a soft-lock
The bot stalled in wing 2 with "nothing to do": the only open node was a merchant event whose
choices both cost gold, and it had none. Every event now has a free choice. Same family as
game-049's sealed-vault teleports — only a bot that plays the whole map finds them.

### Symptom: the grass is purple and has shadows on it
A hand-built polar-grid terrain was wound clockwise seen from above, so the whole top was
back-face culled — and what showed through was the *inside of the rocky cone underneath*,
purple, receiving the buildings' shadows. It looked like a lighting bug. For a y-up surface
built from `(ring r, angle s)`, the triangles are `(a, a+1, b)` and `(b, a+1, b+1)`.

### Bloom per scene
One bloom setting for a pastel daytime island and a gem board doesn't work: at threshold 0.82
the island's sky and white clouds bloomed into fog. `setActive()` now sets bloom threshold and
strength per scene (town 0.95 / 0.22, battle 0.9 / 0.42).

### Small DOM traps
- `Element.append(null)` appends the text **"null"** — filter optional children.
- A "value changed" pop animation that starts from `opacity: 0`, re-triggered every second by
  idle production, keeps the resource bar permanently invisible. Pulse `transform` only.
- SVG `<animate>` on a map node means Playwright never sees it as "stable" and `click()` times
  out; use `locator.dispatchEvent('click')` (real users are unaffected).

### Software-GL tests: the dt cap slows game time
At ~2 fps a 50 ms `dt` cap runs the game at 10% speed, so a cascade of 30 battle events took a
minute to replay and "victory panel within 20 s" failed. In `?debug=1` the cap is 200 ms.
Panels with entrance animations also need a beat before a screenshot or they're captured at
opacity 0.

### Off-centre models should face the camera
The monster stands to the right of the board; facing +Z, the camera saw its side. Rotate it by
`atan2(-x, cameraDistance)` when laying out.

### Invisible pick boxes must not be taller than what they stand for
Plot hit-boxes were 3.3×4×3.3 so a tap on a building's roof would register — but on an empty
plot that 4-unit-tall invisible box sat in front of the plot *behind* it, and on a phone's
steeper view a tap on a rear plot built on the front one. Empty plots now have flat boxes;
built plots get a box sized to the building. The touch test caught it by asserting **which**
plot was built, not just that something was.

### Assert a tap target isn't covered before tapping it
On an 844×390 phone the town's tutorial hint (bottom-centre) sat on top of the plots, and the
taps landed on the hint. The phone test now checks `document.elementFromPoint()` at the tap
point before every tap; that turned a vague "nothing happened" into "covered by #town-hint".


## Game 054: Pale Engine — a first-person shooter with procedural levels in three.js (2026-10-03)

### Per-cell floor and ceiling heights are the whole level format
DOOM's sectors map neatly onto a grid where every open cell has its own floor and ceiling.
Stairs, daises, lava pits, crates you can shoot over, balconies and open-air courtyards all
fall out of it, and so do collision (a player body is an axis-aligned square that can step up at
most `STEP`), ray casts (DDA through the grid, checking the ray's height against each cell's
floor and ceiling) and the mesh build (floors, ceilings, walls where open meets solid, step
faces and lintels where neighbouring heights differ).

### Make the room graph exactly the tree you asked for
Corridors are A*-routed with every room, every room's 8-ring and every earlier corridor's
8-ring marked impassable, and doors only on a room's ring away from its corners. A corridor
then never touches anything but its two rooms, so the generator *knows* the connectivity.
That's what makes keys sound: lock edges on the start→exit path, define zones as components
without the locks, put each key in the zone before its lock, and only add loop corridors
inside a zone so a loop can never bypass a door.

### Let the generator play its level, then let a bot walk it
The generator validates by flood fill (collect keys, open their doors, repeat) and retries
with the next attempt seed on failure. That proves the *graph* is right, not that a body fits
through it. `dev/simtest.mjs` therefore walks a bot along the BFS path with the real
`World.move` and the player's box: a stall of four simulated seconds fails the level. Two
things that check caught or guards against: a terminal whose front cell could be given to
solid decor (the cell wasn't reserved), and step heights after quantising stair interpolation
(keep the ideal step ≤ 0.25 m so rounding to quarter metres can never exceed 0.5).

### Wall winding: right = up × n
`n = (0,0,1)` gives `up × n = (1,0,0)`. Writing the right vector as `(-nz, nx)` instead of
`(nz, -nx)` silently flips every wall's winding — with `FrontSide` you see the sky through
the walls from inside and the backs of walls from outside, which looks like "the level is
open to the void". Floors and ceilings were right, so it only showed in the first screenshot.

### A lightmap over the XZ plane lights walls, floors *and* monsters
Bake light per texel (4 per 2 m cell) with hard line-of-sight against solid cells, blur once,
soft-clip (`x / (1 + 0.22x)`) so stacked lamps saturate rather than blow out, and dilate into
the walls so bilinear sampling beside a wall never pulls in black. The world shader samples it
at `worldPos.xz + normal.xz * 0.35`; the actor shader samples it at the monster's position, so
monsters walking under a lamp brighten without a single three.js light. Flickering lamps and
glowing liquids go into a second map whose alpha is a per-light phase. Dynamic lights
(muzzle flashes, rockets, explosions) are 8 uniform slots filled each frame by priority.

### Bump scale is a length, not a strength
With derivative bump mapping (`dFdx(height)` into `perturbNormalArb`), the gradient term is
`Δheight / pixelWorldSize`, so `uBump` should be the real relief depth in metres (~0.035).
7.0 (a typical "strength") turned every texture into noise.

### Merge rigid parts per bone
A procedural monster has 20–60 primitives (horns, teeth, plates, eyes). Merging every rigid
part of a bone into one geometry with vertex colours and a glow attribute makes a monster 6–14
draw calls; geometry is cached per species and shared by every instance, materials are per
instance (hit flash, dissolve, elite tint).

### First-person guns: keep the back of the gun 0.3 m from the camera
The first viewmodels put stocks and receivers ~0.1 m from the eye: they filled the screen as
dark planks, and the forearm cylinder pointed *at* the camera. Rest positions around
`(0.2, -0.22, -0.55)`, forearms rotated down and back out of the bottom of the frame, a rim
light behind the gun and lights tinted from the lightmap at the player's feet made them read.

### Test waits must not match their own command line
`until ! pgrep -f "dev/browsertest.mjs"; do sleep 5; done` never ends: `pgrep -f` matches the
waiting shell, whose command line contains the same string. Run the test itself in the
background and wait for it to exit instead.

### Pin the seed in debug runs and print it
A browser test that starts a fresh random campaign is a different level every run, so a
failure that depends on the layout (a terminal in an awkward corner) won't reproduce.
`?debug=1&seed=N` fixes the campaign seed, and the test prints the seed it used.

## Game 055: Rotorstorm — a helicopter bullet hell in hand-written WebGL2 (2026-10-03)

### One noise function, two machines
Ground units need to know where the water is, and the shader paints the water. Instead of
baking a heightmap on the CPU and uploading it, the same value noise is written twice: in JS
(`Math.imul`, `>>> 0`) and in GLSL ES 3.00 (`uint` arithmetic, which wraps mod 2³²). The two agree
bit for bit on the hash, and to within float32 rounding on the interpolation. Two details matter:
add 2³⁰ to the lattice coordinates *as integers* before hashing (converting a negative `int` to
`uint` is the one step the languages might disagree on), and reduce `sin()` phases on the CPU
before they become uniforms (mobile GPUs lose precision on large arguments). The browser test
reads random texels back from the baked chunk (`readPixels` on the FBO) and compares their
material with `terrain.kind()`. It has never disagreed.

### Premultiplied alpha makes additive free
With `blendFunc(ONE, ONE_MINUS_SRC_ALPHA)` and premultiplied output, a fragment with alpha 0
simply adds its colour. So every sprite (normal, shadow, glow, fire, bullet) shares one shader,
one blend state and one instanced draw per layer, and "additive" is a per-instance flag that zeroes
alpha. Upload atlases with `UNPACK_PREMULTIPLY_ALPHA_WEBGL` so filtering stays correct.

### Channel-coded bullets
Bullet sprites store *core* in R, *body* in G and *rim* in B, computed from an SDF with 3×3
supersampling. The shader builds `core·white + body·tint + rim·tint·0.22`, so one sprite serves
every palette colour and every bullet has a white core that the bloom picks up. Readability on
snow and sand came from the dark rim, not from making the bullets brighter.

### Stamp decals into the terrain, not on top of it
Craters, scorches, wrecks and tank treads are drawn with the sprite batch straight into the baked
chunk's albedo attachment (`drawBuffers([COLOR_ATTACHMENT0, NONE])`, `colorMask(…, false)` so the
material channel in alpha survives). They cost nothing per frame, scroll with the ground, and the
water shader still knows a crater on a beach is land.

### Name the unit in the signature
`smokePuff(x, y, s)` took `s` as a size in world units at every call site, but used it as a sprite
*scale*: every missile trail spawned puffs hundreds of units wide, and the whole screen filled with
grey. Unit tests can't see that; the first close-up combat screenshot did. Write the unit into the
parameter name and the JSDoc (`size` in world units, with the sprite's own size in the comment).

### Gated bosses: let shots pass the core while it's shielded
The dreadnought's missile silo sat directly behind its invulnerable bridge, so every bullet from
below hit the bridge and stopped: the "destroy all turrets" phase could never end without the
safety timeout. The headless god bot caught it at once (phase 1 took exactly 75 s). While a phase is
gated on parts, the core no longer absorbs shots. Shield plates (Bastion) still do, because
blocking is their job.

### Balance from a bot needs a realistic shopping list
The first balance table had ops 1–2 harder than ops 3–5, because the bot's assumed upgrades
(`typicalOwned`) were far stingier than the salvage an operation pays out. With budgets set from
measured income, an intensity ramp per operation (0.52 → 1.15) and boss HP set for 60–100 s fights,
the curve runs the right way. A dodging bot sees every bullet, so its hit count is a floor for a
human, not an average.

### `touch-action: none` on body blocks scrolling overlays too (again)
game-040 found this; it bit again. The canvas needs `touch-action: none`, but menus that overflow
on a landscape phone need `touch-action: pan-x pan-y` on the overlay and panel, or the Launch button
is unreachable. The phone test now scrolls the briefing with a real CDP touch drag rather than
setting `scrollTop`, which is how the earlier version missed it.

### SwiftShader runs the sim at a crawl
At one or two frames a second, a 1/120 s fixed-step loop capped at 0.05 s per frame runs the game
at about 7% speed, and a boss fight takes ten real minutes. A debug-only `fast=N` URL parameter
runs N times more simulation per frame, so the browser tests stay under ten minutes without
touching gameplay code paths.

---

## Early-games refresh: conventions retrofitted to games 001–036 (2026-10-04)

The full audit and backlog are in [docs/refresh-plan.md](../refresh-plan.md). These are the reusable lessons.

### Symptom: a game shows a blank page in some browsers → `localStorage` threw
Reading `window.localStorage` throws a `SecurityError` when the browser blocks site data (some private modes, strict privacy settings, sandboxed iframes). A bare `localStorage.getItem(...)` at module load stops the whole game. Nine early games did this. Guard **every** access, reads included, and fall back to defaults:

```js
let best = 0;
try { best = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch { /* storage blocked */ }
```

Log a `console.warn`, not `console.error`, when storage is unavailable: it's an expected condition, and browser tests fail on console errors. `NOSTORAGE=1 node dev/smoketest.mjs` makes every access throw, so you can check all games at once.

### Silence a background tab without touching game code
[lib/page-audio.js](../../lib/page-audio.js) replaces `window.AudioContext` with a subclass that records each instance, and wraps `HTMLMediaElement.prototype.play`. On `visibilitychange` it suspends whatever was running and resumes exactly that when the tab returns. It must load before the game's own scripts, so it is a classic `<script>` in `<head>`. It works for Kaplay, Phaser, three.js and hand-written Web Audio because they all construct a standard `AudioContext`. It holds instances through `WeakRef`, so a game that makes a context per sound doesn't leak.

To test it, fake **both** `document.hidden` and `document.visibilityState`. Kaplay reads `visibilityState`, and with only `hidden` faked it resumed its own context the moment it was suspended. Phaser also suspends its context on window `blur`, which a real tab switch fires first. So dispatch `blur` before `visibilitychange`, or Phaser's focus handling will resume it.

### Symptom: the canvas is cut off on a phone, but nothing scrolls sideways
A fixed-width canvas (800 px) centred by a flex container overflows **both** sides. The left half can't be scrolled to, so `document.documentElement.scrollWidth` doesn't grow and an overflow check passes. Check each canvas's `getBoundingClientRect()` against `innerWidth` instead. To fix it, keep the backing size and scale with CSS: `width: min(800px, 100%, (100dvh - 150px) * 4 / 3); aspect-ratio: 4 / 3; height: auto` *(game-001)*.

**Kaplay 3001 exception** *(game-002)*: CSS-scaling a Kaplay canvas breaks input mapping. Kaplay maps `offsetX` through its own viewport, so taps land on the wrong gem. Pass Kaplay's own `scale` option instead, computed once at boot:

```js
const FIT_SCALE = Math.min(1, (innerWidth - 16) / 608, (innerHeight - 16) / 708);
const k = kaplay({ width: 600, height: 700, scale: FIT_SCALE });
```

### Kaplay v4000: three silent no-ops, verified in the browser *(game-032, game-016)*
- **`obj.scale = k.vec2(...)` without a `k.scale()` component** stores the value, but the transform stays at 1. The slime wobble in game-032 never moved for this reason.
- **`obj.color = k.color(255, 255, 255)`** assigns a *component object*, not a colour. Use `k.rgb(...)`. game-032's hit flash never showed for this reason.
- **A child at the same z as its parent is drawn under the parent's fill.** A text label added to a button rect was invisible until it got `k.z(parentZ + 1)`. A child placed *outside* the rect showed fine, which hides the bug.

### Kaplay: switch scene on touch *release*, not press *(game-016)*
In game-016, a global `k.onClick(next)` that called `k.go()` on a touch **press** left the new scene ignoring every later swipe. Kaplay's touch-to-mouse emulation never saw a fresh press. Moving the scene change to the release fixed it. Arm the handler after a short wait, and require a fresh press, so the release of the gesture that got you here doesn't count:

```js
function onNextTap(fn) {
    let pressed = false;
    k.wait(0.15, () => {
        k.onMousePress(() => { pressed = true; });
        k.onMouseRelease(() => { if (pressed) fn(); });
    });
}
```

### Tap targets in a fixed-resolution, letterboxed game
A game drawn at, say, 900×680 and letterboxed onto a 390 px-tall landscape phone is scaled by `min(vw / W, vh / H)` ≈ 0.57. A 44 px finger target therefore needs `44 / scale` ≈ 77 game pixels. Size touch buttons (and taller bars to hold them) from that, only on `(pointer: coarse)`, and have the browser test assert the on-screen size rather than the game-unit size *(game-016, game-017)*. In portrait the scale is smaller still; say so in the test output rather than pretending it's 44 px.

### Prove small puzzle levels solvable with a breadth-first search *(game-016)*
For Sokoban-sized levels, a BFS over `(player, sorted crate positions)` finishes instantly. It proves every level can be solved and gives the shortest solution, which the browser test then plays through the real UI. That's stronger than "verified solvable" in a comment, and it documents the par for each level.

### Floors you can trust: generate, flood-fill, retry *(game-032)*
Scatter pillars, flood-fill from the spawn, and reject the layout unless the fill reaches every floor tile. After 60 failed attempts, fall back to an open room. Put the exit in the farthest fifth of the reachable tiles, so every floor is a crossing. Expose `check()` on a `?debug=1` hook so the browser test can assert reachability, exit placement and the enemy mix over 60 generated floors.

### Software-GL: Phaser's clock runs slower than wall time *(game-022)*
Phaser caps its frame delta, so under SwiftShader a 4.5 s `time.delayedCall` can take longer than 5.5 s of wall clock. Wait for the state you need (`btn.input.enabled`), not a fixed sleep. This is the same lesson as the three.js notes under game-049 and game-050.


---

## Games 057–076: the shared template, and what broke after release (2026-10-14)

Twenty games went in between 2026-10-05 and 2026-10-13. Looking at them together: they
converged on one layout without anyone asking them to, and their patch releases
fixed the same few kinds of bug again and again. Both are now in the scaffold skill
([.claude/commands/scaffold-game.md](../../.claude/commands/scaffold-game.md)): the
layout as Section 2S, the default (its harnesses were run on the untouched
scaffold, with three.js and with Canvas 2D), and the bugs as the Step 5 checklist.
This section is the reasoning behind both.

### The layout they converged on

| | What | Why |
|---|---|---|
| `js/sim/` | Pure rules: no DOM, renderer, `Math.random`, clock or storage. `newGame(seed)`, `step(G, input, dt)`, `serialize`/`deserialize`, `G.events` | A bot plays the whole game in Node in seconds; a seed replays exactly; saves are a JSON round trip. Every `simtest.mjs` starts with a grep that enforces it |
| `js/sim/bot.js` | An auto-player that drives the same input as the player | It balances the game, proves it finishable, plays the attract-mode demo, and finds soft-locks (game-061, 062, 066, 069, 073) |
| `js/view/` | Reads `G`, answers events, never writes `G` | The game runs headless; the view can be rebuilt without touching rules |
| `js/main.js` | Fixed step (1/120 s), a 50 ms frame cap, `?debug=1` hooks on `window.__xx`, `&fast=N` | Tests under SwiftShader (a few fps) finish in minutes and wait on state, not time |
| `js/input.js` | Keyboard, gamepad and touch merged into one state, plus a press queue | See the input bugs below |
| `js/save.js` | Every `localStorage` access guarded; a format version | Blocked storage crashed nine early games at load |
| `dev/simtest.mjs` | purity · rules · generation over many seeds · determinism · save round trip · bot playthrough · balance table | |
| `dev/browsertest.mjs` | Desktop flow by real keys and clicks; touch-only phones at 390×844 and 844×390 with real CDP touches; blocked storage; fails on any console error | |
| `dev/play.mjs`, gallery pages | One screenshot after a snippet; models or sprites on a neutral page | Judging art in the scene hides what the geometry does (game-074) |

Seventeen of the twenty render with three.js r165 from unpkg through an import map;
game-075 and game-076 use Canvas 2D (075 adds a hand-written WebGL CRT); game-072 is
an imported single-file build on three.js r128. None used Kaplay or Phaser.

### What broke after release

The fixes that went out as patch versions, grouped. The ones already written up
elsewhere are linked; the rest are here.

**Input on phones** (the largest group)
- *The 100vh canvas* (game-058, game-067): see [§ The 100vh canvas bug, a second time](#the-100vh-canvas-bug-a-second-time).
- *Symptom: on phones, rapid attack taps are ignored, but not on desktop.* A frame shorter than the fixed step runs no sim step, and the loop cleared the frame's presses anyway. High-refresh phones run many such frames. Keep presses (and releases, and look deltas) set until a step has consumed them (game-059 `main.js` `carry`, game-071 v1.0.1). Queue a tap that arrives mid-swing and start it when the swing ends.
- *Symptom: a menu opens and instantly closes on a phone.* Touch buttons act on finger-down, so the menu opened under a pressed finger; lifting it sent a `click` to the menu's backdrop, which closed it. Ignore pointer clicks (`e.detail > 0`) whose `pointerdown` did not start inside that menu; keyboard clicks (detail 0) still count (game-071 v1.0.3).
- *Symptom: a right-click on the map opens the game's menu and the browser's.* The game opened its menu on `pointerdown`; on Windows `contextmenu` fires on mouse-up, landed on the new popup and was never cancelled. Open context menus from the `contextmenu` event and `preventDefault()` it, on the popup too (game-076).
- Menu presses merged at low frame rates, a key that closes a dialogue also opening a shop, the touch deck missing until the first in-game touch, and a scrolled button sitting under the back link: see game-074 and game-073 below.

**Rendering**
- *NaN pixels through bloom* (game-065, game-074): [§ a box blinks over the scene](#symptom-a-box-blinks-over-the-scene-every-few-seconds-in-a-different-place-each-time--a-nan-pixel-through-bloom), [§ `Color.copy(0xff8800)` is NaN](#symptom-the-frame-goes-black-except-a-strip-of-sky--colorcopy0xff8800-is-nan).
- *Symptom: barrels, pillars and candles look hollow and see-through.* A shared `Builder.cylinder` wound its wall quads clockwise seen from outside, so three.js culled the outer faces and only the inside of the far wall drew. Wind counter-clockwise from outside (game-071 v1.0.6). When a hand-built mesh looks wrong, try `side: DoubleSide` once: if it fixes it, the winding is backwards.
- *Symptom: whole buildings slowly roll.* The overworld registered every object with a moving part in `userData` (gear, needle, prop) as a spinner, so the building holding the gear spun with it. Register moving parts explicitly, by kind (game-066 v1.0.2).
- *Symptom: arriving in a dungeon shows a flat beige screen.* The third-person camera's wall check sampled every 1.6 m and skipped the end point, so a camera just inside a wall was never pulled in. Sample every 0.5 m including the end, and keep the camera 35 cm clear (game-071).
- *Symptom: cars sink into one side of a banked road and float on the other.* The model rolled by the track's banking with the wrong sign. Pose vehicles from the ground itself: sample the road height under the nose, tail and both sides, and derive pitch and roll from those (game-069 v1.0.1).
- The drill spinning about the wrong axis (game-073): [threejs-api § Common gotchas](../threejs/threejs-api.md#common-gotchas).
- Characters and portraits that read wrong (a naked-looking angel, a beard that looked like a huge grin, game-074 and game-073): build a neutral model page and look at every face at the size the player sees it.

**Rules and content**
- *Symptom: "Take all" freezes the game.* Coins rolled as a loot entry never left the container's list, so the loop never ended. Remove the entry when it is taken, and make every "until empty" loop stop when a pass makes no progress (game-071 v1.0.5).
- A quest that points at a locked feature, and an empty event page that silently replaces a chest: see game-076.

**Repo**
- *Five of the twenty were renumbered* after another session's game took their number on main first (062 → 064, 065 → 066, 068 → 069, 069 → 070, 072 → 073). Check `origin/main` and the open branches for the next free number before creating the folder, and when it happens anyway, rename everything in one commit, including the `game-NNN` paths and port numbers inside `dev/`.

### A browser test that checks state passes on a blank screen
While the Section 2S scaffold was being written, its portrait-phone run passed every check (the player moved, the dash fired, the buttons were 44 px) while the screenshot was empty: the camera had backed off to fit the field into a tall screen, and a fixed `Fog(…, 30, 70)` hid everything past 70 units. Set fog and the far plane from the fitted camera distance, and open the screenshots after every run. game-065's NaN box and game-074's angels were also found by looking, not by asserting.

## Game 057: Hivebreaker — a twin-stick shooter whose bot has a skill dial (2026-10-05)

### A fallible bot is a model of a player, not a slower perfect one
[game-057/js/sim/bot.js](../../game-057/js/sim/bot.js) takes a `skill` in [0, 1]. At 1 it sees every bullet and aims true. Below 1 it decides *once per bullet*, with its own seeded random, whether it noticed it (a `WeakMap` from bullet to "seen"), adds aim jitter that changes every 0.3 s and scales with `1 − skill`, and rolls away from danger only some of the time. A perfect bot that never dies tells you a level is possible; a skill-0.4 bot that dies a few times in the right places tells you it is fair. The balance table prints both, per sector and difficulty (`BALANCE=1`).

### Two generation rules that keep a swarm moving
Props keep either no gap or a two-tile gap to walls and to each other: a one-tile or diagonal gap pins the bigger bugs, and a pinned bug is a room that never unseals. And a bug that ends up outside its sealed room crawls back in through a vent, so a room can always be cleared. Both came from the bot getting stuck, not from playtesting.

### Step the sim from the test, and let events flow as usual
`__hb.advance(sec, input?)` steps the simulation synchronously and then drains its events into the view, sound and HUD the normal way, so a test reaches a boss in one call and the boss's arrival still plays its banner, music and camera. A hook that only moves the sim leaves the screen showing a state that never happened.

## Game 059: Sister Circuit — a beat-'em-up with sprites baked from a rig (2026-10-05)

### Bake sprites to a palette-index atlas, and swap palettes on the GPU
[game-059/js/art/bake.js](../../game-059/js/art/bake.js) poses a 2D rig for every frame of every animation, rasterises it into an atlas whose red channel is a *palette index*, and ships a 32-entry palette row per character. The sprite shader looks the index up in a palette texture, so a grunt variant, a boss's rage colours or the hero's Overdrive glow is one uniform instead of another atlas, and a palette entry with alpha 255 is emissive (neon, visors) and ignores the stage's tint. The baker is pure JS, so `dev/spritesheet.mjs`, `strip.mjs` and `portraits.mjs` render the same art to PNG in Node for checking without a browser. Per-frame metadata (where the front hand is, at what angle) lets weapons attach to any pose.

### Carry presses to the next sim step
At 60 Hz steps on a 120 Hz screen every other frame runs no step; a jab pressed in one of those frames was cleared before the sim saw it. `main.js` keeps a `carry` of edges from frames that ran no step and ORs them into the next one. game-071 needed the same fix after release; it is now in the scaffold's input.

## Game 061: STARWRIGHT — a seeded space sim, balanced by a macro bot (2026-10-05)

### A macro bot that plays the economy finds design traps a playtest won't
`dev/macrobot.mjs` plays the whole progression through the real `Game` actions (build, refine, research, upgrade, trade, missions, warp, story) and replaces flight with time costs derived from ship stats. It's a clumsy player, but every early run stalled on a real design problem, each in a few minutes of machine time:
- **The refinery ate the ore that builds needed.** Builds that cost raw ore never became affordable, because unloaded ore was refined within seconds. Fixes: a raw *reserve* the refinery won't touch, and build costs moved onto refined materials after the first two modules.
- **Serial production starved everything.** One recipe per cycle meant steel arrived at a trickle. Every enabled recipe now runs a batch each cycle, with a per-recipe stock cap so coolant can't eat the ice that polymer needs.
- **A story gate needed a tier the player couldn't reach yet.** "Befriend two species" required Warp II, which required the next hull. The chapter now uses the species next door.
- **Generated content outside the progression.** Story sites and the warlord's haven could land beyond the warp range of the chapter that sends you there. The generator now guarantees them by BFS jump count per warp tier, and the galaxy test asserts it on 50 seeds.
- **A cap chain:** Shipyard Lv 5 → module cap 5 → Command Core Lv 8 (70 000 credits) stood between the player and the ending. Check the transitive cost of anything the ending needs.

Log *time spent per activity*. "Waiting on the refinery: 190 minutes" pointed at the real bottleneck faster than any milestone table.

### Log-depth buffer + ShaderMaterial: every chunk on its own line
With `logarithmicDepthBuffer: true`, custom shaders need `#include <logdepthbuf_pars_vertex>` / `_vertex` / `_pars_fragment` / `_fragment`. A preprocessor directive must start a line, so `'#include <x>'` spliced into a one-line `main(){ … }` fails to compile, and so does `#endif varying vec2 vUv;` when the include string doesn't end in a newline. Shaders compile lazily on first draw, so the broken mining-beam shader only failed when the beam first appeared. The browser test caught it because it mines. **Make the browser test trigger every effect at least once.**

### The payload-shadows-event-name bug, again
`emit(type, data)` built `{ type, ...data }`, and a rock-break payload carrying `type: 'stony'` turned the event into `"stony"`. Spread the payload first (`{ ...data, type }`) and name payload fields for what they are (`rockType`). game-040 recorded the same trap.

### Autopilot: avoid bodies, and align before accelerating
The straight line from a belt to home went through the star, and cruise dropped out at the gravity well every time. Two rules fixed it: steer toward a waypoint that skirts the first star or planet blocking the line (closest point on the segment, pushed out to 3.2 radii), and scale cruise speed by alignment (`cos` of the heading error), so the ship turns before it accelerates.

### Async content that changes layout breaks touch tests (and taps)
The New Voyage panel added its species portraits a moment after opening, which pushed LAUNCH down by 60 px. A CDP touch measured before the shift landed on empty panel. Reserve the space (`min-height`), and have tests wait for the content.

### Keep the subject beside the panel
Docked menus fill the right-hand half of the screen, so the docked camera looks at a point *right* of the station (along the camera's right vector). The station then sits in the visible left half. The shipyard tab uses the same trick to frame the player's ship.

---

## Game 062: Rotten to the Core — a fruit Diablo, balanced by a bot that plays the real API (2026-10-06)

### Line of sight must be an exact grid traversal
Line of sight first sampled the segment every 0.3 tiles. Projectiles step every 0.25 tiles. Where a shot grazed a wall corner, one said "clear" and the other hit the wall, so a ranged hero standing in a corridor shot the same corner forever (the bot sat there for 150 simulated minutes). An Amanatides–Woo DDA visits every tile the segment touches, and when the ray passes exactly through a corner it requires both neighbours to be clear. Use one exact traversal for vision, aggro and "can I shoot that", and let projectiles be the generous one.

### Every position write needs the same collision check
Three different bugs put an actor inside a wall, and every one was an unchecked position write: a corner-slide nudge in `moveActor`, the fallback spot for a portal back down (`floor(x) + 0.5` of a spot that was already in a wall), and a knockback. Once embedded, `passable()` fails in every direction and the actor freezes. Two fixes: check every write, and as a safety net, if the hero ever starts a tick in a wall, spiral out to the nearest free spot (`unstick`).

### Don't find "new" events by index in a capped queue
The sim keeps its event queue bounded (game-040's advice). The game layer looked for the stairs event in `events.slice(before)`, where `before` was the length before the tick — but the cap had already trimmed the front, so the stairs event sat at an index below `before` and was never seen. In headless runs nothing drains the queue, so it was always at the cap. Count events with a sequence number and take the last `seq - seqBefore`.

### A bot finds the soft-locks a playtest won't
`js/sim/bot.js` explores every room, fights with a per-class rotation, loots, equips by score, uses Portal Pies, sells in town and takes the stairs. Each of its stalls was a real game bug: the corner shot above, a shrine that never worked (`{ ...defaults, ...mapSpec }` let the map's `kind: 'ripe'` overwrite the object's `kind: 'obj'`), a potion on the floor that could never be picked up with a full belt (and an intent that kept walking to it), and two equippable items that kept swapping (a two-hander pushes the shield out, the shield pushes the two-hander out). Give the bot an attention budget per target (`spent[id]`, then ignore it) so one unreachable chest doesn't stall a 40-minute run — and then go and fix why it was unreachable.

### Balance a loot game with the full loop, not with fights
The balance numbers that mattered came from the whole loop (explore → loot → equip → level → town → descend), not from duels: the first ranger died five times on floor 1 because a pack of six grapes outlasts a single-target seed shot at level 2. Seed Shot now pierces one enemy, and rangers start with a little more Freshness. Durian's summons (two Durian Brutes) were the top killer on floor 12; one brute plus three grapes keeps the fight hard without a wall. Final table: every class beats the game on three seeds in 33–55 simulated minutes, arriving at level 23–28 with 0–5 deaths.

### Re-rendering a panel on click breaks double-click
Selecting an inventory item rebuilt the panel's HTML, so the second click of a double-click landed on a brand-new element and `dblclick` never fired. Update the selection in place (move a `.sel` class, rebuild only the context row). The browser test caught it by double-clicking for real.

### Wait for frames, not milliseconds, before clicking the 3D world
Under SwiftShader the first frame after building a level can take seconds while shaders compile. A test that teleports the hero, waits 400 ms and projects an NPC's position to click it uses the *old* camera and clicks the HUD. Expose a frame counter from the view and wait for two new frames before projecting; also make the debug teleport clear the hero's path, or it keeps walking to the last click.

### Characters for a top-down camera: faces up, hats small
With the camera ~50° above the floor, a face placed at mid-height on a round fruit is foreshortened to nothing and a full-size helmet hides the fruit entirely. Faces sit higher on hero bodies (10% of the height above the profile's face line) and are 20% bigger; helms and caps are scaled to ~80% of the body radius at the top and sit on the crown. Decor attached to south-facing walls looked like it floated mid-room once those walls were cut away in the vertex shader — hang cobwebs and roots on north walls only.

### A more specific selector silently keeps its transform
On phones every panel was meant to stretch edge to edge with `.panel { left: 8px; right: 8px; transform: none }`, but the dialogue box kept `.panel.center { transform: translateX(-50%) }` — two classes beat one — and slid half off the left edge. Nothing in a desktop test notices. Override at the same specificity (`.panel.center { transform: none }`), and have the phone test open every kind of panel and assert its bounding box sits inside the viewport.

### An invisible joystick zone eats every tap under it
The floating stick was a transparent `#stick-zone` (bottom-left 44% × 55%) with `pointer-events: auto`, above the canvas and the loot labels. Tapping an item or its label there did nothing — on a phone that is a third of the screen, and the bug report was "items aren't getting picked up". Desktop tests never touch it. Make the zone `pointer-events: none` and treat it as a region: a canvas `pointerdown` inside it becomes a *pending* stick that only activates after ~14 px of drag; released before that, it's a tap. Test it by putting a label inside the zone and asserting `elementFromPoint` at its centre is the label. Also make pickup forgiving on touch: walk-over pickup (skip items the player dropped, or they bounce straight back) and an attack button that fetches loot when nothing is in range. *(game-062 `js/input.js`)*

## Game 063: Tee & Sorcery — a golf RPG whose courses the physics and the renderer share (2026-10-06)

### Paint a course from ordered layers, and give both sides the same grids
A hole is a list of shapes (ellipse, path, square), each with a surface and optional height operations (raise, plateau, flatten to the lake level, pyramid). Later layers paint over earlier ones, so an island green listed after its lake rises out of the water and an open-water hole listed after an ice sheet breaks through it. `buildCourse()` evaluates the layers once into three 0.5-unit grids — height, surface id and distance to playable ground — and everything reads those: the ball, the bot, the minimap and the terrain shader (which turns the surface grid into blurred per-surface mask textures). What you see is exactly what the ball hits. *(game-063 `js/sim/course.js`)*

### A golf search bot: geodesic distance, risk-aware refinement, scoring progress not HP
`dev/simtest.mjs` proves all twenty holes playable with a bot that clones the world (`structuredClone` of a plain-data state) and plays candidate shots out with the real physics. Four things made it trustworthy:
- **Geodesic, not straight-line, distance to the cup** (Dijkstra over a 2-unit grid, hazards passable at a cost), so doglegs and island greens are understood.
- **Symptom: the Dijkstra reached 3% of the grid.** Distances were stored in a `Float32Array`; the float64 key popped from the heap was then *greater* than the rounded stored value, so `if (d > dist[k]) continue` skipped almost every node. Use `Float64Array` for any priority-queue distance store.
- **Risk-aware refinement.** A bot that plans with perfect strikes but executes with timing errors is risk-blind: it kept hooking a "perfect" corner-cut into the woods. Re-score the best candidates under a hook, a slice, a fat and a thin strike and weight the average.
- **Score boss progress, not HP.** The final boss's HP resets when he transforms, so "HP before − HP after" made the killing blow worth −2 and the bot never took it. Count damage across phases.
Calibrate pars with the *noisy* bot. The perfect-strike search bot chips in from 100 yards and is no guide to a human. *(game-063 `js/sim/bot.js`)*

### Golf feel: backspin on the first landing, and a cup sized to dispersion
Keeping all the tangential speed at landing let a drive roll 85 yards. Each club now keeps only part of its speed on the first bounce (driver 42%, wedge 16%), which also makes wedges check up on greens. A stylised cup must still be small relative to *shot dispersion*: at 0.5 yd, chip-ins from 100 yards were routine; 0.34 yd with a 4.6 u/s capture speed feels right.

### Floating islands: never interpolate heights into the void
Bilinear sampling between a land cell and a void cell (−80) builds a fake cliff, and the contact code then teleports a ball falling past the edge back up onto it. On sky courses, a point over a void cell is void; a point over land replaces any void corners with the land corners' average, so the edge is sharp. *(game-063 `sampleH()`)*

### Fair moving bosses: move on their own turn
A sandworm circling in real time could not be hit from beyond six yards, because the swing meter makes timing a lead impossible. It now holds still while you aim and slithers during its turn. A boss that knocks your ball into a hazard returns it without a penalty stroke.

### Rendered portraits from the 3D characters
A second, tiny `WebGLRenderer` on an offscreen 160 px canvas (`preserveDrawingBuffer: true`) renders each speaker's rig head-and-shoulders and caches `canvas.toDataURL()` per speaker × expression. Dialogue portraits then always match the models, with no art files. *(game-063 `js/view/portrait.js`)*

## Game 064: Kraken's Gambit — chess with sea monsters, kept honest by perft (2026-10-06)

### Test the move generator with perft, then let chaos loose on top
Perft (counting the leaf nodes of the legal-move tree to a fixed depth) on five standard positions proves the move generator exact before anything else is built on it: the start position to depth 4, Kiwipete to depth 3, and three positions full of promotions, en passant and castling traps. Only then do the sea events go in, and the sim test plays 250 random Tempest games (about 35,000 plies) checking after every ply that both kings exist, no pawn sits on rank 1 or 8, the side that just moved is not in check, and each side still has 16 pieces between the board and the Locker.

### One function says how a record moves the pieces, and the view replays it
`Match.play()` returns records `{ move, event }`; `applyRecord(map, rec)` is the *only* description of how a record moves piece ids around, and the 3D view moves its ships with it. The sim test runs `applyRecord` on a mirror of piece ids for every ply of those 250 games and compares it square by square with the real board, so the fleet on screen can't drift from the game. When a view needs to animate what the sim did, give it a replayable description, not a second implementation.

### Random events need fairness rules, applied to a copy
Every candidate outcome of a sea event is applied to a copy of the position and rejected if a king is missing, a pawn is on its last rank, the side that just moved is in check (an illegal position), the side to move has no legal move, or the material is a dead draw. Up to ten candidates per event, then the next event type, then calm water. Castling and en passant rights are dropped when an event moves what they depend on. The test also checks that no event ever ends a game by itself.

### Search in a worker, with the clock injected
The negamax search runs in a module `Worker` (`new Worker(new URL('./aiWorker.js', import.meta.url), { type: 'module' })`) and falls back to the main thread if the worker fails. The search module takes `now` as an option instead of calling `performance.now()`, so it stays pure and the sim test can run it in Node with a fake clock.

## Game 065: Worldroot — an idle clicker whose progress bar is a tree that really grows (2026-10-06)

### An idle economy runs away unless something costs faster than everything else pays
The first draft used Cookie Clicker's spirit ladder plus a tree track (+5% per level, cost ×1.36) and stage upgrades (×1.5 each). The bot finished *the whole game* in 17 minutes: every purchase paid back in seconds, so the economy compounded faster than any cost grew. Two fixes made the first run take ~50 minutes: weaker per-level and per-stage multipliers (1.03, ×1.3), and tree costs that take a ×4 step at every new stage. Measure payback (cost ÷ added income), not prices: `dev/pace.mjs` printing "stage N at time T" for a bot that buys whatever pays back fastest found every problem in minutes.

### Prestige from total currency feeds back on itself; tie it to a bounded measure
Heartwood first came from `cbrt(all-time motes)`, Cookie Clicker style, at +1% production each. Because income compounds inside a run (motes in a fixed time grow like income⁴ or more here), doubling production more than octupled the motes of the next run, and heartwood doubled every minute after the first hour. A fourth root only delayed it. What worked was paying heartwood for **how tall the tree grew** (`40 × 1.12^(level − 50)`) and making the tree cost **super-exponential** past level 50 (`× e^(0.005 (L − 50)²)`): extra production buys fewer and fewer levels, so each rebirth plateaus instead of exploding. Check the loop gain, d(log reward)/d(log income), and keep it below 1.

### Growing a mesh in the vertex shader
The whole tree is one merged mesh built once from a seeded skeleton; every segment carries the levels at which it starts and finishes growing. The shader slides each segment out of its start point, and children are always born after the part of the parent they sit on has finished, so nothing ever detaches. Two details: a ring's radius depends on *how long since the tip passed it* (`uGrow − reached`), which gives the growing end a natural taper instead of a flat cut; and the bark repeat count around a branch is `floor(span × thickness)`, so the pattern doesn't get squeezed into stripes on thin new wood.

### Symptom: everything is pale lavender and the rim light is 1.0 everywhere → the tube is inside out
The bark looked washed out at every stage. Rendering each shader term on its own (`gl_FragColor = vec4(term, 1.0)` patched in through `material.fragmentShader` from the test page) showed the rim term at 1.0 across the whole trunk: the camera was looking at the *inside* faces of the tubes, so every normal pointed away. For a ring built as `n·cos + b·sin` with `b = d × n`, the quad must be `(a, b, c), (b, d, c)`. Bisecting a shader by its terms beats guessing.

### Frame the subject inside what the HUD leaves visible
`camera.setViewOffset` centres the tree in the uncovered part of the screen, but the fit distance must also be divided by the *fraction* of the screen left visible (`visibleHeight / height`, `visibleWidth / width`), or the tree overflows a phone whose bottom sheet covers half the screen. Fog density scaled to camera distance (`0.5 / distance`) keeps the subject clear from seed to World Tree while the forest beyond fades.

### Symptom: the distant trees hover over the hills → `CircleGeometry` has no inner vertices
`CircleGeometry(radius, segments)` is a triangle fan: one centre vertex and one ring at the rim. Displacing its vertices by a height function only moves the centre and the rim, so hills that rise at radius 34–94 simply weren't in the mesh, and props placed with the same height function floated up to 5 units above a straight slope. Use a polar grid with real rings (`polarGrid()` in game-065's `ground.js`, radii growing as `(i/n)^1.7` so the clearing stays fine), check every triangle faces up, and raycast the mesh against the height function at the radii where props stand.

### Symptom: a still cloud of dots builds up where particles faded → `gl_PointSize = 0` is not invisible
A pooled point system "killed" a spark by setting its size to 0 and leaving its position and colour alone. The spec only defines point sizes from 1 up, and many GPUs clamp 0 to one pixel, so every dead spark stayed as a dot at the spot it died, and clicking built a frozen cloud above the tree. SwiftShader drew them too, which made it testable: diff a screenshot after the sparks die against one from before the clicks. Kill a point by moving it outside the clip volume (`gl_Position = vec4(2.0, 2.0, 2.0, 1.0)`) and drive its colour by an alpha that reaches 0. Make sure the fade you compute is actually applied: this one was computed and never used.

### Walking round a circle: the heading is the tangent, −a − π/2
Models built facing +x and moved anticlockwise round the tree at angle `a` (position `(cos a, sin a)` in x/z) need `rotation.y = -a - π/2`. Three creatures used `-a - π`, which points the nose at the tree, so foxes, treants and stags slid sideways round it for a whole release and it read as "the fox looks weird". Check a heading with one case by hand: at `a = 0` the creature moves along +z, and `rotation.y = -π/2` turns +x onto +z.

### A creature that reads at a distance: one material, vertex colours, a faint self-glow
The polished Fox Spirit is smooth tapered tubes along Catmull-Rom curves (body, neck, muzzle, legs, tail) plus a few shaped spheres and cones, all sharing one `MeshPhysicalMaterial` with `vertexColors` (russet top and cream belly decided per vertex from the normal's y, dark socks and a cream tail tip from the position along the tube) and `sheen` for a fur rim. In a dark, foggy night scene it still turned into a silhouette away from the light, so `onBeforeCompile` swaps `totalEmissiveRadiance = emissive` for `emissive * vColor.rgb`: it glows faintly in its own colours. Frenet frames along a curve can flip handedness, so check the tube's normals point outward and flip the winding if not. Eyes are flattened spheres whose thin axis is aligned with the surface normal (`Matrix4.lookAt(dir, origin, up)`); aligned any other way, the dark rim swallows the iris. Build a close-up viewer page (`dev/creature.html`) before judging a model in the game, where it is a few dozen pixels tall.

### Detailed procedural models without a draw-call explosion
Remodelling six creatures from tubes, spheres and lathes took them from ~10 meshes each to 30–60, and a full grove from 548 draw calls to ~1000. Two fixes brought it to 406, below where it started: `bake()` merges, in every group, the child meshes that share a material (applying their local matrices, keeping only position, normal and colour), so animated joints stay separate groups while everything rigid inside them becomes one mesh; and all small features (eye rims, irises, pupils, glints, noses, blossoms) use one unlit `vertexColors` material so they merge too. Per-object animation that isn't needed goes as well: fourteen fluttering petals became one skirt that sways as a whole. Measure with `renderer.info` across the whole frame (`autoReset = false`, reset before `composer.render()`), or it reports only the last post-processing pass.

### A moving target in a slow browser test
Under SwiftShader a frame can take most of a second, so a test that reads a moving target's screen position and then taps can miss it. That isn't a flake to re-run: re-read and tap again, a few times, like a player chasing it.

### Adding side systems to a balanced idle game without moving its pacing
Worldroot v1.2.0 added ten side systems (kinship, expeditions, relics, a garden, quests, a shop, badges, feats) to a game whose pacing
was already tuned. What kept the core pacing in place:
- **Make the bot play the new systems**, the way a player would on each visit. Otherwise the pacing tests only measure players who ignore them.
- **Compare medians over many seeds, not one run.** Every new `rand()` call shifts the seeded stream, so each wisp after the first lands
  differently. One seed looked 30% faster; the same old code ranged 253–439 minutes to the World Tree across seeds. Twelve seeds settled it.
- **Switch off one system at a time** (copy `js/`, `sed` one effect out, rerun) to find what actually moves the pacing.
- **Anything that feeds the big temporary multipliers is worth far more than it reads.** "+10% duration" on a ×10 spell and a ×7 wisp
  gift, or "+40 sap" (half a spell), sped the late game up more than every "+X% production" relic together. Keep those bonuses to the new
  system's own effects.
- **Keep achievements that feed a multiplier apart from the new ones.** Radiance multiplies by the achievement count, so the new
  "feats" pay a side currency and `achCount()` skips their ids.

### Symptom: a box blinks over the scene every few seconds, in a different place each time → a NaN pixel through bloom
`UnrealBloomPass` blurs the frame through a chain of half-size buffers. One pixel whose colour is NaN (or infinite) poisons every
blur tap that touches it, so it comes out as a black or white rectangle (its size depends on the mip level it reaches) for one frame.
In Worldroot the NaN came from `pow(1.0 - abs(dot(n, v)), 3.0)`: when a face squares up to the camera, rounding pushes `|dot|` a hair
past 1, and `pow()` of a negative is undefined in GLSL (most GPUs compute `exp2(y * log2(x))` → NaN). The slowly orbiting camera lined a
forest tree up every few seconds. SwiftShader's `pow()` doesn't produce the NaN, so headless tests and screenshots never showed it.
- Clamp every `pow()` base to [0, 1] (`1 - dot`, `1 - uv`, `0.5 + 0.5 * sin`), and give degenerate triangles a real normal.
- Put a sanitize pass before the bloom that turns non-finite pixels black. Test the exponent bits
  (`(floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u`) rather than `isnan()`, which fast-math drivers may fold away.
- Test it by putting a quad that writes `uZero / uZero` in front of the camera: without the pass the whole test window changes.
- My first guess for this report (the panel's `backdrop-filter`, below) was plausible but wrong: if a blink can't be reproduced, build
  the suspected mechanism on purpose and see whether it produces the same picture.

### No `backdrop-filter` over a WebGL canvas
A frosted-glass panel (`backdrop-filter: blur(...)`) over a canvas that redraws every frame blinks in Chrome: when the panel repaints (hovering its buttons, quickly), the compositor can drop or show a stale backdrop for a frame, and a panel-sized box flashes over the scene. Headless SwiftShader never shows it, so tests can't catch it. Use a plain translucent tint (a little more opaque to make up for the blur). Related: a `transitionend` listener on a container also hears every child's hover transition bubbling up, so check `e.target === e.currentTarget`; and make resize code skip `renderer.setSize`/`composer.setSize` when nothing changed, since they reallocate the canvas and every render target.

### Small traps the browser test caught
- The Nourish button had no listener at all; only a test that clicks the real button finds that.
- `setPointerCapture` throws for synthetic pointers (and already-released ones), aborting the handler before the click counted. Wrap it.
- `navigator.clipboard.writeText()` rejects without permission; an unhandled rejection is a page error. Handle the promise.
- `readPixels` after the frame has been presented reads a cleared buffer (all zero). Render, then read, in the same task.
- Testing offline progress: seed the rewound save with `addInitScript` on a fresh page, never through `reload()` (game-034's lesson, again).

## Game 066: Scrapwright — a creature-collecting RPG whose creatures are built from parts (2026-10-06)

### One part list drives stats, techniques and the 3D model
Each COM-bot is a set of parts in seven slots (chassis, locomotion, head, eyes, arms, back, overlay). Base stats are a weighted sum of the parts and types, each part brings a technique, and `js/view/botgen.js` builds the model from the same list. Evolution is then data, not art: a stage adds or swaps parts, and the evolved screen lists exactly what was installed. 250 species came from 126 short line definitions, and they look and fight like what they are. *(game-066 `js/sim/dex.js`, `js/view/botgen.js`)*

### A banned word needs a test, not good intentions
The brief banned three letters in a row anywhere in the game. The first scan found 35 hits in the word for currency alone, plus more hidden inside ordinary words (a calendar unit, a gemstone, a preposition) and in comments, so the currency became cogs. The simtest now checks every file in the folder and every string the game can show (names, entries, techniques, traits, items, dialogue). Build the regex from pieces (`['m','o','n'].join('')`) so the test file passes its own check.

### Decide whether the player is free before the UI handles the press
The A that closed the last line of dialogue was also passed to the world in the same frame, so the player talked to the same person again, and the scripted flag never seemed to stick. Compute "free" (no dialogue, panel, prompt, pending prompt or transition) at the top of the frame, then let the UI consume input. *(game-066 `js/main.js`)*

### `{ ...null }` is `{}`, and `{}` is truthy
`setGauge(side, null)` stored `{ ...s }`, so clearing a gauge left an empty object that the draw code treated as a bot and crashed on. Spread only when there's something to spread.

### An autoplayer finds stalemates
With every technique out of PP, two bots that resist each other's struggle move fought forever. The struggle move (Sputter) is now typeless with recoil, so every fight ends. The same pilot found a warp into a wall, an Arena door that opened too early, a bot with no habitat, and a trait that let one boss sweep whole teams.

### Battle camera on a portrait phone: look down the line
A side-on view with both bots in frame needs a horizontal field of view a tall phone doesn't have; pulling the camera back just makes both bots tiny. On narrow screens the camera sits behind the player's bot, so the foe lines up above it.

### Point sprites: size them in world units, and remember SwiftShader caps them
`gl_PointSize = aSize * uScale / depth` with `uScale` set to 0.9 × the CSS height made a smoke puff thousands of pixels wide. SwiftShader clamps point sizes, so the headless tests and screenshots only looked a little hazy; a real phone GPU drew the full size, and leaving the first house showed a solid grey screen. Now `uScale` comes from the drawing-buffer height and the camera's field of view (so `aSize` is a world size), points are capped at 30% of the screen and fade out within a few units of the lens. The phone browser test compares the scene with particles on and off and fails if they wash it out. *(game-066 `js/view/fx.js`)*

### Tests that teleport must wait for the transition
`__rt.tp` swaps the world at once but the gear-iris transition runs for a few frames, and input is ignored meanwhile. The browser test's teleport waits until the view has caught up with the world and the iris is open before it presses anything.

## Game 067: Tootle Isles — a toy-train sandbox where the track is drawn, not placed (2026-10-06)

### A tile's track is six bits, and a switch is one counter
Two straights and four quarter curves of radius ½ cover every piece a toy railway needs: two straights make a crossing, a straight and a curve sharing an edge make a switch. A train entering through edge `e` takes `exits(e)[switch % exits(e).length]` with "straight ahead" listed first, so one byte per tile is the whole switch state and a tap just increments it. The same exits list drives routing, look-ahead, placement and the arrow drawn on the points. *(game-067 `js/sim/world.js`, `js/sim/grid.js`)*

### Draw track as a stroke that rewinds on every move
Laying track incrementally as the pointer moves goes wrong as soon as an end tile becomes a middle tile: it already got an end piece. Instead, snapshot the track at pointer-down and, on every move, rewind to the snapshot and lay the whole path again (including putting back any trees the stroke cleared). Three rules make drawing feel right: an end that reaches a single piece with a loose end *turns* that piece to meet it; a path that returns to its first tile closes a loop, so its first and last tiles are middles (otherwise the corner keeps a stray straight and becomes a fake switch); and an end beside a straight running across *branches* toward whichever end of the straight the finger is nearer, while dragging right across makes a crossing.

### Trains updated one after another can step into the same free tile
A ten-minute soak with several trains per island found overlaps the scripted tests never did: two trains approaching a free tile from opposite sides both saw it free in the same tick. Each train now reserves the next tile once it is within braking distance of it (and keeps the reservation while it stays the next tile), and claims its body tiles straight after its own update rather than at the end of the tick. Nose-to-nose trains then wait, and the lower id backs off; any train that waits nine seconds reverses.

### `Object.assign(el.style, { '--c': … })` does nothing
Custom properties are not style object properties: assigning them is silently ignored, so every brick in the title logo and every active tool rendered colourless. Use `el.style.setProperty('--c', value)` for keys starting with `--`. *(game-067 `js/ui.js` `h()`)*

### Darken in linear, judge in sRGB
Multiplying the sea's colour by 0.35 at night looked barely darker on screen: a linear 0.3 becomes about 0.58 after the sRGB transfer. Night needed a factor of about 0.16 to read as night. Pick night/shadow multipliers by looking at the output, not by the number.

### Hills that never spill onto the neighbouring track
The hill height field is the distance from the nearest non-hill ground, but a vertex counts as "inside" only if *every* tile touching it is a hill tile, so slopes reach zero exactly on the tile boundary and track running beside a hill is never covered. For tunnels, the portal's dark mouth sits exactly on the tile edge and the hill is forced steeply up just behind it, so the mouth is always in front of the hillside and the hill covers the train inside. Rebuild the hills only when terrain changes or the set of track tiles *on* hills changes; a track drag otherwise rebuilt them every frame.

### Celebrate what the player did, not what the generator did
Count-based stickers ("ten homes", "forty trees") fired the moment a starter town loaded. Count the player's own actions instead (homes built, trees planted, track tiles laid) and keep world totals for things that are naturally passive (rides, distance).

### Browser tests that tap tiles: let the layout settle, then check what's under the point
Opening a tray shifts the 3D view up (a view offset), one or two frames later, so a tile's screen position computed straight after a tool change is stale. Wait for frames, then confirm `document.elementFromPoint` is the canvas and recentre the camera on the tile if a panel covers it, rather than tapping blind and debugging phantom failures.

### The 100vh canvas bug, a second time
game-058 had taps landing one fruit too low; game-067 shipped the same bug a few days later because its CSS said `#gl { width: 100vw; height: 100vh }` while the renderer drew at `innerHeight` and taps were mapped against `innerHeight`. On a phone with a URL bar `100vh` is the *large* viewport, so the picture is stretched below where the maths thinks it is. Headless Chromium's phone emulation has no URL bar, so `100vh === innerHeight` there and no test can reproduce it. The fix is structural, so use it from the first line of every new three.js game: let `renderer.setSize(w, h)` set the canvas's CSS size in px (don't pass `false`), give the canvas no `vw`/`vh` size in CSS, map every tap and every `toScreen` through `canvas.getBoundingClientRect()`, and refit on `visualViewport` resize. The browser test can at least assert that the canvas's rect equals `innerWidth × innerHeight` and that its `style.height` is in px. *(game-067 `js/view/stage.js`)*

### Placement tools: tap to build, drag to look
Placing on pointer-down (or on every tile a drag crossed) meant a finger trying to scroll the view built a row of houses. For tools that put one thing somewhere, a drag should move the camera and only a press that never wandered more than ~10 px should place. Track the *maximum* distance from the start, not the end point, so a drag that comes back to where it started is still a drag. Painting tools (track, land, bulldozer) keep drag-to-paint, with two fingers for the camera.

## Game 068: Haven Road — a tower defense where the creeps are the people you heal (2026-10-07)

### Inverting a genre: the dead are weather, not targets
In a tower defense whose "creeps" are people to be saved, the towers act on the walkers (heal, cure, feed, warm, splint, calm) and the threat is a hazard that follows them. The lose condition is lives lost on the road, not enemies leaking. Two things keep that from collapsing into "build healers, wait": every walker starts hurt, with a clock (bleeding, spreading blight, rising cold) that kills them before the Haven without care, and the dead turn a cheap problem into an expensive one (a scratch adds a wound, blight and fear). Boss levels then hand the player the conventional "shoot the creeps" game, but the ammunition is a cure and the cured join your side. *(game-068 `js/sim/world.js`)*

### Hazards spawned among the walkers: only catch who you can keep up with
The dead spawn interleaved with the people, so later walkers come up behind slower zombies. The first balance runs lost most people to scratches *from behind*. Two rules fixed it and read naturally on screen: a zombie only scratches someone whose current speed is not faster than its own (the quick slip past; the limping, frozen, hungry and collapsed are caught), and walkers ease to the far side of the road when one of the dead is ahead in their lane. A scratch also gives the victim a short safety window and adrenaline, or one limping walker is mobbed by every zombie in the column in turn.

### A balance bot needs two placement rules a human uses without thinking
The bot's first heuristic, "the free tile whose range covers the most road", clustered every station where two roads overlapped and left the first third of the road bare, which is exactly where the hurt arrive. Weight road samples already covered by a station of the same kind at 0.3, put the first of each kind in a band of the road where that ailment bites, and the second early on the road. For boss levels it had to *leapfrog* volunteers (recall the ones the boss has walked past, redeploy ahead of it) before any boss was beatable without huge numbers; once a bot could do it, the bosses' blight could come down to where a human doing the same wins. Keep the bot in `js/sim/` and have the browser test import it to play levels out inside the page.

### Overhead bars and icons in screen pixels, not world units
A health bar sized in world units is a hair on a phone with the whole map in view. Billboard quads (one `InstancedBufferGeometry`, two draw calls for every bar and icon) whose vertex shader offsets the projected centre by a size in CSS pixels stay readable at any zoom: `c.xy += (position.xy * aSize + aOff) * 2.0 / uRes * c.w`. Draw them without depth test and with a high `renderOrder`. *(game-068 `js/view/actors.js`)*

### Portrait phones: turn the map, don't shrink it
A 24×15 map fitted into a 390×844 screen leaves tiles about 15 px wide. Turning the camera 90° on a portrait screen (yaw −π/2) so the long side of the map runs up the screen roughly doubles the tile size, and with the Haven at the top the road reads as a walk up toward safety. Fit the camera by binary-searching the distance at which all four map corners project inside the box the HUD leaves, after `setViewOffset` has centred that box.

### Kind words without a wall of words
Every heal can say something ("We've got you", "Almost there"), but at 3× speed with a dozen stations that is a wall of bubbles. Throttle in two places: the simulation emits at most one `say` event a second of sim time, and the UI shows at most one new word per 0.7 s of real time, never two at once over the same person, and five on screen in all.

## Game 069: Dirt Crown — a racing RPG whose bots found five design bugs (2026-10-07)

The career bot plays the whole game the way a player would: it races each event in its own car, buys the cheapest upgrade it can afford and retries what it loses, and must win the Dirt Crown in under 90 races with no event needing more than 12 tries. What it and the all-bot races found ([game-069/dev/README.md](../../game-069/dev/README.md)):

- **Good suspension swallowed every jump.** Takeoff needed the ground to fall away by more than a threshold that grew with suspension, so a maxed car never flew. Suspension now sets how far the tyres keep biting through small hops and how much a landing costs, not whether you fly.
- **The terrain sank under banked bends and tabletops.** The ground took the lowest road height of every nearby sample, including ones on the same stretch, so a tabletop's ramps pulled the ground under its top down and the road floated. The lowest-road rule now applies only between different stretches (a figure eight's bridge).
- **Races were processions.** With equal cars nobody passed. Grids are now seeded slowest-first, blocked drivers commit to a passing side, there is a slipstream, and champions start third with traffic of their own.
- **Fast cars flew off the ice.** The AI planned corner speeds with the track's base surface. It now plans with the grip under its racing line.
- **"Rating" flattered an even build.** Opponents all spent their spare levels on the most efficient parts, so a local could match a player rated 80 points higher. Each local now spends them somewhere different.

### Generated tracks need geometric proofs
For every track in both directions the sim test checks that no bend is tighter than the barrier can follow, separate parts of the loop never come close (bridges excepted, and each figure eight really crosses on a bridge), slopes are climbable, coins sit on the road and the grid is behind the line. `dev/geocheck.mjs` prints each track's tightest bend and closest approach while you design.

## Game 070: PHOSPHOR PATROL — a vector-monitor shooter drawn with one primitive (2026-10-08)

### Everything is a beam
[game-070/js/view/beams.js](../../game-070/js/view/beams.js) is the only thing the game draws: one instanced mesh where each instance is a line segment of light (two 3D endpoints, a colour, a brightness, a width). The vertex shader projects both ends and builds a screen-space quad around the segment wide enough for the halo; the fragment shader shades by distance to the segment, a white-hot core in a coloured glow; a segment whose ends meet is a dot. With additive blending, crossings add up the way they do on a vector CRT. Ships, text (a stroke font), explosions (the ship's own lines thrown at the glass) and the HUD all go through it, with phosphor persistence and bloom after.

### Let the bot set the boss health
The first pass let the bot kill the Harvester in five seconds on the easy setting; boss health was doubled. The Overseer's beam sweeps at 0.45 rad/s, slower than the ship can climb out of it at boss range, a number found by watching the bot die to a faster one. Under SwiftShader the screenshots show more phosphor trail than a real GPU, because frames are slower than the decay assumes; `__pp.ff(seconds)` runs the sim ahead when a screenshot needs a fight in progress.

## Game 072: Frosty Fling — an imported single-file game (2026-10-11)

Frosty Fling came in as a zip: a built single-file `index.html` plus readable source in `src/` (an HTML shell and six numbered script parts) and `src/build.sh`, which concatenates them. It is the one game of 057–076 outside the sim/view layout, on three.js r128 as a global script from cdnjs. When importing a game like this:

- Edit `src/`, then run `sh src/build.sh`; an edit to the built `index.html` is lost on the next build. The back link and `../lib/page-audio.js` are in `src/shell.html`, and the build reproduces the committed `index.html` byte for byte (checked 2026-10-14).
- Its own README suggests `npx serve`; in this repo use `python3 -m http.server` (see the serving gotcha in the scaffold skill).
- The repo smoke test is the first check. It passes on desktop and a touch-only phone, with and without storage (checked 2026-10-14, with r128 served from `dev/package-r128`). On a 390 px phone the `← Games` link overlaps the title logo; it stays clickable.
- Without a `dev/` harness, nothing checks it beyond boot and first input.

## Game 073: RUNEBORE — a story-driven digging game (2026-10-12)

### Dijkstra with a `Float32Array` of distances silently drops nodes
The bot's planner stored distances in a `Float32Array` and skipped stale heap entries with `if (d > dist[k]) continue`. `d` is a float64 sum and `dist[k]` its float32 rounding, so `d` is often a hair larger than what was stored, and the node is skipped as stale even though it is the live entry. Whole regions of the map became "unreachable" and the bot hovered over its own shaft. Use `Float64Array` for path costs. *(game-073 `js/sim/bot.js`)*

### An autoplayer must commit to a target
Re-choosing "the best ore" every time the bot entered a new cell made it oscillate between two targets across a cell boundary, hovering for a minute. Keep the chosen target until it is dug or out of reach, and only re-path to it. The same bot exposed a real economy bug in its own shopping: buying and burning a 650-crown recall scroll every trip kept it broke forever.

### The key that closes a dialogue must not also act in the world
At SwiftShader frame rates two Enter presses can queue in one frame: the first finished the last line of dialogue and the second opened the shop Thimble was parked at. A fast double-tap does the same on a real device. Swallow the rest of the frame's presses once a scene closes, and ignore world actions for ~250 ms of *real* time (`performance.now()`, not the capped game clock, which crawls under SwiftShader). Also blur the name field when play starts, or every key goes to a hidden `<input>` and the game seems frozen. *(game-073 `js/main.js`)*

### Fixed back links sit on top of scrolled sheets
On a landscape phone a long shop sheet scrolled a button under the fixed `← Games` link, and a test tap on the button followed the link out of the game. Give full-screen overlays top padding that clears the link, and in touch tests `scrollIntoView({ block: 'center' })` before tapping, as a finger would.

## Game 074: CINDERWING — an R-Type / Gradius shooter with a story (2026-10-12)

### Symptom: the frame goes black except a strip of sky → `Color.copy(0xff8800)` is NaN
A stage "look" table stored colours as hex numbers, and one call site did `uniform.value.copy(look.fog)` instead of `.set(look.fog)`. `Color.copy` reads `.r .g .b` off a number, gets `undefined`, and the fog colour becomes NaN. Every fragment that mixed in fog was NaN, and UnrealBloom's mip chain smeared it across most of the screen as black. Find a NaN source by rendering the scene into a HalfFloat render target, reading it back, and counting halves with exponent 31 and a non-zero mantissa while toggling objects one at a time; the culprit drops the count to zero. Then bisect its shader by swapping the final line for a constant. *(game-074 `js/view/terrain.js`)*

### Terrain that reads as solid exactly where it is solid
Under a perspective camera a floor's surface recedes toward the horizon, so anything behind the collision line projects *above* it and looks like ground you should be able to stand on. Build the floor as a rounded ridge whose crest sits on the collision line at z = 0 and falls away both toward the camera and behind it, then add a faint emissive line along the crest. The view samples the sim's own floor/ceiling functions, so the two can't drift apart. *(game-074 `js/view/terrain.js`)*

### Shmup scale: draw enemies bigger than their hitboxes suggest
A 32-unit field 1280 px wide makes a 1-unit imp about 40 px — 3% of the screen, where an arcade sprite is closer to 10%. The models read as smudges. Drawing every enemy model ~1.4× its first-pass size and raising the sim radii ~1.25× to match (shots must hit what you see) fixed readability without touching patterns. Keep the player's hitbox tiny and mark it with a glow at the chest.

### Light hell from the front, not just from the lava
A red hemisphere light, an orange key from below and a red rim made every model the same dark red as the sky. A neutral front fill per stage (0.8–1.0) plus a stronger rim gives forms back; the lava and the stage colour stay in the key and the rim.

### Tint enemy fire per stage
Pink bullets that read on lava vanish in the flesh labyrinth. One bullet shader (white core, colour body, dark rim, faint glow) with a per-stage colour table kept fire readable on all seven backdrops.

### Deterministic bot + checkpoints = the same death forever
On Seraph a death returns to the checkpoint, and the bot and the sim are both deterministic, so a death the bot couldn't dodge replayed identically until the continues ran out. The repeats are useful: they pointed at two real problems. The bot couldn't see a boss hand sweeping at 22 u/s (fix: predict boss parts from last frame's motion), and a stretch of the Foundry overlapped a pipe, two crushers and a pair of charging bulls into a trap with no exit (fix: the level, not the bot).

### Debug "skip to the boss" must skip the script too
Setting `scroll = len` without moving the script cursor fired every wave of the stage in the same frame. Advance the cursor and clear the spawn queue in the same hook.

### Sprites that live one frame must be drawn before they expire
The particle loop advanced time and dropped expired particles before drawing them, so a "one-frame" sprite (the hitbox glow, the charge orb) never appeared. Check expiry at the top of the loop, then advance and draw.

### Menu presses belong in a queue, not a set of edges
Edges collected in a `Set` between frames merge: at 1–2 fps (SwiftShader, or a phone under load) "Down, Down, Enter" arrives as one frame holding {Down, Enter}; the menu moved once and the confirm went to the wrong item (Restart instead of Options). Keep held keys and gameplay edges as they were, but push menu presses (arrows, confirm, back, and pad equivalents) onto a short FIFO, consume one per frame, and clear it while flying. *(game-074 `js/input.js`)*

### Touch mode must switch on from the menus too
The touch deck appeared only after a touch on the play area, so a phone player who tapped through the menus arrived in a stage with no BEAM button, and the test's tap on the missing button landed on the back link and left the page. Listen for `pointerdown` with `pointerType === 'touch'` on `window` in the capture phase, and start in touch mode when the only pointer is coarse.

### Judge character models in a neutral studio, not in the scene
In the game every angel sat under bloom, a red rim light and a spotlight, which hid what the geometry was actually doing: a sausage-shaped body with no neck or shoulders, a robe almost the colour of skin, a bright "heart-light" dot on the chest that read as a navel (the player looked naked), and grey wing-bone rods poking through the feathers. A plain page that renders the same model factories on grey with a key, fill and rim light (`game-074/dev/models.html`) made every one of those obvious in one screenshot. The fixes were anatomy and wardrobe: a neck, shoulders, a head with a face and a hair cap open over the face, sleeves with cuffs, a belt, a skirt that flows over the feet, a robe colour clearly unlike skin, coverts that hide the wing's leading edge. Then put the lights back and check them too: a point light parked on the player's chest blew his white robe to pure white under bloom. *(game-074 `js/view/models.js`)*

## Game 075: CHROME CHALICE — Adventure as a 1988 coin-op, in vanilla Canvas 2D + WebGL (2026-10-13)

### Prove key-and-door puzzles with a planner over lock states, then let the bot follow it
An Adventure-style realm is places joined by locks: gates (a key), cracked walls (a charge), a river (the bridge), a sealed wall (the grey pixel), the boss. [game-075/js/sim/plan.js](../../game-075/js/sim/plan.js) floods the tile grid once per *lock state* and searches those states breadth-first: a lock can be opened when its item and its approach tiles are both inside the current flood. The search returns the order to open them, or `null`. That one function proves every hand-made realm solvable, rejects unsolvable REMIX shuffles (`World.create` tries the next seed), and is the bot's whole strategy — it replans from the live world every second, so a bat stealing its key only costs time.

Two modelling details mattered. **A single-instance tool is a position, not a boolean**: the bridge can only span one river, so the state stores *which* spot it's on, and laying it elsewhere closes the old crossing. And **a gate that shuts behind you** (the boss arena) makes the realm look unsolvable mid-fight unless beating the boss also reopens it in the plan.

### Procedural pixel art: rasterise shapes into a material grid, then shade and outline like a sprite artist
Hand-drawing every dragon frame as character grids doesn't scale to six palettes and a 40 px boss. [game-075/js/view/sprites.js](../../game-075/js/view/sprites.js) describes one body plan as ellipses, polygons and thick lines in a 24-unit space, rasterises it at any size into an `Int8Array` of material ids, then shades per pixel — light where the pixel above is a different material, dark where the pixel below or to the right is — and draws a dark outline on every empty pixel touching the silhouette. Frames are parameters (wing up/down, jaw open, step), palettes are data, and the 40 px boss is the same code at `size = 40`. Bake once; draw with `imageSmoothingEnabled = false`.

### Symptom: a dim copy of the last screen hangs on the CRT for seconds → 8-bit phosphor persistence never reaches zero
`max(screen, previous × 0.5)` in an RGBA8 framebuffer rounds `0.5/255` back up to `1/255`, and a few such pixels plus bloom and the tube's gain stay visible as a ghost of the title's text in the HUD. Subtract a floor so trails always end:
```glsl
vec3 b = max(texture2D(prev, uv).rgb * decay - 0.025, 0.0);
```

### Don't read the screen back to light the room
Sampling the game canvas's average colour (`drawImage` to 4×3, `getImageData`) to tint the cabinet's glow forces the GPU to finish every queued draw: 166 ms a call under SwiftShader. Derive the spill colour from game state (the realm's palette, darker in a dark room, the flash colour during a flash). And don't feed it into a CSS custom property used inside large blurred `box-shadow`s, which repaints them on every change; draw the spill into a canvas that already redraws.

### Symptom: a perf bisect says every change makes it 6× faster → the first page of a fresh SwiftShader browser is slow
Shader compilation makes the first page's first seconds crawl (1–2 fps against ~14 afterwards). A bisect that measures the baseline first blames whichever variant ran first. Warm up with a throwaway page, or measure the baseline last; the browser test waits after boot for the same reason.

### Menu keys need an ordered queue, not polling
Reading held arrow keys once a frame loses a tap that is pressed and released between frames, and two presses in one frame collapse into one; at 14 fps a test's `Down, Down, Enter` became `Down, Enter`. Queue menu tokens (`up`, `down`, `confirm`, `back`) on `keydown` (and on touch/pad edges), consume one per frame, and flush the queue when entering play or a new screen so a mashed key can't fall through (game-074's `navQ` is the same idea).

### Small traps
- **A getter and a method with the same name in an object literal**: `{ get page() {…}, page(n) {…} }` — the later one silently wins, so `__cc.page` returned a function and a test compared it to a string.
- **Touching edges isn't overlap**: an 8 px square at `x` and an item at `x + 8` don't intersect with strict `<`, so a test that "places the sword against the player" never picks it up. Place it at `x + 6`.
- **A bridge you walk on must not be picked up by walking on it**: Adventure detected touches on the bridge's rails only. Lifting by the rails (`touchRails`) lets the deck be walked, and the bot's path avoids rail tiles.

## Game 076: TALEWRIGHT — an RPG maker that is also a game, in vanilla JS (2026-10-13)

### Export a runtime as one HTML file without a bundler: register functions, then `fn.toString()` them
The same RPG engine has to run inside the editor (playtest), inside an exported single HTML file and inside a standalone player, including from `file://`, where fetching your own source fails. [game-076/js/runtime/](../../game-076/js/runtime/) is classic scripts that each push one function into a registry; booting is running them in order, and exporting writes each function's source back out ([exporter.js](../../game-076/js/editor/exporter.js)):
```js
(window.TW_MODULES = window.TW_MODULES || []).push(['tiles', function (TW) { /* defines TW.tiles */ }]);
const TW = {}; for (const [, f] of TW_MODULES) f(TW);                       // boot
parts.push('TW_MODULES.push([' + JSON.stringify(name) + ', ' + fn.toString() + ']);');   // export
```
The export runs exactly the code that was just playtested. Rules that keep it safe, all checked by `dev/simtest.mjs`: no `import`/`export`, nothing outside `TW` and browser globals, never the characters `</script` in runtime source, the player's CSS kept as a string in `TW.css`, and the project JSON escaped (`<` → `<`, plus U+2028/2029) before it goes inside a `<script>`.

### Symptom: "Invalid regular expression: missing /" in a module that looks fine → a literal U+2028 in the source
Writing `/ /g` through a tool that unescapes `\u` sequences put a real LINE SEPARATOR inside the regex literal, which JavaScript treats as a line break. `node --check` didn't catch it; importing the module in Chromium did. Build such patterns with `new RegExp('\\u2028', 'g')`.

### Quests as pure checks, not scripts
Every tutorial quest is `check({ project, stats, flags }) → { progress, goal, done }`, re-run after each edit and each playtest hook ([quests.js](../../game-076/js/meta/quests.js)). Nothing railroads the player, an import or Free Mode project can satisfy them, and once a quest is recorded it stays done, so undo can't take it back. Playtest moments ("talk to someone", "win a battle") are runtime hooks recorded as flags. The harness proves each quest and trophy *can* be earned (against the sample, topped up) and that none fires on a blank project. Two traps: a copy of the sample game must not award "make a sprite"-style trophies for content the player didn't make (`meta.sample` skips project checks), and a chapter's closing scene must wait until no playtest or dialog is open, or it pops up over the game.

### A pixel layer and a crisp UI layer
The runtime draws tiles and sprites into a 320×240 canvas scaled with `image-rendering: pixelated`, and windows and text into a second canvas over it at full device resolution with `setTransform(scale * dpr)`, so every coordinate stays in virtual pixels while dialogue in any language (or emoji) is sharp. Taps are converted to the 320×240 space once and handed to whichever widget is on top.

### Map editor: a canvas under a transparent native scroller
The map canvas is sized to the viewport and sits under a transparent `overflow: auto` div whose only child is a spacer the size of the zoomed map ([mapview.js](../../game-076/js/editor/mapview.js)). Scrollbars, wheel and trackpad scrolling are native; `render()` draws only the visible part from three baked layer canvases, and painting redraws a 3×3 cell neighbourhood per stamp (edge shading depends on neighbours). Pointer events on the scroller give one-finger paint, two-finger pan and long-press menus.

### RPG Maker conventions worth copying, and two that bit
- **Empty last page = the event is gone.** A page with no graphic and no commands must not block movement, or every "erase after the quest" gate stays solid.
- **A scripted fade-out is not "busy".** Treating a black screen as busy stopped the next autorun cutscene from ever starting after `Fade Out → Transfer`.
- **The title cursor starts on Continue when a save exists**, which sends a test bot pressing OK into the load screen. Bots should set the menu index, not assume it.
- **A property and a method with the same name**: `game.battle` (the scene) shadowed `game.battle()` (start one) → "g.battle is not a function". Name the verb `startBattle`.

### Pixel-art monsters from canvas paths
Drawing each family with `ellipse`/`lineTo` at native size, then snapping alpha to 0/1, lightening pixels whose top or left neighbour is empty, darkening ones whose bottom or right neighbour is empty, and adding a one-pixel dark outline turns smooth canvas shapes into convincing pixel art at 32, 48 and 64 px from one description ([sprites.js](../../game-076/js/runtime/sprites.js) `pixelise`). The same `outline()` pass makes decor tiles read cleanly on any ground.

---

## Game 078: Sugarplum Drop — Suika-style disc physics (2026-10-14)

A Christmas merge puzzle in vanilla Canvas 2D on the Section 2S layout: eleven treats as discs in a jar, two of a kind that touch merge into the next one up. The physics is hand-written ([game-078/js/sim/game.js](../../game-078/js/sim/game.js)), and most of what was learned is about making a pile of very differently sized discs sit still.

### Stacking discs whose sizes differ by 7×
- **Speculative contacts stop fast drops sinking in.** Build contacts for every pair within a margin larger than `maxSpeed × step` (here 0.45 units), and let the normal impulse allow the pair to close the gap this step but not pass it: `target = gap > 0 ? -gap / dt : bias`. A falling treat then stops exactly on the pile with no bounce, which is the soft, candy feel the genre wants.
- **Accumulate the normal impulse and clamp friction to μ × the accumulated total.** Clamping to the current pass's impulse gives no friction after the first pass, because later passes see no approach speed; nothing then rolls, it slides.
- **Position-only push-out can't win against a pile.** With mass ∝ r², a peppermint wedged in a bottom corner under a present stayed 0.12 units (a third of its radius) inside it for 40 seconds: each position pass moved the present 1/20 of the way and the pile pushed it back. Two changes fixed it: **mass ∝ r^1.5** (a Jingle Bell is still 17× a peppermint, which still reads as heavy) and a **small velocity bias for overlaps** (10 % of the overlap a step, capped at 1.2 units/s). The deep-overlap samples went from about a thousand to fifteen across eight bot games.
- **Treating a wall-touching body as immovable made it far worse.** Giving the whole push to the free body when the other is against the glass sounds right, but deep samples went from 15 to 12,000. Removed; don't repeat it.
- **A merge can spawn outside the jar.** The new treat goes at the parents' midpoint, and a parent still swelling from its own merge can sit lower than the new one's radius allows. Clamp the spawn inside the walls.
- **Let a merge swell by position only.** The new treat starts at its parents' size and grows to its own over 0.14 s; push-out moves neighbours aside without adding speed, so a big merge in a tight heap never fires anything out of the jar.

### Testing overlap fairly
Measure overlap as a share of the **smaller** disc's radius (0.1 units is nothing between two presents and a third of a peppermint), skip fresh merges (they overlap by design while they swell), sample only while the jar isn't overflowing, and fail on how *often* it is deep (more than 25 % of a radius in over 2 % of samples), not on the single worst sample: a peppermint squeezed through a shifting pile can dip in for a moment. The [simtest](../../game-078/dev/simtest.mjs) does this for every bot game.

### The Space key and menu buttons
The Section 2S `input.js` called `preventDefault()` on every Space keydown so the page wouldn't scroll. That also cancels a focused button's click, so Space did nothing on Resume, New Game or Play Again. The template browser test never noticed because it clicks from inside the page. Leave Space alone when the target is a `<button>`, flush input when play resumes from a menu (the key that closed it must not also drop a treat), and press real keys on a focused button in the test. The skill's template and Step 5 list now include both.

## Game 079: VENDETTA OVERDRIVE — a procedural FPS balanced by a bot (2026-10-14)

### A held button needs a latch too
The Section 2S input latches *presses* until a sim step consumes them, but jump and fire are *held*, read from the key set each step. A `keyboard.press('Space')` (or a quick tap of a touch JUMP button, or a fast mouse click) puts keydown and keyup in the same frame, before any step runs, and the jump never happens. The browser test caught it. Latch the down edge as well (`tap.jump = true` on keydown, `jump = tap.jump || keys.has('Space')`, cleared in `consumeEdges()`).

### Objective reachability is not validation reachability
The generator's flood fill picks up keys as it goes and opens their doors, which is right for "can this level be finished". Reused to pick the next objective, it said the blue key (inside the red-locked vault) was reachable with no keys, and the bot walked at a wall forever. The objective fill must use only the keys in hand: `reachable(L, keys, collect = false)`.

### The bot's path finder and path follower must agree on corners
The bot's BFS allowed a diagonal step past a slime pit's corner (the pit cell is "passable"); the follower refused it (the pit cell has no field value). The bot stood at a local minimum of its own field. Give both the same corner rule: a diagonal needs both orthogonal cells walkable *and* dry.

### Let the bot find the design bugs
Every balance change here came from the bot table (`ONLY=bot SEEDS=6`): Fury filling seven times in 40 s (halved, and the Overdrive heal capped at 100); deaths 8 s after spawning on the Mothership (attack tokens, so at most 3–5 enemies wind up at once, and idle enemies only notice you in a forward cone); a level that could not be finished because the bot traded its bottomless pistol for a gun that ran dry during a boss (the pistol now rides outside the four swappable slots, and boss fights get supply drops); a bot hovering over pickups it could not take (one `canTake()` shared by the sim and the bot). A death report that lists the enemies near the player and the damage taken in the last four seconds found each of these in one run.

### Caches in the sim must be a function of saved state
Enemies follow a flow field from the player's cell. Recomputing it on a timer broke the save round trip (the loaded game computed a fresh field where the saved one used a stale one). Recompute it whenever a signature of (player cell, which doors block) changes: then the field is a pure function of saved state, and a loaded game recomputes exactly the field the saved one had.

### Raise an arm forward with +x, and build the gun down the arm
For a model facing −z, a pivot's `rotation.x > 0` swings a hanging arm *forward*; the first models had `−1.3` and every trooper aimed behind itself. Build a held gun or arm cannon along −z inside a holder rotated `−π/2` about x, so it points down the forearm and comes up with the arm. The same sign flip kept the chompers' jaws shut. All of it was invisible in play under bloom and fog, and obvious on the neutral `dev/models.html` page.

### Judge flashes by time, and don't judge them under SwiftShader
Hit flashes and screen flashes decay per *frame* by `dt`, which is capped at 0.05 s. SwiftShader draws this game at about one frame a second, so every enemy in a screenshot glowed white and a rocket blast whited out the screen. Some of that was real (an explosion light at 11× intensity under ACES and bloom); some was the test. Lower intensities until a single slow frame looks sane. UI timers that should be seconds (the delay before CONTINUE?, its countdown) run on the wall clock, not the capped frame time.

### Point the objective arrow along the walk, not as the crow flies
v1.0.0's arrow pointed straight at the keycard. In a city of building blocks the walk was 2.2× the straight line on a typical seed (up to 10×), and a player following the arrow met a wall about an eighth of the way there, with no door in sight: "the level is impossible". The bot never noticed, because the bot has its own BFS. Point the arrow at the farthest cell along the route that can be walked to in a straight line (and always at least one step along it, or the arrow spins round you when a corner clips the line), show the route's length, draw the route on a minimap, and put a beam over the objective that shows through walls. Test it with a walker that has *no* path finding: it may only follow the arrow and hop when stuck (`ONLY=guidance` in game-079's simtest). *(game-079 v1.0.1)*

### A direction marker needs a direction
A rotated `▲` is not an arrow: most fonts draw it nearly equilateral, so once it turns, any corner could be the point (game-079 v1.0.2). Draw an arrow with a shaft, a head and a notched tail (an SVG path), give it a fixed "straight ahead" tick to compare against, and change its colour when you're on course.

### A full-screen touch look pad swallows the HUD
The touch deck's right-half look pad sits above the HUD's stacking context (`#hud` is `position: fixed; z-index: 10`), so the ❚❚ button inside the HUD could not be tapped on a phone. A child's z-index can't escape its parent's context: move the button out of the HUD, above the deck.


## Game 080: EMBERLEAF — a ability-gated explorationvania proved by a planner (2026-10-15)

A cozy top-down adventure in vanilla Canvas 2D on the Section 2S layout: twelve grimoires, each a power that opens one kind of lock, across a 63-zone overworld, 30 interiors and 13 dungeons, with turn-based battles that nobody loses badly. [game-080/](../../game-080/).

### Prove the gating both ways: sufficient *and* necessary
Game-075's planner proved a realm *could* be finished. A ability-gated explorationvania also needs each lock to actually keep you out, or the progression silently collapses (a lake you can swim round, a gap in a hedge). [plan.js](../../game-080/js/sim/plan.js) floods every map at once holding a set of grimoires (dungeon keys picked up by fixpoint), and [simtest.mjs](../../game-080/dev/simtest.mjs) checks a requirements table in [story.js](../../game-080/js/sim/story.js) from both sides:
```js
// sufficient: reachable holding only its requirements (and theirs)
ok(bookReachable(reach(closure(REQ[b])), b));
// necessary: for each requirement r, unreachable holding EVERY grimoire that doesn't itself need r
for (const r of REQ[b]) ok(!bookReachable(reach(ALL.filter((x) => x !== r && x !== b && !closure(REQ[x]).includes(r))), b));
```
Two design rules fell out of it. **Pass-locks leak**: if swimming works on any water, a river drawn as water lets the Tidal Hymnal skip the Frost Psalter's crossing, so the river is drawn as *rapids* (never passable) with calm gaps you freeze. And **zone borders must be walls even in water** (reefs), or the sea joins every coast zone.

### A big hand-planned world from zone rules
Hand-drawing 216 × 112 tiles is out; pure noise can't be trusted to keep locks watertight. [worldgen.js](../../game-080/js/sim/worldgen.js) uses a zone grid: each zone has a one-tile border of its biome's wall, a connection list opens four-tile gaps (or whole edges, or gaps *filled with a lock*), features are stamped first (dungeon doors, cottages, chests, people, 5 × 5 "pockets" closed by one lock), wandering paths are carved from every doorway and feature to the zone's middle and *reserved*, and only then is scenery scattered by noise on unreserved tiles. A last flood fill per zone carves a straight L to anything still unreached. Town zones are 22 × 14 letter pictures where each capital letter's bounding box is a building and its door is the middle of the bottom row, which a test checks has a walkable doorstep.

### Two bot bugs that look like design bugs
- **Pressing forever.** The bot set a 0.4 s "think again" timer *every frame* it stood at its goal pressing Action, so the timer never ran out and it pressed at an opened chest for an hour of game time. Press once, then clear the goal.
- **Facing the wrong row.** Interaction looked at a point 0.85 tiles ahead of the feet, minus a little for the body. Standing at the very top of a tile (y = 12.03), that point fell in the row above, beside the chest. Look first at the tile straight ahead of the tile you stand on, then at the reach point.

### Battles: resolve the round at once, play it back beat by beat
The sim resolves a whole round in `act()` (your action, Wick's, every foe's, statuses) and pushes ordered `b_*` events; the UI's director plays them back with delays against a *display copy* of the hit points, so a bar drops when the hit is shown, not when it was computed. The menu is disabled until the queue is empty, and the in-browser autoplay bot waits for the same idle signal, so it plays at a person's pace without reaching into the director.

### Dialogue as data, tested at four points in the story
Every person's `talk(G)` returns a list of ops (`say`, `choice`, `give`, `quest`, `need`, `shop`…) built from the state when you speak; one runner executes them. That makes "does every script run to its end" a loop: the test runs all 80 people at the start, mid-game with no quests, mid-game with every quest active, and after the ending, through the real runner (395 scripts), and fails on an unknown op, label or item.

### Small traps
- **The purity grep matched a sentence.** `/\bwindow\./` fired on Wick's line "A window. I always kept…". Strip string literals as well as comments before grepping sim sources.
- **Symptom: after a battle, Space does nothing in the world → the focus is still on the hidden Continue button.** The game's keydown handler leaves Space alone on a focused `<button>` (so it can press it, game-078), but a button inside a container that has just been hidden keeps the focus until Chrome's next focus fix-up, which under a slow frame hasn't happened. Blur when returning to the world, and only treat a button as focused if `offsetParent !== null`. The browser test caught it as a flaky "Space at the counter talks to Pip".
- **Symptom: the Action key doesn't pick a dialogue choice, only Space does.** Space and Enter on a focused `<button>` are pressed by the browser itself, so a menu that relies on that works for those two keys and nothing else: Z, J, a gamepad's A and the touch A button all did nothing on choices and battle menus. Route every Action press that isn't already on a focused button to "press the focused button in this menu, or its first". And on a landscape phone the dialogue's full-width wrapper sat over the A button and ate its taps: give the wrapper `pointer-events: none` and only the box `auto`. Both found by a player, then tested with real Z presses and real taps (game-080).
- **Lock art over the wrong floor.** Fog drawn with its own grass underneath looked like turf inside a brick kiln. Bake the real floor into the ground chunk and draw animated locks as transparent overlays.
- **Symptom: on a phone, just after an update, the title screen shows but no button does anything → the browser mixed old and new modules.** GitHub Pages lets browsers keep each file about ten minutes, so a phone held the old `js/sim/game.js` and fetched the new `js/main.js`, whose `import { prompt }` failed to link. A link error stops the whole module graph, and the static title screen gives no hint. Fix: an import map in `index.html` that sends every module to `file.js?v=VERSION` (written by `dev/stamp.mjs` and checked by simtest, so a release can't forget it), plus a boot that does `import('./js/main.js').catch(...)` and shows a "couldn't start, Reload" card. The plain `<script type="module" src>` isn't mapped and can't catch its own failure. browsertest reproduces it by serving a game.js without the export.
- **Symptom: Save & Quit, reload, and the save is gone → a "save on hide" handler saved the title screen's demo game.** `visibilitychange` saved `G` whenever the page was hidden, and a reload hides the page. After quitting, `G` is the empty game drawn behind the title menu, so it overwrote the real save. Guard every opportunistic save (`visibilitychange`, `pagehide`, timers) with "is a game actually being played?". To test it, the harness's per-load `localStorage.clear()` has to become once-per-tab (a `sessionStorage` flag), or a reload can never be tested.


## Game 081: Salve & Scale — a first-person clinic around a ported puzzle (2026-10-15)

A first-person monster-healer adventure in three.js on the Section 2S layout, whose healing scans are Bumble Basket's (game-058) trail rules. [game-081/](../../game-081/).

### Port a puzzle class to plain state, RNG included, so it saves mid-puzzle
Bumble Basket's rules lived in a `Game` class holding a closure RNG, which is fine for a level that is never saved half-way. Here a scan can be interrupted by a pause, a tab switch or a quit, so [scan.js](../../game-081/js/sim/scan.js) keeps everything in a plain object `S` and every rule is a function of it. The generator's state lives on the object too: `objRng(S, 'rs')` reads and writes `S.rs` on each call, so `JSON.parse(JSON.stringify(S))` is a perfect save, and the simtest checks that a game saved in the middle of a scan plays on identically. Scan events go onto `S.events` and the campaign moves them into `G.events` as one `scanEvents` event, so the view sees the puzzle's flourishes through the same drain as everything else.

### Symptom: J, E or Space does nothing right after closing a menu → the "flush on resume" ate it
The Section 2S rule "flush the input when play resumes" stops the key that closed a menu from also acting in the world (game-078). Under SwiftShader a frame takes a second, so the next key a test pressed landed in the same frame as the close and was flushed too: J after Resume, E after closing the journal. Timestamp every queued press and, on the first running frame, drop only presses older than the moment the menu closed (`input.dropBefore(ui.closedAt)`); do it *before* handling that frame's presses, or the closing Space is read as "use" in the world first. Space activates a focused button on keyup, so its keydown is always older than the close.

### Symptom: a TypeError in the view after a fast-forward → events drained after the state moved on
The debug fast-forward runs the bot synchronously for minutes of game time and drains events at the end. By then a `scanStart` event refers to a scan that has already finished, and `G.scan` is null. Every handler that looks something up from an event must check the current state, not trust the event (`if (!G.scan) break;`). The same staleness hit the HUD: the objective was re-computed on a timer, so for a few slow frames after travelling it named a patient on the previous map. Recompute on a signature of the state (`map|wv|talk`) as well as on the timer.

### Prove traps are on chokepoints, and count the right things
A trap that can be walked round is decoration. The maps test disarms each reachable trap in turn and requires that at least one of them makes new entities reachable; a `mapview.mjs` printout of the cells reachable from the start (gate shut, traps armed) made moving them to real chokepoints quick. The first version of the test counted the trap itself among the reachable entities, so disarming it removed one and opened one, a net change of zero: exclude the thing being changed from the count.

### A ported puzzle needs re-balancing, not re-use
Bumble Basket's goal sizes did not carry over: a 7 × 8 body with holes, four kinds instead of three and the same senses made every scan trivially easy (the perfect bot kept 70–90% of its Focus). The scan table in the simtest (every story, quest and boss scan, plus generated walk-ins, at two bot skills on ten seeds) drove one global ×2.6 on count goals and then per-patient factors until the perfect bot kept 35–60% and the casual bot healed nearly everything with the tonic. Later acts get easy once the skill tree stacks; the campaign line in the simtest says so, and the plan's balance notes record it.

### Small traps
- **A legend letter that is also a scenery letter.** The clinic's exam table is `T`, which every other map uses for trees, and the level builder drew a stone pillar through the table. Skip the scenery pass for any cell the map's legend claims.
- **A shelf of bottles inside its own back panel.** The bottles sat at z = −0.42 inside a solid 0.5 m deep box. Build shelves from a thin back, sides and boards, and look at the prop from the front in a screenshot.
- **Symptom: stripes flicker across a rug on a phone → two rugs over the same cells.** The builder grew rugs as rectangles of `,` cells and let a later rectangle extend back over cells an earlier one had already claimed, so two coplanar rugs overlapped (and each had a gold "border" plane 4 mm beneath it). SwiftShader drew a few stray fragments; a phone striped whole patches. Grow one decal per connected patch, make borders rings rather than planes underneath, put floor decals on a polygon offset, and check in the browser test that no two flat meshes overlap at one height (game-081 v1.0.1).
- **Symptom: on a phone the scan grid is milky and the glyphs blur, but screenshots looked fine → additive layers summed into the bloom.** The X-ray patient was a double-sided additive shader, so a big model (the slime: a body, nine bubbles and a core) stacked a dozen surfaces behind every tile; under a 0.6 bloom threshold their sum glowed over everything. The screenshots had only checked a thin goblin. Keep see-through effects rim-only and front-faced, put an opaque-ish dark layer between them and anything that must be read, raise the bloom threshold where reading matters, and screenshot the biggest model, not the first one (game-081 v1.0.3).
- **Symptom: "there's no door" but the prompt says Head out → the prop is inside its own cell's wall block.** A legend letter that is solid *and* counted as wall gets an instanced wall box filling the cell, so a door model placed within ±1 m of the centre is buried. Mount anything set into a wall proud of the wall face (here z ≥ 1.06, past the wainscot), and don't wall a free-standing exit (the cart). A cheap browser check: the exit's bounding box must not fit inside any tall instanced box.
- **Symptom: a chest looks open when shut → a half-cylinder turned the wrong way.** `CylinderGeometry(r, r, len, n, 1, false, 0, Math.PI)` bulges along local +x; an Euler of `(π/2, 0, π/2)` lays the axis along x but points the curve forward (+z). Only `rotation.z = π/2` points it up. Hinge the lid group on the back top edge and lift with a negative `rotation.x`. Check a shut lid's lowest point is at the body's top.
- **Portraits from the models.** Dialogue portraits are the 3D models rendered to a render target and read back with `readRenderTargetPixels`, cached per speaker. Chromium logs a "GPU stall due to ReadPixels" performance warning (not an error) the first time each is drawn.



## Game 082: BUBBLE NEBULA — a single-screen platformer proved by jumping (2026-10-16)

Bubble Bobble in space, in three.js on the Section 2S layout: 25 hand-made sectors, bubbles that trap and chain, six crew types and a boss. [game-082/](../../game-082/).

### Prove platform levels reachable with the real body mover, not with geometry
Arguing that "platforms four rows apart and a 4.76-tile jump" make a sector climbable misses walls, ceilings, blocks you can't stand inside and the wrap. [nav.js](../../game-082/js/sim/nav.js) builds the graph by *doing it*: every run of standing surface is a node; from sample points on each one it simulates, with the same `moveBody` the player uses, a straight jump, jumps holding left or right for seven different times, and walking off each end, and the landing segment is an edge. It costs about 10 ms per sector and is cached per level (a pure function of the level, so it is safe in the sim). One graph does three jobs: the simtest proves every platform, every walker's spawn and the bubbles' air current reachable from the start; the bot plans routes on it and replays each edge's input from the take-off point; and the same mover proves that loot dropping in through the ceiling gap lands instead of wrapping forever. It caught two sectors whose air current (where every bubble gathers) no jump could reach.

### A dodging bot should score moves, not flee from the nearest thing
"Run from the closest shot" sidestepped one orb of a fan straight into the next, and "run from a close enemy" fled from the enemy it was lined up to bubble. The bot now forecasts each candidate move (left, right, still, each with or without a jump) for 1.2 s in straight lines, scores the closest approach to anything lethal, and takes the safest only when its planned move is in danger. Enemies in its line of fire are left out of the forecast, because firing is the answer to them. Regular-sector deaths halved.

### Let the bot table redesign the boss
The Baron first took bolts that flew straight along their row and hit him about a third of the time: the best bot needed 6 minutes and 67 deaths, and one seed never finished. Bolts that home in on him (and fewer, slower orbs) made it a 75-second fight where surviving is the skill. The rule that fell out: when the boss's weak point needs alignment *and* dodging, players get one of the two for free.

### Symptom: a TypeError deep in the item loop → a pickup that ends the sector
Collecting the Wormhole calls `startWarp()`, which replaces `G.items` with a new empty array, while `stepItems` is iterating the old one backwards by index. Any handler that can reset the world must stop the loop that called it (`if (G.phase === 'warp' || G.over) return;`). The campaign bot found it on its fourth seed.

### Small traps
- **The whole frame turned white after a death → an exposure "flash" decayed per frame.** Under SwiftShader a frame is a second, so `toneMappingExposure = 1 + flash` stayed lit for every screenshot (the game-079 lesson, again). Particle bursts carry the moment well enough without it.
- **A floating label clipped to "ongSho".** A canvas texture of fixed width cut long words. Measure the text first and size the canvas and the sprite's aspect from it; offset a new label that would land on one still rising from the same spot.
- **A torus scaled up to make a halo became a fat band.** Scaling a `TorusGeometry` scales its tube too; build a thin ring at the size you want. The model gallery showed it at once; in the game it read as a glowing belt.

## Game 083: WYRMZONE — a first-person vector world from one beam primitive (2026-10-16)

Battlezone on foot, then Star Wars on the wing, in three.js on the Section 2S layout, with every line drawn by game-070's beam primitive. [game-083/](../../game-083/).

### A beam the camera can walk through must be clipped against the near plane
game-070 looked at a flat playfield from far away, so its beam shader could clamp `w` and forget about it. In first person, segments of the ground, the obstacles and the dragon's own fireballs pass beside and behind the camera, and a clamped `w` flings the near end across the screen as a long streak. [beams.js](../../game-083/js/view/beams.js) clips in clip space before the divide: if one end has `w` below a small epsilon, slide it along the segment to the plane (`mix(ca, cb, (E - ca.w) / (cb.w - ca.w))`); if both do, send the quad off screen. Clip-space coordinates are linear along the segment, so this is exact. The same shader keeps widths constant in pixels (a vector monitor's beam does not get thinner with distance) and fades segments toward a far distance instead of popping them; a second instance with no far fade draws the horizon, moon and stars.

### A portrait phone gets a periscope, not a 110° field of view
Fitting a 70° horizontal field into a 390×844 window needs a vertical field over 100°, and everything at the edges stretches. Instead the world is drawn through a band of at least 1.2 : 1 (the render target's `viewport` set for the world pass only), framed like Battlezone's viewer, with the radar and score above it and the touch deck below. The beam shader's `uRes` must be the band's size, not the canvas's, or widths and halos come out wrong; the HUD keeps the whole screen in units where the shorter side is 300.

### Steering by aiming needs both a rate cursor and a placed one
Star Wars' yoke placed the cursor; arrow keys can only push it. The sim takes `{ x, y, abs }`: with `abs` (a touch stick, a gamepad stick, the mouse) the cursor chases the input and springs home when it is let go; without it, keys move the cursor at a rate and it drifts home slowly when nothing is held, so it never sticks in a corner. The mouse maps through the band and the camera's field of view back to aim angles (`screenToAim`), so the cross sits under the pointer.

### Small traps
- **The bot shot down every firebolt.** The first flight balance had both bots finishing Act II untouched; tightening fire rates moved the weaker bot to a few hits, but a perfect aimer still swats nearly everything. The balance notes say so: Act II is harder for a person than the bot table shows.
- **The game-over sheet's Title button did nothing → two elements with one id.** The heading was `<h2 id="over-title">` and the button `<button id="over-title">`; `getElementById` returns the first, so the handler went on the heading. A test that clicks "the Title button" by looking it up the same way clicks the heading and passes. Check that every id in the page is unique, and click buttons where they are drawn. *(game-083 v1.0.1)*
- **Radar blips vanished on a phone → marks sized in HUD units.** A HUD laid out so the shorter side is 300 units makes a unit about 1.3 px on a phone, so a 1.6-unit dot was 2 px. Size small marks that must be found (blips, pips) in screen pixels: convert with the band's CSS width over its width in units, and keep a floor. *(game-083 v1.1.1)*
- **Headless Chromium grants the pointer lock but never moves a locked mouse.** `requestPointerLock()` succeeds under Playwright, but synthetic moves then arrive with `movementX` 0 and a frozen `clientX`, so a test of mouse look sees nothing turn. Test the capture with a real click, dispatch the locked motion as a `PointerEvent` carrying `movementX`, and drive real moves through the uncaptured fallback (stub `requestPointerLock` to throw). Under the lock read only `movementX`: a fallback to the pointer's own step jumped the cross when a move arrived from a different position. *(game-083 v1.1.0)*
- **A "runaway spawning" invariant tripped on the ramparts.** Forty-six static towers live in `G.enemies`; the invariant had been written for the march's handful of walkers. Bound what can actually run away (missiles, spawned foes), not the list's length.

---

## Game 084: ROMANCER — a game-making game with an exportable fantasy console (2026-10-16)

### One runtime for the editor, the tests and the exported file — and prove it in a fresh realm
The VESTA-8 ([game-084/js/runtime/](../../game-084/js/runtime/)) is five ES modules, each exporting one function `part(V)` that adds to `V` and refers to nothing else; the app imports them, and `exportHTML()` writes `'(' + part.toString() + ')(V);'` for each, plus a standalone player and the cart, into one HTML file (TALEWRIGHT's trick, game-076, with modules instead of classic scripts). The test that makes it trustworthy: [simtest.mjs](../../game-084/dev/simtest.mjs) rebuilds the console from the stringified parts with `vm.runInContext` in a fresh realm, plays the RALLY cart to a win with the bot and checks it drew something. A part that reached for a module-level helper would pass every other test and fail only in exported files; this catches it in Node.

### A scripting language for players: budget every statement, and be forgiving where kids trip
VESTA SCRIPT ([lang.js](../../game-084/js/runtime/lang.js)) is lexed, parsed to an AST and compiled to closures; every statement increments a per-frame counter, so `while true do end` stops the game with "the script ran too long … line 2" instead of freezing the tab. Choices that saved support questions: an unset name reads as 0 (so `score += 1` just works), dividing by zero gives 0 (an `Infinity` position breaks everything downstream), bare names inside an object's script mean its own `x`, `vy`, `hp`… and every other name is shared, `me.thing` keeps per-object values, and a call to a function that exists nowhere is reported before the game runs, with its line. Handler headers need newlines: `on hit coin` takes the type only from the same line.

### Look-ahead bots on cloned runs, scored by distance left along the route
Frogger, Donkey Kong and Mario toys need a bot that sees what's coming. `V.cloneRun` copies a run (objects, map, globals, remapping object references held in variables) so [bots.js](../../game-084/js/meta/bots.js) `simulate()` can try each candidate input for 60–100 frames and keep the best. Two scoring traps: "floors climbed" let the Donkey Kong bot hide on a ladder (its x-distance stopped counting while climbing), fixed by scoring the remaining distance along the whole route, ladder by ladder; and a continuation policy of "hold right" walked every Mario candidate into the first enemy, fixed by a continuation that itself jumps at walls, gaps and walkers.

### A grid hop pins the other axis
A frog riding a log had `x += other.vx` applied mid-hop, so a hop up from the log clipped the corner of a bush beside the lily pad and was blocked. A grid hop now records the row or column it lands in and holds the other axis there until it lands ([core.js](../../game-084/js/runtime/core.js) `grid`).

### A repair task must check the result, not the absence of the damage
"No glitched tiles remain" was already true on a blank cart, so the test that no task fires on a blank cart failed for MAZE MUNCH and SCROLL RUN. The checks now ask that each damaged cell is **solid** again, which also stops a player "fixing" a maze wall by erasing it.

### Small traps
- **A camera glide timed in frames crawls under SwiftShader.** At about one frame a second, a 0.9 s glide with `dt` capped at 0.1 took nine seconds and the play screenshots showed the TV halfway there. Glides and power-on animations now run on `performance.now()`.
- **Menu keys in tests must wait for the queue.** Menus consume one press per frame (game-074); pressing Enter 120 times in 7 s at two frames a second left 100 presses queued. The test waits for the queue to drain after each press.
- **An auto-indenting code editor changes what a test types.** Backspacing over typed text left a fragment behind, because Enter had added indent. Clean up by setting the textarea's value and dispatching `input`.
- **Symptom: the title reads "ROMANCE" on a real machine → the tests never load the real font.** The harnesses answer Google Fonts with an empty stylesheet, so every screenshot used a narrow fallback; real Orbitron 900 overflowed the logo's column, and because the logo is `background-clip: text` gradient text the overflow was invisible rather than spilling out. Fit display text to its box after `document.fonts.ready`, and look at it once with the real font (game-084's `REAL_FONTS=1`).
- **A checklist task about one object must point at that object.** A player set the paddle control on the ball (the object that happened to be selected) and the task never ticked: it said "your paddle" while the object was called "player". Tasks now carry `obj`, their Go to button selects it, and a check that sees the right setting on the wrong object returns a `note` the checklist shows. A task that silently refuses a near-miss reads as a bug.
- **A workbench that covers the screen doesn't need the 3D scene at 60 fps**: it renders every sixth frame behind the panels.

## Game 085: WanderQuest — an idle caravan RPG on a pseudo-3D road (2026-10-18)

An idle game for phones in vanilla Canvas 2D: a caravan drives itself between towns, trades, fights and takes quests while the game is closed. The sim/view layout (Section 2S) with `RENDERER = canvas`, a DOM dock for almost all of the UI, and a racer-style road for the view.

### A pseudo-3D road with real boxes on it
- The road is the classic racer technique: segments of 200 units, each projected by a pinhole camera (`s = f / z`); curves are a sideways offset accumulated segment by segment (`x += dx; dx += curve(k)`), hills a height per segment. Both come from **stateless value noise over the segment index**, so the infinite road is never stored and looks the same after a reload or eight hours away.
- Carts are not billboards: every corner of a cart is projected through **the road's own projection**, with the road's sideways offset interpolated at that corner's depth (`roadX(z)`), so a cart on a bend turns with the road and its far end is smaller than its near end. Anything that only uses the segment under its base slides off the road on curves.
- Paint far to near and interleave: road quad of segment *n*, then every prop, house, cart and monster whose depth falls in segment *n*. Hills then hide what's behind them with no depth buffer.
- **Symptom: a page error on the very first frame of a new game only.** The camera starts 3,300 units behind mile 0, so segment indices are negative, and `Math.floor(k / 3) % 2` is `-1` in JavaScript: `palette[-1]` is `undefined`. Use `((x % n) + n) % n` for anything indexed by a world position.
- **Symptom: dollying the camera in for a fight shows only sky and road.** A pinhole camera looking straight ahead from 1,700 units up puts anything nearer than about twice its height below the bottom of the frame. Keep the camera at least ~3,500 units behind the subject and lower it a little instead of moving it close.
- Staging fights *behind* a train of carts hid them behind the last cart. Fights now happen on the verge to the right; the camera eases forward and sideways to frame them, and roadside props and town houses in that patch of verge are skipped while it does.
- Fog for free: blend each segment's colours towards the horizon colour by `(n / DRAW)^1.6`, and fill below the horizon with the fogged grass first so the gap between the last segment and the horizon isn't the clear colour.
- **Symptom: the distant mountains spin wildly as the caravan sets out (v1.0.1).** Their pan was `curve × dt × speed × MILE` in world units, then multiplied by the screen width: about a thousand pixels a second. Still screenshots never show it; a number does. Parallax layers should move by the **distance travelled this frame** (the change in the odometer, ignoring jumps from time away) times the bend, in **screen widths**. Measure it in the browser test as drift per mile.
- **Symptom: the town's houses slide along with the caravan and snap back once a second, out of step with the trees (v1.2.1).** The trees sit at fixed world positions; the town's position was `viewOdometer + milesLeft` every frame, where the view's odometer is interpolated between ticks but `milesLeft` only changes on the tick. Anything placed in the world from sim state must be built from **one clock**: the sim's odometer plus the sim's miles left, never the smoothed view value plus a sim value. The test that catches it samples the object's world position every frame and asserts it doesn't move.
- **Symptom: a cart's tailboard is solid black.** `shade()` returned `rgb(r,g,b)` and a second `shade()` of that parsed it as hex: NaN, drawn as black. A colour helper must return the same format it accepts.

### Scenery that looks natural: bands, groves and a hash per thing (v1.1.0)
One prop per segment at a fixed distance reads as a row of trees along a kerb. What fixed it (`js/view/scenery.js`): three bands per segment on each side (small things at the verge, the main props in the middle ground, big things far out that fade into the haze); a slow noise along each side that turns density up into groves and down into clearings; and every instance taking its size, lean, crown layout and colour from its own hash, so a forest of one species still has no two trees alike. Wide things (mesas, dunes, tree lines) must be pushed back by half their width, or their bases overlap the road; the sim test found that, not the screenshots. Animals and birds make it read as countryside rather than set dressing. With ~600 scattered things a frame, skip anything smaller than a pixel or two and draw grass only near the camera; the view stayed at ~7.5 ms a frame.

### Something for the player who's watching, without breaking time away (v1.1.0)
Sparkles are a reward for watching: tap one on the road before the caravan passes it. The trap is determinism: if spawning drew from `G.rng`, a session watched and the same session spent away would diverge, and the "play equals time away" test would fail. They spawn from a stateless `hash3(t, seed)` instead and expire on their own, so `advance()` creates and loses exactly the same sparkles nobody could tap; only the grab (a player command) draws from `G.rng`. The view records the sparkle's screen position and radius each frame so a tap is hit-tested through the canvas's own rect, with a 60 px target however small the star is drawn, plus a ✨ button and a key for anyone who misses it.

### Sounds and walks that follow what's on screen (v1.3.0)
- **Symptom: the fight's sounds stop part-way through a long fight.** They were scheduled up front from the battle event (`hits.slice(0, 14)`, with a timing formula copied from the view's), so anything past the cap was silent and any drift between the two formulas put sounds off their hits. Sounds for something the view animates should be triggered **by the view as it plays each beat** (`view.sfx.fightHit(h)`), at most one per frame. Then they can't outrun, undercount or drift from the picture.
- **Symptom: travellers glide back to their carts after a fight.** Their position was a blend between "home" and "fight spot" with a time factor, and their stride was tied to the caravan's odometer, which doesn't move while the caravan stands still. Give each walker its own offset that moves towards its target at a walking speed, and advance its stride phase by the distance it actually covered. Every move (to a fight, back, to the campfire) then walks for free.
- A player action that has "nothing to do" still needs a beat. Making camp at full health used to end on the next tick. A minimum length plus one line of dialogue from a traveller turns a no-op into a small moment. Pick the line from a hash of the clock, not the random stream, so time away stays identical.

### Time away is the same ticks, run quietly
- One tick is one real second. `step(G, inp, dt)` feeds an accumulator that runs whole ticks; `advance(G, secs)` runs the same `tick()` with events switched off. `simtest.mjs` checks that half an hour of 1/120 s steps and `advance(G, 1800)` produce byte-identical saves, and that a full day simulates in about 0.1 s.
- The cap (the Great Lantern, 8–24 h) is an upgrade, which turns "check in once a day" into something to work towards.
- The chronicle is a diff of `G.stats` before and after, plus the journal lines flagged as highlights when they were written. Logging every won fight buried the highlights (hundreds a day), so the journal gets one line per road ("Hearthford → Millbrook, 4 fights won (+44g)") and only losses, Elites, rare loot, recruits, quests and Waystones are highlights.
- The browser test opens a **fresh page** with a save rewound two hours by `addInitScript` (game-034's lesson) and checks the chronicle says 2h and the caravan really travelled 7,200 ticks.

### DOM panels that never rebuild under a finger
Every panel has `sig(G)`, a string of what its structure depends on, and is rebuilt only when that changes; numbers that tick every second are written in place through `data-t`/`data-w` attributes, and buttons with `data-gold` enable themselves when there's enough. Rebuilding a panel every second would replace a button between `pointerdown` and `click` and lose the tap. The catch is the signature has to name everything the markup reads: the tavern kept saying "No room in the caravan" after a level-up, because the Town panel's signature had the party size but not the number of slots. The browser test found it by levelling up while docked and clicking Hire.

### What the bot table found
- The first draft was beaten in **7 game hours**: Wardens acted once a round against eight travellers, and gear doubled a traveller's attack. Wardens now act 2–5 times a round, damage carries ±4% per level of difference, gear needs the wearer within two levels of it, and the XP curve is `25 l² × 1.075^l`. The attentive bot now takes 70–140 game hours.
- The casual bot (checking in every 8 hours) **never lit a Waystone**: it only challenged a Warden if it happened to be parked in that capital at check-in. A player reading the Town tab would set a course there, so the bot does too. A bot that doesn't use the UI's information measures a player who doesn't exist.
- A rout cost 10% of the purse, so a rich caravan bled hundreds of gold per lost fight. Cap a penalty by the fight's level, not by the player's wealth.

### A scrapbook the rules write, not the UI
- The Scrapbook tab (every person, monster, item, good, town, road and letter) is recorded by the simulation at the moment things happen (`js/sim/book.js`: `notePerson` on a hire, `noteFoes` in the fight, `noteItem` in `gainItem`, `noteLeg` on arrival). Reconstructing it from the journal would lose whatever scrolled out of the 400-line log; recording it in the sim also means time away fills the scrapbook exactly as watching does. `simtest.mjs` checks the records agree with the stats over a 12-hour run.
- Bound every list that grows with play (1,000 roads, the 500 most notable pieces of gear) and decide what to forget: the plainest, oldest gear goes, never the Legendary piece.
- A save from before the scrapbook gets one built from what it already knows (the party, the towns visited) in `deserialize`, rather than a format bump that would throw the save away.
- Undiscovered entries drawn as dark silhouettes marked ??? turn a record into a collection to fill. The portraits reuse the road's own drawing functions on a small canvas, so a monster looks the same in the book as on the road.
- Re-reading a letter opens the same sheet as new post; the sheet's button must know which it is, or closing a re-read letter would file away the next unread one.
- **Symptom: on a 360 px phone the gold counter slides under the ← Games link.** The HUD was right-aligned with a left margin, and once the purse reached seven figures its row grew wider than the space, overflowing to the left. Shrink the chips on narrow screens, and test with the biggest numbers the game can show.
## Game 086: Colorverse — pixel colour-by-number, rebuilt

v1 (an imported vector "fill the region" book) never worked and was scrapped. v2 is a pixel game.

### Art as code, sampled at pixel centres
- Every mosaic is a `draw(P)` function over a tiny pixel-art language (`js/pixelart.js`): `rect`, `ellipse`, `poly`, `ring`, `line`, ASCII `stamp`, `outline` (a 1-px halo around a set of colours), `edge` (rim shading: pixels whose neighbour in a direction differs), `mirror`, seeded `scatter`, plus `clip(keys)` and `within(rect)` masks. Shapes test the pixel centre `(x + 0.5, y + 0.5)`, so a circle of radius 3.2 is always the same pixels. The one grid gives the numbers, thumbnails, the portraits (crops) and the exported PNG.
- `edge` + `outline` do most of the work of looking "pixel arty": a dark rim under a shape and an ink outline around a character read well even at 16×16.
- A dev gallery page (`dev/gallery.html`) draws every mosaic with its palette, pixel counts and colour pairs that are too alike. `simtest.mjs` fails a colour used fewer than 3 times (a chore to find), and any two colours closer than redmean 48 (indistinguishable once painted, so a mistake can't be seen).

### Colour-by-number readability
- Unpainted pixels are greys that keep the picture's lightness. Their range matters: 212–250 was so pale that painted pastels (cloud, moonstone, pale sky) looked unpainted. 170–224 separates them. The selected colour's pixels are a darker violet-grey, so they stand out at any zoom, before numbers are readable.
- Numbers only from 15 px per cell, grid lines from 7 px; draw only the visible cells, every cell as a snapped `fillRect` in device pixels (no `drawImage` scaling, so grid lines and cells line up exactly).
- Bigger brushes are "smart": they only take pixels with the selected number, so only the centre pixel can ever be a mistake.

### Economy checked by a bot
- The first costs let a cheapest-first bot learn all 17 skills by the end of chapter 2 of 5: Streak ×2 stacked with Paint Pour (which never breaks a streak) doubled income. Streak now caps at ×1.5 and costs ramp by tier (≈120 → 3200); the bot finishes the tree in chapter 4.

See also Common Bugs §5 (a drag on a `touch-action: none` canvas swallowing the next tap) and §6 (pinch vs paint).

## Game 087: Quillsworn — a writing tool that is an RPG (2026-10-19)

[game-087](../../game-087/) is a DOM app (a novel-writing tool) wearing a guild RPG: XP from words, quests that walk you through writing a novel, ink duels, and binding to HTML, EPUB and PDF. Notes that carry over to any tool-shaped game.

### The sim/view layout without a frame loop
- Nothing moves on its own, so there is no fixed step. The sim is a set of pure actions `(S, ...args, ctx)` in [actions.js](../../game-087/js/sim/actions.js), each ending in `settle(S, ctx)`, which pays one-off awards, raises derived attributes, completes bounties and laurels and flags quests that just became ready (once, keyed in `S.player.awarded`). Time comes in as `ctx = { now, today: 'YYYY-MM-DD', hour }`; the debug hook `__qs.days(n)` shifts it, so streaks and daily bounties are testable.
- Every room calls `app.after()` after an action: it drains `S.events` into toasts and sounds and **returns the drained events**, so a room that wants its own (a duel's hits and taunts, a relic drop on the result card) reads them from the return value instead of racing the shell for them.
- Quests are pure checks `(S) => [done, of]` per step ([quests.js](../../game-087/js/sim/quests.js)), as in TALEWRIGHT. The data test walks the road and checks that the room each quest needs is open by the time it starts.

### XP from writing that can't be farmed
- Credit only words above each scene's **high-water mark** (`sc.peak`): deleting a paragraph and typing it again earns nothing, and neither does undo/redo.
- Paste is caught with `beforeinput` (flush the typed batch first) and `input` with `inputType === 'insertFromPaste' | 'insertFromDrop'`; those words raise the mark and go in the book but earn no XP. Find-and-replace also moves the mark, so replacing "dragon" with "great wyrm of the north" isn't income.
- Recount every scene from its text on load: a stored word count is a claim, not a fact.

### Markup that is always well-formed XHTML
- The EPUB is XHTML, so one unbalanced `<em>` breaks the whole book in a reader. [text.js](../../game-087/js/sim/text.js) `inlineHtml` pairs `**`, `*` and `_` with a stack: a marker that would cross another (`**a *b** c*`) is literal, anything left open at the end is unwound into literal text, `_` counts only at word edges (snake_case stays). The simtest fuzzes 400 strings of marker soup and checks the tags balance, and a tiny XML checker reads every file in the EPUB.
- XHTML has no `&nbsp;`; use `&#160;`. An XHTML file with inline SVG needs `properties="svg"` on its manifest item.

### An EPUB from a store-only zip
- [zip.js](../../game-087/js/book/zip.js) writes local headers, a central directory and the end record with a CRC-32 table, method 0 (stored), and no extra fields: that makes "`mimetype` first, uncompressed" true by construction and needs no deflate. A matching `unzip()` lets the tests read the book back. Add `toc.ncx` beside `nav.xhtml` for older readers, a `dcterms:modified`, and an SVG cover (`properties="cover-image"`): EPUBCheck 5.1 reports no errors or warnings, map plate and appendices included. Run it on the file the browser test downloads (see [dev/README.md](../../game-087/dev/README.md)).

### PDF without a library
- Build a print document with `@page { size: 6in 9in; margin: …; @bottom-center { content: counter(page) } }` and `@page :first` to drop the number, `break-before: page` per chapter, write it into a hidden iframe's `srcdoc`, wait for `contentDocument.fonts.ready`, then `contentWindow.print()`; the reader chooses Save as PDF. Chromium honours the margin boxes. Tests replace `app.printHtml` and inspect the HTML; `page.pdf({ preferCSSPageSize: true })` on the same HTML shows what a reader will get.

### Small traps
- **Symptom: on a phone, tapping into the editor pans the whole room sideways and the chapter drawer opens half off screen.** An inspector drawer parked off screen with `transform: translateX(105%)` inside an `overflow: hidden` scroller still widens the scroller's scrollable area, and `scrollIntoView()` (and focus) scroll an `overflow: hidden` box programmatically. Use `overflow: clip` (not scrollable at all) with `contain: paint` on the drawers' container. `contain: paint` makes a stacking context, so the drawer's scrim has to live inside it or it paints over the drawer.
- **Symptom: the finale's dialogue is replaced mid-speech by "another book finished".** A completion event queued a scene with `setTimeout`, and the queue decided whether to play it when it ran, after the player had already started the finale. Decide at event time, and chain scenes on one promise so a second scene waits for the first.
- A helper bubble from the mentor in a corner covered the page on a landscape phone. Asides close themselves on the first keystroke in a textarea or input, and lose their portrait on screens under 520 px tall.
- A writing app's toasts go where you aren't typing: bottom-left beside the dock on desktop, at the top on phones (the keyboard owns the bottom).
- Save each novel under its own key (`quillsworn.v1.p.<id>`) and the apprentice under another, so a keystroke in a 100,000-word book rewrites one key, not every book; on load, raise `nextId` above any id found in a saved novel in case the core was saved earlier than the book.
- A user-supplied pen name went into an SVG `aria-label` through `innerHTML`; an imported backup could have carried markup. Escape attribute values in every SVG string builder, not just text.

## Game 088: Curio Cove — a match-3 whose moves are scripts (2026-10-20)

### Resolve the whole move in the sim, then let the view play a script
[board.js](../../game-088/js/sim/board.js) resolves a swap completely and at once: the swap, every wave of clears and specials, gravity, relics leaving, cascades, the free shuffle. It pushes one event per step to `B.ev`, and each clear, special, crack or dig carries a delay `d` in "special depths" (a special that goes off at depth `d` hits its cells at `d + 1`; a trowel adds a little per cell of distance, a scarab's flight takes 3.8 units). [board3d.js](../../game-088/js/view/board3d.js) `schedule()` turns that list into timed actions: a `wave` starts a group at the current time, `clear`/`fire`/`soil` land at `start + d × 0.11 s`, a `create` waits for the wave's last clear, a `fall` starts after it and lasts as long as its longest path under gravity. The sim never waits for the view, the bot plays thousands of moves a second, a save mid-dig is one JSON object, and after every script the view calls `sync(B)` to snap to the true board, which hides any drift between animation and rules.

### Keep a board's random state inside the board
The board's RNG state is a number, `B.rs`, advanced by a pure `rngNext(s)`. A board is then plain data: `JSON.parse(JSON.stringify(B))` copies it for the bot's look-ahead (which scrambles `rs` on the copy so it can't see what will fall in) and for saves, and a reloaded dig plays on identically.

### Gravity past blockers, and pockets
Straight falls run to a fixed point, then one diagonal slide (from above-left or above-right into a cell that can't be fed from its own column), then straight falls again. A random fuzz over every level still found cells that nothing can reach: under a boulder with a hole and another boulder beside it. Other match-3 games leave such a cell empty until its blocker breaks; the test's board check now allows an empty cell only when it is that kind of pocket.

### Fit moves to a bot, not to a formula
The first levels were won by a half-skill bot in 3–20 moves. [tune.mjs](../../game-088/dev/tune.mjs) plays each level 16–24 times with no move limit and sets its moves to a quantile of the moves needed that falls with difficulty (95% for the first levels, 60% on the hard ones), and its star scores to percentiles of the winning scores, then writes the table into the level file. Relics were the slow goal (84 moves on one level): cap them, keep boulders out of a column's lowest cell, and teach the bot that a relic lower down is progress.

### A chapter's finale waits for its digs
The whole-game bot reached the last task before the last level, so the story ended one find short. A chapter's last task now also needs its twelve digs cleared.

### Bloom in a bright daytime scene
The composer's buffers are linear HDR before `OutputPass` tone-maps them, so sunlit sand at a sun intensity of 2.4 is well above 1 and a threshold of 0.85 bloomed the whole beach into fog. A threshold of 1.3 keeps only emissive, `toneMapped: false` effects (beams, rings, the sunstone) and the brightest gold highlights glowing.

### Tests that measure a button inside a pop-in sheet
Under SwiftShader a sheet's 0.3 s CSS pop-in (`scale(0.85) translateY(20px)`) had not drawn a single frame 800 ms after it opened, so a test measured Resume where it would be at the start of the animation and the tap, which forced a frame, landed on How to Play. Finish the animations up the element's tree before measuring. Two more from the same test: `offsetParent` is always null for a `position: fixed` element, so it can't be a visibility check; and `scrollIntoView()` can scroll the document root even with `overflow: hidden`, so the game pins `scrollX/Y` at 0.

### Measure flicker, don't eyeball it (v1.0.1)
A player reported that the gold coins flashed hard enough to worry about epilepsy. Polished metal (roughness 0.18 and a clearcoat) on a tile that swings ±0.5 rad sweeps the environment's bright reflection across its face; with bloom on, each pass blooms into a blinking blob. Headless screenshots showed only a bright coin or two. The measurement that caught it: arm a sampler that `gl.readPixels` the frame right after `composer.render()` (same task, so `preserveDrawingBuffer` isn't needed), keep each sample point's lowest and highest luminance over ~40 frames of a board nobody touches, and count the points that swung by more than 0.25. Freeze motion that moves edges (a bob of a pixel or two flips sample points between a dark rim and bright sand) so only changes of light count. The merged game swung 4.8% of the screen; satin gold (metalness 0.75, roughness 0.55) and a ±0.08 rad sway bring it to about 0.3%, and the browser test now fails above 1%. While there: cap and throttle full-screen flashes (no more than two a second, WCAG's limit is three) and offer a calm setting that defaults on with `prefers-reduced-motion`.

### Screens that share a z-index stack in page order, not open order
Settings opened from the pause menu was hidden under it, because both are `.screen` at z-index 50 and Settings comes first in the HTML. A test that tapped its checkbox hit the menu's Leave button instead. Give each screen a z-index from its place in the open stack.

### Growing the island tenfold (v1.1.0)
A player pointed out that an island barely bigger than the museum promises no exploring. The island ([island.js](../../game-088/js/view/island.js)) is now one height function built from a few pieces: a land field made of overlapping ellipses with noise on the coast and a disc cut out for the cove; a beach ramp on that field; noise hills only well inland; Gaussian bumps for named hills; a cone with a crater for the volcano; a highland bowl for the lake, a river bed cut along a polyline whose water level steps down at a waterfall; terraces snapped to 3.2-unit steps for the quarry; and flats blended in for the museum, the village and each dig camp. Three things to copy:
- **Never let noise dig inland land below the sea**: `h = max(h, shore + inland * 0.9)`. Without it the sea plane showed through as stray ponds. A browser-test check walks a grid inside the coast and counts points below the waterline, skipping the lake and the river.
- **Let the sea read the land**: a 320² float `DataTexture` of the height function, sampled in the sea shader, gives depth colour, shallows and foam that follow the real coast (the old shader assumed a circular island), and lets the sea discard itself under land.
- **Shadows follow the view**: one 2048 shadow map can't cover 260 units. The sun's target moves with the camera's target and its shadow box grows with the camera's distance (30 to 150 units), with `normalBias` scaled to match.
A map camera reads better than an orbit camera once there is somewhere to go: one finger pans the ground under it, two fingers pinch and twist, and a chip pinned to the screen edge points to the next dig.

### Outlines without -webkit-text-stroke (v1.1.1)
A player saw lines inside the t and d of "Great dig!". `-webkit-text-stroke` strokes every contour in the glyph, and many rounded and variable fonts (Fredoka here) draw a letter as overlapping shapes, a stem plus a bowl, so the stroke shows where they cross. `paint-order: stroke fill` would paint the fill over those inner lines, but not every browser honours it on HTML text. A ring of hard shadows outlines only the outside: `text-shadow` at radius `w` in 8 directions (16 from 2 px), with no blur, then the usual drop shadow after it. Check outlined text in a screenshot with the real font loaded; the test harnesses' empty font stylesheet falls back to a system font, whose letters don't overlap.

### A skippable rush, and signs that fit (v1.1.2)
Players found the Treasure Rush at the end of a won dig long, and asked to skip it. Because the sim resolves a move into a script at once, skipping is a view-only job: drop the timeline, the queue and the tweens, remove any meshes a cut-short animation had added to the tile layer (a cleared find waiting to shrink, a scarab in flight), `sync()` to the true board and call the same idle hook a finished script calls. The result screen, the score and the save need nothing new. The browser test checks that nothing stray is left behind and every find sits in its cell. Offer skip only once the rush has begun, so a tap during the winning cascade itself isn't swallowed.

The museum's sign drew "CURIO COVE MUSEUM" at a fixed size of 0.48 × the canvas height, which overran a 1024-pixel texture; at an angle it read "JRIO COVE MUSEU". `measureText` in a loop that shrinks the font until the words fit inside the frame fixes every sign at once.

### Scrollbars on rounded panels (v1.1.3)
A player on desktop saw How to Play's scrollbar poke out of the panel. A classic scrollbar is a square strip down the padding edge, so on a sheet with a 22 px radius its white track and arrow buttons painted over the rounded corners and the border. Phones and macOS use overlay scrollbars, and headless Chromium hides them altogether (`--hide-scrollbars` is a default argument), so no test or screenshot had shown it. The fix is a few rules: `::-webkit-scrollbar-track { background: transparent; margin: 22px 0 }` keeps the bar off the corners, a thumb with a transparent border and `background-clip: padding-box` gives a thin rounded pill, and the buttons are hidden. Firefox only has `scrollbar-width` and `scrollbar-color`, so put those behind `@supports (-moz-appearance: none)`: Chrome 121 and later ignore every `::-webkit-scrollbar` rule on an element once it has either standard property.

## Game 089: Dragonroll — a board game whose squares are an RPG (2026-10-21)

A property-trading board (laps, salaries, deeds, tolls, two AI rivals) where encounters cut to Final Fantasy style turn-based battles, on the Section 2S layout with three.js. [game-089/](../../game-089/).

### Dice luck and RPG pacing fight each other: tie XP and monster levels to the party
With fixed XP per monster and monster levels set by the lap, one unlucky lap (few encounter squares, a lost fight) left the party behind the island for good: bots were knocked out seven times a game and reached the dragon at level 4. Two changes fixed it ([battle.js](../../game-089/js/sim/battle.js) `lootFrom`, [game.js](../../game-089/js/sim/game.js) `foeLevel`):
- **XP is a share of the party's next level** per enemy (weighted by the monster, a little more for tougher ones), so a fight is worth the same progress at level 3 or 13.
- **Monster levels follow the party** plus the region's danger, nudged up when the party falls behind the island's pace (`2 + 3 × lap`).
That alone overshot: a lap spent stopping at every dungeon (which also scaled with the party) carried bots to level 20 by lap 2. So XP falls off sharply once the party is more than two levels past the pace, and a cleared dungeon stays closed until the next lap. Run the whole game with a bot at two skills and print levels by lap: both failure modes were obvious there and invisible in a single fight.

### A board needs more fights than its encounter squares give
Twelve encounter squares in forty is about 1.5 fights a lap, too few for the RPG half. Wandering monsters that stand on squares and stop you when you walk into them (property-trading board games, party board games) add fights you can see coming, and a choice for the loaded die. Two rules keep them fair: never spawn one within three squares ahead, and a monster that beats you wanders off, or it pins the player in a loss loop (the fuzz found a 43-defeat game before this).

### One battle starter for everyone
`startBattle` runs enemy turns until a party member is up, so a battle can be lost before the player acts. The game's own path handled that; the test helpers and the `?debug=1` hooks called `startBattle` directly and left a finished battle in the `battle` phase ("no battle" errors). Export one wrapper (`beginBattle`) that starts the battle and settles it if it's already over, and use it in tests and debug hooks too.

### Two scenes, one event queue: don't cut away while the result card is up
Board and battle share one director. After a win, the sim's next events (gold, a roaming monster leaving) are board events, and playing them switched the view back to the island, so the Victory card showed over the board instead of the battlefield. While the phase is `reward`, `defeat` or a dungeon camp, board events are applied off screen at once; the view only cuts back when movement starts ([view.js](../../game-089/js/view/view.js)).

### A board camera: look out from the middle, and keep the middle low
Following the token from outside the ring put every town and landmark between the camera and the tiles. Looking out from the volcano side over the tile, its landmark, the beach and the sea frames everything and adds a horizon; inside the ring only low things grow (flowers, grass, rocks), or trees fill the foreground ([boardview.js](../../game-089/js/view/boardview.js) `focusOn`, [island.js](../../game-089/js/view/island.js) `buildScenery`).

### A Final Fantasy lineup on a portrait phone
Party right, monsters left needs about twelve units across; a 390×844 screen at 40° vertical field of view sees nine at a sensible distance, so the fighters sat at the edges behind the menu. On a tall screen the battle camera swings round to a diagonal: the party stacks at the bottom right, the monsters above them, and both clear the command menu.

### Dice that land on the sim's numbers
The sim rolls; the view only throws. Each die's final orientation is "face n up" (a quaternion taking that face's normal to +y) times a random yaw; during the throw it is that orientation times a spin about a random axis whose angle decays to zero, while the position follows a fall and two shrinking bounces ([dice.js](../../game-089/js/view/dice.js)). It always lands right, needs no physics, and the faces are fixed by the opposite-sides-add-to-seven rule.

### A toon sea that knows the shore
The sea shader samples a small height texture of the terrain to colour shallows, draw breathing foam at the waterline and roll foam lines in. Deep water must be fully opaque: at 94% the edge of the terrain mesh showed through as a dark square on the sea floor ([island.js](../../game-089/js/view/island.js) `buildSea`).

### Small traps
- **`getAnimations().forEach((a) => a.finish())` throws on an infinite animation** (a pulsing button). Finish only those whose `effect.getComputedTiming().endTime` is finite.
- **A companion on the bench crashed level-up**: the bench held member objects and the code wrapped them as if they were ids. The fuzz test found it on its first run.

## Game 090 Verdant Protocol: Press Turn, recoding, and a PS2 look in three.js (2026-10-21)

- **Press Turn in a pure sim.** Icons are `{f, h}` (full, half); normal spends a half first, weak/crit converts a full to a half, null/miss spends two, repel/drain all. Keep guard and every other command routing through the same `finishAction` and call `runEnemies` after each one: guard forgot it and the foes never moved (the sim test caught it by passing a turn and looking for the foes' phase events).
- **Per-boss extra icons must be counted from the living bosses each phase**, not summed once at spawn: a two-wave final fight kept the first boss's bonus and hit three times a phase.
- **Weakness-seeking enemy AI is lethal to a random party.** Weight weak targets ~2.2 not 3, and let your downed members cost half an icon to stand.
- **Test the dice out of the way.** Set plain attacks to 100% accuracy and the foes' Luck high in the harness so a 4% miss or 5% crit cannot flip an icon assertion; assert on events (`b_hit.res`, `b_icons.cost`) rather than HP after the enemy phase, because foes pay HP costs too.
- **Hex colour strings in canvas textures are not colour-managed.** `new THREE.Color('#4c5c5a').r` is linear (0.07): using it for 2D canvas pixels made every texture a black mud. Parse the hex yourself for canvas work.
- **Portraits: render once to a render target and cache.** The target is linear, so convert read-back pixels with an sRGB LUT; clear alpha 0 and skip the backdrop for cut-out busts; keep light intensities near 1 or toon-lit skin clips to white.
- **Toon + dither + bloom.** An ordered 4×4 dither to 5 bits in the last pass gives the PS2 grain for free; bloom before it. A back-face shell pushed out along normals in the vertex shader is a better "corrupted" look than a scaled copy (scaling moves off-centre parts).
- **Walls that hide the player:** sink wall instances near the camera-to-player line instead of making walls transparent; update only changed instance matrices.
- **A BoxGeometry with a material array works on an InstancedMesh**: give the tops a lighter material so low walls read as ledges from above.
- **Harnesses:** `pkill -f` with a pattern that appears in your own command line kills your shell; use `[b]rowsertest`. Under SwiftShader a typewriter line needs two Space presses (finish, then advance), so the test presses until the index moves.

## Game 091 STARSPIN: a slot machine roguelike with a path-shaped skill tree (2026-10-22)

- **Put a HUD snapshot on every event.** The sim resolves a whole FIRE at once (your hits, the enemy turn, jams, the next turn), so by the time the show starts G already holds the end of the turn and a HUD reading G shows the damage before the blow lands. `emit(G, e)` in [battle.js](../../game-091/js/sim/battle.js) attaches `e.s`, a dozen numbers (hull, Block, Energy, each enemy's HP, Block, Burn, strength and next move); [main.js](../../game-091/js/main.js) releases events one at a time and draws the HUD from the last released snapshot, then from G once the show is over. Cheaper to write than incremental HUD updates per event type, and it can't drift.
- **Hold actions while the show plays, don't refuse them.** Taps and keys go into a queue of at most three, taken one per frame only when no event is playing and no reel is turning, and checked with the sim's own `can(G, a)` when taken (a stale second FIRE is simply illegal by then). The bar's buttons read G, which is already ahead of the view, so FIRE is enabled while the reels are still landing and a tap on it plays out right after.
- **A branching-path roguelike deckbuilder map from non-crossing walks.** Six random walks climb the rows, each step moving at most one column; edges (r, a→b) and (r, c→d) cross when `(a - c) * (b - d) < 0`, and a walk always has a legal step (the column straight ahead or the one an existing edge already reaches). The nodes are every visited cell, so rows hold two to four stars with no dead ends, and the simtest proves it over 300 seeds ([tree.js](../../game-091/js/sim/tree.js)). The path rule (light a star joined to the last one) makes a plain skill tree feel like the map.
- **Reels as a deck.** Adding a symbol to every reel at once keeps the strips' composition identical across reels, so a reward is a change in the odds of a match, which is what the player can reason about. Enemy jams go into a per-fight copy of the strips, so the real reels never collect Static.
- **Bosses are where runs end.** With enemy HP ×1.2 and damage ×1.3 the careful bot wins 63% and the careless one 27%, but nearly every lost run ends at a boss (most at the second). The table in the simtest prints where runs end; fit to that, not just to the win rate.
- **Small traps.**
  - A browser test measured the enemy tags right after New Run and found them at (0, 0): they are placed every frame, and under SwiftShader the next frame was a long way off. `startGame` now draws the HUD once itself.
  - Calling `preventDefault()` on Tab in the global keydown (to use it for targeting) stops keyboard users moving focus through every menu. Use a letter key.

## Game 092 NEONFALL: Pitfall! as a synthwave run, in Canvas 2D (2026-10-22)

- **Make every moving hazard a function of the clock.** Rolling logs, crocodile jaws, vine angle and scorpion patrols are `f(G.t)`, not stored state ([game.js](../../game-092/js/sim/game.js)). Nothing to save, nothing to drift, and a bot's rollout sees the exact same future as the real game.
- **A bot that plays the real sim forward is both the solver and the test.** [bot.js](../../game-092/js/sim/bot.js) clones the game (`{...G, p: {...G.p}, got: G.got.slice()}` is enough when the world is shared and immutable) and tries *run on* and *run/stand then jump at step j*; it keeps the survivor that lost the least time. It beats hand-tuned heuristics for crocodile rhythms and vine timing, and "the bot crosses every screen, both ways, without a hit" is the passability proof a generator needs (the planner of game-075 proves locks; this proves timing).
- **A rollout tail must be short.** Playing 30 steps past a landing rejected every jump over a cobra that sat 30 px from a ladder hole, because the run-on after landing fell down the hole. Judge the landing (14 steps), let the next decision handle the next hazard, and fix the generator instead: hazards keep a clearance from each other that a single jump can honour (56 px from the ladder here).
- **Compare candidates by time lost, not by progress.** Scoring plans of different lengths by `progress` made "stand still for 24 steps" beat "swing across the pit"; `0.65 × steps − progress` (the time lost against running) ranks them fairly, and waiting is expressed as a jump delay inside the plan, not as a plan of its own.
- **A mover can be unavoidable at the edge.** A log rolling across the edge Harry arrives at hit the bot at step 0 on 20 of 576 crossings. A 0.35 s grace after a screen change is a fairness rule, not a test hack.
- **Parallax on a ring needs an unwrapped camera.** The view keeps `base += dir × W` on every `screen` event and feeds `base + x` to the parallax, so the seam at screen 95 → 0 never jumps. Make the mountain and palm tiles periodic in x (whole sine cycles per 320 px) and blit them twice.
- **Reuse the CRT.** game-075's `makeCRT(canvas)` takes any 2D canvas as a texture; only its hard-coded 240 scanline rows needed to become a parameter (180 here). A WebGL canvas can't also have a 2D context, so the display canvas is sized to the picture (letterboxed) and the page background fills the rest; a body gradient with a CSS perspective grid stops a portrait phone looking like a black void.
- **Reuse the synth.** game-075's `audio.js` engine (buses, sidechain pump, gated reverb, delay, look-ahead sequencer) and `music.js` (songs from key, tempo, chords, seed) moved over with only the effects switch rewritten. One extra low-pass node on the music bus, ramped to 650 Hz, puts the whole mix "underground".
- **A fast-forward must not replay the show.** `ff(1300)` drained thousands of events into the view, which stacked popups and rings into mush. Drop everything but the `screen` events (the camera still has to follow) when the sim runs ahead of the view.
- **Small traps.** A test that jumps from a standstill never reaches the far side of a 34 px pit: air control is slow and a standing jump is 36 px, so tests run up first. Down-beside-the-hole beats walking-in as the way onto a ladder, because the floor under the hole is gone the moment the centre crosses it. A HUD counter updated on the next frame needs `until`, not `check`.

## Game 093 Dawnshard Saga: an HD-2D JRPG in three.js (2026-10-22)

- **Pixel sprites in a 3D world.** Sprites are painted into canvases by code and drawn as nearest-filtered billboards that face the camera yaw; a depth-only alpha-tested copy lets them cast sun shadows. Terrain and props are merged into a few vertex-coloured meshes per map, with a nearest-filtered tile atlas, baked ambient occlusion and stepped heights, so a whole town is a handful of draw calls.
- **Vertex colour times texture darkens twice.** Use near-white tints on textured geometry, or rocks and trees come out black.
- **A battle director plays resolved events.** The sim resolves a whole action at once and each event carries a snapshot of unit state; the director plays them as timed scripts and the UI draws from the snapshot, so health bars never run ahead of the blow. The turn-order preview excludes the unit already acting, so put the actor first yourself.
- **A bot that plays the whole game is the balance tool.** It found unreachable roads, doors inside footprints, a boss tuned too hard and every stall. Print a per-beat table of minutes, level and deaths, and tune to that.
- **Small traps.** `h('svg')` makes an HTML element, not an SVG one, so set `innerHTML` on a span. A test that waits on game time under SwiftShader needs `&fast=8` or more, because a frame never runs more than 0.05 s.

- **Procedural pixel art that looks hand-made (art pass, 2026-10-22).** Most of the gain came from the painter in `game-093/js/view/pixel.js`, not from the individual sprites. (1) *Volumetric shading*: for each mask pixel, count the run to the edge up/down/left/right and light it by where it sits between its top-left and bottom-right edges, then band into a 5-step ramp; the brightest band only on the rim. (2) *Hue-shifted ramps*: darken by multiplying the colour by itself (shadows stay saturated; skin goes warm instead of grey) plus a little violet, and lighten toward cream. Mixing toward a dark violet turns pale colours grey. (3) *Contact lines*: when a shape is painted over a different earlier one, darken the earlier pixels around it. Track a per-pixel "group" colour so parts of the same colour merge without a seam. (4) *Selective outline*: outline pixels are a deep shade of the sprite pixel they touch, lighter on the lit side. (5) *Textures as ramp offsets* (fur strokes, fish-scale crescents, stone, bark, bandages) rather than noise on top; random dots read as dirt. Fish scales are U-shaped arcs on offset 6×4 cells: 4×3 bricks and dot grids look like walls and polka dots. Build each sprite back to front (far limbs darker, then body, near limbs, face) and give every part its own colour. Faces need a lash row, iris, glint and blush to read at 32 px. Keep the original canvas sizes, because the world scale depends on them. Check at the battle camera's zoom, where every pixel shows.

## Game 094 THE LONG HELIX: a text adventure as a pure story machine with a monochrome display (2026-10-23)

- **A turn-based game keeps the sim/view split and drops the fixed step.** `choose(G, i)` is the only thing that moves the story, and everything the player sees is an event it appends to `G.events` (`choice`, `roll`, `result`, `notice`, `item`, `stat`, `codex`, `scene`, `end`). The view turns those into a transcript, the audio into sound, and the tests read them directly. The story is data (`js/sim/story.js`): nodes with text (an array, or a function of the state) and choices with `req`, `fx`, `check` and `to`. A choice with no `to` stays on its node and only prints its result, so a hub needs no sub-nodes for its small outcomes.
- **A whole-game bot is also a dead-end proof.** It plays every seed toward each ending, with the dice forced to pass, forced to fail and rolled, and the test fails if any state has nothing unlocked to choose, if the pack ever overflows, if an ending or a node is never visited. Two endings come by rule (health zero, the day-60 ship) and no path reaches them, so the test drives those by hand. A bot that always fails the dice dies of clarity at about step 60, which is how the scarcest resource showed itself.
- **A tap that finishes the typing can choose.** A tap's click is hit-tested where the finger is when it lifts, not where it went down. If the tap skipped the typewriter, the choices appear under the finger and it clicks one. The view remembers when a pointer last went down on the story and ignores every click for 450 ms if choices appear within 600 ms of it. A key that finishes the typing has the same problem one step later: Space activates a focused button on key-up, so choices that appear and take focus during a key's press get clicked by its release. Clicks with `detail === 0` are ignored for 350 ms after a skip. Both are in the browser test, with a real key and a real CDP touch.
- **Move focus in the key handler, not on the next frame.** The per-frame press queue is right for presses that change the game, but Down then Space within one frame (a fast typist, or a test) went down on one button and up on the next: Space activates a button on key-up, and a key-up on a different element than the key-down clicks nothing. It failed about 1 run in 25 until the arrows moved focus synchronously through an `onArrow` callback (`js/input.js`); a 60-run loop that presses Down, Space straight after the choices appear is how it was found.
- **A form control swallows Escape.** An input that ignores key presses while a range or select has focus also ignores Escape, so a settings screen could not be closed from the keyboard after touching a slider. Let Escape through from form controls.
- **1-bit pictures are brightness functions plus a Bayer dither.** Each scene is `lum(x, y) -> 0..1` written with a few helpers (soft discs, glows, lines, value-noise fbm, a hashed star field), dithered once through a 4×4 ordered matrix into 240×116 pixels (720×348 divided by three) and shown with `image-rendering: pixelated`. Drawing it row by row over 0.8 s, behind the floppy sound, is what makes it feel like hardware. Redraw from the stored bits when the phosphor colour changes.
- **One colour on black, in CSS custom properties.** `--ph-rgb: 255, 176, 0` drives text, borders, glow and the canvas pixels (read it back with `getComputedStyle`), so amber, green and paper-white are one attribute on `<body>`. Inverse video (the status bar, the selected choice, headings) is `background: var(--ph); color: #000`. Scanlines and a vignette are `::before` and `::after` on the root with `pointer-events: none`; the flicker is a 5 s keyframe that `prefers-reduced-motion` turns off.
- **A phone on its side needs its own layout.** Tabs, status bar and back link used up 190 of 390 pixels. In `max-height: 520px` the tabs became a column on the left and the status bar moved beside the back link, which gave the story 320 pixels.
- **Small traps.** `<link rel="icon" href="data:,">` stops the favicon 404 that every harness otherwise has to filter. A test helper that returns an index (`pick()`) must not be used as a boolean, because the first choice is `0`. The typed text node is appended to with `node.data += ch` (a text node, not `textContent`, so the cursor span is not rebuilt per character).

## Game 095 Hauntly Manor: a point-and-click mystery in cut-away dioramas (2026-10-23)

- **A point-and-click game keeps the sim/view split, and a tap is an action.** `act(G, { type: 'click' | 'use' | 'combine' | 'go' | 'code' | 'note' | 'accuse' | 'choose' | 'hint' })` applies the moment it happens, so no tap can be lost or merged, and `step(G, dt)` only moves the clock (an oven, ambient spooks, an idle timer). Hotspots are data (`name`, `show`, `click`, `use[item]`) with no positions; the view builds one model and one invisible hit box per id, and a test fails if a sim hotspot has none.
- **Wrong tries must cost nothing, and then a bot can prove there is no dead end.** Items are only consumed in the right place, doors only ever open, and a wrong use gets a silly line. The story is an ordered list of steps whose `done(G)` reads only the state, so the bot (and the hint button, and the idle nudge) can pick up from anywhere: the test plays 48 random games of taps, uses, combines and wrong codes, checks invariants after each action, and then lets the bot finish from wherever that left things.
- **One plan, three users.** Each step carries three hints (a nudge, a room, the exact thing), the hotspot to glint at level three, and the actions that finish it. The hint button asks for the next one at the same step, the hint button starts to glow after 45 s idle and a glint points at the hotspot after 90 s, and the bot runs the actions. A test walks the whole story one hinted step at a time.
- **Seeded puzzles stay fair when the text carries the numbers.** The pantry code is three digits shown on three objects in three rooms, the shelf order is a rhyme that names titles that the spines also show, the melody is crayon dots on a sheet and also their names. simtest parses each clue's text for the layout's values over 60 seeds, so a clue can't drift from its lock.
- **A cut-away diorama fits any screen with `setViewOffset`.** The room has no front wall or ceiling, the camera sits at a fixed pitch, and the distance is the larger of the one that fits its height and the one that fits its width (portrait phones just get a smaller room). `camera.aspect` is the free area's aspect and `setViewOffset(w, h', 0, -topUI, w, h)` places that frame between the HUD and the pack while the canvas stays the whole window, so `Raycaster.setFromCamera` still takes plain canvas NDC.
- **Hit boxes are bigger than models: nearest wins, and among boxes at nearly the same depth the smallest.** Each hotspot gets an invisible `BoxGeometry` (opacity 0, `colorWrite: false`). "Smallest of the nearest three" let a chandelier lose to the ballroom door behind it and a rocking horse lose to the mirror behind it; "nearest, then smallest within 0.6 units of it" is what the eye sees. A browser test projects every hotspot's box in every room on three screen shapes and checks that its centre is on screen between the HUD and the pack with the canvas (`elementFromPoint`) under it, and that a grid of taps over its footprint picks it somewhere (a table may hide the middle of a sofa).
- **A box that was never rendered has no world matrix.** A tap right after a room's first appearance missed everything because the room's `matrixWorld` is only computed at render, and the camera's inverse matrix went stale after a resize. Call `updateMatrixWorld(true)` on the room when it is shown and refresh the camera's matrices after `fit()`. The test that projects hotspots right after `go` found it.
- **A helper that returns its first argument invites a quiet bug.** `add(g, child).rotation.z = ...` rotated the parent group, which tilted whole windows and squashed the four friends flat; it looked "stylised" until the screenshot of a window on a side wall. `add` now returns the last child. When a builder helper is chained, return what the chain is about.
- **Z-fighting between a wall plane and the slab behind it.** The cut-away's wall slabs had inner faces at exactly the wall plane, and a jagged brown staircase shimmered up the side walls only in the render, never in a state test. Offset a slab 2 cm outward.
- **Emissive-mapped walls read in a dim room.** A wall plane with `emissive: white, emissiveMap: the same texture, emissiveIntensity: 0.2` keeps its pattern readable in lamp-lit rooms without adding lights, so the light count stays fixed (hemisphere, moon, two lamps and a pointer light) and no shader rebuilds between rooms.
- **A weak first random number picks the same choice every time.** The bot's LCG seeded with 1, 2, 3... returned about 0.236 for every seed, so "random" talk choices were all the first one and every run ended "warm". Hash the seed and discard a few outputs.
- **Small traps.** `Raycaster` ignores `visible`, so a hidden hotspot's box must be left out of the pick list rather than hidden. A mouse click leaves focus on the button, and then Space presses it again, so blur after a pointer click. A dialogue box that eats the tap which closed a menu must be checked in the frame loop, not the handler. `Math.random` in textures and sparkles is fine (the view isn't deterministic), but never in `js/sim`.

## Game 096 Homeward Hop: a 3D platformer whose levels are proved, not hoped (2026-10-24)

- **Write levels as scripts against a builder that checks the physics.** `L.ground(len, w)` lays a slab at a cursor, `L.gap(n)` leaves water, `L.corner(+1)` turns a quarter turn, and every new slab is judged against the previous one with `reach(mode, rise)`, which integrates the real jump (walk, jump, roll-jump, glide, spring hop, sponge, vent) with a safety factor. A hop the body cannot make, or one that needs a shell the world has not handed out yet, throws at build time. The same builder records a route (slab, via, shell needed) that the bot follows, so "the level loads" already means "the level is crossable" and a bot test only has to prove the rest (switches, barrels, bosses).
- **Quarter turns keep the collision cheap and the camera honest.** Heading is 0–3, so every slab stays an axis-aligned box and `forSolids` is a grid lookup. Corners are square pads; the camera yaw is eased toward the heading of the section the player stands in, and across a pad it is interpolated from where he is on it (`t = b/w + exit − 0.5`, smoothed). The sim owns that yaw and turns the stick through it, so the bot and a save round trip see the same frame as the player.
- **Camera-relative input belongs in the sim.** `wishDir(G, inp)` rotates the stick by `G.cam.yaw`. Keeping the yaw in G makes the fixed-step run deterministic and lets the bot ask "which way is up the screen" the same way.
- **The camera must not lose the player.** A sponge throws Pinch six metres up while a slow vertical follow lags behind; clamp the eased focus height to `[y − 2.4, y + 1.5]` so he is always on screen.
- **A hazard behind the camera is invisible.** A chase wave starting 24 m behind a camera that sits 9 m behind the player is never drawn. Film the chase from the front (add π to the camera yaw in a chase level) and the player runs toward the screen with the wave looming behind him; the stick keeps meaning "away from the camera", so it is Crash's run-at-the-screen. Look past him toward the camera, so the platforms ahead are visible.
- **Tall scenery near the path blocks the camera.** A palm leaning in from a six-metre slab's edge put a wall of fronds across the screen. Put tall things (palms, towers, lamp posts) only on broad slabs and never in a boss arena, small things at the edges of narrow ones, and the trees on little islets in the water at 5–15 m.
- **A deserialize must restore what the player stands on, not just numbers.** After a round trip the platform carry stopped because `p.ground` was a reference that came back null; store its kind and index (`gt`, `gi`) and look it up again. And `initWorld` resets `gatesOpen`, so a loaded game's gates shut: copy it across.
- **Presses and holds both need a latch.** The input layer reports a held button as held for at least one step even if the key came up inside the frame, so a tap on Power still raises the shield or starts a squash for one step. Edges (jump, spin, power, swap) wait until a step consumes them, as in the earlier games.
- **Bosses are a good place to teach the shells.** Each fight has one attack that only a particular shell answers (reflect a coconut, pound beside the golem and spin the crown, spin the gull when her dive sticks), and the bot has a tactic per boss, so the test proves the intended answer works and the others do not. A first version fell in under 15 s to a pound-then-spin loop; a short immunity after each hit (`shockCool`) fixed it.
- **Toon shading is cheap and reads at any size.** `MeshToonMaterial` with a four-step `DataTexture` ramp for everything, an ink outline made by pushing a copy of the geometry out along its normals and drawing it back-faced (smooth shapes only; boxes would split), and scenery merged into one vertex-coloured `BufferGeometry` per level (`Merger`). A whole level is 90–230 draw calls and 60–95 k triangles, shadows and sea included.
- **Shadow blobs beat shadow maps for depth.** A platformer needs to see where he will land. A flat dark disc under the player, every baddie and every shot, placed with the sim's own `groundBelow` and shrunk with height, does the job at any quality setting; the directional shadow map is a bonus that can be turned off.
- **A neutral model page finds what bloom and fog hide.** `dev/models.html` shows every character and prop on a flat floor. It found a boss's hat floating at 2.4× its height (a child of a scaled group positioned in already-scaled units) and a wing that reads as a line from one side.
- **Narrow phones need a second HUD row, not a squeeze.** Hearts, pearls, found-things and the pause button would not fit beside the back link at 390 px, so the pause button wrapped under the shell dock and a test tapped the wrong thing. Take the pause button out of the flex row, and below 560 px put the counters under the back link and the shell dock under that.
- **Small traps.** A toast raised by every checkpoint crate stacked three copies: a repeated message replaces its twin. Hold a dialogue's state in the UI and pause the sim with one flag (`ui.talking`) rather than a mode, so a boss's pre-fight talk plays over the arena. A pop animation that scales a badge by 1.5 covers its label: use 1.15. `100vh` and a phone with a notch: the safe-area insets go on the fixed controls, not just the sheets.

## Game 097 Hollow Gambit: a turn-based tactics game in the sim/view layout (2026-10-24)

- **A turn-based sim takes commands, not a stick.** `act(G, { t: 'move' | 'ability' | 'wait' | 'end' | 'start' | 'summon' | ... })` validates, resolves the whole action at once and pushes events (`move`, `battle` with every strike, `ability` with its effects, `death`, `levelup`, `phase`, `win`). The view queues the events and plays them one at a time; `step(G, { hold })` lets the enemy wait while the view animates. The bot, the UI and the tests all use the same `act()`, so the whole game (summon, party, chapter, every piece) is testable in Node.
- **For one frame the sim is ahead of the picture.** After a click the pieces have already moved in G, but the view only hears about it on the next frame, so `view.busy` is still false. A key pressed in that frame selected a piece, and the arriving animation then deselected it. Count undrained `G.events` as busy (`play.busy`), and have the tests wait for `events.length === 0 && !view.busy`.
- **One AI brain, two users.** `bestForUnit` scores every move, capture and ability one action ahead (expected damage from the same forecast the player sees, who is left where, how many pieces could take it there). The dead use it a unit at a time; the bot uses `bestForTeam`. Writing it once meant the balance bot tested the AI the player faces.
- **The bot found three stalemates.** (1) Both sides stood just outside each other's reach until the turn limit: the dead now weigh a threatened square at 0.4 and the bot's caution falls 8% a round. (2) Manhattan distance trapped pieces behind chasms: approach is scored from a BFS distance field that walks round walls and chasms. (3) A nightrider next to a king cannot take it, and every move looked "further away": score the captures a piece would have from each square it could move to.
- **Test the tables, not just the rules.** A data test checks every chapter's start squares (on the board, walkable, used once, a boss to slay) and that no two summonable pieces move alike. It caught a gargoyle spawned inside a chasm in the last chapter, which only the bot's per-action invariant ("no piece on a wall") noticed too.
- **A gacha is proved with numbers.** 30,000 simulated summons check the three rates, that a 5-star never takes more than 40 pulls and a 4-star-or-better more than 10, that duplicates stop at Bond 5 and then pay shards, and that a newcomer joins one level under the party average. "True hit" (the average of two dice) is checked the same way: 50% reads as 50%, 90% lands about 97%.
- **Fairy-chess rules are easier to get right as data.** Each piece's move is a list of `leap | slide | ride | hop | cannon` rules with a `m: 'move' | 'cap'` limit and a `phase` flag, and one `genMoves` handles all of them. The same list draws the 9×9 movement diagram on the roster, so the picture can never disagree with the rules. Each rule has a small-board test (a rook stops at the first enemy, a cannon needs exactly one screen, a hopper cannot jump two pieces).
- **A duel arena is the same scene, far away.** The two fighters are rebuilt at twice the size at x = 240 in the same scene, a second camera looks at them, and `render` picks the camera. The board never has to be hidden or rebuilt. The HUD panels cover the top of the screen, so the arena camera uses `setViewOffset` to push the frame down by their height; on a portrait phone the fighters stand closer and the camera backs off.
- **`Vector3.project` needs the camera's matrices.** Projecting for the floating damage numbers on the very first frame of a duel used a camera that had never rendered, and put the fighters in the wrong place. `project()` now updates the matrices itself.
- **Fit a board by projecting its corners.** An analytic distance was wrong at the near edge on a portrait phone (perspective makes it wider). The camera now backs off in 3% steps until the four corners, and the top of the tallest wall, all project inside the space the HUD leaves (`setPad`, with `setViewOffset` shifting the picture into it). The browser test checks the same corners.
- **A highlight needs a border.** A translucent blue square on a blue-black tile vanished. Each highlight is an additive plane with a bright 3 px border and a soft fill, tinted per kind (move blue, capture red, ability green, target gold, danger dim red).
- **Screens that are see-through hide the ones under them.** The sanctum and the chapter list sit beside the board on a wide screen with no background, so stacking them showed both. `openScreen` gives each screen the z-index of its place in the stack and sets `visibility: hidden` on every one it covers.
- **Lay a short landscape screen out differently, not smaller.** At 390 px high the menus went two columns, the chapter list and its details went side by side with March under the details, the dock became a column at the left, and the board fitted into what was left. The browser test lets a scrolling sheet keep controls below the fold but not off to the side.
- **Small traps.** A title tagline and the summon tags shared a `.tag` class, so one grew a border. A checkbox is 26 px but its whole row is the tap target, so the 44 px check reads the row. `page.keyboard.press` after a screenshot is fine; the lost press was the input race above.

## Game 098 Wyrmbond: Advance Wars battles plus an idle hatchery in the sim/view layout (2026-10-25)

- **Real time is a command, not a clock.** Eggs hatch and rings train in real time, but the sim never reads `Date.now()`. Every second, and on load and on `visibilitychange`, `main.js` works out the seconds since `G.meta.wall` and sends `act(G, { t: 'idle', sec, wall })`; the sim caps time away at 8 hours. One path covers play, a hidden tab and a week away, the purity test stays strict, and the bot and the tests simply send `idle` with whatever seconds they like.
- **A battle can push to the game's event list without saving it twice.** Battle code pushes to `B.events`, which is the game's own `G.events` array attached with `Object.defineProperty(..., { enumerable: false })`. `JSON.stringify` skips it, and `deserialize` re-attaches it. A test checks `copy.battle.events === copy.events` after a round trip.
- **The bot found the economy, not the tactics.** The first full campaign reached level 40 by chapter 10: fish gave 220 XP, the bot bought four a visit, and every level cost a flat 100. XP to the next level now rises 10% a level and food gives far less. Flat-cost food is a level printer once levels are cheap; price XP against the level curve.
- **"Spare the prisoners" made stalemates.** The bot won't knock out a collared dragon it could free, so a Wild Hunt with only strays left never ended. Strays are now prisoners, not soldiers: a rout ignores them. And the dragon chapter 8 asks you to free can't be knocked below 1 HP by your side, or any later, stronger flock kills it with the first blow.
- **The lord fell behind the army.** Kestrel only levelled from Kestrel's own actions, and by Act III was ten levels under the flock and dying to every hound. The tamer now levels with the flock (never more than one under the party's average). If losing a unit loses the battle, check its level against the party's in the bot's table.
- **Scenes must queue.** Chapter 12's turn-1 line arrived while the opening scene was still on screen, and `talk()` cancelled the scene in progress. `talk()` now chains onto a promise; Skip clears everything queued in the same tick.
- **Far-away sub-scenes need the sky to follow.** The duel arena and the roost diorama live 600 units from the board in the same scene; the 180-unit sky sphere and the sea stayed at the origin, so both rendered on black. `_follow(camera)` moves the sky, sea and clouds to whichever camera renders.
- **Inverted-hull ink on `MeshBasicMaterial`:** `objectNormal` only exists there with an env map or skinning. Push `transformed += normal * w` in `onBeforeCompile`. And `MeshToonMaterial` has no `flatShading`: passing it logs a warning per material, hundreds a frame.
- **Painted roads need two passes and orthogonal maps.** Stroking each road tile's verge and centre in turn drew the next tile's dark verge over the last one's centre: a chain of outlined pills. Draw every verge, then every centre. Then a script found the real problem: half the hand-written maps stepped roads diagonally, which can't join on a grid; it patched them through an orthogonal land tile.
- **Thumbnails from the main renderer.** Stable cards show 3D dragons rendered once into a `WebGLRenderTarget` (texture `colorSpace = SRGBColorSpace`, or the colours come out dark), read back with `readRenderTargetPixels`, flipped into a 2D canvas and cached as a data URL by species, hue and stage. No second WebGL context.
- **Portrait phones: open zoomed on the lord.** A 14×10 board fitted to a 390 px phone makes 26 px tiles, too small to tap. Battles on a portrait phone open at 1.6× on Kestrel, the camera eases to each move, and 🔍 toggles the overview; a drag pans and never acts. In landscape the HUD column has to start below the top bar, or End Turn ends up off the top of the screen (the phone test caught it).
- **A name clash:** `Audio` had a `step()` sound and a `this.step` beat counter. The constructor's `this.step = 0` shadowed the method.
- **A preview picture needs a scene, not a poke.** `dev/screenshots.mjs` clicks and presses keys to get past a title, but a game with a menu and a story before its first battle just photographs the title. `game-098/dev/preview.mjs` sets the moment up through the debug hooks (a grown flock, a sturdy target so the counter happens too), slows the view to a quarter speed and takes a frame every 0.4 s; pick one and copy it to `garden/img/games/`. Shooting it showed the breath was a few tiny sparks at 2.3× scale: it is now a flame cone with additive blending, which reads even at a few frames a second. During fights the HUD is hidden with `display: none`, not `visibility: hidden`: the enemy face and meter set `visibility: visible` on themselves, and so stayed on screen.
- **Stubbed fonts hide overflowing titles.** The harnesses answer Google Fonts with an empty stylesheet so they run offline, and the fallback for Cinzel Decorative is far narrower: the logo was 446 px in a 372 px sheet in a real browser while every test passed. The title now has a smaller size range, `white-space: nowrap`, and `fitText()` shrinks it once `document.fonts.ready` resolves (and on resize, and whenever the title opens). The browser test checks it fits, and `FONTS=1` runs the harness with the real fonts.

## Game 099 Fablecart: a block language, interpreted, with a live editor (2026-10-25)

- **Make the catalogue the single source of truth.** One table (`blocks.js`) of events, actions and conditions with typed parameters and label tokens drives the interpreter, the editor palette and controls, and the import sanitiser. The sanitiser rebuilds a cart from untrusted JSON key by key from that table, so a share code is data, never code. A test makes a fresh block of every type and checks it survives the sanitiser unchanged.
- **Plain objects keyed by player text are a trap.** `G.defs['constructor']` is a function. Tables keyed by sticker ids use `Object.create(null)`, ids are refused if `id in Object.prototype`, and a hostile-import test checks `{}.polluted` and the surviving keys.
- **A rules engine with no waits is fully serialisable.** Movement blocks set a motion that lasts a few tenths of a second (so `always` renews it and `every 3 s` can use it too), `touch` is edge-triggered with a refire timer, and everything else is instant. No block pauses, so there is no stack to save: a running world is plain JSON and the save round trip is a test.
- **Queue what could recurse.** `hurt` and `die` rules run from a queue after the damage, not inside it, with the dying handled in passes. A per-sticker budget per step and a live-sticker cap stop a sticker that makes stickers that make stickers.
- **Add the sticker's own id to its tags.** "Touch dragon" and "how many goblin" then work with nothing declared, which makes blocks read like sentences.
- **Doors carry the hero; the arrival edge decides where.** Reusing the next scene's own hero spot put you back at the start when you went *back*. Place by the entry edge, on the nearest spot clear of solids, doors and fire. A heart on that spot healed the hero for free; a test found it.
- **A bot's skill must change the outcome.** Lowering its aim did nothing because the first draft was a walkover; widening its reaction lag (recompute its plan every N steps) made 1.0 / 0.5 / 0.2 win about 90 / 50 / 8 percent.
- **Drag and drop on touch: pointer events, a threshold, and tap as the primary path.** Native HTML5 drag doesn't fire on touch. A chip starts a drag after 8 px and otherwise is a tap that adds to the lit rule; the strip has `touch-action: pan-x` so a sideways swipe scrolls it, and a block's grip has `touch-action: none`. Find the drop slot with `elementFromPoint` while the ghost has `pointer-events: none`.
- **Pixel art on a 2D canvas:** draw into a small buffer, scale by a whole number when ≥ 3× (fractional otherwise), and draw text and bubbles after the scale at full resolution so they stay sharp. A one-pixel white die-cut border baked once per sticker makes everything read as a sticker on any background.
- **Harness traps.** After a raw CDP `touchEnd`, Chromium swallows the click of the next tap (spend one on an empty bar). The Press scrolls smoothly to a new block, so measuring a control and tapping it a frame later hits whatever scrolled under the finger; wait first. A `sid: 'x'` substring match found the wrong art block in a scripted fix: when editing data in bulk, match on the whole key and look at the gallery after.

## Game 100 Glitterball Groove: a real-time match-3 whose sim animates itself, and a whole UI inside a CRT (2026-10-26)

- **A fast match-3 wants the sim to own the animation, not a script.** Curio Cove (088) resolves a move completely and instantly and plays the event list back; that is right for a cosy puzzle but wrong when the player may swap while tokens are still falling. Here a token sits in one cell and carries a visual offset (`ox`, `oy`, in cells) that shrinks to zero: a swap sets the offsets and a timer, a fall takes a cell at a time and keeps its speed across cells (`oy -= 1` as it moves down, so nothing jumps), a clear lingers for `clearAt`. Only *settled* tokens (idle, at rest) match or swap, so the view is a pure reader and a test can step the real game at 120 Hz.
- **Hold a swap that came too early.** A swap on tokens that are still busy goes into a one-slot queue with a 0.4 s lifetime and runs on the first step where both are settled. Without it every cascade eats the player's taps.
- **A bot that plays the real sim finds the economy bugs.** The first run never lost: specials, levels and a "+1 s every fourth combo" each added time, and a bot that made a special every ~8 swaps earned a second per second. The fixes were data (smaller bonuses, bonuses that shrink 10% per level, the every-fourth-combo bonus removed, a 1.6 s combo window, a level line of 10,000 points, Fever at 1.1% per token) and the test now asserts that a good Dance-Off ends in one to four minutes.
- **A shape detector, not a run detector, decides what a match makes.** Join runs that share a cell (union-find) and classify the shape: 5+ in a line, else a horizontal and a vertical run together (L, T, +), else 4. Put the new special where the player swapped, else the middle of the longest run, never on a token that is already special.
- **Draw the whole UI into one small canvas and send it through the tube.** The HUD, menus and board then share the CRT's curvature, scanlines and glow. The pieces that make it work: the canvas is a whole number of CSS px per UI px (≥ 2, so text is chunky on a phone and crisp on a monitor); the scanline count is the canvas height, so lines lock to UI pixel rows, and fade out when a row is under ~2 px (moiré); a control is a rectangle registered while drawing and padded to ≥ 44 CSS px; text sizes come from the pixel scale (`menuScale`, `titleMax`), not constants.
- **A bend needs an inverse.** Every pointer goes through the same barrel function the shader uses (`crtBend`) before it picks a board cell or a menu rectangle; a browser test drags and clicks real mouse events and fails if they disagree. Scale the curvature by aspect: the same bend pulled a tall phone's edges in too far.
- **Frame the board with `setViewOffset`.** The board's rectangle comes from the UI layout (centre and size in CSS px); distance gives the size, the view offset puts the centre in that rectangle without changing the perspective, and the sky and mirrorball are placed by unprojecting screen positions at a depth.
- **A sky sphere has to fit inside `camera.far`.** A radius-120 sphere and a far plane of 107 made the whole wall vanish: the screen was just the dark clear colour with beams in front of it. Scale it to `0.85 × far` every frame.
- **Cut tokens off at the board's edge with a clipping plane,** not by scaling: `renderer.localClippingEnabled`, one plane rebuilt each frame from the board root's matrix (normal down, through the top edge), on every token material. New tokens then slide in from above the frame.
- **A translucent board needs bars, not slabs, to show what is behind it.** Each tile is four thin glowing edge bars plus a 74%-opaque dark cover with `depthWrite: false`; the opaque tiles hid the mirrorball completely.
- **Look at screenshots in every size.** The functional checks passed while the portrait HUD floated on a busy background (give the HUD bands a scrim), the mirrorball dwarfed a narrow screen (scale it by aspect), the keypad's last row ran off the right edge (DEL and OK get their own row), and a landscape phone's menus ran off the bottom (lay rows in two columns when they won't fit).
- **WASD are letters on a text-entry screen.** The input layer aliases W, A, S and D to the arrows for menus; the initials screen reads the raw key code first, or typing an A moved the cursor.
- **UI timers run on capped frame time.** Under SwiftShader a boot, a countdown or a game-over delay takes ten times as long in real time; tests wait on `ui.t`, not on milliseconds.
- **Calm mode has to calm the right things.** Beat flashes on the sky, the bulb chase, the mirrorball's twinkling glints and polished tiles, the rainbow hue speed and the CRT's flicker, roll and glitch all follow one setting (which defaults from `prefers-reduced-motion`); a sampler reads frames back and the flicker script asserts under 1% of points swing by a quarter with it on.
- **Make the band follow a clock the view can read.** A look-ahead sequencer (a 25 ms timer scheduling 16ths 120 ms ahead) plus `beat()` (position and a `kick` that decays after each beat) lets the floor, tiles, ball and tokens pulse exactly on the kick; an `AnalyserNode` on the master bus lets a browser test assert the mix is audible and doesn't clip.
- **Pause when slow, not just when hidden.** On real hardware the game measures frame time during play and steps High → Medium → Low after two bad four-second windows; the harness turns this off.

## Game 101 PixelCrypt: an EGA first-person crawler, a bot that finds sim bugs, and a lost tap (2026-10-26)

- **EGA in three.js is a palette pass, not a texture trick.** Render the scene to a 320×200 `WebGLRenderTarget` (Nearest filters), then draw it through a full-screen shader that adds a 4×4 Bayer offset (`bayer − 0.47`, scaled 0.22) and snaps to the nearest of 16 constants. Colours that are already palette colours survive the dither (the spread is smaller than half the distance between palette entries), so sprites stay crisp and only gradients (fog, torch falloff) break into checkerboards. Set `THREE.ColorManagement.enabled = false` and leave textures in `NoColorSpace` so the values reach the shader raw.
- **Antialiased text breaks a palette.** Text drawn into a canvas texture (shop signs) is rendered into a scratch canvas and every pixel with alpha above ~0.47 is copied as a solid palette colour. Sprites get a one-pixel black outline from a post-pass over their alpha channel, which is what makes shapes read at 48×48.
- **Tile atlases from code:** brick courses, speckle and mortar from `hash3(x, y, seed)`, ten themes from three palette indices each (base, mortar, highlight). Keep highlights to the top row of each brick: speckled highlights turned into noise once dithered.
- **A bot finds the invariants you forgot.** The first bot run broke "HP ≤ max HP": swapping gear or a curse lowers the maximum, and nothing clamped the pool. The fix is central (`act()` clamps every member after every command), not at each call site. The same bot showed zero wipes at level 42 on floor 18: balance was fixed by making the monster level lean on the party (`depth + max(−4, avg − depth) × 0.55`) and raising attack, not by capping the player.
- **Prove generated secrets can't strand the player.** A secret door is only placed if BFS (ignoring secrets) still reaches the stairs and the sealed pocket is 2–40 cells; the test then checks 440 floors for reachability with and without secrets and that every "secret" chest is unreachable without one.
- **Idle income is the sim taking seconds as an argument.** `tickIdle(G, seconds)` turns real time into days at a fixed rate and the loader passes the time since `savedAt` (capped at 12 days), so the sim stays pure and offline earnings are testable by editing a timestamp in localStorage.
- **Don't replace the DOM under a finger.** A DOM panel rebuilt on every refresh lost a tap that landed between pointer-down and click (the buttons were new elements). The command panel now builds a signature of what it would show and keeps its buttons when it hasn't changed; tests also wait for the playback queue to settle before tapping.
- **Playback queue with held HUD values.** The sim resolves a round at once; the UI plays its events with delays and shows the pre-round HP until each hit arrives (`over[i]`), and input stays blocked until the queue drains. Treat a non-empty queue as busy.
- **A tap helper must refuse hidden elements.** A random encounter hid the touch pad, the test tapped a zero-size rect at (0, 0) and hit the `← Games` link, which navigated away: the flake looked like a game crash. Tests now refuse zero-size targets and turn random encounters off (`G.danger = -1e9`) while they walk.
- **Unwrapped yaw for a turning camera.** Keep the target yaw as a running angle and add the shortest quarter-turn (`((d − last + 6) % 4) − 2`) so a turn from West to North doesn't spin the long way; call the move "busy" until 45% of the tween has played so buffered key presses feel immediate but never skip a step.

## Game 101 v1.1 PixelCrypt: a battle room, effects that live on items, and a story made of existing objectives (2026-10-27)

- **Stage fights in a second scene, not in the corridor.** A closed hall built from the same atlas and material as the floor (so it matches its stone) sits in its own `Scene` with its own camera; entering it is a fade out, a swap and a fade in, and leaving it is the reverse, so the dungeon camera, its pose and the party's facing are never touched. Put the line-up of billboard enemies under whichever camera is active (`camera.add(group)` swaps parents) and project enemy tags through that camera.
- **A tap is aimed at what was on screen when the finger came down.** When a step triggers a fight the pad vanishes and a menu takes its place under the next tap. A transparent full-screen `div` that swallows pointer events for ~0.9 s at the start and ~0.7 s at the end of a fight fixes it; tests that tap right after must wait the shield out (and one test should assert that an early tap is ignored).
- **Item effects as data keys.** Artifacts carry `fx: { lifesteal, vorpal, thorns, regen, ... }`; `calc()` sums them across equipped items into `s.fx`, and each effect is one small hook in the battle (after a hit, when hurt, end of round, at victory) or the walk (every 5 steps). Booleans (`first`, `revive`) stay booleans. Once-per-battle state lives on the member's `cb` object that dies with the battle.
- **Gold-paying achievements change every exact-gold assertion.** Tests that compared gold to the cent broke when an unrelated milestone paid 150. Assert on the thing under test (a level, a counter), not the purse.
- **A saga needs no new systems.** Chapters are objectives (reach floor N, a guardian beaten, N tablets read) checked against counters the game already keeps, so it can be ignored, begun late, or finished out of order with no special cases; the only new world object is a tablet injected into floors on entry, like the quest relic.
- **Variety from knobs, not new generators.** Four floor layouts are the same maze generator with different room counts and sizes, door odds and loop odds; caverns are mazes with 30% of walls knocked out and no doors, halls are a few big rooms, warrens have none. The reachability proofs and tests stay valid for all of them.

## Game 102 STARSLING: a physics game in the sim/view layout (2026-10-27)

- **Write the solver yourself and keep it pure.** Box2D-lite's scheme (separating axis, incident-edge clipping, accumulated impulses) is about 300 lines in `js/sim/physics.js`, so a bot can play whole sectors in Node. Put the warm-start cache in the game state, or the save round trip stops being exact.
- **Start every piece asleep, and test the harder case.** A built stack never sags, but the test that matters forces everything awake and checks it still stands, because the game wakes bodies in the middle of a collapse. A sleeper counts as static for the step; wake it when a moving body touches it, when a neighbour is removed, and when an explosion reaches it.
- **Damage from reduced mass alone is wrong for light targets.** A heavy rock barely slows when it hits a glass pane, so `speed × reducedMass` says the pane is untouched. Use the mean of the reduced mass and the other body's mass, and let a static partner count as the body itself.
- **Settling jitter looks like impacts.** A three-floor stack woken from rest reaches about 1.5 u/s of approach speed between layers. Put the impact floor above it (2 u/s) or glass floors break under their own load.
- **A test world needs something left to win.** Strip a sector down to its islands and it counts as cleared the moment it starts; keep a decoy robot far from the action.
- **Narrow screens: pan, don't fit.** Fitting a 50-unit field into a 390 px portrait phone makes everything 8 px tall. Show a 34-unit window and pan it (home on the sling, then the lead asteroid, then the target), keeping room left of the sling for the pull.
- **A pull-to-aim game takes the drag from anywhere.** Aim is sling minus pointer in world units through the view's `screenToWorld`; a press that did not move is a tap, and a tap in flight is the special. The browser test puts a real finger where `worldToScreen` says the sling is.
- **Stacked sheets ghost.** A sheet opened over the title shows the title's panel through its own translucent one. Hide the panels of every screen beneath the top one (`.screen.under .sheet`).

## Game 103 Crown & Crumpet: an isometric tactics game on plain Canvas 2D (2026-10-27)

- **Play events back through a queue, with the view keeping its own picture.** The sim has already changed when `act()` returns, so the view holds `vis[id] = { x, y, hp, st, alive, ... }` and updates it only as each event plays (`move`, `skill`, `hit`, `heal`, `status`, `faint`, `talk`, `end`). Hp bars, positions and status pips then match the animation. A frame's time budget is spent across events in a loop (`left -= need`), so a fast-forward finishes many short events in one frame. `view.busy` and undrained `G.events` both gate input and the AI's next command (*game-097*, again).
- **Dialogue and cutscenes are just blocking events.** `talk` pushes a `{ type: 'talk', lines }` event; the view calls `onTalk(lines, done)` and waits (`c.wait`) until the UI's `done()`. The boss's mid-fight lines and surrender are in the sim's event stream, so a saved game and a test see them too.
- **One AI brain for enemy and bot, and make it stateless.** `aiCommand(G, u)` enumerates every standable tile and every skill target, scores damage/heal/buff plus a small position term, and returns the *next command* from the board and the turn flags alone (move first, then act). A game saved halfway through an enemy turn resumes exactly. A `skill` knob on the bot (skip 40% of turns) gives a "sloppy player" row in the balance table.
- **The bot found content bugs the data test then guarded.** A foe placed on a table tile (blocked terrain), a chapter that was unwinnable with the roster it actually has (five foes against two students), and chapters that were walks. The data test now checks every start, foe and guest is on its own walkable square and connected to the rest.
- **Isometric picking: units first, then tiles front to back.** A character's body overlaps the tiles behind it, so test sprite rectangles (nearest first), then each tile's top diamond at its own height from the back row forward reversed. The browser test asserts that every open tile centre picks that tile.
- **Select-then-confirm for touch, hover-then-click for mouse.** The first tap sets a cursor and previews the move or the damage; a second tap on the same tile does it, or a Go! button. A mouse has already hovered the tile, so one click confirms. Arrow keys pick the tile whose *screen* position best matches the key (score = distance × (2 − cosine)), because grid axes are diagonals on an isometric board.
- **Command buttons keep focus.** After tapping Wait the button stays focused and swallows Space and Enter for the rest of the battle. Blur it after every command click.
- **A landscape phone wants the commands in a column.** At 390 px high a bottom bar leaves a board 190 px tall. At `max-height: 460px` the card and commands go in a right-hand column, and the view's insets follow the column's width.
- **Fit the board by its own bounds.** `fit()` projects every tile (plus wall lift and sprite headroom) and scales to the space the HUD leaves, capped at 1.7×; the insets come from the DOM each frame (the bottom bar's height, the strip's height) so it works on desktop, portrait and landscape.
- **A tiny sticker look from ellipses and one outline colour.** Every character is a skin ellipse, a body trapezoid, a hair shape and one accessory, outlined in a translucent plum. Big eyes with two white highlights, a blush and a small smile carry the cuteness; per-character parts are functions in a table. A dev gallery page renders all of them and busts, and caught cropped hats before any map did.
- **Small traps.** Hit flash is `ctx.filter = 'brightness(...)'` around one `drawActor`. Seeded noise for the audio's percussion keeps `Math.random` out of everything but the view's petals. A screenshot right after a sheet opens catches its pop-in animation half-faded; wait before shooting. Dark themes need the HUD's text colour flipped (`body.dark`).


## Game 104 Hemlock Hollow: a parser-driven text adventure in the sim/view layout (2026-10-27)

- **A text game is still a pure sim.** `act(G, line)` is the whole input; the sim emits `say` events and the shell prints them. One tiny rule table (`rule(verbs, a, b, run)`, ids not names) holds every puzzle, so a walkthrough bot plays the real game in Node and the test can prove it winnable with a perfect score.
- **Give the bot the manners of a careful player.** The walkthrough hides on a patrol warning and waits out a patrol before walking into one. Without that it dies of dread; with it, dread never passes 12. Write the careless-player run too, and print what it costs.
- **One-bit art from anti-aliased canvas.** Draw with ordinary paths and 4×4 Bayer dither patterns, then threshold every pixel to black or near-white with `getImageData`. The edges stay crisp, scaling with `image-rendering: pixelated` keeps them so, and the browser test can assert there is no grey pixel. Draw the transient things (the dissolve, the dread vignette) before the threshold, the pale eyes after it.
- **Discovery by experiment needs the hint to say how.** A recipe the player has not learned cannot be brewed by name; the hints and the NPC lines must name the herbs ("brew valerian and elderflower"), or the first walkthrough dies on "you don't know that recipe".
- **A death should be funny and fair.** Every lethal option is telegraphed in the prose (a heron standing on nothing, "never taste what is black or purple-spotted") and each has its own test; the checkpoint stack skips a save made at 70+ dread so Restore never returns you into a doomed state, and a second Restore into the same checkpoint goes back a step.
- **Chips beat the on-screen keyboard.** On a phone the tap shortcuts (exits, a verb row, the things in the room) compose "use salve on bryony" without the keyboard; on desktop they are folded away behind a button so the transcript keeps its height. Don't focus the input on coarse pointers or the keyboard covers the page.
- **Never `100vh` for a column of text.** The page is one flex column exactly as tall as `visualViewport.height` (set as a CSS variable in px); the log is the flexible child and scrolls, so the input is never under the keyboard or the browser chrome.
- **A typewriter must be skippable.** Space, a tap on the transcript or the next command flushes it; `&fast=1` and reduced motion print instantly. Tests run instant.
- **Prose trips a purity grep.** The word "window." in a room description matched `window\.` in the sim's purity check; grep for `window\.[a-z]`.

## Game 105 Solder & Rain: a bench sim with a generator, a planner and a bot that proves every job (2026-10-28)

- **A planner serves two masters.** `nextGoal(G)` reads the sim and returns one atomic, physically possible step (unscrew this, unplug that, lift this, fetch that spare). The Hint button prints its text; the bot executes it through the same `act` commands a player uses. One function, two features, and a hint that can never ask for the impossible (a simtest checks it).
- **Prove procedural content, don't trust it.** The generator retries until `validate` passes (repair every fault in a copy, run the device's own test, check overlaps, spares and ports), then simtest has the bot repair 216 generated devices. It found real bugs in minutes: a planner that re-plugged a cable it had just pulled to reach something, and tools dispatched in the wrong order.
- **A part is free when nothing fastens, plugs into or covers it.** Layers plus overlapping footprints give a whole disassembly puzzle from one rule (`blockers()`), and the same rule decides what can be dropped back. Carrying a board carries the parts mounted on it.
- **Give the sim the point on the surface, not the point on the floor.** The pointer is a ray. The bench-plane intersection is several units from a screw head that stands on a cover plate, so a "tool lifts off if you wander" check fired immediately for a real mouse and never for the bot. The view sends the surface point under the cursor (`px`, `pz`) as well; the browsertest uses a real mouse.
- **Holding a button must be able to let go.** Sliding across a panel brushed past another screw, started it, and the stale "use" blocked chaining to the next. When the tool leaves a head the use ends and chaining resumes.
- **Frame the scene in the space the HUD leaves.** Measure the top and bottom bars from the DOM and use `camera.setViewOffset` plus a fit that uses the remaining height; otherwise the screws nearest the camera sit under the toolbar and a real mouse cannot reach them.
- **Tap-to-carry beats hold-to-drag on a phone.** A quick small press picks a part up and sticks it to the cursor; the next press puts it down. Dragging still works. Two fingers are always a camera gesture and cancel a press.
- **Merge per material.** Each part is a handful of primitives merged by material into one mesh each (a tiny non-indexed merge in `kit.js`), so a 20-part device with fasteners and cables is a few hundred draw calls, not thousands.
- **Cables rebuilt in place.** A tube along a CatmullRom curve with parallel-transport-ish frames, positions and normals rewritten into the same buffers only when an end moves; a severed cable collapses two rings to nothing for the gap.
- **A neon env map from a tiny scene** (`PMREMGenerator.fromScene` of a gradient sphere and four emissive strips) makes every bit of metal on the bench read as lit by the street.
- **Don't `pkill -f` a name your own shell command contains.** It killed the command that ran it.

## Game 106 INTRUDER ALERT '84: a bullet-heaven survivor in the sim/view layout, tuned by a bot (2026-10-28)

- **A bullet-heaven survivor fits the sim/view layout as-is.** Auto-aim, spawning, chips and levels are all sim rules; the only new shape is the level-up: `step()` returns early while `G.choice` is set, and a pure `choose(G, i)` applies the card. `main.js` opens the card screen when it sees a pending choice, the bot answers it with `botChoose(G)`, and a save made mid-choice reloads onto the same three cards (simtest checks it). Several levels at once queue as `G.pending` and come one set of cards at a time.
- **Let the bot find which threat is broken.** The first table said no robot ever touched the bot and the Grinner killed every run at 1:40 — an unkillable chaser faster than a player can escape in a walled room is a wall, not a threat. Giving it a recoil after each bite and letting lasers knock it back turned it into a fight that firepower wins. The next table said bolts did most of the damage. Count damage by cause in the probe (`hurt` events carry `cause`), not just survival time.
- **Berzerk's maze is one wall per post, and still needs proving.** 3 rooms in 200 sealed a door off. The generator now flood-fills a half-unit grid with a player-sized body and rerolls a room that can't reach all four doors; simtest checks 200 seeds with a finer grid.
- **Bloom inside the pixel buffer.** Shrinking the 512×288 buffer to half and quarter size with smoothing and adding them back with `lighter` *inside the buffer* costs almost nothing and the glow is upscaled with the pixels, which suits a 16-bit look.
- **Measure frame rate after a warm-up.** Under SwiftShader the first two seconds after a scene change run at 10–13 fps whatever is drawn. Turning effects off one at a time in that window blamed bloom for a 4× slowdown that wasn't there; measuring three times in a row showed 13, 61, 60.
- **Cap effects by count, not just by life.** A fast-forward drained minutes of kills at once and made 3,000 expanding rings; the page ran at 1.5 fps and a Playwright screenshot timed out. The same thing happens in real play when a sector purge wrecks 150 robots on one step. Rings are capped at 64, particles at 900, and the view only draws the last 400 events of a batch.
- **A crowded floor merges drops.** Past 120 chips, a new chip adds its value to the nearest one within 2.5 units, so a long run never draws or iterates hundreds of chips.
- **A portrait camera instead of a postage stamp.** A 16:9 room letterboxed on a 390×844 phone is 219 px tall. In portrait the view draws the room's full height but only 14 units of its width, panned after the player (`drawImage` with a source rect from the buffer), sits it at the top so the thumbs have the space below, and puts arrows on the edges for robots off camera. Nothing in the sim knows.
- **The key that closes a menu is flushed on the first frame back** (game-078's rule). A test that presses Space on Resume and then Space to dash straight away loses the second press in that same flush; the test waits for the sim clock to move first. Likewise a level-up pick swallows keys for 250 ms on purpose, so the test waits before pressing Escape.
- **Sprites with a weapon on one side flip the other way.** The gunner's arm cannon is drawn pointing left, so the "face the player" flip had to be inverted for it; the sprite gallery (`dev/gallery.html`, neutral grey, mirrored and hit-flash versions) is where that showed.
- **Speech synthesis as a sound effect.** `speechSynthesis` with `pitch: 0.1` makes a passable 1980 robot voice with no files; guard every call, cancel before speaking, follow the effects volume and give it its own off switch.

## Game 107 Kaiju Roll: rolling growth growth, floor-stack buildings and a camera that hides a ball (2026-10-29)

- **Grow by volume, not radius.** Every swallowed thing adds a volume and the radius is its cube root, so the first people barely register and a bus or a slab of rubble is a visible step, and later growth slows by itself. One number then drives damage (`r²`), the camera distance, the swallow threshold (`size <= 0.9 r`) and the crush rule: a building whose height is under `0.9 r` is rolled over and ground down instead of bounced off, which is what turns a pest into a steamroller. The streets widen a little every city so the start-size ball still fits.
- **A ball that never stops is a constant-speed ball.** A minimum speed (it eases back up to 3.8 u/s along its last heading) plus steering as acceleration gives curved paths and ricochets with no paddle. The bot still plays it: aim at the near face of the nearest building, pounce when two are in the shockwave.
- **A building is a stack of floors.** The wall geometry is built floor by floor (24 indices each) and a floor falling is `setDrawRange(0, floors * 24)`; the roof is a separate mesh whose height eases down to the new top, so nothing is ever rebuilt and a hundred buildings cost two draw calls each. Lean is a small sine offset per ring, applied to the roof too so it still sits on the wall.
- **A paint mask keeps instance colours off the windows.** Instanced cars, trees and people tint through `instanceColor`, which also multiplies the wheels and windows. A per-vertex `aPaint` attribute and a one-line `onBeforeCompile` replacement of the colour (`mix(color, color * instanceColor, aPaint)`) in the `color_vertex` chunk tints only the body. The same geometry baked with its tint serves the things stuck on the ball.
- **Stuff that sticks to a ball is part of the sim.** `ball.stuck` holds `[kind, dir, size, colour]` rows drawn from the sim's RNG and a counter `sn` of everything ever pushed, so the view can add the new rows and drop the oldest without rebuilding 70 meshes per swallow, and a save restores the same coat.
- **Thin ground layers z-fight.** Road, sidewalk and lot slabs 0.02 apart under a camera with `near = 1` showed the island's tan plate through the roads in diagonal bands, but only in one harness's screenshots (SwiftShader's depth buffer is coarser than a real GPU's). `near = 3`, 0.04 or more between layers and no dashes across junctions fixed it. Look at screenshots from more than one harness before trusting a pretty one.
- **Find a ball hidden behind a skyscraper.** A second sphere with `depthFunc: GreaterDepth` draws only where something is in front of the ball, and a ground ring (gold when the pounce is ready) finds it in the dust cloud of its own collapse. Dust is capped at about 0.55 alpha for the same reason.
- **Aggregate score popups.** A rampage awards dozens of small scores a second; the view sums them and shows one number above the monster every third of a second, and only announces combo tiers up to 60 so a chain of 200 does not shout.
- **Prove the city before drawing it.** simtest builds 40 cities and checks that every building is on the plate and inside a block, nothing overlaps, and a flood fill of the free ground for a ball of the starting radius reaches every building. Test setups can fool you the other way: placing the ball "in the plaza" at fixed coordinates dropped it inside a building, so a power-up was never touched. Start from `layout.start`.
- **The bot found the army had no teeth.** A perfect bot cleared the first table in 30 s and lost no health. Building strength ×2.8, a shorter first-tank timer, more tanks and helicopters and a bigger shell put a perfect bot at 45–115 s a city and a sloppy one (skill 0.3) in real trouble on the last three; the army is chosen per city in `LEVELS[i].mil` so the table is one line to read.
- **A fast-forward hook must stop where the UI starts.** `ff()` runs the bot until the city is flattened and then returns, so the star sheet opens from the normal event path and the browser test can click a gift, not just assert a phase.
- **Cel shading in three.js is a ramp and an ink pass.** `MeshToonMaterial` with a 4-texel `NearestFilter` gradient map gives the bands (the kit's paint-mask patch still works, it hooks the same `color_vertex` chunk). Outlines come from the depth buffer, not a second hull: 1/z is an affine function of the depth value, so a flat face has a zero Laplacian in it and only silhouettes and creases light up (`|Σ neighbours − 4·centre| / centre` between 0.004 and 0.02 reads well). One pass works for instanced, merged and growing meshes alike.
- **Draw the see-through things after the ink.** Solid things (layer 0) go into a multisampled render target with a depth texture; a full-screen quad inks them onto the screen and writes `gl_FragDepth` (with `depthFunc: AlwaysDepth`, since depth writes need the test enabled); dust, shadows, rings and bubbles (layer 1, with `scene.background` removed for that pass) are then drawn onto the screen and depth-tested against it. Otherwise the outlines of buildings show through the dust. The quad's `#include <colorspace_fragment>` does the linear-to-sRGB step the render target skipped.
- **A character choice is a table of multipliers and a model.** `CHARS` holds health, steering, top speed, pounce cooldown, damage and power-up time; the sim reads them in the same five places a perk does, so perks and monsters stack and the old tests still describe the game. The save stores the id (an old save without one loads as the first monster), and simtest asserts each multiplier's direction on identical set-ups rather than absolute numbers, then has the perfect bot win as every monster.
- **Portraits from the real models, off screen.** The choose screen's pictures are the game's own geometry rendered once into a small `WebGLRenderTarget` (sRGB texture, transparent clear) and read back with `readRenderTargetPixels`; GL rows start at the bottom, so flip them when writing the `ImageData`. A page with one WebGL canvas needs no second context, and the cards can never drift from the models.
- **Commentary is a rationed script over the event stream.** An `Announcer` turns sim events into lines and decides whether each may be said: a cooldown per kind of remark, a gap per voice, a priority, and a "first of its kind" flag for the first floor to fall or the first bus eaten. Without the rationing a bot-played city produced one line a second. The announcer is pure (it calls an injected `say`), so simtest feeds it events and a whole bot city and asserts who spoke, what was said and how often.
- **Browser speech is a queue you manage yourself.** `speechSynthesis` plays utterances in order, so urgent lines need `cancel()` first (and a short delay before the next `speak()` or Chrome drops it), `onend` does not always fire (a timer from the line's length moves the queue on), voices arrive late (`voiceschanged`), and device voices have no gender field, so pick by name and fall back to pitch (about 1.4 for the reporter, 0.5 for the commander). Keep one pending slot and drop it if it is stale. Captions are the fallback for no voices, no sound or a quiet room, and should show whatever the speech setting.
- **A name that is also a method breaks quietly.** Adding a `level()` method to the music object collided with its `level` property (the city number) and threw only when a menu opened and the music ducked; the desktop browser test's pause step failed and pointed at it.

## Game 108 Oathstones: per-token match rules, a gacha that calls heroes to the board (2026-10-29)

A match-3 RPG where every token keeps its own rule for being matched. What cost time, or is worth
reusing:

- **Check every window, not maximal runs.** "Every token in the line accepts it" is evaluated per
  token (`fits(t, line)` in [board.js](../../game-108/js/sim/board.js)). Most rules are hereditary
  (a valid line's sub-lines are valid), but Host (four or more) is not, and a run that is invalid as a
  whole can hold a valid stretch. So for each row and column every window of 3+ contiguous lineable
  tokens is tested, and a token in any valid window is matched. At 7×7 that is a few hundred checks
  and the bot can still score every swap.
- **Matched is not cleared.** Cascade and Crossroads tokens join a line (so their partners clear) but
  only leave under a condition (a combo ≥ 2; a valid row and a valid column through them).
  `findClears` returns both sets; the vigil wake and rubble/ice adjacency use what actually cleared.
- **Mutation-check a rules test that passes first time.** All 134 rule checks passed on the first
  run; breaking `cross` and `host` on purpose and seeing the right two checks fail is what made the
  suite trustworthy.
- **A random-move bot is strong at match-3.** Cascades do much of the work, so a greedy one-step bot
  was no better than random. Scoring the swap through the clears and falls of the stones already on
  the board (gaps stay empty; it never peeks at the refills) separated the skills. Then the good bot
  lost *more* late in the campaign: it won fast, so fewer heroes arrived and it bound fewer. A
  swift-victory crystal bonus pays a quick player in summons instead.
- **`lib/a11y.js` moves focus into every screen it sees open.** Opening two at once (the camp and a
  stage brief) landed focus on the lower one, because its MutationObserver ran after the game had
  focused the top one. Re-focus the top screen in a `queueMicrotask` after opening; it runs after the
  observer's callbacks.
- **Portraits from the real figures, without a render target.** A render target skips tone mapping
  and the sRGB conversion, so a read-back portrait comes out dark and clipped. Instead render the
  figure into a scissored corner of the main canvas and `drawImage` it into a 2D canvas in the same
  task (no `preserveDrawingBuffer` needed); the frame's normal render overwrites the corner.
- **Extruded shapes look like plastic tiles from above.** A cut gem lofted through rings of one
  outline (a pointed pavilion, a girdle, crown facets with the ring turned half a step, a small
  table) and flat shaded reads as a jewel; a winding check per facet against the axis keeps every
  face outward. Keep the shapes' silhouettes distinct at 40 px: a chamfered square drifted toward the
  round brilliant until the chamfer was cut to 0.11.
- **A steep camera hides a screen-space sky behind the ground.** Put the board on a floating island
  with nothing around it, so the sky pass shows on every side.
- **On a landscape phone move the party bar to a column on the right**, and size the swipe threshold
  from a cell's on-screen width: at 844×390 with the bar at the bottom a cell was 18 px, shorter than
  the 18 px swipe threshold, and swipes did nothing.
- **Animation time under SwiftShader is slower than real time.** At ~4 fps with frames capped at
  0.05 s, a second of waiting is a fifth of a second of animation: a screenshot after an arrival still
  showed its light beam over the hero, which looked like a washed-out material. Wait on state, or
  open the game with a large `&fast=`.

## Game 109 STARBLAZER '86: a 2D arcade shooter in the sim/view layout, balanced by a bot with a reaction time (2026-10-30)

- **`lib/a11y.js` gives every screen's heading an id of `<screen id>-title`.** A `<div id="over">` with an `<h2>` makes `id="over-title"`; a Title button with that same id lost every `getElementById` to the heading, so its click did nothing while a listener added to the real element still fired (which made it look like the event system was broken). Never give anything an id of the form `<screen>-title`; `document.querySelectorAll('#x').length` is the one-line check.
- **A perfect-information bot is not the difficulty target.** The first bot dodged everything with no reaction delay and reached wave 68 with no deaths, at any "skill". Two changes made the table useful: skill became a *reaction time* (the bot re-decides every 0.08 s at skill 1 and every 0.5 s at skill 0.2 and holds its move in between), and the table prints the average number of enemy bullets on screen per wave. That second column is what showed the real fault: enemies fired 0-6 shots a wave, because a five-way spread killed each one within a second of arriving, before its first shot. The fixes were health that grows per type with the wave, a first-shot timer of half a second to the gap rather than a full gap, and fire rate and bullet speed that ramp harder. Result: the weak bot dies around wave 9, the middle one around 16, the perfect one around 47.
- **A bot that dies to a telegraph is a bot bug.** The Overlord's death-ray killed the perfect bot on wave 15 three times in six: its danger map treated the thin warning line as mild and only fled the lit beam. A player gets a full second of warning, so the warning line now counts as nearly as dangerous as the beam. Check what *killed* the bot (print the boss state at each death) before touching the boss.
- **A test that spans a wave boundary lies.** "Nothing shoots on wave 1" and "a bonus stage is all drones" both failed because the 20 s run went on into the next wave. Tests about one wave stop counting when `G.wave` changes.
- **Enemies as functions of their age.** A Bézier swoop, a sine drop, a Space-Invaders march (a ping-pong of the group centre that drops a row at each edge), a hover and a saucer's strafe are all `pathPos(path, t)`, so a formation of 24 costs a few numbers a head, a save is small, and the planner can check every order (finite positions, starts off screen) without simulating. Only the enemies that react to the player (a dive aimed at where you are, a dart that steers) integrate; a dive swaps in a fresh Bézier aimed at the player and carries its own path clock.
- **A planner of pieces, not a table of waves.** Wave n is a few "pieces" (a line, a V, a pincer, a diving formation shooter grid, a march, saucers, darts ...) drawn by weight from those unlocked, and the first wave to use a piece is built around it ("featured"), so the game keeps showing something new without hand-authoring 60 waves. simtest plans 60 waves over five seeds and checks every order; and plays waves 1-40 with a bot that cannot be hurt, to prove none is unwinnable or stuck. Give that bot a weapon level a player would have by then, or the boss waves take eight minutes with the starting gun.
- **Hit flashes on things that are always being hit.** Swapping the sprite for its white silhouette made the boss solid white for the whole fight, because a spread gun hits it every frame. Draw the normal sprite and lay the white one over it at partial alpha instead (0.4 for a boss, 0.85 for a small enemy).
- **Explosions that read as colourful.** Layer them: a fireball (an outer disc one step down a colour ramp and a hot core on top, walking down white-yellow-orange-red-dark as it ages), a ring that races out, debris whose colour follows the same ramp, and a few delayed secondary pops. Pick the ramp from the enemy's colour family with a one-in-three chance of a second ramp (that is where the colour variety comes from), and give bosses a rainbow ramp. Size is the dial: 0 is a fireball and nine bits of debris, 3 is seven fireballs, 110 pieces of debris and three rings. Cap particles, fireballs and rings by count, limit full-screen flashes to two a second, and make a Calm setting (also `prefers-reduced-motion`) cut shake, flashes and particles.
- **Pixel-buffer scaling.** Draw into a small buffer, scale up by an integer with smoothing off into a second canvas, and then draw that to the screen with a bilinear step down to the exact size: pixels stay sharp and uneven pixel widths at a fractional scale (2.49x) disappear. Bake the scanlines, vignette and neon frame once per size. Put the field at the top of a tall phone screen with the touch controls in the empty space below, and keep a 44 px band at the top for the back link and the pause button.
- **A dithered sky instead of bands.** Two flat colour bands left hard seams across the screen; a Bayer-dithered gradient baked once per sector looks like the hardware and has no seams. Planets are shaded discs with the same dither between three tones.
- **A bitmap font is 40 lines.** 5×7 glyphs as slash-separated rows, baked to tiny canvases per colour on demand and drawn with `drawImage`; with a drop-shadow colour option it carries the HUD, banners and score popups, and looks like the rest of the screen.
- **Sprites as mirrored left halves plus an auto-outline.** Writing only the left half (the centre column is the last character) keeps them symmetric and halves the typing; a one-pixel outline pass gives them the arcade look, a short row is padded on the left so a miscounted row still lines up, and a recolour table (a palette per sector) gives four versions of every enemy for free. Look at them in a gallery (`dev/sprites.html`) before they go into the game.
- **A high-score table is a real `<input>`.** Three initials in a `maxlength=3` field with `autocapitalize="characters"`, saved into a top-five table that ships with default scores to beat. The game's key handler already ignores key events from inputs, so typing does not fire the guns.
- **Held fire needs an edge too.** A key held down is read every frame, but a tap shorter than a frame still has to fire once: a latched edge that a simulation step consumes. The touch FIRE button sets both, and auto-fire (the phone default, with the FIRE button hidden) is just "held" forever.
- **An attract mode is the bot plus a flag.** The same `botInput` that balances the game plays behind the title; its events go to the view (for the explosions) but not to the audio or the score table, and a new demo starts when it dies.
- **A shop is just two commands.** The hangar (game-109 v1.2) is a `dock` phase in the sim, `buy(G, id)` and `launch(G)`; the UI calls them, and so does the bot (`botInput` buys and launches the moment it is docked, so every existing test that loops over `botInput` flies through boss waves with no change). The ship flies itself in and out in `updatePlayer`, the sim just waits in the shop (the open screen pauses it), and a save made in the shop reopens it. Anything that gives the player power needs a test for each effect (price, limit and the number it changes) and a look at the balance table afterwards: the upgrades took the middling bot from wave 16 to 36 until the late waves got a health and fire-rate ramp.
- **Hide the touch deck behind a sheet.** A translucent screen over a fixed deck showed the stick ring and the BOMB button through it; a `screen-open` class on `<body>` and `visibility: hidden` on the deck fixed it. Put the primary action (Launch) in a fixed header, not under a scrolling list, and start focus on an item rather than on that button so a stray Space cannot press it.
- **A companion is data plus a box.** Mira (game-109 v1.3) is a script in a plain module (`story.js`: cutscenes, a line per wave, reaction pools, quips) and two renderers: a comm strip drawn into the pixel buffer for play, and a DOM cutscene screen over a painted canvas. Nothing in the sim knows about her; `main.js` turns sim events (`wave`, `pdie`, `dockopen`) into lines. Because it is data, a test can check every line fits its box (three lines of 30 characters is the longest the strip holds): the test caught a line that wrapped to four. Ration reactive lines (one every nine seconds) or she talks over everything, and hide the strip while the game is paused or it freezes half-drawn behind a cutscene.
- **A portrait is a mirrored map plus overlays.** The static parts (hair, head, headset, uniform) are a 12-column map mirrored to 24; the eyes, brows and mouth are drawn on top from the expression, so one small function gives neutral, smile, worry, wink, open and shut mouths and a blink, baked and cached per combination. A talking animation is just alternating the open and closed mouth while the text types.
- **Speech that must start after a pause.** Opening a screen hushes the audio, which cancels speech; if a cutscene speaks its first line in the same frame, the hush kills it. `hush()` only cancels on the transition into hushed, and the cutscene hushes first and then speaks.
- **Tests play without the story.** Every harness that clicks Start Game would otherwise stop at the intro, so the browser test writes `story: 'off'` into the settings before the page loads and the story has its own group; the debug `start()` hook skips the intro unless asked.
- **Every dialog must work with the game's own keys.** The fire key (Z) was a no-op in menus and cutscenes, and Space or Enter only worked if the right button happened to be focused: a keyboard player had to reach for the mouse. In the menus map the game's keys onto the dialog (arrows and W/S move the highlight, Z/J press it, X goes back); in a cutscene intercept in the *capture* phase and `stopImmediatePropagation()`, so the press cannot also click a focused button (a double step) or register as a shot in the input layer, and ignore `e.repeat` so a held key does not race through the lines. Test it with real key presses, once with focus on the button and once with focus nowhere, and assert each press is exactly one step.


## Game 110 Doom & Doilies: an idle clicker in the sim/view layout, with a mood meter that sets the scene (2026-10-30)

- **An idle game is commands, not a stick.** The sim exposes `act(G, cmd)` for everything the player does (craft, cackle, buy, upgrade, décor, hench, scheme, visitor, ability, relocate, perk, room, idle, clock) and `step(G, dt)` for time. Buttons, keys and canvas taps push commands into one queue that `main.js` drains in order at the start of a frame, with a callback for the result (`send(cmd, ok => …)`), so a flurry of taps is never lost or merged and the UI can flash a row or beep "no" from the real outcome. The bot sends the same commands, so the balance table measures the game the buttons play.
- **A step can be 1/30 s.** There is no physics, so `STEP = 1/30` and `MAX_FRAME = 0.1` (a slow phone still keeps real time). A frame gap over two seconds (a hidden tab, a sleeping laptop) is sent as `{ t: 'idle', sec }`; on load the gap comes from `G.wall`, which a `clock` command sets once a second. Time away runs the same `step()` in ten-second chunks at the offline rate with events muted except trophies and heirlooms, and a day away (counted up to the eight-hour cap) simulates in about 40 ms.
- **The bot's dry run must undo itself.** To rank purchases the bot applies each candidate to G, reads `rates()`, and reverts it (clearing the modifier cache both times). Its shopping list is computed on a temporarily mutated G that it rolls back before returning, and the caller applies the list with `act()`, which re-checks prices, so a stale entry is just refused. The balance table that came out of it: the first draft reached the first relocation in 22 minutes; a steeper minion curve, smaller dread tiers and a legend base of 1e12 moved it to 1.6 h for an attentive player, 2.3 h casual and 7 h for one who checks in every ten minutes.
- **One meter, many outputs.** Dread drives the charm multiplier and the tribute in the sim; in the view it drives the window sky (a pixelated shader blending a stormy night with stars into a day with clouds and, below a fifth, a rainbow), the moonlight, the grade (rosy and lifted when cosy, violet with a deeper vignette when dreadful), the HUD icon, and the music, which switches from C major to A minor at the next eight-bar phrase. One number, read everywhere, makes the meter legible without a tutorial.
- **Frame the room inside what the panels leave free.** The shop is a right-hand panel on desktop, a bottom sheet on portrait phones and a narrower side panel on short landscape phones. `ui.layout()` measures the panel, HUD and dock and returns insets; the view shifts the projection with `camera.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h)`, fits the room width to the free width, and moves the tilt-shift focus band to the free area's middle. Raycasts still work, because `setFromCamera` uses the offset projection.
- **A container with `pointer-events: none` disables its children too.** The ability buttons sat inside the dock, which passes clicks through to the canvas; they inherited `none` and could never be pressed. The desktop test only cackled with the C key, so it passed; the phone test, which taps, caught it. Give interactive children `pointer-events: auto`, and test every button by pointer at least once.
- **A per-item field read from the wrong table is NaN, silently.** `MINION[id]` (a lookup built with `index`) and `MINIONS` (the array) look alike; an animation phase read `m.index` from the array, every minion's world position became NaN, and only their blob shadows (positioned by the group, not the NaN child) showed. The same slip in `minionVisible` hid the first minion until 6 charm had been made. Check `getWorldPosition()` when a sprite is missing but its shadow isn't.
- **`waitForFunction` fails on the first throw.** A predicate like `!document.querySelector(x).classList.contains('no')` throws while `x` doesn't exist yet, and Playwright rejects instead of retrying. Write predicates that return falsy for a missing element (`document.querySelector('x:not(.no)')`).
- **Place sprites from the furniture's own boxes, not from a list you keep by hand (v1.0.1).** Minion slots were scattered with a hash and a keep-out zone for the centrepiece, and a gingerbread golem's back-row slot landed inside the kitchen counter. Now `castle.js` builds the room first, then measures every mesh in its furniture, its décor (bought or not) and its windows with `Box3.setFromObject`, and `layout.js` (pure, so Node tests it) keeps a slot only if the sprite's box, grown by its bob or flutter, touches none of them; a wall portrait also claims the wall in front of it, so nothing hides it. The browser test buys everything and runs `view.clipReport()`, which intersects every real sprite with every visible mesh; it fails without the fix. Its first run caught something else: décor popped in by scaling about the room's origin, sliding outwards; recentre a group over its own footprint before animating its scale.
- **Anything that walks needs a way through, and a path in the right coordinates (v1.0.2).** Visitors walked in "from outside" by starting beyond a side wall, so they passed through it; and the start was a room-local x stored as a world x, so in any room but the first they slid across the whole castle first. Neither showed in the tests, which only checked that a visitor arrived and could be clicked. Now every side wall is built in three pieces around a doorway on the visitors' lane, with a portcullis the view raises while someone is in it, and visitors keep a room-local x that is turned into a world position every frame. `view.laneReport()` sweeps the biggest visitor's box along every room's lane against every wall and visible piece of furniture, and the browser test follows a visitor in the last room and checks it never leaves.
- **A locked look needs a locked rule (v1.1.0).** Empty rooms were dimmed, cobwebbed and greyed out in the room bar, but nothing in the sim stopped `{ t: 'room' }`, so a player could walk in and craft, levelling a room's mastery before owning anything there. Put the lock in the sim (`roomOpen()`, checked by `act`), make every route (button, keys, the overview's tap) ask it and explain the refusal, and repair saves that were made in a now-locked state on load.
- **A mini-game inside an idle game (v1.2.0).** Skull Swap's rules are a pure module whose board is plain JSON with its random state inside it, stored in `G.yard` (kept through relocation), so a board saves mid-level and replays exactly; the castle's sim only adds commands (`m3start`, `m3swap`) and events, and pays rewards in charm and gold so the mini-game feeds the main loop. The board view plays back each swap's steps (swap, clear, fall, shuffle) and, when the queue empties, compares itself with the sim and resyncs if they differ. Two traps: the bot can send swaps faster than the board animates, and under SwiftShader twenty moves of animation outlast a minute, so the board's animation speed follows the debug `fast` factor; and a cemetery fence of a hundred separate meshes was enough to slow the software renderer until a visitor test timed out, so repeated bars are one `InstancedMesh`. Goals are fitted to what a bot without look-ahead reaches per move, as a share that rises by level.
- **Coplanar foundations z-fight.** The stone plinth under the rooms had its top exactly at floor level; in the gloomy first lair it was invisible, in the bright Caldera it striped the floor. Sink anything that sits under a floor a few centimetres below it.

## Game 111 NEON ARCANA: a block-placement puzzle in the sim/view layout, neon under bloom (2026-10-30)

- **A placement puzzle is commands with no clock.** `act(G, { t: 'place', i, x, y })` and `{ t: 'power', p, ... }` resolve at once (fill, clear rows and columns, score, rekindle, seed the next omens, redeal an empty hand, check stuck or over) and push events; `step()` only counts play time. Drags, tap-tap, keys, the gamepad, the bot and both test harnesses all go through `act()`, so the whole game is testable in Node and a seed replays exactly.
- **Stuck is not over.** When nothing in the hand fits but a power could help (Transmute always could; Turn only if a turned glyph fits), the sim sets `G.stuck` and waits; the reading ends only when no rescue is left, or the player concedes. Without this a player with sparks in hand lost to a board they could still save.
- **A deal with mercy, measured.** Each hand is redrawn up to `mercyFor(arc)` times looking for one where every glyph fits somewhere; mercy falls from 10 tries to 1 as the arcana climb. `simtest.mjs` checks the effect on 300 crowded boards rather than trusting the loop.
- **Progress that survives a failed run.** The arcana are rekindled in order and stay lit, and the light a reading had gathered toward the next card is kept as embers. Without embers the bot table showed a wall: a careless bot reached the 13th card in its first reading and then needed 50 more readings, because each late goal had to be met from an empty board in one go. With embers every reading counts and it finishes in about 11.
- **Planted obstacles must not complete a line.** Blight is a filled cell; planted on a row with seven filled cells it would make a full line of glyphs that nothing clears until the next move. `plantBlight` skips cells whose row or column already has seven, and the simtest checks 200 seeds at the last arcanum.
- **Neon under bloom wants no tone mapping.** ACES desaturates bright colours toward white, so every glyph read as white glass. `NoToneMapping`, edge intensities a little over 1, and a bloom threshold of about 0.6 keep magenta magenta. The colour stays in the edge and the rune; the glass body stays dark, so the threshold catches only the neon.
- **Find the white-out by switching effects off.** Three effects each washed the screen white under bloom: god rays scaled to the whole screen, a shock ring as thick as a fifth of its radius, and line beams with a wide soft term. Each looked fine without bloom. `play.mjs` with one effect's material hidden at a time (`material.visible = false`) found each in a minute; the fixes were narrower profiles and lower intensities, not a lower bloom.
- **Floating words need normal blending.** Additive text can't draw its dark outline, so under bloom "+300" became a white smear. The words use normal blending with a dark stroke and a coloured fill.
- **A drag on touch floats the piece above the finger.** The dragged glyph's centre sits `h/2 + 1.1` cells above the touch point, its anchor is `round(centre − size/2)`, and a ghost shows where it will land plus the rows and columns it would clear. Under a mouse the piece is centred on the pointer. The browser test drags with real CDP touches and checks the glyph lands where the ghost said.
- **A test that presses a key the frame play resumes loses it, on purpose.** The loop flushes queued presses on the frame play resumes from a menu (game-078), so a key the test sends in the same frame as the click that closed the pause is dropped. The test's `ready()` waits for two frames after the state is playable; a person can't press that fast.

## Game 112 Quill & Legion: Heroes stacks with a Spire deck, drawn in pen and ink (2026-10-31)

- **A two-pass ink pipeline in three.js.** Every model uses one `ShaderMaterial` that turns half-Lambert tone into *screen-space* pen hatching (`gl_FragCoord / pixelRatio` along a few fixed angles; a second family crosses in at a darker tone, a third and stipple in the deepest shadow), each line thinned and broken along its length by noise, over a grainy watercolour wash. The scene is then drawn again with `scene.overrideMaterial = MeshNormalMaterial` into a target carrying a `DepthTexture`, and a full-screen composite finds outlines from the depth Laplacian (relative to depth, so distance doesn't thicken them) plus normal differences, and lays paper grain and a vignette over the result. Effects and highlights live on layer 1, so the colour pass draws them while the normal pass (camera layer 1 disabled) leaves them without outlines. See [game-112/js/view/ink.js](../../game-112/js/view/ink.js) and [stage.js](../../game-112/js/view/stage.js).
- **Wobble and boil come from where the edges are looked for, not from the geometry.** Offsetting the edge lookup by a low-frequency noise of screen position bends every outline like a pen line; stepping that noise's seed four times a second (`floor(time * 4)`) makes the lines boil like a hand-drawn cartoon. One uniform shared by every material (`SHARED.uBoil`) keeps the hatching and the outlines boiling together. Calm mode holds it at 0.
- **The normal-edge threshold decides whether small curved parts look drawn or scribbled.** With a low threshold every facet of a 12-segment sphere on a miniature became a line, and the figures read as scrawls. A threshold of 0.7–1.5 on the summed `1 − dot` of four neighbours keeps creases and silhouettes and drops facet seams.
- **Write raw sRGB on purpose.** With `outputColorSpace = LinearSRGBColorSpace` and no `colorspace_fragment` include, `ShaderMaterial` writes exactly the palette that was typed, and colours are built as plain `[r/255, g/255, b/255]` vectors, never through `THREE.Color` (which converts sRGB hex to linear under colour management).
- **Merge each procedural model per material.** A miniature is 15–40 primitives; built as separate meshes, a battle was over a thousand draw calls in each of two passes. A small kit converts every part to non-indexed with only `position`, `normal` and `uv`, bakes its transform, and `mergeGeometries` one mesh per pigment: a stack is three to five draw calls. Portraits for cards and dwellings are the same model rendered off screen through the same pipeline and read back once with `readRenderTargetPixels` (cache them; SwiftShader warns about the GPU stall).
- **Name collisions that only throw at runtime.** `Stage` had a boolean `portrait` (orientation) and later gained a `portrait()` method; the constructor's assignment shadowed the method and the first portrait threw "is not a function". Likewise the audio class assigned its Web Audio gain node to `this.sfx`, overwriting its own `sfx()` method the moment audio initialised (after the first gesture), so sound effects worked until the player clicked. Name fields and methods apart (`renderPortrait`, `sfxBus`).
- **The bot redesigned movement.** Movement first cost a card like everything else; the bot's games showed walkers taking three turns to cross the field, a 17-turn first boss and decks a third full of March. A free move per stack each turn (the Heroes half) with cards for everything else (the Spire half) fixed all three at once. The bot also carried 700 gold unspent into Book II because a greedy one-step route never passed a dwelling: a three-floor look-ahead and a guaranteed early and late dwelling per map.
- **A card-first battle controller.** Choose a card, then (only if it needs one) which stack carries it out, then the target; a card that only one stack can carry out picks it itself, and the stack you had selected is preferred. Anything that costs ink and hurts shows a forecast on the first tap (a dry run on a cloned battle, `preview()`) and acts on the second. Escape cancels a selection during your turn but always pauses during the foe's, or a lingering selection swallows the pause key.
- **Turn the board, not the UI, for portrait phones.** The stage picks the camera's yaw from the aspect: landscape looks north (you on the left), portrait looks east (you at the bottom), and the camera distance is a binary search on projected board corners inside the area the HUD leaves (`setViewOffset` shifts the board into that area). The arrow keys follow the turn.

## Game 113 Crystal Crescendo: a rhythm RPG in the sim/view layout, with the song as the clock (2026-11-02)

[game-113](../../game-113/) is an HD-2D story RPG whose battles are four-lane rhythm duels. What carries over to the next rhythm game:

- **Presses carry their song time.** Lane presses keep `event.timeStamp`; `main.js` converts each one to song time (`songNow − (now − at)/1000 × fast − offset`) and hands it to the sim, which clamps it into the last quarter second and judges `|t − note.t|`. A frame's length never costs accuracy, the sim stays pure (time is data), and the bot presses "at" any time it likes, which is how timing error per skill level is modelled.
- **The audio clock drives the duel.** With audio running, the sim is stepped to `ctx.currentTime + latency − anchor` rather than by frame `dt`, so the notes on screen, the music and the judging cannot drift apart. The anchor is reset whenever song time and audio time part company: the duel starting, a talk interlude (song time freezes) and resuming from pause, which shows a 3-2-1 instead of rewinding.
- **The band's notes sound only when hit.** The backing, the count-in and the enemy's riff are scheduled ahead from the song; a party note is played on its `judge` event, scheduled at the note's own time if the press was early and at once if late. You hear exactly what you played, in time.
- **One composer, every phrase from its own hash.** `phraseNotes(song, k, …)` seeds itself from `hash3(song.seed, k, side)`, never from the game RNG, so phrases don't shift with anything else, the audio can schedule ahead, and the simtest can check 1,000+ phrases for overlapping notes in a lane, holds that run past the phrase and syllables off the lyric lane. Density thins per lane when three or four princesses play, so a full band stays about nine notes a bar.
- **Scripted battles are a phrase queue.** The final battle swaps the next phrase for `talk:hush` and queues `count, solo, talk:otto, count, solo, guard, talk:colossus, count`. A talk phrase has `len: Infinity` and freezes song time; `Infinity` doesn't survive JSON, so `deserialize` turns the null back.
- **A bug the bot found at once:** note ids restart in every duel (and on a retry), and the bot's per-note plan was keyed by id, so from the second duel on it believed it had already pressed every note and lost 189 times in a row. Key per-duel caches by the duel.
- **Shader compile time under SwiftShader.** The first frame of a duel took 16 s in headless Chromium: about thirty programs (every MeshStandardMaterial feature combination, per light count) compiling in software. It measured like a leak (1 fps for many seconds) until a forced-sync timing (`render` then `readPixels(0,0,1,1)`) showed 16 s for the first render and 0.2 s after. Tests wait on state; a GPU compiles the same in a fraction of a second.
- **Two presses in one slow frame are one press.** A confirm edge is a flag, so "finish the typewriter, then advance" pressed twice inside one 200 ms SwiftShader frame did only the first. Tests space their presses; at 60 fps a player can't hit it.
- **HD-2D sprite scale.** Billboards painted at 24×32 px look right at about 1.5 tiles tall (0.8 × 1/16 world units per pixel at this camera). At 1.35× they were three tiles tall and the diorama read as a dollhouse.

## Game 114 LAST COLONIST: lit pixel sprites and a bot that proves chunked levels crossable (2026-11-02)

[game-114](../../game-114/) is a run-and-gun in three.js whose 2D sprites are lit by real point lights. What carries over:

- **Normal maps for flat sprites, made from the shape.** Each sprite is painted into one atlas; a two-pass chamfer distance transform of the alpha gives every pixel its distance to the edge, `sqrt(min(1, d/4)) × 3` plus a little of the brightness is the height, and its gradient is the normal (image y runs down, tangent-space y up, so the y gradient flips sign). A one-pixel dark outline and a rim of shading are drawn before it. Under a moving light the flat cast reads as rounded. Three's derivative-based tangent frame handles sprites mirrored with a negative `scale.x`, so one atlas serves both facings.
- **A fixed light pool, handed out by priority.** Ten `PointLight`s live in the scene for good; every frame the view gathers candidates (the suit lamp, muzzle flashes, rockets, lances, flares, explosions, boss eyes, wisps, pods, wall lamps, acid), scores them by priority × intensity over distance from the camera, and gives the pool to the best. Unused lights go to intensity 0. A fixed count means shaders never recompile when a flare is thrown. Low quality uses the first five.
- **Your own light can blind you.** A muzzle-flash light at 14 cd a tile in front of the player overexposed the player's sprite on every shot; five spread pellets spawned on the same spot stacked their additive quads into one white blob under bloom. The light now sits further out and dimmer, and fresh shots fade in over a few frames.
- **Paint walls light; let the lights make the dark.** A back wall painted near-black (sRGB `#1a2030` is ~0.01 linear) stayed black under any lamp. Painting it mid-grey and dropping the hemisphere light gave pools of light on the walls.
- **The bot is the reachability proof.** Levels are seeded rows of hand-made chunks. Instead of a separate jump graph, the bot plans each jump by simulating the real body mover with several amounts of stick and takes the first that lands on safe ground further on; in the air it re-checks the plan and steers if it no longer lands. An invulnerable bot crossing all eight sectors on every test seed proves them crossable. Its first failures were real: a landing rule that rejected the edge of a platform, a bot standing under a turret shooting the ledge it sat on (shots now need a line of sight), and a dodge-jump straight into acid.
- **A shot-dodger by forecast.** Against aimed fans the bot scores seven moves (stay, step left or right, jump in place or sideways, crouch) by how many enemy shots would hit it over the next 0.7 s, and takes the best. It still dodges far worse than a person, so the balance table is read as a floor.

## Game 115 Hearthwick: a cozy town builder with offline progress, painted sprites that lean, and a bot that finds economy loops (2026-11-04)

[game-115](../../game-115/) is an idle-friendly town builder in three.js with painted buildings and pixel-art people. What carries over:

- **Offline progress is real simulation, not arithmetic.** `offline(G, secondsAway)` caps the time, multiplies it by an efficiency, then calls the ordinary `step()` in coarse steps (1 s, or total/24000 for a very long absence) with `G.quiet = true` so no events pile up. Heroes eat, sleep, quest and get raided exactly as they would online, newcomers are auto-welcomed, and the sim test proves the result equals simulating the same time by hand. This only works if **every system tolerates a long `dt`**: accumulators loop (`while (acc >= 1)`), a crafter loops over finished jobs inside one step, the calendar runs every dawn a step crosses. Storage caps, not the clock, are what stop an absence from being infinite.
- **Diff the state for the "while you were away" sheet.** Snapshot gold, the inventory, renown and counters before, subtract after, and let systems call `note(G, text)` for a handful of stories. No separate accounting to get wrong.
- **An economy bot finds loops a designer cannot see.** The bot plays through the same `act()` door as the UI. It found: a building level that asked for a material only that building could make (a Smithy L2 needing steel, which needs Smithy L2); a station whose last recipe never ran because earlier ones kept dipping below their stock target (pick the recipe *furthest below target*, not the first); a missing source for fibre; villagers all employed at gatherers while crafters stood empty (auto-assign must fill every busy station's first slot before any gatherer's second); and heroes who could never afford gear. A data test now walks every building cost and proves its materials are made no later than the level that asks for them.
- **Balance with a table, not a feeling.** `simtest` prints the day each Hall level and the final boss are reached across seeds; the pace is a number to tune data against.
- **Painted billboards that lean.** A vertical sprite under a camera at elevation *p* is foreshortened by cos *p*. Leaning every sprite back by an angle *a* about its base makes it look `cos(p − a)` tall (22° off at p = 50°, a = 30° is 93%), puts its top only `h·sin a` behind its base, and keeps neighbours from intersecting through the depth buffer as long as a building's height × sin *a* stays under its own footprint depth. Bake the lean into the instance matrix; no billboard shader needed. Use `alphaToCoverage` with MSAA and a 0.4 alpha discard for clean edges.
- **Emissive layers make night.** Every painted sprite has a twin canvas drawn with only what glows (lit windows, forge mouths, lanterns). The shader adds `emissive × night` on top of the lit colour, bloom does the rest, and the day colour is a multiply by one shared uniform, so a whole town changes light with one uniform write.
- **Canvas gradient stops cannot take `rgb()` plus a hex alpha.** `'rgb(1,2,3)aa'` is an invalid colour, so the stroke silently stays black: a whole terrain of black dashes. Build `rgba()` strings from a helper.
- **A custom `ShaderMaterial` needs `#include <colorspace_fragment>` on its own line.** On one line with other code the preprocessor reports "invalid character" and the material never compiles (rain only broke when it rained).
- **Morph live panels instead of replacing them.** A refresh four times a second that sets `innerHTML` destroys the button under a finger between pointerdown and click. A 40-line morph (same tag → patch attributes and text in place) keeps nodes, scroll and focus, so lists can be live. Avoid `<select>` and `<input>` inside morphed panels; use button lists.
- **Pan the camera so the selection sits in what the panel leaves free.** `focusFree(x, z, sheetRect)` unprojects the middle of the free area and the screen centre and shifts the target by the difference; it handles a bottom sheet and a side panel alike.
- **A phone on its side wants a side panel.** `@media (orientation: landscape) and (max-height: 520px)` turns the bottom sheet into a right-hand panel; a test checks the selected building still shows.
- **Texture memory is per season.** A full-map ground painted at 64 px a tile is 18 MB; keep only the season on show and repaint on the season change.


## Game 116 SOLITAIRE FROM OUTER SPACE: TriPeaks as a deckbuilder's combat, in Canvas 2D (2026-11-04)

- **Measure plays per turn before anything else.** The first design ended your turn on every draw, as a deckbuilder ends a turn when the hand is spent. The bot played **1.5 cards a turn** and lost every run: a TriPeaks beam card with seven cards showing fits nothing about a third of the time, and a run rarely goes past two. A turn is now a free beam card plus two draws, and the chain counts every table card of the turn, which gave about four plays a turn and made chain-scaled suits worth building around. The number to print first in [game-116/dev/simtest.mjs](../../game-116/dev/simtest.mjs) is plays per turn, before win rates. Any "play a card that fits the last one" mechanic has the same trap.
- **A table of half-columns makes TriPeaks layouts data.** Each layout is rows of half-card columns (`[[3, 9], [2, 4, 8, 10], ...]`); a card is covered while any card in the row below is within one half-column, and it turns face up when nothing covers it. Six shapes (peaks, a saucer, a rocket, towers, a diamond, a pyramid) are six arrays, the view places them by the same numbers, and the data test checks they fit seven cards wide and start with two cards showing ([data.js](../../game-116/js/sim/data.js) `LAYOUTS`).
- **Junk the enemy adds must burn up, or it compounds.** Martian Static (nothing fits on it) went to the discard like any card, so a boss that jammed two a turn filled the stock and the bot fell to 1.4 plays a turn. Junk now leaves play when it is covered (`retireBeam`), so a jam is a one-time tax on a draw.
- **A bot that sees only what the player sees.** The chain planner ([bot.js](../../game-116/js/sim/bot.js) `planChain`) searches only face-up cards (all of them after X-ray), and scores turning over unknown cards at 0.35 each. Reading face-down ranks from G would make the balance table describe a game nobody can play.
- **Don't name an event field `s` when `emit()` adds a snapshot as `e.s`.** The play event carried the suit as `s`; the HUD snapshot overwrote it, and every card played onto the beam was drawn suitless in purple. Events now say `suit`. The comment on `emit` in [battle.js](../../game-116/js/sim/battle.js) reserves the name.
- **A sideways phone gets a sideways map.** A seven-row branching map squeezed into 390 px of height put the stops on top of each other. Below 520 px high and wider than 1.3:1 the road runs left to right instead ([view.js](../../game-116/js/view/view.js) `_map`); the browser test checks every stop is at least 44 px and on screen.
- **Small traps.** A browser test that sets charge through the debug hook and presses `1` at once hits the gadget button's previous frame (it was still greyed out): wait a frame after changing G by hand. A canvas hit list rebuilt each frame is also the keyboard's focus list, so the cursor and taps can never disagree.

## Game 117 PERIHELION: a twin-stick shooter on the outside of a sphere, with a maze wrapped round it (2026-11-05)

- **Keep the sim on the unit sphere and carry a frame.** Positions are unit vectors and headings are unit tangents ([vec.js](../../game-117/js/sim/vec.js)). A walk along heading `d` by angle `a` is `p' = p cos a + d sin a`, `d' = d cos a − p sin a`: exact, cheap, and the carried `d'` is the next heading. For a player who must "stay in the middle while the rock turns", the screen-up direction `f` is part of the sim state and is **parallel-transported** along each step: the walk's axis `w = p × u` doesn't move, so `f = (f·u)u + (f·w)w` becomes `(f·u)u' + (f·w)w` (`transport()`). Then stick-up always walks up the screen, the aim and dash headings ride along the same way, and a straight lap round the rock comes home with the same heading (a simtest checks it). Re-normalise `p` and re-tangentise `f` after every step or float drift tips the frame.
- **A maze on a sphere: an equiangular cube-sphere grid, neighbours by stepping past the edge.** Six faces of N×N cells with `u = tan(U·π/4)` give cells of nearly equal size. Instead of hand-writing the 24 seam rules, each cell finds a neighbour by taking a point one cell past its edge (`U ± 2/N` still maps to a valid direction) and looking it up with `cellOf()`; that handles seams and the cube's corners, and the test checks four distinct symmetric neighbours per cell over 320 asteroids ([world.js](../../game-117/js/sim/world.js)). Walls are the closed edges as great-circle arcs between grid corners; collision is the distance to the arc (project onto its great circle, test the projection against both ends with `(a × q)·n ≥ 0` and `(q × b)·n ≥ 0`, else the nearer end), and each cell keeps its own and its neighbours' walls, which is every wall something inside it can touch.
- **Clearings can undo placement rules.** Beacons were placed at least three cells of maze from the landing pad, then clearings round the pad and each beacon opened shortcuts and put one a single cell away. Placement now also requires grid distance, and a layout that fails the check after its clearings is thrown away for the next sub-seed, so one seed is still one asteroid.
- **The view: the camera's up is the sim's `f`.** `camera.up = f`, positioned above the player along `p` and back along `−f`, looking at the player; the commander stays centred and the whole world rolls. Models get a basis from `(p, forward)` with a fallback when forward is parallel to `p`. Mouse aim is a ray against the sphere at shooting height, turned into a tangent at the player and then into the sim's screen terms (`right = f × p`).
- **What cost frames under SwiftShader.** Bisect on fresh pages, one switch each, and wait out shader compiles first. (1) A `PointLight` lamp over the player made every lit material five times slower, even at intensity 0 on the title; it is now a term in the ground shader with the light's view-space position as a uniform, and explosion "lights" are additive glows. (2) The ground's procedural craters (27-cell search ×2 per pixel) were the next cost: craters now search only the 2×2×2 nearest cells (feature points in the middle half of a cell, reach < 0.4 cell), and the whole regolith (three crater scales, fbm albedo) is **baked once per asteroid into a cube render target** with a `CubeCamera` looking out at an inside-out sphere (bumped object-space normal in rgb, albedo in alpha); the ground then does one `textureCube`. A render-target cube texture needs no x flip. (3) `acos`/`atan` added to that same patched shader halved the frame rate again; chord distance and `|cos 2θ| = |x² − y²|/(x² + y²)` do the same jobs. Real GPUs never noticed any of it; tests run at `&q=0`.
- **An input handler that ignores keys on form fields must still pass Escape.** Settings focuses its first control, a volume slider; the keydown handler returned early for `INPUT`, so Escape never reached the menu queue and Settings couldn't be closed from the keyboard. The browser test found it by pressing the real key.
- **Balance: the bot found that beacons never got to shoot.** At 16 HP they died in two seconds and fired twice in a whole campaign (counting `tfire` events showed it); even a 0.4-skill bot never died. Harder beacons, a launch of the hangar on first sight, and leading shots from asteroid III gave a perfect bot that usually wins with a death or two and a 0.6 bot that reaches asteroid VI.

## Game 118 The Kids Table: a merge game in the sim/view layout, with a bot that sets the economy (2026-11-05)

- **A merge game is a turn-based sim: commands in, events out.** [game.js](../../game-118/js/sim/game.js) has `act(G, cmd)` (tap, move, compost, serve, upgrade, refill, basket) that validates and resolves a whole command, and a `step(G, dt)` that only lets time pass (generators recharge, guests arrive). The UI, the bot and the tests all go through `act()`, so a whole 15-minute game runs in Node in a few hundred milliseconds. The same shape as game-097's tactics layout.
- **The bot is the economist.** The first balance pass finished the whole game in 6 minutes with a thousand coins unspent. The causes were visible only in counters: a combo bonus that a bot (merging every half second) kept alive all game was most of its income; a flat-price refill was three times better value than waiting; and one early gate (5 stars for the first table) stalled the bot for ten minutes between courses 1 and 2. Print the per-run counters (merges, refills, composts, coins left, minute each course finished) and tune from them. A sloppy bot that never spends coins is a decent proxy for a casual player; the skilled one shows the ceiling.
- **Chapter goals that count cumulative progress finish in clusters.** Courses 2 to 4 completed in the same minute because the guests' orders had already made the items. Later goals need either bigger tiers than any order asks for, or something you must buy (a table).
- **Fit the camera to the rectangle the HUD leaves free.** [view.js](../../game-118/js/view/view.js) `fit()` binary-searches the camera distance until the board's projected corners fit the safe rectangle (read from the DOM: below the guest cards and above the dock, or between the two side columns when wide), then `setViewOffset(w, h, -dx, -dy, w, h)` slides the image so the board sits in the middle of that rectangle. Fog and the far plane follow the fitted distance. The test projects the board's four corner cells and checks `elementFromPoint` there is the canvas, not a panel.
- **Draw icons from the real models.** One `WebGLRenderTarget` (`samples: 4`, `texture.colorSpace = SRGBColorSpace`), a clear alpha of 0, `readRenderTargetPixels`, then un-premultiply (the multisample resolve leaves premultiplied edges, and straight copying gives a dark fringe) and flip Y into a 2D canvas, then `toDataURL` once per model, cached. The cookbook, the order cards and the tests all use it. A "GPU stall due to ReadPixels" warning is expected.
- **Convert removed items into ghosts.** When a merge removes two items, the view takes their entries out of its map and keeps them as ghosts that fly to the merge cell and shrink, while the new item waits a tenth of a second and pops with an overshoot. Nothing in the sim knows about it; the picture is always right even if the animation is skipped.
- **A dish dragged by touch rides above the finger.** The drop cell comes from where the dish is, not where the finger is (the view's `dragCell()`), and the dish sits three quarters of a row above the finger so the finger does not hide it. A test that drags with real touches drops the finger one row below the target. DOM drop targets (the compost bin, the guest cards) are found with `elementFromPoint` at the finger.
- **An input handler that skips form fields must still pass Escape.** Found again here (game-117 found it first): Settings focuses a volume slider, the keydown handler ignored `INPUT`, so Escape never closed Settings and the pause overlay stayed on top of everything. Every browser-test step after it failed, which looked like six bugs and was one. When a test run fails in a cluster, fix the first failure and rerun before reading the rest. The scaffold's `input.js` template has the same early return; pass `Escape` there.
- **Procedural dishes: a ridged sphere is a pumpkin.** Take a `SphereGeometry`, scale each vertex by `1 + depth * cos(ridges * atan2(z, x)) * (1 - |y/r|^3)`, squash Y, and recompute normals. A wicker horn is twelve overlapping spheres of growing radius along a curve. Share geometry through a small cache and clone prototypes (`Group.clone(true)` shares geometry and materials), so a full board is cheap. Build a gallery page ([models.html](../../game-118/dev/models.html)) first: it showed the place card and the handprint turkey standing edge-on, which no game screenshot would have.
- **Particles: one InstancedMesh per kind.** Call `setColorAt(0, ...)` once at construction so `instanceColor` exists before the first render, then update matrices and colours each frame and set `count`. Leaves, sparks and rings are three draw calls however busy a merge is. Keep `Math.random` in the view; the sim stays seeded.
- **Idle progress is a sim function, not a timestamp trick.** `offline(G, seconds)` runs the generators' recharge as if the time had passed (capped at three hours), and the loader passes the seconds since the save. The simtest checks an hour away fills every generator and two intervals give two charges.
## Game 119 THE HERO'S MERCHANT: a grid-inventory trading game, painted in code, with a bot that reads every market (2026-11-05)

- **A trading economy needs three numbers per item, not one.** A town has a *natural price multiplier* (cheap where it is made, dear where it is wanted, a hashed ±8% elsewhere), a *current* one that you move by trading (each unit sold multiplies it by 0.987, each unit bought by 1.013, gear by 0.93 and 1.07) and an *event/season* factor on top. The current multiplier is pulled 9% a day toward the natural one, so a flooded market recovers and a squeezed one relaxes. Daily noise is *hashed from the day and the key*, never drawn from the RNG, so that merely looking at a price (which creates its entry lazily) can never change what the world does tomorrow; a simtest checks that looking at every price in every town leaves the towns byte-identical.
- **Spread, not margin, is what makes a trade honest.** A shop sells at 1.07 × mid and buys at 0.93 × mid (and only a smithy buys swords: a village general store buys none), so buying and selling in the same town always loses 14%. The test that matters is an *arbitrage floor*: some pair of starting towns must give a ratio above 1.2, or the first ten minutes have nothing to do.
- **A bot that plays the economy is the balance tool, but it cheats and must be read that way.** The bot reads every town's real price (a player sees only the ones in the ledger), so its economy is looser than a person's. The numbers that mattered: a competent bot should finish the Hero's story around day 160–220 of 360 and make the Offer around day 230–350, with some seeds missing; at first it hit level 18 by day 150 and rank S by day 180, which meant quest gold and XP were far too generous. Fixes that worked: a steeper level curve (38 → 64 × (level−1)^2.05), XP for sales raised so that grinding between quests moves the bar, a bot that *focuses* the next Hero quest only once its level is met, and stock floors on rare goods.
- **Three bot traps that looked like game bugs.** (1) It ping-ponged between two towns a day apart forever because the *price filter* said "this town is 30% dearer than the cheapest source" while the cheapest source was far away; only compare against sources within a short trip. (2) It filled the wagon with arbitrage ore, then could not fit the boots it had just crafted ("no room for the result"); reserve free cells before buying for resale and dump goods held more than nine days. (3) A `{ t: 'buy', t: item }` command collides with the `t:` that names the command: name the item field `item`.
- **Stock caps for expensive goods need a floor.** A cap like `400 / (price + 8)` rounds to 1 for a 900-gold gem, so a recipe needing three could never be bought in one visit and the bot (and a player) bounced between towns waiting. Clamp to at least 10.
- **A grid inventory is a small UI of its own.** Items are absolutely positioned buttons over a CSS grid background; pointerdown starts a *possible* drag and only a 7 px move makes it one (a tap still selects); the preview rectangle is green/red from the sim's own `canPlaceAt`; `R` toggles rotation while dragging; dropping on a same-kind stack merges; touch needs `touch-action: none` on the item and cells of at least 44 px (scroll the grid sideways on a phone rather than shrinking it). The sim owns every rule (`move`, `merge`, `sort`), the widget only proposes. Auto-sort must repack greedily by area, large first, and refuse (keeping the old layout) if it cannot fit everything.
- **Painted, not pixelated.** Every sprite is canvas vector art: `paint(ctx, shape, fill)` fills, lays a light-to-shadow wash, clips a few hundred translucent dry-brush strokes (angle −0.85 ± 0.35 rad, lighter and darker tints of the fill, widths 2-7 px), darkens the inner edge with a wide faint stroke, then outlines with a 4 px warm-brown round-joined line. At 320×480 for a person and 480×440 for a building, mip-mapped with linear filtering, nothing is ever pixelated at any zoom. A chibi is a big smooth head blob, two giant eyes (a gradient iris, a pupil, one big and one small highlight, a thick upper lid), blush, a tiny mouth, a fringe polygon over the forehead, and a body of three or four rounded shapes. Check them on a gallery page (`dev/gallery.html`) before putting them in the scene.
- **Sprites that lean.** A plane rotated back about the X axis by 0.66 × the camera pitch reads as upright but not foreshortened; stretch its height by `1 / cos(pitch − lean)` to undo what the lean costs. Transparent sprites need no depth write and sort by their foot position.
- **DOM buttons over a 3D scene.** The 3D scene reports world points (a venue's foot, a town's label spot); the UI projects them with the camera each frame and positions real `<button>`s. They are accessible, focusable, crisp at any scale, testable by clicking from the page, and free of picking maths. Rebuild the button set only when its signature changes and just move the existing ones each frame.
- **Software WebGL is slow to *boot*, not to run.** Under SwiftShader the page spent about 40 s before the first frame (a measured 13 s of it in the first two renders: shader compiles and ~60 texture uploads including a 1.4 k × 1 k mip-mapped terrain), then ran a few frames a second. What made it worse: `getImageData(1,1)` inside a 26,000-stroke loop (read the array you just wrote instead), `anisotropy = 8` on every texture, a 4× MSAA half-float composer target, and a bloom pass. Detect a software renderer through `WEBGL_debug_renderer_info` and turn those off. Measure GPU time by reading one pixel back after each frame; `finish()` does not block.
- **One-page screenshot harness.** Because boot is 40 s, `dev/shots.mjs` boots once and runs a list of `[name, snippet, wait]` steps, which is the way to iterate on UI visuals. A phone's `body.panel-open` class that hides the HUD and dock is worth a screenshot pass of its own: chips drawn over a sheet looked like a layout bug.


## Game 120 HEXAPOD RISING: an IK walker, bosses as a phase machine, and a field proved crossable for the widest walker (2026-11-05)

- **A spider's gait is independent legs with three rules, not two tripods.** (1) Each foot is a *planted world position*; it never follows the body. (2) A leg steps when its planted foot is more than a threshold from where it will next land (the hip's rest offset carried through the body transform, dropped onto the terrain, plus the velocity times 0.12-0.5 s, so a running walker plants ahead of itself); measure stretch from that landing spot, not from the rest point, or a foot that just landed ahead looks overstretched and every leg steps at once. (3) A leg may only start when none of its *neighbours* (the hips nearest it: same side, adjacent, and across the body) is in the air, at most a third of the legs are up at once, and starts are at least 35-90 ms apart. That makes a ripple. The first version stepped fixed groups (`[0,2,4]` and `[1,3,5]`, a classic tripod) and, because every leg of a group crosses its threshold on the same frame, they lifted and dropped in lockstep: strafing looked like a jumping jack. Per-leg jitter on the threshold, step time and lift height, plus an idle fidget (one random leg re-places itself every second or two), finish the job; a longer stride (threshold 1.7 hull units) lets six legs keep up at running speed. The body hovers at the mean planted height plus the stance height and tilts to the plane through its feet (left feet minus right feet crossed with front minus back), smoothed. Two-bone IK in body-local space turns each planted foot into a knee: `a = (L² + L1² − L2²) / 2L`, `h = sqrt(L1² − a²)`, knee = hip + dir·a + pole·h, with the *pole* up and outward (`(side, 1, 0)` made perpendicular to the leg). One rig class walks the player, stalkers, tanks, the Strider and the colossi ([walker.js](../../game-120/js/view/walker.js)). While jumping the feet blend to a tucked pose and re-plant on landing. Test it by driving `rig.update` at 60 fps and counting legs in the air, neighbour overlaps and frames with two starts at once.
- **Never turn a twin-stick walker toward its direction of travel.** With no aim input and no target the hull faced the way it was moving, so strafing swung the guns sideways. A spider walks sideways with its barrels where they were: with nothing to aim at, square up to the level's forward direction, and centre the auto-target cone on the guns, not on the movement vector (game-120 v1.0.1).
- **Everything the rig needs from the sim is position, yaw and velocity.** The sim has no feet; the view reads the terrain through the same `h(x, z)` the sim uses, so the feet are on the ground the sim says is there. Teleports (a warp, a retry) must call `plant()` or the feet stretch across the map for a frame.
- **A boss is a phase machine over a small attack library, and all of it is data.** `BOSSES[name].phases[i] = { at, spd, cd, atk: [[name, weight]], vuln?, enter: { say, summon, pylons, lava } }`. A phase is active while `hp / maxhp <= at`; crossing a threshold starts a 2.6 s *invulnerable* set-piece (a shockwave, a radio line, adds dropped by pods, shield pylons or lava raised) and cancels the current attack. Attacks are state machines on `b.act = { k, t, dur, ... }` and every one is built from three telegraphed primitives that the player can read and dodge: **marks** (a delayed blast with a position, radius and timer: mortar shells, orbital strikes, the wyrm's eruption, drop pods), **waves** (an expanding ring that only hurts a *grounded* walker, so jumping is the answer) and **beams** (a swept bearing that hurts only a low walker and is blocked by tall rubble). Shields are not a flag the boss owns but a count: `shield = pylons alive > 0`, so killing the last pylon drops it by itself and stuns the boss for three seconds. An exposed core is just `vuln` on the phase.
- **Test every attack in every phase, not the boss.** `startAttack(G, boss, name)` is exported for the test; for each boss, each phase and each attack it sets the health to the phase threshold, lets the transition pass, forces the attack, steps it to its end and checks that nothing is non-finite and that it finished. The same file checks the transitions (invulnerable, announced), the shield (soaks damage, pylons break it), the core multiplier, the wyrm (untouchable underground, erupts after a telegraph), a shockwave hurting a grounded walker and missing a jumping one, and that killing the boss opens the gate. That found two test bugs and no game bugs, and it is the reason the phase code could be changed late without fear.
- **Prove the field crossable for the *worst* walker, then check which walker that is.** The generator flood-fills a 2 m grid with the weakest legs (slope limit, clearance) and the *widest* hull the campaign allows, and retries with a new sub-seed (the last attempt carves a gentle lane). The first version only used the starting walker: the bot, ten upgrades bigger, stood for fifteen minutes in a gap it could not fit through. The fix was both halves: rubble now sees 55 % of the hull radius (it is the legs that go between rocks, not the body), and the proof uses scale 2.3. Terraces for the canyon needed a smooth step (`smoothstep(0.3, 0.7)` between plateaus) or every seed needed the carved lane.
- **The bot found that the game was too hard, and then what to change.** Raw numbers killed it in the first camp: lower enemy burst damage and cadence, a lead factor of 0.35 so a strafing walker is missable, a camp's alarm that wakes units a few tenths of a second apart (not all at once), a 150-armour start, and *nanite repair* (armour trickles back to 70 % after four quiet seconds). Then a single rule in the bot (under 42 % armour, back away from the awake enemies toward a repair kit) turned 0 of 8 campaigns finished into 8 of 8. A rule a person uses without thinking is a rule the bot needs before its failure means anything. Costs were scaled ×1.5 only after the bot maxed all 25 upgrades by the fourth mission. Cap *deaths per level* in the bot loop, not total deaths, or one hard level hides the rest.
- **Explosions that look like explosions.** Particles are one `THREE.Points` each (additive for fire and sparks, alpha for smoke) with a `ShaderMaterial`: `gl_PointSize = size * uK / -mv.z` with `uK = (heightPx / 2) / tan(fov / 2)` set on resize, a soft round alpha in the fragment shader, colour and size interpolated on the CPU. Sixty overlapping additive sprites *sum* to white: cap alpha near 0.7 and count by size, start the ramp orange not pale yellow, and put the fireball mesh at 0.55 opacity. Debris is an `InstancedMesh` of tumbling boxes with their own gravity that bounce on the terrain height (restitution 0.35, friction 0.7), glow and smoke while young, and shrink at the end of their life. A scorch decal is an instanced plane tilted to the terrain normal with `polygonOffset`. Screen shake is a camera offset, switched off by `prefers-reduced-motion`.
- **A detail texture multiplies the vertex colour and halves it.** A grey noise map averages 0.5, so a terrain of `vertexColors` plus `map` came out half as bright as designed. Lift the texture's mean (a `screen` fill of 120 grey) instead of boosting the light.
- **`renderer.info.render.calls` after an EffectComposer reports only the last pass** (the output pass, 1 call). To check that the high-graphics path is live, assert the composer exists and its target has `samples === 4`.
- **Screenshots that pause the sim freeze every timer the view reads.** A boss hit just before the shot kept `flash > 0` for ever and looked cream-coloured; zero the flash (or step a few ticks) before a gallery screenshot. A `view.focus` debug camera that frames the boss made the model review possible at all: a walker warped into a camp is mostly looking at troopers.
- **A model's turntable pad is part of the game.** The hangar draws the walker on a dais with the DOM upgrade panel docked to the right (to the bottom on phones) and the camera shifted with `translateX` so the growing machine stays visible beside the panel; a centred panel hid the thing it was selling.
- **Import the view with a top-level `await` inside a try.** A browser without WebGL then shows a message and the menus, the sim and the saves still work, instead of a blank page and an error.
- **The title is a free playtest.** The title screen runs the bot through a level behind the menu (a new level, a bigger loadout, each time it ends); it exercises the real game continuously and sells it, and the browser test waits on it (`G.t > 0.5`) as proof the sim runs in the page.
- **Music that plays can still be inaudible.** HEXAPOD RISING's score ran (the sequencer counter climbed, the bus peaked at 0.17) and players heard none of it: a 140 Hz kick, a 55 Hz saw bass and quiet hats are below what laptop and phone speakers reproduce, and a sawtooth engine hum sat on top. Put the score in the middle of the spectrum (bass from the octave above the root, saw harmonics through a lowpass at 1.1 kHz; a plucked arpeggio from 300 Hz; a snare of band-passed noise plus a triangle; a 3 kHz noise *click* on the kick that carries it on small speakers), and test it: connect an `AnalyserNode` to the master compressor and assert the peak is above a threshold after a second of play. A sequencer that only schedules 0.18 s ahead starves at a low frame rate, so look ahead 0.4 s, and restart the bar rather than catch up after a long pause.
- **A continuous oscillator is a motorboat.** A low sawtooth whose pitch follows speed reads as an outboard engine whatever its filter. A machine that walks should sound like its *events*: one short sound per foot (a sine thud that drops in pitch with size, a lowpassed noise burst, a 1.5 kHz square "clank", a highpassed hiss for the hydraulics), rate-limited, driven by the view's real foot-plant callback rather than a distance counter; keep the continuous layer to a faint band-passed noise.
- **Celebrating civilians in a firefight read as a bug.** Rescued colonists dance, then leave: after 2.6 s a column of additive light rises, the figures stretch and rise into it, and the group is hidden (`gone`, restored as already gone when a save is loaded). Anything the sim marks as resolved (`pod.freed`) but the view animates needs an end state, or it stays on screen for the rest of the level.
- **A display face can outgrow its sheet.** A 480 px `overflow-y: auto` sheet silently clips horizontal overflow, so the last letter of a wide Orbitron logo was cut off. Size hero text by content (`overflow: visible`, `white-space: nowrap`) and test it: measure the text's `Range` rect against the sheet and the window.
- **A second mouse button raises no `pointerdown`.** While one button is held, pressing another only changes `event.buttons` on a `pointermove` (and releasing one on a `pointermove` too, until the last button is up). HEXAPOD RISING listened for `pointerdown` and `pointerup`, so right-click rockets did nothing while the left button held the guns down. Track the `buttons` bitmask on `pointerdown`, `pointermove` and `pointerup` and act on bits that turn on (1 = left, 2 = right), but only for a press that began on the game canvas so a click on a menu never fires a weapon. Test it with Playwright's `mouse.down()` then `mouse.down({ button: 'right' })`, and check the test fails on the old code.

## Game 121 ARCANA WAGON: a narrative game as a command machine, a fate whose hand is proved solvable, and a first-person camera that kept hiding the face (2026-11-06)

- **A narrative game is the sim/view split with the clock almost removed.** `act(G, { t })` is the only thing that moves the story (`next`, `choose`, `gaze`, `focus`, `draw`, `place`, `unplace`, `lay`, `say`, `evening`); `step(G, dt)` only paces the three things the view animates (a guest walking in, the ball clearing, three cards turning) and `next` skips any of them. Everything the player reads is a **dialogue** object in `G` (`{ lines, i, choices, then, ctx }`, plain JSON, so the game saves in the middle of a sentence), and what happens when it ends is a string key (`then: 'react_done'`) handled in one `switch`, never a closure. Lines are `{ w, t, m }`: who speaks (the guest, you, narration, the journal), the text and the speaker's *mood*, which drives the face in the view. A test checks every line of the game (length, no markup, a reaction for every star count, an answer worth 0, 1 and 2 in every romance scene).
- **Prove the puzzle is solvable instead of hoping.** A reading is three beats `{ theme, tone }`; the ball shows each as a symbol (its theme) in a colour (its tone); a card answers a beat if it carries the theme and lies the right way up. The dealer puts a perfect card for each beat in the hand first, then a *false lead* (the right matter the wrong way up, so tone matters), then fillers, and `simtest` checks 400 seeds for both. **The first version of that test was a greedy matcher and it failed 15 times in 400**, because a card that carries two themes (the Lovers: love and betrayal) satisfied beat one and left beat two without one; a brute-force search over all `6·5·4` placements passed every time. The test was wrong, the dealer was right. When a "solvable by greedy" check fails, search before you fix the generator.
- **Clouded visions are solvable by construction, and three ways in is better than one.** A clouded vision hides its symbol but keeps its colour. The generator makes the *omen* speak for the first clouded beat and makes the guest's *worry* one of the beats, and gives you a *Focus* charge (1 to 3 a day by rank). A person can use any of the three; the bot's `learner` mode uses the omen first, then the worry, then Focus, which is the order the journal teaches.
- **A learned vocabulary needs a bot that only knows what it has been taught.** The Codex is a set of what you understand (`G.know.sym/col/omen`); the sim never reads it for scoring, only the UI does, so the *same* sim plays for a person who has just started and for an omniscient bot. The test has three bots: `perfect` (the whole lexicon), `learner` (only `G.know`, with the rules above for clouds) and `random`. The table that came out: perfect 5.0 clues / rank 4 / all twenty-one readings three-star; learner 4.9 clues (it studies every evening and every reading teaches three meanings, so it knows nearly everything by day 3); random 1.0 clues and never the best ending. That is the balance probe: the *gap* between learner and random is what the player's skill is worth, and thresholds (ranks at 50 / 150 / 290 / 460 after a first draft at 40 / 110 / 210 / 340, and affection of 9 and 13 after a first draft of 6 and 10 that let a perfect seer win all three romances from readings alone) were set from it.
- **Make a romance a budget.** Six evenings, three people, one study option, and the third scene of each person carries a clue. A bot that commits to one person must land in "love" nearly every time, and a bot that studies instead must land in "friend" with all three: both are `simtest` checks, and they are what made "friend / sweetheart / love" mean something.
- **A fuzz test finds the bot's holes too.** 24 games of random commands (valid and invalid, in every phase) check the invariants after each (no card laid twice, nothing out of range, a known phase), and then the *bot must finish from wherever that left things*. It failed at first because the bot's `place` command assumed an empty hand and looped forever on a card the fuzz had already laid in another place; the bot now takes back whatever is in the way. A real player can do anything, so the bot should be able to recover from anything.
- **`transform` in the layout and `transform` in an animation are the same property.** `#result` was centred with `left: 50%; transform: translateX(-50%)` and popped in with `animation: pop .45s both` whose keyframes set `transform: scale(1)`. With `fill-mode: both` the last keyframe wins for ever, the `translateX` was gone and the result card sat half off the right edge. A screenshot found it; no state test could have. Centre with `left: 0; right: 0; margin: 0 auto` (or animate `opacity` and `scale` with the individual `scale` property) so that nothing animated owns the layout.
- **First-person framing is angle arithmetic, not taste.** The camera sat at 1.31 m looking at the guest across a table with a crystal ball on it: the ball's centre (1.10 m) and a guest's head (1.20 m, and **1.08 m for the `small` build, because the whole seated figure was scaled**) came out at nearly the same angle below the horizon, so every guest's face sat inside the glass. The fix was numbers: take each thing's `atan2(cameraY - y, distance)` and its angular radius (`asin(r / d)`), raise the camera until the ball's top edge is below the face's centre, lower the ball a few centimetres, and seat the guests higher (a seat drop of 0.30 instead of 0.42, with the hands' rest height changed to match). Do the sums for the smallest and the tallest guest, not for the one you modelled first.
- **Different cameras for different jobs share one table.** The camera has four presets (`client`, `ball`, `deal`, `cards`) and eases between them by phase; the DOM panels decide where on the screen each thing must land (the deal tray covers the bottom 40%, so the `deal` camera looks lower to put the table above it; the style buttons cover the bottom 15%, so `cards` puts the turned cards in the middle). A portrait phone gets a wider field of view and a camera that sits back, rather than a different scene.
- **Arms need an axis you can reason about.** The hands' sleeves floated above the wrists for a whole run of screenshots because `CylinderGeometry(rTop, rBottom)` plus `rotation.x = ±(π/2 ± φ)` has four sign choices and three of them are wrong. Write down where `+y` goes after the rotation (`(0, cos θ, sin θ)`), where the thin end must be, and which way the arm rises toward the shoulder; the gold cuff is the same axis, tilted the same way.
- **An event that names a thing must be checked against every table the view looks it up in.** `evening` events carry `'study'`, `'elias'`, `'mirabel'` or `'wren'`; the view did `CAND[e.id].look` and threw on `'study'` (a screenshot run found it: choosing to study crashed the view, and the sim fuzz could not have, because the sim never calls the view). The browser test now chooses every kind of evening by click.
- **The browser test reads pixels.** `gl.readPixels` on a 12 × 9 grid straight after `view.frame()` (in the same task, so the buffer is still valid) gives a mean, a standard deviation and a count of lit samples; "the title scene is drawn, not black" and "the cards scene is drawn" fail on a blank canvas that every state check would have passed. With the composer off (SwiftShader) the default framebuffer is read directly.
- **SwiftShader slows the *view's* clock, not just the frame rate.** The view's `dt` is capped (0.1 s) so a background tab doesn't teleport things; at 3 fps that makes a guest take thirty real seconds to sit down, and a screenshot catches them mid-walk. Two fixes: in debug mode the view gets `dt × min(FAST, 4)`, and `view.settle(G, seconds)` runs every `update*` at 20 Hz *without drawing* (cheap) and is called after any `playTo` jump, so a screenshot shows the finished scene. The 40 s boot makes a one-shot gallery (`dev/shots.mjs`, a list of `[name, snippet, wait]`) the way to look at twenty moments.
- **A tap that finishes the typing must not also answer.** The dialogue box types at 60 characters a second; a click first finishes the line and only the next click goes on, choices appear after the last line has typed, and they ignore a pointer for 160 ms (480 ms if a skip happened in the last 600 ms) with a `settling` class. The phone test taps the box to finish the typing and then taps straight onto where the first answer appeared, and checks nothing was chosen.
- **Enter and Space on a focused button are the browser's own click: don't also queue them.** The press queue pushed every key, so Enter on "Lay the cards" clicked it natively *and*, a frame later, a queued "continue" clicked whatever had taken its place. The `Input` class now skips Enter and Space (not the arrows or digits) when the target is a button or link, and the keyboard handler only falls back to "press the primary button" when no button has focus. After every re-render the primary control is focused programmatically, so Space and Enter work at once without a click.
- **Tarot in code.** Twenty-two scenes of about 8 lines each, over a shared set of 20 helpers (`glow`, `rays`, `starPath`, `moonCres`, `person`, `pillar`, `hills`, `cup`, `sword`, `wand`, `pent`, `tower`), and a frame, a numeral and a name plate. The trick that makes flat shapes read as tarot is the *palette per card* (two colours, the picture window a gradient of the first with a vignette inside it) and a gold double border with corner ornaments; the figures are a trapezoid, a circle and an arm line. `dev/gallery.html` draws every face and glyph on one page and was the only way to see that the wilted rose read as a stick figure and the tree as a person.
- **Small traps.** A `ShapeGeometry` with holes needs the uv scaled to metres by hand (`uv *= 1.25`) or a wallpaper stretches over the wall; `LatheGeometry` for a robe wants the profile as `Vector2(radius, y)` from the floor up and a `scale.z` of about 0.72 to be a person rather than a bell; a `PointsMaterial` cannot vary size per particle, so the particle system is a `ShaderMaterial` with `gl_PointSize = size * uK / -mv.z`; `new THREE.Color(...)` takes hex strings, so a sky palette in `#rrggbb` needs no conversion; `Particles` that are meant to live for ever fade in as `(1 - u) * 12 + 0.2` and so sit at 20% alpha unless the caller sets the colour buffer itself (the dust motes do).

## Game 122 Rainglass: a misted window as a byte grid, drops as lenses, and a melody quantised to the beat (2026-11-06)

A cozy lo-fi game in Canvas 2D: a drop of rain wipes a misted train window clear. See [game-122/game-plan.md](../../game-122/game-plan.md).

- **Wipe-to-reveal as a byte grid.** The mist is a `Uint8Array` (96 × 72, 255 = misted) in the pure sim. The view copies it into the alpha channel of a 96 × 72 `ImageData`, `putImageData`s it into a tiny canvas, and draws the frosted layer with `destination-in` against that canvas scaled up with smoothing on: the bilinear upscale *is* the soft edge of the wipe. A `fogVer` counter in the sim (bumped on every change) lets the view skip the upload and the composite on frames where nothing was wiped.
- **A blur that works everywhere.** `ctx.filter = 'blur()'` is missing in older Safari. Drawing the scene down to 40 × 30 and back up to 480 × 360 with smoothing gives a soft, cheap, portable blur, good enough for mist; a pale fill and a baked layer of condensation dots on top make it read as glass.
- **Drops are lenses.** A real drop shows the scene behind it upside down and squeezed. Clip a circle, `scale(1, -1)`, and `drawImage` a patch of the scene around the drop into it, then a dark rim gradient, a catchlight and a small caustic arc. Thirty of these a frame cost nothing in Canvas 2D, and it is what makes them look wet.
- **Exact save round trips by keeping the state quantised.** Saving a float mist grid rounded to bytes makes the restored game drift from the original; keeping the sim's own state in bytes (`Math.round` at write time) makes the round trip exact, and a run-length code (`[-count, value]` for runs) squeezes a half-wiped pane to about 7 KB of JSON. The simtest checks the grid and `fogSum` are bit-identical after a round trip mid-pane, mid-melt and on a postcard, and that both copies then play on identically.
- **A melody from the player's work, on the beat.** The sim emits a `chime` for every 0.7 square units wiped (deterministic, testable: the count matches the area wiped). The audio keeps a counter of pending chimes, capped at two so a burst can't pile up, and spends one on each free eighth note of the look-ahead sequencer, choosing the pitch from a slow seeded contour over the key's pentatonic. Wiping fast plays a run, wiping slowly plays a phrase, and it is never off the grid or out of key. Flow (sustained fresh wiping) adds drums, bass and a pad.
- **Relative touch steering for a small target.** On a portrait phone the 4:3 pane is 366 px wide and a finger on the drop hides it. A touch drag now moves a target that starts on the drop (re-anchored for each new drop), with gain 1.25, so you steer from the empty space under the window; when the target would leave the pane, the anchor is pulled along instead, so reversing direction responds at once. A held mouse button keeps direct steering (the drop follows the cursor).
- **A bot that sat on a curio.** The skilled bot headed for an unseen curio's centre and stopped there: its wipe disc was smaller than the curio, so the curio never reached 62% uncovered and the bot never moved again. It now targets the most misted cell inside the curio. The next bug was dithering between two targets with a heavy drop that could not climb back up; committing to a patch for 1.5 s, and letting a heavy drop run off when the mist left is above it, fixed it, and that is the very decision the slide exists to create.
- **Test snapshots after the pause, not before.** A browser test read the state, then clicked pause; the sim ran a few more steps in between and the "restored exactly" check failed on a correct save. Snapshot once the pause screen is up (the sim is frozen), and compare a restored game within a tolerance, since it runs on as soon as it loads.
- **A meter proves sound comes out.** An `AnalyserNode` on the master bus (connected beside the destination) and a `level()` that returns the peak of the last 2048 samples let the browser test assert that rain, keys and crackle are actually audible after the first gesture, not only that the audio code ran without throwing.

## Game 123 Atlas of Ink: a hold-and-release spell, ink that remembers how sure it is, and a map judged by being used (2026-11-06)

A cartographer's commission game in Canvas 2D: scry a hidden island onto parchment, then watch clients walk or sail what you drew. See [game-123/game-plan.md](../../game-123/game-plan.md).

- **A hold-and-release action needs three latched signals, not one.** The sim takes `{ a, r, h }`: `a` (pressed since the last step) and `r` (released since the last step) are edges that stay set until a step consumes them, `h` is the held state. A press and release inside one 8 ms step (or one slow frame) is `a && r`, and the sim starts the channel then casts it in the same step, so a quick tap is never lost. A new press clears an older unconsumed release so order is never reversed. Touch buttons that hold need pointer capture and `lostpointercapture` as well as `pointerup`, or a finger sliding off the button leaves the spell held forever.
- **A confidence map stops a rough pass spoiling a careful one.** Each inked cell stores how steady the cast that wrote it was; a cast only overwrites cells it is at least as steady about. Players can safely spam quick taps to fill gaps, can redo faded ink with a better cast, and the view can draw unsure ink pale for free. Test it directly: a full cast, then a tap on top, must leave the sheet unchanged.
- **Judge a map by simulating the person who uses it.** The adventurer and the ship plan with A\* over the *player's* chart (blank parchment costs a little too much, a found reef is a wall) and are then walked on the *true* terrain. A wrong chart fails the way a wrong map really does (water the chart called plains, a reef nobody found), and the result screen can replay the journey on the sheet. The test pair is a perfect chart (three stars from every client on every seed) and a chart that is perfect except for one lie (it must fail).
- **Compare like with like when scoring a route.** The planner treats the start and goal cells as cost 1; the efficiency score first compared that cost with a walked cost that counted the goal's real terrain, so a perfect chart on a forest goal scored two stars. Wrap the cost function the same way on both sides.
- **Generate commissions from the world, then prove them.** The world is rejected and rebuilt with a nudged seed unless it holds what a season needs (here, three ore veins and three shrines inside one 20 × 14 window; a lane between harbours with reefs on it). Sim tests then check every seed for all six commissions in order, a true route, targets inside their regions. Reefs are placed one at a time on the *current* cheapest lane between each pair of harbours, re-checking after each that a lane still exists.
- **A bot that plays like a player, not like a cheat.** The route bot never reads the true terrain: it runs A\* over its own sheet with blank parchment optimistic (cost 2), casts at the first uncharted stretch of that path, and sweeps the hidden zone with a hex lattice if the goal is still unfound. Skipping lattice points whose centre was already inked left gaps and the goal sometimes stayed hidden, so it sweeps everything.
- **A key that dismisses a screen must not also act in the game.** Enter on a focused "Begin" button is the browser's click *and* a queued key; a frame later the queue handed Enter to the game, which opened the hand-over dialog. Compare "was a screen open last frame" with "is one open now" at the top of the frame and flush the press queue on the change, before handling presses. The flip side, which a test has to respect: a key pressed in the very frame a screen closes is dropped.
- **A debug fast-forward must finish what the bot started.** `ff(6)` left the bot's spell half-held; the real input then said "not held" and released it half-focused, so a snapshot taken for a save round-trip test no longer matched. Let the helper run the held spell out before it returns.
- **Cheap parchment.** A baked radial gradient, ~400 soft radial blotches and a dashed graticule at device resolution look like paper; per-cell random rects look like a grid. A watercolour wash is a hash-jittered fill per cell with a 1 px overlap, hand-drawn symbols from three hash values per cell, and coastlines as short jittered segments wherever sea meets land.
- **Camera for a sheet bigger than the screen.** Scale is `max(fit, clamp(width / 28, 12, 16))`; when the sheet fits, centre it, otherwise follow the target with an exponential ease clamped so no wood shows. Snap on a new commission or screen size, and on a result follow the head of the client's journey instead of the quill.

## Game 124 Wrack & Wonder: seeded laws learned by experiment, a bot that only knows its notebook, and gates proved shut by a flood fill (2026-11-06)

A first-person survival and research adventure in three.js: learn a generated magic system by experiment, then use its effects to break a curse. See [game-124/game-plan.md](../../game-124/game-plan.md).

- **Generate the rules, not just the world.** Meanings, word order, reagent essences, opposed words, timing and colours all come from the seed. Puzzles target effects rather than particular glyphs, so every generated vocabulary remains solvable.
- **Keep research honest.** Instruments and casts are the only source of notebook facts; the bot plans from those facts and public observations rather than the hidden laws.
- **Prove gates with the real movement rules.** A flood fill over the same standability, slope and water constraints used by the route finder verifies inaccessible regions remain shut without magic and open when their flags change.
- **Use the tests to find view/sim edge cases.** Bolts pass through objects that cannot react to them; updrafts leave enough glide time to reach nearby ledges; neutral gallery lighting exposes character hair that hides faces in the game's darker scenes.

## Game 125 SEEDFALL: a year as the only clock, a station walked in the sim, and a bot that gathers by need (2026-11-08)

A narrative first-person HD-2D sci-fi adventure with idle terraforming, in three.js: walk a colony ship, drive bots on the planet below, splice genomes into strains, and research on game days, all within 365 days. See [game-125/game-plan.md](../../game-125/game-plan.md).

- **When the deadline is the game, idle means game days, not wall time.** Games 098, 110 and 115 run real time away through `step()`. Here that would let the year pass while the tab is closed, so nothing reads wall time at all: research, vats, harvesters and colonies run on `G.day`, which moves only while you walk the deck (1×, 4×, 16×), while a bot is down (a day per 30 s), or when you ask the Holo-table to wait until the next thing finishes. Terminals and dialogue pause it. One `advanceDays()` in quarter-day chunks serves all of them, the bot's `wait`, and the tests.
- **Put the first-person walker in the sim when the rooms are data.** The crew deck is a list of rectangles and door rectangles (`layout.js`); `fits(x, z, r)` is the walker's collision. The view builds walls from the same list, and `simtest` flood-fills over the walker's own rule to prove every room and terminal can be reached, then walks the real walker from the bay to the Holo-table. Terminals are just positions: `act({ t: 'use' })` opens whatever is in reach and in front of you.
- **A gathering bot must gather what the plan needs.** The first balance run took 240 days to build a Mk II: the bot always went to the nearest node (plants), so minerals never arrived. It now weights nodes by `needs(G)`, the shortfall against the next blueprint, the next generation and two research projects, and hunts creatures when animals are short. Only then did the balance table mean anything; tune the bot's judgement before you tune the numbers.
- **Terraforming that shows on the ground feeds back into play.** Each drop generates the zone from its seed *and* its current state: hostility sets the creature count, damage and whether they start fights; toxicity the hazards; barrenness the plants. The view colours the ground between dead and living palettes and plants flowers by fertility. The same number the Eden Index reads makes the next drop easier and prettier, so progress needs no explanation.
- **Generated walls were inside out.** Wall quads built per cell edge with hand-written vertex order faced outward, so from inside a room you saw straight through them to the stars and the *outside* of the next room's walls. `side: THREE.DoubleSide` on one merged mesh is cheaper than getting four winding orders right; write the normals yourself so the lit side is still the inside. Doorways also need lintels: a 2.8 m door between a 3.0 m corridor and a 6 m hangar leaves a hole above it otherwise.
- **Timer-driven fades stall under slow frames.** A black fade-in set on and removed with `setTimeout` plus a CSS transition left every SwiftShader screenshot black: the timer and the transition both wait behind second-long frames. Drive overlays from the wall clock inside the frame loop (`opacity = (until - now) / ms`).
- **A test that presses keys must wait for them to be consumed.** The press queue takes one key per frame, by design (game-074). At two frames a second, eighty Enter presses queued in five seconds were still being eaten long after the test had moved on, and closed the next terminal. `talkThrough()` now waits for `input.queue.length === 0` after each press.
- **Light the arms, not the scene.** A first-person bot's arms are sprites on the camera; in the dark zone the camera's own lamp sat 0.8 m from them and bloomed them white. Arms are unlit `MeshBasicMaterial`, `depthTest: false`, transparent so they sort after the hazard decals, and slightly dimmed in the dark.
- **Generated 2D art beside a code-drawn 3D world (fal).** The title, portraits, zone cards and endings were made with fal's Nano Banana 2.1 under one shared style instruction (HD-2D pixel art, no text), with each subject written from the game's own data, so 18 images read as one set. A character's moods are one base portrait plus *edits* of it (`nano-banana-2.1/edit`, "change only the face on the screen"), not five separate generations: the edits kept the shell, fins and background identical. fal's results live on `v3b.fal.media`, which a restricted cloud environment blocks; allow the media hosts, or the images can be generated but not downloaded. Ship resized WebP (portraits 320 px, cards 960 px, endings 1280 px, key art 1920 px; 876 KB for all 18) and keep the originals out of the repo. Once painted art covers a whole screen, stop rendering the 3D scene behind it.
- **Billboard toward the camera from the world position, not the local one.** TILLY's sprite sits inside a group that carries her position (and her light), so the sprite's own position is (0, 0, 0); `atan2(cam - b.position)` aimed her from the world origin, and anywhere but the far end of the deck she showed her back or her side. Every other billboard sat straight in the scene, so nothing else showed it. `face()` now uses `getWorldPosition` and subtracts the parent's world yaw; the browser test measures her facing (dot product of her world normal with the direction to the camera, 0.61 to −0.92 before, 1.0 after) from four places.

## Game 121 ARCANA WAGON v1.1.0: Meshy characters and fal art in a game that had none (2026-11-09)

- **fal draws the reference, Meshy builds from it.** A plain grey background, one character, a front A-pose with the arms out and the hands empty, feet in frame. One shared system prompt across all eleven kept them a cast; prompts built from the game's own `look` data kept them the same people the story already described. Meshy `image-to-3d` made a faithful textured mesh from each in about a minute (30 credits); `--pose-mode a-pose` and `--enable-pbr false --texture-resolution 2k` kept it light.
- **Raw Meshy meshes are far too big for the web, and too big for the rigger.** They came back at 340,000 to 930,000 triangles and 12 to 30 MB, and the rigger refuses over 300,000 faces. Simplify locally first (glTF-Transform `weld` + `simplify` to ~10,000, a plain JPEG texture so Meshy can read it), then rig that. The rigged result keeps the texture and 24 bones, and a skin-safe pass (no join, no position quantising; WebP texture and meshopt) took 11 models to 3.5 MB. The optimiser must not run `flatten`/`join` on a rigged file: it destroys the skin.
- **Pose a rigged model in the model's frame, not the bone's.** Meshy's bones have arbitrary local axes. `local = parent⁻¹ · R · parent · rest`, with `R` built from rotations about the figure's own x, y and z, makes "lower the arm 40°", "nod", "lean" the same three lines for every character. Measure each character's A-pose arm angle and hip height from its rest pose instead of hard-coding them.
- **A first-person table hides most of the body, so spend the effort on the head and the hands.** What shows is the face, the shoulders and where the hands rest. A sit pose with thighs forward and knees bent is cheap, and the guest then really sits on the chair.
- **Don't assume a model has loaded when the guest arrives.** Load at boot, build with the model if it is ready, otherwise build the code-made person and swap when the model arrives. A debug shortcut that plays the sim ahead of the renderer found this at once.
- **Software WebGL screenshots time out at the default 30 s once a scene has skinned meshes.** Give `page.screenshot` a long timeout and wait on state (`person.u >= 0.999`), not the clock. And a screenshot script that replaces the guest must remove the old one from the scene, or the old guest sits in the chair behind the new one.
- **Portraits can be cropped, not generated.** A 256 px bust cut from the character's own reference keeps the face on the dialogue box the same as the figure across the table, for free. Find the figure's bounding box from the plain background; hats wider than the head need a hand-tuned crop.

## Game 126 EMBERSPIRE: generated art and audio at scale, and an economy the bot broke (2026-11-10)

- **A whole art set from fal in under an hour, if the prompts come from the data.** Write the monster, hero and place tables first with an `art` line each, then build every prompt from them under one shared `system_prompt` (style, palette, "no text, no UI"). 93 images (70 monsters, 18 hero sprites, 15 portraits, 18 backdrops, 64 icons) read as one game. Pilot five images of different kinds before the rest.
- **Grids are cheap and mostly clean.** A 4x4 icon sheet or a 3x2 monster sheet at 2K costs one image. Two traps: a big figure (a mini boss "drawn larger") spills past its cell line, so search each cell with a margin and keep the figure whose centre is in the cell; and the model sometimes captions every figure, so blank that strip before cutting.
- **The model ignores "facing left" about a third of the time.** Seven of 34 characters faced away from their opponents; the user noticed before the tests did. Make a labelled contact sheet of every sprite and check facing by eye; mirror in the export (a `FLIP` list), not in the renderer. A browser test can't catch it.
- **Downscale generated pixel art to its own grid.** A 1024 px render of "16-bit pixel art" has art pixels about 8 px wide; box-filtered to ~100–230 px and drawn with nearest-neighbour on a 640x360 canvas it reads as true 16-bit at a few KB a sprite (3.5 MB for the set).
- **Consistent upgraded forms come from edits.** `nano-banana-2/edit` from the base sprite ("same character, pose and framing, now in …") kept all nine heroes recognisable in their evolved classes.
- **Large MCP results land in a file: parse it with a script.** `wait_for_jobs` on 32 jobs overflows and is saved to disk; a small script that reads it and downloads by request id kept ~150 KB of JSON out of the conversation.
- **ElevenLabs needs its download host allowed.** Generation goes through the connector, but `elevenlabsusercontent.com` is fetched through the network proxy (403 until allowed). Music duration and "instrumental" can only be set on a node (`creative_add_flow_node` with `model_parameters`, then `creative_run_flow_nodes`), not through the one-shot generate call. An effect asked for "about 1 second" came back 14 s long: trim in the pipeline.
- **One voice take per character, cut at the pauses.** All of a character's lines in one `eleven_v4` take separated by `[long pause]`, then split at the n−1 longest silences (ffmpeg `silencedetect`): 15 calls for 34 lines. Rate-limit voices in battle (one at a time, a chance per skill) or it turns into chatter.
- **Music through `<audio>` routed into Web Audio.** `createMediaElementSource` into a gain keeps the page-audio mute for hidden tabs and allows crossfades; keep the synth as the fallback when a file fails, and test that a theme is actually playing (`!el.paused`).
- **The bot found the economy broken on its first run: floor 79 on day 5.** Gear scaled with the floor while levels lagged, so gear carried the party; idle errands paid hundreds of kills' worth of experience; prices grew slower than income. Compare every growth curve against the enemy curve (`1.045^f` vs heroes `1.022^L`), put every price on the same `goldScale` as income, and add a sink for late gold. A lazy bot (no recruits, no forge, no skills) stalling at floor 9–19 while the diligent one reaches 50+ is the proof that the systems matter.
- **Real time enters a pure sim as numbers.** `act(G, { t: 'idle', now })` and `act(G, { t: 'daily', day: '2026-11-10' })`: the sim never reads the clock, the tests pass any time they like, and a missing day resets the streak by date arithmetic, not by `Date.now()`.
- **A queued Escape closes the next screen.** Presses are consumed one per frame, so a test that presses Escape and immediately opens another building sees the new one close. Wait for the first screen to close before the next action (the game is right; the test was too fast).
- **Sprites on a painted backdrop must stand on its *near* floor, with a real contact shadow.** EMBERSPIRE's first layout put the front hero's feet at y 236 of 360, on the strip of floor at the foot of the far wall; against the backdrop's perspective the whole party read as floating. Measure where each backdrop's walkable foreground starts (about y 255 in all ten), keep feet below it, draw a two-layer shadow (a soft wide ellipse and a dark core) under the feet, and don't bob walkers: only fliers hover, a fixed height above a fainter shadow. The user spotted it from one screenshot; no state test would.

## Game 127 The First Dragon Prince: a scene runner in the sim, a voiced script cut by alignment, and ffmpeg that hangs (2026-11-10)

- **Put the visual novel in the sim as data plus a tiny runner.** Scripts are arrays of lines (`'isolde.happy: …'`, `'@bg varre'`, `'@fx aff.isolde+5'`, `'@if partner goto taken'`, `{ choice: [...] }`) and `scene.js` walks them, applying effects and keeping the stage (backdrop, CG, music, who stands where) in `G.scene`. The UI never interprets a script: it renders `G.scene.stage` and `G.scene.cur`. A save holds only the scene id, its arguments and the line pointer; the script is rebuilt by id after loading, so mid-scene saves just work and the test can load at every line of every scene.
- **Replays run on a sandbox.** The album starts a fresh `newGame`, then `beginScene(..., { replay: true })` on it; replay skips `@fx` and choice effects, so watching a scene never touches the real save, and the browser test checks exactly that.
- **Cut a voiced script by alignment, not just the longest pauses.** EMBERSPIRE split each take at the n−1 longest silences. With 501 lines in 34 takes of up to 32 lines, six takes had a pause inside a line about as long as one between lines, and whole runs of clips shifted by one. A dynamic programme that picks n−1 silences in order, scoring each segment by how close its length is to what its text predicts (characters ÷ the take's rate) plus a bonus for the pause it cuts at, put every clip within 0.54–1.8× of its predicted length. A shifted clip would show up at 0.3× or 3×, so that band works as the check.
- **Name clips by a hash of speaker and text.** `voiceKey(who, text)` (FNV-1a) means an edited line loses its clip instead of playing the wrong words, and a generated manifest (`js/voices.js`) keeps the game from requesting files that don't exist (a 404 fails the browser test).
- **ffmpeg 6.1 can deadlock on a filter chain.** `silenceremove,areverse,silenceremove,areverse,loudnorm` with any output resampling sat at 0% CPU forever; the first pipeline run burned half an hour on one sound effect. Each filter alone was fine. Pass `-nostdin` and a `timeout` to every subprocess, and do trimming and silence detection in numpy so ffmpeg only decodes, normalises and encodes.
- **Measure the HUD instead of guessing its height.** On a 390 px phone the HUD wraps to two rows and covered the panel's heading; `--hud-h` set from `offsetHeight` on layout and every render fixed the panel and the toasts at once.
- **Crop wide portraits, don't shrink them.** A butler holding a tray is twice as wide as a boy; with `max-width` on the figure, he came out half the prince's height on phones. Fixed height, `overflow: hidden` and a centred image keep everyone to scale.
- **A debug hook that fast-forwards must drain events before resetting UI state.** `toEnding()` cleared the result queue and then flushed eight years of `period` events into it, so the ending scene sat hidden behind a result card. Flush first, then clear.
- **`inset: 0` does not stretch a `<canvas>`.** It is a replaced element, so it keeps its intrinsic width; a resize that reads `getBoundingClientRect()` and writes `width` back grew the ember overlay to 1200 px on a 390 px phone. The repo smoke test's phone run caught it. Give overlay canvases `width: 100%; height: 100%`.
- **One redraw path, or a blank screen.** The UI's panel buttons redrew only the panel; main.js's `refresh()` was the only thing that drew the VN layer. Pressing Continue on the month's last result started a month that opens with a story scene, the panel hid itself as it should, and nothing drew the dialogue: a bare backdrop (found by playing, not by the tests). Every redraw now goes through main. The browser test had skipped that click by pressing Tab, which does nothing while the box is hidden, and an unchecked helper hid it; it now clicks the last Continue and asserts the dialogue box appears, and it fails on the old code.
- **See-through parts keyed off magenta need unmixing, not despill.** Chroma keying left the expedition creatures' steam, mist and spark rings opaque and lilac (game-127 v1.1.0): the model paints a translucent part as the subject blended with the key behind it, and the flood fill never reaches it. Treat any pixel whose hue is near the key as `a·v + (1−a)·K` with a neutral subject colour v: the key's share `1−a` is the pixel's magenta cast (`min(r, b) − g`) over the key's own cast; drop the alpha by it and set the colour to `g / a`. Limit it to hues near the key (`|r − b|` small) so coral and skin survive. And fade the alpha near the frame for subjects the model let run off the image.
- **Put the creature where the choices aren't.** An encounter card at the top hid most of the monster; dropping the card to the bottom and sizing the creature to the space between the HUD and the card's measured top works on desktop and portrait phones, and on short landscape screens the creature moves beside the card instead. The browser test checks the image is loaded, at least 100 px tall and clear of both, after the entrance animation (which starts 26 px low on purpose).


## Game 128 Gemheart Saga: a fluid real-time match-3 board in a pure sim, key colours that eat gems, and fights tuned for the human-speed bot (2026-11-11)

- **A real-time match-3 board fits the sim/view split if each tile keeps a slot and a float row.** `B.cells[r*w+c]` is the tile whose resting slot is (c, r); `tile.y` is where it is drawn and falls toward `r`. A tile is *settled* when `y === r`, it isn't clearing and isn't mid-swap; matches are found only among settled tiles, gravity compacts each column from the bottom but stops at a clearing or swapping tile, and refills spawn above the highest falling tile. That one rule gives "swap anywhere while other columns cascade" for free, keeps the whole board plain JSON (a save round trip mid-cascade plays on identically) and lets the bot and the tests drive it in Node ([board.js](../../game-128/js/sim/board.js)).
- **Report every gem the board resolves into an out-queue, and let the battle turn it into effects.** The board knows nothing about damage; it pushes `{ k, n, chain, blast, special }` for each match group and blast, and `stepBattle` drains it. Blasts from line, bomb and prism gems go through the same queue, so a skill that clears columns pays out exactly like a match ([battle.js](../../game-128/js/sim/battle.js)).
- **Tune a real-time puzzle for the human-speed bot, not the perfect one.** The first pass had 70 hp foes and 3-second fights for the skill-1 bot (0.7 s reaction, best move). Fight length scales steeply with reaction time and move quality: at the same numbers the skill-0.6 bot (1.5 s, a random move a third of the time) took 3–4× longer and the skill-0.4 bot lost a fight in six. Pick the band for the ~0.6 bot (20–35 s here) and accept that a perfect player crushes normal foes in under 10 s; assert both in the balance table.
- **Print *why* the village stalled at the end of a campaign.** The bot finished every tale with 17,000 unspent gold and a Town Hall stuck at 2; `buildBlock()` for each building said "Needs more wood" nine times. Battles now pay a share of the common materials whatever the region. One line of output found what a table of averages hid.
- **Pick each sheet's key colour against what is on it, and move the odd item to another sheet.** Magenta eats violet and pink, green eats emerald, so the gem sheet went on green with the emerald moved to a magenta sheet, gear went on magenta with the violet mantle redescribed as midnight blue, and charms were split between sheets by colour. The model still ignored the key once (the Sovereign came back on near-white); the cut-out's generic "distance from the border colour" branch handled it ([prompts.mjs](../../game-128/dev/art/prompts.mjs)).
- **Don't put names in quotes in an image prompt.** The first skill-icon sheets were described as `(1) "Lantern Flare": …` and came back with the names lettered across the tiles. Describe only the picture, and say "absolutely no words, names, labels or captions anywhere in the image" in the prompt itself, not only in the system prompt.
- **Judge facing at full size, and look again after mirroring.** A mage whose body leaned right while her face turned left was mirrored by mistake and ended up facing away from the foe; the first in-game screenshot showed it.
- **An estimate is not the bill.** ElevenLabs' `estimate_only` priced the six music tracks at 8,057 credits; the run charged 4,395. Estimate to catch a mistake in duration, but don't plan the budget on it.
- **Export pixel art larger than it is drawn, and scale it down once.** v1.0.0 exported 150–240 px sprites and blew them up with nearest-neighbour scaling; players called the battle "too zoomed and pixelated". v1.1.0 exports about twice the drawn size and filters each picture down *once* to its device-pixel size, caching the result, then draws it 1:1 every frame ([battle.js](../../game-128/js/view/battle.js) `scaled()`). Filtering big art with `imageSmoothingQuality = 'high'` every frame made SwiftShader's GPU process fall so far behind that `page.screenshot` timed out while `requestAnimationFrame` still reported 60 fps. If screenshots time out but rAF is fast, look at GPU raster (a CDP trace of `RasterDecoderImpl::DoEndRasterCHROMIUM`), not at your JavaScript.
- **A once-a-second DOM refresh should swap in only what changed, and an idle canvas should not be cleared every frame.** Rebuilding nine building cards from atlases every second, under a full-screen CSS `filter`, plus a hidden canvas cleared at 60 fps, was enough to stall software rendering late in a test run. Build each part off-page, compare `innerHTML` and replace only on a difference; skip the refresh while another screen covers the view; clear the canvas once when the battle ends.

## Game 129 HOLLOWDEEP: a blobber in a pure sim, grid sheets from fal, a voiced cast from ElevenLabs, and a softlock the bot found (2026-11-12)

A first-person dungeon crawler (Wizardry / Etrian Odyssey) in three.js with fal art and ElevenLabs music, effects and voices.

- **A floor is a pure function of (seed, floor); only what the party changed is saved.** `getFloor(seed, n)` rebuilds
  the maze on load; `G.floors[n]` keeps the cells seen (a bitset of 32-bit numbers, JSON-friendly), chests opened and
  the reaper's position. A save of a 40-floor game is a few KB, and the simtest proves every floor generator property
  over 60 seeds × 45 floors without touching a save.
- **Prove a guardian gate both ways.** The down stairs go in the farthest dead end, so their one open neighbour is the
  guardian's cell. The test floods the floor twice: with the guardian's cell open the stairs are reachable, with it
  blocked they aren't (sufficient *and* necessary, as in game-080 and game-124). Rooms and loops are carved after the
  stairs are chosen, with a 2-cell exclusion ring so a loop can never open a way round.
- **Monster strength has to follow the absolute depth, not the stratum's base stats.** The first pass scaled monsters
  only within their stratum; heroes grow about 11× by level 36 (level plus gear tiers) while the hand-written stratum
  bases only grew ~3.6×, and the bot's party lost 2–3% HP a fight. The fix was `(1 + 0.07 (floor − 1)) × 3.4^pass` on
  every monster and ×3 health; the balance table showed it immediately. Measure "HP lost per fight" *and* "fights per
  trip": in-battle healing hides the first, so the second is what tells you there is attrition.
- **The bot found a softlock no rule forbade.** A party with less gold than a night at the inn and hurt members could
  neither heal nor earn: it climbed to floor 1, turned home at low HP, could not rest, and looped 16,000 commands.
  Wizardry's answer works: free stables that give back half. A test now checks a broke party can still rest.
- **A "reckless" bot has to actually take risks.** Diving earlier (`dare`) and sloppier battle commands (`skill`)
  changed nothing because the bot still turned home at 45% HP. A `nerve` setting (how hurt before it retreats) made the
  reckless bot wipe 8–16 times to the careful bot's 0–5, and the band became a meaningful test.
- **fal grid sheets save requests, and bring their own artefacts.** 2×2 and 3×2 sheets at 2K came back with each cell
  at about 1K quality (23 requests for 57 sprites, 16 textures, 18 portraits, 9 backdrops and 2 icon atlases). But one
  sheet drew black lines between cells, one captioned each portrait with its role, and one numbered its cells in the
  corners, all with "no text, no grid lines" in the system prompt. `scrub_lines` paints over near-black runs near cell
  boundaries; captions and numbers are cropped per sheet. Expect one of these per batch and check a contact sheet.
- **Glowing creatures on a magenta key come back with a lavender rim** (the glow blends into the key). A wider despill
  band did not remove it; a targeted pass that drops magenta-tinted pixels near the edge, applied only to the sprites
  that glow, did, without bleaching the genuinely purple monsters.
- **Make wall and floor textures tileable on export:** blend the tile with a copy shifted by half, weighted to the
  centre, so the seams land where the copy is in charge. Cheap, and the painted textures tile along a corridor.
- **Replacing a three.js texture's image with a larger one after it was uploaded** (a 64 px placeholder canvas swapped
  for the 512 px painting) logs `GL_INVALID_VALUE: glTexSubImage2D: Offset overflows texture dimensions` and keeps the
  placeholder. Load the real texture with `TextureLoader` and swap in a fallback only on error.
- **A PS2 look is mostly resolution:** render into a buffer about 448 lines tall (`setPixelRatio(448 / height)`) and let
  the browser scale it up smoothly, plus Lambert lighting, fog in the area's colour and a vignette with faint scanlines.
  Offer a sharp mode in settings.
- **ElevenLabs: set `duration_seconds` on every effect** (game-126's lightning crack came back 14 s long without it),
  and **download as soon as a run finishes**: the signed `elevenlabsusercontent.com` links expire in a few hours.
  One `eleven_v4` take per character with lines split by `[long pause]` cut cleanly at the n−1 longest silences for all
  28 characters. Music cost 900 credits a minute; effects 2–8 each; 95 voice lines about 7,700.
- **A CSS transition on `background-image` makes `getComputedStyle` report the old image for a moment.** A browser test
  that checks a backdrop changed should read the element's inline style, not the computed one.
- **Coming back from the dungeon should land on the town square, not the last shop you were in.** The gate is the last
  place you visited before going down, and showing it again on return hid the square's buttons from the test.

## Game 130 Starbase Spooky: an edutainment adventure for pre-readers, a story queue in the sim, and hotspots on generated rooms (2026-11-12)

- **A point-and-click adventure fits the sim/view split as commands plus a story queue.** `act(G, cmd)` takes `tap`,
  `walk`, `go`, `next`, `answer`, `pick`, `solve` and `hint`. Everything the game says or asks is a step in `G.queue`.
  Blocking steps (`say`, `ask`, `ded`, `puzzle`, `night`, `end`) wait for the player; `do` steps (finish a job, give an
  item, find a clue, change room) run at once. Kit can only walk while the queue is empty, and `step()` only moves him,
  runs the light shows and counts down to spooky moments. The whole game is then plain JSON, a save mid-sentence
  reloads onto the same line (`deserialize` re-emits the front step's event), and a bot plays all five days in Node
  through the same commands as a child ([game.js](../../game-130/js/sim/game.js)).
- **For players who can't read yet, read the answers aloud in the order the buttons show them.** Each question's voice
  line ends "Is it... Earth? Jupiter? Or Mercury?". The data therefore keeps answers in display order with an `ok`
  index instead of shuffling them per game, and a test checks the right answer is spread over all three buttons
  (5/8/7). Colour the buttons and number them (1 2 3), so "the blue one" and "two" both work.
- **One "objective" function serves Orby's hints, the job list's marker, the bot and the tests.** It returns the first
  unfinished job whose prerequisites are done, or bed. Jobs gate each other with `after: [...]`: the goo shows only
  once the garden lights are fixed, and the footprints only once the Glow-o-Meter is handed over. Because the bot plays
  by the same function, a softlock in the gates shows up as a stuck bot in `simtest` (`idle > 60 s`).
- **A double tap on ▶ can land on the answer that just appeared under the finger.** The quiz box replaces the dialogue
  box in the same place, so a child's second tap answered the question; the browser test found it as a flaky "wrong
  answer". Answers now ignore clicks in the first 0.4 s after a question appears, and lines can't be skipped in their
  first 0.25 s ([ui.js](../../game-130/js/ui.js)).
- **A spooky-moment timer should count listening time but only fire when the player is free.** At first it counted
  only free-roaming time, and the perfect bot (which listens to nothing) never saw a ghost in a whole game. Now the
  clock runs all day, and a moment fires only when nobody is talking and Kit isn't walking. The balance test gives the
  bot 2.5 s per line to model listening.
- **Place hotspots on generated rooms by eye, on a labelled grid.** fal places objects wherever it likes. The prompts
  name a layout ("comms console on the left, station map on the right wall"), and then each export is drawn at 2× with
  a 40 px grid and numbers ([dev/art/README.md](../../game-130/dev/art/README.md)). Rooms come out with characters in
  them unless the prompt says "The room is empty: no people, no characters, no aliens, no robots". Screens and signs
  grow words unless it says "simple shapes and glowing graphs, never any writing".
- **Paint over stray letters with the median colour of a ring around them.** The station map came back with an A–G
  label beside each module. A fixed sky colour left a dark square on the Earth under "D"; the ring median matches the
  sky or the planet, whichever is behind ([export.py](../../game-130/dev/art/export.py) `SCRUB`).
- **When fal reports `balance_exhausted`, stop and tell the user.** Don't retry. After they top up, a readiness check
  can say "ready" while generation is still refused for a minute. Submit again with new submission keys once they
  confirm: the first try after the top-up failed, and the next worked.
- **Give the dialogue its own strip under the picture whenever the screen is tall enough.** Overlaying it hid Kit and
  the visitor during every quiz. A 16:9 picture shrunk to leave a 130–180 px strip still fills a desktop. Only short
  landscape phones (under 480 px tall) overlay the box.

---

## Game 131 Fray & the Spiral Isle: a walkable height function, a blind helper as a text-map minigame, and three asset services in one session (2026-11-12)

A peaceful first-person exploration game in the sim/view layout, with fal art, Meshy models and ElevenLabs audio. What the next game should know:

- **An open island can be a pure function.** `rawHeight(x, z)` is baked once into a 1 m grid; "can a body stand here" is dry, not steep, not in a tree. Cliffs and the sea then need no wall data, the view draws the same heights, and the proofs flood-fill with the mover's own rule. The simtest proves each gate both ways: the highlands cannot be walked to from the beach, and can from the top of the vine.
- **Check a lattice edge at quarter points, not its middle.** Symptom: the bot stood still beside a tree for an hour of game time. Cause: both ends and the midpoint of a 1 m lattice edge were standable, but a tree pinched the path just off the middle. `edgeOpen()` samples 0.25, 0.5 and 0.75, and the bot uses the same check when it picks its next node.
- **A bot that re-plans only when state changes must count a same-zone portal as a change.** Symptom: it climbed the vine and stood at the top. Cause: its plan key (zone, flags, items) was identical on both sides of the cliff. It now drops its plan whenever it uses something.
- **A helper who goes where you cannot can be a tiny text map.** Each tunnel is six lines of text; Fray moves a cell per command and the lines she speaks are derived (a wall, a warmer or colder hum from a breadth-first distance to the goal). The same data draws the "echo map", is solved by the bot with a BFS, and is proved solvable in the simtest. Seven tunnels cost about a hundred lines.
- **Write riddles as data the test can read back.** The two chime orders are hinted by inscriptions in compass words; the simtest turns the words back into chime ids from their positions and compares with `seq.order`, so a map edit cannot quietly break the clue.
- **Swapping a three.js texture's image needs `dispose()` first.** Symptom: painted textures never appeared, with `glTexSubImage2D: Offset overflows texture dimensions` warnings. Cause: r165 allocates immutable texture storage, so a 64 px stand-in canvas cannot be replaced by a 512 px image. `t.dispose(); t.image = img; t.needsUpdate = true` reallocates.
- **Meshy `--model-type smart-topology --target-polycount N` returns a game-ready mesh** (2,000 to 12,000 triangles, 15 credits) straight from a fal reference render, so no local decimation is needed before rigging; `rigging create` then gives a walking clip (`result.basic_animations.walking_glb_url`). gltf-transform (WebP textures at 1024, quantize) takes each GLB from ~3 MB to 0.2–0.5 MB. Give every model a code-built stand-in and swap when the GLB arrives.
- **Only request files that exist.** A 404 for a missing clip is a console error and fails the browser test. `process.py` writes `js/audio-files.js` (the set of clips); the audio engine checks it, borrows a neighbouring track for a place without one and synthesises missing ambience.
- **ElevenLabs: price the whole plan before running it.** Voices cost about a credit a character (11 takes were 11,400 credits) and the account ran dry mid-batch, failing music and ambience that were queued after them. `creative_get_flow_run_status` also echoes every prompt twice, so poll long voice takes in small groups and download as soon as a take completes.
- **Naming a voiced character is expensive to undo.** The goblin was renamed after recording; seven narrated lines said the old name and had to be recorded again as a new take that overrides the old lines (process takes in name order, later wins). Settle names before recording, and keep names out of lines where a pronoun will do.
- **A content filter can decline one painting in a set.** Do not resubmit it reworded; compose that card from art you already have (here, the hearth's prop render on a warm ground) and say so in the art README.
- **Cards that are part of the sim sit above the touch deck.** The ✋ button is under the card overlay on a phone, so the card's own Continue button is the control; the browser test taps that.
- **Generated models next to code-built shapes look like placeholders next to finished art (v1.1.0).** Symptom: the owner's first note after release was that the Meshy characters were high quality and the trees and ruins were blocks. Mixing two levels of finish is worse than either alone: if the heroes are generated, generate the scenery too, trees first (they fill the view). Meshy's `text-to-image` then `image-to-3d` runs entirely from a shell script, 28 models in about ten minutes with six in flight; a tree at 1,300 triangles instances well.
- **Face a landmark back along the path that reaches it.** Every island prop faced south, so some were met from behind. `facePath()` uses the same `PATHS` table that keeps trees off the trails.
- **Meshy's painted greens are dark under ACES.** Lift the hemisphere fill and multiply the canopy material's colour (1.45 here) rather than repainting.
- **Draw Meshy models single-sided, or thin parts z-fight (v1.1.1).** Symptom: a patch of the oak's leaves flickered between two textures. Cause: Meshy closes thin geometry with two faces back to back in exactly the same plane and exports `doubleSided: true`, so both faces of each pair are drawn from either side and fight. Every model had some (the oak 15 pairs, a tower 234). Set `material.side = THREE.FrontSide` on load; look for hollow parts afterwards (there were none). SwiftShader screenshots at a distance never showed it: scan the geometry instead (`game-131/dev/assets/unfight.mjs` finds coplanar overlapping triangles and says which way each pair faces).
- **A quality switch for tests has to track the art.** After the trees became models, `q=low` still drew 350,000 triangles and a browser-test step timed out one run in three under software rendering. Low now draws a third of the trees.

- **An adventure needs walking between rooms and an inventory on screen at all times, not only in a map.** v1.0.0
  had a station map behind a small corner button as the only way between rooms, and items lived only in a tab of
  the Notebook. The owner's verdict was "navigating from room to room is almost impossible, and where is the
  inventory panel?". v1.1.0 adds:
  - a toolbar under the picture: ◀ *room* · *You are in the …* · *room* ▶, a backpack strip, then the tools;
  - door arrows at both edges of every room;
  - a ring order for the rooms;
  - an `exit` command that walks Kit out one side and in the other;
  - a glow on whichever side leads to the next job.
  A bot that travels only by side doors proves the game can be finished without the map
  ([game-130 v1.1.0](../../game-130/js/ui.js)).

## Game 132 Giant's Vault: an action RPG in a pure sim, a bot that kept getting stuck, and three asset services with a token budget (2026-11-12)

*An isometric loot ARPG (three classes, dual masteries, 21 skills, a loot pet, three acts, endless rifts) built from a six-pillar design brief. Every stall below was found by the bot in `simtest.mjs`, and each one would have stopped a person too.*

**Movement and the bot**
- **Centre-line line of sight is not a walkable path.** `los()` samples the centre line; a body 0.42 m wide still catches the corner the line slips past, so a mover that walks straight when it "can see" its goal stops dead against a wall, forever. Steering decisions use `clearPath(A, x0, y0, x1, y1, r)`: the same test along three parallel lines a radius apart. The flow field takes over whenever it fails (`js/sim/world.js`).
- **A projectile needs a lane as wide as itself.** A Spark Bolt (0.35 m) fired at a monster the bot could see clipped a corner every time, and each cast rooted the caster for 0.55 s, so the Stormcaller fired 3,895 bolts into one wall. The bot only shoots along a `clearPath` lane as wide as the bolt, and walks otherwise.
- **Everything placed at runtime goes on floor.** Loot sprayed in a spiral round a dying monster landed in walls; the bot (and a person) walked at it forever. A rift's way home, opened beside the player, landed in a wall too. Drops use `lastFit` from the source along the offset; added features search a ring of `fits` spots.
- **A give-up timer must not reset when the goal changes.** The bot dithered between two goals each step, so a per-chase timer that restarted on every switch never ran out. Time is kept per goal id (`bot.time[id]`).
- **Never give up on a boss, and never spawn one without a spot that fits.** The 8-second give-up rule also dropped a rift Guardian that blinks and keeps its distance, leaving the bot nothing to do. Separately, the Guardian's spawn loop kept its last (unfitting) candidate when none of 16 fitted, putting a 1.6 m boss's centre inside a wall where no flow field reaches. Bosses are exempt from giving up; spawns search outward and fall back to a spot that fits; click-to-move toward a wall cell steers to the nearest floor cell.
- **Size a goal from what the level holds.** A rift needed 120 points of kills; small rifts held less, so the bar could never fill. The bar is three quarters of the rift's own population, computed after it is populated.

**Saving**
- **An `undefined` key changes save key order.** The bot tried gear on with `equip[slot] = id`, then restored `equip[slot] = old`, leaving `undefined` keys that JSON drops. Later that key was re-added at a different position in the loaded copy, so `JSON.stringify(serialize(a)) === JSON.stringify(serialize(b))` failed on identical games. Restore by `delete` when there was nothing; keep the strict comparison.
- **The view must not try gear on the live player.** The tooltip's compare line called `recompute(G)` with the item swapped in, which clamps life to the new maximum. It now recomputes a `structuredClone` of the player.

**Input**
- **Flush on close, not on the next frame.** Flushing input on the first running frame after a menu closed (to swallow the key that closed it) also ate any key pressed between the close and that frame, so `T` right after Resume did nothing. The flush now runs in the UI the moment the last screen closes (`ui.onResume`).

**three.js and Meshy**
- **A NaN in a group's position hides the whole model, silently.** The player's actor record lacked a `bob` field the code gait reads before the GLB loads, so `position.y` became `NaN` and the hero never drew. `Box3.setFromObject(g, true)` returning nulls was the clue.
- **Cloned GLTF models share materials.** A hit flash on one Bone Thrall lit up every Bone Thrall. Clone materials per instance when a model is placed (`js/view/models.js`).
- **Quantised skinned meshes report a ±1 geometry box.** After gltf-transform `quantize()`, a skinned mesh's own bounding box is the quantised range; the scene's box (`Box3.setFromObject(scene)`) still gives the right height to scale by.

**Generated media within a context budget**
- **fal's replies are large.** Each `submit_jobs` of 8 images echoes the full recipe and three signed URLs per job (~20k tokens). Submit the 2D art there, then call `wait_for_jobs` with all the request ids at once: the reply overflows to a file, and a short script (`grab.py` pattern) downloads every image. For the 26 Meshy references, Meshy's own `text-to-image --ai-model nano-banana-pro` chained straight into `image-to-3d --input-task-id` costs no context at all; `game-132/dev/assets/meshy-batch.mjs` runs the whole set six at a time and journals task ids so a rerun never pays twice.
- **"Leave empty space for the logo" paints a black box.** Ask for what should be there ("the shadowy cavern ceiling far above, dim and calm").
- **Meshy's device login expires** (`oauth_timeout`, exit 8) if nobody approves within about 15 minutes; start it in the background, post the code, and run it again for a fresh code if it lapses. 704 credits made 28 models and 10 rigs.
- **An ElevenLabs music generation can fail** with "an unexpected error"; don't resubmit without asking (it charges again). The rift track worked on a second try, when the user asked.
- **One speech take per speaker, cut at its longest pauses.** Ten boss and narrator lines as ten generations cost more and drift in tone; one take per speaker with `[long pause]` between lines, split by `silencedetect` at the n−1 longest silences, keeps the voice consistent. Check the margin: a narrator pauses about 1.1 s after a card's title and 1.4–1.6 s between lines, close enough that a slower read could cut in the wrong place. Build the lines from the game's own data (`takes.mjs` reads `CARDS` and each boss's `taunt`/`death`), and keep a way to re-record a few lines (`take-narrator.intro+act3.mp3` replaces only those clips): a rename in the story meant three narrator lines said a word the game no longer uses.
- **Audio started by a synthetic `element.click()` has no gesture.** The browser test picked a class with `el.click()`, so no `pointerdown` ever created the AudioContext and the narrator couldn't start. Real players always tap; the test now uses a real mouse click, and a card shown before the first gesture is read once the context starts.
- **A Meshy animation GLB carries the whole model again.** Keep only the bones and the clip (`strip-anim.mjs`, about 80 KB each instead of a megabyte) and play it on the model already loaded: track names are bone names, so it binds to the same skeleton.

**Rigging a quadruped without Meshy**
- **Meshy's auto-rigger and its animation library are humanoid only**, so a four-legged pet stayed a static model with a code bob. A small gltf-transform script rigs it instead: joints at landmarks read off a side profile of the mesh (top, belly and the four foot clusters per slice), weights from distance to each bone, and clips baked as quaternion keyframes (`game-132/dev/assets/rig-quadruped.mjs`). Keep a leg's vertices to that leg's bones (by side and front/back band), or a stride drags the opposite leg along. Use a softer falloff in the body than in the legs: the sharp one tore a notch at the tail root when the tail swung. Bake the mesh node's transform into the vertices first (a skinned mesh's own transform is ignored by the spec), and `quantize()` afterwards: it folds its scale into the inverse bind matrices.
- **Landmarks differ per animal; the rest of the rig doesn't.** The Gorehound (a hyena: shoulders a quarter higher than the hips, the head slung below the back, legs splayed twice as wide as Ember's) needed only its own joint positions and leg bands from its side profile; the skeleton shape, the weighting and the clips were shared.
- **A code gait that set a transform every frame was also resetting it.** Ember's downed pose tips her over by `rotation.z`; the old code gait wrote `rotation.z` each frame, so she stood up on her own when revived. The rigged path didn't touch it, and she ran on her side after a revive (reported by a player). When one path stops writing a value, whatever another path left there stays: reset it explicitly.
- **Pace a quadruped's walk clip by eye, not by foot speed.** Matching Ember's feet to her 6.6 m/s would cycle the trot every 0.2 s, a blur; about 0.5 s reads as a fast trot from an ARPG camera, and nobody sees the slide.

**Touch in town**
- **A touch layer above the HUD must leave room for the HUD's own buttons.** The "Tap: talk" prompt lived in the HUD (z 10) and the touch deck (z 20) sat over it; on a portrait phone the skill-button cluster covered the prompt, so the shop could not be opened by touch at all (reported by a player). The browser test tapped the HUD buttons it knew about but never the prompt, and on a phone never talked to anyone. Give a context button its own layer above the deck, and test every way into a panel on every input.
- **Every click target needs a touch path.** A person in town opened on a mouse click (ground-picked near their feet) but a finger on them did nothing. Taps now pick by screen distance to the thing's middle (a person is tall; their head is a metre and a half from their feet on screen), and a quick tap inside the floating stick's zone (which covers the lower-left of a portrait screen) counts as a tap on the world, not a walk.

**Telegraphs and the skill dial**
- **A dodge dial only shows when there is enough to dodge.** A skill-0.4 bot that missed 60% of the red rings died as often as the perfect one, because almost all ARPG damage is plain melee. Elite heavy blows (every third swing, behind a ring) and sidestep-able slow projectiles gave the dial something to act on, and the test measures it directly: the share of damage taken that could have been dodged (44% perfect, 56% weak). Deaths alone are too noisy over 18 runs.
- **A cast lock beats any telegraph shorter than it.** The perfect bot still ate rings: each one appeared while it was locked in a 0.5–0.7 s attack, against a 0.6 s warning. That is a rule a person plays by too (committing to a swing), so the bar compares the two bots rather than asking the perfect one for zero.
- **A test that changes the world must clean up after itself.** The browser test made one monster unkillable for the fight checks, then let the bot play on: on one seed in nine the immortal monster followed the bot and pinned it below the level bar. On the phones, a rare pack next to the level-1 hero killed it now and then, and the death screen covered the buttons the test tapped (the "intermittent landscape phone failure"). The test now removes the dummy and clears nearby packs, and a timed-out check prints mode, screens, life, level and area, which named the cause at once.

## Game 133 Lanternhall: a guild-desk visual novel, one bot route per ending, expression sheets from fal, and an event that lost its name (2026-11-13)

[game-133](../../game-133/) is a DOM visual novel with mini-games, built on game-127's scene runner. What the next game should take from it:

- **Prove every ending is reachable, with one bot route each.** The bot takes a `route` (which answer tags it prefers, who it courts, how it spends afternoons, how it sends the raid); `simtest` plays each of the sixteen routes over several seeds and asserts its ending comes up on most of them, and that all sixteen are reached. Give every choice a `tag` (`honest`, `corrupt`, `wild`, `crown`…) instead of hard-coding answer indices: the route says what it values, and a rewritten scene keeps working. The first run found two endings nothing could reach (a rule that asked for a faction to out-trust the townsfolk, who saturate by sheer volume of petitions) and one that needed an impossible pair of flags.
- **A deduction mechanic should be provable from what the player sees.** Petitions are dealt from data tables and the Handbook screen is rendered from the same tables; `readPetition(text)` reads the creature, number, place and omen back out of the sentence, and the test checks 2,000 petitions give the true rank from their words alone. The bot grades with `readPetition`, never the hidden field, and the browser test grades from `#pet-text`.
- **Don't let the price follow the player's own estimate.** The fee followed the posted rank, so a bot that graded everything two ranks high ended with 11,000 gold. The balance table showed it in one run.
- **A payload field named `type` replaces the event's type.** `G.events.push({ type: 'report', ...rep })` where `rep` had `type: 'folk'` produced events of type `folk`; nothing counted reports. The sim test now asserts the event names itself. (game-040 wrote this down first; it is easy to do again with a spread.)
- **Unique labels in scripts.** `@goto end` takes the first `@label end`; a scene with two (a review, then a choice) looped forever. The script lint fails on a repeated label.
- **fal: four expressions from one 2×2 sheet.** "The same character four times in a 2x2 grid… top-left neutral; top-right happy; bottom-left sad; bottom-right angry" at 2K gives four consistent portraits for one image; 3×2 sheets give six different busts. Ask for green behind anyone with purple in them.
- **Key each cell on its own border colour.** Asked for magenta or green, the model also painted dusty pink, a maroon with white grid lines, and plain white. Sampling the key from each cell's top and upper sides, flood-filling from the edge, and treating white lines along the edge as background handled all of them; small enclosed pockets of key colour (the gaps in a chain) need a low size threshold.
- **Pass the character sheets as references for story pictures** (`context: [{ type: 'image', image_url }]` on `fal-ai/nano-banana-2`), and never draw a player character whose looks the player chose: from behind, or just hands.
- **Tie generated faces to names by list order**, not a random number: "Scout Hale" came up with the caravan-master's face until the name's index picked the cell.
- **ElevenLabs downloads:** `elevenlabsusercontent.com` answers 403 at its root; signed content URLs work through the proxy. Effects ignore "about 1 second" (0.4 s to 14 s came back): trim and cap in the pipeline.

## Game 134 UFOops!: a Saturday-morning saucer romp, painted sprites over a code-drawn fallback, and voice takes cut by their own transcript (2026-11-13)

A side-view arcade abduction game in Canvas 2D (sim/view), first drawn entirely in code, then repainted with fal and voiced with ElevenLabs in the same session. What the next game should know:

- **The bot found an undodgeable weapon by losing.** With shotgun pellets at 13 u/s and a 0.45 s wind-up, the *perfect* bot finished fewer games than a 0.3 bot: it hovered steadily in range and ate every spread, while the sloppy one wobbled out of the way by accident. If a skilled bot does worse than a weak one, look for an attack that punishes holding still and can't be read in time. Slower pellets, a 0.75 s wind-up, a reach measured as a distance, and a bot that backs off during a wind-up fixed the order (88% / 63% / 0%).
- **Keep the code-drawn art as the fallback, per sprite.** `js/view/art.js` loads every picture in the background and `pic()` returns null until it arrives; each draw call does `img ? drawImage : codeSprite`. The game is playable before a byte of art arrives, the attract demo never shows holes, and a missing file degrades one character, not the screen. The browser test still requires every picture to load (`__uo.art()`), so the fallback can't hide a broken path.
- **A painted backdrop drawn full-height dwarfs the cast.** Fitted to the view, the farm's fence posts were as big as the saucer. Draw backdrops at a fixed world height (19 units of a 23-unit view) with the painting's top-row colour filling the sky above it, place its detected ground line on the walkers' ground, scroll it at 0.35 parallax and **mirror every other tile**: the joins are seamless without asking the model for a tileable image.
- **Find each backdrop's ground line, then look.** Walking up from the bottom until rows stop being uniform found the flat strip in six of seven paintings; the desert's caught a drawn line inside the sand. Render the detected line in red on a contact sheet and override the misses by hand.
- **Cut voice takes by their own transcript.** Game-127's fix for pauses inside lines was a dynamic programme fitting segment lengths to text lengths. Here it picked a wrong pause in both takes that had short lines with delivery tags ("Good. Not great. Good." read `[flatly]`; "...believes in you. [dryly] Mostly."), because a tag adds time the text doesn't predict. ElevenLabs speech-to-text on the take (`creative_transcribe_audio` with the TTS node as `connect_from`) cost **0 credits** and echoes the script with every `[long pause]` timed: cut at their middles (`CUTS` in game-134's `process.py`). Do this for any take whose pause count is not exactly lines − 1.
- **The safety filter blocks harmless cartoon words.** fal refused "running in comic panic, eyes bugging out" and "furious" (an edit of Mother's portrait). Gentler wording ("hurrying with a surprised O-shaped mouth", "stern and unimpressed, one eyebrow raised") went through first time. The failure comes back as `content_policy_violation` per job; the rest of the batch is unaffected.
- **One voice at a time, with a pecking order.** Mother (briefings, verdicts, radio) interrupts the pilot's yelps and the General's taunts; they stay quiet if anyone is speaking; the General's taunts are rate-limited to one per 7 s; a crash plays Zib's "Uh-ohhhh!" and Mother's sigh 1.3 s later instead of on top of it. Without this a bonk-heavy minute is a wall of chatter.
- **Map a voice line by its on-screen text.** `process.py` writes `js/voicelines.js`, `{ "exact text": "file" }`, from the same `LINES` table the sim picks from, so `audio.mother(text)` plays the recording when there is one and the synth gibberish when there isn't, and an edited line loses its clip instead of playing old words.
- **A memory game's test must read the screen.** v1.0.0's Cauldron never lit the first ingredient (the show timer began a step late), so every player's first click failed; the browser test passed because it clicked `G.mg.seq`. The test now records which button is lit, in order, with a `MutationObserver`, compares that with the recipe, and clicks what it saw. Whenever the game *shows* the player something they must act on, drive the test from what was shown.

## Game 135 Hard Hat Harbor: a toy-truck CD-ROM in 3D, a job system of eight small rules, and trucks that grew two faces (2026-11-13)

[game-135](../../game-135/) is a no-fail construction driving game for children: eight vehicles, ten jobs, Meshy models, fal pictures, ElevenLabs sound. What the next game should take from it:

- **A cooldown plus "accept every press" is a rule bug the bot finds in one run.** Symptom: the bot finished "lift four beams" in a single step. Cause: the crane accepted a press whenever the hook was in its window, and a bot (or a held key) presses every step. A placed piece now starts its own delay. Whenever an action is gated by a *window*, also gate it by a *time since the last success*, and write the test that presses twice in a row ([game.js](../../game-135/js/sim/game.js) `placeCd`).
- **Pushable objects must not be able to reach a corner.** A boulder against two walls can never be got behind. Rather than detect it, debris drifts until it is a metre clear of any wall (`wallMargin`, `wallDrift`): the dozer can still push along a wall, and nothing stays wedged. The placement proof and the bot's 12-seed runs are the test.
- **Make the pushing vehicle forgiving.** A circle pushing a circle slides off sideways and needs constant correction. The blade is a box in front of the dozer: anything inside it is carried at the blade's face and eased toward its middle. The bot's "get it on the blade, then drive to the zone" works from any side, and so will a child's.
- **One collision radius for every vehicle** means an on-the-spot swap can never land in a wall, and the nav grid is built once.
- **`target(G)` is the hint, the arrow, the beacon and the bot's plan.** One pure function says where the step in hand wants you. The HUD's line of text (`prompt(G)` in [ui.js](../../game-135/js/ui.js)) is pure too, so the browser test reads it.
- **Prove a gate both ways from the state the step is in.** The reachability proof first ran on a fresh town and failed for the park (its spots are inside the cannery until the cannery is down). Each step is now checked in the town *as it stands when that step is in hand*, and again with the bridge taken away: east-bank points must be reachable with it and unreachable without ([simtest.mjs](../../game-135/dev/simtest.mjs) `proofs`).
- **When the town changes, push the player out.** Finishing the last job raised a statue where the crane stood; the per-step invariant "never inside a wall" caught it. `step()` now resolves the vehicle against the obstacles whenever `G.rev` changes.
- **A press dropped by a cooldown (found by the browser test).** Symptom: pressing E right after clicking a vehicle did nothing. Cause: the DOM's choice was handed to one sim step and cleared, and the sim ignores swaps during the 0.35 s cooldown. A pending choice now waits for the cooldown instead of being dropped ([main.js](../../game-135/js/main.js)).
- **Picture prompts: objects grow faces unless told what each part is.** Symptom (spotted by the owner): the title's trucks had four eyes: eyes in the windscreen and eyes for headlights, and the bulldozer a second face on its blade. Cause: a shared style prompt with "big expressive eyes", written for the portraits, plus "friendly headlights". Use a separate system prompt for anything that is not a person ("ordinary toys, NOT characters: no faces, no eyes, no mouths") and name what each part is ("round headlights that are just lamps", "empty dark glass cab windows"). Check a picture of things against the 3D models it stands for.
- **Meshy: ask for the moving part to be left off, and build it in code.** The crane and the wrecker were prompted "no cable, no hook, no ball"; the cable, hook, beam, ball and chain are a few boxes that can swing. Scale a vehicle by its longest side on the ground (a boom would shrink the truck under it); ask buildings to stand "on a thin square base" so stretching to a footprint has something flat to fit. All eight vehicles came back nose along +X and all six buildings door on +Z; a gallery page with an arrow per model settles it in one screenshot ([gallery.html](../../game-135/dev/gallery.html)).
- **A Meshy model's wheels can be cut out and turned (v1.0.1).** Symptom (reported by the owner): the trucks slid along with frozen wheels, because each model is one solid mesh. Fix without regenerating anything: find the wheels once offline (dark tyre vertices touching the ground, clustered along the length; the radius whose rim is covered all the way round, [wheels.mjs](../../game-135/dev/assets/wheels.mjs)), then at load move every triangle wholly inside a wheel's cylinder to its own mesh on a pivot, sharing the vertex buffers ([models.js](../../game-135/js/view/models.js) `splitWheels`), and turn it by distance over radius. Look at the result with the wheels turned part-way: a hand-added fourth crane axle turned out to be an outrigger leg.
- **Meshy's thumbnails are free icons.** `meshy download --asset thumbnail.primary` gives a transparent render of the finished model: cropped, they are the toy-box buttons, and they match the models exactly.
- **Load models by a URL relative to the module** (`new URL('../../assets/models/x.glb', import.meta.url)`), not to the page, or a dev page in another folder 404s.
- **ElevenLabs' status replies are long.** Each poll echoes every prompt and URL twice. Start everything, do other work, then poll once per batch of sessions and write the downloads as one shell line of `session generation signature` triples.


## Game 136 Pinch & Place: a clay diorama builder and its photo mode (2026-11-14)

[game-136](../../game-136/) is a cozy isometric room builder: pinch things out of clay, place them in rooms for clients, get rated, photograph the result. Every model and the clay shader are code; fal painted the portraits, the title and the paintings in the frames; ElevenLabs made the music and effects. What the next game should take from it:

- **A decorating game is a command game.** `act(G, { t: 'craft' | 'place' | 'rotate' | 'stow' | 'squish' | 'undo' | 'finish' })`, and `placementFor(G, id, spec)` is the one place that decides whether a thing fits; the ghost's green and red cells, the bot's search, the share-link loader and the rules all call it. `evaluate(G)` is pure and cheap (a few thousand calls a room), so the brief card, the rating screen and the bot read the same numbers.
- **A greedy decorator can't see goals that need two things.** Symptom: the planner bot met "two chairs at the table" 0 or 1 times out of 2, because one chair earns no score until the second arrives. Its own measure now adds partial credit per goal (`worth()` in [bot.js](../../game-136/js/sim/bot.js)), and an improvement pass tries extra decor and *re-placing each thing* on a clone (the sofa that was placed before the table can move next to it). Three stars in every room on every seed after that.
- **Anchor a footprint on the tile under the pointer, never on a rounded centre.** Symptom (browser test, touch phones): a tap on a tile put a 1×2 bed a row off. `Math.round(pz - d / 2)` lands exactly on .5 for even footprints, and a hair either side picks a different row. `floor(p) - floor((d - 1) / 2)` always keeps the pointed tile inside the footprint.
- **Touch placing: first tap moves the ghost, second tap on the same spot (or ✓) puts it down; mouse: hover moves it, click puts it down.** One `specFromPoint()` returns whether the spot is unchanged, and that answer is the whole difference between the two.
- **Clay = lumpy geometry + a bump in object space.** Rounded boxes and lathed pucks with rounded rims, every vertex pushed by smooth 3D noise *after* `mergeVertices` (delete `uv` and `normal` first, or nothing merges), then `computeVertexNormals`: soft wobble, no seams. The material is one patched `MeshStandardMaterial`: height from object-space noise plus a few thumbprint whorls, turned into a normal with `dFdx/dFdy` of the height (the bump-map trick, so no UVs), a mottled tint, rougher dents and a rim term added to `reflectedLight.indirectDiffuse`. Object space keeps the pattern stuck to the model as it moves; for an `InstancedMesh` add the instance's translation so tiles differ ([clay.js](../../game-136/js/view/clay.js)).
- **`group.add(mesh(...)).rotation.x = …` rotates the group.** `Object3D.add` returns the parent. Three pictures and two clocks were built that way before the gallery page showed it.
- **Lamps borrow lights from a fixed pool.** Adding a `PointLight` per lamp recompiles every material each time the count changes (a visible hitch per lamp placed). Six lights live in the scene from the start at intensity 0 and are lent to the nearest lamps and fires each frame.
- **A photo the same size as anything.** `capture(w, h)`: `setPixelRatio(1)`, `setSize(w, h, false)` (keep the CSS size), refit the camera for that aspect, render the composer, `drawImage(renderer.domElement)` into a 2D canvas *in the same task* (no `preserveDrawingBuffer`), then put everything back. Frames (an instant photo, a postcard with a stamp) are drawn on top with text measured to fit.
- **Tilt-shift is two blur passes whose sharp band follows the subject.** A fixed band at the screen's middle blurred the room when the photo panel pushed it upward; project the room's centre each frame and set the focus from it.
- **Share the diorama, not a picture of it.** `pack()` turns the placed things into small arrays (about 1 KB for a full room), base64url in `#d=`; `unpack()` rebuilds a game and re-checks every placement with `placementFor`, dropping what doesn't fit, so a hand-edited link can't put two beds in one tile. The browser test copies the link and opens it in a second page.
- **Fit the camera to the space the UI leaves, every frame.** The room is fitted between the top bar and the shelf, the action bar when it shows, and the photo panel in photo mode, measured from the DOM (`setInsets`). A fixed inset left the room under a 280 px photo panel on desktop and a wrapped action bar on a landscape phone.
- **On phones, fold what you can.** The brief card starts folded below 640 px wide or 500 px tall (its summary still counts needs and wishes), the top bar is one row with the room's name hidden behind its portrait, the photo options become side-scrolling rows with the shutter first, and toasts are capped at two.
- **fal: ask for a picture edge to edge and it may still come back as a tile on a table.** Four of six paintings did; the export keeps the centre 84 %. A magenta backdrop came back pink-magenta (about 205, 80, 190): key on hue, and add a strict second pass for pockets the border flood fill can't reach (between braids, under an arm).
- **ElevenLabs: set `duration_seconds` on every effect node.** Every clip came back at the length asked, and short effects cost 2–5 credits instead of 17. A very quiet clip can trim to nothing at −45 dB: keep it whole when trimming leaves nothing.

## Game 115 HEARTHWICK v1.1.0: repainting a finished code-drawn game with fal and ElevenLabs (2026-11-14)

A cozy town builder whose 95 building stages, trees, people and sounds were all drawn and synthesised in code got painted art and
recorded audio in one session, with the code versions kept as the fallback. What the next repaint should know:

- **One sheet per building type, every upgrade stage on it.** "The same tavern at four upgrade stages, keeping its colours and
  its hanging sign" gave stages that read as one building growing; separate generations would have changed it at every upgrade.
  The same for trees ("the SAME oak in spring, summer, autumn, winter") and heroes ("the same man and woman, left column novice
  gear ... right column legendary"), so a hero who buys better armour is still recognisably them.
- **Say "strict front elevation" for a leaning-sprite game.** The pilot's tavern and farm came back at a corner angle, which looks
  wrong on a sprite that faces a fixed camera. "The front wall parallel to the picture plane, seen from slightly above so the roof
  shows; side walls hidden; NOT isometric, NOT a corner view" fixed it for all 28 building sheets.
- **Grid sheets break in every way at once; cut defensively** ([export.py](../../game-115/dev/art/export.py)). In 42 sheets:
  captions under each building, drawn divider lines (light and dark), a 3×2 asked for that came back 4×2 twice, five subjects for a
  three-cell row, a wide hall straddling a column line, two houses in one cell. Cut at the emptiest line near the even-grid line;
  split specific rows by their real gaps; drop thin long pieces, pieces wholly below the subject and specks. A dark-line remover
  must require light on both sides of the line: the first version ate a dark timber watchtower and sliced roof tops off inns.
- **Glow maps can be found instead of painted.** "Windows glow softly with warm lamplight" in the prompt, then: warm, bright blobs
  whose 2-px surroundings are much darker. Thatch, wheat and plaster are warm and bright too, but have no dark frame.
- **One painted pose can drive an existing frame strip.** The town already animated pixel people from an 8-frame strip (idle,
  four walk, two work, sit). Building that strip from the painting with canvas transforms (a ±3° waddle and a 4-px bob to walk, a
  lean to work, a squash to sit) kept every walker, flip and frame timer unchanged, and portraits became a crop of frame 0.
- **Ask for no smoke and still un-mix it.** Two chimneys came back with lavender wisps over the magenta; they survived keying
  because a blend of grey and magenta is not "near the key". Estimate the key fraction from the magenta excess (min(r, b) − g),
  un-mix it near the edges, then drop what is still magenta-tinted, judged on the colours as painted.
- **Swap art in once.** Loading 247 files in parallel and re-texturing the town per batch caused repeated full texture rebuilds;
  one `ART.v++` when everything has landed is enough, with the code sprites standing in until then.
- **Test with Playwright routing when no local server is allowed.** A `--import` module that wraps `chromium.launch` and routes
  `http://game.local/**` to the files on disk (with range requests, which `<audio>` uses) ran the repo's own browser tests
  unchanged with `BASE=http://game.local`. A music `<audio>` element aborts its own range requests while buffering: ignore aborted
  `.mp3` requests, but still fail on any HTTP error.
- **ElevenLabs: run nodes with `generations_count: 1`** when nobody is there to pick between takes (the default is 4 for effects).
  The estimate said 7,700 credits; the run cost 4,200.

## Game 137 SHARDFRAME: physics voxels as loot and walls, a real-time crew clock, a painted cinematic (2026-11-15)

A 1990s-anime voxel bullet heaven ([game-137](../../game-137/)). Lessons the next game can use:

- **One pickup, two jobs, needs a cost on collecting.** Kill voxels are power-ups *and* temporary walls (they block monsters and monster shots, not the mech or its shots). That is only a choice if collecting costs something: the held MAGNET slows the mech to 55% and its fire rate to 60%, and walking only collects within 1.1 cells. Without the cost the bot just vacuumed everything and the walls never mattered.
- **Let the flow field price obstacles instead of forbidding them.** Settled voxels add cost to a cell (`10 + 35 × stack`) rather than blocking it, so monsters go round a pile when there is a road and push into it when there isn't; a monster pushing into a pile eats its top voxel. A field that treats piles as walls leaves monsters stuck forever behind a ring of cubes.
- **Settled stacks need their height in the sim, not just the view.** The first voxels stacked in whole "layers" of 1 unit (the terrain's unit) while the view drew 0.38-unit cubes, so a falling cube landed a metre above the pile it then snapped into. Give voxels a size in `config.js` and use it for the floor height, the stack z and the unstack, so physics and drawing agree.
- **A run that holds references to the game's rng and event list must not save them.** `run.rng` and `run.events` are attached with `Object.defineProperty(..., { enumerable: false })` and re-attached in `deserialize`; the spatial hash is non-enumerable too, and the simtest checks `_hash` is never in a save.
- **Real time reaches a pure sim as a command.** The crew's gifts run on a real-time clock (even while the game is closed), but the sim never reads a clock: `main.js` sends `act({ t: 'idle', secs })` with each frame's real time and, on load, the seconds since the save was written (capped at 8 h). Tests then fast-forward hours with one command.
- **Image models reproduce famous mecha unless told what to leave out.** "White armour, red chest, blue shoulders, one visor eye" plus "original, not resembling any franchise" in the system prompt still came back as the most famous mecha design there is (white/red/blue, V-fin). Describe what that design doesn't have: a dome head with one visor slit, "no antenna, no fins, no horns, no face", backward-bending bird legs, an unusual colourway. Build the code model to the same description.
- **Keep characters on-model across scenes with an edit model.** The cinematic's cockpit, launch and landing shots were made with `fal-ai/nano-banana-2/edit` from the pilot's portrait and the title art ("this same mech, exactly the same design"); all three held. Text-only prompts drift.
- **"Like an eyecatch card" draws a card.** A style reference that names an object can add the object (a paper margin around a portrait). Say "fills the square to the edges, no border, frame or paper margin".
- **A cinematic made of stills is cheap and reads as 1990s TV.** Six 16:9 paintings with Web Animations camera moves (push, pan, pull), a white-flash cut, letterbox bars, subtitles and one narration take cut at its pauses. Drive its timeline from the main loop's frame time, size each shot from its voice line's duration (with a floor for silence), and make Esc skip, Enter/tap advance and a visible Skip button end it.
- **Read a WebGL canvas in the same task you render it.** A browser-test "not blank" check that drew the canvas into a 2D canvas later saw one flat colour: without `preserveDrawingBuffer` the buffer is cleared after compositing. Call `renderer.render(scene, camera)` and read back in the same `evaluate`.

## Game 085 WanderQuest v1.4.0: repainting a pseudo-3D road with fal, and scoring it with ElevenLabs (2026-11-16)

An idle caravan RPG first drawn entirely in code (a racing-game road of projected segments, billboard props, boxes for carts),
repainted with fal and scored with ElevenLabs in one session. What the next retrofit should know:

- **Measure the code sprites, then paint to their sizes.** A Playwright page drew every scenery kind at a known scale and
  read its bounding box, giving each kind's world height (oak 924, pebbles 48, pine 1392…). Painted sprites drawn at those
  heights kept every grove, verge and fight framed as before; nothing had to be re-tuned.
- **Ask for the camera's view.** Carts asked for "from behind and slightly to the right" came back side-on twice. The road
  camera sits just right of the train, so it sees backs: "a symmetrical REAR view … the two rear wheels edge-on as narrow
  upright ovals, the front wheels hidden, none of the long sides visible" worked first time.
- **Sheets save requests but not layout.** 46 requests made 170 pictures (grid sheets of 4–9). One sheet came back 3 rows for
  a 3×2 grid, one with an uneven key wash, two with white gutters, two with captions. Find objects by the empty gaps between
  them, fall back to the even grid when the count is wrong, treat white lines (and their anti-aliased edges) as background,
  and look at a contact sheet on light and dark checks before wiring anything.
- **A panorama's land touches the frame, so key it from the sky only.** Sampling the key from the whole border took the
  hills for background; then flood-filling from every edge ate the frost range's mauve shadows (close to that render's mauve
  key). Sample the top band, flood from the top edge, trim a sliver for paintings that sat inside a frame, and tile mirrored.
- **Tint the panorama off-screen.** A painted mountain band drawn straight onto the sky can't take the hour's tint without
  tinting the sky too (`source-atop` hits everything under it). Draw the tiles into a small canvas, haze and tint it there
  with `source-atop`, then draw that onto the scene.
- **Mips and tinted copies once, not filters each frame.** Hundreds of billboards a frame drawn from 512-px pictures shimmer
  and cost; a lazily built chain of halved canvases per picture (and per tint: night, white hit flash, silhouette) fixed both
  without `ctx.filter`, which Safari lacks.
- **A map can be an edit of its own data.** A colour layout drawn from the towns' coordinates, edited by
  `nano-banana-2/edit` into "an antique parchment map, every coloured patch exactly where it is", put each painted region
  under its towns, so roads and labels still draw on top in code (with a parchment halo for legibility on dark land).
- **Normalise effects before trimming silence.** One effect came back peaking at −30 dB; a −48 dB trim threshold cut it to
  0.05 s. Gain to −1 dBFS first, then trim relative to that.
- **A test can serve the repo without a port.** When starting `http.server` was refused, a `node --import` preload that
  resolved `playwright` to the global install and wrapped `chromium.launch` to `route()` `http://local.test/**` from disk let
  the unchanged browser test run with `BASE=http://local.test`.

## Game 138 Lanternhollow: wave function collapse that has to be walkable, parallax and interior mapping on three's own material, and Meshy in one sitting (2026-11-16)

A cozy dungeon builder ([game-138](../../game-138/)): WFC levels, stacked, themed, shared as a link and walked in first person. What the next generator or shader game should know:

- **Build the WFC tile set from 3×3 micro patterns, not from socket names.** Each tile is three rows of `#` (rock), `.` (floor), `~` (water); an edge is the three characters along it, read in the same world direction on both sides, and two tiles fit when their facing edges are equal strings ([tiles.js](../../game-138/js/sim/tiles.js)). Rotations come for free, there is no hand-written socket table to get wrong, the pattern *is* the collision grid and the geometry, and a symmetric-compatibility check plus "every tile has a neighbour in every direction" catch a bad pattern at once. A 1-cell-wide "hall" turned out to be identical to a rotated tunnel, which the dedupe shows.
- **The most compatible tile wins.** An all-floor tile fits beside every chamber tile, so unconstrained WFC grew one cavern per level. Pinning a jittered lattice of cells to rock-or-tunnel (spacers, spaced by the chambers slider) keeps chambers chamber-sized with tunnels between. Spacers must keep clear of anything painted that needs open neighbours, or that pin can never fit (the simtest caught it).
- **Prove a collapse the way the player moves, then prune, then check the pins again.** WFC guarantees matching edges, not a connected dungeon. Flood from the stairs up through open edges, require the stairs down, fill everything unreached with rock (safe because an unreached cell can only face the kept part through rock edges), and retry. But a painted square can land in such a pocket and be silently filled in: the browser test, not the simtest, found it, by clicking a well onto the canvas and seeing rock. Treat "a pin outside the kept part" as a failed attempt.
- **Pin shared cells across levels first.** Placing every level's stairs before collapsing any of them (stairs down on k = stairs up on k+1) makes levels line up without any cross-level constraint in the solver.
- **Check every blocker with a flood fill as you place it**, not after: a placement that would cut the way to the stairs or leave another blocker without a reachable side is just skipped ([features.js](../../game-138/js/sim/features.js)). The same function answers the UI's "can I place this here?" with a reason.
- **Parallax occlusion mapping on MeshStandardMaterial**: replace `#include <map_fragment>` with a ray march through a height map and sample the albedo at the shifted uv; replace `#include <normal_fragment_maps>` to read the normal map at the same uv ([materials.js](../../game-138/js/view/materials.js)). Build the tangent frame from `dFdx/dFdy` of the view position and uv (three's `getTangentFrame` recipe) so merged, hand-built geometry needs no tangent attribute, and use `textureGrad` with the outer derivatives inside the loop (derivatives in non-uniform control flow are undefined). Set `customProgramCacheKey`, and keep the light count fixed (game-136).
- **Interior mapping is a ray–box intersection in the quad's own space**: the camera position goes through `inverse(modelMatrix)` in the vertex shader, so the quad's scale sets the room's width and height while `z` stays in metres for the depth ([interior.js](../../game-138/js/view/interior.js)). One 3×2 canvas atlas per room (back, left, right, floor, ceiling and an alpha middle layer) is enough for a convincing library behind bars. A well is the same shader lying down; repeat its wall texture along the depth (`fract`) or a 7 m shaft shows stretched stripes.
- **`THREE.UniformsUtils.merge` clones every uniform**, so a shared `{ value: time }` clock merged into several ShaderMaterials freezes in all of them. Clone only the fog uniforms and spread your own in after.
- **Centre the picture in the part of the screen a panel doesn't cover** with `camera.setViewOffset(w + left, h + bottom, 0, bottom, w, h)`: the scene's centre lands in the middle of the free area, with no change to the camera, its controls or picking.
- **Meshy, quickly**: a two-model pilot (look at the thumbnails), then the batch. text-to-image (nano-banana-pro) then image-to-3d (smart topology at a fixed polycount) costs 24 credits a model; 17 models took about 6 minutes in parallel and 408 credits. Write each prompt from the element's own data so the catalogue and the art agree. Ask for braziers and campfires *without* flames and draw fire in code. The CLI's device login prints its code to stderr: run it in the background, show the code, and wait for the process.
- **SwiftShader with POM on every surface draws about a frame a second**: two Playwright browsers at once starve each other, a second tab's `goto` should wait for `domcontentloaded` (not `load`), and screenshots want a 2-minute timeout.

## Game 139 CLEAN SLATE: a deckbuilder on Pyramid solitaire, a theme carried by a rule, and fal plus ElevenLabs on one budget of context (2026-11-16)

A roguelike deckbuilder whose fights are Pyramid solitaire ([game-139](../../game-139/)): a retired assassin pairs their own cards against each rival's past. What the next card game, or the next game with generated media, should know:
- **Exact-sum solitaire is too tight for a deckbuilder hand.** Pairs had to make exactly 13; with each rank about once in a 14-card starter, the first bot sat on two open 4s for ten rounds (15 rounds a night). Letting the player's cards meet the rival's within one (12–14), while rival-with-rival pairs stay exact and an exact 13 earns a bonus (a Clean pair), brought nights to 3–5 rounds and kept the 13 meaningful. Measure rounds-per-fight with the bot before tuning any damage numbers: no damage tuning fixes a stuck board.
- **Make the theme a rule the balance table can see.** The game is about not letting your past decide your future, so Blades are the fastest cards (an "always" bot clears a night in 2.1 rounds against 3.1) but each raises Notoriety (every 4 makes all blows harder), spends the rival's trust (no partnership) and shuts the good ending. The table proves the trade: the always-blades bot wins less, keeps almost no partners and always gets the bad ending; a pacifist bot wins most. Assert those bands in the simtest so a later tweak can't quietly make violence free.
- **Every MCP generation result echoes its full prompt.** A fal `submit_jobs` reply repeats every prompt and system prompt with three long URLs per job (about 3 KB each), and ElevenLabs status replies are similar; fifty single images would have eaten the agent's working memory. Four card still lifes per 2K image on a 2x2 sheet (cut with a small inset, then trimmed) took 28 card jobs to 7 and still look like individual paintings. Plan media in as few, as large requests as the art allows, and record request ids in a scratch file at once: a worker restart lost the conversation's tool context but not the files.
- **"Storybook illustration" brings a storybook page.** The style prompt produced cream, torn-paper margins on the title and a portrait; saying the painting fills the canvas to every edge fixed most of it, and an exporter that peels uniform light or dark edge rows (`trim()` in [export.py](../../game-139/dev/art/export.py)) caught the rest.
- **Voice takes split cleanly when every line is separated by `[long pause]`.** ffmpeg `silencedetect` at −38 dB, 0.5 s found the narrator's eleven 1.2–1.35 s gaps among a dozen 0.6 s in-line pauses; cutting at the middles of the n−1 longest gaps in time order gave all 42 lines with no hand-tuned cut list ([process.py](../../game-139/dev/audio/process.py)).
- **`lib/a11y.js` moves focus into any overlay with a heading the moment it appears.** A phase screen (the letters) shown behind a story dialog took focus from the story's Continue button, and a real Enter press did nothing. Route Enter/Space to the top screen's primary button when focus isn't inside it, and have the story advance only through your own handler (preventDefault), so one press is one line. Only a real key press in the browser test shows this.
- **A tall object behind the play area decides a perspective camera's distance.** The rival's framed portrait standing behind the pyramid was the point that stopped the fit, leaving the cards small. Laying it back, scaling it down and steepening the camera, then centring the content between the HUD bars with `setViewOffset`, made the cards fill the screen on a phone.
- **Teach with the real table, not a slideshow (v1.1.0).** A new player couldn't tell what to do from a rules page, so the first night became the tutorial: a small coach panel whose steps advance on game events (`settle`, `round`) by any route, and a pure `suggestPair(G)` that picks the move to point at, glowing and bobbing on the actual cards. Because the hint is a sim-side function, the simtest proves it is a legal command in 500+ real positions and exists whenever a pair does. Give the panel `pointer-events: none` (buttons excepted) so a card that slides under it can still be tapped, and silence the generic bottom hint while the coach talks.
- **A border inside the picture can't be trimmed (v1.1.1).** The title came back as a storybook page: a strip of sky with a torn-paper picture laid over it, so the sky seemed to slice across the houses. Edge trimming never sees it. The fix was in the prompt: ask for one continuous scene where the rooftops rise straight into the sky, and drop "storybook" from the system prompt (it means a page). Look at a whole-screen picture at the size the player sees it before calling the art done.

### Game 138 v1.0.1: a page that sat blank while it painted its textures

The owner opened Lanternhollow and saw nothing for several seconds. Fifteen procedural 512 px textures (100–200 ms of JavaScript each) were painted on the main thread before the first frame, so not even a loading message could paint. The fix, for any game that bakes its art in code:
- **Put the loading screen in the HTML**, not in a module: it shows before three.js has downloaded. Drive its bar from a tiny tally of work in flight ([progress.js](../../game-138/js/progress.js)), and `await` a frame between boot steps (top-level `await` works in a module).
- **Paint in Web Workers**: split the painter into a module with no three.js import ([paint.js](../../game-138/js/view/paint.js)) so a module worker can load it, return a 16 px placeholder at once, and swap the full texture in place when it arrives, transferring the buffers. Keep a main-thread fallback that paints one texture per `setTimeout` tick.
- **A DataTexture can't grow in place**: three stores it with fixed-size storage, so `dispose()` it before giving it a bigger `image`.
- **`renderer.compileAsync(scene, camera)` before the first frame** keeps a pile of patched shaders from freezing the first real frame.
- **Start every sheet `hidden` in the HTML.** The welcome sheet was visible from the first paint and only "opened" by script after loading, so the browser test (and a quick keyboard user) clicked "Start building" under the loader, and the welcome then reopened over the workbench, which broke eleven checks at once.
- Measure with a `requestAnimationFrame` gap recorder in an init script: before, 5 frames in 9 s; after, 69 frames in 3.6 s.

## Game 140 The Last Apprentice: colour as the reward, a hue-band shader over generated paintings, and ward-locks proved by BFS (2026-11-18)

A gothic visual novel ([game-140](../../game-140/)) in which the world has lost its colour and each of seven wards gives one band of hue back. What the next story game, or the next game with generated art, should know:
- **Paint in full colour, take the colour away in code.** Every fal painting is generated in full colour (the style prompt asks for jewel-tone accents and "never monochrome"), and [stage.js](../../game-140/js/view/stage.js) composites backdrop, CG and portraits into an offscreen 2D canvas, uploads it as a texture and draws it through a fragment shader that converts each pixel to HSV and mixes it towards a cool grey by how restored its **hue band** is. A picture painted grey would stay grey when its colours came back; one painted in colour can give back crimson alone, then amber, and so on. Soft band edges (±0.018 of hue, weights normalised) leave no seam between a restored band and a grey one; low-saturation pixels have unstable hue but are grey either way, so it doesn't matter.
- **Make the reward a ripple, and let everything else follow it.** A new band returns as an expanding circle from the centre (`smoothstep` on distance against a growing radius) with a thin ring of its colour; vignette, darkening and grain are scaled by `1 − restored/7`; particles go from grey ash to coloured motes from the restored bands to petals; the UI accent is `color-mix(gold calc(var(--warm) * 100%), silver)`; name plates take their speaker's colour once it is back. The title painting shows only the book's gold until the story has been finished, then everything. One number drives all of it, so nothing is out of step.
- **Upload the composite only when it changes.** Recomposite and `texImage2D` on fades, moving portraits and the bobbing ghost; otherwise only the shader runs (for grain and the ripple). Cap the backing store's long side (1600 px) or a 3× phone uploads a 2532 px texture a frame. The non-WebGL fallback is `ctx.filter = grayscale(…)`; for dimming non-speaking portraits use a cached darkened copy per image (`source-atop` fill), since Safari has no `ctx.filter`.
- **A puzzle made by scrambling the solved state is always solvable; BFS says how hard it is.** The ward-locks are 2–4 rings of eight runes with couplings (turning ring *i* turns others by ±1). A start state is the goal scrambled by real moves, kept only if its distance (a BFS from the goal over at most 8⁴ states; moves are invertible) lies in the ward's band; the hint is any move that lowers the distance, and "unseal" follows hints. The sim test checks every ward on 60 seeds.
- **Fit the map after it is painted.** Asking fal for "a map with Hollowmere in the west marshes" does not put it anywhere exact; the chapters' `map: [x, y]` were read off the finished painting, and the pins are placed through the same cover/contain fit the stage draws it with (contain on a tall phone, or half the places fall off the sides).
- **Flush a new game's first events; don't clear them.** `startGame` cleared `G.events` to drop stale ones from a load, and with them went the new story's chapter card and its first `@music`. A loaded game has no events anyway.
- **An in-page `element.click()` is not a user gesture.** Tests that click through the title from inside the page never unlock Web Audio, so "the music is playing" can't pass. Use `page.mouse.click(x, y)` at the button's centre for the first click (it is still fine under SwiftShader, unlike `locator.click()`).
- **ElevenLabs bills characters at each voice's own rate.** Most library voices cost about 1 credit a character; the old wizard voice chosen for the Codex cost about 2.4. Price a voice on one short line before recording a long part with it, and record the narrator only where it matters (here the prologue, the seven colour-returns and the epilogue).
- **Check voice coverage in the sim test.** `dev/simtest.mjs` imports the voice script's `allLines()` and fails if a recorded line has no clip or a clip has no line, so an edited line is caught before it ships silent.
- **The scaffold's browser test raced its own Resume** (fixed in the skill): it waited for `G.t > 0` after Resume, which was already true, then pressed Space before the frame that flushes presses on resume, so the dash was dropped. It now waits for `G.t` to pass its paused value.

## Game 141 SANDSUNK: Minesweeper without dying, a bot that may not look, one picture for the icon and the 3D model (2026-11-18)

A turn-based dig-and-collect game in three.js ([game-141](../../game-141/)): tap blocks out of a sunken tower floor by floor, read danger numbers, mark traps and monsters, solve small puzzles, fill a 3D museum. fal art, Meshy models and ElevenLabs audio in one session.

- **Minesweeper's deduction works without its death if every hidden danger costs something and a correct mark pays.** A marked trap is disarmed for gold and XP, a marked monster wakes stunned and takes a free blow, a wrong mark costs 3 stamina, and no hit from above a quarter of max HP can knock you out. The bot table shows the numbers matter: over the 16-floor story a bot that uses every deduction takes ~60 damage and never faints; one that digs at random takes ~1,300 and faints about twice. Both bands are asserted in `simtest.mjs`.
- **A fair bot is proved by grepping it.** The bot reads the danger numbers, its own marks, dowsed tiles and (with the Lamp of Lumen) monster eyes, never `cell.c`. The purity section strips comments from `bot.js` and fails if any `.c?.x` or `.c.x` other than the lamp's `c.c?.d === 'mon'` appears (the trick from game-124, applied to a hidden-information grid).
- **Content that is "unlocked" by an earlier find needs a proof per floor, not per game.** The rune order is hidden on treasure floors until the Glyph Tablet, and sun conduits need the Sun Lens: the generation test checks both artifacts come before the first floor that needs them, and each floor is rejected at generation if its key, its conduit or any rune cannot be reached without passing the door, panel or runes it unlocks.
- **Fixed block HP lets upgrades outrun the floors.** The first balance pass had pick power outgrow every block by floor 6: 40–100 strikes a floor, and the careful bot never once ran out of stamina, so camp never happened. Block HP now grows 22% a floor (`hpScale`), and the story takes ~19 expeditions.
- **One fal picture per artifact feeds both the icon atlas and Meshy's image-to-3d**, so the museum's model and its painted card are the same object. Ask for "a compact solid object with no chains, strings or thin dangling parts, standing upright on its own": the pilot scarab amulet came back on a long chain. Smart topology at 4,000 triangles, textured without PBR, 15 credits each; `opt.mjs` (game-138) at 1024 px brings sixteen models to 4 MB. The museum viewer lights base-colour-only models with a RoomEnvironment map, a warm spotlight and a cool rim, and overrides roughness/metalness, which is what makes them read as precious.
- **A library voice's first use can time out, and the retry then fails.** Adding a TTS node with a voice not yet in the workspace timed out at 60 s (the voice was being added), and an immediate retry got `409 already_running`. Check the flow with `creative_get_flow` before retrying, and retry the node alone a minute later; splitting an 18-line take into two nodes also kept each call short.
- **`lib/a11y.js` gives each screen's heading the id `<screen>-title`, so a browser test that forbids those ids fails on the library's own headings.** Check instead that every element with such an id is an `H1`–`H6` (game-109's trap is a *button* with that id).
- **On a landscape phone, give the talk bubble a column and tell the camera.** A bubble over the board covers the row you start digging on. In landscape the bubble lives in a fixed left column and `ui.insets()` reports `left` (and the action column as `right`) so the view's `setViewOffset` fit centres the floor between them; on wide desktops it sits beside the floor; on portrait phones the floor is width-limited and the bubble fits under it.

## Game 142 Kaboom Keep: a 3D rigid-body engine that stacks, a sweep that froze balls, and castles proved to stand (2026-11-19)

A casual third-person cannon game in three.js ([game-142](../../game-142/)): blast toy-block castles and knock over the little people in them. Every block is a rigid body in an engine written for the game ([physics.js](../../game-142/js/sim/physics.js), about 600 lines), pure and seeded like the rest of `js/sim/`, so a save is JSON and a save taken mid-collapse plays on identically.

- **Why not a library.** A vendored physics package (Rapier's WASM build) was the first idea, but running a downloaded npm package's code was refused by the session's permission classifier, and a 2 MB WASM blob the tests can't run is no good anyway. STARSLING (game-102) had already written a 2D engine; the 3D one was a day's work, not a week's, because a demolition game needs believable falling and eventual rest, not a physics paper.
- **Speculative contacts are not optional.** Contacts were made up to 12 mm apart (so stacks keep theirs), but the solver still demanded `vn ≥ 0` for a contact that was *apart*: the block could never close the gap. A 12-slab column hovered on millimetres of air and rocked itself to pieces. The fix is one line: for a gap `d < 0`, the bias is `d / dt`, which lets it close the gap this step and no further.
- **Shock propagation, lite.** Even then, a tall column drifted while sequential impulses slowly converged down it. In a mostly vertical contact between two moving bodies, let the lower one answer with its inverse mass scaled by 0.3 (as if heavier). Column, 102-brick running-bond wall and pyramid then stand awake indefinitely and fall asleep (`simtest` physics section). Not momentum-exact; nobody watching a castle fall can tell.
- **Warm start by position, not feature id.** Cache each contact's impulse with its point in body A's frame; next step, a new contact within 7 cm of a cached one inherits it. Friction is cached as a world vector and re-projected onto the new tangents. Store the cache in the save, or a round trip is not exact.
- **A swept sphere must test the true shape.** The first anti-tunnelling sweep ray-tested each box grown by the ball's radius and stopped the ball at the hit. That grown box is fatter than the real rounded shape at its edges and corners, so a ball grazing a corner was stopped *short of* any real contact, kept its velocity, was stopped again next step… and hung in mid-air for six seconds while no contact ever formed. The bot found it: on two castles five shots broke nothing at all. Fix: march the sweep in pieces of half the radius, test real overlap (closest point on the box), bisect back to the last free spot. The simtest has a grazing-ball check.
- **Build castles asleep, then prove they stand awake.** Everything starts asleep, so a castle never sags on load; but a shot wakes neighbours, so every castle must also stand with *every* block awake. `simtest`'s castles section wakes all of them and runs 4 s: it caught a knight placed inside a roof and crates floating in mid-air (one fell, went off, and the chain blew up the castle before the first shot).
- **Damage as velocity change.** `j / m` per contact per step (× a punch for each ball) above a per-material threshold reads well for everything: a heavy ball barely scratches a heavy block, a light pane shatters, a long fall cracks wood, resting weight never does (a 10-block stack puts about 1.8 m/s on the bottom block; thresholds start at 1.6 only for ice).
- **Instanced blocks that read as blocks.** One InstancedMesh per material on a unit cube; in `onBeforeCompile`, sample the texture in box space (local position × the instance's scale, by dominant face axis) so it tumbles with the block at the same density on a brick or a beam, and darken a 4 cm band along each face's edges. Without the edge band, a wall reads as one surface and the joy of watching it come apart is lost.
- **Unlit fire is a flat disc.** `MeshBasicMaterial` puffs for fire looked like orange paper cut-outs. Darken by `pow(dot(N, V), 0.7)` in the shader (instance matrix applied to the normal) and use many small puffs, not a few big ones.
- **v1.1.0, a castle generator that has to stand up.** Modules report the surfaces they built ("perches") and people are seated only there, after a box test against the real parts. Every rule in the generator is a castle that fell over by itself in the stand check: a bridge laid across a tower top where a knight stood, crenels where a seat was, a 3.4 m plank on a 3 m footprint flush against a converted end tower. With the rules in, 150 random seeds and all 48 campaign castles stand fully awake. Change a generator without a random draw where possible (the rack top-up is plain arithmetic), or every castle after that point changes and every proof has to be rerun.
- **v1.1.0, a screen with no menu.** "Next" closed every screen, the title included, before opening the next intro on its own; Back from that intro emptied the stack, and the title's attract demo kept knocking castles down behind nothing. Keep the title screen underneath, and make the frame loop reopen it if the stack is ever empty outside play.
- **Browser tests: shoot wide on purpose.** A test shot at castle 1 hit Sir Wobbleton, won the castle, and fifteen later checks failed against the results screen. Test shots now aim wide; the castle is cleared on purpose later with the bot.

## Game 012 Arcana Pull v2.0.0: a gacha auto-battler with no framework, a battle as a replayed timeline, and takes split by text (2026-11-18)

The Kaplay game from February, rebuilt in plain HTML, CSS and JavaScript to the recent games' standards ([game-012](../../game-012/)), with fal cards and ElevenLabs sound. What the next card battler, or the next rebuild, should know:

- **Settle the battle in the sim; replay it in the view.** `resolve(allies, foes, rng)` runs a whole auto-battle in microseconds and returns a timeline (`act`, `hit`, `heal`, `shield`, `burn`, `die`, `rise`, `phase`…) with sim times. The stage plays it at any speed and Skip just applies the rest without effects. Rewards and lives change the moment the fight command runs, so a quit mid-replay can't be abused, the bot plays a whole run in milliseconds, and the simtest can assert things about a battle (a taunt draws the next blow, the shield cap holds through a timeline) by reading the log.
- **One effect interpreter for every skill.** 78 cards, 29 Hollows and a three-phase boss are lists of 15 effect kinds (`dmg`, `heal`, `shield`, `buff`, `debuff`, `burn`, `stun`, `blind`, `cleanse`, `revive`, `execute`, `delay`, `dodge`, `taunt`, `wheel`). The data test checks every list only uses known kinds, and the skill text a player reads sits beside the effects it describes.
- **A battle's pace is a rule, not a view setting.** With SPD 10 meaning an action a second, Threshold 1 ended in 3 seconds. `BEAT` (a unit acts every BEAT / SPD seconds) and per-Threshold HP and ATK knobs (`TRIAL_HP`, `TRIAL_ATK`) set both the length and the difficulty; the bot table reports the mean battle time per Threshold so both are tuned together.
- **Cap stacking shields, or the bot will find it.** The World's two Shards shielded every Hollow on every cast; the careful bot lost half its runs to 2,600 points of shield a fight. A per-target cap (half max HP) fixed it; the simtest follows each card's shield through a timeline to prove the cap.
- **Purity greps must skip string literals.** The sim's art lines mention "a stained-glass window"; `\bwindow\b` failed on data. Strip comments and string literals before scanning. And a bot whose `rng` defaults to `Math.random` fails the grep too: make the caller pass it.
- **Grid sheets: find the gutters, don't assume them.** 20 card sheets and 7 Hollow sheets came back with black gutters, three with white ones, none exactly on the half line. Cutting at the most uniform row and column within 7% of the middle, with a 1.2% inset and a trim of uniform edges, cut all 107 cells cleanly first time. Ask for an odd remainder (78 = 19 × 4 + 2) as a pair side by side rather than a half-empty grid.
- **"Keep the upper third calm for a title" paints an empty band.** Ask instead for the sky to rise to the top edge as one continuous scene.
- **Split voice takes by text as well as silence.** The n − 1 longest pauses (game-139) failed on a take whose line breaks were no longer than some pauses inside lines. A small dynamic programme over every silence of 0.33 s or more, matching each segment's length to its line's share of the characters and favouring longer silences, split both takes right ([process.py](../../game-012/dev/audio/process.py)).
- **A reveal overlay inside a screen hides with it.** The Well's card reveal was a child of the Well's screen, so a Wheel Token's free ten-draw from the Charms sheet would have played invisibly. Overlays that more than one place can open belong at the top level.
- **A browser test that stops on `phase === 'over'` stops before the player sees it.** The sim ends the run inside the fight command; the result and the last-candle screen come after the replay. Let the replay finish (or skip it) before asserting the screen.


## Game 143 Doom & Doilies: The Sugar Siege: a whole-game economy bot, a soft-lock and a death spiral, and a tap eaten by a cooldown (2026-11-19)

A town tycoon with castle-defence sieges in Canvas 2D ([game-143](../../game-143/)), the sequel to game-110. The bot
([bot.js](../../game-143/js/sim/bot.js)) plays the town through `act()` and the siege through the same `{ ax, aim, fire }`
input the player uses, and `dev/balance.mjs` runs whole games at three skills. Almost every number in the game changed
because of something that table showed.

- **A whole-game bot finds the soft-locks a rules test can't.** The first town started with six plots, and the first
  Town Hall upgrade cost stone. A bot that filled its plots before building a quarry could never get stone, so it could
  never get more plots: stuck forever, gold piling up. A person could do exactly the same. The fix was in the game, not the
  bot: eight plots to start, and hall level 2 costs gold only, with a simtest line saying so. When a bot stalls, ask
  whether a player could stall the same way before teaching the bot around it.
- **A loss penalty that weakens the town is a death spiral.** Losing a siege cost three building levels and 25% of the
  stores; the weaker town lost the retry, and so on, for ever (the bot did over thirty retries). Now a loss costs one level
  and 15%, and each retry makes the wave 15% weaker (up to 45%). Assert in the whole-game test that every bot, weak ones
  included, reaches the ending inside a time limit.
- **Zero damage at every skill level is a bug report, not a balance result.** "Wall 100%" for the 0.3 bot as well as the
  perfect one meant nothing reached the wall. Two causes: enemies trickled in one at a time and died at the edge of the
  field, and one ability out-damaged a tower. Packs of 3–5, and a throwing range so the Mayor can't hit the spawn
  point, gave the table a slope. `dev/siege.mjs` (one siege against a town that exactly meets the checklist, at no aim,
  sloppy, fair and sharp) separates "is the siege fair" from "does the bot build a good town".
- **Build the bot's town plan in tiers.** A flat want-list ("build what the quests ask, then the checklist, then the
  economy") had it saving for towers it couldn't afford while it never built a bakery, its only real income. Tiers
  (engine → main-story buildings → houses → checklist → quests → extras), "saving" whenever something wanted is
  unaffordable, and "build whatever makes the resource you're short of" fixed it.
- **A latched tap must survive a cooldown.** Taps were latched until a sim step consumed them (game-059), but a step
  that couldn't throw because the doily was still cooling down consumed the latch anyway: the tap vanished. The browser
  test found it with a real mouse click. Now the latch clears only once a step actually throws (or after a second).
- **`ctx.filter`, not `source-atop`, to tint a sprite on a busy canvas.** `source-atop` composites onto everything
  already drawn, so tinting a napping sprite painted a lavender rectangle over the background. A CSS filter on the
  context changes only the sprite's own pixels.
- **On a portrait phone, size side-view sprites from min(height, 1.25 × width).** Sized by height alone, enemies were a
  third of the width of a field 310 px wide.

## Game 028 Echoes of Aethermoor v2.0.0: a framework RPG rebuilt as a sim, its mechanics audited, and a whole script voiced from timestamps (2026-11-20)

- **Audit a v1's data before porting it.** Half of what the Phaser build promised was data with no rule behind it: weapons with `statBonus` and no equip command, sell prices and no sell, nine ability effects (`slow`, `taunt`, `guard`, `dodge`, `weaken`, `atk_up`, `revive_minion`, ...) the battle code never read, a "defeat two bandits" objective nothing counted. Grep every field the data declares for a reader; each one without one is a bug list entry, and each gets a sim test named after it.
- **One-time map events must live in the save, not on the map data.** v1 set `ev._triggered` on the shared `MAP_DEFS` object: never saved, so after a reload chests refilled and a cleansed World Tree root took a second soul gem. Keep `G.done[eventId]` and a test that loads a save and tries again.
- **String conditions need a parser with tests.** v1's `not_flag_x` did `replace('not_', '')` and then looked up `flag_flag_x`, so a "offer once" guard never held and Sylvara re-gave a quest every visit. A tiny `cond(G, 'q:a&!f:b|ch>=3')` parser, run over every condition in the script by the sim test, catches the whole class.
- **A quest that needs a resource must keep that resource available.** Slime cores dropped only from chapter 1's encounter table, so leaving chapter 1 without three made Farmer Holt's quest impossible forever. The bot found it: a careful whole-game bot left a quest active at the ending on some seeds.
- **Bosses: more turns, not more HP.** Raising Korvas and the Lich's HP and attack made fights 20+ rounds long and still never lost (a healer outpaces one attack a round). Giving them a second turn a round (spliced half a round after the first) made them dangerous at ~12 rounds; then the recommended levels were set where a careful bot wins ~85–100% and one level lower drops below 50%.
- **The guide is the bot's planner and the player's hint.** One `nextGoal(G)` drives the H key, the journal, a marker over the next person, and the test bot's route (with cross-map BFS over open exits). A hint can't point somewhere the bot couldn't reach, and the bot proves every hint in every chapter.
- **ElevenLabs models on fal, with character timestamps, voice a whole script cheaply.** `elevenlabs/tts/eleven-v4` with `timestamps: true` returns a start and end time per character: one take per speaker (lines joined by `[long pause]`, a mood tag before each) is cut exactly at the line's first and last characters. 190 lines, 14 voices, about $1.30. The results are huge (≈100 KB of JSON per take); a grouped `wait_for_jobs` drops them past its byte limit, and a one-item read under ~50 KB comes back inline into the context, so read big takes one at a time and let them overflow to files. Name clips by speaker + hash of the exact words, so an edited line falls silent instead of playing the old words.
- **Green screen for violet heroes, full despill for glows.** A violet-cloaked cast on the default magenta key would lose their clothes; green works, but a blazing staff crystal lets the key through well inside the figure. For people (who wear no green on a green key) pull every pixel's green down to its other channels, not just a band at the edge. Keep magenta for anyone in green.
- **Keyboard taps shorter than a frame**: walking read only the held-key state, so a press and release inside one frame did nothing on the map (a browser test with `keyboard.press` caught it). Queue the press and step on it too.
- **A "swallow the closing key" guard must only swallow that key.** After a dialogue closes, presses were ignored for 0.25 s so the Space that closed it would not talk again; it also ate the arrow keys pressed right after, and a test walking straight from a dialogue arrived four tiles short. Guard Space/Enter only.
- **A tween that only advances while it is drawn can freeze a gate.** The map's step tween counted toward "busy", and it advanced only in the map's draw; a battle that began mid-step hid the map, so busy stayed true and the in-browser bot never acted in its first battle. Snap tweens when their view is hidden, and count a view's busy only while it is on screen.
- **Something solid you can bump must react differently the second time.** An opened chest stayed solid, and walking into it ran "The chest is empty." Opening it needed no dialogue, so the still-held arrow key bumped it again on the very next frame: the player got the loot and was told it was empty in the same moment. Make a repeat walk-in a silent stop and keep the message for a deliberate Space. Test it with a held key (`keyboard.down`, a pause, `up`), not a single press.
- **A portrait the narrator "keeps" must be dropped when the scene ends.** Narrator lines left the last speaker on screen, which is right within a scene, but closing the dialogue never cleared it, so the next narrator-only line (a chest) brought back Elder Varec from an earlier talk.
- **Blur small, then scale up.** Painting a map's ground blurred a full map-size canvas once per texture (`filter: blur()` on a canvas of thousands of pixels a side): 7–18 s per big map in software rendering, and a visible freeze on the step into a new place on real devices. Drawing each mask at 8 px a tile, blurring that, and scaling it up with smoothing gives the same soft edges 50–170× faster. Then keep the last few painted places (by place and tile size; a phone map is tens of MB), and for the rest put a loading veil up and paint only after it has reached the screen (wait two frames; anything done in the same frame as showing the veil runs before it is painted).
- **A clicked button keeps the focus after its panel hides.** Input that lets a focused button take Space/Enter must check the button is still on screen (`getClientRects().length`); otherwise the first Space after a mouse click on a battle's Continue went to the hidden button, and it was a timing flake in the browser test until it was traced.

## Game 030 Coppergate Lane v2.0.0: a prototype rebuilt on another game's engine, a boss tuned by sweeping levels, and two media budgets that ran out (2026-11-21)

- **The fastest 2.x is the last 2.x.** game-030 was rebuilt by copying game-028's pure sim (`act(G, cmd)`, battle, rules, world,
  guide, bot), its two views and its UI, then replacing the data and the few rules that differed. The bot played a whole game
  on the first run; the work was content, balance and media, not engine. Keep the sim's shape the same from game to game so
  this stays true.
- **Tune a boss by sweeping party levels, not by playing it.** A tiny script (`for lv of [4,5,6,7,9]`, 20 seeds each, careful
  autoCommand, a few supplies) showed Big Bertha losing to a level 5 party in under five rounds. Two edits to her HP and attack
  later the table read 4 wins in 20 at level 4, 10 at 5, 20 at 6: that curve is what the guide's recommended level should say.
- **Foes that differ are mostly data.** Distinct behaviour came from five small fields: ability weights and `when` conditions,
  `cd` cooldowns, an `aim` (weakest, random or the taunter), a `tell` that fires a turn later, and `steal` and `summon` as two
  new ability kinds. A thief that holds your gold until it dies must also be part of the retry snapshot.
- **A bot gate must not wait on a view that has stopped drawing.** In the browser the autoplayer stalled after the first scene
  with a painted backdrop: the map stops drawing in a scene, so its walk animation stayed "busy" and the bot's `mapView.busy`
  check never cleared. Gate the bot on what the sim and the thing on screen need, not on every view.
- **fal and ElevenLabs bill separately, and either can run out mid-set.** fal reported "ready" from `check_account_status`
  while jobs were still refused with `balance_exhausted`; a rejected submission key is remembered, so a retry needs a *new*
  key. Test with one cheap job, not the status call, before resubmitting a batch. ElevenLabs showed 2,093 credits left of
  296,000, so only the effects and the battle shouts were made. When the user came back, the limit read 406,000 (a plan change):
  check `account_get_usage` again instead of assuming it is still empty. Then the music (seven tracks, 900 to 1,200 credits each,
  estimated at 1,650) and all 64 lines of dialogue (about 7,000 credits) went through. Prices differed from estimates both ways: a
  sound effect cost 17 against an estimate of 55. Price one of each kind first, read the charge from the run, and spend the
  budget on the things that make the biggest difference first.
- **Sheets come back in their own layout.** The item sheet was prompted as a 4×3 grid and returned four ragged rows with two
  of the twelve things duplicated. Cutting by blob in reading order and mapping by index (after drawing the boxes over the
  picture and looking) was quicker than reprompting.
- **ffmpeg can hang on a filter chain.** `silenceremove` followed by `loudnorm` in one `-af` chain ran forever on a three
  second effect, and ffmpeg also reads stdin unless told not to (`-nostdin`). Two passes through a temporary file fixed both.


---

## Game 144: NEBULA REQUIEM — a 3D bullet hell with an anime story, fal art and ElevenLabs voices (2026-11-21)

A horizontal three.js shmup in the sim/view layout: three pilots with their own guns, supers and voiced stories, capital
ships whose hulls are solid walls, six multi-phase bosses with destructible parts, eleven power-ups and nine synergies,
and a survival mode. What the next game should know:

- **A view keyed by sim id must reset when the game object changes.** Ids restart at 1 in every new run, so a boss model
  matched by `B.id` was reused by the next run's boss: every boss after the first rendered as the stage-3 organ in the
  photo tour. The view now drops every id-keyed model when `G !== this.game` (`js/view/view.js` `reset()`). Any view
  that caches by sim id needs this; the attract demo restarting behind the title triggers it too.
- **Don't cull mounted parts by position.** Boss parts far behind the boss (the Bellwether's engines, 8 units back) sat
  past the "off screen" cull while it flew in and were deleted, so its armoured core opened at once. A part lives and
  dies with its host (`e.part ||` in the cull filter). Found by a simtest line, not by looking.
- **Put a boss's weak points where the guns can reach.** The engines sat inside the hull's line of fire; shots hit the
  wall first and the perfect bot died four times waiting for a core that could not open. A balance table that shows
  *where* deaths happen (`boss p1 pt10: 14`) found it in one run.
- **Bosses scale by stage, not by one constant.** With one HP multiplier the stage-1 boss took 100 s and the final one
  50 s, because the player's power snowballs. A per-boss factor (`STAGE_BOSS_HP`) fixed the curve.
- **Two fairness rules the bot asked for:** no aimed fire from inside ~3 units (a point-blank shot can only be guessed),
  and beams that hold their line after the telegraph rather than sweep the whole screen.
- **Painted backdrops must be dimmed per stage.** fal paints at full brightness; behind bloom and additive bullets the
  Heart's white star washed the play field out completely. Each stage carries `sky.dim`; scenery gets ~50 % colour and
  ~30 % glow; and far planes face the camera (a leaning boss camera saw their edges otherwise).
- **fal ignored a chroma key once; fix it with an edit, not a regeneration.** One portrait came back on white (on a white
  flight suit). `nano-banana-2/edit` "replace the background with green, change nothing else" kept the face; putting the
  key instruction at the *start* of the prompt made every later portrait come back keyed.
- **Square halos round every bright object: the sanitize pass the game-065 note asks for was skipped.** Clamping `pow()`
  was not enough: additive bullets, sparks and glow materials at ×3–6 stack past the half-float maximum, and each
  infinite pixel blooms into a box. A pass between the RenderPass and the bloom zeroes non-finite pixels and caps the rest
  at 6 (`SanitizeShader` in `js/view/stage.js`). Proof: a quad writing `0/0` and `1/0` changed 24 of 24 sample points far
  around it without the pass and 0 with it; the browser test keeps that check. The step is now in the scaffold checklist.
- **Phone browser tests about controls should run in god mode.** At `&fast=4` an idle ship in a slow landscape test was
  shot down to Game Over, so a later BOMB tap "failed" while the ship was exploding. Test the controls on a ship that
  can't die; test dying separately.
- **Meshy models need a per-model turn, checked from two views.** Each text-to-3D result comes back in its own facing
  (hulls mostly nose −x, creatures and robots facing +z, one ship +z). A side-on gallery alone misled me twice (a nose
  seen head-on, a skull seen from above); a gallery with a top view as well (`dev/models.html`, `?rot=0` for the raw
  facing) settled each in one look. Keep a table (`FIT` in `js/view/meshy.js`) of turn, size and boss offset, and keep
  the procedural model as the fallback while GLBs load.
- **Meshy turns "a body segment" or "a dragon head" into a whole creature.** Say what it is not: "an object not a
  creature, no head, no legs", "head only, no neck, no body". A redo needs new operation ids (`NR_TAG=v2-`).
- **Shrink Meshy GLBs before committing.** 2K PBR textures made each model 5–9 MB; rewriting the embedded images at
  512 px (`dev/meshy/shrink.py`, Pillow only) made them 0.2–1 MB with no visible loss at game scale.

## Game 145: VACANCY — a procedural city you can walk into, floor by floor (2026-11-21)

A first-person walking simulator in three.js ([game-145](../../game-145/)): an 11×11-block city from a seed, about 450
buildings, every floor of every building walkable, with a ten-diary lock-and-key story on top. What carried it:

- **One tile grid for outside and inside.** Every building owns a rectangle of the city's 2 m tiles and stacks its own
  levels on them; walls live on tile edges (`eN`/`eW` arrays per level, [interior.js](../../game-145/js/sim/interior.js)).
  A single `moves(C, L, tx, tz, canOpen)` ([world.js](../../game-145/js/sim/world.js)) answers "where can I step from
  here" for the street, the stairs, doors and locks; the walker's collision, the A* the bot walks with and the
  solvability proof all call it, so they can't disagree.
- **Switchback stairwells as a grid rule.** A 2 × (S + 2) footprint: level L's run climbs in column L % 2, and on level
  L + 1 the tiles above it are a railed void with one open edge. Leaving the top of a run moves you up a level; stepping
  off a landing onto the void drops you onto the top of the run below. The top of a run is a wall from the floor below
  (a step-height check, not a special case).
- **Repair after layout, then prove it.** After rooms, furniture and decay, flood every building from its doors and knock
  a broken wall through to any pocket nobody can reach (it reads as decay). The simtest floods every floor of six whole
  cities. It found two real bugs: mezzanine voids that swallowed the stairwell landings (keep a walkway round the
  stairwell), and vending machines placed *after* the repair that sealed small rooms (place anything solid before it).
- **Holes in floors must not cut their floor in two.** Make the hole, flood the level, undo it if anything walkable went
  unreachable. Falling through one is a feature, not a trap: the room below is always connected.
- **Story gating by construction.** Tool k lies with diary 2k+1; a diary's building is only ever locked with a tool found
  earlier. The proof walks the whole chain over 30 seeds with the real A* and only the tools found so far.
- **Streaming that you can see into.** The city is built a block at a time and interiors a building *level* at a time
  near the walker. Window panes are one merged mesh per block whose vertices carry `(building × 16 + level) × 2 + broken`;
  a shader looks that up in a 1024 × 16 `DataTexture` of "built" flags and shows dark glass until the rooms behind exist,
  then clear glass (or nothing). No per-building meshes, no pop.
- **Swapping a stand-in texture for the real one: dispose first** (three r165, WebGL2). A texture first uploaded from a
  64 px canvas gets immutable storage at 64 px; setting `t.image` to the 512 px photo and `needsUpdate` then fills only
  its corner, and every wall shows big blotches. `t.dispose(); t.image = img; t.needsUpdate = true;` reallocates.
- **A full-screen touch layer above the HUD eats HUD taps.** The look zone (right half of the screen) sat above the
  pause and journal buttons; the size test passed because it only measured boxes. Put the touch deck *under* the HUD and
  test `document.elementFromPoint(centre)` is the button.
- **Dust motes at the lens.** Size-attenuated `Points` that drift within a few cm of the camera become huge white disks.
  Push any mote inside ~0.9 m back out to 1.2 m each frame.
- **Meshy vehicles as instanced meshes (v1.1.0).** Seven text-to-3D vehicles (210 credits, all right first time) fill
  every street: `fit()` measures each model's box, turns the long axis onto the sim's layout axis, scales to a real
  length and grounds it; one `InstancedMesh` per model part per city block, with `setColorAt` tints for faded paint.
  The instances share the model's geometry, so a block's disposer must free only their instance buffers. Resolve
  model URLs with `new URL(..., import.meta.url)`, or a dev gallery page in `dev/` 404s them
  ([vehicles.js](../../game-145/js/view/vehicles.js)).

## Game 146: JINGLE POP — a bubble shooter with traced shots, a bot that previews every aim, and ElevenLabs for everything (2026-11-22)

A Christmas bubble shooter in three.js ([game-146](../../game-146/)): a hex grid hanging from a ceiling, 36 generated
levels, five grid specials, eight power-ups, a swap tray and an endless mode.

- **Trace the shot when it is fired, then fly the path.** `hex.traceShot` solves the whole flight up front (ray against
  circle for every ball, mirror at the walls, the nearest free cell that touches something), and the sim only moves
  the ball along the stored polyline. Nothing on the board moves during a flight, so this is exact. The aim guide, the
  bot and the real shot then agree by construction, and a save taken mid-flight round-trips (the path is in `G.shot`).
  Use a hit radius a little under one ball (0.86 here), or shots stop on balls they visibly pass.
- **A hex grid that can push rows in from the top** keeps a parity offset (`G.par`) instead of fixed even/odd rows.
  `unshift` a row and flip the parity, and every existing ball keeps its x.
- **The bot runs the real rules.** `game.preview(G, kind, colour, trace)` copies the grid, runs the real `land()` and
  reports what happened. The bot scores ~100 aims × each tray option with it. It is exact (specials, chains, drops,
  presents) and costs about 300 small copies per shot, fine in Node. Skill below 1 picks among the top few and
  wobbles the aim, which produces realistic misses.
- **What the bot found in generated levels.** Shapes with a thin stalk to the ceiling (a tree point-up, a star, a
  wreath on a ribbon) were cleared in one to three shots by popping the stalk. So were boards painted in rows or big
  clusters, where one pop at the top dropped half the board. Two generator rules fixed both: every shape hangs from a
  full two-row band, and a post-pass breaks any colour group over six (four in the top rows). Check it with the
  perfect bot over several seeds; a level the perfect bot clears in under five shots is broken. The opposite also
  happened: a corner ornament boxed in by two lumps of coal (a top-row corner cell has only two neighbours) could never
  be matched. Unmatchable blockers need a placement rule (no coal in the top rows, every ornament keeps two non-coal
  neighbours) and a level proof for it.
- **"The ceiling drops after N misses" never fires for a competent player.** Every bot at every skill cleared every
  level, because the miss counter resets on any pop. The classic answer works: every shot adds pressure, a miss adds
  double. Weaker bots then start losing in the last chapters while the early ones stay forgiving. Assert those bands in
  the simtest.
- **Power-ups that pierce need a cap.** A candy cane that passes through everything zig-zagged through whole boards
  off the walls; nine ornaments, then it shatters.
- **Par from the bot, baked.** `dev/balance.mjs` writes `js/sim/data/par.js` (the perfect bot's median × 1.35 + 2). A
  formula from the ornament count was useless: the bot's shot counts vary 3× between levels of the same size.
- **ElevenLabs can make the images too.** The fal account was out of credit, and the ElevenLabs connector's
  `gemini-nano-banana-2.1` (an `image-generation` node with `aspect_ratio` and `resolution`) took the same prompts: 1K
  images at about 200 credits, 2K at about 300. There is no system prompt field, so put the shared style paragraph at
  the top of every prompt. Pose variants are `creative_edit_image` with the base sprite's node in `connect_from`. The
  magenta key came back as about #d040d0, not #ff00ff: measure the key from the border, never assume it.
- **The status poll is huge.** `creative_get_flow_run_status` returns every generation's full prompt twice and long
  signed URLs. Poll a batch once it is surely done, and copy only the content URLs into a download list.
- **A key or tap pressed during the shot's cool-down must survive.** `step()` returns `{ fired }` and the fire latch is
  cleared only then (with a 0.5 s expiry so a stale press never fires a surprise shot).
- **Test fixtures on a hex grid need real neighbours.** A "column" at c = 0 / 1 in alternating rows is not connected
  (an odd row sits half a ball to the right), so the whole thing fell and the loss test passed for the wrong reason.
  Build fixtures with `put(G, r, 0, …)` in every row, and assert the setup (`cellY(G, 14) > DEAD_Y`) before the
  outcome.

## Game 147: Inn Over My Head — Meshy rigs for every character, ElevenLabs references for every model (2026-11-23)

A cozy RPG and inn manager whose every 3D asset is a Meshy model built from ElevenLabs art. See
[game-147/dev/meshy/README.md](../../game-147/dev/meshy/README.md) for the pipeline.

**Paint the reference, then model it.** ElevenLabs Nano Banana 2.1 painted each character and monster full-body on
white (one shared style paragraph, "neutral A-pose, arms slightly away from the body"), and Meshy image-to-3D (smart
topology, 1,800–9,000 triangles, textured, 2K) turned each into a GLB for **15 credits** in about a minute, half the
price of text-to-3D (preview 20 + refine 10), and the models match the 2D portraits. Items came from 4×4 sheets at 2K
(one image, 16 objects); cut each cell by its ink bounding box, ignoring rows and columns with only a few ink pixels
(stray sparkles widened two crops). 75 models, no failures, 1,140 credits.

**Thin features over the eyes don't survive.** Ember's wire glasses and a soot smudge came out as a smeared, warped
face. An ElevenLabs edit of the reference ("same character, same pose; remove the glasses and the smudge") and one more
15-credit model fixed it. Check every face at close range (crop the thumbnail) before building on a model.

**Rigging needs a readable body.** Meshy auto-rigging (5 credits, 24 bones, walk and run included) worked first time on
the chibi heroes despite their big heads, but failed with `Fail to invoke pose estimation` (a 500, `submission_unknown`)
on a merchant with a huge backpack, a lady in a wide skirt and a stub-limbed mushroom. Rebuilding the two people with
`image-to-3d --pose-mode a-pose` (arms clear of the body) let them rig. Creatures without humanoid limbs get
procedural motion under the same clip names instead.

**Library clips are 3 MB each until you strip them.** `animate` (3 credits per clip) returns the whole rigged character
with one clip, and its armature-only output is FBX. `dev/meshy/clip.py` keeps only the nodes and the animation samplers'
accessors: 3 MB to 30–120 KB. three.js binds the clip to the character loaded once, by bone name. Zero the Hips'
horizontal translation (keep its vertical bob) so the game places characters, not the clip.

**Redo with new operation ids.** The CLI journals `--operation-id` locally; resubmitting a failed rig under the same id
with a different payload is refused (`operation_conflict`). Give pipelines a tag for redos.

**Ink outlines on skinned meshes.** The inverted hull must be a `SkinnedMesh` bound to the same skeleton and bind
matrix, or the outline stays in the bind pose while the character moves. `MeshBasicMaterial` has no `objectNormal`
without skinning or an env map, so push the vertex along `normal`.

**A 3/4 orthographic arena.** Two spots that differ only along the camera's view direction overlap on screen; place
units by screen position as well as ground position. Keep tall scenery on the far rim only. Fighters facing straight at
each other show the camera their backs on the side away from it; angle them toward the viewer.

**Phones.** A whole dollhouse in 390 px makes dust bunnies a few pixels wide. On narrow screens the camera uses a closer
span and a drag pans sideways (a press that moves 12 px is a drag, not a tap).

**Bugs the tests found.** A story goal that checked `dust === 0` never fired, because the same tick that ran the check
added dust again (now `< 1`). A battle where every hero was already down when an enemy's turn came never ended (the AI
step now checks for the end first). A recruit who needed two of a scarce drop (one for her task, one for her favourite
stew) could stall the story; she now cooks the stew herself from the one you bring. An unpositioned overlay `div` sat
under the fixed canvas and swallowed no clicks at all: the canvas got them.

## Game 148: Glimmerglade — a sort puzzle proved by its own pour rule, BiRefNet cut-outs, and a casual bot that remembers (2026-11-24)

A fairy ball-sort puzzle in Canvas 2D with every picture and sound from ElevenLabs. What the next game should know:

- **One rule function for the game, the hint, the bot and the generator.** `pour(tubes, blooms, from, to)` in
  [rules.js](../../game-148/js/sim/rules.js) is pure and never mutates; `act()`, the DFS solver, the firefly hint
  and both bots all go through it. A level the generator proves is therefore solvable by exactly the moves a player
  makes, and the simtest replays each level's proof line through `act()` to win in par. Tube states as short strings
  (`'aBc'`, uppercase = hidden under mist) make the memo key (sorted tube strings + bloom count) cheap: all 50 levels
  generate and prove in under 0.1 s, and a hint from any position is instant.
- **Par from a solver that isn't optimal still works for casual stars** if you tighten its line: `tighten()` drops
  any pour whose removal still wins. Players can beat it, which feels good.
- **A random casual bot is useless in a sort puzzle** (≈560 pours a level, failing late ones). A bot that refuses
  positions it has already seen, prefers matching pours, undoes out of dead ends and restarts when a bloom seals it
  in plays like a person (≈29 pours for a par of 24) and gives a meaningful stars-by-chapter table.
- **ElevenLabs' BiRefNet node beats colour keys for sprites with translucent parts.** Paint on "plain flat solid
  light grey studio background", wire a `birefnet-v2-bg-removal` node to the image node and run it (about 30 credits):
  the result has real alpha and the fairy's dragonfly wings stay translucent. No key colour to choose around the
  subject's palette, no despill. Grid sheets cut cleanly by equal cells when the prompt asks for "plenty of empty
  space around" each figure.
- **A provider filter can block a harmless prompt.** "A tree spirit… an elderly face formed in bark" was refused;
  "a kindly old willow tree with a gentle friendly face naturally shaped in its bark, like a storybook tree character
  for young children" went through. Rephrase toward the storybook framing instead of retrying the same text (a retry
  is charged).
- **A 1:1 2K backdrop crops well in both orientations** with `background-size: cover`; ask for "the whole center is
  soft, hazy and out of focus, because a puzzle board sits in front of it" so the board reads on top.
- **Landscape phones need the tool bar on the side.** At 844×390 a bottom tool bar left the board 228 px tall; a
  right-hand rail (`@media (orientation: landscape) and (max-height: 520px)`) and a right margin in the view's layout
  made blossoms about 40% bigger. The browser test checks blossom boxes against the tool bar's rectangle, not just its
  top edge, so it is right for both layouts.
- **Don't `finish()` an infinite CSS animation in a test helper**: it throws `InvalidStateError`. Skip animations
  whose `getComputedTiming().endTime` is `Infinity`.
- **Things in a container travel the way the container allows.** v1.0.0's pour was one Bézier from slot to slot, and
  the owner saw at once that the wisps passed through the glass. The fix is a path of segments (up the middle of the
  source, an arc at the higher mouth's height, down to above the target, down its middle) plus a draw-order rule:
  outside the glass, overlapping any blossom means behind it. Test it as geometry, not by eye: sample every
  from→to pair through the view's own position function and assert containment and layering (`flightAudit` in
  `game-148/dev/browsertest.mjs`); run it on a two-row phone layout too, where the only failures were.

## Game 149: Echoheart Academy — a visual novel written in a compiled script, an A-pose Meshy cast, and bugs only a picture shows (2026-11-25)

An anime visual novel RPG: 74 scenes, a 3D campus for free time, four friends with heart events and romance, six
mini-games, turn-based battles where Kai's Echo copies any spell (an enemy's too), and a rescue against a moon clock.
fal for 70 paintings, Meshy for 15 models (11 rigged, 91 clips), ElevenLabs for 6 themes, 16 effects and 50 voice lines.

- **Write a VN's story in a tiny line language and compile it at load.** `hana blush: line [v:thanks]`, `choice` with
  `- text | hana+3 flag:x -> label`, `if hearts:hana>=5 -> x`, `battle archive`, `mini runes 1 hana`, `call scene`
  ([js/sim/vn.js](../../game-149/js/sim/vn.js)). The compiler rejects an unknown speaker or a missing label, and the
  simtest walks every compiled op to check that every background, CG, sprite, theme, sound and voice file it names
  exists. That caught Hana's missing "surprised" sprite and Hollow Veymont's voice lines pointing at `hollow-*` files
  when they were recorded as Veymont's. Two semantics to get right: `end` in a *called* scene must return to the
  caller (the first version also ended the Festival scene that called the dance menu), and the scene interpreter must
  run until it *needs the player*, so tests should start scenes through the same function the game does
  (`playScene`), not the bare `startScene`.
- **The purity grep reads story text too.** `story.js` failed purity because a line said "the seat by the window." and
  the check looks for `window.`. Rewording was cheaper than a smarter grep; just know it can happen.
- **Ask Meshy for an A-pose up front.** With `--pose-mode a-pose` on every humanoid image-to-3D job, all eleven rigs
  succeeded first time (game-147 had to rebuild three). Image-to-3D also dropped the principal's cane and staff, which
  left his hands free for the rig. 15 models + 11 rigs + 67 clips came to ≈ 480 credits.
- **Flood-filling a light grey backdrop eats light shirts and silver hair.** The first cut also removed every
  enclosed pocket of near-background colour and punched holes in white shirts and Lys's hair. Keep only *big*
  pockets of almost exactly the backdrop colour, count a pixel as background only if it is light *and* colourless, and
  for waist-up sprites (which run off the bottom of the picture) don't seed the fill from the bottom edge
  ([dev/art/export.py](../../game-149/dev/art/export.py)).
- **Big fal batches overflow the conversation.** `wait_for_jobs` on 16+ jobs came back as a saved file; parse it with
  a script (`grab.py`) rather than reading it in.
- **`object.visible = a && b && flags[x]` can be `undefined`, and three.js only skips `false`.** A friend's model
  stood at her door before you'd met her because the expression ended in an unset flag. Coerce with `!!`.
- **Two CSS classes called `.pop`.** The damage numbers' `.pop` (with `transform: translate(-50%, -50%)`) also matched
  the sprite entrance class, so every VN sprite floated half its height up with its head off screen. Only
  `getComputedStyle(...).transform` showed why. Give effect classes specific names.
- **Close a sheet *after* sending its action, when closing it changes the sim.** The place sheet's buttons closed the
  sheet first; closing tells the sim to leave the place, so the action that followed was refused ("looking around
  the library" did nothing). The browser test caught it on its first run.
- **The bot found three balance bugs in an hour.** Bonds rose 3× too fast (a rotating bot reached 100 with all four);
  the party reached the boss at level 4 because XP came only from story battles; four of six mini-game goals let a
  clumsy bot score S. Each became a band in `simtest.mjs`. A story battle that can be lost now offers *Try again*, and
  each retry thins the foes' HP by 10% (to 60%), so no player is ever stuck in a VN.
- **A reachability proof for pickups.** A flood fill with the real mover (`step()` in eight directions) found a charm
  outside the island and another inside the lab's walls.

## Game 150: Folio & Fable — a procedural book engine drawn twice, a side-on shop that pans, and ElevenLabs for everything (2026-11-26)

A cozy bookshop management game ([game-150](../../game-150/)): a command-driven sim (`act`) with a shop clock
(`step`), a Canvas 2D doll's-house shop, a DOM UI, and three.js only for the books. What carries over:

- **One painter, two outputs.** Every book is one seed → a `look` (material, colour, metal, tooling pattern, emblem,
  page edges, clasp, size; `js/sim/books.js`). `js/view/covers.js` paints the cover in three *modes* from the same
  code: `color`, `metal` (white where the tooling is gilt) and `bump` (tooling raised). The list thumbnails use the
  colour pass; the 3D book uses all three as `map`, `metalnessMap` (with `metalness: 1`) and `bumpMap`, plus a
  roughness map derived from the metal mask so gilt shines and leather stays matte. Because the masks come from the
  same drawing calls, the gold always sits exactly on the painted tooling.
- **A shelf view that stays cheap.** The 3D bookcases draw each shelved book as one box with only its spine textured
  (64 px wide); the full book with seven textures is built only for the inspector. Rows that aren't full get a prop
  (a candle, a plant, a globe) so a sparse shelf still looks cozy.
- **A side-on shop on every screen.** Scale the backdrop *with the furniture*, not with the canvas: the room is about
  three furniture heights tall, wider shops pan (drag), a tall phone caps the zoom (about three spots across) and fills
  the space above the painted room with dark ceiling beams. Fitting the painting to the canvas height made the windows
  enormous next to tiny shelves on desktop and the door fill the screen on a phone.
- **Signs go where nothing stands in front of them.** Section labels on a shelf's plinth were hidden by the ferns and
  armchairs on the floor row in front; hung above the shelf, they are always readable.
- **The purity grep reads prose too.** `simtest` failed `data.js` because a story line said "Look out the window." The
  regex can't tell code from strings; rewording ("out of the window:") was simpler than teaching it.
- **Emblems grow faces.** A cauldron drawn as a pot with three bubbles above it read as a smiley face on every cookbook
  cover; steam curls fixed it. Look at generated *code* art for faces as well as painted art.
- **Story beats that pause the clock pause the tests.** Chapter 1 finishes mid-day (the third sale), Old Vellum's
  beat opens and the shop clock stops until it is read, by design. The browser test waiting for closing time sat
  still for two minutes. Tests that wait for the day to end must click through beats as a player would.
- **Read a WebGL canvas in the same task as its render.** Without `preserveDrawingBuffer`, `drawImage` of a three.js
  canvas in a later task returns a cleared buffer; the "not blank" check renders and reads in one `evaluate`.
- **ElevenLabs, all media** ([art](../../game-150/dev/art/README.md), [audio](../../game-150/dev/audio/README.md)):
  - *Music defaults to four takes.* The estimate for four 60 s tracks was 20,680 credits; with `generations_count: 1`
    it was 5,170 and the charge 2,820. Always estimate music first.
  - *BiRefNet can drop an object.* On a 3×3 furniture sheet it kept eight pieces and removed the shop counter
    entirely (alpha 0 over the whole cell). Check every cell of a cut-out, and key the missing one out of the flat
    grey yourself (flood fill from the border).
  - *The model's grids are never even.* Cutting a 3×3 sheet into equal thirds sliced the lamp and the counter and gave
    the fern a neighbour's leaves. Find each figure as a connected blob of alpha and name them in reading order
    (`game-150/dev/art/export.py` `blobs`).
  - *Ask for empty furniture.* "A bookshelf with four completely EMPTY shelves" let the view draw every book's real spine
    into the sprite at measured row positions, so the 2D shop shows the actual stock.
- **Pacing found by the bot.** The first whole-story run ended on day 13 with the shelves sold bare. Ordinary sales
  now give a third of a renown point, visitors grow more slowly, the town's inspirations need 70 and 200 points, the
  star fragment must come from the Observatory, and a **donation basket** leaves one to three old books every
  morning, which keeps a low-stakes shop from emptying. The good bot now ends on day ~23 (asserted ≤ 45 and ≥ 15).
- `dev/cloudtest.mjs`: the sign-out check looked for the `/auth/v1/logout` request without waiting for it and failed
  one run in three on a slower page; it now waits up to 5 s like the other checks.

## Game 151: One Shot — match-3 rounds that charge one graded shot, a Meshy fleet in a day, and a beam nobody could see (2026-11-27)

A space shooter crossed with match-3 ([game-151](../../game-151/game-plan.md)): every match charges a beam and fires
missiles at escorts; after the escort waves the beam fires once and is graded against three requirements. Media:
eight Meshy image-to-3D models from ElevenLabs reference pictures, ElevenLabs music, effects and voices.

- **A cinematic timed by the view's clock lags a fast-forwarded sim.** Every screenshot of the Lance firing came out
  with no beam: the browser tests run `&fast=4`, so the sim was 3.5 s into the shot while the view's own timer, fed
  real frame time under SwiftShader, was still in its 1.3 s charge-up. Anything the view animates in step with a sim
  phase (a beam, a countdown, a dodge) should read the sim's phase time (`m.t`) while that phase lasts and only
  fall back to its own clock for the fade-out (`js/view/view.js`, `beamT`). It also makes Skip land the beam where
  the readouts are.
- **A stand-in cloned before the model loads stays a stand-in forever.** Escorts launched in the first second
  (tests, or a fast phone with a slow network) cloned the procedural octahedron, which never got replaced. Mark each
  clone as a stand-in and swap the model in on the frame it arrives.
- **Gunmetal enemies vanish against space.** The Meshy drone matched its reference art perfectly and was invisible
  at 40 units under toon shading: give dark enemies an emissive tint and an additive glow on the side that faces the
  camera. A glow on the far side is hidden by the hull, which we found by drawing it at the engine first.
- **With an off-centre projection, use `scene.background` for the sky.** The board covers half the screen, so the
  camera's projection is shifted into the free region (`projectionMatrix.elements[8]/[9]`). A half-sphere skybox
  then showed its seam on screen; a background texture fills the screen whatever the projection.
- **"Portrait" means the scene's region, not the window.** On a 390×844 phone the 3D region left above the board is
  390×317, wider than tall, so a camera rule keyed to `w < h` never fired and the ship sat under the gauges.
- **Meshy on ElevenLabs references, eight for eight.** One shared "mechanical design reference … three-quarter view
  from above and in front … plain white background … no face, no eyes" paragraph gave eight usable ship models with
  no reruns (15 credits each, under a minute each). Rewrite "fanged maw" and "eye-like core" before generating:
  the prompt forbids faces, and the subject must too. Long ships face the player nose-on and read as a dot; turn
  them three-quarters in the holder (`boss.holder.rotation.y`), and check every model's facing on a gallery page.
- **Rounds change the economy.** Moving from one long charge to several rounds roughly tripled the charge, and
  escorts with 2 HP died before ever firing. The balance bot found both in its first run; requirements were rescaled
  from the bot's own totals and escort HP raised to 5–12. A barrier the 0.6 bot failed fifty times with every upgrade
  maxed was a design bug, not a skill check.
- **v1.0.1: ElevenLabs voices are not mastered to one loudness, and nothing ducked them.** MIRA's calm take came back
  at -33 LUFS, Juno's shouts at -16 to -20, the music at -12: the opening line was inaudible under the title theme.
  Normalise every cut line to one LUFS target in the pipeline (`ebur128` then `volume` and `alimiter`), keep music
  well under the voices, and duck music and effects while a line plays. Put the duck on gain nodes of its own after
  the volume buses: a duck and a volume change on one `AudioParam` fight over its automation. And in a test, don't
  read a duck off an idle bus: Chrome doesn't advance automation on a gain node with no signal through it.
- **A clip asked for before it decodes is silently dropped.** The intro fires on the same tap that creates the audio
  context, before any clip has decoded. Queue the line and play it when its buffer arrives, and have the next line
  wait for the one being spoken.
- **"Shots" need weight, not a hiss.** One sound per missile meant several thin hisses per match, and a hull-hit
  sample pitched up for a minor hit read as a slap. One heavy volley per burst (alternating two takes), real impact
  and kill samples, and a 110 → 42 Hz sine thump under each make them feel like cannons.
- **v1.0.2: tune for a person's pace, not the bots'.** Both balance bots made a move every 0.45–1 s and found a good
  swap most of the time; a player reported failing the second mothership every time. A casual-pace bot (a move every
  1.5 s, the best swap a fifth of the time) reproduced it at once, and also showed the late game's real wall was
  survival, not charge: it was shot down before the shot. Keep a slow bot in the campaign bands (`skill 0.25`: wins
  within 20 sorties, at most two tries at mothership 2, five anywhere) so the next rebalance can't drift back.

## Game 152: HAYATE RIVER STRIKE — a river generated ahead of the boat, open-ended boss arenas, and a bot that found every balance hole first (2026-11-27)

A 3D top-down river shooter (River Raid × 90s shmup) with a jump, fuel and a 15-node skill tree, in the sim/view
layout. What the next game can take from it:

- **Generate a scrolling world as segments made ahead of the player, with the generator's RNG state inside `G`.**
  `js/sim/river.js` keeps `segs`, `endY` and its own `rngState` in `G.river`, so the river's shape never shifts with how
  many shots were fired, and a save is a JSON round trip (`Infinity` needs a replacer/reviver in `serialize`). Each
  segment eases its centre and width from the previous segment's end with a wiggle that is zero at both ends
  (`amp × sin(π k t)`), so segments always join without a seam.
- **A boss arena is a segment with `len = Infinity`.** The generator stops at it, the boss rides a fixed distance ahead
  of the boat for as long as the fight takes, and when the boss dies the arena gets a real length and the generator
  carries on. The view must then drop the terrain chunks it already built past the new end
  (`terrain.dropFrom(G.river.endY)` on `bosskill`).
- **A sandbar next to a chokepoint squeezed a channel to 5.3 m** although every island segment widened the river: the
  width eases in from the previous (narrow) segment while the sandbar rises. Clamp the sandbar to `hw − MIN_GAP` at
  every row, and prove the narrowest channel over 60 seeds × 3 sectors (`narrowest()` in the simtest).
- **The bot table found three design bugs before any were drawn.** Fuel, not combat, killed the perfect bot in 5 of 8
  runs; one 14-core rank of Extra Barrels (+50% firepower) made the weakest bot unbeatable; and the final boss stalled
  because its bridge tower sat behind its shielded core, where no shot could reach. Each became a number change plus
  a test (a simtest line now checks that no part hides behind a shielded core).
- **Aim every enemy shot when its telegraph starts** (`lockAim` in `patterns.js`) and draw that aim line. The warning
  then shows exactly where the shot goes, so a dodge is always possible, and the bot can read the same line.
- **Hand-built terrain strips need their winding worked out per side.** The water and both banks were culled on the
  first screenshot (only the trees showed): a strip whose columns run toward +x needs `(a, b, c), (b, d, c)` to face
  up, and the left bank, whose columns run toward −x, needs the reverse.
- **A sparkle drawn per noise cell fills the whole cell.** `step(0.985, hash(cell))` drew white rectangles across the
  water; keep the cell hash for *which* cells sparkle and draw a small glint inside the cell from `fract()`.
- **Meshy lays boats along X, bow at −X.** Look at every model from above with an arrow pointing downriver
  (`dev/models.html`) before setting yaws: boats that travel with the player turn −90°, bosses that face the player
  +90°, and one boss came out the other way.
- **ElevenLabs' image filter blocked a sprite prompt that gave a character's age** ("a 19-year-old … girl"); "an adult
  speedboat racing pilot" went through. Two of five music generations failed server-side and were not charged; rerun
  only those.

## Game 002 Gemcore v3.0.0: a match-3 grown into a full game, a sim that returns steps, bots that set the difficulty, and ElevenLabs for everything (2026-11-30)

The Canvas 2D rebuild of the match-3 became a 30-level, five-world game with quests, boosters, a mascot and generated art, music, effects and voice. What the next match-3 should know:

- **The sim returns steps; the view only animates them.** `resolveMove` mutates the board to its final state and returns `swap`, `clear`, `fall`, `shuffle`, `transform` steps carrying stable gem ids, per-cell delays for chain reactions and the fx to play. Animation timing never touches a rule, the whole game runs in Node, and the view ends every move with a `reconcile()` that snaps sprites to the sim, so a skipped animation can never leave the board wrong.
- **Calibrate levels with two bots, and measure scores the way the game ends them.** A random-legal-swap bot scored almost the same as a greedy one (cascades dominate), which showed the scores were mostly luck: refills now avoid completing a match on arrival 70% of the time. A goal-aware bot (ice under the match, crates beside it, target colours) set each level's moves so it wins about 85% (70% on bosses); levels that still needed 45+ moves had too much thick ice and were redrawn, not given more moves. Score-only levels play every move (stars from the score); objective levels end when met, so their star scores are measured at that moment, not from full play.
- **A body background hides a `z-index: -1` backdrop.** The world paintings were invisible until `body { background: transparent }`: body's background paints above negative-z children when `html` has one too.
- **`font: 800 20px Outfit` with no generic family falls back to serif** when the web font is blocked (as in the tests). Always end a font shorthand with `system-ui, sans-serif`.
- **Quests must be possible.** "Clear 48 Sunstones" was offered on day one, before sunstones exist. Quest definitions carry the first level that makes them possible, filtered by how far the player has got.
- **Serve the page to Playwright by routing, not by a server.** `context.route('http://host/**', fulfill from disk)` runs the whole browser test with no listening process; expose a `busy` flag on a debug object and wait on it instead of guessing animation lengths.
- **ElevenLabs:** a 2×2 pose sheet and a 3×3 gem sheet on flat magenta, keyed with a distance threshold plus despill, cut into clean transparent sprites (190 credits each); wiring the pose sheet in as a reference for the title art kept the character on model but cost 433 credits. Short voice lines cost 14–32 credits each with `eleven_v4`. The account had only 5,866 credits left that month, so everything was estimated first (`estimate_only`) and run as one batch of one take each.

## Game 153: SPIKEFALL — an idle defence balanced by a macro bot, pixel-art sheets cut without a cut-out model, and a wave that could never end (2026-11-30)

A chill-but-deep idle game: a probe in the middle of the arena, waves walking in, seven progression layers (core
upgrades, a 41-node tree, drones, 18 assimilated bosses with their own trees, timed research, a Legacy tree from
prestige, 42 protocols), six worlds, offline pay. Sim/view, Canvas 2D, ElevenLabs for art, music, effects and voice.

- **An idle game is balanced by time, so the bot must run hours of game in seconds.** `dev/balance.mjs` plays the
  macro bot at `dt = 0.1` (the sim was written to stay stable up to that) and prints a line per takeover; ~10 hours of
  game takes about a second. `OV='{"WAVE":{"hpGrowth":1.25}}'` overrides `config.js` objects in place for a sweep
  (config exports are `const`, their properties are not). The bands then went into `simtest.mjs` as asserts: every
  world within 8 h (active bot) and 12 h (casual), the first 25–70 min, the casual bot clearly slower, the last world
  the hardest.
- **The first numbers were paced by the waves, not the economy.** The bot took every world in ~11 minutes, which is
  50 waves × the spawn time: it never had to wait for anything. If a table's times equal the game's own clock, the
  difficulty curve isn't doing anything.
- **Prestige needs a bridge.** A fresh seed on world 2+ died on wave 1, because the planet's hp multiplier dwarfs a
  level-0 probe. The new seed inherits the new world's toughness to a power (`GEN`: 0.4 into damage, 0.5 into
  integrity); legacy, research, defenders and protocols cover the rest. Tune the exponent, not each planet.
- **Healers behind armour made a wave that could never end.** On Aurelith the bot sat on wave 49 for hours with zero
  deaths: assimilators healed armoured sentinels faster than the probe hurt them, and they didn't hurt the probe
  enough to send it down. A wave that lasts more than 75 s now *rages* (enemy damage +5 %/s), so every stalemate ends
  one way or the other. Watch for "no progress *and* no downs" in a balance log: that is a soft-lock, not a wall.
- **A bot that buys the first affordable thing never saves up.** With 1 SP at a time it bought tier-1 ranks forever
  and never a 2-point node. It now walks its plan and stops at the first unaffordable item. Then the plan exposed a
  real design bug: spreading points made the bot *weaker*, because one +damage node beat every attack type. The fix
  was in the tree (Spike Rounds down, arcs/clouds/tesla/ion up), and the balance table showed the difference at once.
- **Pixel-art sheets on flat grey need no cut-out model.** Nano Banana 2.1 drew crisp pixel art with a dark outline
  round every figure on the requested flat grey, so a flood fill from each cell's border (tolerance 26) plus a pass
  for near-exact grey left inside was enough, and detached bits (spores, ice shards, sparkles) survive as islands.
  The renders draw an art pixel as ~8 screen pixels, so sampling the centre of every 8×8 block brings a sprite back
  to its own grid (30–70 px), drawn scaled up with smoothing off. Asking for "every creature facing to the right"
  worked for all 48 cells; still check a contact sheet.
- **One pose is enough when the motion is in code.** A waddle (a small rotation in time with the step), a hop scaled
  by speed, a float for fliers, a squash-in on spawn, a white silhouette baked once per sprite for hit flashes, and a
  death burst in the sprite's own most common colours make single-pose sprites read as animated.
- **On a small screen, show less of the ring rather than shrinking it.** The arena's visible radius shrinks with the
  area (`max(11, 18.5 × min(w, h) / 560)`), so creatures stay big enough to tap on a phone and just appear a moment
  later.
- **Time away is one pure function.** `offline(G, seconds)` pays the recent rates (a moving average of nanites, xp and
  data per second) times an efficiency, advances research timers, raises fallen units and returns a summary for the
  "While you were away" sheet. `main.js` calls it with the gap from the save's `savedAt` *and* when a hidden tab comes
  back, so a backgrounded tab and a closed one behave the same. The browser test rewinds `savedAt` by an hour and
  checks the pay.
- **A stubbed web font hides overflow (v1.2.0).** The scaffold's browser tests answer Google Fonts with an empty
  stylesheet so they run offline, which means they only ever measure the *fallback* font. SPIKEFALL's logo uses
  Silkscreen, a pixel font far wider than `ui-monospace`: in a real browser the last "L" was cut off and the title
  dialog scrolled sideways, while every test passed. Load the real fonts in the browser test when the network allows
  (stub only on request, `NOFONTS=1`), wait for `document.fonts.ready`, and assert `scrollWidth <= clientWidth` for
  the logo and every sheet. Fit display text to its box in code (shrink until it fits, after the font loads and on
  resize) and give sheets `overflow-x: hidden`, so no font can make a dialog scroll sideways.
- **Measure threat, not just progress (v1.3.0).** The balance table (minutes per takeover, downs) said the game was
  fine while a player reported taking no damage with creatures clustered round the probe. `dev/pressure.mjs` printed
  what the table hid: 0% of enemy damage reached the probe on most waves (drones and defenders soaked every bite) and
  its lowest integrity per wave averaged 93–100%. The fixes that mattered were rules, not numbers: only tanks and melee
  units hold creatures, and only a few each; repair slows under fire; momentum skips waves that never scratched the
  probe so play lands where it is tested. Then assert the band (average lowest integrity on the first world 45–90% for
  an active bot). Two traps it surfaced: a momentum skip means fewer kills before a wall, so *easier* waves gave a
  casual bot *more* deaths; and raising max integrity without scaling current integrity made every big Integrity
  purchase look like near-death.
- **A disabled button cannot explain itself.** `<button disabled>` gets no pointer events, so a tooltip on it never
  shows, and the player is left with a grey button and no idea why (the question here was "how do I get more drones?
  I'm stuck on a cap of 2"). Use `aria-disabled="true"` styled the same, put the reason in its tip ("1.2K more nanites
  needed", "Learn Fast Fabrication first"), and let a press go through to the sim, which refuses it and toasts the
  reason. A hard cap also needs a visible way out next to it: the drone count now has links that jump to the skill and
  Legacy cards that raise it. On touch, a long-press (450 ms) shows the tip and swallows the click that follows, so
  holding a button explains it instead of pressing it.

## Game 154: Trinket Trove — a collector built from the collection's own art, finishes painted in the browser, and a completion engine the bot found (2026-12-01)

*With Bixie, a goblin-girl mascot, and a twelve-chapter story driven by collecting goals.*

A treasure-chest tapper: keep or sell each find, fill a 448-set scrapbook of 334 items in six finishes. Sim/view, Canvas 2D stage plus DOM sheets, a command sim (`act`) with no fixed step.

- **Harvesting art across games is a manifest, not a copy.** [game-154/dev/art/manifest.txt](../../game-154/dev/art/manifest.txt) has one line per item (source path or `sheet:path:4x4:i` cell, id, name, kind, size, use, rarity) under a `# ---- game-NNN` heading, and [harvest.py](../../game-154/dev/art/harvest.py) writes both the pictures and the sim's item table from it. Every source is normalised the same way (trim the alpha box, fit 116 px into 128, opaque squares and dark icon tiles get rounded corners), so 16 games' styles sit together. Leave out pictures painted as scenes with their own backgrounds: they never sit on a stage with cut-outs.
- **One picture, six finishes.** Colour variants are painted at run time ([js/view/tint.js](../../game-154/js/view/tint.js)): an overlay blend of the tint over the picture's own luminance (`L < .5 ? 2Lt : 1 - 2(1-L)(1-t)`), mixed 80% with the original, a diagonal hue sweep for Prismatic and a highlight boost for Gilded. It keeps the shading and outlines, which `hue-rotate` does not (a hue rotation of a blue potion is not ruby). Cache a canvas per find and a data URL per thumbnail size, and paint list thumbnails through an `IntersectionObserver`: a page of 334 spectrum cards would otherwise tint 2,000 images at once.
- **A find's id is its row.** `uid = base * 6 + finish`, and the base is its row in the generated table, so new items must be appended at the end of the manifest. Save `found` as a 0/1 string padded on load and completed sets **by id** (not index): a later version can add items and sets without breaking a save. The simtest loads a save from a smaller catalogue.
- **The bot found the completion engine.** A flat trade-up (4 duplicates → a guaranteed new find of that kind) and a store that retried 8 draws for something missing let the bot finish 2,004 finds in 5,000 opens; most new finds came from the satchel, not the chest. The trade-up price now climbs with the kind's fill (`4 + ⌊14 f²⌋`) and the store tries 3 draws; 10,000 opens reach ~95%. Also: a keep-everything-new player earns nothing early (every find is new), so the first upgrade took ~650 opens until a new find paid its value once.
- **Tap again for the sensible choice** (v1.0, removed in v1.1 at the owner's request). Opening the chest while a find was pending kept it if new and sold it if not, then opened the next. v1.1 refuses an open while a find waits (`deny: pending`): the chest jolts and the buttons pulse. When a rule like this changes, the tests that leaned on it (loops that opened repeatedly without deciding) must decide in between; Sell on a new find asks twice, so a test that wants to clear the chest presses Keep.
- **See-through light on a key colour.** The open chests' light beams are glow over magenta: flood-fill from the border into magenta-ish pixels, and un-mix each into the glow colour with alpha solved on the green channel (`a = (g - key_g) / (glow_g - key_g)`); a pink patch trapped under a lid needs the same un-mix applied inside too ([chests.py](../../game-154/dev/art/chests.py)). Align an open chest to its closed one on the solid base and pad the cells first, or the lifted lid is cut off by the shift.
- **A story on a collector's own goals.** Bixie's twelve chapters ([story.js](../../game-154/js/sim/data/story.js)) are data with goals of eight kinds (finds, items, chest tier, finishes, sets, a kind, souvenirs, big sets) checked after every command; met goals cascade in order, each scene plays when its chapter begins, and a `scene` command records it watched, so a save mid-cascade replays the rest. The bot measured when each chapter begins and found two goals met on the same open (8 souvenir sets were done by the time the Golden chest arrived, so two scenes played back to back); the simtest now asserts every chapter begins strictly after the last. The purity grep caught the word "window." in a line of dialogue: reword the line, don't loosen the grep.
- **In a tapping game the tap target never moves.** v1.0.1: on a portrait phone the chest was placed to clear a find card at the bottom, so with no card up it hung high over an empty rug. Sliding the chest down when the card hid and up when it showed made the card appear exactly where the chest had just been, and the browser test's "five quick taps make five opens" failed: a fast second tap hit the card (and could hit Sell). The fix moves the *card* (to the top) and keeps the chest pinned in the thumb zone; the test now asks `elementFromPoint` at the spot just tapped once the card is up. Test at a real phone's viewport with its browser bars (412×740 here), not only 390×844.
- **One character across many paintings**: paint the full-body pose sheet first, then make the portraits and the big scene as *edits wired from that node* (two references for a scene with two characters). The model ignored the asked grid twice (7 poses for 6, 4 × 2 portraits for 3 × 2): cut by blobs in reading order and name them, not by cells.
- **An ElevenLabs edit can skip one of six.** "Every chest now has its lid open" left the iron chest shut; a second edit naming that cell fixed it and kept the other five.

## Game 155: Threshold — a Papers-Please interview where the plan, the candle and the tests are one function, an exact solver for the finale, and a story that tests itself (2026-12-01)

*With 42 cel-shaded souls, a secret about the player, and all of its art, music and sound from ElevenLabs.*

A document-checking game: souls step out of a portal, you compare their Writ with the day's Edicts, spend candle wicks on questions and decide. Sim/view, Canvas 2D stage plus a DOM panel, a command sim (`act`) with no fixed step, a bot, and Playwright harnesses.

- **A document game is "truth versus paper".** Every soul has a *truth* and a *Writ*; they differ where the soul lies, and the right call is a pure function of the truth and the day's Edicts (`faultsOf`). Questions reveal truth fields, so "can the player know?" is a second pure function (`knownFaults`). Nothing about the game is a judgement call, which is what lets a bot play it and a test prove it.
- **One function sizes the candle, drives the bot and proves the content.** `plan(soul, edicts, links)` is the questions a careful clerk asks, in order, stopping when a fault is proved. The candle for a shift is the sum of the plans plus a wick per decision plus slack; the bot asks exactly what the plan says; and the data test asserts, for every soul on every shift, that the plan's answers judge them correctly. If an author adds a lie that no plan question can expose, the test fails with the soul's name before a player ever hits it.
- **A scarce resource needs a reserve, or it can starve the core verb.** Every soul still waiting keeps one wick for the decision (`canAsk`: `candle - 1 >= waiting`), so the player can be starved of questions but never of the ability to decide. A mutation test (loosen it, see `with only the decision wicks left, no question can be asked` go red) proves the test bites.
- **Every lie gets a tell, and some tells are red herrings.** A lie with no tell is unfair; a tell on every liar is a lie detector. The data test requires a tell for every lie, pointing at the question that exposes it, and that some tells belong to honest souls.
- **Balance a finale by solving it, not by a greedy bot.** The first Rally was won by a bot that had admitted four liars; the second was unwinnable even for a flawless army. A 30-line exhaustive search over every command sequence (state: army health, boss health, fog, round, obols; memoised) gave the real numbers: a flawless army wins with 90 of 102 health, one admitted liar 79, two 30, three lose even with perfect play. Tune the constants against that curve, then check the greedy bot lands on the right side of it. Give a defeat a small permanent reward ("second wind") so nobody is stuck.
- **A story can test itself.** The player is the ferryman of the dead and the souls are all newly dead, and nothing may say so before the reveal. `simtest.mjs` scans every pre-reveal string (day intros, edicts, quests, the whole cast's lines, `index.html`) for the giveaway words and fails if one appears, and checks the reveal page does contain them.
- **Story cards are driven by the phase, not by buttons.** `storyFor(G)` maps a phase (brief, debrief, failed, climb, lost, won) to one overlay sheet whose single primary button issues the matching command; a separate queue of memory cards (chain links remembered) takes priority over it. A fast-forwarding bot never reads the cards it queues, so the debug `until()` discards them, or the climb shows "Link 1 breaks" forever.
- **Generated sheets cut cleanly when the cells are found, not guessed.** Seven 3×2 portrait sheets (`gemini-nano-banana-2.1`, 2K, about 305 credits each) came back with no captions and in the right order. `dev/art/export.py` finds the cells from the black gutters (runs of columns and rows brighter than a threshold, take the longest n) and crops a centred square from each, so a sheet whose gutters drift by 20 px still cuts right. One pilot (the room and the first sheet) was looked at before the other nine images.
- **Queue every audio node on one flow and run them together.** `creative_add_flow_node` takes `duration_seconds` for music and effects (the one-shot `creative_generate_in_flow` can't set a music duration); 18 nodes ran in a single `creative_run_flow_nodes` call and finished in about a minute. Effects cost 3 to 12 credits each, music about 900 a minute.
- **A figure in a window: clip, don't cut out.** The portrait sits in an arch-shaped clip over the portal rather than a cut-out silhouette, so every portrait works on its own backdrop with no keying. An exit animation lives in its own slot (`view.leaving`), because the sim has already moved on to the next arrival in the same frame the decision is made.
- **Toasts need a cap.** A fast-forward, or a player holding a key, pushed 15 toasts up the screen; keep three, drop the oldest, and anchor them over the art rather than the middle of the screen when a panel takes a column.

## Game 156: HOTSLICE HIGHWAY — an arcade runner drawn at 540 px, Meshy models shrunk 100x, and a road that proves itself fair (2026-12-01)

*A 1991-cabinet 3D delivery run: Meshy models, ElevenLabs music, effects and art, one-thumb touch controls.*

A lane runner with a throw verb and boss fights. Sim/view, three.js, `step(G, {x, a, b}, dt)` with two latched edges (throw and ollie).

- **The cheapest "retro" is the resolution.** The renderer's pixel ratio is `LONG_SIDE / max(w, h)` (540 px), the canvas keeps its full CSS size from `setSize`, and `image-rendering: pixelated` scales it up; a CSS overlay (repeating-linear-gradient scanlines and a radial vignette) is the CRT. No post-processing pass, nothing for SwiftShader to choke on, and it reads as a different game from the other 150 at a glance. Give it a settings switch and a Calm toggle (shake, flash, the speed-line spin) that also follows `prefers-reduced-motion`.
- **Meshy gives you 300k to 800k triangles and a 2k texture (30 to 45 MB a model).** Shrink every GLB before it goes in the repo: `gltf-transform weld`, `simplify --ratio R --error 0.05` (R = 4,000 to 10,000 / triangles), `resize --width 256 --height 256`, `prune`: about 380 kB and 4k to 10k triangles each, still good enough for a game drawn at 540 px. Refine with `--enable-pbr false` (base colour only is all a retro look needs). A refine can fail with a server error: wait on the task, and if it failed, run the same refine once more (a failed task isn't charged); download the new one with `meshy download --resource text-to-3d --task-id ID`, because `--save-json` never overwrites, so the old snapshot still says FAILED. `meshy download --output` wants an absolute path inside `--workspace`. In `gltf-transform` scripts, build the output path from where you *are* (`..` of a `raw/` subfolder is not the game folder: the GLBs landed in `dev/assets/models` until a 404 said so).
- **Every model has a stand-in.** `js/view/models.js` builds a blocky procedural version of each kind and `models.make(kind)` returns the GLB copy when it has loaded; the view swaps (`refreshModels`) when the loader resolves. The game is playable from the first frame and the browser test asserts all six loaded. Fit a GLB by bounding box (scale to a target height, stand it on y = 0, centre it) and turn it so +z is the front: Meshy faces +z, and a model that rides away from the camera is turned by π.
- **Meshy textures render dark under a flat light.** `emissiveMap = map` with a mid-grey `emissive` lifts the shadows the way an unlit sprite would; nearest-neighbour filtering on the map completes the look.
- **A `ShaderMaterial` with `#include <colorspace_fragment>` needs the include on its own line.** Written after a statement on the same line the program fails to link and the console fills with `useProgram: program not valid` warnings (the screen just shows the clear colour). Colours passed as uniforms are linear, so the include is what makes a sky gradient match the CSS colours.
- **A runner's road is generated in rows, and every row can be proved.** One lane in each row is chosen free of tall things first, then the obstacles are put in the others; `simtest` regenerates twelve seeds of every district and asserts no row has tall obstacles in all three lanes, that pizza stacks come at least every few rows and that both sidewalks have houses. Stacks (the ammo) are forced every three rows (a heart every fourteen) and moved to the free lane if the chosen one is blocked.
- **The throw verb needs a target rule, not aim.** One button, "the nearest ordered doorstep 2.5 to 21 units ahead": it works on a phone, it can't hit the wrong house, a throw with nothing in range spends nothing (and plays a soft "nope"), and the PERFECT window (8 to 13.5 units, a green ring on the doorstep) is the skill. The bot throws at the ring's colour change and a weaker bot throws early.
- **A telegraphed boss is a queue.** The boss's volley is a list of `{kind, x, t}` entries counting down (`warns` is the same list for the view's red lane bars); when `t` reaches 0 the hazard is spawned. The bot reads `warns`, so it dodges what a person can see, and the test "a volley is announced before it flies" fails if the telegraph is removed.
- **The bot found where the game isn't fair, and where it is too easy.** A good bot delivered 2 to 3 times the quota, so the quota is a star, not a gate, and a reckless bot (lateReact 15, ollie 35% of the time) clears 0 to 40%. Its deaths in the last two districts were 4 of 6 torpedoes: the sweep and rush patterns were tuned by adding a free lane, not by slowing the torpedoes.
- **ElevenLabs images come back 16:9 whatever you ask.** The three square portraits were centre-cropped (two came back letterboxed with a blurred extension at the sides, which the crop removes); the sprite sheet prompt must say the skin tone, or the pixel model draws a pale kid for a dark-skinned character.
- **Keep a view-only wrapper out of the sim.** The view uses `Math.random` for particles and `hash(n)` for roadside props, both fine because nothing there can reach `G`; `simtest`'s purity scan is only over `js/sim`, `rng.js` and `config.js`.
- **A save key the console reads has to appear as a string in the code.** The Messages character's `save.keys` is checked against the game's source, so `SAVE_KEY + '.meta'` fails `dev/check-avatars.mjs`; write the key out.

## Game 157: EBBTIDE — a reverse RPG where the decision is what to lose, Meshy figurines painted from their own portraits, and a walk that never ended (2026-12-02)

A turn-based tilt-shift RPG (three.js, sim/view) where the hero's level only falls and every Ebb takes one spell or relic the player chooses. What carried over, symptom first:

- **A "lose something" mechanic is only a decision if the bot can feel it.** The first balance table had a *foolish* release bot (lets go of the most useful thing first) finishing exactly like the wise one: with flat damage, it did not matter which spell went. Two changes made it bite: hits a foe is not weak to do 75% (weak hits 130% and crack the Shell), and bosses wind up twice as often (a Break cancels the wind-up, so losing the kinds that break a boss costs real health). Measure the consequence as the lowest party health in a fight and the fight's length, not only as losses: foolish ended chapter VI fights at 7–9% health and 30% longer, wise at 18% (`game-157/dev/simtest.mjs`, bot section).
- **A retry must not keep the health the party walked in with.** A weak bot lost one boss 128 times in a row: the retry restored the party from a snapshot taken at the battle's start, and it had arrived nearly dead. Retries now start at full health, and each defeat in the same battle adds +10% Resolve (cap +50%). simtest asserts no run needs 25 retries.
- **A presentation gate needs every animation that can hold it to keep running.** After a walk on the map that ended in a battle (no scene between), the stage switched to the battle at once, the world stopped updating, and the walk's promise never resolved: `walking` stayed true and the game froze. The scene switch now waits for the walk to end. Found by letting the bot play the real page through the UI's `send()` with all the animation on (`__eb.autoplay`), which the fast-forward hook skips.
- **Vertex colours are linear light.** Terrain colours written as sRGB-looking values (0.62, 0.55, 0.32) rendered bleached almost white under ACES and a warm grade. Convert with `Math.pow(v, 2.2)` before storing them; instance colours set through `THREE.Color(hex)` are already converted.
- **Meshy retexture can take the character's own portrait as its style.** Fourteen of 23 refines came back in one clay colour (the wizard grey, the troll, wyrm and crab terracotta). `meshy retexture create --input-task-id <refine> --image-style-url portrait.png --enable-original-uv true` painted the four heroes to match their dialogue portraits (10 credits each); text style prompts fixed the creatures. Check textures on a neutral gallery page (`game-157/dev/models.html`): the Meshy thumbnails flattered some and hid others.
- **Meshy's queue holds 10 tasks.** Submitting 23 previews at once returned `NoMorePendingTasks` for the rest; a resumable pipeline (`game-157/dev/meshy/pipeline.mjs`: preview → refine → download, ids in `tasks.json`) retried them as slots freed.
- **ElevenLabs music cost about 15 credits a second here** (22,000 credits for 10 tracks at 60–120 s, estimated with `estimate_only` before running). Trimming to nine loops of 45–90 s brought it to 8,600. A voice can be disabled by its owner between listing and generation, and the failed take is still charged: check `has_failures` and recast.
- **Word timings beat silence detection for cutting takes.** `creative_get_flow_run_status` on a v4 speech take returns every word's start and end; each line was cut at its first and last word (`game-157/dev/audio/process.py` `CUTS`), and a `{ voice: 'id' }` step sits right before the line it speaks, checked by simtest.

## game-158 CRYPTDOOR: a text game that reflows to a phone, an idle sim with offline catch-up, and what a bot found

*A fully idle BBS door game in plain ASCII (DOM text), sim/view layout, with ElevenLabs sound and a shared-Supabase cloud save.*

- **Fit the columns to the window, not the window to the columns.** One `<pre>`; the UI measures a character of the real font (`#measure`, 40 `M`s at 100 px), picks a font size so 80 columns fit (capped at 17 px), and where that is under 15 px picks 15 px and as many columns as fit (never under 34, about 40 on a 390 px phone). Every screen is a function of the width. Lines that cannot be wide become two lines on a phone (the name, then the details, both tappable: `pickRow`), and one safety net (`fitLines`) wraps plain text and clips tagged text to the width, so a forgotten long string never scrolls sideways. Test it for real: `scrollWidth` of every line against the terminal at two phone sizes.
- **Soft keys are real buttons, not text.** The `[P] Party` look is in the label, but the controls are 44 px `<button>`s in a bar under the terminal (one slim row in landscape via `max-height: 520px`), so touch targets and the repo's 44 px check are real. List rows stay text; a tap selects, a second tap runs the screen's main action. Rows act on pointer *up* and only if the same row is still under the finger, because the screen redraws every second and a click needs the same element at both ends.
- **Menu presses still go through a one-per-frame queue, so a browser test must wait.** A test that pressed `+` six times and checked at once failed: the queue had drained two. Use `waitForFunction` on the state, as everywhere else.
- **A data-carrying action name must not be split.** `go:inn` and `card:7` were parsed as `verb:arg` and then matched as one token, so nothing matched and the only symptom was a console warning. Dispatchers that take `verb:data` need an explicit list of data verbs.
- **An idle sim with offline progress is just `step()` run `secs` times.** `advance(G, secs)` is exactly that (tested: advancing 3600 equals 3600 steps, byte for byte), capped at eight hours, drops the events and takes 66 ms for the whole cap. A "while you were away" report is two `tally()` snapshots subtracted; the save carries `savedAt`, so a cloud-loaded save pays for the time since it was made, wherever it was made. The test winds `savedAt` back two hours and checks the mail and the levels.
- **Let a bot find the dead ends; four were real.** (1) A lone level-1 hero died within 30 s (fixed: regeneration between fights, softer early foes, never a side job above the party). (2) The party walked into a boss it could not beat and sat in a "foes scatter" draw for ever: a boss draw is now a defeat, and an unprompted party refuses a boss four levels above it and grinds first. (3) The retreat after a wipe took the average level of a party that had just all been carried to the Inn (zero), so it planned to grind to level 3. (4) xp split by the square root of the party size made a lone hero level faster than a party, so recruiting was a trap. The balance test asserts a band (3.5 to 8 h for a managed party) and that managing is never slower and wipes less.
- **A resting hero has a timer, so a command that reshuffles must not tick it.** `act('rest')` ran the bookkeeping that also counts timers down, so a fresh rest showed 59 s. Split the pass: timers only from `step()`.
- **ElevenLabs effects are cheap, music is not, and the estimate lies upward.** 14 effects were 2 to 37 credits each (the modem handshake 37), a 60 s music loop about 900; the run estimated 3,650 and cost about 1,900. Download each result right away: a signed URL covers its whole query string, so a link with `response-content-disposition` removed returns 403 (use `url` or `master_url` exactly as returned).
- **The first tap is also the first sound.** The dial prompt exists because browsers block audio before a gesture, but the tap that dials is also the one that creates the audio context, so the files were not decoded yet and `play()` fell back to a synth blip: the signature sound of the game never played from its recording. Fetch the files at page load (no context needed for `fetch`), decode on the gesture, and make the hero sound wait for its decode. A fallback that fires silently hides this; the test now asserts the recording is what plays.
- **A second renderer is cheap if the first one emits data, not pictures.** CRYPTDOOR's Hercules view is a whole second look (a 720 x 348 bitmap, new art, a different interface) drawn from the *same* screen functions: where the ASCII version draws art, a bar or the logo, the screen emits a zero-width token followed by the spaces it covers (`tok()`), and the canvas draws over those cells. Layout in cells is identical, so nothing can be right in one view and missing from the other, and every screen test runs in both.
- **Make "1-bit" literally true.** Draw anti-aliased into the canvas, then map every pixel to the phosphor or the background (above 170 on, 70 to 170 on a checkerboard, else off): text is crisp, grey text becomes a dither (that *is* how dim text looked), and the test asserts that no pixel is any other colour.
- **AI sprite sheets need a normalising pass.** A 6 x 4 portrait sheet came back with some cells on black and some on white paper. Per cell: sample the border; if it is light, flood-fill the paper to black from the top and sides only (a bust touches the bottom edge), then fit, then dither (Floyd-Steinberg) to the target block of text cells. A 4 x 3 foe sheet and a 2 x 2 item sheet (with white grid lines to inset past) needed no more than a crop.
- **Nested colour tags leaked control characters.** A dim wrapper around a row that already held its own tags printed boxes in the page (a player's screenshot). A parser written for flat tags must either handle nesting or the producers must never nest; handle it, and test every screen at several widths for stray control characters.
- **Describe music as notes if the model keeps missing the era.** The generated "8-bit" loops came back orchestral and synthwave. Writing two eight-bar tunes as note strings and playing them live (pulse leads built from Fourier coefficients for 12.5%, 25% and 50% duty, a triangle bass, noise drums, a look-ahead scheduler) gave the BBS-era sound for 1.2 MB less, and a test can check every bar adds up to 16 steps.
- **A 1-bit canvas blurs unless every scale is a whole number of device pixels.** The Hercules view looked soft on a big monitor at 125% scaling: the canvas was stretched 2.5x and the browser then scaled it again. Scale by `k / devicePixelRatio` with whole `k`, so each canvas pixel is exactly `k x k` screen pixels (and test several `deviceScaleFactor`s: 1, 1.25, 1.5, 2, 3). Use a true bitmap font at its native size (DotGothic16 at 16 px; VT323 at a fractional size breaks strokes), never fake bold by double-striking, and give half-lit things their own layers so a dither never touches a normal edge.

## game-159 NEON MEGAPEDE '84: an arcade attract loop on the sim/view layout, and the focus bugs a real keyboard found

*A three.js arcade rework of a Kaplay tower defense: coin-up title, a bot-played demo, teaser panels, three-letter high scores, bloom + CRT post, fal/ElevenLabs/Meshy media with a code-made fallback for each.*

- **A focused button plus a queued key is a double action.** On the title, Enter both queued a "coin" press and, because START had focus, fired the button's native click, so one Enter started the game. The same happened at the initials entry (Enter confirmed, then the queued Enter hit Play Again). Rule: a keyboard handler that also has focusable buttons ignores Enter/Space while a `BUTTON` has focus, and screens that own the keys (initials) blur the button and `preventDefault()` those keys in a capture listener. A synthetic `queue.push` test passed; only a real `keyboard.press` showed it.
- **A tap on a button that a dialog is about to cover can hit the dialog.** The smart-bomb button cleared the wave; the perk draft appeared over it and the touch's click landed on a card, taking a perk nobody chose. Cards now ignore taps for 0.5 s after they appear.
- **Make the test's precondition true instead of hoping.** The bomb test flaked because the wave sometimes cleared by itself first. Start a fresh seed, make the ship invulnerable and the segments tough, then act.
- **Fit the camera to the extent, not the centre.** `Stage.fit()` binary-searches the camera distance until the projected field extent fits the area left between the HUD and the dock (read from their rects), then shifts with `setViewOffset`; the same code handles portrait phone, landscape phone and desktop.
- **Meshy models need a fitting table.** Each GLB is scaled to a footprint in cells (`FIT` w/h/ry) with a primitive stand-in, so a failed or oversized model never breaks the grid.
- **Pure-sim bot balance only goes so far.** The bot dies between waves 26 and 37; a person will die far sooner. Say so in status.md rather than claim a tuned game.

## game-160 Hazelmoor: a seeded valley you can walk, grass that went black, and media fetched without pasting signed URLs

*A cozy walking sim in three.js on the sim/view layout: a 384-unit overworld and two caves from a seed, foraging, four crafting devices, errands, ranks, five friends with romance; Meshy, fal and ElevenLabs media, each with a code-made fallback.*

- **A\* with a `Float32Array` for g never finishes.** The tentative cost is a float64; the stored one is rounded to float32, so `g + step < G[k]` stays true for a node already reached by the same cost, it is pushed again and again, and the heap passed two million entries before giving up. Store g in a `Float64Array` and keep a `closed` `Uint8Array` so a popped stale entry is skipped. The bug looked like "some landmarks are unreachable on some seeds", not like a pathfinder bug.
- **Prove reachability with a flood fill, then cut the world to it.** Paths are A\* from the tower door to each place, but a dune or a stone circle could still sit on an island of walkable cells. A flood from the door marks what is reachable, and every other cell gets `WALK = 0`; the simtest asserts every place is reachable on eight seeds. Snap landmarks to ground *after* the bridges are cut, or a bridge can strand one.
- **Double-sided grass goes black from behind.** `side: DoubleSide` flips the normal on back faces, so with the sun in front half the blades were black. Forcing the geometry normals to +y wasn't enough; the fragment shader has to undo the flip too (`normal = normalize(vNormal)` after `#include <normal_fragment_begin>`, the `upLit` option of `foliageMaterial` in [world3d.js](../../game-160/js/view/world3d.js)).
- **Dither foliage and cave walls away near the camera.** A screen-door fade (`uFade`: within that view depth, fragments are discarded against per-pixel hash noise, more of them the closer they are) keeps trees and cave walls between the lens and the apprentice from hiding her, with no sorting and no transparency. The caves reuse the same material with sway off (`still`) and a steeper camera.
- **Tests can serve the repo from disk.** `ctx.route('http://hazelmoor.local/**')` answers every request from the checkout, and `page.route('https://unpkg.com/**')` serves three.js from a local `npm pack`. No HTTP server to start or leave running, and a 404 is an error the test sees (`page.on('response')` with status ≥ 400, which `requestfailed` misses). See [game-160/dev/harness.mjs](../../game-160/dev/harness.mjs).
- **Wait on state, and on the state you really mean.** "Orrin's portrait loads" failed because the prologue's first line is narration, which shows no portrait; "picks the ingredient" flaked because the press came before the node was in reach. Wait for `talk-portrait.dataset.who === 'orrin'` and `G.near.kind === 'node'`, not for a fixed delay.
- **A talk with a menu at the end needs the test to pick an answer.** Orrin's prologue ends in his everyday menu; pressing Space on it chose "Any advice?" forever. The test now clicks the last choice (Goodbye).
- **Generated media downloads: write the URLs to a file, then fetch.** A signed result URL pasted inline into a `curl` was refused by the session's safety check; a `name url` line in `dev/{art,audio}/urls.txt` (git-ignored for audio) and a `fetch.sh` that reads it worked every time, and documents where each file came from.
- **Cut icon sheets with your own flood fill.** `ImageDraw.floodfill` on an array-made image did nothing; an iterative numpy dilation from each cell's border through magenta-ish pixels, then a stricter key for enclosed holes (a locket's chain, kelp), then a min filter, blur and despill, gave clean 128 px icons ([slice-icons.py](../../game-160/dev/art/slice-icons.py)).
- **Rig the game-size model, then quantize the rig.** `meshy rigging create --model-url <local .glb>` took the already-shrunk 12k-triangle models (under the 300k-face limit, 512 px texture kept) and rigged all seven people in a robe, a leafy dress, a cloak and a backpack, 5 credits each, plus 3 for a library idle. The rigged GLB comes back about twice the size (skin weights and an embedded walk); `gltf-transform weld` + `quantize` + `prune` halves it again with the skin intact (check a walking frame after quantizing). Clone skinned models with `SkeletonUtils.clone`, not `Object3D.clone`, or every copy shares one skeleton. Only ask for clips of characters marked rigged: a speculative `-idle.glb` request that 404s fails the browser test's error check. ([actors.js](../../game-160/js/view/actors.js), [rig.mjs](../../game-160/dev/meshy/rig.mjs))
- **Click-to-walk belongs in the sim, and "stuck" means not moving.** The route is sim state (`act({ t: 'goto' })` plans an A* path with the same `findPath` the bot uses; `step` follows it when no direction is held and drops it the moment one is), so it is deterministic, testable in Node and can use what it reaches on arrival (`G.near` matches the clicked target → act). Leave it out of saves. The first stuck check (no closer to the end for 3 s) gave up on every route that detours round the river; measure whether the apprentice is actually moving instead. Tell a click from a camera drag by distance (< 9 px) and time (< 600 ms) on `pointerup`, and zero the camera turn it accumulated. For the "where next" arrow, aim at a point a few metres along the A* path, not straight at the goal, or it points into the river. Test it by following nothing but the guide for a whole day in the sim ([guide.js](../../game-160/js/sim/guide.js), [simtest.mjs](../../game-160/dev/simtest.mjs) § guide).
- **Text on a double-sided plane reads backwards from behind.** A signpost board was one `PlaneGeometry` with `side: DoubleSide` and a canvas texture; its front faced the path, the camera mostly saw the back, and every name was mirrored. Lettering that can be seen from both sides needs two single-sided planes back to back (the second turned 180° about y), on a solid board. The browser test checks it with matrices, not pixels: each lettered face is `FrontSide`, the two normals are opposite, and each face's +x points to the right of someone standing in front of it ([world3d.js](../../game-160/js/view/world3d.js)).
- **"Rigged first time" is not "rigs well": make a rigging model in a T-pose.** All seven Hazelmoor people rigged without an error, but four of them, made standing with arms down, distorted as soon as they walked: a long robe split at the hips, a wand held in the hand warped with the wrist, a staff bent with the stride, a backpack's weights went to an arm, leaf hair stretched between the legs. The auto-rig guesses which bone owns each vertex, and anything touching or near a limb in the rest pose goes with that limb. Remade with `text-to-3d --pose-mode t-pose`, a prompt that says "arms held straight out, hands open and empty, legs slightly apart", clothes above the knee or following the legs and props worn on the body (wand in the belt, staff on the back), then repainted from the portrait with `retexture --image-style-url`: all four walk cleanly. One more trap: a T-pose preview of a leafy character came back at 2.5M triangles, and gltf-transform `simplify` to 0.5% spent the budget on the leaves and left the face as a few flat triangles; `meshy remesh --target-polycount 12000` (5 credits) gave a clean 12k mesh with the detail in a normal map. If the simplify ratio is under about 1%, remesh instead. Judge a rig from a close-up of a mid-stride frame, not from "it rigged" ([tpose.mjs](../../game-160/dev/meshy/tpose.mjs)).
- **Bot balance only.** The bot becomes a Magus between day 21 and 35 on four seeds; a person who stops to look will be slower, which suits a cozy game. Status says so.
- **Paint code-made worlds with world-space textures, not UVs.** Hazelmoor's land and props were vertex-coloured primitives and looked plain beside its painted Meshy characters. Without touching a UV: (1) a terrain splat shader that mixes five fal-painted colour layers by a per-vertex `vec4` of weights (path, forest floor, sand, rock; grass is the rest), sharpened around 0.5 with a threshold that wobbles by noise and the grass texture's own brightness. Scale that wobble by `5w(1−w)` so a layer at full weight stays whole, or grass ghosts through the middle of the beach. (2) For props, a per-part material id attribute (`part({ m: 'bark' })`) and one shared material that samples grey detail maps triplanar in world space and multiplies the vertex colour by `2 × detail`, so the palette stays in code and six materials fit into two RGB JPEGs saved 4:4:4 (chroma subsampling bleeds the channels into each other). Seam-free textures from a "seamless" prompt still need an overlap cross-fade: blend the first N columns with the last N, drop the last N, then do the same for rows ([paint.js](../../game-160/js/view/paint.js), [dev/tex/make.py](../../game-160/dev/tex/make.py)).
- **Swap a loaded image in as a new Texture, not by setting `.image`.** Starting from a 64 px canvas stand-in and then assigning the 512 px JPEG to the same texture's `image` can fail, because WebGL2 storage is allocated once at the first size. Keep each texture in a shared `{ value }` uniform object and replace `value` with a new `THREE.Texture(img)` on load. Every material that holds the uniform sees it, with no recompile ([paint.js](../../game-160/js/view/paint.js) `textures()`).
- **GLSL `smoothstep(a, b, x)` with `a > b` is undefined.** It usually works as a reversed ramp, but write `1.0 - smoothstep(b, a, x)`.
- **SwiftShader exaggerates texture cost.** Its frame rate halved when the terrain went from vertex colours to about six samples a pixel; anisotropy 2 → 1 alone gave +25%. Measure with show/hide toggles in the page (terrain hidden, grass hidden) rather than trusting the absolute number, and give low quality one sample per layer, no anisotropy, less grass and a nearer LOD ring. Near/far LOD for instanced trees is cheap with one extra `InstancedMesh` per kind: every few metres, copy the matrices of trees within the ring into the detailed mesh and zero-scale them in the plain one. A grass field that follows the player (deterministic per 3 m cell, refilled each cell, shrunk toward its rim in the vertex shader) gives far denser grass than scattering it over the whole map ([world3d.js](../../game-160/js/view/world3d.js) `lod`).

## game-161 Little Caldera: a terrain that rendered nothing, a game too easy for its own bot, and media that must not 404

- **Check the winding of hand-built quads.** The terrain was one quad per tile with averaged corner heights, and the triangles were clockwise seen from above, so the front-face culling hid all of the land and the raycaster (which ignores back faces) missed every tile. If a hand-built mesh is invisible or unpickable, flip the triangle order before anything else ([view.js](../../game-161/js/view/view.js) `quad`).
- **Let the bot tell you the game is too easy.** The first tuning had one scarce resource (lava) and a perfect bot that never needed to strike the rival, so the second half of the game had no tension. What fixed it was feeding a second source into the economy (villagers and faith warm the crater), making some bombs aim at the crater and at buildings, and a wrath rule that makes striking cost something. The simtest now asserts that the perfect bot wins outright in at least half the seeds and keeps its heart at 5 or more, and that a weaker bot loses sometimes.
- **A missing media file is a failed request, so the browser test fails.** The tests treat any 4xx as an error, which is right: a manifest or portrait that 404s is a real bug. Generate the media (or leave out the manifest and the image) rather than loosening the test. The manifest names each clip by the key the game asks for (`voice/<god>-<key>`, `sfx/<name>`, `music/<theme>`) and anything missing falls back to a synth, so a clip can be left out without a code change.
- **Check every ElevenLabs result's duration.** One generated effect (a "3 second" victory fanfare) came back 0.48 s long. It was left out of the manifest so the synth fanfare plays. Fetch each result with its full signed `content_url`; the shortened URL without the `response-content-disposition` part returns an HTML error page, and ffmpeg then fails on it.
- **`offsetParent` is null for `position: fixed`.** A test that decided whether a fixed sheet was showing with `el.offsetParent !== null` said every screen was hidden. Use `getClientRects().length > 0` ([browsertest.mjs](../../game-161/dev/browsertest.mjs) `visible`).


## game-162 SAGEBOUND: a long RPG on the sim/view layout, 44 voice takes, and bugs the preview picture found

- **A whole RPG fits the pure-sim layout.** Town, world map, eight procedural dungeons, turn-based battles, a party with skill trees and second classes, and five life systems (cooking, crafting, fishing, farming, trading) are one `act(G, cmd)` over plain JSON. The bot plays the whole story in Node in about six seconds (`LONG=7 node game-162/dev/simtest.mjs`), which is the only way a "100-hour" game gets a balance table at all: it printed the day, level and wipes at each sage and showed the last stretch was the hardest.
- **No permadeath is a rule, not a missing feature.** A wipe sends the party to the inn, healed, with a fifth of the gold lost and everything else kept. Testing it is one sim check ("a level-99 boss wipes a new party", "a wipe is not the end"), and it lets the bot play to the ending without a retry loop.
- **Look at the Garden preview picture before you commit it.** Setting up a battle for `garden/img/games/` showed two bugs every test had passed: the touch d-pad showing on a desktop (`#touch { display: flex }` beat the `hidden` attribute; the global `[hidden] { display: none !important }` from § the reset was missing), and a battle window too tall for a 630 px screen, which cut off its last row of commands. In landscape the party's bars now sit left of the commands, as in the old JRPGs, and the window is half as tall. The desktop test now checks the deck's computed `display`.
- **A sticky tab bar sticks only inside its parent.** The tabs stay pinned while the list scrolls under them only if the list is in the same element as the tabs. A test that pads the sheet with filler must put the filler where a long list would go (after the tabs, in their section), or it reports a bug that isn't there.
- **A sheet that must not be closed brings its own foot.** The creation sheet's "Begin the journey" row sat under the pinned Close on a 390×664 phone, and a tap there closed the sheet. Builders can now return `body.foot` (Begin replaces Close) and `body.modal` (B, Escape and a tap outside do nothing). `scroll-padding` on the sheet keeps focus and `scrollIntoView` clear of the pinned strips.
- **Store the save as an object, not a JSON string inside one.** `{ savedAt, data: serialize(G) }` hid every stat from the Pocket Garden character, which reads the save breadth-first and doesn't parse strings. `data: JSON.parse(serialize(G))` exposes `day`, `gold` and the rest; the loader accepts both shapes.
- **ElevenLabs voices, one take per line, 44 lines.** Each line was its own `eleven_v4` generation (no splitting at pauses), started in batches and polled in groups of about ten. A status reply larger than the tool limit is saved to a file: read it with `jq` (`.media[].url`, the session id in the path) instead of copying signatures by hand. One cast voice was withdrawn by its owner mid-job ("has been disabled by the owner"); its lines were recast from `creative_list_voices`, and `takes.mjs` keeps the cast in one table so a recast is one line.

### game-162 v1.0.1: a freeze at the town gate, and a finger that clicks what appears under it

- **One exception in a frame stops a `requestAnimationFrame` loop for good.** `frame()` ended with `requestAnimationFrame(frame)`, so when `ui.frame` threw, no next frame was ever asked for and the game froze: the picture, the input and the music all stopped. Ask for the next frame **first** (`function frame(now) { requestAnimationFrame(frame); … }`), so one bad frame is one bad frame.
- **Read the mode again after acting on it.** `ui.frame` worked out `m = mode(G)` once, then a held direction stepped through the town gate (`G.loc` became the world map), and the same frame rendered the old `'town'` mode with no town, which threw. Any code that acts on the sim and then draws must recompute what it draws from. It never showed in the bot or the tests because only a *held* key took the walking branch that also rendered; the bot acts directly. The test that catches it holds the d-pad down through the gate.
- **A finger lifting off the d-pad "clicks" whatever has appeared under it.** On a portrait phone the dock window appears (a villager's words, the world-map road list) where the touch deck was, and the deck moves down. The press began on the d-pad, but the `click` fires on the element under the lift: villagers' words closed at once, and on the map the road to the Thornwood was taken. The fix is the rule from game-071, applied globally: a capture-phase `click` on `window` is cancelled when it lands in the dock or a sheet and the `pointerdown` began outside that box (keyboard and scripted clicks, `detail === 0` or `!isTrusted`, pass). A short grace (300 ms) before a dialog can be closed also covers a key mashed while walking.
- **A "current quest" can be derived, not stored.** `quest(G)` in [game-162/js/sim/quest.js](../../game-162/js/sim/quest.js) works out the title, a line of story and ticked steps from flags, sages, checkpoints and the inventory, so it needs no save migration and can't drift from the story. `act()` keeps only the last announced id in `G.quest` and emits `newquest` when it changes; the UI holds the banner until the story scenes are over. A save from before the feature announces its quest once, on the first command after loading.

### game-162 v1.0.2: a small field, a big canvas

- **A low-resolution field doesn't need a low-resolution canvas.** SAGEBOUND placed everything on a 384×216 field and drew it into a 384×216 canvas that CSS stretched with `image-rendering: pixelated`. On a 1920-wide screen that is 4.6 screen pixels per canvas pixel, unevenly, and painted art stored at field size looked blocky and soft. Keep the field, change the canvas: size its bitmap to its CSS size × `devicePixelRatio` (capped, here at 2560 wide) on every layout, and start each frame with `ctx.setTransform(bitmapW / 384, 0, 0, bitmapH / 216, 0, 0)`. Nothing else in the drawing code changes, taps still map through `getBoundingClientRect()`, and text, lines and arcs become sharp for free.
- **Store art at a multiple of its field size and say so in the atlas.** Frames went from `[x, y, w, h]` to `[x, y, w, h, gameW, gameH]`: the rectangle in the sheet and the size on the field. The draw code reads the second pair for placement and the first for the source, so a frame can hold 4× as many pixels (never more than its painting has) without any caller knowing. DOM sprites keep working if `background-size` comes from the sheet's real size, written into the atlas.
- **Smooth for paintings, nearest for code-drawn tiles.** With art larger than it is drawn, `imageSmoothingEnabled = true` with `imageSmoothingQuality = 'high'` gives the sharpest result; the 16×16 tile canvases still want it off. No seams appeared between tiles at a fractional scale in Chromium.
- **Check which way a sprite faces by its face, not its weapon.** Image models ignore "facing left" about a third of the time, and the list of sprites to mirror was made by eye from a contact sheet. Four heroes still shipped facing the enemies' side, and the owner spotted one in the Garden preview: a knight whose spear points forward but whose shield and visor are turned away reads as facing away. Look at the eyes and the leading shoulder at a large size, and look at a real battle with a full party, not only the sheet.

### game-162 v1.0.3: a 16:9 picture on a phone held upright leaves half the screen to fill

- **A wide picture on a tall phone leaves a dock of 400 px or more, so give it a job in every mode.** Battles and the world map filled it with their windows, but walking about showed only the d-pad under a 219 px picture. A "field window" (the party's HP and MP, the quest's next step, the supplies, buttons for the menu's pages) fills it only on a tall screen and only in the walking modes, and never takes focus, so the keyboard still walks. Pin the touch deck to the bottom with `margin-top: auto` in the dock's flex column, so it stays under the thumbs whatever the dock shows. When the window shows live numbers, put them in the panel's rebuild signature.

### game-162 v1.0.4: a canvas you paint once can come back empty

- **Don't trust a cached canvas on a phone.** SAGEBOUND paints each 16×16 tile once into its own canvas and draws it every frame. On an Android phone the dungeons went dark: sprites (from an `<img>`) and rectangles still drew, the tiles did not. A GPU-backed canvas can lose its contents when the browser reclaims graphics memory (another app, the screen off), and a cache painted once never repaints. Make cache canvases with `getContext('2d', { willReadFrequently: true })`, which keeps them in ordinary memory, and clear the cache on `contextlost`, `contextrestored`, `pageshow` and `visibilitychange`. Repainting a few dozen tiles is free. SwiftShader never loses anything, so test the defences (the context attribute, the cache emptying and refilling) rather than the loss.
- **A phone on its side has no room for a window over the picture.** At 718×273 (a landscape phone with the browser's bars) the 16:9 picture already fills the height, so a battle window laid over it hid the party, overflowed the screen and sat under the touch deck. On short landscape screens give the window its own column (picture left, window right, the picture scaled to what is left) and hide the deck while a window is up, which only works because every choice in the window can be tapped. Keep the whole picture for walking, and leave windows that pop up mid-walk (a villager's words) in the walking layout, or the picture jumps on every bump.

### game-162 v1.0.5: a phone renders the window taller than headless Chromium

- **Leave slack, and pin what must stay visible.** The portrait party window fit at 412×780 in Playwright, but on the owner's Android phone (412×~750 visible) it overflowed by about 30 px and its menu buttons scrolled out of sight: the phone's font metrics, safe-area insets and browser bars all ate space. Size a phone layout with room to spare: here the touch deck shrank to 48×46 buttons (still ≥ 44 px). Make the buttons at a scrolling window's foot `position: sticky; bottom: 0`, so overflow scrolls the content under them, never the controls away. Test with the fullest content (a party of four), not the first-minute state.

### game-162 v1.0.6: a button that waits for a pause that never comes

- **A "stop" control must be on screen for as long as the thing it stops is running.** SAGEBOUND drew "Stop auto-battle" only when no battle animation was playing, and auto-battle started the next round the moment one ended. The animations never paused long enough to draw the button, so the player was locked in. Draw the stop control first, whatever else is playing, and give it a key too (B, Escape).
- **Don't rebuild a button under a finger.** A tap is pointerdown and pointerup on the same element. A window rebuilt from a signature (every hit, every round) can swap the button between the two, and the tap is lost. The browser test caught this: "Element is not attached to the DOM". Keep the window still while it shows a control, and update only the parts that change (here the HP bars, swapped in place).
- **Make choices look pressable.** Flat rows with a faint hover read as text on a phone, where there is no hover. A raised face (light top edge, dark bottom edge, a shadow), a press that sinks, a chevron on rows that open a page, and a flat, dashed look for "not now" make the difference between a list and a set of buttons.
- **"Sell junk" and "Equip best" belong in the sim.** Both are pure functions of the game state (`junk(G)`, `autoEquip(G, heroes)`), so the store can show what will go before you tap, the simtest checks they never sell worn, rare or better gear and never wear a piece twice, and the bot could use them.

### game-162 v1.0.9: don't fit the picture to a window whose size changes

- **Scaling a scene to the space left by an overlay makes the scene pulse whenever the overlay changes height.** SAGEBOUND shrank its battle field to fit above the battle window on a wide screen. That window is shorter while an attack plays (only the party's bars) than when the commands show, so the party jumped between sizes every turn, which the owner found "very disruptive". Keep the scene at one size and place; if an overlay must not cover it, give the overlay a fixed size, or measure once per scene and never again. The test samples the hero's position and size through a whole fight and expects exactly one value.

### game-162 v1.0.8: a mobile polish pass, found by screenshots and an audit

- **Audit every screen on several phones, then look at the pictures.** A throwaway Playwright script opened each screen of SAGEBOUND (title, story, every counter, every menu tab, every battle sub-window, fishing, the big map) at 360×740, 390×844, 412×915, 375×667, 844×390 and 667×375, saved a screenshot of each, and flagged in the page: sideways scroll, tap targets under 44 px or off screen, tap targets on top of each other (`elementFromPoint` at the overlap), text clipped by its box, and fonts under 11 px. The flags found the small sliders and the HUD collision; the screenshots found the rest (cut-off commands, a one-row sheet, a ragged tab wrap).
- **Two full-screen layers at the same `z-index` stack in DOM order.** The menu window is created by script and appended to `<body>`, so it lands after the Settings and How to Play screens in `index.html` and covers them. Opening Settings from the menu did nothing visible. Give screens that can open over another screen a higher `z-index`, and test it the way a player gets there (through the menu), not with a direct `openScreen()` call.
- **Hide the touch deck when every choice on screen is a button.** A d-pad and A/B under a battle window that is all taps cost 160 px on a small phone and pushed the last command off screen. Decide per mode (battle, map, outpost, question: no deck; walking, talk, scenes, fishing: deck) and set a body class each frame.
- **Style native range inputs.** A default slider is about 16 px tall, under any touch guideline. `appearance: none` with a 44 px tall input, a visible track and a 24–26 px thumb (both `::-webkit-slider-thumb` and `::-moz-range-thumb`) fixes it.
- **Don't make a row look like a button when it isn't one.** After 1.0.6 drew every `.opt` as a raised key, the info-only rows built from the same class (market goods, bestiary cards) looked tappable too. `div.opt` gets a flat look; only `button.opt` is raised.

### game-162 v1.0.7: zoom a tile map with one scale, and let the hero glide

- **Zoom is one `scale()` and a smaller viewport.** SAGEBOUND draws a 384×216 field. To zoom by Z, the camera works in a viewport of W/Z × H/Z world pixels (centred on the hero, clamped to the map), the drawing is wrapped in `save(); scale(Z, Z)` … `restore()`, and only the culling (which tiles and people are on screen) changes from W/H to the viewport. Overlays that belong to the screen (a dusk tint, a vignette, the minimap) are drawn after `restore()`. Round the camera to whole *screen* pixels (`Math.round(cam * Z) / Z`), not world pixels, or the tiles shimmer as it moves.
- **A zoomed tile map needs the hero to glide.** At 1× a step that jumps 16 px reads as retro; at 2× the whole picture jumps 32 px a step. A follower point moves toward the hero's tile at walking speed (a little faster than one tile per step repeat), snapping on a jump of more than two tiles (stairs, a door, a new map). The hero and the camera are drawn at the follower; the sim never knows.
- **Choose the default zoom from the picture's size, not the device.** "Automatic" is 1.5× when the picture is under 700 CSS px wide, which covers upright phones and short landscape phones, and 1× on a desktop. The player can still pick 1×, 1.5× or 2× (button and Settings), and the choice is saved.
- **A test that reads state right after a key press reads the old state.** Keys go through a queue that the game drains on its next frame, so `keyboard.press()` then `evaluate()` saw the map still closed. Wait for a frame (or `waitForFunction`) before checking. Also make sure a banner isn't sitting over the thing you tap: here the new-quest banner covered the corner map and the tap opened the quest page.


### game-163 (PAGEFORGE): generated 3D parts, and a tick sim that can't deadlock itself

- **Meshy's refined GLBs are far too big for a page.** A text-to-3D preview then refine gave 38–122 MB files (4K PBR textures, a high triangle count). A Meshy `remesh` to 2,000–4,000 triangles brought them to 8–10 MB, and a small script (Pillow, no npm package) that downscales the base-colour map to a 512 px JPEG and drops the normal map and tangents brought them to 150–300 KB. The texture survives a remesh; check the GLB's JSON chunk, not the file size, to see that it did.
- **Normalise every generated model at load.** Each GLB is measured with a bounding box, centred on its cell and scaled so its footprint fits the cell, then wrapped in a group. A model's own orientation is unreliable, so direction is drawn by a procedural arrow on top.
- **Resolve a tick's moves to a fixed point, in this order: validity first, contention second.** Doing contention first lets a winner that is itself blocked (a crucible refusing a second ember) knock out the loser that could have entered, and the machine deadlocks for no reason. Drop moves that cannot happen until none change, and only then pick one mover per target.
- **Identity-free item animation.** The sim keeps items as plain strings. The view matches each tick's items to the previous tick's orbs by nearest same-element distance and glides them there, so the sim needs no item ids and a save needs none either.
- **Prove every authored puzzle.** Each page carries a reference solution; the sim test runs all of them, checks par, and checks that a page's solution only uses parts unlocked before it, so a page cannot ship unwinnable or need a part the player does not yet have.
- **Playwright from an ES module needs a resolvable package.** `import 'playwright'` ignores `NODE_PATH`; where it is installed globally, a `node_modules` symlink in a directory above the repo makes it resolve without touching the repo.

### game-164 (StoryCrafter): a story-template puzzle, hundreds of painted stickers, and a harness with no server

- **Prove every quest with a search, not hand-written answers.** A tale has 2–4 spaces and the player owns up to 266 stickers, but most stickers behave the same in a given tale. `bot.js` groups stickers by the tags the tale's conditions actually test (`slotTests`, `groups`), so it tries one sticker per group, through the real `resolve()`; that turns millions of combinations into thousands. The same `solve()` drives the Hint button, the browser autoplay and the sim test's proofs that every quest can be done and every sticker can be got.
- **Paint stickers four to a sheet on a key colour, then cut them out yourself.** 2×2 sheets on flat magenta (green for anything with magenta in it) cost a quarter of single images and keep a shared style. Flood-filling the key from the edges leaves it inside enclosed holes (a needle's eye, a ring, a coiled rope); also clear any pixel very close to the key (`HOLE`), keep only the largest blob, and un-mix the key from a thin fringe band so the white sticker outline stays white ([dev/art/export.py](../../game-164/dev/art/export.py)).
- **Some prompts are refused; reword and move on.** One sheet was declined for a beast that read like a famous character; describing an original design fixed it. A plain paper texture was declined too and was easier to draw in CSS (an SVG `feTurbulence` grain).
- **A class name from one part of the page can restyle another.** The arrival screen's "new page" cards used `.gift.page` and picked up the book's `.page` rules (padding, a paper gradient, scrolling). Give small widgets their own words (`.leaf`).
- **A tip box must not cover the main button.** Folio's first tip sat centred at the bottom of the desk, right over "Tell the Tale!", and the browser test's real click failed on it. On a wide desk it now speaks from the left page; on a phone held sideways, over the sticker tray.
- **A flex child in an auto grid row can shrink to nothing.** On a phone the book stacks its two pages in a one-column grid, and with `.page { min-height: 0 }` the rows were squeezed to the book's height, hiding the play button behind the next page. `grid-auto-rows: max-content` and `min-height: auto` there let the book scroll instead.
- **Playwright can serve the repo without a web server.** Where starting `python3 -m http.server` isn't allowed, `context.route()` on a made-up origin answers every request from disk ([dev/serve.mjs](../../game-164/dev/serve.mjs)); give audio elements byte-range (206) replies or they won't play.

### game-165 (LEXEUM): a text adventure whose commands are spelled on a word-tile board

- **Let one planner drive the hint, the bot and the tile bag.** The walkthrough is data (`STEPS` in [world.js](../../game-165/js/sim/data/world.js): when it's done, where it happens, which word slots it needs). `plan(G)` finds the next undone step and a BFS path to its room through the same `canGo` gates the movement code uses. The hint reads it, the bot follows it, and the bag gives a missing letter of the next needed word 35% of the time ("the muse"). Without that, a word like TELESCOPE or a needed Q could take dozens of swaps; with it the bot finishes every seed in 34–46 turns and still has to spell everything itself.
- **A bare verb must work, or a word game becomes a typing chore.** Each word costs a board play, so the parser auto-targets: TAKE takes everything carryable here, and OPEN, FEED, PULL, PUT, GAZE and LIGHT pick the one thing here they can mean (room things before carried ones). The walkthrough's word slots are then mostly verbs and directions, and nouns are optional.
- **Gate the password by progress, not by letters.** DAWN can be spelled with plain tiles at any time, so the golden tiles alone don't stop a sequence break. SAY DAWN is refused until all four golden pieces are found, with a line saying how many are still missing.
- **A real word list beats a curated one.** SCOWL sizes 10–50 (en_US + en_GB, about 55,000 words, 470 KB as one space-separated string, built into a Set the first time it's used) accepts the odd crosswords a board throws up. The sim test checks that every verb synonym and walkthrough word is in it, which caught two (UNCHAIN, STARGAZE) that were not.
- **ElevenLabs download links are signed and expire within about a day; download at once.** The `content_url` with its `response-content-disposition` query works; the bare `content.png?Expires=…` form 403s for images (audio was fine). `creative_generate_image` has no aspect parameter, so avatars and icons come back 16:9: crop the centre square, or use `creative_add_flow_node` with `aspect_ratio: "1:1"`.
- **A DOM game still needs the canvas rules.** The app height comes from `visualViewport` and the board's side is set in px from the space its pane leaves, never `100vh`. On a phone held sideways, put the command builder beside the log and the rack beside the board, or the story shrinks to two lines.

### game-166 (Lanterns of the Deepwood): a cozy action RPG with a village hub, on Canvas 2D

- **Pixelify Sans draws its "Fl" ligature like a capital A.** Every "Floor" in the HUD and banners read "Aloor" until `font-variant-ligatures: none` (and `font-feature-settings: 'liga' 0, 'clig' 0`) went on `body`. Any game using the shared `lib/fonts/pixelify-sans.css` should do the same; game-126 and game-162 use it too.
- **A debug fast-forward must keep its bot between calls.** `ff(seconds)` made a fresh bot each call, so a loop of `ff(1)` never got past a floor: the bot's memory (what it skipped, how long it had been stuck) was thrown away every second. One bot is kept until the seed or skill changes.
- **Save typed arrays and anything the sim reads back.** The foes' flow field was an `Int16Array` cached under `_flow`; the save dropped `_` keys, and a restored game took different paths than the original, so the save round trip desynced. A sim cache that changes behaviour is state: name it without `_` and save typed arrays as plain arrays.
- **A weak bot needs a skill-shaped dodge, not a coin flip.** Dodging telegraphs with chance `0.1 + 0.9 × skill^1.5` and reacting `(1 − skill) × 0.5` s late separates skills 1, 0.6 and 0 cleanly; together with a foe HP bump it made the clumsy bot fail to finish in 25 minutes while the middling one still does.
- **Paint sprites on magenta and cut them as blobs.** Image models don't keep to an exact sprite grid. Asking for figures on flat #ff00ff with space around them, cutting connected shapes, then area-downscaling, hardening alpha and quantising without dithering turns a painting into clean 16-bit sprites ([dev/art/export.py](../../game-166/dev/art/export.py)).


### game-167 (WORLDBREAK: Champions of the Garden): an anime tag-team fighter, on Canvas 2D

- **lib/a11y.js focuses the first button of any `.screen` with a heading.** It turns such screens into dialogs and moves focus into them as they open. On a screen driven by the game's own keys (a character select grid, a story scene), that put focus on Back, so Enter, meant to pick a fighter, clicked Back instead. Give those screens `role="region"` (a11y.js leaves anything with a role alone), and don't let your own close-then-refocus logic hand them focus either.
- **Stamp buffered presses with the sim's tick, not the frame.** In a fighter the cancel you press during hitstop must still be there when hitstop ends. An input buffer counted in rendered frames expired during the freeze; one counted in `G.tick`, which only advances when the sim steps, keeps it.
- **A CPU that only supers at the end of a perfect combo never supers.** The bot finished almost every match holding three full bars. Spending meter on whiffs it can reach, and more freely when the stock is full, took it from about 1.5 to 10 supers a match, which is what makes a fighter look like a fighter.
- **Head crops from the top rows drift onto props.** Centring a portrait crop on the full width of a sprite's top rows follows a raised staff or sword. The densest column band in the top third of the body (heads are solid, staffs are thin), weighted toward the body centre, finds the face ([dev/art/heads.py](../../game-167/dev/art/heads.py)).
- **Repo-wide asset scripts rewrite every game.** `dev/make-icons.py --src` re-derives all 167 games' icons, with byte-level differences; revert the other games' files before committing.

### game-168 (Broadside Bay): a pirate tower defense roguelike, on Canvas 2D

- **A data table can offer a choice that does nothing.** The perk table had Stalwart ("can't be charmed or stunned"), the level-up sheet offered it, and the sim never read it. The data test checked every table entry was complete, not that it was used. Give every perk, trinket and special a rule test that fails without it; grepping the sim for each key is a quick floor.
- **Clear UI state before you drain the events, not after.** `act()` cleared the selection when the screen changed, after handing the events to the UI. The `battleStart` handler auto-selects the first sailor to place, and that line wiped it. Changes that come with a screen switch go first; reactions to events come after.
- **Ration comic word bursts.** A BOOM! on every cannonball buries the field by wave 3. Only kills, blasts, crits and boss hits make one, at most one every 0.3 s unless it is forced (a boss, a KO). The bursts and the shake each have a setting.
- **A tile field on a phone needs a different dock for each orientation.** Held upright, a 16×9 field gets about a third of the screen: show a one-time tip to turn the phone sideways. In landscape, a bottom dock leaves the field about 200 px tall. Under `(max-height: 520px) and (orientation: landscape)` the dock becomes a right-hand column, and the view takes a right inset as well as top and bottom ones.
- **On its side, a phone is short: move every strip off the top and bottom, the HUD too.** 1.0.0 moved only the dock to the side. Its 54 px HUD strip across the top cost a field limited by height a fifth of it. Behind Safari's bars (about 780×300) the tiles grew from 23.6 px upright to just 26 px, and the owner reported that turning the phone "doesn't make the scene bigger". With the HUD as a left-hand column too, the field gets 32 px tiles. Test landscape at 780×300, not only 844×390 (the window with no bars). Assert the field takes about 90% of the height and is clearly bigger than upright (game-168 1.0.1).
- **Don't pre-select for a new player, and don't toggle on a second tap.** 1.0.0 selected the first sailor at a battle's start and the next one after each placement, and a tap on the selected sailor dropped them. The owner found it "skipping a step" and confusing. Teach picking and placing as two taps, with a big panel that points at each target (a glow on the button, a ★ on a good tile drawn by the view) and lets every tap through. A small hint line beside the dock was not noticed (game-168 1.1.0).
- **"Can the first waves be cleared without loss?" is a test, not a feeling.** Wave budgets were tuned for whole-voyage win rates, and a careful bot hid that the two starting sailors couldn't hold the second wave: it hired with the starting gold. A simtest that places only the starting crew (on the best, a middling and the worst good tile) and asserts zero leaks on 30 seeds found the real problem: waves rolled all their foes onto one lane. Split each wave across the lanes, and introduce foe kinds one stop at a time (game-168 1.1.0).
- **The HUD under a sheet can still be clicked by script, by stale focus or by a gamepad.** The browser test clicked Set Sail! under the pause sheet and the wave started. Guard HUD handlers with "playing and no sheet open", not only with z-index.
- **A UI that keeps the game in a field set by `sync()` shows empty sheets before the first frame.** Opening the crew sheet straight after New Voyage rendered nothing. Read the game through a getter (`get G() { return this.getG(); }`).
- **Bake a background at most twice: once now, once when the art arrives.** A bake that re-ran every frame until every image had loaded cost a frame's budget for seconds on a slow connection.
- **Painted textures carry painted objects.** The fal sand texture had shells and pebbles that players read as obstacles on tiles they could use. A 45% sand-coloured wash keeps the grain and drops the "things".
- **A battle that runs on after Continue can't be compared exactly to its save.** The browser test waits for the battle clock to be at or a little past the saved one, with the wave, crew and speed matching.

### game-169 (SUPERNOVA SQUADRON): a voiced, juiced vertical shoot 'em up, on Canvas 2D

- **Run story delays on the simulation's clock, not the wall clock.** Scenes are queued with a delay ("Vorgoth's last words 2.4 s after the sector clears"), and the victory comes 3.6 s of *game* time after it. Under `?debug=1&fast=4` the sim runs four times faster while a `performance.now()` delay doesn't, so the boss's last words played after the victory fanfare and the ending scene never got its turn. A story clock that advances by `dt × FAST` keeps every delay in its place among the game's own beats. Radio calls set off with `setTimeout` also check, when they fire, that the game they belong to is still being played (`later()` in `main.js`): a call queued just before Save & Quit popped up on the title.
- **A bot that reads every bullet makes a shmup look trivial.** The first balance table had 0 deaths at every skill and 23 Supernovas a game, with one or two enemies on screen on average. Measure what the screen holds (enemies and bullets on screen, averaged over a whole bot game) before tuning damage. Then give the weaker bots a perception delay (a bullet is invisible to them for its first `(1 − skill) × 0.5` s) and hysteresis, or every skill dodges the same way. Even then the bot sees what a person can't, so say in the plan and the status row that a person will find it much harder.
- **Hit-stop belongs in the sim.** `G.freeze` holds the whole step still for a few hundredths of a second after a big blow, so it is deterministic and saved. A rule test that hits the ship twice in a row must step past it (`run(G, 0.2)`, not one step), or the second bullet never lands.
- **A shmup on a phone: drag anywhere, move by the drag.** The ship moves by the finger's movement since the last step (× 1.25, capped per step), from wherever the finger lands, so it is never under the thumb and a thumb can cross the field. `input.js` collects client px; `main.js` divides by the view's scale before the sim sees field px. The browser test drags with real CDP touches well away from the ship and checks it moved the same way by about the same amount.
- **Put the radio panel beside a tall field, not over it.** The field is 360×640, so its width is 56.25% of the height. Under `(min-aspect-ratio: 4/3)` the panel sits at `right: calc(50% + 28.125vh + 12px)` with `width: min(300px, calc(50% − 28.125vh − 24px))`: beside the field on a desktop and on a phone held sideways, where the first, centred panel covered the middle of a 220 px field. The browser test checks the panel misses the field when the screen is wide.
- **A hit flash needs a rest between flashes.** Every `hit` event restarted a 0.07 s white flash. At full power the boss is hit every frame, so it stayed white for the whole fight: Vorgoth was a pale ghost. No test failed; the share picture showed it. Start a new flash at most every 0.14 s per enemy (`flashAt` in the view), so steady fire blinks, and keep a boss's flash at half strength.
- **`<screen>-title` struck again.** A button named `victory-title` lost its `getElementById` to the heading `lib/a11y.js` labels `#victory` with, and "Title Screen" silently did nothing. The Step 5 list has this (game-109); a CDP `getEventListeners` check found it in a minute: the button had no click listener and `[id="victory-title"]` matched two elements.

### game-170 (The Trapped Apprentice): a puzzle visual novel with crisp generated art on every phone

- **"Crisp on mobile" means picking the file by size × devicePixelRatio, and a tall phone needs the biggest one.** A 16:9 backdrop cover-fitted to a 390×844 phone is about 1500 CSS px wide, so at 3× it needs about 4500 device pixels. Paint at 4K and export several widths (1280, 1920, 2880, 3840). Pick the smallest width ≥ `max(w, h·16/9) × min(dpr, 3)`, and swap in a sharper file without a fade when the window grows (`game-170/js/view/stage.js` `wideUrl`). Portraits work the same way by their CSS width. Draw puzzle boards as canvas vectors at the device's pixel ratio, and keep all text in the DOM. The browser test asserts that the 3× phone really loaded the 3840 file and a ≥ 800 px portrait.
- **Cut out a character once, then composite each expression onto that alpha.** Running background removal on every expression edit gives each one a slightly different edge, so the portrait jumps and fringes differently each time it changes. Keep the neutral cut-out's alpha. From each edited image, take only the pixels the edit changed: a mask of `|expr − neutral|`, blurred, thresholded and grown (the face, a blush, a hand). The rest comes from the cut-out. Every look then shares one crop and swaps without a jump (`game-170/dev/art/export.py`). This works because image edits that say "same pose, same framing" come back pixel-aligned.
- **Tell a portrait model what the character does *not* have.** A framing clause written for the whole cast ("the whole head, horns, ears, wings and hair inside the picture") gave a wingless hellhound wings. Write the framing per character, and say "She has no wings" outright.
- **Let a scene's own music and backdrop win only while it runs.** Context music (by floor, night, ending) and a scene's `@music`/`@bg` both want the stage. Have the script runner emit `music` and `bg` events, track them per scene, reset them on `sceneStart`, and fall back to the context when the scene ends. Then a memory's track doesn't leak into the tower map, and the floor's track doesn't cut into a memory.
- **A board that covers the stage must not show in story scenes about a character.** Freeing scenes and memories put a portrait centre stage. The puzzle board belongs only in the puzzle and in its own intro and outro (`pz:` scenes), or it hides the person who is talking.
- **The `<screen>-title` id trap again** (see Ids and screens in the scaffold checklist). The end screen's "Back to the title" button was `#end-title`, `lib/a11y.js` gave the heading that id, and the button silently had no listener. Found with CDP `DOMDebugger.getEventListeners`, not by reading code.
- **A typewriter makes "did this text appear" checks racy.** Pressing advance twice (finish typing, next line) and then reading the box can skip the line you are looking for. Read the backlog of shown lines instead.

### game-171 (One More Spin): a haunted slot machine that tells a story, played back in time with its reels

- **A slot machine's return is exact, so measure it exactly.** Three strips of 23 stops is only 12,167 outcomes: enumerate every one through the real `evaluate()` and divide (`game-171/js/sim/bot.js` `baseRtp`). The first paytable returned 41%. Enumeration gives the true figure (87.2%) in milliseconds, with no noise to tune against. Because every stake plays 1 coin per line, the return is the same at every stake, and the simtest asserts that. Count letters (scatters) the same way: 0.13 a spin on one line, 0.39 on three or five, which sets the story's pace.
- **Give every event a snapshot of the counters, and test the last one.** The sim settles a whole spin at once (coins, unrest, letters), but the player should see the coins change when the win plays, not when the lever is pulled. An `emit(G, e)` helper copies `{coins, unrest, letters, memory, need, bet}` into each event, and the director copies `e.s` into the display state as it plays the event (`game-171/js/main.js`). The simtest asserts that the last event of every command matches the game afterwards. It caught one at once: the unrest update ran after the spin event was emitted, so a losing spin showed the old unrest until the next resync.
- **Resync on "events were drained", not on "the queue is empty".** A command whose only event takes no time (a bet change, a hold) empties the queue in the frame it arrives. A check of "empty and not yet synced" then skips the save and the resync. A `dirty` flag set in `drain()` and cleared after the resync covers it.
- **Cut a magenta key by unmixing, not with an edge band.** Glowing teal ghosts and warm lanterns on magenta left pink and violet halos that a wider edge band only moved. Take each pixel's magenta excess (`min(R, B) − G`) as how much of the background shows through, set alpha from it, and un-premultiply the colour. A second pass fades the violet that is left where blue beats green. The result is clean without eating the glow (`game-171/dev/art/export.py` `key_out`).
- **In browser tests, any real spin can open a story page.** A spin can fill the letter meter, and so can collecting a win, so `phase === 'idle'` after either is a flaky check (two of about fifteen runs failed). Wait for "not busy, or a memory page is open", fold the page away as a player would, and loop (`game-171/dev/browsertest.mjs` `idle`). Check "not pending" after a collect, not "idle".
- **Toasts sit above everything, including a story page's pinned buttons.** A hint toast queued just before a memory opened covered the page's "Fold the letter away" on a 390 px phone. Clear the toasts when a full-screen story page opens.
- **Place DOM text from the view's transform when the canvas object moves.** A whisper fixed under the HUD was fine on a phone held upright. On a wide window the cabinet reaches the top, so the whisper sat across the crest's title. Put it beside the cabinet instead, positioned with the view's own `X()` and `Y()`, when the side margin is wide enough (`game-171/js/ui.js` `placeWhisper`).
- **A "flicker" effect reads as a broken screen.** Lamps guttering was drawn as a full-screen dark overlay for a frame or two at random once the gauge passed 60%. The owner reported "the screen flickers even when the dials are not spinning". Atmosphere that changes the whole screen's brightness should ease in and out over seconds, never on/off in single frames (game-171 1.0.1).
- **Whatever the view fits around must not change size.** The machine was fitted above the dock using the dock's live height. A gamble hid the stake with `visibility: hidden`, which still takes space, so its three buttons wrapped and the dock grew from 76 to 122 px, shrinking the machine. Give the dock a fixed height and take hidden controls out of the row (`hidden`, not `visibility`) (game-171 1.0.1).

### game-172 (Chrome Dragon Dice): an idle game whose clicks are 3D dice throws, with the physics in the pure sim

- **Dice physics can live in the pure sim.** A small hand-written rigid-body step (`game-172/js/sim/physics.js`: quaternions stored `[w, x, y, z]`, contact points from each die's own vertices, impulses with friction against the floor, the rim and each other) runs at the sim's fixed step, so a seed replays the same tumble, the bot plays hours of throws in Node, and a save is still JSON. The view only copies positions and turns (`three`'s `quaternion.set(x, y, z, w)`). The face is read once a die is at rest: the face normal closest to straight up. Corner-against-face tests miss two edges crossing, so each die also carries an inner ball that two dice may never sink past. The simtest drops every kind flat on each of its faces and throws each a dozen times, and asserts every die settles inside the tray and reads the face it landed on.
- **Look for the jackpot a feature hands out for free.** The first balance pass maxed everything by minute 4 and then sat on a 40-minute plateau. The bot table showed why: a die down a well scored its best face, and so did every other die down a well, so a well tray paid a guaranteed "all alike" hand (the grove earned 22× the forge after it). Dice down a well now leave the hand (`evaluate()` reads only the dice still on the felt) and a simtest case pins it. When one tray or upgrade is many times better than the next, read the rolls it scores before touching costs.
- **Place a painted feature where the painting put it.** The tray floors are paintings with wells, runes and bumpers drawn in, and the model never puts them exactly where the brief asks. Measure the painted positions and move the sim's features to them (`game-172/js/sim/data.js` `TRAYS`), not the other way round; cut real holes in the floor mesh (`ShapeGeometry` with holes) where a die falls through.
- **Chrome needs something bright to reflect.** Chrome dice and a chrome rim over a dark backdrop looked like grey plastic. A PMREM environment made from the scene's own painting on a sphere plus a few white softbox panels (`studioEnv` in `game-172/js/view/view.js`) gives them highlights that read as metal, and it matches each tray's colours.
- **An idle game's shop should not pause the game.** The shop is a side panel on wide screens and a bottom sheet on phones, and the dice keep rolling behind it. The view re-frames the tray into the space the shop leaves with `camera.setViewOffset` and a binary-searched fit (`setInsets`/`fit`), so nothing hides under the panel; only full screens (menu, settings, confirm) pause the sim. A browser test checks with `elementFromPoint` that nothing covers the roll and shop buttons on either phone.
- **A tap during the cooldown waits; it is not lost.** The throw is an edge consumed only when a sim step finds the tray ready to throw (`G.phase`), so a tap while dice are still settling throws as soon as they stop instead of vanishing, and a frame with no step never eats it.
- **Offline earnings belong to a hidden tab too.** The Dragonling Thrower earns while the game is closed (from `savedAt` on Continue), and the same calculation runs when a tab comes back after a minute or more hidden, because `page-audio.js` and the paused loop mean nothing was earned meanwhile.

### game-173 (Moss & Marigold): a turn-based cozy shop sim with a visual-novel stage, on Canvas 2D and the DOM

- **A turn-based sim needs no loop, only `act(G, cmd)`.** Every player choice (water bed 3, sell the roses, decline, sleep) is one command; `act` pushes events, and `main.js` drains them to the garden canvas, the audio and the VN layer, saves, then calls `render()`. The bot plays all 28 days of a seed in milliseconds through the same `act`, so the simtest prints a balance table for three skill levels (12 seeds each) and asserts its bands: the careful bot wins gold sometimes but not always, always brings a bouquet to the festival, and beats the careless one by a margin.
- **`[].with` is `Array.prototype.with`.** The intro scene is an array of lines while every other scene is an object with an optional `with` (the guest who stands beside the speaker). `def.with || null` on the array returned the ES2023 `with()` method, and the stage asked the server for `art/por/function with() { [native code] }.webp`. Check `Array.isArray(def)` before reading an optional property that has the same name as an array method (`with`, `at`, `find`, `entries`, `keys`, `values`, `flat`, `fill`).
- **Show a "the season ended" card when the scene that ends it ends, not when a mode changes.** The festival end card first waited for the mode to return to evening, but a friendship scene can follow the festival scene directly, and then it never showed. It now fires when the scene id stops being `festival` and `G.festival` is set, in both the live path and the debug `ff()`, and a simtest checks that a friendship scene can follow the festival.
- **A bot's "offer something else" branch must respect its own reserve.** The bot kept back the best stems for the festival bouquet, but when a customer asked for a flower out of stock it offered an alternative without checking the reserve, and on two seeds it reached the festival empty-handed. The fix is in `game-173/js/sim/bot.js`, and `empty === 0` is now a balance band.
- **Screens that share one `z-index` stack in DOM order, not in the order they opened.** Settings opened from the pause menu sat *under* it on phones because `#pause` comes later in the page. `openScreen` now sets `z-index: 50 + stack.length`.
- **Let the VN box move beside the speaker when there is room.** On a short landscape phone, the dialogue box and three choices covered the portrait. A `max-height: 499px` landscape query moves the box to the right 60%, and the stage moves portraits left; on a wide desktop the choices sit in a second grid column next to the text, and `#vn:has(#vn-choices:empty)` lets the text take both columns when there are none.
- **The purity test must strip strings before grepping.** A shopkeeper's line containing "window." tripped the `window.` ban in `js/sim/`. The simtest now removes comments and string literals before looking for DOM, clock and `Math.random` use.

### game-174 (Lowlight Courier): a driving game with its own software rasterizer, a procedural country and a voiced radio

- **Size a software renderer's framebuffer by pixel count, not by the screen.** The picture is an ImageData of about 36, 60 or 100 thousand pixels whatever the window's shape (`W = sqrt(budget * aspect)`), scaled up with `image-rendering: pixelated`. A phone in portrait and a 4K monitor cost the same, the look stays chunky on both, and a frame is about 2 ms. Take the focal length as the smaller of the two the vertical and horizontal fields of view give (`min(H/2/tan 31°, W/2/tan 37°)`), or a tall portrait picture zooms in until the road is a sliver.
- **Pick one handedness and fix winding at load.** Forward is (sin h, cos h) and right is (cos h, −sin h): x right, y up, z forward, left-handed, and view space uses the same basis so projection is just `W/2 + x/z·f`. Hand-typed box faces had mixed winding; the model loader now checks each quad's normal against the centre-to-face direction and flips it, instead of trusting the table.
- **A light that is correct in isolation can still be invisible.** The headlight cone was right in a unit test but no pool showed on the road at night: the flat Lambert term at grazing angles was near zero and the fog took the rest. A floor on the lamp's Lambert (0.55) and more night ambient made it read. Check lighting with screenshots at three hours, not with numbers.
- **Split a batched voice take at real silences, guided by the transcript.** Ivy pauses inside a line about as long as between lines, so silence alone could not split nine lines read in one take. Reading them with `[long pause]` between and transcribing (`eleven_scribe_v1`) gives timed tokens for each pause, but they run about half a second late; each cut snaps to the middle of the `silencedetect` interval that overlaps the pause most (`dev/audio/process.py`). Every cut landed inside a real silence of 0.37 to 1.79 s.
- **Give the bot a floor before tuning the economy.** A tow takes a third of the scrap; a broke courier then could not buy the fuel to reach anything and was towed again forever. A haven now patches a courier with under 30 scrap up to half fuel, hull and ammo, and the bot balance table went from stuck runs to 10/10. The last level eases a little after each failed attempt (`FINAL.easePerTry`), so the ending can always be reached.
- **A missing field draws nothing and throws nothing.** The stop screen's map read `G.world.w`, which the world object never had: `NaN` scale, an empty canvas, no error. The browser test now counts lit pixels on the map. The map also fits the places' bounding box rather than the whole country, so the network fills the box.
- **A bot that plays the stops will keep playing between two `evaluate` calls.** The browser test fast-forwarded to an arrival and then checked for the stop screen, but the frame loop's bot had already chosen the next road. Turn the bot off inside the same `evaluate` that reaches the stop (`ff(1, { untilStop: true }); autoplay(false)`).
- **On a phone the thumbs own the bottom of the screen.** The radio box sat over the GAS pedal and the speedometer in portrait; with the touch deck on it moves up under the gauges, and in a short landscape it sits between the stick and the pedals.

### game-175 (MIDWAY MORTIS): a coin pusher feeding a creep swarm, a skill tree between shows, a voiced machine

- **Two playfields that feed each other need a rule that keeps both alive.** The first build let the popgun kill everything on the pusher tray before it ever fell, so the arena (the survival half of the game) stayed empty. Preferring targets in the arena was not enough: the tray was still the closest thing. What fixed it was a *glass canopy* over the back of the tray: only creeps on a strip near the lip (`TRAY.open`) can be shot there, and the popgun takes them only when nothing in the arena is in range. Shooting a creep on that strip still pays, since it leaves its whole ticket on the tray for the shelf to push off, so there is a reason to stand close to the lip.
- **Drop clusters, not faster drops, and cap the crowd.** Dropping creeps faster made the tray a conveyor of single files that the gun picked off one by one. Each drop now lands `n` creeps (a range that grows through the show), and the machine holds its next drop while `CROWD` creeps are already walking, so a weak build meets a full field without an unwinnable one.
- **Price the tree against the drop rate, then check with the bot at three skills.** Tickets flooded at first (a full tree by show 4). A creep popped in the arena now drops a quarter of its tickets (`TIX_RATE`), costs went up by 1.6, and the balance table (wins, minutes, replays, deaths per show) settled at every skill winning in 8–11 minutes with 0–2 replays.
- **The purity grep matches identifiers as well as code.** A config key named `window` (the jackpot's time window) tripped the `window` ban in `js/sim/`, because the strip-strings fix only removes comments and string literals. Renamed to `span`.
- **ElevenLabs download links must keep their whole query.** A link cut before `response-content-disposition` returns a 419-byte HTML error page saved as `.png`. Check the size and `file` of every download.
- **A boss out of the player's reach can't be killed by a test that only sets its health.** The browser test set Bleak's HP to 1 and waited, but the lantern stood still out of range; the test now lets the bot walk in and turns it off in the same `evaluate` once he falls, before it can skip the ending story.
- **Screens that share one `z-index` stack in DOM order** (again, see game-173): Settings opened from Pause sat under it. `openScreen` sets `z-index: 50 + stack.length`.
- **A portrait field on a phone on its side leaves two side columns: use them.** The shop's skill tree goes to the right half with Zola, the charm and Next show on the left; the subtitle moves into the empty space left of the field instead of across its middle.

### game-176 (DEAD AIR '89): a shortwave radio as the controller, tapes as the puzzle, a bot that plays by ear

- **Run the bot over many seeds, not just the balance table's few.** The table (8 seeds, three skills) was all green, but a 60-seed loop (a few lines of Node, under a minute) failed 23 of 60 at skill 1: the bot pinned the map with the first bearing it had logged, which on some valleys was the preacher next door, not Hollow Pine. A second run found a stall: a retake cut short left the tape not clean while the goal stayed done, so nothing asked for a new recording. The browser test found the first one by luck (its seed is the clock). Keep the many-seed loop next to the simtest (game-176's [dev/seeds.mjs](../../game-176/dev/seeds.mjs)) and run it after every bot or rule change.
- **A rule that the player can dodge another way is not a rule.** Night 2's interfering preacher was meant to teach the NARROW filter, but the beam could null him if he sat at another bearing. He is now placed 8–18° off Hollow Pine's bearing, where the beam can't split them and only the filter can; the generator places him and the simtest proves it per seed.
- **A real antenna's shape decides whether the map puzzle works.** A loop antenna's `cos²` lobe was too blunt to read a bearing to a few degrees, so pins missed by 5 km at the lower skills. A narrower `cos⁸` beam that still hears straight behind it keeps the 180° ambiguity (the second bearing from Dale's house settles it) and makes a 3 km pin fair.
- **Legibility from a fixed hash per word and loop** (`hash3(station, word, loop) < (clarity − 0.3) / 0.5`) makes a recording exactly reproducible for a seed and the clue rules testable word by word, with no RNG draw per word to shift when the bot's timing changes.
- **Prove every story window can be used twice.** A window short enough that a player who starts late gets one partial take wastes a whole night; the generator proof checks each window holds two full readings of its script at the word rate.
- **A slow tap is a long-press, and a long-press is no click.** Under SwiftShader load a CDP tap's finger-down and finger-up landed far enough apart that Chrome took it as a long-press and sent no click, so FILTER sometimes did nothing on the phone runs. The desk's buttons now act on touch-down (a `tap()` helper: `pointerdown` for touch, `click` for the mouse and keys, ignoring the click that follows a touch), as the scaffold asks for touch buttons. Real fingers do this too.
- **A game created at boot emits its own events.** The title screen keeps a `newGame(1)` behind it, and its `night` event opened the first night's card over the title on the first frame. Clear the boot game's `events` (and on returning to the title).
- **The swallow after a dialogue eats a fast real key too.** Keys are ignored for 250 ms after a conversation ends (so the 1 that picked the last line doesn't also switch the computer's screen); the browser test's R right after the talk was dropped. The test waits 400 ms, and that is the behaviour a player wants.

### game-177 (WYRM ROM): a desktop pet in real time over a turn-based dungeon, generated pixel art, an EGA mode

- **One sim can run two clocks.** The desktop is real time (`step(G, dt)` ticks hunger, naps, sneezes) and the dungeon is turn-based (`act(G, cmd)`, monsters move when you do). `step` simply does nothing while `G.mode === 'dungeon'`, and every turn rule lives in `act`, so the bot plays whole games through `act` alone in Node, and a save mid-dungeon is the same JSON round trip as one on the desktop.
- **A turn-based crawler with a gliding camera must hold presses, not drop them.** The camera slides a cell in about 1/7 s; a key pressed during the glide is queued and run when the glide and the last turn's messages are done (`!crawl.busy && !G.events.length`), one a frame. Dropping them felt like lag; running them at once made the camera jump. The browser test presses during a glide and checks the step lands.
- **A raycaster's picture height should follow the screen, not a fixed aspect.** A fixed 320×200 buffer left a third of a portrait phone empty. The buffer stays 320 wide and its height is picked from the space the HUD leaves (180–420 px), with the projection constant from the width, so walls keep their shape and the picture fills the gap.
- **EGA quantisation needs a gamma lift and a plain colour distance.** Snapping a dark, warm dungeon to the 16 EGA colours turned C:\GAMES black (every shade nearest to black), and a weighted perceptual distance turned the periwinkle dragon grey. Lifting the input by gamma 0.6 before the lookup, using plain RGB distance and a Bayer amplitude of 30 kept both readable. A 4096-entry lookup table (4 bits a channel) makes it cheap per frame.
- **Generated sprite stages drift unless each is an edit of the first.** Generating the wyrmling, drake and wyrm from text gave four different animals. Editing the hatchling sheet (same palette, poses and key colour) kept one dragon; the first wyrmling edit came back nearly unchanged and needed a re-roll that listed the body changes one by one (longer neck, tail twice as long, smaller eyes, wings twice as big, spikes, horns).
- **Record a character's lines as one take and cut it by script.** Old Dot's twelve lines are one ElevenLabs generation with `[long pause]` tags between them, so the voice never drifts and it costs one call; `process.py` cuts at silences of 0.9 s or more and refuses to write anything unless it finds exactly eleven.
- **A window's main action belongs in its pinned foot.** On a phone on its side, a folder window's Open button sat below the fold of a scrolling window. It now goes into a slot (`#win-extra`, `display: contents`) beside Close in the pinned foot.
- **Blur before you show the next message, not after.** The boot sequence showed the hatching message and then blurred the focused element, which blurred the message's own OK, so Enter did nothing. Blur first; and Enter answers an open message box even if its OK has lost focus.
- **A test that edits a save must leave the game first.** The browser test faked a five-hour-old `savedAt` while the game was running; the `pagehide` save on reload wrote the real time back over it. Quit to the title (which saves), edit storage, then reload.
- **Check main for the game number again just before registering.** game-176 was free when this game started and taken on main (DEAD AIR '89) by the time it was registered. Renaming one folder and a port before the first commit is a minute's work; after a push it is a renumbering commit.

## Mossbell Cottage (game-178)

For idle catch-up, feed elapsed time through the same fixed steps as foreground play, cap the interval and summarize completion events once. Fast-forwarding only the active timer misses the next recipe, its ingredients and every later decision. For interruptible chores, store progress by activity but spend ingredients only at completion. Check the pantry again on each switch back so a half-finished pie cannot spend berries already eaten. Test one long absence against many short intervals, including after a JSON round trip.
### game-179 (LANTERNFALL): ship management over a Quake-style FPS, Meshy models from fal references

- **A management layer and an FPS can share one pure sim.** `G.mode` moves ship → expedition → debrief → ship; the campaign (`campaign.js`) only sees an expedition as a spec going down (`launch()` builds it from crew, upgrades and stock) and a result coming back (`applyResult()`). The ship bot and the FPS bot play whole twelve-day campaigns in Node in seconds, so the balance table covers the whole loop, not each half alone.
- **Quake ground acceleration scales with wish speed.** `accel × dt` alone, with friction 11, capped the run at about 6.4 m/s instead of 9.5, and the movement test caught it. The Quake form is `accel × wishSpeed × dt` (accel 10, friction 8). Air control keeps a capped wish speed so strafe-jumping still out-runs the ground.
- **One NaN can quietly skew every number.** The mortar strike had no `y`, so its splash distance was NaN, its damage was NaN, and the enemies it hit got NaN health and could never die. The bot then lost drops it should have won, and balance changes made in response were wrong. `damageEnemy` now ignores a non-finite hit, and the strike walks back to a floor cell for its height. When a balance table looks odd, look for NaN first.
- **Give lobbed shots a landing point.** Spit and grenades carry `tx, tz` and the view draws a ring there before they land. The player gets a telegraph, and the bot can dodge by the same data.
- **Meshy image-to-3D from a fal reference.** A white-background, three-quarter reference (fal `nano-banana-2` with an "object" system prompt) and `--model-type smart-topology --target-polycount 6000` gave game-sized meshes from the start at 15 credits each; only the 2K textures needed shrinking (512 px JPEG: 180–480 KB a model). Facing still has to be checked model by model in screenshots.
- **The ten-task Meshy queue answers a 429.** Twelve tasks in a row: the eleventh waited for a slot (`NoMorePendingTasks`) and was resubmitted under a new operation id once the queue drained.
- **Check main for the game number just before registering, and again just before pushing.** This game began as game-177; WYRM ROM took that on main mid-build, then Mossbell Cottage took game-178 while this one was being registered. With nothing pushed, both moves were a folder rename, a port and a re-applied patch of the shared files (a 3-way apply leaves the launcher rows as conflicts that keep both games). Fetch main right before the push.


### game-180 (Hearthbloom): a single-file game with full-size generated art, a turn-based sim and a raycaster

- **"Single file" and generated media can both hold.** The sources stay split (`dev/src/data.js`, `sim.js`, `art.js`, `audio.js`, `view.js`, `app.js`, `shell.html`, `style.css`) and `dev/build.mjs` concatenates them into one IIFE, inlines `lib/page-audio.js`, `ios-audio.js` and `a11y.js`, and puts every picture and sound into a `<script type="application/json">` block as `data:` URLs. Escape `</script` in anything inlined. The build keeps the `share-meta` and `pwa` blocks the repo's tools add to the built page, and uses a replacement *function* (`html.replace('</head>', () => …)`), since a string replacement treats `$&` and `$'` in the inlined code as patterns. The simtest loads `data.js` and `sim.js` with `new Function`: the same text the page runs.
- **Store generated media once.** The built page already holds every file, so `dev/media/` is gitignored and `build.mjs --extract` (or a build with the folder missing) writes it back out of `index.html` byte for byte. Committing both would have stored 9 MB twice.
- **"Don't downsample the art" means it never goes through the game canvas.** The first pass box-filtered the 1024² portraits to 128 px and quantized the map into the 320×192 canvas; the owner asked for neither. The fix: lossless WebP (pixel-identical to the PNGs, checked with numpy and again in the browser test by decoded size), shown in `<img>` elements with `image-rendering: pixelated`, so the only scaling is the browser's nearest-neighbour at screen resolution. The world map is an `<img>` under absolutely placed pin buttons in % coordinates, with a frame that keeps the picture's 1376:768 aspect.
- **A three-digit hex in a pixel buffer turned every white highlight blue.** `parseInt('fff', 16)` is 4095, so `#fff` became rgb(0, 15, 255) in the buffer while it was fine as a canvas `fillStyle`. Every sprite's eye shine was blue until the creator preview was zoomed in. Expand `#rgb` before parsing.
- **A turn-based sim with a per-pixel raycaster.** The dungeon renders into an `ImageData` at 320×192 (walls, floor and ceiling casting, fog, billboards sorted with a z-buffer) and tweens 0.15 s between grid cells; the sim only knows `x, y, dir`. Floors are rebuilt from `hash(seed, floor)` with their own RNG stream, so a save stores only explored cells, opened chests and revealed secret walls.
- **On a portrait phone the d-pad goes under the view, not over it.** Drawn over the 320×192 view it hid the minimap and half the corridor. It is now `position: fixed` at the bottom over the panel's empty end, and the panel gets bottom padding while the pad is shown. It also shows before the first tap: `touchUsed` starts true when `(pointer: coarse)` matches and `(any-pointer: fine)` doesn't.
- **Cut a two-line voice take at its word timings.** `silenceremove` with `areverse` didn't find the `[long pause]` reliably; the ElevenLabs run status gives the time of every word, and cutting at the end of the last word of the first line and the start of the second gave clean pairs.

### game-181 (Tideline): a realistic sea in three.js whose swash is the same formula in the sim and the shader

- **One wave function, two languages.** The swash (each wave's seeded amplitude, an alongshore phase so the front is never straight, a fast rise and a slower backwash) lives in `js/sim/shore.js`, and the same formulas are pasted into GLSL in `js/view/shaders.js` with the constants templated from `config.js`. The water you see and the water that wets the walker's feet, erases footprints and carries finds up the sand cannot disagree. Keep the GLSL twin next to the JS and change both in one commit.
- **Crests that travel in step with the swash clock.** The surf in the shader is a phase `φ = swashPhase − distance / (period · celerity)`: the crest that reaches the waterline at the moment the swash starts was `C · period` metres out one period earlier. Height is depth-limited (`H ≤ 0.6 · depth`), the face steepens as it breaks, and broken crests carry foam that decays behind them. No physics, but every wave arrives exactly when its run-up begins.
- **A breaker never breaks along the whole beach at once.** Foam on a depth-limited crest is a perfectly straight white line, because every crest breaks at the same depth. A low-frequency noise along x, re-seeded per wave (`floor(φ)`), scales the foam so each wave peels in sections.
- **Foam, gloss and haze were the three things that made it look fake.** The swash sheet was milky across its whole width (real swash is foamy only right behind the front, with lace further back and clear water between); a mirror sun disc on wet sand (reflecting the sky function, sun disc included, off a nearly flat normal) made blown-out white blotches at golden hour, fixed by clamping the reflected sky and replacing the disc with sparse noise-gated glints; and an atmospheric extinction tuned for fog turned a clear noon grey. Turn effects off one at a time (`foam = 0.0`) to find which one makes a band.
- **Sim input in world space.** With a camera the player can turn (Q/E, drag, right stick), the stick is rotated into world axes by the view (`view.stickToWorld`) before the sim sees it, so the bot and the tests feed the sim world directions and never depend on the camera.
- **A modelled interior inside the same hut seen from outside.** The workshop is not a separate scene: the camera moves into the hut on the dune, so the window and the open door look at the real sea, the real sunset and the real tide. The outside "lit window" glow plane has to be hidden while you are inside, or it shows as a translucent sheet behind the bench.
- **An unfound-find boost instead of luck.** One seed never produced the hag stone in 30 days. Weighting any not-yet-journaled find ×3 once it has been possible for two days made every seed finish the journal by day 9–12 without making common finds rarer.
- **A landscape phone needs its own bench layout.** A 4:3 board, tools, a tray and a footer don't stack in 390 px. Under `(max-height: 520px) and (min-width: 600px)` the sheet becomes a two-column grid: the board on the left at the viewport's height, everything else beside it.
- **A test harness that clears storage on every load breaks reload tests.** The init script ran again on `page.reload()` and wiped the save it was meant to find; clear once per tab with a `sessionStorage` flag.

### Idle factory feedback (game-182)

Carry visited cells on each packet and union both histories at a merge. A time limit alone lets a short amplifier loop multiply repeatedly before expiry. Bound branching separately, and simulate the end of temporary boosts before sampling offline income.

### game-183 (Mad Lab Mash-Up): a paper-doll monster parts system on Canvas 2D, auto battles and a bot-tuned curve

- **Any part fits any monster when the anchors belong to the torso slot, not to a family.** Every torso uses the same seven attach points (neck, both shoulders, both hips, back, tail), and every part is painted with its pivot at its own attach point. Eight families × six slots then combine into 8⁶ monsters with no per-pair work ([js/view/parts.js](../../game-183/js/view/parts.js) `ANCHOR`, [js/view/monster.js](../../game-183/js/view/monster.js)).
- **Bake each part once, animate the bakes.** Painterly brush dabs (a few hundred clipped ellipses per part) are far too slow to repaint every frame. Each part is baked into an offscreen canvas as `{ canvas, ox, oy, s }` (pivot in px, px per unit), and a monster is a handful of `drawImage` calls with a rotation per joint. Generated art plugs into the same contract, so swapping painted parts for image files touches nothing else ([js/view/art.js](../../game-183/js/view/art.js)).
- **Shade the far arm, leg and wing with a second bake, not `ctx.filter`.** `ctx.filter = 'brightness()'` isn't in Safari. The dark copy is the lit bake with a `source-atop` fill, made once and cached.
- **A hit flash can't use `source-atop` on the main canvas:** the background is already there, so the whole screen whitens. Draw the monster's parts a second time with `globalCompositeOperation = 'lighter'` at the flash's alpha. Only the monster brightens.
- **A manifest that is a JS module can't 404.** `art/manifest.js` and `audio/manifest.js` export empty tables until the generated media exists. A `fetch('manifest.json')` that 404s would be a console error in every browser test (game-161 hit the same thing).
- **The bot set the difficulty curve, and the first fix was the starter fight.** With wild monsters built like the player's, a starter monster lost the first area every time. Wild monsters now take a `wildBoost` (0.7 of HP, its square root on attack), each area has a `tough` factor, and champions scale by `tough²`, so the patch champion is beatable by a starter with ZAP! about three times in five while the castle stays a wall. The simtest asserts the good bot beats the castle in 25–160 expeditions on every seed (it takes about 42; a sloppy bot about 100).
- **A phone panel must fit the button that leaves it.** On a 390 × 844 phone the lab panel is the bottom half; with the part card open, the Expedition button was pushed out of an `overflow: hidden` panel. The card now floats over the bin (the bin pads itself to scroll past it) and Expedition! floats on the stage. The browser test caught a second symptom of the same overflow: `scrollIntoView()` scrolls an `overflow: hidden` box, so tapping a card button slid the panel's tabs off its top.
- **Squeeze a crowded line-up in the view, not the sim.** On a tall phone the lanes' sideways stagger pushed the back row off screen. The view pulls display x towards the front line (and maps hit effects through the same squeeze); the sim's positions, and every test of them, stay the same.
- **Check the media host before planning a generated-asset pass.** The ElevenLabs connector generated fine, but downloads come from `elevenlabsusercontent.com`, which this session's proxy refused. Ask for the host first, and build the loaders, manifests and code fallbacks so the game ships either way.

### game-185 (Relicbound): a popover can't sit on top of an open modal dialog

- **An open `<dialog>` from `showModal()` makes the rest of the page inert, including popovers shown after it.** A `popover="manual"` starburst opened over the Collection dialog drew on top (top layer, last in), but every click went through to the dialog underneath and Playwright refused to click it. Before showing it, append the popover inside whichever modal is open, and move it back to `body` afterwards ([game.js](../../game-185/game.js) `reveal`).
- **Playwright waits for a button to be "stable", so an infinitely bobbing button can never be clicked.** Animate a pseudo-element (the arrow) instead of the button itself.
- **Screenshots of things that fade in catch frame zero.** Use `page.screenshot({animations: 'disabled'})`, which fast-forwards finite animations, or the picture shows an empty portrait or overlay that is really fine.
- **`dev/add-pwa.mjs` rewrites every game's `index.html` and manifest with LF line endings.** On this Windows checkout (`core.autocrlf=true`, files stored CRLF on disk) that shows 360 modified files with no real diff, and `git checkout` alone doesn't clear them because the index still records the CRLF size. Restore the untouched games with `rm <files> && git checkout -- <files>`.

### game-186 (A Witch on the Line): a long parser story, one-bit pictures and a tap interface

- **Dither dots must be whole device pixels.** A 720-dot canvas stretched to a 390 px phone with `image-rendering: pixelated` drops every other dot in bands, and a Bayer pattern turns that into thick plaid stripes. Pick the dot size first (`k = round(devicePx / 720)`, and `round(1.55 k)` tall for a Hercules pixel), size the buffer to the box divided by it, and scale the drawing instead ([js/view/view.js](../../game-186/js/view/view.js) `fit`). The browser test checks that box ÷ buffer is a whole number.
- **Draw in greys, then threshold.** Scenes stay ordinary Canvas 2D (gradients, glows, alpha), and one loop turns them into dots. A fixed pattern means only what moves changes; error diffusion crawls over the whole screen when one thing moves.
- **One list of steps drives everything that knows the way.** Each chapter has ordered `[when(G), hint, command]` rows. `HINT`, the texts from the character who advises you, and the test's bot all read it, so a hint that points at something locked is a test failure, not a bug report ([js/sim/bot.js](../../game-186/js/sim/bot.js)).
- **Finish the story after random play, not only from the start.** Random commands from deep in each chapter, then the hints' road to the end, found four rooms where doing things out of order left no next step. Nothing else in the suite saw them.
- **Prove the buttons, not just the parser.** `suggest(G)` returns what the page can offer, and a test plays the whole story with only those. It caught scenes whose key action existed only as a typed verb.
- **Show an answer from its first line.** Scrolling to the bottom after each command hides the start of a long reply. Scroll to the first new line, put the rest behind MORE, and let Space, Enter on an empty line or a tap turn the page.
- **A data field that may be a function needs `val()` everywhere it is printed.** The status line showed `(G) => (G.ch === 1 ? …)` as a room's name and every state-based check passed; a screenshot showed it. The browser test now reads each place's name off the page for the whole story.

### game-187 (Aetherial Genesis): a turn-based panel that is a frame behind the sim, and signed download links

- **A command key can land in the frame before the panel shows the commands.** The view turns `busy` off when a battle animation finishes, but the DOM panel is re-rendered later in the same frame (in `ui.update`). A test that waited for `!busy` and pressed 1 at once found no Attack button, so the key did nothing. `battleKey` now calls `ui.update` first, so the panel is current before a key is looked up ([js/ui.js](../../game-187/js/ui.js) `battleKey`). A person pressing a key a frame after a monster's turn hits the same gap.
- **A re-render that keeps focus by key must fall back when the key is gone.** The panel kept the focused button across re-renders by `data-k`, but when Attack opened the target list there was no `data-k="c1"` any more, so focus went to `<body>` and Enter did nothing. Focus the new menu's first choice when the old key is missing.
- **The audio context only starts on a real gesture, so test it with one.** `element.click()` from a script isn't a user gesture: the clips never decoded and the "all clips decode" check timed out. Click New Game with `page.click` (a real mouse event) when the test then checks sound.
- **Fast-forwarding the sim floods the view's effects.** `ff()` runs minutes of nights in one frame, and each caught mote adds a "+2" floater that lives for a second of *view* time, so hundreds piled up on the victory screen. Cap the floater list (40); clear stale toasts when an end screen opens.
- **Signed media links break if you trim the query.** ElevenLabs' `download_url` signs `response-content-disposition` too; dropping it to make the URL shorter gives a 403. Pass the link exactly as returned.

### game-188 (Butterbog): paint over the simulation's own path, and a panel that never swaps a button mid-tap

- **Draw the path first, then have it painted.** The four roads were waypoints in `js/sim/maps.js`, rendered as a flat tan band with dots for the stumps, and passed to the image model as the first reference with the style painting second. All four paintings followed the band to within a few pixels, so the walkers are on the painted road with nothing traced by hand ([dev/art/README.md](../../game-188/dev/art/README.md)).
- **Cut sheets by blob, not by cell.** A flung turnip or a wing leans over its grid line. [export.py](../../game-188/dev/art/export.py) labels connected paint and gives each blob to the cell its middle is in, so nothing is sliced and no neighbour's ear appears.
- **In an idle game the panel changes every frame, so split it.** Structure is a string that touches the page only when it differs; prices, bars and counts are updated in place. No structural redraw happens between `pointerdown` and `pointerup`, or the button under the finger is replaced and the click is lost ([js/ui.js](../../game-188/js/ui.js) `draw`, `live`).
- **A clicked button keeps focus, and Space presses it again.** With Space as a game key (ring the bell), blur a button after a pointer click (`e.detail > 0`) and leave keyboard clicks alone.
- **Screens with the same z-index stack in page order, not in the order they opened.** Settings opened from Pause was under it. Set the z-index from the stack depth when a screen opens.
- **One voice design call can be a whole part.** ElevenLabs voice design reads the text you give it, so a script with pauses between lines came back as voice and recordings together; [voices.py](../../game-188/dev/audio/voices.py) cuts it at the silences. List recordings that exist in the code (`FILES`), so a missing one is never requested and never logs a 404.

### game-189 (CLAIM ALL): a game that is all interface, and prizes that wait for their animation

- **Decide, save, then animate.** The wheel, reels, foil and coin drop get a result that is already applied to the state. The page keeps a `held` amount per currency and shows `G[k] - held[k]` until the animation lands, then releases it. A reload in the middle of a spin loses nothing, and the counter never gives the result away ([js/main.js](../../game-189/js/main.js) `run`, `release`).
- **One list for "is there something to claim?"** `claims(G)` returns ready-to-send commands. Red dots, the Claim All button, the bot and the tests all read it, so a dot that cannot be claimed is a test failure.
- **Morph the HTML; don't replace it.** Panels are plain template strings rendered five times a second. A 30-line [morph.js](../../game-189/js/ui/morph.js) changes only the attributes and text that differ, so the button under a finger is never swapped, and `data-keep` marks canvases it must not touch. This replaces the split between structure and live values that game-188 needed.
- **A popup over a tapping game needs a dead moment.** The finger that is hammering the coin lands on the popup's button. Clicks in the first 380 ms after a popup opens, and clicks whose press began outside it, are ignored.
- **Pass the clock in, and let it go backwards.** With `clock = { now, tz }` the tests cross midnights, Mondays and months in milliseconds. When the time jumps back, clamp every timer to its longest normal wait, or a wrong phone clock locks a chest for a year.
- **Test a save edit from another page of the same origin.** Changing `localStorage` and reloading fails, because `pagehide` and `visibilitychange` save over the edit on the way out. Go to a file such as `style.css`, edit, then open the game.
- **Print the odds from the table the dice use.** Then a test only has to compare the table with a long run of draws.
- **Test the button, not the function behind it (v1.0.1).** The browser test opened every sheet with `__ca.openSheet(id)`, so two buttons whose tap handler threw were never pressed, and a scratch card that looked ready but had not been bought was never rubbed. The test now taps every visible `[data-open]` on every tab. Something that looks touchable must answer the first touch.

### game-190 (Starfallow): a farm with a visual novel in it

- **Write scenes as data, then test the script.** A line is `"h|text"` (the scene's person, face h), `"ines.n|text"` (somebody else), `"me|text"` or `"|text"` (narration); choices are `{ c: [[text, hearts, ...replies]] }` and effects are small objects. [simtest.mjs](../../game-190/dev/simtest.mjs) reads every line and checks that its face, background and picture exist, then plays all six romances from hello to wedding, twice, with different answers ([scenes.js](../../game-190/js/sim/story/scenes.js)).
- **Ground from tiles without looking like tiles.** Each 10 by 10 chunk is painted once: seamless textures, a circle per tile as a mask, and one soft shadow round the whole mask. Circles with hashed offsets make shorelines; rounded squares make paving ([ground.js](../../game-190/js/view/ground.js)). Anything scattered on it (light patches) must sit on a *world* grid, not a chunk grid, or the chunk borders show.
- **Night is a small picture.** Darkness is painted at quarter size with lamps added on top, then multiplied over the frame. Forty lamps cost almost nothing ([view.js](../../game-190/js/view/view.js) `dark`).
- **Let a bot play before you balance.** The first one scrubbed the whole valley clean by hand in nine days, so nobody would have needed the machines the game is about. Dearer scrubbing, more deep murk and leaner snacks moved that to day 20 to 24, with machines doing the last part. When the bot then stalled on three projects, it was giving its crystals away as presents: check whether a stall is the game's (no source left) or the bot's (crystals regrow and the shop sells them) before touching either.
- **Seasons that ripen things: give the wrong season a kind answer.** An out-of-season crop sleeps (a small z) instead of dying, and a lamp can wake it.
- **A 300 ms pop-in animation makes a 44 px button measure 42.** Wait for it before measuring touch sizes in a browser test.
- **`"display: none"` is not the only way to be invisible to Playwright.** A zero-size element that draws only with `::before` (the floating stick) is never `isVisible()`; check its `hidden` flag.
- **ffmpeg's `acrossfade` of a clip with itself gave empty files.** Cutting a seamless loop is ten lines of numpy: fade the tail into the head ([loop.py](../../game-190/dev/audio/loop.py)).

### game-191 (Bulkhead): generated decks that are proved, and a bot whose stalls are worth reading

- **Make the proof walk as wide as the player.** `solve()` floods the deck, takes the keys it reaches, opens what they open and repeats; a deck that fails is rolled again (about two rolls a deck, 2 to 6 ms). It passed every deck while a generator could stand in the neck of an L-shaped room and leave a gap only a careful player would find. Fixtures and a tile round them now count as walls in the proof ([gen.js](../../game-191/js/sim/gen.js) `solve`).
- **When the bot stalls, print the world, not the bot.** [stuck.mjs](../../game-191/dev/stuck.mjs) shows the last positions, what is still to do, every locked door, and a text map of what the bot can reach. Two stalls out of three were the bot's; the third was the squeeze above.
- **Give the last resort a gun.** With no ammo the guns fire weak slugs, so no deck can become unwinnable by spending. The test for "can this always be finished" then only has to be about the map.
- **Glow colours need a dark floor.** Two bright sectors under ACES tone mapping turned an orange mech and its shield bubble white. Lower the lamps near the player and the shield's opacity, not the bloom.
- **Test that every perk changes a fight.** One scripted fight, run with and without each Field Mod and compared by a key of its results, finds mods that do nothing. Give the fight an open room and real hits first: in a cramped corner with god mode on, five working mods looked dead ([simtest.mjs](../../game-191/dev/simtest.mjs), suite `builds`).
- **A room index outlives its deck.** `G.here` still pointed into the old deck for the frame between changing decks and the first step, and the view crashed on it. Clear every index into a map in the same function that swaps the map.
- **Cut the near wall, don't tilt the camera.** For a slanted view of rooms, a shader that lowers the south wall of the current room to a sill shows what stands behind it and costs one uniform ([kit.js](../../game-191/js/view/kit.js)).
- **Permanent upgrades must wait for the next run.** Cores spent between decks powered up the run in progress, so a new player's first run got a veteran's mech and a bot won 21 of 23. A snapshot of the upgrades taken when the run starts (`R.up`) brought that to about one in three, with only small changes to the enemies.
- **Count losses by objective, not just by deck.** Carrying a fuel cell took the dash away just as a pack arrived, and that one job killed 24% of the time against 2% for the others. It hid inside a healthy overall win rate until [winrate.mjs](../../game-191/dev/winrate.mjs) `JOBS=1` split it out. Then check whether the bot is part of it: ours went looting with the cell in its arms.
- **Look at every run that times out.** Three stalled bot runs in a balance sweep were two real bugs: crates at the end of a dash squeezed Dolly through an outer wall and out of the map, and a blasted secret wall stayed sealed for pathfinding. No resolver may move a body's centre into a wall; reject that push.
- **Put the thumbs in the camera.** On phones the camera slides until the hero stands in a rectangle measured from the real buttons and bars, instead of hoping a fixed offset clears them ([stage.js](../../game-191/js/view/stage.js) `inside`, checked by [thumbs.mjs](../../game-191/dev/thumbs.mjs)).
- **Draw between the steps, and test at 144 Hz.** A fixed 60 Hz simulation drawn as it is makes everything shudder on a faster screen, and headless Chromium is too slow to show it. [smooth.js](../../game-191/js/view/smooth.js) blends the last two steps for drawing and puts the places back; [wobble.mjs](../../game-191/dev/wobble.mjs) drives the page with its own clock to measure it. Scale a procedural walk's sway and bob by speed, or a crawl rocks like a run.
- **A procedural foot needs a signed distance.** "Lift when the foot is far from the hip" also fires for a foot that has just landed in front, and the walk turns into a shuffle. Measure along the direction of travel, lift only when the foot is behind, and let one foot go at a time. A camera at floor height for one screenshot strip shows it at once; the game's own view from above hid it.

### game-192 (Dead Still): a forecast that cannot lie, and doors that won every night

- **Draw the forecast by running the turn.** With no dice in the enemy's turn, `forecast(G)` is `endTurn(clone(G))` and its events are the dotted lines ([turn.js](../../game-192/js/sim/turn.js)). There is no second copy of the rules to drift. A test plays at random and compares every forecast with what then happened. Events from creatures the player cannot see are filtered out, or the line gives them away.
- **Test that every legal command has a button.** `legal(G)` lists what can be done and [menu.js](../../game-192/js/sim/menu.js) turns a room into rows of data. Random play checks that the union of all rooms' rows is the legal list. The bot can never use something the player cannot reach.
- **A careless bot that never loses means the game is a stall.** Shutting doors delayed everything past dawn, so no other system mattered, and only the careless bot showed it: the careful one was expected to win. Fix the cheap delay (a limit on held doors) and give delay a price (what is loose at dawn returns).
- **A bot that looks one step ahead misses pairs.** "Call it into the airlock" and "cycle the airlock" each look useless alone. List the pairs worth trying and score them as one move ([bot.js](../../game-192/js/sim/bot.js) `pairs`).
- **Test that doing nothing loses.** Night 1 could be survived by pressing End turn, because the walk was as long as the night.
- **Show actions on the thing they act on.** Picking a room lists everything that can be done to it from anywhere (a turret next door, a voice, the cat, a lift). There is no targeting mode, so touch, keys and gamepad need no extra steps.
- **Light a dollhouse in the shader.** Each room is one merged mesh with its own box and lamp as uniforms: a clamped point on a lamp strip, and corner darkness from the distance to the walls. No lights, no shadow maps, one draw call a room, and wet, frost, fire and alarm are four more numbers ([kit.js](../../game-192/js/view/kit.js)).
- **A head that looks at the camera must undo the body's turn.** Mirroring a body with `rotation.y = PI` also turns its face to the back wall. Add `-PI * turn` to the head, and look at every creature facing both ways.

### game-193 (Ink Against the Void): measure what a choice is worth

- **Price every layer in levels.** Save the game as the bot has it on first reaching each boss, change one thing, and play that fight many times ([ablate.mjs](../../game-193/dev/ablate.mjs)). It showed one level beating a whole journey of blessings, which no win rate had. The fix was slower growth per level and stronger choices.
- **Let a critic play before it scores.** A separate agent in the role of a strict designer, told to play the page with no cheats, look at screenshots, write its own bots and give numbers, found that a tutorial goal was impossible with the starting kit and that a foe could act without a tag. The author's tests had passed all along.
- **Test the promise, not the rule.** "Foes do what their tags say" became a test: collect the tags, end the turn, compare with what happened. Taunts and foes getting up had both broken it.
- **Two ways to win a fight need two prices.** Sparing creatures was better in every way until sparing needed a condition from each creature's story and killing gave an immediate edge. Compare a bot that always spares with one that never does.
- **Joints from a flat painting.** Cut the arm and head out with polygons, keep a disc of body under each pivot, and the hole never shows. Where a weapon crosses the body, have the image model repaint the same sheet without it: the pieces are the difference between the two pictures ([rig.py](../../game-193/dev/art/rig.py)).
- **Effects from the theatre's own means.** A paper tiger on a stick, needles on thread and a wave on a runner read better than particles, and one painted sheet makes six of them ([props.js](../../game-193/js/view/props.js)).
- **Teach by letting them do it once.** The first battle is a script of seven strokes. One card is enabled at a time, and anything else ends the lesson. A test plays the script on 30 seeds.
- **`overflow: hidden` still scrolls.** Focus or `scrollIntoView` moved the whole stage under the interface on phones. `overflow: clip` does not.
- **Test every blessing against its own sentence.** Play the same battle with and without each one and measure the number the text promises (`ONLY=marks` in [simtest.mjs](../../game-193/dev/simtest.mjs)). One of 41 did not do what it said.
- **Measure text and labels at real phone widths.** Screenshots at 390 px looked fine while the tutorial was cut off at 360. A test now puts every line in the box at seven sizes, and checks that no two labels overlap.
- **Where figures overlap, a finger means the nearest middle.** The topmost element is often the neighbour. And tap for real in the test: calling the handler passed while the puppets ignored touches.
- **Let something press at random, and reload.** A bot that plays by the rules gives up when it is stuck, which hides soft locks. A random player on the real buttons ([monkey.mjs](../../game-193/dev/monkey.mjs)) found a crash on its first run. It missed two rare locks that a reader found by asking of every choice: can it cost more than you have, and what if there is nothing left to offer?
- **A review looks where you point it.** Five reviews measured battles and scored a 9.0, and none opened the road map on a phone, where the last stop was covered. List every screen first, then test each one.

### Game 194: Mode-aware picking

[Kaiju Kitbash](../../game-194/kaiju-kitbash.html) reuses the same meshes in the workshop and arena. When walking up a raycast hit’s parent chain, stop at a part only in the workshop. In battle keep walking to the unit, or a click on its torso can return slot 1 instead of tile 4. Test by clicking the miniature itself, not just the tile.

### Game 195: Standalone browser tests

For a single-file game, test its file URL directly as well as the launcher redirect. Use Playwright's page clock to advance combat delays, and route through actual movement commands instead of assigning coordinates: this catches mismatched stair destinations and keys placed behind their own doors.

### Game 196: Recoverable transformations

[Borrowed Night](../../game-196/js/sim.js) leaves an echo when a beast falls. Consuming the only river form could strand a player who changes shape on the near bank. Keep the echo reusable but grant protection only once. Where two echoes overlap, prioritize the one needed at the next crossing. Test with movement and possession inputs, not a teleport to the far bank.

### Garden of Games 1.23: walk it before you add to it

- **A hub with spokes needs a rim.** Every path was a dead end and every landmark stood off the paths. One loop crossing all of them did more than any new set piece could.
- **Pin a new path to what it crosses, smooth it everywhere else.** The ring's heights are relaxed along its length with the crossings held fixed, so it follows the land without a step ([terrain.js](../../garden/js/terrain.js) `_ringHeights`).
- **Print the ground under a deck.** Three decks hung in the air because the cliff began before the planks did. A list of heights every half metre showed it at once.
- **Find z-fighting with geometry, not by eye.** Compare triangles that face the same way within 4 mm of one plane and measure the overlap. It lists places a still picture hides.
- **`THREE.Color` holds linear values.** Writing `color.r * 255` into a canvas darkens it: write sRGB bytes.

### Garden of Games 1.24: play every ride to its end

- **Ask for the next frame first.** With `requestAnimationFrame` as the last line of the loop, one error in any room froze the whole garden. Asked for first, with the frame in a `try`, it costs one frame ([main.js](../../garden/js/main.js) `loop`).
- **A swallowed failure in a test hides the worst bug.** A `.catch(() => {})` round the last wait of the train test hid the fact that nobody could get off.
- **Slow test frames jump gaps that players fall into.** At 2 fps a step is long enough to clear a 10 cm hole in a floor. Step the controller at 1/60 s when you test a walk.
- **Count time and not frames.** A counter that adds 1/60 a frame runs at a thirtieth of the speed on a slow machine.
- **Flood fill a generated place.** Furniture had sealed one room in six in Gearfall, and no screenshot showed it ([gearfall-ways.mjs](../../garden/dev/gearfall-ways.mjs)).
- **Warm the renderer before you count geometry.** Shapes are uploaded when first drawn, so whatever drifts into view looks like a leak.
- **A place needs something to do and a way to find it.** Most areas scored 6 for that one reason. A short list to complete, with a clue for each entry, fixed more than new scenery did.
