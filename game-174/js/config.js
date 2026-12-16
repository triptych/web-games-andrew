// Lowlight Courier — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.3.0';
export const SAVE_KEY = 'lowlight-courier.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// ------------------------------------------------------------------ the country
export const WORLD = {
    w: 1000, h: 680,                      // map units (shown as miles / 10)
    towns: 11,                            // delivery towns
    havens: 4,                            // havens, Ember Haven included (plus the last haven by the Choir)
    minGap: 118,                          // nodes are at least this far apart on the map
    maxEdge: 300,                         // no road longer than this on the map
    legMin: 1100, legMax: 2700,           // driven metres per leg, from map distance
    metresPerUnit: 9,
    havenReach: 2400,                     // every node is within this many driven metres of a haven
    choirLeg: 2600,
};

// ------------------------------------------------------------------ the road
export const ROAD = {
    seg: 8,                               // metres between track samples
    half: 5,                              // half the tarmac's width
    shoulder: 9,                          // gravel beyond the tarmac
    edge: 13,                             // the ditch: you can't go further
};

// ------------------------------------------------------------------ the car
export const CAR = {
    vmax: 25,                             // m/s at engine level 0
    vmaxPerLevel: 2.6,
    accel: 9,
    brake: 18,
    drag: 0.05,
    offroadMul: 0.55,                     // top speed off the tarmac
    turnRadius: 13,                       // minimum turning radius (m)
    maxYaw: 1.5,                          // rad/s
    assist: 1.4,                          // the car settles into the road's direction when you let go
    grip: 15,                             // m/s²: a bend asking more than this (k·v²) slides the car wide
    length: 4.4, width: 2.0,
    hull: 100, hullPerLevel: 25,
    tank: 100, tankPerLevel: 30,          // litres
    burn: 1 / 40,                         // litres per metre at full throttle
    idleBurn: 0.06,                       // litres per second, engine running
    ammo: 120, ammoPerLevel: 60,
    cargo: 2,                             // slots; the rack adds one per level
};

// ------------------------------------------------------------------ the roof gun
export const GUN = {
    range: 38, rangePerLamp: 7,
    rate: 4.2, ratePerLevel: 0.9,         // shots per second
    turn: 7, turnPerLevel: 1.5,           // rad/s
    damage: 1,
    aimTol: 0.09,
    guardRadius: 15,                      // GUARD mode fires only at things this close, or on the road ahead
    guardAhead: 32,
    nightRange: 0.72,                     // range multiplier at night before lamps
    fogRange: 0.85,
};

// ------------------------------------------------------------------ the dead and the rest
export const ENEMY = {
    shambler: { hp: 2, speed: 1.7, dmg: 5, slow: 0.82, r: 0.6, scrap: 1, sense: 55 },
    runner: { hp: 2, speed: 9.5, dmg: 6, slow: 0.86, r: 0.55, scrap: 1, sense: 90 },
    brute: { hp: 14, speed: 1.3, dmg: 14, slow: 0.3, r: 1.2, scrap: 4, sense: 45, sturdy: true },
    wraith: { hp: 4, speed: 7.5, dmg: 0, drain: 7, r: 0.8, scrap: 2, sense: 120, ghost: true },
    drone: { hp: 1, speed: 15, dmg: 7, slow: 0.9, r: 0.6, scrap: 2, sense: 160, flying: true },
    sentinel: { hp: 26, speed: 1.0, dmg: 20, slow: 0.2, r: 2.0, scrap: 10, sense: 90, sturdy: true },
    heart: { hp: 110, speed: 0, dmg: 25, slow: 0, r: 3.2, scrap: 0, sense: 220, sturdy: true, fixed: true },
};
export const FINAL = { groupEvery: 125, sentinel: 0.2, droneEvery: 11, pickupEvery: 150, easePerTry: 0.15, easeMin: 0.5 };   // the road into the Choir
export const HEART = { gap: 34, wall: 70, droneEvery: 3.2 };   // the Choir's heart sits gap m past the barrier at L - wall
export const PLOW_REDUCE = 0.22;          // contact damage cut per plow level
export const ARMOR_REDUCE = 0.1;          // all damage cut per armour level

