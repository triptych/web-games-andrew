# CRYPTDOOR

**Genre:** idle RPG, in the style of an old BBS door game
**Engine:** vanilla HTML, CSS and ES modules: the whole game is text in one `<pre>`; no canvas, no image files
**Status:** v1.1.1

---

## Concept

You dial a 14.4k modem into the CRYPTDOOR BBS, fill out the new-user application (a handle, a class, a face, six points)
and step through the Door into a realm that went dark at the Midnight Reset. Your Caller and the heroes you recruit fight,
loot and level on their own. You queue quests, manage the party, read your character cards and log off; when you dial
back in, a mail report tells you what the party did while you were gone.

The tone is a 1993 shareware board: ANSI-green on black, terse system news, fake callers, and a story about the thing every
old BBS was afraid of, the Sysop who never comes back. The look is all ASCII: logo in block letters, portraits in 3 lines
of face and 3 of body, foes in 3-line shapes, boxes made of `+-|`.

## Core loop

1. Dial in (modem screen), log in or apply, reach the main menu, enter the Door.
2. The Door ticks once a game second. Every 8 s the party meets a fight; kills pay xp, gold and loot.
3. The player chooses a policy (follow the Story, chase Epics, work the Board, hold) and manages: hire, bench, rest, retire,
   equip, study.
4. Close the tab. On the next login the same ticks run for the time away (up to 8 h) and a mail report is shown.

## Mechanics

### The party
Up to 4 heroes fight; the roster holds 8 (the Caller plus 7). A member is `party`, `reserve` (bench), `rest` or `retired`.
Six classes act differently each round: Knight (taunt, enemies aim at them 3:1), Rogue (30% double strike), Mage (hits every foe,
ignores armour), Cleric (mends the most wounded, else smites), Ranger (two arrows), Bard (a party-wide +10% anthem and a weak attack).
Stats come from class growth, the six starting points (hp x5, atk, def, mag), gear, the legacy blessing, a rested bonus
(+10% attack and magic, +25% xp for 15 fights) and a fatigue penalty (-25% attack and magic at 80%).

### Rest, bench, auto-swap
A hero at the Inn recovers fully in 60 s (90 s if knocked out), wakes "rested" and rejoins by themselves. With auto-rest on, a
party member under 30% health or at 85% fatigue is swapped for the best healthy bench member. A member the player benched
stays benched. A free slot fills from the bench. Waking early costs 8 gold a level.

### Retire and the Hall of Legends
Retiring a hero (not the Caller) puts their gear back in the pack and adds their level to the party's legacy: +0.3% to every
living hero's stats per point, capped at +50%.

### Quests
- **Story**: seven chapters, three stages each (two with a set number of fights, the last ends in a boss), with the zone, minimum level,
  intro and outro in [data.js](js/sim/data.js). Each gives a Keycode, gold and a guaranteed rare+ item.
- **Epic**: seven optional chains that unlock when their chapter is cleared; each ends in a unique legendary item.
- **Board**: always four generated jobs, one of them always at or just under the party's level.
- **Policy**: the party starts the next quest by itself. Story and epics wait for a minimum level (and a defeat raises the bar by 2 levels);
  until then it grinds the board. It will not walk into a boss it cannot beat (level of the fight minus one) unless the player started the quest
  by hand. A boss stalemate counts as a defeat.

### Fighting
Each fight is resolved at once from the seeded RNG into a battle report (up to 12 lines): up to 14 rounds (28 for a boss), heroes act in
class order, then foes. Foe level follows the stage; a boss has 6x hp, 1.35x attack, two attacks a round. A bigger party meets bigger crowds
(up to 4 foes) and each hero's xp share falls only 10% per extra member, so recruiting speeds things up. Benched heroes earn 25% of the xp.

