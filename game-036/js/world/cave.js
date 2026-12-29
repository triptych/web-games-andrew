/**
 * cave.js — the sea cave: a winding tunnel that opens into a crystal chamber with a pool.
 * The hill above it is raised by World so the tunnel never breaks the surface, and the ground is
 * left open at the mouth.
 */
import { makeMesh, addVert, mergeMesh, buildCylinder } from '../engine/mesh.js';
import { MAT } from '../engine/raster.js';

const CRYSTALS = [[96, 214, 232], [176, 128, 244], [112, 236, 176]];

/** Centre line with a radius at each point. `dir` points into the hill; y is the floor. */
export function generateCavePath(rng, entrance, dir, length = 58, steps = 40) {
    const path = [];
    let { x, y, z } = entrance, a = Math.atan2(dir[0], dir[1]), turn = 0;
    const a0 = a;
    for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1), hall = Math.max(0, 1 - Math.abs(t - 0.88) / 0.17);
        path.push({ x, y, z, r: 2.25 + (i < 3 ? 0.35 : 0) - Math.sin(t * 3.1) * 0.35 + Math.sqrt(hall) * 5.2 + rng() * 0.25 });
        const s = length / steps;
        if (i > 3) { turn = turn * 0.8 + (rng() - 0.5) * 0.16 - (a - a0) * 0.05; a += turn; }
        x += Math.sin(a) * s; z += Math.cos(a) * s;
        y -= i < 3 ? 0.02 : t < 0.78 ? s * 0.13 : 0.01;
    }
    return path;
}

export function buildCaveTunnel(path, rng, segs = 14) {
    const m = makeMesh(), rings = [];
    path.forEach((p, i) => {
        const q = path[Math.max(0, i - 1)], n = path[Math.min(path.length - 1, i + 1)], a = Math.atan2(n.x - q.x, n.z - q.z), ring = [];
        const end = i === path.length - 1 ? 0.35 : 1;
        for (let s = 0; s < segs; s++) {
            const t = s / segs * Math.PI * 2, j = 1 + (rng() - 0.5) * (i < 2 ? 0.08 : 0.24), c = Math.cos(t) * p.r * j * end;
            // Round overhead, flat underfoot.
            const h = Math.sin(t) > 0 ? Math.sin(t) * p.r * (p.r > 4 ? 0.85 : 1.15) * j + 0.9 : Math.max(-0.02, 0.9 + Math.sin(t) * 1.6) + (rng() - 0.5) * 0.08;
            ring.push(addVert(m, p.x + Math.cos(a) * c, p.y + h, p.z - Math.sin(a) * c));
        }
        rings.push(ring);
    });
    const col = (y) => { const v = 0.88 + rng() * 0.24; return y < 0.2 ? [122 * v, 108 * v, 92 * v] : [112 * v, 106 * v, 110 * v]; };
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < segs; s++) {
        const u = (s + 1) % segs, A = rings[i], B = rings[i + 1], y = m.verts[A[s]][1] - path[i].y;
        m.tris.push([A[s], B[u], B[s], col(y), MAT.CAVE], [A[s], A[u], B[u], col(y), MAT.CAVE]);
    }
    const L = path[path.length - 1], cap = addVert(m, L.x, L.y + 1.4, L.z), R = rings[rings.length - 1];
    // Make sure every face looks into the tunnel.
    for (const t of m.tris) {
        const [a, b, c] = t.slice(0, 3).map((k) => m.verts[k]), mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
        let best = path[0], bd = 1e9; for (const p of path) { const d = (p.x - mx) ** 2 + (p.z - mz) ** 2; if (d < bd) { bd = d; best = p; } }
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const d = (uy * vz - uz * vy) * (best.x - mx) + (uz * vx - ux * vz) * (best.y + 1.3 - my) + (ux * vy - uy * vx) * (best.z - mz);
        if (d < 0) [t[1], t[2]] = [t[2], t[1]];
    }
    { const q = path[path.length - 4]; for (let s = 0; s < segs; s++) { const a = m.verts[R[s]], b = m.verts[R[(s + 1) % segs]], c = m.verts[cap], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], d = (uy * vz - uz * vy) * (q.x - a[0]) + (uz * vx - ux * vz) * (q.y + 1.4 - a[1]) + (ux * vy - uy * vx) * (q.z - a[2]); m.tris.push(d > 0 ? [R[s], R[(s + 1) % segs], cap, col(1), MAT.CAVE] : [R[(s + 1) % segs], R[s], cap, col(1), MAT.CAVE]); } }
    // Stalactites and stalagmites.
    for (let n = 0; n < 46; n++) {
        const p = path[4 + ((rng() * (path.length - 6)) | 0)], a = rng() * 6.283, d = p.r * (0.62 + rng() * 0.22), up = rng() < 0.6, h = 0.4 + rng() * (p.r > 4 ? 1.7 : 0.6), roof = p.r * (p.r > 4 ? 0.85 : 1.15) * Math.sqrt(Math.max(0, 1 - (d / p.r) ** 2)) + 0.9;
        const c = buildCylinder(up ? 0.02 : 0.17 + h * 0.07, h, 6, [128, 120, 118], false, false, up ? 0.17 + h * 0.07 : 0.02);
        for (const t of c.tris) t[4] = MAT.CAVE;
        mergeMesh(m, c, p.x + Math.cos(a) * d, p.y + (up ? roof - h / 2 + 0.15 : h / 2 - 0.05), p.z + Math.sin(a) * d);
    }
    return m;
}

/** A spray of six-sided spires, glowing. Returns the mesh and the colour of its light. */
export function buildCrystalCluster(rng) {
    const m = makeMesh(), c = CRYSTALS[(rng() * 3) | 0], n = 4 + ((rng() * 4) | 0);
    for (let i = 0; i < n; i++) {
        const h = (0.45 + rng() * 0.9) * (i ? 0.75 : 1.35), r = 0.08 + h * 0.08, a = rng() * 6.283, l = i ? 0.35 + rng() * 0.4 : 0.1, tx = Math.cos(a) * l * h, tz = Math.sin(a) * l * h, bx = Math.cos(a) * 0.16 * (i ? 1 : 0), bz = Math.sin(a) * 0.16 * (i ? 1 : 0);
        const lo = [], hi = [], top = addVert(m, bx + tx * 1.25, h * 1.22, bz + tz * 1.25);
        for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283; lo.push(addVert(m, bx + Math.cos(q) * r, -0.1, bz + Math.sin(q) * r)); hi.push(addVert(m, bx + tx + Math.cos(q) * r * 0.85, h, bz + tz + Math.sin(q) * r * 0.85)); }
        for (let k = 0; k < 6; k++) { const j = (k + 1) % 6, v = [0.62, 0.9, 1.12, 0.96, 0.74, 0.56][k], q = c.map((x) => Math.min(255, x * v)); m.tris.push([lo[k], hi[k], hi[j], q, MAT.GLOW], [lo[k], hi[j], lo[j], q, MAT.GLOW], [hi[k], top, hi[j], q.map((x) => Math.min(255, x * 1.15 + 18)), MAT.GLOW]); }
    }
    return { mesh: m, color: c };
}
