# StoryCrafter — the audio (ElevenLabs)

The music and effects in `../../audio/` were generated with ElevenLabs on 2026-12-07 (flow "StoryCrafter game audio"),
one take each, and processed by `process.py` (needs ffmpeg):

```bash
node game-164/dev/audio/grab.mjs RESULT.json RAW     # a saved creative_get_flow_run_status result; names from sessions.tsv
python3 -I game-164/dev/audio/process.py RAW         # RAW -> ../../audio/*.mp3
```

Music is loudness-normalised (-18 LUFS), faded at the loop seam and encoded at 80 kbps stereo; effects are trimmed,
normalised (-16 LUFS) and encoded at 80 kbps mono. 38 files, 2.7 MB (1.0); 1.1 added four 60 s book themes, about 3,600 credits, each in its own flow. Spend: about 5,050 credits (music 4,500,
effects 33 × 17). The signed download links expire after a few hours, so grab results as soon as a run finishes.

## Music (`eleven_music_v2_5`, instrumental)

| File | Length | Plays | Prompt (abridged) |
|---|---|---|---|
| `music-title` | 60 s | title, the book | Music box and celesta waltz over pizzicato strings, clarinet, bassoon, harp, 92 bpm, "opening an old picture book by candlelight". |
| `music-village` | 60 s | the sticker book in a village | Recorder and fiddle folk tune, lute, accordion, hand drum, 104 bpm, calm, good to think to. |
| `music-stage` | 45 s | a tale playing out | Galloping strings, horn fanfares, timpani, glockenspiel, harp glissandi, 132 bpm, "a puppet theatre curtain rising". |
| `music-win` | 8 s | a quest done | Harp glissando, horns and strings swell into a warm chord, celesta and chimes. |
| `music-finale` | 50 s | the kingdom restored | Music box and harp building to full orchestra, horns and bells, a glowing last chord. |
| `music-stars` | 60 s | Starlight Voyages (1.1) | Analog synth pads, celesta and vibraphone, a theremin-like glide, harp, brushed drums, 100 bpm, "drifting past a moonbase". |
| `music-monsters` | 60 s | Moonlit Monsters (1.1) | Tiptoeing pizzicato, bassoon and tuba, harpsichord, theremin, soft organ, 96 bpm, "a monster tea party under the moon". |
| `music-pirates` | 60 s | Pirate Tides (1.1) | Squeezebox, fiddle, penny whistle, mandolin, 6/8 hand drums and upright bass, 108 bpm. |
| `music-multiverse` | 60 s | The Multiverse (1.1) | A music-box waltz passed between fiddle, retro synth, spooky harpsichord and accordion, harp and chimes, 100 bpm. |

## Effects (`eleven_text_to_sound_v2`)

Interface: `peel` (a sticker lifted), `place` (pressed down, a twinkle), `page`, `book`, `nope`, `craft` (a new
Element), `quest`, `spark` (magic restored), `travel`, `curtain` (the stage opens).

Stage, by the act verb of each scene (`js/audio.js` maps the verbs that share a sound): `cheer`, `roar`, `morph`,
`magic`, `wed`, `fight`, `boom`, `splash`, `fly`, `eat`, `gold`, `sleep`, `freeze`, `steal`, `grow`, `love`, `flee`,
`burn`, `laugh`, `cry`, `sail`, `dance`, `build`.

Prompts are in `sessions.tsv`'s order in the flow; each is one line asking for a short, cartoonish storybook sound.