### Loot, gear, gold
Three slots (weapon, armour, charm); five rarities (common to legendary). Auto-equip gives a drop to whoever gains most (by what the
class wants: [WANT](js/sim/data.js)); auto-sell sells up to a chosen rarity; a full pack (40) sheds its cheapest item. Gold buys recruits,
new faces, instant rests and *studying* (once a level, 50% of the level's xp in gold for 40% of it in xp), which is the gold sink.

### Rewards
The first resolved quest of any kind unlocks the Hercules graphics display (`hgcUnlocked(G)` is `stats.quests >= 1`, so older saves qualify without a migration). `claimUnlocks(G)` announces it once per character (`G.seen.hgc`: a log line and an `unlock` event), on the quest's completion or on the next tick of an older save. The device remembers the unlock in its settings.

### Offline progress
`advance(G, secs)` runs `step()` `min(secs, 8h)` times and drops the events; a mail report compares [`tally()`](js/sim/game.js) before and after.
It is exactly `secs` steps (tested), so being away is the same game as being there.

## Story

The Ashen Crown, the master password of the board, cracked into seven Keycodes when the Sysop vanished at the Midnight Reset.
Seven chapters follow them through the Boot Sector, the Whispering Wires, the Dead Drive Mines, the Packet Marsh, the Firewall Citadel,
the Archives of Null and the Root Directory, ending with Sysop Zero, the Ashen King, who has not logged off in thirty years. The ending
makes the Caller the new Sysop; the realm then keeps generating jobs (endless).

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Choose a command | the letter in `[ ]` | tap the soft key at the bottom |
| Move in a list | Up / Down | tap a row (a second tap does the main action) |
| Tabs, cycle heroes | Left / Right, digits on quests | the Tab, Prev, Next keys |
| Confirm / back | Enter / Esc | the primary key / Back |

## Look and sound

Two displays, chosen in Options: the original **ASCII** text, and **Hercules graphics** (a 720 x 348 one-colour bitmap with dithered pictures, see [dev/hgc/README.md](dev/hgc/README.md)). Four colour themes (the phosphor); scanlines and a soft vignette (stills, no flicker). Column count from measured character width: 80 on a
desktop, about 40 on a phone, 34 at the least; lists become two lines a row on narrow screens. Sound: 14 ElevenLabs effects and two
60 s chiptune loops ([dev/audio/](dev/audio/process.py)), with a synth fallback; music is the BBS theme on the menus and the quest theme in the Door.

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, UI state, the action dispatcher, the clock (and catch-up), saves, cloud, debug hooks |
| `js/sim/` | Pure simulation: `game.js` (rules, commands `act`, `step`, `advance`, save), `data.js` (classes, zones, story, epics, items, ASCII art), `bot.js` |
| `js/view/ascii.js` | Pure string layout helpers: colour tags, boxes, bars, wrapping, the block-letter logo |
| `js/view/screens.js` | Every screen as `(context) -> { lines, keys, nav, count }`, the width safety net, and the graphics tokens for the Hercules view |
| `js/view/hgc.js`, `js/view/hgcdata.js` | The Hercules graphics renderer (a 1-bit canvas over the same lines) and its icons |
| `js/music.js` | The two chip tunes as notes (played live by `audio.js`) |
| `js/ui.js` | DOM: lines to HTML, soft keys, text entry, font size and columns, toasts |
| `js/input.js`, `js/audio.js`, `js/save.js`, `js/rng.js`, `js/config.js` | Key queue, sound, guarded storage, seeded RNG, tuning |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` checks purity, data, rules, determinism, offline equals stepping and the balance band;
`browsertest.mjs` drives the real game on desktop, two touch-only phones and blocked storage.

## Balance notes

Bots play many seeds at three skills. A managed party (skill 1) finishes the story in about 5 hours of game time with almost no wipes, a
bot that only recruits and never retires (0.5) in about 5.3 h, and a lone hero that is never touched (0) in about 5.8 h with a few wipes. The test
asserts 3.5 to 8 h for the managed party and that the managed party is no slower and falls less often. What the bot found and what changed:

- A lone level-1 hero died within 30 s, so regeneration between fights went from 0.4% to 1.2% a second and early foes got weaker.
- The party kept walking into a boss four levels above it: now it grinds first (and a stalemate with a boss is a defeat), or it sat in an endless "foes scatter" loop.
- A wipe computed its retreat level from an empty party (level 3); it now uses the party's average from before the fight.
- Recruiting was slower than staying alone (xp split by the square root of the party size); it is now 10% per extra hero, and bigger parties meet bigger crowds.
- Side jobs could be far above the party; the board now always has one at the party's level, and the party takes the hardest job it can handle.

## Open questions / next steps

- A human pass: the pacing was tuned by a bot, and the story is about 5 hours of game time; a person who checks in every ten minutes may want it longer.
- Only run under headless Chromium; no real phone, no real GPU (there is none needed).
- Post-ending content: the realm only continues with generated jobs.

## Changelog

### v1.1.1 (2026-12-02)
- Hercules graphics is sharp at any display scaling: whole device-pixel scaling, DotGothic16 at its native size, no faked bold, layered dithering.

### v1.1.0 (2026-12-02)
- Options > Display: original ASCII or Hercules graphics (720x348, one colour), with new art for every visual element (49 dithered pictures and 10 icons). Gear up for the whole party. Music played on chip voices instead of recorded loops. Every button shows its hotkey; a terminal-style Cloud Save dialog; the handshake plays from its recording on the first tap and signing in plays a carrier sound.

### v1.0.1 (2026-12-02)
- The handshake plays from its recording on the first dial (files are fetched at load and the modem waits for decode); signing in plays a new carrier-connect effect.

### v1.0.0 (2026-12-02)
- First release: the modem and the BBS, the application, the Door, party management, seven chapters and seven epics, offline progress, cloud saves, ElevenLabs sound.
