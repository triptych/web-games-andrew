// SPIKEFALL — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// newGame(seed) → G; step(G, dt) runs the world; act(G, cmd) is everything the player (or the bot) can do;
// offline(G, seconds) pays for time away; serialize/deserialize round-trip through JSON.

import { ARENA, WAVE, COMET, OFFLINE, UNIT, TAP } from '../config.js';
import { makeRng } from '../rng.js';
import { S, derive, dirty, planetOf, waveScale } from './stats.js';
import { PLANETS, BOSS_BY_ID } from './data/planets.js';
import { SKILL_BY_ID, ABILITIES } from './data/skills.js';
import { UPGRADE_BY_ID, DRONE_BY_ID, RESEARCH_BY_ID, LEGACY_BY_ID, DEF_TREE, PROTOCOLS, RESEARCH_COST, RESEARCH_TIME, cost } from './data/upgrades.js';
import { stepCombat, spawnEnemy, hurt, cast, emit, gainXp, D2 } from './combat.js';
import { stepUnits, syncUnits, addMite } from './units.js';

export const SAVE_V = 1;
const LIFE = { kills: 0, bosses: 0, takeovers: 0, assimilated: 0, comets: 0, casts: 0, research: 0, awayS: 0, tapDmg: 0, bestWave: 1,
    launches: 0, playS: 0, clicks: 0, tapNanites: 0, maxCombo: 0, buys: 0, skillRanks: 0, recruits: 0, bestDef: 0, walls: 0 };

function freshRun(G, wave = 1) {
    Object.assign(G, {
        wave, maxWave: wave, taken: false, advance: true,
        phase: 'break', phaseT: 1.5, queue: [], spawnT: 0, spawnGap: 1, front: 0,
        nanites: 0, xp: 0, level: 1, sp: 2 * (G.legacy.L_sp | 0),
        up: {}, skills: { a_orbital: 1 }, drones: { spark: { n: 0, lvl: 0 } },
        enemies: [], clouds: [], units: G.units ? G.units.filter((u) => u.kind === 'def') : [],
        probe: { hp: 1, shield: 0, cd: 0, shots: 0, calm: 0, tapCd: 0, barrageT: 4, teslaT: 0, ionT: 1, repulseT: 0, horizonT: 5, emergencyT: 0 },
        ab: { orbital: 0, overdrive: 0, emp: 0, surge: 0 }, buffs: { overdrive: 0, surge: 0, frenzy: 0 },
        run: { kills: 0, earned: 0, xp: 0, data: 0, dmg: {}, waveDmg: {}, downs: 0, t: 0 },
        adapt: null, wall: 0, learn: 0,
    });
    dirty(G);
    G.probe.hp = S(G).maxHp;
    syncUnits(G);
}

export function newGame(seed = 1) {
    const G = {
        v: SAVE_V, seed, rng: makeRng(seed), t: 0, uid: 1, planet: 0,
        data: 0, cores: 0, legacy: {}, research: {}, protocols: {}, defenders: {},
        auto: { cast: true, buy: true },
        life: { ...LIFE },
        rate: { n: 0, x: 0, d: 0 }, win: { t: 0, n: 0, x: 0, d: 0 },
        comet: null, cometT: 45, protoT: 0, combo: 0, comboT: 0, autoT: 0, broken: 0,
        events: [], pendingMites: 0, bossDown: null, units: null,
    };
    freshRun(G, 1);
    return G;
}

// ------------------------------------------------------------------ waves
export const bossFor = (G, w) => {
    const P = planetOf(G);
    if (w % WAVE.takeover === 0) return { def: P.warden, tier: 2 };
    if (w % WAVE.bossEvery === 0) return { def: P.bosses[(w / WAVE.bossEvery - 1) % P.bosses.length], tier: 1 };
    return null;
};
export const waveCount = (w) => Math.min(48, 8 + Math.floor(w * 0.7));

