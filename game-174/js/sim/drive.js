// One leg on the road: the car, the roof gun, the dead, pickups and wrecks. Pure.
//
// Everything lives in road coordinates: s metres along the leg, d metres to the right of the
// centre line. The view turns (s, d) into world positions through track.js.

import { ROAD, CAR, GUN, ENEMY, PICKUP, DANGER, FINAL, HOURS_PER_SECOND, PLOW_REDUCE, HEART, HOLE, GATE, RAIL } from '../config.js';
import { mix } from '../rng.js';
import { makeTrack, curvAt, bridgeAt } from './track.js';
import { maxFuel, maxHull, maxAmmo, vmax, accel, gunRate, gunTurn, armorMul, lvl, gunRange, phaseOf, darkness } from './car.js';
import { CARGO } from './data/story.js';

export const GUN_MODES = ['auto', 'guard', 'off'];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const HAUNTED = { forest: 1, coast: 0.8, ruins: 0.55, wastes: 0.35, desert: 0.25, choir: 0 };

/** The road object for the current leg (rebuilt from its seed, never saved). */
export function trackOf(G) {
    const D = G.drive;
    if (!D) return null;
    if (!D._track || D._track.seed !== D.seed) {
        Object.defineProperty(D, '_track', { value: makeTrack(D.seed, D.len, D.biome), writable: true, enumerable: false, configurable: true });
    }
    return D._track;
}

export function startLeg(G, edge, from, to) {
    const rng = G.rng;
    const danger = clamp(edge.danger + G.chapter * 0.04, 0, 1);
    const wet = { coast: 0.55, forest: 0.45, ruins: 0.3, wastes: 0.25, desert: 0, choir: 0.2 }[edge.biome];
    const r = rng();
    const weather = edge.biome === 'desert' ? (r < 0.5 ? 'dust' : 'clear')
        : edge.biome === 'choir' ? 'ash'
            : r < wet ? 'rain' : r < wet + 0.25 ? 'fog' : edge.biome === 'ruins' && r < 0.85 ? 'ash' : 'clear';
    const D = G.drive = {
        edge: edge.id, from, to, len: edge.len, biome: edge.biome, danger, weather,
        seed: mix(G.world.seed, edge.id, 31),
        car: { s: 6, d: 1.6, a: 0, v: 4, steer: 0, thr: 0 },
        tur: { ang: 0, cd: 0, tid: 0 },
        ents: [], obs: [], picks: [], holes: [], rough: [], gates: [], nextId: 1, t: 0, skid: 0, skidCd: 0,
        runnerT: lerp(DANGER.runnerEvery[0], DANGER.runnerEvery[1], danger) * rng.range(0.6, 1.2),
        wraithT: rng.range(8, 20), droneT: rng.range(6, 14),
        flags: {}, scrapeCd: 0, dryCd: 0, hitCd: 0, final: edge.biome === 'choir',
        // every failed run at the Choir, Ivy jams a little more of it from the inside
        ease: edge.biome === 'choir' ? Math.max(FINAL.easeMin, 1 - (G.choirTries || 0) * FINAL.easePerTry) : 1,
        story: [],
    };
    populate(G, D);
    G.events.push({ type: 'leg', from, to, biome: D.biome, weather, final: D.final });
    return D;
}

function addEnt(D, type, s, d, extra = {}) {
    const def = ENEMY[type];
    const e = { id: D.nextId++, type, s, d, hp: def.hp, vs: 0, vd: 0, cd: 0, wake: false, ph: (D.nextId * 0.37) % 6.28, ...extra };
    D.ents.push(e);
    return e;
}

