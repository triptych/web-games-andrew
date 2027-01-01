# Petal & Purse

**Genre:** Cozy Idle / Shop Sim
**Engine:** Vanilla HTML/CSS/ES modules (Kaplay removed)
**Target Resolution:** Responsive (`min-height: 100dvh`, mobile + desktop)
**Status:** Complete — v2.0.0 (Kaplay removed, vanilla HTML/CSS/ES modules)

---

## Concept

A cozy flower shop sim where you buy seeds, grow flowers in pots, and sell blooms for gold. Reinvest your earnings into better seeds, nicer pots, richer soil, and garden decorations to grow more valuable flowers faster.

Low-stakes and relaxing — there are no fail states, no timers bearing down on you, and no enemies. Progress is purely through gentle economic loops: plant → wait → harvest → upgrade → repeat. The art direction leans into a soft, warm dark-plum palette (`#221c2a` background, `#e4dcf7` high-contrast text, `#f7c96e` gold focus rings) with emoji flowers and earthy pot textures. Perfect for unwinding.

---

## Core Mechanics

### 1. Seed Purchasing
Visit the Seed Shop (press `S` or click an empty pot) to browse **6 seed types**: Daisy, Tulip, Sunflower, Rose, Orchid, and Moonflower. Each seed has a buy cost, a sell value after growing, and a grow time. Seeds can also be stockpiled in the player's bag and planted later. Opening the Seed Shop via `S` safely defaults to the first empty pot slot (or the bag view if all pots are full).

### 2. Growing
Each of the five pot slots can hold one plant at a time. A progress bar fills over real time. Pots and soils each provide speed bonuses, so upgrading reduces wait times. Growth progresses smoothly from seedling → sprout → bud → bloom.

### 3. Harvesting
Once the progress bar is full, click/tap the pot to harvest. The flower is sold automatically and the gold lands in your wallet with a CSS-animated pop-up badge and screen-reader announcement. The slot resets and is ready for the next seed.

### 4. Pot & Soil Upgrades (5 Pots, 4 Soils)
Upgrades for each slot are opened via the explicit click/tap **Upgrade** button on every pot card (not right-click or 1.5s hover). Each slot can be independently upgraded through the full progression ladders:

- **5 Pots (`POT_ORDER`):** Clay Pot (starter) → Glazed Pot (20g, +20% speed, +2g) → Terracotta Pot (50g, +40% speed, +5g) → Painted Ceramic (120g, +65% speed, +10g) → Golden Urn (280g, +100% speed, +20g)
- **4 Soils (`SOIL_ORDER`):** Basic Soil (starter) → Rich Compost (15g, +25% speed, +3g) → Enchanted Soil (45g, +60% speed, +8g) → Mystic Loam (150g, +100% speed, +18g)

Reaching max pot and max soil unlocks the **Full Bloom** (`all_upgrades`) achievement.

### 5. Garden Decorations (8 Decorations)
Purchase passive decorations from the Decorations modal (`G` or action bar button). All **8 decorations** add gold to every harvest across all slots:

1. Garden Gnome (30g, +2g/harvest)
2. Stone Birdbath (60g, +3g/harvest)
3. Stone Fountain (80g, +5g/harvest)
4. Wind Chime (100g, +6g/harvest)
5. Magic Lantern (160g, +12g/harvest)
6. Crystal Ball (250g, +20g/harvest)
7. Flower Arch (350g, +28g/harvest)
8. Moonstone Pillar (500g, +40g/harvest)

### 6. Day Cycle & Seasons
Days advance automatically through 4 repeating seasons (Spring, Summer, Autumn, Winter), each modifying growth speed and bloom sell value.

### 7. Controls & Accessibility
- `S`: Open Seed Shop (safely defaults to first empty slot or bag)
- `G`: Toggle Decorations modal
- `A`: Toggle Achievements modal
- `P`: Toggle Pause modal (halts growth tick)
- `R`: Open Reset Save confirmation modal (`Cancel` / `Reset Save`)
- `Escape`: Close active modal
- All modals use `role="dialog" aria-modal="true"` with focus trapping (`Tab`/`Shift+Tab`) and focus return.
- All interactive controls meet `>=44×44px` minimum touch target sizing with `3px solid #f7c96e` `:focus-visible` outlines.
