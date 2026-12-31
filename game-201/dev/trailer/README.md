# The opening film

`trailer/trailer.mp4`: 34 seconds, 1280×720, with sound. A new player sees it once, after **Open the Gates**; the menu has it for later.

| Shot | Seconds | Source |
|---|---|---|
| Bella lights the first lantern; every lamp follows | 0–10.9 | animated painting |
| Slimes freeze at a picnic | 10.9–14.7 | animated painting |
| The charge, the hoop | 14.7–19.5 | animated paintings |
| King Jelly | 19.5–21.3 | the game itself |
| Roxy's die | 21.3–23.7 | animated painting |
| Candy floss and tarot | 23.7–26.1 | animated painting |
| The midway | 26.1–28.0 | the game itself |
| All seven at the gates, and the logo | 28.0–34.0 | animated painting, `art/logo.webp` |

## How it was made

1. **Key frames**: seven paintings from [fal](https://fal.ai), each made from the girls' own battle sheets so that nobody changes costume. `get.sh` downloads them from `urls.txt`. An eighth, the lit carnival, is an edit of the first.
2. **Movement**: ElevenLabs animated each painting (5 to 9 seconds, 768p, with its own sounds). The lantern shot has the dark painting as its first frame and the lit one as its last.
3. **Play**: `capture.mjs` steps the game one 24th of a second at a time and keeps every frame.
4. **Voice and music**: one take of Bella, and one 36-second theme, both from ElevenLabs.
5. **The cut**: `cut.py` puts it together, ducks the music under the voice, drops in the logo, and writes the captions and the poster.

The cuts sit on the music: the lamps on the first brass hit at 7.5 s, the charge at 14.7 s, the logo on the last chord at 28.65 s. When a clip was a little early (the lantern), its first frame is held; that is cheaper than another take.

## Cutting it again

```bash
sh game-201/dev/trailer/get.sh
```

```bash
node game-201/dev/trailer/capture.mjs
```

```bash
DRAFT=1 OUT=/tmp/film python3 game-201/dev/trailer/cut.py
```

The paintings, the ElevenLabs clips, the voice and the music are in git, in `raw/` (about 110 MB); captured play and stills are made again. A shot whose `raw/shot-<name>.mp4` is missing becomes a slow move over its painting. That was how the edit was tried out before paying for any animation. `voice.mp3`, `music.mp3` and `key-lit.png` are needed too, and have no lasting address.