/** Roadside groups, wrecks and pickups placed along the whole leg at the start. */
function populate(G, D) {
    const rng = G.rng, L = D.len, dg = D.danger;
    const every = D.final ? FINAL.groupEvery / D.ease : lerp(DANGER.groupEvery[0], DANGER.groupEvery[1], dg);
    let hordeDone = false;
    // the dead don't gather on the tight bends or the bridges: the road is trouble enough there
    const T = trackOf(G);
    const twisty = (s) => T.segs.some((g) => g.kind !== 'esses' && s > g.s0 - 40 && s < g.s1 + 25) || T.bridges.some((b) => s > b.s0 - 20 && s < b.s1 + 20);
    for (let s = 200 + rng() * every; s < L - 150; s += every * rng.range(0.6, 1.4)) {
        if (!D.final && twisty(s)) continue;
        const size = Math.round(lerp(DANGER.groupSize[0], DANGER.groupSize[1], dg * rng.range(0.6, 1.2)));
        const roll = rng();
        if (D.final) {
            if (roll < FINAL.sentinel * D.ease) addEnt(D, 'sentinel', s, rng.range(-3, 3));
            else for (let i = 0; i < size; i++) addEnt(D, 'shambler', s + rng.range(-12, 12), rng.range(-ROAD.shoulder, ROAD.shoulder));
            continue;
        }
        if (!hordeDone && dg > 0.45 && roll < 0.12) {
            hordeDone = true;
            for (let i = 0; i < 9 + Math.round(dg * 6); i++) addEnt(D, 'shambler', s + rng.range(-14, 14), rng.range(-ROAD.half - 2, ROAD.half + 2), { horde: true });
            continue;
        }
        if (dg > 0.3 && roll < 0.12 + dg * 0.12) { addEnt(D, 'brute', s, rng.range(-3.5, 3.5)); continue; }
        const side = rng() < 0.5 ? -1 : 1;
        for (let i = 0; i < size; i++) {
            const onRoad = rng() < 0.25;
            addEnt(D, 'shambler', s + rng.range(-10, 10), onRoad ? rng.range(-4, 4) : side * rng.range(6, 12));
        }
    }
    const wEvery = lerp(DANGER.wreckEvery[0], DANGER.wreckEvery[1], dg);
    for (let s = 160 + rng() * wEvery; s < L - 120; s += wEvery * rng.range(0.6, 1.4)) {
        const lane = rng() < 0.5 ? -2.4 : 2.4;
        D.obs.push({ s, d: lane + rng.range(-0.8, 0.8), r: 1.6, kind: rng() < 0.75 ? 'wreck' : 'barricade', hit: 0, rot: rng.range(-0.6, 0.6) });
    }
    const pEvery = D.final ? FINAL.pickupEvery : lerp(DANGER.pickupEvery[0], DANGER.pickupEvery[1], dg);
    for (let s = 120 + rng() * pEvery; s < L - 80; s += pEvery * rng.range(0.6, 1.4)) {
        const r = rng();
        const kind = D.final ? (r < 0.2 ? 'fuel' : 'ammo') : r < 0.38 ? 'fuel' : r < 0.72 ? 'ammo' : 'scrap';
        D.picks.push({ s, d: rng.range(-4.2, 4.2), kind, taken: false });
    }
    if (!D.final) placeRoad(G, D);
    if (D.final) {
        D.wall = L - HEART.wall;
        addEnt(D, 'heart', D.wall + HEART.gap, 0);
        D.heartT = 2;
    }
}

/** The road's own trouble: gates across it and broken stretches full of holes. Then nothing else
 *  is left where it would make them unfair: no wreck on a bridge or by a gate, nothing in a gate's way. */
