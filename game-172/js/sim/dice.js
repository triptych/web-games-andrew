// Dice shapes: the five Platonic solids, built in code. Pure: the sim uses them for physics and the
// view builds its meshes from the very same vertices and faces, so what you see is what was rolled.
//
// Each shape: { sides, R (circumradius), I (moment of inertia, isotropic for a Platonic solid),
//   verts: [[x,y,z]], faces: [{ v: [i...] (CCW from outside), n: [x,y,z] (unit, outward), d (plane offset), value }],
//   mode: 'face' (the top face is read) or 'vertex' (a d4: the top corner is read), vertValues (d4) }

const PHI = (1 + Math.sqrt(5)) / 2;
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Every face normal of a convex solid, found by brute force over vertex triples (cheap: done once at load). */
function hullNormals(verts) {
    const out = [];
    for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) for (let k = j + 1; k < verts.length; k++) {
        let n = cross(sub(verts[j], verts[i]), sub(verts[k], verts[i]));
        if (Math.hypot(n[0], n[1], n[2]) < 1e-9) continue;
        n = norm(n);
        const d = dot(n, verts[i]);
        const side = verts.map((v) => dot(n, v) - d);
        if (side.every((s) => s <= 1e-6)) { /* outward already */ } else if (side.every((s) => s >= -1e-6)) n = n.map((c) => -c);
        else continue;
        if (!out.some((m) => dot(m, n) > 0.9999)) out.push(n);
    }
    return out;
}

/** A solid from its vertices (its face normals are found from the hull). */
function build(rawVerts, normals, R, sides) {
    normals = normals || hullNormals(rawVerts);
    const r0 = Math.max(...rawVerts.map((v) => Math.hypot(v[0], v[1], v[2])));
    const verts = rawVerts.map((v) => v.map((c) => (c * R) / r0));
    const faces = normals.map((n0) => {
        const n = norm(n0);
        const ds = verts.map((v) => dot(v, n));
        const max = Math.max(...ds);
        const idx = ds.map((d, i) => (Math.abs(d - max) < 1e-6 * R + 1e-9 ? i : -1)).filter((i) => i >= 0);
        const c = idx.reduce((a, i) => [a[0] + verts[i][0] / idx.length, a[1] + verts[i][1] / idx.length, a[2] + verts[i][2] / idx.length], [0, 0, 0]);
        const u = norm(sub(verts[idx[0]], c));
        const w = cross(n, u);
        idx.sort((a, b) => {
            const pa = sub(verts[a], c), pb = sub(verts[b], c);
            return Math.atan2(dot(pa, w), dot(pa, u)) - Math.atan2(dot(pb, w), dot(pb, u));
        });
        return { v: idx, n, d: max, value: 0 };
    });
    // Opposite faces add up to sides + 1, as on real dice (not for the d4, which has no opposite faces).
    if (sides !== 4) {
        let k = 1;
        for (let i = 0; i < faces.length; i++) {
            if (faces[i].value) continue;
            const j = faces.findIndex((f, jj) => jj !== i && !f.value && dot(f.n, faces[i].n) < -0.999);
            faces[i].value = k;
            faces[j].value = sides + 1 - k;
            k++;
        }
    }
    // ri: the inradius, the biggest ball that fits inside; two dice whose balls overlap certainly overlap
    return { sides, R, ri: Math.min(...faces.map((f) => f.d)), I: 0.22 * R * R, verts, faces, mode: 'face' };
}

function d4() {
    const v = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    const s = build(v, v.map((p) => p.map((c) => -c)), 1.05, 4);
    s.mode = 'vertex';
    s.vertValues = [1, 2, 3, 4];
    // a face of a d4 shows the values of its three corners; its "value" is unused
    for (const f of s.faces) f.value = 0;
    return s;
}

function d6() {
    const v = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
    const n = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    return build(v, n, 0.87, 6);
}

function icoVerts() {
    const v = [];
    for (const a of [-1, 1]) for (const b of [-PHI, PHI]) v.push([0, a, b], [a, b, 0], [b, 0, a]);
    return v;
}
function dodecaVerts() {
    const v = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
    const ip = 1 / PHI;
    for (const a of [-ip, ip]) for (const b of [-PHI, PHI]) v.push([0, a, b], [a, b, 0], [b, 0, a]);
    return v;
}

function d8() {
    const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const n = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) n.push([x, y, z]);
    return build(v, n, 0.98, 8);
}
const d12 = () => build(dodecaVerts(), null, 0.95, 12);
const d20 = () => build(icoVerts(), null, 0.98, 20);

export const SHAPES = { d4: d4(), d6: d6(), d8: d8(), d12: d12(), d20: d20() };
export const DIE_ORDER = ['d4', 'd6', 'd8', 'd12', 'd20'];
