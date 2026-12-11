# Broadside Bay — game plan

A pirate tower defense roguelike. Raiders, sharks, jellyfish, vengeful mermaids, sirens, ghost ships and
worse sail and march at your island's treasure hoard. Your "towers" are a crew: ships that sail the water and
land crew who walk or roll across the sand, all of whom level up and learn perks like RPG characters. A voyage
is three acts of a sea chart, each ending in a boss. Battles play out like an 80s cartoon, with BOOM!, POW! and
KA-BLAM! starbursts.

## The voyage

- **Sea chart.** Each act has 5 steps; each step offers two or three nodes: **battle**, **elite** (tougher,
  5 waves, a better reward), **event**, **treasure** or **port**. The fifth step is the act's boss.
- **Reward** after a battle: pick one of three (a trinket, a free recruit, doubloons, or experience for
  everyone).
- **Port of Call:** hire crew, buy trinkets, train a sailor a level, repair the hoard.
- **Events:** a message in a bottle, a shady bargain, a gamble, a castaway, a wreck, a tavern brawl. Some
  choices cost doubloons or hoard.
- **Treasure:** a free trinket or a chest of doubloons.
- **The hoard** is the run's health (30 to start). A foe that reaches it takes a bite. At 0 the voyage is
  **PLUNDERED!**. Beat the act 3 boss for **VICTORY!**.
- The score counts foes sunk, battles won, bosses beaten and how far you got, plus a big bonus and the hoard left
  for a win. The best score is kept.

## Battles

- A 16×9 tile field, part water and part sand. The six maps (Half Moon Beach, Twin Coves, Siren Straits,
  Sandbar Shallows, Kraken Deep, Skull Rock) mix them differently: half and half, coves, a strait, sandbars.
  Sea lanes carry the sea foes and beach tracks carry the land foes to the hoard.
- **Ships go on water and land crew go on sand**, never on a lane. Tap a sailor in the dock, then tap a green
  tile. Placed crew can be **moved** at any time: ships sail and land crew walk (the cannon rolls) along a real
  path over their own terrain.
- The battle waits for you: place your crew, then **Set Sail!** to call the first wave. After that the next
  wave comes in 14 s by itself, or sooner if you call it, with 2 doubloons for each second saved.
- 4 waves (5 for elites and bosses). Speed 1×/2×/3×.
- Crew who lose all their health are **KO'd**. They climb back aboard at half health 8 s later, or when the next
  wave starts.
- **Experience** comes from damage dealt and kills. A level-up (to level 10) offers a choice of perks from
  twelve: Heavy Shot, Quick Hands, Spyglass, Chain Shot, Red-Hot Shot, Grapeshot, Double Shot, Lucky Coin,
  Plunderer, Tough as Nails, Deadeye and Stalwart.

### Crew (6 berths, 8 with the Ship's Bell)

| Ships | | Land crew | |
|---|---|---|---|
| Sloop | cheap, fast swivel guns | Musketeer | quick shots, the odd crit |
| Brigantine | a broadside at two foes at once | Rolling Cannon | splash cannonballs, rolls into place |
| Galleon | tough, slow, splash cannonballs | Harpooner | slows what it hits, double damage to sea beasts |
| Bomb Ketch | a long-range mortar that can't hit close in | Shanty Singer | crew nearby fire 25% faster and can't be charmed |

### Foes

