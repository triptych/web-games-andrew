# Strikebreak: game plan

## Concept
Bowling meets Breakout: at the end of the lane stands a brick wall instead of pins. Five balls a wall, real falling bricks. Rebuilt on the repo's sim/view layout from a one-file prototype, whose core it keeps: aim, hook, power, four balls, five shots, combos.

## Core loop
Aim at a brick → pick a ball and a hook → hold to charge, let go near the top → watch it come down → clear the wall in as few balls as possible → next wall.

## Mechanics
- **Aim** is a spot on the wall. `lane.js` finds the angle that gets there with the chosen hook. The dotted line and the thrown ball use the same integrator, so the line never lies. It turns red at a pillar or gate.
- **Power** swings while you hold (0.2 to 1, 0.9 s each way). More speed breaks more (a brick costs a ball a fixed amount of speed, and a fast one shoves the neighbours further). A slow ball hooks more. From 0.88 it is a *pure* throw with a quarter more shove. A tap shorter than 160 ms leaves the meter swinging until the next tap.
- **Bricks** break when the ball hits them, or 0.4 s after they leave their place (0.55 down, 1.15 aside, or tipped over). Steel takes two hits, dynamite clears 2.5 units around it and sets off other dynamite, planks span gaps, pins are worth 300.
- **Balls**: House (always), Crusher (two hits' worth, hardly slows), Blast (2.6 units on its first brick), Splitter (three on its first brick). Specials are handed out per wall.
- **Score**: points × combo (one step every three bricks, up to 5). 1,000 for each ball left, 3,000 for a strike, 1,500 for a spare. Stars: at par, one over, any clear.
- **Endless**: seeded mirrored walls, a random special for each clear, four balls a wall from the thirteenth.
- A wall opens when the one before is down, or has beaten you three times.

## Content
| Alley | Twist |
|---|---|
| Neon Lanes | the basics, then steel and the special balls |
| Wrecking Yard | dynamite and planks |
| Frostpin Lake | hooks bend 1.7×, bricks slide |
| Temple of Ten | pillars in the lane |
| Lunar Bowl | low gravity, moving gates |

Foreman Pip, a former bowling pin, gives the tips.

## Controls
Touch or mouse: touch the wall to aim, slider for hook, hold the button to bowl. Keyboard: ← → aim, A D hook, 1–4 ball, Space bowls, R restarts, Esc pauses. Gamepad: stick, shoulders, X, A, Start.

## Look and sound
Paintings by fal ([dev/art/README.md](dev/art/README.md)) on simple three.js shapes. Sound is all Web Audio ([js/audio.js](js/audio.js)).

## Module overview
- `js/config.js` tuning · `js/rng.js` seeded randomness from `lib/core`
- `js/sim/walls.js` the walls as text, the alleys, the endless generator · `lane.js` the roll and the aim · `game.js` rules, rigid bodies, saves · `bot.js` auto-player
- `js/vendor/cannon-es.js` the rigid-body library (MIT), copied in so the game needs no second CDN and the tests run in Node
- `js/view/view.js` scene and camera · `models.js` geometry · `fx.js` pieces, dust, blasts
- `js/ui.js` screens and HUD · `js/input.js` keyboard and gamepad · `js/audio.js` · `js/save.js` · `js/main.js` the loop

The rigid-body world is built afresh from the saved brick positions for every throw, so a loaded game plays on identically. It only runs while a ball is in the bricks.

## Testing
See [dev/README.md](dev/README.md).

## Open questions / next steps
- Balance was tuned by a bot and a random search. It needs people.
- It has only run under SwiftShader: frame rate on a real phone is unknown.
- A daily wall with one shared seed; recorded crashes and voices for Pip.

## Changelog
### v1.1.0 (2026-12-31)
- A trailer ([js/trailer.js](js/trailer.js), [how it was made](dev/trailer/README.md)), offered on the first visit, then from the title or, if you set it, at every start.
### v1.0.0 (2026-12-31)
- First listed release: the prototype (0.1.0) rebuilt on the sim/view layout.
