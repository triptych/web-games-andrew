// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive step() directly.
//
// World: the courier rides along +dist. x is sideways (left negative), h is height above the road.
// A district runs from dist 0 to District.length, then its boss rolls in; beating it clears the district.

import {
    ROAD, SIDE_X, PLAYER, THROW, COMBO, SPAWN_AHEAD, KEEP_BEHIND, BOSS, SCORE, KINDS,
} from '../config.js';
import { makeRng } from '../rng.js';
import { DISTRICTS } from './data/districts.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const LANES = ROAD.lanes;

export const multOf = (combo) => Math.min(COMBO.maxMult, 1 + Math.floor(combo / 3));

export function newGame(seed = 1, district = 0) {
    const G = {
        v: 1,
        seed,
        rng: makeRng(seed),
        t: 0,
        mode: 'run',               // run | boss | clear | dead | won
        district: 0,
        score: 0,
        cpScore: 0,                // score at the start of this district, restored on a retry
        hearts: PLAYER.hearts,
        events: [],                // { type, ... } since the last drain; never saved
    };
    startDistrict(G, district, true);
    return G;
}

/** Reset the road for district `idx`. A retry keeps the checkpoint score; moving on keeps what was earned. */
export function startDistrict(G, idx, fresh = false) {
    const D = DISTRICTS[idx];
    G.district = idx;
    G.mode = 'run';
    G.dist = 0;
    G.speed = D.speed * 0.6;
    G.p = { x: 0, vx: 0, h: 0, vy: 0, air: 0, tricked: false, tricks: 0, invuln: 0, stumble: 0, oil: 0, cd: 0, lean: 0 };
    if (fresh) G.score = 0;
    G.cpScore = G.score;
    G.hearts = fresh ? PLAYER.hearts : Math.min(PLAYER.maxHearts, Math.max(G.hearts, PLAYER.hearts - 1) + 1);
    G.ammo = PLAYER.ammoStart;
    G.combo = 0;
    G.bestCombo = 0;
    G.heat = 0;
    G.delivered = 0;
    G.perfects = 0;
    G.missed = 0;
    G.crashes = 0;
    G.coins = 0;
    G.houses = [];
    G.hazards = [];
    G.pickups = [];
    G.shots = [];
    G.boss = null;
    G.nextRow = 40;
    G.nextHouse = [10, 20];        // per side: next z to place a house
    G.rowCount = 0;
    G.sinceBox = 0;
    G.sinceHeart = 0;
    G.nextId = 1;
    G.stars = 0;
    G.clearT = 0;
    G.events.push({ type: 'district', index: idx });
}

/** Back to the start of the current district after running out of hearts. */
export function retryDistrict(G) {
    G.score = G.cpScore;
    startDistrict(G, G.district, true);
    G.score = G.cpScore;
}

export function nextDistrict(G) {
    if (G.district + 1 >= DISTRICTS.length) { G.mode = 'won'; return false; }
    startDistrict(G, G.district + 1);
    return true;
}

const id = (G) => G.nextId++;

// ---------------------------------------------------------------------------- spawning

function pickWeighted(rng, mix) {
    let total = 0;
    for (const k in mix) total += mix[k];
    let r = rng() * total;
    for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
    return 'cone';
}

function addHaz(G, kind, x, z, extra = {}) {
    G.hazards.push({ id: id(G), kind, x, z, vz: 0, dead: false, passed: false, ...extra });
}

