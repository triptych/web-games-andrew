# Aetherial Genesis: the audio (ElevenLabs)

The music, sound effects and voices in `../../audio/` were generated with ElevenLabs, one take each, in the flow
"Aetherial Genesis audio". `process.py` then processed them (it needs ffmpeg):

```bash
python3 -I game-187/dev/audio/process.py RAW     # RAW holds the downloads, named as below
```

`process.py` does the following:

- normalises loudness and trims silence;
- fades the loop seam of each music track;
- cuts each multi-line voice take into its lines at the longest pauses (ffmpeg `silencedetect`; the line order of each
  take is `TAKES`);
- encodes music at 80 kbps stereo, effects at 96 kbps mono and voices at 64 kbps mono.

That makes 64 files and 5.4 MB. The spend was about 4,300 credits.

The game (`js/audio.js`) decodes effects and voices into AudioBuffers. It plays music through `<audio>` elements
routed into a gain node (so `lib/page-audio.js` still mutes a hidden tab), with a crossfade between themes. A voice
ducks the music while it speaks, and voices never overlap. Anything that fails to load falls back to the game's own
Web Audio synth: chiptune themes, and an effect for every name. Music, effects and voices each have a volume slider.
UI blips are always synthesised.

## Music (`eleven_music_v2_5`, instrumental, 60 s unless noted)

| File | Plays | Prompt, in short |
|---|---|---|
| `music-title` | the title screen | Majestic SNES-style title theme: harp arpeggios, a wordless choir, a noble flute rising into strings and horn. |
| `music-genesis` | World Genesis | Ethereal creation theme: celesta and music box over warm pads, glockenspiel sparkles, soft pan flute. No drums. |
| `music-night` | the night harvest | A peaceful nocturne: a music-box lullaby, harp, low strings, wind chimes. No drums. |
| `music-morning` | petitions, the march | A bright pastoral morning: piccolo and oboe over pizzicato strings, lute and hand drum. |
| `music-battle` | quests and raids | A fast heroic battle theme: synth-bass ostinato, snappy drums, brass stabs, a soaring strings lead. |
| `music-boss` | the Chaos Lord | An epic final-boss theme: pipe organ, ominous choir, timpani, double-time drums. |
| `music-victory` (8 s) | after a won fight | A triumphant brass fanfare with rolling snare. |

## Effects (`eleven_text_to_sound_v3`)

| Effect | Plays when |
|---|---|
| `sfx-mote` | a mote is caught |
| `sfx-paint` | land is painted |
| `sfx-place` | a feature or village is placed |
| `sfx-bell` | a village is founded, a creation step opens, a petition is granted, a hero joins, a quest is accepted |
| `sfx-levelup` | Divine Stature rises, a hero is blessed |
| `sfx-dawn` | morning comes |
| `sfx-dusk` | night falls |
| `sfx-hit` | a physical blow lands |
| `sfx-crit` | a critical hit lands |
| `sfx-fire` | Fire and Firestorm |
| `sfx-heal` | heals |
| `sfx-holy` | Holy |
| `sfx-divine` | Divine Intervention, the goddess takes a new form |
| `sfx-dissolve` | a monster falls |
| `sfx-roar` | a guardian or the Lord appears, the Lord reaches the shrine |
| `sfx-rift` | the rifts open |
| `sfx-fanfare` | an artifact is won |
| `sfx-guard` | a hero guards |
| `sfx-hurt` | a hero is struck, a village suffers a raid |
| `sfx-dark` | foe spells, the Lord's march, a rift devouring a mote |
| `sfx-march` | the party marches (it loops) |
| `sfx-rain` | Pray for Rain |
| `sfx-rally` | Rally, and Inspire in genesis |
| `sfx-whoosh` | a miss, a quick skill, skipping the night |

Motes and painting vary their pitch a little each time, so a busy night doesn't drone.

## Voices (`eleven_v4`, audio tags for delivery)

Each line is in `LINES` in `js/script.js`, with its speaker. The dialogue box plays it as the text types out.

| Speaker | Voice | Lines |
|---|---|---|
| The narrator | Eldrin, Wise Epic Fantasy Narration | the intro, the world made, the first mortals, a new form, the rifts, the march, victory, defeat |
| Brannoc (Warrior) | Harry, Fierce Warrior | joins, battle cry, victory |
| Ilsa (Mage) | Elowen, Elf | joins, battle cry, victory |
| Sorel (Cleric) | Angus, Calm & Measured | joins, battle cry, victory |
| Vex (Rogue) | Emma, Wry, Gritty Hero | joins, battle cry, victory |
| The Forest Stag | Alistair Fox, Wizened Storyteller | the Starlight Staff quest |
| The Phoenix | Emmaline | the Sunblade quest (the first voice tried was refused by the API) |
| The Water Dragon | Gravel Midnight | the Aegis quest |
| The Moon Owl | Grandma Oxley | the Heart of Aether quest |
| The Chaos Lord | Final Boss, Evil All Powerful Villain | his arrival, phase 2, phase 3, his fall |
| Farmer | John North | Pray for Rain, fertile crops |
| Village Healer | Georgia K | healing |
| Village Guard | Jordan, Warm & Gritty | a plea for protection, a raid |
| Village Elder | Alden, Tired Old Man | a new settlement |

The split points were checked by clip length against the text, not by ear. If a line starts with the tail of the one
before it, adjust the pause threshold in `process.py`.
