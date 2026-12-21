# Aether Tamer — art and sound

Everything painted and everything you hear was generated with **ElevenLabs**, on one flow ("Aether Tamer (game-184)
assets") with the account's own credits, about 11,400 in all. [export.py](export.py) turns the raw generations into
`art/` and `audio/`. The procedural SVGs in [js/view/art.js](../../js/view/art.js) and the oscillator synth in
[js/audio.js](../../js/audio.js) are kept as fallbacks: an image that fails to load is swapped for its SVG, and an
effect that fails to load is played by the synth.

## Art (GPT Image 2.5 Sunburst, transparent background)

| Files | Size | How |
|---|---|---|
| `art/monsters/<id>.webp` (6) | 320 px, alpha | Ignis Cub was the style pilot (text to image). The other five are edits with Ignis as the reference: "use the reference ONLY for its art style … paint a completely different creature". Each faces right; the enemy is mirrored in CSS. |
| `art/monsters/<id>-evo.webp` (6) | 320 px, alpha | Edits of each base sprite: "evolve this exact creature into its stronger adult form, keeping the same art style, colours, face and species". Shown for evolved monsters and for the Elder bosses every fifth stage. |
| `art/runes/<type>.webp` (6) | 144 px, alpha | Fire, water, nature, arcane, gold, skull: one text-to-image each, sharing a style block ("faceted gemstone … readable at 48 pixels … clean dark outline and soft cel shading"). |
| `art/arena.webp` | 1600×686 | A 21:9 twilight glade with rune stones and two stone battle circles, the centre kept clear for the combatants. Covers the SVG scenery. |

Monster prompts describe the creature from `js/data.js`, then the shared ending: "Full body, three-quarter view facing
right, … centred with generous empty margin. Painterly hand-painted style with clean bold outlines, soft cel shading,
warm rim light, vivid saturated colours, readable at small sizes. Isolated on a fully transparent background, no
ground, no shadow, no text, no frame."

## Effects (Sound Effects v3, first of four takes)

| File | Prompt | Plays on |
|---|---|---|
| select | Soft magical crystal tap, short glassy click | selecting a rune, UI buttons |
| swap | Two polished gemstones sliding past each other, soft whoosh, light stone clack | every swap |
| match | Bright magical chime with sparkling crystal shatter | each match; pitched up 6 % per cascade step |
| hit | Punchy cartoon creature impact, soft thump with a swipe | damage to the enemy (pitch varies a little) |
| hurt | Small cute creature yelping as it is hit | damage to your monster |
| skill | Spell charging then releasing into a bright energy blast | casting a skill |
| heal | Gentle healing water shimmer | Healing Tide, Shadow Drain |
| coin | Gold coins clinking, purchase jingle | gold runes, buying upgrades |
| victory | Short triumphant fanfare, brass and bells | an enemy defeated |
| boss | Deep monster roar over a war drum | a boss appears |
| tame_throw, tame_ok, tame_fail | Orb thrown with a capture hum; capture jingle; orb bursting with a fizzle | taming (the result lands 0.75 s after the throw) |
| levelup, evolve | Ascending chime arpeggio; swelling energy into a radiant burst | the Sanctuary |
| shuffle | Gemstones tumbling in a tray | Shuffle |
| secondwind | Rising healing shimmer and a determined growl | Second Wind |

Leading silence trimmed, loudness evened out (−16 LUFS), the last 0.15 s faded, mono 96 kbps. The same effect
retriggered within 45 ms (several hits from one cascade) plays once.

## Music (Music v2.5, instrumental, 60 s)

- `battle.mp3`: "Upbeat whimsical fantasy adventure battle loop … pizzicato strings, light hand drums and shaker, a
  catchy wooden flute melody, glockenspiel and harp sparkles … 118 BPM, steady energy, no big intro or ending."
- `boss.mp3`: "Intense epic fantasy boss battle loop … taiko and frame drums, staccato low strings, brass stabs,
  wordless choir … 140 BPM."

−20 LUFS, a 0.4 s fade in and a 2 s fade out at the loop seam, 96 kbps stereo. They crossfade when a boss appears
and when it falls, through a gain bus that the Sound button mutes.

## Rebuild

Download the generations from the flow into one folder, named `monster-<id>.png`, `monster-<id>-evo.png`,
`rune-<type>.png`, `arena.png`, `sfx-<name>-<take>.mp3` and `music-<name>.mp3`, then:

```bash
python3 -I game-184/dev/assets/export.py RAW_DIR
```

To use another take of an effect, change its number in `SFX` in export.py.
