# Mossbell Cottage · game-178

A quiet, playable diorama. Mira is a woodland witch with a home, a garden, a cat and her own plans for the day. She starts picking apples; no title gate or fail state. Select an activity, tap Mira or **Help** to contribute three seconds, or leave **Auto routine** on. Touch Maple to cuddle her. The door, vegetable patch, well, bed, counter and hearth are shortcuts. The clock opens the guide; Mira’s portrait explains her needs. P or Escape pauses. Space helps when no control is focused.

## The rhythm of the clearing

- Eight real minutes from 8 AM to the next 8 AM. A seeded roll brings rain, which yields an extra carrot. At night the windows stay lit and the automatic routine alternates sleep and books.
- Activity progress stays with that activity when switching. Check costs on selection and pay only at completion. The pantry fuels meals, and the needs guide Mira’s decisions, never ending the game.
- **Games** in the Activities panel opens Pantry Match (swap neighboring items to clear 30 and earn a carrot and a berry) and Maple's Memory (flip cards to find eight pairs and earn 3 starlight). Both use the cottage's item art and have no time limit. Rewards are saved when you finish a round. Use taps or the arrow keys and Enter/Space on the boards; reduced-motion mode skips tile and card animations.
- One wish a day pays eight extra starlight. Spend it in the journal on six improvements which change the rules and hang little stars on the cottage. Each of twelve activities unlocks a handwritten memory on first completion.
- Saves run on input, periodically and when the tab hides. Up to eight hours of offline play use the same quarter-second steps. A deliberate pause persists. Blocked storage permits play without persistence.
- Two environments, hand-positioned sprite poses, walking frames, lanterns, rain, steam, dust, butterflies and fireflies. Reduced motion stops ambient animation. Optional Web Audio bells and bird calls. Illustrations and sprite sheets generated for this game using OpenAI ImageGen; no runtime generation or remote assets.

## File inventory

- [walk.js](js/view/walk.js) and [walk.webp](art/walk.webp) — articulated walk cycle and its body, sleeve and boot layers.

- [index.html](index.html), [style.css](style.css), [manifest.webmanifest](manifest.webmanifest) — responsive HUD and installable page.
- [main.js](js/main.js), [config.js](js/config.js), [rng.js](js/rng.js), [save.js](js/save.js) — boot, activity data, seed and persistence.
- [game.js](js/sim/game.js), [bot.js](js/sim/bot.js) — pure simulation and autonomous choices.
- [view.js](js/view/view.js), [input.js](js/input.js), [ui.js](js/ui.js), [audio.js](js/audio.js) — Canvas 2D world, controls, DOM panels and sound.
- [puzzles.js](js/puzzles.js) — Pantry Match and Maple's Memory.
- [forest.webp](art/forest.webp), [room.webp](art/room.webp), [mira.webp](art/mira.webp), [items.webp](art/items.webp) — scene and atlas art.
- [avatar.json](avatar/avatar.json), [avatar.webp](avatar/avatar.webp), [avatar-tiny.webp](avatar/avatar-tiny.webp), [sprite.png](avatar/sprite.png) — Pocket Garden dialogue, portrait and Lounge.
- [favicon-32.png](icons/favicon-32.png), [icon-96.png](icons/icon-96.png), [icon-180.png](icons/icon-180.png), [icon-192.png](icons/icon-192.png), [icon-512.png](icons/icon-512.png), [Garden preview](../garden/img/games/game-178.jpg).
- [Test instructions](dev/README.md), [simtest.mjs](dev/simtest.mjs), [browsertest.mjs](dev/browsertest.mjs), [play.mjs](dev/play.mjs).

## Changelog

**1.0.1 · 2026-12-16** — Both arms now counter-swing with alternating planted and lifted boots. The stride follows visible travel in either direction, including on cropped phone layouts.

**1.0.0 · 2026-12-16** — First playable release. Physical device and long-term balance testing remain open.
