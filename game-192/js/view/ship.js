// The Corrigan in section: rooms with their furniture, walls and floors with gaps for doors, hatches and lifts, and the hull round them.

import { THREE, Build, paint, W, H, D, T } from './kit.js';
import { ROOMS, ROOM_IDS, EDGES, SHAFTS, COLS, ROWS } from '../sim/data/ship.js';

export const X0 = -COLS * W / 2, Y0 = ROWS * H / 2;
/** Inside box of a room. */
export function boxOf(id) {
    const R = ROOMS[id], x0 = X0 + R.c * W, y1 = Y0 - R.r * H;
    return { x0: x0 + T, x1: x0 + R.w * W - T, y0: y1 - H + T, y1: y1 - T, cx: x0 + R.w * W / 2, cy: y1 - H / 2, z0: -D / 2, z1: D / 2 };
}
/** Where a hatch, grille or lift goes through a floor. */
export const shaftX = (e) => X0 + (e.c + 0.5) * W + (e.kind === 'shaft' ? -W * 0.29 : e.kind === 'grille' ? W * 0.27 : W * 0.33);
const gapW = (e) => (e.kind === 'shaft' ? 1.25 : 0.95);
const vertical = EDGES.filter((e) => e.kind !== 'door');

// lamp colour, wall, floor
const LOOK = {
    bridge: [0x7fb8ff, 0x3b4a5e, 0x2a3240], comms: [0x66d8e8, 0x35505a, 0x28353c], quarters: [0xffb87a, 0x6b4f43, 0x4a352c], galley: [0xffd9a0, 0x7a7464, 0x5b5648], chapel: [0xd8a0ff, 0x4a3d5c, 0x33293f], stores: [0xb8ffe0, 0x55706a, 0x3c4e4a],
    hydro: [0xc8ff9a, 0x3c5a44, 0x2f3f2c], mess: [0xffc27a, 0x6e5a40, 0x4c4030], atrium: [0xfff0d0, 0x5d6468, 0x474b50], ward: [0xe8f07a, 0x6c6e4a, 0x4b4c36], med: [0xc8ffec, 0x7fa39a, 0x587069],
    port: [0xff9a5a, 0x5a4a42, 0x3a322e], shop: [0xffc890, 0x5a5048, 0x3f3832], armoury: [0x9ab8ff, 0x434a5c, 0x2e3340], lab: [0x9ae4ff, 0x4a6474, 0x35454f], water: [0x5ae0d0, 0x2f5a5c, 0x23403f], star: [0xff9a5a, 0x5a4a42, 0x3a322e],
    cargo: [0xffa040, 0x5c4c38, 0x40362a], reactor: [0x6aa0ff, 0x36405e, 0x272d42], boiler: [0xff7a50, 0x5e3f36, 0x402c27], engine: [0xffa860, 0x54463c, 0x3a312b], cold: [0xc8ecff, 0x6a8290, 0x4c5e69], pods: [0xffb070, 0x54484a, 0x3a3234],
};
export const lampOf = (id) => LOOK[id][0];

/** One mesh a room. Returns { id: { mesh, mat, box } }. */
export function buildRooms(scene) {
    const out = {};
    for (const id of ROOM_IDS) {
        const b = boxOf(id), [lamp, wall, floor] = LOOK[id], B = new Build(), w = b.x1 - b.x0, h = b.y1 - b.y0;
        B.box(b.cx, b.cy, b.z0 - 0.05, w, h, 0.1, wall);
        slab(B, b, b.y0 - T / 2, floor, id, false); slab(B, b, b.y1 + T / 2, 0x30363e, id, true);
        for (const [x, s] of [[b.x0, -1], [b.x1, 1]]) wallAt(B, id, x, s, b, wall);
        // skirting, cornice, lamp
        B.box(b.cx, b.y0 + 0.1, b.z0 + 0.05, w, 0.2, 0.1, floor); B.box(b.cx, b.y1 - 0.12, b.z0 + 0.09, w, 0.12, 0.18, wall);
        const n = ROOMS[id].w; for (let i = 0; i < n; i++) { const x = b.cx + (i - (n - 1) / 2) * W; B.box(x, b.y1 - 0.05, 0.2, w / n * 0.46, 0.06, 0.26, lamp, 2.1); B.box(x, b.y1 - 0.02, 0.2, w / n * 0.5, 0.05, 0.36, 0x1c2026); }
        FURNISH[id](B, b);
        const mat = paint(); mat.uniforms.uMin.value.set(b.x0, b.y0, b.z0); mat.uniforms.uMax.value.set(b.x1, b.y1, b.z1); mat.uniforms.uLamp.value.set(lamp);
        const mesh = B.mesh(mat); mesh.userData.room = id; scene.add(mesh);
        out[id] = { mesh, mat, box: b };
    }
    return out;
}
/** A floor or a ceiling, with holes where something goes through. */
function slab(B, b, y, color, id, top) {
    const R = ROOMS[id], cuts = vertical.filter((e) => (top ? e.b === id && ROOMS[e.a].r < R.r : e.a === id && ROOMS[e.b].r > R.r)).map((e) => [shaftX(e) - gapW(e) / 2, shaftX(e) + gapW(e) / 2]).sort((p, q) => p[0] - q[0]);
    let x = b.x0 - T; const end = b.x1 + T;
    for (const [p, q] of [...cuts, [end, end]]) { if (p > x) B.box((x + p) / 2, y, 0, p - x, T, D, color); x = q; }
    for (const [p, q] of cuts) { B.box((p + q) / 2, y, -D / 2 + 0.35, q - p, T, 0.7, color); B.box(p - 0.03, y, 0, 0.06, T + 0.04, D, 0xd9a441); B.box(q + 0.03, y, 0, 0.06, T + 0.04, D, 0xd9a441); }
}
const DOOR_H = 2.05;
function wallAt(B, id, x, s, b, color) {
    const R = ROOMS[id], c = s < 0 ? R.c : R.c + R.w, inner = c > 0 && c < COLS;
    const px = x + s * T / 2;
    if (!inner) { B.box(px, b.cy, 0, T, b.y1 - b.y0, D, color); return; }
    B.box(px, (b.y0 + DOOR_H + b.y1) / 2, 0, T, b.y1 - b.y0 - DOOR_H, D, color);
    B.box(px, b.cy, -D / 2 + 0.3, T, b.y1 - b.y0, 0.6, color);
}

