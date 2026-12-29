# Gemcore dev tools

Run from the repo root.

| Command | What it does |
|---|---|
| `node game-002/dev/simtest.mjs` | Rules tests (matches, every special and combo, obstacles, boosters, bonus round, determinism), quest and gift-streak tests, then a goal-aware bot plays every level. `BOT=40` for 40 games per level, `LEVEL=12` for one level, `MODE=casual` for the random-swap bot. |
| `node game-002/dev/calibrate.mjs > tune.json` | Sets each level's moves, score goal and star scores from bot play (casual and goal-aware), printing the table that `js/levels.js` keeps as `TUNE`. Re-run it after editing a level map. |
| `node game-002/dev/browsertest.mjs` | Real Chromium, serving the repo through Playwright's request routing (no server process). Desktop: real mouse swipes through a whole level, hover, a hammer, pause, quests, shop, settings, the map, three obstacle levels, blocked storage, and quest rollover by day and week. Phone (`iPhone 13`): the same with touch events. `VIEWS=phone`, `SHOTS=dir`. |
| `python3 -I game-002/dev/art/process.py RAW` | Raw ElevenLabs pictures to `art/*.webp`: Jewel's four poses and the six gems keyed off magenta, backdrops and title resized. |
| `python3 -I game-002/dev/audio/process.py RAW` | Raw ElevenLabs audio to `audio/*.mp3`: music looped by an equal-power crossfade, effects and voice trimmed, faded and normalised. |

## Playgama

From `game-002/dev/playgama`, run `npm ci` and `npm run build`. The build prints a new temporary directory containing the standalone portal files, with `index.html` and the Bridge config at its root. Serve that directory over HTTP (for example, `python -m http.server 5503 --bind 127.0.0.1`) and open its URL in the [Playgama QA Tool](https://wiki.playgama.com/playgama/faq/submitting-a-game.md#how-do-i-test-before-publishing). If preparing an upload, ZIP the contents, not the enclosing directory.

Run `npx playwright install chromium` once and `npm test` for a desktop and touch-browser test of the generated build with a simulated Bridge host. It checks startup order, first-level play, platform mute and pause, normal and skipped ads, and save restoration.

The portal build leaves the website entry point alone. It uses Bridge storage only (website saves are not imported), bundled audio, and no Garden links, service worker, or site play counter. Interstitials are requested only when leaving a result via **Next level**, **Play again**, or **Level map**; the Bridge controls ad frequency. `gemcore_level_one_completed` and `gemcore_level_two_started` are Bridge milestones emitted once per save. Application creation, covers, and publication are separate from this build.

## Media (ElevenLabs, 2026-11-30, flow "Gemcore game art and audio")

One take of everything, `gpt-image-2.5-sunburst` for pictures, `eleven_music_v2_5` (instrumental) for music, `eleven_text_to_sound_v2` with `duration_seconds` set on every effect, `eleven_v4` for Jewel's voice (Candy – Girly and Sweet). About 3,500 credits in all (music 1,050, pictures 1,960, effects and voice about 190).

| Output | Prompt in brief |
|---|---|
| `art/jewel-*.webp` | 2×2 sheet on flat magenta: the Gem fairy from `avatar/avatar.json`'s portrait in four poses (idle, cheering, oops, pointing with a gem). Keyed to transparent by `process.py`. |
| `art/gem-0..5.webp` | 3×2 sheet on flat magenta: red round ruby, blue cushion sapphire, green hex emerald, yellow rhombus topaz, purple pear amethyst, orange 8-point sunstone. Six silhouettes, so colour is never the only cue. |
| `art/title.webp` | Key art with the Jewel sheet wired in as a reference image (it costs about 2× a plain picture, and keeps her on model). |
| `art/bg-*.webp` | Five world backdrops with a calm centre. |
| `audio/music-menu`, `music-play` | 27 s and 37 s loops (a 30 s and a 40 s take, loop-crossfaded). |
| `audio/sfx-*` | swap, bad, match, forge, blast, bomb, rainbow, combo, star, claim, ui, shuffle, hammer, win, lose. Match is pitched up the pentatonic scale per cascade step in `js/board.js`. |
| `audio/voice-*` | Sweet, Sparkly, Dazzling, Gem-tastic (cascades 2 to 5+), Let's play, Oh no, Yay (level start, loss, win). |

Notes for the next run: the signed download links last a few hours and `elevenlabsusercontent.com` must be reachable through the proxy. Generated PNGs of a sheet are 1280×720 whatever you ask for, so a 3×2 sheet gives gems about 320 px wide: plenty. Magenta keying loses a little of Jewel's wing translucency; the despill in `process.py` takes the pink fringe back out.
