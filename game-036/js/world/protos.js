/**
 * protos.js — the shared model library. Every tree, stone and animal is an instance of one of these,
 * so workers hold one copy of each shape and a list of places. Built from a fixed seed: the ids are
 * the same in every thread.
 *
 * Each entry has up to three levels of detail (near, middle, far). They share a silhouette, so the
 * change is hard to see.
 */
import { makeMesh, addVert, addTri, mergeMesh, buildCylinder, buildCone, buildBlob, buildBox } from '../engine/mesh.js';
import { MAT, compileMesh } from '../engine/raster.js';
import { makeRng } from './noise.js';

export const PROTOS = [];              // { name, lod: [near, mid, far] }
export const PROTO_ID = {};

const mats = (m, mt) => { for (const t of m.tris) t[4] = mt; return m; };
const add = (name, ...lod) => { PROTO_ID[name] = PROTOS.length; PROTOS.push({ name, lod: lod.map(compileMesh) }); };
const vary = (c, rng, a) => { const d = (rng() - 0.5) * a; return [c[0] + d, c[1] + d * 1.2, c[2] + d * 0.6]; };

/** A tapered limb from point a to point b. */
function limb(m, a, b, r0, r1, segs, color, mt = MAT.ROCK) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map((v) => v / l);
    const u0 = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [u0[1] * f[2] - u0[2] * f[1], u0[2] * f[0] - u0[0] * f[2], u0[0] * f[1] - u0[1] * f[0]];
    const ul = Math.hypot(...u); u = u.map((v) => v / ul);
    const w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const A = [], B = [];
    for (let i = 0; i < segs; i++) {
        const t = i / segs * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        A.push(addVert(m, ...a.map((v, k) => v + (u[k] * c + w[k] * s) * r0)));
        B.push(addVert(m, ...b.map((v, k) => v + (u[k] * c + w[k] * s) * r1)));
    }
    for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        m.tris.push([A[i], A[j], B[j], color, mt], [A[i], B[j], B[i], color, mt]);
    }
}

/** One continuous tube through several points, so its sections share their rings and never gape. */
function tube(m, pts, radii, segs, colors, mt = MAT.ROCK) {
    let L = null;
    pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map((v) => v / l);
        // The ring lies square to the tube. Trunks climb, so +X is always a safe reference.
        const k = f[0], u0 = [1 - f[0] * k, -f[1] * k, -f[2] * k], ul = Math.hypot(...u0) || 1, u = u0.map((v) => v / ul), w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], R = [];
        for (let s = 0; s < segs; s++) { const t = s / segs * 6.2832, c = Math.cos(t) * radii[i], q = Math.sin(t) * radii[i]; R.push(addVert(m, p[0] + u[0] * c + w[0] * q, p[1] + u[1] * c + w[1] * q, p[2] + u[2] * c + w[2] * q)); }
        if (L) for (let s = 0; s < segs; s++) { const j = (s + 1) % segs, c = colors[(i - 1) % colors.length]; m.tris.push([L[s], L[j], R[j], c, mt], [L[s], R[j], R[s], c, mt]); }
        L = R;
    });
}

/** Foliage ball: darker underneath, brighter on top. */
function puff(m, x, y, z, r, detail, color, rng, squash = 0.82) {
    const b = buildBlob(r, detail, color, detail ? 0.17 : 0.1, rng);
    for (const t of b.tris) {
        const cy = (b.verts[t[0]][1] + b.verts[t[1]][1] + b.verts[t[2]][1]) / 3 / r, k = 0.95 + cy * 0.05 + (rng() - 0.5) * 0.02;
        t[3] = color.map((c) => c * k); t[4] = MAT.LEAF;
        const n = [0, 1, 2].map((q) => b.verts[t[0]][q] + b.verts[t[1]][q] + b.verts[t[2]][q]), l = Math.hypot(...n) || 1; t[5] = n.map((q) => q / l);
    }
    for (const v of b.verts) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[3] = 0; v[4] = v[0] / l; v[5] = v[1] / l; v[6] = v[2] / l; v[1] *= squash; }
    mergeMesh(m, b, x, y, z);
}

/** Loose sprays of leaf standing out from a foliage ball, so its outline is ragged up close. */
function leaves(m, x, y, z, r, n, color, rng, squash) {
    for (let i = 0; i < n; i++) {
        const u = rng() * 1.7 - 0.7, a = rng() * 6.283, h = Math.sqrt(1 - Math.min(1, u * u)), nx = Math.cos(a) * h, nz = Math.sin(a) * h, k = m.verts.length, s = r * (0.11 + rng() * 0.1), t = rng() * 6.283;
        const px = x + nx * r * 0.83, py = y + u * r * 0.83 * squash, pz = z + nz * r * 0.83, tx = -nz * Math.cos(t), ty = Math.sin(t), tz = nx * Math.cos(t), v = 0.8 + u * 0.16 + rng() * 0.3, c = color.map((q) => q * v);
        m.verts.push([px - tx * s, py - ty * s, pz - tz * s], [px + tx * s, py + ty * s, pz + tz * s], [px + nx * s * 1.25 + tx * s * 0.8, py + u * s - s * 0.95, pz + nz * s * 1.25 + tz * s * 0.8, 0.1], [px + nx * s * 1.1 - tx * s * 0.8, py + u * s - s * 0.8, pz + nz * s * 1.1 - tz * s * 0.8, 0.1]);
        m.tris.push([k, k + 1, k + 2, c, MAT.CARD], [k, k + 2, k + 3, c.map((q) => q * 0.93), MAT.CARD]);
    }
}

