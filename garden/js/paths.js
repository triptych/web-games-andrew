// Flagstone ribbons that follow each path's centreline over the terrain,
// with a low granite curb on both edges: the genre paths, the dock's, the Ring
// Walk that crosses them all and the trails down to the bridge, pier and wharf.
// Curbs open wherever one way meets another, so nothing bars an entrance.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PATH_HALF, PAVILION_PLAZA, RING_HALF, samplePath } from './layout.js';
import { flagstones } from './textures.js';

const ACROSS = 6; // vertices across the ribbon

/** A strip of paving from arc length sFrom to sTo exactly, `half` wide either side, crowned in the middle. */
function ribbon(island, pts, sFrom, sTo, half, lift, crown, uvScale) {
    const pos = [], uv = [], idx = [];
    const n = Math.max(1, Math.round((sTo - sFrom) / 0.5));
    for (let r = 0; r <= n; r++) {
        const p = samplePath(pts, sFrom + ((sTo - sFrom) * r) / n), { nx, nz } = p;
        const s = sFrom + ((sTo - sFrom) * r) / n;
        for (let k = 0; k < ACROSS; k++) {
            const u = k / (ACROSS - 1) * 2 - 1;
            const x = p.x + nx * u * half, z = p.z + nz * u * half;
            const y = island.heightAt(x, z) + lift + crown * (1 - u * u);
            pos.push(x, y, z);
            uv.push((u * half) / uvScale, s / uvScale);
        }
        if (r > 0) {
            const a0 = (r - 1) * ACROSS, b0 = r * ACROSS;
            for (let k = 0; k < ACROSS - 1; k++) idx.push(a0 + k, a0 + k + 1, b0 + k, a0 + k + 1, b0 + k + 1, b0 + k);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

/** Curb: a small box section swept along one edge, left open over the `gaps` ([s0, s1] pairs). */
function curb(island, pts, sFrom, sTo, offset, gaps = []) {
    const pos = [], idx = [], uv = [];
    const prof = [[-0.12, 0], [-0.12, 0.13], [-0.06, 0.18], [0.06, 0.18], [0.12, 0.13], [0.12, 0]];
    const n = prof.length;
    const row = (s) => {
        const p = samplePath(pts, s);
        const cx = p.x + p.nx * offset, cz = p.z + p.nz * offset;
        const gy = island.heightAt(cx, cz) - 0.04;
        for (const [o, h] of prof) {
            pos.push(cx + p.nx * o, gy + h, cz + p.nz * o);
            uv.push(o * 2, s * 0.5);
        }
    };
    const run = (s0, s1) => {
        if (s1 - s0 < 0.3) return;
        const steps = Math.max(1, Math.round((s1 - s0) / 0.5));
        const first = pos.length / 3;
        for (let r = 0; r <= steps; r++) {
            row(s0 + ((s1 - s0) * r) / steps);
            if (!r) continue;
            const a0 = first + (r - 1) * n, b0 = first + r * n;
            for (let k = 0; k < n - 1; k++) idx.push(a0 + k, a0 + k + 1, b0 + k, a0 + k + 1, b0 + k + 1, b0 + k);
        }
        // the cut ends are closed, each with its own vertices so the arris stays sharp
        for (const [s, flip] of [[s0, false], [s1, true]]) {
            const b = pos.length / 3;
            row(s);
            for (let k = 1; k < n - 1; k++) idx.push(b, b + (flip ? k : k + 1), b + (flip ? k + 1 : k));
        }
    };
    let s = sFrom;
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (g1 <= s || g0 >= sTo) continue;
        run(s, g0);
        s = g1;
    }
    run(s, sTo);
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

export function buildPaths(world) {
    const { island, layout, mats, root } = world;
    const fl = flagstones();
    const paving = (color, name, offset) => new THREE.MeshStandardMaterial({ name, map: fl.map, normalMap: fl.normalMap, roughness: 0.82, color, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
    const mat = paving(0xf2eadc, 'path', -2);
    // the lesser ways are a warmer stone in smaller pieces, and tuck under the paths they meet
    const walkMat = paving(0xead6b4, 'walk', -1);
    const geos = [], walks = [], curbs = [];
    const { ring, trail, pier, wharf, dock } = layout;
    const add = (pts, s0, s1, half, gapsL, gapsR) => {
        curbs.push(curb(island, pts, s0, s1, half + 0.1, gapsL), curb(island, pts, s0, s1, -half - 0.1, gapsR));
    };
    // spoke paths start under the hub rim and stop at the pavilion plaza
    const w = RING_HALF + 0.24;
    for (const sp of layout.spokes) {
        const s0 = 0.4, s1 = sp.length - PAVILION_PLAZA + 0.4;
        geos.push(ribbon(island, sp.pts, s0, s1, PATH_HALF, 0.06, 0.04, 3.2));
        const gaps = ring.crossings.filter((c) => c.spoke === sp).map((c) => [c.s - w, c.s + w]);
        add(sp.pts, s0 + 0.7, s1 - 0.5, PATH_HALF, gaps, gaps);
    }
    const dk = dock.pts;
    // (dk's arc length is z from its first point: end against the first plank, not under it)
    const dEnd = dock.start + 0.03 - dk[0].z;
    geos.push(ribbon(island, dk, 0.4, dEnd, PATH_HALF, 0.06, 0.04, 3.2));
    const dgaps = ring.crossings.filter((c) => !c.spoke).map((c) => [c.s - w, c.s + w]);
    // (stepping stones to the Hut may leave the dock's path instead of the ring)
    add(dk, 1.1, dEnd - 0.9, PATH_HALF, dgaps, dgaps);

    // the Ring Walk, from crossing to crossing, its curbs open for every link that leaves it
    const side = (s, x, z) => {
        const p = samplePath(ring.pts, s);
        return (x - p.x) * p.nx + (z - p.z) * p.nz > 0;
    };
    const left = [], right = [];
    const open = (s, x, z, half) => (side(s, x, z) ? left : right).push([s - half - 0.22, s + half + 0.22]);
    open(ring.pts[trail.join].s, trail.pts[6].x, trail.pts[6].z, RING_HALF);
    for (const sp of world.spurs) if (sp.ringS !== null) open(sp.ringS, sp.pts[sp.pts.length - 1].x, sp.pts[sp.pts.length - 1].z, sp.half);
    const cs = ring.crossings.map((c) => c.ringS).sort((a, b) => a - b);
    cs.forEach((a, i) => {
        const b = i < cs.length - 1 ? cs[i + 1] : ring.length;
        walks.push(ribbon(island, ring.pts, a + PATH_HALF - 0.1, b - PATH_HALF + 0.1, RING_HALF, 0.04, 0.03, 2.3));
        add(ring.pts, a + PATH_HALF + 0.24, b - PATH_HALF - 0.24, RING_HALF, left, right);
    });
    // the trails out to the bridge, the pier and the wharf, and the paved links to the plazas
    walks.push(ribbon(island, trail.pts, RING_HALF - 0.1, trail.length + 0.1, RING_HALF, 0.07, 0.03, 2.3));
    add(trail.pts, RING_HALF + 0.24, trail.length - 0.7, RING_HALF);
    for (const [t, half] of [[pier.trail, RING_HALF], [wharf.trail, PATH_HALF]]) {
        walks.push(ribbon(island, t.pts, 0.4, t.length, half, 0.075, 0.03, 2.3));
        if (t.length > 2.4) add(t.pts, 1.1, t.length - 0.8, half);
    }
    for (const sp of world.spurs) {
        if (!sp.paved) continue;
        walks.push(ribbon(island, sp.pts, RING_HALF - 0.1, sp.length, sp.half, 0.036, 0.03, 2.3));
        if (sp.length > RING_HALF + 1.4) add(sp.pts, RING_HALF + 0.24, sp.length - 0.7, sp.half);
    }

    for (const [list, m, name] of [[geos, mat, 'path'], [walks, walkMat, 'walk'], [curbs.filter(Boolean), mats.granite, 'curb']]) {
        // few triangles, so one mesh of each rather than a draw call for every stretch
        const mesh = new THREE.Mesh(mergeGeometries(list), m);
        mesh.receiveShadow = true;
        mesh.name = name;
        root.add(mesh);
    }
}
