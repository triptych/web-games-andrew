# StoryCrafter (game-164) — game plan

A cozy sticker-book story puzzle. In the old library of Thimblewick you find Folio, a tiny red book that talks. The
kingdom has forgotten its stories, its magic is fading to grey, and only one of Folio's pages is left. You are a
StoryCrafter: fill each tale's empty spaces with stickers, tell it on a little stage, and bring the magic back.

## The loop

1. **A page is a tale** with 2–4 empty spaces ("a sweetheart", "their beloved"). Each space takes certain kinds of
   sticker: a person, a creature, a thing, a place or some magic. Any sticker of the right kind fits, so the princess
   can marry the horse.
2. **Tell the Tale!** plays it out on a puppet stage: curtains, a painted backdrop, the stickers walking on, a typed
   caption for each beat, and an animation for each verb (love, fight, fly, morph, eat, freeze, wed...).
3. **The ending depends on the stickers.** Every beat picks the first variant whose condition holds (`A.royal`,
   `B=horse`, a flag set earlier). Tales have 4–17 endings each.
4. **Endings craft stickers.** Many variants `make` new stickers (a wedding cake, a little heir, a golden goose), and
   the Transformation spell turns a sticker into another for the rest of the telling. Other tales need them.
5. **Quests.** Each page lists quests. Those marked ✦ restore a spark of magic and often add pages; the rest are
   secret endings that give stickers. Sparks bring the villages back out of the grey: Mossbrook at 3, Saltmarrow 7,
   Emberpeak 11, Glimmerhold 15, Witchwood Hollow 19, the Heart Tree 24.
6. **Travel.** The map shows the villages; the first visit to each gives its stickers and its five tales.
7. **The Last Tale** at the Heart Tree wins the game and opens **free play**: every page, the whole sticker box (266
   stickers) and "A Tale of Your Own".

## Content

- 32 tales (`js/sim/data/tales.js`): five per village, the finale, and the free-play tale.
- 266 elements (`js/sim/data/elements.js`): people, creatures, things, places and magic, each with tags (`royal`,
  `wicked`, `giant`, `cursed`...) that the tales' conditions test.
- Art: every sticker, backdrop, village, the map, the cover and the leather desk painted with fal
  ([dev/art/README.md](dev/art/README.md)). Sound: five music tracks and 33 effects from ElevenLabs
  ([dev/audio/README.md](dev/audio/README.md)), with a synth fallback.

## Modules

| File | Role |
|---|---|
| `js/sim/story.js` | Pure. The condition language (`compile`, `test`, `atoms`), text tokens (`{A}`, `{A.says}`, `{made}`), `makeOf`, `resolve(tale, slots)` → scenes, flags, ending and made stickers, `meets` for quests, `fits(slot, el)`. |
| `js/sim/game.js` | Pure. `newGame`, `act(G, cmd)` for place / remove / clear / play / travel / openbox / seen, events, `serialize` / `deserialize` (versioned). |
| `js/sim/bot.js` | Pure. Groups stickers by how they answer a tale's tests and searches the combinations: `solve` (a quest), `plan` (the next move), `playThrough`, `hint` (the Hint button). |
| `js/view/stage.js` | Canvas 2D theatre: curtains, backdrop, actors, verb poses, morphs, crafted stickers flying to the book, particles. Reads `G.last` only. |
| `js/ui/book.js` | The open book and the sticker tray: rendering, drag and drop, tap-tap placement, peeling, hints. |
| `js/ui/screens.js` | The screen stack, toasts, Folio's tips, the top bar, contents, map, arrival, album. |
| `js/audio.js` | Effects as AudioBuffers, music through `<audio>` with crossfades, synth fallbacks. |
| `js/save.js` | Guarded localStorage: settings and one saved book (`storycrafter.v1`). |
| `js/main.js` | Boot, modes (title / book / stage), the `act` wrapper that routes events to UI and sound, keys, saving, `?debug=1` hooks. |

## Controls

Drag a sticker onto a space, or tap a sticker then a space (or a space then a sticker). Tap or drag a placed sticker
off to peel it. Enter tells the tale, ← → turn pages, H hint, C contents, M map, A album, Esc menu. On the stage,
Space / Enter / click step the caption, Esc skips.

## Testing

See [dev/README.md](dev/README.md): `simtest.mjs` (purity, content, rules, determinism, the bot wins, every quest and
sticker reachable) and `browsertest.mjs` (desktop drag-and-drop through to the end, two touch phones, blocked storage).

## Changelog

- **1.0.0**: first release. 32 tales, 266 stickers, seven villages, free play.
