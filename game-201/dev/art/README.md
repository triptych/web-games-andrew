# The art

Painted on 2026-12-31 with fal, `fal-ai/nano-banana-2` (portraits: `fal-ai/nano-banana-2/edit`), except what ElevenLabs painted: the candy monsters and `mobs2-candy` (`gpt-image-2.5-sunburst`), and `more-*`, `icons-2` and `bg-gala` (`gemini-nano-banana-2.1`, with the fal sheet as the reference). No sprite is drawn in code: the page only adds lights, bars, confetti and shadows.

```bash
sh game-201/dev/art/get.sh
```

```bash
python3 game-201/dev/art/export.py
```

`get.sh` downloads the paintings in `urls.txt` into `raw/`, where the full-resolution originals are kept in git, and only fetches what is missing. `export.py` (Pillow, numpy, scipy; about 45 s) cuts them out and writes `game-201/art/*.webp` and `js/view/atlas.js`. The ElevenLabs sheets are kept here as `.webp`, because their links expire within a day.

| Files | What | Size asked for |
|---|---|---|
| `girl-*` | one girl in six poses: idle, walk, wind-up, strike, skill, cheer | 3:2, 2K |
| `por-*` | her profile, painted from `girl-*` as the reference | 4:5, 1K |
| `mobs-*` | three monsters, idle above and attacking below | 3:2, 2K |
| `boss-*` | a boss, idle and attacking | 16:9, 1K |
| `cub`, `guests-1`, `guests-2`, `icons` | the lion cub and flaming hoop; eight guests in two steps; sixteen icons | 1K to 2K |
| `booth-*` | a booth, simple and grand, side by side | 16:9, 2K |
| `bg-*`, `logo` | four lands, the midway, the title, the recruit tent, the lettering | 21:9 or 16:9 |
| `mobs2-*`, `boss2-*` | walking and hurt; winding up and beaten (`fal-ai/nano-banana-2/edit` from the first sheets) | 2K |
| `boss3-toad`, `icons-5` | Toadstool bluffing and laughing; clock face and hand, lemonade, lollipop, unlit lantern (`fal-ai/nano-banana-2/edit`) | 2K |
| `bg-stage` | `bg-gala` without the girls, so that the troupe can stand there in person | 16:9, 2K |
| `girl-mei`, `girl-anaya`, `faces-*`, `booth-lantern`, `booth-puppet` | the two who join later, all eight poses on one sheet, and four faces each | 16:9, 2K |
| `tall-*` | the four lands and the midway for upright phones, repainted from `bg-*` | 9:16 and 3:4, 2K |
| `more-*` | the girls again: hurt, dizzy, happy, worried, cross and one more | 3:2, 2K |
| `icons-2`, `bg-gala` | 24 interface icons; the curtain call | 2K |
| `pg-*` | launcher icon and the Pocket Garden pictures | see `avatar/avatar.json` |

## Prompts

Every sheet has the same shape. The system prompt is the style:

> You paint sprite sheets for a cozy carnival RPG. Style: adorable chibi anime, 2.5 heads tall, oversized head, huge sparkling eyes with highlights, crisp clean dark-plum outlines, soft two-tone cel shading with a warm rim light, rich saturated storybook colours, high detail costume. Wholesome, modest outfits. The background is one perfectly flat solid pure green (#00FF00) with no shadows, no floor, no gradient, no grid lines, no borders, no text, no numbers, no captions. Never use green anywhere on the character.

and the prompt is the layout, then the character, then the poses:

> Sprite sheet of ONE character in 6 poses: 3 columns x 2 rows, evenly spaced, wide empty gaps, every figure full body, same size, whole figure and weapon inside its own cell. The same girl with identical hair, face and costume in every pose, seen in three-quarter view FACING RIGHT. Character: {who}. Top row: …. Bottom row: …. No captions.

Sylvie, the meadow monsters and the dart booth have green in them, so they were painted on magenta (#FF00FF). Monsters say "cute-mischievous chibi JRPG monsters" and FACING LEFT; booths say "no people, the objects have no faces, no glow around the lights". Portraits:

> Paint a character-card portrait of exactly this same chibi girl from the sprite sheet: identical face, eyes, hair and costume, same crisp dark-plum outlines and cel shading. One single figure from the waist up … Background: {her booth}, softly blurred, filling the whole picture. No text, no border.

## What went wrong

- Captions under the poses in two sheets, although the prompt forbade them. The export drops small dark blobs.
- Extra poses in three sheets, and an extra row in one. The export is told how many stand in each row.
- Three monsters faced the wrong way in some poses: see the flips in `jobs()`.
- A thin ground line under five booths. The export removes thin runs at the foot of a column.
- fal's content filter declined the candy monsters twice, and Duke Gobstopper once.