function placeRoad(G, D) {
    const rng = G.rng, L = D.len, T = trackOf(G);
    const straightAt = (s) => {
        for (let x = s - 30; x <= s + 30; x += 6) if (Math.abs(curvAt(T, x)) > 1 / 90) return false;
        for (const b of T.bridges) if (s > b.s0 - 30 && s < b.s1 + 30) return false;
        return true;
    };
    // gates: none on a short leg, one usually, now and then two
    const gc = GATE.chance[D.biome] || 0;
    const nGate = L < 1300 ? 0 : rng() < gc ? (rng() < gc * 0.35 ? 2 : 1) : 0;
    const kind = { ruins: 'mesh', coast: 'mesh', forest: 'wood', wastes: 'wood', desert: 'tin' }[D.biome] || 'wood';
    for (let i = 0, tries = 0; i < nGate && tries < 40; tries++) {
        const s = rng.range(300, L - 260);
        if (!straightAt(s) || D.gates.some((g) => Math.abs(g.s - s) < 320)) continue;
        D.gates.push({ s, kind, open: 0, touch: false, burst: false });
        i++;
    }
    D.gates.sort((a, b) => a.s - b.s);
    // broken road: stretches of holes, and a few loose ones anywhere
    const nRough = Math.round((HOLE.perKm[D.biome] || 0) * L / 1000 * rng.range(0.6, 1.3));
    const hole = (s) => D.holes.push({ s, d: rng.range(-ROAD.half + 0.5, ROAD.half - 0.5), r: rng.range(0.45, 0.95) });
    for (let i = 0; i < nRough; i++) {
        const s0 = rng.range(180, L - 200), len = rng.range(40, 110);
        if (D.rough.some((r) => s0 < r.s1 + 40 && s0 + len > r.s0 - 40)) continue;
        D.rough.push({ s0, s1: s0 + len });
        for (let j = 0, n = Math.round(len * HOLE.density * rng.range(0.7, 1.3)); j < n; j++) hole(s0 + rng() * len);
    }
    for (let i = 0, n = Math.round(HOLE.loose * L / 1000); i < n; i++) hole(rng.range(150, L - 150));
    D.rough.sort((a, b) => a.s0 - b.s0);
    // clear the way
    const nearGate = (s, m) => D.gates.some((g) => Math.abs(g.s - s) < m);
    D.holes = D.holes.filter((h) => !nearGate(h.s, 25) && !bridgeAt(T, h.s)).sort((a, b) => a.s - b.s);
    D.obs = D.obs.filter((o) => !nearGate(o.s, 40) && !T.bridges.some((b) => o.s > b.s0 - 8 && o.s < b.s1 + 8));
    D.picks = D.picks.filter((p) => !nearGate(p.s, 12));
    D.ents = D.ents.filter((e) => !nearGate(e.s, 30));
    for (const e of D.ents) if (bridgeAt(T, e.s)) e.d = clamp(e.d, -ROAD.half - 0.8, ROAD.half + 0.8);
}

function hurt(G, D, dmg, why) {
    if (dmg <= 0) return;
    const amount = dmg * armorMul(G);
    G.hull = Math.max(0, G.hull - amount);
    for (const c of G.cargo) if (CARGO[c.kind]?.fragile) c.cond = Math.max(0, c.cond - amount * 0.45);
    G.events.push({ type: 'hurt', dmg: amount, why });
}

/** A tip from Ivy the first time something new is on the road. Once a game; always played. */
function tip(G, id) {
    G.tips = G.tips || {};
    if (G.tips[id]) return;
    G.tips[id] = true;
    G.events.push({ type: 'radio', id });
}

function bark(G, id, once = true) {
    const D = G.drive;
    if (once) { if (D.flags[id]) return; D.flags[id] = true; }
    G.events.push({ type: 'bark', id });
}