function startWave(G) {
    const P = planetOf(G), w = G.wave;
    const pool = P.enemies.filter((e) => e.from <= w);
    const tw = pool.reduce((a, e) => a + e.w, 0);
    const boss = bossFor(G, w);
    const n = Math.round(waveCount(w) * (boss ? 0.5 : 1));
    G.queue = [];
    for (let i = 0; i < n; i++) {
        let r = G.rng() * tw, pick = pool[0];
        for (const e of pool) { r -= e.w; if (r <= 0) { pick = e; break; } }
        G.queue.push(pick.id);
    }
    G.spawnGap = WAVE.spawnTime / Math.max(1, n);
    G.spawnT = 0;
    G.front = G.rng() * Math.PI * 2;
    G.phase = 'wave';
    G.waveT = 0;
    G.run.waveDmg = { ...G.run.dmg };
    if (boss) {
        spawnEnemy(G, boss.def.id, { boss: boss.tier, ang: G.front + Math.PI });
        emit(G, { type: 'boss', id: boss.def.id, tier: boss.tier, wave: w });
    }
    emit(G, { type: 'wave', wave: w, boss: !!boss });
}

function stepWave(G, dt) {
    if (G.phase === 'break') {
        G.phaseT -= dt;
        if (G.phaseT <= 0) startWave(G);
        return;
    }
    // a wave that drags on (healers, armour) grows impatient, so a stalemate always ends one way or the other
    G.waveT = (G.waveT || 0) + dt;
    // grows ×1.06 a second with no ceiling that matters: no probe outlasts it, so no wave can stall forever
    if (G.waveT > WAVE.patience) G.rage = Math.min(1e12, Math.pow(1.06, G.waveT - WAVE.patience) - 1);
    else G.rage = 0;
    if (G.queue.length) {
        G.spawnT -= dt;
        while (G.spawnT <= 0 && G.queue.length) {
            G.spawnT += G.spawnGap;
            G.front += (G.rng() - 0.5) * 1.6;
            spawnEnemy(G, G.queue.shift(), { ang: G.front + (G.rng() - 0.5) * 0.9 });
        }
    } else if (!G.enemies.length) {
        waveCleared(G);
    }
}

function waveCleared(G) {
    const s = S(G);
    const easy = (G.waveMinHp ?? 1) >= WAVE.momentumHp;
    if (G.wall && G.wave >= G.wall) { emit(G, { type: 'wallbroken', wave: G.wall, learn: G.learn || 0 }); G.wall = 0; G.learn = 0; dirty(G); G.life.walls = (G.life.walls | 0) + 1; }
    emit(G, { type: 'wavestats', wave: G.wave, minHp: G.waveMinHp ?? 1 });
    G.waveMinHp = 1;
    const d = 0.15 * (1 + (G.planet % PLANETS.length) * 0.5) * s.data;
    G.data += d; G.run.data += d;
    // the rival swarm learns: it resists what hurt it most this wave
    if (planetOf(G).mod.adapt) {
        let best = null, bv = 0;
        for (const k of ['kinetic', 'energy', 'swarm']) { const v = (G.run.dmg[k] || 0) - (G.run.waveDmg[k] || 0); if (v > bv) { bv = v; best = k; } }
        if (best !== G.adapt) { G.adapt = best; emit(G, { type: 'adapt', to: best }); }
    }
    emit(G, { type: 'clear', wave: G.wave });
    if (G.advance) {
        G.wave++;
        // momentum: a wave that never scratched the probe skips the next normal one (never a boss), so easy stretches
        // pass quickly and the game spends its time where the probe is actually tested
        if (easy && WAVE.momentum && !bossFor(G, G.wave) && !bossFor(G, G.wave - 1)) { G.wave++; emit(G, { type: 'momentum', wave: G.wave }); }
    }
    G.maxWave = Math.max(G.maxWave, G.wave);
    G.life.bestWave = Math.max(G.life.bestWave, G.wave);
    G.phase = 'break';
    G.phaseT = WAVE.break;
}

