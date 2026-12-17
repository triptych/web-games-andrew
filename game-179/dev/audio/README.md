# LANTERNFALL sound (ElevenLabs)

All of the game's music, sound effects and voices come from the **ElevenLabs** connector. `js/audio.js` plays them,
and code-made Web Audio tones stand in for any file that fails to load.

| What | Model | Files |
|---|---|---|
| Music | `eleven_music_v2_5`, four cues of about 60–75 s | `music_orbit` (the ship), `music_expedition` (the surface), `music_storm` (storms, the dark endings), `music_ending` |
| Sound effects | `eleven_text_to_sound_v2` | 18 effects: pistol, shotgun, rifle, lance, blaster, hit, hurt, die, skitter, roar, spit, explode, thunder, pickup, heal, alarm, pod, dropship. Plus `wind` and `hum` loops, kept untrimmed |
| Voices | `eleven_v4`, one take per character, with premade voices | Dr. Okafor (8 lines), Yuki Brandt on comms (8), Director Varga (6), Captain Sable (6) |

Each character's lines were generated as a single take. `encode.py` cuts the take at the middle of each silence between
lines, using cut points read from the word timings, so one generation gives a character's whole part. `js/sim/story.js`
names the clip for each comms beat (`vo: 'vo_okafor_2'`). Every line is also written on screen, so the game reads fine
muted.

| File | What |
|---|---|
| `gen_ids.json` | ElevenLabs generation id → name |
| `fetch.py` | Downloads the generations listed in a saved `creative_get_flow_run_status` result into `raw/`. The links expire, so run it promptly |
| `encode.py` | `raw/` → `../../assets/audio/` with ffmpeg. Music at 80 kbps stereo, normalised to −18 LUFS. Effects at 96 kbps mono, silence-trimmed, −16 LUFS. Voice lines cut from each take at 64 kbps mono |
| `raw/` | The original downloads. Git-ignored |

```bash
cd game-179/dev/audio && python3 fetch.py status.json && python3 encode.py
```

Spend, in ElevenLabs credits:

| Item | Credits |
|---|---|
| Music | ≈ 2,020 |
| Effects | ≈ 80 |
| Voices | ≈ 1,075 |
| A Varga take that failed | ≈ 270, possibly charged |

The failed Varga take used a community voice that its owner had since disabled. It was redone with a premade voice.
