# SAGEBOUND playtest, for 1.1.0

Version 1.0.9 played as a tester would on four screens: a phone upright (390×844), a small phone (360×640), a phone on
its side (844×390) and a desktop (1280×760). The bot also played one whole game to the ending. All of it ran in headless
Chromium. Nobody has yet tried 1.1.0 on a real phone or listened to the new music in play.

## Done in 1.1.0

| # | Area | What was wrong | What changed |
|---|---|---|---|
| 1 | Graphics | Hearthmere was flat code-drawn tiles: nine identical box houses told apart by a letter, a checkerboard lawn, a square pond. It clashed with the painted heroes. | A painted village: nine distinct houses, paths, plaza, pond, trees, lamps, market stall, crops. Smoke, water and evening light move. |
| 2 | Graphics | Dungeons were one set of squares in eight colours, with walls you could hardly see. | Painted floors and walls for all eight, painted chests, doors, stairs and crystals, and shadows at the walls. |
| 3 | Graphics | Every blow was a nudge and a few sparks. | A cut for weapons, a crossed one for critical hits, an effect for each of eight elements, motes for healing. |
| 4 | Mobile | An upright phone showed a 390×219 picture in an 844 px screen, with empty space under it. | The picture grows to fill the spare height: about twice as tall in the village with a small party. |
| 5 | Mobile | Walking needed the d-pad. | Tap the ground, a villager, a door, a chest or a monster. The hero goes round known traps, and stops when a monster appears. |
| 6 | Mobile | A did nothing while walking about. | A talks to, opens or uses what is beside the hero. So do Enter, Space and Z. |
| 7 | Mobile | The new-quest banner covered most of the picture for six seconds. | On phones it lies over the window under the village, or along the bottom edge. |
| 8 | Mobile | On its side, the d-pad and A/B sat on the picture and on villagers' words, and a dungeon's name ran into the gold. | The controls are at the screen's edges, and the name has a place of its own. |
| 9 | Desktop | The battle window hid the bottom third of the fight, the fourth hero included. It hid the world map too. | Battles, the map and outposts put their window beside the picture. |
| 10 | Clarity | Houses had no names until you walked in. | Name plates over nearby doors, villagers, the gate, the pier and the farm. |
| 11 | Music | All five outposts shared one track. | Five new themes: harbour shanty, mining town, sky harbour, scholars' minuet, desert bazaar. |
| 12 | Dungeon map | The large map could only be looked at. | Tap a place on it to walk there. |

## Next, in the order I would do it

### High (all four done in 1.2.0)

1. **Soften the opening hours.** The bot fell seven times and took until day 36 and level 17 to free the first sage, whose
   dungeon starts at level 4. More early XP, or cheaper potions before the first sage, would help. Check with a person
   first: the bot fights everything and barely cooks or forges.
2. **Send new players to the Guild.** You start alone at level 1. The three free companions are only in the quest text, and
   nothing stops you walking into the Thornwood without them. Have Maribel lead you there, or warn at the gate.
3. **Walk cycles.** Heroes glide in their battle stance. Four directions with two or three frames each is the biggest
   visual gap left.
4. **The last stretch.** 14 of the bot's 31 wipes come after the sixth sage. Add a checkpoint or a guild job line that
   prepares for it.

What changed, measured with the same bot over 12 runs of each version:

| | 1.1.0 | 1.2.0 |
|---|---|---|
| Wipes before the first sage | 5.6 | 2.1 |
| First sage freed on day | 33 | 18 |
| Wipes in Hushspire and the last fight | 12.2 | 2.7 |
| Wipes in the whole game | 30 | 17 |
| Ending reached on day | 204 | 140 |

The Tempest Seraph in Gale Spire is now the hardest fight (about 4 wipes, unchanged). It is the next one to look at.

### Medium

5. **Outposts you can walk around**, starting with Saltreach. They are a picture and a list today.
6. **Attack and cast poses** in battle, so a spell looks different from a sword from across the table.
7. **Tap a place on the world map to travel**, as well as the list of roads.
8. **Seamless music loops.** Tracks are 60 s MP3s with a fade at each end, so the seam can be heard. Decoded buffers with loop
   points would remove it.
9. **More music:** an evening version of Hearthmere, and a second battle theme for the later regions.
10. **Reasons to come back to the village:** a "!" over villagers with something new to say, small personal quests, houses that
    change as sages are freed.
11. **Battle speed on a button** in the battle window. It is only in Settings.
12. **A turn-order strip**, so Defend and speed buffs can be planned.

### Low

13. **Repainted world-map markers.** They are still code-drawn shapes on a painted map.
14. **Painted puzzle tiles** (levers, plates, runes, gates). They are drawn in code over the painted floor.
15. **Voices** for the outposts' keepers and for villagers' first lines.
16. **Vibration** on critical hits and level-ups, with a setting.
17. **Weather and seasons** in Hearthmere, tied to the day count the farm already uses.
18. **Colour-blind check.** Traps are a red cross and map markers differ mainly by colour.
19. **Room on the smallest phones.** At 360×640 with four heroes the party window still scrolls. A compact row per hero would
    fit.

## Cost

fal: seven images (about $0.84) and five music tracks (about $3), by the listed prices.

fal, 1.2.0: 26 walk sheets (about $1.59).