function spawnRow(G, D) {
    const rng = G.rng;
    const z = G.nextRow;
    const row = ++G.rowCount;
    const kind = pickWeighted(rng, D.mix);
    const free = rng.int(0, 2);                       // the lane this row always leaves open
    const others = [0, 1, 2].filter((l) => l !== free);
    if (kind === 'cone') {
        const n = rng() < 0.45 ? 2 : 1;
        const lanes = n === 2 ? others : [others[rng.int(0, 1)]];
        for (const l of lanes) addHaz(G, rng() < 0.5 ? 'cone' : 'barrel', LANES[l], z);
    } else if (kind === 'car') {
        const l = rng.int(0, 2);
        const moving = D.speed > 26 && rng() < 0.5;
        addHaz(G, 'car', LANES[l], z, { vz: moving ? D.speed * 0.38 : 0, tint: rng.int(0, 5) });
    } else if (kind === 'wall') {
        for (const l of others) addHaz(G, 'car', LANES[l], z, { tint: rng.int(0, 5) });
    } else if (kind === 'truck') {
        addHaz(G, 'truck', LANES[rng.int(0, 2)], z, { tint: rng.int(0, 5) });
    } else if (kind === 'ramp') {
        const l = rng.int(0, 2);
        addHaz(G, 'ramp', LANES[l], z);
        // a gap of coins in the air-time beyond it
        for (let i = 0; i < 4; i++) G.pickups.push({ id: id(G), kind: 'coin', x: LANES[l], z: z + 8 + i * 3.2, y: 2.4 });
    } else if (kind === 'oil') {
        const l = rng.int(0, 2);
        addHaz(G, 'oil', LANES[l], z);
        if (rng() < 0.5) addHaz(G, 'cone', LANES[others[rng.int(0, 1)]], z + 3);
    } else if (kind === 'coins') {
        const l = rng.int(0, 2);
        for (let i = 0; i < 5; i++) G.pickups.push({ id: id(G), kind: 'coin', x: LANES[l], z: z + i * 2.6, y: 0.9 });
    }
    // ammo is a resource: a pizza stack at least every few rows, a heart now and then
    G.sinceBox++; G.sinceHeart++;
    if (G.sinceBox >= 3 || (rng() < 0.18 && G.sinceBox >= 2)) {
        G.sinceBox = 0;
        const l = rng.int(0, 2);
        const blocked = G.hazards.some((h) => Math.abs(h.z - (z + 8)) < 4 && Math.abs(h.x - LANES[l]) < 1.4);
        G.pickups.push({ id: id(G), kind: 'box', x: LANES[blocked ? free : l], z: z + 8, y: 0.8 });
    }
    if (G.sinceHeart >= 14 && G.hearts < PLAYER.maxHearts) {
        G.sinceHeart = 0;
        G.pickups.push({ id: id(G), kind: 'heart', x: LANES[free], z: z + 14, y: 0.9 });
    }
    const gap = rng.range(D.rowSec[0], D.rowSec[1]) * D.speed;
    G.nextRow = z + gap;
}

function spawnHouse(G, D, side) {
    const rng = G.rng;
    const si = side < 0 ? 0 : 1;
    const z = G.nextHouse[si];
    G.houses.push({
        id: id(G), side, x: side * SIDE_X, z,
        want: rng() < D.orderChance, done: false, claimed: false, missed: false, tint: rng.int(0, 5),
    });
    G.nextHouse[si] = z + rng.range(D.houseGap[0], D.houseGap[1]) * 1.9;
}

// ---------------------------------------------------------------------------- the step

