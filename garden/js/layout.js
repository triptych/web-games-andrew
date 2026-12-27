// Pure layout: turns the game list into a garden plan (no three.js here).
// Paths radiate from the hub, one per genre plus one down to the dock. Each
// path grows by one statue pair per two games, and the island grows around it.

import { TAU, smoothstep, clamp } from './util.js';
import { groupGames } from './genres.js';

export const PLAZA_R = 14;          // hub plaza radius
export const PATH_HALF = 1.6;       // half the width of a flagstone path
export const STATUE_OFFSET = 3.7;   // statue distance from the path centreline
export const PAIR_SPACING = 7.5;    // distance between statue pairs along a path
export const FIRST_STATUE = 13;     // arc length to the first pair
export const GATE_S = 6;            // arc length to the genre gate
export const PAVILION_GAP = 12;     // last pair to pavilion centre
export const PAVILION_PLAZA = 9;    // pavilion plaza radius
export const DOCK_LEN = 16;
export const RING_HALF = 1.15;      // half the width of the Ring Walk

const FEATURE_ORDER = ['tree', 'gear', 'tower', 'fountain', 'carousel', 'grove', 'grove', 'grove'];

/** A path as a dense polyline with arc length, built from a polar centreline. */
function buildSpokeLine(angle, bend, length) {
    const pts = [];
    const r0 = PLAZA_R - 0.5;
    let s = 0, px = 0, pz = 0;
    for (let r = r0; ; r += 0.5) {
        const u = r - r0;
        const th = angle + bend * Math.sin(u / 26) * smoothstep(0, 10, u);
        const x = Math.sin(th) * r, z = Math.cos(th) * r;
        if (pts.length) s += Math.hypot(x - px, z - pz);
        pts.push({ x, z, s });
        px = x; pz = z;
        if (s >= length) break;
    }
    return pts;
}

/** Point, unit tangent and left normal at arc length s along a polyline. */
export function samplePath(pts, s) {
    s = clamp(s, 0, pts[pts.length - 1].s);
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (pts[mid].s <= s) lo = mid; else hi = mid;
    }
    const a = pts[lo], b = pts[hi];
    const seg = b.s - a.s || 1;
    const t = (s - a.s) / seg;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const tx = (b.x - a.x) / seg, tz = (b.z - a.z) / seg;
    return { x, z, tx, tz, nx: -tz, nz: tx };
}

/** Closest point on a polyline: { d, s, x, z }. */
export function projectOnPath(pts, x, z) {
    let best = { d: Infinity, s: 0, x: 0, z: 0 };
    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len2 = dx * dx + dz * dz || 1;
        const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1);
        const qx = a.x + dx * t, qz = a.z + dz * t;
        const d = Math.hypot(x - qx, z - qz);
        if (d < best.d) best = { d, s: a.s + (b.s - a.s) * t, x: qx, z: qz };
    }
    return best;
}

// how far to the hub side of each set piece the Ring Walk passes its centre: clear of its
// steps, plinth or paving, near enough to walk straight up to it
const RING_CLEAR = { stones: 9.5, carousel: 12.5, fountain: 9.2, tree: 9, gear: 7.5, tower: 9, lighthouse: 8.5, grove: 16 };

/**
 * The Ring Walk: one closed path round the island that passes the hub side of
 * every set piece and crosses every genre path (and the dock's) at a right
 * angle, half way between two pairs of statues. Without it each path is a dead
 * end and the set pieces between them can only be found across the grass.
 * Returns { pts (closed: the last point repeats the first), length, crossings }.
 */
