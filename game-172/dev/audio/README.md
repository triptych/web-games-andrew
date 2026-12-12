# Chrome Dragon Dice: the audio (ElevenLabs)

The music, effects and the dragon's voice in `../../audio/` were generated with ElevenLabs on 2026-12-12 (flow
"Chrome Dragon Dice audio"), one take each. `process.py` (needs ffmpeg) processes them:

```bash
python3 -I game-172/dev/audio/process.py RAW     # RAW holds music-*.mp3, sfx-*.mp3 and vo-dragon.mp3 as downloaded
```

It normalises loudness and trims silence, fades the loop seams of the music, cuts the voice take into its lines and
encodes music at 80 kbps stereo, effects at 96 kbps mono and voices at 64 kbps mono: 38 files, 2.9 MB. The voice take's
pauses did not separate the lines cleanly (the dragon breathes and growls between words), so it was transcribed with
`eleven_scribe_v1` (free) and the cut points (`TAKES` in `process.py`) sit between one line's last word and the next
line's first, snapped to the nearest silence.

Spend: about 2,050 credits (music ~1,425, voice ~560, effects ~50).

`js/audio.js` decodes the effects and voice lines into AudioBuffers. Music plays through `<audio>` elements routed into a
gain node (so `lib/page-audio.js` still silences a hidden tab) and crossfades between themes; it ducks under the
dragon's voice. Anything that fails to load falls back to a small Web Audio synth (and a synthwave arpeggio for the
music). The dragon has his own volume slider and subtitles, speaks one line at a time, and most lines have a cool-down.
Dice clacks are rate-limited (at most 8 in a quarter second) and pitched by die size.

## Music (`eleven_music_v2_5`, instrumental)

| File | Length | Plays | Prompt |
|---|---|---|---|
| `music-title` | 60 s | the title screen | Majestic retro fantasy synthwave title theme: a slow heroic synth-brass melody over lush analog pads, deep sub bass, big tom fills and a soaring lead, a dragon's lair on a neon mountaintop at sunset, 84 bpm, 1980s fantasy movie meets arcade. |
| `music-play` | 90 s | rolling | Laid-back 1980s synthwave groove for a cozy idle game: warm analog synth pads, a bouncy arpeggiated bassline, gated-reverb snare at a relaxed 96 bpm, shimmering chime and glassy bell melody, a little funky clean guitar. Loopable, steady energy, no big build-ups. |
| `music-fire` | 40 s | dragonfire (30 s) | Blazing high-energy synth rock for a 30-second dragonfire power-up: driving 140 bpm drums, distorted synth bass, screaming 1980s rock guitar lead, fiery arpeggios, full energy from the first second. |

## Effects (`eleven_text_to_sound_v2`)

`sfx-throw` (a handful of dice rattled in a fist and tossed), `sfx-clack` (hard dice knocking: one click kept, pitched
per die), `sfx-thud` (a die landing on felt, for hard landings), `sfx-bump` (a pinball pop bumper: thwack and bell),
`sfx-well` (a die down a deep stone well, an echoing plop and a chime), `sfx-warp` (a retro sci-fi teleport), `sfx-coin`
(a few coins on a pile: every roll), `sfx-combo` (a rising arcade bonus jingle: a hand of three of a kind or better),
`sfx-jackpot` (bells, a cascade of coins and a fanfare stab: every die alike), `sfx-buy` (a cash register cha-ching),
`sfx-fire` (a dragon's roaring jet of fire), `sfx-wake` (the dragon waking: growl, snort, scraping scales), `sfx-snore`
(the dragon settling back to sleep), `sfx-lucky` (a sparkle twinkle: a die nudges itself), `sfx-trophy` (a short
achievement fanfare), `sfx-prestige` (a deep gong swelling into a choir: an offering), `sfx-click` (an arcade button:
the UI), `sfx-tray` (a magical whoosh: a new tray), `sfx-ember` (a sizzle on hot coals: a die on an ember rune),
`sfx-crystal` (a glassy ping: a die on a gem circle).

## Voice (`eleven_v4`, audio tags for delivery)

Argent the chrome dragon: the library voice **"Smoke - The Dragon"**, one take of all fifteen lines separated by
`[long pause]`, with tags such as `[low rumbling, amused]`, `[yawning]`, `[roaring]`, `[laughing darkly]`.

| File | When | Line |
|---|---|---|
| `vo-dragon-greet` | a new hoard | Ahh. A roller of bones. Throw, little thief, and fill my hoard. |
| `vo-dragon-wake1`, `wake2` | he wakes | Mmm… who rattles my gold? Tap me, quickly, before I doze. / I smell luck. Wake me properly, and I'll breathe on your dice. |
| `vo-dragon-fire1`, `fire2` | dragonfire | Dragonfire! Every pip is worth three! / Burn bright, little bones. Burn bright! |
| `vo-dragon-sleep` | missed him | Too slow… I'll dream of gold instead. |
| `vo-dragon-hoard` | every die alike | All alike! A chrome hoard! Mine… all mine. |
| `vo-dragon-big` | a record roll | Now that… is a roll worth guarding. |
| `vo-dragon-streak` | a hot streak of 5 | Hot dice! Don't you dare stop now. |
| `vo-dragon-well` | a die down a well | Into the well. Make a wish, thief. |
| `vo-dragon-tray` | a new tray | A new lair for the bones. I approve. |
| `vo-dragon-offer` | an offering | You offer me the whole hoard? Then take my scales… and begin again. |
| `vo-dragon-welcome` | back after a while | Back at last. While you were gone, my thrower kept rolling. Your gold, as promised. Mostly. |
| `vo-dragon-trophy` | a trophy | A trophy for the shelf. How shiny. |
| `vo-dragon-newdie` | a new die | Another die? Greedy. I like that. |
