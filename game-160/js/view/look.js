// Shapes made in code: trees, rocks, grass and a little 3D look for every forage item.
// Everything is a vertex-coloured BufferGeometry merged from primitives, so a kind of thing is one draw call.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
// the painted detail a part shows (paint.js samples it by world position): see DETAIL there
const TEX = { bark: 1, leaf: 2, wood: 3, stone: 4, shingle: 5, rock: 6 };
/**
 * Prepare a primitive: non-indexed, no uvs, a vertex colour, then placed. Options:
 *   m      painted detail ('bark', 'leaf', 'wood', 'stone', 'shingle', 'rock')
 *   shade  darken toward the bottom of the part by this much (baked light: canopies, trunks, rocks)
 *   top    a second colour on the upward faces (moss on rocks, snow, grass on a bank), mixed by `topAmt`
 */
export function part(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, jitter = 0, m = null, shade = 0, top = null, topAmt = 0.8 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, P = g.attributes.position.array, N = g.attributes.normal.array;
    const col = new Float32Array(n * 3);
    _c.set(color);
    const topC = top === null ? null : new THREE.Color(top);
    let y0 = Infinity, y1 = -Infinity;
    if (shade) for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); }
    for (let i = 0; i < n; i++) {
        let j = jitter ? 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * jitter : 1;
        if (shade) j *= 1 - shade * (1 - (P[i * 3 + 1] - y0) / (y1 - y0 || 1));
        let r = _c.r, gg = _c.g, b = _c.b;
        if (topC) {
            const t = Math.max(0, Math.min(1, (N[i * 3 + 1] - 0.35) * 2.2)) * topAmt;
            r += (topC.r - r) * t; gg += (topC.g - gg) * t; b += (topC.b - b) * t;
        }
        col[i * 3] = r * j; col[i * 3 + 1] = gg * j; col[i * 3 + 2] = b * j;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('tex', new THREE.BufferAttribute(new Float32Array(n).fill(m ? TEX[m] : 0), 1));
    g.scale(sx, sy, sz);
    g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
    g.translate(x, y, z);
    return g;
}

// a lumpy shape: a smooth icosphere pushed in and out by 3D value noise (seeded), so no two canopies or rocks match
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => h3(ix + dx, iy + dy, iz + dz);
    return l(l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy), l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy), fz);
}
export function lumpy(r, detail = 2, { seed = 0, amp = 0.22, freq = 1.6, flat = false } = {}) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(r, detail));
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    const P = g.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) {
        const x = P[i] / r, y = P[i + 1] / r, z = P[i + 2] / r;
        const n = vnoise3(x * freq + seed * 7.1, y * freq + seed * 3.3, z * freq + seed * 5.7) * 0.7 + vnoise3(x * freq * 2.7 + seed, y * freq * 2.7, z * freq * 2.7) * 0.3;
        const k = 1 + (n - 0.5) * 2 * amp;
        P[i] *= k; P[i + 1] *= k; P[i + 2] *= k;
    }
    g.computeVertexNormals();
    if (flat) return g.toNonIndexed();
    return g;
}
/** A pine tier: a cone whose rim is cut into drooping branch tips. */
function tier(r, h, seg, seed) {
    const g = new THREE.ConeGeometry(r, h, seg, 2);
    const P = g.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], rr = Math.hypot(x, z);
        if (rr < 1e-4) continue;
        const a = Math.atan2(z, x), k = Math.round(a / (Math.PI * 2 / seg));
        const tip = (y < -h / 2 + 1e-3) ? 1 : (y < 0.01 && y > -0.01 ? 0.45 : 0);
        const out = (k + seed) % 2 === 0 ? 1.0 : 0.72;
        const s = 1 + (out - 1) * tip + (h3(k, seed, 1) - 0.5) * 0.12 * tip;
        P[i] = x * s; P[i + 2] = z * s;
        P[i + 1] = y - tip * (out > 0.9 ? 0.22 : 0.08) * h;
    }
    g.computeVertexNormals();
    return g;
}

export const merge = (parts) => { const g = mergeGeometries(parts, false); g.computeBoundingSphere(); return g; };

const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const cyl = (rt, rb, h, s = 6, ...rest) => new THREE.CylinderGeometry(rt, rb, h, s, ...rest);
const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, w = 8, h = 6, ...rest) => new THREE.SphereGeometry(r, w, h, ...rest);