/** Advance one fixed step. inp = { x, a, b }: x in [-1, 1], a = throw pressed, b = ollie pressed (both edges). */
export function step(G, inp, dt) {
    if (G.mode === 'dead' || G.mode === 'won') return;
    if (G.mode === 'clear') { G.clearT += dt; return; }
    const D = DISTRICTS[G.district];
    const p = G.p;
    G.t += dt;

    // ---- timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.stumble = Math.max(0, p.stumble - dt);
    p.oil = Math.max(0, p.oil - dt);
    p.cd = Math.max(0, p.cd - dt);
    if (G.heat > 0) {
        G.heat -= dt;
        if (G.heat <= 0) { G.heat = 0; G.events.push({ type: 'heatEnd' }); }
    }

    // ---- forward speed eases toward its target
    let target = D.speed * (G.heat > 0 ? COMBO.heatSpeed : 1) * (p.stumble > 0 ? 0.55 : 1);
    if (G.mode === 'boss') target *= BOSS.speedMul;
    G.speed += (target - G.speed) * Math.min(1, 6 * dt);
    G.dist += G.speed * dt;

    // ---- sideways
    const rate = p.oil > 0 ? PLAYER.steerOil : PLAYER.steer;
    const want = clamp(inp.x, -1, 1) * PLAYER.lateral;
    p.vx += (want - p.vx) * Math.min(1, rate * dt);
    p.x = clamp(p.x + p.vx * dt, -ROAD.half + 0.35, ROAD.half - 0.35);
    p.lean = p.vx / PLAYER.lateral;

    // ---- up and down
    if (inp.b) {
        if (p.h <= 0.001 && p.vy <= 0) {
            p.vy = PLAYER.jump; p.air = 0; p.tricked = false; G.events.push({ type: 'ollie' });
        } else if (p.h > 1.2 && !p.tricked && p.air > 0.18) {
            p.tricked = true; p.tricks++;
            G.score += SCORE.trick * multOf(G.combo);
            G.events.push({ type: 'trick', n: p.tricks, pts: SCORE.trick * multOf(G.combo) });
        }
    }
    if (p.h > 0 || p.vy > 0) {
        p.air += dt;
        p.vy -= PLAYER.gravity * dt;
        p.h += p.vy * dt;
        if (p.h <= 0) {
            p.h = 0; p.vy = 0;
            G.events.push({ type: 'land', big: p.air > 0.8, tricks: p.tricks });
            p.air = 0; p.tricks = 0; p.tricked = false;
        }
    }

    // ---- spawn the road ahead
    if (G.mode === 'run') {
        while (G.nextRow < G.dist + SPAWN_AHEAD) spawnRow(G, D);
        for (const side of [-1, 1]) {
            const si = side < 0 ? 0 : 1;
            while (G.nextHouse[si] < G.dist + SPAWN_AHEAD) spawnHouse(G, D, side);
        }
    }

    // ---- throwing
    if (inp.a && p.cd <= 0) throwPizza(G, D);

    // ---- pizzas in flight
    for (const s of G.shots) {
        s.t += dt;
        if (s.kind === 'order') {
            if (s.t >= s.T) { s.done = true; deliver(G, s); }
        } else {
            s.z += (G.speed + THROW.bossShotSpeed) * dt;
            const b = G.boss;
            if (b && b.state === 'fight' && !s.done && s.z >= b.z - 1.4 && Math.abs(s.x - b.x) < BOSS.w) {
                s.done = true;
                hitBoss(G, s);
            }
            if (s.t > 2.2) s.done = true;
        }
    }
    G.shots = G.shots.filter((s) => !s.done);

    // ---- road objects
    for (const h of G.hazards) {
        if (h.vz) h.z += h.vz * dt;
        if (h.tel > 0) { h.tel -= dt; continue; }          // a torpedo still warming up is harmless
        if (h.dead) continue;
        const K = KINDS[h.kind];
        const dz = Math.abs(h.z - G.dist);
        const dx = Math.abs(h.x - p.x);
        if (dz < K.l + 0.35 && dx < K.w + PLAYER.radius * 0.7) touch(G, h, K);
        else if (!h.passed && h.z < G.dist - K.l) {
            h.passed = true;
            if (!K.flat && dx < K.w + 1.5 && dx >= K.w + PLAYER.radius * 0.7 && G.mode !== 'dead') {
                G.score += SCORE.near; G.events.push({ type: 'near', x: h.x, z: h.z });
            }
        }
        if (G.mode === 'dead') return;
    }
    for (const q of G.pickups) {
        if (q.got) continue;
        if (Math.abs(q.z - G.dist) < 1.3 && Math.abs(q.x - p.x) < 1.2 && Math.abs((q.y || 0.8) - 0.5 - p.h) < 1.9) {
            q.got = true;
            if (q.kind === 'coin') { G.score += SCORE.coin * multOf(G.combo); G.coins++; }
            else if (q.kind === 'box') G.ammo = Math.min(PLAYER.ammoMax, G.ammo + 3);
            else if (q.kind === 'heart') G.hearts = Math.min(PLAYER.maxHearts, G.hearts + 1);
            G.events.push({ type: 'pickup', kind: q.kind, x: q.x, z: q.z, y: q.y || 0.8 });
        }
    }
    for (const h of G.houses) {
        if (h.want && !h.done && !h.claimed && !h.missed && h.z < G.dist - 4) {
            h.missed = true; G.missed++;
            if (G.combo > 0) G.events.push({ type: 'comboLost', combo: G.combo });
            G.combo = 0;
            G.events.push({ type: 'missed', x: h.x, z: h.z });
        }
    }

    // ---- tidy up what is far behind
    const cut = G.dist - KEEP_BEHIND;
    if (G.hazards.length) G.hazards = G.hazards.filter((h) => h.z > cut && !(h.dead && h.z < G.dist + 1));
    if (G.pickups.length) G.pickups = G.pickups.filter((q) => q.z > cut && !q.got);
    if (G.houses.length) G.houses = G.houses.filter((h) => h.z > cut);

    // ---- the boss
    if (G.mode === 'run' && G.dist >= D.length) startBoss(G, D);
    if (G.boss) stepBoss(G, D, dt);
}

