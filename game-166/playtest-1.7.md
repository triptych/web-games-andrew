# Lanterns of the Deepwood playtest, for 1.7.0

Version 1.6.0 played as a tester would on four screens: a phone upright (390×844), a small phone (360×640), a phone on
its side (844×390) and a desktop (1280×760). The bot also played whole campaigns at several skills. All of it ran in
headless Chromium. Nobody has yet tried 1.7.0 on a real phone or listened to the new music in play.

## Done in 1.7.0

| # | Area | What was wrong | What changed |
|---|---|---|---|
| 1 | Bug | A sleeping guardian could be shot dead from the doorway. The arena never sealed, so the stairs and the Lantern Heart never came: 12 of 12 guardians tried, 0 of 12 ways down. | It can't be hurt until you walk in, and the game says so. A saved game already stuck like this gets its stairs and heart when loaded. |
| 2 | Bug | New Game wrote over the saved game at once, without asking. | It asks first and shows what would be lost. "Keep my game" is the default. |
| 3 | Graphics | Floors and walls were plain code-drawn tiles that clashed with the painted characters. | Painted stone for all three places: mossy flagstones, root-tangled blue slabs, violet stone with glowing veins. |
| 4 | Graphics | Wick had no attack poses: he swung, cast and leapt standing still. | Painted slash, cast and leap in eight directions. The third blow of a combo spins him round. |
| 5 | Graphics | The Deepwood was very dark and nothing could be done about it. | A little lighter, with a Brightness setting. |
| 6 | Mobile | Upright, Oakhaven was a strip across the middle with fog above and below and its labels on top of each other. | An upright painting of Oakhaven that fills the screen. |
| 7 | Mobile | Walking needed the stick. | Tap the ground, a foe, a chest or a post. The stick still works. |
| 8 | Mobile | A guardian's health bar covered your own and the map and satchel buttons. | It has its own row under them. |
| 9 | Mobile | The third column of the skill tree was cut off. | All of it fits, one skill to a row. |
| 10 | Mobile | Messages covered the touch buttons and a sheet's Farewell; the ← Games link covered the floor's name; place names ran over the quest card. | Each has its own place. |
| 11 | Mobile | No small map on phones. | It is there, and steps aside for a guardian's bar on small screens. |
| 12 | Mobile | On its side, the title menu ran off the screen. Upright, the menu hid Wick. | Two columns on its side; Wick stands above the menu upright. |
| 13 | Mobile | Potions, tabs and small buttons were 36–40 px. | At least 44 px. |
| 14 | Clarity | 70 looked like 10 and 75 like 7S in the pixel font. | Health, gold and costs use the plain font. |
| 15 | Clarity | Picking up gear didn't say if it was any good. | "Better than yours" or "empty slot" in the message. |
| 16 | Music | One track for all three guardians, none for the Mistdeep, and a gap each time a track looped. | Gearmother, the Warden and the Mistdeep have their own, and loops overlap. |
| 17 | Desktop | With omens showing, the buttons covered the small map. | The map moves down with them. |

## Measured

The same (repaired) bot on 1.6.0's rules and 1.7.0's, seeds 101–104 at skills 1, 0.6, 0.3 and 0:

| | 1.6.0 | 1.7.0 |
|---|---|---|
| Campaigns finished | 16 of 16 | 16 of 16 |
| Same length and deaths, seed for seed | | 14 of 16 |
| Guardians killed in their sleep (12 tried) | 12 | 0 |

The balance is unchanged on purpose. The bot itself was repaired: with low health on an island it stood still for good.

## Next, in the order I would do it

### High

1. **Make dodging pay.** A bot that never dodges finishes as fast as one that always does. Over eight seeds: 24.9 minutes
   and 1.75 deaths against 27.5 minutes and 1.25 deaths. The red warnings can mostly be ignored. I tried guardians hitting
   35% harder, and everything hitting 25% harder: both hurt the dodger as much. It needs a reward instead, such as mana
   or a stronger next blow for a dodge at the last moment. The design plan said such a bot would not finish at all; its
   test passed only because the weak bot kept stranding itself, so the test now claims less.
2. **Play it on a real phone.** Tap-to-move, the size of the text, the speed and the heat are all untested on one.
3. **The Hollow Warden's floor.** Most of the bot's deaths are there. A waystone or a brazier that heals before the arena
   would soften it.

### Medium

4. **More kinds of room**: every floor is boxes joined by corridors. Round rooms, a flooded hall, a hidden shrine.
5. **Something new in the Mistdeep**: it reuses the three places and three guardians. A fourth place would help most.
6. **Wick hurt, drinking and falling**: he still has no pose for these.
7. **Oakhaven that changes**: the painting is the same after every stall upgrade. Only the lanterns light up.
8. **A choice at level-up**, or free respecs: the skill tree is nearly the same path each time.
9. **Vibration** on hits and level-ups, with a setting.

### Low

10. **Oakhaven at night music**, and a calmer version once the mist lifts.
11. **A lighter lantern effect** for weak phones. The painted floor adds about 6 ms a frame when drawn without a GPU at a
    phone's full resolution (20 to 26 ms, and 34 to 39 ms in a second run).
12. **Colour-blind check**: omens and rarities differ mainly by colour.
13. **The satchel on a phone on its side** shows about two rows at a time.
14. **The smallest phones (360×640)**: a guardian standing at the top of its arena is partly behind its health bar.

## Cost

fal: three images (about $0.27) and three music tracks ($1.80), about $2.07 by the listed prices. Prompts are in
[dev/art/prompts.mjs](dev/art/prompts.mjs).
