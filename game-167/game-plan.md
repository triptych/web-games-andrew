# WORLDBREAK: Champions of the Garden — game plan

A 2D anime tag-team fighting game in the spirit of King of Fighters and BlazBlue. The roster is the main
character of every one of the 166 games before it in the collection, redrawn as fighting-game combatants,
plus two original bosses. Teams of three swap in and out mid-fight. There is a story, an arcade ladder,
versus for one or two players, and training.

## Modes

- **Story: The Garden Wakes.** Every game leaves its hero behind as a statue in the Garden. One night
  grey placeholder boxes crawl over the statues and they wake up wrong. Nova Vance (the first game), Lyra
  (who can read the glitch) and Hikari (the newest pilot) are the only three untouched. Twelve chapters,
  each a scene (portraits, typed lines, Enter steps, Escape skips), a fight on that chapter's stage, and a
  short aftermath. The glitched fighters wear flickering grey boxes until they are beaten; each one freed
  joins the pool you can pick your story team from. Chapter 11 is UNTITLED and chapter 12 UNTITLED, Final
  Build, on the Untitled Void. Progress is saved per chapter.
- **Arcade.** Pick a team, then seven random teams on random stages, then UNTITLED, Final Build. Clears and
  the best run are saved.
- **Versus.** 1P against the CPU or 1P against 2P on one keyboard and/or gamepads; solo (best of three
  rounds), 2-on-2 or 3-on-3 (one elimination round).
- **Training.** Your team against a dummy that stands, crouches, jumps, blocks or fights back (the CPU),
  with meter refill and hitbox display.

## Fighting

- **Buttons**: L (light), H (heavy), S (special), T (tag). Directions + S pick one of five specials
  (S, →S, ↓S, ←S, air S); the motions 236, 214 and 623 work too for players who think in quarter
  circles. S+H is the super (one bar), ↓S+H the ultimate (three bars); one-button macros exist for both.
- **Cancels**: L → L (twice) → H → special → super. A special can always be cancelled into a super.
- **Guarding**: hold back. Lows need a crouch, overheads and jump-ins a standing guard. Only specials and
  supers chip. L+H up close throws (←L+H throws behind; →H or ←H up close still works); L or H within 8 frames techs it.
- **Tag teams** (added at the owner's request: "allow for characters to swap in and out during
  fighting"). T tags the next teammate in with a diving entry; ↓T calls an assist for one move. T right
  after a hit connects is a tag cancel (one bar). T during a super is a crossover: the partner comes in
  with their own super (another bar). Benched fighters recover the red part of their health. A KO brings
  in the next teammate; the team that loses all three loses the match.
- **Feel**: a 60 Hz fixed step (exactly one step per display frame on a 60 Hz screen), a 10-frame input
  buffer that pauses during hitstop, attack poses shown from a move's first frame, global hitstop on
  every hit (each move's `stop` × 0.75), a 44-frame super freeze with a cut-in (72 for an ultimate), KO slow motion, combo scaling
  (min 30%, supers 45%), a juggle limit, a 99-second timer. Specials and supers run through `quicken()` in
  `moves.js` (projectile and summon start-ups × 0.78, every recovery × 0.85); moves whose motion or armour
  is keyed to their frames keep their start-up.

## The roster

`dev/build-fighters.mjs` gives each of the 166 an archetype, an element and a motif taken from their game,
and `js/sim/moves.js` builds a full kit from those: normals, five specials, a super, an ultimate, an
assist and a signature combo, all named after the motif ("Rocket Shot", "Starlight Spire").

| Archetype | Count | Plays like |
|---|---|---|
| All-rounder | 14 | fireball, uppercut, rush: the shoto |
| Rushdown | 18 | fast dashes, flurries and overheads |
| Zoner | 42 | beams, lobs and multishots from range |
| Summoner | 27 | traps, pillars and orbs that hold space |
| Heavy | 18 | armoured charges and slams, high health |
| Speedster | 22 | teleports, slides and divekicks, low health |
| Grappler | 13 | command grabs, high health |
| Beast | 12 | pounces, rolls and spin attacks |
| Boss | 2 | UNTITLED and UNTITLED, Final Build |

## Architecture (sim/view)

- `js/sim/` is pure and seeded (no DOM, clock, storage or `Math.random`): `match.js` (the engine),
  `moves.js` (kits), `fighters.js` (generated roster), `bot.js` (CPU levels 1–8 and the training dummy),
  `story.js` (all story text). It emits events the view and the audio react to.
- `js/view/view.js` draws on a Canvas 2D: the parallax stage, the fighters as posed single sprites with
  silhouette flashes and afterimages, effects, cut-ins and the HUD. `js/ui.js` owns the DOM screens,
  `js/input.js` the keyboard, gamepads and touch deck, `js/audio.js` the sound.
- `?debug=1` exposes `window.__wb` for the dev harnesses; see `dev/README.md`.

## Assets

All art and audio came from ElevenLabs: 22 fighter line-up sheets and 12 stage paintings
(`gemini-nano-banana-2.1`), seven music tracks (`eleven_music_v2_5`), 30 sound effects
(`eleven_text_to_sound_v2`) and the announcer (`eleven_v4`, voice "David - Sports Arena Announcer").
Prompts and pipelines: `dev/art/README.md`, `dev/audio/README.md`.

## Changelog

- **1.0.0** — first release: 168 fighters, 3-on-3 tag battles with assists, tag cancels and crossover
  supers, a twelve-chapter story, arcade, versus for one or two players, training, twelve stages.
