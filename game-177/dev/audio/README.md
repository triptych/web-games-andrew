# WYRM ROM: audio

All music, sound effects and the voice in `game-177/audio/` were generated with ElevenLabs (the ElevenLabs MCP) and
cleaned up by `process.py`. `js/audio.js` keeps a small Web Audio synth for every sound, used whenever a file has
not loaded (offline, blocked, or still downloading), so the game is never silent and never waits on a file.

| Kind | Model | Files |
|---|---|---|
| Music | `eleven_music_v2_5`, instrumental | `music-desktop`, `-dungeon`, `-boss`, `-deep` (loops), `-ending` |
| Effects | `eleven_text_to_sound_v3` | 33 × `sfx-*.mp3` |
| Voice | `eleven_v4`, voice "Grimblewood Thornwhisker" (`ouL9IsyrSnUkCmfnD02u`) | 12 × `vo-dot-*.mp3`, Old Dot |

50 files, 3.9 MB. Every prompt, duration and setting sent is in `prompts.json`.

## Old Dot's voice

Old Dot's twelve lines were recorded as **one take** (`dot-all.mp3`), the lines separated by `[long pause]` tags, so
the voice stays the same from line to line and it costs one generation. `process.py` cuts the take at its long
silences (at least 0.9 s) and refuses to write the voice lines unless it finds exactly eleven of them. The line names, in
take order, are `LINES` in `process.py`; they match the `vo` names in `DOT` (`js/sim/data.js`).

## Processing

```bash
python3 -I game-177/dev/audio/process.py RAW_DIR
```

`RAW_DIR` holds `music-*.mp3`, `sfx-*.mp3` and `dot-all.mp3` as downloaded. Needs ffmpeg.

- Music: loudness-normalised to -18 LUFS, a 0.2 s fade in, a fade out (2 s on the loops so the seam is soft), 80 kbps
  stereo.
- Effects: leading and trailing silence removed, normalised to -16 LUFS, 96 kbps mono.
- Voice: cut, trimmed, normalised, 64 kbps mono.

Adding a sound: generate it, drop it in `RAW_DIR`, run the script, add its name to `SFX` (or `MUSIC`) in
`js/audio.js` and a synth fallback in `synthFallback()`. `dev/simtest.mjs` checks that every name in those lists has a file.

## Credits

About 9,270 ElevenLabs credits were spent on the game in all, images and audio together.
