// Little Caldera — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'little-caldera.v1';
export const META_KEY = 'little-caldera.meta.v1';

// The sim is tick based (one tick = one game second at 1x). step() only accumulates time,
// so a coarse fixed step is plenty: commands are applied the instant the player makes them.
export const STEP = 1 / 10;
export const MAX_FRAME = 0.25;
export const TICK = 1;                // game seconds per tick
export const DAY_LEN = 24;            // ticks per day
export const DAYS = 30;               // the campaign lasts this many days

export const SIZES = { small: 32, medium: 40, large: 48 };

export const RES = ['lava', 'wood', 'food', 'faith', 'pearls'];
export const START = { lava: 14, wood: 12, food: 8, faith: 0, pearls: 0 };

export const HEART = 8;               // the volcano's heart: bombs that land near the crater wound it
export const POP0 = 2;                // castaways who wash up on the first shore
export const CAMP_CAP = 2;            // housing before any hut
export const HUT_CAP = 3;

export const RATES = {
    lava: 0.55,                       // per tick at full heart
    lavaPerVillager: 0.012,           // a warm village keeps the volcano stirring
    lavaPerFaith: 0.004,              // and offerings are burned in the crater
    eat: 0.1,                         // food per villager per tick
    farm: 0.5, dock: 0.45, lodge: 0.35, drift: 0.15, shrine: 0.4, sanct: 0.15,
    animalFaith: 0.03,
    unstaffed: 0.25,                  // a workplace with nobody at it
};

export const RIVAL = { hp: 80, regen: 2, strikeCost: 15, strikeBase: 4, strikeAlly: 2, firstStrikeDay: 6, bigDays: [8, 16, 24], aimCrater: 0.3, aimBuilding: 0.35, wrathMax: 3 };
export const BOMB = { totemRadius: 3, totemBlock: 0.7, totemHp: 3, shieldChance: 0.5, craterRadius: 2 };
export const GIFT = { amount: 5, liked: 6, other: 2, pearls: 8 };
export const WISH_REL = 15;
export const DEAL_REL = 1;            // friendship gained each dawn a deal is kept
export const RIVAL_SAFE = 5;          // the shore can't be raised within this many tiles of the rival crater
