// BULKHEAD: tuning and constants, shared by the sim, the view and the tests. One unit is one deck tile (about a metre).

export const VERSION = '1.0.1';
export const SAVE_KEY = 'bulkhead.v1';

export const STEP = 1 / 60;               // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const FINAL_DECK = 12;             // the Matriarch lives here; decks 13+ are the endless Under-decks
export const SECTORS = [
    { id: 'habitat', name: 'Habitat Ring', decks: [1, 3], line: 'Bunks, galleys, laundry. People lived here a fortnight ago.' },
    { id: 'foundry', name: 'Foundry Decks', decks: [4, 6], line: 'Smelters and slag lines. Everything here is hot, sharp or both.' },
    { id: 'labs', name: 'Research Decks', decks: [7, 9], line: 'Somebody wrote NOTHING TO REPORT on every page of the log.' },
    { id: 'hive', name: 'The Hive', decks: [10, 12], line: 'There is still a station under here somewhere.' },
];
export const sectorOf = (deck) => (deck > FINAL_DECK ? 3 : Math.min(3, Math.max(0, Math.floor((deck - 1) / 3))));
export const isBossDeck = (deck) => deck > 0 && deck % 3 === 0;

export const MECH = {
    radius: 0.85, speed: 6.4, accel: 38, turn: 11,
    hull: 100, shield: 20, shieldDelay: 4, shieldRate: 7, shieldCost: 0.35,   // battery per shield point restored
    battery: 100, batFloor: 0.4, batRegen: 3.2,                                // trickles back to 40% on its own
    dashTime: 0.24, dashSpeed: 21, dashCost: 14, dashCd: 0.65, dashDmg: 26,
    invuln: 0.3, ammo: 260, rockets: 6, hold: 8,
    pickup: 1.7, use: 2.1,
};

// how the hive grows with depth
export const SCALE = {
    hp: (d) => 1 + 0.24 * (d - 1) + 0.019 * (d - 1) ** 2,
    dmg: (d) => 1 + 0.14 * (Math.min(d, 7) - 1) + 0.075 * Math.max(0, d - 7),
    speed: (d) => 1 + Math.min(0.24, 0.018 * (d - 1)),
    scrip: (d) => 1 + 0.07 * (Math.min(d, 7) - 1) + 0.025 * Math.max(0, d - 7),
    pal: (d) => (1 + 0.24 * (d - 1) + 0.019 * (d - 1) ** 2) ** 0.5,      // drones, sentries, the pet: help that never carries a run
    elite: (d) => (d < 2 ? 0 : Math.min(0.32, 0.035 * d)),
};
export const ALERT = { dmg: 0.12, hp: 0.065 };          // every Alert level, on top of its own rule
export const PACK = { first: 80, every: 62, size: (d) => 3 + Math.floor(d * 0.7), max: 5 };  // hunting packs from the vents
export const STREAK = { bonus: 0.15, max: 4 };        // salvage value and scrip, per deck cleared in a row without going up
export const WAKE = 13;                                // a sleeper notices you at this range, with a line of sight
export const ALIVE_CAP = 90;
