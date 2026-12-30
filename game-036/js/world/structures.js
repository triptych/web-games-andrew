/**
 * structures.js — buildings and other one-off places. Each builder returns
 *   { mesh, lamps, walls, solids, floor }
 * in local space (origin at ground level, door toward +Z):
 *   lamps   [x, y, z, r, g, b, falloff] point lights for the inside
 *   walls   [x0, z0, x1, z1] collision segments
 *   floor   { w, d, y } the level floor you stand on inside
 */
import { makeMesh, addVert, mergeMesh, buildBox, buildCylinder, buildCone, buildBlob } from '../engine/mesh.js';
import { MAT } from '../engine/raster.js';

const STONE = [186, 178, 156], STONE_DARK = [142, 136, 122], WOOD = [140, 106, 72], WOOD_DARK = [100, 74, 52];
const mats = (m, mt) => { for (const t of m.tris) t[4] = mt; return m; };
const box = (m, w, h, d, c, x, y, z, mt = MAT.FLAT, rot = 0) => mergeMesh(m, mats(buildBox(w, h, d, c), mt), x, y, z, rot);
const cyl = (m, r0, r1, h, seg, c, x, y, z, mt = MAT.FLAT, top = true) => mergeMesh(m, mats(buildCylinder(r0, h, seg, c, top, false, r1), mt), x, y + h / 2, z);

/** A line of carving, as seen from a step away: n small marks along `w` metres, facing +Z before turning. */
export function letters(m, x, y, z, rot, n, w, c, size = 0.05) { for (let i = 0; i < n; i++) { if ((i * 7 + n) % 5 === 3) continue; const u = (i - (n - 1) / 2) * w / n, h = size * (0.7 + ((i * 13) % 5) * 0.12); box(m, w / n * 0.5, h, 0.012, c, x + Math.cos(rot) * u, y, z - Math.sin(rot) * u, 0, rot); } }

/** A quad given its corners in order, facing the side they run counter-clockwise from. */
function quad(m, a, b, c, d, color, mt) { const k = [a, b, c, d].map((v) => addVert(m, ...v)); m.tris.push([k[0], k[1], k[2], color, mt], [k[0], k[2], k[3], color, mt]); }

/**
 * A wall along local x from x0 to x1, with real holes for doors and windows. Its -Z face is the
 * room side and is lit by lamps; everything else is outdoors.
 * holes: [x0, x1, y0, y1]
 */
