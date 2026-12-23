// Paints a whole floor's tiles once into an offscreen canvas. The stone comes from art/terrain.webp, a sheet of
// nine repeating textures: a column per biome (mossy flagstones, root-tangled blue stone, violet stone with
// glowing veins) by floor, wall face and wall top. Walls that face the camera show their bricks; chasms get a
// cliff edge. Without the sheet (it failed to load) the same tiles are drawn in code from the biome's palette.
// Gates are drawn live by view.js.

import { TILE_PX } from '../config.js';
import { T, W, H, idx } from '../sim/dungeon.js';
import { hash3 } from '../rng.js';

const S = TILE_PX;
export const FLOOR_PX = 2;             // canvas px a game px, so the painted stone keeps its detail
const CELL = 256;                      // px of one texture in terrain.webp
const COLUMN = { ruins: 0, caverns: 1, heart: 2 };

export const PALETTES = {
    ruins: {
        floor: ['#4d5a3b', '#535f3f', '#485536'], line: '#36402a', hi: '#66754b', speck: ['#7ea24a', '#93b85a', '#5f7a3a'], flower: ['#e8d26a', '#d98aa8', '#f2efe0'],
        cap: '#1c2416', capHi: '#2f3b24', face: '#4a4a38', faceDk: '#38382a', mortar: '#2a2a1e', faceHi: '#5d5c46', vine: '#3f6a2c',
        chasm: '#06070a', cliff: ['#2a2a20', '#1b1b14', '#101009'], amb: 0.7, fog: '#0b0f09',
    },
    caverns: {
        floor: ['#3a4560', '#3f4a66', '#364058'], line: '#272e44', hi: '#55618a', speck: ['#6f7fb0', '#5ab0c8', '#4a5a88'], flower: ['#7ff0e0', '#9fd0ff', '#c8a8ff'],
        cap: '#12141f', capHi: '#262b40', face: '#3a3f5a', faceDk: '#2a2e44', mortar: '#1c1f2e', faceHi: '#4d5578', vine: '#2c5a6a',
        chasm: '#04050a', cliff: ['#22263a', '#161928', '#0c0e18'], amb: 0.76, fog: '#06070d',
    },
    heart: {
        floor: ['#3b2d4f', '#40315a', '#352847'], line: '#271d38', hi: '#57467a', speck: ['#9a6fd0', '#c48af0', '#6a4c98'], flower: ['#ff9ef0', '#b48aff', '#8affd8'],
        cap: '#140f1d', capHi: '#2a2040', face: '#3d3052', faceDk: '#2c2240', mortar: '#1d1529', faceHi: '#54447a', vine: '#5a3a7a',
        chasm: '#05030a', cliff: ['#2a2038', '#1a1426', '#100b18'], amb: 0.8, fog: '#07040c',
    },
};

const rnd = (x, y, k) => hash3(x, y, k);

/** A canvas holding the whole floor, FLOOR_PX px a game px. terrain: the painted textures, or null. */
export function paintFloor(map, terrain = null) {
    const P = PALETTES[map.biome] || PALETTES.ruins;
    const c = document.createElement('canvas');
    c.width = W * S * FLOOR_PX; c.height = H * S * FLOOR_PX;
    const g = c.getContext('2d');
    g.scale(FLOOR_PX, FLOOR_PX);
    g.imageSmoothingQuality = 'high';
    const t = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : map.tiles[idx(x, y)]);
    const isFloorish = (v) => v === T.FLOOR || v === T.BLOCK || v === T.GATE;
    const seed = map.floor * 7 + 3;
    const tex = terrain && { img: terrain, x: (COLUMN[map.biome] ?? 0) * CELL };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = t(x, y), px = x * S, py = y * S;
        if (isFloorish(v)) (tex ? stoneFloor : floorTile)(g, P, x, y, px, py, seed, tex);
        else if (v === T.CHASM) chasmTile(g, P, x, y, px, py, t(x, y - 1), seed, tex);
        else if (tex) stoneWall(g, P, x, y, px, py, t, seed, tex);
        else wallTile(g, P, x, y, px, py, t, seed);
    }
    // soft shadow under the wall faces and along chasm lips
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
        if (!isFloorish(t(x, y))) continue;
        g.fillStyle = 'rgba(0,0,0,0.22)';
        if (t(x, y - 1) === T.WALL) { g.fillRect(x * S, y * S, S, 3); if (tex) g.fillRect(x * S, y * S, S, 6); }
        if (t(x - 1, y) === T.WALL) g.fillRect(x * S, y * S, 2, S);
        if (tex && t(x + 1, y) === T.WALL) g.fillRect(x * S + S - 1, y * S, 1, S);
        // a pale lip where the ground breaks off, so a chasm's edge reads in the dark
        if (tex && t(x, y + 1) === T.CHASM) { g.fillStyle = P.hi; g.fillRect(x * S, y * S + S - 1, S, 1); }
    }
    return c;
}

