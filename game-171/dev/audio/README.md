# One More Spin: the audio (ElevenLabs)

The music, effects and voices in `../../audio/` were generated with ElevenLabs on 2026-12-12 (flow "One More Spin
audio"), one take each. `process.py` (needs ffmpeg) processes them:

```bash
python3 -I game-171/dev/audio/process.py RAW     # RAW holds music-*.mp3, sfx-*.mp3, vo-*.mp3 as downloaded
```

The script does five things:

- Normalises loudness and trims silence.
- Fades the loop seam of each music track.
- Cuts each voice take into its lines.
- Leaves the two loops (`sfx-waves`, `sfx-reels`) at full length, quieter.
- Encodes the files: music at 80 kbps stereo, effects at 96 kbps mono, voices at 64 kbps mono.

The result is 48 files, 4.6 MB. ElevenLabs returns word timings with every speech take, so the cut points between
lines (`CUTS` in `process.py`) come from those timings. Each cut sits in the middle of the gap between one line's last
word and the next line's first, and snaps to the nearest detected silence. The clip lengths were checked against the
timings.

Spend: about 3,400 credits (music ~2,360, voices ~910, effects ~85).

`js/audio.js` decodes effects and voices into AudioBuffers. Music plays through `<audio>` elements routed into a gain
node, so `lib/page-audio.js` still silences a hidden tab, with a crossfade between themes. Anything that fails to load
falls back to a small Web Audio synth. Voices have their own volume slider and never overlap.

## Music (`eleven_music_v2_5`, instrumental)

| File | Length | Plays | Prompt (abridged) |
|---|---|---|---|
| `music-title` | 60 s | title, how to play | Haunted sea shanty waltz: a detuned antique music box and a lonely concertina, a slow minor-key melody in 3/4, bowed double bass, a distant foghorn, creaking timbers. |
| `music-play` | 90 s | the machine | Eerie, hypnotic: an out-of-tune music box and celesta play a slow minor-key shanty, accordion drones, pizzicato bass, clockwork ticking, waves, a faint ghostly choir pad, 84 bpm. |
| `music-memory` | 60 s | a memory, the final choice | A sad, tender lament: solo fiddle and cello play a slow Celtic sea air over soft harp, distant waves and wind. |
| `music-haunt` | 45 s | while a haunting is armed | Tense ghostly underscore: low droning cellos, glass harmonica, a whispering wordless choir, creaking timbers, a storm brewing, no drums. |
| `music-end` | 60 s | the free ending | Bittersweet, hopeful dawn: a solo fiddle sings the shanty once more, then strings and harp resolve it into a major key, gulls and calm waves. |

## Effects (`eleven_text_to_sound_v2`)

`sfx-lever` (the brass lever pulled), `sfx-reels` (a 3 s loop of the reels whirring), `sfx-stop` (a reel locking),
`sfx-coins` (coins into the tray), `sfx-jackpot` (a ship's bell three times and a flood of coins), `sfx-letter` (paper
and a wax seal cracking), `sfx-curse` (a ghostly hiss and chains), `sfx-haunt` (a cold moaning whoosh), `sfx-possess`
(frost crackling over glass), `sfx-storm` (thunder and rain), `sfx-tithe` (a wave over planks, coins sinking),
`sfx-whisper` (a woman singing far across the water), `sfx-flip` (a coin flicked and landing), `sfx-sink` (a coin
plopping into deep water: the gamble lost), `sfx-hold` (a brass latch), `sfx-waves` (a 15 s loop of waves under the
pier, under everything), `sfx-bell` (one ship's bell in fog: a memory opens), `sfx-rescue` (coins slid across a
counter with a sigh).

## Voices (`eleven_v4`, audio tags for delivery)

One take per batch, with every line separated by `[long pause]`. The text of every line is in
`js/sim/data/story.js` (`BARKS`, `MEMORIES`, `FINAL`, `ENDINGS`); each entry's `vo` names its clip.

| Take | Voice | Lines |
|---|---|---|
| `vo-captain-barks` | Matthew Schmitz – Old Pirate Captain | The 14 barks: greet, win, bigwin, offer, gamblewin, gamblelose, collect, curse, letter, rescue, possess, storm, tithe, whisper. |
| `vo-captain-story` | the same | The seven memories he tells (`ezra-m1` … `ezra-m7`), the final choice (`ezra-final`) and the bound ending (`ezra-bound`). |
| `vo-maren` | Emily – Soft & Sweet | Maren's last letter (`maren-m8`) and the free ending (`maren-end`). |
