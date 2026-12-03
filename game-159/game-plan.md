# NEON MEGAPEDE '84 — game plan

A three.js rework of [game-008 Centipede Tower Defense](../game-008/) as an 80s arcade cabinet: portrait playfield, a ship that
auto-fires, a line of six tower pads, a centipede that splits when it is shot, pests, a boss every fifth wave, a combo
multiplier, a perk draft between waves, an attract loop (title, demo, teaser panels, high scores) and a three-letter
initials table. No framework: plain ES modules, three.js r165 from a CDN import map.

Engine: **sim/view layout** (see the scaffold-game skill, section 2S), `RENDERER = three`. Layer rules: `js/sim/` is pure
(no DOM, renderer, storage, clock or `Math.random`); the view reads `G` and drains `G.events`; one fixed step of 1/120 s.

## What changed from game-008

| game-008 (Kaplay) | NEON MEGAPEDE '84 |
|---|---|
| Kaplay, 2D sprites | three.js, glTF models from Meshy, bloom + CRT post |
| 6 towers on a grid, click to place | 10 fixed pads on the tower line, 6 tower kinds, 3 marks each; a walking centipede wrecks the tower it crosses |
| the player's ship is a cursor | a ship you fly in the player zone, auto-firing; the action button is a smart bomb |
| waves of a fixed list | endless: HP, speed and head count scale; a boss (Mega-Pede) every 5th wave |
| none | combo multiplier, power-ups, perk draft, shop, extra ships at 12,000 and every 40,000 |
| no menu | coin-up title, attract loop with a bot-played demo, teaser panels, 3-letter high scores, settings, pause, save/continue |

## The rules

- **Field**: 20 × 24 cells. Rows 0–17 the mushroom field; 18–19 the tower line (towers stand on row 19, odd columns); 20–23 the
  player zone. Mushrooms take 4 shots; a mushroom can never sit on the tower line.
- **Centipede**: a chain of segments stepped one cell at a time. The head walks sideways until a wall or a mushroom, then drops a
  row and turns round. In the player zone it bounces between the bottom and row 20. Shooting a segment removes it, leaves a
  mushroom and splits the chain: the tail's next segment becomes a new head. A head that bumps a **poisoned** mushroom dives
  straight down to the bottom. Touching any segment costs a life.
- **Pests**: fleas fall and plant mushrooms; spiders zig-zag through the player zone eating mushrooms (worth 300/600/900 by
  distance); scorpions cross the field poisoning mushrooms (1000). The boss spits shots that track your column.
- **Ship**: fires by itself (6 shots/s, range 13 cells: the top of the field is the towers' job). Smart bombs clear pests and
  hurt every segment. Power-ups drop from kills: rapid fire, spread shot, shield, bomb, gold.
- **Towers**: Blaster (cheap single shots), Rail (piercing line), Scatter (three targets), Cryo (slows a whole chain), Arc
  (chain lightning), Mortar (delayed blast radius). Each upgrades twice. They shoot the target nearest the bottom of the screen.
  A centipede that steps on a tower wrecks it; repair costs half.
- **Score**: head 100, body 10, mushroom 1, flea 200, spider 300–900, scorpion 1000, boss 5000, ×combo (up to ×8), wave bonus,
  5 per mended mushroom. Gold from kills buys towers, upgrades and, once those are done, bombs, shields and ships.
- **Perks** (draft one of three after every wave): Overclock, Quick Draw, Bounty Hunter, Bomb Bay, Aegis, Spare Ship, Scopes,
  Hot Streak, Fire Sale.

## Modules

```
js/config.js            constants (field, ship, scoring, shop)
js/rng.js               seeded mulberry32
js/sim/game.js          newGame, step, serialize/deserialize — the whole game
js/sim/data/            towers, perks, waves
js/sim/bot.js           an auto-player: balance tests + the attract-mode demo
js/save.js              guarded localStorage: settings, run save, high scores
js/input.js             keyboard + gamepad + touch stick → { x, y, a } and a FIFO of presses
js/audio.js             ElevenLabs music/sfx/voice + a Web Audio synth fallback for every sound
js/view/stage.js        renderer, camera fit, bloom + CRT post chain
js/view/models.js       Meshy glTF models fitted to the cell grid, with primitive stand-ins
js/view/arena.js        the playfield diorama; answers G.events
js/view/fx.js           particles, beams, rings, mortar shells (all pooled)
js/ui/ui.js             HUD, build dock, perk draft, attract panes, initials, overlays
js/main.js              boot, mode machine, fixed-step loop, input routing, ?debug hooks
```

## Generated media

fal (nano-banana-2) painted the title, backdrop, three teaser panels and the avatar; ElevenLabs made four music loops, nineteen
effects and the announcer; Meshy made thirteen glTF models. Every sound has a synth fallback and every model a primitive
stand-in, so a failed download never blocks play. Prompts and rebuild steps: `dev/art/README.md`, `dev/audio/README.md`,
`dev/meshy/README.md`.

## Testing

`node game-159/dev/simtest.mjs` (purity, data, rules, determinism, bot games, invariants) and
`node game-159/dev/browsertest.mjs` (desktop flow, two touch phones, blocked storage). See `dev/README.md`.

## Balance

Tuned only with the bot (`dev/simtest.mjs` prints the table): at three lives the bot dies between waves 26 and 37. A person
will die far sooner; every number is in `js/sim/data/waves.js`, `towers.js` and `config.js`. Not tuned by human playtest.

## Changelog

- 1.0.0 — first release.