// ---------------------------------------------------------------------------- rules

function throwPizza(G, D) {
    const p = G.p;
    if (G.mode === 'run') {
        if (G.ammo <= 0) { G.events.push({ type: 'dry' }); p.cd = 0.2; return; }
        let best = null, bd = Infinity;
        for (const h of G.houses) {
            if (!h.want || h.done || h.claimed || h.missed) continue;
            const ahead = h.z - G.dist;
            if (ahead < THROW.minAhead || ahead > THROW.maxAhead) continue;
            if (ahead < bd) { bd = ahead; best = h; }
        }
        if (!best) { G.events.push({ type: 'nothrow' }); p.cd = 0.12; return; }
        best.claimed = true;
        G.ammo--;
        p.cd = THROW.cooldown;
        G.shots.push({
            id: id(G), kind: 'order', t: 0, T: THROW.flight, houseId: best.id, side: best.side,
            sx: p.x, sz: G.dist, sh: p.h + 1.1, tx: best.x - best.side * 1.2, tz: best.z,
            perfect: bd >= THROW.sweetLo && bd <= THROW.sweetHi,
        });
        G.events.push({ type: 'throw', side: best.side });
    } else if (G.mode === 'boss' && G.boss && G.boss.state === 'fight') {
        p.cd = THROW.bossCooldown;
        G.shots.push({ id: id(G), kind: 'boss', t: 0, x: p.x, z: G.dist + 1.5, y: p.h + 1.1 });
        G.events.push({ type: 'throw', side: 0 });
    }
}

function deliver(G, s) {
    const h = G.houses.find((q) => q.id === s.houseId);
    if (h) h.done = true;
    G.delivered++;
    G.combo++;
    G.bestCombo = Math.max(G.bestCombo, G.combo);
    const mult = multOf(G.combo);
    const pts = (SCORE.deliver + (s.perfect ? SCORE.perfect : 0)) * mult;
    G.score += pts;
    if (s.perfect) G.perfects++;
    G.events.push({ type: 'deliver', x: s.tx, z: s.tz, perfect: s.perfect, pts, combo: G.combo, mult, side: s.side });
    if (G.combo % COMBO.heatEvery === 0) {
        G.heat = COMBO.heatTime;
        G.events.push({ type: 'heat' });
    }
}

function touch(G, h, K) {
    const p = G.p;
    if (h.kind === 'ramp') {
        if (!h.used && p.h < 0.8) {
            h.used = true; p.vy = PLAYER.rampJump; p.air = 0; p.tricked = false;
            G.events.push({ type: 'ramp', x: h.x, z: h.z });
        }
        return;
    }
    if (h.kind === 'oil') {
        if (!h.used) { h.used = true; p.oil = 1.3; G.events.push({ type: 'slip', x: h.x, z: h.z }); }
        return;
    }
    // something solid
    if (G.heat > 0) {
        h.dead = true; G.score += SCORE.smash * multOf(G.combo);
        G.events.push({ type: 'smash', kind: h.kind, x: h.x, z: h.z, tint: h.tint });
        return;
    }
    if (K.low && p.h > K.h - 0.1) {
        if (!h.hopped) { h.hopped = true; G.score += SCORE.hop; G.events.push({ type: 'hop', x: h.x, z: h.z }); }
        return;
    }
    if (p.invuln > 0) return;
    h.dead = true;
    G.hearts--;
    G.crashes++;
    if (G.combo > 0) G.events.push({ type: 'comboLost', combo: G.combo });
    G.combo = 0;
    p.invuln = PLAYER.invuln;
    p.stumble = PLAYER.stumble;
    G.events.push({ type: 'crash', kind: h.kind, x: h.x, z: h.z, tint: h.tint, hearts: G.hearts });
    if (G.hearts <= 0) {
        G.mode = 'dead';
        G.events.push({ type: 'over', score: G.score, district: G.district });
    }
}

// ---------------------------------------------------------------------------- bosses

function startBoss(G, D) {
    G.mode = 'boss';
    // the road ahead empties: the fight is lane-dodging, not an obstacle course
    G.hazards = G.hazards.filter((h) => h.z < G.dist + 4);
    G.pickups = G.pickups.filter((q) => q.z < G.dist + 4);
    G.shots = G.shots.filter((s) => s.kind === 'order');
    G.boss = {
        name: D.boss.name, hp: D.boss.hp, max: D.boss.hp,
        x: 0, z: G.dist + 70, state: 'enter', t: 0, cd: 1.6, flash: 0, phase: 1, queue: [], warns: [], pat: 0,
    };
    G.events.push({ type: 'bossstart', index: G.district, name: D.boss.name });
}