/** Spawns that happen while driving: runners, wraiths, drones, the heart's swarm. */
function spawnLive(G, D, dt) {
    const rng = G.rng, car = D.car, dg = D.danger;
    const phase = phaseOf(G.hour);
    if (!D.final && car.s < D.len - 200) {
        D.runnerT -= dt;
        if (D.runnerT <= 0) {
            D.runnerT = lerp(DANGER.runnerEvery[0], DANGER.runnerEvery[1], dg) * rng.range(0.7, 1.3);
            const ahead = rng() < 0.7;
            addEnt(D, 'runner', car.s + (ahead ? rng.range(55, 90) : -rng.range(25, 40)), (rng() < 0.5 ? -1 : 1) * rng.range(7, 12));
        }
        const haunt = HAUNTED[D.biome] * (phase === 'night' ? 1 : phase === 'dusk' || phase === 'dawn' ? 0.6 : 0.15) * (D.weather === 'fog' ? 1.4 : 1);
        if (haunt > 0.05) {
            D.wraithT -= dt * haunt;
            if (D.wraithT <= 0) {
                D.wraithT = lerp(DANGER.wraithEvery[0], DANGER.wraithEvery[1], dg) * rng.range(0.7, 1.3);
                addEnt(D, 'wraith', car.s + rng.range(60, 100), (rng() < 0.5 ? -1 : 1) * rng.range(5, 13));
            }
        }
    }
    const drones = D.final || G.chapter >= 4;
    if (drones && car.s < D.len - (D.final ? 0 : 200)) {
        D.droneT -= dt * (D.final ? 1 : 0.4 + dg * 0.4);
        if (D.droneT <= 0) {
            D.droneT = (D.final ? FINAL.droneEvery / D.ease : lerp(DANGER.droneEvery[0], DANGER.droneEvery[1], dg)) * rng.range(0.7, 1.3);
            addEnt(D, 'drone', car.s + rng.range(70, 110), rng.range(-12, 12), { alt: 7 });
        }
    }
    if (D.final) {
        const heart = D.ents.find((e) => e.type === 'heart' && e.hp > 0);
        if (heart && heart.s - car.s < 160) {
            D.heartT -= dt;
            if (D.heartT <= 0) {
                D.heartT = HEART.droneEvery * rng.range(0.8, 1.2);
                addEnt(D, 'drone', heart.s - 4, rng.range(-6, 6), { alt: 9 });
            }
        }
    }
}

function moveEnemies(G, D, dt) {
    const car = D.car, T = trackOf(G);
    for (const e of D.ents) {
        if (e.hp <= 0) continue;
        const def = ENEMY[e.type];
        e.cd = Math.max(0, e.cd - dt);
        e.ph += dt;
        const ds = car.s - e.s, dd = car.d - e.d, dist = Math.hypot(ds, dd);
        if (!e.wake && dist < def.sense) {
            e.wake = true;
            if (e.type === 'wraith') bark(G, 'wraith');
            if (e.type === 'brute') bark(G, 'brute');
            if (e.type === 'drone') bark(G, 'drone');
            if (e.horde) bark(G, 'horde');
        }
        if (!e.wake || def.fixed) continue;
        let sp = def.speed;
        if (e.type === 'shambler' && dist > 30) sp *= 0.5;
        // lead the car a little: aim where it will be
        const lead = e.type === 'runner' || e.type === 'drone' ? Math.min(1.2, dist / 30) : 0;
        const ts = ds + car.v * lead, td = dd;
        const l = Math.hypot(ts, td) || 1;
        e.vs = (ts / l) * sp;
        e.vd = (td / l) * sp;
        if (e.type === 'wraith') e.vd += Math.sin(e.ph * 2.3) * 2;
        e.s += e.vs * dt;
        e.d = clamp(e.d + e.vd * dt, -ROAD.edge - 4, ROAD.edge + 4);
        if (T.bridges.length && bridgeAt(T, e.s)) e.d = clamp(e.d, -ROAD.half - RAIL + 0.4, ROAD.half + RAIL - 0.4);
        if (e.type === 'drone') e.alt = Math.max(1.2, Math.min(9, dist * 0.12));
    }
}

