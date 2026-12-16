// The road of one leg: a ribbon sampled every ROAD.seg metres. Pure and seeded.
//
// Each sample has the road's curvature k (1/m, + bends right), heading h (radians; forward is
// (sin h, cos h) in world x/z), centre x/z and height y. The same edge always makes the same road:
// the seed is the world seed mixed with the edge id.
//
// The road is laid as a run of stretches, each one of:
//   straight   nothing happening, sometimes a bridge in the middle of it
//   sweep      a long gentle bend (the old roads were all straights and sweeps)
//   sharp      a short tight corner after a straight approach: brake before it
//   esses      three quick bends left-right-left
//   hairpin    a switchback: a very tight turn, a short straight, and one back the other way
// T.segs lists the sharp, esses and hairpin stretches (the view puts up warning signs and chevrons)
// and T.bridges the bridges (narrow, with railings: the sim keeps the car between them).

import { ROAD } from '../config.js';
import { makeRng, mix } from '../rng.js';

export const STYLE = {
    // weights of each kind of stretch; bend: a sweep's max curvature; hills: height amplitude (m);
    // bridges: the chance of one bridge on a leg (a second one at a third of that)
    ruins: { straight: 0.42, sweep: 0.25, sharp: 0.23, esses: 0.1, hairpin: 0, bend: 1 / 70, hills: 1.2, bridges: 0.45 },
    coast: { straight: 0.2, sweep: 0.36, sharp: 0.16, esses: 0.18, hairpin: 0.1, bend: 1 / 55, hills: 3.5, bridges: 0.35 },
    forest: { straight: 0.16, sweep: 0.32, sharp: 0.2, esses: 0.18, hairpin: 0.14, bend: 1 / 50, hills: 4, bridges: 0.5 },
    desert: { straight: 0.5, sweep: 0.3, sharp: 0.1, esses: 0.1, hairpin: 0, bend: 1 / 110, hills: 6, bridges: 0.12 },
    wastes: { straight: 0.42, sweep: 0.3, sharp: 0.14, esses: 0.14, hairpin: 0, bend: 1 / 90, hills: 2.5, bridges: 0.4 },
    choir: { straight: 0.7, sweep: 0.3, sharp: 0, esses: 0, hairpin: 0, bend: 1 / 120, hills: 0.8, bridges: 0 },
};
const KINDS = ['straight', 'sweep', 'sharp', 'esses', 'hairpin'];
export const BRIDGE = { min: 40, max: 84, approach: 18 };
const CALM_START = 120, CALM_END = 170;      // you leave a gate and arrive at one

/** The stretches of a leg: [{ kind, s0, s1, k, rate }], k the target curvature, rate how fast it's reached. */
function layout(rng, st, length) {
    const out = [], bridges = [];
    let s = 0, head = 0;                     // head: the road's heading so far, roughly
    const nBridge = rng() < st.bridges ? (rng() < st.bridges / 3 ? 2 : 1) : 0;
    const push = (kind, len, k, rate) => { out.push({ kind, s0: s, s1: s + len, k, rate }); s += len; head += k * len * 0.85; };
    // bends lean back toward the way the road was going, so a leg wanders but never coils up
    const side = () => (rng() < 0.5 + Math.max(-0.45, Math.min(0.45, -head * 0.45)) ? 1 : -1);
    push('straight', CALM_START, 0, 0.08);
    let total = 0;
    for (const k of KINDS) total += st[k];
    while (s < length) {
        const left = length - CALM_END - s;
        let kind = 'straight';
        let r = rng() * total;
        for (const k of KINDS) { if ((r -= st[k]) < 0) { kind = k; break; } }
        if (left < 220 && kind !== 'straight') kind = 'sweep';
        if (left < 0) kind = 'straight';
        if (kind === 'straight') {
            const len = rng.range(60, 190);
            // a bridge sits in the middle of a straight with an approach either side
            if (bridges.length < nBridge && left > 300 && s > 260 && (bridges.length === 0 || s - bridges[bridges.length - 1].s1 > 300)) {
                const bl = rng.range(BRIDGE.min, BRIDGE.max);
                bridges.push({ s0: s + BRIDGE.approach, s1: s + BRIDGE.approach + bl });
                push('straight', bl + BRIDGE.approach * 2, 0, 0.3);
            } else push('straight', len, 0, 0.08);
        } else if (kind === 'sweep') {
            const k = left < 0 ? 0 : side() * rng.range(0.35, 1) * st.bend * (left < 220 ? 0.4 : 1);
            push('sweep', rng.range(70, 240), k, 0.08);
        } else if (kind === 'sharp') {
            push('straight', rng.range(45, 80), 0, 0.2);                    // the approach, where the signs go
            const k = side() * rng.range(1 / 28, 1 / 21), turn = rng.range(1.1, 1.7);
            push('sharp', turn / Math.abs(k), k, 0.35);
            push('straight', 30, 0, 0.3);
        } else if (kind === 'esses') {
            push('straight', 40, 0, 0.2);
            let sg = side();
            for (let i = 0; i < 3; i++) {
                push('esses', rng.range(30, 42), sg * rng.range(1 / 40, 1 / 30) * (i === 1 ? 1.15 : 1), 0.25);
                sg = -sg;
            }
            push('straight', 30, 0, 0.25);
        } else {
            push('straight', rng.range(50, 80), 0, 0.2);
            const sg = side(), k1 = rng.range(1 / 17, 1 / 14.5), turn = rng.range(1.8, 2.2);
            push('hairpin', turn / k1, sg * k1, 0.4);
            push('straight', rng.range(45, 70), 0, 0.3);
            const k2 = rng.range(1 / 17, 1 / 14.5);
            push('hairpin', turn / k2, -sg * k2, 0.4);
            push('straight', 30, 0, 0.3);
        }
    }
    return { segs: out, bridges };
}

