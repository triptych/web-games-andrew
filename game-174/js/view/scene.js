// The country one leg drives through: the road and the ground beside it, the props of each biome (ruined
// blocks, pines, dunes and pylons, the sea, the Choir's towers), a skyline ring far off, and the gates at each
// end. Everything is made from the leg's seed, so the same road always looks the same. Reads the sim; pure
// apart from drawing.

import { ROAD, RAIL } from '../config.js';
import { frameAt, curvAt } from '../sim/track.js';
import { makeRng, mix, noise1, noise2, hash3 } from '../rng.js';
import { box, cone, quad, panel, lbox, at, EMIT, NOFOG, NOLAMP, DOOR } from './models.js';

// ------------------------------------------------------------------ palettes
export const BIOME = {
    ruins: { ground: [0.2, 0.2, 0.2], ground2: [0.15, 0.16, 0.15], hills: 1.5, sky: 'city' },
    coast: { ground: [0.24, 0.27, 0.22], ground2: [0.33, 0.31, 0.26], hills: 6, sky: 'sea' },
    forest: { ground: [0.13, 0.18, 0.12], ground2: [0.1, 0.13, 0.09], hills: 7, sky: 'trees' },
    desert: { ground: [0.5, 0.42, 0.3], ground2: [0.44, 0.36, 0.26], hills: 5, sky: 'dunes' },
    wastes: { ground: [0.27, 0.24, 0.2], ground2: [0.21, 0.19, 0.17], hills: 3, sky: 'flat' },
    choir: { ground: [0.05, 0.07, 0.08], ground2: [0.03, 0.04, 0.05], hills: 0.5, sky: 'spires' },
};
const ASPHALT = [0.16, 0.16, 0.17], PAINT = [0.62, 0.56, 0.36], GRAVEL = [0.27, 0.25, 0.22], DITCH = [0.12, 0.12, 0.1];
const WATER = [0.08, 0.15, 0.17];
const DECK = ROAD.half + RAIL;             // a bridge's deck reaches its railings
const COLS = [-90, -45, -24, -13, -10.5, -ROAD.shoulder, -DECK, -ROAD.half, -2.5, -0.15, 0.15, 2.5, ROAD.half, DECK, ROAD.shoulder, 10.5, 13, 24, 45, 90];
const CURB = [0.34, 0.33, 0.31], PIER = [0.2, 0.2, 0.21], BRIDGE_ROAD = [0.2, 0.2, 0.21], PATCH = [0.11, 0.11, 0.115], PATCH2 = [0.23, 0.22, 0.21];
const RIVER = -6;
const SIGN = [0.72, 0.56, 0.1], RAILC = [0.36, 0.3, 0.24], CONC = [0.36, 0.35, 0.33];                          // how far below the deck the river runs

/** How much river there is at s: 0 off a bridge, 1 under it, sloping banks at each end. */
export function riverAt(L, s) {
    for (const b of L.bridges || []) {
        const inside = Math.min(s - b.s0, b.s1 - s);
        if (inside > -6) return Math.max(0, Math.min(1, (inside + 6) / 12));
    }
    return 0;
}
const roughAt = (L, s) => (L.rough || []).some((r) => s >= r.s0 - 3 && s <= r.s1 + 3);

/** Which side the sea is on for a coast road (+1 right, -1 left). */
export const seaSide = (seed) => (seed & 1 ? 1 : -1);

/** Ground height beside the road at (s, d), relative to the road's own height there. */
export function terrain(L, s, d) {
    const a = Math.abs(d);
    const rv = L.bridges?.length ? riverAt(L, s) : 0;
    if (rv > 0 && a > DECK) return land(L, s, d, a) * (1 - rv) + RIVER * rv;
    return land(L, s, d, a);
}

function land(L, s, d, a) {
    if (a <= ROAD.shoulder) return 0;
    if (a <= 13) return -0.55 * Math.sin(((a - ROAD.shoulder) / (13 - ROAD.shoulder)) * Math.PI);
    if (L.biome === 'coast' && Math.sign(d) === L.sea && a > 15) return -1.6;
    const amp = BIOME[L.biome].hills * Math.min(1, (a - 13) / 30);
    return (noise2(L.seed, s * 0.012, d * 0.03) - 0.35) * amp * 2;
}