function contacts(G, D) {
    const car = D.car;
    for (const e of D.ents) {
        if (e.hp <= 0 || e.cd > 0) continue;
        const def = ENEMY[e.type];
        if (Math.abs(e.s - car.s) > CAR.length / 2 + def.r || Math.abs(e.d - car.d) > CAR.width / 2 + def.r) continue;
        if (def.ghost) {
            const drain = Math.min(G.fuel, def.drain);
            G.fuel -= drain;
            e.hp = 0;
            G.events.push({ type: 'drain', amount: drain, s: e.s, d: e.d });
        } else if (def.flying) {
            hurt(G, D, def.dmg, 'drone');
            e.hp = 0;
            car.v *= def.slow;
            G.events.push({ type: 'boom', s: e.s, d: e.d });
        } else if (def.sturdy) {
            hurt(G, D, def.dmg * (1 - lvl(G, 'plow') * PLOW_REDUCE * 0.5) * (0.4 + Math.min(1, car.v / 20) * 0.6), e.type);
            e.hp -= 2 + car.v * 0.15 * (1 + lvl(G, 'plow') * 0.5);
            car.v *= def.slow;
            car.s = e.s - (CAR.length / 2 + def.r + 0.3);
            // glance off to the open side, so there's a way round
            car.d += (car.d >= e.d ? 1 : -1) * 0.9;
            car.a *= 0.3;
            e.cd = 1.1;
            G.events.push({ type: 'crash', s: e.s, d: e.d, what: e.type });
            if (e.hp <= 0) kill(G, D, e, 'ram');
        } else {
            hurt(G, D, def.dmg * (1 - lvl(G, 'plow') * PLOW_REDUCE), e.type);
            car.v *= def.slow;
            e.hp = 0;
            G.stats.kills++;
            G.events.push({ type: 'splat', s: e.s, d: e.d, what: e.type });
        }
    }
    for (const o of D.obs) {
        if (o.hit > 0) { o.hit -= 1 / 120; continue; }
        if (Math.abs(o.s - car.s) > CAR.length / 2 + o.r || Math.abs(o.d - car.d) > CAR.width / 2 + o.r) continue;
        const dmg = (3 + car.v * 0.6) * (1 - lvl(G, 'plow') * PLOW_REDUCE);
        hurt(G, D, dmg, 'wreck');
        car.v *= 0.3;
        car.d += car.d >= o.d ? 0.6 : -0.6;
        o.hit = 1.2;
        G.events.push({ type: 'crash', s: o.s, d: o.d, what: o.kind });
    }
    for (const p of D.picks) {
        if (p.taken) continue;
        const r = PICKUP[p.kind].r;
        if (Math.abs(p.s - car.s) > r + CAR.length / 2 || Math.abs(p.d - car.d) > r + CAR.width / 2 - 0.4) continue;
        p.taken = true;
        if (p.kind === 'fuel') G.fuel = Math.min(maxFuel(G), G.fuel + PICKUP.fuel.amount);
        else if (p.kind === 'ammo') G.ammo = Math.min(maxAmmo(G), G.ammo + PICKUP.ammo.amount);
        else { G.scrap += PICKUP.scrap.amount; G.stats.scrap += PICKUP.scrap.amount; }
        G.events.push({ type: 'pickup', kind: p.kind, s: p.s, d: p.d });
    }
}

function kill(G, D, e, how) {
    e.hp = 0;
    const def = ENEMY[e.type];
    G.scrap += def.scrap;
    G.stats.scrap += def.scrap;
    G.stats.kills++;
    G.events.push({ type: 'kill', what: e.type, s: e.s, d: e.d, how });
    if (e.type === 'heart') {
        G.events.push({ type: 'heart' });
        D.heartDown = true;
    }
}

/** Should the gun fire at this enemy in this mode? */
export function wantsTarget(D, e, mode, range) {
    if (e.hp <= 0 || mode === 'off') return false;
    const car = D.car;
    const ds = e.s - car.s, dd = e.d - car.d, dist = Math.hypot(ds, dd);
    // the heart is always in reach from the barrier, night or fog
    if (e.type === 'heart') return dist < Math.max(range, HEART.gap + 14);
    if (dist > range) return false;
    if (!e.wake && e.type !== 'shambler') return false;
    if (mode === 'auto') return true;
    // guard: only what can actually reach the car
    if (dist < GUN.guardRadius) return true;
    if (ENEMY[e.type].flying || ENEMY[e.type].ghost) return dist < 30;
    return ds > 0 && ds < GUN.guardAhead && Math.abs(dd) < 3.4 + ENEMY[e.type].r;
}

