// Twilight Midway: constants shared by the sim, the view and the tests.

export const VERSION = '1.6.0';
export const SAVE_KEY = 'twilight-midway.v1';

export const STEP = 1 / 60;               // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const LANE = { w: 1100, front: 330, back: 170, spawn: 1120, gap: 85 };       // battle lane, world units
export const NIGHT = { secs: 40, slot: 340, max: 60, early: 8 };         // carnival opening time, booth spacing, guests at once, guests at the gate when it opens
// A tap is worth `bonus`; a bar held until it is full twice over is a double Encore. Encores within `link` seconds of each other build a combo.
export const ENCORE = { bonus: 1.2, double: 2.1, max: 200, link: 2.5, combo: [1, 1.35, 1.8, 2.5], auto: .4, pace: .58, power: 1.6 };      // pace: how fast bars fill; power: what a skill is worth for that
// Until he is broken a boss's guard is up, and skills only do `guard` of their damage. Bosses have a break bar. Encores fill it, four times as fast while he winds up his big move.
export const BREAK = { full: 60, hit: .2, auto: 4, encore: 9, double: 18, window: 4, stun: 5, hurt: 2, guard: .45, tell: 2.2 };
export const MAX_STAR = 3, MAX_BOOTH = 5, GRAND = 3;                      // from GRAND on a booth wears its gilded look
export const DUPES = [0, 2, 6];                                           // copies needed in all for one, two and three stars
export const COST = { gold: 120, star: 10, reroll: 6 };                   // a gold draft costs this much more each time in one night
export const STAGES = 20;
