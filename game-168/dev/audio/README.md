# Broadside Bay audio

Everything in `audio/` came from ElevenLabs, one take each, in the flow "Broadside Bay audio".
`python3 -I game-168/dev/audio/process.py RAW` trims, loudness-normalises and encodes the raw downloads.
`js/audio.js` falls back to small Web Audio synth sounds for any file that fails to load.

## Music (`eleven_music_v2_5`, instrumental)

| file | length | prompt, in short |
|---|---|---|
| music-title | 60 s | rollicking 80s cartoon pirate shanty theme: accordion, fiddle, oompah tuba, brass, 6/8 jig |
| music-chart | 60 s | relaxed sea-voyage map music: concertina, acoustic guitar, tin whistle |
| music-battle | 75 s | energetic cartoon sea battle: snare, timpani, brass stabs, fiddle runs, loopable |
| music-boss | 75 s | cartoon villain boss battle: low brass, pipe organ, war drums, minor-key strings |
| music-win | 8 s | victory fanfare sting |
| music-lose | 7 s | sad-trombone defeat sting |

## Effects (`eleven_text_to_sound_v2`)

cannon, musket, mortar (thump and whistle), kaboom, splash, crunch (hull hit), clash (cutlasses), harpoon, coins,
levelup, bell (wave start), siren (song), roar (sea monster), bonk (crew knocked out), cheer, leak (chest smashed),
and `amb-waves`, a 10 s beach ambience loop.

Processing: music -18 LUFS, 80 kbps stereo with a short fade; effects -16 LUFS, 96 kbps mono with leading and
trailing silence removed; the ambience -26 LUFS, 64 kbps mono.
