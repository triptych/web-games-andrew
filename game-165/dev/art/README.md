# LEXEUM — the art (ElevenLabs)

Every picture in `../../art/` was painted on ElevenLabs (the Creative flow "LEXEUM game art") on 2026-12-08,
one take each. The exact prompts and settings are in [prompts.json](prompts.json).

| File | Model | Size kept | Notes |
|---|---|---|---|
| `rotunda`, `hall`, `shop`, `security`, `basement`, `egypt`, `gallery`, `clock`, `observatory` | `gemini-nano-banana-2.1`, 16:9 1K | 1280×714 | one per room, a shared style paragraph and a scene paragraph each |
| `observatory-open` | same | 1280×714 | the observatory with the dome rolled open (after PULL LEVER) |
| `gallery-empty` | `gemini-nano-banana-2.1` image edit of `gallery` | 1280×714 | cat gone, case open, key gone (after OPEN CASE) |
| `ending` | same, 16:9 1K | 1280×714 | the open front doors at dawn, Inkwell in the doorway |
| `title` | same, 16:9 2K | 1600×893 | key art behind the title screen |

About 1.2 MB in all. Each 1K image cost about 204 credits; the 2K title about 305.

Also painted (not in `art/`):

- `avatar` (Inkwell's Pocket Garden portrait) and `icon` (the game icon) with `gemini-nano-banana-2.1`. The generate
  tool has no aspect ratio, so both came back 16:9 and were centre-cropped to squares; `make-avatars.py` and
  `make-icons.py` wrote `../../avatar/` and `../../icons/` from those.
- `sprite`, the Lounge turnaround, with `recraft-v4.1-flash` (about 48 credits), cut by `dev/make-sprites.py`.

```bash
python3 -I game-165/dev/art/export.py RAW_DIR [SQUARES_DIR]   # raw PNGs -> art/*.webp (and squares for the tools)
ONLY=game-165 python3 dev/make-icons.py --src SQUARES_DIR/icon
ONLY=game-165 python3 dev/make-avatars.py --src SQUARES_DIR/avatar
python3 dev/make-sprites.py --src SQUARES_DIR/sprite --only game-165 && python3 dev/make-sprites.py --cast
```

The raw downloads (about 27 MB of PNG) are not in git; the signed download links expire after about a day, so a
repaint means generating again from `prompts.json`.

## Fallbacks

The game never needs a picture to play: a missing scene leaves the dark frame and the room name, the title and
ending screens fall back to their background colour.
