# Butterbog

A cosy tower defense with an idle village. A goblin village's pies smell so good that everybody in the wood wants one. By dusk the raiders march on the pantry; goblins on tree stumps fling turnips, mud, bees and lullabies until the raiders cheer up and go home happy. Nobody is hurt: a raider's "hp" is how grumpy they are.

## Shape

- **The Road** (tower defense). Four painted roads, one a season, twelve stumps each. Eight defenders, three levels, a choice of two masteries at level 4, then practice to level 12. Armour stops turnips and pies, wards stop magic, flyers pass over mud and pies. Three abilities paid for by the village: Pie Barrage (pies), Big Lullaby (mushrooms), Rally (fish).
- **The Village** (idle). Ten buildings, eight jobs, goblins with traits who learn as they work, four named goblins who arrive on their own, nine Big Ideas (permanent upgrades), eight decorations. It works during raids and while the page is closed (half speed, six hours, more with Softer Beds).
- **The year.** 32 raids. Each season ends with a boss (a unicorn, a pompous knight, a witch, a sleepy dragon) who then moves in as a friend with a lasting bonus. Year Two onward is endless.
- **Losing** costs a few pies and nothing else. Rematches pay 40%.

A macro bot finishes the year in about 95 minutes at both skill levels; a person will take longer.

## Modules

| File | Job |
|---|---|
| `js/sim/game.js` | `newGame`, `act(G, command)` (everything a player can do), `step(G, dt)`, saves |
| `js/sim/village.js`, `raid.js`, `goals.js` | production and recruiting; raids, defenders, raiders; the to-do list |
| `js/sim/data.js`, `maps.js` | every table; the four roads and their stumps |
| `js/sim/bot.js` | the auto-player used by the tests |
| `js/view/view.js` | Canvas 2D: both scenes, sprites, effects, weather, dusk |
| `js/ui.js` | side panel, story talk, screens. Strings are compared before they touch the page; prices and bars update in place |
| `js/audio.js` | voices (files), music and effects (in code) |
| `js/main.js` | loop, input routing, events, saving, Cloud Save, debug hooks |

The simulation is pure and seeded: no DOM, clock or `Math.random` in `js/sim`.

## Changelog

- **1.0.0** First release.
