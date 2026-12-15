# MIDWAY MORTIS — game plan

A coin pusher meets a creep-swarm survival game, set in an abandoned carnival.

> "A coin pusher meets vampire survivors game where the top has creeps being pushed by a giant monster generator
> machine/spirit that mocks you and the bottom where the creeps sprout legs and come at you in the waves ... Make it
> ultra casual with a simple stylized look and crunchy, satisfying effects. Between each wave include a skill tree
> to modify your player. The theme is an abandoned carnival where the ghostly carnival master is sending all kinds
> of iconic carnival elements to eliminate you. You eventually face the carnival master and free the lost souls
> trapped there. The look and feel is of a decrepit carnival. Use elevenlabs" (the owner's request)

- **Engine:** the sim/view layout with Canvas 2D (vanilla HTML, CSS and JS, no build step, no libraries).
- **Debug namespace:** `window.__mm` with `?debug=1`. **Harness port:** 8175. **Save key:** `midway-mortis.v1`.

## The game

**The field** is portrait, 20 × 32 world units, fitted to any screen:

| band | y | what happens |
|---|---|---|
| the machine | 0 – 3.6 | Ringmaster Bleak's Creep-O-Matic. Its dome is his face; it talks, laughs and sulks with his voice |
| the tray | 3.6 – 11 | a coin-pusher tray. The shelf sweeps back and forth and shoves everything toward the brass lip. Glass covers the back of the tray, so only the strip near the lip (from y 9.8) can be shot |
| the arena | 11 – 32 | under the lip. A velvet rope keeps the lantern 2 units back from it |

**The loop.** The machine drops creeps onto the tray in small clusters. They ride the shelf and crawl toward the
lip; when they fall off they sprout legs and come for the lantern. The lantern (the player) only walks and dodges.
Its popgun fires on its own at the nearest creep in the arena (or at Bleak), and at creeps on the open strip of
the tray only when nothing else is in range. A creep popped in the arena drops a quarter of its tickets; a creep
shot on the tray before it hatches leaves all of its tickets on the tray, and the shelf pushes them off. Six
tickets spilling off within 1.2 s is a **jackpot**: ten more tickets spray out. Prizes (a magnet, a cotton-candy
heal, a firecracker) ride the tray with the tickets.

**Ten shows** (`WAVES` in [js/config.js](js/config.js)), each with its own mix of creeps: plush bears, rubber ducks,
clown heads, balloon dogs, popcorn (in threes), carousel horses that charge, jack-in-the-boxes that hop and slam,
bumper cars that drift, fortune balls that shoot, and in show 5 the Big Top Teddy (immune on the tray, so it has
to be fought in the arena). Show 10 is **Ringmaster Bleak** himself, climbing out of his machine: three phases, top
hats thrown in volleys, telegraphed cane sweeps and dives. The machine holds its next drop while too many creeps
are already walking (`CROWD`). Every show frees souls (300 in all); his fall frees the rest.

**Madame Zola's booth** opens between shows: a three-branch skill tree of 21 charms
([js/sim/skills.js](js/sim/skills.js)), bought with tickets. A charm needs any one of the charms below it.

| branch | charms |
|---|---|
| the Shooting Gallery | quicker corks, double shot, ring toss, heavy corks, lucky shots, sharpshooter, the Gatling gallery |
| the Strongman | a bigger lantern, bowling-pin orbit, high-striker boots, more pins, the strongman's slam, thick hide, the Big Top |
| the Fortune Teller | ticket magnet, fortune cloud, golden tickets, dragon breath, second chance, sweet tooth, the crystal ball |

**Losing** a show replays it from its start, with every charm and half of the tickets picked up in the lost
attempt. There is no game over.

## Modules

| file | what it does |
|---|---|
| [js/config.js](js/config.js) | every number: the field, the tray, the creeps, the shows, Bleak |
| [js/rng.js](js/rng.js) | seeded mulberry32 |
| [js/sim/game.js](js/sim/game.js) | the pure sim: `newGame`, `startWave`, `retryWave`, `learn`, `step`, `serialize`, `deserialize` |
| [js/sim/skills.js](js/sim/skills.js) | the tree, its costs and `stats(owned)` |
| [js/sim/bot.js](js/sim/bot.js) | the auto-player: kites, dodges telegraphs, collects, shops by a plan |
| [js/story.js](js/story.js) | every spoken line with its voice id: the intro, show intros, Bleak's barbs, Zola's shop lines, the ending |
| [js/view/view.js](js/view/view.js) | Canvas 2D: the backdrop, the machine with its talking face, the tray, the arena, Bleak |
| [js/view/sprites.js](js/view/sprites.js) | the creeps, painted in code and cached per size; legs drawn live |
| [js/view/fx.js](js/view/fx.js) | particles, rings, floating numbers, souls rising, screen shake, hit-stop |
| [js/ui.js](js/ui.js) | screens, the HUD, subtitles, the story box, the skill tree |
| [js/audio.js](js/audio.js) | ElevenLabs music, effects and voices, with Web Audio fallbacks |
| [js/input.js](js/input.js) | keys, gamepad, touch stick and the DODGE button |
| [js/save.js](js/save.js) | guarded localStorage |

## Art and sound

All from ElevenLabs: see [dev/art/README.md](dev/art/README.md) and [dev/audio/README.md](dev/audio/README.md).
The creeps, the machine, the tray, the lantern and every effect are drawn in code.

## Testing

See [dev/README.md](dev/README.md). `node game-175/dev/simtest.mjs` (528 checks) and
`node game-175/dev/browsertest.mjs` both pass.

Balance (the bot, two seeds at each skill): every skill wins the night in 8.4 – 10.8 minutes with 0 – 2 replays;
the replays come in the teddy's show.

## Open

- Nobody has played it through by hand; the balance is the bot's.
- Never run on a real phone. On a phone on its side the portrait field is small; it plays best upright.

## Changelog

- **1.0.0** — first release.
