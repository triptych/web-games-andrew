# Starfallow

A cozy colony life on a new planet: part farm, part village, part visual novel. You wake after eighty years asleep in a valley with two moons. There is no fail state; being tired only makes you slower.

## The loop

- **A day** (6:00 to midnight, about ten minutes; the length is a setting): water, harvest, gather, talk, sell, sleep. Crops, machines and colony projects move on overnight, and the morning page says what happened.
- **A season** is ten days, with its own crops, wild plants, fish, light and festival. A year is forty days.
- **The murk** covers the outer valley. Bloom is the share of it cleaned. By hand it costs energy; scrubbers and Bloom Engines do it day and night; deep murk needs a better tool or a better machine.
- **Machines** use power from Sunflower Panels. Too little power and they slow down; nothing breaks.
- **Colony projects** (nine) take a night each and wake people up: a kitchen brings the cook, a barn the rancher, a landing pad the pilot, an observatory the astronomer.
- **People**: eight to befriend, six to date. Talk daily, one present a day; tastes are remembered. Scenes at 2, 4, 6 (a bouquet), 8 and 10 hearts (a Twinring), then a wedding two days later and a life together: they water plants and make breakfast.
- **Goals** suggest one next thing at a time; all can be done in any order. The field book has 42 entries.

## Code

| Layer | Files |
|---|---|
| Simulation (pure, seeded) | `js/sim/data.js` tables, `world.js` the valley, `game.js` the player and commands, `day.js` time, growth and machines, `people.js` hearts and scenes, `story/` cast and script, `bot.js` |
| View | `js/view/ground.js` painted floor, `view.js` everything on it, `assets.js`, `sprites.js` (generated) |
| Page | `js/ui.js` HUD and storybook, `js/ui/pages.js` pages as HTML from the state, `js/ui/morph.js` |
| Rest | `js/main.js`, `input.js`, `audio.js`, `save.js` |

The view and the pages read `G` and answer `G.events`; every change goes through `act(G, command)` or `step(G, input, dt)`.

## Tuning (from the bot, seeds 1 to 3)

Kitchen on day 1, barn day 3, four projects by day 11, the valley clean on day 20 to 24, together from day 25 to 38, married from day 40 to 51, the Great Dome from day 49 (one of the three seeds had not built it by day 60). A person plays slower than the bot.

## Changelog

- **1.0.0**: first release.