function wall(x0, x1, h, holes, out, inn, T = 0.34) {
    const m = makeMesh();
    const xs = [...new Set([x0, x1, ...holes.flatMap((q) => [q[0], q[1]])])].sort((a, b) => a - b), ys = [...new Set([0, h, ...holes.flatMap((q) => [q[2], q[3]])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
        const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
        if (holes.some((q) => cx > q[0] && cx < q[1] && cy > q[2] && cy < q[3])) continue;
        const b = buildBox(xs[i + 1] - xs[i], ys[j + 1] - ys[j], T, out);
        b.tris.forEach((t, n) => { t[4] = MAT.FLAT; if (n < 2) { t[3] = inn; t[4] = MAT.INDOOR; } });   // faces 0,1 are -Z
        mergeMesh(m, b, cx, cy, 0);
    }
    for (const [a, b, c, d] of holes) {
        const door = c < 0.05;                                   // frames, sills and glazing bars
        const f = 0.1, F = WOOD_DARK, D = T + 0.08;
        box(m, f, d - c, D, F, a + f / 2, (c + d) / 2, 0); box(m, f, d - c, D, F, b - f / 2, (c + d) / 2, 0); box(m, b - a, f, D, F, (a + b) / 2, d - f / 2, 0);
        if (!door) { box(m, b - a + 0.2, f, D + 0.12, STONE, (a + b) / 2, c, 0); box(m, 0.045, d - c, 0.05, F, (a + b) / 2, (c + d) / 2, 0); box(m, b - a, 0.045, 0.05, F, (a + b) / 2, c + (d - c) * 0.6, 0); }
    }
    return m;
}

/** The shell shared by the library and the museum: four walls with openings, floor, open rafters, gable roof. */
function hall({ w, d, h, rise, doorW, doorH, out, inn, roof, floor, sideWin, frontWin }) {
    const m = makeMesh(), hw = w / 2, hd = d / 2, T = 0.34;
    const front = [[-doorW / 2, doorW / 2, 0, doorH], ...frontWin];
    mergeMesh(m, wall(-hw, hw, h, front, out, inn), 0, 0, hd - T / 2);
    mergeMesh(m, wall(-hw, hw, h, [], out, inn), 0, 0, -hd + T / 2, Math.PI);
    mergeMesh(m, wall(-hd, hd, h, sideWin, out, inn), hw - T / 2, 0, 0, Math.PI / 2);
    mergeMesh(m, wall(-hd, hd, h, sideWin, out, inn), -hw + T / 2, 0, 0, -Math.PI / 2);
    // Floorboards, a stone plinth, a step.
    for (let x = -hw + 0.3, i = 0; x < hw - 0.35; x += 0.5, i++) { const k = 0.9 + ((i * 7) % 5) * 0.045; quad(m, [x, 0.02, hd - 0.05], [x + 0.5, 0.02, hd - 0.05], [x + 0.5, 0.02, -hd + 0.2], [x, 0.02, -hd + 0.2], floor.map((v) => v * k), MAT.INDOOR); }
    box(m, w + 0.5, 0.7, d + 0.5, STONE_DARK, 0, -0.36, 0, MAT.ROCK); box(m, doorW + 1.2, 0.5, 1, STONE, 0, -0.29, hd + 0.5, MAT.ROCK);
    // Roof: two slopes, tiled above, boarded below.
    const e = 0.55, y0 = h - 0.12, y1 = h + rise, X = hw + e, Z = hd + e, rows = 7;
    for (const s of [1, -1]) {
        for (let r = 0; r < rows; r++) {
            const t0 = r / rows, t1 = (r + 1) / rows, xa = X * (1 - t0) * s, xb = X * (1 - t1) * s, ya = y0 - e * rise / hw + (y1 - y0 + e * rise / hw) * t0 + 0.2, yb = y0 - e * rise / hw + (y1 - y0 + e * rise / hw) * t1 + 0.13;
            const c = roof.map((v) => v * (0.92 + ((r * 5 + (s > 0 ? 2 : 0)) % 4) * 0.05));
            const q = [[xa, ya, Z], [xa, ya, -Z], [xb, yb, -Z], [xb, yb, Z]];
            if (s < 0) q.reverse(); quad(m, ...q, c, MAT.ROCK);
            // The step up to the next course, closed so no light shows between tiles.
            if (r < rows - 1) { const f = [[xb, yb - 0.02, Z], [xb, yb - 0.02, -Z], [xb, yb + 0.075, -Z], [xb, yb + 0.075, Z]]; if (s < 0) f.reverse(); quad(m, ...f, c.map((v) => v * 0.7), MAT.ROCK); }
        }
        const u = [[X * s, y0 - e * rise / hw, Z], [X * s, y0 - e * rise / hw, -Z], [0, y1, -Z], [0, y1, Z]]; if (s > 0) u.reverse();
        quad(m, ...u, [128, 98, 70], MAT.INDOOR);
        const f = [[X * s, y0 - e * rise / hw, Z], [X * s, y0 - e * rise / hw + 0.2, Z], [0, y1 + 0.2, Z], [0, y1, Z]], f2 = f.map(([a, b, c]) => [a, b, -c]);
        quad(m, ...(s > 0 ? f : [...f].reverse()), WOOD_DARK, MAT.FLAT); quad(m, ...(s > 0 ? [...f2].reverse() : f2), WOOD_DARK, MAT.FLAT);
    }
    box(m, 0.35, 0.2, Z * 2 + 0.1, WOOD_DARK, 0, y1 + 0.2, 0);
    for (const s of [1, -1]) {   // gable ends: outside and inside
        const a = [-hw, h, hd * s], b = [hw, h, hd * s], c = [0, y1, hd * s], k = [a, b, c].map((v) => addVert(m, ...v)), n = [a, b, c].map((v) => addVert(m, v[0], v[1], v[2] - 0.3 * s));
        m.tris.push(s > 0 ? [...k, out, 0] : [k[1], k[0], k[2], out, 0], s > 0 ? [n[1], n[0], n[2], inn, MAT.INDOOR] : [...n, inn, MAT.INDOOR]);
    }
    for (let z = -hd + 1.6; z < hd - 1; z += 2.4) { box(m, w - 0.5, 0.18, 0.16, WOOD_DARK, 0, h - 0.05, z, MAT.INDOOR); box(m, 0.14, rise - 0.3, 0.14, WOOD_DARK, 0, h + rise / 2 - 0.15, z, MAT.INDOOR); }
    const walls = [[-hw, -hd, hw, -hd], [-hw, -hd, -hw, hd], [hw, -hd, hw, hd], [-hw, hd, -doorW / 2, hd], [doorW / 2, hd, hw, hd]];
    return { mesh: m, walls, floor: { w, d, y: 0.02, h }, lamps: [], solids: [] };
}

const lantern = (m, x, y, z, chain = 1) => { box(m, 0.02, chain, 0.02, [60, 52, 48], x, y + chain / 2 + 0.2, z, MAT.INDOOR); box(m, 0.22, 0.3, 0.22, [255, 214, 140], x, y, z, MAT.GLOW); mergeMesh(m, mats(buildCone(0.24, 0.16, 4, [64, 54, 48]), MAT.INDOOR), x, y + 0.23, z); box(m, 0.28, 0.04, 0.28, [64, 54, 48], x, y - 0.17, z, MAT.INDOOR); };

export const SHELF_X = [-4, -2, 0, 2, 4];
export function buildLibrary(v = 0) {
    const b = hall({ w: 12, d: 9, h: 3.7, rise: 2.5, doorW: 2.2, doorH: 2.6, out: [214, 200, 168], inn: [226, 210, 176], roof: [150, 82, 62], floor: [164, 122, 80],
        sideWin: [[-2.9, -1.3, 0.95, 2.6], [1.1, 2.7, 0.95, 2.6]], frontWin: [[-4.7, -2.9, 0.95, 2.6], [2.9, 4.7, 0.95, 2.6]] });
    const m = b.mesh;
    // Open bookcases along the back wall. The top shelves hold dusty old stock; the rest wait for you.
    for (const x of SHELF_X) {
        box(m, 1.84, 2.7, 0.05, WOOD_DARK, x, 1.35, -4.1, MAT.INDOOR);
        for (const s of [-0.92, 0.92]) box(m, 0.07, 2.7, 0.42, WOOD, x + s, 1.35, -3.93, MAT.INDOOR);
        for (let y = 0.12; y < 2.8; y += 0.62) box(m, 1.8, 0.05, 0.4, WOOD, x, y, -3.93, MAT.INDOOR);
        const P = [[128, 78, 60], [84, 96, 112], [146, 126, 84], [92, 108, 80], [118, 92, 116]];
        for (let i = 0; i < 14; i++) if ((i * 5 + x) % 7 !== 0) { const q = 0.3 + ((i * 37) % 10) * 0.013; box(m, 0.09, q, 0.24, P[(i * 3 + x + 5) % 5].map((v) => v * 0.86), x - 0.8 + i * 0.12, 2.0 + 0.02 + q / 2, -3.96, MAT.INDOOR); }
    }
    // Rug, reading table, two chairs, a globe. Some islands have the room the other way round.
    const v0 = m.verts.length, t0 = m.tris.length; let long = false;
    box(m, 5.4, 0.02, 3, [[138, 62, 58], [58, 86, 112], [74, 100, 72], [128, 92, 52]][v % 4], 0, 0.035, 0.6, MAT.INDOOR); box(m, 4.9, 0.022, 2.5, [196, 162, 110], 0, 0.04, 0.6, MAT.INDOOR); box(m, 4.5, 0.024, 2.1, [[150, 72, 64], [70, 100, 126], [88, 114, 82], [142, 106, 64]][v % 4], 0, 0.045, 0.6, MAT.INDOOR);
    box(m, 2.3, 0.08, 1.1, WOOD, -3.6, 0.78, 0.6, MAT.INDOOR); for (const [x, z] of [[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]]) box(m, 0.09, 0.76, 0.09, WOOD_DARK, -3.6 + x, 0.38, 0.6 + z, MAT.INDOOR);
    box(m, 0.42, 0.03, 0.3, [240, 230, 204], -3.8, 0.84, 0.6, MAT.INDOOR, 0.3); box(m, 0.1, 0.16, 0.1, [250, 240, 214], -2.9, 0.9, 0.45, MAT.INDOOR); box(m, 0.03, 0.07, 0.03, [255, 214, 120], -2.9, 1.02, 0.45, MAT.GLOW);
    const chair = (x, z, r) => { const c = makeMesh(); box(c, 0.8, 0.4, 0.8, [104, 122, 96], 0, 0.3, 0, MAT.INDOOR); box(c, 0.8, 0.75, 0.2, [96, 114, 88], 0, 0.75, -0.36, MAT.INDOOR); for (const s of [-0.42, 0.42]) box(c, 0.16, 0.62, 0.8, [92, 108, 84], s, 0.34, 0, MAT.INDOOR); mergeMesh(m, c, x, 0, z, r); };
    chair(3.9, 1.6, -2.2); chair(4.1, -0.9, -0.9);
    cyl(m, 0.05, 0.05, 0.8, 6, WOOD_DARK, 2.4, 0, -2, MAT.INDOOR); mergeMesh(m, mats(buildBlob(0.32, 2, [96, 142, 150], 0, () => 0.5), MAT.INDOOR), 2.4, 1.08, -2);
    // Stock on the other shelves, thinner toward the middle ones where the ten belong.
    { const P = [[128, 78, 60], [84, 96, 112], [146, 126, 84], [92, 108, 80], [118, 92, 116], [96, 84, 72]]; for (const [k, x] of SHELF_X.entries()) for (const [y, n0, n1] of [[0.145, 0, 15], [0.765, k % 2 ? 0 : 5, k % 2 ? 9 : 15]]) for (let i = n0; i < n1; i++) { const r = (i * 53 + k * 29 + y * 100) % 17; if (r < 2) continue; const h = 0.34 + (r % 7) * 0.022; box(m, 0.095, h, 0.25, P[(i * 5 + k * 2 + (r | 0)) % 6].map((v) => v * (0.8 + (r % 5) * 0.05)), x - 0.82 + i * 0.115, y + h / 2, -3.95, MAT.INDOOR); } }
    // A ladder on the shelves, piles of returns nobody has sorted, an open book, a plant, a picture.
    for (const q of [-0.22, 0.22]) { const b = buildBox(0.05, 2.9, 0.06, WOOD_DARK); for (const v of b.verts) v[2] += -v[1] * 0.2; mergeMesh(m, mats(b, MAT.INDOOR), 1.05 + q, 1.42, -3.32); } for (let i = 0; i < 7; i++) box(m, 0.42, 0.04, 0.07, WOOD, 1.05, 0.3 + i * 0.38, -3.32 - (0.3 + i * 0.38 - 1.42) * 0.2, MAT.INDOOR);
    { const pile = (x, z, n, y0 = 0.05) => { for (let i = 0; i < n; i++) box(m, 0.36 - (i % 3) * 0.04, 0.075, 0.27, [[150, 84, 64], [92, 108, 128], [164, 140, 92], [104, 120, 88]][(i + n) % 4], x, y0 + i * 0.078, z, MAT.INDOOR, (i * 1.7) % 0.7 - 0.3); }; pile(-5.2, -2.6, 9); pile(-4.75, -2.9, 5); pile(5.3, -2.7, 7); pile(-4.4, 0.9, 4, 0.86); pile(-2.75, 0.85, 2, 0.86); }
    for (const q of [-1, 1]) { const b = buildBox(0.26, 0.025, 0.36, [244, 236, 212]); for (const v of b.verts) v[1] += Math.abs(v[0] + q * 0.13) * 0.12; mergeMesh(m, mats(b, MAT.INDOOR), -3.7 + q * 0.13, 0.86, 0.62); for (let i = 0; i < 6; i++) box(m, 0.17, 0.004, 0.012, [92, 78, 70], -3.7 + q * 0.13, 0.893, 0.5 + i * 0.045, MAT.INDOOR); }
    cyl(m, 0.17, 0.22, 0.34, 8, [168, 100, 74], -5.3, 0.03, 3.6, MAT.INDOOR); for (let i = 0; i < 11; i++) { const a = i * 2.4, k = m.verts.length, h = 0.75 + (i % 4) * 0.2, r = 0.22 + (i % 3) * 0.12; m.verts.push([-5.3 + Math.cos(a) * 0.05, 0.36, 3.6 + Math.sin(a) * 0.05], [-5.3 + Math.cos(a + 0.35) * r * 0.7, h * 0.8, 3.6 + Math.sin(a + 0.35) * r * 0.7], [-5.3 + Math.cos(a) * r * 1.4, h, 3.6 + Math.sin(a) * r * 1.4], [-5.3 + Math.cos(a - 0.35) * r * 0.7, h * 0.8, 3.6 + Math.sin(a - 0.35) * r * 0.7]); const g = [86 + i * 3, 132, 74]; m.tris.push([k, k + 1, k + 2, g, MAT.INDOOR], [k, k + 2, k + 3, g, MAT.INDOOR], [k, k + 2, k + 1, g, MAT.INDOOR], [k, k + 3, k + 2, g, MAT.INDOOR]); }
    for (const [x, c, d] of [[-5.62, [120, 160, 176], [196, 178, 130]], [5.62, [224, 172, 120], [92, 116, 84]]]) { const q = x < 0 ? 1 : -1; box(m, 0.05, 0.85, 1.15, WOOD_DARK, x, 1.9, 0, MAT.INDOOR); box(m, 0.03, 0.42, 1, c, x + q * 0.025, 2.07, 0, MAT.INDOOR); box(m, 0.03, 0.26, 1, d, x + q * 0.025, 1.72, 0, MAT.INDOOR); }
    // The cat, curled up in the good chair.
    { const C = [[206, 142, 84], [92, 88, 92], [226, 216, 200], [134, 116, 100]][(v >> 2) % 4], b = buildBlob(0.23, 1, C, 0.02, () => 0.5); for (const v of b.verts) { v[1] *= 0.55; v[0] *= 1.15; } mergeMesh(m, mats(b, MAT.INDOOR), 3.9, 0.61, 1.6); const h = buildBlob(0.105, 1, C, 0, () => 0.5); mergeMesh(m, mats(h, MAT.INDOOR), 3.72, 0.66, 1.72); for (const q of [-0.05, 0.05]) mergeMesh(m, mats(buildCone(0.035, 0.08, 4, C.map((q) => q * 0.9)), MAT.INDOOR), 3.72 + q, 0.77, 1.72 - q * 0.6); for (let i = 0; i < 7; i++) { const a = 0.3 + i * 0.3; mergeMesh(m, mats(buildBlob(0.05, 0, i % 2 ? C : C.map((q) => Math.min(245, q * 1.14)), 0, () => 0.5), MAT.INDOOR), 3.9 + Math.cos(a) * 0.27, 0.56, 1.6 + Math.sin(a) * 0.24); } cyl(m, 0.1, 0.13, 0.04, 10, [226, 222, 212], 3.2, 0.05, 2.1, MAT.INDOOR); cyl(m, 0.095, 0.095, 0.012, 10, [250, 248, 240], 3.2, 0.08, 2.1, MAT.INDOOR); }
    if ((v >> 6) % 2) {
        // Some islands kept a long table down the middle for people who read together.
        box(m, 3.3, 0.08, 0.95, WOOD, 0, 0.78, -1.25, MAT.INDOOR); for (const x of [-1.5, 1.5]) for (const z of [-1.6, -0.9]) box(m, 0.09, 0.76, 0.09, WOOD_DARK, x, 0.38, z, MAT.INDOOR);
        for (const x of [-0.95, 0.95]) { cyl(m, 0.09, 0.03, 0.05, 10, [196, 158, 86], x, 0.82, -1.25, MAT.INDOOR); box(m, 0.02, 0.3, 0.02, [196, 158, 86], x, 1, -1.25, MAT.INDOOR); mergeMesh(m, mats(buildCylinder(0.19, 0.13, 12, [74, 138, 96], true, false, 0.08), MAT.INDOOR), x, 1.19, -1.25); mergeMesh(m, mats(buildBlob(0.05, 1, [255, 226, 150], 0, () => 0.5), MAT.GLOW), x, 1.1, -1.25); }
        [[-1.3, -0.55], [0, -0.52], [1.25, -0.56], [-0.7, -1.98], [0.65, -1.96]].forEach(([x, z]) => { cyl(m, 0.19, 0.19, 0.05, 11, WOOD, x, 0.44, z, MAT.INDOOR); for (const [p, q] of [[-0.1, -0.1], [0.1, -0.1], [0, 0.12]]) box(m, 0.04, 0.44, 0.04, WOOD_DARK, x + p, 0.22, z + q, MAT.INDOOR); });
        [[-1.35, -1.1, 3], [0.3, -1.45, 5], [1.4, -1.3, 2]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) box(m, 0.34, 0.07, 0.26, [[150, 84, 64], [92, 108, 128], [164, 140, 92], [104, 120, 88]][(i + n) % 4], x, 0.86 + i * 0.072, z, MAT.INDOOR, (i * 1.3) % 0.6 - 0.3); });
        long = true;
    }
    b.mirror = (v >> 4) % 2 === 1; if (b.mirror) { for (let i = v0; i < m.verts.length; i++) m.verts[i][0] *= -1; for (let i = t0; i < m.tris.length; i++) { const t = m.tris[i]; [t[1], t[2]] = [t[2], t[1]]; } }
    lantern(m, -2.6, 2.7, -0.6, 0.9); lantern(m, 2.6, 2.7, -0.6, 0.9);
    b.lamps = [[-2.6, 2.6, -0.6, 1.0, 0.72, 0.42, 0.1], [2.6, 2.6, -0.6, 1.0, 0.72, 0.42, 0.1]];
    b.solids = [[0, -3.95, 5.1, 0.35], [-3.6, 0.6, 1.2, 0.6], [3.9, 1.6, 0.5, 0.5], [4.1, -0.9, 0.5, 0.5], ...(long ? [[0, -1.25, 1.65, 0.5]] : [])].map(([x, z, w, d]) => [b.mirror ? -x : x, z, w, d]);
    return b;
}

