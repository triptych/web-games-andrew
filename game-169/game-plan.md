# SUPERNOVA SQUADRON — game plan

The repo's first game, [Space Shooter](../game-001/), turned up to eleven. It is a vertical shoot 'em up dressed as a
Saturday-morning cartoon: painted ships, comic-book sound words, screen shake, hit-stop and fireworks. Pip, the
kid at mission control, talks you through every wave over the radio. Emperor Vorgoth the Unending wants to eat the
sun.

## Story

Emperor Vorgoth's armada is heading for **Big Sunny**, the star at the heart of the Sunshine System. Vorgoth plans
to swallow it whole. You are **Ace**, the last pilot at Starbase Sunny. Pip
Pemberton runs mission control: cheerful, quick, a little nervous, and sure you can do it.

- **Scenes** pause the game for the story beats: the intro, each sector's opening, each boss's entrance and fall,
  game over and the ending. Lines type themselves out, every one is voiced, and Skip ends a scene at once.
- **Radio calls** play over the action without pausing it: power-ups, shields, wingmen, hits, a lost ship, combos,
  a full Supernova meter, wave clears, Vorgoth losing his temper. Each call has a cooldown, and chatter gives way
  to the important calls.
- **The arena announcer** shouts the big moments: GO!, WAVE CLEAR!, PERFECT!, WARNING!, SUPERNOVA!, STAGE CLEAR!,
  MAX POWER!, 1-UP!, GAME OVER and VICTORY!

## Sectors and bosses

Five sectors of six waves each, with a boss at the end of every sector. The sixth wave is a set piece: a swarm in
the first three sectors, a squad of Crescent Aces in the fourth, and both in the fifth.

| Sector | Boss | What it does |
|---|---|---|
| 1 Sunny Orbit | **CRABBO-TRON**, the Pinching Peril | claw fans, aimed streams, bubble rings, then claw lasers and spirals |
| 2 Candy Nebula | **GOBBLEDOOM**, the Bottomless Belly | spit, summons Jellybits, then inhales to pull you in while it fires rings |
| 3 Ice Rings of Glacius | **FROSTFANG**, the Glacier Jaw | icicle rain, frost breath, shard rings, a freeze beam aimed at you, a blizzard |
| 4 Scrapyard Belt | **JUNKZILLA**, the Scrap Heap Tyrant | scrap tosses, wrecking balls, Grinmines and a magnet pull |
| 5 The Dread Moon | **EMPEROR VORGOTH**, the Unending | fist fans, royal rings, his aces, twin lasers, then a dark star, bullet rain and a sweeping beam |

Each boss has three phases, at two-thirds and one-third of its health, and every phase adds attacks and fires
faster. A laser is always telegraphed by a thin warning line first.

**Enemies:** Gloomling (bat), Swoopray (manta), Spinsaucer, Tuskbomber, Brickbuster (gunship), Grinmine
(drifts, bursts into a ring), Wobblejelly (splits into Jellybits) and Crescent Ace (elite). Each sector's enemies
are tougher, faster and fire more often than the last.

## The ship

- It fires on its own. **Power** (P crystals) goes up to 5: a wider spread at every level, homing missiles from
  power 4 and a heavy centre bolt at 5. Losing a ship costs one level and drops a crystal to grab back.
- **Shields:** two. A hit takes a shield first, with a moment of safety after it; with no shield, a hit costs a
  ship. Three ships to start, six at most. Extra ships come at 300,000, 1,000,000 and 2,000,000 points, and from
  heart items.
- **Wingmen** (W): up to two drones that fly beside you and fire with you.
- **Items:** P power, S shield, B bomb, W wingman, M star medal, L extra ship, R rapid fire (9 s), G magnet (12 s).
  Big ships always drop something, and the last kill of a wave pays out what you need.
- **Bomb** (three to start, six at most): wipes every bullet off the screen, hurts everything on it and keeps the
  screen clear for a second.
- **SUPERNOVA:** a meter filled by kills, star medals and grazes. When it is full, the next press fires a column of
  light for 5 s that burns through everything and eats bullets, and the ship can't be hurt.
- **Scoring:** kills in quick succession build a **chain**, and every 6 kills raise the multiplier, up to ×8.
  Star medals in a row are worth more each time, until one falls off the screen. Bullets that pass close score a
  **graze**. A wave with every enemy shot down is **PERFECT**, and a boss beaten quickly pays a time bonus.
