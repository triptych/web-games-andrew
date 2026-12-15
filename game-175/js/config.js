// MIDWAY MORTIS — tuning and constants. Shared by the sim, the view and the tests.
//
// World units. The field is portrait: the Ringmaster's machine on top (y 0..MACHINE_Y), the pusher tray under it
// (MACHINE_Y..LIP), then the arena below the brass lip where the creeps walk (LIP..FIELD.h).

export const VERSION = '1.0.0';
export const SAVE_KEY = 'midway-mortis.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const FIELD = { w: 20, h: 32 };
export const MACHINE_Y = 3.6;             // bottom of the machine, top of the tray
export const LIP = 11;                    // the tray's front edge: past it, things fall into the arena
export const TRAY = { x0: 1.4, x1: 18.6, open: LIP - 1.2 };  // side walls; glass covers the tray behind `open`
export const SHELF = { min: 4.6, max: 7.2, period: 3.2 };  // the pusher shelf's front edge sweeps between these
export const ARENA = { top: LIP + 2, pad: 0.5 };            // a rope keeps the player back from the lip

export const PLAYER = {
    radius: 0.5, iframes: 0.7,
    dash: { time: 0.22, mult: 2.7, cd: 1.1 },
};

export const TRAY_OBJ = {
    ticketR: 0.42, prizeR: 0.55,
    crawl: 0.6,                           // creeps on the tray crawl toward the lip on their own
    startTickets: 16, startPrizes: 2,
    jackpot: { n: 6, span: 1.2, bonus: 10 },   // this many tickets spilling at once is a jackpot
};

export const PICKUP = { collect: 0.75, pullSpeed: 14 };
export const SOULS_TOTAL = 300;
export const TAUNT = { every: [13, 21], gap: 5 };

/** Each kind of creep. r radius, hp at wave 1, spd units/s, dmg on contact, tix tickets dropped. */
export const FOES = {
    plush:   { name: 'Plush Bear',    r: 0.5,  hp: 14,  spd: 2.3, dmg: 10, tix: 1, ai: 'chase' },
    duck:    { name: 'Rubber Duck',   r: 0.4,  hp: 8,  spd: 3.7, dmg: 6,  tix: 1, ai: 'chase' },
    clown:   { name: 'Clown Head',    r: 0.62, hp: 30,  spd: 1.9, dmg: 14, tix: 2, ai: 'chase' },
    balloon: { name: 'Balloon Dog',   r: 0.48, hp: 11,  spd: 3.0, dmg: 8,  tix: 1, ai: 'wobble' },
    popcorn: { name: 'Popcorn',       r: 0.3,  hp: 5,   spd: 4.2, dmg: 4,  tix: 1, ai: 'chase', group: 3 },
    horse:   { name: 'Carousel Horse',r: 0.7,  hp: 46,  spd: 1.6, dmg: 18, tix: 3, ai: 'charge' },
    jack:    { name: 'Jack-in-the-Box', r: 0.55, hp: 28, spd: 0,  dmg: 14, tix: 2, ai: 'hop' },
    bumper:  { name: 'Bumper Car',    r: 0.8,  hp: 64,  spd: 4.4, dmg: 18, tix: 4, ai: 'drift' },
    crystal: { name: 'Fortune Ball',  r: 0.5,  hp: 22,  spd: 2.4, dmg: 8,  tix: 3, ai: 'shoot' },
    teddy:   { name: 'Big Top Teddy', r: 1.5,  hp: 1900, spd: 1.7, dmg: 22, tix: 40, ai: 'teddy', boss: true },
};
/** A creep killed in the arena drops tix × TIX_RATE tickets (the fraction is a chance of one more). */
export const TIX_RATE = 0.25;
export const FOE_HP_GROWTH = 0.24;        // +24% hp per wave

/**
 * The ten shows. secs: how long the machine drops creeps; every: seconds between drops (the machine speeds up a
 * little through a show); n: creeps per drop at the start and the end of the show; mix: weights of each kind;
 * boss: dropped once, a few seconds in.
 */
export const WAVES = [
    { name: 'Opening Night',      secs: 32, every: 1.15, n: [1, 3], mix: { plush: 1 } },
    { name: 'The Duck Pond',      secs: 36, every: 0.95, n: [2, 3], mix: { duck: 3, plush: 1 } },
    { name: 'Send in the Clowns', secs: 40, every: 1.0,  n: [2, 4], mix: { clown: 2, duck: 2, plush: 1 } },
    { name: 'Pop Goes the Weasel',secs: 40, every: 0.9,  n: [2, 4], mix: { balloon: 3, popcorn: 2, clown: 1 } },
    { name: 'Big Top Teddy',      secs: 34, every: 1.25, n: [2, 3], mix: { plush: 3, duck: 1 }, boss: 'teddy' },
    { name: 'The Carousel',       secs: 44, every: 0.95, n: [3, 5], mix: { horse: 2, balloon: 2, duck: 1 } },
    { name: 'Jack\'s Box',        secs: 44, every: 0.85, n: [3, 5], mix: { jack: 3, popcorn: 2, clown: 1 } },
    { name: 'Bumper Bash',        secs: 46, every: 0.85, n: [3, 6], mix: { bumper: 2, duck: 3, plush: 1 } },
    { name: 'Fortune\'s Fool',    secs: 48, every: 0.8,  n: [4, 6], mix: { crystal: 2, horse: 2, jack: 2, balloon: 1 } },
    { name: 'The Last Show',      secs: 60, every: 1.05, n: [2, 4], mix: { plush: 2, duck: 2, clown: 1, horse: 1, jack: 1, bumper: 1, crystal: 1 }, boss: 'bleak' },
];
/** The machine holds its next drop while this many creeps are already walking (base + per show). */
export const CROWD = { base: 26, perWave: 2.5 };
export const SOULS_PER_WAVE = [12, 16, 20, 22, 40, 26, 28, 30, 34, 72];  // sums to SOULS_TOTAL

/** Ringmaster Bleak, the last show. */
export const BLEAK = {
    hp: 12000, r: 1.3, y: LIP + 3.2,
    hatEvery: [2.0, 1.6, 1.25], hatSpeed: 6.5, hatDmg: 10,
    sweepEvery: 5.5, sweepWarn: 1.1, sweepDmg: 18,
    diveEvery: 6.5, diveDmg: 20,
    phases: [0.66, 0.33],
};

/** Prizes that ride the pusher with the tickets and fall out as pickups. */
export const PRIZES = {
    candy:  { name: 'Cotton Candy', heal: 35 },
    magnet: { name: 'Ticket Magnet' },
    rocket: { name: 'Firework', dmg: 90 },
};
export const PRIZE_EVERY = 11;            // the machine drops a prize about this often during a show
