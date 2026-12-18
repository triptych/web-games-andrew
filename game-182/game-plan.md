# DOTWAVE · 1.1.0

A white emitter starts the night shift. Each cell takes 125 ms to cross. The edges and collectors bank pixels; spending PX does not remove colors from inventory. RUN runs the line. PLACE freezes it, including in-flight packets, while the player builds, moves, rotates or sells DOTs. Click or tap, or use arrows and Enter, Space to toggle and R to rotate. A selected shop item costs nothing until placed.

## Building a first line

Place a red dye one cell right of the starter. Aim a mixer two more cells right. Put a second white emitter three cells above the mixer, then a blue dye below that emitter. Rotate both new vertical inputs down. RUN produces purple to the right. Equal-length input lines arrive together. The mixer holds one unmatched input, paying out the previous one if the next cannot fuse.

- Red + blue = purple, red + green = gold, blue + green = cyan. Any two different secondary colors produce spectrum.
- Color values are 1, 2, 6 and 24 times signal strength. Five discoveries double the factory, eight quadruple it.
- The splitter copies sideways, the duplicator also continues forward, and the prism makes three primary colors. Each signal can branch four times. Feedback is banked on a repeat processor. Capacitors take the third input's color.
- Every 50 deliveries enable 3× overdrive. Research speeds up sources, raises value and fusion yields, and extends boosts and idle time.
- Ship seven repeating orders for rising rewards and additive 10% bonuses. Reboot earns floor(sqrt(run income / 1 million)) cores, each worth another base factory. Only cores carry over.
- Local save: dotwave.v1. Opening a save resumes RUN. Offline simulation plays 50 seconds, samples another minute, then estimates the remainder up to the night shift limit. No network required for game assets.

## Development

Serve the repository root on port 8000. Run `node game-182/dev/simtest.mjs` for the economy, `node game-182/dev/browsertest.mjs` for mouse/touch and persistence, and `node game-182/dev/preview.mjs` for the launcher image. The latter two use Playwright. [Three.js](js/three.LICENSE) r165 renders instanced additive particles behind the canvas controls, with a 2D fallback.

[Music and sound effects](dev/audio/README.md): ElevenLabs. Two synthwave loops (the line and overdrive, muffled in PLACE) and 16 effects, with deliveries pitched by color. ♫ cycles music and effects, effects only, off.

[Skyline](art/horizon.png): OpenAI ImageGen, not fal. [Optional fal generator](dev/fal.mjs) uses FAL_KEY and replaces the skyline with one billed generation. [Pixel art generator](dev/art.mjs) exports Bit and the app icons.

## Changelog

1.1.0 — ElevenLabs music and sound effects replace the single synth tone. Sound now starts on by default after the first tap.

1.0.0 — Initial release with 15 modules, 8 colors, 5 research tracks, orders, discovery bonuses, offline income, reboot and Bit's Pocket Garden integration.
