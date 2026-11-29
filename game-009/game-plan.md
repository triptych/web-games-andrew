# Chronicles of the Ember Crown

**Genre:** Turn-Based RPG (Early Final Fantasy style)
**Engine:** Plain HTML/CSS and ES modules; no game framework
**Target:** Responsive desktop and mobile layouts
**Status:** v2.1.0 — responsive interface and polished combat

---

## Concept

A classic turn-based RPG in the vein of early Final Fantasy titles. Lead a party of four heroes — Warrior, Mage, Healer, and Rogue — through a darkening land, battling monsters in encounter-based combat. Collect gold, purchase items, gain XP, and level up your party across a series of escalating battles culminating in two boss encounters: the Dragon and the Lich King.

The game emphasises strategic party management: each class has unique abilities, MP constraints force decision-making between spells and basic attacks, and status effects create tension. A branching journey map connects battles, rest stops, shops, and the boss path, keeping the focus on combat depth and satisfying progression.

---

## Core Mechanics

### 1. Turn-Based Combat (ATB-Lite)
Battle order is determined by SPD stat at the start of each encounter. Combatants take turns in order; each turn the active member chooses an action from a menu. After all combatants have acted, the round repeats.

### 2. Action Menu
On a party member's turn:
- **Attack** — basic physical strike
- **Magic / Skills** — class-specific abilities (costs MP)
- **Item** — use a consumable from shared inventory
- **Defend** — skip action, halve incoming damage this round
- **Run** — attempt to flee (50% success chance; fails against bosses)

### 3. Damage Formula
```
Physical DMG = max(1, ATK × power - DEF × 0.5) × (0.85 + random × 0.3)
Magical  DMG = max(1, MAG × power - MAG_RES × 0.3) × (0.85 + random × 0.3)
Heal     HP  = max(1, MAG × power) × (0.9 + random × 0.2)
```
Elemental weaknesses (fire vs ice, etc.) multiply damage by 1.5×.

### 4. Status Effects
| Status  | Effect | Applied By |
|---------|--------|-----------|
| Poison  | Lose 5% maxHP per turn | Dark Elf, Lich King |
| ATK Up  | +50% ATK for N turns | War Cry |
| DEF Up  | +40% DEF for N turns | Protect |
| ACC Down| 30% miss chance | Smoke Screen |

### 5. XP & Levelling
XP is split equally among surviving party members. Level-up fully restores HP/MP and randomly improves stats based on class growth rates. Each class has a unique growth profile (e.g., Warriors gain HP fast; Mages gain MAG fast).

### 6. Economy & Shop
Between battles, a travelling merchant appears (every 2–3 encounters). Spend gold on Potions, Hi-Potions, Ethers, Revives, and Antidotes. Gold is earned from every victory. Strategic inventory management — too few Revives is a real risk in later battles.

---

## Game Loop

```
Title Screen
    ↓
Start or continue journey
    ↓
Choose a connected map node
    ├─ Battle → victory and rewards → journey map
    ├─ Rest → recover HP → journey map
    └─ Shop → buy supplies → journey map
    ↓
Dragon and Lich King boss battles
    ↓
Win screen (the Ember Crown is restored)
```

If the party is wiped and lives reach 0 → Game Over with final score.

---

## Player Controls

| Action          | Input                                  |
|-----------------|----------------------------------------|
| Navigate menus  | Tab or Arrow Keys                      |
| Confirm         | Tap/click, Space, or Enter             |
| Back / Cancel   | Escape during target selection         |
| Pause           | Pause button or P                      |
| Auto battle     | Auto battle toggle                     |
| Return to title | Save & title button from the game UI   |

---

## Progression / Difficulty