function broadleaf(seed, lod, { bark, leaf, h, spread, puffs, r, lean = 0.25, thin = 1 }) {
    const rng = makeRng(seed), m = makeMesh(), segs = [7, 5, 3][lod], tr = 0.24 * thin;
    const lx = (rng() - 0.5) * lean * 2, lz = (rng() - 0.5) * lean * 2, top = [lx, h, lz];
    if (lod < 2) tube(m, [[0, -0.4, 0], [lx * 0.08, h * 0.12, lz * 0.08], [lx * 0.35, h * 0.45, lz * 0.35], top], [tr * 1.7, tr * 1.2, tr, tr * 0.5], segs, [bark]);
    else limb(m, [0, -0.4, 0], top, tr * 1.3, tr * 0.6, 3, bark);
    const list = [[lx, h + r * 0.55, lz, r]];
    for (let i = 0; i < puffs; i++) {
        const a = (i + rng() * 0.6) / puffs * Math.PI * 2, d = spread * (0.75 + rng() * 0.4);
        list.push([lx + Math.cos(a) * d, h + (rng() - 0.25) * r * 0.75, lz + Math.sin(a) * d, r * (0.62 + rng() * 0.24)]);
    }
    if (lod) {
        // Farther off, one skin drawn round the very same puffs: from the crown's middle, each point goes out
        // to the farthest puff in its direction. The outline is the near tree's, for a fraction of the faces.
        const c = [0, 1, 2].map((k) => list.reduce((t, p) => t + p[k], 0) / list.length), b = buildBlob(1, lod === 1 ? 2 : 1, vary(leaf, rng, 12), 0, rng);
        for (const v of b.verts) {
            const l = Math.hypot(...v), d = v.map((q) => q / l); let far = 0.35;
            for (const p of list) { const o = [c[0] - p[0], (c[1] - p[1]) / 0.82, c[2] - p[2]], e = [d[0], d[1] / 0.82, d[2]], A = e[0] ** 2 + e[1] ** 2 + e[2] ** 2, B = o[0] * e[0] + o[1] * e[1] + o[2] * e[2], C = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - p[3] ** 2, D = B * B - A * C; if (D > 0) far = Math.max(far, (-B + Math.sqrt(D)) / A); }
            const k = far * (0.94 + rng() * 0.1); v[0] = c[0] + d[0] * k; v[1] = c[1] + d[1] * k; v[2] = c[2] + d[2] * k; v[3] = 0; v[4] = d[0]; v[5] = d[1]; v[6] = d[2];
        }
        for (const t of b.tris) { const k = 0.96 + rng() * 0.08; t[3] = t[3].map((q) => q * k); t[4] = MAT.LEAF; }
        mergeMesh(m, b);
        if (lod === 1) list.forEach(([x, y, z, q], i) => leaves(m, x, y, z, q, 6, vary(leaf, rng, 14), makeRng(seed * 37 + i), 0.82));
        return m;
    }
    list.forEach(([x, y, z, q], i) => {
        const c = vary(leaf, rng, 22), sub = makeRng(seed * 31 + i);
        if (i && lod === 0) limb(m, [lx * 0.6, h * 0.62, lz * 0.6], [x * 0.85, y - q * 0.2, z * 0.85], tr * 0.5, tr * 0.2, 4, bark);
        if (lod === 2 && i > 3) return;
        puff(m, x, y, z, lod === 2 ? q * 1.14 : q, lod === 0 ? (i < 2 ? 2 : 1) : lod === 1 ? (i < 4 ? 1 : 0) : 0, c, sub);
        if (lod < 2) leaves(m, x, y, z, q, lod ? 9 : 42, c, sub, 0.82);
    });
    return m;
}

function pine(seed, lod) {
    const rng = makeRng(seed), m = makeMesh(), H = 8 + rng() * 2.2, tiers = [7, 6, 4][lod], segs = [14, 10, 6][lod];      // every version keeps the zigzag hem
    limb(m, [0, -0.4, 0], [0, H * 0.9, 0], 0.2, 0.05, [6, 4, 3][lod], [86, 62, 46]);
    for (let i = 0; i < tiers; i++) {
        const t = i / tiers, y0 = 2.7 + (H - 2.7) * t * 0.94, r = (1.95 * (1 - t) + 0.28) * (0.96 + 0.08 * Math.sin(seed * 3 + t * 21)), hh = (H - 1.4) / tiers * 1.75;
        const c = [44 + i * 3, 88 + i * 5, 56 + i * 2], apex = addVert(m, 0, y0 + hh, 0), under = addVert(m, 0, y0 + hh * 0.22, 0), ring = [], tw = rng() * 6;
        for (let k = 0; k < segs; k++) { const a = k / segs * Math.PI * 2 + tw, q = r * (k & 1 ? 0.7 : 1.05) + rng() * 0.12; const i0 = addVert(m, Math.cos(a) * q, y0 - 0.14 * r + (rng() - 0.5) * 0.14, Math.sin(a) * q); m.verts[i0].push(0, Math.cos(a) * 0.93, 0.36, Math.sin(a) * 0.93); ring.push(i0); }
        m.verts[apex].push(0, 0, 1, 0); m.verts[under].push(0, 0, -0.6, 0);
        for (let k = 0; k < segs; k++) { const j = (k + 1) % segs, s = 0.96 + rng() * 0.08; m.tris.push([apex, ring[j], ring[k], c.map((v) => v * s), MAT.LEAF], [under, ring[k], ring[j], c.map((v) => v * 0.8), MAT.LEAF]); }
    }
    return m;
}

