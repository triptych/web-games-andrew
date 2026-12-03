# Audio (ElevenLabs)

Everything in `assets/audio/` came from ElevenLabs flow nodes, one generation each:

- **Music** (`eleven_music_v2_5`): `music-title` (40 s, 140 bpm synthwave theme), `music-battle` (60 s, 150 bpm loop),
  `music-boss` (40 s, 160 bpm, ominous), `music-hiscore` (10 s fanfare, plays once).
- **Effects** (`eleven_text_to_sound_v3`, 0.5–2.5 s): `sfx-laser`, `pop`, `boom`, `mushroom`, `build`, `upgrade`, `coin`, `rail`,
  `arc`, `mortar`, `cryo`, `bomb`, `death`, `powerup`, `gold`, `bossroar`, `ui`, `wave`, `spider`.
- **Announcer** (`eleven_v3`, voice "Genie - Hilarious Sidekick Voice", tags `[booming] [game show host]`): one 19-second take
  of eight lines separated by pauses, cut at the word timestamps ElevenLabs returned → `voice-insertcoin`, `getready`,
  `waveclear`, `boss`, `gameover`, `highscore`, `perfect`, `tower`.

`dev/audio/raw/` holds the originals (the signed download links expire within hours, so keep these).
`./dev/audio/process.sh` (from `game-159/`, needs `ffmpeg`) re-encodes them: music to 112 kbps stereo mp3; effects to 80 kbps mono
mp3, loudness-normalised and trimmed; the announcer cut with `-ss/-to`. If a cut sounds clipped, change the times in the
script (they come from the take's `words[]` timestamps).

The game never needs these files to run: `js/audio.js` has a Web Audio synth for every effect, and the announcer simply stays
quiet if a file is missing.