function onBossDown(G, e) {
    G.life.bosses++;
    const s = S(G);
    const data = (3 + G.wave / 5) * (1 + (G.planet % PLANETS.length)) * s.data * (e.boss === 2 ? 4 : 1);
    G.data += data; G.run.data += data;
    emit(G, { type: 'bossdown', id: e.kind, data });
    if (!G.defenders[e.kind]) {
        const deployed = Object.values(G.defenders).filter((d) => d.deployed).length < s.slots;
        G.defenders[e.kind] = { lvl: 1, xp: 0, tree: {}, deployed, since: G.life.takeovers };
        G.life.assimilated++;
        emit(G, { type: 'assimilate', id: e.kind });
        if (deployed) syncUnits(G);
    }
    if (e.boss === 2 && !G.taken) {
        G.taken = true;
        G.life.takeovers++;
        dirty(G);
        emit(G, { type: 'takeover', planet: G.planet });
    }
}

/** Integrity gone: the world freezes while the broken probe smokes, then the time rewind circuit fires. */
function probeBreaks(G) {
    G.broken = WAVE.broken;
    G.probe.hp = 0;
    G.probe.shield = 0;
    emit(G, { type: 'broken', wave: G.wave, to: Math.max(1, G.wave - WAVE.retreat) });
}

function probeDown(G) {
    const s = S(G);
    G.broken = 0;
    G.run.downs++;
    // the wave to push past (shown in the HUD until it is beaten); breaking against the same wall again teaches the
    // probe something: failure analysis, +8% damage and integrity a time, up to six, cleared when the wall falls
    if (G.wall && G.wave <= G.wall) G.learn = Math.min(WAVE.learnMax, (G.learn || 0) + 1);
    G.wall = Math.max(G.wall || 0, G.wave);
    dirty(G);
    emit(G, { type: 'down', wave: G.wave, to: Math.max(1, G.wave - WAVE.retreat) });
    G.enemies = [];
    G.clouds = [];
    G.queue = [];
    G.wave = Math.max(1, G.wave - WAVE.retreat);
    G.probe.hp = s.maxHp;
    G.probe.shield = s.shieldMax;
    for (const u of G.units) if (!u.down) u.hp = Infinity;
    G.phase = 'break';
    G.phaseT = WAVE.break * 2;
}

// ------------------------------------------------------------------ the rest of the world
function stepComet(G, dt) {
    if (G.comet) {
        const c = G.comet;
        c.x += c.vx * dt; c.y += c.vy * dt; c.t -= dt;
        if (c.t <= 0) { G.comet = null; emit(G, { type: 'cometgone' }); }
        return;
    }
    G.cometT -= dt;
    if (G.cometT > 0) return;
    const lure = 1 - 0.1 * (G.research.r_comet?.lvl | 0);
    G.cometT = G.rng.range(COMET.min, COMET.max) * lure;
    const a = G.rng() * Math.PI * 2, b = a + Math.PI + (G.rng() - 0.5) * 1.2, R = ARENA.viewR * 0.95;
    const x = Math.cos(a) * R, y = Math.sin(a) * R, tx = Math.cos(b) * R, ty = Math.sin(b) * R;
    G.comet = { x, y, vx: (tx - x) / COMET.life, vy: (ty - y) / COMET.life, t: COMET.life };
    emit(G, { type: 'cometspawn' });
}

function catchComet(G) {
    const s = S(G), r = G.rng();
    const c = G.comet;
    G.comet = null;
    G.life.comets++;
    let kind, amount;
    if (r < 0.4) { kind = 'data'; amount = (2 + G.wave / 4) * (1 + (G.planet % 6)) * s.data; G.data += amount; }
    else if (r < 0.75) { kind = 'nanites'; amount = Math.max(G.rate.n * 60, waveScale(G).reward * 40) * s.nanite; G.nanites += amount; }
    else { kind = 'frenzy'; amount = 20; G.buffs.frenzy = 20; }
    emit(G, { type: 'comet', kind, amount, x: c.x, y: c.y });
}

export const researchCost = (lvl) => Math.ceil(cost(RESEARCH_COST.base, RESEARCH_COST.growth, lvl));
export const researchTime = (lvl) => RESEARCH_TIME.base * Math.pow(RESEARCH_TIME.growth, lvl);

function stepResearch(G, dt) {
    for (const id in G.research) {
        const r = G.research[id];
        if (!(r.t > 0)) continue;
        r.t -= dt;
        if (r.t <= 0) {
            r.t = 0; r.lvl++;
            G.life.research++;
            dirty(G);
            emit(G, { type: 'research', id, lvl: r.lvl });
        }
    }
}