function buildRing(spokes, dock, features) {
    const knots = features.map((f) => ({ a: f.angle, r: f.r - (RING_CLEAR[f.type] ?? 10), m: 0 }));
    const near = (i) => [knots[(i + features.length - 1) % features.length].r, knots[i % features.length].r];
    const crossings = [];
    const cross = (pts, s, spoke) => {
        const p = samplePath(pts, s);
        const c = { x: p.x, z: p.z, s, spoke, tx: p.tx, tz: p.tz };
        crossings.push(c);
        // straight across the path and on past the statues either side, before it bends again
        for (const off of [-5.5, 0, 5.5]) {
            const x = p.x + p.nx * off, z = p.z + p.nz * off;
            const r = Math.hypot(x, z), er = [x / r, z / r], et = [er[1], -er[0]];
            // the slope dr/da of that straight line, here
            const out = p.nx * er[0] + p.nz * er[1], round = p.nx * et[0] + p.nz * et[1];
            knots.push({ a: (Math.atan2(x, z) + TAU) % TAU, r, m: (r * out) / round, crossing: off ? null : c });
        }
    };
    // the dock's path first: above the slope down to the shore
    cross(dock.pts, clamp(42 - PLAZA_R, 6, dock.pts[dock.pts.length - 1].s - 12), null);
    spokes.forEach((sp) => {
        const [r0, r1] = near(sp.index + 1);
        const want = (r0 + r1) / 2;
        const pairs = Math.ceil(sp.games.length / 2);
        let best = null;
        for (let k = 0; k < Math.max(1, pairs - 1); k++) {
            const s = FIRST_STATUE + (k + 0.5) * PAIR_SPACING;
            const p = samplePath(sp.pts, s);
            const d = Math.abs(Math.hypot(p.x, p.z) - want);
            if (!best || d < best.d) best = { d, s };
        }
        cross(sp.pts, best.s, sp);
    });
    knots.sort((a, b) => a.a - b.a);
    const pts = [];
    let s = 0;
    const push = (x, z) => {
        const q = pts[pts.length - 1];
        if (q) s += Math.hypot(x - q.x, z - q.z);
        pts.push({ x, z, s });
    };
    knots.forEach((k, i) => {
        const n = knots[(i + 1) % knots.length];
        const da = (n.a - k.a + TAU) % TAU;
        const steps = Math.max(2, Math.ceil((da * (k.r + n.r)) / 2 / 0.5));
        for (let j = 0; j < steps; j++) {
            // a cubic from knot to knot, with the slopes above
            const t = j / steps, t2 = t * t, t3 = t2 * t;
            const r = (2 * t3 - 3 * t2 + 1) * k.r + (t3 - 2 * t2 + t) * da * k.m + (3 * t2 - 2 * t3) * n.r + (t3 - t2) * da * n.m;
            const a = k.a + da * t;
            push(Math.sin(a) * r, Math.cos(a) * r);
            if (j === 0 && k.crossing) k.crossing.ringS = s;
        }
    });
    push(pts[0].x, pts[0].z);
    // the lamp that would stand in a crossing steps aside, along the path
    for (const c of crossings) {
        if (!c.spoke) continue;
        for (const l of c.spoke.lamps) {
            if (Math.hypot(l.x - c.x, l.z - c.z) > 3) continue;
            l.x += c.tx * (RING_HALF + 0.75);
            l.z += c.tz * (RING_HALF + 0.75);
        }
    }
    return { pts, length: s, crossings, half: RING_HALF };
}