function cypress(seed, lod) {
    const rng = makeRng(seed), m = makeMesh(), N = [11, 8, 5][lod], K = [11, 8, 6][lod], C = [54, 94, 56], H = 5.4, prof = (t) => 0.8 * Math.sin(Math.PI * Math.min(1, 0.17 + t * 0.83)) ** 0.75 * (1 - t * 0.28);
    limb(m, [0, -0.3, 0], [0, 1.2, 0], 0.16, 0.12, [6, 4, 3][lod], [92, 74, 58]);
    // One tapering flame with a ragged surface. Every level of detail samples the same bumps, so it holds its shape.
    const bump = (t, a) => 1 + 0.13 * Math.sin(a * 3 + t * 17 + seed) + 0.09 * Math.sin(a * 5 - t * 29 + seed * 2), at = (t, a, k = 1) => { const r = prof(t) * bump(t, a) * k; return [Math.cos(a) * r, 0.75 + t * H, Math.sin(a) * r, 0, Math.cos(a) * 0.95, 0.05 + t * 0.35, Math.sin(a) * 0.95]; };
    let L = null; const lo = addVert(m, 0, 0.72, 0), hi = addVert(m, 0, 0.95 + H, 0); m.verts[lo].push(0, 0, -1, 0); m.verts[hi].push(0, 0, 1, 0);
    for (let i = 0; i <= N; i++) {
        const t = i / N * 0.97, R = Array.from({ length: K }, (_, k) => m.verts.push(at(t, (k + (i & 1) * 0.5) / K * 6.2832)) - 1);
        for (let k = 0; k < K; k++) {
            const j = (k + 1) % K, a = (k + 0.5) / K * 6.2832, n = [Math.cos(a) * 0.94, 0.12 + t * 0.3, Math.sin(a) * 0.94], c = () => { const s = 0.92 + t * 0.1 + rng() * 0.04; return C.map((v) => v * s); };
            if (L) { if (i & 1) m.tris.push([L[k], R[k], L[j], c(), MAT.LEAF, n], [L[j], R[k], R[j], c(), MAT.LEAF, n]); else m.tris.push([L[k], R[j], L[j], c(), MAT.LEAF, n], [L[k], R[k], R[j], c(), MAT.LEAF, n]); } else m.tris.push([lo, R[k], R[j], c(), MAT.LEAF, [0, -1, 0]]);
            if (i === N) m.tris.push([hi, R[j], R[k], c(), MAT.LEAF, n]);
        }
        L = R;
    }
    // Sprays that point up and out, as the tree's own do.
    if (lod < 2) for (let i = 0; i < (lod ? 26 : 120); i++) { const t = rng() * 0.96, a = rng() * 6.2832, p = at(t, a, 0.93), q = at(Math.min(1, t + 0.05 + rng() * 0.035), a + (rng() - 0.5) * 0.12, 1.12), w = 0.05 + rng() * 0.05, k = m.verts.length, s = 0.86 + rng() * 0.36; m.verts.push([p[0] - Math.sin(a) * w, p[1], p[2] + Math.cos(a) * w], [p[0] + Math.sin(a) * w, p[1], p[2] - Math.cos(a) * w], [q[0], q[1], q[2], 0.08]); m.tris.push([k, k + 1, k + 2, C.map((v) => v * s), MAT.CARD, [Math.cos(a), 0.3, Math.sin(a)]]); }
    return m;
}

function palm(seed, lod) {
    const rng = makeRng(seed), m = makeMesh(), H = 4.8 + rng() * 1.8, bend = 0.8 + rng() * 1.1, n = [7, 4, 2][lod];
    const line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [bend * t * t, i ? H * t : -0.4, 0]; }), p = line[n];
    tube(m, line, line.map((_, i) => 0.24 - i / n * 0.1 + (i % 2) * 0.012), [8, 5, 3][lod], [[148, 122, 88], [130, 106, 76]]);
    const F = [11, 9, 6][lod], K = [4, 3, 2][lod];
    for (let f = 0; f < F; f++) {
        const a = f / F * Math.PI * 2 + rng() * 0.3, len = 2.2 + rng() * 0.6, dr = 0.7 + rng() * 1.1, c = vary([92, 140, 58], rng, 26);
        let L = null;
        for (let k = 0; k <= K; k++) {
            const t = k / K, d = len * t, w = 0.36 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) + 0.01, y = p[1] + 0.5 * t - dr * t * t * 1.7;
            const x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d, ox = -Math.sin(a) * w, oz = Math.cos(a) * w, i = m.verts.length;
            m.verts.push([x + ox, y - w * 0.5, z + oz, t * 0.5], [x, y, z, t * 0.5], [x - ox, y - w * 0.5, z - oz, t * 0.5]);
            if (L !== null) for (const [q, r] of [[0, 1], [1, 2]]) m.tris.push([L + q, i + q, i + r, c, MAT.BLADE], [L + q, i + r, L + r, c, MAT.BLADE]);
            L = i;
        }
    }
    for (let i = 0; i < 3 && lod < 2; i++) { const b = mats(buildBlob(0.16, 0, [96, 68, 40], 0.1, rng), MAT.FLAT); mergeMesh(m, b, p[0] + Math.cos(i * 2.1) * 0.2, p[1] - 0.12, Math.sin(i * 2.1) * 0.2); }
    return m;
}

function rock(seed, lod) {
    const rng = makeRng(seed), g = 128 + rng() * 26, m = buildBlob(0.8, [2, 1, 0][lod], [g, g - 4, g - 14], lod ? 0.2 : 0.13, rng);
    const sx = 0.85 + rng() * 0.6, sz = 0.85 + rng() * 0.5, sy = 0.55 + rng() * 0.5;
    for (const v of m.verts) { v[0] *= sx; v[2] *= sz; v[1] = Math.max(-0.2, v[1] * sy) + 0.18; }
    for (const t of m.tris) { const y = (m.verts[t[0]][1] + m.verts[t[1]][1] + m.verts[t[2]][1]) / 3; t[3] = y > 0.42 * sy + 0.2 && rng() < 0.55 ? [112, 128, 82] : vary(t[3], rng, 18); }
    return mats(m, MAT.ROCK);
}

/** Leaning triangles with free-swinging tips. colour 0 = take the ground's. */
function blades(rng, n, h, w, spread, color, bend = 0.3) {
    const m = makeMesh();
    for (let i = 0; i < n; i++) {
        const a = rng() * 6.28, x = (rng() - 0.5) * spread, z = (rng() - 0.5) * spread, hh = h * (0.6 + rng() * 0.6), l = (rng() - 0.5) * bend * 2, b = rng() * 6.28, k = m.verts.length;
        m.verts.push([x - Math.cos(a) * w, -0.03, z - Math.sin(a) * w], [x + Math.cos(a) * w, -0.03, z + Math.sin(a) * w], [x + Math.cos(b) * l, hh, z + Math.sin(b) * l, hh]);
        m.tris.push([k, k + 1, k + 2, color, MAT.BLADE]);
    }
    return m;
}