function stepProtocols(G) {
    for (const p of PROTOCOLS) {
        if (G.protocols[p.id] || (G.life[p.stat] || 0) < p.v) continue;
        G.protocols[p.id] = 1;
        dirty(G);
        emit(G, { type: 'protocol', id: p.id });
    }
}

/** Advance one fixed step. The probe and its units fight on their own: this game plays itself. */
export function step(G, dt) {
    G.t += dt;
    G.life.playS += dt;
    G.run.t += dt;
    // broken: nothing moves, nothing earns, until the rewind
    if (G.broken > 0) {
        G.broken -= dt;
        stepResearch(G, dt);        // the lab is real time: it doesn't wait for the rewind
        if (G.broken <= 0) probeDown(G);
        return;
    }
    const s = S(G);
    if (s.rig) { const n = s.rig * waveScale(G).reward * s.nanite * dt; G.nanites += n; G.run.earned += n; }
    stepWave(G, dt);
    stepTaps(G, dt);
    stepCombat(G, dt);
    stepUnits(G, dt);
    if (G.bossDown) { const b = G.bossDown; G.bossDown = null; onBossDown(G, b); }
    while (G.pendingMites > 0) { G.pendingMites--; if (G.units.filter((u) => u.kind === 'mite').length < 12) addMite(G); }
    if (G.enemies.some((e) => e.dead)) G.enemies = G.enemies.filter((e) => !e.dead);
    G.waveMinHp = Math.min(G.waveMinHp ?? 1, Math.max(0, G.probe.hp / s.maxHp));
    if (G.probe.hp <= 0) { probeBreaks(G); return; }
    stepComet(G, dt);
    stepResearch(G, dt);
    // automation
    if (G.legacy.L_autocast && G.auto.cast) for (const a of ABILITIES) if (S(G).ab[a.id] && G.ab[a.id] <= 0 && worthCasting(G, a.id)) cast(G, a.id);
    G.win.t += dt;
    if (G.win.t >= 5) {
        const k = G.rate.n ? 0.25 : 1;
        G.rate.n += ((G.run.earned - G.win.n) / G.win.t - G.rate.n) * k;
        G.rate.x += ((G.run.xp - G.win.x) / G.win.t - G.rate.x) * k;
        G.rate.d += ((G.run.data - G.win.d) / G.win.t - G.rate.d) * k;
        G.win = { t: 0, n: G.run.earned, x: G.run.xp, d: G.run.data };
        if (G.legacy.L_autobuy && G.auto.buy) autoBuy(G);
    }
    G.protoT -= dt;
    if (G.protoT <= 0) { G.protoT = 1; stepProtocols(G); }
}

/** Don't waste a strike on an empty field. */
export function worthCasting(G, id) {
    const n = G.enemies.length;
    if (id === 'orbital') return n >= 6 || G.enemies.some((e) => e.boss);
    if (id === 'emp') return n >= 12 || G.enemies.some((e) => e.boss && Math.hypot(e.x, e.y) < 6);
    if (id === 'overdrive') return n >= 8 || G.enemies.some((e) => e.boss);
    if (id === 'surge') return n >= 15;
    return true;
}

function autoBuy(G) {
    for (let i = 0; i < 20; i++) {
        let best = null, bc = Infinity;
        for (const id in UPGRADE_BY_ID) { const c = upCost(G, id); if (c < bc && (G.up[id] | 0) < UPGRADE_BY_ID[id].max) { bc = c; best = id; } }
        if (!best || bc > G.nanites * 0.5) break;
        act(G, { t: 'buy', id: best });
    }
}

