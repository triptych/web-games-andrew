# Trinket Trove — art

Two sources, one style of output: every item is `art/items/<id>.webp`, 128 × 128, transparent,
trimmed and centred in a 116 px box. The six finishes are painted in the browser from that one
picture (`js/view/tint.js`), so there are no per-finish files.

## Harvested from the collection (286 items, 16 games)

`manifest.txt` lists every item: its source picture, name, kind, size, use, rarity, and (by the
`# ---- game-NNN` heading above it) the game it came from. Sources:

| Game | Pictures | What |
|---|---|---|
| game-002 Gemcore | `art/gem-*.webp` | 6 cut gems |
| game-028 Echoes of Aethermoor | `art/item/*.webp` | 20 RPG items |
| game-030 Coppergate Lane | `art/item/*.webp` | 21 tinker's tools and treats |
| game-110 Doom & Doilies | `assets/tokens`, `assets/pets/acc-*` | 12 pixel-art tokens and pet accessories |
| game-113 Crystal Crescendo | `assets/props/*.png` | 9 pixel plants and trees |
| game-131 Fray & the Spiral Isle | `art/icon-*.webp` | 23 charms, stones and shells |
| game-132 Giant's Vault | `art/icons-items/legendary/sets.webp` (4 × 4 sheets of dark tiles) | 44 weapons, armour and relics |
| game-135 Hard Hat Harbor | `art/veh-*.webp` | 8 toy trucks |
| game-136 Pinch & Place | `art/motif-*.webp` | 6 clay tiles |
| game-138 Lanternhollow | `assets/thumbs/*` (not the monsters) | 12 furnishings and hoards |
| game-141 SANDSUNK | `art/items.webp`, `art/arts.webp` (4 × 4 sheets) | 32 desert finds and relics |
| game-146 JINGLE POP | `art/icon-*.webp` | 9 festive things |
| game-147 Inn Over My Head | `art/icons/*.webp` | 57 inn furniture, kitchenware and food |
| game-148 Glimmerglade | `art/creature-*.webp` | 10 creatures, as keepsake figurines |
| game-150 Folio & Fable | `art/furn-*.webp` | 9 shop furnishings |
| game-151 One Shot | `art/ship-*.webp` | 8 starships, as models |

Left out on purpose: characters, portraits, monsters and backgrounds (not items), and pictures
painted as scenes with their own backgrounds (game-027's potions, game-139's cards, game-012's
tarot), which would not sit on the stage with the cut-outs.

## Painted for this game with ElevenLabs

Model `gemini-nano-banana-2.1` (2K), one take each, all on one ElevenLabs flow
("Trinket Trove art"). About 5,700 credits in all, Bixie and the story cast included. The raw sheets are ~40 MB of PNG and stay out of
git (`.gitignore`); download them from the flow into `dev/art/gen/` to rebuild.

| Sheet (`dev/art/gen/`) | Prompt, in short | Becomes |
|---|---|---|
| `items-play.png` | 4 × 4 toys and instruments on flat magenta | 16 items (`gen:items-play:i`) |
| `items-nature.png` | 4 × 4 sea, wood and garden finds on flat green | 16 items |
| `items-curios.png` | 4 × 4 curios and treasure on flat magenta | 16 items |
| `chests-closed.png` | 3 × 2 chests: rope crate, iron-bound, silver sapphire, golden ruby, frostglass, starfall obsidian | `art/chest-0..5.webp` |
| `chests-open2.png` | an edit of the open-lid edit of the sheet above, with warm light rising (the first edit left the iron chest shut) | `art/chest-0..5-open.webp` |
| `backdrop.png` | a cozy attic treasure room, 9:16, an empty rug in the middle | `art/backdrop.webp` |

| `bixie-poses.png` | Bixie, the goblin girl, full body in six poses on magenta (it painted a seventh, a second "wow") | `art/cast/bixie-{idle,cheer,wow,think,sad,wave}.webp` |
| `bixie-busts.png` | an edit of the pose sheet: her head and shoulders in six moods (painted as eight) | `art/cast/bixie-{happy,excited,determined,worried,proud,crowned}.webp` |
| `cast-portraits.png` | 2 × 2: Queen Grizzlewort kind and stern, Vex smug and sulky | `art/cast/queen-*.webp`, `vex-*.webp` |
| `coronation.png` | an edit from the pose sheet and the cast sheet together: the Queen crowning Bixie, 16:9 | `art/cast/coronation.webp` |

Opaline's dialogue portrait is her fal Messages painting (`dev/art/gen/opaline.png`), framed by
`cast.py`. Bixie stays one character across every picture because the portraits and the
coronation are edits wired from her pose sheet, not new prompts.

Every item prompt starts with the same style line: "Hand-painted cozy fantasy game item icons in a
consistent storybook style: soft cel shading, clean dark brown outlines, warm light from the upper
left, rich saturated colors", and asks for "plain things, not characters, with no faces".

## Rebuilding

```bash
python3 game-154/dev/art/harvest.py --sheet   # items + js/sim/data/items.js; contact.png to look at
python3 game-154/dev/art/chests.py            # chests and backdrop
python3 game-154/dev/art/cast.py              # Bixie and the story cast
```

`harvest.py` keys the generated sheets by flood fill from the border with the key colour measured
from the border, erodes the fringe twice, and keeps the blobs whose centre is in each cell.
`chests.py` un-mixes the see-through light beams from the magenta (a beam pixel = light + key,
solved on the green channel) and aligns each open chest to its closed one on the solid base.

To add an item: append its line at the **end** of `manifest.txt` (in a new section if it comes from
a new game) and rerun `harvest.py`. A find's id is its row in `items.js`, which follows the manifest's
order, so new rows at the end keep every saved find in place; inserting in the middle would shift them.
