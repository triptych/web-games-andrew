# Audio

Generated with ElevenLabs (music and sound-effect nodes in one flow) and encoded with ffmpeg.

- Music (96 kbps stereo, looped): `music-title`, `music-puzzle-a`, `music-puzzle-b` (alternate by page), `music-freed` (plays once at the ending).
- Effects (64 kbps mono, loudness-normalised, silence trimmed): `sfx-place`, `rotate`, `erase`, `run`, `mix`, `deliver`, `jam`, `pagewin`, `unlock`, `turn`, `freed`.

`js/audio.js` plays them and falls back to a small synth if an effect file does not load.

Rebuild: `ffmpeg -i raw.mp3 -ac 2 -b:a 96k music-x.mp3` for music; `ffmpeg -i raw.mp3 -ac 1 -b:a 64k -af "loudnorm=I=-18:TP=-2,silenceremove=start_periods=1:start_threshold=-50dB" sfx-x.mp3` for effects.
