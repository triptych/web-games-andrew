# Aether Tamer: Rune & Relic

- **Genre:** Match-3 / idle monster RPG
- **Engine:** Vanilla JavaScript, DOM and SVG, with Canvas 2D for particles
- **Status:** v1.0.0

Your active monster automatically fights its way through wild encounters. Swap two neighboring runes to make a row or column of three or more; cascades increase the power of later matches. Fire, water, nature and arcane runes deal damage and charge skills. Gold runes grant coins and skulls deal physical damage. The free Shuffle makes a fresh playable board. Auto-Match uses the same legal-swap search as board generation.

Every fifth encounter is a boss; defeating one replenishes a Tame Orb. Weaker monsters are easier to tame, and taming a duplicate yields essence. Spend essence to level up the six monsters in the Sanctuary. A monster can evolve once it reaches level five. Spend gold on attack, health, auto-attack speed, and rune power in Upgrades.

Click or tap two neighboring runes, or Tab to the board and use arrows and Enter/Space. Combat ticks while the page is visible; no work is simulated while away. Saves preserve roster, stage, resources, upgrades and preferences; the current encounter and puzzle board are regenerated on reload. Reset asks for confirmation. The shared Cloud Save dialog can back up and restore local progress.

## Code and tests

- [js/main.js](js/main.js): combat and cascade timing, UI, input, and shared integrations.
- [js/sim/](js/sim/): board generation, search, collapse, and pure stat calculations.
- [js/view/art.js](js/view/art.js) and [js/audio.js](js/audio.js): the supplied procedural SVG sprites and synth effects.
- [js/save.js](js/save.js): versioned progress, including the original unversioned save format.
- [dev/simtest.mjs](dev/simtest.mjs): seeded playable boards, swaps and cascades.
- [dev/browsertest.mjs](dev/browsertest.mjs): desktop keyboard play and reload, touch layouts, and blocked storage.

## Changelog

- v1.0.0 (2026-12-20): imported the supplied game, preserved its combat and progression, and added keyboard board navigation, collection registration, and shared save/install support.
