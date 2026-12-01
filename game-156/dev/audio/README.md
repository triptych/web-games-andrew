# Music and effects (ElevenLabs)

Made with the ElevenLabs connector (`eleven_music_v2_5` for music, `eleven_text_to_sound_v2` for effects), one take
each. Encoded with ffmpeg: music 80 kbps stereo with a 0.4 s fade at the end, effects 96 kbps mono trimmed to length.

| File | Prompt (shortened) | Used for |
|---|---|---|
| `music-title.mp3` (30 s) | arcade attract-mode title theme, cheesy-cool 1991 synth fanfare, 120 BPM | title and the attract demo |
| `music-stage.mp3` (45 s) | upbeat 1991 arcade racing soundtrack, FM synth bass, square lead, surf-rock stabs, 150 BPM | every district |
| `music-boss.mp3` (40 s) | intense 16-bit boss battle, chiptune arpeggios, FM bass, accordion flavour, 170 BPM | boss fights |
| `sfx-throw` | cardboard pizza box flung, air swish | THROW |
| `sfx-deliver` | arcade cash register ka-ching with a doorbell ding | a delivery (pitch rises with the streak) |
| `sfx-crash` | cartoon skateboard wipeout into cones and trash cans | a crash |
| `sfx-ollie` | skateboard ollie pop and roll | OLLIE |
| `sfx-boost` | rocket skateboard turbo ignition | fire and ramps |
| `sfx-bosshit` | squishy pizza splat on a metal van | a boss hit |
| `sfx-bossdown` | big vehicle explosion with a tomato sauce splat | a boss kill |
| `sfx-pickup` | bright 8-bit power-up jingle | stacks, hearts, tricks |

`js/audio.js` plays the music through `<audio>` elements routed into a gain node (so `lib/page-audio.js` silences a hidden
tab), crossfading between loops, and decodes the effects into buffers. Every effect has a Web Audio blip as a fallback.
Coins, torpedo launches, warnings and the UI clicks are synthesised in code.
