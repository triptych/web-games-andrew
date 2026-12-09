# WORLDBREAK: audio

All music, sound effects and the announcer were made with ElevenLabs (the creative flow tools), then
processed with `python3 -I game-167/dev/audio/process.py RAW_DIR` (needs ffmpeg): music normalised to
-18 LUFS with soft ends so the loop seam is quiet, effects trimmed and normalised to -16 LUFS, and the
announcer take cut into one file per line at the times in `takes.json`.

| What | Model | Files |
|---|---|---|
| Music | `eleven_music_v2_5`, instrumental | 7 tracks, `music-*.mp3` |
| Sound effects | `eleven_text_to_sound_v2` | 30, `sfx-*.mp3` |
| Announcer | `eleven_v4` text to speech, voice **David - Sports Arena Announcer** (`DduhIyyKkOosbP8VefhP`), English | one take, cut into 19 `vo-*.mp3` |

Which stage plays which battle track is `STAGE_MUSIC` in `js/audio.js` (synth, rock or folk; the void gets the
boss theme). The raw battle tracks were named `music-battle-rock`, `-synth` and `-folk` and are shipped as
`music-rock`, `music-synth` and `music-folk`.

## Music

| File | Length | Prompt |
|---|---|---|
| `music-title` | 75 s | Instrumental main title theme for a 2000s Japanese anime arcade fighting game: heroic and epic, driving J-rock electric guitars and a soaring lead guitar melody over a full orchestra with brass stabs and taiko drums, 160 BPM, key of D minor, a dramatic build-up intro then a big anthemic hook, ends on a strong final chord. No vocals. |
| `music-select` | 40 s | Instrumental character select screen music for a 2000s anime arcade fighting game: funky and confident jazz-fusion with slap bass, clean funk guitar chords, bright synth brass and crisp breakbeat drums, 128 BPM, a catchy repeating groove that loops seamlessly, energetic but leaves room for menu sounds. No vocals. |
| `music-rock` | 80 s | Instrumental battle music for an anime arcade fighting game stage: fast aggressive J-rock with chugging palm-muted rhythm guitars, a shredding melodic lead guitar, punchy bass and double-kick drums, 175 BPM, E minor, relentless energy from the first second with no slow intro, a memorable heroic guitar hook, built to loop. No vocals. |
| `music-synth` | 80 s | Instrumental battle music for an anime arcade fighting game neon city stage: high-energy drum and bass mixed with synthwave, pulsing analog bass, bright arpeggiated synths, a soaring retro lead synth melody and hard breakbeats, 174 BPM, A minor, starts immediately at full energy with no slow intro, built to loop. No vocals. |
| `music-folk` | 80 s | Instrumental battle music for an anime arcade fighting game fantasy stage: celtic folk metal, a fast fiddle and tin whistle melody over driving rock drums, galloping bass and distorted rhythm guitars, bodhran accents, 165 BPM, D dorian, adventurous and fierce, starts immediately at full energy with no slow intro, built to loop. No vocals. |
| `music-boss` | 80 s | Instrumental final boss music for an anime arcade fighting game: an unfinished being made of placeholder graphics. Dark epic orchestral metal with an ominous wordless choir, pounding timpani, heavy downtuned guitars, and glitchy stuttering digital synths and bitcrushed chiptune fragments breaking through, 150 BPM, C minor, menacing yet tragic, starts with tension and builds fast, built to loop. No lyrics. |
| `music-story` | 55 s | Instrumental story scene music for an anime fighting game's dialogue cutscenes: hopeful and bittersweet, gentle piano melody with warm strings, soft acoustic guitar and light pads, 84 BPM, F major, quietly heroic, like friends from many worlds coming together, loops seamlessly. No vocals. |

## Sound effects

