# Trinket Trove

**Genre:** Cozy collector / tapper (a "gacha without the gacha": no money, no timers, no energy)
**Engine:** Vanilla JS: Canvas 2D stage and a DOM UI. Item art harvested from 16 games in the collection; chests, 48 new items and the backdrop painted with ElevenLabs. All sound is Web Audio.
**Status:** v1.1.1

---

## Concept

Tap a treasure chest over and over. Each tap pops out a trinket; keep it to paste it into your
scrapbook, or sell it for coins. The point is the scrapbook: every item comes in six finishes and
belongs to a kind, a size, a use and the game it came from, and the book is a page of sets
(complete and partial) for all of them. Every set you fill pays coins once; coins buy a better chest
(rarer items), luckier locks (rarer finishes), a lens that dodges duplicates, and more.

The goal is flow: tap, glance, keep or sell, tap again, watch a
bar fill, tap. Bixie the goblin girl (below) is doing the collecting: it is her way to the Goblin Queen's crown.
Riffs on Pokémon-card pack openings, Animal Crossing's museum and Neko Atsume's
catalogue, with the "every item in every colour" itch of a sticker album.

It is also a museum of the collection: 286 of the 334 items are pictures from other games here
(Gemcore's gems, Coppergate Lane's tools, Inn Over My Head's kitchen, SANDSUNK's relics, Hard Hat
Harbor's toy trucks...), and each game is a Souvenir set whose items link back to it.

## Bixie and her story

**Bixie** is the mascot: a small goblin girl of the rafter warren (mint-green skin, a red polka-dot
bandana, a satchel of pockets). Old **Queen Grizzlewort** is giving up her crown of spoons at the
**Great Hoard Moot** to whoever brings the finest hoard and knows every piece of it. Bixie finds a
humming rope-tied crate that opens onto other worlds (the other games in the collection) and sets
out to collect her way to the throne, helped by **Opaline** the magpie curator and needled by **Vex**,
a grabby rival who learns to trade instead of steal.

Twelve chapters (`js/sim/data/story.js`). A chapter's scene plays when it begins; its goal, met by
ordinary play, pays a reward and begins the next. Measured with the bot (skill 1 / casual):

| # | Chapter | Goal that ends it | Reward | Begins at (opens) |
|---|---|---|---|---|
| 1 | The Crate in the Rafters | paste 10 trinkets | 30 | 0 |
| 2 | A Magpie in the Window | the Iron-Bound Chest | 100 | 8 / 10 |
| 3 | Vex | 60 different trinkets | 200 | 23 / 62 |
| 4 | A Shine in the Dark | a Gilded and a Prismatic find | 250 | 61 / 72 |
| 5 | Silver and Sapphire | the Silver Sapphire Chest | 400 | 220 / 195 |
| 6 | The First Page | the first set | 600 | 241 / 502 |
| 7 | Vex's Trick | a whole Kind set | 1,200 | 323 / 527 |
| 8 | The Golden Ruby Chest | the Golden Ruby Chest | 2,000 | 577 / 672 |
| 9 | Souvenirs | 12 Souvenir sets | 3,000 | 931 / 1,329 |
| 10 | The Eve of the Moot | 30 of the 42 big sets | 6,000 | 1,060 / 1,459 |
| 11 | The Great Hoard Moot | all 42 big sets | 10,000 | 1,227 / 1,774 |
| 12 | Queen Bixie (the coronation) | none: every finish of everything | — | 1,424 / 2,510 |

The story is the ending: chapter 12 is the coronation (a painted scene), and the game carries on.
State: `G.chapter` (the chapter whose goal is active) and `G.scene` (scenes watched), and a `scene`
command. A save from before the story starts it at the prologue and catches up on the next command.

On the stage Bixie stands beside the chest in six poses (idle, cheer, wow, think, sad, wave): she
gasps at epic, legendary, Gilded and Prismatic finds, cheers at sets, chapters, upgrades and trades,
pouts at a full satchel, waves after a quiet spell, and says so in a speech bubble (rate-limited;
poke her for more). Her current goal sits at the top of the screen; tapping it opens the story
journal, where any chapter reached can be replayed. Dialogue scenes show each speaker's portrait
(Bixie in six moods, the Queen kind and stern, Vex smug and sulky, Opaline), a typewriter line, Next
and Skip.

## Core loop

1. Tap the chest. The lid flies open and a find rises out with an aura in its rarity colour.
2. The find card says what it is (finish, rarity, kind, size, use, origin), whether it is new, and
   which sets it moves along ("Ruby Potions 4/12", "★ Completes Hot Cocoa! +55").
3. **Keep** pastes a new find into the scrapbook (and pays its value as a finder's bonus); a duplicate
   goes into the Satchel. **Sell** turns it into coins. The chest stays open until you choose (tapping
   it then only nudges the buttons; v1.0 kept or sold for you), and
   sells a duplicate, then opens the next.
4. Sets fill and pay. Coins go to the Workshop and the Store. Repeat.

## Mechanics (each has a line in `dev/simtest.mjs`)

### Finds
- 334 base items × 6 finishes = **2004 finds**. A find is `uid = base * 6 + finish`.
- Finishes: Natural (common), Ruby, Jade, Sapphire (uncommon), **Gilded** and **Prismatic** (rare;
  their weight grows with the chest tier and the Lucky Lock). Value multiplier 1, 1.6, 1.6, 1.6, 4, 12.
- Base rarity: Common, Uncommon, Rare, Epic, Legendary (97 / 108 / 75 / 40 / 14 items), value
  3 / 8 / 20 / 55 / 150 coins.
- A draw picks a rarity from the chest's weights, an item of that rarity (×4 weight for the focused
  kind), then a finish. The Seeker's Lens may redraw a duplicate once (10% per level).
- Every 25th open is **Lucky**: at least Rare, with Gilded ×4 and Prismatic ×6.

### Keep and sell
- Keeping a **new** find pastes it (permanent) and pays its value once. It never needs satchel room.
- Keeping a **duplicate** puts it in the Satchel (10 slots, +6 per Bigger Satchel level). A full satchel
  refuses it (the card says "Satchel full").
- Selling pays the find's value × (1 + 10% per Appraiser level), ×3 if the Store wants that item.
- "Ask before selling a new find" (on by default): Sell on a new find needs a second press.

### The scrapbook: 448 sets
| Type | Count | Filled when you have | Pays |
|---|---|---|---|
| Kinds | 12 | every item of a kind, any finish | 2.5 × Σ base values |
| Sizes | 4 | every Tiny / Small / Medium / Large item | 2 × Σ |
| Uses | 9 | every item made for Battle, Healing, Magic, the Kitchen, Crafting, Comfort, Exploring, Play, Wealth | 2 × Σ |
| Souvenirs | 17 | every item from one game | 2.5 × Σ |
| Palettes | 72 | every item of a kind in one finish | 0.6 × Σ finish values |
| Spectrums | 334 | one item in all six finishes | 0.8 × Σ finish values |

A set pays once, when its last slot fills. Every find helps exactly six sets. Curator ranks climb
with sets completed (Trinket Novice → Keeper of the Trove). **Ending:** every Kind, Size, Use and
Souvenir set filled shows the Keeper of the Trove screen; the game carries on (Palettes and
Spectrums are the long tail).

### Satchel and trade-ups
- Sell one, sell all, or sell a wanted item for triple.
- **Trade up:** give N duplicates of one kind for a guaranteed find of that kind you haven't got.
  N = 4 + ⌊14 × f²⌋ where f is the fraction of that kind's finds you have, so it is cheap early and
  dear when only rare finishes are left. Cheapest duplicates go first.

### The Store
- Six items, restocked every 50 opens (or now, for 30 × (tier + 1) coins). The store tries three
  draws per slot to find something you lack. Price = 3 × value.
- Three **Wanted** items per restock: sell any finish of them for triple, from the card or the satchel.

### The Workshop
| Chest | Cost | Common / Uncommon / Rare / Epic / Legendary weights |
|---|---|---|
| Rope-Tied Crate | — | 70 / 22 / 6.2 / 1.6 / 0.2 |
| Iron-Bound Chest | 150 | 60 / 26 / 10 / 3.4 / 0.6 |
| Silver Sapphire Chest | 1,200 | 50 / 28 / 15 / 5.6 / 1.4 |
| Golden Ruby Chest | 8,000 | 40 / 30 / 19 / 8 / 3 |
| Frostglass Chest | 40,000 | 32 / 30 / 22 / 11 / 5 |
| Starfall Chest | 150,000 | 24 / 28 / 25 / 15 / 8 |

Upgrades (5 levels each): Lucky Lock (Gilded/Prismatic odds), Seeker's Lens (redraw duplicates),
Bigger Satchel (+6 slots), Appraiser's Eye (+10% sell). **Focus** (from the Iron chest) makes one
kind 4× likelier.

## State, commands, events

- **State `G`:** `coins, opens, tier, up{luck,seeker,satchel,appraiser}, focus, found[2004] (0/1),
  hoard{uid: n}, pending{uid,isNew,lucky}, done[448], lucky, store{stock[{uid,price,sold}], wanted[base],
  next}, rank, ended, stats`, the RNG state. Saved as JSON with `found` as a 0/1 string and completed
  sets by id, so a later catalogue can add items and sets without breaking saves.
- **Commands** (`act(G, cmd)`): `open, keep, sell, sellHoard{uid|all}, tradeup{kind}, upgrade{id},
  chest, focus{kind}, buy{slot}, restock, scene`. Buttons, keys, the gamepad, the bot and the tests all send these.
- **Events:** `open, keep, sell, set, rank, curator, chapter, upgrade, tier, focus, buy, tradeup, restock, full, deny`.

## Controls

| Action | Keyboard | Gamepad | Touch / mouse |
|---|---|---|---|
| Open the chest (once the last find is kept or sold) | Space / Enter | A | tap the chest |
| Keep / Sell | K / S | X / Y | the card's buttons |
| Scrapbook · Satchel · Store · Workshop | B · H · T · W | LB opens the book, RB the Workshop | bottom bar |
| Menu / close a sheet | Esc / P | Start / B | ☰, Close, or the dim backdrop |

## Look and sound

The chest is the main character after Bixie: a tap rattles it shut for a moment before the lid
bursts open, and when nobody has tapped it for a while it wobbles and knocks to be opened.

Warm attic at night: amber lantern light and deep plum. The stage is a Canvas 2D painting of the
ElevenLabs backdrop with the chest on the rug; the find rises with a radial aura, rotating rays for
Rare and better, and twinkles on Gilded and Prismatic. Finishes are painted in the browser
(`js/view/tint.js`): an overlay blend of a tint over each picture's own shading, a diagonal rainbow
for Prismatic, so one picture becomes six. UI in Fredoka (self-hosted). Sound: a thump and a
pentatonic arpeggio that climbs with rarity, coin clinks, a fanfare per set, and a soft I–vi–IV–V
music-box loop through a noise-impulse reverb, now the fallback: the music is two ElevenLabs tracks,
a playful attic theme for collecting and a warm storybook theme for the title and the story scenes
([dev/audio/README.md](dev/audio/README.md)).

## Module overview

| Path | Responsibility |
|---|---|
| `js/main.js` | Boot, title/play, chest taps on finger-down, keys, gamepad, saving, `?debug=1` hooks |
| `js/sim/game.js` | Pure rules: `newGame`, `act`, draws, groups, store, `serialize`/`deserialize` |
| `js/sim/bot.js` | The bot (skill 1 and a casual 0.5) through `act()` |
| `js/sim/data/items.js` | The item table, written by `dev/art/harvest.py` |
| `js/sim/data/story.js` | Bixie's twelve chapters: cast, lines, goals, rewards |
| `js/sim/data/catalog.js` | Kinds, sizes, uses, finishes, rarities, origins, the 448 groups and their indexes |
| `js/view/view.js` | The Canvas 2D stage and effects |
| `js/view/tint.js` | Finish painting, cached canvases and thumbnails, silhouettes |
| `js/ui.js` | HUD, the find card, Scrapbook, Satchel, Store, Workshop, menus, toasts |
| `js/audio.js`, `js/save.js`, `js/config.js` | Sound, guarded storage, every tuning number |
| `dev/art/` | `manifest.txt` (every item: source, name, kind, size, use, rarity), `harvest.py`, `chests.py`, `cast.py` (Bixie and the story cast), README |

## Testing

See [dev/README.md](dev/README.md). `simtest.mjs` (158 checks, including the story): purity, the catalogue (every
picture exists, every set can fill, every find helps six sets), every rule above, determinism and
save round trips (including a save from a smaller catalogue), and the bot over 10,000 opens on four
seeds with asserted pacing bands. `browsertest.mjs`: desktop with real keys and mouse, two
touch-only phones, blocked storage.

## Balance notes

Tuned with `dev/balance.mjs` and the `bot` section of the simtest (4 seeds, 10,000 opens):

| Opens | Finds (skill 1) | Items in any finish | Sets | Broad sets /42 | Chest tier |
|---|---|---|---|---|---|
| 50 | 2.5% | 14% | 0 | 0 | 1 |
| 250 | 11.5% | 52% | 0.3 | 0.3 | 1 |
| 1,000 | 37.6% | 95% | 17 | 14.5 | 2.3 |
| 2,500 | 65% | 100% | 72 | 42 | 4 |
| 5,000 | 85% | 100% | 162 | 42 | 5 |
| 10,000 | 94.6% | 100% | 325 | 42 | 5 |

Chests (skill 1 / casual): Iron ≈ 19 / 48 opens, Silver ≈ 285 / 516, Golden ≈ 1,083 / 1,383,
Frostglass ≈ 1,796 / 2,760, Starfall ≈ 4,471 / 7,298.

What changed because of it:
- **No coins for 100 opens.** Early on every find is new, so a sensible player sells nothing. Fixed
  with the finder's bonus (a new find pays its value once); the Iron chest now comes in ~20 opens.
- **The whole collection in 5,000 opens.** A flat trade-up (4 duplicates → a guaranteed new find)
  turned the satchel into a completion engine, and an 8-draw store found what you lacked every time.
  The trade-up price now climbs with how full the kind is, and the store looks 3 times.
- **Coin flood at ~2,000 opens** when the broad sets land: palette and spectrum rewards cut to
  0.6× and 0.8×, top chests made dearer (40k, 150k). Late coins go to the store, which is the point.

## Open questions / next steps

- A human pass on real phones: the bot is not a person, and the pacing bands assume a bot's
  perfect decisions.
- Cloud saves (lib/core/cloud.js) would suit a long collection.
- More items: append lines to `dev/art/manifest.txt` and rerun `harvest.py`; uids are stable as long
  as new items are appended, and saves pad.
- ElevenLabs sound effects could replace the synth chest thump.

## Changelog

### v1.1.1 (2026-12-01)
- Desktop and wide screens: the chest is sized from the painting (about a quarter of its on-screen
  width, a big chest on the rug) and stands with Bixie in the middle; the find card may overlap a
  corner of it, except on a phone on its side, where the chest steps left of the card.

### v1.1.0 (2026-12-01)
- Music by ElevenLabs: a whimsical attic theme while collecting and a warm storybook theme on the
  title and in Bixie's scenes, crossfaded, with the synth music box as a fallback
  ([dev/audio/README.md](dev/audio/README.md)).
- An open chest can't be opened again: keep or sell the find first (`open` is refused with
  `deny: pending`; the chest jolts, the buttons nudge and Bixie says so). The tap-again quick choice
  is gone.
- The chest rattles for 0.15 s when tapped, then bursts open; left alone for 5 s it wobbles and
  hops every 3.2 s with sparkles and three soft knocks, to show there is more inside (not behind a sheet).
- Portrait phones: the chest and Bixie stand on the rug just above the bottom bar and never move; the
  find card is at the top under the goal and the find floats between them (it hung high over the
  shelves before, with the rug empty, whenever no card was up). A version that slid the chest up
  while the card showed put the card under a fast second tap, so the chest stays put.

### v1.0.0 (2026-12-01)
- First release: 334 items (286 harvested from 16 games, 48 painted) in 6 finishes; 6 painted chest
  tiers; keep/sell with a quick choice; the Satchel and trade-ups; 448 sets in six kinds of page;
  Store with wanted items; Workshop upgrades and focus; lucky opens; curator ranks and an ending;
  procedural sound and a music box; sim and browser tests.
- Bixie the goblin girl, the mascot: six stage poses with reactions and a speech bubble, a
  twelve-chapter story to become Goblin Queen (Queen Grizzlewort, Opaline, Vex), dialogue scenes
  with portraits, a goal banner and a replayable story journal, and a painted coronation. She is the
  Pocket Garden character too.