| Encounter | Enemy(ies)               | Region            | Difficulty |
|-----------|--------------------------|-------------------|-----------|
| 1         | Goblin                   | Forest Path       | Easy      |
| 2         | Goblin × 2               | Forest Path       | Easy      |
| 3         | Skeleton                 | Old Ruins         | Easy      |
| 4         | Skeleton + Goblin        | Old Ruins         | Medium    |
| 5         | Orc                      | Mountain Pass     | Medium    |
| 6         | Orc + Skeleton           | Mountain Pass     | Medium    |
| 7         | Dark Elf                 | Shadow Vale       | Hard      |
| 8         | Dark Elf + Goblin × 2    | Shadow Vale       | Hard      |
| 9         | Stone Golem              | Ancient Fortress  | Hard      |
| 10        | Orc + Dark Elf           | Ancient Fortress  | Hard      |
| 11        | **Dragon** (Boss)        | Dragon's Peak     | Boss      |
| 12        | **Lich King** (Boss)     | Throne of Ash     | Boss      |

Difficulty increases through: higher enemy HP/ATK/DEF, multi-enemy encounters, and enemies gaining new abilities at boss tier.

---

## UI / HUD

```
┌─────────────────────────────────────────────────────┐
│ SCORE  0              [Top bar]         GOLD  120   │
├───────────────────────┬─────────────────────────────┤
│                       │                             │
│   Enemy sprites       │  Background art / region    │
│   (right side)        │  (center/left)              │
│                       │                             │
├───────────────────────┴─────────────────────────────┤
│ [Command Panel]       │ [Status Panel]              │
│ > Attack              │ Warrior Lv1  HP ████░  80%  │
│   Magic               │ Mage    Lv1  HP ████░  80%  │
│   Item                │ Healer  Lv1  HP ████░  80%  │
│   Defend   Run        │ Rogue   Lv1  HP ████░  80%  │
│                       │                             │
│ [Message log]         │                             │
└───────────────────────┴─────────────────────────────┘
```

- **Action panel**: current actor's actions and target selection, with keyboard and touch support
- **Party panel**: all party members with HP/MP bars and status text; stacks below battle on phones
- **Battle message log**: one-line text descriptions of actions ("Warrior attacks! 28 damage.")
- **Battle field**: existing enemy artwork, HP bars, hit flashes, and floating damage/healing values
- **Pause / help overlays**: resume, save-and-title, and control instructions

---

## Sound Design

| Sound           | Trigger                        | Style                       |
|-----------------|--------------------------------|-----------------------------|
| Menu navigate   | Cursor moves in menu           | Short sine blip 440 Hz      |
| Menu confirm    | Action selected                | Two-note sine chord          |
| Physical hit    | Attack lands                   | Noise burst + sweep down     |
| Magic cast      | Spell begins                   | Rising sine arpegio          |
| Fire spell      | Fireball                       | Sawtooth sweep + noise       |
| Ice spell       | Blizzard                       | Triangle oscillator + noise  |
| Heal            | Cure / Cure All                | Major chord arpeggio         |
| Enemy attack    | Enemy strikes                  | Low sawtooth sweep           |
| Damage taken    | HP reduced                     | Noise burst                  |
| Party member KO | HP reaches 0                   | Long descending sweep        |
| Enemy death     | Enemy HP reaches 0             | Sawtooth sweep down          |
| Victory fanfare | Battle won                     | 7-note ascending melody      |
| Level up        | Party member gains level       | 5-note ascending arpeggio    |
| Item use        | Consumable used                | Mid sine blip                |
| Game over       | All lives lost                 | Long sad sweep + noise       |

---

## Phases

### Phase 1 — Foundation ✅ COMPLETE (2026-02-22)
- [x] Scaffold: index.html, config, events, state, sounds, ui, main
- [x] Party definitions: Warrior, Mage, Healer, Rogue (stats, abilities, level-up growth)
- [x] Ability definitions: 11 abilities across 4 classes
- [x] Enemy definitions: 7 enemies including 2 bosses
- [x] Encounter list: 12 battles with region metadata
- [x] Shop item definitions and economy constants
- [x] Sound stubs: 20+ procedural sounds
- [x] Status panel UI with HP/MP bars
- [x] Framework-free implementation reviewed for obsolete engine assumptions
- [x] Fix: border entity used `opacity(0)` which hides outline; changed to opaque panel fill
- [x] Launcher entry added to gamedata.js

