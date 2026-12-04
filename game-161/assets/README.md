# Little Caldera media

Everything here is optional: the game has a Web Audio synth for every sound and an emoji for every portrait, and uses these files when they load.

- `audio/manifest.json` lists `sfx`, `voice` and `music` as name → path under `audio/`. Voice names are `<speaker>-<line>` (`sky-meet`, `rival-warn`); music names are `island` and `rival`.
- `audio/voice/` (20 lines), `audio/sfx/` (9 effects), `audio/music/` (island 2:00, rival 1:00 loops): made with ElevenLabs. Voices are `eleven_v4` (Ayla for Cirra, Alden for Old Tidewick, Dolly for Mossmother Burr, Elowen for Fennel, Draconius for Ashmaw), effects `eleven_text_to_sound_v2`, music `eleven_music_v2_5`. Re-encoded with ffmpeg to mono 72 kbps (stereo 96 kbps for music). The generated victory sting was only 0.48 s, so `win` is left to the synth.
- `art/{sky,ocean,land,animals,rival}.webp`: 320 px square portraits, made with Nano Banana 2.1 through ElevenLabs and centre-cropped.

Credits: ElevenLabs (music, sound effects, voices, image generation).