export function buildLayout(games) {
    const groups = groupGames(games);
    const slots = groups.length + 1; // +1 for the dock path
    const spokes = groups.map((g, i) => {
        const angle = ((i + 1) / slots) * TAU;
        const pairs = Math.ceil(g.games.length / 2);
        const lastS = FIRST_STATUE + (pairs - 1) * PAIR_SPACING;
        const pavS = lastS + PAVILION_GAP;
        const bend = (i % 2 ? 1 : -1) * 0.11;
        const pts = buildSpokeLine(angle, bend, pavS);
        const spoke = { index: i, genre: g.genre, games: g.games, angle, pts, length: pavS, statues: [], lamps: [], benches: [] };

        g.games.forEach((game, k) => {
            const pair = Math.floor(k / 2);
            const side = k % 2 ? 1 : -1;
            const s = FIRST_STATUE + pair * PAIR_SPACING;
            const p = samplePath(pts, s);
            const x = p.x + p.nx * side * STATUE_OFFSET, z = p.z + p.nz * side * STATUE_OFFSET;
            // statue front (+z local) faces the path
            const rot = Math.atan2(-p.nx * side, -p.nz * side);
            spoke.statues.push({ game, genre: g.genre, spoke, s, side, x, z, rot, pathX: p.x, pathZ: p.z });
        });

        for (let pair = 0; pair < pairs; pair++) {
            const s = FIRST_STATUE + pair * PAIR_SPACING + PAIR_SPACING / 2;
            if (s > pavS - PAVILION_PLAZA - 1) break;
            const p = samplePath(pts, s);
            const side = pair % 2 ? 1 : -1;
            spoke.lamps.push({ x: p.x + p.nx * side * (PATH_HALF + 0.7), z: p.z + p.nz * side * (PATH_HALF + 0.7) });
        }

        const gp = samplePath(pts, GATE_S);
        spoke.gate = { s: GATE_S, x: gp.x, z: gp.z, rot: Math.atan2(gp.tx, gp.tz) };
        const pp = samplePath(pts, pavS);
        spoke.pavilion = { x: pp.x, z: pp.z, r: PAVILION_PLAZA, rot: Math.atan2(-pp.tx, -pp.tz) };
        // benches around the pavilion plaza, facing in
        for (let b = 0; b < 4; b++) {
            const a = spoke.pavilion.rot + Math.PI / 4 + (b * Math.PI) / 2;
            const bx = pp.x + Math.sin(a) * (PAVILION_PLAZA - 1.6), bz = pp.z + Math.cos(a) * (PAVILION_PLAZA - 1.6);
            spoke.benches.push({ x: bx, z: bz, rot: a + Math.PI });
        }
        return spoke;
    });

    const maxEnd = Math.max(40, ...spokes.map((s) => Math.hypot(s.pavilion.x, s.pavilion.z)));
    const hubR = clamp(maxEnd * 0.44, 32, 60);

    // the dock path runs straight down to the shore at angle 0 (+z)
    const dockEnd = hubR - 3;
    const dockPts = [];
    for (let r = PLAZA_R - 0.5; r <= dockEnd; r += 0.5) dockPts.push({ x: 0, z: r, s: r - (PLAZA_R - 0.5) });
    const dock = {
        pts: dockPts,
        // planks start where the bank is still level: past here the cliff has begun to drop
        // it, and the paving used to dive into the sea under a deck hanging in the air
        start: dockEnd - 5.2,
        end: dockEnd + DOCK_LEN,
        y: 1.45,
        lamps: [{ x: -2.05, z: dockEnd - 5.9 }, { x: 2.05, z: dockEnd - 5.9 }, { x: -1.9, z: dockEnd + DOCK_LEN - 0.6 }, { x: 1.9, z: dockEnd + DOCK_LEN - 0.6 }],
    };

    const features = [];
    for (let j = 0; j < slots; j++) {
        const a = ((j + 0.5) / slots) * TAU;
        const left = j === 0 ? null : spokes[j - 1];
        const right = j === slots - 1 ? null : spokes[j];
        const neighbourLen = Math.min(...[left, right].filter(Boolean).map((s) => s.length + PLAZA_R));
        const r = clamp(neighbourLen * 0.62, PLAZA_R + 20, hubR + 10);
        features.push({ angle: a, r, x: Math.sin(a) * r, z: Math.cos(a) * r, type: null, nearDock: !left || !right });
    }
    // the most open gaps get the big set pieces
    const order = features.map((f, i) => i).sort((a, b) => features[b].r - features[a].r);
    let fi = 0;
    for (const i of order) {
        const f = features[i];
        if (f.nearDock) continue;
        f.type = FEATURE_ORDER[fi++] || 'grove';
    }
    features[0].type = 'stones';
    features[slots - 1].type = 'lighthouse';
    if (fi < 3) features[0].type = 'tree';

    const ring = buildRing(spokes, dock, features);

    return {
        games, spokes, dock, features, ring, hubR, slots,
        islandR: maxEnd + PAVILION_PLAZA + 16,
        islet: { angle: 0.55, r: hubR + 40 }, // clock tower islet, seen from the dock
        spawn: { x: 0.0, z: dockEnd + DOCK_LEN - 2.5, yaw: 0 },
    };
}

/** Every walkable path as a list of polylines for path-mesh and flattening. */
export function allPaths(layout) {
    return [...layout.spokes.map((s) => s.pts), layout.dock.pts, layout.ring.pts];
}