// ------------------------------------------------------------------ props
/** Every prop of a leg, sorted by s. Made once per leg from its seed. */
export function buildLeg(D, T, toKind, fromKind) {
    const rng = makeRng(mix(D.seed, 404));
    const L = { seed: D.seed, biome: D.biome, len: D.len, sea: seaSide(D.seed), props: [], T, final: D.final, bridges: T.bridges, rough: D.rough || [] };
    const P = L.props;
    const add = (s, d, kind, o = {}) => P.push({ s, d, kind, a: o.a ?? 0, w: o.w ?? 1, h: o.h ?? 1, dp: o.dp ?? 1, c: o.c ?? 0, n: rng() * 1e6 | 0 });
    const len = D.len;
    const side = () => (rng() < 0.5 ? -1 : 1);
    switch (D.biome) {
        case 'ruins':
            for (const sd of [-1, 1]) for (let s = 20 + rng() * 20; s < len + 120; s += rng.range(14, 26)) {
                const d = sd * rng.range(17, 30);
                if (rng() < 0.82) add(s, d, 'block', { w: rng.range(4, 8), h: rng.range(5, 24), dp: rng.range(4, 8), c: rng.int(0, 3), a: rng.range(-0.08, 0.08) });
                else add(s, d * 0.8, 'rubble', { w: rng.range(2, 5) });
            }
            for (let s = 30; s < len + 100; s += rng.range(30, 46)) add(s, side() * 7.5, 'lamp', { c: rng() < 0.2 ? 1 : 0 });
            for (let s = 150; s < len; s += rng.range(220, 420)) add(s, side() * 11, 'bus', { a: rng.range(-0.4, 0.4) });
            break;
        case 'coast':
            for (let s = 10 + rng() * 10; s < len + 120; s += rng.range(6, 14)) add(s, L.sea * rng.range(15, 26), 'rock', { w: rng.range(0.8, 2.6), h: rng.range(0.5, 2) });
            for (let s = 40; s < len + 120; s += rng.range(18, 34)) add(s, -L.sea * rng.range(16, 40), rng() < 0.6 ? 'cliff' : 'shrub', { w: rng.range(4, 10), h: rng.range(4, 14) });
            for (let s = 120; s < len; s += rng.range(260, 420)) add(s, L.sea * rng.range(28, 40), 'boat', { a: rng.range(-1, 1) });
            for (let s = 90; s < len; s += rng.range(70, 120)) add(s, -L.sea * 16, 'shack', { w: rng.range(2, 3.5), c: rng() < 0.12 ? 1 : 0 });
            add(len * rng.range(0.3, 0.7), L.sea * 70, 'lighthouse');
            break;
        case 'forest':
            for (const sd of [-1, 1]) for (let s = rng() * 4; s < len + 120; s += rng.range(3.5, 8)) {
                const d = sd * (12 + Math.pow(rng(), 1.6) * 45);
                add(s, d, 'pine', { h: rng.range(7, 15), w: rng.range(1.6, 3), c: rng.int(0, 2) });
            }
            for (let s = 80; s < len; s += rng.range(120, 260)) add(s, side() * 11.5, 'log', { a: rng.range(-0.3, 0.3) });
            break;
        case 'desert':
            for (let s = 10; s < len + 140; s += 44) add(s, 9.5, 'pole', { c: s });
            for (let s = 30; s < len + 100; s += rng.range(16, 40)) add(s, side() * rng.range(14, 40), rng() < 0.5 ? 'cactus' : 'stone', { h: rng.range(1.5, 4), w: rng.range(0.8, 2.5) });
            for (let s = 0; s < len + 300; s += rng.range(90, 170)) add(s, side() * rng.range(90, 150), 'mesa', { w: rng.range(18, 40), h: rng.range(14, 34), dp: rng.range(14, 30) });
            for (let s = 260; s < len; s += rng.range(300, 520)) add(s, side() * 12, 'bus', { a: rng.range(-0.6, 0.6), c: 1 });
            break;
        case 'wastes':
            for (const sd of [-1, 1]) for (let s = rng() * 20; s < len + 120; s += rng.range(14, 34)) add(s, sd * rng.range(14, 45), 'deadtree', { h: rng.range(3, 7) });
            for (let s = 60; s < len + 200; s += 120) add(s, -38, 'pylon', { c: s });
            for (let s = 50; s < len; s += rng.range(70, 160)) add(s, side() * rng.range(15, 30), 'crater', { w: rng.range(3, 7) });
            for (let s = 200; s < len; s += rng.range(260, 400)) add(s, side() * 11.5, 'bus', { a: rng.range(-0.5, 0.5) });
            break;
        case 'choir':
            for (const sd of [-1, 1]) for (let s = rng() * 20; s < len + 200; s += rng.range(16, 30)) {
                add(s, sd * rng.range(18, 40), 'tower', { w: rng.range(3, 7), h: rng.range(18, 60), dp: rng.range(3, 7), c: rng.int(0, 3) });
            }
            for (let s = 20; s < len; s += 36) add(s, (Math.floor(s / 36) & 1 ? 1 : -1) * 7.2, 'beacon');
            break;
    }
    // ---- the road's own furniture: warnings before the bends, chevrons round them, bridges, overpasses
    for (const g of T.segs) {
        if (g.kind === 'esses' && T.segs.some((o) => o.kind === 'esses' && o.s1 === g.s0)) continue;   // one sign for a run of esses
        const code = g.kind === 'hairpin' ? 2 : g.kind === 'esses' ? 3 : 0;
        add(Math.max(30, g.s0 - 50), ROAD.shoulder - 1.2, 'warn', { c: code, a: g.sign });
        if (g.kind !== 'esses') for (let s = g.s0 + 2; s < g.s1; s += 8) add(s, -g.sign * (ROAD.shoulder + 0.7), 'chev', { a: g.sign });
    }
    for (const r of L.rough) {
        // a bumpy-road sign, and a few cones someone set out long ago, one knocked over
        add(Math.max(30, r.s0 - 45), ROAD.shoulder - 1.2, 'warn', { c: 1, a: 1 });
        for (let i = 0; i < 3; i++) add(r.s0 - 6 + i * 3.5, (i & 1 ? -1 : 1) * rng.range(7.4, 8.4), 'cone', { c: rng() < 0.3 ? 1 : 0, a: rng.range(0, 6.3) });
    }
    for (const b of T.bridges) {
        for (let s = b.s0; s < b.s1 - 0.5; s += 6) add(s, 0, 'rail', { w: Math.min(6, b.s1 - s), c: Math.round((s - b.s0) / 6) });
        add(b.s0 - 2, 0, 'abut', { c: 0 });
        add(b.s1 + 2, 0, 'abut', { c: 1 });
    }
    const over = { ruins: 0.55, wastes: 0.35, desert: 0.2 }[D.biome] || 0;
    if (rng() < over) {
        for (let tries = 0; tries < 12; tries++) {
            const s = rng.range(220, len - 220);
            let ok = !T.bridges.some((b) => s > b.s0 - 40 && s < b.s1 + 40) && !(D.gates || []).some((g) => Math.abs(g.s - s) < 50);
            for (let x = s - 20; ok && x <= s + 20; x += 5) if (Math.abs(curvAt(T, x)) > 1 / 120) ok = false;
            if (ok) { add(s, 0, 'overpass', { c: rng() < 0.4 ? 1 : 0 }); break; }
        }
    }
    // gates at both ends
    add(4, 0, fromKind === 'haven' ? 'gate' : 'sign', { c: 0 });
    if (!D.final) add(len - 6, 0, toKind === 'haven' ? 'gate' : 'sign', { c: 1 });
    if (D.final) add(D.wall, 0, 'barrier');
    // nothing growing in the river, on the road round a hairpin's inside, or in a gate's fence line
    const keep = new Set(['warn', 'cone', 'chev', 'rail', 'abut', 'overpass', 'gate', 'sign', 'barrier', 'lighthouse']);
    L.props = P.filter((p) => {
        if (keep.has(p.kind)) return true;
        const a = Math.abs(p.d);
        if (a > DECK && T.bridges.some((b) => p.s > b.s0 - 10 && p.s < b.s1 + 10)) return false;
        if ((D.gates || []).some((g) => Math.abs(g.s - p.s) < 4 && a < 15)) return false;
        let kk = 0;
        for (let x = p.s - 30; x <= p.s + 30; x += 10) { const k = curvAt(T, x); if (Math.abs(k) > Math.abs(kk)) kk = k; }
        return !(Math.sign(p.d) === Math.sign(kk) && a * Math.abs(kk) > 0.7);
    });
    L.props.sort((a, b) => a.s - b.s);
    return L;
}

