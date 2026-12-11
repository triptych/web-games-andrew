# SUPERNOVA SQUADRON audio

Everything in `audio/` came from ElevenLabs, one take each. The exact music and effect prompts are in
[prompts.json](prompts.json); the voice takes are built from the script by [voices.mjs](voices.mjs).
`js/audio.js` falls back to small Web Audio synth sounds for any effect that fails to load.

## Music (`eleven_music_v2_5`, instrumental)

| file | length | prompt, in short |
|---|---|---|
| title | 60 s | heroic Saturday-morning cartoon space theme: brass fanfare, synth bass, 80s gated drums, 150 BPM |
| stage1 | 120 s | upbeat sunny arcade stage music: synth arpeggios, slap bass, brass stabs (sectors 1–3) |
| stage2 | 120 s | darker, urgent minor-key synthwave for the last two sectors |
| boss | 90 s | over-the-top boss battle: taiko and rock drums, menacing low brass, choir |
| victory | 50 s | triumphant orchestral and synth fanfare for a sector clear and the ending (plays once) |

## Effects (`eleven_text_to_sound_v2`)

shot, boom-s, boom-l, boss-die (a chain of explosions), powerup, hurt (shield hit), bomb, warning (klaxon), 1up,
clear (wave stinger), nova (the beam charging and firing), laser (a boss laser), die (the player's ship), medal and
roar (a boss). Grazes, combo pips, the scene typewriter and the menu clicks are synthesized.

## Voices (`eleven_v4`)

| speaker | voice | delivery |
|---|---|---|
| Pip | Candy | `[excited, over a radio]`, or `[worried, urgent]` and `[cheering, overjoyed]` by the line's mood |
| Vorgoth | Final Boss | `[menacing, booming]` |
| Announcer | David - Sports Arena Announcer | `[shouting, hyped arena announcer]` |

`js/story.js` holds every line with a `vo` id. `node game-169/dev/audio/voices.mjs > takes.json` groups each
speaker's lines into takes of up to 13 lines, split evenly and joined by `[long pause]`: Pip reads three takes,
Vorgoth two and the announcer one. Generate each take's `text` with its `voice`, and save it as
`RAW/vo-<take>.mp3` (for example `vo-pip-1.mp3`).

## Processing

```bash
node game-169/dev/audio/voices.mjs > takes.json
python3 -I game-169/dev/audio/process.py RAW takes.json
```

RAW holds `music-<name>.mp3`, `sfx-<name>.mp3` and the voice takes. It needs ffmpeg.

- Music is normalised to -16 LUFS, with a fade at the end, at 80 kbps stereo.
- Effects have the leading silence removed and are capped at a set length per effect (a "half second" warp can
  come back three seconds long), normalised to -14 LUFS, at 96 kbps mono.
- Voices: each take is cut into its lines at the silences between them. The cut points are chosen by dynamic
  programming, so every clip's length best fits the length of its text; a dramatic pause inside a line loses to
  the real gap between lines. Each clip is trimmed, normalised to -16 LUFS, encoded at 64 kbps mono and named
  after its `vo` id. The script prints each clip's length against its text, so a bad split stands out.

A new line needs its own take (or a re-read of its speaker's take), then a run of `process.py`. `simtest.mjs`
fails if any line in the script has no clip.