### Phase 2 — Battle System Core ✅ COMPLETE (2026-02-22)
- [x] `battle.js` — turn management, action resolution, damage formula
- [x] `battleRenderer.js` — draw party sprites, enemy sprites, HP bars
- [x] `commandMenu.js` — keyboard-navigable action menu
- [x] Basic `Attack` action fully playable
- [x] Enemy AI: attack pattern (basic, random target)
- [x] Victory detection (all enemies dead) → award XP + gold
- [x] Defeat detection (all party KO) → lose life → restart or game over

### Phase 3 — Abilities & Status Effects ✅ COMPLETE (2026-02-22)
- [x] All 11 party abilities implemented (physical, magical, heal, status)
- [x] Status effects: Poison (tick 5% maxHP/turn), ATK Up (+50%), DEF Up (+40%), ACC Down (30% miss)
- [x] Buff modifiers applied in damage formula (atkUp boosts attacker, defUp boosts defender)
- [x] `steal` ability: deals damage + takes 30% of enemy gold
- [x] Enemy unique abilities: Dark Elf poisons randomly, Dragon fire breath (all-party magic), Lich King Death Curse (poison+magic all), Stone Golem targets highest-ATK member
- [x] `Item` action — inventory sub-menu, target selection, full item effects (healHp, healMp, revive, cureStatus)
- [x] `Defend` action — half incoming damage for one round (already in Phase 2; confirmed working)
- [x] `Run` action — 50% flee chance, blocked vs bosses (already in Phase 2; confirmed working)
- [x] Buff/status icons in status panel (PSN, KO, ATK+, DEF+, ACC-)

### Phase 4 — Progression & Economy ✅ COMPLETE (2026-02-22)
- [x] XP distribution and level-up animation (sequential card overlays, auto-dismiss after 4s)
- [x] Stat growth on level-up (random within growth table, already in state.js Phase 1)
- [x] Shop overlay between encounters (after encounters 2, 5, 8, 10 — pre-boss Dragon)
- [x] Inventory management in shop (keyboard-navigable buy menu, affordability check)

### Phase 5 — Polish & Feel
- [x] Preserve and display the existing party and enemy illustration assets.
- [x] Add mobile-first responsive layout, safe-area spacing, larger touch targets, and reduced-motion support.
- [x] Add damage/healing numbers, hit flashes, party/enemy HP bars, pause/help overlays, and automatic saves on actions.
- [x] Add optional auto battle with basic attacks, class abilities, and healing decisions.
- [ ] Add region-specific backgrounds and boss intro cards.
- [ ] Add sound trigger integration for all actions.

### Phase 6 — End Game & Ship
- [ ] Win screen after Lich King defeat
- [ ] Final score calculation (enemies defeated × level + gold remaining)
- [ ] High-score display
- [ ] Register in launcher (gamedata.js)
- [ ] Final balance pass across all 12 encounters

---

## Event Catalog

| Event               | Payload                      | Emitted by    | Consumed by        |
|---------------------|------------------------------|---------------|-------------------|
| `scoreChanged`      | newScore                     | state         | ui                |
| `goldChanged`       | newGold                      | state         | ui                |
| `livesChanged`      | newLives                     | state         | ui                |
| `gameOver`          | —                            | state         | ui, main          |
| `gameWon`           | —                            | battle        | ui, main          |
| `battleStart`       | enemies[]                    | overworld     | battle, renderer  |
| `battleEnd`         | result ('victory'\|'flee'\|'defeat') | battle | overworld, ui  |
| `turnStart`         | actor                        | battle        | commandMenu       |
| `actionChosen`      | actor, action                | commandMenu   | battle            |
| `animateAction`     | data                         | battle        | renderer          |
| `combatantDied`     | combatant                    | battle        | renderer, ui      |
| `partyMemberDied`   | member                       | battle        | ui                |
| `levelUp`           | member, newLevel, gains      | state         | ui                |
| `statusApplied`     | target, status               | battle        | renderer, ui      |
| `showMessage`       | text, color                  | battle        | ui                |