// ------------------------------------------------------------------ trees (unit scale; instances scale them)
// hi = the detailed version drawn near the camera; the plain one is for the rest of the valley (see world3d.js LOD).
const LEAF = (hi) => (hi ? 2 : 1);
const canopy = (r, color, hi, seed, o = {}) => part(lumpy(r, LEAF(hi), { seed, amp: hi ? 0.2 : 0.12 }), color, { m: 'leaf', shade: 0.42, jitter: 0.06, ...o });
const trunk = (rt, rb, h, color, hi, o = {}) => part(cyl(rt, rb, h, hi ? 9 : 6, hi ? 3 : 1), color, { m: 'bark', shade: 0.35, ...o });
function branch(len, r, color, a, tilt, y) {
    // a bough leaning out from the trunk at angle a
    return part(cyl(r * 0.6, r, len, 5), color, { m: 'bark', x: Math.cos(a) * len * 0.45 * Math.sin(tilt), y: y + Math.cos(tilt) * len * 0.5, z: Math.sin(a) * len * 0.45 * Math.sin(tilt), rz: -Math.cos(a) * tilt, rx: Math.sin(a) * tilt });
}
export function treeGeometry(kind, hi = false) {
    if (kind === 'pine') {
        const seg = hi ? 12 : 8, p = [trunk(0.14, 0.26, 2.2, 0x5a3d26, hi, { y: 1.1 })];
        const tiers = hi ? [[1.6, 2.0, 2.1, 0x2c5838], [1.3, 1.8, 3.0, 0x31613c], [1.0, 1.6, 3.85, 0x376b42], [0.68, 1.3, 4.6, 0x3d7647], [0.36, 0.9, 5.2, 0x447e4c]]
            : [[1.5, 2.4, 2.4, 0x2f5d3a], [1.15, 2.0, 3.5, 0x356a40], [0.75, 1.6, 4.5, 0x3b7646]];
        tiers.forEach(([r, h, y, c], i) => p.push(part(hi ? tier(r, h, seg, i) : cone(r, h, seg), c, { y, m: 'leaf', shade: 0.38, jitter: 0.08, ry: i * 0.4 })));
        return merge(p);
    }
    if (kind === 'birch') {
        const p = [part(cyl(0.1, 0.16, 3.6, hi ? 8 : 6, hi ? 3 : 1), 0xe8e4da, { y: 1.8, m: 'bark', shade: 0.2 })];
        if (hi) for (let i = 0; i < 7; i++) p.push(part(cyl(0.105, 0.105, 0.05 + (i % 3) * 0.03, 8), 0x2a2a28, { y: 0.4 + i * 0.42 + (i % 2) * 0.1, sx: 1.04, sz: 1.04 }));
        if (hi) p.push(branch(1.0, 0.05, 0xd8d4ca, 0.6, 0.8, 2.4), branch(0.9, 0.05, 0xd8d4ca, 3.6, 0.7, 2.7));
        p.push(canopy(1.0, 0x9cc45a, hi, 1, { y: 3.7, sx: 0.9, sy: 1.3 }), canopy(0.7, 0xaed266, hi, 2, { x: 0.55, y: 3.1, z: 0.2 }));
        if (hi) p.push(canopy(0.55, 0xa4ca5e, hi, 3, { x: -0.5, y: 3.3, z: -0.3 }));
        return merge(p);
    }
    if (kind === 'willow') {
        const p = [trunk(0.22, 0.36, 2.6, 0x6b5a44, hi, { y: 1.3 }), canopy(1.7, 0x8fb35a, hi, 4, { y: 3.2, sy: 0.7 })];
        // hanging curtains: a ring of drooping fronds
        const n = hi ? 14 : 1;
        if (hi) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push(part(lumpy(0.55, 1, { seed: i, amp: 0.25 }), i % 2 ? 0x7da650 : 0x86ae56, { x: Math.cos(a) * 1.55, y: 2.15, z: Math.sin(a) * 1.55, sx: 0.55, sy: 2.0, sz: 0.55, m: 'leaf', shade: 0.45 })); }
        else p.push(part(cyl(1.75, 1.95, 2.1, 10), 0x7da650, { y: 2.2, jitter: 0.15, m: 'leaf', shade: 0.4 }));
        return merge(p);
    }
    if (kind === 'blossom') {
        const p = [trunk(0.13, 0.2, 2.0, 0x6e4a3a, hi, { y: 1.0 })];
        if (hi) p.push(branch(1.0, 0.07, 0x6e4a3a, 0.3, 0.8, 1.5), branch(0.9, 0.06, 0x6e4a3a, 2.9, 0.75, 1.6));
        p.push(canopy(1.05, 0xf4b6c8, hi, 5, { y: 2.6 }), canopy(0.7, 0xf8cad8, hi, 6, { x: 0.65, y: 2.25, z: -0.3 }), canopy(0.62, 0xefa6bd, hi, 7, { x: -0.6, y: 2.4, z: 0.35 }));
        return merge(p);
    }
    // oak
    const p = [trunk(0.22, 0.36, 2.3, 0x664630, hi, { y: 1.15 })];
    if (hi) {
        p.push(branch(1.3, 0.12, 0x664630, 0.2, 0.85, 1.6), branch(1.2, 0.11, 0x664630, 2.4, 0.8, 1.7), branch(1.1, 0.1, 0x664630, 4.2, 0.9, 1.5));
        // root flare
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; p.push(part(cone(0.16, 0.7, 5), 0x5a3e2a, { x: Math.cos(a) * 0.3, y: 0.12, z: Math.sin(a) * 0.3, rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25, m: 'bark' })); }
    }
    p.push(
        canopy(1.35, 0x4f8a3c, hi, 8, { y: 3.0 }),
        canopy(0.95, 0x5c9a44, hi, 9, { x: 0.95, y: 2.6, z: 0.3 }),
        canopy(0.9, 0x467e36, hi, 10, { x: -0.85, y: 2.7, z: -0.4 }),
        canopy(0.8, 0x58933f, hi, 11, { x: 0.1, y: 3.85, z: 0.5 }),
    );
    if (hi) p.push(canopy(0.7, 0x4c8638, hi, 12, { x: -0.3, y: 2.5, z: 0.95 }), canopy(0.65, 0x5a9842, hi, 13, { x: 0.5, y: 2.3, z: -0.9 }));
    return merge(p);
}
export function greatOakGeometry() {
    const parts = [part(cyl(1.4, 2.4, 7, 14, 4), 0x5b3d28, { y: 3.5, jitter: 0.06, m: 'bark', shade: 0.35 })];
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        parts.push(part(cyl(0.3, 0.7, 4.5, 8), 0x5b3d28, { x: Math.cos(a) * 1.8, y: 6.5, z: Math.sin(a) * 1.8, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7, m: 'bark' }));
        parts.push(part(cyl(0.6, 1.0, 1.2, 8), 0x4e3422, { x: Math.cos(a + 0.5) * 2.2, y: 0.3, z: Math.sin(a + 0.5) * 2.2, rz: Math.cos(a) * 1.2, rx: -Math.sin(a) * 1.2, m: 'bark', shade: 0.3 }));
    }
    const blobs = [[0, 10.5, 0, 4.2], [3.4, 9.2, 1, 3.2], [-3.2, 9.4, -1, 3.3], [1, 9, -3.2, 3.0], [-1.2, 9.1, 3.2, 3.0], [0.6, 12.6, 0.4, 2.6], [2.6, 11.4, -2, 2.2], [-2.4, 11.6, 2.0, 2.3]];
    blobs.forEach(([x, y, z, r], i) => parts.push(part(lumpy(r, 3, { seed: 20 + i, amp: 0.18 }), i % 2 ? 0x468a3c : 0x3f7f37, { x, y, z, jitter: 0.06, m: 'leaf', shade: 0.45 })));
    return merge(parts);
}
export function rockGeometry(kind, seed = 0) {
    const c = kind === 'beach' ? 0xc9b99a : 0x8a8a86;
    return merge([part(lumpy(0.7, 1, { seed: seed + (kind === 'beach' ? 30 : 40), amp: 0.3, freq: 1.2, flat: true }), c, { y: 0.25, sy: 0.65, jitter: 0.05, m: 'rock', shade: 0.35, top: kind === 'beach' ? null : 0x6e8a48, topAmt: 0.55 })]);
}
export function logGeometry() {
    return merge([
        part(cyl(0.45, 0.5, 3.6, 10, 2), 0x6a4b33, { y: 0.45, rz: Math.PI / 2, jitter: 0.05, m: 'bark', top: 0x5e7a38, topAmt: 0.35 }),
        part(cyl(0.38, 0.38, 0.05, 10), 0xc8a77a, { x: 1.81, y: 0.45, rz: Math.PI / 2, m: 'wood' }),
        part(lumpy(0.35, 1, { seed: 3 }), 0x6a8a3a, { x: -0.6, y: 0.85, sy: 0.4, m: 'leaf' }),
        part(cyl(0.05, 0.08, 0.7, 5), 0x6a4b33, { x: 0.7, y: 0.85, z: 0.2, rx: 0.6, m: 'bark' }),
    ]);
}
/** A tuft of grass: curved blades in two segments, dark at the root and sunlit at the tip. */
export function grassGeometry(blades = 6) {
    const parts = [];
    for (let i = 0; i < blades; i++) {
        const g = new THREE.BufferGeometry();
        const h = 0.42 + ((i * 37) % 11) / 11 * 0.3, bend = 0.08 + ((i * 53) % 7) / 7 * 0.12, w = 0.075;
        // root (2), middle (2), tip (1): wide at the root, leaning over toward +z
        const pos = [-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.55, bend * 0.4, w * 0.6, h * 0.55, bend * 0.4, 0, h, bend * 1.4];
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
        g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(15).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
        const a = (i / blades) * Math.PI * 2 + i * 0.7, r = 0.04 + (i % 3) * 0.05;
        parts.push(part(g, i % 3 === 0 ? 0x86ba52 : i % 3 === 1 ? 0x74aa46 : 0x92c45c, { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: -a + Math.PI / 2, shade: 0.55 }));
    }
    const m = merge(parts);
    // lit from above whatever way a blade faces, so grass never goes dark edge-on
    const n = m.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
    return m;
}
/** Ground cover made in code: a fern, a low bush, a pebble cluster, a fallen-leaf patch, a toadstool ring. */
export function decoGeometry(kind) {
    if (kind === 'fern') {
        const p = [];
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const g = new THREE.PlaneGeometry(0.22, 0.9, 1, 3);
            const P = g.attributes.position.array;
            for (let k = 0; k < P.length; k += 3) { const t = (P[k + 1] + 0.45) / 0.9; P[k] *= 1 - t * 0.85; P[k + 2] = -t * t * 0.35; }
            p.push(part(g, i % 2 ? 0x4f9a45 : 0x5aa64c, { x: Math.cos(a) * 0.32, y: 0.36, z: Math.sin(a) * 0.32, ry: -a + Math.PI / 2, rx: 0.75, m: 'leaf', shade: 0.5 }));
        }
        return merge(p);
    }
    if (kind === 'bush') return merge([
        part(lumpy(0.55, 1, { seed: 50, amp: 0.25 }), 0x4e8a3e, { y: 0.32, sy: 0.75, m: 'leaf', shade: 0.5 }),
        part(lumpy(0.4, 0, { seed: 51, amp: 0.2 }), 0x5a9846, { x: 0.45, y: 0.25, z: 0.1, sy: 0.75, m: 'leaf', shade: 0.5 }),
        part(lumpy(0.35, 0, { seed: 52, amp: 0.2 }), 0x48823a, { x: -0.35, y: 0.22, z: -0.2, sy: 0.75, m: 'leaf', shade: 0.5 }),
    ]);
    if (kind === 'pebbles') return merge([0, 1, 2, 3].map((i) => part(lumpy(0.13 + (i % 2) * 0.07, 0, { seed: 60 + i, amp: 0.25, flat: true }), 0x9a9890, { x: Math.cos(i * 1.9) * 0.3, y: 0.03, z: Math.sin(i * 1.9) * 0.3, sy: 0.55, m: 'rock', jitter: 0.1 })));
    if (kind === 'leaves') return merge([0, 1, 2, 3, 4, 5].map((i) => part(new THREE.CircleGeometry(0.09, 5), [0xb8723a, 0xd0963e, 0x9a5a30][i % 3], { x: Math.cos(i * 2.3) * 0.35, y: 0.03 + i * 0.002, z: Math.sin(i * 2.3) * 0.35, rx: -Math.PI / 2, ry: i, sx: 0.6 })));
    // toadstools
    return merge([0, 1, 2].map((i) => [part(cyl(0.025, 0.035, 0.14, 5), 0xf0e8d8, { x: Math.cos(i * 2.1) * 0.15, y: 0.07, z: Math.sin(i * 2.1) * 0.15 }), part(sph(0.07, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xc8a070, { x: Math.cos(i * 2.1) * 0.15, y: 0.13, z: Math.sin(i * 2.1) * 0.15, sy: 0.6 })]).flat());
}
export function flowerGeometry() {
    return merge([
        part(cyl(0.02, 0.02, 0.5, 3), 0x5a8a3a, { y: 0.25 }),
        part(ico(0.11, 0), 0xffffff, { y: 0.52 }),
    ]);
}

