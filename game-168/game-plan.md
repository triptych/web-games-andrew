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
  move them. Tap the selected sailor again to deselect them.
- **Keys:** 1–9 or [ ] pick a sailor. The arrows move the cursor and Enter or Space places them. Enter or Space
  with nothing selected calls the next wave. F changes the speed, H hires, Escape deselects or pauses, and P
  pauses.
- **Gamepad:** the d-pad and A in the menus, Start to pause.
- On a phone held upright the field is small, so the game suggests turning it sideways once. On its side the HUD
  becomes a column on the left and the dock a column on the right, so the field gets the whole height.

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
- `js/main.js`: the modes, the fixed step (only battles step) and the input routing.

## Testing

See [dev/README.md](dev/README.md). Balance as of 1.0.0, with 8 seeds and a whole voyage each: the careful bot
captain wins 7 of 8 and the careless one wins none.

## Assets

Art: fal (FLUX), see [dev/art/README.md](dev/art/README.md). Music and sound effects: ElevenLabs, see
[dev/audio/README.md](dev/audio/README.md). Fonts: Bangers and Pirata One (self-hosted, OFL).

## Changelog

- **1.0.1**: turning a phone sideways now makes the field clearly bigger. The HUD is a left-hand column in
  landscape, so the field gets the whole height.
- **1.0.0**: first release. Three acts and three bosses, 8 crew types, 13 foes, 6 maps, 12 perks, 12 trinkets
  and 6 events, with cartoon battle effects, music and sound.
