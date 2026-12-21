# Aetherial Genesis

A god game that becomes a 16-bit JRPG. You are a newborn goddess over a misty void. You paint a world, plant it, and
settle its first mortals. Then you live through its nights and mornings: gather their prayers, answer their petitions,
and send a party of heroes to fight side-view turn-based battles for legendary artifacts. In the end you face the Chaos
Lord, who marches from his obsidian fortress to your shrine.

Built from the brief "Aetherial Genesis" (an RPG Maker / SNES Final Fantasy-style game).

- **Engine:** Canvas 2D in the repo's sim/view layout.
- **Art and audio:** fal for the art and ElevenLabs for the music, effects and voices, as the owner asked. See
  [dev/art/README.md](dev/art/README.md) and [dev/audio/README.md](dev/audio/README.md).
- **Fallback:** the game keeps a code-made synth for every sound, in case a file fails to load.

## Deviations from the brief

- **Files.** The brief asked for one HTML file with everything drawn in code. This game follows the repo's layout
  instead (ES modules, a pure sim, dev harnesses), because the owner asked for generated art and audio, and those are
  files. The page still needs no build step and no dependency.
- **Sound.** The art is fal's and the sound is ElevenLabs'. The procedural Web Audio synth is still there, as the
  fallback for each effect and theme.

## Core loop

1. **Genesis** (a 16x12 grid of mist):
   - **Biomes.** Paint ocean, plains, forest and mountain. You need 64 tiles, at least 4 of each, before step 2 opens;
     the rest of the mist settles into sea.
   - **Flora and fauna.** Glowherbs (one herb a morning), Ancient Trees (motes at night, Aether Sap), Wildlife (villages
     nearby grow faster). At least one of each.
   - **Mortals.** Two or three villages on plains or forest, at least 2 tiles apart.
   - At any step, **Inspire** finishes it for you.
