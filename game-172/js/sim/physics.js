// Rigid-body dice physics, hand-written and pure. Every die is a convex Platonic solid of mass 1 with an
// isotropic inertia. Contacts are found per corner (against the felt, the walls, the ceiling, the tray's
// bumpers) and per corner-inside-the-other-die (die on die), and resolved with sequential impulses:
// restitution, Coulomb friction, then a positional push out. Sleeping dice are static.
//
// A body: { id, type, pos:[x,y,z], q:[w,x,y,z], v, w, asleep, still, falling, captured, ...per-roll tallies }

import { TRAY, PHYS } from '../config.js';
import { SHAPES } from './dice.js';

// ------------------------------------------------------------------ vector and quaternion helpers
export function qmul(a, b) {
    return [
        a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
        a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
        a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
        a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
    ];
}
/** v rotated by the unit quaternion q. */
export function qrot(q, v) {
    const w = q[0], x = q[1], y = q[2], z = q[3];
    const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}
export const qrotInv = (q, v) => qrot([q[0], -q[1], -q[2], -q[3]], v);
function qnorm(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
}

// ------------------------------------------------------------------ impulses
function applyImpulse(b, r, jx, jy, jz) {
    if (b.asleep) return;
    const invI = 1 / SHAPES[b.type].I;
    b.v[0] += jx; b.v[1] += jy; b.v[2] += jz;
    b.w[0] += invI * (r[1] * jz - r[2] * jy);
    b.w[1] += invI * (r[2] * jx - r[0] * jz);
    b.w[2] += invI * (r[0] * jy - r[1] * jx);
}
const velAt = (b, r) => (b.asleep ? [0, 0, 0] : [
    b.v[0] + b.w[1] * r[2] - b.w[2] * r[1],
    b.v[1] + b.w[2] * r[0] - b.w[0] * r[2],
    b.v[2] + b.w[0] * r[1] - b.w[1] * r[0],
]);
function kTerm(b, r, n) {
    if (b.asleep) return 0;
    const cx = r[1] * n[2] - r[2] * n[1], cy = r[2] * n[0] - r[0] * n[2], cz = r[0] * n[1] - r[1] * n[0];
    return 1 + (cx * cx + cy * cy + cz * cz) / SHAPES[b.type].I;
}

/**
 * Resolve one contact between body a (at arm ra) and body b (at arm rb, or null for the tray), normal n pointing
 * into a. Returns the normal impulse, so the caller can make a sound of it.
 */
function contact(a, ra, b, rb, n, e, mu, bStatic = false) {
    const va = velAt(a, ra), vb = b ? velAt(b, rb) : [0, 0, 0];
    if (bStatic) b = null;
    const rv = [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]];
    const vn = rv[0] * n[0] + rv[1] * n[1] + rv[2] * n[2];
    if (vn >= 0) return 0;
    const k = kTerm(a, ra, n) + (b ? kTerm(b, rb, n) : 0);
    if (k <= 0) return 0;
    const ee = vn < -PHYS.bounceMin ? e : 0;
    const j = (-(1 + ee) * vn) / k;
    applyImpulse(a, ra, n[0] * j, n[1] * j, n[2] * j);
    if (b) applyImpulse(b, rb, -n[0] * j, -n[1] * j, -n[2] * j);
    // friction along the sliding direction, at most mu × j
    const tx = rv[0] - vn * n[0], ty = rv[1] - vn * n[1], tz = rv[2] - vn * n[2];
    const tl = Math.hypot(tx, ty, tz);
    if (tl > 1e-6) {
        const t = [tx / tl, ty / tl, tz / tl];
        const kt = kTerm(a, ra, t) + (b ? kTerm(b, rb, t) : 0);
        const jt = Math.min(tl / kt, mu * j);
        applyImpulse(a, ra, -t[0] * jt, -t[1] * jt, -t[2] * jt);
        if (b) applyImpulse(b, rb, t[0] * jt, t[1] * jt, t[2] * jt);
    }
    return j;
}

// ------------------------------------------------------------------ the tray
const HW = TRAY.w / 2, HD = TRAY.d / 2;
const UP = [0, 1, 0];

/** Index of the well whose hole is under (x, z), or -1. */
function holeAt(feats, x, z) {
    for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (f.kind === 'well' && (x - f.x) ** 2 + (z - f.z) ** 2 < f.r * f.r) return i;
    }
    return -1;
}

const N_LEFT = [1, 0, 0], N_RIGHT = [-1, 0, 0], N_BACK = [0, 0, 1], N_FRONT = [0, 0, -1], N_DOWN = [0, -1, 0];

