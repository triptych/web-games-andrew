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
    m.walls = m.tris.length;       // everything after this is ornament
    // Stalactites and stalagmites.
    for (let n = 0; n < 46; n++) {
        const p = path[4 + ((rng() * (path.length - 6)) | 0)], a = rng() * 6.283, d = p.r * (0.62 + rng() * 0.22), up = rng() < 0.6, h = 0.4 + rng() * (p.r > 4 ? 1.7 : 0.6), roof = p.r * (p.r > 4 ? 0.85 : 1.15) * Math.sqrt(Math.max(0, 1 - (d / p.r) ** 2)) + 0.9;
        const w = path[35]; if (!up && Math.hypot(p.x + Math.cos(a) * d - w.x, p.z + Math.sin(a) * d - w.z) < 3.6) continue;      // not in the pool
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

/**
 * Painted hands on the chamber wall. Each is laid against the rock by casting a ray from `from`
 * (a point in the open) and matching the face it meets: some printed in red, some left bare inside a
 * blown red halo.
 */
export function buildHands(tunnel, from, aim, rng, n = 60) {
    const m = makeMesh(), V = tunnel.verts;
    const cast = (d) => { let best = 1e9, nrm = null; for (const [a, b, c] of tunnel.tris) { const A = V[a], B = V[b], C = V[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], dn = d[0] * N[0] + d[1] * N[1] + d[2] * N[2]; if (Math.abs(dn) < 1e-9) continue; const t = ((A[0] - from[0]) * N[0] + (A[1] - from[1]) * N[1] + (A[2] - from[2]) * N[2]) / dn; if (t < 0.3 || t >= best) continue; const P = [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t], s = (p, q) => (q[1] - p[1]) * N[2] * (P[0] - p[0]) + (q[2] - p[2]) * N[0] * (P[1] - p[1]) + (q[0] - p[0]) * N[1] * (P[2] - p[2]) - (q[2] - p[2]) * N[1] * (P[0] - p[0]) - (q[0] - p[0]) * N[2] * (P[1] - p[1]) - (q[1] - p[1]) * N[0] * (P[2] - p[2]); if (s(A, B) <= 0 && s(B, C) <= 0 && s(C, A) <= 0) { best = t; nrm = N; } } return nrm ? { t: best, n: nrm.map((v) => v / Math.hypot(...nrm)) } : null; };
    const PALM = [[-0.05, 0], [0.05, 0], [0.058, 0.09], [-0.052, 0.095]], FING = [[-0.043, 0.09, -0.16, 0.075], [-0.015, 0.098, -0.03, 0.1], [0.015, 0.098, 0.05, 0.095], [0.044, 0.088, 0.2, 0.07], [-0.052, 0.03, -0.95, 0.075]];
    let hit = null; const done = [];
    for (let i = 0; i < n; i++) {
        const a = aim + (rng() + rng() - 1) * 0.42, h = i < 5 ? -1 - rng() * 0.25 : i === 5 ? -0.05 : -0.75 + rng() * 1.25, d = [Math.sin(a), 0, Math.cos(a)], D = [d[0], h * 0.24, d[2]], L = Math.hypot(...D), q = cast(D.map((v) => v / L)); if (!q || q.t > 9) continue;
        const N = q.n, P = [0, 1, 2].map((k) => from[k] + D[k] / L * q.t + N[k] * 0.02); if (i === 5 || !hit) hit = { P, N };
        const ul = Math.hypot(N[2], N[0]) || 1, u = [N[2] / ul, 0, -N[0] / ul], w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]], roll = (rng() - 0.5) * 0.7, s = (i < 5 ? 0.9 : 1.55) * (0.9 + rng() * 0.25), flip = rng() < 0.5 ? -1 : 1, c0 = Math.cos(roll), s0 = Math.sin(roll);
        const at = (x, y, lift) => { const X = (x * flip * c0 - y * s0) * s, Y = (x * flip * s0 + y * c0) * s; return addVert(m, P[0] + u[0] * X + w[0] * Y + N[0] * lift, P[1] + u[1] * X + w[1] * Y + N[1] * lift, P[2] + u[2] * X + w[2] * Y + N[2] * lift); };
        const face = (pts, c, lift) => { const k = pts.map(([x, y]) => at(x, y, lift)); if (flip < 0) k.reverse(); for (let j = 1; j < k.length - 1; j++) m.tris.push([k[0], k[j], k[j + 1], c, MAT.CAVE]); };
        if (done.some((o) => Math.hypot(o[0] - P[0], o[1] - P[1], o[2] - P[2]) < 0.27)) continue; done.push(P);
        const age = 0.8 + rng() * 0.35, red = [142 * age, 66 * age, 50 * age], stencil = rng() < 0.4, ink = stencil ? [116, 109, 109] : red;
        if (stencil) for (const [q, c] of [[1.12, red.map((v, k) => v * 0.45 + [112, 106, 110][k] * 0.55)], [0.86, red]]) face(Array.from({ length: 15 }, (_, k) => { const t = k / 15 * 6.2832, r = (0.14 + rng() * 0.045) * q; return [Math.cos(t) * r * 0.85, 0.075 + Math.sin(t) * r]; }), c, q > 1 ? 0 : 0.005);
        face(PALM, ink, 0.012); for (const [x, y, lean, l] of FING) { const dx = Math.sin(lean), dy = Math.cos(lean), e = 0.0125; face([[x - dy * e, y + dx * e], [x + dy * e, y - dx * e], [x + dx * l + dy * e * 0.8, y + dy * l - dx * e * 0.8], [x + dx * (l + 0.012), y + dy * (l + 0.012)], [x + dx * l - dy * e * 0.8, y + dy * l + dx * e * 0.8]], ink, 0.012); }
    }
    return { mesh: m, hit };
}
