// Paints a whole floor's tiles once into an offscreen canvas, 16 px a tile, in the biome's palette:
// mossy flagstones in the ruins, EGA blue stone in the caverns, violet in the Hollow Heart. Walls
// that face the camera get a brick face; chasms get a cliff edge. Gates are drawn live by view.js.

import { TILE_PX } from '../config.js';
import { T, W, H, idx } from '../sim/dungeon.js';
import { hash3 } from '../rng.js';

const S = TILE_PX;

export const PALETTES = {
    ruins: {
        floor: ['#4d5a3b', '#535f3f', '#485536'], line: '#36402a', hi: '#66754b', speck: ['#7ea24a', '#93b85a', '#5f7a3a'], flower: ['#e8d26a', '#d98aa8', '#f2efe0'],
        cap: '#1c2416', capHi: '#2f3b24', face: '#4a4a38', faceDk: '#38382a', mortar: '#2a2a1e', faceHi: '#5d5c46', vine: '#3f6a2c',
        chasm: '#06070a', cliff: ['#2a2a20', '#1b1b14', '#101009'], amb: 0.8, fog: '#0b0f09',
    },
    caverns: {
        floor: ['#3a4560', '#3f4a66', '#364058'], line: '#272e44', hi: '#55618a', speck: ['#6f7fb0', '#5ab0c8', '#4a5a88'], flower: ['#7ff0e0', '#9fd0ff', '#c8a8ff'],
        cap: '#12141f', capHi: '#262b40', face: '#3a3f5a', faceDk: '#2a2e44', mortar: '#1c1f2e', faceHi: '#4d5578', vine: '#2c5a6a',
        chasm: '#04050a', cliff: ['#22263a', '#161928', '#0c0e18'], amb: 0.86, fog: '#06070d',
    },
    heart: {
        floor: ['#3b2d4f', '#40315a', '#352847'], line: '#271d38', hi: '#57467a', speck: ['#9a6fd0', '#c48af0', '#6a4c98'], flower: ['#ff9ef0', '#b48aff', '#8affd8'],
        cap: '#140f1d', capHi: '#2a2040', face: '#3d3052', faceDk: '#2c2240', mortar: '#1d1529', faceHi: '#54447a', vine: '#5a3a7a',
        chasm: '#05030a', cliff: ['#2a2038', '#1a1426', '#100b18'], amb: 0.9, fog: '#07040c',
    },
};

const rnd = (x, y, k) => hash3(x, y, k);

/** A canvas holding the whole floor. */
export function paintFloor(map) {
    const P = PALETTES[map.biome] || PALETTES.ruins;
    const c = document.createElement('canvas');
    c.width = W * S; c.height = H * S;
    const g = c.getContext('2d');
    const t = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : map.tiles[idx(x, y)]);
    const isFloorish = (v) => v === T.FLOOR || v === T.BLOCK || v === T.GATE;
    const seed = map.floor * 7 + 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = t(x, y), px = x * S, py = y * S;
        if (isFloorish(v)) floorTile(g, P, x, y, px, py, seed);
        else if (v === T.CHASM) chasmTile(g, P, x, y, px, py, t(x, y - 1), seed);
        else wallTile(g, P, x, y, px, py, t, seed);
    }
    // soft shadow under the wall faces and along chasm lips
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
        if (!isFloorish(t(x, y))) continue;
        if (t(x, y - 1) === T.WALL) g.fillRect(x * S, y * S, S, 3);
        if (t(x - 1, y) === T.WALL) g.fillRect(x * S, y * S, 2, S);
    }
    return c;
}