function trayContacts(G, b, feats, h, ev) {
    const S = SHAPES[b.type];
    let floor = 0, left = 0, right = 0, back = 0, front = 0, top = 0, onFloor = false, jMax = 0, jKind = '';
    const push = [0, 0, 0];
    const list = [];                       // { r, n, kind } static contacts, solved together below
    for (const vl of S.verts) {
        const r = qrot(b.q, vl);
        const px = b.pos[0] + r[0], py = b.pos[1] + r[1], pz = b.pos[2] + r[2];
        if (py < 0 && b.falling < 0 && holeAt(feats, px, pz) < 0) { list.push({ r, n: UP, k: 'felt' }); floor = Math.max(floor, -py); onFloor = true; }
        if (px < -HW) { list.push({ r, n: N_LEFT, k: 'wall' }); left = Math.max(left, -HW - px); }
        if (px > HW) { list.push({ r, n: N_RIGHT, k: 'wall' }); right = Math.max(right, px - HW); }
        if (pz < -HD) { list.push({ r, n: N_BACK, k: 'wall' }); back = Math.max(back, -HD - pz); }
        if (pz > HD) { list.push({ r, n: N_FRONT, k: 'wall' }); front = Math.max(front, pz - HD); }
        if (py > TRAY.ceil) { list.push({ r, n: N_DOWN, k: 'wall' }); top = Math.max(top, py - TRAY.ceil); }
        for (let fi = 0; fi < feats.length; fi++) {
            const f = feats[fi];
            if (f.kind !== 'bumper' || py > f.h) continue;
            const dx = px - f.x, dz = pz - f.z, d = Math.hypot(dx, dz);
            if (d >= f.r || d < 1e-6) continue;
            const n = [dx / d, 0, dz / d];
            const approach = b.v[0] * n[0] + b.v[2] * n[2];
            list.push({ r, n, k: 'bumper' });
            const depth = f.r - d;
            push[0] = Math.abs(n[0] * depth) > Math.abs(push[0]) ? n[0] * depth : push[0];
            push[2] = Math.abs(n[2] * depth) > Math.abs(push[2]) ? n[2] * depth : push[2];
            // the kick: a pop bumper fires once per touch, when a die runs into it
            if (b.bumpCd[fi] <= 0 && approach < -1) {
                b.bumpCd[fi] = 0.2;
                b.v[0] += n[0] * f.kick; b.v[2] += n[2] * f.kick; b.v[1] += f.kick * 0.25;
                if (G.phase === 'rolling') b.bumps = Math.min(12, b.bumps + 1);
                ev.push({ type: 'bump', id: b.id, f: fi, x: f.x, z: f.z });
            }
        }
    }
    // a few Gauss-Seidel passes so a die resting on three or four corners really comes to rest
    for (let it = 0; it < 3; it++) {
        for (const c of list) {
            const j = contact(b, c.r, null, null, c.n, c.k === 'bumper' ? 0.6 : PHYS.restitution, c.k === 'bumper' ? 0.2 : PHYS.friction);
            if (it === 0 && j > jMax) { jMax = j; jKind = c.k; }
        }
    }
    b.pos[1] += floor - top;
    b.pos[0] += left - right + push[0];
    b.pos[2] += back - front + push[2];
    for (let i = 0; i < b.bumpCd.length; i++) if (b.bumpCd[i] > 0) b.bumpCd[i] -= h;
    if (jMax > 0.6 && b.clackT <= 0) { b.clackT = PHYS.clackGap; ev.push({ type: 'clack', id: b.id, k: jKind, s: jMax }); }
    return onFloor;
}

