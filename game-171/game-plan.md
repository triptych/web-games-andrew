# ONE MORE SPIN

**Genre:** Haunted slot machine with a story told in pieces
**Engine:** Canvas 2D, sim/view layout, no build step, vanilla HTML, CSS and JS
**Media:** art generated with ElevenLabs (Google Nano Banana 2.1); music, effects and voices with ElevenLabs
**Status:** v1.0.1

---

## Concept

At the end of a rotten pier stands a fortune machine built from the timbers of a wrecked brig, the *Calliope*. Her
captain came with the wood. **Captain Ezra Vane** haunts the reels: he talks to you while you play, he grabs a reel
when he is restless, and every letter that turns up on the reels gives back a piece of the memory he lost. Eight
memories tell how a fisherman's boy who promised to come home rich never did: the press-gang, the winning throw, the
gold, the crew who wanted to go home, the last prize, the dark lighthouse at Gull Point, and a bundle of letters he
never opened.

The machine plays honestly (about 87 % back on a coin over the long run, the same at every stake). The story is what
you are spinning for. At the end Ezra asks for one more spin. Walking away frees him. Spinning again, three times,
binds you both to the machine.

## Core loop

1. Choose a stake: **1 coin** plays the middle line, **3** all three rows, **5** the rows and both diagonals.
2. Pull the lever (SPIN, Space, or a click on the lever). Three reels stop in turn.
3. Wins pay per line, times the coins per line (always 1 here, so the line pays are the prizes). The ghost is wild. A
   win can be collected or gambled: heads or tails, double or nothing, up to 240.
4. A losing spin may offer **holds**: keep up to two reels for the next spin.
5. **Letters** (scatters) on played cells add to the memory meter. When it fills, a memory opens: a painted page, the
   story, and Ezra (or, once, Maren) speaking the line.
6. **Unrest** rises with every spin, every skull and ghost, and as the story goes on. When it is high, a **haunting**
   is armed for the next spin, announced in the machine's shelf and by a whisper.
7. Three skulls on a played line are **Hask's Curse**: a share of the coins is taken.
8. Broke? The captain slips you 12 coins (a **rescue**); the machine wants you to keep playing.

## Mechanics

### Reels and lines
- Three strips of 23 symbols each, shuffled once from `STRIP_SEED`. A 3×3 window. Five paylines: middle, top, bottom,
  and the two diagonals.
- Pays for three of a kind: doubloon 10, rum 16, compass 24, anchor 24, bell 45, lantern 120, ghost 250. Two
  doubloons from the left pay 2. The ghost is wild for every paying symbol. Skulls and letters never pay.
- Base return is tuned to 87.2 % at every stake (`baseRtp` in the bot checks it).

### Hauntings (`HAUNTS`)
| Haunting | Weight | What it does |
|---|---|---|
| Possession | 3 | He takes a reel: it turns to three ghosts (wild), glowing teal. |
| The Storm | 3 | Lightning and rain: the spin pays double. |
| The Tithe | 2 | The sea takes 15 % of the coins (at least 2), and leaves a letter. |
| The Song | 2 | Maren's song from across the bay: two letters. |

### The story
- `MEMORY_COST = [4, 5, 5, 6, 6, 7, 7, 8]` letters for the eight memories; after the last, 4 more bring the final
  choice. Choosing *One more spin* needs another 4 letters each time; the third time is the bound ending.
- The logbook keeps every memory found across games (and the endings), to reread and replay.

## Controls

| Action | Keyboard | Gamepad | Touch / mouse |
|---|---|---|---|
| Spin, collect a win | Space / Enter | A | SPIN, the lever |
| Heads / tails | H / T | X / Y | Heads / Tails |
| Hold a reel | 1 2 3 | | HOLD buttons under the reels |
| Stake | ← → − + A D | LB RB, d-pad ← → | − + |
| Pause | P / Esc | Start | ❚❚ |

A press of spin while the reels turn hurries the rest of the playback; it never spins twice.

## Architecture

```
js/config.js        tuning: symbols, pays, strips, lines, stakes, unrest, hauntings, memory costs
js/rng.js           mulberry32 + hash
js/sim/game.js      the pure game: act(G, cmd) → G.events (each carries a snapshot of the counters)
js/sim/bot.js       bots for the tests (skill, greed, which ending)
js/sim/data/story.js  the memories, the final choice, the endings and the captain's lines
js/view/view.js     the cabinet, the reels, fog, frost, rain, coins and the captain in the glass (Canvas 2D)
js/ui.js            screens, the HUD, the dock, whispers, story pages, the logbook
js/audio.js         ElevenLabs music, effects and voices, with a synth fallback
js/input.js         keys and gamepad → actions
js/main.js          the director: sends commands, plays the events back in time with the reels
```

The sim knows the whole spin the moment the lever is pulled. main.js plays its events back one by one (the reels
stop, then the wins, the curse, the letters, the haunting), and the HUD shows each event's own snapshot, so the coins
never change before the reels show why.

## Status

v1.0.0: the full story, both endings, all four hauntings, holds, the gamble, rescue, the logbook, cloud saves.

v1.0.1: the lamps dim slowly as unrest climbs instead of blinking the screen dark; the captain's blur is baked once;
the dock has a fixed height and the gamble's buttons stay on one row, so the machine no longer shrinks during a gamble;
a second press in the same frame is no longer dropped.
