// PAGEFORGE — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.1';
export const SAVE_KEY = 'pageforge.v1';

export const TICK = 0.5;                  // seconds of game time per machine tick at 1× speed
export const MAX_FRAME = 0.1;             // a long frame never runs more than this much game time
export const MAX_TICKS_PER_FRAME = 12;

export const BREW = 2;                    // ticks a crucible works once it holds both ingredients
export const CONDENSE = 2;                // ticks a condenser works once it holds two of a kind
export const JAM_TICKS = 6;               // ticks of nothing happening before a run is called jammed
export const MAX_TICKS = 400;             // a run that is still going after this long timed out

/** Ink each part costs. A tidy solution uses little ink; a swift one finishes in few ticks. */
export const COST = { belt: 1, crucible: 4, fork: 3, sieve: 3, bridge: 2, prism: 4, condenser: 4 };
