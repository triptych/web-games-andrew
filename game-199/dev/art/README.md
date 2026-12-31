# The art

21 pictures painted with fal on 2026-12-31 with `fal-ai/nano-banana-2` (and `/edit` for the avatar, sprite and selfie, from the Pip sheet, so he stays himself). The raw files go in `raw/` (not in git). `sh get.sh` downloads them from `urls.txt` while the links last, and `python3 export.py` turns them into `../../art/`.

| Raw file | Shape | What was asked |
|---|---|---|
| `back-<alley>` | 16:9, 1K | *Polished painterly 3D-rendered cartoon game background art, rich saturated colours, soft depth, slightly blurred like a distant backdrop. No people, no text.* A place seen straight on, symmetrical, "the lower third is plain dark ground and nothing else". |
| `floor-<alley>` | 1:1, 1K | *Seamless tileable game texture, viewed perfectly flat from directly above, even lighting.* |
| `bricks` | 16:9, 2K | Exactly 4 × 3 cells that touch and fill the frame, each the flat front face of one block. 16:9 makes every cell 4:3, the shape of a brick. |
| `ballmaps` | 1:1, 2K | 2 × 2 flat surface patterns: "no spheres, no balls, no highlights". |
| `ballicons` | 4:1 | Four balls in a row on pure green. |
| `pip` | 16:9, 2K | Foreman Pip in three poses on pure magenta. |
| `logo` | 16:9 | STRIKE and BREAK on two lines on pure magenta. |
| `avatar`, `sprite`, `selfie`, `badge`, `postcard`, `icon` | | The Pocket Garden character and the app icon, from the shared styles in `dev/`. |

Pip's Lounge sprite lost its face at 32 px, so `sprite.py` paints bigger eyes and one broad stripe on the sheet before `dev/make-sprites.py` cuts it.