2. **Night** (about 20 seconds):
   - Every village sends up golden Worship Motes; more villagers send more, and Ancient Trees add their own.
   - The motes drift to the shrine. A mote caught by hand is worth double.
   - Faith pays for everything. The faith you gather also counts as devotion, which raises Divine Stature (the
     goddess's level, form and aura).
   - **Skip to Morning** delivers the rest at once.
3. **Morning** (the petitions):
   - **Villagers:** rain, crops, healing, protection, a new settlement. Each costs faith and grows the village.
   - **Heroes:** the Warrior, Mage, Cleric and Rogue ask to join, then ask for blessings (Might, Wisdom, Vigor, Gear).
   - **Creatures:** each offers a Sacred Quest, if its home biome exists.
   - **Raids:** monsters at a village. Fight them, or the village suffers.
   - **Begin Night** ends the morning.
4. **Quest:**
   - The party marches across the map to the quest's site; **Skip** jumps ahead.
   - A guardian and its escort wait there, against the biome's backdrop.
   - Winning gives XP, faith and the artifact.
5. **Endgame:**
   - At Divine Stature 5, or after three quests, three rifts tear open, which devour motes that pass close by. The Chaos
     Lord wakes in his fortress.
   - He marches on the shrine over six days. Storm the fortress, or meet him at the gate.
   - The fight has three phases. The **Chaos Lord** wears armour that halves damage until Holy Light breaks it.
     **Unbound**, he is faster and casts more. The **Avatar of Ruin** marks a hero with Oblivion and erases them after 3
     rounds.
   - Win, and the dawn is yours. Lose, and he takes the shrine. A retry starts from that morning's save.

## Mechanics

### Battle (`js/sim/battle.js`)

- **Turns.** Turn-based, ordered by speed. The sim resolves foe turns at once and stops at each hero's turn
  (`B.await`). Each event carries the resulting HP and MP, so the view can replay the fight exactly.
- **Commands:**
  - **Attack.**
  - **Magic:** Power Strike and Rally (Warrior); Fire and Firestorm (Mage); Heal, Holy Light and Raise (Cleric); Twin
    Stab and Shadow Step (Rogue). Each hero learns them by level.
  - **Item:** Healing Herb or Aether Sap, from the world's own Glowherbs and Ancient Trees.
  - **Guard:** take 45% of the damage.
  - **Divine Intervention:** 30 faith, once a round, a free action. It heals every hero by half and smites every foe
    with holy light, which deals extra damage to chaos.
- **Damage.** Power × 1.6 × 50 / (50 + 2 × DEF), ±10%. Crits are 8% for ×1.6.
- **Artifacts:**
  - **Sunblade:** +6 ATK, and attacks burn chaos.
  - **Aegis Shield:** +6 DEF, and Oblivion is halved.
  - **Starlight Staff:** +6 MAG and +12 MP.
  - **Heart of Aether:** motes are worth double, and Divine Intervention costs less.

### Divine Stature

- **Levels.** Devotion thresholds `LEVELS` in `js/sim/data.js`; 1 → 10.
- **Forms.**
  - Flickering Wisp at level 1.
  - Radiant Winged One at level 3.
  - Celestial Deity, with a rotating halo, at level 5.
- **Each level** widens the shrine's aura (a wider catch at night), raises the village population cap and makes Divine
  Intervention stronger.

## Controls

| Input | Does |
|---|---|
| Click or tap | Paint, plant, settle; catch motes; choose petitions; pick battle targets on the field |
| 1–9 | Choose a creation tool, or a battle command |
| Arrows, Enter | Move through the panel and press the focused button |
| N | The panel's main action (Next, Skip to Morning, Begin Night, Continue) |
| Esc / P | Back in a battle menu, or the pause menu |
| Gamepad | D-pad and A, B for back, Y for the main action, Start to pause |

## Look and sound

- **Window.** FF-style blue gradient windows with white double borders, in the Press Start 2P and Pixelify Sans
  typefaces.
- **Map** (512x384, nearest-neighbour):
  - fal terrain textures with blended seams, shorelines and mountain shadows;
  - procedural mist over the void, water sparkles;
  - the night's lights and the shrine's aura ring.
- **Battle** (640x360):
  - fal backdrops and sprites;
  - lunges, projectiles, pillars of light, white and red hit flashes, dissolves on defeat;
  - floating numbers, screen shake;
  - a violet outline on the Lord.
- **Transitions:** fade through black between map and battle. The ascension banner shows each new form.
- **Sound:** ElevenLabs music for each phase, 24 effects, and 33 voiced lines: a narrator, four heroes, four creatures,
  the Lord and the villagers.

## Module overview

| File | Role |
|---|---|
| `js/config.js` | Version, save key, step, tuning for every phase |
| `js/rng.js` | Seeded mulberry32 and a hash |
| `js/sim/data.js` | Biomes, tools, classes, spells, items, monsters, creatures, quests, artifacts, petitions, forms, levels |
| `js/sim/world.js` | The map: painting, feature rules, neighbours, paths |
| `js/sim/goddess.js` | Faith, devotion, levels, forms, the aura |
| `js/sim/battle.js` | Heroes, battles, the foes' AI, Divine Intervention, the Lord's phases |
| `js/sim/game.js` | `newGame`, `step`, `act`, the phases, petitions, the march, the endgame, `serialize`/`deserialize` |
| `js/sim/bot.js` | An auto-player at any skill level, for the tests and the balance table |
| `js/view/map.js` | The world map scene |
| `js/view/fight.js` | The battle scene: an event queue played back as timed animations |
| `js/view/fx.js` | Particles, floating numbers, glows, the view-only RNG |
| `js/view/view.js` | Switches between the scenes with a fade |
| `js/ui.js` | The side panel for every phase, the HUD, dialogue, banners, screens |
| `js/script.js` | Speakers, every line of dialogue, village names |
| `js/audio.js` | ElevenLabs clips, music with crossfades, the synth fallback |
| `js/assets.js` | Image loading and the icon atlas |
| `js/input.js` | Keyboard and gamepad press queue |
| `js/save.js` | Guarded `localStorage`: settings, the save, the dawn checkpoint |
| `js/main.js` | Boot, layout, the frame loop, pointer and key routing, debug hooks |

## Testing

See [dev/README.md](dev/README.md).

- `simtest.mjs`: 249 checks in about 2 s.
- `browsertest.mjs`: desktop, two touch-only phones, and blocked storage.

## Balance notes

The bot's balance table, from `simtest` with 8 seeds:

| Bot skill | Wins | Mean day of victory |
|---|---|---|
| 1.0 (careful) | 8/8 | 11.6 |
| 0.6 | 8/8 | 12.6 |
| 0.3 (careless) | 4/8 | 15.3 |

The first build was too easy and too quick. Four changes slowed it down:

- slower devotion levels (`LEVELS`);
- dearer recruits (`RECRUIT_COST`);
- tougher guardians;
- a Chaos Lord with 1,000 / 900 / 800 HP across his phases.

A careless player now loses about half the time.

## Open questions / next steps

- More creatures and quests for replays; a second ending.
- Seasons or weather on the map.

## Changelog

### v1.0.0 (2026-12-21)

- First release.
