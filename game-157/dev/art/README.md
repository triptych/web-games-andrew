# Paintings (fal)

30 images from `fal-ai/nano-banana-2`, about $0.08 each. URLs of the originals are in [urls.txt](urls.txt) (fal's CDN keeps them for a while); the downloads live in `raw/` (not in git). `python3 game-157/dev/art/export.py` turns them into `assets/art/` (≈2 MB of WebP).

**Shared system prompt** for portraits and endings: *Painterly storybook fantasy illustration for a gentle, melancholy role-playing game: soft gouache and oil paint texture, warm golden light, rich but muted colours, expressive faces. No text, no letters, no logos, no UI, no watermark, no frames, no borders.* Backdrops used a landscape variant (*…tilt-shift miniature diorama feel with soft depth of field. Wide panoramic backdrop with the horizon in the middle and an open empty foreground. No characters…*), icons an icon variant on flat magenta.

| Files | What |
|---|---|
| `portrait-{corwen,pell,marisol,ilo,kestrel,vaskhar,echo,wennick}` | 1:1 head-and-shoulders portraits, 1K; Ilo's came with a painted border, cropped 4.5% |
| `portrait-{tam,gubb,nan}` | one 21:9 sheet of three, split into thirds |
| `bg-{citadel,marches,river,fen,thornwood,snow,coast,saltmere,lighthouse,camp}` | 16:9 2K backdrops: battle stages' far plane and story scenes |
| `cg-{marisol,ilo,kestrel,finale}` | ending illustrations |
| `title` | key art: the party on the cliff path, grey land behind, Saltmere's colour ahead |
| `icons/*` | two 4×4 sheets and one 2×2 on magenta, cut by cell with a margin; magenta and the faint grid lines keyed out by "both red and blue well above green" |
| `../../icons/` | the install icon (a staff whose crystal ebbs from gold to grey over the sea), from the shared style and the subject in the repo's `dev/game-icons.json`; `python3 dev/make-icons.py --src game-157/dev/art/raw/icon` |
| `../../avatar/` | Corwen as the Pocket Garden avatar (shared style in the repo's `dev/avatar-style.json`), and his Lounge sprite painted by ElevenLabs `recraft-v4.1-flash` from `dev/sprite-style.json` (`raw/avatar`, `raw/sprite`; `make-avatars.py`, `make-sprites.py`) |

The heroes' portraits were also the style images for their Meshy retextures, so figurine and portrait match.
