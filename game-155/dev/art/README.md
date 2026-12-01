# THRESHOLD: the art and the sound (ElevenLabs)

Every picture, track and effect was generated with ElevenLabs on 2026-12-01, one take each (the flow was named
"THRESHOLD game assets"), and cut or encoded by the scripts here. Nothing is drawn by hand.

| Script | What it does |
|---|---|
| `export.py RAW` | Cuts the seven portrait sheets into `art/portraits/<id>.webp` (384 px, in cast order) and writes `art/room`, `stairs`, `hall` and `hypnos`. Needs Pillow and numpy; run with `python3 -I`. Cells are found from the sheets' black gutters, not guessed. |
| `../audio-process.sh RAW` | Encodes the music and effects into `audio/` (needs ffmpeg). |
| `prompts.json` | The shared style, the sheet template and the prompt of each portrait and backdrop. |

## Pictures

All `gemini-nano-banana-2.1` (about 305 credits each). The pilot (the room and sheet 1) was looked at before the other
nine were generated.

| Raw | Becomes | Notes |
|---|---|---|
| `sheet1.png` to `sheet7.png` (3:2, 2K) | `art/portraits/*.webp` (42) | Six head-and-shoulders portraits per sheet in a 3×2 grid, in the order of `js/sim/data/cast.js`. The sheets came back clean: no captions, no numbers, cells in the right order. |
| `room.png` (16:9, 2K) | `art/room.webp` (1600×894) | The desk, the chains, the candle and the empty portal. The view draws a soul into the arch (`ARCH` in `js/view/view.js`) and a flickering light at the candle (`CANDLE`). |
| `stairs.png`, `hall.png` (16:9) | `art/stairs.webp`, `art/hall.webp` | The climb and the throne hall (the Rally). |
| `hypnos.png` (1:1) | `art/hypnos.webp` (512) | The Sleeper, drawn in a circle on the throne during the Rally. |

The style prompt is "cel-shaded moody dark-fantasy illustration: bold clean black ink outlines, flat colour fills with
hard-edged two-tone cel shadows, deep teal, indigo and charcoal with one warm amber accent". The art is 1.3 MB in all.

## Music (`eleven_music_v2_5`, instrumental) and effects (`eleven_text_to_sound_v2`)

| File | Length | Plays | Prompt (abridged) |
|---|---|---|---|
| `music-desk` | 60 s | the title and shifts 1 to 4 | slow dark ambient underscore for a lonely stone chamber: low drone, bowed cello, sparse harp, a pendulum tick, a faint choir |
| `music-deep` | 60 s | shifts 5 to 9 and the climb | tense dark ambient: pulsing low strings, a heartbeat kick, glass harmonica, tolling bells |
| `music-battle` | 60 s | the Rally | epic heroic dark fantasy battle theme: war drums, low brass ostinato, a choir |
| `music-end` | 40 s | the ending | bittersweet, hopeful orchestral resolution: solo horn, strings, harp, a rising choir |

Effects (each about 5 credits): `portal` (a soul arrives), `admit` (a stamp and a chime, with `steps`), `refuse` (a stamp
and the portal's suction), `chain` and `snap` (straining, and a link breaking), `coin`, `paper` (a question), `bell` and
`snuff` (a shift ends), `gong` (a wrong call, a failed shift), `chime` (a quest met, a win), `steps` (the climb), `hit`
and `lull` (the Rally). Music ran about 900 credits a minute; the whole job came to about 5,900 credits.

The game decodes the effects into `AudioBuffer`s, plays the music through `<audio>` elements routed into a gain node (so
`lib/page-audio.js` still silences a hidden tab) with a crossfade between themes, and falls back to a few Web Audio tones
for any effect that fails to load.

## Rebuilding

Keep the raw renders out of the repo (about 45 MB). With them in a folder, and the music and effects downloaded as
`music-*.mp3` and `sfx-*.mp3` into another:

```bash
python3 -I game-155/dev/art/export.py RAW
sh game-155/dev/audio-process.sh RAW_AUDIO
```
