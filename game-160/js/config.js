// Hazelmoor — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.2';
export const SAVE_KEY = 'hazelmoor.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// ---------------------------------------------------------------- world
export const WORLD = { size: 384, cell: 2 };          // the overworld is size × size units, cell-sized grid
export const CAVE = { w: 56, h: 56, cell: 2 };         // each cave is a w × h grid of cells
export const SEA_LEVEL = 0;

// ---------------------------------------------------------------- the apprentice
export const PLAYER = {
    radius: 0.45,
    walk: 5.2,            // units / s
    jog: 8.4,             // holding run
    pathBonus: 1.08,      // a little quicker on the paths
    featherstep: 1.33,
    wayfareBonus: 0.02,   // per Wayfaring level above 1
};
export const REACH = { node: 2.3, npc: 3.2, station: 2.8, door: 3.2 };

// ---------------------------------------------------------------- time
export const TIME = {
    minPerSec: 1.4,       // game minutes per real second: a day out is about 13 minutes
    dayStart: 6 * 60,
    lateStart: 8 * 60,    // the morning after you doze off outdoors
    bedAfter: 17 * 60,    // you may go to bed from here
    sleepy: 24 * 60,      // the clock turns red
    doze: 26 * 60,        // 02:00: Puck walks you home
};

// ---------------------------------------------------------------- the satchel
export const BAG = { slots: 12, upgrades: [{ slots: 16, price: 150 }, { slots: 20, price: 400 }, { slots: 24, price: 900 }], stack: 99 };

// ---------------------------------------------------------------- growth
export const XP = {
    pick: { c: 2, u: 5, r: 12, l: 0 },
    craftTier: [4, 10, 18, 30, 60, 100],   // by tier: refined, tier 1..5
    discover: 30,
    quest: 25,
    scene: 20,
    trial: 80,
};
/** Total XP needed to reach apprentice level L. */
export const levelXp = (L) => (L <= 1 ? 0 : Math.round(60 * (L - 1) * (L + 2)));
export const MAX_LEVEL = 20;
/** Skill XP to reach skill level L (1–10). */
export const skillXp = (L) => (L <= 1 ? 0 : Math.round(25 * (L - 1) ** 1.7 + 15 * (L - 1)));
export const SKILLS = ['forage', 'alchemy', 'wayfare', 'charm'];
export const SKILL_NAMES = { forage: 'Foraging', alchemy: 'Alchemy', wayfare: 'Wayfaring', charm: 'Charm' };

// ---------------------------------------------------------------- friendship
export const FRIENDSHIP = { talk: 10, love: 45, like: 25, neutral: 8, dislike: -15, perStar: 5, quest: 25, trade: 5, romanceCap: 8 };

// ---------------------------------------------------------------- nodes
export const NODE = {
    regrow: { c: 1, u: 2, r: 3, l: 99 },       // days until a picked node can come back
    showChance: { c: 1, u: 0.75, r: 0.4, l: 0 },// chance a resting node shows on a given day
    seekerRare: 0.85,                          // rare nodes' chance under Seeker's Eye
};

// ---------------------------------------------------------------- the board
export const BOARD = { perDay: 3 };
