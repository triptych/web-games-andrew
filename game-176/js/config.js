// DEAD AIR '89 — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.0';
export const SAVE_KEY = 'dead-air-89.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// The clock: a night runs 23:00 → 05:00. SEC_PER_MIN real (sim) seconds make one clock minute.
export const CLOCK = { start: 23 * 60, minutes: 360, secPerMin: 2, wait: 10 };

// The receiver. Frequencies in kHz.
export const BAND = { lo: 5800, hi: 7400 };
export const FILTERS = { wide: 4, mid: 2, narrow: 0.8 };      // gaussian half-width (kHz)
export const FILTER_ORDER = ['wide', 'mid', 'narrow'];
export const RADIO = {
    lockMin: 0.08,          // the strongest station locks at this signal
    noise: 0.06,            // the noise floor
    snowNoise: 0.1,         // the floor on snowy nights (3–5)
    nullFloor: 0.03,        // a loop antenna's null
    legibleLo: 0.3,         // clarity where no word is legible
    legibleHi: 0.8,         // clarity where every word is
    wordRate: 2.4,          // words a second
    crashEvery: 9,          // mean seconds between static crashes
    crashLen: 0.35,         // seconds
    crashNoise: 1.4,
};

export const TAPE = { max: 120, clean: 0.85, decode: 0.7, speeds: [1, 0.5] };
export const MAP = { size: 30, pinRadius: 3, minCross: 35, maxCross: 145 };   // km; the map is ±size
export const RULES = {
    chartClarity: 0.6,      // night 1: "tune a station on the chart"
    bearingClarity: 0.5,
    keyClarity: 0.4,
    catchRun: 8,            // legible words in a row to catch a strange signal
    ringFor: 60,            // seconds the phone rings before giving up
    ringAgain: 10,          // clock minutes before it rings again
};
