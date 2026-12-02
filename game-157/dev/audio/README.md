# Music, effects and voices (ElevenLabs)

All made on one ElevenLabs flow ("EBBTIDE game audio") with the MCP `creative_*` tools; downloads in `raw/` (not in git); `python3 game-157/dev/audio/process.py` encodes them into `assets/audio/` (7.3 MB).

## Music (`eleven_music_v2_5`, instrumental, ≈15 credits a second)

| File | Length | Prompt (short) |
|---|---|---|
| `music-title` | 75 s | solo piano, aching melody, strings, celtic harp, wooden flute; bittersweet, the end of a long journey |
| `music-road` | 75 s | fingerpicked guitar and pizzicato walking pace, flute and fiddle folk melody |
| `music-battle` | 60 s | driving strings ostinato, brass stabs, harp, taiko; heroic, slightly melancholy |
| `music-boss` | 60 s | minor-key orchestra, wordless choir, organ, timpani; epic and sorrowful |
| `music-camp` | 60 s | nylon guitar, accordion, music box, cello; a campfire under stars |
| `music-ebb` | 45 s | sparse felt piano, string pad, celesta: a tide going out (also the Citadel's theme) |
| `music-fen` | 45 s | low whistle, bowed psaltery, harp; misty, lonely (Greyfen, the Thornwood, Skyreach) |
| `music-coast` | 60 s | concertina and fiddle shanty waltz; joy with a lump in the throat |
| `music-ending` | 90 s | piano reprise growing to full orchestra and back to the sea |

The first estimate for ten tracks of 60–120 s was 22,000 credits; trimmed to nine of 45–90 s (8,600). Encoded at 80 kbps with a fade at the loop seam.

## Effects (`eleven_text_to_sound_v2`, ≈3 credits a second)

`sfx-slash, arrow, blunt, fire, frost, storm, light, water, heal, crack, break, restore, ko, victory, ebb, ui, bell, gift` and the loops `amb-fire`, `amb-sea` (10 s, `loop: true`). Trailing silence trimmed; 96 kbps mono (ambience 64).

## Voices (`eleven_v4`, one take per character, ≈1 credit a character)

| Character | Voice | Lines |
|---|---|---|
| Narrator | Beatrice — Mature Female Storyteller | n_open, n_sea, n_end, n_claim |
| Corwen | Alden — Tired Old Man | c_hurry, c_wyrm, c_names, c_no, b_corwen1/2 |
| Vaskhar / the Echo | Matthew Schmitz — Ancient Sage | v_hello, v_curse, e_echo |
| Pell | Harry — Fierce Warrior | p_meet, p_cause, b_pell |
| Marisol | Wren — Warm, Grounded and Sincere (the first choice, "Andrea", was disabled by its owner mid-run) | m_tide, m_worth, m_worth2, b_marisol |
| Brother Ilo | Aaron — Calm & Authentic | i_bell, i_end, b_ilo |
| Kestrel | Emma — Wry, Gritty Hero | k_hound, k_end, k_yours, b_kestrel |
| Wennick | Eldrin — Wise Epic Fantasy Storyteller | w_wennick |
| Gubb | Mossbeard — The God of the Wild | g_gubb |

Each take held all of a character's lines separated by `[long pause]`, with delivery tags. The status call returns every word's start and end, so `process.py` cuts each line at its first and last word (`CUTS`), pads it 60 ms before and 280 ms after, and encodes 64 kbps mono. In the script a `{ voice: 'id' }` step sits right before the line it speaks; `b_*` are battle barks, played at most once every 14 seconds with a 35% chance. Voices duck the music while they play.
