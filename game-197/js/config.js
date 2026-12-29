// LUCKY TILT: numbers shared by the sim, the view and the tests.
export const VERSION = '1.1.0';
export const SAVE_KEY = 'lucky-tilt.v1';

export const STEP = 1 / 240;            // the ball's fixed step (s)
export const MAX_FRAME = 0.05;

export const BALLS = 3;                 // balls a game
export const CHARGE = { token: 1.7, full: 100, max: 200 };   // plunger: one ball at 100, two at 200
export const SCORE = { token: 500, long: 1500, made: 5000, bumper: 3000, spin: 1000, bank: 50000, saucer: 25000, letters: 75000, toy: 150000, mission: 250000, skill: 100000, ball: 1000, swap: 25000, egg: 30000, boo: 2000, ice: 1500 };
/** Hits in one ball run → the call. The big calls come from lit shots: the third is a jackpot, the sixth super, the ninth wizard. */
export const RUNS = [{ at: 12, name: 'NICE SHOT', say: 'nice', pts: 20000 }, { at: 26, name: 'SUPER COMBO', say: 'super', pts: 60000 }];
export const SHOTS = { value: 60000, dim: 15000, 3: ['JACKPOT', 'jackpot', 3], 6: ['SUPER JACKPOT', 'superjackpot', 4], 9: ['WIZARD', 'wizard', 5] };
/** Combo size → the call, and what it is worth. */
export const COMBOS = [{ at: 5, name: 'NICE SHOT', say: 'nice', pts: 20000 }, { at: 10, name: 'SUPER COMBO', say: 'super', pts: 60000 }, { at: 17, name: 'JACKPOT', say: 'jackpot', pts: 150000 }, { at: 26, name: 'SUPER JACKPOT', say: 'superjackpot', pts: 400000 }, { at: 40, name: 'WIZARD', say: 'wizard', pts: 1000000 }];

/** The ball's world: x 0..W, y down, one unit a cell. The token rows are 0..H; the arch is above, the flippers below. */
export const BALL = { r: 0.25, g: 9.5, top: -2, max: 16, token: 0.41, save: 7, tired: 18, life: 60, drag: 0.95 };
export const FLIP = { len: 1.38, dx: 1.8, y: 2.05, rest: 0.42, up: -0.5, speed: 13, r: 0.14 };
export const TOY = { x: 3.5, y: -0.95, r: 0.72 };
export const DRAIN = 3.45;              // this far under the last row, the ball is gone
