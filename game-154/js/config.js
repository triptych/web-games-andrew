// Trinket Trove: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.1';
export const SAVE_KEY = 'trinket-trove.v1';

// Base value of an item by its rarity (common .. legendary), before the colour multiplier.
export const RARITY_VALUE = [3, 8, 20, 55, 150];

// The six finishes every item comes in. weight: base draw weight; mult: value multiplier.
export const COLOR_MULT = [1, 1.6, 1.6, 1.6, 4, 12];

// Chest tiers: rarity weights for common .. legendary, and the price to reach the tier.
export const CHESTS = [
    { name: 'Rope-Tied Crate', cost: 0, rarity: [70, 22, 6.2, 1.6, 0.2] },
    { name: 'Iron-Bound Chest', cost: 150, rarity: [60, 26, 10, 3.4, 0.6] },
    { name: 'Silver Sapphire Chest', cost: 1200, rarity: [50, 28, 15, 5.6, 1.4] },
    { name: 'Golden Ruby Chest', cost: 8000, rarity: [40, 30, 19, 8, 3] },
    { name: 'Frostglass Chest', cost: 40000, rarity: [32, 30, 22, 11, 5] },
    { name: 'Starfall Chest', cost: 150000, rarity: [24, 28, 25, 15, 8] },
];

// Colour weights: Natural, Ruby, Jade, Sapphire, Gilded, Prismatic.
// Gilded and Prismatic grow with the chest tier and the Lucky Lock.
export function colorWeights(tier, luck, lucky = false) {
    const gild = 2.4 * (1 + 0.45 * tier + 0.35 * luck) * (lucky ? 4 : 1);
    const prism = 0.3 * (1 + 0.7 * tier + 0.55 * luck) * (lucky ? 6 : 1);
    return [62, 10, 10, 10, gild, prism];
}

// Upgrades bought at the Workshop. cost(level) is the price of the next level.
export const UPGRADES = {
    luck:   { name: 'Lucky Lock', max: 5, base: 150, grow: 2.8, about: 'More Gilded and Prismatic finds.' },
    seeker: { name: "Seeker's Lens", max: 5, base: 200, grow: 2.8, about: 'A chance to redraw any duplicate.' },
    satchel:{ name: 'Bigger Satchel', max: 5, base: 80, grow: 2.2, about: 'Room for 6 more duplicates.' },
    appraiser:{ name: "Appraiser's Eye", max: 5, base: 100, grow: 2.4, about: 'Everything sells for 10% more.' },
};
export const upgradeCost = (id, level) => Math.round(UPGRADES[id].base * UPGRADES[id].grow ** level / 10) * 10;

export const SEEKER_PER_LEVEL = 0.1;      // chance per level to redraw a duplicate once
export const APPRAISER_PER_LEVEL = 0.1;   // sell bonus per level
export const HOARD = { base: 10, perLevel: 6 };

export const LUCKY = { every: 25, minRarity: 2 };   // the 25th open after the last lucky one is lucky
export const FOCUS = { weight: 4, fromTier: 1 };    // focus a kind from the Iron chest on
// Trade-ups: duplicates of one kind for a new find of that kind. The price climbs as the kind fills up,
// so the last rare finishes still come mostly from the chest.
export const TRADEUP = { base: 4, climb: 14 };
export const tradeupCost = (fracFound) => TRADEUP.base + Math.floor(TRADEUP.climb * fracFound * fracFound);
export const NEW_FIND_BONUS = 1;                    // a new find pays this times its value when kept

export const STORE = {
    slots: 6,
    every: 50,          // opens between restocks
    seek: 3,            // draws the store tries to find something you lack
    markup: 3,          // a stock item costs this times its sell value
    wanted: 3,          // wanted bases per restock
    wantedMult: 3,      // a wanted item sells for this times its value
    rerollBase: 30,     // a restock costs this times (tier + 1)
};

// Reward for completing a group: multiplier on the sum of its members' base values.
export const GROUP_MULT = { spec: 0.8, pal: 0.6, kind: 2.5, size: 2, use: 2, from: 2.5 };

// Curator ranks by groups completed.
export const RANKS = [
    [0, 'Trinket Novice'], [3, 'Pocket Gatherer'], [12, 'Shelf Collector'], [30, 'Cabinet Keeper'],
    [70, 'Archivist'], [140, 'Curator'], [260, 'Grand Curator'], [448, 'Keeper of the Trove'],
];
