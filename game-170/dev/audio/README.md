# The Trapped Apprentice — audio

All music, effects and voices are ElevenLabs. They were made on one flow with the `creative_*` tools, one take
each (`generations_count: 1`), and normalised by [process.py](process.py). [js/audio.js](../../js/audio.js) plays
them: music through `<audio>` elements into a gain node with a crossfade, and effects and voices as decoded
buffers. Anything that fails to load falls back to a Web Audio synth (`THEMES` for music, a tone recipe per
effect). Voices have their own volume slider.

## Music: `audio/music/` (`eleven_music_v2_5`, instrumental)

Encoded at 96 kbps stereo, −20 LUFS, with a 1.5 s fade in and a 3 s fade out. The player loops a track by fading
it out and in again, so its ends are soft.

| File | Length | Plays | Prompt (abridged) |
|---|---|---|---|
| `title.mp3` | 80 s | title screen | Gothic fairy-tale waltz: music-box and celesta melody over pizzicato strings and a low cello, harpsichord accents, a wordless ghostly pad, 3/4, ~84 bpm |
| `tower.mp3` | 90 s | floors 10–8 | Curious, lightly eerie: plucked harp and celesta, a woody clarinet, brushed frame drum, pizzicato, ~90 bpm |
| `deep.mp3` | 90 s | floors 7–4 | Darker and colder: glass harmonica, slow harp arpeggios, low strings, distant bells, a faint music-box motif, ~80 bpm |
| `depths.mp3` | 90 s | floors 3–1 | Solemn, quietly tense: low cello ostinato, ticking clockwork percussion, a soft organ drone, harpsichord counter-melody, ~76 bpm |
| `night.mp3` | 90 s | nights, gifts, mornings | Cosy hearthside: nylon-string guitar, felt piano, a gentle cello, tender and bittersweet, 66 bpm |
| `memory.mp3` | 75 s | the memory scenes and the letter (`@music memory`) | Hazy reverbed piano, celesta, a warm string pad, like a half-remembered lullaby |
| `ending.mp3` | 120 s | the ending | Starts with solo piano and harp, strings swell, a French horn melody, chimes and bells, a warm full-orchestra climax and a quiet close |

Every prompt ended "even energy from start to end so it loops cleanly. Instrumental only, no vocals." The ending
track was the exception and asked for a build instead.

## Effects: `audio/sfx/` (`eleven_text_to_sound_v2`)

Encoded at 96 kbps mono, −16 LUFS, with a 40 ms fade out. `prompt_influence` was 0.6 for the short UI sounds and
0.5 for the rest.

| File | Prompt |
|---|---|
| `push` | A short scrape of a heavy stone block pushed one step across a stone floor |
| `slide` | A quick short swoosh of sliding across smooth ice with a light scrape |
| `flip` | A small glowing glass rune tile flipping over with a soft glassy chime |
| `pour` | Liquid pouring briefly from one glass alchemy flask into another |
| `click` | A small brass mechanism clicking neatly into place |
| `turn` | A heavy brass ring dial rotating one notch with a ratcheting clockwork sound |
| `bump` | A soft dull thud of bumping into a stone wall |
| `caught` | A sudden short ghostly shriek and a cold whoosh, a ghost catches you, spooky but not gory |
| `solved` | A magical lock unlocking with a satisfying heavy clunk, followed by a bright sparkling chime arpeggio |
| `found` | Finding a small treasure: a tiny sparkle and a light jingle of trinkets |
| `page` | Turning a single page of an old thick parchment spellbook |
| `chime` | A single soft warm magical chime, clear and gentle (hints) |
| `stairs` | Light footsteps going down a stone spiral staircase, echoing |
| `heart` | A soft fluttering heartbeat with a gentle warm harp sparkle (romance, gifts) |
| `stone` | A large stone statue cracking open and crumbling (filling a pit; Bryony's release) |
| `fire` | A cold iron furnace roaring back to life (Cinder's release) |
| `bells` | Several old bronze tower bells ringing together in a stone belfry (Vesper's release) |
| `ghost` | An eerie soft ghostly female sigh drifting past on a cold wind (Lenore) |
| `ice` | A block of ice cracking and shattering, then a glassy shimmer of frost (Nerys's release) |
| `power` | A shimmering rising swell of chimes and a harp glissando with a soft warm whoosh (a power granted) |

## Voices: `audio/voice/` (`eleven_v4`)

47 clips at 64 kbps mono. A line in the story data written `who*: text` (or `who.expr*: text`) is voiced. Every
guardian's release and power lines are voiced, plus a few key lines each, and Orrin's memories and letter. No
voiced line uses `{name}`, because the player's name can't be recorded. Each speaker was one take holding all
their lines separated by `[long pause]` ([lines.mjs](lines.mjs) prints it).
[split-voices.py](split-voices.py) cuts the take at its N−1 longest silences and names each clip
`voiceKey(who, text)` ([js/voice-key.js](../../js/voice-key.js)). Editing a line's text orphans its clip, which is
on purpose: the line then plays unvoiced.

| Character | Voice (from `creative_list_voices`) | Voice id | Lines |
|---|---|---|---|
| Cinder, hellhound | Ruby B | `jUPSOpRcPt8GMPsWx5fy` | 8 |
| Vesper, bat scholar | Annie | `bjoUrk7s2fY9cu2u67KF` | 8 |
| Lenore, banshee | Izumi | `cENJycK4Wg62xVikqkaA` | 8 |
| Nerys, frost sea demon | K | `s2uzisFuqsY1HHe8wLTA` | 8 |
| Bryony, oni gardener | Georgia K | `h5EerLZbdVHFXe9rEGjM` | 8 |
| Orrin, the teacher | Eldrin | `LvmvHEBEmMJBJw9UuhwO` | 7 |

## Rebuilding

```bash
node game-169/dev/audio/lines.mjs cinder                  # the text of Cinder's take
python3 -I game-169/dev/audio/process.py RAW_DIR          # needs ffmpeg and node
```

`RAW_DIR` holds `m-<id>.mp3`, `s-<id>.mp3` and `v-<who>.mp3`. The script writes music and effects, then runs
`split-voices.py` into `audio/voice/`. Check its seconds-per-character column: a clip far off the others is a bad
cut.
