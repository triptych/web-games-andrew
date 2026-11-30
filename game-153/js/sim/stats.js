// Derived numbers: everything the combat needs, rebuilt from G whenever something is bought. Pure; never saved
// (deserialize calls derive again). G._s is the cache; G._dirty marks it stale.

import { PROBE, WAVE, PLANET_HP, PLANET_DPS, PLANET_REWARD, SECTOR_HP, SECTOR_DPS, SECTOR_REWARD, UNIT, OFFLINE, GEN, TAP } from '../config.js';
import { SKILLS } from './data/skills.js';
import { PLANETS } from './data/planets.js';
import { DRONE_CAP } from './data/upgrades.js';

export const planetOf = (G) => PLANETS[G.planet % PLANETS.length];
export const sectorOf = (G) => Math.floor(G.planet / PLANETS.length);

/** Enemy scale for a wave on the current planet. */
export function waveScale(G, w = G.wave) {
    const p = G.planet % PLANETS.length, s = sectorOf(G);
    return {
        hp: WAVE.baseHp * Math.pow(WAVE.hpGrowth, w - 1) * PLANET_HP[p] * Math.pow(SECTOR_HP, s),
        dps: WAVE.baseDps * Math.pow(WAVE.dmgGrowth, w - 1) * PLANET_DPS[p] * Math.pow(SECTOR_DPS, s),
        reward: WAVE.baseReward * Math.pow(WAVE.rewardGrowth, w - 1) * PLANET_REWARD[p] * Math.pow(SECTOR_REWARD, s),
        xp: WAVE.baseXp * Math.pow(WAVE.xpGrowth, w - 1) * (1 + p * 0.5 + s * 3),
    };
}

const lv = (G, id) => G.up[id] | 0;
const sk = (G, id) => G.skills[id] | 0;
const lg = (G, id) => G.legacy[id] | 0;
const rs = (G, id) => G.research[id]?.lvl | 0;

