# DEAD AIR '89

**Genre:** Supernatural mystery · radio simulation · exploration
**Engine:** Vanilla JS: Canvas 2D and DOM, no libraries, no asset files (art and sound are made in code)
**Status:** v1.0.0
**Debug namespace:** `window.__da` with `?debug=1` · **Harness port:** 8176 · **Save key:** `dead-air-89.v1`

---

## Concept

> Somewhere between the stations, there's a town that doesn't exist.

October 1989. You have inherited your Uncle Walt's amateur radio desk: a valve receiver with a loop antenna, a
two-cassette deck, a green oscilloscope, an amber-screen computer and a hand-drawn map of the valley. Walt left a
frequency chart in pencil. One night, between the gospel hour and a numbers station, you pick up the weather report
from Hollow Pine, a mountain town that vanished in a snowstorm thirty years ago. They are expecting snow.

Over five nights you find the station, take bearings on it with Dale (a ham across the valley who knew Walt), mark
where it comes from on the map, play a girl's message backward and slow, compare two versions of the same broadcast
from two different Octobers, and hear a message in your own voice. On the last night you key the transmitter and
talk to Hollow Pine before the snow comes.

It riffs on *Myst* (a desk of machines you learn by touching), late-night AM radio, number stations, and 1980s
paranormal television. It is quiet and moody: amber text, a glowing dial, valves, snow on the window.

Every so often you catch a transmission from inside another game in the collection (twelve of them, logged as
**Strange Signals**).

## Core loop (one night)

1. The night runs from 23:00 to 05:00 (two seconds of real time a minute, about twelve minutes; **WAIT** skips ten
   minutes).
2. The **CASE** screen on the computer lists the night's goals. Walt's **CHART** says where and when to listen.
3. Tune the band, swing the antenna, pick a filter, and listen. The computer transcribes what it can make out.
4. Record what matters on tape, play it back (backward, at half speed), take bearings, call Dale, answer the phone.
5. With every goal done, **Sleep**: the next night begins. At 05:00 with goals left you wake at the desk and the
   night begins again; nothing done is lost.

## Mechanics (the rules the tests check)

### The band and the receiver
- The dial covers **5800–7400 kHz**. `tune f` sets it (clamped), the coarse knob moves 1 kHz, the fine knob 0.1 kHz.
- Each station has a frequency (some **drift** on a slow sine), a **bearing** and a **power** at the receiver, and
  **windows** of clock minutes when it is on the air.
- A station's received signal: `S = power · filterGain(df) · antennaGain(Δbearing)` while on the air, where
  `filterGain = exp(−(df/w)²)` with `w` = 4 (WIDE), 2 (MID) or 0.8 kHz (NARROW), and
  `antennaGain = 0.03 + 0.97·cos⁸(Δ)` (a directional beam that also hears straight behind it: a bearing has a
  180° ambiguity, which the second line on the map settles). The tests found a plain loop (cos²) too blunt to pin a
  source within 3 km at the bot's lower skills.
- The **locked** station is the strongest, if its `S ≥ 0.08`. **Clarity** = `S / (S + noise + everything else)`.
  Noise is a floor (0.06, more on stormy nights) plus static crashes.
- A word is **legible** when a fixed per-word hash `u < (clarity − 0.3)/0.5`: nothing at clarity 0.3, everything
  at 0.8. The **S-meter** shows total signal; the **scope** shows the beat between the dial and the locked carrier.

### Broadcasts
- A station plays its **script** on a loop through each window at **2.4 words a second**. Tokens may be marked
  **reversed** (heard live as backward letters) or be a **burst** (a squeal, `≋≋≋`, carrying several words).
- The live transcript keeps the last tokens of whatever is locked.

### Tape
- Two cassettes, **A** and **B**. **REC** erases the current one and records every token heard live (legible or
  not) until **STOP**, **REC** again or the tape is full (120 tokens).
