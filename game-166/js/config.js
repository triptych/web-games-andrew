// Lanterns of the Deepwood — tuning and constants. Shared by the sim, the view and the tests.
// World units are tiles (the view draws a tile as 16 px). Times are seconds.

export const VERSION = '1.3.0';
export const SAVE_KEY = 'lanterns-deepwood.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time
export const TILE_PX = 16;

export const MAP = { cols: 4, rows: 3, cellW: 17, cellH: 13 };   // room grid → a 68 × 39 tile map

export const PLAYER = {
    radius: 0.34,
    speed: 5.4,               // tiles / s
    hp: 70,
    mana: 40,
    manaRegen: 5,             // per second
    hurtIframes: 0.7,
    baseLight: 4.6,           // lantern radius in tiles
    belt: 3,                  // potions carried into a run
    bag: 12,                  // items carried
    pickup: 1.7,              // magnet radius for coins and materials
};

// The sword/staff combo: two quick slashes, then a staff spin that bursts with the chosen element.
export const COMBO = {
    window: 0.5,              // time after a swing ends in which the next press continues the combo
    hits: [
        { mul: 1.0, reach: 1.25, arc: 1.9, dur: 0.20, lock: 0.14, knock: 3.5 },
        { mul: 1.15, reach: 1.3, arc: 1.9, dur: 0.20, lock: 0.14, knock: 3.5 },
        { mul: 1.9, reach: 1.55, arc: 3.4, dur: 0.30, lock: 0.24, knock: 7.5 },
    ],
    rest: 0.28,               // recovery after the third hit
    assist: 1.0,              // radians: swings snap to an enemy this far off the facing
};

export const DASH = {
    speed: 17, time: 0.15, iframes: 0.24, cooldown: 0.55,
    leapMin: 0.22,            // held longer than this → a charged leap
    chargeMax: 0.75,
    leapMinDist: 2.6, leapMaxDist: 5.2, leapTime: 0.5,
    landRadius: 1.7, landMul: 1.3,
};

export const SPELLS = {
    fire:  { cost: 8,  speed: 11, mul: 1.35, radius: 0.28, life: 1.1, burn: 3, color: '#ff8a3a' },
    frost: { cost: 9,  speed: 13, mul: 1.0,  radius: 0.24, life: 1.0, slow: 2.2, pierce: 2, color: '#8fe3ff' },
    spark: { cost: 11, speed: 16, mul: 0.95, radius: 0.22, life: 0.8, chain: 3, color: '#fff27a' },
    cooldown: 0.32,
};

export const HITSTOP = { light: 0.035, heavy: 0.075, kill: 0.05, boss: 0.12 };

export const CRIT = { base: 0.05, mul: 1.75 };

// Depth scaling: enemy hp and damage multipliers per depth (index 1..). Past the last, they keep climbing.
export function depthMul(d) {
    const hp = [1, 1, 2.0, 3.1][d] ?? 3.1 + 0.7 * (d - 3);
    const dmg = [1, 1, 1.5, 2.05][d] ?? 2.05 + 0.35 * (d - 3);
    return { hp, dmg };
}

export const XP = {
    toNext: (lvl) => Math.round(24 + 18 * (lvl - 1) + 2.2 * (lvl - 1) ** 2),
    hpPerLevel: 5,
    dmgPerLevel: 0.03,        // +3% damage per level past 1
};

export const DEATH_KEEP = 0.5; // share of the run's carried gold and materials kept when you fall
