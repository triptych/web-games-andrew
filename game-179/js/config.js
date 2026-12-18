// LANTERNFALL — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.0';
export const SAVE_KEY = 'lanternfall.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// ------------------------------------------------------------------ expedition (first person)
export const CELL = 3;                    // metres per grid cell
export const SKY = 40;                    // ceiling of an open-air cell
export const STEP_UP = 0.6;               // tallest ledge a walker climbs without jumping

export const PLAYER = {
    radius: 0.4, height: 1.8, eye: 1.62,
    speed: 9.5, accelGround: 10, accelAir: 22, friction: 8,
    jump: 6.8, gravity: 20,
    hp: 100, armorAbsorb: 0.55,
    lookMaxPitch: 1.45,
    useRange: 2.6,
};

/** The four guns. ammo: which pool they draw from (null: infinite). */
export const GUNS = [
    { id: 'pistol', name: 'Arc Pistol', ammo: null, dmg: 16, rate: 0.26, spread: 0.01, pellets: 1, range: 70, kind: 'hit', auto: false, kick: 0.6 },
    { id: 'shotgun', name: 'Scattergun', ammo: 'shell', dmg: 8, rate: 0.82, spread: 0.075, pellets: 9, range: 30, kind: 'hit', auto: false, kick: 1.6 },
    { id: 'rifle', name: 'Rivet Rifle', ammo: 'rivet', dmg: 11, rate: 0.095, spread: 0.02, pellets: 1, range: 80, kind: 'hit', auto: true, kick: 0.45 },
    { id: 'lance', name: 'Thermal Lance', ammo: 'cell', dmg: 75, rate: 0.95, spread: 0, pellets: 1, range: 90, kind: 'proj', speed: 42, splash: 3, auto: false, kick: 2.2 },
];
export const AMMO_MAX = { shell: 48, rivet: 300, cell: 30 };

export const O2 = { base: 260, perTank: 70, dps: 6 };      // suit oxygen (s); damage per second once empty
export const STORM = { ramp: 300 };                        // seconds for storm intensity 0 → 1
export const EXTRACT = { hold: 22 };                       // seconds the dropship needs on the ground
export const POD_HOLD = 3.2;                               // seconds to stabilise a pod (half with a medic)
export const NODE_HOLD = 1.4;                              // seconds to harvest a node
export const SCAN_HOLD = 3.5;                              // seconds inside an anomaly to scan it

// ------------------------------------------------------------------ campaign (orbit)
export const DAYS = 12;
export const START = { fuel: 70, med: 14, materials: 8, hull: 100, intel: 0, samples: 0, shell: 16, rivet: 120, cell: 6 };
export const SHIP = {
    beds: 4, quarantine: 2, dropship: 4, powerBase: 7,
    bedPower: 1, quarantinePower: 2, labPower: 2, sensorPower: 1, armoryPower: 1,
};
export const PIRATE = { perDay: 7, leadSteal: [30, 55, 80], claim: 100 };
export const CORP = { start: 55, resupplyEvery: 3 };
