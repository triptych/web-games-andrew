# Lowlight Courier — audio

Every recording here is ElevenLabs, made on one flow with the `creative_*` tools, one take each, and normalised by
[process.py](process.py) (needs ffmpeg). [js/audio.js](../../js/audio.js) plays them: the music through `<audio>` elements
routed into Web Audio with a crossfade (so `lib/page-audio.js` silences a hidden tab and the volume works on iOS), the
effects, the rain and wind beds and the voices as decoded buffers. The engine hum and the radio's band-limited speaker are
made in code, and anything that fails to load falls back to a small Web Audio synth (`THEMES` for music, a recipe per effect),
so a missing file never means silence. The full prompts, models and voices are in [prompts.json](prompts.json).

## Music: `audio/music/` (`eleven_music_v2_5`, instrumental, 90 s)

80 kbps stereo, −21 LUFS, 1.5 s fade in and 3 s fade out.

| File | Plays | Prompt (start) |
|---|---|---|
| `cantor.mp3` | the road into the Choir | Tense glitchy dark synthwave for a desperate drive into a machine city: pulsing arpeggiated analog synth bass, an eerie wordless synthetic choir pad, bitcrushed… |
| `dawn.mp3` | the end | Hopeful lo-fi for a sunrise after a long night: bright warm Rhodes chords, a gentle glockenspiel and soft whistled melody, slowly building lush strings pad, war… |
| `dread.mp3` | a dangerous leg, or haunted country at night | Dark ambient lo-fi with dread: slow low drones, a detuned music box melody warping on old tape, distant metallic scrapes, breathy filtered noise like wind throu… |
| `haven.mp3` | at a haven | Warm cozy lo-fi for a safe shelter by a fire at night: gentle fingerpicked nylon guitar, soft warm felt piano chords, a muted trumpet melody far away, crackling… |
| `road.mp3` | the road, a calm leg | Moody lo-fi downtempo for a long night drive: a steady hypnotic tape-saturated drum loop with a soft kick and rim clicks, a pulsing warm analog bass, a twangy r… |
| `title.mp3` | the title | Melancholic but hopeful lo-fi hip hop: a lonely detuned felt piano melody, soft tape-warbled Rhodes chords, warm vinyl crackle, distant radio static, a slow dus… |
| `polka.mp3` | WPLK 91.7, The Empty Ballroom | A slow, melancholic, slightly drunk accordion polka played in an empty ruined ballroom, recorded onto an old warped shellac record: wheezing accordion melody, p… |
| `moth.mp3` | KMTH 95.5, The Moth Hour (with a singer) | A 1950s doo-wop slow-dance ballad heard on an old AM radio at the end of the world: a lonely male crooner with lots of plate reverb, soft backing "ooh" harmonie… |
| `choir.mp3` | CHOIR FM 107.7, between CANTOR's ads | Cheerful, sterile elevator muzak bossa nova that is a little too perfect: glassy electric piano chords, soft nylon guitar, a smooth synthetic wordless choir hum… |

The three stations' records are 60 s (`polka`, `moth`, `choir`) and play through the car radio's band-limited speaker.

## Effects and beds: `audio/sfx/`

Effects 96 kbps mono, −17 LUFS, silence trimmed; `rain` and `wind` 64 kbps mono, −26 LUFS, looped.

| File | Plays on | Prompt |
|---|---|---|
| `alarm` | the road into the Choir | An old car dashboard warning chime beeping twice, soft electronic, short |
| `ammo` | an ammo box, buying rounds | A metal ammunition box lid snapping open and rifle cartridges rattling inside, short |
| `call` | Ivy calling while you are on another station | A soft old pager alert: two gentle electronic beeps rising in pitch, repeated twice, quiet and friendly, short |
| `cantor` | CANTOR speaking, the heart falling | A distorted synthetic machine choir chord swelling, glitching and cutting out abruptly, cold and eerie, short |
| `crash` | a crash, a wreck, the barrier | A car slamming into a rusted metal wreck, crunching sheet metal and breaking glass, short impact |
| `creak` | leaning on a gate to push it open | A heavy rusty metal gate being slowly pushed open by a car bumper: a long groaning hinge creak, a scrape on gravel, an engine straining low, short |
| `crows` | crows taking off from the road | A flock of crows suddenly taking off from a road, wings flapping hard and several harsh caws, outdoors, short |
| `deliver` | a delivery | Warm hopeful chime of three soft bells ringing in a rising resolution, gentle and uplifting, a small reward, short |
| `drone` | a drone shot down | A small hostile machine drone diving with a rising electric whine, then a sharp small explosion, short |
| `fuel` | a fuel can, buying fuel | Fuel sloshing inside a metal jerry can as it is lifted, then the cap screwing shut, short |
| `gate` | arriving at a haven; quieter, a gate across the road swinging open | A heavy corrugated metal gate rolling open on rusty wheels with chains rattling, short |
| `groan` | a kill | A single low guttural rotting zombie groan outdoors at night, raspy and wet, short |
| `gun` | every shot | Single heavy automatic rifle shot from a roof-mounted turret on a car, punchy short metallic report with a small outdoor echo, one shot only |
| `hit` | running one down | Heavy wet blunt thud of a body hitting the steel front bumper of a moving car, crunchy, short |
| `pothole` | a wheel in a pothole | A car tyre slamming hard into a deep pothole at speed: a heavy suspension thump, a metallic clunk and a rattle of loose parts, short |
| `radio` | the squelch before each radio line | An old CB radio push-to-talk click with a short burst of crackling static squelch, short |
| `rain` | the rain bed (looped) | Steady rain drumming on a car roof and windshield heard from inside the car, muffled, constant |
| `scrap` | a scrap pickup | A handful of small scrap metal pieces and bolts clinking into a tin bucket, short |
| `skid` | sliding wide through a bend taken too fast | Worn car tyres squealing on wet asphalt as an old car slides wide through a tight bend, a short screech |
| `stall` | running dry or wrecked | An old car engine sputtering, coughing twice and dying out, then silence, short |
| `thunder` | after a lightning flash, later the further away it is | A distant lightning crack followed by deep rolling thunder rumbling across an empty plain at night, heard from inside a car |
| `tune` | turning the dial (its first 1.8 s) | Turning an old car radio tuning dial: a quick sweep through crackling static, whistles and tiny garbled fragments of voices and music, short |
| `wind` | the wind bed (looped) | Cold desolate wind blowing low and hollow through empty ruined streets at night, constant |
| `wraith` | a pale thing: killed, or drinking the tank | A ghostly breathy whispering wail rising and fading away, eerie apparition, airy and reverberant, short |
| `wrench` | repairs and upgrades | A mechanic's ratchet wrench clicking quickly, then a solid satisfying metal clunk, short |