// ------------------------------------------------------------------ prices
export const upCost = (G, id) => { const u = UPGRADE_BY_ID[id]; return cost(u.base, u.growth, G.up[id] | 0); };
export const droneBuyCost = (G, id) => { const D = DRONE_BY_ID[id]; return D.buy * Math.pow(D.buyGrowth, G.drones[id]?.n | 0); };
export const droneLvlCost = (G, id) => { const D = DRONE_BY_ID[id]; return cost(D.lvl, D.lvlGrowth, G.drones[id]?.lvl | 0); };
export const legacyCost = (G, id) => { const L = LEGACY_BY_ID[id]; return Math.ceil(cost(L.base, L.growth, G.legacy[id] | 0)); };
export const droneCount = (G) => Object.values(G.drones).reduce((a, d) => a + (d.n | 0), 0);
export const deployedCount = (G) => Object.values(G.defenders).filter((d) => d.deployed).length;
export const defPoints = (d) => d.lvl - Object.values(d.tree).reduce((a, b) => a + b, 0);
export const launchCores = (G) => Math.floor((4 + 2 * G.planet + Math.max(0, G.maxWave - WAVE.takeover) * 0.4 + G.life.bosses * 0) * (1 + 0.12 * (G.research.r_seed?.lvl | 0)));
export const droneUnlocked = (G, id) => G.life.bestWave >= DRONE_BY_ID[id].unlock;
export const skillOpen = (G, id) => { const k = SKILL_BY_ID[id]; return !k.req || (G.skills[k.req] | 0) > 0; };
export const activeResearch = (G) => Object.values(G.research).filter((r) => r.t > 0).length;

// ------------------------------------------------------------------ taps
export const comboMul = (G) => 1 + (G.combo || 0) * TAP.per;

/** One tap or click: it always pays nanites, and zaps the nearest creature within reach of the point. */
function tap(G, x, y, auto) {
    const s = S(G);
    if (!auto) {
        G.combo = Math.min(s.comboMax, (G.combo || 0) + 1);
        G.comboT = TAP.hold;
        G.life.maxCombo = Math.max(G.life.maxCombo | 0, Math.floor(G.combo));
        G.life.clicks = (G.life.clicks | 0) + 1;
    }
    const mul = auto ? 1 : comboMul(G);
    const crit = G.rng() < s.tapCrit;
    const n = (waveScale(G).reward * s.tapValue + s.tapFlat) * s.nanite * mul * (auto ? TAP.autoValue : 1) * (crit ? TAP.critMul : 1) * (G.buffs.surge > 0 ? 3 : 1);
    G.nanites += n;                // not in run.earned: the offline rate must not pay back a burst of tapping
    G.life.tapNanites = (G.life.tapNanites || 0) + n;
    let best = null, bd = 1e9;
    for (const e of G.enemies) {
        if (e.dead) continue;
        const d = (e.x - x) ** 2 + (e.y - y) ** 2, r = TAP.reach + e.size * 0.6;
        if (d < r * r && d < bd) { bd = d; best = e; }
    }
    if (best) {
        hurt(G, best, s.dmg * s.tapMul * mul * (crit ? TAP.critMul : 1) * (auto ? TAP.autoDmg : 1), 'kinetic', 'tap');
        emit(G, { type: 'tap', x: best.x, y: best.y, crit, auto });
    }
    emit(G, { type: 'click', x, y, n, crit, auto, combo: Math.floor(G.combo || 0), hit: !!best, tx: best ? best.x : x, ty: best ? best.y : y });
}

function stepTaps(G, dt) {
    if (G.comboT > 0) G.comboT -= dt;
    else if (G.combo > 0) G.combo = Math.max(0, G.combo - TAP.decay * dt);
    const s = S(G);
    if (!s.autoTap) return;
    G.autoT = (G.autoT || 0) + s.autoTap * dt;
    while (G.autoT >= 1) {
        G.autoT -= 1;
        // the auto-tapper aims at whatever is closest to the probe, or taps the probe itself
        let best = null, bd = 1e9;
        for (const e of G.enemies) { if (e.dead) continue; const d = e.x * e.x + e.y * e.y; if (d < bd) { bd = d; best = e; } }
        tap(G, best ? best.x : 0, best ? best.y : -0.8, true);
    }
}

// ------------------------------------------------------------------ commands
const no = (why) => ({ ok: false, why });
const yes = { ok: true };