// ------------------------------------------------------------------ die on die
function pairContacts(a, b, ev) {
    const SA = SHAPES[a.type], SB = SHAPES[b.type];
    const dx = a.pos[0] - b.pos[0], dy = a.pos[1] - b.pos[1], dz = a.pos[2] - b.pos[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > (SA.R + SB.R) ** 2) return;
    // centres far inside each other (no corner test can sort that out): push them apart along the centre line
    const deep = (SA.R + SB.R) * 0.42;
    if (d2 < deep * deep) {
        const d = Math.sqrt(d2);
        const n = d > 1e-4 ? [dx / d, dy / d, dz / d] : [1, 0, 0];
        const share = b.asleep ? 1 : a.asleep ? 0 : 0.5, gap = deep - d;
        for (let i = 0; i < 3; i++) { if (!a.asleep) a.pos[i] += n[i] * gap * share; if (!b.asleep) b.pos[i] -= n[i] * gap * (1 - share); }
    }
    let jMax = 0;
    // The corner tests miss two edges crossing. The balls inside each die never lie, so they bound how far
    // two dice can sink into each other that way.
    {
        const d = Math.sqrt(d2), inner = SA.ri + SB.ri;
        if (d < inner && d > 1e-4) {
            const n = [dx / d, dy / d, dz / d];
            const ra = [-n[0] * SA.ri, -n[1] * SA.ri, -n[2] * SA.ri], rb = [n[0] * SB.ri, n[1] * SB.ri, n[2] * SB.ri];
            jMax = Math.max(jMax, contact(a, ra, b, rb, n, PHYS.dieRestitution, PHYS.friction * 0.8, n[1] > 0.5 && b.onFloor));
            const share = b.asleep ? 1 : a.asleep ? 0 : 0.5, gap = (inner - d) * 0.8;
            for (let i = 0; i < 3; i++) { if (!a.asleep) a.pos[i] += n[i] * gap * share; if (!b.asleep) b.pos[i] -= n[i] * gap * (1 - share); }
        }
    }
    for (let pass = 0; pass < 2; pass++) {
        const A = pass ? b : a, B = pass ? a : b, S = pass ? SB : SA, T = pass ? SA : SB;
        let best = null;
        for (const vl of S.verts) {
            const r = qrot(A.q, vl);
            const p = [A.pos[0] + r[0], A.pos[1] + r[1], A.pos[2] + r[2]];
            const pl = qrotInv(B.q, [p[0] - B.pos[0], p[1] - B.pos[1], p[2] - B.pos[2]]);
            let maxS = -Infinity, face = null;
            for (const f of T.faces) {
                const s = f.n[0] * pl[0] + f.n[1] * pl[1] + f.n[2] * pl[2] - f.d;
                if (s > 0) { face = null; break; }
                if (s > maxS) { maxS = s; face = f; }
            }
            if (!face) continue;
            const n = qrot(B.q, face.n);
            const rb = [p[0] - B.pos[0], p[1] - B.pos[1], p[2] - B.pos[2]];
            // shock propagation: a die resting on top of one that sits on the felt treats it as solid ground
            const onTop = n[1] > 0.5 && B.onFloor;
            const j = contact(A, r, B, rb, n, PHYS.dieRestitution, PHYS.friction * 0.8, onTop);
            if (n[1] > 0.3) A.perched = B;
            if (j > jMax) jMax = j;
            if (!best || -maxS > best.depth) best = { depth: -maxS, n };
        }
        if (best && best.depth > 0.004) {
            // push out most of the overlap, minus a little slop, so resting neighbours don't shove each other awake
            const share = B.asleep ? 1 : A.asleep ? 0 : 0.5, dep = (best.depth - 0.004) * 0.7;
            for (let i = 0; i < 3; i++) {
                if (!A.asleep) A.pos[i] += best.n[i] * dep * share;
                if (!B.asleep) B.pos[i] -= best.n[i] * dep * (1 - share);
            }
        }
    }
    if (jMax > 0.6 && a.clackT <= 0) { a.clackT = PHYS.clackGap; ev.push({ type: 'clack', id: a.id, k: 'die', s: jMax }); }
}

// ------------------------------------------------------------------ one physics step for the whole tray
/**
 * Advance every awake die by dt (already scaled by the time scale). feats are the tray's features; gScale its
 * gravity; spd(b) a die's settle-speed factor. Pushes clack, bump, well and warp events into ev.
 */