function build(seed, length, biome, salt) {
    const rng = makeRng(mix(seed, 77, salt));
    const st = { ...(STYLE[biome] || STYLE.wastes) };
    if (salt >= 6) st.hairpin = 0;           // the last resort: no switchbacks
    const n = Math.ceil(length / ROAD.seg) + 1;
    const k = new Float32Array(n), h = new Float32Array(n), x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n);
    const { segs, bridges } = layout(rng, st, length);
    const p1 = rng() * 6.28, p2 = rng() * 6.28, f1 = rng.range(0.004, 0.008), f2 = rng.range(0.011, 0.02);
    let cur = 0, j = 0;
    for (let i = 0; i < n; i++) {
        const s = i * ROAD.seg;
        while (j < segs.length - 1 && s >= segs[j].s1) j++;
        const sg = segs[j];
        const target = s > length - CALM_END ? sg.k * 0.2 : sg.k;
        cur += (target - cur) * sg.rate;
        k[i] = cur;
        if (i > 0) {
            h[i] = h[i - 1] + k[i - 1] * ROAD.seg;
            x[i] = x[i - 1] + Math.sin(h[i - 1]) * ROAD.seg;
            z[i] = z[i - 1] + Math.cos(h[i - 1]) * ROAD.seg;
        }
        const fade = Math.min(1, s / 150, (length - s) / 150);
        y[i] = (Math.sin(s * f1 + p1) * 0.65 + Math.sin(s * f2 + p2) * 0.35) * st.hills * Math.max(0, fade);
    }
    // a bridge is level from one bank to the other
    for (const b of bridges) {
        const i0 = Math.floor(b.s0 / ROAD.seg), i1 = Math.min(n - 1, Math.ceil(b.s1 / ROAD.seg));
        for (let i = i0 + 1; i < i1; i++) y[i] = y[i0] + (y[i1] - y[i0]) * (i - i0) / (i1 - i0);
    }
    const marked = segs.filter((g) => g.kind === 'sharp' || g.kind === 'esses' || g.kind === 'hairpin')
        .map((g) => ({ kind: g.kind, s0: g.s0, s1: Math.min(g.s1, length), sign: Math.sign(g.k) }))
        .filter((g) => g.s0 < length - CALM_END);
    return { seed, length, biome, n, k, h, x, z, y, segs: marked, bridges };
}

/** Does the road come back near itself? (Two points more than 140 m apart along it, closer than 70 m.) */
export function selfNear(T, gap = 70) {
    const step = 2, far = Math.ceil(140 / ROAD.seg);
    for (let i = 0; i < T.n; i += step) {
        for (let j = i + far; j < T.n; j += step) {
            const dx = T.x[i] - T.x[j], dz = T.z[i] - T.z[j];
            if (dx * dx + dz * dz < gap * gap) return true;
        }
    }
    return false;
}

export function makeTrack(seed, length, biome) {
    // a few tries for a road that never doubles back over itself, the last ones without switchbacks
    let T;
    for (let salt = 0; salt < 8; salt++) {
        T = build(seed, length, biome, salt);
        if (!selfNear(T)) break;
    }
    return T;
}

/** Interpolated road frame at distance s: { x, z, y, h, k }. */
export function frameAt(T, s) {
    const f = Math.max(0, Math.min(T.n - 1.001, s / ROAD.seg));
    const i = Math.floor(f), t = f - i;
    return {
        x: T.x[i] + (T.x[i + 1] - T.x[i]) * t,
        z: T.z[i] + (T.z[i + 1] - T.z[i]) * t,
        y: T.y[i] + (T.y[i + 1] - T.y[i]) * t,
        h: T.h[i] + (T.h[i + 1] - T.h[i]) * t,
        k: T.k[i] + (T.k[i + 1] - T.k[i]) * t,
    };
}

export function curvAt(T, s) {
    const f = Math.max(0, Math.min(T.n - 1.001, s / ROAD.seg));
    const i = Math.floor(f), t = f - i;
    return T.k[i] + (T.k[i + 1] - T.k[i]) * t;
}

/** The bridge at s, or null. */
export function bridgeAt(T, s) {
    for (const b of T.bridges) if (s >= b.s0 && s <= b.s1) return b;
    return null;
}

/** World position of road coordinates (s along, d to the right). */
export function toWorld(T, s, d, up = 0) {
    const F = frameAt(T, s);
    return { x: F.x + Math.cos(F.h) * d, z: F.z - Math.sin(F.h) * d, y: F.y + up, h: F.h };
}
