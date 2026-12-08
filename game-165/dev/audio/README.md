# LEXEUM — the sound (ElevenLabs)

All audio in `../../audio/` was generated on ElevenLabs (the Creative flow "LEXEUM game audio") on 2026-12-08, one
take each. The prompts and settings are in [prompts.json](prompts.json).

| File | Model | Length | Use |
|---|---|---|---|
| `music-title` | `eleven_music_v2_5`, instrumental | 60 s loop | title screen |
| `music-explore` | same | 90 s loop | while playing, under the room tone |
| `music-dawn` | same | 30 s | the ending (plays once) |
| `sfx-ambience` | `eleven_text_to_sound_v2`, loop on | 20 s loop | the museum's room tone while playing |
| `sfx-tile`, `-word`, `-learn`, `-bad`, `-bag`, `-sweep` | `eleven_text_to_sound_v2` | 0.1–2 s | the board |
| `sfx-steps`, `-take`, `-page`, `-match`, `-meow`, `-door`, `-clock`, `-stone`, `-dome`, `-lens`, `-case`, `-golden`, `-unlock` | same | 0.5–4 s | the story |

About 2.2 MB in all, after [process.py](process.py): music is loudness-normalised (-18 LUFS), faded at the seam and
encoded at 80 kbps stereo; effects are trimmed of silence, normalised and encoded at 64 kbps mono; the room tone is
only normalised (quieter, -24 LUFS) so its loop seam survives.

```bash
python3 -I game-165/dev/audio/process.py RAW_DIR   # RAW_DIR holds music-*.mp3 and sfx-*.mp3 named as above
```

## Fallbacks

[js/audio.js](../../js/audio.js) decodes the effects into Web Audio buffers on the first touch or key. Until one has
loaded (or if it can't, on a `file://` page) a small synthesized stand-in plays instead: a click, a thud or a
chime. `bump` (walking into a wall, a wrong password) is always synthesized. The music is an `<audio>` element, so
`../lib/page-audio.js` pauses it in a hidden tab.
