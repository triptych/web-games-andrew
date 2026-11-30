// SPIKEFALL — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.3.0';
export const SAVE_KEY = 'spikefall.v1';

export const STEP = 1 / 30;               // fixed simulation step (s); an idle game needs no more
export const MAX_FRAME = 0.25;            // a long frame never runs more than this much game time
export const CATCHUP = 5;                 // a gap longer than this (hidden tab) is paid as offline time

// The arena: the probe sits at (0, 0); enemies walk in from a ring.
export const ARENA = { spawnR: 19, viewR: 18.5, probeR: 1.5, leash: 13 };

export const PROBE = {
    hp: 120, regen: 1.5, dmg: 10, rate: 1.4, range: 9.5, crit: 0.05, critMul: 2,
    tapMul: 0.25, tapCd: 0.07, tapR: 1.8,
};

export const WAVE = {
    hpGrowth: 1.25,           // enemy hp per wave
    dmgGrowth: 1.13,          // enemy damage per wave (tuned with dev/pressure.mjs: waves must scratch the probe)
    rewardGrowth: 1.13,        // nanites per kill, per wave
    xpGrowth: 1.07,
    baseHp: 14, baseDps: 7, baseReward: 1.2, baseXp: 1,
    break: 2.5,                // seconds between waves
    spawnTime: 11,             // a wave arrives over this long
    bossEvery: 10,
    takeover: 50,              // the planet's Warden walks in on this wave
    bossHp: 40, wardenHp: 90,  // × a normal enemy of that wave
    bossDps: 4, wardenDps: 6,
    bossReward: 25, wardenReward: 80,
    patience: 75,              // seconds before a dragging wave starts to rage
    retreat: 3,                // waves lost when the probe goes down
    learnPer: 0.08, learnMax: 6,     // failure analysis: per failure at the same wall
    momentum: true, momentumHp: 0.9, // a wave that leaves the probe above 90% skips the next normal one
    broken: 3.2,               // seconds the broken probe smokes before the time rewind
    farmWaves: 3,              // waves repeated before trying again
};

// Each planet multiplies enemy hp and damage and rewards; past the sixth, sectors repeat the six, tougher.
export const PLANET_HP = [1, 14, 200, 2000, 9000, 60000];
export const PLANET_DPS = [1, 3, 9, 25, 60, 150];
export const PLANET_REWARD = [1, 4, 14, 45, 140, 420];
export const GEN = { dmg: 0.4, hp: 0.5 };       // a new seed inherits this power of the new world's toughness
export const SECTOR_HP = 2e5, SECTOR_DPS = 400, SECTOR_REWARD = 1500;

export const UNIT = {
    respawn: 25,               // seconds before a fallen defender can rise again
    droneRespawn: 12,
    slots: 2,                  // assimilated defenders deployed at once, to start
    xpShare: 0.5,
    lvlCap: 10, lvlCapPerTakeover: 6,
};

// Taps and clicks: every one pays `value` of a kill's nanites and zaps the nearest creature within `reach` of it.
// Rapid taps build a combo (+`per` a tap, up to `max`), which decays once you stop.
export const TAP = { cd: 0.05, reach: 3.2, value: 0.06, flat: 1, max: 20, per: 0.03, hold: 1.2, decay: 8, critMul: 4, autoDmg: 0.25, autoValue: 0.5 };

export const COMET = { min: 70, max: 140, life: 11, r: 2.2 };   // r: the catch radius, drawn as the ring

export const OFFLINE = { eff: 0.5, capH: 2, minS: 30 };

export const EVENTS_MAX = 600;            // a headless run never drains: keep the newest