function flowers(rng, petal) {
    const m = blades(rng, 7, 0.22, 0.03, 0.8, [0, 0, 0]);
    for (let i = 0; i < 6; i++) {
        const x = (rng() - 0.5) * 0.9, z = (rng() - 0.5) * 0.9, h = 0.24 + rng() * 0.24, r = 0.07 + rng() * 0.035, k = m.verts.length, c = vary(petal, rng, 24);
        m.verts.push([x - 0.012, 0, z], [x + 0.012, 0, z], [x, h, z, h]);
        m.tris.push([k, k + 1, k + 2, [84, 122, 56], MAT.BLADE]);
        const n = m.verts.length; m.verts.push([x, h + 0.02, z, h]);
        for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283; m.verts.push([x + Math.cos(a) * r, h + 0.035, z + Math.sin(a) * r, h]); }
        for (let p = 0; p < 5; p++) m.tris.push([n, n + 1 + p, n + 1 + (p + 1) % 5, p % 2 ? c : c.map((v) => v * 0.9), MAT.BLADE]);
        const e = m.verts.length; m.verts.push([x - 0.022, h + 0.05, z - 0.02, h], [x + 0.022, h + 0.05, z - 0.02, h], [x, h + 0.05, z + 0.025, h]);
        m.tris.push([e, e + 1, e + 2, [250, 214, 90], MAT.BLADE]);
    }
    return m;
}

function fern(rng) {
    const m = makeMesh();
    for (let f = 0; f < 8; f++) {
        const a = f / 8 * 6.283 + rng() * 0.4, len = 0.6 + rng() * 0.25, c = vary([76, 124, 50], rng, 24);
        let L = null;
        for (let k = 0; k <= 3; k++) {
            const t = k / 3, w = 0.11 * (1 - t) + 0.012, d = len * t, y = 0.5 * t - 0.42 * t * t + 0.03, i = m.verts.length;
            m.verts.push([Math.cos(a) * d - Math.sin(a) * w, y, Math.sin(a) * d + Math.cos(a) * w, t * 0.3], [Math.cos(a) * d + Math.sin(a) * w, y, Math.sin(a) * d - Math.cos(a) * w, t * 0.3]);
            if (L !== null) m.tris.push([L, L + 1, i + 1, c, MAT.BLADE], [L, i + 1, i, c, MAT.BLADE]);
            L = i;
        }
    }
    return m;
}

const box = (m, w, h, d, c, x, y, z, mt = MAT.FLAT, rot = 0) => mergeMesh(m, mats(buildBox(w, h, d, c), mt), x, y, z, rot);

const CORE = [74, 70, 64];       // what you glimpse between stones: shadow, never daylight

