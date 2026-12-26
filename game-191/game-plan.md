# Bulkhead

A roguelike in a space station. You drive Dolly, a loader mech, down through Carrow Station: twelve decks, four sectors, forty-one survivors at the top and something very old at the bottom.

## The loop

- **A deck** is generated: rooms and halls joined by doors, one job to do (generators, archive drives, hive hearts, cold lockers, fuel cells to carry, a lift to hold, alphas to hunt, or a boss on every third deck; `jobFor` deals them like cards so a run sees nearly all of them), then the lift. Keycards open zones of the deck; side rooms hold guns, chests, a med station, a parts fabricator, traps with bait in them.
- **After each deck** you pick one of three Field Mods and choose: **down** (scrip and salvage grow 15% for every deck in a row) or **up** to Topside (sell, buy, repair, upgrade; the streak starts again).
- **Topside**: Oda's store (ammo, rockets, battery, warheads, guns, items), Mr. Quill buys salvage (and wants one thing at double price), Rivet's bench (this run's gun and rocket parts, and the permanent upgrades), Dr. Varga's jobs, a records board.
- **Losing Dolly** ends the run. Xenite cores, permanent upgrades, jobs, achievements, the codex and the logs stay.
- **Builds**: thirty-two Field Mods with tags. Offers lean toward the tags already aboard, some mods need a partner, and ten must be drawn first. Each gun has two refits for one slot, and a gun with every part in can be overbored without end.
- **What cores buy**: sixteen permanent upgrades (they go into the *next* Dolly once a run has started), two guns and eight mods as blueprints, and three more chassis (Dozer, Courier, Welder) that change how a run starts.
- **Alert levels**: a win opens Alert 1, and winning at the highest one opens the next, up to ten. Each adds a rule to all the ones before it, 12% more damage and 6.5% more health to everything, and pays cores the first time.
- **Below deck 12** the hatch opens on endless decks.

## Systems

| System | Where |
|---|---|
| Decks, and the proof that each can be finished | `js/sim/gen.js` (`makeDeck`, `solve`) |
| Guns, rockets, explosions, damage | `js/sim/combat.js`, `data/weapons.js` |
| Xenos and bosses | `js/sim/foes.js`, `bosses.js`, `data/enemies.js` |
| Doors, keys, objects, drops | `js/sim/world.js` |
| Shops, jobs, perks, moving between decks | `js/sim/shop.js`, `data/*` |
| Commands and the step | `js/sim/game.js` (`act`, `step`, `serialize`) |
| The bot | `js/sim/bot.js` |
| Picture | `js/view/`: `stage` renderer and lights, `level`, `mech`, `aliens`, `fx`, `view` |
| Page | `js/ui/`: `hud`, `map`, `screens`; `js/main.js` input and loop; `js/audio.js` |

The simulation is pure and seeded. The view, sound and page read `G` and answer `G.events`; every change goes through `act(G, cmd)` or `step(G, input, dt)`.

## No dead ends, by construction and by proof

Every generated deck is walked as a player would: flood from the lift, take the keys in reach, open what they open, repeat, treating fixtures as solid. A deck where any room, key, job or the exit is out of reach is thrown away and rolled again. The guns fire weak slugs when the ammo runs out, so an empty drum never ends a run by itself. `dev/simtest.mjs` repeats the proof with its own code on 360 decks, and the bot plays real ones to the lift.

## Balance

Measured with `dev/winrate.mjs`; a middling bot (skill 0.6) should win 15 to 35% of first runs, and the deaths should be spread over the decks. Bosses close up at set points (`gates`, `shell` in `data/enemies.js`), so no build can end a late one in a breath.

## Testing

See [dev/README.md](dev/README.md).

## Changelog

- **1.0.2**: Dolly strides: wide-set feet and steps two to three times as long, in place of a shuffle.
- **1.0.1**: Dolly no longer rocks when she walks slowly, motion is smooth on screens faster than 60 Hz, and her legs stop when a wall stops her.
- **1.0.0**: first release.
