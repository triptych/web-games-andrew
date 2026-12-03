// Shapes made in code: trees, rocks, grass and a little 3D look for every forage item.
// Everything is a vertex-coloured BufferGeometry merged from primitives, so a kind of thing is one draw call.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
/** Prepare a primitive: non-indexed, no uvs, a flat vertex colour, then placed. */
export function part(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, jitter = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) {
        const j = jitter ? 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * jitter : 1;
        col[i * 3] = _c.r * j; col[i * 3 + 1] = _c.g * j; col[i * 3 + 2] = _c.b * j;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.scale(sx, sy, sz);
    g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
    g.translate(x, y, z);
    return g;
}
export const merge = (parts) => { const g = mergeGeometries(parts, false); g.computeBoundingSphere(); return g; };

const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const cyl = (rt, rb, h, s = 6, ...rest) => new THREE.CylinderGeometry(rt, rb, h, s, ...rest);
const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, w = 8, h = 6, ...rest) => new THREE.SphereGeometry(r, w, h, ...rest);

// ------------------------------------------------------------------ trees (unit scale; instances scale them)
export function treeGeometry(kind) {
    if (kind === 'pine') return merge([
        part(cyl(0.16, 0.24, 1.6), 0x5a3d26, { y: 0.8 }),
        part(cone(1.5, 2.4, 8), 0x2f5d3a, { y: 2.4, jitter: 0.12 }),
        part(cone(1.15, 2.0, 8), 0x356a40, { y: 3.5, jitter: 0.12 }),
        part(cone(0.75, 1.6, 8), 0x3b7646, { y: 4.5, jitter: 0.12 }),
    ]);
    if (kind === 'birch') return merge([
        part(cyl(0.11, 0.16, 3.4), 0xe8e4da, { y: 1.7 }),
        part(ico(1.0, 1), 0x9cc45a, { y: 3.6, sx: 0.9, sy: 1.25, jitter: 0.15 }),
        part(ico(0.7, 1), 0xb0d468, { x: 0.5, y: 3.1, z: 0.2, jitter: 0.15 }),
    ]);
    if (kind === 'willow') return merge([
        part(cyl(0.22, 0.34, 2.6), 0x6b5a44, { y: 1.3 }),
        part(ico(1.7, 1), 0x8fb35a, { y: 3.2, sy: 0.7, jitter: 0.12 }),
        part(cyl(1.75, 1.95, 2.1, 10), 0x7da650, { y: 2.2, jitter: 0.15 }),
    ]);
    if (kind === 'blossom') return merge([
        part(cyl(0.13, 0.2, 2.0), 0x6e4a3a, { y: 1.0 }),
        part(ico(1.05, 1), 0xf4b6c8, { y: 2.6, jitter: 0.12 }),
        part(ico(0.7, 1), 0xf8cad8, { x: 0.6, y: 2.2, z: -0.3, jitter: 0.1 }),
        part(ico(0.6, 1), 0xefa6bd, { x: -0.6, y: 2.4, z: 0.3, jitter: 0.1 }),
    ]);
    // oak
    return merge([
        part(cyl(0.22, 0.34, 2.2), 0x664630, { y: 1.1 }),
        part(ico(1.35, 1), 0x4f8a3c, { y: 3.0, jitter: 0.15 }),
        part(ico(0.95, 1), 0x5c9a44, { x: 0.9, y: 2.6, z: 0.3, jitter: 0.15 }),
        part(ico(0.9, 1), 0x467e36, { x: -0.8, y: 2.7, z: -0.4, jitter: 0.15 }),
        part(ico(0.8, 1), 0x58933f, { x: 0.1, y: 3.8, z: 0.5, jitter: 0.15 }),
    ]);
}
export function greatOakGeometry() {
    const parts = [part(cyl(1.4, 2.4, 7, 9), 0x5b3d28, { y: 3.5, jitter: 0.1 })];
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        parts.push(part(cyl(0.3, 0.7, 4.5, 6), 0x5b3d28, { x: Math.cos(a) * 1.8, y: 6.5, z: Math.sin(a) * 1.8, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 }));
        parts.push(part(cyl(0.6, 1.0, 1.2, 6), 0x4e3422, { x: Math.cos(a + 0.5) * 2.2, y: 0.3, z: Math.sin(a + 0.5) * 2.2, rz: Math.cos(a) * 1.2, rx: -Math.sin(a) * 1.2 }));
    }
    const blobs = [[0, 10.5, 0, 4.2], [3.4, 9.2, 1, 3.2], [-3.2, 9.4, -1, 3.3], [1, 9, -3.2, 3.0], [-1.2, 9.1, 3.2, 3.0], [0.6, 12.6, 0.4, 2.6]];
    for (const [x, y, z, r] of blobs) parts.push(part(ico(r, 1), 0x3f7f37, { x, y, z, jitter: 0.18 }));
    return merge(parts);
}
export function rockGeometry(kind) {
    const c = kind === 'beach' ? 0xc9b99a : 0x8a8a86;
    return merge([part(new THREE.DodecahedronGeometry(0.7, 0), c, { y: 0.25, sy: 0.65, jitter: 0.12 })]);
}
export function logGeometry() {
    return merge([
        part(cyl(0.45, 0.5, 3.6, 8), 0x6a4b33, { y: 0.45, rz: Math.PI / 2, jitter: 0.08 }),
        part(cyl(0.38, 0.38, 0.05, 8), 0xc8a77a, { x: 1.81, y: 0.45, rz: Math.PI / 2 }),
        part(sph(0.35), 0x6a8a3a, { x: -0.6, y: 0.85, sy: 0.4 }),
    ]);
}
export function grassGeometry() {
    const parts = [];
    for (let i = 0; i < 4; i++) {
        const g = new THREE.BufferGeometry();
        // one tapered blade: a triangle, wide at the root
        g.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, 0.09, 0, 0, 0.02, 0.55, 0], 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        parts.push(part(g, i % 2 ? 0x7cb350 : 0x6aa044, { x: (i - 1.5) * 0.08, ry: i * 0.8, rx: (i - 1.5) * 0.15 }));
    }
    const m = merge(parts);
    // lit from above whatever way a blade faces, so grass never goes dark edge-on
    const n = m.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
    return m;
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
        part(cyl(0.45, 0.6, 0.9, 10), 0x8a7a6a, { y: 0.45 }),
        part(cyl(0.55, 0.45, 0.5, 12), 0xa09080, { y: 1.15 }),
        part(cyl(0.45, 0.45, 0.04, 12), 0x5a4a3a, { y: 1.38 }),
        part(cyl(0.07, 0.1, 0.9, 6), 0xc8b8a0, { x: 0.15, y: 1.6, rz: -0.45 }),
    ]);
}
export function boardGeometry() {
    return merge([
        part(box(0.15, 2.3, 0.15), 0x6a4a30, { x: -0.9, y: 1.15 }),
        part(box(0.15, 2.3, 0.15), 0x6a4a30, { x: 0.9, y: 1.15 }),
        part(box(2.1, 1.3, 0.1), 0x8a6a48, { y: 1.55 }),
        part(box(2.3, 0.15, 0.4), 0x5a3e28, { y: 2.3 }),
        part(box(0.5, 0.6, 0.02), 0xf4ecd8, { x: -0.6, y: 1.6, z: 0.07, rz: 0.06 }),
        part(box(0.5, 0.6, 0.02), 0xf8f0e0, { x: 0.0, y: 1.55, z: 0.07, rz: -0.04 }),
        part(box(0.5, 0.6, 0.02), 0xf0e6d0, { x: 0.6, y: 1.6, z: 0.07, rz: 0.03 }),
    ]);
}
export function chestGeometry() {
    return merge([
        part(box(1.3, 0.7, 0.8), 0x7a5030, { y: 0.35 }),
        part(cyl(0.4, 0.4, 1.3, 8, 1), 0x8a5a36, { y: 0.7, rz: Math.PI / 2, sz: 1, sy: 1 }),
        part(box(1.34, 0.1, 0.84), 0xc0a050, { y: 0.55 }),
        part(box(0.2, 0.25, 0.05), 0xe0c060, { y: 0.7, z: 0.42 }),
    ]);
}
export function signGeometry() {
    return merge([part(cyl(0.07, 0.09, 2.2, 5), 0x6a4a30, { y: 1.1 })]);
}
export function stoneGeometry() {
    return merge([part(cyl(0.45, 0.65, 1, 5), 0x8a8a90, { y: 0.5, jitter: 0.1 })]);
}
export function stallGeometry() {
    return merge([
        part(box(3.2, 1.0, 1.8), 0x7a4a2a, { y: 0.9 }),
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
        part(cyl(0.9, 1.0, 1.6, 10), 0xf0e6d0, { y: 0.8 }),
        part(sph(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd83a2a, { y: 1.5, sy: 0.8 }),
        ...[0, 1, 2, 3, 4, 5].map((i) => part(sph(0.18, 6, 4), 0xffffff, { x: Math.cos(i) * 1.0, y: 2.2 - (i % 2) * 0.3, z: Math.sin(i) * 1.0, sy: 0.4 })),
        part(box(0.5, 0.8, 0.1), 0x6a4020, { y: 0.4, z: 0.95 }),
        part(cyl(0.18, 0.18, 0.05, 8), 0xffe080, { x: 0.55, y: 1.0, z: 0.82, rx: Math.PI / 2 }),
    ]);
}
export function cropGeometry() {
    return merge([part(sph(0.25, 7, 5), 0x5aa040, { y: 0.15, sy: 0.6, jitter: 0.2 }), part(sph(0.12, 6, 4), 0xe86a30, { y: 0.06, x: 0.12 })]);
}
export function fenceGeometry() {
    return merge([part(box(0.1, 0.8, 0.1), 0x8a6a48, { y: 0.4 }), part(box(2.0, 0.08, 0.05), 0x9a7a58, { x: 1, y: 0.55 }), part(box(2.0, 0.08, 0.05), 0x9a7a58, { x: 1, y: 0.25 })]);
}
export function towerGeometry() {
    const p = [
        part(cyl(5.4, 6.0, 1.0, 16), 0x8a8478, { y: 0.5, jitter: 0.05 }),
        part(cyl(4.6, 5.2, 12, 16), 0xb8ac98, { y: 7, jitter: 0.06 }),
        part(cyl(5.2, 5.0, 0.6, 16), 0x8a8478, { y: 13.2 }),
        part(cyl(3.2, 3.6, 5, 14), 0xc8bca8, { y: 16, jitter: 0.06 }),
        part(cone(6.2, 6.5, 16), 0x3a5a9a, { y: 16.3, jitter: 0.06 }),
        part(cone(4.2, 5.5, 14), 0x4a6aaa, { y: 21.4, jitter: 0.06 }),
        part(sph(0.4), 0xffd860, { y: 24.4 }),
        part(box(1.8, 2.8, 0.6), 0x5a3a22, { y: 1.4, z: 5.1 }),
        part(cyl(0.9, 0.9, 0.6, 10, 1, false, 0, Math.PI), 0x5a3a22, { y: 2.8, z: 5.1, rx: Math.PI / 2, ry: Math.PI / 2 }),
        part(box(3.4, 0.25, 1.2), 0x8a8478, { y: 0.12, z: 5.9 }),
    ];
    // a chimney and some vines
    p.push(part(box(0.9, 3, 0.9), 0x8a6a5a, { x: 2.4, y: 19, z: -1.2 }));
    for (let i = 0; i < 14; i++) { const a = 2.2 + i * 0.12; p.push(part(sph(0.5, 6, 4), 0x4a8a3a, { x: Math.cos(a) * 5, y: 1 + i * 0.6, z: Math.sin(a) * 5, sz: 0.4, jitter: 0.2 })); }
    return merge(p);
}
/** The tower windows (separate: they glow at night). */
export function windowsGeometry() {
    const p = [];
    for (const [a, y] of [[0.3, 5], [2.2, 8], [-1.5, 10.5], [0.9, 15.8], [-2.6, 6.5]]) {
        const r = y > 13 ? 3.45 : 4.95;
        p.push(part(box(0.9, 1.3, 0.2), 0xffd890, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a }));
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
