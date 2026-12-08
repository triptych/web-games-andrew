# Lanterns of the Deepwood: music, effects and voices

Every sound was made with **ElevenLabs**; the prompts are in [../art/prompts.mjs](../art/prompts.mjs)
(`MUSIC`, `SFX`, `VOICES`, `INTRO_VOICES`). The game plays these files and falls back to Web Audio synthesis in code for any
that fail to load, so it is never silent.

| Kind | Model | Files |
|---|---|---|
| Music | `eleven_music_v2_5`, instrumental | `music-hub` (Oakhaven), `music-ruins`, `music-caverns`, `music-heart` (one per depth), `music-boss`, and the `music-victory` stinger |
| Effects | `eleven_text_to_sound_v2` | 27: swing, swing3 (the combo's spin), hit, heavy, clank, fire, frost, spark, dash, leap, hurt, coin, pickup, loot, chest, slime, goblin, gears, wisp, levelup, potion, beacon, roar, stairs, click, anvil, telegraph |
| Voices | `eleven_v4` | four lines each for Mother Fennick ("Grandma Muffins Oxley"), Brun ("Nick - Deep, Warm & Confident") and Pip ("Álfwyn - Excitable & Squeaky"), all from the ElevenLabs voice library; plus two lines each for the opening talk (`intro-<who>-<0|1>`, one clip per line) |

Each villager was recorded as one take with a long pause between lines; [takes.json](takes.json) holds each line's
start and end in seconds, copied from the word timings ElevenLabs returns with the take, so the cut never depends
on guessing silences.

```bash
python3 -I game-166/dev/audio/process.py RAW_DIR         # needs ffmpeg; RAW_DIR holds music-*.mp3, sfx-*.mp3, vo-*.mp3
python3 -I game-166/dev/audio/process.py RAW_DIR intro   # only the opening talk: intro-*.mp3
```

[process.py](process.py) writes `game-166/audio/`: music normalised to -18 LUFS at 80 kbps stereo (looping tracks
get a soft fade at both ends so the seam is quiet), effects trimmed and normalised to -16 LUFS at 96 kbps mono,
and each voice line trimmed, normalised and encoded mono at 64 kbps as `vo-<who>-<n>.mp3`. The opening talk's clips were generated one line each, so
`intro` only trims silence at both ends and normalises them the same way.

## How the game uses them (js/audio.js)

- **Adaptive music.** Each track plays through its own gain into a low-pass filter. While no foe is hunting you
  the filter sits low and the music is soft and far away; as foes notice you it opens up, and a boss fight
  crossfades to `music-boss`. Beating a boss plays the victory stinger.
- **Voices duck the music** while a villager speaks.
- **Effects** are decoded once; hits and pickups get a little random pitch so repeats don't sound identical, and
  the same effect can't restart within a few hundredths of a second.
- Sound, Music and Voice volumes and a Mute switch are in Settings; audio is suspended in a hidden tab.