function gun(G, D, dt) {
    const car = D.car, T = D.tur;
    T.cd = Math.max(0, T.cd - dt);
    D.dryCd = Math.max(0, D.dryCd - dt);
    const range = gunRange(G, D.weather);
    let target = D.ents.find((e) => e.id === T.tid);
    if (!target || !wantsTarget(D, target, D.gun, range)) {
        target = null;
        let best = Infinity;
        for (const e of D.ents) {
            if (!wantsTarget(D, e, D.gun, range)) continue;
            const dist = Math.hypot(e.s - car.s, e.d - car.d);
            const score = dist - (ENEMY[e.type].flying ? 14 : 0) - (ENEMY[e.type].ghost ? 10 : 0) + (e.type === 'heart' ? 25 : 0);
            if (score < best) { best = score; target = e; }
        }
        T.tid = target ? target.id : 0;
    }
    // the turret rests facing forward
    const want = target ? Math.atan2(target.d - car.d, target.s - car.s) - car.a : 0;
    let err = want - T.ang;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    const turn = gunTurn(G) * dt;
    T.ang += clamp(err, -turn, turn);
    if (!target || Math.abs(err) > GUN.aimTol || T.cd > 0) return;
    if (G.ammo <= 0) {
        if (D.dryCd <= 0) { D.dryCd = 3; G.events.push({ type: 'dry' }); bark(G, 'no_ammo'); }
        return;
    }
    T.cd = 1 / gunRate(G);
    G.ammo--;
    G.stats.shots++;
    const dist = Math.hypot(target.s - car.s, target.d - car.d);
    const p = 0.94 - 0.32 * (dist / range) - (ENEMY[target.type].flying ? 0.12 : 0) - (D.weather === 'fog' || D.weather === 'rain' ? 0.06 : 0);
    const hit = target.type === 'heart' || G.rng() < p;
    if (hit) target.hp -= GUN.damage;
    G.events.push({ type: 'shot', hit, s: target.s, d: target.d, alt: target.alt || (target.type === 'heart' ? 4 : 1.2), what: target.type });
    if (hit && target.hp <= 0) kill(G, D, target, 'gun');
}