// ------------------------------------------------------------------ furniture: each a handful of shapes against the back wall
const Z = -D / 2;
const screen = (B, x, y, w, h, col, g = 1.4, z = Z + 0.14) => { B.box(x, y, z, w + 0.1, h + 0.1, 0.1, 0x171b22); B.box(x, y, z + 0.055, w, h, 0.02, col, g); };
const crate = (B, x, y, z, s = 0.7, col = 0xa87a42) => { B.box(x, y + s / 2, z, s, s, s, col); for (const k of [-1, 1]) { B.box(x, y + s / 2 + k * s * 0.42, z + s / 2, s * 1.02, s * 0.12, 0.05, 0x5c4326); B.box(x + k * s * 0.42, y + s / 2, z + s / 2, s * 0.12, s * 1.02, 0.05, 0x5c4326); } };
const pipe = (B, x, y0, y1, r, col, z = Z + 0.25) => { B.cyl(x, (y0 + y1) / 2, z, r, y1 - y0, col); B.cyl(x, y0 + (y1 - y0) * 0.3, z, r * 1.35, 0.1, col); B.cyl(x, y0 + (y1 - y0) * 0.75, z, r * 1.35, 0.1, col); };
const pipeH = (B, x0, x1, y, r, col, z = Z + 0.25) => B.cyl((x0 + x1) / 2, y, z, r, x1 - x0, col, 0, 0, 0, Math.PI / 2);
const plant = (B, x, y, z, s, seed = 1) => { for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, l = s * (0.6 + 0.4 * Math.abs(Math.sin(i * 7 + seed))); B.cone(x + Math.cos(a) * s * 0.22, y + l * 0.5, z + Math.sin(a) * s * 0.18, s * 0.13, l, i % 2 ? 0x4f9a48 : 0x78bd52, 0.04, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); } };
const hazard = (B, x, y, w, z) => { for (let i = 0; i < w / 0.3; i++) B.box(x - w / 2 + 0.15 + i * 0.3, y, z, 0.15, 0.1, 0.02, i % 2 ? 0xe0a92e : 0x22201c, 0.05); };
const airlockDoor = (B, b, out) => {
    const x = out < 0 ? b.x0 + 0.1 : b.x1 - 0.1;
    B.ring(x, b.cy - 0.1, 0, 1.05, 0.13, 0xb06a34, 0, 0, Math.PI / 2); B.cyl(x + out * 0.02, b.cy - 0.1, 0, 0.98, 0.12, 0x5f6670, 0, 0, 0, Math.PI / 2);
    B.cyl(x - out * 0.08, b.cy - 0.1, 0, 0.34, 0.05, 0x7fd0ff, 0.5, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B.box(x - out * 0.08, b.cy - 0.1 + Math.sin(a) * 0.68, Math.cos(a) * 0.68, 0.08, 0.14, 0.14, 0xe0a92e); }
    B.ring(b.cx + 0.1 * out, b.cy, Z + 0.1, 0.95, 0.09, 0xb06a34); B.cyl(b.cx + 0.1 * out, b.cy, Z + 0.08, 0.9, 0.05, 0x11141c, 0, Math.PI / 2);
    for (let i = 0; i < 14; i++) B.ball(b.cx + 0.1 * out + Math.cos(i * 2.4) * 0.8 * Math.sqrt((i + 0.5) / 14), b.cy + Math.sin(i * 2.4) * 0.8 * Math.sqrt((i + 0.5) / 14), Z + 0.12, 0.016 + (i % 3) * 0.006, 0xdfeaff, 1.6);
    hazard(B, b.cx, b.y0 + 0.02 + 0.06, 3.3, D / 2 + 0.01);
    B.box(b.cx + out * 1.35, b.y1 - 0.4, Z + 0.16, 0.34, 0.2, 0.12, 0xff5a30, 1.2);
};
const suit = (B, x, y) => { B.ball(x, y + 1.42, Z + 0.35, 0.2, 0xe8e4da); B.ball(x, y + 1.42, Z + 0.48, 0.13, 0x2a3f58, 0.15); B.box(x, y + 0.95, Z + 0.33, 0.42, 0.62, 0.26, 0xd8692e); B.box(x - 0.13, y + 0.4, Z + 0.33, 0.17, 0.6, 0.2, 0xd8692e); B.box(x + 0.13, y + 0.4, Z + 0.33, 0.17, 0.6, 0.2, 0xd8692e); };