| File | Length | Prompt influence | Prompt |
|---|---|---|---|
| `sfx-hit_l` | 0.6 s | 0.6 | a quick sharp punch impact hitting a body, snappy anime fighting game light hit sound, punchy and crisp |
| `sfx-hit_h` | 0.8 s | 0.6 | a heavy powerful kick impact smashing into a body with a deep thump and crack, anime fighting game heavy hit |
| `sfx-hit_x` | 1.2 s | 0.6 | a massive explosive super-move impact: a huge boom with a crackling energy burst and bass drop, anime fighting game finishing blow |
| `sfx-block` | 0.5 s | 0.6 | a blocked attack hitting a raised guard: a dull muffled thud with a short metallic clank, fighting game block sound |
| `sfx-whiff_l` | 0.5 s | 0.6 | a fast swoosh of a fist cutting through the air, short and light |
| `sfx-whiff_h` | 0.6 s | 0.6 | a big heavy whoosh of a kick sweeping through the air |
| `sfx-jump` | 0.5 s | 0.6 | a light quick jump sound, a soft cloth flutter and a small airy whoop |
| `sfx-land` | 0.5 s | 0.6 | feet landing on the ground after a jump, a short soft thud with a scuff |
| `sfx-dash` | 0.5 s | 0.6 | a quick sliding dash on the floor, a fast scrape and an air rush |
| `sfx-throw` | 0.9 s | 0.6 | a fighter grabbing and slamming an opponent to the ground in a throw: a grab rustle then a heavy body slam |
| `sfx-fall` | 0.9 s | 0.6 | a body crashing onto the ground and bouncing, a heavy thud with a skid |
| `sfx-fireball` | 0.8 s | 0.6 | an energy fireball being launched from the hands: a charging hum then a powerful whooshing blast of energy, anime fighting game projectile |
| `sfx-boom` | 0.8 s | 0.6 | a projectile exploding on impact, a bright crackling energy pop with a short boom |
| `sfx-beam` | 1.6 s | 0.6 | a huge charged energy beam firing, a powerful sustained laser roar with crackling electricity |
| `sfx-superflash` | 1 s | 0.6 | a dramatic super move activation sting: a bright shimmering flash, a rising whoosh and a hard metallic slam, anime fighting game super flash |
| `sfx-tag` | 0.8 s | 0.6 | a quick tag swap in a team fighting game: a hand slap followed by a fast whoosh as a new fighter jumps in |
| `sfx-ko` | 2 s | 0.6 | a final knockout blow in a fighting game: a huge slow-motion impact with a deep boom and a long reverberating echo tail |
| `sfx-clash` | 0.8 s | 0.6 | two energy projectiles colliding and cancelling out, a bright crystalline crash with sparks |
| `sfx-slam` | 1 s | 0.6 | a fighter slamming the ground with a powerful ground-pound, a deep rumbling earth impact with flying rubble |
| `sfx-electric` | 0.8 s | 0.6 | a crackling electric zap attack, short sharp lightning sizzle |
| `sfx-fire` | 0.9 s | 0.6 | a roaring burst of flame from an attack, a fast whoosh of fire |
| `sfx-ice` | 0.8 s | 0.6 | a sharp ice spell attack, crystalline freezing crackle and shatter |
| `sfx-wind` | 0.8 s | 0.6 | a gust of magical wind slicing past, a fast swirling whoosh |
| `sfx-magic` | 0.9 s | 0.6 | a sparkling magic spell cast, bright shimmering chimes and a soft energy pulse |
| `sfx-meter` | 0.7 s | 0.6 | a power gauge filling up a full bar, a bright rising chime ding |
| `sfx-ui_move` | 0.5 s | 0.6 | a short clean menu cursor tick, crisp digital click |
| `sfx-ui_ok` | 0.5 s | 0.6 | a menu confirm sound in an arcade fighting game, a bright punchy select chime |
| `sfx-ui_back` | 0.5 s | 0.6 | a menu cancel sound, a short soft descending blip |
| `sfx-crowd` | 5 s | 0.5 | a small enthusiastic crowd cheering and clapping at a street fight, then dying down |
| `sfx-glitch` | 1.2 s | 0.6 | a digital glitch burst, stuttering corrupted computer noise and bitcrushed static |

## Announcer

One take of every line, with a pause between lines (the `[pause]` and the delivery tags are v4 audio tags):

```text
[shouting, arena announcer, huge hype] WORLDBREAK!

[pause] Choose your team!

[pause] Round one!

[pause] Round two!

[pause] Round three!

[pause] Final round!

[pause] Ready?

[pause] FIGHT!

[pause] K.O.!

[pause] Double K.O.!

[pause] Time!

[pause] Perfect!

[pause] You win!

[pause] [disappointed] You lose.

[pause] Draw game!

[pause] Great!

[pause] Here comes a new challenger!

[pause] Continue?

[pause] [low] Game over.
```
