// Chrome Dragon Dice — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'chrome-dragon-dice.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// The tray, in world units (a d6 is about one unit across). x runs left-right, z front-back, y up.
export const TRAY = { w: 12, d: 8, ceil: 9 };

export const PHYS = {
    substeps: 3,            // physics substeps per sim step
    gravity: 40,
    restitution: 0.32,      // die on felt and walls
    dieRestitution: 0.28,   // die on die
    bounceMin: 1.2,         // below this closing speed a contact does not bounce (no resting jitter)
    friction: 0.5,
    linDamp: 0.12,
    angDamp: 0.35,
    contactAngDamp: 2.6,    // rolling resistance while touching the felt
    contactLinDamp: 1.2,
    sleepV: 0.14,
    sleepW: 0.3,
    sleepT: 0.22,
    settleDot: 0.965,       // the top face must be this close to straight up to count
    rollTimeout: 9,         // a roll never lasts longer than this (sim seconds): stragglers are read as they lie
    clackGap: 0.06,
};

export const THROW = { speed: 11, up: 4, spin: 22, height: 3.4 };

export const ROLL = {
    autoDelay: 3.2,         // auto-thrower's wait at level 1 (s); each level × AUTO_STEP
    autoStep: 0.82,
    autoMin: 0.25,
    manualCooldown: 0.25,   // after a roll is scored, a tap can throw again this soon
};

export const DRAGON = { first: 45, every: [70, 150], awake: 12, fire: 30, fireMult: 3 };
export const OFFLINE = { cap: 8 * 3600, rate: 0.5, min: 60 };
export const BASE_CAPACITY = 4;