const FURNISH = {
    bridge(B, b) {
        for (let i = -1; i < 2; i++) { B.box(b.cx + i * 1.2, b.y1 - 0.95, Z + 0.06, 1.05, 1.0, 0.06, 0x0a1428, 0.4); for (let k = 0; k < 9; k++) B.ball(b.cx + i * 1.2 + Math.sin(k * 5 + i) * 0.45, b.y1 - 0.95 + Math.cos(k * 9 + i) * 0.42, Z + 0.1, 0.014, 0xffffff, 1.8); B.box(b.cx + i * 1.2 + 0.6, b.y1 - 0.95, Z + 0.1, 0.1, 1.1, 0.12, 0x55657c); }
        B.box(b.cx - 0.5, b.y0 + 0.42, Z + 0.75, 2.2, 0.84, 0.6, 0x465468); B.box(b.cx - 0.5, b.y0 + 0.9, Z + 0.72, 2.2, 0.08, 0.7, 0x2c3644, 0, 0.3); for (let i = 0; i < 8; i++) B.box(b.cx - 1.4 + i * 0.26, b.y0 + 0.98, Z + 0.8, 0.14, 0.03, 0.1, [0x66e0ff, 0xffb04a, 0xff5040][i % 3], 1.5, 0.3);
        B.cyl(b.cx - 0.5, b.y0 + 0.25, 0.1, 0.07, 0.5, 0x8892a0); B.box(b.cx - 0.5, b.y0 + 0.52, 0.1, 0.6, 0.12, 0.55, 0x8a3b34); B.box(b.cx - 0.5, b.y0 + 0.98, 0.36, 0.56, 0.85, 0.12, 0x8a3b34);
    },
    comms(B, b) {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) screen(B, b.cx + 0.05 + i * 0.72, b.y0 + 1.5 + j * 0.62, 0.55, 0.42, [0x2fd6c0, 0x49a8ff, 0xffb347, 0x2fd6c0, 0xff6a5a, 0x49a8ff][i + j * 3], 0.8);
        B.box(b.cx + 0.75, b.y0 + 0.45, Z + 0.45, 2.1, 0.9, 0.6, 0x3d5058); for (let i = 0; i < 7; i++) B.cyl(b.cx + 0.0 + i * 0.25, b.y0 + 0.95, Z + 0.55, 0.05, 0.08, i % 2 ? 0xffb04a : 0x9fd8e0, 0.5);
        B.cone(b.cx + 1.75, b.y0 + 1.6, Z + 0.7, 0.35, 0.5, 0x9aa6ae, 0, 0, 0, 1.1); B.cyl(b.cx + 1.7, b.y0 + 0.75, Z + 0.7, 0.05, 1.5, 0x7c878e);
    },
    quarters(B, b) {
        for (const y of [0.42, 1.55]) { B.box(b.cx - 1.05, b.y0 + y, Z + 0.65, 1.8, 0.14, 0.95, 0x8a5c3c); B.box(b.cx - 1.05, b.y0 + y + 0.14, Z + 0.65, 1.7, 0.16, 0.85, 0x9c5548); B.box(b.cx - 1.7, b.y0 + y + 0.27, Z + 0.65, 0.4, 0.14, 0.6, 0xe8dcc6); }
        for (const x of [-1.95, -0.15]) B.box(b.cx + x, b.y0 + 1.1, Z + 0.65, 0.09, 2.2, 0.95, 0x6a4630);
        B.box(b.cx + 0.55, b.y0 + 1.0, Z + 0.3, 0.7, 2.0, 0.5, 0x7a5a44); B.box(b.cx + 0.72, b.y0 + 1.0, Z + 0.57, 0.04, 0.25, 0.04, 0xe0b060);
        const cols = [0xf0a840, 0x58a0c8, 0xc85a4a, 0x8ab860]; for (let i = 0; i < 4; i++) B.box(b.cx - 0.9 + i * 0.28 - 0.35, b.y1 - 0.42 - (i % 2) * 0.08, Z + 0.05, 0.22, 0.28, 0.03, cols[i], 0.12, 0, 0, (i - 1.5) * 0.08);
        B.ball(b.cx + 0.55, b.y0 + 2.14, Z + 0.35, 0.13, 0xffc070, 1.3);
    },
    galley(B, b) {
        B.box(b.cx + 0.7, b.y0 + 0.45, Z + 0.45, 2.4, 0.9, 0.75, 0x9aa09c); B.box(b.cx + 0.7, b.y0 + 0.93, Z + 0.45, 2.5, 0.07, 0.85, 0xc9cdc6);
        B.box(b.cx + 0.2, b.y0 + 0.5, Z + 0.84, 0.75, 0.55, 0.03, 0x24262a); B.box(b.cx + 0.2, b.y0 + 0.5, Z + 0.86, 0.5, 0.28, 0.02, 0xff8a3a, 0.9);
        B.cyl(b.cx + 0.05, b.y0 + 1.12, Z + 0.45, 0.2, 0.3, 0xb0583a); B.cyl(b.cx + 0.55, b.y0 + 1.06, Z + 0.4, 0.17, 0.18, 0x566068);
        B.box(b.cx + 0.3, b.y1 - 0.45, Z + 0.4, 1.0, 0.4, 0.6, 0x7d8480); for (let i = 0; i < 5; i++) { B.cyl(b.cx + 1.05 + i * 0.2, b.y0 + 1.75, Z + 0.2, 0.012, 0.3, 0xd8d0c0); B.ball(b.cx + 1.05 + i * 0.2, b.y0 + 1.55, Z + 0.2, 0.07, [0xc8c0b0, 0xb0583a][i % 2]); } B.box(b.cx + 1.45, b.y0 + 1.92, Z + 0.2, 1.1, 0.05, 0.08, 0x6a5a48);
    },
    chapel(B, b) {
        const cols = [0xff6a7a, 0xffc060, 0x70b8ff, 0x9a70e0, 0x60d0a0]; B.cyl(b.cx, b.y0 + 1.75, Z + 0.06, 0.95, 0.05, 0x241c30, 0, Math.PI / 2);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; B.ball(b.cx + Math.cos(a) * 0.62, b.y0 + 1.75 + Math.sin(a) * 0.62, Z + 0.08, 0.19, cols[i % 5], 0.75, 1, 0.2); } B.ball(b.cx, b.y0 + 1.75, Z + 0.09, 0.32, 0xfff0c0, 0.9, 1, 0.2); B.ring(b.cx, b.y0 + 1.75, Z + 0.1, 0.95, 0.06, 0x8a6a48);
        for (const x of [-1.2, 1.2]) { B.box(b.cx + x, b.y0 + 0.28, Z + 1.0, 0.9, 0.1, 0.4, 0x6a4630); B.box(b.cx + x, b.y0 + 0.55, Z + 0.82, 0.9, 0.5, 0.07, 0x6a4630); }
        B.box(b.cx, b.y0 + 0.35, Z + 0.4, 0.9, 0.7, 0.4, 0x5a4a6a); for (let i = -2; i < 3; i++) { B.cyl(b.cx + i * 0.17, b.y0 + 0.82 + (i % 2) * 0.04, Z + 0.42, 0.035, 0.22, 0xf0e6d0); B.ball(b.cx + i * 0.17, b.y0 + 0.98 + (i % 2) * 0.04, Z + 0.42, 0.035, 0xffc060, 2.4, 1.6); }
    },
    stores(B, b) {
        for (let j = 0; j < 3; j++) { B.box(b.cx - 0.45, b.y0 + 0.6 + j * 0.65, Z + 0.35, 2.7, 0.05, 0.55, 0x8fa8a2); for (let i = 0; i < 8; i++) { const c = [0xe8f0ea, 0x7fd0b8, 0xe06a5a, 0x9ac0e0][(i * 3 + j) % 4]; if ((i + j) % 5) B.box(b.cx - 1.65 + i * 0.34, b.y0 + 0.77 + j * 0.65, Z + 0.35, 0.22, 0.2 + ((i * j) % 3) * 0.07, 0.3, c); } }
        for (const x of [-1.8, 0.9]) B.box(b.cx + x, b.y0 + 1.1, Z + 0.35, 0.06, 2.2, 0.55, 0x6f8781); B.box(b.cx - 0.45, b.y1 - 0.35, Z + 0.08, 0.5, 0.16, 0.05, 0x50e0a0, 1.0); B.box(b.cx - 0.45, b.y1 - 0.35, Z + 0.08, 0.16, 0.5, 0.05, 0x50e0a0, 1.0);
    },
    hydro(B, b) {
        for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const x = b.x0 + 1.15 + i * 1.95, y = b.y0 + 0.35 + j * 1.05; if (i === 1) continue; B.box(x, y, Z + 0.5, 1.6, 0.22, 0.6, 0x8a9a80); B.box(x, y + 0.1, Z + 0.5, 1.5, 0.06, 0.5, 0x3a2a1e); for (let k = 0; k < 4; k++) plant(B, x - 0.6 + k * 0.4, y + 0.1, Z + 0.55, 0.55 + 0.15 * ((k + i + j) % 3), k + i * 3 + j); B.box(x, y + 0.92, Z + 0.4, 1.4, 0.04, 0.1, 0xff80e0, 1.1); }
        for (let i = 0; i < 9; i++) { const x = b.x0 + 0.5 + i * 0.92; for (let k = 0; k < 4 + i % 3; k++) B.ball(x + Math.sin(k + i) * 0.07, b.y1 - 0.1 - k * 0.14, Z + 0.7 + (i % 3) * 0.3, 0.07, k % 2 ? 0x5aa84a : 0x86c85a, 0.05); }
        B.ball(b.x0 + 6.2, b.y0 + 0.95, Z + 1.0, 0.09, 0xff5a4a, 0.4); B.ball(b.x0 + 6.6, b.y0 + 0.85, Z + 1.0, 0.08, 0xff5a4a, 0.4);
    },
    mess(B, b) {
        B.cyl(b.cx - 0.6, b.y0 + 0.38, -0.55, 0.07, 0.76, 0x7a7068); B.cyl(b.cx - 0.6, b.y0 + 0.78, -0.55, 0.72, 0.07, 0xb07a48); for (const x of [-1.55, 0.35]) { B.cyl(b.cx + x, b.y0 + 0.24, -0.55, 0.05, 0.48, 0x7a7068); B.cyl(b.cx + x, b.y0 + 0.5, -0.55, 0.24, 0.08, 0xc8553a); }
        B.cyl(b.cx - 0.8, b.y0 + 0.88, -0.5, 0.08, 0.14, 0xe8e0d0); B.cyl(b.cx - 0.35, b.y0 + 0.84, -0.6, 0.16, 0.03, 0xd8d8d0);
        B.box(b.cx - 1.5, b.y0 + 1.5, Z + 0.3, 0.75, 1.3, 0.4, 0xb8402e); B.box(b.cx - 1.58, b.y0 + 1.62, Z + 0.51, 0.45, 0.85, 0.02, 0xffd890, 0.9); for (let i = 0; i < 9; i++) B.box(b.cx - 1.72 + (i % 3) * 0.14, b.y0 + 1.35 + Math.floor(i / 3) * 0.26, Z + 0.53, 0.08, 0.16, 0.02, [0xc04a3a, 0x3a80a0, 0x4a9a50][i % 3], 0.2);
        for (let i = 0; i < 6; i++) B.ball(b.cx - 0.7 + i * 0.36, b.y1 - 0.4 - Math.sin(i / 5 * Math.PI) * 0.14, Z + 0.3, 0.055, [0xffb04a, 0xff6a5a, 0x7ad0ff][i % 3], 1.5); screen(B, b.cx + 0.25, b.y0 + 1.6, 0.9, 0.5, 0x4a7090, 0.4);
    },
    atrium(B, b) {
        B.cyl(b.cx + 0.6, b.y0 + 0.2, -0.6, 0.62, 0.4, 0x9a9488); B.cyl(b.cx + 0.6, b.y0 + 0.4, -0.6, 0.55, 0.05, 0x3a2a1e); B.cyl(b.cx + 0.6, b.y0 + 1.0, -0.6, 0.07, 1.2, 0x7a5a3c, 0, 0, 0, 0.08); for (let i = 0; i < 9; i++) B.ball(b.cx + 0.55 + Math.cos(i * 2.4) * 0.42, b.y0 + 1.75 + Math.sin(i * 1.7) * 0.28, -0.6 + Math.sin(i * 2.4) * 0.3, 0.3, i % 2 ? 0x6aa858 : 0x4f8a4c, 0.03);
        B.box(b.cx + 0.6, b.y0 + 1.5, Z + 0.06, 2.1, 1.7, 0.05, 0x24405e, 0.35); for (let i = 0; i < 4; i++) B.box(b.cx - 0.45 + i * 0.7, b.y0 + 1.5, Z + 0.1, 0.06, 1.75, 0.08, 0x8a8f94); B.ball(b.cx + 1.1, b.y0 + 1.8, Z + 0.08, 0.32, 0xffd8b0, 0.7, 1, 0.1);
    },
    ward(B, b) {
        for (const x of [-1.45, -0.35]) { B.box(b.cx + x, b.y0 + 1.1, Z + 0.55, 0.95, 2.0, 0.05, 0xb8c878, 0.12); B.box(b.cx + x, b.y1 - 0.62, Z + 0.55, 1.0, 0.06, 0.09, 0x9a9a80); B.box(b.cx + x, b.y0 + 0.5, Z + 0.75, 0.8, 0.12, 0.5, 0xd8dcc8); }
        hazard(B, b.cx - 0.9, b.y0 + 0.08, 2.1, D / 2 + 0.01); B.ring(b.cx + 0.75, b.y0 + 1.75, Z + 0.1, 0.24, 0.045, 0xe8c030, 0.5); for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI / 2; B.ring(b.cx + 0.75 + Math.cos(a) * 0.24, b.y0 + 1.75 + Math.sin(a) * 0.24, Z + 0.1, 0.19, 0.04, 0xe8c030, 0.5); }
        pipeH(B, b.x0, b.x1, b.y1 - 0.35, 0.08, 0xb0a060);
    },
    med(B, b) {
        // the bed, and you
        B.box(b.cx - 0.75, b.y0 + 0.55, -0.35, 1.95, 0.14, 0.95, 0xdfeae6); B.box(b.cx - 0.75, b.y0 + 0.7, -0.35, 1.85, 0.2, 0.85, 0xf2f6f2); for (const x of [-1.55, 0.05]) B.box(b.cx + x, b.y0 + 0.25, -0.35, 0.09, 0.5, 0.8, 0x8fa8a2);
        B.box(b.cx - 1.62, b.y0 + 0.92, -0.35, 0.09, 0.75, 0.9, 0x9fb8b2); B.box(b.cx - 1.4, b.y0 + 0.87, -0.35, 0.4, 0.16, 0.6, 0xffffff);
        B.ball(b.cx - 1.34, b.y0 + 1.05, -0.3, 0.17, 0xc8946c); B.ball(b.cx - 1.4, b.y0 + 1.1, -0.32, 0.17, 0x3a2a22, 0, 0.9); B.box(b.cx - 0.42, b.y0 + 0.88, -0.35, 1.3, 0.24, 0.72, 0x58b0a0); B.ball(b.cx - 0.95, b.y0 + 0.9, -0.3, 0.24, 0x58b0a0, 0, 0.75, 1.4);
        B.ring(b.cx - 1.36, b.y0 + 1.1, -0.3, 0.34, 0.035, 0x9affe0, 1.7, 0.2, 0.35);
        screen(B, b.cx - 0.55, b.y0 + 2.0, 1.1, 0.6, 0x0c2a24, 0.5); B.box(b.cx + 0.42, b.y0 + 1.95, Z + 0.3, 0.12, 1.3, 0.12, 0xb8ccc6); B.ball(b.cx + 0.42, b.y0 + 2.35, Z + 0.4, 0.13, 0xff7a6a, 0.6, 1.4);
        B.box(b.cx + 0.62, b.y0 + 0.4, Z + 0.4, 0.55, 0.8, 0.5, 0xc8dad4); B.box(b.cx + 0.62, b.y0 + 0.55, Z + 0.66, 0.4, 0.05, 0.02, 0x50e0a0, 0.8);
        B.box(b.cx - 0.5, b.y1 - 0.35, -0.2, 0.08, 0.5, 0.08, 0xc8dad4); B.cyl(b.cx - 0.5, b.y1 - 0.62, -0.2, 0.3, 0.08, 0xe8f4f0); B.cyl(b.cx - 0.5, b.y1 - 0.67, -0.2, 0.24, 0.03, 0xe8fff6, 1.7);
    },
    port(B, b) { airlockDoor(B, b, -1); suit(B, b.cx - 1.25, b.y0); },
    shop(B, b) {
        B.box(b.cx + 0.7, b.y0 + 0.8, Z + 0.5, 2.3, 0.1, 0.8, 0x9a6a3e); for (const x of [-0.3, 1.7]) B.box(b.cx + x, b.y0 + 0.4, Z + 0.5, 0.1, 0.8, 0.7, 0x6a5040); B.box(b.cx + 0.7, b.y0 + 1.65, Z + 0.06, 2.2, 1.0, 0.04, 0x4a4038);
        for (let i = 0; i < 9; i++) { const x = b.cx - 0.2 + (i % 5) * 0.42, y = b.y0 + 1.9 - Math.floor(i / 5) * 0.45; B.box(x, y, Z + 0.1, 0.06, 0.3, 0.05, 0xb8b8b0); B.box(x, y + 0.13, Z + 0.1, 0.17, 0.08, 0.05, [0xd05a3a, 0xe0a92e, 0x5a90b0][i % 3]); }
        B.box(b.cx + 1.3, b.y0 + 1.0, Z + 0.5, 0.35, 0.3, 0.35, 0x5a90b0); B.ball(b.cx + 0.4, b.y0 + 0.97, Z + 0.55, 0.12, 0xc8c0b0); B.cone(b.cx + 0.5, b.y1 - 0.3, Z + 0.7, 0.28, 0.24, 0xd05a3a); B.ball(b.cx + 0.5, b.y1 - 0.42, Z + 0.7, 0.09, 0xffe0a0, 2.2);
    },
    armoury(B, b) {
        for (let j = 0; j < 2; j++) { B.box(b.cx - 0.7, b.y0 + 1.15 + j * 0.75, Z + 0.1, 2.3, 0.6, 0.06, 0x2c3140); for (let i = 0; i < 4; i++) { const x = b.cx - 1.5 + i * 0.55, y = b.y0 + 1.15 + j * 0.75; B.box(x, y, Z + 0.2, 0.42, 0.08, 0.06, 0x8892a4); B.box(x - 0.13, y - 0.1, Z + 0.2, 0.07, 0.16, 0.05, 0x5a4a3c); } }
        for (let i = 0; i < 3; i++) B.box(b.cx - 1.4 + i * 0.75, b.y0 + 0.3, Z + 0.45, 0.62, 0.55, 0.5, [0x5a6a4a, 0x6a5a3a, 0x5a6a4a][i]); B.box(b.cx + 0.9, b.y0 + 1.0, Z + 0.35, 0.75, 2.0, 0.5, 0x4c566c); B.box(b.cx + 1.1, b.y0 + 1.15, Z + 0.62, 0.12, 0.18, 0.03, 0xff5040, 1.2);
    },
    lab(B, b) {
        for (const x of [0.15, 0.95, 1.65]) { B.cyl(b.cx + x, b.y0 + 0.16, Z + 0.6, 0.32, 0.32, 0x7a909c); B.cyl(b.cx + x, b.y0 + 1.1, Z + 0.6, 0.27, 1.55, 0x8fe0ff, 0.32); B.cyl(b.cx + x, b.y0 + 2.0, Z + 0.6, 0.32, 0.25, 0x7a909c); B.ball(b.cx + x, b.y0 + 1.0, Z + 0.78, 0.13, 0x2a4458, 0, 2.6); }
        pipeH(B, b.cx - 0.1, b.x1, b.y1 - 0.4, 0.07, 0x9ac8d8);
    },
    water(B, b) {
        for (const x of [-1.35, -0.3]) { B.cyl(b.cx + x, b.y0 + 1.0, Z + 0.7, 0.47, 1.9, 0x3f8a88); B.ball(b.cx + x, b.y0 + 1.95, Z + 0.7, 0.47, 0x4a9a96, 0, 0.5); B.box(b.cx + x, b.y0 + 1.05, Z + 1.18, 0.12, 1.1, 0.04, 0x1a3a44); B.box(b.cx + x, b.y0 + 0.85, Z + 1.21, 0.08, 0.7, 0.02, 0x5af0e0, 1.0); }
        pipeH(B, b.x0, b.cx + 1.0, b.y0 + 0.3, 0.09, 0xc8a050, Z + 1.25); pipe(B, b.cx + 0.6, b.y0, b.y1, 0.11, 0x5aa8a4); B.ring(b.cx + 0.6, b.y0 + 1.35, Z + 0.45, 0.24, 0.045, 0xd0503a);
    },
    star(B, b) { airlockDoor(B, b, 1); suit(B, b.cx - 1.55, b.y0); },
    cargo(B, b) { crate(B, b.cx - 1.5, b.y0, Z + 0.6, 0.9); crate(B, b.cx - 0.5, b.y0, Z + 0.55, 0.8, 0x7a8a96); crate(B, b.cx - 1.3, b.y0 + 0.9, Z + 0.6, 0.7, 0x8a5a40); hazard(B, b.cx, b.y0 + 0.08, 3.6, D / 2 + 0.01); B.box(b.cx + 0.4, b.y1 - 0.2, 0, 2.4, 0.12, 0.2, 0xe0a92e); B.box(b.cx, b.y1 - 0.5, 0, 0.05, 0.6, 0.05, 0x8a8a88); B.ring(b.cx, b.y1 - 0.9, 0, 0.13, 0.04, 0x8a8a88); B.box(b.x0 + 0.08, b.cy, 0, 0.1, 2.2, 2.2, 0x707880); B.box(b.cx + 0.6, b.y0 + 1.6, Z + 0.06, 1.2, 0.8, 0.04, 0x8a6a3a); },
    reactor(B, b) {
        B.cyl(b.cx + 0.55, b.y0 + 0.2, -0.65, 0.85, 0.4, 0x4a5470); B.cyl(b.cx + 0.55, b.y0 + 1.35, -0.65, 0.42, 1.9, 0x5aa0ff, 1.15); for (let i = 0; i < 5; i++) B.ring(b.cx + 0.55, b.y0 + 0.6 + i * 0.4, -0.65, 0.58, 0.06, 0x8a96b0, 0, Math.PI / 2); B.cyl(b.cx + 0.55, b.y1 - 0.2, -0.65, 0.75, 0.4, 0x4a5470);
        for (let i = 0; i < 4; i++) B.box(b.cx + 1.72, b.y0 + 0.8 + i * 0.32, Z + 0.1, 0.4, 0.14, 0.05, i < 3 ? 0x60ffa0 : 0xffb04a, 0.9);
    },
    boiler(B, b) {
        B.cyl(b.cx - 0.5, b.y0 + 0.95, Z + 0.95, 0.72, 2.3, 0x8a4a38, 0, 0, 0, Math.PI / 2); for (const x of [-1.4, -0.5, 0.4]) B.ring(b.cx + x, b.y0 + 0.95, Z + 0.95, 0.74, 0.05, 0xc88a4a, 0, 0, Math.PI / 2); B.cyl(b.cx + 0.66, b.y0 + 0.95, Z + 0.95, 0.3, 0.06, 0xff8a30, 1.6, 0, 0, Math.PI / 2);
        pipe(B, b.cx - 1.2, b.y0 + 1.6, b.y1, 0.12, 0xb0683a, Z + 0.7); pipe(B, b.cx + 0.1, b.y0 + 1.6, b.y1, 0.12, 0xb0683a, Z + 0.7); for (const x of [-1.5, -1.0, -0.5]) { B.cyl(b.cx + x + 0.6, b.y0 + 0.95, Z + 1.68, 0.12, 0.05, 0xf0e8d8, 0.5, Math.PI / 2); }
        for (const x of [-1.3, 0.3]) B.box(b.cx + x, b.y0 + 0.15, Z + 0.95, 0.2, 0.3, 1.1, 0x4a3a34); pipe(B, b.cx + 1.5, b.y0, b.y1, 0.1, 0xc88a4a);
    },
    engine(B, b) {
        B.cyl(b.cx + 0.75, b.y0 + 1.2, Z + 0.85, 0.85, 1.6, 0x707a84, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) B.ring(b.cx + 0.1 + i * 0.42, b.y0 + 1.2, Z + 0.85, 0.9, 0.06, i % 2 ? 0xe08a3a : 0x9aa4ac, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) B.box(b.cx + 0.2 + i * 0.22, b.y0 + 1.2, Z + 1.72, 0.1, 0.5, 0.03, 0xffa050, 1.3);
        pipeH(B, b.x0 + 1.3, b.x1, b.y1 - 0.32, 0.1, 0xe08a3a); pipeH(B, b.x0 + 1.3, b.x1, b.y0 + 0.18, 0.1, 0x9aa4ac); B.box(b.cx + 0.75, b.y0 + 0.2, Z + 0.85, 1.4, 0.35, 0.9, 0x4a4038);
    },
    cold(B, b) { for (let i = 0; i < 3; i++) { const x = b.cx - 1.5 + i * 0.85; B.box(x, b.y0 + 0.95, Z + 0.4, 0.78, 1.9, 0.65, 0xc0d4de); B.box(x + 0.27, b.y0 + 1.0, Z + 0.75, 0.05, 0.5, 0.05, 0x6a8290); B.box(x, b.y0 + 1.68, Z + 0.74, 0.4, 0.1, 0.02, 0x7fe0ff, 0.9); } for (let i = 0; i < 8; i++) B.cone(b.cx - 1.8 + i * 0.36, b.y1 - 0.16, Z + 0.5 + (i % 3) * 0.2, 0.05, 0.22 + (i % 3) * 0.1, 0xe8f8ff, 0.12, Math.PI); },
    pods(B, b) { for (const x of [-1.35, -0.3]) { B.ball(b.cx + x, b.y0 + 1.1, Z + 0.5, 0.48, 0xd8d4c8, 0, 1.75, 0.8); B.ball(b.cx + x, b.y0 + 1.45, Z + 0.8, 0.24, 0x2a4058, 0.2, 1.1, 0.5); B.box(b.cx + x, b.y0 + 0.12, Z + 0.5, 0.8, 0.24, 0.7, 0x6a5a50); } B.box(b.cx + 0.62, b.y0 + 1.1, Z + 0.06, 0.7, 1.9, 0.05, 0x0c0e14); B.box(b.cx + 0.62, b.y0 + 2.2, Z + 0.1, 0.5, 0.14, 0.05, 0xff5040, 0.9); hazard(B, b.cx, b.y0 + 0.08, 3.3, D / 2 + 0.01); },
};