// ------------------------------------------------------------------ forage items: one look per item
// Each look sits on the ground at the origin, about knee high, and is coloured to read at a glance.
const LOOK = {
    clover: () => herbTuft(0x58a845, 0x3d8a35, 5),
    lavender: () => spikes(0x8f6cc8, 0x5c8a4a, 7),
    dandelion: () => puffs(0xf4f2ea, 3),
    chamomile: () => daisies(0xffffff, 0xffd84a, 5),
    luckyclover: () => merge([herbTuft(0x7ad85a, 0x4aa840, 6), part(ico(0.08, 0), 0xfff7a0, { y: 0.55 })]),
    honeycomb: () => merge([part(cyl(0.26, 0.26, 0.18, 6), 0xf0b030, { y: 0.35, rx: 1.2, jitter: 0.1 }), part(sph(0.07), 0xffc840, { y: 0.15, z: 0.15 })]),
    fernfrond: () => fern(0x4f9a45),
    hazeltwig: () => merge([part(cyl(0.03, 0.05, 0.9, 4), 0x7a5634, { y: 0.35, rz: 0.5 }), part(cyl(0.025, 0.03, 0.5, 4), 0x7a5634, { x: 0.15, y: 0.6, rz: -0.4 }), part(sph(0.1, 6, 4), 0x6fae4a, { x: 0.32, y: 0.78, sy: 0.4 }), part(sph(0.1, 6, 4), 0x6fae4a, { x: -0.18, y: 0.68, sy: 0.4 })]),
    brambleberry: () => berryBush(0x3a7a35, 0x4a2a5a),
    redcap: () => mushrooms(0xe23a2a, 0xf6efe0, 2, true),
    oakmoss: () => merge([part(sph(0.45, 8, 5), 0x8a9e6a, { y: 0, sy: 0.35, jitter: 0.2 }), part(sph(0.3, 7, 5), 0x9cae7a, { x: 0.35, y: 0, sy: 0.3, jitter: 0.2 })]),
    owlfeather: () => feather(0xb08a5c, 0x6e5338),
    moonpetal: () => daisies(0xcfe0ff, 0xf6f8ff, 3, 0.5),
    starcap: () => mushrooms(0x3a5a9a, 0xbfe8ff, 3, false, true),
    dryadamber: () => merge([part(ico(0.25, 1), 0xf0a020, { y: 0.25, sy: 1.2 }), part(ico(0.13, 0), 0xffc860, { x: 0.22, y: 0.12 })]),
    willowbark: () => merge([part(cyl(0.2, 0.2, 0.7, 7, 1), 0x8a9a7a, { y: 0.12, rz: Math.PI / 2, sz: 0.4, jitter: 0.1 })]),
    riverreed: () => reeds(0x6a9a4a, 0x7a4a2a),
    pebble: () => merge([part(sph(0.28, 9, 6), 0x9a9a98, { y: 0.1, sy: 0.55 }), part(cyl(0.285, 0.285, 0.05, 9), 0xf0f0ea, { y: 0.1, sx: 1, sz: 1 })]),
    dewlily: () => merge([part(cyl(0.5, 0.5, 0.03, 10), 0x3f8a4a, { y: 0.03 }), part(cone(0.18, 0.25, 6), 0xffffff, { y: 0.18, rx: Math.PI }), part(ico(0.06, 0), 0xc8f0ff, { x: 0.25, y: 0.08 })]),
    kingfisher: () => feather(0x2ab0d0, 0xf08a30),
    snailshell: () => shell(0xd8c49a, 0x8a6a4a),
    silverfin: () => merge([part(sph(0.22, 8, 5), 0xdde8f0, { y: 0.05, sy: 0.15, sx: 1.3 })]),
    wispmote: () => merge([part(ico(0.16, 1), 0xd8ffb0, { y: 0.9 })]),
    seasalt: () => merge([part(cone(0.32, 0.26, 7), 0xf4f4f0, { y: 0.13, jitter: 0.08 }), part(box(0.08, 0.08, 0.08), 0xffffff, { x: 0.25, y: 0.04 })]),
    kelp: () => merge([0, 1, 2].map((i) => part(new THREE.TorusGeometry(0.28, 0.05, 4, 10, Math.PI), 0x6a6a2a, { x: (i - 1) * 0.15, y: 0.05, rx: Math.PI / 2, rz: i * 0.8, jitter: 0.1 }))),
    seashell: () => merge([part(cone(0.28, 0.12, 9, 1), 0xf4c8b8, { y: 0.06, sz: 0.8, jitter: 0.1 })]),
    driftwood: () => merge([part(cyl(0.08, 0.13, 1.1, 5), 0xc8c0b0, { y: 0.1, rz: Math.PI / 2, ry: 0.6, jitter: 0.1 }), part(cyl(0.04, 0.06, 0.4, 4), 0xc8c0b0, { x: 0.2, y: 0.2, rz: 0.9 })]),
    seaglass: () => merge([part(ico(0.16, 0), 0x9fe0c0, { y: 0.08, sy: 0.5 })]),
    starfish: () => merge([0, 1, 2, 3, 4].map((i) => part(cone(0.08, 0.32, 4), 0xf07a30, { x: Math.cos(i * 1.2566) * 0.15, y: 0.04, z: Math.sin(i * 1.2566) * 0.15, rz: -Math.PI / 2, ry: -i * 1.2566 }))),
    anemone: () => merge([part(cyl(0.16, 0.2, 0.18, 8), 0xe07a9a, { y: 0.09 }), ...[0, 1, 2, 3, 4, 5].map((i) => part(cyl(0.02, 0.03, 0.22, 3), 0xf4a0c0, { x: Math.cos(i) * 0.1, y: 0.28, z: Math.sin(i) * 0.1, rz: Math.cos(i) * 0.4 }))]),
    pearl: () => merge([part(sph(0.28, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x8a8a90, { y: 0.02, sy: 0.4 }), part(sph(0.1), 0xfff4ff, { y: 0.14 })]),
    thyme: () => merge([herbTuft(0x6a8a4a, 0x557a3a, 6, 0.3), ...[0, 1, 2].map((i) => part(ico(0.04, 0), 0xb08ad8, { x: Math.cos(i * 2) * 0.12, y: 0.32, z: Math.sin(i * 2) * 0.12 }))]),
    flint: () => merge([part(new THREE.TetrahedronGeometry(0.28), 0x4a4a52, { y: 0.14, jitter: 0.1 })]),
    hawkplume: () => feather(0x9a7048, 0xe8d8b8),
    glowcap: () => mushrooms(0x5fe8c0, 0x3a6a5a, 4, false, true),
    quartz: () => crystals(0xe8f4ff, 3),
    echomoss: () => merge([part(sph(0.38, 8, 5), 0x3a8a7a, { y: 0, sy: 0.35, jitter: 0.2 }), ...[0, 1, 2].map((i) => part(ico(0.04, 0), 0xa0ffe0, { x: Math.cos(i * 2) * 0.2, y: 0.15, z: Math.sin(i * 2) * 0.2 }))]),
    sulphur: () => crystals(0xf4e040, 4),
    amethyst: () => crystals(0xa86ae8, 5),
    crystaldew: () => merge([part(cone(0.12, 0.6, 5), 0xc0e8ff, { y: 0.3 }), part(sph(0.09), 0xe0f8ff, { y: 0.66 })]),
    ghostcap: () => mushrooms(0xeef0ff, 0xd0d8f0, 2, false, true),
    dragonglass: () => crystals(0x2a1a1a, 3, 0xff6a30),
    starmetal: () => merge([part(new THREE.DodecahedronGeometry(0.34, 0), 0x3a3e5a, { y: 0.2, jitter: 0.15 }), ...[0, 1, 2, 3].map((i) => part(ico(0.05, 0), 0xd0e0ff, { x: Math.cos(i * 1.7) * 0.25, y: 0.3 + (i % 2) * 0.1, z: Math.sin(i * 1.7) * 0.25 }))]),
};
function herbTuft(c1, c2, n, h = 0.45) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push(part(sph(0.12, 6, 4), i % 2 ? c1 : c2, { x: Math.cos(a) * 0.14, y: h * (0.6 + (i % 3) * 0.2), z: Math.sin(a) * 0.14, sy: 0.5 })); p.push(part(cyl(0.015, 0.02, h, 3), 0x4a7a32, { x: Math.cos(a) * 0.07, y: h / 2, z: Math.sin(a) * 0.07 })); }
    return merge(p);
}
function spikes(c, stem, n) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 0.12; p.push(part(cyl(0.015, 0.02, 0.55, 3), stem, { x: Math.cos(a) * r, y: 0.27, z: Math.sin(a) * r, rz: Math.cos(a) * 0.2, rx: -Math.sin(a) * 0.2 })); p.push(part(cyl(0.04, 0.05, 0.22, 5), c, { x: Math.cos(a) * r * 1.4, y: 0.6, z: Math.sin(a) * r * 1.4 })); }
    return merge(p);
}
function puffs(c, n) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i * 2.1, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15, h = 0.45 + i * 0.08; p.push(part(cyl(0.015, 0.015, h, 3), 0x6a9a40, { x, y: h / 2, z })); p.push(part(ico(0.11, 1), c, { x, y: h + 0.05, z })); }
    return merge(p);
}
function daisies(petal, centre, n, h = 0.4) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i * 2.4, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, hh = h + (i % 2) * 0.1; p.push(part(cyl(0.015, 0.015, hh, 3), 0x5a8a3a, { x, y: hh / 2, z })); p.push(part(cyl(0.12, 0.1, 0.03, 8), petal, { x, y: hh, z })); p.push(part(sph(0.045, 6, 4), centre, { x, y: hh + 0.03, z })); }
    return merge(p);
}
function fern(c) {
    const p = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; p.push(part(new THREE.PlaneGeometry(0.16, 0.8), c, { x: Math.cos(a) * 0.25, y: 0.3, z: Math.sin(a) * 0.25, ry: -a + Math.PI / 2, rx: 0.6, jitter: 0.15 })); }
    return merge(p);
}
function berryBush(leaf, berry) {
    const p = [part(ico(0.38, 1), leaf, { y: 0.32, jitter: 0.15 })];
    for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push(part(sph(0.07, 6, 4), berry, { x: Math.cos(a) * 0.33, y: 0.3 + (i % 3) * 0.1, z: Math.sin(a) * 0.33 })); }
    return merge(p);
}
function mushrooms(cap, stem, n, spots = false, glow = false) {
    const p = [];
    for (let i = 0; i < n; i++) {
        const a = i * 2.3, x = i ? Math.cos(a) * 0.2 : 0, z = i ? Math.sin(a) * 0.2 : 0, s = i ? 0.65 : 1;
        p.push(part(cyl(0.05 * s, 0.07 * s, 0.32 * s, 6), stem, { x, y: 0.16 * s, z }));
        p.push(part(sph(0.18 * s, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), cap, { x, y: 0.3 * s, z, sy: 0.7 }));
        if (spots) for (let k = 0; k < 4; k++) p.push(part(sph(0.025, 4, 3), 0xffffff, { x: x + Math.cos(k * 1.6) * 0.1 * s, y: 0.4 * s, z: z + Math.sin(k * 1.6) * 0.1 * s }));
    }
    void glow;
    return merge(p);
}
function feather(c1, c2) {
    return merge([
        part(new THREE.PlaneGeometry(0.18, 0.6), c1, { y: 0.06, rx: -Math.PI / 2 + 0.15, ry: 0.4 }),
        part(new THREE.PlaneGeometry(0.1, 0.25), c2, { y: 0.07, z: 0.1, rx: -Math.PI / 2 + 0.15, ry: 0.4 }),
        part(cyl(0.01, 0.01, 0.7, 3), 0xf0e8d8, { y: 0.07, rx: Math.PI / 2 - 0.15, ry: 0.4 }),
    ]);
}
function reeds(c, top) {
    const p = [];
    for (let i = 0; i < 6; i++) { const a = i * 1.1, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15, h = 0.8 + (i % 3) * 0.25; p.push(part(cyl(0.015, 0.025, h, 3), c, { x, y: h / 2, z, rz: (i - 3) * 0.04 })); if (i % 2 === 0) p.push(part(cyl(0.045, 0.045, 0.2, 5), top, { x, y: h - 0.05, z })); }
    return merge(p);
}
function shell(c1, c2) {
    return merge([part(new THREE.TorusGeometry(0.13, 0.08, 6, 10), c1, { y: 0.12, jitter: 0.1 }), part(sph(0.08, 6, 4), c2, { y: 0.12, z: 0.0 })]);
}
function crystals(c, n, inner) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i * 2.4, h = 0.4 + (i % 3) * 0.18; p.push(part(cyl(0, 0.08, h, 5), c, { x: Math.cos(a) * 0.12 * (i ? 1 : 0), y: h / 2, z: Math.sin(a) * 0.12 * (i ? 1 : 0), rz: i ? Math.cos(a) * 0.35 : 0, rx: i ? -Math.sin(a) * 0.35 : 0 })); }
    if (inner) p.push(part(ico(0.1, 0), inner, { y: 0.2 }));
    return merge(p);
}
const _looks = {};
/** The 3D look of a forage item (cached). */
export function itemGeometry(id) {
    if (!_looks[id]) _looks[id] = (LOOK[id] || (() => merge([part(ico(0.2, 0), 0xffffff, { y: 0.2 })])))();
    return _looks[id];
}