const BLOCKS = [[0.26, 0.25, 0.24], [0.3, 0.27, 0.23], [0.2, 0.22, 0.24], [0.28, 0.26, 0.28]];
const WIN_LIT = [0.95, 0.7, 0.35], WIN_DARK = [0.04, 0.04, 0.05];

/** Draw one prop. t: time (for flicker and the lighthouse beam). */
function drawProp(R, L, p, t, dark) {
    const T = L.T;
    const F = frameAt(T, p.s);
    const ch = Math.cos(F.h), sh = Math.sin(F.h);
    const x = F.x + ch * p.d, z = F.z - sh * p.d, y = F.y + terrain(L, p.s, p.d);
    const face = p.d > 0 ? -Math.PI / 2 : Math.PI / 2;       // toward the road
    const H = { x, y, z, h: F.h + p.a };
    switch (p.kind) {
        case 'block': {
            const c = BLOCKS[p.c];
            lbox(R, H, 0, p.h, 0, p.w, p.h, p.dp, c);
            // a jagged broken top
            if (p.n & 1) lbox(R, H, p.w * 0.4, p.h * 2 + 1, -p.dp * 0.3, p.w * 0.4, 1.2, p.dp * 0.5, c, 0, 0, 0.2);
            // windows on the road side, a few lit
            const fx = p.d > 0 ? -p.w - 0.02 : p.w + 0.02;
            const rows = Math.min(7, Math.floor(p.h / 1.7)), cols = Math.max(1, Math.floor(p.dp / 2));
            for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
                const hh = hash3(p.n, r, k);
                if (hh < 0.25) continue;
                const lit = hh > 0.985 && dark > 0.4;
                const [wx, wy, wz] = at(H, fx, 2 + r * 3.2, -p.dp + 1 + k * (2 * p.dp - 2) / Math.max(1, cols - 1 || 1));
                panel(R, wx, wy, wz, 0.02, 0.6, H.h + Math.PI / 2, lit ? WIN_LIT : WIN_DARK, lit ? EMIT : NOLAMP);
                if (lit) R.dot(wx, wy, wz, 1.2, 255, 180, 90, 0.25);
            }
            break;
        }
        case 'rubble':
            cone(R, x, y, z, p.w, p.w * 0.5, 5, [0.24, 0.23, 0.21], 0, p.n);
            box(R, x + 1, y + 0.4, z, 1.2, 0.3, 0.4, p.n, [0.3, 0.28, 0.25]);
            break;
        case 'lamp': {
            lbox(R, H, 0, 3, 0, 0.08, 3, 0.08, [0.2, 0.2, 0.22]);
            const arm = p.d > 0 ? -1 : 1;
            lbox(R, H, arm * 0.9, 5.95, 0, 0.9, 0.05, 0.06, [0.2, 0.2, 0.22]);
            const on = p.c === 1 && Math.sin(t * 23 + p.n) > -0.6;
            const [lx, ly, lz] = at(H, arm * 1.7, 5.85, 0);
            box(R, lx, ly, lz, 0.25, 0.08, 0.15, F.h, on ? [1, 0.75, 0.45] : [0.15, 0.15, 0.15], on ? EMIT : 0);
            if (on) R.dot(lx, ly - 0.2, lz, 3, 255, 190, 120, 0.22);
            break;
        }
        case 'bus': {
            const c = p.c ? [0.55, 0.48, 0.38] : [0.42, 0.3, 0.16];
            lbox(R, H, 0, 1.4, 0, 1.25, 1.2, 5.5, c, 0, 0, 0, 0.12);
            for (let i = -3; i <= 3; i++) lbox(R, H, p.d > 0 ? -1.27 : 1.27, 1.9, i * 1.5, 0.02, 0.4, 0.55, WIN_DARK, NOLAMP);
            break;
        }
        case 'rock':
            box(R, x, y + p.h * 0.4, z, p.w, p.h, p.w * 0.8, p.n * 0.01, [0.22, 0.23, 0.22], 0, 0.2, 0.15);
            break;
        case 'cliff':
            box(R, x, y + p.h * 0.5, z, p.w, p.h, p.w * 1.2, F.h + (p.n % 7) * 0.1, [0.28, 0.28, 0.26], 0, 0.1, 0.05);
            break;
        case 'shrub':
            cone(R, x, y, z, 1.4, 1.4, 5, [0.2, 0.24, 0.16], 0, p.n);
            break;
        case 'boat':
            lbox(R, H, 0, -0.6, 0, 1.6, 0.6, 4, [0.3, 0.22, 0.16], 0, 0, 0, 0.35);
            lbox(R, H, 0, 1.5, 0.5, 0.06, 2.2, 0.06, [0.3, 0.25, 0.2], 0, 0, 0.1, 0.35);
            break;
        case 'shack':
            lbox(R, H, 0, 1.4, 0, p.w, 1.4, p.w * 0.8, [0.3, 0.26, 0.2]);
            lbox(R, H, 0, 3.0, 0, p.w + 0.3, 0.15, p.w * 0.9, [0.22, 0.2, 0.18], 0, 0, 0, 0.25);
            if (p.c && dark > 0.4) { const [wx, wy, wz] = at(H, p.d > 0 ? -p.w - 0.02 : p.w + 0.02, 1.5, 0); panel(R, wx, wy, wz, 0.02, 0.4, H.h + Math.PI / 2, WIN_LIT, EMIT); R.dot(wx, wy, wz, 1.6, 255, 170, 80, 0.3); }
            break;
        case 'lighthouse': {
            for (let i = 0; i < 4; i++) box(R, x, y + 3 + i * 6, z, 2.2 - i * 0.3, 3, 2.2 - i * 0.3, 0.3, i & 1 ? [0.6, 0.58, 0.55] : [0.5, 0.15, 0.12]);
            const ly = y + 27;
            box(R, x, ly, z, 1.2, 1, 1.2, 0, [1, 0.9, 0.6], EMIT | NOFOG);
            // the beam: a long thin wedge turning, only half there
            const a = t * 0.9;
            const bx = Math.cos(a), bz = Math.sin(a);
            R.tri(x, ly, z, x + bx * 120 - bz * 9, ly - 6, z + bz * 120 + bx * 9, x + bx * 120 + bz * 9, ly - 6, z + bz * 120 - bx * 9, 0.6, 0.55, 0.4, EMIT | DOOR | NOFOG);
            R.dot(x, ly, z, 6, 255, 230, 160, 0.5);
            break;
        }
        case 'pine': {
            const c = p.c === 0 ? [0.08, 0.16, 0.1] : p.c === 1 ? [0.06, 0.12, 0.09] : [0.1, 0.14, 0.08];
            box(R, x, y + 1, z, 0.18, 1, 0.18, 0, [0.16, 0.11, 0.08]);
            const tiers = p.h > 11 ? 3 : 2;
            for (let i = 0; i < tiers; i++) cone(R, x, y + 1.2 + i * p.h * 0.26, z, p.w * (1 - i * 0.25), p.h * 0.45, 5, c, 0, p.n + i);
            break;
        }
        case 'log':
            lbox(R, H, 0, 0.35, 0, 3.5, 0.35, 0.35, [0.2, 0.15, 0.1], 0, Math.PI / 2 - 0.3);
            break;
        case 'pole': {
            lbox(R, H, 0, 4, 0, 0.1, 4, 0.1, [0.3, 0.24, 0.18]);
            lbox(R, H, 0, 7.6, 0, 1.0, 0.06, 0.06, [0.3, 0.24, 0.18]);
            // wires to the next pole
            const F2 = frameAt(T, p.s + 44);
            const x2 = F2.x + Math.cos(F2.h) * p.d, z2 = F2.z - Math.sin(F2.h) * p.d, y2 = F2.y + 7.6;
            for (const o of [-0.8, 0.8]) {
                const [ax, ay, az] = at(H, o, 7.65, 0);
                const ex = x2 + Math.cos(F2.h) * o, ez = z2 - Math.sin(F2.h) * o;
                const mx = (ax + ex) / 2, mz = (az + ez) / 2, my = (ay + y2) / 2 - 1.2;
                R.line(ax, ay, az, mx, my, mz, 30, 28, 26, 0.8);
                R.line(mx, my, mz, ex, y2, ez, 30, 28, 26, 0.8);
            }
            break;
        }
        case 'cactus':
            box(R, x, y + p.h / 2, z, 0.25, p.h / 2, 0.25, 0, [0.22, 0.3, 0.18]);
            box(R, x + 0.5, y + p.h * 0.6, z, 0.18, 0.5, 0.18, 0, [0.22, 0.3, 0.18]);
            break;
        case 'stone':
            box(R, x, y + p.w * 0.3, z, p.w, p.w * 0.5, p.w * 0.7, p.n * 0.01, [0.45, 0.33, 0.24], 0, 0.1, 0.1);
            break;
        case 'mesa':
            box(R, x, y + p.h / 2 - 2, z, p.w, p.h / 2 + 2, p.dp, F.h + (p.n % 5) * 0.2, [0.42, 0.28, 0.2]);
            box(R, x, y + p.h + 1, z, p.w * 0.75, 1.5, p.dp * 0.75, F.h + (p.n % 5) * 0.2, [0.46, 0.31, 0.22]);
            break;
        case 'deadtree': {
            const c = [0.15, 0.13, 0.11];
            box(R, x, y + p.h / 2, z, 0.16, p.h / 2, 0.16, p.n, c);
            for (let i = 0; i < 3; i++) {
                const a = p.n + i * 2.1, hh = p.h * (0.5 + i * 0.15);
                box(R, x + Math.cos(a) * 0.7, y + hh, z + Math.sin(a) * 0.7, 0.07, 0.07, 0.9, -a + Math.PI / 2, c, 0, 0.6);
            }
            break;
        }
        case 'pylon': {
            const c = [0.25, 0.25, 0.27];
            for (const o of [-1.4, 1.4]) lbox(R, H, o, 9, 0, 0.12, 9, 0.12, c, 0, 0, 0, -o * 0.05);
            lbox(R, H, 0, 15, 0, 3.5, 0.12, 0.12, c);
            lbox(R, H, 0, 10, 0, 2, 0.1, 0.1, c);
            const F2 = frameAt(T, p.s + 120);
            for (const o of [-3.3, 3.3]) {
                const [ax, ay, az] = at(H, o, 15, 0);
                const ex = F2.x + Math.cos(F2.h) * (p.d + o), ez = F2.z - Math.sin(F2.h) * (p.d + o), ey = F2.y + 15;
                const mx = (ax + ex) / 2, mz = (az + ez) / 2, my = (ay + ey) / 2 - 4;
                R.line(ax, ay, az, mx, my, mz, 28, 28, 30, 0.7);
                R.line(mx, my, mz, ex, ey, ez, 28, 28, 30, 0.7);
            }
            break;
        }
        case 'crater':
            cone(R, x, y + 0.05, z, p.w, -0.6, 7, [0.08, 0.07, 0.07], 0, p.n);
            cone(R, x, y, z, p.w * 1.2, 0.35, 7, [0.22, 0.2, 0.17], 0, p.n + 0.4);
            break;
        case 'tower': {
            const c = [0.04 + p.c * 0.01, 0.05, 0.06 + p.c * 0.01];
            lbox(R, H, 0, p.h, 0, p.w, p.h, p.dp, c);
            // cyan seams, pulsing upward
            const fx = p.d > 0 ? -p.w - 0.03 : p.w + 0.03;
            for (let i = 0; i < 5; i++) {
                const yy = ((i / 5 + t * 0.07 + p.n * 0.001) % 1) * p.h * 2;
                const [wx, wy, wz] = at(H, fx, yy, 0);
                panel(R, wx, wy, wz, p.dp * 0.9, 0.08, H.h + Math.PI / 2, [0.2, 0.85, 0.9], EMIT);
            }
            if (p.n & 1) { const [tx, ty, tz] = at(H, 0, p.h * 2 + 0.5, 0); R.dot(tx, ty, tz, 2, 255, 40, 40, 0.5 + 0.4 * Math.sin(t * 2 + p.n)); }
            break;
        }
        case 'beacon': {
            lbox(R, H, 0, 1.6, 0, 0.12, 1.6, 0.12, [0.1, 0.1, 0.12]);
            const on = Math.sin(t * 3 + p.s * 0.05) > 0;
            const [bx2, by2, bz2] = at(H, 0, 3.3, 0);
            box(R, bx2, by2, bz2, 0.18, 0.18, 0.18, 0, on ? [0.3, 1, 1] : [0.1, 0.2, 0.2], EMIT);
            if (on) R.dot(bx2, by2, bz2, 2.2, 80, 255, 255, 0.35);
            break;
        }
        case 'warn': {
            // a yellow diamond on a post, its arrow saying which way and how hard
            const Fs = { x, y, z, h: F.h };
            lbox(R, Fs, 0, 1.1, 0, 0.05, 1.1, 0.05, [0.3, 0.3, 0.3]);
            const [sx, sy, sz] = at(Fs, 0, 2.55, 0);
            box(R, sx, sy, sz, 0.48, 0.48, 0.03, F.h, SIGN, EMIT, 0, Math.PI / 4);
            const sg = p.a || 1;
            const shapes = [
                [[-0.1, -0.32, -0.1, 0.1], [-0.1, 0.1, 0.26, 0.1], [0.26, 0.1, 0.1, 0.24], [0.26, 0.1, 0.1, -0.04]],
                [[-0.3, -0.18, -0.15, -0.18], [-0.15, -0.18, -0.08, -0.06], [-0.08, -0.06, 0, -0.18], [0, -0.18, 0.08, -0.06], [0.08, -0.06, 0.15, -0.18], [0.15, -0.18, 0.3, -0.18], [-0.06, 0.06, 0.06, 0.06], [0, 0.06, 0, 0.22]],
                [[-0.16, -0.3, -0.16, 0.18], [-0.16, 0.18, 0.16, 0.18], [0.16, 0.18, 0.16, -0.18], [0.16, -0.22, 0.04, -0.06], [0.16, -0.22, 0.28, -0.06]],
                [[-0.02, -0.32, 0.12, -0.12], [0.12, -0.12, -0.12, 0.08], [-0.12, 0.08, 0.04, 0.3], [0.04, 0.3, -0.1, 0.24], [0.04, 0.3, 0.1, 0.16]],
            ];
            for (const [x0, y0, x1, y1] of shapes[p.c] || shapes[0]) {
                for (const o of [0, 0.025]) {
                    const [ax, ay, az] = at(Fs, x0 * sg + o, 2.55 + y0, -0.06), [bx, by, bz] = at(Fs, x1 * sg + o, 2.55 + y1, -0.06);
                    R.line(ax, ay, az, bx, by, bz, 25, 18, 6, 1);
                }
            }
            break;
        }
        case 'cone': {
            // an orange traffic cone, standing or on its side
            const Fs = { x, y, z, h: F.h + p.a };
            const C = [0.85, 0.36, 0.08], W = [0.85, 0.82, 0.75];
            if (p.c) {
                lbox(R, Fs, 0, 0.18, 0, 0.32, 0.16, 0.16, C);
                lbox(R, Fs, 0.05, 0.18, 0, 0.06, 0.17, 0.17, W);
            } else {
                lbox(R, Fs, 0, 0.03, 0, 0.26, 0.03, 0.26, C);
                lbox(R, Fs, 0, 0.22, 0, 0.16, 0.16, 0.16, C);
                lbox(R, Fs, 0, 0.44, 0, 0.11, 0.07, 0.11, W);
                lbox(R, Fs, 0, 0.6, 0, 0.07, 0.09, 0.07, C);
            }
            break;
        }
        case 'chev': {
            const Fs = { x, y, z, h: F.h };
            lbox(R, Fs, 0, 0.55, 0, 0.04, 0.55, 0.04, [0.28, 0.28, 0.28]);
            const [cx, cy, cz] = at(Fs, 0, 1.3, 0);
            panel(R, cx, cy, cz, 0.36, 0.26, F.h, SIGN, EMIT);
            const sg = p.a || 1;
            for (const o of [-0.1, 0.06]) {
                const [ax, ay, az] = at(Fs, (o - 0.08) * sg, 1.48, -0.05), [bx, by, bz] = at(Fs, (o + 0.12) * sg, 1.3, -0.05), [ex, ey, ez] = at(Fs, (o - 0.08) * sg, 1.12, -0.05);
                R.line(ax, ay, az, bx, by, bz, 20, 15, 5, 1);
                R.line(bx, by, bz, ex, ey, ez, 20, 15, 5, 1);
            }
            break;
        }
        case 'rail': {
            // a bridge, six metres at a time: posts and two rails a side, and a pier into the river now and then
            const Fs = { x: F.x, y: F.y, z: F.z, h: F.h };
            for (const sd of [-1, 1]) {
                const dx = sd * (ROAD.half + RAIL);
                lbox(R, Fs, dx, 0.55, 0, 0.08, 0.55, 0.08, RAILC);
                lbox(R, Fs, dx, 1.08, p.w / 2, 0.05, 0.05, p.w / 2, RAILC);
                lbox(R, Fs, dx, 0.55, p.w / 2, 0.04, 0.04, p.w / 2, RAILC);
                if (p.c % 3 === 1) lbox(R, Fs, sd * 3.2, RIVER / 2 - 0.2, 0, 0.7, -RIVER / 2, 0.9, PIER);
            }
            break;
        }
        case 'abut': {
            const Fs = { x: F.x, y: F.y, z: F.z, h: F.h };
            for (const sd of [-1, 1]) lbox(R, Fs, sd * (ROAD.half + RAIL + 0.3), 0.6, 0, 0.35, 0.6, 0.6, CONC);
            break;
        }
        case 'overpass': {
            // an old flyover across the road; some of them have lost their middle
            const Fs = { x: F.x, y: F.y, z: F.z, h: F.h };
            for (const sd of [-1, 1]) lbox(R, Fs, sd * 11.5, 3.5, 0, 0.7, 3.5, 1.3, CONC);
            if (p.c === 1) {
                lbox(R, Fs, -10, 7.4, 0, 7.6, 0.5, 2.6, CONC);
                lbox(R, Fs, 11.5, 7.4, 0, 5.6, 0.5, 2.6, CONC);
                for (let k = 0; k < 5; k++) {
                    const [ax, ay, az] = at(Fs, -2.4, 7.2, -2 + k), [bx, by, bz] = at(Fs, -1.2 + hash3(p.n, k) * 1.2, 4.6 + hash3(k, p.n) * 1.5, -2 + k);
                    R.line(ax, ay, az, bx, by, bz, 70, 45, 30, 1);
                }
                lbox(R, Fs, 10.8, 0.5, 2, 1.6, 0.5, 1.2, CONC, 0, 0.4);
            } else {
                lbox(R, Fs, 0, 7.4, 0, 17, 0.5, 2.6, CONC);
                for (const e of [-2.5, 2.5]) lbox(R, Fs, 0, 8.25, e, 17, 0.35, 0.1, CONC);
            }
            break;
        }
        case 'gate': {
            const c = [0.3, 0.26, 0.2];
            for (const o of [-8, 8]) {
                const [gx, gy, gz] = at(F, o, 3.5, 0);
                box(R, gx, gy, gz, 1.2, 3.5, 1.2, F.h, c);
                box(R, gx, gy + 4, gz, 0.4, 0.3, 0.4, F.h, [1, 0.75, 0.4], EMIT);
                R.dot(gx, gy + 4, gz, 4, 255, 190, 110, 0.4);
            }
            const [bx2, by2, bz2] = at(F, 0, 6.6, 0);
            box(R, bx2, by2, bz2, 8, 0.35, 0.3, F.h, [0.25, 0.2, 0.15]);
            const [fx, fy, fz] = at(F, 0, 5.6, 0);
            panel(R, fx, fy, fz, 2.2, 0.55, F.h, [0.75, 0.5, 0.2], EMIT);
            break;
        }
        case 'sign': {
            const [sx, sy, sz] = at(F, 7, 1.4, 0);
            box(R, sx, sy, sz, 0.07, 1.4, 0.07, F.h, [0.3, 0.3, 0.3]);
            box(R, sx, sy + 1.6, sz, 1.1, 0.4, 0.04, F.h, [0.25, 0.35, 0.3]);
            break;
        }
        case 'barrier': {
            for (let o = -12; o <= 12; o += 2) {
                const [bx2, by2, bz2] = at(F, o, 2.2, 0);
                box(R, bx2, by2, bz2, 0.45, 2.2, 0.45, F.h, [0.05, 0.06, 0.07]);
                const pulse = 0.6 + 0.4 * Math.sin(t * 5 + o);
                box(R, bx2, by2 + 2.4, bz2, 0.2, 0.2, 0.2, F.h, [0.2 * pulse, pulse, pulse], EMIT);
            }
            // a lattice of light between them
            for (let k = 0; k < 4; k++) {
                const [ax, ay, az] = at(F, -12, 0.6 + k * 1.1, 0), [ex, ey, ez] = at(F, 12, 0.6 + k * 1.1, 0);
                R.line(ax, ay, az, ex, ey, ez, 80, 240, 255, 0.6);
            }
            break;
        }
    }
}