/** Eight places for eight artifacts, in the order they are filled. */
export const PEDESTALS = [[-4.9, -3.4], [-1.8, -3.7], [1.8, -3.7], [4.9, -3.4], [-4.9, 0.2], [4.9, 0.2], [-1.7, -0.4], [1.7, -0.4]];
export function buildMuseum(v = 0) {
    const b = hall({ w: 14, d: 11, h: 4.2, rise: 2.1, doorW: 2.6, doorH: 3, out: [232, 226, 210], inn: [226, 220, 206], roof: [122, 132, 138], floor: [186, 174, 152],
        sideWin: [[-3.8, -2.2, 1.5, 3.3], [-0.8, 0.8, 1.5, 3.3], [2.2, 3.8, 1.5, 3.3]], frontWin: [[-5.4, -3.6, 1.3, 3.1], [3.6, 5.4, 1.3, 3.1]] });
    const m = b.mesh;
    // Portico.
    box(m, 13.4, 0.36, 2.6, STONE, 0, -0.2, 6.6, MAT.ROCK); box(m, 14.2, 0.36, 3.6, STONE_DARK, 0, -0.42, 6.8, MAT.ROCK);
    for (const x of [-5.8, -3, 3, 5.8]) { box(m, 0.95, 0.2, 0.95, STONE, x, 0.06, 7.2, MAT.ROCK); cyl(m, 0.36, 0.3, 3.5, 12, [238, 232, 216], x, 0.12, 7.2, MAT.ROCK, false); box(m, 0.9, 0.2, 0.9, STONE, x, 3.7, 7.2, MAT.ROCK); b.solids.push([x, 7.2, 0.45, 0.45]); }
    box(m, 13.2, 0.4, 2.4, [226, 220, 204], 0, 4, 6.5, MAT.ROCK);
    for (const [x, z] of PEDESTALS) { box(m, 0.9, 0.12, 0.9, STONE_DARK, x, 0.08, z, MAT.INDOOR); box(m, 0.66, 0.92, 0.66, [234, 230, 218], x, 0.58, z, MAT.INDOOR); box(m, 0.84, 0.08, 0.84, STONE, x, 1.06, z, MAT.INDOOR); box(m, 0.3, 0.09, 0.02, [196, 164, 96], x, 0.8, z + 0.34, MAT.INDOOR); b.solids.push([x, z, 0.5, 0.5]); }
    box(m, 2.4, 0.02, 8.6, [[92, 74, 104], [104, 62, 60], [58, 88, 92]][v % 3], 0, 0.035, 1, MAT.INDOOR); box(m, 2, 0.024, 8.2, [[122, 98, 132], [136, 84, 78], [80, 116, 118]][v % 3], 0, 0.04, 1, MAT.INDOOR);
    // What hangs in the middle: a whale, a flying machine, or the sky in brass.
    b.piece = ['whale', 'glider', 'orrery'][(v >> 3) % 3];
    if (b.piece === 'whale') {
    const w = buildBlob(0.8, 2, [104, 124, 140], 0, () => 0.5); for (const v of w.verts) { const z = v[2], k = 1 - Math.max(0, -z) * 0.75; v[2] = z * 3.1; v[0] *= k; v[1] *= 0.8 * k; } for (const t of w.tris) if (w.verts[t[0]][1] < -0.25) t[3] = [206, 212, 214];
    const fk = w.verts.length; w.verts.push([0, 0, -2.2], [0.9, 0.12, -3], [-0.9, 0.12, -3], [0.5, -0.2, 0.7], [1.3, -0.5, 0.1], [0.5, -0.25, 0.1], [-0.5, -0.2, 0.7], [-1.3, -0.5, 0.1], [-0.5, -0.25, 0.1]);
    w.tris.push([fk, fk + 1, fk + 2, [92, 112, 128]], [fk, fk + 2, fk + 1, [92, 112, 128]], [fk + 3, fk + 4, fk + 5, [92, 112, 128]], [fk + 5, fk + 4, fk + 3, [92, 112, 128]], [fk + 6, fk + 7, fk + 8, [92, 112, 128]], [fk + 8, fk + 7, fk + 6, [92, 112, 128]]);
    mergeMesh(m, mats(w, MAT.INDOOR), 0, 3.6, -0.6); for (const z of [0.8, -2]) box(m, 0.02, 1.6, 0.02, [80, 80, 84], 0, 4.9, z, MAT.INDOOR);
    } else if (b.piece === 'glider') {
        const C = [232, 218, 184], K = [150, 112, 74];
        for (const s of [1, -1]) { let L = null; for (let i = 0; i <= 6; i++) { const t = i / 6, x = (0.12 + t * 3) * s, y = 3.75 + Math.sin(t * 1.9) * 0.4, c = 1.15 * (1 - t * 0.62), z = 0.1 - t * 0.5, n = [addVert(m, x, y, z + c * 0.45), addVert(m, x, y + 0.03, z - c * 0.55)]; if (L) for (const f of [[L[0], n[0], n[1]], [L[0], n[1], L[1]]]) m.tris.push([...f, C, MAT.INDOOR], [f[0], f[2], f[1], C.map((v) => v * 0.86), MAT.INDOOR]); box(m, 0.025, 0.03, c, K, x, y - 0.02, z - c * 0.05, MAT.INDOOR); L = n; } }
        box(m, 0.07, 0.07, 3.1, K, 0, 3.72, -0.6, MAT.INDOOR); for (const q of [-0.22, 0.22]) box(m, 0.03, 0.03, 0.9, K, q, 3.25, 0.1, MAT.INDOOR); for (const z of [-0.3, 0.5]) for (const q of [-0.22, 0.22]) box(m, 0.025, 0.46, 0.025, K, q, 3.48, z, MAT.INDOOR); box(m, 1.1, 0.02, 0.5, C, 0, 3.78, -1.95, MAT.INDOOR); box(m, 0.02, 0.5, 0.42, C, 0, 4, -2, MAT.INDOOR);
        for (const [x, z] of [[-1.1, 0], [1.1, 0], [0, -1.7]]) box(m, 0.015, 1.5, 0.015, [80, 80, 84], x, 4.75, z, MAT.INDOOR);
    } else {
        const B = [204, 166, 92], ringAt = (r, y, tilt) => { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, c = Math.cos(a) * r, d = Math.sin(a) * r, p = buildBox(0.03, 0.03, r * 0.232, B); for (const v of p.verts) { const x = v[0] * Math.cos(-a) + v[2] * Math.sin(-a) + c, z = -v[0] * Math.sin(-a) + v[2] * Math.cos(-a) + d; v[0] = x; v[2] = z; v[1] += y + x * tilt; } mergeMesh(m, mats(p, MAT.INDOOR), 0, 0, -0.6); } };
        mergeMesh(m, mats(buildBlob(0.34, 2, [255, 214, 120], 0, () => 0.5), MAT.GLOW), 0, 3.35, -0.6); box(m, 0.03, 1.9, 0.03, B, 0, 4.45, -0.6, MAT.INDOOR);
        [[0.7, 0.07, [176, 160, 148]], [1.05, 0.11, [226, 178, 118]], [1.45, 0.13, [96, 146, 176]], [1.9, 0.09, [196, 96, 70]], [2.5, 0.27, [214, 184, 146]]].forEach(([r, q, c], i) => { const t = (i - 2) * 0.035, a = i * 2.3 + v % 6; ringAt(r, 3.35, t); mergeMesh(m, mats(buildBlob(q, 2, c, 0, () => 0.5), MAT.INDOOR), Math.cos(a) * r, 3.35 + Math.cos(a) * r * t, Math.sin(a) * r - 0.6); });
    }
    // Glass-topped cases of shells and stones, a desk with the visitors' book, a chart of the island, a bench.
    for (const q of [-1, 1]) { const x = q * 5.5; for (const z of [-1.55, -2.35]) for (const o of [-0.38, 0.38]) box(m, 0.07, 0.8, 0.07, WOOD_DARK, x + o, 0.42, z, MAT.INDOOR); box(m, 0.95, 0.14, 1.05, WOOD, x, 0.84, -1.95, MAT.INDOOR); box(m, 0.84, 0.02, 0.94, [92, 104, 120], x, 0.915, -1.95, MAT.INDOOR); for (let i = 0; i < 12; i++) { const b = buildBlob(0.045 + (i % 4) * 0.014, i % 3 ? 0 : 1, [[240, 214, 196], [186, 206, 200], [214, 178, 128], [168, 160, 176]][i % 4], 0.12, () => ((i * 37) % 10) / 10); for (const v of b.verts) v[1] *= 0.6; mergeMesh(m, mats(b, MAT.INDOOR), x - 0.3 + (i % 4) * 0.2, 0.95, -2.25 + ((i / 4) | 0) * 0.3); } b.solids.push([x, -1.95, 0.5, 0.55]); }
    box(m, 0.75, 0.07, 1.4, WOOD, -5.9, 0.8, 3.6, MAT.INDOOR); for (const z of [3, 4.2]) box(m, 0.66, 0.78, 0.07, WOOD_DARK, -5.9, 0.4, z, MAT.INDOOR); box(m, 0.3, 0.03, 0.42, [246, 238, 214], -5.85, 0.85, 3.6, MAT.INDOOR, 0.15); box(m, 0.03, 0.02, 0.2, [70, 60, 90], -5.65, 0.875, 3.95, MAT.INDOOR, 0.5); b.solids.push([-5.9, 3.6, 0.42, 0.75]);
    box(m, 2.1, 0.08, 0.5, WOOD, 4.6, 0.46, 3.9, MAT.INDOOR); for (const x of [3.8, 5.4]) box(m, 0.09, 0.44, 0.42, WOOD_DARK, x, 0.23, 3.9, MAT.INDOOR); b.solids.push([4.6, 3.9, 1.05, 0.3]);
    if ((v >> 7) % 2) {
        // Three tall pictures of the same bay at morning, noon and night, cabinets of bottles, and two small trees in tubs.
        [[-1.75, [232, 190, 160], [150, 172, 180], [206, 180, 140]], [0, [140, 186, 214], [62, 120, 146], [220, 204, 156]], [1.75, [44, 52, 92], [30, 44, 76], [84, 82, 96]]].forEach(([x, a, c, d]) => { box(m, 1.5, 2, 0.05, [196, 158, 86], x, 2.4, -5.13, MAT.INDOOR); box(m, 1.36, 1, 0.03, a, x, 2.83, -5.1, MAT.INDOOR); box(m, 1.36, 0.5, 0.03, c, x, 2.1, -5.1, MAT.INDOOR); box(m, 1.36, 0.4, 0.03, d, x, 1.67, -5.1, MAT.INDOOR); mergeMesh(m, mats(buildBlob(0.09, 1, [255, 240, 200], 0, () => 0.5), MAT.GLOW), x + (x ? x * 0.18 : 0.2), x ? 2.75 : 3.1, -5.07); });
        for (const q of [-1, 1]) { const x = q * 6.35; box(m, 0.5, 2.1, 1.5, WOOD_DARK, x + q * 0.06, 1.05, 1.95, MAT.INDOOR); for (let r = 0; r < 4; r++) { box(m, 0.42, 0.04, 1.4, WOOD, x - q * 0.06, 0.3 + r * 0.46, 1.95, MAT.INDOOR); for (let i = 0; i < 6; i++) { const h = 0.16 + ((i * 7 + r * 3) % 5) * 0.03; cyl(m, 0.05, 0.035, h, 7, [[120, 168, 150], [176, 126, 84], [126, 150, 186], [196, 190, 160]][(i + r) % 4], x - q * 0.2, 0.32 + r * 0.46, 1.4 + i * 0.22, MAT.INDOOR); } } b.solids.push([x, 1.95, 0.32, 0.78]); cyl(m, 0.24, 0.3, 0.42, 10, [92, 118, 128], q * 3.1, 0.02, 4.7, MAT.INDOOR); box(m, 0.05, 0.9, 0.05, WOOD_DARK, q * 3.1, 0.85, 4.7, MAT.INDOOR); mergeMesh(m, mats(buildBlob(0.42, 2, [92, 134, 74], 0.12, () => 0.5), MAT.INDOOR), q * 3.1, 1.6, 4.7); b.solids.push([q * 3.1, 4.7, 0.32, 0.32]); }
    } else {
    box(m, 2.7, 1.8, 0.05, WOOD_DARK, 0, 2.35, -5.13, MAT.INDOOR); box(m, 2.5, 1.6, 0.03, [128, 166, 178], 0, 2.35, -5.1, MAT.INDOOR); { const k = m.verts.length, n = 22; m.verts.push([0, 2.35, -5.075]); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, r = 0.6 + Math.sin(a * 3 + 1) * 0.07 + Math.sin(a * 5) * 0.05; m.verts.push([Math.cos(a) * r * 1.35, 2.35 + Math.sin(a) * r, -5.075]); } for (let i = 0; i < n; i++) m.tris.push([k, k + 1 + i, k + 1 + (i + 1) % n, i % 5 ? [206, 196, 146] : [196, 188, 138], MAT.INDOOR]); for (let i = 0; i < 9; i++) box(m, 0.05, 0.05, 0.01, [150, 72, 58], Math.cos(i * 2.2) * 0.5, 2.35 + Math.sin(i * 2.2) * 0.36, -5.065, MAT.INDOOR); }
    }
    lantern(m, -3.4, 3.2, -1.6, 1); lantern(m, 3.4, 3.2, -1.6, 1);
    b.lamps = [[-3.4, 3.1, -1.6, 0.95, 0.78, 0.55, 0.075], [3.4, 3.1, -1.6, 0.95, 0.78, 0.55, 0.075]];
    return b;
}

