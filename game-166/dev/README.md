# Lanterns of the Deepwood — dev harnesses

Plain Node scripts, no build step, no test framework. Run from the repo root.

| Command | What it does |
|---|---|
| `node game-166/dev/simtest.mjs` | Headless, in Node. **purity**: `js/sim/`, `js/rng.js` and `js/config.js` never touch the DOM, a canvas, storage, `Math.random` or the clock. **rules**: the start, walking and walls, the three-hit combo and its aim assist, the dash's i-frames, the charged leap and falling into a chasm, each spell, telegraphs that hit only where they warned, vision cones and sneak attacks, death halving what you carry, loot rolls and affixes, click-to-move paths (tile to tile over floor, only over explored tiles) and aimed swings, spells and dashes, the stairs and waystones asking before they leave, drinking a chosen belt slot, and every village action (stalls, blessings, potions and giving them back, beacons, skills, gear). **quests**: the chain's data, the opening talk's flag, an event quest (First Light) and a counted one (eight kills), no hand-in in the dungeon or to the wrong villager, state quests and a chain of them finishing at once, the last beacon finishing the last quest, then sixty endless bounties in a row (all six kinds, all three givers, rewards never shrinking, the same numbers after a reload, Starlight counted by the shard), and an old save placed on the right quest without rewards (a finished 1.4 save gets its first bounty). **mistdeep**: no omens or champions above depth 4; one omen at 4 and three at 10; a floor at depth 60 still builds; Swarming floors hold more foes; Stoneskin, Mighty and Vampiric champions; a champion's Starlight, gear and count; Thick Mist, Starlit, Ironbark and Glittering; the Starwell asleep until the ending, then 60 ranks of one constellation with rising costs; a Mistdeep guardian's Starlight. **checkpoints**: floors 5, 10, 15 are checkpoints; a new game starts only at the top; a shut chest keeps a floor uncleared; clearing everything clears it once and makes the floor below a start; only checkpoints count; an uncleared checkpoint's stairs still lead down; saves keep it. **guardian**: a sleeping guardian can't be hurt, waking it works as before, a floor whose guardian is gone opens its stairs, a drop names its item. **determinism**: same seed and inputs → same game; a save mid-floor round-trips and plays on identically; an unknown save version is refused. **generation**: `SEEDS` seeds × six floors are connected, reachable and keep their homestone, stairs and boss arena; on `SEEDS` × five checkpoint floors every foe, post and chest is in reach. **bot**: whole campaigns at skills 1, 0.6 and 0 with per-step invariants, a balance table and asserted bands (the perfect bot finishes in 20–60 minutes with ≤ 3 deaths, the middling one finishes, the clumsy one has not by 25 minutes, no boss falls in under 12 s, and a finished campaign handed in every quest; the bot follows the quests it is given), then 30 minutes past the ending with the skilled bot (bounties, a deeper Mistdeep, champions and Starwell ranks). `ONLY=purity,rules,quests,mistdeep,checkpoints,determinism,generation,bot`, `SEEDS=n` (default 30), `VERBOSE=1`. |
| `node game-166/dev/browsertest.mjs` | Real Chromium. **desktop**: title and back link, New Game into Oakhaven and the opening talk (Enter steps through it), the first quest on the quest card, a villager's sheet opens and Escape closes it, Into the Deepwood, real keys walk (Wick faces the way he walks, the walk cycle steps through its frames, and he has eight facings), swing (Space), dash (Shift) and cast (E), real mouse clicks walk, light a post, open a chest, fight a foe and cast (right-click), foes are drawn mid-stride as they move, a waystone asks before leaving (Stay keeps you, F asks again, Go home leaves), low health says how to drink and a click on a HUD potion drinks it, pause freezes the sim, How to Play and Settings opened from Pause draw on top of it, Save & Quit → New Game asks before writing over the save → Continue restores the floor, Wick is drawn in his action poses, falling in battle shows the result sheet and brings you home, the belt in the top bar opens Fennick and Give back takes a potion off it, I opens the satchel and its Potions tab, a finished quest marks the card and its giver, the card opens the giver and Enter on Hand in pays the reward, and after the story Pip offers a bounty, the Oak Shrine shows the Starwell and Gaze buys a constellation rank, and Mistdeep 5 shows its omens and has champions, then floor 10 counts what is left to clear, clearing it marks it, and Into the Deepwood offers floor 11 and starts there. **phones** (touch only, real CDP touches) at 390×844 and 844×390: Next and Skip in the opening talk, taps through the menus and Oakhaven, a sheet opened by a tap stays open after the finger lifts, the touch deck appears in the Deepwood, the stick walks, the buttons swing, dash and cast, every control ≥ 44 px and on screen, no sideways scroll, the canvas matches the visible viewport. Also: every skill fits the sheet, a tap on the ground walks Wick there (on the picture and on the stick's half), and in a guardian fight no bar, button or message overlaps another. **nostorage**: boots and plays with `localStorage` throwing. Fails on any console error, page error or failed request. `ONLY=desktop,phones,nostorage`. Screenshots in `dev/shots/`. |
| `node game-166/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game with `?debug=1`, runs a snippet (`return` prints a value), screenshots to `dev/shots/name.png`. `DSF=2` sets a device pixel ratio (to check the sprites on a 2× screen). |

The browser scripts need `playwright` and a static server on port 8166:

```bash
python3 -m http.server 8166          # repo root
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
ln -s ../../dev/node_modules game-166/dev/node_modules

## Debug hooks (`?debug=1`)

`window.__ld` has `G` (the live game), `mode`, `seen` (a count of every sim event drained), `view`, `ui`, `audio`,
`input`, `act(a)` (a village action), `start(seed)`, `setOut(depth)` (leave Oakhaven for a depth),
`autoplay(on, skill)` (the bot plays in real time), `ff(seconds, skill)` (the bot plays ahead synchronously,
village included; one bot is kept across calls), `save()` and `hasSave()`. `&fast=N` runs N× the simulation a
frame. `view.heroFrame` is the frame Wick was last drawn with (`hero_<dir>_<step>`, `<` when mirrored) and
`view.foeFrames` the foe frames drawn lately.

For example, the boss of the first depth:

```bash
node game-166/dev/play.mjs boss "__ld.start(5); __ld.setOut(1); let k = 0; while (k++ < 300 && !(__ld.G.run && __ld.G.run.foes.some((f) => f.boss))) __ld.ff(1); return __ld.G.run.floor" 1400
```

## Assets

The art, music, effects and voices were made with ElevenLabs; how, and how to remake them, is in
[art/README.md](art/README.md) and [audio/README.md](audio/README.md).

