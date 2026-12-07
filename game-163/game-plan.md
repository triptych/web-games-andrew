# PAGEFORGE — game plan

**Pitch.** You find a wizard's tome at a yard sale and fall into it. Mira, a young wizard, has been trapped in its pages since an experiment went wrong. Each of ten pages asks for an element; you build a machine that makes it. Finished pages turn into new parts, and the last page frees her.

**Core loop.** Place parts on a grid, press Run, watch elements flow tick by tick, fix what jams. Stars come from ticks (speed) and ink (the cost of the parts used).

## Rules (js/sim)

- Elements ember, tide, gale, stone blend in a **crucible** (two different, from any side but the spout, 2 ticks) into steam, mud, lava, dust, spark, mist; those blend again into cloud, clay, storm. A **condenser** presses two of one element into its pure essence (`steam+`, `dust+`), and `steam+` with `dust+` makes **aether**.
- **Belt** moves an element a cell a tick. **Fork** deals left, right, left. **Sieve** passes its element straight and shunts the rest right. **Bridge** lets an element hop it in a straight line. **Prism** splits a blend: first ingredient left, second right.
- Each tick: movers are gathered, invalid moves dropped to a fixed point, then one mover per target wins (straight from behind first); sources emit; machines work.
- A run **jams** after 6 ticks with nothing happening, **times out** at 400 ticks, and **wins** when every altar has its count.
- Pages unlock in order; finishing one unlocks a part (fork, sieve, bridge, condenser, prism). Stars: 1 for finishing, +1 at par ticks, +1 at par ink.

## Modules

| File | Job |
|---|---|
| `js/sim/data.js` | elements, recipes, parts, the ten pages with reference solutions, story text |
| `js/sim/game.js` | `newGame`, `act` (open/place/rotate/erase/clear/run/stop/speed), `step`, `tickOnce`, `serialize`/`deserialize` |
| `js/sim/bot.js` | builds and runs reference solutions |
| `js/view/view.js` | three.js board, Meshy GLB parts, procedural arrows and orbs, camera fit to the free area |
| `js/ui.js`, `js/main.js` | DOM screens, palette, pointer/keyboard routing, mode machine, debug hooks |
| `js/audio.js` | ElevenLabs music and effects with a synth fallback |
| `js/save.js`, `js/input.js` | guarded storage; ordered key queue |

## Testing

`dev/simtest.mjs` (Node) and `dev/browsertest.mjs` (Chromium, desktop + two phones + blocked storage); see `dev/README.md`.

## Ideas for later

Undo, a sandbox page with unlimited sources, par ghosts, player-shared layouts, a second book.