export function derive(G) {
    const fx = {};
    for (const s of SKILLS) { const r = sk(G, s.id); if (r) fx[s.fx] = (fx[s.fx] || 0) + r * s.per; }
    const f = (k) => fx[k] || 0;
    const proto = Object.keys(G.protocols).length;
    const learn = 1 + WAVE.learnPer * (G.learn || 0);            // failure analysis (game.js probeDown)
    const mod = planetOf(G).mod;
    // each conquered world makes the next seed stronger: most of the new planet's toughness, not all of it
    const pi = G.planet % PLANETS.length, sec = sectorOf(G);
    const genDmg = Math.pow(PLANET_HP[pi] * Math.pow(SECTOR_HP, sec), GEN.dmg);
    const genHp = Math.pow(PLANET_DPS[pi] * Math.pow(SECTOR_DPS, sec), GEN.hp);

    const dmgMul = (1 + 0.25 * lv(G, 'u_dmg')) * Math.pow(2, Math.floor(lv(G, 'u_dmg') / 25))
        * (1 + f('dmgPct')) * (1 + 0.3 * lg(G, 'L_dmg')) * (1 + 0.02 * proto) * genDmg * learn;
    const hpMul = (1 + 0.25 * lv(G, 'u_hp')) * Math.pow(2, Math.floor(lv(G, 'u_hp') / 25)) * (1 + f('hpPct')) * (1 + 0.3 * lg(G, 'L_hp')) * genHp * learn;
    const s = {
        dmg: PROBE.dmg * dmgMul,
        rate: PROBE.rate * (1 + 0.04 * lv(G, 'u_rate')) * (1 + f('ratePct')) * (mod.rateMul || 1),
        range: PROBE.range * (1 + 0.03 * lv(G, 'u_range')) * (1 + f('rangePct')) * (mod.rangeMul || 1),
        crit: Math.min(0.75, PROBE.crit + 0.01 * lv(G, 'u_crit') + f('critAdd')),
        critMul: PROBE.critMul + f('critMulAdd'),
        maxHp: PROBE.hp * hpMul,
        regen: PROBE.regen * hpMul * (1 + 0.2 * lv(G, 'u_regen')) * (1 + f('regenPct')),
        reduce: Math.min(0.6, f('armorPct')),
        shieldMax: PROBE.hp * hpMul * f('shieldPct'),
        multishot: 1 + f('multishot'),
        railgun: f('railgun'), barrage: f('barrage'),
        arcChance: Math.min(0.6, f('arcChance')), arcChains: 2 + f('arcChains'),
        vsShield: 1 + f('vsShieldPct'), energy: 1 + f('energyPct'),
        tesla: f('tesla'), ion: f('ion'),
        cloudChance: Math.min(0.6, f('cloudChance')), corrode: Math.min(0.9, f('corrode')), swarm: 1 + f('swarmPct'),
        goo: f('goo'), replicate: f('replicate'),
        well: Math.min(0.4, f('well') * 0.04), stasis: Math.min(0.3, f('stasis')), repulse: f('repulse'), horizon: f('horizon'),
        tapMul: PROBE.tapMul * (1 + f('tapPct')) * (1 + 0.25 * lv(G, 't_dmg')),
        tapValue: TAP.value * (1 + 0.25 * lv(G, 't_power')),
        tapFlat: TAP.flat * (1 + 0.25 * lv(G, 't_power')),   // so the very first tap is worth a whole nanite
        tapCrit: Math.min(0.6, 0.03 + 0.02 * lv(G, 't_crit')),
        comboMax: TAP.max + 5 * lv(G, 't_combo'),
        autoTap: 0.5 * lv(G, 't_auto'),
        thorns: f('thorns'), emergency: f('emergency'),
        unitDmg: 1 + f('minionDmgPct'), unitHp: 1 + f('minionHpPct'),
        respawn: Math.max(0.3, 1 - f('respawnPct')),
        unitXp: (1 + f('unitXpPct')) * (1 + 0.15 * rs(G, 'r_mesh')) * (1 + 0.25 * lg(G, 'L_xp')),
        slots: UNIT.slots + f('slotAdd') + lg(G, 'L_slot'),
        droneCap: DRONE_CAP + f('droneCap') + lg(G, 'L_drone'),
        nanite: (1 + f('nanitePct')) * (1 + 0.3 * lg(G, 'L_nanite')) * (1 + 0.15 * rs(G, 'r_drill')) * (1 + 0.02 * proto),
        xp: (1 + 0.12 * lv(G, 'u_xp')) * (1 + 0.25 * lg(G, 'L_xp')),
        data: 1 + 0.15 * rs(G, 'r_data'),
        vsBoss: 1 + 0.15 * rs(G, 'r_boss'),
        rig: 0.12 * lv(G, 'u_rig'),
        ab: { orbital: f('abOrbital'), overdrive: f('abOverdrive'), emp: f('abEmp'), surge: f('abSurge') },
        offEff: Math.min(1, OFFLINE.eff + 0.08 * rs(G, 'r_offline') + 0.1 * lg(G, 'L_offline')),
        offCap: (OFFLINE.capH + rs(G, 'r_cap')) * 3600,
        labs: 1 + lg(G, 'L_labs'),
        lvlCap: UNIT.lvlCap + UNIT.lvlCapPerTakeover * G.life.takeovers,
    };
    // when max integrity rises (an upgrade, a skill, legacy) current integrity keeps its fraction: buying Integrity
    // must never make the probe look half dead, raise the danger haze or cost a momentum skip
    const old = G._s;
    if (old && G.probe && !(G.broken > 0) && s.maxHp > old.maxHp && old.maxHp > 0) G.probe.hp *= s.maxHp / old.maxHp;
    G._s = s;
    G._dirty = false;
    return s;
}

export const S = (G) => (G._dirty || !G._s ? derive(G) : G._s);
export const dirty = (G) => { G._dirty = true; };
