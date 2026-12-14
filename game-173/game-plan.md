# Moss & Marigold — game plan

Your great-aunt Marigold has left you her flower shop in Thimbledown, a little fantasy village of beastkin,
dragonkin, elves, fairies and one very slow tree. Each morning you tend the beds in the walled garden out back; each
afternoon you open the shop and the villagers come in one at a time, visual-novel style, to buy flowers, sell you
garden things, or ask a favour. In the evening you do the books, and sometimes a friend drops by. In four weeks the
village holds the Bloom Festival, and Marigold won it nine times.

Cozy lo-fi: soft painted anime art like a study-music playlist cover, lo-fi chillhop, nothing to lose. You can't fail;
a careless spring still ends with a rosette.

## Pillars

1. **Two halves to a day.** The morning is a small garden puzzle (energy, watering, what to sow so it's ready when it
   is wanted); the afternoon is people. Each half feeds the other: the shop pays for seeds, the garden stocks the shop.
2. **Slow and incremental.** Flowers take 2–7 days. Better ones unlock through favours and need special feeds
   (ember ash, moonwater, fairy dust) that villagers sell or give. Upgrades add beds, energy, customers and a
   sprinkler.
3. **People first.** Eight customers with their own likes, wares and lines. Selling what they like, discounts, favours
   and chats earn hearts; at 2 and 5 hearts each one visits in the evening with a scene and a choice.
4. **One goal, many ways.** The festival scores the best bouquet (three different flowers, the rarer the better),
   adds 12 for every friend at five hearts, and half the shop's reputation. Gold needs both good flowers and friends.
5. **Crisp and quiet on every screen.** Paintings and portraits come in several sizes and are picked by the screen's
   pixel density; the garden is a canvas at device resolution; the whole game is playable by tap, mouse or keys.

## A day

| Phase | Mode | What you do |
|---|---|---|
| Morning | `garden` | Tap a bed: harvest it, water it, or pick seeds to sow. Sow, water and harvest cost 1 energy (10 a day, 16 with upgrades); feeding is free. A bed grows one day each night it was watered; a bed never left dry gives a bonus stem. |
| Afternoon | `shop` | Customers come in one at a time (3 a day, more with reputation and the shop sign). Sell, give a friendly discount (more rep and friendship), offer something they like instead, or say sorry. Some sell feeds; some ask favours, and come back when you have what they need. Close up early any time. |
| Evening | `evening` | The ledger: order seeds and compost at wholesale (they arrive by morning), ship spare flowers to the city at half price, arrange bouquets, buy improvements. A friend at 2 or 5 hearts may drop by. Then sleep. |

## The cast

| Who | Kin | Likes | Sells | Favour |
|---|---|---|---|---|
| Biscuit | cat familiar, came with the shop | — | — | gives the tips |
| Bramble | fox-kin courier | daisies, sunflowers, tulips, bouquets | — | 4 daisies → sunflower seeds |
| Cinnabar | dragonkin smith, a widow | roses, fire lilies, sunflowers | ember ash | 3 roses for Ferro's stone → fire lily seeds |
| Thessaly | elf archivist | lavender, moonbells, roses | moonwater | 2 fire lilies for pressing → moonbell seeds |
| Pip | fairy | tulips, starblooms, daisies | fairy dust | 2 moonbells for the ring dance → starbloom seeds, sprinkler |
| Hollis | bear-kin guard, shy | roses, tulips, bouquets | — | a secret bouquet for the librarian |
| Old Puffcap | mushroom-folk | daisy, tulip and lavender seeds; lavender | compost | 3 lavender for his nap corner → compost |
| Juniper | rabbit-kin girl | daisies, tulips, lavender | — | 2 tulips for her poorly mum → a drawing |
| Mayor Oakhart | treant | sunflowers, bouquets, moonbells, fire lilies | — | 4 sunflowers for the town hall; announces the festival |

## Flowers

| Flower | Days | Stems | Price | Needs | From |
|---|---|---|---|---|---|
| Sunny Daisy | 2 | 3 | 7 | | start |
| Tulip | 3 | 3 | 12 | | start |
| Lavender | 3 | 4 | 10 | | start |
| Briar Rose | 4 | 3 | 20 | | start |
| Lionsmane Sunflower | 5 | 3 | 32 | | Bramble's favour |
| Fire Lily | 5 | 3 | 44 | ember ash | Cinnabar's favour |
| Moonbell | 6 | 3 | 58 | moonwater | Thessaly's favour |
| Starbloom | 7 | 2 | 96 | fairy dust | Pip's favour |

## Modules

| File | What |
|---|---|
| [js/sim/game.js](js/sim/game.js) | The rules. Pure and turn-based: `newGame(seed, name)`, `act(G, cmd)`, `choices(G)`, queries, `serialize`/`deserialize`. |
| [js/sim/bot.js](js/sim/bot.js) | An auto-player with a skill knob, for the tests, the balance table and `?debug=1`. |
| [js/sim/data/](js/sim/data/) | `cast.js` (people), `items.js` (flowers, feeds, the bouquet), `story.js` (counter lines, favours, scenes, tips). |
| [js/main.js](js/main.js) | Boot, the act → events → save → render loop, input, debug hooks. |
| [js/ui.js](js/ui.js) | HUD, the dialogue box and its typing, the garden bar, the evening panel, the ledger and friends sheets, toasts, the festival card. |
| [js/view/stage.js](js/view/stage.js) | Backdrops and portraits as DOM images, sized for the screen. |
| [js/view/garden.js](js/view/garden.js) | The beds, sprouts, flowers and particles on a canvas. |
| [js/audio.js](js/audio.js) | Music, effects and typing blips. |
| [js/save.js](js/save.js) | Guarded localStorage, saved after every move. |

## Testing

See [dev/README.md](dev/README.md): `simtest.mjs` (rules, data, determinism, the bot and balance) and
`browsertest.mjs` (desktop, two touch phones, blocked storage), with the balance table.

## Ideas for later

- Voiced lines for the cast (ElevenLabs), the typing blips as the fallback.
- Seasons after the festival: summer flowers, a second festival.
- Decorating the shop; customers who remember what you sold them.

## Changelog

- **1.1.0**: a 📜 Requests card in the garden each morning: every open favour and the festival, with what you have,
  what's growing in time, and how many beds to sow (or seeds to order); the wanted seeds come first in the picker.
- **1.0.1**: the garden beds no longer jump up when the seed picker opens or the info line wraps; they are laid out
  against the garden bar's tallest state.
- **1.0.0**: the first release. 28 days to the festival and on; nine characters with two friendship scenes each,
  nine favours, eight flowers, four feeds, eight upgrades.