// ------------------------------------------------------------------ the ground
// rows of ground: close together near the car, wider apart further along the road either way
const rowsFor = (s0, carS, s1) => {
    const rows = [];
    let s = Math.max(0, Math.floor(s0 / 4) * 4);
    while (s <= s1) {
        rows.push(s);
        const g = Math.abs(s - carS);
        s += g < 48 ? 4 : g < 120 ? 8 : 16;
    }
    return rows;
};
const Q = new Float32Array(COLS.length * 3), Q2 = new Float32Array(COLS.length * 3);

function groundRow(L, s, out) {
    const F = frameAt(L.T, Math.min(s, L.len));
    const ch = Math.cos(F.h), sh = Math.sin(F.h);
    // past the end of the road, the road carries on straight into the gate's yard
    const over = Math.max(0, s - L.len);
    const fx = F.x + Math.sin(F.h) * over, fz = F.z + Math.cos(F.h) * over;
    // on the inside of a tight bend the far ground would fold back over the road: it is pulled in short
    let kk = 0;
    for (let x = s - 16; x <= s + 16; x += 8) { const k = curvAt(L.T, Math.min(L.len, Math.max(0, x))); if (Math.abs(k) > Math.abs(kk)) kk = k; }
    const inner = kk ? 0.8 / Math.abs(kk) : Infinity, inSide = Math.sign(kk);
    for (let i = 0; i < COLS.length; i++) {
        let d = COLS[i];
        if (Math.sign(d) === inSide && Math.abs(d) > inner) d = inSide * Math.max(ROAD.edge + 1, inner);
        out[i * 3] = fx + ch * d;
        out[i * 3 + 1] = F.y + terrain(L, s, d);
        out[i * 3 + 2] = fz - sh * d;
    }
}