/** A signpost whose boards point the way each trail leaves. `turns` are bearings (0 = +Z). */
export function buildSign(turns) {
    const m = makeMesh(), W = [[172, 138, 96], [160, 126, 86], [180, 148, 106]];
    cyl(m, 0.065, 0.055, 1.95, 7, WOOD_DARK, 0, -0.2, 0); mergeMesh(m, mats(buildCone(0.09, 0.1, 7, WOOD_DARK), 0), 0, 1.8, 0);
    turns.forEach((t, i) => {
        const b = makeMesh(), y = 1.58 - i * 0.27, c = W[i % 3], q = [[-0.1, 0.12], [-0.86, 0.12], [-1.04, 0], [-0.86, -0.12], [-0.1, -0.12]];
        for (const s of [0.025, -0.025]) { const k = b.verts.length; for (const [z, h] of q) b.verts.push([s, h, -z]); for (const [p, r] of [[1, 2], [2, 3], [3, 4]]) b.tris.push(s > 0 ? [k, k + r, k + p, c, 0] : [k, k + p, k + r, c, 0]); }
        for (let e = 0; e < 5; e++) { const n = (e + 1) % 5; b.tris.push([e, n, n + 5, c.map((v) => v * 0.75), 0], [e, n + 5, e + 5, c.map((v) => v * 0.75), 0]); }
        for (const e of [1, -1]) for (let q = 0; q < 9 - i; q++) { if ((q + i) % 5 === 3) continue; const h = 0.055 + ((q * 7 + i) % 3) * 0.022; box(b, 0.006, h, 0.022, [78, 54, 36], 0.028 * e, 0.004 - (q % 2) * 0.008, 0.24 + q * 0.062); if (q % 3) box(b, 0.006, 0.02, 0.045, [78, 54, 36], 0.028 * e, h / 2 - 0.012, 0.24 + q * 0.062); }   // carved words
        mergeMesh(m, b, 0.06 * Math.cos(t), y, -0.06 * Math.sin(t), t);
    });
    return m;
}