- **PLAY** at 1× or ½×, forward or **REV**. Played backward, ordinary words come out backward and **reversed words
  come out readable**. At ½× forward, a **burst** opens up into words.
- A recording is **clean** for a station when it holds at least 85% of that station's script legibly.
- A **clue** in a reversed segment is decoded when at least 70% of its words, recorded legibly, are heard backward;
  a burst clue when the burst, recorded legibly, is heard at ½× forward.
- **COMPARE** (computer) diffs the clean recordings on A and B of the same broadcast from two timelines; the words
  that differ are a clue.

### Bearings and the map
- **BEARING** logs the antenna's current bearing on the locked station, if its clarity is at least 0.5.
- Dale, asked over the radio, gives his bearing on the same station from his house across the valley.
- The map draws each logged bearing as a line through its station. Tap the map to place a **pin**: the goal is met
  when the pin is within 3 km of the true source. The generator proves, for every seed, that the two lines cross
  at between 35° and 145° (a good fix) and that the source lies inside the map.

### Talking
- **KEY** (push to talk) on a locked station that answers (Dale's night net on 7185 kHz; June on the last night)
  with clarity at least 0.4 starts a conversation; the clock stops while you talk. Choices set flags.
- The **phone** rings at story moments (Rosa at the Night Owl Diner). It rings until answered or for a minute.

### Nights and goals

| Night | Title | Goals |
|---|---|---|
| 1 · Fri 13 Oct | Walt's Chart | Tune a station on the chart (clarity ≥ 0.6) · Talk to Dale on the net · Record the Hollow Pine weather clean · Play the tape back |
| 2 · Sat 14 Oct | Bearings | Log your bearing on Hollow Pine · Get Dale's bearing · Pin the source on the map |
| 3 · Sun 15 Oct | Backward | Record June's message clean · Hear the backward part · Hear the burst at half speed |
| 4 · Mon 16 Oct | Two Octobers | Record the snow forecast clean · Record the clear-sky forecast on 6440 clean · Compare them |
| 5 · Tue 17 Oct | Dead Air | Record the message on the time station clean · Hear its backward part · Reach June between 03:00 and 03:20 and tell her the right thing |

Night 2 puts the Gospel Hour 2.2 kHz from Hollow Pine and only 8–18° off its bearing, so the beam can't null it:
a WIDE or MID filter lets it bleed over; only NARROW (and careful tuning) clears it. Night 4 puts a numbers station 1.8 kHz from 6440. Nights 3–5 bring snow
static (a higher noise floor).

## State (`G`, all plain data)

`v, seed, night, t, clock (min since 23:00), dial {f, ant, filter}, stations[] (id, name, kind, f, drift, bearing,
power, windows, script tokens, chart), lock {id, clarity, S}, live[] (last 30 tokens), tapes {A, B} (tokens with
station, script index, ok), deck {slot, rec, play, speed, dir, p}, bearings[], pin, flags {}, clues {}, decode {},
goals {}, done {night: true}, talk {tree, node} | null, phone {call, ringing, t} | null, caught {}, stats, over, won,
events[]`, plus `rngState` on save. Stations are generated per night from `hash(seed, night)`, so a save holds them
as data and a restarted night is the same night.

## Input (commands; the UI, the bot and the tests all use `act(G, cmd)`)

`tune {f}`, `nudge {df}`, `ant {b}`, `filter {w}`, `slot {s}`, `rec`, `play {speed, dir}`, `stop`, `rewind`,
`bearing`, `pin {x, y}`, `key`, `say {i}`, `answer`, `compare`, `wait`, `sleep`. Time moves in `step(G, dt)`.

## Events

`lock`, `word` (a live token), `tapeword`, `rec`, `deck`, `clue`, `goal`, `nightDone`, `night`, `dawn`, `ring`,
`talk`, `line`, `talkEnd`, `bearing`, `pin`, `key`, `catch` (a strange signal), `crash` (static), `compare`, `over`.

## Content

- **Cast:** Dale Pruitt (K7DPR, a retired lineman across the valley, Walt's friend), Rosa Vance (runs the night
  shift at the Night Owl Diner; her mother had a sister in Hollow Pine), June Albright (twelve, Hollow Pine, 1959),
  and a voice that sounds like you. Walt (Walter Albright) is gone; his pencil is everywhere.
- **The twist:** Walt was June's little brother. He was sent down the mountain the day before the storm. On the last
  night June asks "Walt? Is that you?"
- **Filler stations** are generated each night from templates: the Gospel Hour, numbers stations (voice and Morse),
  Radio Meridian world news, *Night Signals* (a paranormal call-in show), a music hour, weather fax, and the WKTS
  time station on 6000 kHz.
- **Strange Signals:** twelve crossovers (Benny on WKVR 88.3 from VACANCY, Ivy the Lighthouse from Lowlight Courier,
  HALCYON from The Long Helix, Cirra's weather from Little Caldera, and more). Two are on the air each night.

## Controls

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Tune | ← / → (Shift: fine) | drag the dial or the TUNE / FINE knobs |
| Beam | ↑ / ↓ (Shift: fine) | drag the BEAM knob |
| Filter | F | the filter switch |
| Record / Play / Rev / ½ / Stop | R / Space / V / H / S | the deck buttons |
| Bearing · Key · Wait | B · K · W | the receiver buttons |
| Computer screens · panes | 1–4 · M map, T tape | the tabs |
| Swap cassette · Compare | X · C | A/B, COMPARE |
| Answer the phone · talk | A · 1–3 | ☎ Answer · tap a line |
| Pause | P / Esc | ❚❚ |

## Look and sound

Room: a dark wall, a window with the valley and snow from night 3, a lamp. The receiver is drawn on canvas: a slide
dial with Walt's pencil marks, glowing valves that flare with signal, an S-meter needle and a green scope.
The computer is amber monochrome DOM text with scanlines; the map is pencil on paper.
Sound is all Web Audio: band static through the filter, a heterodyne whistle that falls to silence at zero beat,
formant "babble" voices per speaker (reversed contours on reversed playback, slower and lower at ½×), Morse,
modem squeal for bursts, tape clunks and motor hum, the phone bell, room tone and wind.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, modes, the fixed-step loop, input routing, debug hooks |
| `js/sim/radio.js` | Reception: signal, lock, clarity, legibility |
| `js/sim/world.js` | Seeded station and map generation per night, with the fix proof |
| `js/sim/game.js` | `newGame`, `act`, `step`, tape, talk, goals, nights, save |
| `js/sim/data/*.js` | Story (nights, scripts, dialogue), filler templates, crossovers |
| `js/sim/bot.js` | A bot that plays all five nights from what a player can see |
| `js/view/*.js` | Room, receiver, scope, reels, map |
| `js/ui.js` | Screens, the computer, the deck, dialogue, phone, HUD |
| `js/input.js`, `js/audio.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Input, sound, storage, RNG, tuning |

## Testing

See [dev/README.md](dev/README.md).

## Balance notes

The bot plays from what a player sees (Walt's chart, the meters, the scope's offset, the map) and finishes all five
nights on every seed at skill 1 and 0.6, and on most at 0.3 (a sloppy, slow player who sometimes lets a window
pass). Its table, from `SEEDS=8 node dev/simtest.mjs`, is in the changelog entry below. Story windows are 22–28 clock
minutes (44–56 s), long enough for two tries at a clean recording; WAIT skips 10 minutes so dead time between
windows never has to be sat through.

## Open questions / next steps

- A human pass on real hardware: the bot is not a person, and SwiftShader is not a GPU.
- Recorded voices (ElevenLabs) for June, Dale, Rosa and the announcers, with the babble synth kept as the fallback.

## Changelog

### v1.0.0 (2026-12-16)
- First release.
