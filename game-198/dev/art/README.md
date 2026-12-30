# The art

Every picture was painted with fal on 2026-12-30: 65 paintings and 7 cut-outs, mostly at 2K. The raw PNGs go in `raw/` (about 300 MB,
not in git); `python3 export.py` turns them into `../../art/`. `get.sh` downloads `name url` lines, `contact.py` makes a
labelled contact sheet. Look at every batch before exporting it.

| Raw file | Model | What was asked |
|---|---|---|
| `<who>-neutral` | `fal-ai/nano-banana-2` (Isolde, Odette), then `/edit` with Odette as the style reference for everybody else | One adult, mid-thigh up, facing us, plain light grey background, 3:4. |
| `<who>-happy, -shy, -sad, -cross` | `fal-ai/nano-banana-2/edit` from the neutral | "Change ONLY the facial expression: … Keep the pose, framing, clothes, hair, line art, size and plain grey background exactly identical, pixel-aligned." |
| `cut-<who>` | `fal-ai/birefnet/v2` (Portrait, 2048) | The neutral cut out. `export.py` puts every look on this one alpha. |
| `bg-<place>` | `fal-ai/nano-banana-2` | An empty place, eye level, no people, 16:9. |
| `cg-<moment>`, `title` | `/edit` with the girls' neutral portraits attached | "…using this adult woman exactly as designed (same face, hair, clothes, same anime art style)". The player is only ever a hand. |
| `icons` | `fal-ai/nano-banana-2` | A 4×4 sheet on magenta: schools, presents, coin, flame, heart, scroll. |
| `avatar`, `sprite`, `gift-*` | `fal-ai/nano-banana-2` | The Pocket Garden character, from `dev/avatar-style.json`, `sprite-style.json` and `gift-style.json`. |

The house style, sent as the system prompt: *polished modern anime visual novel illustration, clean confident line art, soft
painterly cel shading, warm lamplight against midnight indigo, gentle rim light, expressive large eyes, tasteful everyday
clothing. Every character is an adult in their twenties or older with adult proportions. No text, no letters, no logos, no
watermark, no border.*

Two things to know before painting more:

- Do not write "lower third uncluttered" beside "visual novel": four backdrops came back with a dialogue box or menu
  buttons painted in. Say "an empty floor".
- Count the props. Tam's ending first had two lutes.