/** The lighthouse, with a stair winding up the outside to a gallery you can stand on. */
export const TOWER = { r: 2.5, r1: 1.75, h: 15.5, stairIn: 2.35, stairOut: 3.75, turns: 2.25, gallery: 4.0 };
export function buildLighthouse() {
    const m = makeMesh(), T = TOWER, B = 7, rad = (y) => T.r + (T.r1 - T.r) * y / T.h;
    cyl(m, 4.3, 4.1, 0.5, 20, STONE_DARK, 0, -0.42, 0, MAT.ROCK);
    for (let i = 0; i < B; i++) { const y0 = T.h * i / B, y1 = T.h * (i + 1) / B; mergeMesh(m, mats(buildCylinder(rad(y0), y1 - y0, 18, i % 2 ? [198, 74, 58] : [240, 234, 220], false, false, rad(y1)), MAT.FLAT), 0, (y0 + y1) / 2, 0); }
    // Stair treads: a wedge every few degrees, with a rail outside.
    const N = 78;
    for (let i = 0; i < N; i++) {
        const a = i / N * T.turns * 6.2832, b = a + T.turns * 6.2832 / N * 1.04, y = T.h * (i + 1) / N;
        const p = (r, t, h) => [Math.sin(t) * r, h, Math.cos(t) * r], c = i % 2 ? [176, 168, 148] : [164, 156, 138], ri = rad(y) - 0.1, ro = T.stairOut;
        quad(m, p(ri, a, y), p(ro, a, y), p(ro, b, y), p(ri, b, y), c, 0); quad(m, p(ri, b, y - 0.2), p(ro, b, y - 0.2), p(ro, a, y - 0.2), p(ri, a, y - 0.2), c.map((v) => v * 0.7), 0);
        quad(m, p(ri, a, y - 0.2), p(ro, a, y - 0.2), p(ro, a, y), p(ri, a, y), c.map((v) => v * 0.86), 0); quad(m, p(ro, a, y - 0.2), p(ro, b, y - 0.2), p(ro, b, y), p(ro, a, y), c.map((v) => v * 0.9), 0);
        if (i % 3 === 0) box(m, 0.05, 1, 0.05, [92, 80, 72], Math.sin(a) * (ro - 0.06), y + 0.5, Math.cos(a) * (ro - 0.06));
        quad(m, p(ro - 0.03, a, y + 0.96), p(ro - 0.03, b, y + 0.96 + T.h / N), p(ro - 0.03, b, y + 1.04 + T.h / N), p(ro - 0.03, a, y + 1.04), [92, 80, 72], MAT.BLADE);
    }
    // Gallery, with the stair arriving through a gap.
    const G = 24, end = T.turns * 6.2832, gy = T.h;
    for (let i = 0; i < G; i++) {
        const a = i / G * 6.2832, b = (i + 1) / G * 6.2832, p = (r, t, h) => [Math.sin(t) * r, h, Math.cos(t) * r], mid = (a + b) / 2, back = ((end - mid) % 6.2832 + 6.2832) % 6.2832, hole = back < 1.35;
        const ro = hole ? T.stairIn - 0.1 : T.gallery;
        quad(m, p(1, a, gy), p(ro, a, gy), p(ro, b, gy), p(1, b, gy), [186, 176, 154], 0); quad(m, p(1, b, gy - 0.25), p(ro, b, gy - 0.25), p(ro, a, gy - 0.25), p(1, a, gy - 0.25), [120, 112, 98], 0);
        if (!hole) { quad(m, p(ro, a, gy - 0.25), p(ro, b, gy - 0.25), p(ro, b, gy), p(ro, a, gy), [150, 142, 124], 0); for (const y of [0.55, 1.05]) quad(m, p(ro - 0.05, a, gy + y), p(ro - 0.05, b, gy + y), p(ro - 0.05, b, gy + y + 0.07), p(ro - 0.05, a, gy + y + 0.07), [92, 80, 72], MAT.BLADE); box(m, 0.06, 1.1, 0.06, [92, 80, 72], Math.sin(a) * (ro - 0.06), gy + 0.55, Math.cos(a) * (ro - 0.06)); }
    }
    // The lamp room: a floor, a brass pedestal, and a great banded lens that is warm even at noon.
    { const D = 18; for (let i = 0; i < D; i++) { const a = i / D * 6.2832, b = (i + 1) / D * 6.2832; m.tris.push([addVert(m, 0, gy + 0.02, 0), addVert(m, Math.sin(a) * 1.75, gy + 0.02, Math.cos(a) * 1.75), addVert(m, Math.sin(b) * 1.75, gy + 0.02, Math.cos(b) * 1.75), i % 2 ? [150, 122, 92] : [160, 132, 100], 0]); } }
    const BR = [204, 164, 88]; cyl(m, 1.4, 1.4, 0.42, 16, [240, 234, 220], 0, gy, 0); cyl(m, 0.62, 0.36, 0.3, 12, [96, 86, 80], 0, gy + 0.42, 0); cyl(m, 0.5, 0.5, 0.06, 12, BR, 0, gy + 0.7, 0);
    // Prisms close together at top and bottom, a clear drum between them, and a bullseye on each side.
    { const Y = [0, 0.1, 0.2, 0.31, 0.44, 0.94, 1.07, 1.18, 1.28, 1.38], R = [0.38, 0.47, 0.55, 0.62, 0.68, 0.68, 0.62, 0.55, 0.47, 0.38];
      for (let i = 0; i < 9; i++) { const e = Math.abs(i - 4) / 4, c = i === 4 ? [255, 226, 150] : [214 - e * 60, 232 - e * 22, 206 - e * 6]; mergeMesh(m, mats(buildCylinder(R[i], Y[i + 1] - Y[i] - 0.025, 16, c, false, false, R[i + 1]), MAT.GLOW), 0, gy + 0.78 + (Y[i] + Y[i + 1]) / 2, 0); if (i) mergeMesh(m, mats(buildCylinder(R[i] + 0.02, 0.028, 16, BR, true, true, R[i] + 0.02), 0), 0, gy + 0.78 + Y[i], 0); }
      for (let q = 0; q < 4; q++) { const a = q * 1.571 + 0.4 + 0.785, eye = (r, z, c, mt) => { const d = buildCylinder(r, 0.03, 14, c); for (const v of d.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y + z; } mergeMesh(m, mats(d, mt), 0, gy + 1.47, 0, a); }; eye(0.235, 0.685, BR, 0); eye(0.2, 0.7, [206, 232, 208], MAT.GLOW); eye(0.12, 0.715, [255, 250, 226], MAT.GLOW); } }
    for (let i = 0; i < 4; i++) box(m, 0.05, 1.45, 0.05, BR, Math.sin(i * 1.571 + 0.4) * 0.74, gy + 1.46, Math.cos(i * 1.571 + 0.4) * 0.74); cyl(m, 0.42, 0.18, 0.2, 12, BR, 0, gy + 2.16, 0);
    // Initials cut into a plate on the rail.
    box(m, 0.5, 0.24, 0.03, BR, 0, gy + 0.8, 3.93); letters(m, 0, gy + 0.83, 3.905, Math.PI, 11, 0.4, [84, 62, 36]); letters(m, 0, gy + 0.76, 3.905, Math.PI, 7, 0.26, [84, 62, 36]);
    for (let i = 0; i < 8; i++) box(m, 0.07, 1.7, 0.07, [70, 66, 66], Math.sin(i * 0.785) * 1.28, gy + 1.3, Math.cos(i * 0.785) * 1.28);
    mergeMesh(m, mats(buildCone(1.65, 1.2, 12, [176, 66, 54]), 0), 0, gy + 2.75, 0); mergeMesh(m, mats(buildBlob(0.16, 1, [212, 176, 96], 0, () => 0.5), 0), 0, gy + 3.45, 0);
    // Door and two little windows.
    box(m, 1.05, 2, 0.2, [92, 116, 128], 0, 1, T.r - 0.02, 0, 0); for (const [a, y] of [[1.6, 5], [3.6, 9]]) box(m, 0.5, 0.8, 0.16, [255, 214, 130], Math.sin(a) * rad(y), y, Math.cos(a) * rad(y), MAT.WINDOW, a);
    return { mesh: m, lamps: [], walls: [], solids: [], light: gy + 1.3 };
}

/** Keeper's cottage: shut up, but somebody left a light on. */
export function buildCottage() {
    const m = makeMesh(), W = [236, 228, 208];
    box(m, 5, 2.6, 4, W, 0, 1.2, 0); box(m, 5.3, 0.5, 4.3, STONE_DARK, 0, -0.1, 0, MAT.ROCK);
    for (const s of [1, -1]) { const q = [[2.9 * s, 2.3, 2.4], [2.9 * s, 2.3, -2.4], [0, 4.2, -2.4], [0, 4.2, 2.4]]; quad(m, ...(s < 0 ? [...q].reverse() : q), [132, 112, 82], MAT.ROCK); quad(m, ...(s > 0 ? [...q].reverse() : q).map(([x, y, z]) => [x, y - 0.12, z]), [96, 78, 60], 0); const a = addVert(m, -2.5, 2.5, 2 * s), b = addVert(m, 2.5, 2.5, 2 * s), c = addVert(m, 0, 4.1, 2 * s); m.tris.push(s > 0 ? [a, b, c, W, 0] : [b, a, c, W, 0]); }
    box(m, 0.95, 1.9, 0.1, [92, 122, 108], 0, 0.95, 2.02); for (const x of [-1.55, 1.55]) { box(m, 0.95, 0.95, 0.1, WOOD, x, 1.45, 2.01); box(m, 0.78, 0.78, 0.12, [255, 214, 130], x, 1.45, 2.02, MAT.WINDOW); }
    box(m, 0.7, 1.8, 0.7, [166, 126, 104], 1.5, 3.8, -0.8, MAT.ROCK);
    box(m, 0.26, 0.32, 0.015, [248, 242, 224], 0.05, 1.4, 2.08, 0); for (let i = 0; i < 4; i++) letters(m, 0.05, 1.5 - i * 0.065, 2.092, 0, 9 - i, 0.2, [70, 64, 84], 0.022);
    return { mesh: m, walls: [[-2.5, -2, 2.5, -2], [-2.5, 2, 2.5, 2], [-2.5, -2, -2.5, 2], [2.5, -2, 2.5, 2]] };
}

/**
 * Stones set in a curve, sharing their corners: no ledge to catch the sun and no gap to see through.
 * pt(radius, angle, side) places a corner; side 0/1 is the lower/upper (or front/back) edge.
 * ends: [first, last] closes the cut ends.
 */
function arcStone(m, pt, r0, r1, a0, a1, color, { ends = [false, false], sides = [true, true] } = {}) {
    const P = (r, a, k) => pt(r, a, k), mid = [0, 1, 2].map((i) => (P(r0, a0, 0)[i] + P(r1, a1, 1)[i] + P(r0, a1, 1)[i] + P(r1, a0, 0)[i]) / 4);
    const face = (a, b, c, d) => {
        const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        if (n[0] * (a[0] - mid[0]) + n[1] * (a[1] - mid[1]) + n[2] * (a[2] - mid[2]) > 0) quad(m, a, b, c, d, color, MAT.ROCK); else quad(m, d, c, b, a, color, MAT.ROCK);
    };
    for (const q of [r0, r1]) face(P(q, a0, 0), P(q, a0, 1), P(q, a1, 1), P(q, a1, 0));
    for (const k of [0, 1]) if (sides[k]) face(P(r0, a0, k), P(r1, a0, k), P(r1, a1, k), P(r0, a1, k));
    [a0, a1].forEach((a, i) => { if (ends[i]) face(P(r0, a, 0), P(r1, a, 0), P(r1, a, 1), P(r0, a, 1)); });
}

/** A round wall of n stones to a course, each course half a stone round from the last. */
function ringWall(m, r0, r1, y0, h, courses, n, colorOf) {
    for (let c = 0; c < courses; c++) for (let i = 0; i < n * 2; i++) {
        const a = i / n * Math.PI, pt = (r, t, k) => [Math.sin(t) * r, y0 + (c + k) * h, Math.cos(t) * r];
        arcStone(m, pt, r0, r1, a, a + Math.PI / n, colorOf(((i + (c & 1)) >> 1) % n, c), { sides: [false, c === courses - 1] });
    }
}