export function act(G, cmd) {
    const s = S(G);
    switch (cmd.t) {
        case 'tap': {
            if (G.broken > 0) return no('broken');
            if (G.comet && Math.hypot(G.comet.x - cmd.x, G.comet.y - cmd.y) < COMET.r) { catchComet(G); return yes; }
            if (G.probe.tapCd > 0) return no('cooldown');
            G.probe.tapCd = TAP.cd;
            tap(G, cmd.x, cmd.y, false);
            return yes;
        }
        case 'buy': {
            const u = UPGRADE_BY_ID[cmd.id];
            if (!u) return no('unknown');
            let n = 0;
            const times = cmd.n === 'max' ? 500 : (cmd.n | 0) || 1;
            while (n < times && (G.up[u.id] | 0) < u.max && G.nanites >= upCost(G, u.id)) { G.nanites -= upCost(G, u.id); G.up[u.id] = (G.up[u.id] | 0) + 1; n++; }
            if (!n) return no('nanites');
            G.life.buys = (G.life.buys | 0) + n;
            dirty(G);
            if (u.id === 'u_hp') G.probe.hp = Math.min(S(G).maxHp, G.probe.hp + S(G).maxHp * 0.1);   // and a small patch-up
            emit(G, { type: 'buy', id: u.id, n });
            return yes;
        }
        case 'skill': {
            const k = SKILL_BY_ID[cmd.id];
            if (!k) return no('unknown');
            if ((G.skills[k.id] | 0) >= k.max) return no('max');
            if (!skillOpen(G, k.id)) return no('locked');
            if (G.sp < k.cost) return no('points');
            G.sp -= k.cost;
            G.skills[k.id] = (G.skills[k.id] | 0) + 1;
            G.life.skillRanks = (G.life.skillRanks | 0) + 1;
            dirty(G);
            emit(G, { type: 'skill', id: k.id });
            return yes;
        }
        case 'respec': {
            let back = 0;
            for (const id in G.skills) back += (G.skills[id] - (id === 'a_orbital' ? 1 : 0)) * SKILL_BY_ID[id].cost;
            G.sp += back;
            G.skills = { a_orbital: 1 };
            dirty(G);
            emit(G, { type: 'respec' });
            return yes;
        }
        case 'drone': {
            const D = DRONE_BY_ID[cmd.id];
            if (!D || !droneUnlocked(G, D.id)) return no('locked');
            if (droneCount(G) >= s.droneCap) return no('cap');
            const c = droneBuyCost(G, D.id);
            if (G.nanites < c) return no('nanites');
            G.nanites -= c;
            G.drones[D.id] = G.drones[D.id] || { n: 0, lvl: 0 };
            G.drones[D.id].n++;
            G.life.recruits = (G.life.recruits | 0) + 1;
            syncUnits(G);
            emit(G, { type: 'recruit', id: D.id });
            return yes;
        }
        case 'droneLvl': {
            const D = DRONE_BY_ID[cmd.id];
            if (!D || !G.drones[D.id]?.n) return no('none');
            let n = 0;
            const times = cmd.n === 'max' ? 500 : 1;
            while (n < times && G.nanites >= droneLvlCost(G, D.id)) { G.nanites -= droneLvlCost(G, D.id); G.drones[D.id].lvl++; n++; }
            if (!n) return no('nanites');
            emit(G, { type: 'buy', id: D.id, n });
            return yes;
        }
        case 'deploy': {
            const d = G.defenders[cmd.id];
            if (!d) return no('unknown');
            const on = cmd.on ?? !d.deployed;
            if (on && !d.deployed && deployedCount(G) >= s.slots) return no('slots');
            d.deployed = on;
            syncUnits(G);
            emit(G, { type: 'deploy', id: cmd.id, on });
            return yes;
        }
        case 'deftree': {
            const d = G.defenders[cmd.id], node = DEF_TREE.find((x) => x.id === cmd.node);
            if (!d || !node) return no('unknown');
            if ((d.tree[node.id] | 0) >= node.max) return no('max');
            if (node.need && d.lvl < node.need) return no('level');
            if (defPoints(d) <= 0) return no('points');
            d.tree[node.id] = (d.tree[node.id] | 0) + 1;
            dirty(G);
            emit(G, { type: 'deftree', id: cmd.id, node: node.id });
            return yes;
        }
        case 'research': {
            const R = RESEARCH_BY_ID[cmd.id];
            if (!R) return no('unknown');
            const r = G.research[R.id] || { lvl: 0, t: 0 };
            if (r.t > 0) return no('running');
            if (r.lvl >= R.max) return no('max');
            if (activeResearch(G) >= s.labs) return no('labs');
            const c = researchCost(r.lvl);
            if (G.data < c) return no('data');
            G.data -= c;
            r.t = researchTime(r.lvl);
            G.research[R.id] = r;
            emit(G, { type: 'study', id: R.id });
            return yes;
        }
        case 'legacy': {
            const L = LEGACY_BY_ID[cmd.id];
            if (!L) return no('unknown');
            if ((G.legacy[L.id] | 0) >= L.max) return no('max');
            const c = legacyCost(G, L.id);
            if (G.cores < c) return no('cores');
            G.cores -= c;
            G.legacy[L.id] = (G.legacy[L.id] | 0) + 1;
            if (L.id === 'L_sp') G.sp += 2;
            dirty(G);
            emit(G, { type: 'legacy', id: L.id });
            return yes;
        }
        case 'cast': {
            if (!s.ab[cmd.id]) return no('locked');
            if (G.ab[cmd.id] > 0) return no('cooldown');
            return cast(G, cmd.id, cmd.x != null ? { x: cmd.x, y: cmd.y } : null) ? yes : no('nothing');
        }
        case 'toggle': {
            if (cmd.key === 'advance') G.advance = !G.advance;
            else if (cmd.key === 'cast') G.auto.cast = !G.auto.cast;
            else if (cmd.key === 'buy') G.auto.buy = !G.auto.buy;
            else return no('unknown');
            return yes;
        }
        case 'launch': {
            if (!G.taken) return no('not yet');
            const c = launchCores(G);
            G.cores += c;
            G.life.launches++;
            const from = G.planet;
            G.planet++;
            freshRun(G, 1 + 5 * (G.legacy.L_start | 0));
            emit(G, { type: 'launch', from, to: G.planet, cores: c });
            return yes;
        }
        default: return no('unknown');
    }
}

