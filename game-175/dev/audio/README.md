# MIDWAY MORTIS audio

Everything in `audio/` came from ElevenLabs, one take each. The exact music and effect prompts are in
[prompts.json](prompts.json); the voice takes are built from the script by [voices.mjs](voices.mjs).
`js/audio.js` falls back to small Web Audio synth sounds for any effect that fails to load.

## Music (`eleven_music_v2_5`, instrumental)

| file | length | prompt, in short |
|---|---|---|
| title | 60 s | eerie, out-of-tune steam calliope waltz with a rusty music box |
| wave | 120 s | frantic detuned calliope circus march, oompah tuba, 150 BPM (every show) |
| boss | 90 s | twisted big-top fanfare with pipe organ and choir (the teddy and Bleak) |
| shop | 60 s | music box, glass harmonica and accordion: Madame Zola's tent (the skill tree) |
| ending | 50 s | the calliope waltz made warm, with strings and a wordless choir (plays once) |

## Effects (`eleven_text_to_sound_v2`)

pop (the cork gun), hit, kill-s, kill-l, ticket, cascade (the jackpot), drop (a creep out of the chute), legs (a
creep sprouting legs), hurt, die, bell (the high striker), clear, buy, hammer, fire, laugh (Bleak), souls, roar (the
machine waking, a boss), prize, zap (the crystal ball) and ring (ring toss). Menu clicks are synthesized.

## Voices (`eleven_v4`)

| speaker | voice | delivery |
|---|---|---|
| Ringmaster Bleak | Percival - Gothic Storyteller | `[theatrical, mocking carnival barker]`, varied by mood |
| Madame Zola | Enchantress | `[warm, mysterious, gentle]`, varied by mood |

`js/story.js` holds every line with a `vo` id. `node game-175/dev/audio/voices.mjs > takes.json` groups each
speaker's lines into takes of up to 12 lines joined by `[long pause]`: Zola reads two takes and Bleak three.
Generate each take's `text` with its `voice` and save it as `RAW/vo-<take>.mp3` (for example `vo-zola-1.mp3`).

## Processing

```bash
node game-175/dev/audio/voices.mjs > takes.json
python3 -I game-175/dev/audio/process.py RAW takes.json
```

RAW holds `music-<name>.mp3`, `sfx-<name>.mp3` and the voice takes. It needs ffmpeg.

- Music is normalised to -16 LUFS, with a fade at the end, at 80 kbps stereo.
- Effects have the leading silence removed and are capped at a set length per effect, normalised to -14 LUFS, at
  96 kbps mono.
- Voices: each take is cut into its lines at the silences between them, the cut points chosen so every clip's
  length best fits its text. Each clip is trimmed, normalised to -16 LUFS, encoded at 64 kbps mono and named after
  its `vo` id.

A new line needs its own take (or a re-read of its speaker's take), then a run of `process.py`. `simtest.mjs`
fails if any line in the script has no clip.