/** Ladders, lift rails, the cut edge of the hull, wings, engines and the dish. */
export function buildHull(scene) {
    const B = new Build(), x0 = X0, x1 = -X0, y0 = -Y0, y1 = Y0, f = D / 2 + 0.02, steel = 0x59636e;
    // the front edge of every wall and floor, so the section reads like a drawing
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) {
        const y = Y0 - r * H, xa = X0 + c * W, holes = vertical.filter((e) => e.c === c && Math.max(ROOMS[e.a].r, ROOMS[e.b].r) === r).map((e) => [shaftX(e) - gapW(e) / 2, shaftX(e) + gapW(e) / 2]).sort((a, b) => a[0] - b[0]);
        let x = xa; for (const [p, q] of [...holes, [xa + W, xa + W]]) { if (p > x) B.box((x + p) / 2, y, f, p - x, T * 2, 0.05, steel); x = q; }
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c <= COLS; c++) { if (r === 1 && c === 1) continue; const x = X0 + c * W, top = Y0 - r * H, inner = c > 0 && c < COLS, h = inner ? H - DOOR_H - T : H; B.box(x, top - h / 2, f, T * 2, h, 0.05, steel); }
    // skin
    const skin = 0x3d4650, sk2 = 0x515c68, m = 0.42;
    B.box(0, y1 + m / 2 + T, 0, x1 - x0 + 0.6, m, D + 0.5, skin); B.box(0, y0 - m / 2 - T, 0, x1 - x0 + 0.6, m, D + 0.5, skin); B.box(x0 - m / 2 - T, 0, 0, m, y1 - y0 + 0.9, D + 0.5, skin); B.box(x1 + m / 2 + T, 0, 0, m, y1 - y0 + 0.9, D + 0.5, skin);
    for (let i = 0; i < 26; i++) { B.box(x0 + 0.5 + i * 1.02, y1 + m + T, 0.6, 0.8, 0.1, D * 0.55, sk2); B.box(x0 + 0.5 + i * 1.02, y0 - m - T, 0.6, 0.8, 0.1, D * 0.55, sk2); }
    for (let i = 0; i < 12; i++) { B.ball(x0 - 0.7, y0 + 0.6 + i * 1.06, D / 2 + 0.1, 0.05, i % 2 ? 0xff5040 : 0xffc080, 1.4); }
    // nose, forward (left)
    B.add(new THREE.CylinderGeometry(0.45, 1, 1, 20).toNonIndexed(), x0 - 2.3, 0.8, -0.2, 5.3, 3.3, 2.2, skin, 0, 0, 0, Math.PI / 2); B.ball(x0 - 3.95, 0.8, -0.2, 2.35, sk2, 0, 1, 0.85); for (let i = 0; i < 7; i++) B.box(x0 - 2.6 + (i % 2) * 0.4, -2.2 + i * 1.0, 1.4 - Math.abs(i - 3) * 0.1, 0.5, 0.1, 0.05, 0xffd8a0, 1.1);
    // drive, aft (right)
    for (const [y, r] of [[4.0, 1.5], [0, 1.9], [-4.0, 1.5]]) { B.add(new THREE.CylinderGeometry(1, 0.55, 1, 22).toNonIndexed(), x1 + 1.9, y, -0.2, r, 2.2, r, 0x474f5a, 0, 0, 0, -Math.PI / 2); B.ring(x1 + 2.95, y, -0.2, r, 0.14, 0x9a6a44, 0, 0, Math.PI / 2); B.cyl(x1 + 2.6, y, -0.2, r * 0.82, 0.1, 0x3a6a9a, 0.28, 0, 0, Math.PI / 2); }
    // mast and dish
    B.cyl(X0 + W * 1.5, y1 + 1.6, -0.4, 0.09, 2.2, 0x8a949e); B.cone(X0 + W * 1.5, y1 + 2.7, -0.2, 0.95, 0.6, 0xc8d0d4, 0, 2.2); B.ball(X0 + W * 1.5, y1 + 2.95, 0.2, 0.08, 0xff5040, 2.4); B.box(X0 + W * 4.2, y1 + 1.0, -0.6, 3.4, 0.7, 1.6, 0x475260); for (let i = 0; i < 5; i++) B.box(X0 + W * 4.2 - 1.3 + i * 0.65, y1 + 1.0, 0.22, 0.34, 0.2, 0.03, 0xffd8a0, i === 3 ? 0.1 : 0.9);
    // ladders and rails
    for (const e of vertical) {
        const x = shaftX(e), yb = Y0 - Math.max(ROOMS[e.a].r, ROOMS[e.b].r) * H;
        if (e.kind === 'hatch') { for (const s of [-1, 1]) B.box(x + s * 0.24, yb - H / 2 + 0.05, -0.9, 0.06, H - 0.1, 0.06, 0xc0a060); for (let i = 0; i < 8; i++) B.box(x, yb - H + 0.4 + i * 0.36, -0.9, 0.46, 0.05, 0.05, 0xc0a060); }
        if (e.kind === 'grille') B.box(x, yb - 0.75, -0.6, 0.8, 1.1, 0.8, 0x59636e);
    }
    for (const s in SHAFTS) { const x = shaftX(EDGES.find((e) => e.shaft === s)); for (const k of [-1, 1]) B.box(x + k * 0.6, 0, -1.25, 0.08, ROWS * H - 0.2, 0.1, 0x9aa4ac); B.box(x, 0, -D / 2 + 0.03, 1.2, ROWS * H - 0.3, 0.05, 0x14181e); B.box(x, 0, -1.3, 0.03, ROWS * H, 0.03, 0x2c3036); }
    const mat = paint(); const u = mat.uniforms; u.uMin.value.set(-60, -60, -60); u.uMax.value.set(60, 9, 60); u.uLamp.value.set(0x000000); u.uTint.value.setRGB(0.20, 0.25, 0.32); u.uAct.value = 0.35;
    const mesh = B.mesh(mat); scene.add(mesh); return mesh;
}