// ------------------------------------------------------------------ away
/** Pay for time away at the recent rates. Research keeps running at full speed; fallen units rise. */
export function offline(G, seconds) {
    const s = S(G);
    if (!(seconds >= OFFLINE.minS)) return null;
    const sec = Math.min(seconds, s.offCap);
    // the Excavator and the Auto-Tapper work at full rate while away; the rest at the offline efficiency
    const nan = (G.rate.n * s.offEff + s.rig * waveScale(G).reward * s.nanite
        + s.autoTap * TAP.autoValue * (waveScale(G).reward * s.tapValue + s.tapFlat) * s.nanite) * sec;
    const xp = G.rate.x * s.offEff * sec;
    const data = G.rate.d * s.offEff * sec;
    G.nanites += nan;
    G.data += data;
    const lv0 = G.level;
    gainXp(G, xp / s.xp);
    const done = [];
    for (const id in G.research) {
        const r = G.research[id];
        if (r.t > 0) { r.t -= sec; if (r.t <= 0) { r.t = 0; r.lvl++; G.life.research++; done.push(id); } }
    }
    for (const u of G.units) if (u.down > 0) u.down = 0.01;
    for (const k in G.ab) G.ab[k] = Math.max(0, G.ab[k] - sec);
    G.life.awayS += sec;
    G.cometT = Math.min(G.cometT, 8);
    dirty(G);
    G.probe.hp = S(G).maxHp;
    const sum = { seconds, paid: sec, nanites: nan, xp, data, levels: G.level - lv0, research: done };
    emit(G, { type: 'away', ...sum });
    return sum;
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, _s, _dirty, bossDown, pendingMites, ...rest } = G;
    const out = JSON.parse(JSON.stringify(rest, (k, v) => (v === Infinity ? 1e300 : v)));
    out.rngState = rng.state();
    return out;
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [], bossDown: null, pendingMites: 0 };
    G.rng.setState(rngState);
    G.life = { ...LIFE, ...G.life };
    G.combo = G.combo || 0; G.comboT = G.comboT || 0; G.autoT = G.autoT || 0; G.broken = G.broken || 0;
    for (const id in G.defenders) if (!BOSS_BY_ID[id]) delete G.defenders[id];
    derive(G);
    return G;
}

export { S, derive };
