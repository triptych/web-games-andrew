// Textures made once at start-up, in code: a tileable noise (four octaves, one per channel) and a tileable
// ripple normal map for the water's fine detail. Both are periodic on the texture square, so they repeat
// with no seams.

import * as THREE from 'three';
import { makeRng } from '../rng.js';

function valueNoise(N, cells, rng) {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    const out = new Float32Array(N * N);
    const s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = (x / N) * cells, fy = (y / N) * cells;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = s(fx - x0), ty = s(fy - y0);
        const at = (i, j) => g[((j % cells) * cells) + (i % cells)];
        const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
        out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
    return out;
}

export function makeNoiseTexture(N = 256) {
    const rng = makeRng(181);
    const oct = [8, 16, 32, 64].map((c) => valueNoise(N, c, rng));
    const data = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) data[i * 4 + k] = Math.round(oct[k][i] * 255);
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
}

/** Small wind ripples: a sum of sines with whole-number wave vectors, so it tiles. */
export function makeRippleNormals(N = 256) {
    const rng = makeRng(77);
    const waves = [];
    for (let i = 0; i < 40; i++) {
        const k = 2 + Math.floor(rng() * rng() * 22);
        const a = rng() * Math.PI * 2;
        const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
        if (!kx && !ky) continue;
        waves.push({ kx, ky, amp: 1 / (Math.hypot(kx, ky) ** 1.1), ph: rng() * Math.PI * 2 });
    }
    const data = new Uint8Array(N * N * 4);
    const TAU = Math.PI * 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let dx = 0, dy = 0, h = 0;
        const u = x / N, v = y / N;
        for (const w of waves) {
            const ph = TAU * (w.kx * u + w.ky * v) + w.ph;
            h += w.amp * Math.sin(ph);
            const c = Math.cos(ph) * w.amp * TAU;
            dx += c * w.kx; dy += c * w.ky;
        }
        const s = 0.012;
        let nx = -dx * s, ny = -dy * s, nz = 1;
        const l = Math.hypot(nx, ny, nz);
        nx /= l; ny /= l; nz /= l;
        const i = (y * N + x) * 4;
        data[i] = Math.round((nx * 0.5 + 0.5) * 255);
        data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        data[i + 3] = Math.round(Math.min(1, Math.max(0, h * 0.25 + 0.5)) * 255);
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
}

/** A soft round blob, for shadows and glints. */
export function makeBlobTexture(N = 64, hard = 0) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(N / 2, N / 2, hard * N * 0.4, N / 2, N / 2, N / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
