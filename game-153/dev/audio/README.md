# SPIKEFALL — the audio (ElevenLabs)

Music, effects and voice in `../../audio/` were generated with ElevenLabs on 2026-11-30 (flow "Spikefall game
audio"), one take each, and processed by `process.py` (needs ffmpeg):

```bash
python3 -I game-153/dev/audio/process.py RAW     # RAW holds music-*.mp3, sfx-*.mp3 and vo-probe.mp3
```

It normalises loudness, trims silence, fades each music track's loop seam, cuts the voice take into its lines at its
14 longest pauses (ffmpeg `silencedetect`; the line lengths were checked against the text) and encodes music at
80 kbps stereo, effects at 96 kbps mono, voices at 64 kbps mono: 43 files, 5.3 MB. Spend: about 8,100 credits
(music 7,200, voice 770, effects 110).

`js/audio.js` decodes effects and voices into AudioBuffers, plays music through `<audio>` elements routed into a gain
node (so `lib/page-audio.js` still silences a hidden tab) with crossfades (the planet's theme, the boss theme while a
boss is on the field), and falls back to a Web Audio synth (blips and a slow pad) for anything that fails to load.
Voice lines have their own slider, never overlap, keep quiet gaps and are captioned.

## Music (`eleven_music_v2_5`, instrumental, 60 s)

| File | Plays | Prompt (abridged) |
|---|---|---|
| `music-title` | title | Calm, wondrous: soft chiptune square-wave arpeggios, warm analog pad, glockenspiel, light lo-fi beat, 80 bpm. |
| `music-ferrum` | Ferrum | Relaxing lo-fi chiptune, red desert: dusty synth bass, pentatonic square lead, brushed snare, 84 bpm. |
| `music-verdance` | Verdance | Marimba-like plucks, hand percussion, bird-like chirps, 90 bpm. |
| `music-mirefen` | Mirefen | Foggy: detuned pads, rubbery bass, vibraphone, distant drips, 72 bpm. |
| `music-glacia` | Glacia | Glassy bell arpeggios, sine pads, snowflake sparkles, 76 bpm. |
| `music-neonprime` | Neon Prime | Chill synthwave chiptune: arpeggiators, warm bass, gated drums, 96 bpm. |
| `music-aurelith` | Aurelith | Regal and mysterious: golden bell arpeggios, pulsing bass, minor melody, 88 bpm. |
| `music-boss` | any boss on the field | Driving chiptune, punchy square bass, heroic minor lead, 128 bpm, "never harsh". |

## Effects (`eleven_text_to_sound_v2`)

`shot` (soft 8-bit laser blip), `kill` (cute squishy pop), `bosskill` (big chiptune boom and shimmer), `tap` (crisp
zap), `comet` (reward chime), `cometspawn` (shimmering whoosh), `orbital` (whine from the sky, heavy boom), `overdrive`
(turbine spin-up), `emp` (thump and spreading static), `surge` (coin cascade), `level` (three rising notes),
`assimilate` (digital whoosh into a warm chord), `takeover` (short victory fanfare), `launch` (rocket into the sky),
`down` (power-down whine), `buy` (clunk and ding), `wave` (two calm alert notes), `boss` (ominous horn), `arc`
(lightning crackle), `click` (UI tap), `rewind` (tape-rewind whoosh with glitchy chirps, v1.1.0).

## Voice (`eleven_v4`, one take, audio tags for delivery)

The probe's onboard AI, voiced by **Sigma Centauri – AI Robot** (a calm, futuristic ship-computer voice from the
ElevenLabs library): `landed` "Seed landed. Beginning assimilation." · `hostiles` · `boss` · `warden` · `assimilated`
"Specimen assimilated. It will defend us now." · `takeover` · `launch` "Launching a new seed. Goodbye, little world." ·
`down` · `comet` · `protocol` · `welcome` "Welcome back. The swarm kept working while you were away." · `research` ·
`level` · `orbital` · `adapt` · `rewind` "Time rewind circuit engaged." (a take of its own, added in v1.1.0). The text of each is in `LINES` in `js/audio.js`.

## Networking

ElevenLabs serves results from `elevenlabsusercontent.com` with signed links that expire after a few hours;
download everything as soon as a run finishes.
