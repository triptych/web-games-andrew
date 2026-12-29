// LUCKY TILT: numbers shared by the sim, the view and the tests.
export const VERSION = '1.0.0';
export const SAVE_KEY = 'lucky-tilt.v1';

export const STEP = 1 / 240;            // the ball's fixed step (s)
export const MAX_FRAME = 0.05;

export const BALLS = 3;                 // balls a game
export const CHARGE = { token: 1.7, full: 100, max: 200 };   // plunger: one ball at 100, two at 200
export const SCORE = { token: 500, long: 1500, made: 5000, bumper: 3000, spin: 1000, bank: 50000, saucer: 25000, letters: 75000, toy: 150000, mission: 250000, skill: 100000, ball: 1000, swap: 25000, egg: 30000, boo: 2000, ice: 1500 };
/** Combo size → the call, and what it is worth. */
export const COMBOS = [{ at: 4, name: 'NICE SHOT', say: 'nice', pts: 20000 }, { at: 7, name: 'SUPER COMBO', say: 'super', pts: 60000 }, { at: 11, name: 'JACKPOT', say: 'jackpot', pts: 150000 }, { at: 16, name: 'SUPER JACKPOT', say: 'superjackpot', pts: 400000 }, { at: 24, name: 'WIZARD', say: 'wizard', pts: 1000000 }];

/** The ball's world: x 0..W, y down, one unit a cell. The token rows are 0..H; the arch is above, the flippers below. */
export const BALL = { r: 0.25, g: 11, top: -2, max: 12.5, token: 0.41, save: 3.5, life: 18 };
export const FLIP = { len: 1.38, dx: 1.8, y: 1.35, rest: 0.42, up: -0.5, speed: 11, r: 0.14 };
export const TOY = { y: -0.95, r: 0.72 };
export const DRAIN = 2.75;              // this far under the last row, the ball is gone