export function buildArch() {
    const m = makeMesh(), n = 9, R = 2.1;
    const tone = (i) => (i % 2 ? STONE : [174, 166, 144]);
    for (const s of [-1, 1]) for (let y = 0; y < 5; y++) box(m, 0.84, 0.6, 0.9, tone(y), R * s, y * 0.6 + 0.1, 0, MAT.ROCK);
    for (let i = 0; i < n; i++) if (i !== 6) arcStone(m, (r, a, k) => [Math.cos(a) * r, 2.8 + Math.sin(a) * r, k ? 0.45 : -0.45], R - 0.42, R + 0.42, i / n * Math.PI, (i + 1) / n * Math.PI, tone(i + 1), { ends: [i === 7, i === 5] });
    for (let i = 0; i < 3; i++) letters(m, -2.1, 1.75 - i * 0.13, -0.452, Math.PI, 11 - i * 2, 0.62, [104, 98, 82], 0.07);
    return m;
}

export function buildGate() {
    const m = makeMesh(), I = [66, 64, 68];
    for (const s of [-1, 1]) { box(m, 0.6, 2.5, 0.6, STONE, 1.75 * s, 1.2, 0, MAT.ROCK); box(m, 0.78, 0.18, 0.78, STONE_DARK, 1.75 * s, 2.5, 0, MAT.ROCK); mergeMesh(m, mats(buildBlob(0.24, 1, STONE, 0, () => 0.5), MAT.ROCK), 1.75 * s, 2.82, 0); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; quad(m, [Math.cos(a) * 1.5, 2.3 + Math.sin(a) * 0.9, 0.03], [Math.cos(a) * 1.5, 2.42 + Math.sin(a) * 0.9, 0.03], [Math.cos(b) * 1.5, 2.42 + Math.sin(b) * 0.9, 0.03], [Math.cos(b) * 1.5, 2.3 + Math.sin(b) * 0.9, 0.03], I, MAT.BLADE); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(m, 0.035, 1.9, 0.035, I, (1.42 - i * 0.05) * s, 1, 0.15 + i * 0.22);   // the gates stand open
    for (const s of [-1, 1]) for (const y of [0.25, 1.8]) box(m, 0.05, 0.05, 1.3, I, 1.3 * s, y, 0.7, 0, -0.2 * s);
    return m;
}

export function buildFountain() {
    const m = makeMesh();
    ringWall(m, 1.8, 2.1, -0.04, 0.6, 1, 16, (i) => (i % 2 ? STONE : [176, 168, 148]));
    mergeMesh(m, mats(buildCylinder(1.85, 0.02, 20, [80, 140, 150], true, false), MAT.STREAM), 0, 0.42, 0);
    cyl(m, 0.3, 0.2, 1.3, 10, STONE_DARK, 0, 0, 0, MAT.ROCK); cyl(m, 0.25, 0.85, 0.28, 14, STONE, 0, 1.2, 0, MAT.ROCK, false); mergeMesh(m, mats(buildCylinder(0.78, 0.02, 14, [80, 140, 150], true, false), MAT.STREAM), 0, 1.44, 0); cyl(m, 0.1, 0.08, 0.6, 8, STONE_DARK, 0, 1.4, 0, MAT.ROCK);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, s = Math.sin(a), c = Math.cos(a), p = (r, y, w) => [[s * r + c * w, y, c * r - s * w], [s * r - c * w, y, c * r + s * w]]; let L = p(0.8, 1.44, 0.05); for (let k = 1; k <= 4; k++) { const t = k / 4, n = p(0.8 + t * 0.55, 1.44 - t * t * 1.02, 0.05); quad(m, L[0], n[0], n[1], L[1], [120, 170, 180], MAT.STREAM); L = n; } }
    for (let i = 0; i < 5; i++) { const a = -0.62 + i * 0.31; letters(m, Math.sin(a) * 2.11, 0.38, Math.cos(a) * 2.11, a, 6, 0.5, [112, 106, 92], 0.07); }
    return m;
}

export function buildPier(length = 16) {
    const m = makeMesh();
    for (let z = 0; z < length; z += 0.42) box(m, 2.1, 0.09, 0.38, (((z / 0.42) | 0) * 7) % 3 ? [168, 140, 104] : [152, 126, 94], 0, 0, z);
    for (let z = 0.4; z < length; z += 2.6) for (const x of [-0.95, 0.95]) { cyl(m, 0.12, 0.12, 5, 7, WOOD_DARK, x, -4.2, z); }
    for (const x of [-0.9, 0.9]) box(m, 0.12, 0.16, length, WOOD_DARK, x, -0.13, length / 2 - 0.2);
    for (const z of [0.4, 3, 5.6, 8.2, 10.8, 13.4]) if (z < length) for (const x of [-0.95, 0.95]) mergeMesh(m, mats(buildCone(0.13, 0.07, 7, [82, 62, 46]), 0), x, 0.835, z);
    for (let i = 0; i < 4; i++) box(m, 0.9 - i * 0.12, 0.006, 0.035, [96, 74, 52], -0.1, 0.05, length - 1.25 + i * 0.13);
    return m;
}

/** A small wreck: ribs and a keel, sunk in the sand. */
export function buildWreck() {
    const m = makeMesh(), C = [122, 104, 84];
    box(m, 0.4, 0.4, 11, C, 0, 0, 0, MAT.ROCK);
    for (let i = 0; i < 9; i++) { const z = -4.6 + i * 1.12, w = 2 * Math.sqrt(1 - ((z) / 6.4) ** 2); for (const s of [-1, 1]) { const full = (i * 5 + (s > 0 ? 1 : 0)) % 4 !== 0; let p = [0, 0]; for (let k = 1; k <= (full ? 4 : 2); k++) { const t = k / 4, q = [Math.sin(t * 1.5) * w, (1 - Math.cos(t * 1.35)) * 2.9], L = Math.hypot(q[0] - p[0], q[1] - p[1]), b = buildBox(L * 1.1, 0.2, 0.24, C), a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const v of b.verts) { const x = v[0], y = v[1]; v[0] = (x * Math.cos(a) - y * Math.sin(a)); v[1] = x * Math.sin(a) + y * Math.cos(a); } if (s < 0) { for (const v of b.verts) v[0] *= -1; for (const t2 of b.tris) [t2[1], t2[2]] = [t2[2], t2[1]]; } mergeMesh(m, mats(b, MAT.ROCK), (p[0] + q[0]) / 2 * s, (p[1] + q[1]) / 2, z); p = q; } } }
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) if (k + s !== 2) box(m, 0.1, 0.32, 5.5 - k, [134, 114, 92], (1.45 + k * 0.28) * s, 0.75 + k * 0.5, 0.6 * s - k * 0.4, MAT.ROCK);
    box(m, 0.3, 4.6, 0.3, C, 0.5, 1.9, 1.4, MAT.ROCK, 0.4);
    { const b = makeMesh(); box(b, 1.7, 0.3, 0.07, [150, 132, 108], 0, 0, 0); letters(b, 0, 0.01, 0.042, 0, 10, 1.3, [236, 226, 204], 0.15); for (const v of b.verts) { const y = v[1]; v[1] = y * 0.8 + v[2] * 0.6; v[2] = v[2] * 0.8 - y * 0.6; } mergeMesh(m, b, 2.7, 0.72, 0.2, 0.25); }
    return m;
}

