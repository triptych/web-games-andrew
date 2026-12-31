// Strikebreak: tuning and constants, shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'strikebreak.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const PHYS_EVERY = 2;              // the rigid bodies step at 60 Hz: every second sim step
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// World: x across the lane, y up, the ball rolls towards -z.
export const LANE = { half: 6, start: 3, wall: -22, back: -29 };
export const CELL = { w: 1.38, h: 0.98, d: 0.95 };   // one brick's place in a wall
export const BRICK = { w: 1.33, h: 0.98, d: 0.9 };
export const COLS = 8;

export const SHOTS = 5;                   // balls per wall
export const AIM = 5.2;                   // how far from the middle you can aim
export const CHARGE = { period: 0.9, lo: 0.2, pure: 0.88 };   // the power meter swings lo..1; at or above `pure` is a pure throw

export const BALLS = {
    classic: { name: 'House ball', short: 'House', radius: 0.55, mass: 4, speed: 1, damage: 1, loss: 0.15, shove: 1 },
    heavy: { name: 'Crusher', short: 'Crusher', radius: 0.69, mass: 10, speed: 0.87, damage: 2, loss: 0.06, shove: 1.5 },
    blast: { name: 'Blast', short: 'Blast', radius: 0.56, mass: 4.4, speed: 0.97, damage: 1, loss: 0.15, shove: 1 },
    split: { name: 'Splitter', short: 'Splitter', radius: 0.53, mass: 3.4, speed: 1, damage: 1, loss: 0.14, shove: 0.9 },
};
export const BALL_IDS = Object.keys(BALLS);

export const POINTS = { a: 100, b: 100, s: 250, t: 200, p: 300, '=': 200 };
export const MAX_COMBO = 5;
export const BONUS = { ball: 1000, strike: 3000, spare: 1500 };
export const BLAST = { ball: 2.6, tnt: 2.5 };
