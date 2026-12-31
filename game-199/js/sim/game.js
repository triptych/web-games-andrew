// The simulation: one wall at a time, five balls to bring it down. Pure: no DOM, no renderer, no clock, no Math.random.
//
// phase 'aim'    nothing moves but the gates; the player sets aim, hook and ball, then throws
//       'roll'   the ball runs up the lane (lane.js, the same sum the aiming line uses)
//       'crash'  cannon-es moves the ball and the bricks until they settle
//       'won' 'lost'  the wall is over; endless mode goes on through nextWall()
//
// The rigid-body world is built afresh from G.bricks for every ball, so a saved game plays on exactly as it would have.

import * as C from '../vendor/cannon-es.js';
import { LANE, CELL, BRICK, BALLS, BALL_IDS, SHOTS, STEP, PHYS_EVERY, POINTS, MAX_COMBO, BONUS, BLAST, CHARGE } from '../config.js';
import { makeRng } from '../rng.js';
import { WALLS, ALLEYS, alleyOf, layout, endlessWall, PER_ALLEY } from './walls.js';
import { roll, solveAngle, speedOf, clampAim, HANDOFF } from './lane.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PSTEP = STEP * PHYS_EVERY;
const live = new WeakMap();                    // G → its rigid-body world while a ball is in the bricks

export function newGame({ mode = 'tour', wall = 0, seed = 1 } = {}) {
    const G = {
        v: 1, mode, wall, seed, rng: makeRng(seed), clock: 0, score: 0, over: false,
        phase: 'aim', bricks: [], balls: [], aim: 0, hook: 0, ball: 'classic',
        shots: SHOTS, used: 0, total: 0, combo: 1, hits: 0, stock: { heavy: 0, blast: 0, split: 0 },
        stars: 0, lane: [], t: 0, events: [], snap: null,
    };
    if (mode === 'endless') G.stock = { heavy: 1, blast: 1, split: 1 };
    build(G);
    return G;
}

export const wallInfo = (G) => (G.mode === 'endless' ? { name: `Wall ${G.wall + 1}`, par: 3 } : WALLS[G.wall]);
export const alley = (G) => (G.mode === 'endless' ? ALLEYS[Math.floor(G.wall / 3) % ALLEYS.length] : alleyOf(G.wall));
export const laneEnv = (G) => ({ hook: alley(G).hook, lane: G.lane });
export const left = (G) => G.bricks.length;

function build(G) {
    const def = G.mode === 'endless' ? endlessWall(G.wall, G.rng) : WALLS[G.wall];
    G.lane = (def.lane || []).map((o) => ({ ...o }));
    G.bricks = layout(def.w, CELL, BRICK, LANE.wall).map((b, id) => ({
        id, k: b.k, n: b.n, w: b.w, hp: b.k === 's' ? 2 : 1, hx: b.x, hy: b.y, hz: b.z,
        x: b.x, y: b.y, z: b.z, qx: 0, qy: 0, qz: 0, qw: 1, fuse: 0,
    }));
    G.total = G.bricks.length;
    G.shots = SHOTS - (G.mode === 'endless' && G.wall >= 12 ? 1 : 0); G.used = 0; G.phase = 'aim'; G.balls = []; G.combo = 1; G.hits = 0; G.t = 0;
    if (G.mode !== 'endless') G.stock = { heavy: 0, blast: 0, split: 0, ...(def.balls || {}) };
    G.ball = 'classic';
    G.events.push({ type: 'wall', wall: G.wall });
}

// ------------------------------------------------------------------ the player's side
export function setAim(G, x) { if (Number.isFinite(x)) G.aim = clampAim(x); }
export function setHook(G, h) { if (Number.isFinite(h)) G.hook = clamp(h, -1, 1); }
export const has = (G, id) => id === 'classic' || G.stock[id] > 0;
export function setBall(G, id) {
    if (G.phase !== 'aim' || !BALLS[id] || !has(G, id)) return false;
    if (G.ball !== id) { G.ball = id; G.events.push({ type: 'pick', id }); }
    return true;
}

