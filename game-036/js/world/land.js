/**
 * land.js — turns raw noise into a place. Runs once, on the main thread, before anything is drawn:
 *
 *   sculpt   level ground under the buildings, a hollow for the cave mouth, stream beds
 *   trails   footpaths that connect every landmark, routed around steep ground
 *   paint    a 1024×1024 colour map of the whole island (0.6 m a texel)
 *   plant    every tree, bush, rock and gravestone, as (kind, position, turn, size)
 *
 * Workers receive the results as typed arrays and never re-derive them (see engine/worker.js).
 */
import { makeRng, ValueNoise2D } from './noise.js';
import { PROTO_ID } from './protos.js';
import { LAND_HALF, MAP_N } from '../engine/raster.js';

export const HN = LAND_HALF * 2 + 1;    // height samples per side, 1 m apart
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class Land {
    constructor(seed, heightmap, regionMap) {
        this.seed = seed; this.hm = heightmap; this.rm = regionMap;
        this.rng = makeRng(seed + 60606);
        this.noise = new ValueNoise2D(seed + 4242, 256);
        const h = this.height = new Float32Array(HN * HN);
        for (let j = 0, k = 0; j < HN; j++) for (let i = 0; i < HN; i++, k++) h[k] = heightmap.rawHeightAt(i - LAND_HALF, j - LAND_HALF);
        heightmap.grid = h; heightmap.gridN = HN; heightmap.gridHalf = LAND_HALF;
        this.keep = new Float32Array(HN * HN);     // 1 = nothing may grow here
        this.wear = new Float32Array(HN * HN);     // how trodden the ground is
        this.wet = new Float32Array(HN * HN);
        this.run = new Float32Array(HN * HN);      // near a stream: metres downstream from its source…
        this.side = new Float32Array(HN * HN);     // …and metres left or right of midstream
        this.fall = new Float32Array(HN * HN);     // how steeply the water drops there, 0..1
        this.glowSpots = [];                       // {x, z, r}: ground lit by lamps at night
        this.solids = [];                          // {x, z, r}: things you cannot walk through
    }

    h(x, z) { return this.hm.heightAt(x, z); }

    /** Visit grid points within r of (x, z). */
    _disc(x, z, r, fn) {
        const i0 = Math.max(0, Math.floor(x - r + LAND_HALF)), i1 = Math.min(HN - 1, Math.ceil(x + r + LAND_HALF));
        const j0 = Math.max(0, Math.floor(z - r + LAND_HALF)), j1 = Math.min(HN - 1, Math.ceil(z + r + LAND_HALF));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const d = Math.hypot(i - LAND_HALF - x, j - LAND_HALF - z);
            if (d <= r) fn(j * HN + i, d, i - LAND_HALF, j - LAND_HALF);
        }
    }

    /** Level a round patch to height y: flat inside r0, blended back to the hill by r1. */
    pad(x, z, r0, r1, y = this.h(x, z), strength = 1, keep = true) {
        this._disc(x, z, r1, (k, d) => {
            // A straight ramp rather than an S: a rounded lip would hide the building from below.
            const t = Math.max(0, Math.min(1, (d - r0) / (r1 - r0))), w = (1 - t * (1.25 - 0.25 * t)) * strength;
            this.height[k] += (y - this.height[k]) * w;
            if (keep && d < r0) this.keep[k] = 1;
        });
        return y;
    }

    /**
     * Follow the slope from high ground to the sea, cutting a bed as it goes. The bed never rises,
     * so where the hill has a dip the stream digs through its lip instead of stopping dead.
     */
    stream(x, z, others = []) {
        const pts = [], seen = new Set(); let join = null;
        let y = this.h(x, z);
        for (let n = 0; n < 160; n++) {
            const g = this.h(x, z);
            y = Math.min(y - 0.03, g - 0.35);
            pts.push({ x, z, y });
            if (y < -0.4) break;
            // Two streams that meet become one: finish in the other's water, at its level.
            for (const o of others) for (const p of o) if (Math.hypot(p.x - x, p.z - z) < 5.5) { join = p; break; }
            if (join) { pts.push({ x: join.x, z: join.z, y: join.y }); for (const p of pts) p.y = Math.max(p.y, join.y + 0.02); break; }
            let best = null, bh = 1e9;
            for (let a = 0; a < 16; a++) {
                const qx = x + Math.cos(a * Math.PI / 8) * 3, qz = z + Math.sin(a * Math.PI / 8) * 3;
                const key = `${Math.round(qx / 2)},${Math.round(qz / 2)}`;
                if (seen.has(key)) continue;
                const back = pts.length > 3 && Math.hypot(qx - pts[pts.length - 3].x, qz - pts[pts.length - 3].z) < 5;
                const q = this.h(qx, qz) + (back ? 4 : 0) + this.noise.get(qx * 0.12, qz * 0.12) * 1.2 + (this.keep[this._k(qx, qz)] ? 12 : 0) + (this.fronts || []).reduce((s, f) => s + Math.max(0, 1 - Math.hypot(f[0] - qx, f[1] - qz) / f[2]) * 14, 0);
                if (q < bh) { bh = q; best = [qx, qz]; }
            }
            if (!best || this.h(best[0], best[1]) > y + 7) break;
            seen.add(`${Math.round(x / 2)},${Math.round(z / 2)}`);
            [x, z] = best;
        }
        if (pts.length < 12) return null;
        // Round off the corners, then cut.
        for (let p = 0; p < 3; p++) for (let i = 1; i < pts.length - 1; i++) {
            pts[i].x = (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4; pts[i].z = (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4;
        }
        let far = 0;
        for (let i = 0; i < pts.length; i++) {
            if (i) far += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
            const up = pts[Math.max(0, i - 3)], dn = pts[Math.min(pts.length - 1, i + 3)], drop = Math.max(0, Math.min(1, ((up.y - dn.y) / (Math.hypot(up.x - dn.x, up.z - dn.z) || 1) - 0.16) * 2.4));
            const p = pts[i]; p.w = 0.55 + 0.75 * i / pts.length;
            for (let s = 0; s < 3; s++) {
                const q = pts[Math.min(i + 1, pts.length - 1)], t = s / 3, qx = p.x + (q.x - p.x) * t, qz = p.z + (q.z - p.z) * t, qy = p.y + (q.y - p.y) * t;
                const a = pts[Math.max(0, i - (s ? 0 : 1))], l = Math.hypot(q.x - a.x, q.z - a.z) || 1, ux = (q.x - a.x) / l, uz = (q.z - a.z) / l, here = far + t * Math.hypot(q.x - p.x, q.z - p.z);
                this._disc(qx, qz, 6, (k, d, gx, gz) => {
                    const bank = qy - 0.3 + Math.max(0, d - p.w * 0.6) ** 1.35 * 0.55;
                    if (bank < this.height[k]) this.height[k] = bank;
                    if (d < p.w + 1.6) this.keep[k] = 1;
                    if (1 - d / 5 > this.wet[k]) { this.wet[k] = 1 - d / 5; this.fall[k] = drop; this.run[k] = here + (gx - qx) * ux + (gz - qz) * uz; this.side[k] = (gz - qz) * ux - (gx - qx) * uz; }
                });
            }
        }
        return pts;
    }

    _k(x, z) { return Math.max(0, Math.min(HN - 1, Math.round(z + LAND_HALF))) * HN + Math.max(0, Math.min(HN - 1, Math.round(x + LAND_HALF))); }

    /** Cheapest walk between two places on a 4 m grid: climbing costs, trodden ground is cheap. */
    route(a, b, round = true) {
        const C = 4, N = 160, id = (x, z) => Math.round((z + LAND_HALF) / C) * N + Math.round((x + LAND_HALF) / C);
        const px = (k) => (k % N) * C - LAND_HALF, pz = (k) => ((k / N) | 0) * C - LAND_HALF;
        const s = id(a.x, a.z), e = id(b.x, b.z);
        const cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N);
        cost[s] = 0;
        const heap = [[0, s]];
        const push = (v) => { let i = heap.push(v) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
        const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
        while (heap.length) {
            const [, k] = pop();
            if (k === e) break;
            if (done[k]) continue;
            done[k] = 1;
            const h0 = this.h(px(k), pz(k));
            for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dz) continue;
                const q = k + dz * N + dx;
                if (q < 0 || q >= N * N || done[q]) continue;
                const x = px(q), z = pz(q), h1 = this.h(x, z);
                if (h1 < 0.8 || (round && this.avoid && Math.hypot(x - a.x, z - a.z) > 3.4 && Math.hypot(x - b.x, z - b.z) > 3.4 && this.avoid.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2]))) continue;
                const l = Math.hypot(dx, dz) * C, g = Math.abs(h1 - h0) / l, kk = this._k(x, z);
                const c = cost[k] + l * (1 + g * g * 45 + this.noise.get(x * 0.05, z * 0.05) * 1.2 + (this.wet[kk] > 0.3 ? 2.5 : 0)) * (this.wear[kk] > 0.3 ? 0.45 : 1);
                if (c < cost[q]) { cost[q] = c; from[q] = k; push([c + Math.hypot(px(e) - x, pz(e) - z) * 0.45, q]); }
            }
        }
        if (from[e] < 0) return null;
        const pts = [];
        for (let k = e; k >= 0; k = from[k]) pts.push({ x: px(k), z: pz(k) });
        pts.reverse();
        pts[0] = { x: a.x, z: a.z }; pts[pts.length - 1] = { x: b.x, z: b.z };
        for (let p = 0; p < 4; p++) for (let i = 1; i < pts.length - 1; i++) {
            pts[i] = { x: (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4, z: (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4 };
        }
        return pts;
    }

    /** Wear a footpath along a route, benching it slightly into the slope. */
    tread(pts) {
        const fine = [];
        // Smoothing can cut a corner; push the line back out of anything it must go round.
        for (const p of pts) for (const [x, z, r] of this.avoid || []) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) { p.x = x + dx / d * r; p.z = z + dz / d * r; } }
        for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < 4; s++) fine.push([pts[i].x + (pts[i + 1].x - pts[i].x) * s / 4, pts[i].z + (pts[i + 1].z - pts[i].z) * s / 4]);
        let ys = fine.map(([x, z]) => this.h(x, z));
        for (let p = 0; p < 6; p++) ys = ys.map((y, i) => (ys[Math.max(0, i - 1)] + y * 2 + ys[Math.min(ys.length - 1, i + 1)]) / 4);
        const before = this.height.slice(), w = new Float32Array(HN * HN), t = new Float32Array(HN * HN);
        fine.forEach(([x, z], i) => this._disc(x, z, 4.5, (k, d) => { const q = 1 - smooth((d - 0.9) / 3.6); if (q > w[k]) { w[k] = q; t[k] = ys[i]; } }));
        for (let k = 0; k < w.length; k++) {
            if (w[k] <= 0) continue;
            if (this.wet[k] < 0.35 && !(this.keep[k] === 1 && this.wear[k] === 0 && w[k] < 0.5)) this.height[k] = before[k] + (t[k] - before[k]) * w[k] * 0.85;
            this.wear[k] = Math.max(this.wear[k], w[k]);
            if (w[k] > 0.72) this.keep[k] = 1;
        }
    }

    /** Colour, ambient shade under trees, and how thickly grass grows, for every texel. */
    paint() {
        const M = 512, N = MAP_N, S = (LAND_HALF * 2) / M;
        const { rm, noise } = this;
        // Half resolution is enough for colour; the shader's noise supplies the fine edges.
        const lo = new Float32Array(M * M * 4), kd = new Uint8Array(M * M);
        const GRASS = { shore: 0.1, forest: 0.55, cave: 0.5, lighthouse: 0.8, cemetery: 0.8, garden: 0.85, ruins: 0.7, library: 0.9, museum: 0.9, meadow: 1 };
        for (let j = 0, o = 0; j < M; j++) for (let i = 0; i < M; i++, o += 4) {
            const x = (i + 0.5) * S - LAND_HALF, z = (j + 0.5) * S - LAND_HALF, k = this._k(x, z), h = this.h(x, z);
            if (h < -5) { lo[o] = 150; lo[o + 1] = 146; lo[o + 2] = 110; continue; }
            let [r, g, b] = rm.groundColorAt(x, z), gr = 0;
            for (const [t, w] of rm.blendAt(x, z)) gr += GRASS[t] * w;
            const mix = (cr, cg, cb, w) => { r += (cr - r) * w; g += (cg - g) * w; b += (cb - b) * w; };
            const n = noise.fbm(x, z, 3, 0.09, 0.55) - 0.5;
            // Leaf litter where the wood is thick.
            const sl = this._slope(x, z), rock = smooth((sl + n * 0.4 - 0.82) / 0.3);
            mix(124 + n * 60, 118 + n * 55, 104 + n * 50, rock); gr *= 1 - rock;
            const sand = 1 - smooth((h - 1.5 - n * 2.6) / 1.5);
            mix(222 + n * 26, 203 + n * 26, 154 + n * 24, sand); gr *= 1 - sand;
            const damp = 1 - smooth((h - 0.12) / 0.5);
            mix(166, 146, 106, damp * 0.75);
            const wet = this.wet[k];
            if (wet > 0) { mix(92, 104, 62, smooth(wet * 1.4) * 0.6); if (wet > 0.72) { mix(96, 88, 70, 0.7); gr = 0; } }
            // A path, not a road: about a stride and a half wide, pinched and broadened as it goes.
            const tr = smooth((this.wear[k] - 0.91 + n * 0.1 + (noise.get(x * 0.07, z * 0.07) - 0.5) * 0.14) / 0.08);
            mix(158 + n * 50, 132 + n * 46, 92 + n * 40, tr * 0.88); gr *= 1 - tr * 0.86;
            if (this.keep[k] === 1 && this.wear[k] < 0.4 && wet < 0.4) gr *= 0.7;
            kd[o >> 2] = tr > 0.5 || wet > 0.72 ? 1 : sand > 0.5 ? 2 : rock > 0.5 ? 3 : 0;
            if (this.bare && this.bare(x, z)) gr = 0;
            lo[o] = r; lo[o + 1] = g; lo[o + 2] = b; lo[o + 3] = gr;
        }
        const alb = this.alb = new Uint32Array(N * N), grass = this.grass = new Uint8Array(N * N), kind = this.kind = new Uint8Array(N * N), ao = this._ao();
        for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
            const u = Math.max(0, Math.min(M - 1.001, x / 2 - 0.25)), v = Math.max(0, Math.min(M - 1.001, y / 2 - 0.25)), i = u | 0, j = v | 0, a = u - i, c = v - j, o = (j * M + i) * 4;
            const L = (q) => (lo[o + q] * (1 - a) + lo[o + 4 + q] * a) * (1 - c) + (lo[o + M * 4 + q] * (1 - a) + lo[o + M * 4 + 4 + q] * a) * c;
            const s = 1 - ao[k] / 255;
            const cl = (t) => (t < 0 ? 0 : t > 255 ? 255 : t) | 0;
            alb[k] = cl(L(0) * s) | (cl(L(1) * s) << 8) | (cl(L(2) * s) << 16);
            kind[k] = kd[(y >> 1) * M + (x >> 1)];
            grass[k] = cl(L(3) * 255 * (1 - ao[k] / 400));
        }
        // Lamplight pools for the night.
        const glow = this.glow = new Uint8Array(N * N);
        this._splat(glow, this.glowSpots.map((s) => [s.x, s.z, s.r, 210]));
    }

    colorAt(x, z) { const s = MAP_N / (LAND_HALF * 2), c = this.alb[Math.max(0, Math.min(MAP_N - 1, ((z + LAND_HALF) * s) | 0)) * MAP_N + Math.max(0, Math.min(MAP_N - 1, ((x + LAND_HALF) * s) | 0))]; return [c & 255, (c >> 8) & 255, (c >> 16) & 255]; }

    _slope(x, z) { const a = this.h(x + 1.5, z) - this.h(x - 1.5, z), b = this.h(x, z + 1.5) - this.h(x, z - 1.5); return Math.hypot(a, b) / 3; }

    _splat(map, list) {
        const N = MAP_N, S = N / (LAND_HALF * 2);
        for (const [x, z, r, v] of list) {
            const u = (x + LAND_HALF) * S, w = (z + LAND_HALF) * S, R = r * S;
            for (let j = Math.max(0, Math.ceil(w - R)); j <= Math.min(N - 1, w + R); j++) for (let i = Math.max(0, Math.ceil(u - R)); i <= Math.min(N - 1, u + R); i++) {
                const q = 1 - Math.hypot(i - u, j - w) / R;
                if (q > 0) { const k = j * N + i; map[k] = Math.min(255, map[k] + v * q * (2 - q)); }
            }
        }
    }

    /** Contact shade: soft dark ground beneath anything that stands on it. */
    _ao() {
        const map = new Uint8Array(MAP_N * MAP_N);
        this._splat(map, this.shade || []);
        for (let k = 0; k < map.length; k++) if (map[k] > 120) map[k] = 120;
        return map;
    }

    /**
     * Plant everything. A jittered grid keeps trees from overlapping; region, height, slope and a
     * slow noise (so woods have clearings) decide what each spot holds.
     */
    plant() {
        const { rng, noise, rm } = this, out = [], canopy = this.canopy = [];
        this.shade = this.shade || [];
        const free = (x, z) => this.keep[this._k(x, z)] === 0;
        const put = (name, x, z, s, sink = 0.05) => {
            const v = PROTO_ID[name], y = this.h(x, z) - sink;
            out.push(v, x, y, z, rng() * 6.283, s);
        };
        const pick = (w) => { let r = rng(); for (const [k, p] of w) { if (r < p) return k; r -= p; } return null; };
        const TREES = {
            forest: [0.62, [['oak', 0.5], ['pine', 0.34], ['birch', 0.16]]], meadow: [0.055, [['oak', 0.6], ['birch', 0.4]]],
            garden: [0.13, [['blossom', 0.75], ['birch', 0.25]]], cemetery: [0.13, [['cypress', 0.7], ['oak', 0.3]]],
            ruins: [0.1, [['oak', 0.6], ['cypress', 0.4]]], library: [0.12, [['oak', 0.5], ['birch', 0.5]]], museum: [0.12, [['cypress', 0.5], ['oak', 0.5]]],
            lighthouse: [0.035, [['pine', 1]]], cave: [0.2, [['pine', 0.9], ['birch', 0.1]]], shore: [0.02, [['palm', 1]]],
        };
        const C = 4;
        for (let gz = -LAND_HALF; gz < LAND_HALF; gz += C) for (let gx = -LAND_HALF; gx < LAND_HALF; gx += C) {
            const x = gx + rng() * C, z = gz + rng() * C, r = rng(), h = this.h(x, z);
            if (h < 1.1) continue;
            const type = this._typeAt(x, z), clump = noise.fbm(x, z, 2, 0.03, 0.5);
            let [p, kinds] = TREES[type];
            p *= smooth((clump - 0.3) * 3.6) * 1.5;
            if (type !== 'shore' && h < 3.4) { p = 0.05 * (clump > 0.5 ? 1.6 : 0.5); kinds = [['palm', 1]]; }
            if (h > 34) { p = Math.max(p, 0.1) * 0.8; kinds = [['pine', 1]]; }
            if (r > p || !free(x, z) || this._slope(x, z) > 0.75) continue;
            const kind = pick(kinds) || kinds[0][0], v = 1 + ((rng() * 4) | 0), s0 = (kind === 'oak' ? 1.0 : 0.95) + rng() * 0.75;
            const s = s0 * (this.wear[this._k(x, z)] > 0.02 && kind !== 'palm' ? 1.25 : 1);       // nobody should have to duck on a path
            // Room to breathe: a crown may brush its neighbour, not grow through it.
            const mine = { oak: 2.7, pine: 1.5, birch: 1.5, blossom: 2.1, cypress: 0.85, palm: 1.9 }[kind] * s; let tight = false; for (let c = canopy.length - 5; c >= 0 && canopy[c + 2] > z - 9; c -= 5) if (Math.hypot(canopy[c] - x, canopy[c + 2] - z) < (canopy[c + 3] + mine) * (kind === 'pine' ? 0.5 : 0.68)) { tight = true; break; }
            if (tight) continue;
            put(kind + v, x, z, s, 0.12);
            const R = { oak: 2.7, pine: 1.5, birch: 1.5, blossom: 2.1, cypress: 0.85, palm: 1.9 }[kind] * s, H = { oak: 5, pine: 5, birch: 4.2, blossom: 3.7, cypress: 2.8, palm: 5.2 }[kind] * s;
            canopy.push(x, h + H, z, R, kind === 'pine' || kind === 'cypress' ? H * 0.8 : R * 0.8);
            this.shade.push([x, z, R * 1.15, 80]);
            this.solids.push({ x, z, r: kind === 'cypress' ? 0.75 * s : 0.36 * s });
        }
        // Undergrowth, stones, flowers, reeds.
        const LOW = {
            forest: [0.3, [['fern', 0.45], ['bush', 0.2], ['rock', 0.1], ['log', 0.05], ['shroom', 0.2]]], meadow: [0.2, [['flowers', 0.62], ['gorse', 0.16], ['bush', 0.08], ['rock', 0.14]]],
            garden: [0.3, [['flowers', 0.65], ['bush', 0.35]]], cemetery: [0.14, [['bush', 0.4], ['fern', 0.4], ['rock', 0.2]]], ruins: [0.26, [['rock', 0.42], ['fern', 0.2], ['flowers', 0.2], ['gorse', 0.18]]],
            library: [0.16, [['flowers', 0.6], ['bush', 0.4]]], museum: [0.16, [['flowers', 0.6], ['bush', 0.4]]], lighthouse: [0.26, [['rock', 0.36], ['flowers', 0.34], ['gorse', 0.3]]],
            cave: [0.28, [['rock', 0.5], ['fern', 0.28], ['gorse', 0.22]]], shore: [0.06, [['drift', 0.3], ['rock', 0.35], ['shell', 0.35]]],
        };
        for (let gz = -LAND_HALF; gz < LAND_HALF; gz += 2.6) for (let gx = -LAND_HALF; gx < LAND_HALF; gx += 2.6) {
            const x = gx + rng() * 2.6, z = gz + rng() * 2.6, r = rng(), h = this.h(x, z), k = this._k(x, z);
            if (h < 0.15) continue;
            if (this.wet[k] > 0.35 && this.wet[k] < 0.75 && this.wear[k] < 0.3 && r < 0.4) { put(r < 0.25 ? 'reed' : 'rock' + (1 + ((rng() * 4) | 0)), x, z, 0.35 + rng() * 0.5); continue; }
            if (!free(x, z)) continue;
            let [p, kinds] = LOW[h < 2.2 ? 'shore' : this._typeAt(x, z)];
            p *= 0.4 + noise.fbm(x + 90, z, 2, 0.06, 0.5) * 1.2;
            const sl = this._slope(x, z);
            if (sl > 0.3 && h > 3) p *= 1.5;                     // open banks are what you look at most
            if (sl > 0.7) { p = 0.3; kinds = [['rock', 1]]; }
            if (r > p) continue;
            const kind = pick(kinds) || kinds[0][0], v = 1 + ((rng() * 4) | 0);
            if (kind === 'rock' && this.wear[k] > 0.05) continue;      // people kick stones off a path
            const s = kind === 'rock' ? 0.35 + rng() ** 3 * (sl > 0.5 ? 2.6 : 1.7) : 0.7 + rng() * 0.6;
            if (kind === 'rock' && s > 1 && sl > 0.6) continue;
            put(kind === 'log' || kind === 'drift' || kind === 'shell' ? kind : kind + v, x, z, s, kind === 'rock' ? (0.14 + sl * 0.62) * s : kind === 'log' ? 0.05 + sl * 0.5 : 0.03);
            if (kind === 'rock' && s > 0.9) this.solids.push({ x, z, r: 0.75 * s, h: 0.8 * s });
            if (kind === 'bush' || kind === 'gorse' || kind === 'rock') this.shade.push([x, z, 1.1 * s, 80]);
        }
        this.props = out;
    }

    _typeAt(x, z) { let t = 'meadow', b = 0; for (const [k, w] of this.rm.blendAt(x, z)) if (w > b) { b = w; t = k; } return t; }

    /** Add one hand-placed prop (after plant()). */
    put(name, x, z, rot, s = 1, sink = 0.05) { this.props.push(PROTO_ID[name], x, this.h(x, z) - sink, z, rot, s); }
}