/** Holes under the wheels, gates in the way, and Ivy's first word on each. Runs after the car moves. */
function road(G, D, ds, thr, dt) {
    const car = D.car, T = trackOf(G);
    // tips, as each new thing first comes into view
    for (const g of T.segs) {
        if (g.s0 - car.s > 0 && g.s0 - car.s < 90 && (g.kind === 'sharp' || g.kind === 'hairpin')) { tip(G, 'tip_bend'); break; }
        if (g.s0 > car.s + 90) break;
    }
    for (const b of T.bridges) if (b.s0 - car.s > 0 && b.s0 - car.s < 110) tip(G, 'tip_bridge');
    for (const r of D.rough || []) if (r.s0 - car.s > 0 && r.s0 - car.s < 70) tip(G, 'tip_rough');
    // holes: each axle crosses them; a hole between the wheels misses
    const holes = D.holes || [];
    for (const h of holes) {
        if (h.s < car.s - 3) continue;
        if (h.s > car.s + 3) break;
        for (const ax of [1.35, -1.35]) {
            const now = car.s + ax, was = now - ds;
            if (!(was < h.s && now >= h.s)) continue;
            for (const w of [-0.85, 0.85]) {
                if (Math.abs(h.d - (car.d + w)) > h.r) continue;
                const hard = car.v > HOLE.safe;
                if (hard) { hurt(G, D, car.v * HOLE.dmgPerV, 'hole'); car.v *= HOLE.slow; }
                G.events.push({ type: 'hole', s: h.s, d: h.d, hard, v: car.v });
            }
        }
    }
    // gates: push them open slowly, or crash through and pay for it
    for (const g of D.gates || []) {
        const front = car.s + CAR.length / 2;
        if (g.open >= GATE.pass) {
            if (g.open < 1 && front > g.s - 6) g.open = Math.min(1, g.open + (1.4 + car.v * 0.5) * dt);
            continue;
        }
        if (g.s - front > 70 && g.s - front < 110) tip(G, 'tip_gate');
        // only a car that reaches it from this side (a tow or a load never lands you in it)
        if (front < g.s || front - ds > g.s + 0.5) continue;
        if (!g.touch) {
            g.touch = true;
            if (car.v > GATE.ram) {
                hurt(G, D, (GATE.dmg + car.v * GATE.dmgPerV) * (1 - lvl(G, 'plow') * PLOW_REDUCE), 'gate');
                g.open = Math.min(1, 0.45 + car.v * 0.02 + lvl(G, 'plow') * 0.12);
                g.burst = true;
                car.v *= 0.35;
                G.events.push({ type: 'crash', s: g.s, d: car.d, what: 'gate' });
                if (g.open >= GATE.pass) { G.events.push({ type: 'gateopen', s: g.s, burst: true }); continue; }
            } else G.events.push({ type: 'gatepush', s: g.s });
        }
        // leaning on it
        g.open = Math.min(1, g.open + thr * GATE.rate * (1 + lvl(G, 'plow') * 0.25) * dt);
        car.s = Math.min(car.s, g.s - CAR.length / 2);
        car.v = Math.min(car.v, 1);
        if (g.open >= GATE.pass) G.events.push({ type: 'gateopen', s: g.s, burst: false });
    }
}