// ------------------------------------------------------------------ painted stone
/** One tile of the 8 x 8 tile floor texture, a little lighter or darker so the repeat doesn't show. */
function stoneFloor(g, P, x, y, px, py, seed, tex) {
    const q = CELL / 8;
    g.drawImage(tex.img, tex.x + (x % 8) * q, (y % 8) * q, q, q, px, py, S, S);
    // whole patches of floor drift lighter and darker, single stones a little
    const patch = rnd((x / 5) | 0, (y / 4) | 0, seed + 60) - 0.5, one = rnd(x, y, seed) - 0.5;
    const d = patch * 0.07 + one * 0.08;
    g.fillStyle = d > 0 ? `rgba(255,240,210,${(d * 0.6).toFixed(3)})` : `rgba(0,0,0,${(-d * 1.6).toFixed(3)})`;
    g.fillRect(px, py, S, S);
    if (rnd(x, y, seed + 5) < 0.04) flower(g, P, x, y, px, py, seed);
}

/** A wall: dark growth on top, and two courses of bricks where it faces the camera. */
function stoneWall(g, P, x, y, px, py, t, seed, tex) {
    const q = CELL / 8;
    g.drawImage(tex.img, tex.x + (x % 8) * q, CELL * 2 + (y % 8) * q, q, q, px, py, S, S);
    g.fillStyle = P.capHi;
    if (t(x, y - 1) !== T.WALL) g.fillRect(px, py, S, 1);
    if (t(x - 1, y) !== T.WALL) g.fillRect(px, py, 1, S);
    if (t(x + 1, y) !== T.WALL) g.fillRect(px + S - 1, py, 1, S);
    if (t(x, y + 1) === T.WALL) return;
    // the face is the texture at half size: 4 tiles wide, and one of its 4 bands (ivy above, bare stone below)
    // for every run of 4 tiles
    const f = CELL / 4, band = (rnd(x >> 2, y, seed + 43) * 4) | 0, top = 3;
    g.drawImage(tex.img, tex.x + (x & 3) * f, CELL + band * f + f * top / S, f, f * (S - top) / S, px, py + top, S, S - top);
    g.fillStyle = P.faceHi; g.fillRect(px, py + top, S, 1);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + S - 2, S, 2);
}

function flower(g, P, x, y, px, py, seed) {
    g.fillStyle = P.flower[(rnd(x, y, seed + 6) * 3) | 0];
    const fx = px + 4 + ((rnd(x, y, seed + 7) * 8) | 0), fy = py + 4 + ((rnd(x, y, seed + 8) * 8) | 0);
    g.fillRect(fx, fy, 1, 1); g.fillRect(fx - 1, fy + 1, 1, 1); g.fillRect(fx + 1, fy + 1, 1, 1); g.fillRect(fx, fy + 2, 1, 1);
}

// ------------------------------------------------------------------ drawn in code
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
    if (rnd(x, y, seed + 5) < 0.04) flower(g, P, x, y, px, py, seed);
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

function chasmTile(g, P, x, y, px, py, above, seed, tex) {
    g.fillStyle = P.chasm;
    g.fillRect(px, py, S, S);
    if (above !== T.CHASM) {
        // the cliff face dropping away from the edge above
        if (tex) {
            const f = CELL / 4;
            g.drawImage(tex.img, tex.x + (x & 3) * f, CELL + f * 2, f, f, px, py, S, S);
            const gr = g.createLinearGradient(0, py, 0, py + S);
            gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.9, P.chasm);
            g.fillStyle = gr; g.fillRect(px, py, S, S);
            return;
        }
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
