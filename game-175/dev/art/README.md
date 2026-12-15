# MIDWAY MORTIS art

The five pictures in `art/` were made with ElevenLabs image generation (Nano Banana 2, `gemini-nano-banana-2.1`),
one take each. The exact prompts and sizes are in [prompts.json](prompts.json). Everything you play with (the
prize machine, the pusher tray, the creeps, the lantern kid, Ringmaster Bleak in the arena, tickets, effects) is
drawn in code by `js/view/`; the pictures are the backdrop, the two dialogue portraits and the title and ending.

| file | used for | source size → shipped |
|---|---|---|
| `title.webp` | title screen, shown with `cover` | 2752×1536 → 1600 wide, q80 |
| `bg.webp` | the midway behind the field, dimmed | 2752×1536 → 1600 wide, q72 |
| `bleak.webp` | Ringmaster Bleak's dialogue portrait | 1024² → 512², q82 |
| `zola.webp` | Madame Zola's dialogue portrait | 1024² → 512², q82 |
| `ending.webp` | the ending screen | 2752×1536 → 1600 wide, q80 |

Converted with Pillow (`Image.resize(..., LANCZOS)` then `save(..., 'WEBP', quality=q, method=6)`).

`avatar-zola` and `sprite-zola` are not used by the game. They feed the repo's avatar and sprite pipelines:
`ONLY=game-175 python3 dev/make-avatars.py --src DIR` (with `DIR/game-175.png`) and
`python3 dev/make-sprites.py --src DIR --only game-175` (with `DIR/game-175.webp`). The sprite sheet came back on a
slightly darker green than the #00FF00 asked for; `make-sprites.py` keys it out from the border anyway.

The game's icon (`icons/`) was painted the same way from the repo's shared icon style; its subject is game-175's
entry in `dev/game-icons.json`. It came back 16:9 (1376×768), and `dev/make-icons.py --src` cropped the centre
square, which holds the whole machine.