function floorTile(g, P, x, y, px, py, seed) {
    const r = rnd(x, y, seed);
    g.fillStyle = P.floor[(r * 3) | 0];
    g.fillRect(px, py, S, S);
    // flagstones: a 2×2 tile pattern of slabs, offset on odd rows
    g.fillStyle = P.line;
    const ox = (y & 1) ? 8 : 0;
    g.fillRect(px, py + 15, S, 1);
    g.fillRect(px + ((ox + 7) % 16), py, 1, 15);
    if (rnd(x, y, seed + 1) < 0.35) g.fillRect(px + 3, py + 7, 9, 1);
    g.fillStyle = P.hi;
    g.fillRect(px, py, S, 1);
    g.fillRect(px + ((ox + 8) % 16), py + 1, 1, 6);
    // cracks
    if (rnd(x, y, seed + 2) < 0.18) {
        g.fillStyle = P.line;
        let cx = px + 3 + ((rnd(x, y, seed + 3) * 9) | 0), cy = py + 3;
        for (let k = 0; k < 7; k++) { g.fillRect(cx, cy, 1, 1); cx += rnd(x, k, seed) < 0.5 ? 1 : 0; cy += 1; }
    }
    // moss, pebbles and the odd flower
    const n = (rnd(x, y, seed + 4) * 5) | 0;
    for (let k = 0; k < n; k++) {
        g.fillStyle = P.speck[(rnd(x, y, seed + 10 + k) * 3) | 0];
        const sx = px + ((rnd(x, y, seed + 20 + k) * 15) | 0), sy = py + ((rnd(x, y, seed + 30 + k) * 15) | 0);
        g.fillRect(sx, sy, rnd(x, y, k) < 0.3 ? 2 : 1, 1);
    }
    if (rnd(x, y, seed + 5) < 0.04) {
        g.fillStyle = P.flower[(rnd(x, y, seed + 6) * 3) | 0];
        const fx = px + 4 + ((rnd(x, y, seed + 7) * 8) | 0), fy = py + 4 + ((rnd(x, y, seed + 8) * 8) | 0);
        g.fillRect(fx, fy, 1, 1); g.fillRect(fx - 1, fy + 1, 1, 1); g.fillRect(fx + 1, fy + 1, 1, 1); g.fillRect(fx, fy + 2, 1, 1);
    }
}

function wallTile(g, P, x, y, px, py, t, seed) {
    const below = t(x, y + 1);
    const faces = below !== T.WALL;
    g.fillStyle = P.cap;
    g.fillRect(px, py, S, S);
    // a faint texture on wall tops
    if (rnd(x, y, seed + 40) < 0.5) { g.fillStyle = P.capHi; g.fillRect(px + ((rnd(x, y, seed + 41) * 14) | 0), py + ((rnd(x, y, seed + 42) * 10) | 0), 2, 1); }
    // rim where a wall top meets open ground on its sides or above
    g.fillStyle = P.capHi;
    if (t(x, y - 1) !== T.WALL) g.fillRect(px, py, S, 1);
    if (t(x - 1, y) !== T.WALL) g.fillRect(px, py, 1, S);
    if (t(x + 1, y) !== T.WALL) g.fillRect(px + S - 1, py, 1, S);
    if (!faces) return;
    // the camera-facing brick face: the lower 10 px
    const fy = py + 6;
    g.fillStyle = P.face; g.fillRect(px, fy, S, 10);
    g.fillStyle = P.faceHi; g.fillRect(px, fy, S, 1);
    g.fillStyle = P.mortar;
    for (let row = 0; row < 3; row++) {
        const ry = fy + 3 + row * 3;
        g.fillRect(px, ry, S, 1);
        const off = ((row + x) & 1) ? 4 : 0;
        for (let bx = off; bx < S; bx += 8) g.fillRect(px + bx, ry - 2, 1, 2);
    }
    g.fillStyle = P.faceDk; g.fillRect(px, fy + 9, S, 1);
    // vines hanging down some faces
    if (rnd(x, y, seed + 43) < 0.28) {
        g.fillStyle = P.vine;
        const vx = px + 2 + ((rnd(x, y, seed + 44) * 11) | 0), len = 3 + ((rnd(x, y, seed + 45) * 7) | 0);
        for (let k = 0; k < len; k++) g.fillRect(vx + (k % 3 === 2 ? 1 : 0), fy + k, 1, 1);
        g.fillRect(vx - 1, fy + 2, 1, 1); g.fillRect(vx + 1, fy + Math.min(len, 5), 1, 1);
    }
}

function chasmTile(g, P, x, y, px, py, above, seed) {
    g.fillStyle = P.chasm;
    g.fillRect(px, py, S, S);
    if (above !== T.CHASM) {
        // the cliff face dropping away from the edge above
        const c = P.cliff;
        g.fillStyle = c[0]; g.fillRect(px, py, S, 4);
        g.fillStyle = c[1]; g.fillRect(px, py + 4, S, 4);
        g.fillStyle = c[2]; g.fillRect(px, py + 8, S, 3);
        g.fillStyle = 'rgba(0,0,0,0.5)';
        for (let k = 0; k < 4; k++) g.fillRect(px + ((rnd(x, y, seed + 50 + k) * 15) | 0), py + 1, 1, 3 + ((rnd(x, y, k) * 7) | 0));
    } else if (rnd(x, y, seed + 51) < 0.12) {
        // a mote far below
        g.fillStyle = 'rgba(150,140,200,0.18)';
        g.fillRect(px + ((rnd(x, y, seed + 52) * 15) | 0), py + ((rnd(x, y, seed + 53) * 15) | 0), 1, 1);
    }
}