function colourFor(L, s, i, row) {
    const d0 = COLS[i], d1 = COLS[i + 1], m = (d0 + d1) / 2, a = Math.abs(m);
    const j = (hash3(row, i, L.seed) - 0.5) * 0.04;
    let c;
    const rv = L.bridges?.length ? riverAt(L, s + 2) : 0;
    if (rv > 0.5) {
        // the bridge: deck, curbs, the side of the deck, and the river under it
        if (a < 0.2) c = (Math.floor(s / 4) & 1) ? PAINT : BRIDGE_ROAD;
        else if (a < ROAD.half) c = BRIDGE_ROAD;
        else if (a < DECK) c = CURB;
        else if (a < ROAD.shoulder) c = PIER;
        else return WATER;
        return [c[0] + j, c[1] + j, c[2] + j];
    }
    if (a < 0.2) c = (Math.floor(s / 4) & 1) && !L.final && !roughAt(L, s) ? PAINT : ASPHALT;
    else if (a < ROAD.half) {
        const h = hash3(row * 3, i, L.seed);
        c = roughAt(L, s) ? (h > 0.62 ? PATCH : h > 0.4 ? PATCH2 : ASPHALT) : h > 0.96 ? DITCH : ASPHALT;
    }
    else if (a < ROAD.shoulder) c = GRAVEL;
    else if (a < 13) c = DITCH;
    else if (L.biome === 'coast' && Math.sign(m) === L.sea && a > 14) return WATER;
    else c = hash3(row, i * 7, L.seed) > 0.5 ? BIOME[L.biome].ground : BIOME[L.biome].ground2;
    if (L.biome === 'choir' && a > 13 && (Math.floor(s / 16) + i) % 5 === 0) return [0.05, 0.35, 0.4];
    return [c[0] + j, c[1] + j, c[2] + j];
}