// ---------- the list ----------
const OAK = { bark: [96, 72, 52], leaf: [92, 134, 52], h: 3.6, spread: 1.55, puffs: 6, r: 1.55 };
const BIRCH = { bark: [214, 208, 194], leaf: [138, 164, 66], h: 4.2, spread: 0.75, puffs: 4, r: 1.05, thin: 0.6 };
const BLOSSOM = { bark: [98, 70, 62], leaf: [232, 168, 186], h: 3, spread: 1.25, puffs: 6, r: 1.15, thin: 0.8, lean: 0.4 };
for (let v = 1; v <= 4; v++) {
    const L = [0, 1, 2], g = (v - 2.5) * 9;
    add('oak' + v, ...L.map((l) => broadleaf(100 + v, l, { ...OAK, leaf: [92 + g * 1.5, 134 + g, 52], h: 3.7 + v * 0.25 })));
    add('birch' + v, ...L.map((l) => broadleaf(200 + v, l, { ...BIRCH, leaf: [142 + g * 2, 164, 62] })));
    add('blossom' + v, ...L.map((l) => broadleaf(300 + v, l, { ...BLOSSOM, leaf: [236, 172 + g * 1.4, 190 + g] })));
    add('pine' + v, ...L.map((l) => pine(400 + v, l)));
    add('cypress' + v, ...L.map((l) => cypress(500 + v, l)));
    add('palm' + v, ...L.map((l) => palm(600 + v, l)));
    add('rock' + v, ...L.map((l) => rock(700 + v, l)));
    const r = makeRng(800 + v);
    const bush = (l) => { const m = makeMesh(), q = makeRng(820 + v), lq = makeRng(840 + v); for (let i = 0; i < 3; i++) leaves(m, Math.cos(i * 2.1 + v) * 0.42, 0.38, Math.sin(i * 2.1 + v) * 0.42, l ? 0.72 : 0.66, l ? 9 : 52, [82, 122, 52], lq, 0.85); for (let i = 0; i < 3; i++) puff(m, Math.cos(i * 2.1 + v) * 0.42, 0.36, Math.sin(i * 2.1 + v) * 0.42, 0.52 + q() * 0.14, l ? 0 : 1, vary([84, 124, 52], q, 24), q, 0.85); return m; };
    add('bush' + v, bush(0), bush(1));
    { const g = bush(0), q = makeRng(850 + v); for (let i = 0; i < 90; i++) { const t = g.tris[g.tris.length - 1 - ((q() * 96) | 0)], c = [0, 1, 2].map((k) => (g.verts[t[0]][k] + g.verts[t[1]][k] + g.verts[t[2]][k]) / 3 + (q() - 0.5) * 0.16), k = g.verts.length, s = 0.05 + q() * 0.035; if (c[1] < 0.3) continue; g.verts.push([c[0] - s, c[1], c[2] - s, 0], [c[0] + s, c[1], c[2] + s, 0], [c[0] * 1.12, c[1] + s * 2, c[2] * 1.12, 0]); g.tris.push([k, k + 1, k + 2, vary([250, 206, 70], q, 26), MAT.CARD]); } add('gorse' + v, g, bush(1)); }
    add('fern' + v, fern(r));
    add('flowers' + v, flowers(r, [[236, 110, 122], [246, 240, 232], [168, 132, 222], [250, 196, 78]][v - 1]));
    const sh = makeMesh();
    for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, h = 0.1 + r() * 0.13, q = 0.07 + r() * 0.06; mergeMesh(sh, mats(buildCylinder(q * 0.35, h, 5, [232, 222, 200], false, false, q * 0.25), MAT.SOFT), x, h / 2, z); mergeMesh(sh, mats(buildCone(q, q * 1.1, 7, v % 2 ? [198, 66, 46] : [196, 150, 96]), MAT.SOFT), x, h + q * 0.4, z); }
    add('shroom' + v, sh);
    add('grass' + v, blades(r, 7, 0.36, 0.034, 0.7, [0, 0, 0]), blades(r, 4, 0.36, 0.055, 0.8, [0, 0, 0]));
}
{
    const r = makeRng(31), reed = blades(r, 9, 1.25, 0.028, 0.6, [122, 144, 74], 0.18);
    for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 0.4, z = (r() - 0.5) * 0.4; limb(reed, [x, -0.05, z], [x, 1.2, z], 0.03, 0.024, 3, [122, 140, 76], MAT.SOFT); limb(reed, [x, 1.1, z], [x, 1.36, z], 0.035, 0.03, 5, [112, 74, 42], MAT.SOFT); }
    add('reed', reed);
    const log = makeMesh(); limb(log, [-1.1, 0.2, 0], [1.1, 0.26, 0.1], 0.26, 0.21, 8, [104, 82, 58]);
    limb(log, [0.3, 0.3, 0], [0.55, 0.75, 0.2], 0.08, 0.04, 4, [104, 82, 58]);
    mergeMesh(log, mats(buildCylinder(0.2, 0.02, 8, [176, 146, 104]), MAT.FLAT), -1.1, 0.2, 0); puff(log, -0.4, 0.42, 0, 0.24, 1, [98, 132, 60], r, 0.4); add('log', log);
    const dr = makeMesh(); limb(dr, [-0.9, 0.06, 0], [0.3, 0.12, 0.15], 0.1, 0.08, 6, [186, 172, 150]); limb(dr, [0.3, 0.12, 0.15], [1, 0.3, -0.1], 0.08, 0.03, 5, [186, 172, 150]); limb(dr, [0.1, 0.1, 0.1], [0.5, 0.36, 0.5], 0.05, 0.02, 4, [178, 164, 142]); add('drift', dr);
    const sl = buildCone(0.09, 0.16, 7, [240, 214, 196]); for (const v of sl.verts) { const y = v[1]; v[1] = v[2] * 0.7 + 0.04; v[2] = -y; } add('shell', mats(sl, MAT.SOFT));
    for (let v = 1; v <= 3; v++) {
        const m = makeMesh(), c = [[150, 150, 142], [138, 142, 136], [160, 154, 140]][v - 1];
        if (v < 3) { box(m, 0.62, 0.75, 0.14, c, 0, 0.36, 0, MAT.ROCK); const cap = buildCylinder(0.31, 0.14, 12, c); for (const p of cap.verts) { const y = p[1]; p[1] = p[2]; p[2] = -y; } mergeMesh(m, mats(cap, MAT.ROCK), 0, 0.735, 0); }
        else { box(m, 0.16, 1.15, 0.14, c, 0, 0.55, 0, MAT.ROCK); box(m, 0.62, 0.16, 0.14, c, 0, 0.8, 0, MAT.ROCK); }
        box(m, 0.85, 0.14, 0.34, [128, 126, 116], 0, 0.03, 0, MAT.ROCK); add('grave' + v, m);
    }
    for (let v = 1; v <= 3; v++) {
        const m = makeMesh(), q = makeRng(40 + v);
        for (let x = -1.4; x < 1.4; x += 0.7) { const h = 0.5 + q() * (v === 3 ? 2.4 : 1.4); const rows = Math.ceil(h / 0.38); for (let y = 0; y < rows; y++) box(m, 0.7, 0.38, 0.58, vary([170, 162, 138], q, 34), x + 0.35 + (y & 1) * 0.16, y * 0.38 + 0.12, 0, MAT.ROCK); box(m, 0.5, rows * 0.38 - 0.06, 0.52, CORE, x + 0.43, rows * 0.19 - 0.07, 0, MAT.ROCK); }
        box(m, 2.75, 0.5, 0.5, CORE, 0.08, 0.16, 0, MAT.ROCK);
        for (let i = 0; i < 4; i++) box(m, 0.4, 0.3, 0.36, vary([158, 152, 130], q, 26), (q() - 0.5) * 3, 0.1, 0.6 + q() * 0.6, MAT.ROCK, q() * 3);
        add('wall' + v, m);
    }
    const col = (h, broken) => { const m = makeMesh(); box(m, 1, 0.24, 1, [172, 166, 146], 0, 0.08, 0, MAT.ROCK); mergeMesh(m, mats(buildCylinder(0.36, h, 10, [190, 182, 160], true, false, 0.32), MAT.ROCK), 0, 0.2 + h / 2, 0); if (!broken) box(m, 0.92, 0.22, 0.92, [172, 166, 146], 0, h + 0.3, 0, MAT.ROCK); return m; };
    add('column1', col(3.6)); add('column2', col(1.5, true)); add('column3', col(2.5, true));
    const hedge = makeMesh(), hr = makeRng(55); { const b = buildBox(2.2, 1.1, 0.6, [78, 116, 52]); for (const t of b.tris) t[3] = vary(t[3], hr, 8); mergeMesh(hedge, mats(b, MAT.LEAF), 0, 0.52, 0); for (let x = -0.9; x < 1; x += 0.45) puff(hedge, x, 1.02, 0, 0.34, 1, [92, 134, 58], hr, 0.6); } add('hedge', hedge);
    const st = (v) => { const q = makeRng(60 + v), m = buildBox(1.05, 3 + q(), 0.55, [146, 146, 136]); for (const p of m.verts) { p[0] *= 0.9 + q() * 0.2; if (p[1] > 0) { p[0] *= 0.72; p[1] += (q() - 0.5) * 0.5; p[2] *= 0.8; } p[1] += 1.4; } return mats(m, MAT.ROCK); };
    add('stone1', st(1)); add('stone2', st(2)); add('stone3', st(3));
    const bench = makeMesh(), W = [138, 104, 70]; for (const x of [-0.75, 0.75]) { box(bench, 0.1, 0.44, 0.42, [104, 78, 54], x, 0.2, 0); box(bench, 0.1, 0.5, 0.08, [104, 78, 54], x, 0.62, -0.2); } for (const z of [-0.12, 0.02, 0.16]) box(bench, 1.8, 0.05, 0.12, W, 0, 0.45, z); for (const y of [0.66, 0.82]) box(bench, 1.8, 0.11, 0.04, W, 0, y, -0.2); add('bench', bench);
    const lamp = (on) => { const m = makeMesh(); limb(m, [0, -0.2, 0], [0, 2.1, 0], 0.06, 0.045, 6, [74, 66, 58], MAT.FLAT); limb(m, [0, 2.05, 0], [0.34, 2.2, 0], 0.03, 0.025, 4, [74, 66, 58], MAT.FLAT); box(m, 0.2, 0.26, 0.2, [255, 206, 120], 0.34, 1.98, 0, on); mergeMesh(m, mats(buildCone(0.19, 0.14, 4, [60, 54, 50]), MAT.FLAT), 0.34, 2.18, 0); return m; };
    add('lamp', lamp(MAT.WINDOW));
    for (let v = 1; v <= 2; v++) {
        const q = makeRng(160 + v), f = makeMesh(), C = [148, 128, 102]; limb(f, [-1.05, -0.3, 0], [-1.05, 1.02 + q() * 0.1, 0], 0.065, 0.055, 6, C); for (const y of [0.42, 0.82]) limb(f, [-1.12, y + (q() - 0.5) * 0.05, 0.05], [1.12, y + (q() - 0.5) * 0.07, 0.05], 0.04, 0.035, 5, vary(C, q, 20)); add('fence' + v, f);
        const w = makeMesh(); for (let y = 0; y < 4; y++) for (let x = -1.05 + (y & 1) * 0.12; x < 1.05;) { const l = 0.24 + q() * 0.26, g = 128 + q() * 40, b = buildBox(l, 0.2, 0.42 - y * 0.035, q() < 0.18 ? [112, 128, 82] : [g, g * 0.97, g * 0.9]); for (const p of b.verts) { p[0] += (q() - 0.5) * 0.05; p[1] += (q() - 0.5) * 0.05; p[2] += (q() - 0.5) * 0.06; } mergeMesh(w, mats(b, MAT.ROCK), x + l / 2, y * 0.19 - 0.02, 0); x += l; } box(w, 2.08, 0.7, 0.27, CORE, 0, 0.25, 0, MAT.ROCK); add('dry' + v, w);
    }
    for (let v = 1; v <= 3; v++) { const q = makeRng(180 + v), b = buildCylinder(0.5, 0.5, 9, [150, 146, 132], true, false, 0.46), k = Array.from({ length: 9 }, () => 0.84 + q() * 0.3); b.verts.forEach((p, i) => { if (i < 18) { p[0] *= k[i >> 1]; p[2] *= k[i >> 1] * 0.85; } p[1] -= 0.24; }); add('slab' + v, mats(b, MAT.ROCK)); }
    const cairn = makeMesh(), cr = makeRng(71); let cy = 0; for (let i = 0; i < 5; i++) { const q = 0.42 - i * 0.07, b = buildBlob(q, 1, [148 + cr() * 20, 146, 134], 0.14, cr); for (const p of b.verts) p[1] *= 0.5; mergeMesh(cairn, mats(b, MAT.ROCK), (cr() - 0.5) * 0.06, cy + q * 0.4, (cr() - 0.5) * 0.06); cy += q * 0.82; } add('cairn', cairn);
    const boat = makeMesh(), B = [[0.02, 0, 2.1], [0.62, 0.02, 0.9], [0.72, 0, -0.5], [0.5, 0.02, -1.6]];
    const hull = (s, c, k) => { const base = boat.verts.length; for (const [x, , z] of B) boat.verts.push([x * k * s, 0.62 + (z > 1.5 ? 0.22 : 0), z * k], [x * 0.55 * k * s, 0.06, z * 0.86 * k]); for (let i = 0; i < 3; i++) { const a = base + i * 2, q = s * (k < 1 ? -1 : 1) > 0; boat.tris.push(q ? [a, a + 2, a + 3, c, 0] : [a, a + 3, a + 2, c, 0], q ? [a, a + 3, a + 1, c, 0] : [a, a + 1, a + 3, c, 0]); } };
    const h0 = boat.tris.length; hull(1, [84, 122, 140], 1); hull(-1, [84, 122, 140], 1); hull(1, [170, 140, 102], 0.86); hull(-1, [170, 140, 102], 0.86); for (const t of boat.tris.slice(h0)) boat.tris.push([t[0], t[2], t[1], t[3], 0]);
    box(boat, 1, 0.6, 0.06, [84, 122, 140], 0, 0.34, -1.6); box(boat, 0.8, 0.04, 2.8, [150, 120, 86], 0, 0.1, -0.2); for (const z of [-0.8, 0.4]) box(boat, 1.3, 0.05, 0.26, [170, 140, 102], 0, 0.44, z); limb(boat, [-0.8, 0.7, -0.6], [0.5, 0.55, 1.4], 0.03, 0.03, 4, [186, 156, 112], 0); add('boat', boat);
    const fire = makeMesh(); for (let i = 0; i < 9; i++) { const b = buildBlob(0.17, 0, [132, 128, 118], 0.2, r); mergeMesh(fire, mats(b, MAT.ROCK), Math.cos(i * 0.698) * 0.62, 0.06, Math.sin(i * 0.698) * 0.62); } for (let i = 0; i < 4; i++) limb(fire, [Math.cos(i * 1.57) * 0.42, 0.06, Math.sin(i * 1.57) * 0.42], [0, 0.46, 0], 0.06, 0.05, 5, [78, 58, 44], 0); add('campfire', fire);
    for (let f = 1; f <= 4; f++) { const m = makeMesh(), q = makeRng(90 + f); for (let i = 0; i < 5; i++) { const a = q() * 6.28, d = q() * 0.16, h = 0.5 + q() * 0.55 - i * 0.05; mergeMesh(m, mats(buildCone(0.13, h, 4, i < 2 ? [255, 226, 130] : i < 4 ? [255, 160, 54] : [236, 96, 34]), MAT.GLOW), Math.cos(a) * d, 0.12 + h / 2, Math.sin(a) * d); } add('flame' + f, m); }
}