## Voices: `audio/voice/` (`eleven_v4`)

Ivy is the ElevenLabs voice “Boo, Warm & Expressive”; CANTOR is “Alibi”, pitched down 12%, sped up a touch, combed and
bit-crushed by process.py so he sounds like a machine wearing a man's voice. Every line of
[story.js](../../js/sim/data/story.js) has its own file, named by its id (73 lines). Lines were read in batches
([voice-batches.json](voice-batches.json)) with `[long pause]` between them and split where the pauses fall: the word
timings from a transcription (`eleven_scribe_v1`, in [words/](words/)) say roughly where each `[long pause]` is, and each
cut snaps to the middle of the real silence (ffmpeg `silencedetect`, −38 dB) that overlaps it most, since the timings
run about half a second late. The delivery tags in brackets (`[softly]`, `[crying]`) are stripped from the subtitles.

| Take | Voice | Lines |
|---|---|---|
| `v0` | ivy | c1_a, c1_b, c1_c, c1_done, c2_a, c2_b, c2_done, c3_a, c3_b |
| `v1` | ivy | c3_done, c4_a, c4_b, c4_done, c5_a, c5_b, c5_pick, c5_done, c6_ivy_a |
| `v2` | ivy | c6_ivy_b, c6_final_a, c6_final_b, c6_final_c, end_a, end_b, end_close, leg_ruins, leg_coast |
| `v3` | ivy | leg_forest, leg_desert, leg_wastes, night, low_fuel, low_fuel2, low_ammo, no_ammo, low_hull |
| `v4` | ivy | horde, wraith, brute, drone, pickup, stranded_fuel, stranded_hull, arrive_haven, arrive_haven2 |
| `v5` | ivy | arrive_town, deliver, deliver2, deliver3, upgrade, t1_q, t1_warm, t1_cool, t2_q |
| `v6` | ivy | t2_warm, t2_cool, t3_q, t3_warm, t3_cool, t4_q, t4_warm, t4_cool, t5_q |
| `v7` | ivy | t5_warm, t5_cool |
| `v8` | cantor | c6_cantor_a, c6_cantor_b, c6_cantor_c, leg_choir |

Ivy's four road tips (`tip_bend`, `tip_rough`, `tip_gate`, `tip_bridge`, said the first time a sharp bend, a broken
stretch, a gate or a bridge comes up) were read one line per take, as `l-<id>.mp3`; process.py only trims and
normalises those.

## The other stations: `audio/radio/` (`eleven_v4`)

64 kbps mono, −19 LUFS, silence trimmed. One clip per line of [stations.js](../../js/stations.js), named by its id; the
subtitles are in `CLIPS` there. The numbers station gets a thin, flat filter and CHOIR FM's ads the same machine filter
as CANTOR (process.py).

| Clips | Station | Voice | Starts |
|---|---|---|---|
| news_1 … news_9 | KDRP 88.3, Dead Air News | “Robert” | [serious] This is K D R P, Dead Air News, still broadcasting from a basement nobody has checked on. Our top st… |
| owl_1 … owl_7 | NIGHT OWL 99.9, lost and found | “Nan” | [warmly] Good evening, dears. This is Night Owl Notices, on ninety-nine point nine. I read whatever you leave… |
| num_1 … num_4 | ??.?, the numbers | “Eryn” | [flat, monotone] Seven. Seven. Four. One. Nine. [pause] Seven. Seven. Four. One. Nine. |
| choir_1 … choir_4 | CHOIR FM 107.7, CANTOR's ads | “Alibi” | [smooth, friendly] Choir F M. The only station that listens back. |

To redo: put the raw downloads (`m-*.mp3`, `s-*.mp3`, `v*.mp3`, `l-*.mp3`, `r-*.mp3`) in one folder and run
`python3 -I game-174/dev/audio/process.py RAW_DIR game-174/dev/audio/words` from the repo root.
