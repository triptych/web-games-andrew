# The trailer

35 seconds, 1280 × 720, in `../../trailer/`: `trailer.mp4` (H.264 and AAC, about 8 MB), `captions.vtt`, `poster.webp`. Made on 2026-12-31. Half of it is animated with fal, half is the real game.

| Piece | Made with |
|---|---|
| `key-*` | `fal-ai/nano-banana-2/edit`: five film stills from the Pip sheet, the alley backdrops and the brick sheet, so everybody stays on-model. |
| `shot-*` | `minimax/h3-max/image-to-video`, 768P, 4 to 6 s, each from its still. The prompts name one action, "his mouth stays closed", and the sounds wanted with "no music, no speech". The effects are the shots' own sound. |
| `vo-*` | `elevenlabs/tts/eleven-v4`, voice George, one line each with a delivery tag. |
| `music` | `elevenlabs/music/v2.5`, 35 s, instrumental, told where the hit and the ending should be. |
| `play-*` | [capture.mjs](capture.mjs): the game stepped by hand, one picture a frame. |

```bash
sh game-199/dev/trailer/get.sh                 # raw/ from urls.txt, while the links last
python3 -m http.server 8199 &                  # repo root
node game-199/dev/trailer/capture.mjs
python3 game-199/dev/trailer/cut.py            # the edit, the mix, the captions, the poster
```

The timings are all in [cut.py](cut.py). The music's hit is at 8.6 s and the ball meets the glass there. The tower blows up between Pip's two sentences.
