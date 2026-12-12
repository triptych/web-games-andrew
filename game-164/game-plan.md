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

- Five books (`js/sim/data/books.js`): Fablemere (fairy tales), The Starlight Voyages (science fiction), Moonlit
  Monsters, Pirate Tides, and The Multiverse. Fablemere's last tale opens the three genre books; finishing all three
  opens the Multiverse. Each book's places open with that book's own sparks; a book is done when its `win` quest is.
- 90 tales: `tales-kingdom.js` and `tales-kingdom-more.js` (38), and 13 each in `tales-stars.js`, `tales-monsters.js`,
  `tales-pirates.js` and `tales-multiverse.js` (whose tales test stickers from different books). `tales.js` gathers them.
- 572 elements: `el-kingdom.js`, `el-stars.js`, `el-monsters.js`, `el-pirates.js`, `el-multiverse.js`, gathered by
  `elements.js`, which adds each sticker's book and genre tag. People, creatures, things, places and magic, each with
  tags (`royal`, `wicked`, `robot`, `undead`, `pirate`...) that the tales' conditions test. `dsl.js` holds the helpers
  the tale files are written with.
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
| `js/sim/studio.js` | Pure. The Sticker Studio's pages: unlocked stickers and backdrops, `addSticker` / `setItem` / `duplicate` / `restack` / `removeItem` (place, size and turn kept in range), pages, the page ↔ sticker geometry, a versioned save. |
| `js/ui/studio.js` | The Sticker Studio on a canvas: drawing, drag / handles / wheel / two-finger gestures, keys, undo, zoom and pan, the tray of stickers and backdrops, Save PNG (1600 × 1000) and Print. |
| `js/ui/screens.js` | The screen stack, toasts, Folio's tips, the top bar (this book's sparks), contents and album grouped by book, each book's map, the library shelf, arrival, and badges for stickers not painted yet. |
| `js/audio.js` | Effects as AudioBuffers, music through `<audio>` with crossfades, synth fallbacks. |
| `js/save.js` | Guarded localStorage: settings, one saved book (`storycrafter.v1`) and the studio's pages (`storycrafter.v1.studio`, kept apart so a new book leaves them alone). |
| `js/main.js` | Boot, modes (title / book / stage / studio), the `act` wrapper that routes events to UI and sound, keys, saving, `?debug=1` hooks. |

## Controls

Drag a sticker onto a space, or tap a sticker then a space (or a space then a sticker). Tap or drag a placed sticker
off to peel it. Enter tells the tale, ← → turn pages, H hint, C contents, M map, A album, L the library shelf, Esc menu. On the stage,
Space / Enter / click step the caption, Esc skips.

The Sticker Studio (🖼 Studio or S in the book; Sticker Studio on the title once a book is saved): tap or drag a sticker
from the sheet onto the page. Drag to move; the corner handle sizes, the top handle turns (Shift snaps to 15°), × peels.
The wheel over the picked sticker sizes it (Shift turns); elsewhere, or with Ctrl, it zooms the page, and a drag on
the empty page pans when zoomed in. Two fingers size and turn the picked sticker, or zoom the page when none is picked.
Keys: arrows move (Shift further), [ ] turn, + − size, F flip, D copy, Page Up / Down or Home / End restack, Delete
peel, Tab steps through the stickers, Ctrl+Z / Ctrl+Shift+Z undo and redo, Ctrl+S saves a PNG, Ctrl+P prints, Esc
lets go and then closes. Up to 12 pages of 200 stickers each.

## Testing

See [dev/README.md](dev/README.md): `simtest.mjs` (purity, content, rules, determinism, the bot wins, every quest and
sticker reachable) and `browsertest.mjs` (desktop drag-and-drop through to the end, the Sticker Studio with a mouse and two fingers, two touch phones,
blocked storage).

## Changelog

- **1.0.0**: first release. 32 tales, 266 stickers, seven villages, free play.
- **1.1.0**: a library of five books (science fiction, monsters, pirates and the Multiverse after Fablemere), six more
  Fablemere tales: 90 tales, 572 stickers, 23 places. The shelf, per-book maps, sparks, music, contents, album and tray
  filter; save format 2 (1.0 saves migrate). Every new sticker, scene, place, map and cover is painted.
- **1.1.1**: see-through stickers fixed (the mouse and about 50 others had painted areas cut out as holes where fal
  had painted a muted background); every sticker exported again.
- **1.2.0**: the Sticker Studio: a free-play scrapbook of up to 12 pages on any unlocked backdrop (six papers, the
  tales on your pages, the places you have visited and their maps), with every sticker you have found placed anywhere,
  sized, turned, flipped and stacked; undo, zoom; Save PNG and Print.
