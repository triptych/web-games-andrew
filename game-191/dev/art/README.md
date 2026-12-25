# Bulkhead: the pictures

41 fal requests, almost all `fal-ai/nano-banana-2` (one key painting set the style; two were edits of a boss picture). [prompts.json](prompts.json) holds every request in the order it was sent.

- The originals (`raw/*.png`, about 100 MB) are not in the repo. fal deletes its copies after a while, so a rebuild means sending the prompts again.
- [export.py](export.py) turns them into `../../art/*.webp` (3.1 MB): crops portraits and backdrops, cuts the icon sheets off their magenta background into atlases, and makes the floor and wall textures tile, each with a normal map worked out from its brightness.

```bash
python3 -I game-191/dev/art/export.py            # or: pictures | sheets | textures
```

Dolly, the xenomorphs, the station and every effect are three.js geometry built in code (`../../js/view/`). If a picture is missing, the game plays without it. All sound is made in code (`../../js/audio.js`).
