// NEON MEGAPEDE '84 — constants shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'neon-megapede.v1';
export const SCORES_KEY = 'neon-megapede.scores.v1';

export const STEP = 1 / 120;              // one fixed simulation step
export const MAX_FRAME = 0.05;            // a frame longer than this is clipped, so a hidden tab can't jump the game

// The playfield: 20 columns × 24 rows, one cell = one world unit. y grows toward the player.
export const W = 20;
export const H = 24;
export const ENEMY_ROWS = 18;             // rows 0..17: the field of mushrooms the centipede walks down
export const BUFFER_TOP = 18;             // rows 18..19: the tower line
export const SLOT_Y = 19;                 // towers stand on this row; a centipede that walks over one wrecks it
export const PZ_TOP = 20;                 // rows 20..23: the player zone
export const SLOT_XS = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

export const MUSH_HP = 4;
export const SHOP = { bomb: { cost: 200, max: 9 }, shield: { cost: 300, max: 3 }, life: { cost: 1000, max: 9 } };

export const SHIP = {
    speed: 11,                            // cells per second
    cd: 0.17,                             // seconds between shots
    bulletSpeed: 24,
    range: 13,                            // a bullet dies after this many cells: the top of the field is the towers' job
    x0: 0.6, x1: W - 0.6, y0: PZ_TOP + 0.5, y1: H - 0.6,
    start: { x: W / 2, y: H - 1.4 },
    radius: 0.42,
};

export const START = { lives: 3, bombs: 2, gold: 130 };
export const EXTRA_LIFE = { first: 12000, every: 40000 };
export const COMBO = { hold: 2.4, per: 5, maxMult: 8 };

export const SCORE = { head: 100, body: 10, mushroom: 1, flea: 200, scorpion: 1000, boss: 5000, regen: 5, waveBase: 100, wavePer: 25 };
