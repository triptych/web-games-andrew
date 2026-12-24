# Mossbell Cottage · game-178

A quiet, playable diorama. Mira is a woodland witch with a home, a garden, a cat and her own plans for the day. She starts picking apples; no title gate or fail state. Select an activity, tap Mira or **Help** to contribute three seconds, or leave **Auto routine** on. Touch Maple to cuddle her. The door, vegetable patch, well, bed, counter and hearth are shortcuts. The clock opens the guide; Mira’s portrait explains her needs. P or Escape pauses. Space helps when no control is focused.

## The rhythm of the clearing

- Eight real minutes from 8 AM to the next 8 AM. A seeded roll brings rain, which yields an extra carrot. At night the windows stay lit and the automatic routine alternates sleep and books. Stargazing is only for the hours after dark.
- Activity progress stays with that activity when switching. Check costs on selection and pay only at completion. The pantry fuels meals, and the needs guide Mira’s decisions, never ending the game.
- **Linnea**, Mira's friend in blue, carries letters through the deep forest. She walks in at 9:30 AM every other day and leaves at 7:30 PM, but never in the middle of something shared. Tea, a picnic, a duet and the baskets her neighbours ask for build friendship points, and six keepsakes appear at the cottage. A letter brings her the next day.
- **Games** in the Activities panel opens Moss Bells (ring back a tune that grows to seven notes, 5 starlight), Pantry Match (swap neighboring items to clear 30 and earn a carrot and a berry) and Maple's Memory (flip cards to find eight pairs and earn 3 starlight). Both use the cottage's item art and have no time limit. Rewards are saved when you finish a round. Use taps or the arrow keys and Enter/Space on the boards; reduced-motion mode skips tile and card animations.
- One wish a day pays eight extra starlight. Spend it in the journal on ten improvements which change the rules and hang little stars on the cottage. Each of twenty activities unlocks a handwritten memory on first completion.
- Saves run on input, periodically and when the tab hides. Up to eight hours of offline play use the same quarter-second steps. A deliberate pause persists. Blocked storage permits play without persistence.
- Two environments, hand-positioned sprite poses, walking frames, lanterns, rain, steam, dust, butterflies and fireflies. Reduced motion stops ambient animation. Optional music, bells and bird calls. Illustrations generated for this game with OpenAI ImageGen and, from 1.2.0, fal; no runtime generation or remote assets.

## File inventory

- [walk.js](js/view/walk.js) and [walk.webp](art/walk.webp) — jointed heel-to-toe walk and Mira's body, sleeve and boot layers. [walk-linnea.webp](art/walk-linnea.webp) — the same for Linnea.

- [index.html](index.html), [style.css](style.css), [manifest.webmanifest](manifest.webmanifest) — responsive HUD and installable page.
- [main.js](js/main.js), [config.js](js/config.js), [rng.js](js/rng.js), [save.js](js/save.js) — boot, activity data, seed and persistence.
- [game.js](js/sim/game.js), [bot.js](js/sim/bot.js) — pure simulation and autonomous choices.
- [view.js](js/view/view.js), [input.js](js/input.js), [ui.js](js/ui.js), [audio.js](js/audio.js) — Canvas 2D world, controls, DOM panels and sound.
- [puzzles.js](js/puzzles.js) — Pantry Match and Maple's Memory. [bells.js](js/bells.js) — Moss Bells.
- [forest.webp](art/forest.webp), [room.webp](art/room.webp), [mira.webp](art/mira.webp), [items.webp](art/items.webp) — scene and atlas art.
- [mira2.webp](art/mira2.webp), [linnea.webp](art/linnea.webp), [props.webp](art/props.webp), [items2.webp](art/items2.webp), [forest-night.webp](art/forest-night.webp), [room-night.webp](art/room-night.webp), [cottage.mp3](audio/cottage.mp3) — added in 1.2.0. [atlas.js](js/view/atlas.js) holds the frames and is written by [export.py](dev/art/export.py); prompts and cost are in [dev/art/README.md](dev/art/README.md).
- [avatar.json](avatar/avatar.json), [avatar.webp](avatar/avatar.webp), [avatar-tiny.webp](avatar/avatar-tiny.webp), [sprite.png](avatar/sprite.png) — Pocket Garden dialogue, portrait and Lounge.
- [favicon-32.png](icons/favicon-32.png), [icon-96.png](icons/icon-96.png), [icon-180.png](icons/icon-180.png), [icon-192.png](icons/icon-192.png), [icon-512.png](icons/icon-512.png), [Garden preview](../garden/img/games/game-178.jpg).
- [Test instructions](dev/README.md), [simtest.mjs](dev/simtest.mjs), [browsertest.mjs](dev/browsertest.mjs), [play.mjs](dev/play.mjs), [walkstrip.html](dev/walkstrip.html), [playtest notes](playtest-1.2.md).

## Changelog

**1.2.0 · 2026-12-23** — A playtest pass ([findings](playtest-1.2.md)). Mira walks from heel to toe. Linnea visits. Eight new activities, four upgrades, Moss Bells, neighbours' baskets, keepsakes, painted nights, music, and a tidier phone layout. Saves from 1.1.0 carry over.

**1.1.0** — Cloud Save.

**1.0.1 · 2026-12-16** — Both arms now counter-swing with alternating planted and lifted boots. The stride follows visible travel in either direction, including on cropped phone layouts.

**1.0.0 · 2026-12-16** — First playable release. Physical device and long-term balance testing remain open.
