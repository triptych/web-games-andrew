// BUTTERBOG — constants shared by the sim, the view and the tests.
export const VERSION = '1.0.0';
export const SAVE_KEY = 'butterbog.v1';
export const STEP = 1 / 60;               // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time
export const WORLD = { w: 1600, h: 1200 }; // every scene is painted on this 4:3 field
export const PER_SEASON = 8;              // raids in a season; the last one is a boss
export const CAMPAIGN = 32;               // raids until the ending; Year Two goes on for ever