export function drawGround(R, L, carS, s0, s1, t) {
    const rows = rowsFor(Math.min(s0, carS - 16), carS, s1);
    groundRow(L, rows[0], Q);
    for (let r = 1; r < rows.length; r++) {
        const A = (r & 1) ? Q : Q2, B = (r & 1) ? Q2 : Q;
        groundRow(L, rows[r], B);
        const s = rows[r - 1], row = Math.floor(s / 4);
        for (let i = 0; i < COLS.length - 1; i++) {
            const c = colourFor(L, s, i, row);
            const water = c === WATER;
            const flags = water ? 0 : 0;
            const k = i * 3, k2 = (i + 1) * 3;
            let wy = 0;
            if (water) wy = Math.sin(t * 1.3 + s * 0.2 + i) * 0.08;
            quad(R, A[k], A[k + 1] + wy, A[k + 2], A[k2], A[k2 + 1] + wy, A[k2 + 2], B[k2], B[k2 + 1] + wy, B[k2 + 2], B[k], B[k + 1] + wy, B[k + 2], c, flags);
        }
    }
}

// ------------------------------------------------------------------ the skyline
/** A ring of silhouettes around the camera, far beyond the fog, tinted toward the horizon. */
export function drawSkyline(R, kind, seed, ex, ey, ez, fog, t) {
    const N = 48, rad = 700;
    const tone = (k) => [fog[0] / 255 * k, fog[1] / 255 * k, fog[2] / 255 * k];
    const base = ey - 40;
    for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
        let h0, h1;
        const n = (a) => noise1(seed, a * 3);
        switch (kind) {
            case 'city': h0 = 20 + (hash3(seed, i, 1) * 70) * (n(a0) > 0.3 ? 1 : 0.3); h1 = h0; break;
            case 'trees': h0 = 25 + n(a0) * 30 + hash3(seed, i, 2) * 15; h1 = 25 + n(a1) * 30; break;
            case 'dunes': h0 = 15 + n(a0) * 35; h1 = 15 + n(a1) * 35; break;
            case 'sea': h0 = 10 + Math.max(0, Math.sin(a0 * 2 + seed)) * 50; h1 = 10 + Math.max(0, Math.sin(a1 * 2 + seed)) * 50; break;
            case 'spires': h0 = 30 + hash3(seed, i, 3) * 160; h1 = h0 * 0.2; break;
            default: h0 = 12 + n(a0) * 20; h1 = 12 + n(a1) * 20;
        }
        const x0 = ex + Math.sin(a0) * rad, z0 = ez + Math.cos(a0) * rad, x1 = ex + Math.sin(a1) * rad, z1 = ez + Math.cos(a1) * rad;
        const c = tone(0.55);
        quad(R, x0, base, z0, x1, base, z1, x1, ey + h1, z1, x0, ey + h0, z0, c, EMIT | NOFOG);
        if (kind === 'spires' && (i % 3) === 0) {
            const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
            R.dot(xm, ey + h0 * 0.9, zm, 18, 60, 230, 255, 0.35 + 0.25 * Math.sin(t * 2 + i), false);
        }
        if (kind === 'city' && hash3(seed, i, 9) > 0.93) R.dot((x0 + x1) / 2, ey + h0 * 0.6, (z0 + z1) / 2, 7, 255, 180, 100, 0.25, false);
    }
}

/** Props of the leg between s0 and s1. Returns how many were drawn. */
export function drawProps(R, L, s0, s1, t, dark, lod = s0 + 160) {
    const P = L.props;
    // binary search for the first prop at or past s0
    let lo = 0, hi = P.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].s < s0) lo = m + 1; else hi = m; }
    let n = 0;
    for (let i = lo; i < P.length && P[i].s <= s1; i++) {
        const p = P[i];
        // far props: only the big ones
        if (p.s > lod && (p.kind === 'pine' || p.kind === 'rock' || p.kind === 'cactus' || p.kind === 'shrub')) continue;
        drawProp(R, L, p, t, dark);
        n++;
    }
    return n;
}