---

## Module Overview

| File                | Responsibility                              |
|---------------------|---------------------------------------------|
| `js/app.js`         | Semantic interface, saves, input, battle UI |
| `js/config.js`      | Party, enemies, abilities, encounters, shop |
| `js/sim/game.js`    | Combat actions, turns, progression, economy |
| `js/mapGen.js`      | Journey map generation                      |
| `js/sounds.js`      | Procedural Web Audio effects                |
| `style.css`         | Responsive layout and combat feedback       |

---

## Open Questions

- [ ] Should enemies have named special abilities shown in the log, or just flavor text?
- [ ] Should the party have fixed names or user-chosen names?
- [ ] Should levelling up mid-battle heal the party, or only apply stat gains?
- [ ] Boss phase 2: does the Dragon/Lich King change behavior at 50% HP?

---

## Changelog

### v2.1.0 — Responsive UI and combat polish (2026-11-29)
- Added responsive mobile layout, safe-area spacing, touch-friendly controls, pause/help overlays, and reduced-motion support.
- Restored the basic Attack target flow and added optional auto battle with healing and class ability choices.
- Added hit/heal flashes, floating combat numbers, enemy health bars, and preserved existing character art and Liora's avatar.

### v2.0.0 — Framework-free rewrite (2026-11-29)
- Replaced the canvas-based interface with semantic HTML/CSS and a plain JavaScript RPG engine.
- Reworked battle flow around the journey map, selectable actions, and responsive party and scene panels.
- New journeys use a v2 save slot; existing v1 saves can be imported.
- Launcher listing is version 2.0.0.

### v0.5.0 — New Game+ (2026-02-23)
- state.js: added `ngPlusMultiplier` field (default 1.0); increases ×1.35 per NG+ cycle
- state.js: new `newGamePlus()` method — resets map/inventory/gold/lives, carries over party levels/stats, bumps multiplier
- battle.js: new `_scaledEnemy(type)` helper — applies `ngPlusMultiplier` to enemy hp/atk/def/mag at encounter start
- battle.js: both `startNextEncounter` and `_runBossSequence` use `_scaledEnemy` instead of raw spread
- main.js: win screen shows NG+ difficulty preview percentage and two options: N for New Game+, R for fresh restart
- main.js: `_gameWon` flag prevents the scene-level R handler firing while the win screen is active

### v0.4.0 — Journey Map (2026-02-23)
- mapGen.js: new module — pure map graph generator
- mapGen.js: generates 7-column branching network (Village → 5 mid cols → Boss) each run
- mapGen.js: node types per column: start, battle×3, battle×2+rest, battle×2+shop, battle×3, battle, boss
- mapGen.js: edges respect row order to avoid crossings; every destination node guaranteed at least one incoming edge
- mapGen.js: battle nodes assigned shuffled encounter indices from the non-boss pool
- mapPanel.js: new module — full-screen overlay rendering and keyboard interaction
- mapPanel.js: draws all nodes (diamond=village, circle=battle, h=rest, $=shop, *=boss) with z-ordered lines
- mapPanel.js: active path edges gold, visited edges dim purple, future edges near-invisible
- mapPanel.js: pulsing glow on choosable next nodes; selection ring + "< choose" label on cursor
- mapPanel.js: Up/Down to navigate choices, Space/Enter to confirm; no ESC (must choose)
- mapPanel.js: updates state.currentNodeId and marks visited/available on confirm
- state.js: added mapGraph and currentNodeId fields; generated fresh on reset(), serialised in save/load
- battle.js: startNextEncounter() now map-driven — reads encounterIdx from current node
- battle.js: start/rest/shop nodes (encounterIdx null) re-show the map rather than triggering gameWon
- battle.js: _advanceEncounter() shows map after each victory; _applyNodeEffect handles rest heal and shop
- battle.js: rest nodes heal 30% max HP to all living party members
- battle.js: boss node runs Dragon (enc 10) then Lich King (enc 11) sequentially via _bossPhase counter
- battle.js: removed shouldShowShop dependency; shop nodes handled directly via _applyNodeEffect
- config.js: added MAP_CONFIG (NODES_PER_COL, NODE_TYPES_PER_COL)
- main.js: initMapPanel(k) called in game scene setup

