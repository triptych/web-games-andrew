# CLAIM ALL (game-189)

A casual game made only of the little things mobile games do to keep you playing: check-ins, wheels, scratch cards, streaks, chests, stickers. Numbers go up. That is all of it. It is a toy and an affectionate send-up at once: every trick works, and every trick has a card that says how it works on you.

## Ground rules

- No real money, no real adverts, no notifications. Every currency is free.
- The odds are printed on every machine, and a test compares them with 20,000 real draws. The wheel has no staged near misses.
- Nothing is lost by leaving. Timers run on, the funfair earns for eight hours, freezes cover missed days, and a broken streak can be mended with gems.
- Half an hour in, Dot (the mascot, a notification badge) suggests stopping.
- The league's opponents are robots, and say so.

## The 26 toys, by level

| Level | Opens |
|---|---|
| 1 | The Big Coin (combo, fever, lucky taps, energy), Coin of the Day (7-day calendar, streak, freezes) |
| 2 | The Funfair (idle income, eleven rides), Free Gift (every 3 minutes), Ten a Day (ten check-ins) |
| 3 | Lucky Wheel, Gems of the Week, Stay a While (rewards at 1, 3, 5 … 60 minutes) |
| 4 | Bonus of the Month (a sticker and stamps), Scratch Card |
| 5 | Chest Queue, Daily List |
| 6 | Sticker Capsules (four rarities, pity), Sticker Album (48 and 12 monthly) |
| 7 | Three in a Row (slots), Piggy Bank |
| 8 | Season Pass, Bubble Wrap |
| 9 | Watch to Double (six pretend adverts), Pick a Box |
| 10 | Coin Drop, Flash Sale |
| 11 | Code of the Day |
| 12 | Robot League |
| 13 | The Claim All button |
| 15 | Reinstall (prestige) |

Around them: trophies, golden balloons, happy minutes, a "rate us" that always counts as five stars, and the Hook Cards.

## Economy

Coins buy tap upgrades and rides. A coin prize is written in *units*: `unit(G)` is about ten seconds of the player's present earnings, so a prize feels the same at any size. Tickets play the arcade, gems open capsules and skip waits. Stickers, sets, streak and loyalty multiply all coins. A bot that never looks away reaches level 10 in about 5 minutes and 15 in about 24; a distracted one in about 10 and 32.

## Modules

| File | What it holds |
|---|---|
| `js/sim/data.js` | every table, and the text of the Hook Cards |
| `js/sim/game.js` | the rules: `act(G, cmd, clock)`, `tick`, `resume`, `claims(G)` |
| `js/sim/bot.js` | the auto-player used by the tests |
| `js/ui/panels.js` | the tabs, sheets and home icons as HTML from the state |
| `js/ui/morph.js` | changes the page to match new HTML without replacing buttons |
| `js/view/games.js` | wheel, scratch foil, reels, coin drop |
| `js/view/fx.js` | flying coins, numbers, confetti |
| `js/audio.js` | all sound, made in code |
| `js/main.js` | clock, presses, popups, saving, Cloud Save, debug hooks |

`js/sim` is pure: no page, no `Math.random`, no clock. `claims(G)` lists every free thing as commands; the red dots, the Claim All button, the bot and the tests all read that one list.

A machine's result is decided and saved before it starts to move. The counters hold the prize back until the animation lands, so closing the page mid-spin loses nothing.

## Changelog

- **1.0.1** The Hooks and Trophies buttons open again. Rubbing a fresh scratch card buys it and scratches it in one stroke; scratching reads touches in a way every phone supports.
- **1.0.0** First release.
