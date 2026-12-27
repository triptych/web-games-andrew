// The small ways off the Ring Walk: a short paved link to each plaza it passes,
// stepping stones up to every other set piece (and to the Hut, the well and the
// crashed rocket), and a fingerpost at each crossing that says what lies which
// way. The Ring Walk itself is laid out in layout.js, bedded into the land in
// terrain.js and paved, with these links, in paths.js.

import * as THREE from 'three';
import { Batch, xf, under } from './materials.js';
import { RING_HALF, PATH_HALF, PAVILION_PLAZA, projectOnPath, samplePath } from './layout.js';
import { WELL_APRON } from './terrain.js';
import { canvas, toTexture } from './textures.js';
import { rng, TAU } from './util.js';

/** What the fingerposts call each kind of set piece. */
const NAMES = {
    tree: 'The Great Tree', gear: 'The Great Gear', tower: 'The Observatory', fountain: 'The Moon Fountain',
    carousel: 'Starlight Carousel', stones: 'Standing Stones', lighthouse: 'The Lighthouse', grove: 'The Blossom Grove',
};

/** The flowers by the way up to each. */
const RING_FLOWERS = {
    tree: ['#ffb7d5', '#ffd6ec', '#ffffff'], gear: ['#ffb347', '#ffd98a', '#e8864a'], tower: ['#9db8ff', '#c9d6ff', '#ffffff'],
    fountain: ['#8fd8ff', '#ffffff', '#bfe9ff'], carousel: ['#ff8ad8', '#ffd76a', '#8fd8ff'], stones: ['#a8ffdc', '#ffffff', '#ffc890'],
    lighthouse: ['#ff8a7a', '#ffffff', '#ff5fd2'], grove: ['#ffb7d5', '#c9a7ff', '#ffffff'],
};

/** How far a link's middle stands from (x, z), less its half width; Infinity with no links near. */
export function spurGap(world, x, z) {
    let best = Infinity;
    for (const s of world.spurs) {
        if (Math.hypot(x - s.mx, z - s.mz) - s.reach > 8) continue;
        best = Math.min(best, projectOnPath(s.pts, x, z).d - s.half);
    }
    return best;
}

/**
 * Work out every link: { pts, half, paved, ringS?, side? } from the path it
 * leaves to the thing it leads to. Needs the buildings up; no meshes yet, so
 * paths.js can open its kerbs and vegetation.js can keep clear.
 */
