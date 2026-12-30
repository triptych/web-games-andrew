# Sound

Everything was made with ElevenLabs on 30 December 2026: 7 pieces of music, 22 effects and 317 spoken lines.
The finished files are in `audio/music`, `audio/sfx` and `audio/vo`; the raw downloads go in `raw/`, which git ignores.
`js/synth.js` plays the same tunes and noises in code when a recording does not load.

## Rebuild

1. `node game-198/dev/audio/takes.mjs` reads the scripts and writes `takes.json`: each character's lines, in takes of up to 22,
   with a mood tag where the mood changes and `[long pause]` between lines. `takes.mjs mari` prints the prompts.
2. Generate, then `WS=<workspace> get.sh` downloads the results (the links expire within a day).
3. `python3 game-198/dev/audio/process.py [music] [sfx] [vo]` levels, trims and cuts them, and writes `js/voices.js`. About 30 seconds; needs ffmpeg.
4. `node game-198/dev/simtest.mjs` fails if a spoken line has no clip, or a clip has no line.

A clip is named after its words ([voice-key.js](../../js/voice-key.js)), so a line you edit goes quiet instead of saying the old words.
Lines of only "..." have no clip on purpose. The narration and your own lines are not voiced.

## Cast (model `eleven_v4`)

| Character | Voice | Id |
|---|---|---|
| Mari | Georgia K | `h5EerLZbdVHFXe9rEGjM` |
| Isolde | Paula | `FrzKLwOr0y3qieiphjs2` |
| Tam | Ruby B | `jUPSOpRcPt8GMPsWx5fy` |
| Odette | Ophelia Rose | `FA6HhUjVbervLw2rNl8M` |
| Professor Oddlot | Alistair | `8JCUMl9Ev0c6NwL19LvI` |
| Mr Pell | Lord Alistair | `erjfZbWOeOlXoejyglLN` |
| Mrs Grubb | Harriet | `aAsWcN5jdLdiYG7Hq0YL` |

The classmates are adults, so voices described as young or child-like were ruled out.

## Music (`eleven_music_v2_5`) and effects (`eleven_text_to_sound_v2`)

Tunes: title, day, class, night, tender, tense, bright, 60 to 80 seconds each. Every prompt ended "Even energy from start to
end so it loops cleanly. Instrumental only, no vocals." The player crossfades each tune over its own beginning.

The lute is a recorded middle C and the glass a C three octaves above it (midi 60 and 96, measured); the charms game, the runes and the
beaker re-pitch them. Three effects came back almost silent when asked for "tiny" and "soft" sounds. Ask for a loud, close one and turn it down.
