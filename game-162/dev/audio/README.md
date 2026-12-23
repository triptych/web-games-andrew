# SAGEBOUND audio

Every music track, effect and voice line was generated with ElevenLabs (MCP `creative_*` tools, one flow), downloaded
as soon as each run finished (the signed links expire in a few hours) and processed by [process.py](process.py):

```bash
python3 -I game-162/dev/audio/process.py RAW_DIR          # everything in RAW_DIR -> game-162/audio/
python3 -I game-162/dev/audio/process.py RAW_DIR vo-      # only the voice lines
node game-162/dev/audio/takes.mjs                         # rebuild takes.json from the story's voiced lines
```

- **Music**: `eleven_music_v2_5`, instrumental, 30–70 s each. Loudness -18 LUFS, 80 kbps stereo, a fade at both ends so the loop seam is quiet (`victory` is a stinger with a short fade).
- **Effects**: `eleven_text_to_sound_v2`, trimmed of silence, -16 LUFS, 96 kbps mono. A Web Audio synth in [js/audio.js](../../js/audio.js) stands in for any effect that fails to load.
- **Voices**: `eleven_v4`, one take per line (`generations_count` 1), trimmed, -16 LUFS, 64 kbps mono. The lines and their speakers come from [js/sim/data/story.js](../../js/sim/data/story.js) through [takes.mjs](takes.mjs), which writes [takes.json](takes.json). Delivery tags such as `[warmly]` stay in the prompt and are spoken as direction, not words.
- In the game, music plays through `<audio>` elements routed into a gain node (so `lib/page-audio.js` silences a hidden tab), effects and voices are decoded into `AudioBuffer`s, one voice line plays at a time and ducks the music, and each has its own volume slider in Settings.

## Music (21)

1.1.0 gave each outpost a theme of its own, made with fal (`elevenlabs/music/v2.5`, five tracks, about $3) and put through
the same `process.py`. `music-town`, which all five used to share, is only the fallback for a town without one.