- **Game over** offers a **Continue** where you fell: fresh ships, but the score goes back to zero.

## Controls

- **Keys:** arrows or WASD to fly, with Z or J held to slow down. X, K or Shift for a bomb; C, L or Space for the
  Supernova. P or Escape pauses. In scenes, Enter, Space or Z moves on and Escape skips.
- **Touch:** drag anywhere on the field and the ship moves with your finger (1.25× the distance, so a thumb can
  cross the screen), so the ship is never under your thumb. **BOMB** and **NOVA** buttons sit in the bottom corners
  and act on finger-down.
- **Mouse:** drag on the field.
- **Gamepad:** stick or d-pad to fly, A or Y for the Supernova, B, X or a shoulder for a bomb, Start to pause.

## Juice

Everything the sim reports gets an answer in the view (`js/view/fx.js`, `js/view/view.js`):

- particles (sparks, smoke, debris, confetti and star medal glints), shock rings and additive glows on every shot;
- trauma-based screen shake, plus a zoom punch, a white flash and **hit-stop**: the sim itself holds still for a
  few hundredths of a second after a big blow;
- comic words (BLAM! POW! KA-BLAMMO! OUCH!) that pop and fade, and score pop-ups;
- enemies flash white when hit, and bosses show a health bar with a trailing damage bar and phase marks, smoke and
  sparks when they are hurt, and a pull swirl when they inhale;
- banners for each sector, wave, warning, wave tally, Supernova and max power;
- a warp rush at the start of each sector, and a backdrop that crawls during boss fights.

The **Screen shake and flashes** setting and `prefers-reduced-motion` turn off the shake, zoom and flashes.

## Architecture (sim/view)

- `js/sim/`: pure and seeded, with no DOM, clock or `Math.random`.
  - `game.js`: `newGame(seed)`, `step(G, inp, dt)` and the rules: phases, the player, items, scoring, bombs, the
    Supernova and damage. Also `continueGame`, `jumpTo` (debug), `serialize` and `deserialize` (v1).
  - `waves.js`: the sector table and `planWave()`, which builds each wave's spawn orders from formations.
  - `enemies.js`: the enemy kinds, their movement (line, arc, hover, dive, drift, strafe), their fire and what
    they do when they die.
  - `bosses.js`: the five bosses, their phases and attacks.
  - `bot.js`: a test pilot. It samples directions a quarter-second ahead, with a perception delay that grows as
    its skill falls.
  - `util.js`: bullets, fans, rings and aiming.
- `js/view/`: Canvas 2D. `assets.js` loads the art and bakes the glow and bullet sprites; `fx.js` holds the
  particles, shake and comic words; `view.js` draws the field, the HUD and the banners. It reads `G` and never
  writes it.
- `js/story.js`: the script. Every line has a `vo` id, and `dev/audio/voices.mjs` builds the voice takes from this
  file, so the words on screen and the words spoken can't drift apart.
- `js/ui.js`: the DOM layer (screens, the radio panel, scenes, the touch deck, settings).
- `js/audio.js`: music on two cross-fading `<audio>` elements routed through Web Audio and ducked under voices;
  effects and voices as decoded buffers; synth fallbacks.
- `js/main.js`: modes (title, play, over, victory), the fixed step, the story triggers and the input routing.

## Testing

See [dev/README.md](dev/README.md). Balance as of 1.0.0, 3 seeds at each of three bot skills: every bot wins,
losing 1 to 5 ships. Boss fights take 20 to 106 s and a whole game about 17 minutes. The bot dodges with perfect
knowledge of every bullet, so a person will find the game a good deal harder.

## Assets and credits

- **Art:** ElevenLabs image generation (Nano Banana 2 and Recraft), cut out and exported by `dev/art/export.py`. See
  [dev/art/README.md](dev/art/README.md).
- **Music, sound effects and voices:** ElevenLabs (Eleven Music, text to sound effects, Eleven v4 speech). See
  [dev/audio/README.md](dev/audio/README.md). The voices are the ElevenLabs library voices Candy (Pip), Final
  Boss (Vorgoth) and David - Sports Arena Announcer.
- **Fonts:** Bangers and Fredoka (self-hosted, SIL Open Font License).

## Changelog

- **1.0.0**: first release. Five sectors, 30 waves, five bosses with three phases each, 9 enemy kinds, 8 items,
  bombs, the Supernova, chains and star medals. A fully voiced story with 63 lines, painted art, music, effects,
  and touch, keyboard, mouse and gamepad controls.