export function planSpurs(world) {
    const { layout } = world;
    const ring = layout.ring;
    world.spurs = [];
    const add = (from, to, { paved = false, ringS = null, half = paved ? RING_HALF : 0.55, via = [] } = {}) => {
        const raw = [from, ...via, to];
        const pts = [];
        let s = 0;
        raw.forEach((p, i) => {
            if (i) {
                const q = raw[i - 1], l = Math.hypot(p.x - q.x, p.z - q.z), n = Math.max(1, Math.ceil(l / 0.5));
                for (let k = 1; k <= n; k++) pts.push({ x: q.x + ((p.x - q.x) * k) / n, z: q.z + ((p.z - q.z) * k) / n, s: s + (l * k) / n });
                s += l;
            } else pts.push({ x: p.x, z: p.z, s: 0 });
        });
        const mid = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
        world.spurs.push({ pts, length: s, half, paved, ringS, mx: mid.x, mz: mid.z, reach: s / 2 + half });
    };
    // from the nearest point of the Ring Walk
    const fromRing = (to, opts) => {
        const p = projectOnPath(ring.pts, to.x, to.z);
        add({ x: p.x, z: p.z }, to, { ringS: p.s, ...opts });
    };
    for (const f of layout.features) {
        const l = Math.hypot(f.x, f.z), ux = -f.x / l, uz = -f.z / l;   // toward the hub
        const at = (d) => ({ x: f.x + ux * d, z: f.z + uz * d });
        if (f.type === 'fountain') fromRing(at(6.2), { paved: true });
        else if (f.type === 'carousel') fromRing(at(9.2), { paved: true });
        else if (f.type === 'tree') fromRing(at(5.2));
        else if (f.type === 'gear') fromRing(at(2.4));
        else if (f.type === 'tower') fromRing(at(4.5));
        else if (f.type === 'lighthouse') fromRing(at(3.8));
        else if (f.type === 'stones') {
            // in between the two stones that stand nearest the hub (nine, evenly spaced), up to the altar
            const h = Math.atan2(ux, uz);
            let a = 0, bd = 9;
            for (let k = 0; k < 9; k++) {
                const b = ((k + 0.5) / 9) * TAU, d = Math.abs(Math.atan2(Math.sin(b - h), Math.cos(b - h)));
                if (d < bd) bd = d, a = b;
            }
            const gap = (d) => ({ x: f.x + Math.sin(a) * d, z: f.z + Math.cos(a) * d });
            const p = projectOnPath(ring.pts, gap(7).x, gap(7).z);
            add({ x: p.x, z: p.z }, gap(2.2), { ringS: p.s, via: [gap(7)] });
        }
    }
    if (world.rocket) fromRing(world.rocket.stand);
    if (world.hut) {
        const h = world.hut.out;
        const r = projectOnPath(ring.pts, h.x, h.z), d = projectOnPath(layout.dock.pts, h.x, h.z);
        if (r.d <= d.d) fromRing(h);
        else add({ x: d.x, z: d.z }, h);
    }
    if (layout.well) {
        const w = layout.well, pv = w.spoke.pavilion;
        const l = Math.hypot(w.x - pv.x, w.z - pv.z), ux = (w.x - pv.x) / l, uz = (w.z - pv.z) / l;
        add({ x: pv.x + ux * (PAVILION_PLAZA - 0.6), z: pv.z + uz * (PAVILION_PLAZA - 0.6) }, { x: w.x - ux * (WELL_APRON - 0.6), z: w.z - uz * (WELL_APRON - 0.6) }, { half: 0.7 });
    }
}

/** Lamps down alternate sides of the Ring Walk, and a drift of flowers either side of each way off it. */
export function dressRing(world) {
    const { ring, features, trail } = world.layout;
    const { pts, length, half } = ring;
    // where not to stand one: the crossings, the clock tower's turning and the ways up to the set pieces
    const keep = [...ring.crossings.map((c) => ({ x: c.x, z: c.z, r: 5 })), { ...pts[trail.join], r: 3 }];
    for (const f of features) {
        const p = projectOnPath(pts, f.x, f.z);
        keep.push({ x: p.x, z: p.z, r: 3 });
        const q = samplePath(pts, p.s);
        const colors = RING_FLOWERS[f.type] ?? RING_FLOWERS.grove;
        for (const e of [-1, 1]) world.flowerBeds.push({ x: q.x + q.tx * e * 2.9 + (q.x / Math.hypot(q.x, q.z)) * (half + 1.1), z: q.z + q.tz * e * 2.9 + (q.z / Math.hypot(q.x, q.z)) * (half + 1.1), r0: 0, r1: 1.05, colors, n: 40 });
    }
    const n = Math.round(length / 13);
    for (let k = 0; k < n; k++) {
        const p = samplePath(pts, ((k + 0.5) / n) * length);
        if (keep.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r)) continue;
        const e = k % 2 ? 1 : -1;
        world.lampSpots.push({ x: p.x + p.nx * e * (half + 0.6), z: p.z + p.nz * e * (half + 0.6) });
    }
}

