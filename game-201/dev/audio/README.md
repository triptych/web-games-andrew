# Music and voices

Made with ElevenLabs on 2026-12-31. `make.py` (ffmpeg, numpy, scipy; about 20 s) turns `raw/` into `game-201/audio/*.mp3` and `js/voices.js`. The original takes are in git, in `raw/`; their links have expired. `battle2` and `boss2` were made through fal (`elevenlabs/music/v2.5`).

| Files | What |
|---|---|
| `bgm-title`, `-day`, `-battle`, `-boss`, `-carnival` | `eleven_music_v2_5`, 48 to 66 s each, cut to a loop of 29 to 57 s |
| `bgm-gala` | 50 s, plays once |
| `v-<girl>` | `eleven_v4`, one take of five lines: her skill, two more for an Encore, being knocked out, joining |

Asking for "a seamless loop" does not give one. `make.py` looks for two moments that sound alike, crossfades the piece between them into itself, and leaves a little music on both sides so that the padding of an mp3 is never heard.

Voices: Bella is Ayla, Sylvie is Elowen, Mimi is Milly, Pip is Lulu Lollipop, Luna is K, Roxy is Emma, Choco is Libby, Mei is Yu (a native speaker of Cantonese), Anaya is Mahira J (Indian English). All are from the ElevenLabs voice library.
