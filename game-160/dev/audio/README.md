# Hazelmoor audio (ElevenLabs)

All sound in `assets/audio/` was made with ElevenLabs; `js/audio.js` plays it and keeps a small Web Audio version of
every sound as a fallback, so the game is never silent if a file fails to load.

| Folder | Model | What |
|---|---|---|
| `music/` | Eleven Music v2.5 | `title`, `meadow`, `forest`, `shore`, `night`, `cave`: 90–120 s instrumental loops |
| `sfx/` | Sound Effects v2 | `pick rare brew grind discover level quest heart sleep splash hoot chime door` |
| `voice/` | Eleven v4 TTS | `<who>-hello` and `<who>-love` barks for the seven speaking characters |

Voices (ElevenLabs voice library): Orrin – Elder Rowan · Elowen – Alea · Pip – Grimblewood Thornwhisker ·
Sylas – Bradley · Grubnik – Nib · Nerissa – Annie · Puck – Álfwyn.

Re-making them:

```bash
dev/audio/fetch.sh     # download every "name url" line in urls.txt into raw/ (signed links expire in hours)
dev/audio/process.sh   # raw/ → assets/audio/ (music stereo 96k with fades; sfx/voice mono, loudness-matched)
```

`raw/` and `urls.txt` stay out of git. The music prompts all start "Instrumental only, no vocals"; the title and meadow
tracks were run through Scribe to confirm they carry no words.
