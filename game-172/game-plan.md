# Chrome Dragon Dice — game plan

An idle clicker about rolling dice. Every throw is real 3D physics; every pip pays gold. Poker hands, hot streaks and
"every die alike" multiply the roll. Gold buys more dice, new kinds of dice (d4 to d20), upgrades for each kind,
airbrushed finishes, and trays in fantastic places whose features change how the dice fall: pinball bumpers, wishing
wells, ember runes, singing crystals, portals and a black hole. Argent, a chrome dragon, dozes on top of it all; tap him
while he is awake for dragonfire. A Dragonling Thrower rolls for you, even while the game is closed, and in the end you
offer the whole hoard to the dragon for scales that make every later hoard richer.

The look is 1980s airbrush: custom-van murals and pinball backglasses, chrome with star glints, magenta and teal. The
paintings, music, effects and the dragon's voice were generated with ElevenLabs (`dev/art/README.md`,
`dev/audio/README.md`); the dice, the trays' 3D features and the sparks are made in code.

## The loop

1. **Roll.** Tap the tray to throw at that spot, or press ROLL (Space). The dice are thrown from the back of the tray,
   tumble, collide and settle; each die's top face (a d4's top corner) is read when it comes to rest. A die that lands
   cocked against a wall or another die gets a hop.
2. **Score.** Each die pays `(face + bumper pips) × kind's worth × Value × rune × portal stars × well`. The hand is read
   from the faces of the dice on the felt: Pair ×1.5, Two Pair ×2, Three ×3, Small Straight ×4, Full House ×5, Large
   Straight ×8, Four ×10, Dragon Spine (a run of 6+) ×14 and up, Five ×16, six or more alike ×24 and up. Card Sharp
   raises the bonus part. **Chrome Hoard**: three or more dice all alike pay ×5 per die on top. **Hot streak**: a roll
   above its average adds a step (Hot Hand upgrades the step and the cap); a cold roll resets it. Then the tray, its
   enchant, scales, trophies (+2% each), finishes (+3% each) and dragonfire (×3) multiply everything.
3. **Spend.** The shop is a side panel on wide screens and a bottom sheet on phones; the dice keep rolling while it is
   open, and the tray is re-framed into the space it leaves.
4. **Idle.** The Dragonling Thrower throws on a timer. While the game is closed (or the tab hidden for a minute or
   more) it earns half the recent rate, up to 8 hours, shown as a welcome back.
5. **Offer the hoard.** From 10^12 gold in one hoard, Argent takes everything (gold, dice, upgrades, trays) for scales:
   `(log10(gold) − 11)²`, so 1 at 10^12, 4 at 10^13, 9 at 10^14. Each scale adds 20% forever, and blessings at 1, 5,
   15, 40 and 100 scales start later hoards ahead.

## Content (js/sim/data.js)

- **Dice**: Hexa d6 (start), Fang d4 (Neon Pinball), Octo d8 (Wishing Well Grove), Dodeca d12 (Crystal Cavern), Icosa
  d20 (Starfall Void). Each kind: Value (+1× per level, 50 levels), Speed (settles faster, 10), Luck (a chance that a low
  roll nudges itself towards a better face, played out by the physics, 10), and the finish it wears. A tray holds 4 dice
  (Bigger Tray adds up to 6); a full tray trades in its humblest die for a better one.
- **Trays**: Velvet Hoard ×1; Neon Pinball ×2 (four pop bumpers that kick and add pips); Wishing Well Grove ×4 (two
  wells pull passing dice in: a die down a well pays its best face ×3, but leaves the hand); Ember Forge ×8 (two ember
  runes ×5 and an anvil bumper); Crystal Cavern ×16 (five singing crystals and two gem circles ×5); Starfall Void ×32
  (low gravity, two portals that star a die ×1.5 per warp, a black hole ×8); Chrome Dragon's Lair ×64 (everything, and
  the dragon's maw ×12). Each tray can be enchanted 10 times (+25% gold there, features 40% stronger a level).
- **Upgrades**: Dragonling Thrower, Bigger Tray, Quicksilver (dice tumble faster), Card Sharp (combos), Hot Hand
  (streaks).
- **Finishes**: Mirror Chrome, Candy Apple, Cobalt Flake, Toxic Glow, Sunset Fade, Ultraviolet, Dragon Pearl, Obsidian
  Flame, Hoard Gold, Holo Rainbow.
- **The dragon** wakes 45 s into a hoard and then every 70–150 s, for 12 s. A tap gives 30 s of dragonfire.
- **Trophies**: 29, from First Throw to Beyond Counting.

## Modules

| File | What it does |
|---|---|
| `js/config.js` | Version, save key, the fixed step, the tray size, physics, throw, roll, dragon and offline tuning. |
| `js/sim/dice.js` | The five Platonic solids built in code: vertices, faces (CCW, outward normals), values, inradius. The view meshes the same data. |
| `js/sim/physics.js` | Hand-written rigid bodies: per-corner contacts against the felt, walls, ceiling and bumpers; die on die by corners inside the other hull plus an inner-ball contact; sequential impulses with friction; sleeping; wells, portals, perched dice sliding off. |
| `js/sim/score.js` | The poker-hand evaluator. |
| `js/sim/data.js` | Dice, finishes, trays and their features, upgrades, combos, offerings, blessings, trophies, cost formulas. |
| `js/sim/game.js` | The game: `newGame`, `step(G, inp, dt)` (inp = `{ a, aim }`), `act(G, cmd)` for every purchase and choice, `costOf`, scoring, the dragon, `offline`, `serialize`/`deserialize`. Pure. |
| `js/sim/bot.js` | The auto-player for tests, balance and `autoplay`: throws, aims at the best feature, taps the dragon, buys by value for money. |
| `js/view/view.js` | three.js: the painted floor with wells cut in it, the chrome rim, bumpers, wells, runes, portals, dice with painted face atlases per finish, a reflection map per tray, sparks, floating numbers, camera framing (portrait looks from the side), taps to tray spots. |
| `js/ui.js` | HUD, roll banner, the dragon, the shop's five tabs, screens, toasts, subtitles. |
| `js/audio.js` | ElevenLabs music, effects and voice with a synth fallback. |
| `js/main.js`, `js/input.js`, `js/save.js`, `js/fmt.js` | Boot and the fixed-step loop; keys, pad and the throw latch; guarded storage with the save time; number formatting. |

## Balance

Tuned with the perfect bot (`SLOW=1 ONLY=balance node game-172/dev/simtest.mjs`): Neon Pinball at about 2 minutes,
the Grove at 7, the Forge at 20, the Cavern at 65 and the first offering at about 110; later offerings come about an
hour apart. The Void (10^15) and the Lair (10^19) are goals for later hoards. A casual player (the 0.4 bot) is in the
Pinball tray or still on velvet after 8 minutes. Two fixes from that work: dice down a well used to count in the hand
(all of them read their top face, so a well tray paid a guaranteed "all alike" jackpot), and Value upgrades were cheap
enough that everything was bought in four minutes, followed by a 40-minute wall.

## Testing

See `dev/README.md`: `simtest.mjs` (purity, dice, physics, rules, determinism, bot, balance), `browsertest.mjs`
(desktop, two touch-only phones, blocked storage, audio decoding), `play.mjs` and `preview.mjs` for screenshots.

## Open

- Only run under SwiftShader in headless Chromium; not yet played on a real phone or GPU.
- Balance comes from the bot; a human's first hour may feel different, and the Void and Lair need long play.

## Changelog

- **1.0.0** (2026-12-12): first release.
