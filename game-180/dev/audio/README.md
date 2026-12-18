# Hearthbloom: sound

All recorded with the ElevenLabs connector on the flow "Hearthbloom game assets", one generation each, then
processed by [`process.sh`](process.sh) into `dev/media/` (mono, 32 kHz) and embedded in `index.html`.

In the game ([`../src/audio.js`](../src/audio.js)) the **Storybook** sound style (the default) plays these:
effects and voices are decoded into `AudioBuffer`s, music plays through `<audio>` elements routed into a gain node
(so `lib/page-audio.js` still silences a hidden tab) and crossfades between the village and exploring themes.
The **Chiptune** style in Settings swaps all of it for the Web Audio synth: blips, boops, chimes, a rooster-bell,
the fanfare and a music-box sequencer, which also stand in for any file that fails to load. Music, effects and
voices each have a slider; Mute (the 🔊 button or N) silences everything.

## Music (`eleven_music_v2_5`, 60 s, instrumental, about 900 credits each)

- **`music-village.mp3`**: Gentle cozy village morning theme for a retro fantasy life-sim game. Warm music box and soft chiptune: plucked celesta and music-box melody over a soft square-wave bass, light pizzicato strings, a little hand-clap and shaker groove, a hint of flute. Major key, relaxed walking tempo around 92 BPM, sunny, whimsical, homey, loopable with a steady even ending. Instrumental, no vocals.
- **`music-explore.mp3`**: Curious cheerful exploration theme for a retro fantasy dungeon-crawling adventure. 16-bit SNES style chiptune with soft square and triangle leads, a bouncing bass line, glockenspiel sparkles, light snare brushes and a wooden xylophone counter-melody. Mysterious but friendly, never scary, a sense of wonder and discovery. Moderate tempo around 104 BPM, loopable with a steady even ending. Instrumental, no vocals.

Encoded at 40 kbps with a 0.4 s fade in and a 2.5 s fade out at the loop seam.

## Effects (`eleven_text_to_sound_v3`, about 17 credits each)

| File | Prompt | Plays on |
|---|---|---|
| `sfx-step.mp3` | One soft single footstep on a grassy dirt path, light and gentle, close and dry (0.5 s) | each step outdoors and in the dungeon |
| `sfx-pickup.mp3` | Sparkling magical item pickup chime, bright glockenspiel twinkle rising upward with a tiny shimmer, short (1 s) | gathering a sparkle |
| `sfx-blip.mp3` | Cute happy chirpy blip, a tiny bubbly two-note cartoon creature greeting sound, short and bright (0.6 s) | meeting a monster, outdoor surprises, the wardrobe |
| `sfx-bonk.mp3` | Playful cartoon bonk, a wooden spoon tapping a squishy jelly with a small springy boing, short (0.7 s) | Bonk |
| `sfx-morning.mp3` | A rooster crowing in the distance, then a gentle small village bell chiming twice, peaceful countryside morning with soft birdsong (3.5 s) | each new morning |
| `sfx-fanfare.mp3` | Short warm victory fanfare jingle in retro 16-bit game style, cheerful square-wave brass and bells, triumphant and cute, clean ending (3 s) | winning a battle, the festival |
| `sfx-chest.mp3` | Small wooden treasure chest creaking open, followed by a magical sparkle shimmer (1.5 s) | opening a chest |
| `sfx-befriend.mp3` | Heartwarming friendship moment, a soft rising harp glissando with gentle magical sparkles, warm and tender (2 s) | befriending a monster |
| `sfx-bloom.mp3` | Joyful magical blooming sound, flowers opening with rising chimes and a soft whoosh of petals, celebratory (2.5 s) | the village growing, a new rare find |
| `sfx-hurt.mp3` | Soft rubber squeaky toy squeeze with a light puff of air, cartoonish and harmless, short (0.6 s) | taking a hit, running out of energy |
| `sfx-nap.mp3` | Gentle sleepy music box melody of five slow descending notes, cozy lullaby, drifting off to sleep (3 s) | the nap at 0 HP |
| `sfx-page.mp3` | Turning one page of an old thick paper book, crisp and soft (0.8 s) | setting out, entering and leaving a place, fleeing |
| `sfx-coin.mp3` | A few small gold coins clinking into a leather pouch, bright and short (0.8 s) | buying, selling, filling a request |

Trimmed of silence at both ends (except the footstep, which the trim cut to nothing) and encoded at 56 kbps.

## Voices (`eleven_v4`, about 60 credits each)

Each villager has one take holding two lines, a greeting when they visit the square and a thank-you when a
request is filled (Elodie: the first time you open a postcard, and the first time you open her reply to a parcel), separated by `[long pause]`. The take was cut at the word timings ElevenLabs reported into
`voice-<id>-hello.mp3` and `voice-<id>-thanks.mp3`. Voices play one at a time, at most one every 2.5 s, and duck the
music; they can be turned off in Settings. Voices were picked from `creative_list_voices` to suit each character.

| Villager | Voice | voice_id | Take |
|---|---|---|---|
| Pip the Baker | Ayla | `b8JMPeNuVrqqWExQc8e9` | [cheerful] Good morning, sunshine! The ovens are warm! [long pause] [delighted] Ooh, it's perfect! Thank you, thank you! |
| Lumi the Alchemist | Emmaline | `nDJIICjR9zfJExIFeSCN` | [curious] Oh! Hello! I was just about to brew something sparkly. [long pause] [excited] Fascinating! This is exactly what my potion needed! |
| Bramble the Blacksmith | Aaron | `klxpZfMCaLAtGF9CNaNK` | [warm] Mornin', friend. The forge is nice and toasty today. [long pause] [gentle laugh] Now that's fine work. I'm much obliged. |
| Mochi the Florist | Candy | `Nggzl2QAXh3OijoXD116` | [sweet] Hiii! The flowers said you'd come by today! [long pause] [giggles] Eee, it's so pretty! You're the best! |
| Toby the Historian | Eldrin | `LvmvHEBEmMJBJw9UuhwO` | [kindly] Ah, good morning, young explorer. History awaits! [long pause] [pleased chuckle] Splendid! A treasure for the archives. Thank you. |
| Juniper the Bard | Clover | `xJRXl2nYduTd7GdX8s7Q` | [playful] Hey there! I've written a song about you, you know. [long pause] [excited] Ha! That's going straight into my next ballad! Thanks! |
| Pebble the Postmaster | Alan Ace | `1riC9LCgsmhq4ZULTvAz` | [energetic] Special delivery! Well, a special hello, anyway! [long pause] [thrilled] Signed, sealed and delivered! You're a star! |
| Elodie, your sweetheart (v1.2.0) | Rae | `WQfV3AbwBvtoJeK7QJz3` | [warmly] Hello, my love! I found something wonderful at the dig for you. [long pause] [softly, touched] Your parcel came all this way... it smells like home. Thank you. |
| Sable the Tailor | Georgia K | `h5EerLZbdVHFXe9rEGjM` | [gentle] Good morning, dear. What a lovely day for stitching. [long pause] [happy] Oh, how wonderful! It's just right. Thank you kindly. |

## Rebuilding

Download with [`../art/grab.py`](../art/grab.py) into a `raw/` folder as `music-<name>.mp3`, `sfx-<name>.mp3` and
`voice-<id>.mp3`, then `bash game-180/dev/audio/process.sh raw/` and `node game-180/dev/build.mjs`. If a new voice take
is recorded, find its cut points from the run status's word timings and change the `cut` line for it.