// ---------- animals: one mesh per pose ----------
for (let f = 0; f < 6; f++) {
    // Wings: two hinged panels a side.
    const wing = (c, tip, span, chord) => {
        const m = makeMesh(), a = Math.sin(f / 6 * 6.283) * 0.75, b = a * 0.5 - 0.25, y1 = Math.sin(a) * span * 0.45, x1 = Math.cos(a) * span * 0.45, y2 = y1 + Math.sin(b) * span * 0.55, x2 = x1 + Math.cos(b) * span * 0.55;
        for (const s of [1, -1]) { const k = m.verts.length; m.verts.push([0.04 * s, 0, chord * 0.5], [0.04 * s, 0, -chord * 0.5], [x1 * s, y1, chord * 0.55], [x1 * s, y1, -chord * 0.35], [x2 * s, y2, -chord * 0.1]); m.tris.push([k, k + 2, k + 3, c, MAT.BLADE], [k, k + 3, k + 1, c, MAT.BLADE], [k + 2, k + 4, k + 3, tip, MAT.BLADE]); }
        return m;
    };
    const gull = wing([236, 238, 240], [96, 100, 108], 0.85, 0.28); { const b = buildBlob(0.13, 1, [246, 246, 244], 0.02, makeRng(1)); for (const v of b.verts) v[2] *= 2.3; mergeMesh(gull, mats(b, MAT.SOFT)); mergeMesh(gull, mats(buildBlob(0.08, 1, [246, 246, 244], 0, makeRng(1)), MAT.SOFT), 0, 0.05, 0.3); box(gull, 0.03, 0.03, 0.1, [240, 176, 60], 0, 0.03, 0.4, MAT.SOFT); } add('gull' + f, gull);
    const bird = wing([72, 64, 62], [54, 50, 52], 0.42, 0.17); { const b = buildBlob(0.075, 0, [96, 78, 66], 0.02, makeRng(1)); for (const v of b.verts) v[2] *= 2.2; mergeMesh(bird, mats(b, MAT.SOFT)); } add('bird' + f, bird);
    const fly = (c) => { const m = makeMesh(), a = Math.abs(Math.sin(f / 6 * 3.1416)) * 1.35; for (const s of [1, -1]) { const k = m.verts.length, x = Math.cos(a) * 0.09 * s, y = Math.sin(a) * 0.09; m.verts.push([0, 0, 0.05], [0, 0, -0.05], [x, y, 0.08], [x * 0.8, y * 0.8, -0.07]); m.tris.push([k, k + 2, k + 1, c, MAT.BLADE], [k + 1, k + 2, k + 3, c.map((v) => v * 0.85), MAT.BLADE]); } return m; };
    add('moth' + f, fly([250, 200, 90])); add('blue' + f, fly([132, 168, 236]));
}
for (let f = 0; f < 5; f++) {
    // Deer: 0 stands, 1..4 walk; f=4 also doubles as the grazing pose via 'deerG'.
    const deer = (graze) => {
        const m = makeMesh(), C = [170, 122, 80], sw = f ? Math.sin(f * 1.571) * 0.3 : 0;
        const body = buildBlob(0.42, 1, C, 0.03, makeRng(3)); for (const v of body.verts) { v[2] *= 1.55; v[0] *= 0.72; v[1] *= 0.8; } for (const t of body.tris) if (body.verts[t[0]][1] + body.verts[t[1]][1] + body.verts[t[2]][1] < -0.45) t[3] = [214, 188, 152];
        mergeMesh(m, mats(body, MAT.SOFT), 0, 1, 0);
        for (const [x, z, p] of [[0.16, 0.42, 1], [-0.16, 0.42, -1], [0.16, -0.42, -1], [-0.16, -0.42, 1]]) { limb(m, [x, 0.95, z], [x, 0.5, z + sw * p * 0.5], 0.085, 0.05, 5, C, MAT.SOFT); limb(m, [x, 0.5, z + sw * p * 0.5], [x, 0, z + sw * p], 0.045, 0.035, 4, [128, 92, 64], MAT.SOFT); }
        const hx = graze ? [0, 0.28, 1.05] : [0, 1.72, 0.86];
        limb(m, [0, 1.12, 0.45], hx, 0.19, 0.11, 6, C, MAT.SOFT);
        const hd = buildBlob(0.15, 1, C, 0.02, makeRng(4)); for (const v of hd.verts) v[2] *= 1.75; mergeMesh(m, mats(hd, MAT.SOFT), hx[0], hx[1] + 0.03, hx[2] + 0.12);
        box(m, 0.08, 0.06, 0.05, [52, 42, 40], 0, hx[1] - 0.01, hx[2] + 0.39, MAT.SOFT);
        for (const s of [1, -1]) { box(m, 0.05, 0.16, 0.03, C, 0.13 * s, hx[1] + 0.18, hx[2] - 0.02, MAT.SOFT); limb(m, [0.06 * s, hx[1] + 0.14, hx[2]], [0.2 * s, hx[1] + 0.5, hx[2] - 0.1], 0.02, 0.014, 3, [206, 182, 142], MAT.SOFT); limb(m, [0.14 * s, hx[1] + 0.33, hx[2] - 0.05], [0.13 * s, hx[1] + 0.52, hx[2] + 0.12], 0.014, 0.008, 3, [206, 182, 142], MAT.SOFT); }
        const tl = buildBlob(0.08, 0, [246, 238, 224], 0.05, makeRng(5)); mergeMesh(m, mats(tl, MAT.SOFT), 0, 1.1, -0.66);
        return m;
    };
    add('deer' + f, deer(false));
    if (f === 0) add('deerG', deer(true));
    // Rabbit: 0 sits, 1..4 hop.
    const rb = makeMesh(), C = [164, 138, 112], st = f ? 1 + Math.sin(f * 1.571) * 0.28 : 0.85;
    const bd = buildBlob(0.15, 1, C, 0.04, makeRng(6)); for (const v of bd.verts) v[2] *= 1.35 * st; mergeMesh(rb, mats(bd, MAT.SOFT), 0, 0.16, 0);
    mergeMesh(rb, mats(buildBlob(0.095, 1, C, 0.02, makeRng(7)), MAT.SOFT), 0, 0.29, 0.17 * st + 0.03);
    for (const s of [1, -1]) { limb(rb, [0.035 * s, 0.35, 0.16 * st], [0.055 * s, 0.56, 0.1 * st], 0.026, 0.012, 4, [178, 150, 126], MAT.SOFT); box(rb, 0.05, 0.05, 0.16, C, 0.08 * s, 0.03, -0.05 - (f ? 0.12 * (st - 1) : 0), MAT.SOFT); mergeMesh(rb, mats(buildBlob(0.014, 0, [30, 24, 24], 0, makeRng(1)), MAT.SOFT), 0.07 * s, 0.31, 0.23 * st + 0.02); }
    mergeMesh(rb, mats(buildBlob(0.055, 0, [250, 246, 240], 0.05, makeRng(8)), MAT.SOFT), 0, 0.17, -0.22 * st); add('rabbit' + f, rb);
}
{
    const m = buildBlob(0.5, 2, [92, 112, 130], 0, makeRng(9)); for (const v of m.verts) { const z = v[2]; v[2] = z * 2.5; const k = 1 - Math.max(0, -z * 1.4) * 0.9; v[0] *= 0.62 * k; v[1] = v[1] * 0.72 * k - z * z * 0.9; } for (const t of m.tris) if (m.verts[t[0]][1] + m.verts[t[1]][1] + m.verts[t[2]][1] < -0.7) t[3] = [212, 218, 222];
    const k = m.verts.length; m.verts.push([0, 0.3, 0.15], [0, 0.72, -0.28], [0, 0.26, -0.3], [0, -0.3, -1.15], [0.36, -0.36, -1.5], [-0.36, -0.36, -1.5]); m.tris.push([k, k + 1, k + 2, [80, 98, 116], MAT.BLADE], [k + 3, k + 4, k + 5, [80, 98, 116], MAT.BLADE]); for (const t of m.tris) t[4] ??= MAT.FLAT; add('dolphin', m);
    add('firefly', mats(buildBlob(0.024, 0, [232, 255, 140], 0, makeRng(1)), MAT.GLOW));
    add('mote', mats(buildBlob(0.011, 0, [255, 246, 214], 0, makeRng(1)), MAT.GLOW));
}