| File | Settings | Prompt |
|---|---|---|
| `audio/music-title.mp3` | 70 s | Instrumental main theme for a 1990s Super Nintendo fantasy role-playing game, warm sampled orchestra in the style of a classic 16-bit JRPG soundtrack. Opens with a lone harp and a soft flute stating a noble, hopeful melody, then strings swell, French horns take the melody in a heroic major key, timpani rolls, a brief wistful minor bridge with oboe, and a triumphant final statement with full orchestra and bells. 84 bpm. No vocals. |
| `audio/music-village.mp3` | 60 s | Instrumental village theme for a 1990s 16-bit fantasy JRPG: a lively, cosy market town in spring. Bouncy pizzicato strings, a cheerful tin whistle and recorder melody, plucked lute and accordion, light hand drum and tambourine, glockenspiel sparkles. Warm, friendly and busy, loops smoothly. 108 bpm, major key. No vocals. |
| `audio/music-world.mp3` | 60 s | Instrumental overworld travelling theme for a 1990s 16-bit fantasy JRPG: an adventurous, sweeping march across a wide continent. Snare drum march rhythm, bold brass melody with trumpets and horns, soaring strings answering, a flute counter-melody, cymbal swells. Optimistic and heroic, loops smoothly. 112 bpm, major key. No vocals. |
| `audio/music-town.mp3` | 60 s | Instrumental travelling-bazaar town theme for a 1990s 16-bit fantasy JRPG: a busy faraway trading port. Hammered dulcimer and mandolin melody, frame drum and shaker groove, fiddle, a jaunty clarinet, light bells. Curious, exotic but friendly, loops smoothly. 100 bpm, dorian mode. No vocals. |
| `audio/music-saltreach.mp3` | 60 s, fal | Loopable 16-bit SNES-style JRPG town theme for a windswept fishing harbour. Lilting 6/8 sea-shanty feel, 100 BPM, D major with a wistful turn to B minor, concertina and tin whistle melody, plucked guitar, soft hand drum, warm chiptune bass, orchestral strings pad. Cheerful, salty, nostalgic. Starts straight on the main groove, steady energy throughout, no intro swell, no big ending. |
| `audio/music-emberfall.mp3` | 60 s, fal | Loopable 16-bit SNES-style JRPG town theme for a mining town on a volcano's shoulder. Sturdy working rhythm, 92 BPM, G minor dorian, anvil-like metallic percussion on the off-beats, low brass and bassoon melody, marimba ostinato, warm strings, chiptune bass. Proud, gruff, warm-hearted. Starts straight on the main groove, steady energy throughout, no intro swell, no big ending. |
| `audio/music-skyharbor.mp3` | 60 s, fal | Loopable 16-bit SNES-style JRPG town theme for a cliff harbour of flying sail-skiffs high above the clouds. Airy and adventurous, 112 BPM, E lydian, soaring flute and french horn melody, harp arpeggios, light snare, bright square-wave counter melody, strings. Breezy, hopeful, wide open. Starts straight on the main groove, steady energy throughout, no intro swell, no big ending. |
| `audio/music-quillhaven.mp3` | 60 s, fal | Loopable 16-bit SNES-style JRPG town theme for a white-towered scholars' city on a lake. Elegant baroque minuet feel in 3/4, 96 BPM, A minor to C major, harpsichord and celesta melody, pizzicato strings, clarinet, soft chiptune bells. Curious, studious, graceful. Starts straight on the main groove, steady energy throughout, no intro swell, no big ending. |
| `audio/music-sunscar.mp3` | 60 s, fal | Loopable 16-bit SNES-style JRPG town theme for a busy desert oasis bazaar. Lively, 108 BPM, D phrygian dominant, oud and ney flute melody, darbuka and finger cymbals, plucked strings, warm synth bass, square-wave ornaments. Colourful, playful, sun-baked. Starts straight on the main groove, steady energy throughout, no intro swell, no big ending. |
| `audio/music-forest.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: a deep enchanted forest, mysterious and green. Soft marimba and kalimba ostinato, breathy wooden flute melody, low pizzicato bass, harp glissandi, distant wind chimes, light hand percussion. Mysterious but gentle, loops smoothly. 92 bpm, minor key. No vocals. |
| `audio/music-tide.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: a sunken temple deep underwater. Slow rippling electric piano and celesta arpeggios, a sad wordless-sounding oboe melody, deep string pads, soft gong and bell tones echoing as if through water, gentle bubbling textures. Haunting, calm and lonely, loops smoothly. 76 bpm, minor key. No vocals. |
| `audio/music-ember.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: a volcanic forge deep inside a mountain. Heavy taiko drums and anvil strikes in rhythm, low brass and cellos driving an ostinato, a fierce trumpet melody, rumbling bass, sizzling cymbals. Hot, dangerous and determined, loops smoothly. 120 bpm, phrygian minor. No vocals. |
| `audio/music-sky.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: a spire of floating islands high in the storm clouds. Soaring string runs, a bright piccolo and flute melody, harp arpeggios, airy synth pad, rolling timpani like thunder, triangle and chimes. Exhilarating, windswept and vast, loops smoothly. 126 bpm, lydian major. No vocals. |
| `audio/music-academy.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: an endless magical library where books fly. Harpsichord and pizzicato strings in a clever baroque counterpoint, ticking clock percussion, a bassoon and clarinet playing a puzzling melody, celesta sparkles. Curious, scholarly and a little eerie, loops smoothly. 104 bpm, minor key. No vocals. |
| `audio/music-desert.mp3` | 60 s | Instrumental dungeon theme for a 1990s 16-bit fantasy JRPG: ancient glass tombs buried under a blazing desert. Oud and ney flute melody in a hijaz scale, darbuka and frame drum groove, low drone strings, shimmering finger cymbals, a sense of heat and ancient mystery. Loops smoothly. 96 bpm. No vocals. |
| `audio/music-hush.mp3` | 60 s | Instrumental final dungeon theme for a 1990s 16-bit fantasy JRPG: a colourless tower where all sound is being stolen. Sparse detuned music box, a cracked bell tolling, slow dissonant string clusters, a broken lute phrase that keeps stopping short, deep sub pulses, long silences between phrases. Ominous, sorrowful and tense, loops smoothly. 70 bpm, minor key. No vocals. |
| `audio/music-battle.mp3` | 60 s | Instrumental battle theme for a 1990s 16-bit fantasy JRPG, in the style of classic Super Nintendo turn-based battle music. Fast driving bass line, punchy orchestral stabs, a heroic trumpet and electric organ melody, snare and tom fills, rapid string ostinato. Energetic, catchy and urgent, loops smoothly. 150 bpm, minor key. No vocals. |
| `audio/music-boss.mp3` | 60 s | Instrumental boss battle theme for a 1990s 16-bit fantasy JRPG. Pounding timpani and low brass riff, frantic string runs, a menacing pipe organ, distorted rock guitar layered with orchestra, choir-like synth pad stabs, crashing cymbals. Dramatic, dangerous and epic, loops smoothly. 160 bpm, harmonic minor. No vocals. |
| `audio/music-final.mp3` | 70 s | Instrumental final boss theme for a 1990s 16-bit fantasy JRPG: the fallen seventh sage who stole all music from the world. Begins with a lonely broken lute and a tolling bell, then explodes into a massive pipe organ, full orchestra and rock drums, a tragic violin melody fighting against crushing brass, a heroic horn counter-theme rising at the end. Desperate, grand and sorrowful, loops smoothly. 168 bpm, minor key. No vocals. |
| `audio/music-victory.mp3` | 9 s | Short instrumental victory fanfare for a 1990s 16-bit fantasy JRPG after winning a battle: a bright triumphant trumpet fanfare with rising triplets, snare roll, strings and cymbal, ending on a held major chord. No vocals. |
| `audio/music-sage.mp3` | 45 s | Instrumental theme for meeting a wise ancient sage in a sacred chamber, 1990s 16-bit fantasy JRPG. Reverent and luminous: sustained string choir pad, slow harp arpeggios, a solemn cello melody answered by a hopeful French horn, soft bells and celesta. Calm, awe-filled and moving, loops smoothly. 66 bpm, major key. No vocals. |

## Effects (29)

| File | Settings | Prompt |
|---|---|---|
| `audio/sfx-hit.mp3` | 0.6 s, influence 0.6 | Retro 16-bit video game sword slash hitting an enemy, a quick swish and a punchy impact, short and crisp |
| `audio/sfx-crit.mp3` | 0.9 s, influence 0.6 | Retro 16-bit video game critical hit, a heavy metallic slash with a bright ringing clang and a deep thud |
| `audio/sfx-fire.mp3` | 1.2 s, influence 0.5 | Fantasy fire spell, a burst of roaring flame whooshing and crackling, game sound effect |
| `audio/sfx-frost.mp3` | 1.2 s, influence 0.5 | Fantasy ice spell, crystals forming with a cold shimmering chime and a sharp ice shatter, game sound effect |
| `audio/sfx-storm.mp3` | 1.2 s, influence 0.5 | Fantasy lightning spell, an electric crackle and a sharp thunder crack, game sound effect |
| `audio/sfx-earth.mp3` | 1.2 s, influence 0.5 | Fantasy earth spell, rocks erupting from the ground with a deep rumble and stone crunch, game sound effect |
| `audio/sfx-tide.mp3` | 1.2 s, influence 0.5 | Fantasy water spell, a crashing wave splash with bubbles, game sound effect |
| `audio/sfx-gale.mp3` | 1.2 s, influence 0.5 | Fantasy wind spell, a fast swirling gust of air whooshing past, game sound effect |
| `audio/sfx-light.mp3` | 1.3 s, influence 0.5 | Holy light spell, a radiant choir-like shimmer and bright bell chime rising, game sound effect |
| `audio/sfx-shadow.mp3` | 1.3 s, influence 0.5 | Dark shadow spell, a low ominous whoosh with a distorted reverse swell and a muffled thump, game sound effect |
| `audio/sfx-arcane.mp3` | 1.2 s, influence 0.5 | Arcane magic missile spell, a glittering magical zap with sparkling twinkles, game sound effect |
| `audio/sfx-heal.mp3` | 1.3 s, influence 0.5 | Healing spell in a retro fantasy RPG, a gentle rising harp arpeggio with soft sparkles |
| `audio/sfx-buff.mp3` | 1 s, influence 0.5 | Power-up buff in a retro RPG, a quick bright ascending synth sweep with a ding |
| `audio/sfx-debuff.mp3` | 1 s, influence 0.5 | Curse debuff in a retro RPG, a descending warbling wobble with a sour low tone |
| `audio/sfx-ko.mp3` | 1 s, influence 0.5 | Retro 16-bit RPG enemy defeated, a fizzing dissolve with a soft poof as the monster fades away |
| `audio/sfx-encounter.mp3` | 1.2 s, influence 0.5 | Retro RPG battle start transition, a fast swirling whoosh rising into a sharp sword unsheathing sting |
| `audio/sfx-chest.mp3` | 1.2 s, influence 0.5 | Opening a wooden treasure chest, a creaky hinge then a magical sparkling chime of treasure |
| `audio/sfx-coins.mp3` | 0.8 s, influence 0.5 | A handful of gold coins clinking into a pouch, shop purchase sound |
| `audio/sfx-stairs.mp3` | 1.2 s, influence 0.5 | Footsteps hurrying down stone stairs in a dungeon with a short echo |
| `audio/sfx-trap.mp3` | 1 s, influence 0.5 | A dungeon trap springing, a mechanical click then metal spikes shooting up with a scrape |
| `audio/sfx-levelup.mp3` | 1.8 s, influence 0.5 | Retro 16-bit RPG level up jingle, a short bright ascending arpeggio on bells and synth ending in a sparkle |
| `audio/sfx-splash.mp3` | 1 s, influence 0.5 | A fishing line cast with a whip of the rod and a small bobber plopping into a pond |
| `audio/sfx-catch.mp3` | 1.2 s, influence 0.5 | Reeling in a fishing line quickly and a fish leaping out of the water with a big splash |
| `audio/sfx-cook.mp3` | 1.5 s, influence 0.5 | Food sizzling in a hot pan with a quick stir of a wooden spoon |
| `audio/sfx-forge.mp3` | 1.2 s, influence 0.5 | A blacksmith hammer striking hot metal on an anvil twice with ringing clangs and a steam hiss |
| `audio/sfx-dig.mp3` | 0.8 s, influence 0.5 | A garden hoe digging into soft soil, a short earthy scrape |
| `audio/sfx-gift.mp3` | 3 s, influence 0.5 | A sacred power being granted by an ancient sage, a deep resonant gong swell blooming into shimmering choir pads and bright crystalline chimes |
| `audio/sfx-flee.mp3` | 0.9 s, influence 0.5 | Retro RPG party running away from battle, quick scurrying footsteps fading with a swoosh |
| `audio/sfx-bell.mp3` | 3 s, influence 0.5 | A large bronze village bell tower ringing out three times with a long warm resonant decay |

## Voice cast

Voices were picked from `creative_list_voices`. Maelis was first cast with a voice its owner then withdrew; her lines were remade with Tess.

| Character | ElevenLabs voice | voice_id |
|---|---|---|
| narrator | George | `JBFqnCBsd6RMkjVDRZzb` |
| maribel | Beatrice | `kkPJzQOWz2Oz9cUaEaQd` |
| sylvara | Elariel | `ksryVoNAGZT8GxWCTiVm` |
| maelis | Tess | `4BAlflaQyhIcCfHiEI7x` |
| ignar | Angus | `lpJ712UnnFDmLdkFINx5` |
| aeris | Elowen | `3bMMFnv44fDwVPsFtKwZ` |
| quillon | Eldrin | `LvmvHEBEmMJBJw9UuhwO` |
| sahra | Emily E | `shxiT2u2pmW8clQB3bvD` |
| vesper | Callum | `N2lVS1w4EtoT3dr4eOWO` |
| jory | Ayla | `b8JMPeNuVrqqWExQc8e9` |
| hollis | Devry | `Nagtyt9MktF8AWSgjotJ` |
| brannoc | Harry | `SOYHLrjzK2X1ezoPC6cr` |
| ysolde | Annie | `bjoUrk7s2fY9cu2u67KF` |
| fennel | Alan Ace | `1riC9LCgsmhq4ZULTvAz` |
| cobb | Cedric M | `5hwrYfkFdtVsiDRs66iv` |
| bertha | Dusty Garner | `EMYWJ6jws25NB7xJgDxG` |
| odo | Alden | `S9V0fuqWOqX0i8Kb8ctu` |
| pell | Nick | `fOnuiViYKLWxCkDlrxWH` |

## Voice lines (44)

| File | Speaker | Line |
|---|---|---|
| `audio/vo-nar-1.mp3` | narrator | Long ago, seven sages sang the world of Elyndra into colour. Six sang of forest and sea, of flame and sky, of the written word and the shifting sand. The seventh, Vesper, sang of silence. |
| `audio/vo-nar-2.mp3` | narrator | One autumn the seventh sage stopped singing. Wherever his silence spread, the colour drained out of the world. The people called it the Hush. |
| `audio/vo-nar-3.mp3` | narrator | In the village of Hearthmere the old bell no longer rings. And on the morning this story begins, someone has come to answer it. |
| `audio/vo-mar-1.mp3` | maribel | Oh! You gave me a start. Come in out of the grey, love. You're the one who answered my letter, aren't you? Good. We haven't much time. |
| `audio/vo-mar-2.mp3` | maribel | The Hush has reached the Thornwood. The six sages were taken one by one and sealed in their own sanctums. Free them, and they will teach you what they know. |
| `audio/vo-mar-3.mp3` | maribel | You'll not get far alone. The Guild will help you find companions. And come home to rest when you're weary. The kettle's always on. |
| `audio/vo-syl-1.mp3` | sylvara | You came. I could feel your footsteps through every root of the Thornwood. Thank you, children of the hearth. |
| `audio/vo-syl-2.mp3` | sylvara | Take my bloom, and my bow. Wherever you walk, the thorns will step aside for you. |
| `audio/vo-mar-4.mp3` | maribel | Sylvara is free! I heard the bell hum last night, just a little. The roads east are opening. Saltreach and Emberfall will need you now. |
| `audio/vo-mae-1.mp3` | maelis | The bell rings again. I had forgotten how my own voice sounded beneath the waves. |
| `audio/vo-mae-2.mp3` | maelis | Breathe the tide as I do. Deep water and fierce currents will carry you now, instead of holding you back. |
| `audio/vo-ign-1.mp3` | ignar | Ha! Feel that? The forge is warm again. Took you long enough, little sparks. |
| `audio/vo-ign-2.mp3` | ignar | Here: the fire of the sun in your palm, and my hammer besides. Bring me your blades, and I'll teach them to burn past their limits. |
| `audio/vo-mar-5.mp3` | maribel | Jory has been up all night over her plans. Something about a sky-skiff to reach the Spire. Do go and see her. |
| `audio/vo-jor-1.mp3` | jory | A skiff that rides the wind! I just need a heart that never cools, and something that can sing to the sky. A Forge Core and a bell shard, I reckon. |
| `audio/vo-jor-2.mp3` | jory | The Skylark is ready! She'll ride the wind all the way up to Gale Spire. Sail her from Skyharbor. And bring her back in one piece! |
| `audio/vo-aer-1.mp3` | aeris | The wind was caged, and I was caged with it. Now listen to it run! |
| `audio/vo-aer-2.mp3` | aeris | Step where there is no ground, and the wind will be your floor. Nothing will ever catch you again. |
| `audio/vo-mar-6.mp3` | maribel | Word came by skiff from the east. Quillhaven's books are emptying themselves, and in Sunscar the sand runs upward. Two sages left to free, love. |
| `audio/vo-qui-1.mp3` | quillon | Every word I ever wrote was being unwritten. You arrived just before the last page. |
| `audio/vo-qui-2.mp3` | quillon | Knowledge is a spell in itself. Your spells will hold another rune, and no riddle will bar your way. |
| `audio/vo-sah-1.mp3` | sahra | Sand runs one way only, unless you know how to ask it kindly. Thank you, travellers. |
| `audio/vo-sah-2.mp3` | sahra | Take the hourglass, and my blade. Quicksand will not hold you, and every road home is now a single step. |
| `audio/vo-mar-7.mp3` | maribel | All six sages are singing again. Can you hear it? The road to Hushspire has opened at the Crossing. Whatever waits there, Hearthmere will be waiting for you. |
| `audio/vo-ves-1.mp3` | vesper | So. The six are singing again, and you have climbed all this way to make me listen. |
| `audio/vo-ves-2.mp3` | vesper | Do you know what it is to sing for a thousand years and never once be heard? I only wanted quiet. Is that so much to ask? |
| `audio/vo-ves-3.mp3` | vesper | Then let there be nothing left to hear at all! |
| `audio/vo-ves-4.mp3` | vesper | I can hear it. All of it. Six voices, and yours. Perhaps there is room for a seventh after all. |
| `audio/vo-nar-4.mp3` | narrator | And so the seventh sage was heard at last. Colour ran back into Elyndra like dawn into a valley, and the bell of Hearthmere rang out across the hills. |
| `audio/vo-mar-8.mp3` | maribel | Listen to it! Oh, listen to that bell. You did it, all of you. Welcome home. |
| `audio/vo-nar-5.mp3` | narrator | But far to the north-east, beneath the Starwell crater, something old stirred at the sound of the bell, and opened its eyes. |
| `audio/vo-nar-6.mp3` | narrator | Beneath the sage's chamber the Echo Depths stir awake: floors without end, for those who dare. Return to this sanctum to descend. |
| `audio/vo-mar-9.mp3` | maribel | There now. You're home, and you're safe. Rest, and try again when you're ready. The Hush can wait one more night. |
| `audio/vo-nar-7.mp3` | narrator | The great wyrm of the Starwell falls still, and its stars scatter into the sky. Elyndra is whole. But the Echo Depths still call, for anyone who never wants the song to end. |
| `audio/vo-mar-inn.mp3` | maribel | Welcome home, love. A warm bed and a hot meal are waiting. |
| `audio/vo-hol-1.mp3` | hollis | Looking for strong arms, or a new trade to learn? You've come to the right hall. |
| `audio/vo-bra-1.mp3` | brannoc | The steel's hot. What'll it be? |
| `audio/vo-ysl-1.mp3` | ysolde | Mind the floating books. Some of them bite. |
| `audio/vo-fen-1.mp3` | fennel | Herbs, tonics, and the occasional explosive. Mind your step. |
| `audio/vo-cob-1.mp3` | cobb | Buy low, sell high, and never trust a gull with your purse. |
| `audio/vo-ber-1.mp3` | bertha | Hungry? Course you are. Pull up a stool, and tell me what you've brought. |
| `audio/vo-jor-3.mp3` | jory | Careful! That one's still ticking. What can I build for you? |
| `audio/vo-odo-1.mp3` | odo | The fish are biting today. Mostly. |
| `audio/vo-pel-1.mp3` | pell | Good soil wants good hands. Come and see how your crops are doing. |
