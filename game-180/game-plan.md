# Hearthbloom: game plan

A cozy fantasy adventure and collection game: each morning chibi villagers bring requests to the square, you set
out to the Whispering Forest, Sunbeam Beach, the Ivy-Covered Castle or the first-person Twinkle Hollow to gather
what they need, and the village blooms as you hand it over. Inspired by *Etrian Odyssey*'s grid crawling and
auto-map, *Recettear*'s shop-and-village loop, and cute 16-bit RPGs. Warm and gentle throughout: nothing is
grim, battles are light, and running out of HP is a nap.

Asked for by the owner as a complete single-file HTML/CSS/JS game ("use elevenlabs for art, assets, sounds, character
profiles and include a character generator with several customization options"; then "do not blur or down
sample the art"). The title is ours; none was given.

## The single file

`index.html` is everything: the markup, the CSS, the shared `lib/` scripts, the game code and every ElevenLabs
picture and sound as a `data:` URL (about 12 MB). It is built from `dev/src/` and `dev/media/` by
`dev/build.mjs` ([dev/README.md](dev/README.md)). The procedural art and the Web Audio synth are the brief's
"no external assets" core; the ElevenLabs portraits, title, world map, music, effects and voices are layered on top,
and every one has a code-made stand-in.

## The loop

1. **Morning** ([sim.js](dev/src/sim.js) `startDay`). A Day card, the rooster and bell. One to three residents
   come to the square with an icon request (an item and a count). The square shows the village as it is: cottages
   for each resident, and decorations for every milestone reached.
2. **Set out** to the world map (the ElevenLabs map with pins). A place costs nothing the first time each day, 1 ⚡
   after that.
3. **Explore.**
   - *Outdoors* (forest, beach, castle): a seeded 20 × 12 tile map with ✨ gathering spots (1 ⚡ each), chests
     (free), and small events (a picnic, a frog prince, a fairy ring, a wishing well, a cat). Walk with the keys,
     the d-pad, or by tapping a tile (a path is found around obstacles).
   - *Twinkle Hollow*: an *Etrian Odyssey*-style first-person grid crawl on five 15 × 15 floors. A per-pixel
     raycaster with textured walls, floor and ceiling, fog, and billboarded chests and crystals. The corner
     minimap records every cell you have seen; M opens the whole floor. Mazes with loops and rooms, secret walls
     (bump a cracked wall), chests in dead ends and stairs down.
   - *Battles* happen as you walk (fewer right after one). Bonk, Item (eat a treat), Befriend (give any treat: the
     fight ends peacefully and the monster gives its rare gift; its favourite treat doubles the gift and adds acorns) and Flee. At 0 HP you nap,
     wake in your own bed the next morning with everything you carried, and a villager leaves honey tea.
4. **Home.** Hand requests over for acorns and village happiness. Market (buy treats, sell spares; each sale asks "Sell this?" first and warns about a last one, a rare one or one a neighbour asked for), Cottage (your own house at the top of the lane: a chest apart from the bag), Bag (equip
   gear, eat), Villagers (friendship hearts; gifts at 3, 6 and 10), Wardrobe (the character creator again).
   Sleep to start the next day.

## Growth

Village happiness unlocks 15 milestones ([data.js](dev/src/data.js) `MILESTONES`): flower beds (3), the beach (6),
lanterns (10), Juniper moves in (14), the castle (18), a windmill (22), Pebble moves in (27), the dungeon (32), market
stalls (38), Sable moves in (45), a fountain (52), an orchard (60), starlights (70), a bandstand (82) and the
festival (100). Milestones also raise the bag size and maximum energy and HP.

## Your cottage

The bag (30, up to 70 with milestones) is what you carry; the cottage chest ([data.js](dev/src/data.js) `HOME_LEVELS`)
is what you keep. Store one, store all of a kind, take things back, or "Put away all finds" (materials and treasures;
treats and gear stay packed). The last copy of worn gear never leaves the bag. Requests count the bag and the chest
together and are given from the bag first. The chest holds 40 and grows with acorns: 70 (🌰 120), 110 (300),
160 (650), 240 (1200), a long-term use for acorns, which used to pile up. A crate appears by your door for each
upgrade. Only at home: on the map or out exploring the chest is shut.

Because a chest of hoarded finds would answer most requests before you set out, a neighbour asks 85% of the time
for something you hold fewer than two of (`makeRequest`), so there is still a reason to go looking.

## The collection

56 items in four categories (Materials, Treasures & Relics, Weapons & Shields, Potions & Treats), each with a
rarity (Common, Charming, Rare, Mythic), a one-line lore and a procedural pixel icon. Gear raises Bonk and
defence. The Codex shows silhouettes for what you haven't found, completion %, total treasures found, a monster
page and a journal. Eight monsters (Pudding Slime, Berry Bat, Acorn Sprite, Mossy Crab, Teacup Mimic, Sleepy Ghost,
Dust Bunny, Lantern Moth), each with a gift only befriending gives.

## Characters

Eight villagers (Pip the Baker, Lumi the Alchemist, Bramble the Blacksmith, Mochi the Florist, Toby the
Historian, Juniper the Bard, Pebble the Postmaster, Sable the Tailor), each with an ElevenLabs portrait at
1024 × 1024, a voiced greeting and thank-you, a bio, likes and three kinds of request. Five live there from the
start; three move in as the village grows.

The **character creator** (title → New Game, or Wardrobe at home): skin (6), hairstyle (6), hair colour (8), eyes
(5), outfit (5), outfit colour (8), accessory (8) and a companion pet (bunny, kitten, chick, puddle slime), with a big
preview, a walking preview and Randomize. The player's chibi is drawn in code at 16 and 32 px in four facings.

## Modules

| File | |
|---|---|
| [dev/src/data.js](dev/src/data.js) | tables: items, monsters, villagers, zones, milestones, creator options, events |
| [dev/src/sim.js](dev/src/sim.js) | the pure, seeded, turn-based rules; outdoor and dungeon map generation; the bot |
| [dev/src/art.js](dev/src/art.js) | the pixel buffer and every procedural sprite |
| [dev/src/view.js](dev/src/view.js) | the 320 × 192 canvas for each mode, effects, the raycaster, the minimaps |
| [dev/src/audio.js](dev/src/audio.js) | recorded and synth sound, music themes, voices |
| [dev/src/app.js](dev/src/app.js) | boot, saves, the panel and sheets, creator, input, layout, the loop, debug hooks |

Saves (`hearthbloom.v1`, settings in `hearthbloom.v1.settings`) are guarded: with storage blocked the game plays
and can't save. Reset is in Settings.

## Testing

[dev/simtest.mjs](dev/simtest.mjs) (473 checks and a bot balance table) and
[dev/browsertest.mjs](dev/browsertest.mjs) (130 checks: desktop flow, the cottage, both phone orientations by touch only,
blocked storage), plus the repo's smoke test. See [dev/README.md](dev/README.md).

Balance was tuned with the bot: over 45 days on six seeds it finds 96% of the codex, reaches the dungeon's fifth
floor and befriends all eight villagers. With the cottage chest (1.1.0) it reaches the festival on day 17–59 over
twelve seeds (median about 24), and buys every chest upgrade along the way. Before the chest it reached the festival
on about half the seeds by day 45, held back mostly by a full bag. The bot makes three perfect trips a day; a person
will likely take 30–45 days.

## Open

- Played under SwiftShader in headless Chromium and on emulated phones only; not yet on a real phone.
- About 12 MB because the art is kept at full size as asked; it loads in one request and caches.
- The dungeon has five floors; deeper floors and more events could come later.

## Changelog

- **1.0.0**: first release.
- **1.0.1**: the market asks "Sell this?" before it sells anything. Tapping an item in the Sell tab used to sell it at once, so one stray click lost it; now it shows the item with "Keep it" (focused) and "Sell for 🌰 N", and warns when it is your last one, a Rare or Mythic last one, or something a neighbour has asked for. A second tap within 0.4 s of the first is ignored so a double-tap can't sell.
- **1.1.0**: your own cottage. A house at the top of the lane with a chest that is not the bag (40 places, five sizes up to 240 bought with acorns), for the bag that fills up and leaves no room to gather. Requests can be filled from it; neighbours mostly ask for things you don't already have. The bot now reaches the festival around day 24 instead of on about half the seeds by day 45: its old pace was set by a full bag.