function stepBoss(G, D, dt) {
    const b = G.boss;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    if (b.state === 'enter') {
        const k = Math.min(1, b.t / BOSS.enterTime);
        b.z = G.dist + 70 + (BOSS.ahead - 70) * (k * (2 - k));
        if (k >= 1) { b.state = 'fight'; b.t = 0; G.events.push({ type: 'bossfight' }); }
        return;
    }
    if (b.state === 'dying') {
        b.z = G.dist + BOSS.ahead + b.t * 4;
        if (b.t > 1.6) { finishDistrict(G, D); }
        return;
    }
    // fighting: hold station ahead, weave side to side, throw volleys
    b.z = G.dist + BOSS.ahead;
    b.phase = b.hp <= b.max / 2 ? 2 : 1;
    b.x = Math.sin(b.t * (0.9 + 0.35 * b.phase)) * 2.2;
    for (const q of b.queue) q.t -= dt;
    for (const q of b.queue) {
        if (q.t <= 0) {
            addHaz(G, q.kind, q.x, b.z - 2, { vz: q.kind === 'torp' ? -BOSS.torpSpeed : -6, tel: 0, tint: q.tint || 0 });
            G.events.push({ type: 'torp', x: q.x });
        }
    }
    b.queue = b.queue.filter((q) => q.t > 0);
    b.warns = b.queue.map((q) => ({ x: q.x, t: q.t }));
    b.cd -= dt;
    if (b.cd <= 0) {
        const pats = D.boss.patterns;
        const pat = pats[b.pat++ % pats.length];
        const rng = G.rng;
        const free = rng.int(0, 2);
        const others = [0, 1, 2].filter((l) => l !== free);
        const W = BOSS.warn;
        if (pat === 'single') b.queue.push({ kind: 'torp', x: LANES[rng.int(0, 2)], t: W });
        else if (pat === 'double') for (const l of others) b.queue.push({ kind: 'torp', x: LANES[l], t: W });
        else if (pat === 'sweep') {
            const order = rng() < 0.5 ? [0, 1, 2] : [2, 1, 0];
            order.forEach((l, i) => { if (l !== free) b.queue.push({ kind: 'torp', x: LANES[l], t: W + i * 0.4 }); });
        } else if (pat === 'rush') {
            for (const l of others) b.queue.push({ kind: 'torp', x: LANES[l], t: W });
            b.queue.push({ kind: 'car', x: LANES[free], t: W + 1.1, tint: rng.int(0, 5) });
            b.queue.push({ kind: 'torp', x: LANES[others[0]], t: W + 1.1 });
        }
        for (const q of b.queue) q.t = Math.max(q.t, 0.05);
        b.cd = D.boss.interval * (b.phase === 2 ? 0.8 : 1);
        G.events.push({ type: 'volley', pat });
    }
    // the occasional box keeps the courier stocked with nothing to spend it on: boss pizzas are free
}

function hitBoss(G) {
    const b = G.boss;
    b.hp--;
    b.flash = 0.18;
    G.score += 50 * multOf(G.combo);
    G.events.push({ type: 'bosshit', hp: b.hp, max: b.max, x: b.x, z: b.z });
    if (b.hp <= 0) {
        b.state = 'dying'; b.t = 0;
        G.hazards = [];
        b.queue = []; b.warns = [];
        G.score += SCORE.boss;
        G.events.push({ type: 'bossdown', x: b.x, z: b.z });
    }
}

function finishDistrict(G, D) {
    const lastD = G.district === DISTRICTS.length - 1;
    G.stars = 1 + (G.delivered >= D.quota ? 1 : 0) + (G.crashes === 0 ? 1 : 0);
    G.score += SCORE.clear + (G.stars - 1) * 500;
    G.mode = lastD ? 'won' : 'clear';
    G.clearT = 0;
    G.boss = null;
    G.events.push({ type: lastD ? 'win' : 'clear', stars: G.stars, delivered: G.delivered, quota: D.quota, score: G.score, district: G.district });
}

// ---------------------------------------------------------------------------- saves

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.hazards) || typeof d.district !== 'number') throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}
