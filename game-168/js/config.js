// Broadside Bay — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.0';
export const SAVE_KEY = 'broadside-bay.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const COLS = 16;                   // the battle field, in tiles
export const ROWS = 9;

export const RUN = {
    gold: 150,                            // doubloons at the start of a voyage
    hoard: 30,                            // the treasure's health: foes that reach it take a bite
    berths: 6,                            // most crew you can keep
    acts: 3,
    steps: 5,                             // chart steps per act; the last is the boss
    start: ['sloop', 'gunner'],
};

export const BATTLE = {
    waves: 4,                             // elite and boss battles have 5
    between: 14,                          // seconds before the next wave sails in by itself
    earlyGold: 2,                         // doubloons for each second a wave is called early
    spacing: 0.9,                         // seconds between foes in a wave
    reviveAt: 0.5,                        // KO'd crew climb back aboard at this share of health...
    reviveAfter: 8,                       // ...this many seconds later (or when the next wave starts, if sooner)
};

// The difficulty curve. d is the chart step of the voyage, 0 (first battle) to 14 (the last boss).
export const DIFF = {
    // foe "cost" to spend on wave w (0-based). The first steps of a voyage are gentler, and grow less from wave to
    // wave, so the two starting sailors can clear the opening battle without losing any of the hoard.
    budget: (d, w) => (18 + 8 * d + 0.4 * d * d) * (d === 0 ? 0.45 : d === 1 ? 0.75 : 1) * (1 + Math.min(0.38, 0.2 + 0.1 * d) * w),
    spacingAt: (d) => 1 + Math.max(0, 3 - d) * 0.5,   // foes come further apart early on (x BATTLE.spacing)
    maxFoes: 40,                          // a wave never holds more (spacing tightens to fit)
    hpPerStep: 0.26,                      // every foe but a boss gets this much tougher a step
    dmgPerStep: 0.12,                     // and every foe's attacks hit this much harder a step
    bossHp: (d) => 1 + 0.008 * d * d,       // the act 3 boss is far tougher than the act 1 one
    goldMul: 0.5,                         // doubloons a kill, times the table's `gold`
    xpPerDmg: 0.35,                       // experience for each point of damage, measured against the foe's base health
};

export const LEVEL = {
    max: 10,
    dmg: 0.08,                            // per level above 1
    hp: 0.06,
    need: (lv) => 70 * lv + 20 * lv * lv, // experience from lv to lv + 1
    killXp: 4,
};

export const PRICES = {
    repair: 40,                           // +5 hoard at a port
    repairHp: 5,
    train: 60,                            // x the crew member's level
};