/** Advance the leg by dt. Returns null, 'arrive', 'fuel' or 'hull' (stranded), or 'heart' (the end). */
export function stepDrive(G, inp, dt) {
    const D = G.drive, car = D.car;
    D.t += dt;
    G.hour += dt * HOURS_PER_SECOND;
    if (inp.gun && GUN_MODES.includes(inp.gun)) D.gun = inp.gun;
    else if (inp.a) {
        D.gun = GUN_MODES[(GUN_MODES.indexOf(D.gun) + 1) % GUN_MODES.length];
        G.events.push({ type: 'gunmode', mode: D.gun });
    }
    G.gunMode = D.gun;

    // ---- the car
    const k = curvAt(trackOf(G), car.s);
    const steer = clamp(inp.x || 0, -1, 1);
    let thr = clamp(-(inp.y || 0), 0, 1), brk = clamp(inp.y || 0, 0, 1);
    if (G.fuel <= 0) thr = 0;
    car.steer = steer; car.thr = thr;
    const offroad = Math.abs(car.d) > ROAD.half + 0.4;
    const top = vmax(G) * (offroad ? CAR.offroadMul : 1);
    let acc = thr * accel(G) * Math.max(0, 1 - car.v / top) - brk * CAR.brake - CAR.drag * car.v - (car.v > top ? (car.v - top) * 1.5 : 0);
    if (thr === 0 && brk === 0) acc -= 0.8;                       // engine braking
    car.v = Math.max(0, car.v + acc * dt);
    const yawCap = Math.min(CAR.maxYaw, car.v / CAR.turnRadius);
    let yaw = steer * yawCap;
    // a bend taken too fast: the tyres can't turn the car harder than their grip (grip / v), so it is
    // carried wide, scrubbing speed. Off a bend (k·v² under the grip) the car keeps its full agility.
    const excess = Math.abs(k) * car.v * car.v - CAR.grip;
    D.skid = excess > 0 && car.v > 6 ? excess : 0;
    if (D.skid) {
        const lim = CAR.grip / car.v;
        if (Math.sign(k) * yaw > lim) yaw = Math.sign(k) * lim;
        car.v = Math.max(0, car.v - excess * 0.22 * dt);
        D.skidCd -= dt;
        if (D.skidCd <= 0 && excess > 2) { D.skidCd = 0.45; G.events.push({ type: 'skid', s: car.s, d: car.d, k: excess }); }
    }
    car.a += (yaw - k * car.v * Math.cos(car.a)) * dt;
    if (Math.abs(steer) < 0.08) car.a -= car.a * Math.min(1, CAR.assist * dt);
    car.a = clamp(car.a, -1.1, 1.1);
    const ds = car.v * Math.cos(car.a) * dt;
    car.s += ds;
    car.d += car.v * Math.sin(car.a) * dt;
    road(G, D, ds, thr, dt);
    if (D.final && car.s > D.wall) {
        if (car.v > 4) { hurt(G, D, 3 + car.v * 0.5, 'barrier'); G.events.push({ type: 'crash', s: D.wall, d: car.d, what: 'barrier' }); }
        car.s = D.wall; car.v = 0;
    }
    D.scrapeCd = Math.max(0, D.scrapeCd - dt);
    const T = trackOf(G);
    const br = bridgeAt(T, car.s);
    const edge = br ? ROAD.half + RAIL - CAR.width / 2 : ROAD.edge;
    if (br && Math.abs(car.d) > edge + 0.6 && car.s - ds < br.s0) {
        // came at the bridge off the tarmac: into the end post
        hurt(G, D, (3 + car.v * 0.5) * (1 - lvl(G, 'plow') * PLOW_REDUCE), 'rail');
        G.events.push({ type: 'crash', s: car.s, d: car.d, what: 'rail' });
        car.v *= 0.3;
    }
    if (Math.abs(car.d) > edge) {
        car.d = Math.sign(car.d) * edge;
        car.a = -car.a * 0.3;
        car.v *= Math.pow(0.4, dt);
        if (D.scrapeCd <= 0 && car.v > 3) { D.scrapeCd = 0.6; hurt(G, D, 1 + car.v * 0.08, 'ditch'); G.events.push({ type: 'scrape' }); }
    }
    // fuel: distance burns it, throttle and rough ground and heat burn more
    const heat = D.biome === 'desert' ? 1.15 : 1;
    G.fuel = Math.max(0, G.fuel - (CAR.burn * (0.3 + 0.7 * thr) * Math.abs(ds) * (offroad ? 1.25 : 1) * heat + CAR.idleBurn * dt));
    G.stats.metres += Math.max(0, ds);

    spawnLive(G, D, dt);
    moveEnemies(G, D, dt);
    contacts(G, D);
    gun(G, D, dt);

    // forget what is far behind
    D.cleanT = (D.cleanT || 0) - dt;
    if (D.cleanT <= 0) { D.cleanT = 0.5; D.ents = D.ents.filter((e) => e.hp > 0 && e.s > car.s - 80); }

    // ---- the radio
    const fuelF = G.fuel / maxFuel(G), ammoF = G.ammo / maxAmmo(G), hullF = G.hull / maxHull(G);
    if (fuelF < 0.1) bark(G, 'low_fuel2'); else if (fuelF < 0.25) bark(G, 'low_fuel');
    if (G.ammo > 0 && ammoF < 0.2) bark(G, 'low_ammo');
    if (hullF < 0.3) bark(G, 'low_hull');
    const ph = phaseOf(G.hour);
    if (ph === 'night' && D.lastPhase && D.lastPhase !== 'night') bark(G, 'night');
    D.lastPhase = ph;
    for (const st of D.story) if (!st.done && car.s >= st.at) { st.done = true; G.events.push({ type: 'radio', id: st.id }); }

    // ---- ends
    if (D.heartDown) return 'heart';
    if (G.hull <= 0) return 'hull';
    if (G.fuel <= 0 && car.v < 0.3) return 'fuel';
    if (!D.final && car.s >= D.len - 4) return 'arrive';
    return null;
}

export { darkness };