/** Curiosities (see notes.js). Each is about the size of a person and stands on level ground. */
export const CURIO_MODELS = {
    piano() { const m = makeMesh(), W = [92, 62, 48]; box(m, 1.5, 1.15, 0.32, W, 0, 0.72, -0.2); box(m, 1.5, 0.12, 0.34, W, 0, 0.72, 0.1); for (const x of [-0.7, 0.7]) box(m, 0.09, 0.72, 0.09, W, x, 0.34, 0.22); box(m, 1.34, 0.03, 0.2, [240, 234, 216], 0, 0.795, 0.12); for (let i = 0; i < 18; i++) if (![2, 6, 9, 13, 16].includes(i)) box(m, 0.03, 0.03, 0.11, [44, 40, 42], -0.62 + i * 0.073, 0.82, 0.07); box(m, 0.5, 0.36, 0.02, [236, 228, 206], 0.05, 1.08, -0.01); letters(m, 0.05, 1.14, 0.006, 0, 9, 0.4, [80, 72, 80], 0.03); letters(m, 0.05, 1.04, 0.006, 0, 9, 0.4, [80, 72, 80], 0.03); mergeMesh(m, mats(buildBlob(0.12, 1, [150, 148, 140], 0.1, () => 0.4), MAT.ROCK), -0.5, 1.36, -0.2); box(m, 0.55, 0.08, 0.34, [134, 62, 56], 0.15, 0.5, 0.85); for (const [x, z] of [[-0.06, 0.72], [0.36, 0.72], [-0.06, 0.98], [0.36, 0.98]]) box(m, 0.05, 0.48, 0.05, W, x, 0.24, z); return m; },
    chess() { const m = makeMesh(); cyl(m, 0.42, 0.36, 0.62, 11, [118, 92, 66], 0, -0.05, 0, MAT.ROCK); for (let i = 0; i < 64; i++) box(m, 0.066, 0.02, 0.066, ((i + (i >> 3)) & 1) ? [232, 220, 192] : [92, 70, 54], ((i & 7) - 3.5) * 0.066, 0.585, ((i >> 3) - 3.5) * 0.066); [[0, 0, 0], [3, 0, 0], [6, 1, 0], [2, 2, 0], [4, 3, 0], [5, 1, 0], [7, 7, 1], [4, 7, 1], [1, 6, 1], [3, 5, 1], [6, 5, 1]].forEach(([x, z, k], i) => { const h = 0.05 + (i % 3) * 0.022, c = k ? [70, 54, 48] : [244, 236, 214]; cyl(m, 0.022, 0.012, h, 6, c, (x - 3.5) * 0.066, 0.595, (z - 3.5) * 0.066); mergeMesh(m, mats(buildBlob(0.016, 0, c, 0, () => 0.5), 0), (x - 3.5) * 0.066, 0.6 + h, (z - 3.5) * 0.066); }); for (const [x, z] of [[0, 1], [0, -1]]) cyl(m, 0.24, 0.22, 0.4, 9, [134, 106, 76], x, 0, z, MAT.ROCK); for (const [x, z, y] of [[0.33, 0.12, 0.57], [-0.33, -0.1, 0.57], [0.75, 0.55, 0]]) cyl(m, 0.05, 0.04, 0.08, 8, [206, 214, 210], x, y, z); return m; },
    hives() { const m = makeMesh(); [[-1, 0.1, [226, 206, 156]], [0, -0.1, [168, 194, 196]], [1.05, 0.15, [216, 166, 140]]].forEach(([x, z, c], i) => { for (const [a, b] of [[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.16], [0.2, 0.16]]) box(m, 0.06, 0.3, 0.06, WOOD_DARK, x + a, 0.12, z + b); for (let k = 0; k < 2 + (i & 1); k++) box(m, 0.52 - k * 0.012, 0.26, 0.44, c.map((v) => v * (1 - k * 0.05)), x, 0.4 + k * 0.27, z); const y = 0.55 + (2 + (i & 1) - 1) * 0.27; box(m, 0.6, 0.06, 0.52, [120, 112, 104], x, y, z); box(m, 0.2, 0.03, 0.03, [60, 48, 40], x, 0.32, z + 0.225); }); box(m, 0.16, 0.12, 0.01, [250, 244, 226], 0, 0.62, 0.128); return m; },
    telescope() { const m = makeMesh(), B = [196, 158, 86]; for (let i = 0; i < 3; i++) { const a = i * 2.094, b = buildCylinder(0.03, 1.36, 6, WOOD, false, false, 0.022); for (const v of b.verts) { const t = 0.5 - v[1] / 1.36; v[0] += Math.sin(a) * t * 0.55; v[2] += Math.cos(a) * t * 0.55; v[1] += 0.66; } mergeMesh(m, mats(b, 0)); } const t = makeMesh(); for (const [z, l, r] of [[0.3, 0.7, 0.075], [-0.25, 0.5, 0.055], [-0.58, 0.2, 0.04]]) { const c = buildCylinder(r, l, 12, z > 0 ? [92, 66, 52] : B, true, true, r); for (const v of c.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y + z; } mergeMesh(t, mats(c, 0)); } for (const z of [-0.04, 0.64]) { const c = buildCylinder(0.084, 0.05, 12, B, true, true, 0.084); for (const v of c.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y + z; } mergeMesh(t, mats(c, 0)); } for (const v of t.verts) { const y = v[1]; v[1] = y * 0.97 + v[2] * 0.24 + 1.42; v[2] = v[2] * 0.97 - y * 0.24; } mergeMesh(m, t); return m; },
    tent() { const m = makeMesh(), C = [206, 176, 128], D = [184, 154, 110]; for (const s of [1, -1]) { const q = [[0.95 * s, 0, 1.15], [0.95 * s, 0, -1.15], [0, 1.25, -1.05], [0, 1.25, 1.05]]; quad(m, ...(s > 0 ? q : [...q].reverse()), s > 0 ? C : D, 0); quad(m, ...(s > 0 ? [...q].reverse() : q), [120, 98, 72], 0); } const b = [[-0.95, 0, -1.15], [0.95, 0, -1.15], [0, 1.25, -1.05]].map((v) => addVert(m, ...v)); m.tris.push([b[1], b[0], b[2], D, 0], [b[0], b[1], b[2], [110, 90, 66], 0]); for (const s of [1, -1]) { const k = [[0.95 * s, 0, 1.15], [0.5 * s, 0, 1.42], [0, 1.25, 1.05]].map((v) => addVert(m, ...v)); m.tris.push([k[0], k[1], k[2], C, 0], [k[1], k[0], k[2], D, 0]); } for (const z of [1.07, -1.07]) cyl(m, 0.03, 0.03, 1.36, 5, WOOD_DARK, 0, 0, z); box(m, 1.5, 0.03, 2.1, [138, 112, 84], 0, 0.02, 0); box(m, 0.42, 0.14, 0.42, [96, 124, 142], 0.2, 0.1, -0.5); box(m, 0.12, 0.012, 0.09, [214, 196, 148], 0.33, 0.178, -0.36); return m; },
    door() { const m = makeMesh(), C = [86, 134, 126]; for (const x of [-0.56, 0.56]) box(m, 0.13, 2.25, 0.18, [226, 218, 198], x, 1.1, 0); box(m, 1.36, 0.16, 0.22, [226, 218, 198], 0, 2.28, 0); box(m, 1.2, 0.1, 0.4, STONE_DARK, 0, 0, 0, MAT.ROCK); box(m, 0.99, 2.12, 0.07, C, 0, 1.12, 0); for (const z of [0.042, -0.042]) for (const [x, y, w, h] of [[-0.23, 1.62, 0.3, 0.7], [0.23, 1.62, 0.3, 0.7], [-0.23, 0.66, 0.3, 0.7], [0.23, 0.66, 0.3, 0.7]]) box(m, w, h, 0.02, C.map((v) => v * 0.84), x, y, z); for (const z of [0.09, -0.09]) mergeMesh(m, mats(buildBlob(0.045, 1, [212, 174, 92], 0, () => 0.5), 0), 0.39, 1.08, z); box(m, 0.1, 0.18, 0.03, [212, 174, 92], 0, 1.58, 0.06); return m; },
    snail() { const m = makeMesh(), C = [152, 150, 140]; const f = buildBlob(0.5, 2, C, 0.03, () => 0.5); for (const v of f.verts) { v[1] = Math.max(-0.12, v[1] * 0.34) + 0.12; v[2] *= 1.75; v[0] *= 0.62; } mergeMesh(m, mats(f, MAT.ROCK)); for (let i = 0; i < 26; i++) { const t = i / 25, a = t * 13, r = 0.42 * (1 - t) ** 0.8, b = buildBlob(0.24 * (1 - t * 0.72), 1, [C, [168, 164, 150]][i & 1], 0.03, () => 0.5); mergeMesh(m, mats(b, MAT.ROCK), 0.1 * t * 1.4, 0.62 + Math.sin(a) * r, -0.16 + Math.cos(a) * r); mergeMesh(m, mats(b, MAT.ROCK), -0.1 * t * 1.4, 0.62 + Math.sin(a) * r, -0.16 + Math.cos(a) * r); } const h = buildBlob(0.2, 1, C, 0.02, () => 0.5); mergeMesh(m, mats(h, MAT.ROCK), 0, 0.42, 0.84); for (const x of [-0.1, 0.1]) { cyl(m, 0.03, 0.022, 0.26, 6, C, x, 0.54, 0.9, MAT.ROCK); mergeMesh(m, mats(buildBlob(0.045, 1, C, 0, () => 0.5), MAT.ROCK), x, 0.82, 0.9); } return m; },
    kite() { const m = makeMesh(), y = 0.05, P = [[0, 0.62], [0.42, 0.12], [0, -0.7], [-0.42, 0.12]], C = [[206, 84, 66], [236, 196, 96], [92, 142, 166], [240, 232, 210]]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], k = [[0, y + 0.06, 0], [a[0], y, a[1]], [b[0], y, b[1]]].map((v) => addVert(m, ...v)); m.tris.push([k[0], k[1], k[2], C[i], 0], [k[0], k[2], k[1], C[i], 0]); } box(m, 0.02, 0.015, 1.3, WOOD_DARK, 0, y + 0.07, -0.04); box(m, 0.82, 0.015, 0.02, WOOD_DARK, 0, y + 0.05, 0.12); for (let i = 0; i < 7; i++) box(m, 0.13, 0.012, 0.05, C[i % 4], Math.sin(i * 1.1) * 0.12, 0.03, -0.85 - i * 0.17, 0, i * 0.9); for (let i = 0; i < 14; i++) { const a = i * 0.449; box(m, 0.075, 0.02, 0.014, [230, 222, 200], 0.75 + Math.cos(a) * 0.14, 0.03 + (i & 1) * 0.01, 0.35 + Math.sin(a) * 0.14, 0, -a + 1.571); } return m; },
    mailbox() { const m = makeMesh(), C = [190, 66, 56]; box(m, 0.1, 1.1, 0.1, WOOD, 0, 0.5, 0); box(m, 0.3, 0.26, 0.5, C, 0, 1.17, 0); const c = buildCylinder(0.15, 0.5, 12, C); for (const v of c.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y; } mergeMesh(m, mats(c, 0), 0, 1.3, 0); box(m, 0.02, 0.24, 0.05, [238, 226, 190], 0.17, 1.4, -0.1); box(m, 0.02, 0.09, 0.14, [238, 226, 190], 0.17, 1.5, -0.05); box(m, 0.2, 0.012, 0.14, [248, 244, 230], 0, 1.24, 0.27); for (let i = 0; i < 7; i++) box(m, 0.26, 0.015, 0.18, [[248, 244, 230], [226, 212, 180]][i & 1], 0.02 * (i % 3), 0.02 + i * 0.016, 0.34, 0, i * 0.5); return m; },
    bathtub() { const m = makeMesh(), C = [240, 238, 230], N = 16; let L = null; for (const [r, y, c] of [[0.5, 0.16, 0.92], [0.78, 0.4, 0.97], [0.86, 0.66, 1], [0.92, 0.7, 1.02], [0.8, 0.69, 1.02], [0.72, 0.44, 0.86]]) { const R = Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832; return addVert(m, Math.cos(a) * r * 0.46, y, Math.sin(a) * r); }); if (L) for (let i = 0; i < N; i++) { const j = (i + 1) % N, k = C.map((v) => v * c); m.tris.push([L[i], R[i], R[j], k, 0], [L[i], R[j], L[j], k, 0]); } L = R; } for (const [x, z] of [[-0.24, -0.5], [0.24, -0.5], [-0.24, 0.5], [0.24, 0.5]]) mergeMesh(m, mats(buildBlob(0.075, 1, [196, 160, 88], 0, () => 0.5), 0), x, 0.08, z); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46), x = Math.cos(a) * r * 0.32, z = Math.sin(a) * r * 0.68, h = 0.62 + (i * 7 % 5) * 0.07; box(m, 0.012, h - 0.42, 0.012, [84, 124, 62], x, (h + 0.42) / 2, z); mergeMesh(m, mats(buildBlob(0.055, 0, [[240, 120, 130], [250, 206, 90], [180, 150, 230], [248, 244, 236]][i % 4], 0.1, () => 0.5), MAT.SOFT), x, h, z); } return m; },
    clock() { const m = makeMesh(), W = [112, 74, 52]; box(m, 0.62, 0.36, 0.42, W, 0, 0.16, 0); box(m, 0.44, 1.15, 0.32, W, 0, 0.88, 0); box(m, 0.6, 0.58, 0.4, W, 0, 1.72, 0); mergeMesh(m, mats(buildCone(0.44, 0.24, 4, W), 0), 0, 2.12, 0, 0.785); const f = buildCylinder(0.2, 0.03, 20, [246, 240, 220]); for (const v of f.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y; } mergeMesh(m, mats(f, 0), 0, 1.74, 0.205); for (let i = 0; i < 12; i++) box(m, 0.014, 0.035, 0.008, [60, 48, 44], Math.sin(i * 0.5236) * 0.165, 1.74 + Math.cos(i * 0.5236) * 0.165, 0.223); box(m, 0.016, 0.13, 0.008, [40, 34, 36], 0, 1.79, 0.226); box(m, 0.1, 0.018, 0.008, [40, 34, 36], 0.045, 1.74, 0.226); box(m, 0.28, 0.85, 0.02, [66, 48, 42], 0, 0.9, 0.165); box(m, 0.014, 0.62, 0.012, [212, 176, 96], 0.03, 0.98, 0.18); const p = buildCylinder(0.07, 0.02, 12, [212, 176, 96]); for (const v of p.verts) { const y = v[1]; v[1] = v[2]; v[2] = -y; } mergeMesh(m, mats(p, 0), 0.05, 0.66, 0.185); return m; },
    well() { const m = makeMesh(); ringWall(m, 0.53, 0.73, -0.02, 0.19, 4, 12, (i, r) => [[158, 154, 142], [146, 142, 130], [168, 162, 146]][(i * 5 + r) % 3]); mergeMesh(m, mats(buildCylinder(0.56, 0.02, 14, [38, 58, 70], true, false), 0), 0, 0.42, 0); for (const x of [-0.66, 0.66]) box(m, 0.1, 1.7, 0.1, WOOD_DARK, x, 0.95, 0); for (const s of [1, -1]) { const q = [[-0.95, 1.62, 0.62 * s], [0.95, 1.62, 0.62 * s], [0.95, 2.1, 0], [-0.95, 2.1, 0]]; quad(m, ...(s > 0 ? q : [...q].reverse()), [150, 84, 64], MAT.ROCK); quad(m, ...(s > 0 ? [...q].reverse() : q), [96, 70, 52], 0); } box(m, 1.4, 0.09, 0.09, WOOD, 0, 1.45, 0); box(m, 0.012, 0.42, 0.012, [206, 188, 150], 0.1, 1.22, 0); cyl(m, 0.1, 0.13, 0.22, 9, [134, 106, 76], 0.1, 0.82, 0); return m; },
    deckchair() { const m = makeMesh(), S = [[232, 224, 204], [92, 140, 164]]; for (const x of [-0.3, 0.3]) { for (const [y0, z0, y1, z1] of [[0, 0.5, 0.95, -0.55], [0, -0.35, 0.55, 0.45]]) { const l = Math.hypot(y1 - y0, z1 - z0), b = buildBox(0.045, 0.045, l, WOOD), a = Math.atan2(y1 - y0, z1 - z0); for (const v of b.verts) { const z = v[2], y = v[1]; v[2] = z * Math.cos(a) - y * Math.sin(a); v[1] = z * Math.sin(a) + y * Math.cos(a); } mergeMesh(m, mats(b, 0), x, (y0 + y1) / 2, (z0 + z1) / 2); } } for (let i = 0; i < 7; i++) { const x = -0.27 + i * 0.077, P = [[0.93, -0.54], [0.5, -0.24], [0.3, 0.08], [0.52, 0.44]]; for (let k = 0; k < 3; k++) { const q = [[x, P[k][0], P[k][1]], [x + 0.077, P[k][0], P[k][1]], [x + 0.077, P[k + 1][0], P[k + 1][1]], [x, P[k + 1][0], P[k + 1][1]]]; quad(m, ...q, S[i & 1], 0); quad(m, ...[...q].reverse(), S[i & 1].map((v) => v * 0.85), 0); } } box(m, 0.045, 2.1, 0.045, WOOD_DARK, 0.75, 1, -0.3); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832, k = [[0.75, 2.2, -0.3], [0.75 + Math.sin(a) * 1.05, 1.8, -0.3 + Math.cos(a) * 1.05], [0.75 + Math.sin(b) * 1.05, 1.8, -0.3 + Math.cos(b) * 1.05]].map((v) => addVert(m, ...v)); m.tris.push([...k, S[i & 1], 0], [k[0], k[2], k[1], S[i & 1].map((v) => v * 0.8), 0]); } box(m, 0.2, 0.05, 0.28, [170, 72, 60], -0.62, 0.03, 0.2, 0, 0.5); return m; },
    scarecrow() { const m = makeMesh(); box(m, 0.07, 1.75, 0.07, WOOD_DARK, 0, 0.82, 0); box(m, 1.5, 0.06, 0.06, WOOD_DARK, 0, 1.28, 0); box(m, 0.46, 0.66, 0.24, [96, 116, 142], 0, 1.05, 0); for (const s of [1, -1]) { box(m, 0.48, 0.17, 0.17, [96, 116, 142], 0.44 * s, 1.28, 0); for (let i = 0; i < 5; i++) box(m, 0.16, 0.014, 0.014, [220, 192, 116], 0.75 * s, 1.24 + i * 0.022, (i - 2) * 0.03); } box(m, 0.1, 0.1, 0.02, [186, 92, 72], 0.1, 0.92, 0.125, 0, 0); mergeMesh(m, mats(buildBlob(0.17, 1, [226, 204, 160], 0, () => 0.5), MAT.SOFT), 0, 1.6, 0); for (const x of [-0.06, 0.06]) box(m, 0.03, 0.03, 0.02, [50, 42, 42], x, 1.63, 0.155); box(m, 0.12, 0.014, 0.02, [120, 62, 54], 0, 1.54, 0.155); cyl(m, 0.34, 0.33, 0.025, 14, [196, 164, 104], 0, 1.7, 0); cyl(m, 0.18, 0.13, 0.2, 12, [196, 164, 104], 0, 1.72, 0); mergeMesh(m, mats(buildBlob(0.07, 1, [58, 54, 60], 0, () => 0.5), 0), 0.58, 1.44, 0); mergeMesh(m, mats(buildBlob(0.045, 1, [58, 54, 60], 0, () => 0.5), 0), 0.58, 1.52, 0.06); box(m, 0.015, 0.015, 0.05, [230, 170, 70], 0.58, 1.515, 0.12); return m; },
    gramophone() { const m = makeMesh(), B = [212, 170, 88]; cyl(m, 0.36, 0.32, 0.6, 11, [118, 92, 66], 0, -0.04, 0, MAT.ROCK); box(m, 0.46, 0.2, 0.46, [110, 70, 48], 0, 0.66, 0); cyl(m, 0.2, 0.2, 0.025, 16, [38, 34, 38], 0, 0.76, 0.02); cyl(m, 0.06, 0.06, 0.03, 10, [196, 84, 70], 0, 0.764, 0.02); let L = null; const N = 12; for (const [t, r] of [[0, 0.03], [0.3, 0.04], [0.55, 0.075], [0.8, 0.17], [1, 0.36]]) { const c = [0.02, 0.86 + Math.sin(t * 1.9) * 0.52, -0.2 + t * t * 0.62], f = [0, Math.cos(t * 1.9) * 0.9, 0.35 + t], l = Math.hypot(...f), F = f.map((v) => v / l), u = [1, 0, 0], w = [0, F[2], -F[1]], R = Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832, q = r * (t === 1 ? 1 + (i & 1) * 0.08 : 1); return addVert(m, c[0] + u[0] * Math.cos(a) * q, c[1] + w[1] * Math.sin(a) * q, c[2] + w[2] * Math.sin(a) * q); }); if (L) for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (const [p, q, s] of [[L[i], L[j], R[j]], [L[i], R[j], R[i]]]) m.tris.push([p, q, s, B, 0], [p, s, q, [176, 120, 66], 0]); } L = R; } box(m, 0.14, 0.02, 0.02, B, 0.29, 0.66, 0); return m; },
    bell() { const m = makeMesh(), B = [186, 148, 82]; for (const x of [-0.6, 0.6]) box(m, 0.13, 2.2, 0.13, WOOD_DARK, x, 1.05, 0); box(m, 1.6, 0.14, 0.16, WOOD_DARK, 0, 2.16, 0); for (const s of [1, -1]) { const q = [[-0.95, 2.22, 0.4 * s], [0.95, 2.22, 0.4 * s], [0.95, 2.5, 0], [-0.95, 2.5, 0]]; quad(m, ...(s > 0 ? q : [...q].reverse()), [120, 112, 104], MAT.ROCK); quad(m, ...(s > 0 ? [...q].reverse() : q), [84, 70, 58], 0); } let L = null; for (const [r, y] of [[0.05, 1.98], [0.16, 1.92], [0.2, 1.72], [0.25, 1.52], [0.35, 1.38]]) { const R = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832; return addVert(m, Math.cos(a) * r, y, Math.sin(a) * r); }); if (L) for (let i = 0; i < 14; i++) { const j = (i + 1) % 14; for (const [p, q, s] of [[L[i], R[j], R[i]], [L[i], L[j], R[j]]]) m.tris.push([p, q, s, B, 0], [p, s, q, [120, 92, 54], 0]); } L = R; } box(m, 0.03, 0.3, 0.03, [96, 88, 80], 0, 1.4, 0); mergeMesh(m, mats(buildBlob(0.06, 1, [96, 88, 80], 0, () => 0.5), 0), 0, 1.26, 0); box(m, 0.02, 0.55, 0.02, [214, 198, 160], 0, 0.98, 0); return m; },
};