// ------------------------------------------------------------------ props
export function mortarGeometry() {
    return merge([
        part(cyl(0.45, 0.6, 0.9, 12), 0x8a7a6a, { y: 0.45, m: 'stone', shade: 0.3 }),
        part(cyl(0.55, 0.45, 0.5, 14), 0xa09080, { y: 1.15, m: 'rock' }),
        part(cyl(0.45, 0.45, 0.04, 12), 0x5a4a3a, { y: 1.38 }),
        part(cyl(0.07, 0.1, 0.9, 6), 0xc8b8a0, { x: 0.15, y: 1.6, rz: -0.45 }),
    ]);
}
export function boardGeometry() {
    return merge([
        part(box(0.15, 2.3, 0.15), 0x6a4a30, { x: -0.9, y: 1.15, m: 'bark' }),
        part(box(0.15, 2.3, 0.15), 0x6a4a30, { x: 0.9, y: 1.15, m: 'bark' }),
        part(box(2.1, 1.3, 0.1), 0x8a6a48, { y: 1.55, m: 'wood' }),
        part(box(2.3, 0.15, 0.4), 0x5a3e28, { y: 2.3, m: 'wood' }),
        part(box(0.5, 0.6, 0.02), 0xf4ecd8, { x: -0.6, y: 1.6, z: 0.07, rz: 0.06 }),
        part(box(0.5, 0.6, 0.02), 0xf8f0e0, { x: 0.0, y: 1.55, z: 0.07, rz: -0.04 }),
        part(box(0.5, 0.6, 0.02), 0xf0e6d0, { x: 0.6, y: 1.6, z: 0.07, rz: 0.03 }),
    ]);
}
export function chestGeometry() {
    return merge([
        part(box(1.3, 0.7, 0.8), 0x7a5030, { y: 0.35, m: 'wood' }),
        part(cyl(0.4, 0.4, 1.3, 12, 1, false, 0, Math.PI), 0x8a5a36, { y: 0.7, rz: Math.PI / 2, m: 'wood' }),
        part(box(1.34, 0.1, 0.84), 0xc0a050, { y: 0.55 }),
        part(box(0.2, 0.25, 0.05), 0xe0c060, { y: 0.7, z: 0.42 }),
    ]);
}
export function signGeometry() {
    return merge([part(cyl(0.07, 0.09, 2.2, 6), 0x6a4a30, { y: 1.1, m: 'bark' }), part(cone(0.1, 0.12, 6), 0x5a3e28, { y: 2.26, m: 'wood' })]);
}
export function stoneGeometry() {
    return merge([part(cyl(0.45, 0.65, 1, 7, 2), 0x8a8a90, { y: 0.5, jitter: 0.06, m: 'rock', shade: 0.3, top: 0x7a9050, topAmt: 0.5 })]);
}
export function stallGeometry() {
    return merge([
        part(box(3.2, 1.0, 1.8), 0x7a4a2a, { y: 0.9, m: 'wood' }),
        part(cyl(1.0, 1.0, 3.2, 10, 1, false, 0, Math.PI), 0xd86a4a, { y: 1.4, rz: Math.PI / 2, ry: 0, sx: 1, sy: 1, sz: 1 }),
        part(cyl(0.45, 0.45, 0.1, 10), 0x3a2a1a, { x: -1.1, y: 0.45, z: 0.95, rx: Math.PI / 2 }),
        part(cyl(0.45, 0.45, 0.1, 10), 0x3a2a1a, { x: 1.1, y: 0.45, z: 0.95, rx: Math.PI / 2 }),
        part(cyl(0.45, 0.45, 0.1, 10), 0x3a2a1a, { x: -1.1, y: 0.45, z: -0.95, rx: Math.PI / 2 }),
        part(cyl(0.45, 0.45, 0.1, 10), 0x3a2a1a, { x: 1.1, y: 0.45, z: -0.95, rx: Math.PI / 2 }),
        part(box(1.2, 0.3, 0.8), 0xc8a060, { x: 0.6, y: 1.55, z: 1.1 }),
        part(sph(0.15), 0x9a5ad8, { x: 0.3, y: 1.8, z: 1.1 }),
        part(sph(0.12), 0x4ad8a0, { x: 0.7, y: 1.78, z: 1.2 }),
        part(cyl(0.1, 0.1, 0.3, 6), 0xe0d040, { x: 1.0, y: 1.85, z: 1.0 }),
    ]);
}
export function gnomeHouseGeometry() {
    return merge([
        part(cyl(0.9, 1.0, 1.6, 14), 0xf0e6d0, { y: 0.8, m: 'stone', shade: 0.2 }),
        part(sph(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd83a2a, { y: 1.5, sy: 0.8 }),
        ...[0, 1, 2, 3, 4, 5].map((i) => part(sph(0.18, 6, 4), 0xffffff, { x: Math.cos(i) * 1.0, y: 2.2 - (i % 2) * 0.3, z: Math.sin(i) * 1.0, sy: 0.4 })),
        part(box(0.5, 0.8, 0.1), 0x6a4020, { y: 0.4, z: 0.95, m: 'wood' }),
        part(cyl(0.18, 0.18, 0.05, 8), 0xffe080, { x: 0.55, y: 1.0, z: 0.82, rx: Math.PI / 2 }),
    ]);
}
export function cropGeometry() {
    return merge([part(sph(0.25, 7, 5), 0x5aa040, { y: 0.15, sy: 0.6, jitter: 0.2 }), part(sph(0.12, 6, 4), 0xe86a30, { y: 0.06, x: 0.12 })]);
}
export function fenceGeometry() {
    return merge([part(box(0.1, 0.8, 0.1), 0x8a6a48, { y: 0.4, m: 'wood' }), part(box(2.0, 0.08, 0.05), 0x9a7a58, { x: 1, y: 0.55, m: 'wood' }), part(box(2.0, 0.08, 0.05), 0x9a7a58, { x: 1, y: 0.25, m: 'wood' })]);
}
export function towerGeometry() {
    const p = [
        part(cyl(5.4, 6.0, 1.0, 28), 0x8a8478, { y: 0.5, jitter: 0.03, m: 'rock', shade: 0.2 }),
        part(cyl(4.6, 5.2, 12, 28, 6), 0xc4b8a2, { y: 7, jitter: 0.03, m: 'stone', shade: 0.28 }),
        part(cyl(5.25, 5.05, 0.6, 28), 0x8a8478, { y: 13.2, m: 'rock' }),
        // corbels under the ledge
        ...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return part(box(0.4, 0.55, 0.5), 0x9a9486, { x: Math.cos(a) * 4.85, y: 12.65, z: Math.sin(a) * 4.85, ry: Math.PI / 2 - a, m: 'stone' }); }),
        part(cyl(3.2, 3.6, 5, 24, 3), 0xd0c4ae, { y: 16, jitter: 0.03, m: 'stone', shade: 0.2 }),
        part(cone(6.2, 6.5, 28, 3), 0x5a76b4, { y: 16.3, jitter: 0.03, m: 'shingle', shade: 0.25 }),
        part(cyl(6.25, 6.3, 0.18, 28), 0x3a4a78, { y: 13.1 }),
        part(cone(4.2, 5.5, 24, 3), 0x6a86c4, { y: 21.4, jitter: 0.03, m: 'shingle', shade: 0.25 }),
        part(cyl(0.06, 0.06, 1.2, 5), 0x9a8a5a, { y: 24.6 }),
        part(sph(0.4, 12, 8), 0xffd860, { y: 24.4 }),
        part(box(1.8, 2.8, 0.6), 0x6a4428, { y: 1.4, z: 5.1, m: 'wood' }),
        part(cyl(0.9, 0.9, 0.6, 14, 1, false, 0, Math.PI), 0x6a4428, { y: 2.8, z: 5.1, rx: Math.PI / 2, ry: Math.PI / 2, m: 'wood' }),
        // a stone arch round the door, hinges and a ring
        part(new THREE.TorusGeometry(1.05, 0.2, 6, 14, Math.PI), 0x9a9486, { y: 2.8, z: 5.32, m: 'stone' }),
        part(box(0.4, 2.8, 0.45), 0x9a9486, { x: -1.08, y: 1.4, z: 5.3, m: 'stone' }),
        part(box(0.4, 2.8, 0.45), 0x9a9486, { x: 1.08, y: 1.4, z: 5.3, m: 'stone' }),
        part(box(1.6, 0.1, 0.05), 0x3a3a3a, { y: 0.8, z: 5.42 }),
        part(box(1.6, 0.1, 0.05), 0x3a3a3a, { y: 2.3, z: 5.42 }),
        part(new THREE.TorusGeometry(0.12, 0.03, 4, 10), 0xc8a040, { x: 0.5, y: 1.5, z: 5.43 }),
        part(box(3.4, 0.25, 1.2), 0x8a8478, { y: 0.12, z: 5.9, m: 'rock' }),
        part(box(2.6, 0.25, 0.9), 0x8a8478, { y: -0.1, z: 6.8, m: 'rock' }),
    ];
    // a chimney and some ivy
    p.push(part(box(0.9, 3, 0.9), 0x8a6a5a, { x: 2.4, y: 19, z: -1.2, m: 'stone' }), part(box(1.1, 0.25, 1.1), 0x6a5a4a, { x: 2.4, y: 20.5, z: -1.2 }));
    for (let i = 0; i < 22; i++) { const a = 2.2 + i * 0.09 + Math.sin(i * 1.7) * 0.1; p.push(part(lumpy(0.5, 1, { seed: i, amp: 0.3 }), i % 2 ? 0x4a8a3a : 0x3e7c32, { x: Math.cos(a) * 5.05, y: 0.8 + i * 0.42, z: Math.sin(a) * 5.05, sz: 0.4, ry: Math.PI / 2 - a, jitter: 0.1, m: 'leaf' })); }
    return merge(p);
}
/** The tower windows (separate: they glow at night). */
export function windowsGeometry() {
    const p = [];
    for (const [a, y] of [[0.3, 5], [2.2, 8], [-1.5, 10.5], [0.9, 15.8], [-2.6, 6.5]]) {
        const r = y > 13 ? 3.45 : 4.95;
        p.push(part(box(0.9, 1.3, 0.2), 0xffd890, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a }));
        p.push(part(box(1.15, 0.14, 0.3), 0x2a2018, { x: Math.sin(a) * (r + 0.05), y: y - 0.68, z: Math.cos(a) * (r + 0.05), ry: a }));
    }
    return merge(p);
}
export function cauldronFallback() {
    return merge([part(sph(0.8, 12, 8), 0x2a2a30, { y: 0.8, sy: 0.85 }), part(cyl(0.6, 0.6, 0.05, 12), 0x6ae05a, { y: 1.3 })]);
}
export function heartGeometry() {
    return merge([part(sph(0.18, 8, 6), 0xff6a8a, { x: -0.12, y: 0.1 }), part(sph(0.18, 8, 6), 0xff6a8a, { x: 0.12, y: 0.1 }), part(cone(0.27, 0.35, 8), 0xff6a8a, { y: -0.12, rx: Math.PI })]);
}
export { ico, cyl, cone, box, sph };
export { vnoise3 };