// ------------------------------------------------------------------ the road itself
export const HOLE = {
    perKm: { ruins: 1.7, wastes: 1.4, coast: 0.8, forest: 0.8, desert: 0.6, choir: 0 },   // broken stretches per km
    density: 0.05,                        // holes per metre of a broken stretch
    loose: 2,                             // single holes per km anywhere
    dmgPerV: 0.06,                        // hull per m/s, per wheel that drops in
    safe: 6,                              // m/s: slower than this a hole is just a bump
    slow: 0.94,
};
export const GATE = {
    chance: { ruins: 0.7, wastes: 0.6, forest: 0.5, coast: 0.4, desert: 0.35, choir: 0 },
    ram: 9,                               // m/s: faster than this and you crash through instead of pushing
    rate: 0.55,                           // how fast full throttle swings it (open per second)
    pass: 0.7,                            // open enough to squeeze through
    dmg: 4, dmgPerV: 0.55,
};
export const RAIL = 1.4;                  // a bridge's railings stand this far past the tarmac

export const PICKUP = {
    fuel: { amount: 14, r: 2.2 },
    ammo: { amount: 26, r: 2.2 },
    scrap: { amount: 10, r: 2.2 },
};

// ------------------------------------------------------------------ the economy (scrap)
export const PRICE = {
    fuel: 0.6,                            // per litre at a haven
    townFuel: 1.4, townFuelMax: 30,       // towns spare a little, dearly
    ammo: 0.5,                            // per round
    repair: 0.6,                          // per hull point
    townRepair: 1.3, townRepairTo: 0.5,   // towns patch you up to half, dearly
};
export const START = { scrap: 70, fuelFrac: 1, ammoFrac: 1 };

export const UPGRADES = {
    engine: { name: 'Engine', max: 4, costs: [70, 140, 240, 380], desc: 'Top speed and pull.' },
    tank: { name: 'Fuel tank', max: 4, costs: [50, 110, 190, 300], desc: '+30 litres of range.' },
    armor: { name: 'Armour', max: 4, costs: [60, 130, 220, 340], desc: '+25 hull, every hit 10% softer.' },
    plow: { name: 'Plow', max: 3, costs: [60, 140, 260], desc: 'Ram the dead for less, and wrecks hurt less.' },
    gun: { name: 'Roof gun', max: 4, costs: [70, 150, 250, 380], desc: 'Faster fire and a quicker turret.' },
    mag: { name: 'Ammo drum', max: 3, costs: [50, 120, 220], desc: '+60 rounds carried.' },
    lamps: { name: 'Lamps', max: 3, costs: [50, 110, 200], desc: 'See and shoot further in the dark.' },
    rack: { name: 'Cargo rack', max: 2, costs: [80, 180], desc: 'One more crate.' },
};

export const RESCUE = { scrapLoss: 0.35, hull: 45, fuel: 0.35, cargoHit: 25 };
export const CHARITY = { scrap: 30, fuel: 0.5, hull: 0.55, ammo: 0.4 };   // a haven's floor when you arrive broke

// ------------------------------------------------------------------ danger
export const DANGER = {
    groupEvery: [150, 85],                // metres between roadside groups, at danger 0 → 1
    groupSize: [2, 6],
    runnerEvery: [26, 9],                 // seconds between runners
    wraithEvery: [30, 12],                // at dusk and night in haunted country
    droneEvery: [30, 7],                  // late in the story and in the Choir
    wreckEvery: [240, 120],
    pickupEvery: [190, 230],
};

// ------------------------------------------------------------------ time
export const HOURS_PER_SECOND = 0.022;     // driving moves the clock; a 2 min leg is about 2.6 hours
export const START_HOUR = 18.5;
