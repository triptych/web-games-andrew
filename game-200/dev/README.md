# Parlor of Curios: dev scripts

The game is one file, [index.html](../index.html), with no build step. These scripts open it in real Chromium. Serve the repo root first:

```bash
python3 -m http.server 8200
```

| Command | What it does |
|---|---|
| `node game-200/dev/browsertest.mjs` | **data**: every clue has a spot, every spot is on the piece, texts and drawings are complete, and six ways of playing all twelve patrons (a table is printed) keep the till at zero or more and reach the four endings. **desktop**: by mouse from the title through every tool, a hidden drawer, save and reload, a night's summary, the ending and Reset. **keys**: a patron with the keyboard alone. **phones**: touch only at 390×844, 390×664 and 844×390. **nostorage**: with `localStorage` throwing. The parts run side by side, about 15 seconds. `ONLY=data,keys` runs some, `VERBOSE=1` lists every check. Pictures go to `dev/shots/`. |
| `node game-200/dev/gallery.mjs` | All 36 drawings with their inspection rings, a sheet per night. `LAYER=clean`, `dust`, `glow` (candle) or `fine` (loupe). |
| `node game-200/dev/play.mjs name "js" [waitMs] [w h] [touch]` | Opens the game, runs a snippet, takes a screenshot. |
| `node game-200/dev/preview.mjs` | The launcher and share picture, `garden/img/games/game-200.jpg`. |

The scripts need `playwright`:

```bash
mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright
```

```bash
ln -s ../../dev/node_modules game-200/dev/node_modules
```

`?debug=1` puts the modules on `window.__poc`: `AudioEngine`, `CURIOS_DATA`, `GameState`, `Storage`, `Renderer`, `Parlor`, `ENDINGS`. To visit a patron: `__poc.GameState.s.index = 7; __poc.GameState.arrive(); __poc.Parlor.greet()`.

## Art

The curios, marks and tools are SVG written by hand. The twelve patrons were painted with fal and are embedded in `index.html`: see [art/README.md](art/README.md).

The launcher icon and the Moon-Cat (Pocket Garden avatar, Lounge sprite and three gifts) were painted with fal, `fal-ai/nano-banana-2`: 0.5K for the avatar, badge and selfie, 1K for the rest. The prompts are the shared styles in `dev/` filled in from [avatar.json](../avatar/avatar.json) and `dev/game-icons.json`.

The badge took two goes. The first had a cast shadow and parts sticking out past its rim, and `dev/make-gifts.py` cut into it when it removed the background. Asking for a perfect circle with a thin dark outline and no shadow fixed that.
