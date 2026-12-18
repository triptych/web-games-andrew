# DOTWAVE: music and sound effects

Every sound was made with **ElevenLabs** (one take each); the prompts, lengths and settings are in
[prompts.json](prompts.json). The game plays these files from `game-182/audio/` and falls back to a short synth tone
for any effect that fails to load.

| Kind | Model | Files |
|---|---|---|
| Music | `eleven_music_v2_5`, instrumental | `music-main` (100 bpm synthwave, 1:44 loop) and `music-overdrive` (128 bpm outrun, 0:34 loop) |
| Effects | `eleven_text_to_sound_v3` | 16: click, select, build, rotate, upgrade, research, sell, deny, bank, fuse, discover, overdrive, charged, order, reboot, mode |

```bash
python3 -I game-182/dev/audio/process.py RAW_DIR   # needs ffmpeg and numpy; RAW_DIR holds music-*.mp3 and sfx-*.mp3
```

[process.py](process.py) writes `game-182/audio/`:

- **Music** ends with a fade-out on every ElevenLabs track, so each loop is cut before it. The script finds the
  tempo from the autocorrelation of the onset envelope, makes the loop a whole number of bars long from 8 s in,
  nudges the end until the onsets before it match those before the start, and crossfades the last 2 s into the
  start. Loudness is normalised to -18 LUFS with one fixed gain (two-pass `loudnorm`), so the seam has no level
  jump. 96 kbps stereo.
- **Effects** are trimmed of silence at both ends, normalised to -16 LUFS and encoded at 96 kbps mono.

## How the game uses them ([js/audio.js](../../js/audio.js))

- Nothing loads until the first tap or key, when the effects load first, then the music.
- **Adaptive music.** `main` plays while the line runs. In PLACE mode, while production is paused, a low-pass filter
  closes so the music drops back behind the board. Overdrive crossfades to `overdrive` for as long as the boost lasts.
  Loops play as `AudioBufferSourceNode`s between their first and last audible samples, skipping the MP3 padding.
- **Deliveries** play `bank` pitched to a C-minor pentatonic step per color (white lowest, spectrum highest), so a
  busy factory plays a little melody; fused colors sparkle with `fuse` instead. Each effect has a short repeat guard.
- The ♫ button cycles **music and effects → effects only → off**, remembered in `localStorage` (`dotwave.sound`).
  Audio is suspended in a hidden tab (`lib/page-audio.js`) and kept alive on iOS (`lib/ios-audio.js`).
