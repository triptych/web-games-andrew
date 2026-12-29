/**
 * textures.js — small tiling noise tables the shader reads. Built once per thread from a fixed seed.
 */
import { makeRng } from '../world/noise.js';

/** Tiling value-noise fBm in roughly -1..1. */
function tile(size, base, octaves, gain, seed) {
    const out = new Float32Array(size * size);
    let amp = 1, tot = 0;
    for (let o = 0, cells = base; o < octaves; o++, cells *= 2, amp *= gain) {
        const rng = makeRng(seed + o * 101), g = new Float32Array(cells * cells);
        for (let i = 0; i < g.length; i++) g[i] = rng() * 2 - 1;
        const s = cells / size;
        for (let y = 0; y < size; y++) {
            const v = y * s, y0 = v | 0, b = v - y0, sb = b * b * (3 - 2 * b), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
            for (let x = 0; x < size; x++) {
                const u = x * s, x0 = u | 0, a = u - x0, sa = a * a * (3 - 2 * a), x1 = (x0 + 1) % cells;
                const p = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * sa, q = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * sa;
                out[y * size + x] += (p + (q - p) * sb) * amp;
            }
        }
        tot += amp;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot * 0.62;
    return out;
}

export const NOISE_SHIFT = 8, NOISE_MASK = 255;
export const NOISE = tile(256, 32, 3, 0.75, 11);

export const CLOUD_SHIFT = 9, CLOUD_MASK = 511;
export const CLOUD = tile(512, 5, 7, 0.55, 77);

/** Slopes of a smooth noise surface: the ripples on the sea. */
const RIP = tile(256, 24, 2, 0.5, 5);
export const WAVE_X = new Float32Array(65536), WAVE_Z = new Float32Array(65536);
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const k = y * 256 + x;
    WAVE_X[k] = (RIP[y * 256 + ((x + 1) & 255)] - RIP[y * 256 + ((x + 255) & 255)]) * 3;
    WAVE_Z[k] = (RIP[((y + 1) & 255) * 256 + x] - RIP[((y + 255) & 255) * 256 + x]) * 3;
}

/** Stars as directions with a brightness: many faint, few bright, thicker along one band of the sky. */
export const STAR_N = 1500, STARS = new Float32Array(STAR_N * 4);
{
    const rng = makeRng(404);
    for (let i = 0; i < STAR_N; i++) {
        let x, y, z, l;
        do { x = rng() * 2 - 1; y = rng() * 1.1 - 0.05; z = rng() * 2 - 1; l = Math.hypot(x, y, z); } while (l > 1 || l < 0.1 || (i % 2 && Math.abs(x * 0.62 + y * 0.42 - z * 0.66) / l > 0.17));
        STARS.set([x / l, y / l, z / l, 0.3 + rng() ** 3 * 0.7], i * 4);
    }
}

/**
 * Close-up ground, 1 cm a texel, as brightness around 0: four 256×256 tiles (turf, trodden earth,
 * sand, bare rock) and two half-size copies of each for farther off, so it never shimmers.
 */
export const TURF = 0, EARTH = 1, SAND = 2, STONE = 3;
const detail0 = new Float32Array(65536 * 4);
{
    const rng = makeRng(909), at = (k, x, y) => k * 65536 + ((y & 255) << 8 | (x & 255));
    const grit = tile(256, 64, 2, 0.8, 61), lump = tile(256, 16, 3, 0.6, 62);
    for (let i = 0; i < 65536; i++) { detail0[i] = lump[i] * 0.16 - 0.06; detail0[65536 + i] = grit[i] * 0.12 + lump[i] * 0.16; detail0[131072 + i] = grit[i] * 0.09; detail0[196608 + i] = grit[i] * 0.1 + lump[i] * 0.2; }
    // Turf: thousands of short strokes, each with a lit side and a shaded one.
    for (let n = 0; n < 5200; n++) { let x = rng() * 256, y = rng() * 256; const a = rng() * 6.283, l = 5 + rng() * 11, v = (rng() - 0.45) * 0.5, dx = Math.cos(a), dy = Math.sin(a); for (let t = 0; t < l; t++) { const k = v * (0.45 + 0.55 * t / l); detail0[at(0, x, y)] = k; detail0[at(0, x + 1, y)] = detail0[at(0, x + 1, y)] * 0.5 - 0.07; x += dx; y += dy; } }
    // Earth: pebbles with a bright crown and a shadow; a few twigs. Sand: wind ripples and shell grit.
    const stone = (k, r, v) => { const x = rng() * 256, y = rng() * 256; for (let j = -r - 2; j <= r + 2; j++) for (let i = -r - 2; i <= r + 2; i++) { const d = Math.hypot(i, j * 1.25) / r, q = at(k, x + i, y + j); if (d < 1) detail0[q] = v * (1 - d * 0.5) + (-i - j) / r * 0.13; else if (d < 1.45 && i + j > 0) detail0[q] = -0.3; } };
    for (let n = 0; n < 210; n++) stone(1, 1.5 + rng() ** 3 * 5, (rng() - 0.25) * 0.42);
    for (let n = 0; n < 90; n++) stone(2, 1 + rng() * 1.4, (rng() - 0.4) * 0.5);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) detail0[at(2, x, y)] += Math.sin((y + lump[y * 256 + x] * 11) * Math.PI * 2 / 32) * 0.075;
    for (let n = 0; n < 70; n++) { let x = rng() * 256, y = rng() * 256, a = rng() * 6.283; for (let t = 0; t < 40 + rng() * 60; t++) { for (const [i, j, v] of [[0, 0, -0.17], [1, 0, -0.1], [0, 1, -0.1], [2, 1, 0.07], [1, 2, 0.07]]) detail0[at(3, x + i, y + j)] = v; a += (rng() - 0.5) * 0.5; x += Math.cos(a); y += Math.sin(a); } }
}
const halve = (a) => { const o = new Float32Array(a.length), T = new Float32Array(65536); for (let k = 0; k < 4; k++) { for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let s = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) s += a[k * 65536 + (((y * 2 + j) & 255) << 8 | ((x * 2 + i) & 255))]; T[y * 256 + x] = s / 4; } o.set(T, k * 65536); } return o; };
export const DETAIL0 = detail0, DETAIL1 = halve(DETAIL0), DETAIL2 = halve(DETAIL1);
