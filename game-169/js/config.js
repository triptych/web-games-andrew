// SUPERNOVA SQUADRON — tuning and constants. Shared by the sim, the view and the tests.
// Distances are in field pixels (the playfield is a 360×640 portrait column), speeds in px/s.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'supernova-squadron.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const FIELD = { w: 360, h: 640 };

export const PLAYER = {
    speed: 230,
    r: 5,                       // what enemy bullets must touch (a small, fair heart)
    bodyR: 14,                  // what enemy bodies must touch
    grazeR: 22,                 // bullets that pass this close charge the Supernova meter
    pickR: 26,
    lives: 3, maxLives: 6,
    shields: 2,                 // hits a ship shrugs off; the next hit after the last shield costs the ship
    bombs: 3, maxBombs: 6,
    startY: 560, minY: 60, margin: 16,
    respawn: 1.4, invuln: 2.4, hurtInv: 1.1, startInv: 2.0,
    fireGap: 0.1, rapidGap: 0.065,
    maxPower: 5, maxWing: 2,
    bulletSpeed: 900,
    dragMax: 80,                // a touch drag moves the ship at most this far in one step
};

export const BOMB = { dur: 1.1, dmg: 40, bossDmg: 60, inv: 2.2 };

export const NOVA = {
    max: 100,
    dur: 5.0,                   // seconds of SUPERNOVA MODE
    dps: 90,                    // the beam's damage per second
    beamW: 70,                  // the beam's width
    killGain: 0.3,              // meter per point of a kill's nova value
    starGain: 0.4,              // meter per star medal
    grazeGain: 1.2,
};

export const SCORE = {
    chainWindow: 1.6,           // seconds between kills that keep a combo alive
    chainPer: 6,                // kills per multiplier step
    multMax: 8,
    star: [100, 200, 300, 500, 800, 1000, 1500, 2000],
    graze: 10,
    perfect: 2000,              // per sector number, for a wave where nothing got away
    extends: [300000, 1000000, 2000000],   // scores that award an extra ship
    bossTime: 90,               // seconds: a boss killed faster earns a time bonus
};

export const WAVE = { intro: 1.6, clear: 1.6, warning: 3.0, bossDead: 3.2, sectorClear: 3.6, perSector: 6, timeCap: 50 };

export const ENEMY = {
    maxBullets: 260,
    bulletSpeed: 150,
    sectorSpeed: 0.12,          // bullets are this much faster per sector
    sectorFire: 0.16,           // and come this much more often
    sectorHp: 0.3,              // and enemies are this much tougher
};

export const SECTORS = 5;
