// Twilight Midway: constants shared by the sim, the view and the tests.

export const VERSION = '1.2.0';
export const SAVE_KEY = 'twilight-midway.v1';

export const STEP = 1 / 60;               // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const LANE = { w: 1100, front: 330, back: 170, spawn: 1120, gap: 85 };       // battle lane, world units
export const NIGHT = { secs: 40, slot: 340, max: 60, early: 8 };         // carnival opening time, booth spacing, guests at once, guests at the gate when it opens
export const ENCORE = { window: 1.6, bonus: 1.2 };                        // how long a full bar waits for a tap, and what the tap is worth
export const MAX_STAR = 3, MAX_BOOTH = 5, GRAND = 3;                      // from GRAND on a booth wears its gilded look
export const DUPES = [0, 2, 5];                                           // copies needed in all for one, two and three stars
export const COST = { gold: 120, star: 10, reroll: 6 };                   // a gold draft costs this much more each time in one night
export const STAGES = 20;
