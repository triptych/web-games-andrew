// The ball's run up the lane, before it reaches the bricks: a plain 2D integrator for the hook, the rails, pillars and
// gates. The aiming line on screen and the thrown ball both use it, so what you see is what the ball does. Pure.

import { LANE, BALLS, AIM, STEP, CHARGE } from '../config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const HANDOFF = LANE.wall + 1.6;          // from here the rigid bodies take over

export const gateX = (g, clock) => g.x + g.amp * Math.sin(g.speed * clock + g.ph);
export const speedOf = (power, type) => (15 + clamp(power, 0, 1) * 19) * BALLS[type].speed;

/** The power meter: up and down between lo and 1, `held` seconds after the press. */
export function chargeAt(held) {
    const t = (held / CHARGE.period) % 2;
    return CHARGE.lo + (1 - CHARGE.lo) * (1 - Math.abs(t - 1));
}

/** One step of a rolling ball b = { x, z, vx, vz, r }. Returns 'rail', 'pillar' or 'gate' when it bounced. */
export function roll(b, hook, env, clock, dt) {
    b.vx += hook * 0.3 * env.hook * Math.abs(b.vz) * dt;
    const d = 1 - 0.08 * dt;
    b.vx *= d; b.vz *= d;
    b.x += b.vx * dt; b.z += b.vz * dt;
    let hit = null;
    const lim = LANE.half - 0.15 - b.r;
    if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; if (b.vx * b.x > 0) { b.vx *= -0.75; hit = 'rail'; } }
    for (const o of env.lane) {
        let nx, nz, pen;
        if (o.k === 'pillar') {
            nx = b.x - o.x; nz = b.z - o.z;
            const l = Math.hypot(nx, nz) || 1e-6;
            pen = o.r + b.r - l; nx /= l; nz /= l;
        } else {
            const cx = gateX(o, clock), px = clamp(b.x, cx - o.w / 2, cx + o.w / 2), pz = clamp(b.z, o.z - 0.2, o.z + 0.2);
            nx = b.x - px; nz = b.z - pz;
            const l = Math.hypot(nx, nz);
            if (l < 1e-6) { nx = 0; nz = 1; pen = b.r; } else { pen = b.r - l; nx /= l; nz /= l; }
        }
        if (pen <= 0) continue;
        b.x += nx * pen; b.z += nz * pen;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; hit = o.k; }
    }
    return hit;
}

/** Throw a ball at `angle` and follow it to the wall. { x, ok, t, pts, hit, hitAt }: hitAt counts the points up to the first pillar or gate */
export function track(angle, hook, power, type, env, clock, pts = null) {
    const v = speedOf(power, type);
    const b = { x: 0, z: LANE.start, vx: Math.sin(angle) * v, vz: -Math.cos(angle) * v, r: BALLS[type].radius };
    let t = 0, hit = null, hitAt = 0;
    const dt = STEP;
    for (let i = 0; i < 480; i++) {
        if (pts && i % 6 === 0) pts.push(b.x, b.z);
        const h = roll(b, hook, env, clock + t, dt);
        t += dt;
        if (h && h !== 'rail' && !hit) { hit = h; if (pts) { pts.push(b.x, b.z); hitAt = pts.length / 2; } }
        if (b.z <= HANDOFF) {
            const k = (HANDOFF - LANE.wall - 1) / Math.max(1, -b.vz);     // carry on to the face of the wall
            if (pts) pts.push(b.x + b.vx * k, LANE.wall + 1);
            return { x: b.x + b.vx * k, ok: true, t, pts, hit, hitAt };
        }
        if (b.z > LANE.start + 1) break;
    }
    if (pts) pts.push(b.x, b.z);
    return { x: b.x, ok: false, t, pts, hit, hitAt };
}

/**
 * The angle that brings the ball to `x` on the wall with this hook, thrown well. Pillars and gates are left out of the
 * sum on purpose: the line then shows the ball hitting them, and finding a way round is the player's job.
 */
export function solveAngle(x, hook, type, env, power = 0.94) {
    const open = { ...env, lane: [] };
    const f = (a) => track(a, hook, power, type, open, 0).x - x;
    let lo = -0.7, hi = 0.7;
    // the end point grows with the angle except where a rail turns the ball round; walk to the first crossing near straight on
    let best = 0, bd = Infinity, pa = null, pf = 0, seg = null;
    for (let a = lo; a <= hi; a += 0.05) {
        const v = f(a);
        if (Math.abs(v) < bd) { bd = Math.abs(v); best = a; }
        if (pa !== null && pf <= 0 && v > 0 && (!seg || Math.abs(a) < Math.abs(seg[1]))) seg = [pa, a];
        pa = a; pf = v;
    }
    if (!seg) return best;
    [lo, hi] = seg;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
}

export const clampAim = (x) => clamp(x, -AIM, AIM);
