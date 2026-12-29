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

export const STARS = new Float32Array(512 * 512);
{
    const rng = makeRng(404);
    for (let i = 0; i < 900; i++) STARS[(rng() * STARS.length) | 0] = 70 + rng() * rng() * 185;
}
