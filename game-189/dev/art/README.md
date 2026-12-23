# CLAIM ALL art

Twenty pictures painted with fal: `google/nano-banana-3`, and its `/edit` form with the icon sheet or the Dot sheet as the style reference. About $1.40 in all. The exact prompts are in [prompts.json](prompts.json). Every sheet was usable the first time, and they come in this order: key, icons, dot, misc, machines, st0, st1, st2, months, chests, robots, ads, lobby, bigcoin, gicon, avatar, sprite, badge, selfie, postcard.

- **One style line.** "Glossy 3D-rendered candy-plastic cartoon, chunky rounded toy-like shapes, saturated joyful colours…" went with every request. The later sheets also got the first icon sheet as a picture, which matters more than the words.
- **Sheets.** Icons, rides, stickers, chests, robots and Dot's poses are grids of 6 to 25 figures on a transparent background at 2K. "Ordinary glossy objects, NOT characters: no faces" stops the painter putting a smile on every icon.
- **Text is drawn by the game.** The painter is told never to write any.
- **Export.** [export.py](export.py) cuts the sheets by cell, trims each figure and saves it as WebP: 148 pictures, 2.7 MB. It takes about a minute and a half.

```bash
python3 -I game-189/dev/art/export.py path/to/raw
```

The raw paintings (about 100 MB) are not in the repo. The icon, avatar, Lounge sprite and three gifts were painted the same way. `avatar.json` marks the sprite and gifts `"art": "elevenlabs"` because that is the only value the Pocket Garden's tools know for "painted".