// ---------- things to find ----------
const BOOKS = [[166, 58, 50], [58, 92, 148], [170, 132, 52], [78, 116, 72], [120, 74, 128]];
BOOKS.forEach((c, i) => {
    const flat = makeMesh(); box(flat, 0.36, 0.09, 0.48, c, 0, 0.06, 0, MAT.SOFT); box(flat, 0.345, 0.062, 0.45, [238, 228, 200], 0.012, 0.06, 0, MAT.SOFT); box(flat, 0.2, 0.004, 0.03, [236, 206, 120], 0, 0.107, 0.1, MAT.SOFT); add('book' + i, flat);
    const up = makeMesh(); box(up, 0.085, 0.36, 0.25, c, 0, 0.18, 0, MAT.INDOOR); box(up, 0.09, 0.02, 0.252, [232, 204, 128], 0, 0.29, 0.002, MAT.INDOOR); box(up, 0.09, 0.02, 0.252, [232, 204, 128], 0, 0.08, 0.002, MAT.INDOOR); add('shelved' + i, up);
});
const G = [208, 172, 92], ART = {
    sextant: (m, t) => { limb(m, [-0.16, 0.05, 0], [0, 0.42, 0], 0.018, 0.018, 4, G, t); limb(m, [0.16, 0.05, 0], [0, 0.42, 0], 0.018, 0.018, 4, G, t); for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; box(m, 0.09, 0.03, 0.03, G, Math.sin(a) * 0.24, 0.42 - Math.cos(a) * 0.37, 0, t); } limb(m, [-0.05, 0.3, 0.03], [0.17, 0.33, 0.03], 0.025, 0.03, 6, [112, 92, 62], t); },
    needle: (m, t) => { limb(m, [-0.24, 0.03, 0], [0.24, 0.05, 0.05], 0.022, 0.005, 5, [238, 228, 204], t); },
    sundial: (m, t) => { mergeMesh(m, mats(buildCylinder(0.24, 0.06, 14, [176, 170, 150]), t), 0, 0.05, 0); const k = m.verts.length; m.verts.push([-0.16, 0.08, 0], [0.12, 0.08, 0], [0.12, 0.28, 0]); m.tris.push([k, k + 1, k + 2, G, t], [k + 2, k + 1, k, G, t]); },
    coin: (m, t) => { mergeMesh(m, mats(buildCylinder(0.13, 0.03, 14, [196, 164, 96]), t), 0, 0.035, 0); mergeMesh(m, mats(buildCylinder(0.09, 0.012, 10, [222, 192, 120]), t), 0, 0.055, 0); },
    antler: (m, t) => { const c = [226, 206, 170]; limb(m, [-0.2, 0.04, 0], [0.05, 0.12, 0.04], 0.03, 0.022, 5, c, t); limb(m, [0.05, 0.12, 0.04], [0.25, 0.34, 0], 0.022, 0.006, 4, c, t); limb(m, [-0.03, 0.09, 0.02], [0, 0.3, 0.1], 0.018, 0.005, 4, c, t); limb(m, [0.12, 0.2, 0.02], [0.12, 0.36, 0.12], 0.015, 0.005, 4, c, t); },
    lens: (m, t) => { const o = buildCylinder(0.17, 0.05, 14, G), g = buildCylinder(0.135, 0.056, 14, [186, 216, 220]); for (const b of [o, g]) for (const v of b.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y; } mergeMesh(m, mats(o, t), 0, 0.2, 0); mergeMesh(m, mats(g, t), 0, 0.2, 0); },
    ring: (m, t) => { for (let i = 0; i < 12; i++) { const a = i * 0.5236, b = a + 0.5236; limb(m, [Math.cos(a) * 0.15, 0.17 + Math.sin(a) * 0.15, 0], [Math.cos(b) * 0.15, 0.17 + Math.sin(b) * 0.15, 0], 0.028, 0.028, 5, [128, 122, 122], t); } },
    idol: (m, t) => { const c = [126, 196, 178]; mergeMesh(m, mats(buildCylinder(0.13, 0.22, 8, c, true, false, 0.08), t), 0, 0.12, 0); mergeMesh(m, mats(buildBlob(0.1, 1, c, 0.04, makeRng(2)), t), 0, 0.31, 0); },
};
for (const [k, fn] of Object.entries(ART)) for (const [pre, mt] of [['art_', MAT.SOFT], ['show_', MAT.INDOOR]]) { const m = makeMesh(); fn(m, mt); add(pre + k, m); }
export const ART_KINDS = Object.keys(ART);
