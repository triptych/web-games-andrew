// WYRM ROM — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'wyrm-rom.v1';
export const PAINT_KEY = 'wyrm-rom.v1.paint';

export const STEP = 1 / 20;               // desktop clock tick (s); the dungeon is turn-based
export const MAX_FRAME = 0.25;            // a long frame never runs more than this much game time

// ------------------------------------------------------------------ the user (you)
export const USER = {
    hp: [30, 42, 56, 72],                 // by RAM level
    mp: [10, 14, 19, 25],                 // by CPU level
    atk: [4, 6, 8, 11],                   // by CPU level, plus 0..2
    mpRegenTurns: 6,                      // +1 MP every N turns in a dungeon
};

// ------------------------------------------------------------------ dragons
export const DRAGON = {
    maxLevel: 15,
    xpNext: (lv) => Math.round(18 * Math.pow(lv, 1.55)),
    hp: (lv) => 14 + lv * 5,
    bite: (lv) => 1 + Math.ceil(lv * 0.9),
    breath: (lv) => 6 + lv * 2,
    breathCost: 30, voidCost: 45,
    stages: [1, 3, 6, 10],                // hatchling, wyrmling, drake, wyrm start at these levels
    // needs, 0..100
    hungerPerSec: 1 / 75, moodPerSec: 1 / 60, energyPerSec: 1 / 5,    // desktop, real time
    hungerPerTurn: 1 / 7, energyPerTurn: 1,                             // dungeon
    feed: { hunger: 26, mood: 6, energy: 22, xp: 6 },
    fileSnack: 14,                        // hunger from eating a junk file
    pet: { mood: 9, cooldown: 12 },
    starveFileEvery: 40,                  // s at hunger 0 between eaten files
    sneezeEvery: [70, 160],               // s between sneezes on the desktop
    hybridRatio: 0.6, hybridMin: 5,
    breedLevel: 5, breedCost: 200,
};

// ------------------------------------------------------------------ away from the computer
export const AWAY = {
    cap: 3 * 86400,
    hungerPerSec: 1 / 1100, moodPerSec: 1 / 1500,
    drawingAfter: 4 * 3600,
    fileEvery: 3 * 3600,
};

// ------------------------------------------------------------------ dungeons
export const DUNGEON = {
    size: (region, floor) => 13 + region * 2 + floor * 2,   // odd sizes
    viewDepth: 4,
    sight: 6,                             // enemies notice you within this many steps
    crashKeep: 0.5,                       // bytes kept from a run when you crash
    sneezeChance: 0.02,
};

export const INCUBATE = { perFloor: 34, perSec: 1 / 20, awayPerSec: 1 / 300 };
export const MAX_FILES = 10;
export const MAX_DRAWINGS = 12;
