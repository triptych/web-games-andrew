# Mad Lab Mash-Up — generated audio (ElevenLabs), the plan

**Status: not generated yet** (the download host `elevenlabsusercontent.com` was refused by the session's proxy). The
game plays its own Web Audio music and effects ([js/audio.js](../../js/audio.js)); each file below replaces its synth
part only once it is listed in [audio/manifest.js](../../audio/manifest.js), and the synth covers anything that fails.

All generations go on the game's flow, **Mad Lab Mash-Up (game-183) assets** (`7XAPJGitlgEN7v1hmlu4`), one take each
(`generations_count: 1`).

## Music: `eleven_music_v2_5`, instrumental, 60 s (~900 credits each)

Add the node with `creative_add_flow_node` and `model_parameters: { duration_seconds: 60, instrumental: true }`, then
`creative_run_flow_nodes`. Cut a seamless loop (bar-aligned crossfade, game-182's `dev/audio/`), 80 kbps stereo.

| `AUDIO.music.*` | Prompt |
|---|---|
| lab | Spooky-cute Halloween waltz in A minor, 3/4, 100 bpm, celesta and music box melody, pizzicato strings, soft pump organ, a little theremin, playful and cosy, instrumental |
| battle | Bouncy goofy monster march, 132 bpm, tuba and bassoon bassline, xylophone and kazoo-like lead, snappy snare, comedic and energetic, instrumental |
| victory | Short triumphant cartoon fanfare, brass and glockenspiel, 6 seconds, ends on a big major chord |

## Effects: `eleven_text_to_sound_v3` (~28 credits for one take)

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