/** Throw. power 0..1. Returns false when there is nothing to throw. */
export function bowl(G, power) {
    if (G.phase !== 'aim' || G.over || G.shots <= 0) return false;
    if (!has(G, G.ball)) G.ball = 'classic';
    G.snap = null;
    G.snap = serialize(G);                      // leaving in mid-throw comes back to the moment before it
    const type = G.ball, a = solveAngle(G.aim, G.hook, type, laneEnv(G)), v = speedOf(power, type);
    if (type !== 'classic') G.stock[type]--;
    G.shots--; G.used++;
    G.combo = 1; G.hits = 0; G.t = 0; G.phase = 'roll';
    const pure = power >= CHARGE.pure;
    G.balls = [{ type, x: 0, y: BALLS[type].radius, z: LANE.start, vx: Math.sin(a) * v, vy: 0, vz: -Math.cos(a) * v, r: BALLS[type].radius, qx: 0, qy: 0, qz: 0, qw: 1, pure, child: false, done: false, spent: false }];
    G.events.push({ type: 'bowl', id: type, power, pure });
    return true;
}

export function nextWall(G) {
    if (G.mode !== 'endless' || G.phase !== 'won') return false;
    G.wall++;
    const id = G.rng.pick(['heavy', 'blast', 'split']);
    G.stock[id] = Math.min(3, G.stock[id] + 1);
    build(G);
    G.events.push({ type: 'gift', id });
    return true;
}

// ------------------------------------------------------------------ the step
export function step(G, dt = STEP) {
    if (G.over) return;
    G.clock += dt;
    if (G.phase === 'roll') stepRoll(G, dt);
    else if (G.phase === 'crash') stepCrash(G);
}

function spin(b, dt) {                          // roll the ball's picture along its path
    const s = Math.hypot(b.vx, b.vz); if (s < 1e-6) return;
    const q = new C.Quaternion(b.qx, b.qy, b.qz, b.qw), d = new C.Quaternion();
    d.setFromAxisAngle(new C.Vec3(b.vz / s, 0, -b.vx / s), (s / b.r) * dt);
    const r = d.mult(q); r.normalize();
    b.qx = r.x; b.qy = r.y; b.qz = r.z; b.qw = r.w;
}

function stepRoll(G, dt) {
    G.t += dt;
    const b = G.balls[0], hit = roll(b, G.hook, laneEnv(G), G.clock, dt);
    spin(b, dt);
    if (hit) G.events.push({ type: 'bounce', on: hit, x: b.x, z: b.z });
    if (b.z <= HANDOFF) { G.phase = 'crash'; G.t = 0; wake(G); return; }
    if (b.z > LANE.start + 1.5 || G.t > 6 || Math.hypot(b.vx, b.vz) < 0.6) {     // bounced back down the lane, or stopped
        G.events.push({ type: 'gutter' });
        settle(G);
    }
}

function wake(G) {
    const al = alley(G);
    const world = new C.World({ gravity: new C.Vec3(0, -al.gravity, 0) });
    world.solver.iterations = 8;
    world.allowSleep = true;
    world.defaultContactMaterial.friction = al.friction;
    world.defaultContactMaterial.restitution = 0.12;
    const fixed = (w, h, d, x, y, z) => { const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)) }); b.position.set(x, y, z); world.addBody(b); };
    fixed(LANE.half * 2 + 1, 1, 44, 0, -0.5, -12);
    for (const s of [-1, 1]) fixed(0.3, 1.1, 44, s * LANE.half, 0.55, -12);
    const W = { world, bodies: new Map(), balls: new Map(), tick: 0, still: 0, jolted: false };
    for (const b of G.bricks) {
        const pin = b.k === 'p', plank = b.k === '=';
        const body = new C.Body({
            mass: b.k === 's' ? 2.2 : pin ? 0.5 : plank ? 0.55 * b.n : 1,
            shape: new C.Box(new C.Vec3(pin ? 0.21 : b.w / 2, BRICK.h / 2, pin ? 0.21 : BRICK.d / 2)),
            linearDamping: 0.05, angularDamping: 0.1, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.3,
        });
        body.position.set(b.x, b.y, b.z); body.quaternion.set(b.qx, b.qy, b.qz, b.qw);
        body.sleep();
        world.addBody(body); W.bodies.set(b.id, body);
    }
    for (const b of G.balls) addBall(W, b);
    live.set(G, W);
}

function addBall(W, b) {
    const s = BALLS[b.type];
    const body = new C.Body({ mass: s.mass * (b.child ? 0.55 : 1), shape: new C.Sphere(b.r), linearDamping: 0.08, angularDamping: 0.1, allowSleep: false });
    body.position.set(b.x, b.y, b.z); body.velocity.set(b.vx, b.vy, b.vz); body.quaternion.set(b.qx, b.qy, b.qz, b.qw);
    body.angularVelocity.set(b.vz / b.r, 0, -b.vx / b.r);
    W.world.addBody(body);
    W.balls.set(b, { body, hits: new Set() });
}

