# Moss & Marigold — audio

The music and the effects are ElevenLabs, made on the game's flow with the `creative_*` tools, one take each
(`generations_count: 1`), and normalised by [process.py](process.py). [js/audio.js](../../js/audio.js) plays them:
music through `<audio>` elements routed into a Web Audio gain node with a crossfade (so `lib/page-audio.js` silences a
hidden tab and the volume works on iOS), effects as decoded buffers. Anything that fails to load falls back to a small
Web Audio synth (`THEMES` for music, a tone recipe per effect).

The characters don't have recorded voices. They "speak" in soft typing blips made in code, one per letter as the line
types out, each at their own pitch (`voice` in [cast.js](../../js/sim/data/cast.js)). Settings can turn them off.

## Music: `audio/music/` (`eleven_music_v2_5`, instrumental, 90 s)

Encoded at 80 kbps stereo, −21 LUFS, with a 1.5 s fade in and a 3 s fade out, so a loop's seam is soft.

| File | Plays | Prompt |
|---|---|---|
| `morning.mp3` | title, the garden | Cozy lo-fi chillhop for a gentle morning in a garden: warm fingerpicked acoustic guitar, soft kalimba melody, mellow felt piano chords, a dusty vinyl crackle, laid-back brushed boom-bap drums with a soft kick, round warm bass, faint birdsong in the background. Hopeful, sunny, peaceful, 78 bpm, in F major. |
| `shop.mp3` | the shop, the intro | Cozy lo-fi jazzhop for a sunny afternoon in a little village shop: warm Rhodes electric piano chords, a mellow upright bass walking softly, a muted jazzy guitar lick, a gentle glockenspiel motif, tape-saturated relaxed boom-bap drums with shaker, warm vinyl crackle. Friendly, bouncy, content, 86 bpm, in B-flat major. |
| `evening.mp3` | evenings, friend visits | Sleepy cozy lo-fi hip hop for an evening by lamplight after closing the shop: dreamy detuned felt piano, soft warm pad, a slow nylon-string guitar melody, gentle rain on a window, deep vinyl crackle, very soft lazy drums with a muffled kick and rim clicks, warm sub bass. Tender, nostalgic, calm, 68 bpm, in D-flat major. |
| `festival.mp3` | the Bloom Festival | Joyful lo-fi folk-hop for a village spring flower festival: a cheerful ukulele strum, a whistled-sounding flute melody, accordion swells, bright glockenspiel and celesta sparkles, handclaps and a bouncy boom-bap beat with tambourine, warm bass, soft vinyl texture. Celebratory but still cozy and mellow, 92 bpm, in G major. |

Every prompt ended "Even energy from start to end so it loops cleanly. Instrumental only, no vocals."

## Effects: `audio/sfx/` (`eleven_text_to_sound_v2`)

Encoded at 96 kbps mono, −17 LUFS, silence trimmed, a 40 ms fade out.

| File | Plays on | Prompt |
|---|---|---|
| `water` | watering a bed | A small watering can gently sprinkling water onto soft garden soil, a soft pleasant pattering, short |
| `dig` | sowing, feeding, clearing | A small hand trowel digging into soft crumbly garden soil twice, then a light pat, soft and cozy |
| `pluck` | harvesting | Garden scissors snipping fresh flower stems twice with a soft rustle of leaves |
| `coin` | a sale, an order, shipping | An old brass shop till drawer opening with a soft ding and a few coins dropping in, warm and pleasant |
| `bell` | a customer comes in | A small brass bell above a wooden shop door tinkling as the door opens, cozy and gentle |
| `sparkle` | a bouquet, new seeds | A soft magical sparkle shimmer, tiny twinkling chimes rising, gentle fairy magic |
| `heart` | a new heart | A warm soft two-note harp and music box flourish, affectionate and sweet, friendship gained |
| `page` | menus, the ledger, a favour taken | Turning a single page of a paper ledger book, soft and quick |
| `chime` | a favour done | A bright happy little glockenspiel jingle of four rising notes, a task completed, cozy and cheerful |
| `night` | going to sleep | Night falling over a village garden: a soft breath of wind, crickets starting, one gentle low wind chime |
| `cheer` | the festival | A small friendly village crowd applauding and cheering warmly outdoors, gentle and happy |

## Rebuild

Download the takes into a folder as `m-<id>.mp3` and `s-<id>.mp3`, then:

```bash
python3 -I game-173/dev/audio/process.py RAW_DIR     # needs ffmpeg
```
