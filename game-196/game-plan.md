# Borrowed Night · 1.1.0

Pip and Pippa are the last free spirits. Recover one clan each day, then beat the Sun Lord. Each stage starts as a wisp. Fallen beasts leave reusable echoes: their shape can be reclaimed if another transformation leaves you stranded. Only the first possession of an echo grants protection.

- Move: WASD, arrows, or touch stick. Hold Space / Slash for a radial attack. Leave red circles before they resolve.
- E / Inhabit beside a glowing echo. A Pondling swims, a Duskbat flies over rifts, an Emberfox walks through lava. Follow the coins north, defeat the guards and touch the cage.
- Each night, buy stronger slashes and more health. Give Pippa a pink bloom for Moonburst (Q, five-second cooldown) and two more for a coin magnet.
- Escape or pause to save and quit. Automatic checkpoints at dawn, rescue and purchases. Death rolls back the day's haul.

## Development

Serve the repository root with `python -m http.server 8196 --bind 127.0.0.1`. Open /game-196/. Run `node game-196/dev/simtest.mjs` and `node game-196/dev/browsertest.mjs` (Playwright). BASE overrides the browser server origin.

[Simulation](js/sim.js) owns the rules. [View](js/view.js) batches scenery, animates characters and tracks object identity for pickups. [Main](js/main.js) handles controls, saves, audio and menus.

## Credits and changelog

At the midpoint of the Sun Lord fight, leave the marked blast and move within 3.6 units of the relocated boss to break his ward. The sim test checks that stationary attacks cannot finish the fight, that the blast damages an idle player, and that closing the gap allows the second phase to proceed.

1.1.0 — Duskbats lock a charge line, Emberfoxes shoot fireballs, and the Sun Lord enters eclipse at half health. Inhabit a Pondling for extra reach, a bat for fast attacks or a fox for extra damage. Moonburst clears incoming shots. Follow the bell and bloom arrows off the main trail; all three bells in a day grant a medal, six coins and a one-hit shield. The campaign test earns all six medals and the phone test now uses actual touch events for combat and swimming.

1.0.0 — Six days, three forms, four upgrades, six clan rescues, Sun Lord encounter, local and cloud saves. Three.js r165 (MIT, see [license](js/three.LICENSE)). Original procedural 3D models. fal FLUX Schnell: forest key art, moss texture, Pippa portrait and Lounge source. fal ElevenLabs Sound Effects v2: night woods, strike, coin and transformation.
