# Mad Lab Mash-Up — ElevenLabs audio

The lab and battle loops and victory fanfare ship as local MP3s in [audio/](../../audio/).
The game needs no credentials. [Web Audio](../../js/audio.js) provides the effects, dialogue chirps and fallback music.

## Music: ElevenLabs Music 2.5

To regenerate from the repo root (Node 22+, Python with `imageio-ffmpeg`):

```sh
npm ci --prefix game-183/dev
node --env-file=.env game-183/dev/generate.mjs waltz battle victory
python game-183/dev/audio/process.py
```

Generation spends credits only for missing takes in `dev/raw/`. Keep the key outside publicly served
directories. The processor crossfades 28 bars of each 60-second take, preserves the one-shot fanfare
and normalizes all three to -18 LUFS, 96 kbps stereo. Check timing before replacing the shipped loops.

| `AUDIO.music.*` | Prompt |
|---|---|
| lab | Spooky-cute Halloween waltz in A minor, 3/4, 100 bpm, celesta and music box melody, pizzicato strings, soft pump organ, a little theremin, playful and cosy, instrumental |
| battle | Bouncy goofy monster march, 132 bpm, tuba and bassoon bassline, xylophone and kazoo-like lead, snappy snare, comedic and energetic, instrumental |
| victory | Short triumphant cartoon fanfare, brass and glockenspiel, 6 seconds, ends on a big major chord |

## Optional future effects: `eleven_text_to_sound_v3` (~28 credits for one take)

Trim each to its first hit, 96 kbps mono. `AUDIO.sfx.<name>` takes a list (a random one plays).

| name | Prompt |
|---|---|
| hit | cartoon bonk, soft rubbery thud, short |
| crit | big cartoon wallop with a spring boing, short |
| miss | quick whoosh, a swish of cloth, short |
| pop | comedic balloon pop with a squeaky deflate and a sprinkle of sparkles |
| zap | crackling electric zap, tesla coil burst, rising whine, one second |
| harvest | bright magical chime, three ascending notes, sparkly |
| stitch | quick zipper-like stitching sound, cartoon sewing machine, short |
| level | bubbling potion gulp then a glittery level-up arpeggio |
| quest | short goofy fanfare, kazoo and bells, celebratory |
| scrap | junk clatter into a metal bucket, short |
| lose | sad trombone wah-wah, short |
| win | cartoon crowd cheer and a cymbal crash, short |
| click | soft wooden UI tick |

## Voices: `eleven_v4` (optional; ~1 credit per character)

Pick from `creative_list_voices` with `use_cases: ['characters_animation']`: a bright, quick young woman for **Ivy**,
an excitable elderly British-ish man for **Doctor Fizzlebottom**. One take per character holding all their lines from
`TALK` in [js/sim/data.js](../../js/sim/data.js), separated by `[long pause]`; split at the pauses (or transcribe with
`creative_transcribe_audio` and cut at the timed pauses, game-134). 64 kbps mono, `AUDIO.voice['<who>-<line id>']`.
Play one voice line at a time, only for the intro, quest and ending lines, with its own volume slider (Settings →
Voices is already there).