/** Everything wakes at the first knock: a sleeping brick would hang in the air when its neighbour goes. */
function jolt(W) { if (!W.jolted) { W.jolted = true; for (const b of W.bodies.values()) b.wakeUp(); } }

function shove(G, W, x, y, z, reach, power, dir) {
    for (const b of G.bricks) {
        const body = W.bodies.get(b.id); if (!body) continue;
        const dx = b.x - x, dy = b.y - y, dz = b.z - z, d = Math.hypot(dx, dy, dz);
        if (d > reach + (b.n - 1) * 0.5) continue;
        const k = power * (1 - Math.min(0.85, d / (reach + 0.5))), l = d || 1;
        body.wakeUp();
        body.velocity.x += (dx / l) * k * 0.8 + dir[0] * k;
        body.velocity.y += (Math.max(0, dy) / l) * k * 0.5 + dir[1] * k;
        body.velocity.z += (dz / l) * k * 0.5 + dir[2] * k;
        body.angularVelocity.x += dir[2] * k * 0.4;
    }
}

function smash(G, W, b, why) {
    const i = G.bricks.indexOf(b); if (i < 0) return;
    G.bricks.splice(i, 1);
    const body = W.bodies.get(b.id);
    if (body) { W.world.removeBody(body); W.bodies.delete(b.id); }
    G.hits++;
    const pts = POINTS[b.k] * G.combo;
    G.score += pts;
    G.events.push({ type: 'break', k: b.k, n: b.n, w: b.w, x: b.x, y: b.y, z: b.z, pts, combo: G.combo, why, last: !G.bricks.length });
    G.combo = Math.min(MAX_COMBO, 1 + Math.floor(G.hits / 3));
    for (const o of W.bodies.values()) o.wakeUp();
    if (b.k === 't') boom(G, W, b.x, b.y, b.z, BLAST.tnt, 2, 'tnt');
}

function boom(G, W, x, y, z, r, dmg, src) {
    G.events.push({ type: 'boom', x, y, z, r, src });
    shove(G, W, x, y, z, r + 1.4, 6, [0, 0.35, -0.2]);
    for (const b of [...G.bricks]) {
        const dx = Math.max(0, Math.abs(b.x - x) - (b.w - BRICK.w) / 2);
        if (Math.hypot(dx, b.y - y, b.z - z) <= r) hurt(G, W, b, dmg, 'boom');
    }
}

function hurt(G, W, b, dmg, why) {
    b.hp -= dmg;
    if (b.hp > 0) { G.events.push({ type: 'crack', x: b.x, y: b.y, z: b.z, id: b.id }); return; }
    if (b.k === 't' && why === 'boom') { b.hp = 1; if (!b.fuse) b.fuse = 0.12; return; }      // dynamite goes off in a chain, not all at once
    smash(G, W, b, why);
}