export function stepPhysics(G, dt, feats, gScale, spd, ev) {
    const n = PHYS.substeps, h = dt / n;
    for (let s = 0; s < n; s++) {
        for (const b of G.dice) {
            if (b.asleep || b.captured) continue;
            b.v[1] -= PHYS.gravity * gScale * h;
            // wells pull at a passing die
            for (const f of feats) {
                if (f.kind !== 'well') continue;
                const dx = f.x - b.pos[0], dz = f.z - b.pos[2], d = Math.hypot(dx, dz);
                if (d < f.r * 2.6 && d > 1e-4 && b.pos[1] < 1.5) { b.v[0] += (dx / d) * f.pull * h; b.v[2] += (dz / d) * f.pull * h; }
            }
            b.pos[0] += b.v[0] * h; b.pos[1] += b.v[1] * h; b.pos[2] += b.v[2] * h;
            const dq = qmul([0, b.w[0], b.w[1], b.w[2]], b.q);
            for (let i = 0; i < 4; i++) b.q[i] += 0.5 * dq[i] * h;
            qnorm(b.q);
            if (b.clackT > 0) b.clackT -= h;
            if (b.warpCd > 0) b.warpCd -= h;
        }
        for (const b of G.dice) {
            if (b.asleep || b.captured) continue;
            // falling into a well once the die's centre is over the hole
            const hole = holeAt(feats, b.pos[0], b.pos[2]);
            if (hole >= 0 && b.pos[1] < SHAPES[b.type].R + 0.2 && b.falling < 0) b.falling = hole;
            if (b.falling >= 0) {
                const f = feats[b.falling], dx = b.pos[0] - f.x, dz = b.pos[2] - f.z, d = Math.hypot(dx, dz), lim = Math.max(0.05, f.r - SHAPES[b.type].R * 0.6);
                if (d > lim) { b.pos[0] = f.x + (dx / d) * lim; b.pos[2] = f.z + (dz / d) * lim; b.v[0] *= 0.5; b.v[2] *= 0.5; }
                if (b.pos[1] < -1.8) {
                    b.captured = true; b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0];
                    ev.push({ type: 'well', id: b.id, f: b.falling, x: f.x, z: f.z });
                }
                continue;
            }
            const onFloor = trayContacts(G, b, feats, h, ev);
            b.onFloor = onFloor;
            // portals
            for (const f of feats) {
                if (f.kind !== 'portal' || b.warpCd > 0 || b.pos[1] > 1.4) continue;
                if ((b.pos[0] - f.x) ** 2 + (b.pos[2] - f.z) ** 2 < f.r * f.r) {
                    ev.push({ type: 'warp', id: b.id, x: f.x, z: f.z, tx: f.tx, tz: f.tz });
                    b.pos[0] = f.tx; b.pos[2] = f.tz; b.pos[1] = 2.4;
                    b.v[1] = Math.abs(b.v[1]) + 2;
                    b.warpCd = 1.2;
                    if (G.phase === 'rolling') b.warps = Math.min(3, b.warps + 1);
                }
            }
        }
        for (let i = 0; i < G.dice.length; i++) {
            const a = G.dice[i];
            if (a.captured || a.falling >= 0) continue;
            for (let j = i + 1; j < G.dice.length; j++) {
                const b = G.dice[j];
                if (b.captured || b.falling >= 0 || (a.asleep && b.asleep)) continue;
                pairContacts(a, b, ev);
            }
        }
        for (const b of G.dice) {
            if (b.asleep || b.captured) continue;
            const k = spd(b);
            const ld = 1 - Math.min(0.5, (PHYS.linDamp + (b.onFloor ? PHYS.contactLinDamp * k : 0)) * h);
            const ad = 1 - Math.min(0.5, (PHYS.angDamp + (b.onFloor ? PHYS.contactAngDamp * k : 0)) * h);
            b.v[0] *= ld; b.v[2] *= ld; b.v[1] *= 1 - PHYS.linDamp * h;
            for (let i = 0; i < 3; i++) b.w[i] *= ad;
            const sv = Math.hypot(b.v[0], b.v[1], b.v[2]), sw = Math.hypot(b.w[0], b.w[1], b.w[2]);
            // a die perched on another (not on the felt) slides off after a moment: no towers of dice
            if (b.perched && !b.onFloor && sv < 1) {
                b.perch = (b.perch || 0) + h;
                if (b.perch > 0.35) {
                    const o = b.perched;
                    let dx = b.pos[0] - o.pos[0], dz = b.pos[2] - o.pos[2];
                    const d = Math.hypot(dx, dz);
                    if (d < 0.05) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
                    b.v[0] += dx * 2; b.v[2] += dz * 2; b.v[1] += 1.2;
                    b.perch = 0;
                }
            } else b.perch = 0;
            b.perched = null;
            if (b.falling < 0 && sv < PHYS.sleepV * k && sw < PHYS.sleepW * k) b.still += h; else b.still = 0;
            if (b.still > PHYS.sleepT / k) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
            // a die that escapes the tray somehow is put back in the middle, high up
            if (!Number.isFinite(b.pos[0] + b.pos[1] + b.pos[2] + b.q[0]) || Math.abs(b.pos[0]) > HW + 2 || Math.abs(b.pos[2]) > HD + 2 || b.pos[1] < -3) {
                b.pos = [0, 4, 0]; b.v = [0, 0, 0]; b.w = [3, 1, 2]; b.q = [1, 0, 0, 0]; b.still = 0;
            }
        }
    }
}

/** Wake a body (a throw, a nudge). */
export function wake(b) { b.asleep = false; b.still = 0; }

/**
 * Read a resting die: { value, dot } where dot says how squarely it sits (1 = perfectly flat).
 * For a d4 the corner pointing up is read.
 */
export function readDie(b) {
    const S = SHAPES[b.type];
    if (S.mode === 'vertex') {
        let best = -Infinity, bi = 0;
        S.verts.forEach((v, i) => { const y = qrot(b.q, v)[1] / S.R; if (y > best) { best = y; bi = i; } });
        return { value: S.vertValues[bi], dot: best };
    }
    let best = -Infinity, bf = S.faces[0];
    for (const f of S.faces) { const y = qrot(b.q, f.n)[1]; if (y > best) { best = y; bf = f; } }
    return { value: bf.value, dot: best };
}