function stoneGeo(seed) {
    const r = rng(seed);
    const n = 8, top = [];
    for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + r.range(-0.16, 0.16), d = r.range(0.4, 0.52);
        top.push([Math.sin(a) * d, Math.cos(a) * d * 0.8]);
    }
    const pos = [], uv = [], idx = [];
    // a bevelled slab: a flat top, a rounded shoulder, sides that run into the ground
    const rings = [[0.86, 0], [1, -0.03], [1.02, -0.2]];
    pos.push(0, 0, 0);
    uv.push(0.5, 0.5);
    for (const [k, y] of rings) for (const [x, z] of top) {
        pos.push(x * k, y, z * k);
        uv.push(0.5 + x * k * 0.6, 0.5 + z * k * 0.6 + y);
    }
    for (let k = 0; k < n; k++) {
        const k1 = (k + 1) % n;
        idx.push(0, 1 + k, 1 + k1);
        for (let q = 0; q < 2; q++) {
            const a = 1 + q * n + k, b = 1 + q * n + k1, c = a + n, d = b + n;
            idx.push(a, c, b, b, c, d);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

function steppingStones(world) {
    const { island, root, mats } = world;
    const r = rng('stepping');
    const sets = [[], []];
    const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
    let k = 0;
    for (const sp of world.spurs) {
        if (sp.paved) continue;
        const start = sp.ringS !== null ? RING_HALF + 0.65 : 0.75;
        for (let s = start; s < sp.length - 0.1; s += 0.86, k++) {
            const p = samplePath(sp.pts, s), { tx, tz } = p;
            const off = (k % 2 ? 0.17 : -0.17) + r.range(-0.05, 0.05);
            const x = p.x - tz * off, z = p.z + tx * off;
            island.normalAt(x, z, nrm);
            const m = new THREE.Matrix4().compose(
                new THREE.Vector3(x, island.heightAt(x, z) + 0.055, z),
                new THREE.Quaternion().setFromUnitVectors(up, nrm).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(tx, tz) + Math.PI / 2 + r.range(-0.3, 0.3))),
                new THREE.Vector3().setScalar(r.range(0.92, 1.15)),
            );
            sets[k % 2].push({ m, c: r.range(0.82, 1.05) });
        }
    }
    const col = new THREE.Color();
    sets.forEach((list, v) => {
        const im = new THREE.InstancedMesh(stoneGeo('step' + v), mats.sandstone, list.length);
        list.forEach((t, i) => {
            im.setMatrixAt(i, t.m);
            im.setColorAt(i, col.setScalar(t.c));
        });
        im.receiveShadow = true;
        im.name = 'steppingStones';
        im.computeBoundingSphere();
        root.add(im);
    });
}