function stepCrash(G) {
    G.t += STEP;
    const W = live.get(G);
    if (!W) { settle(G); return; }              // cannot happen in play; a hand-made G simply ends its throw
    if (W.tick++ % PHYS_EVERY) return;

    // the ball breaks what it touches, before the solver can stop it dead
    for (const [b, e] of [...W.balls]) {
        const p = e.body.position, v = e.body.velocity, S = BALLS[b.type];
        for (const k of [...G.bricks]) {
            if (e.hits.has(k.id) || !G.bricks.includes(k)) continue;
            const hw = k.k === 'p' ? 0.24 : k.w / 2;
            const dx = Math.max(0, Math.abs(p.x - k.x) - hw), dy = Math.max(0, Math.abs(p.y - k.y) - BRICK.h / 2), dz = Math.max(0, Math.abs(p.z - k.z) - BRICK.d / 2);
            const pad = b.r + 0.06 + Math.max(0, -v.z) * PSTEP * 0.5;
            if (Math.hypot(dx, dy, dz) > pad) continue;
            const sp = v.length();
            if (sp < 4) continue;
            e.hits.add(k.id);
            jolt(W);
            G.events.push({ type: 'hit', x: k.x, y: k.y, z: k.z, speed: sp });
            const dir = [v.x / sp, 0.12, v.z / sp], f = Math.min(1.1, sp / 32), force = f * f * 7.5 * S.shove * (b.pure ? 1.25 : 1) * (b.child ? 0.7 : 1);
            hurt(G, W, k, S.damage, 'ball');
            shove(G, W, p.x, p.y, p.z, 1.2 + 1.7 * f, force, dir);      // a fast ball takes the neighbours along
            const keep = Math.max(0.05, 1 - (S.loss * 32 * (k.k === 's' ? 2 : 1)) / sp);      // a brick costs a fixed amount of speed: slow balls run out
            v.scale(keep, v);
            if (b.spent) continue;
            b.spent = true;
            if (b.type === 'blast') boom(G, W, k.x, k.y, k.z, BLAST.ball, 1, 'blast');
            if (b.type === 'split') {
                G.events.push({ type: 'split', x: p.x, z: p.z });
                for (const s of [-1, 1]) {
                    const c = { ...b, child: true, r: b.r * 0.75, x: clamp(p.x + s * 0.8, -5.2, 5.2), y: b.r * 0.75, z: p.z + 0.3, vx: v.x + s * 9, vy: 0, vz: v.z * 0.95 };
                    G.balls.push(c); addBall(W, c);
                }
            }
        }
    }

    W.world.step(PSTEP);

    let moving = 0;
    for (const b of [...G.bricks]) {
        const body = W.bodies.get(b.id); if (!body) continue;
        const p = body.position, q = body.quaternion;
        b.x = p.x; b.y = p.y; b.z = p.z; b.qx = q.x; b.qy = q.y; b.qz = q.z; b.qw = q.w;
        const up = 1 - 2 * (q.x * q.x + q.z * q.z);
        const off = b.y < b.hy - 0.55 || Math.hypot(b.x - b.hx, b.z - b.hz) > 1.15 || up < 0.6;
        if (off && !b.fuse) b.fuse = 0.4;       // knocked out of the wall: it breaks as it lands
        if (b.fuse) { b.fuse -= PSTEP; if (b.fuse <= 0) smash(G, W, b, 'fall'); }
        if (body.velocity.length() > 0.3 || body.angularVelocity.length() > 0.4) moving++;
    }
    let rolling = 0;
    for (const [b, e] of [...W.balls]) {
        const p = e.body.position, v = e.body.velocity, q = e.body.quaternion;
        Object.assign(b, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w });
        if (p.z < LANE.back || p.y < -1 || p.z > LANE.start || Math.abs(p.x) > LANE.half + 2 || (v.length() < 1 && G.t > 1)) {
            W.world.removeBody(e.body); W.balls.delete(b); b.done = true;
        } else rolling++;
    }
    const busy = rolling || moving || G.bricks.some((b) => b.fuse > 0);
    W.still = busy ? 0 : W.still + PSTEP;
    if (!G.bricks.length ? G.t > 0.3 && !rolling : (G.t > 0.7 && W.still > 0.25) || G.t > 8) settle(G);
}

function settle(G) {
    live.delete(G);
    G.balls = []; G.snap = null; G.t = 0;
    for (const b of G.bricks) b.fuse = 0;
    if (!G.bricks.length) {
        const par = wallInfo(G).par, bonus = G.shots * BONUS.ball + (G.used === 1 ? BONUS.strike : G.used === 2 ? BONUS.spare : 0);
        G.score += bonus;
        G.stars = G.used <= par ? 3 : G.used <= par + 1 ? 2 : 1;
        G.phase = 'won';
        if (G.mode !== 'endless') G.over = true;
        G.events.push({ type: 'won', stars: G.stars, used: G.used, bonus, score: G.score });
    } else if (G.shots <= 0) {
        G.phase = 'lost'; G.over = true;
        G.events.push({ type: 'lost', left: G.bricks.length, score: G.score });
    } else {
        G.phase = 'aim';
        if (!has(G, G.ball)) G.ball = 'classic';
        G.events.push({ type: 'ready', shots: G.shots, hits: G.hits });
    }
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    if (G.snap) return JSON.parse(JSON.stringify(G.snap));
    const { rng, events, snap, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d));
    if (!Array.isArray(rest.bricks) || !['tour', 'endless'].includes(rest.mode) || !(rest.wall >= 0) || (rest.mode === 'tour' && !WALLS[rest.wall])) throw new Error('damaged save');
    if (!BALL_IDS.includes(rest.ball)) rest.ball = 'classic';
    const G = { ...rest, rng: makeRng(0), events: [], snap: null };
    G.rng.setState(rngState);
    return G;
}

export const isLast = (G) => G.mode === 'tour' && G.wall === WALLS.length - 1;
export { WALLS, ALLEYS, PER_ALLEY };
