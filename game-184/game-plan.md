# Aether Tamer: Rune & Relic

- **Genre:** Match-3 / idle monster RPG
- **Engine:** Vanilla JavaScript, DOM with painted WebP art (SVG fallbacks), Web Animations API for board motion, Canvas 2D for particles
- **Status:** v1.2.0

Your active monster automatically fights its way through wild encounters. Swap two neighboring runes to make a row or column of three or more; cascades increase the power of later matches, and a cascade of five or more pays a gold bonus. Four in a line forges a Surge rune that clears its own row or column when it is matched; five in a line, or an L or T of one rune, forges a Nova that clears the 3 × 3 around it. A special caught in another's blast goes off too, and every rune a blast sweeps up scores as if matched. Fire, water, nature and arcane runes deal damage and charge skills. Gold runes grant coins and skulls deal physical damage. The free Shuffle makes a fresh playable board. Auto-Match uses the same legal-swap search as board generation.

Every fifth encounter is a boss; defeating one replenishes a Tame Orb. Weaker monsters are easier to tame, and taming a duplicate yields essence. Spend essence to level up the six monsters in the Sanctuary. A monster can evolve once it reaches level five. Spend gold on attack, health, auto-attack speed, and rune power in Upgrades.

Drag a rune onto a neighbor (it follows the pointer up to 0.4 of a cell and swaps past that), click or tap two neighboring runes, or Tab to the board and use arrows and Enter/Space. After seven idle seconds two runes that would match wiggle as a hint. Combat ticks while the page is visible; no work is simulated while away. Saves preserve roster, stage, resources, upgrades and preferences; the current encounter and puzzle board are regenerated on reload. Reset asks for confirmation. The shared Cloud Save dialog can back up and restore local progress.

## Code and tests

- [js/main.js](js/main.js): combat and cascade timing, UI, input, and shared integrations. The board is 49 buttons rebuilt from the sim after every change; glides, bumps, pops, falls, beams and the combo meter are Web Animations played on the rune images afterwards, so a skipped animation (reduced motion) never leaves the DOM out of step. The grid's `aria-busy` is true while a move plays.
- [js/sim/](js/sim/): board generation, search, collapse (which reports how far each rune fell), special-rune planning and blast chains, and pure stat calculations.
- [js/view/art.js](js/view/art.js) and [js/audio.js](js/audio.js): the painted sprites, runes and arena, the music and effects, and the supplied procedural SVGs and synth that stand in if a file fails to load. [dev/assets/](dev/assets/README.md) has every prompt and the export script.
- [js/save.js](js/save.js): versioned progress, including the original unversioned save format.
- [dev/simtest.mjs](dev/simtest.mjs): seeded playable boards, swaps and cascades, fall distances, and special runes (which shape makes which, chains, keeping new specials, falling with their rune).
- [dev/browsertest.mjs](dev/browsertest.mjs): desktop keyboard play and reload, touch layouts, and blocked storage.

## Changelog

- v1.2.0 (2026-12-21): board juice from the other match-3 engines: drag to slide, animated swaps, bounce-backs, clears and falls, a cascade meter and a cascade gold bonus, Surge and Nova special runes with chain blasts, orbs, sparks and rings, an idle hint.
- v1.1.0 (2026-12-21): art and sound generated with ElevenLabs: 12 painted monsters (base and evolved; Elder bosses use the evolved form), 6 painted runes, a painted arena, battle and boss music loops that crossfade, and 17 effects in place of the synth beeps.
- v1.0.0 (2026-12-20): imported the supplied game, preserved its combat and progression, and added keyboard board navigation, collection registration, and shared save/install support.
