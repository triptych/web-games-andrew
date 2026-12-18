# Tideline — sound (ElevenLabs)

All music, ambience and effects were made with the ElevenLabs connector in the flow `WjUdZEqRzKalY4dlecUB`:
music with `eleven_music_v2_5`, everything else with `eleven_text_to_sound_v3` (one take each). [js/audio.js](../../js/audio.js)
plays them, and falls back to Web Audio tones and filtered noise for any file that fails to load.

| File | Prompt (abridged) |
|---|---|
| `music/walk.mp3` | Instrumental only. A calm, sunny, unhurried acoustic piece for a morning beach walk: fingerpicked nylon guitar, upright bass, light shaker, sparse glockenspiel, felt piano; about 76 bpm, major, no drum kit, no build-ups. |
| `music/evening.mp3` | Instrumental only. A warm, cozy, gently nostalgic evening piece for a seaside workshop at sunset: felt piano, cello pad, music box, harp arpeggios, tape warmth; about 66 bpm. |
| `music/amb-surf.mp3` | Gentle surf on a quiet sandy beach, small waves washing up the sand with soft foamy fizz, heard from the dry sand; no gulls, no wind, no people (a loop). |
| `music/amb-workshop.mp3` | Inside a small wooden beach hut in the evening: a wood stove crackling, a clock ticking, faint surf through a window (a loop). |
| `sfx/wave.mp3` | A small wave breaking close by, foam rushing up the sand with a fizzing hiss, then sliding back. |
| `sfx/step-dry.mp3`, `step-wet.mp3`, `step-water.mp3` | A bare footstep on soft dry sand / on wet packed sand / through ankle-deep water. |
| `sfx/pick-shell.mp3`, `pick-glass.mp3`, `pick-stone.mp3`, `pick-wood.mp3` | Picking up a shell (a light click and sand grains) / two pieces of sea glass clinking / a pebble tapped on a pebble / driftwood, a hollow knock. |
| `sfx/treasure.mp3`, `chime.mp3` | A small warm discovery chime; a shell-and-sea-glass wind chime (a first find). |
| `sfx/kneel.mp3`, `sketch.mp3`, `page.mp3`, `place.mp3` | Brushing sand away with fingertips / a pencil sketching / a journal page turning / a shell set down on a board. |
| `sfx/cork.mp3`, `door.mp3` | A cork pulled from an old bottle and a letter sliding out / a cabin door opening with a little bell. |
| `sfx/gull.mp3`, `sandpiper.mp3` | A herring gull calling twice / sandpipers peeping and flitting away. |

[process.sh](process.sh) turns the originals (`raw/*.mp3`, not in git) into `assets/audio/`: music as stereo 96k
with short fades, ambience as stereo 80k loudness-matched, effects as mono 80k with the leading silence trimmed and
loudness-matched. [fetch.sh](fetch.sh) downloads `urls.txt` (signed links that expire, so also not in git) into
`raw/`; [sessions.txt](sessions.txt) records each generation's session and node.

Open: the music was not listened to end to end here (only its length and loudness were checked).
