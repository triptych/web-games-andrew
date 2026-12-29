/**
 * bake.js — sunlight on the ground, as a 1024×1024 map of 0..255.
 *
 * Hills are shaded by marching toward the sun over the height grid (with buildings standing on it);
 * trees throw soft ellipses. Runs in its own worker every few seconds as the sun moves.
 */
import { LAND_HALF, MAP_N } from '../engine/raster.js';

export function bakeLight({ height, HN, canopy, walls }, sun, out) {
    const M = 512, S = (LAND_HALF * 2) / M;
    let [lx, ly, lz] = sun;
    const occ = height.slice();
    for (const w of walls) {   // [x, z, half-width, half-depth, turn, height]
        const c = Math.cos(w[4]), s = Math.sin(w[4]), R = Math.ceil(Math.hypot(w[2], w[3])) + 1;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
            if (Math.abs(i * c - j * s) > w[2] || Math.abs(i * s + j * c) > w[3]) continue;
            const x = Math.round(w[0] + i + LAND_HALF), z = Math.round(w[1] + j + LAND_HALF);
            if (x >= 0 && z >= 0 && x < HN && z < HN) occ[z * HN + x] = Math.max(occ[z * HN + x], w[5]);
        }
    }
    const low = new Float32Array(M * M);
    ly = Math.max(ly, 0.06);
    const at = (a, x, z) => { const i = (x + LAND_HALF) | 0, j = (z + LAND_HALF) | 0; return i < 0 || j < 0 || i >= HN || j >= HN ? -7 : a[j * HN + i]; };
    const hl = Math.hypot(lx, lz) || 1, ux = lx / hl, uz = lz / hl, rise = ly / hl;
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) {
        const x = (i + 0.5) * S - LAND_HALF, z = (j + 0.5) * S - LAND_HALF, h = at(height, x, z);
        if (h < -3) { low[k] = 200; continue; }
        const gx = (at(height, x + 1, z) - at(height, x - 1, z)) / 2, gz = (at(height, x, z + 1) - at(height, x, z - 1)) / 2;
        let l = (ly - gx * lx - gz * lz) / Math.sqrt(1 + gx * gx + gz * gz);
        if (l <= 0) continue;
        l = 0.25 + 0.75 * l;
        // The blocker nearest above the ray decides; near misses give a soft edge.
        let open = 1;
        for (let d = 1.6, st = 1.2; d < 190; d += st, st *= 1.07) {
            const y = h + 0.25 + d * rise;
            if (y > 88) break;
            const gap = (y - at(occ, x + ux * d, z + uz * d)) / (0.35 + d * 0.05);
            if (gap < open) { open = gap; if (open <= 0) break; }
        }
        if (open > 0) low[k] = 255 * l * Math.min(1, open);
    }
    const N = MAP_N;
    for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
        const u = Math.max(0, Math.min(M - 1.001, x / 2 - 0.25)), v = Math.max(0, Math.min(M - 1.001, y / 2 - 0.25)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * M + i;
        out[k] = (low[o] * (1 - a) + low[o + 1] * a) * (1 - b) + (low[o + M] * (1 - a) + low[o + M + 1] * a) * b;
    }
    // Trees: slide each crown down the sunbeam until it meets the ground.
    const Q = N / (LAND_HALF * 2), k0 = 1 / rise;
    for (let c = 0; c < canopy.length; c += 5) {
        const X = canopy[c], Y = canopy[c + 1], Z = canopy[c + 2], R = canopy[c + 3], V = canopy[c + 4];
        let d = 3;
        for (let n = 0; n < 5; n++) d = d * 0.4 + 0.6 * Math.max(0, Math.min(60, (Y - at(height, X - ux * d, Z - uz * d)) * k0));
        if (d > 55) continue;
        const px = X - ux * d, pz = Z - uz * d, L = Math.min(R + V * k0 * 0.75, 22), B = Math.ceil(L * Q) + 1;
        const cu = (px + LAND_HALF) * Q, cv = (pz + LAND_HALF) * Q, fade = 1 - d / 60;
        for (let j = Math.max(0, Math.floor(cv - B)); j <= Math.min(N - 1, cv + B); j++) for (let i = Math.max(0, Math.floor(cu - B)); i <= Math.min(N - 1, cu + B); i++) {
            const ex = (i - cu) / Q, ez = (j - cv) / Q, a = (ex * ux + ez * uz) / L, b = (ex * uz - ez * ux) / R, q = a * a + b * b;
            if (q < 1) { const w = q < 0.45 ? 1 : (1 - q) / 0.55; const o = j * N + i; out[o] *= 1 - w * 0.78 * fade; }
        }
        // the trunk's line of shade
        for (let t = 0.5; t < d; t += 0.45) { const o = (((Z - uz * t + LAND_HALF) * Q) | 0) * N + (((X - ux * t + LAND_HALF) * Q) | 0); if (o >= 0 && o < out.length) out[o] *= 0.72; }
    }
    return out;
}
