// HOTSLICE HIGHWAY: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'hotslice-highway.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// The road runs along +dist (forward). x is lateral, left negative. Three lanes.
export const ROAD = { half: 3.6, laneW: 2.4, lanes: [-2.4, 0, 2.4] };
export const SIDE_X = 8.4;                // x of a house's doorstep (either side)

export const PLAYER = {
    lateral: 12,          // top sideways speed (u/s)
    steer: 16,            // how fast sideways speed follows the stick
    steerOil: 2.6,        // ... on an oil slick
    radius: 0.6,
    hearts: 3, maxHearts: 5,
    ammoStart: 6, ammoMax: 9,
    jump: 9.6, gravity: 30,
    rampJump: 15.5,
    invuln: 1.7,
    stumble: 0.9,
};

export const THROW = {
    cooldown: 0.28,
    bossCooldown: 0.4,
    minAhead: 2.5, maxAhead: 21,   // how far ahead a doorstep can be and still be hit
    flight: 0.42,
    sweetLo: 8, sweetHi: 13.5,     // throw from here for a PERFECT
    bossShotSpeed: 46,
};

export const COMBO = { heatEvery: 4, heatTime: 4.6, heatSpeed: 1.38, maxMult: 5 };

export const SPAWN_AHEAD = 120;
export const KEEP_BEHIND = 14;

export const BOSS = { ahead: 34, enterTime: 2.4, w: 2.1, torpSpeed: 15, warn: 0.85, speedMul: 0.78 };

export const SCORE = { deliver: 100, perfect: 100, coin: 25, smash: 60, hop: 20, near: 10, trick: 150, boss: 500, clear: 1000 };

// What each kind of road object is: half-width, half-length, height and whether it is low enough to ollie over.
export const KINDS = {
    cone: { w: 0.75, l: 0.8, h: 1.1, low: true },
    barrel: { w: 0.8, l: 0.8, h: 1.2, low: true },
    car: { w: 1.05, l: 2.3, h: 1.7, low: false },
    truck: { w: 1.25, l: 3.2, h: 2.6, low: false },
    torp: { w: 0.85, l: 1.5, h: 1.4, low: false },
    oil: { w: 1.4, l: 2.0, h: 0, low: true, flat: true },
    ramp: { w: 1.3, l: 2.2, h: 0, low: true, flat: true },
};