### Phase 1 — Scaffold (2026-02-22)
- Initial scaffold: index.html, config, events, state, sounds, ui, main
- Full party system in state.js with XP/levelling
- 11 abilities defined in config.js
- 7 enemies + 12 encounters defined
- Shop items and economy constants defined
- 20+ procedural sound effects stubbed in sounds.js
- Status panel UI with HP/MP bars and color-coded health

### Phase 4 — Progression & Economy (2026-02-22)
- overworld.js: new module — shop trigger logic, keyboard-navigable buy overlay
- overworld.js: SHOP_AFTER set defines which encounter indices trigger a shop (1, 4, 7, 9)
- overworld.js: _openShop/_closeShop manage overlay entities tagged 'shopOverlay'; _leaveShop calls onClose callback
- overworld.js: _tryBuy checks gold, deducts cost, increments inventory, refreshes row display
- ui.js: showLevelUpCard queues sequential per-member level-up card overlays
- ui.js: cards show member name, level transition, stat gains; dismiss on Space/Enter or auto after 4s
- ui.js: levelUp event wired in _subscribeEvents
- battle.js: _advanceEncounter checks shouldShowShop(completedIndex); emits 'showShop' with onClose=startNextEncounter
- main.js: initOverworld(k) called in 'game' scene setup

### Phase 3 — Abilities & Status Effects (2026-02-22)
- battle.js: atkUp/defUp/accDown modifiers applied in _physDmg; _doesMiss helper (30% miss on accDown)
- battle.js: steal ability resolves damage + gold theft from enemy
- battle.js: heal abilities call playHeal sound
- battle.js: _doItem handles healHp, healMp, revive (rebuilds turn order), cureStatus
- battle.js: enemy AI upgraded — Dark Elf poisons randomly, Dragon fire breath all-party, Lich King Death Curse, Golem targets highest ATK
- battle.js: '_done' action type for inline enemy abilities that bypass _resolveAction
- battle.js: listens for 'battleEnd' flee event — advances to next encounter without XP/gold
- commandMenu.js: full Item sub-menu with inventory count display and target selection
- commandMenu.js: _pendingItemId tracks item targets through target phase; back-nav returns to item menu
- commandMenu.js: ability/item/target key handlers deferred one frame (k.wait(0,...)) to prevent same-keypress double-fire
- ui.js: buff label added to each status row (ATK+, DEF+, ACC-); PSN now purple; refreshStatus updates buff text

### Phase 2 — Battle System Core (2026-02-22)
- battle.js: SPD-sorted turn order, physical/magic/heal/status resolution, enemy AI, victory/defeat detection
- battle.js: Defend action (half incoming damage for one round), poison tick at end of each round
- battle.js: Per-kill gold award, total XP distributed on victory, encounter sequencing with _advanceEncounter
- battle.js: State machine (idle → player → enemy → resolving → victory/defeat) prevents concurrent turns
- battleRenderer.js: Initial party and enemy stand-ins used coloured shapes and letter initials
- battleRenderer.js: Enemy HP bars with live width/text update on damage; hit-flash and floating damage numbers
- battleRenderer.js: Region background panel per encounter; enemy sprites destroyed on death with brief delay
- commandMenu.js: Keyboard-nav main menu (Attack / Magic / Item / Defend / Run)
- commandMenu.js: Ability sub-menu with MP cost display and greyed-out unavailable abilities
- commandMenu.js: Target-selection phase for single-enemy and single-ally targeting; back-navigation at each level
- commandMenu.js: Run action with 50% flee chance; blocked against boss encounters
- main.js: Wires all three Phase 2 modules; auto-starts first encounter on scene load; game-won overlay