/** A post at every crossing with four arms: both ways round the ring, out along the path and in to the hub. */
function fingerposts(world) {
    const { layout, root, mats } = world;
    const { crossings } = layout.ring;
    // the set pieces in order round the ring, and the crossings between them
    const around = [
        ...crossings.map((c) => ({ a: Math.atan2(c.x, c.z), c })),
        ...layout.features.map((f) => ({ a: f.angle, name: f.type === 'grove' && layout.crash && Math.hypot(f.x - layout.crash.x, f.z - layout.crash.z) < 14 ? 'The Fallen Rocket' : NAMES[f.type] })),
    ].map((o) => ({ ...o, a: (o.a + TAU) % TAU })).sort((p, q) => p.a - q.a);
    const nextName = (i, step) => {
        for (let k = 1; k < around.length; k++) {
            const o = around[(i + step * k + around.length * 2) % around.length];
            if (o.name) return o.name;
        }
        return 'The Ring Walk';
    };
    const COLS = 2, CW = 512, CH = 72;
    const rows = Math.ceil((crossings.length * 4) / COLS);
    const cnv = canvas(CW * COLS, CH * rows);
    const ctx = cnv.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pos = [], nor = [], uv = [], idx = [];
    const batch = new Batch();
    let cell = 0;
    const v = new THREE.Vector3(), nm = new THREE.Vector3();
    const LEN = 1.5, H = 0.2, TIP = 0.16, T = 0.024;
    const outline = [[0.1, -H / 2], [LEN - TIP, -H / 2], [LEN, 0], [LEN - TIP, H / 2], [0.1, H / 2]];
    const board = (m, text, accent) => {
        const cx = (cell % COLS) * CW, cy = Math.floor(cell / COLS) * CH;
        cell++;
        ctx.fillStyle = '#4a3420';
        ctx.fillRect(cx, cy, CW, CH);
        ctx.fillStyle = accent;
        ctx.fillRect(cx, cy + 5, CW, 3);
        ctx.fillRect(cx, cy + CH - 8, CW, 3);
        ctx.fillStyle = '#f8ebca';
        ctx.font = `600 ${CH * 0.56}px Georgia, "Times New Roman", serif`;
        ctx.fillText(text, cx + CW / 2, cy + CH * 0.53, CW * 0.8);
        for (const side of [1, -1]) {
            const base = pos.length / 3;
            nm.set(0, 0, side).transformDirection(m);
            for (const [x, y] of outline) {
                v.set(x, y, side * (T + 0.012)).applyMatrix4(m);
                pos.push(v.x, v.y, v.z);
                nor.push(nm.x, nm.y, nm.z);
                const u = (x - 0.1) / (LEN - 0.1);
                uv.push((cx + (side > 0 ? u : 1 - u) * CW) / cnv.width, 1 - (cy + (0.5 - y / H) * CH) / cnv.height);
            }
            const tri = [[0, 1, 2], [0, 2, 3], [0, 3, 4]];
            for (const [a, b, c] of tri) idx.push(base + a, base + (side > 0 ? b : c), base + (side > 0 ? c : b));
        }
        const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
        batch.add('darkWood', new THREE.ExtrudeGeometry(s, { depth: T * 2, bevelEnabled: false }).translate(0, 0, -T), m);
    };
    for (const c of crossings) {
        const i = around.findIndex((o) => o.c === c);
        // in the corner nearer the hub, clear of both beds
        const nx = -c.tz, nz = c.tx;
        const x = c.x - c.tx * (RING_HALF + 0.75) + nx * (PATH_HALF + 0.7), z = c.z - c.tz * (RING_HALF + 0.75) + nz * (PATH_HALF + 0.7);
        const y = world.groundAt(x, z);
        batch.add('granite', new THREE.CylinderGeometry(0.2, 0.26, 0.3, 8), xf(x, y + 0.08, z));
        batch.add('darkWood', new THREE.CylinderGeometry(0.06, 0.08, 2.75, 8), xf(x, y + 1.4, z));
        batch.add('brass', new THREE.SphereGeometry(0.1, 12, 8), xf(x, y + 2.84, z));
        world.colliders.push({ x, z, r: 0.24 });
        const accent = c.spoke?.genre.accent ?? '#d9b46a';
        // an arm along (dx, dz): the board's own +x points that way
        const arm = (h, dx, dz, text, col) => board(under(xf(x, y + h, z, Math.atan2(-dz, dx)), new THREE.Matrix4()), text, col);
        // round the ring: rising angle runs along (cos a, -sin a)
        const a = Math.atan2(c.x, c.z);
        const s = Math.sign(nx * Math.cos(a) - nz * Math.sin(a)) || 1;
        arm(2.56, c.tx, c.tz, c.spoke ? c.spoke.genre.name : 'The Dock', accent);
        arm(2.3, nx * s, nz * s, nextName(i, 1), '#d9b46a');
        arm(2.04, -nx * s, -nz * s, nextName(i, -1), '#d9b46a');
        arm(1.78, -c.tx, -c.tz, 'The Hub', '#8ff6ff');
    }
    root.add(batch.build(mats));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const tex = toTexture(cnv);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 });
    world.nightSigns.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'fingerposts';
    root.add(mesh);
}

export function buildWalks(world) {
    steppingStones(world);
    fingerposts(world);
}