- **Sea:** Raider Rowboat, Shark (fast), Jellyfish Bloom (splits into Jellets), Vengeful Mermaid (attacks
  ships), Siren (charms a sailor, who stops firing for a while), Black Brig (elite, armored, fires back),
  Ghost Ship (fades out now and then, and can't be hit while it does).
- **Land:** Cutlass Pirate (attacks land crew), Powder Monkey (fast, and blows itself up next to crew,
  hurting all of them nearby), Armored Crab (armor), Skeleton Buccaneer (gets up once), Pirate Captain (elite; speeds up the foes
  around him).
- **Bosses:** Captain Blackgill (act 1: broadsides, and rowboats lowered from his ship), Morwenna the Siren
  Queen (act 2: charms, mermaid escorts, heals the foes around her), The Kraken (act 3: tentacle slams that
  stun, and sharks). A boss that reaches the hoard takes a big bite and circles back for another pass.

### Trinkets (for the whole voyage)

Lucky Compass, Talking Parrot, Barrel of Grog, Golden Figurehead, Sea Boots, Iron-Bound Chest, Wax Earplugs,
Jolly Roger, Dry Powder, Treasure Map, Ship's Bell, Captain's Cutlass.

## Controls

- **Mouse or touch:** tap a sailor in the dock (or on the field) to select them, then tap a tile to place or
  move them. Nothing is selected for you. ✕, Escape or a tap off the field deselects.
- **Keys:** 1–9 or [ ] pick a sailor. The arrows move the cursor and Enter or Space places them. Enter or Space
  with nothing selected calls the next wave. F changes the speed, H hires, Escape deselects or pauses, and P
  pauses.
- **Gamepad:** the d-pad and A in the menus, Start to pause.
- On a phone held upright the field is small, so the game suggests turning it sideways once. On its side the HUD
  becomes a column on the left and the dock a column on the right, so the field gets the whole height.

## Tutorial

`js/coach.js`, UI only (the sim never knows). What has been shown is kept under `broadside-bay.v1.tips`;
Settings → Replay tutorial clears it, and `?tips=0` turns it all off (the tests).

- **The coach** walks the first battle in four steps, in a big panel that never takes a tap (only its Skip link):
  tap the glowing sailor in the dock → tap the ★ tile (the view marks the best-scoring legal tile) → the second
  sailor → Set Sail! (it glows) → "your crew fire on their own". A hand points at the target. The panel sits
  above or below the field when there is room (a tall phone), else over the half of it away from the target. In
  later battles it warns before the first wave when a lane has no crew of its kind.
- **NEW! cards** pause the game, one at a time when nothing else is open: the chart, between waves (moving crew,
  calling early), hiring (from the second battle, with gold to spend), level-up, KO, every foe and boss on first
  sight (with a counter), the spoils, the port and each new act.

## Opening and wave balance (1.1.0)

- Act 1 opens with one battle (Half Moon Beach), not a choice. Foes have a `from` step: rowboats and cutlass
  pirates first, sharks and powder monkeys from step 1, jellyfish and mermaids from step 2.
- Each foe in a wave goes to the lane carrying the least so far and is picked to suit it, so lanes share a wave.
- The first two steps' budgets are scaled down (×0.45, ×0.75) and spaced out (`DIFF.spacingAt`); waves grow by
  at most 38% each; foes gain 26% health a step; Blackgill has 800 health and 2 armor.
- Checked by `simtest` (opening): the two starting sailors, no hires, clear the opening without loss on 30 seeds.

## Architecture (sim/view)

- `js/sim/`: pure and seeded, with no DOM, clock or `Math.random`.
  - `game.js`: `newGame(seed)`, `act(G, cmd)` (it returns an error string or null), `step(G, dt)`,
    `serialize` and `deserialize` (v1).
  - `run.js`: the voyage (chart, rewards, port, events, treasure, perks and the score).
  - `battle.js`: placing, moving, waves, targeting, shots, foe specials and the bosses.
  - `grid.js`: the tiles, lanes and paths.
  - `stats.js`: crew stats after level, perks and trinkets.
  - `bot.js`: a captain for the tests and `ff()`.
  - `data/`: the crew, foe, map, item and event tables.
- `js/view/view.js`: Canvas 2D. It bakes each map's field from the water and sand textures, the surf, the lanes
  and the props. It then draws the units and foes as sprites, the shots and the particles. It answers sim
  events with comic word bursts (rationed, so a big wave doesn't paper the screen), banners and screen shake.
- `js/ui.js`: the DOM sheets for the chart, reward, port, event, treasure, crew, hire, game over and won
  screens, plus the HUD, the dock and the toasts. Commands are JSON in `data-cmd` and go through `act()`.
- `js/audio.js`: the ElevenLabs music and effects, with synth fallbacks.
- `js/coach.js`: the tutorial panel and NEW! cards (see Tutorial).
- `js/main.js`: the modes, the fixed step (only battles step) and the input routing.

## Testing

See [dev/README.md](dev/README.md). Balance as of 1.1.0, with 8 seeds and a whole voyage each: the careful bot
captain wins 6 of 8 (19 of 24 on 24 seeds) and the careless one wins none. Waves cleared without loss by the careful
bot: act 1 battles 95%, the act 1 boss 73%, act 2 77%/100%, act 3 89%/93% (battles/boss).

## Assets

Art: fal (FLUX), see [dev/art/README.md](dev/art/README.md). Music and sound effects: ElevenLabs, see
[dev/audio/README.md](dev/audio/README.md). Fonts: Bangers and Pirata One (self-hosted, OFL).

## Changelog

- **1.1.0**: a tutorial. Nothing is auto-selected; a coach panel walks the first battle tap by tap, and NEW!
  cards introduce each mechanic, foe and boss the first time. The opening brings in one foe kind at a time and
  waves are split between lanes, so early waves can be beaten without losing any hoard.
- **1.0.1**: turning a phone sideways now makes the field clearly bigger. The HUD is a left-hand column in
  landscape, so the field gets the whole height.
- **1.0.0**: first release. Three acts and three bosses, 8 crew types, 13 foes, 6 maps, 12 perks, 12 trinkets
  and 6 events, with cartoon battle effects, music and sound.
