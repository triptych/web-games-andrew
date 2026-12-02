# Sound (ElevenLabs)

Made on one ElevenLabs flow ("CRYPTDOOR BBS game audio") with the MCP `creative_*` tools; the downloads go in `raw/` (not in git) and
`python3 game-158/dev/audio/process.py` encodes them into `assets/audio/` (1.6 MB: effects 96 kbps mono, music 80 kbps stereo with a fade at each end).

## Effects (`eleven_text_to_sound_v2`, prompt influence 0.5 to 0.6)

| File | Length | Prompt (short) | Used for |
|---|---|---|---|
| `sfx-modem` | 11 s | 1990s dial-up modem: dial tone, touch tones, the handshake squeal, static, carrier lock | the boot screen |
| `sfx-carrier` | 5 s | an old modem locking onto a BBS carrier: a rising warble, a burst of data static, a steady carrier tone | signing in (log in or register) |
| `sfx-key` | 0.5 s | one crisp mechanical keystroke | list moves, typing |
| `sfx-beep` | 0.5 s | a retro terminal beep, PC-speaker menu select | actions |
| `sfx-chime` | 1 s | BBS new-mail notification: two rising 8-bit beeps | login, story beats, a new caller |
| `sfx-hit` | 0.8 s | sword strike with a crunchy 8-bit impact | a fight won |
| `sfx-loot` | 1 s | gold coins and treasure, a sparkling chiptune jingle | loot (pitch rises with rarity) |
| `sfx-levelup` | 2 s | 8-bit level-up fanfare, a rising arpeggio to a held chord | level-ups |
| `sfx-quest` | 3 s | triumphant 8-bit quest-complete fanfare | quests, the ending |
| `sfx-defeat` | 2.5 s | a sad descending game-over jingle with a low buzz | a wipe |
| `sfx-rest` | 2.5 s | a soft harp glissando, a sigh, a door closing | rest, swap |
| `sfx-hangup` | 2 s | a modem hanging up: relay click, dying carrier, static | Goodbye |
| `sfx-boss` | 2.5 s | an ominous low-brass boom with an 8-bit growl | a boss appears |
| `sfx-recruit` | 1.5 s | tavern door creak, a mug clink, a cheer | hiring |
| `sfx-equip` | 0.8 s | armour and buckles fastened, a clink-clank | equipping |

## Music: played from notes, not recorded

The first version used two ElevenLabs music loops, which came out orchestral and synthwave, not BBS-era. The music is now [js/music.js](../../js/music.js) played live as chip voices by [audio.js](../../js/audio.js): `bbs` (A minor, 100 bpm, menus) and `quest` (E minor, 144 bpm, the Door), each a pulse lead, a thin pulse arpeggio, a triangle bass and noise drums; a one-voice `pcspeaker` style exists for the Hercules look. The two generated loops are gone from the repo.

<details><summary>The generated loops that were replaced</summary>

## Music (`eleven_music_v2_5`, instrumental, 60 s each, about 900 credits)

| File | Prompt (short) | Used for |
|---|---|---|
| `music-bbs` | moody 8-bit dungeon-crawler theme: square bass, slow minor arpeggios, a lonely triangle lead, noise hats | the login, the menus |
| `music-quest` | driving 8-bit adventure march: bouncy bass, a heroic pulse lead, snappy noise drums | in the Door |

</details>

The whole effects run cost about 1,000 credits; the two music loops that were replaced cost about 1,800 more (the estimate said 3,650). Any file that fails to load falls back to a short Web Audio synth tone ([audio.js](../../js/audio.js)).
