# Trinket Trove — music

Two instrumental tracks by ElevenLabs (`eleven_music_v2_5`, `instrumental: true`, on the flow
"Trinket Trove art"), about 2,250 credits. Raw downloads go in `dev/audio/gen/` (not in git);
`sh game-154/dev/audio/process.sh` encodes them into `audio/`: loudness-matched (−18 LUFS), 80 kbps
stereo MP3, a 0.3 s fade in and a 1.5 s fade out so the loop seam is soft.

| File | When | Length | Prompt, in short |
|---|---|---|---|
| `audio/music-attic.mp3` | at the chest (collecting) | 90 s | whimsical cozy attic rummaging, ~100 BPM, celesta and music-box melody over pizzicato strings, bassoon and clarinet, glockenspiel, brushed percussion, upright bass; "mischievous but sweet, like a little goblin sneaking about"; even energy to loop |
| `audio/music-story.mp3` | the title and Bixie's story scenes | 60 s | warm storybook theme for a goblin girl who dreams of being queen, ~76 BPM, harp and celesta melody, string pad, flute, a little accordion, chimes; "like a picture book read by candlelight"; calm to loop |

In the game (`js/audio.js`): each track is an `<audio loop>` element routed through the game's
AudioContext (so `lib/page-audio.js` still silences a hidden tab) with its own gain; changing theme
crossfades over about a second. If a track fails to load, the original synth music-box loop plays
instead. The Music slider in Settings sets the level. Sound effects are still procedural Web Audio.
