/**
 * heightmap.js — procedural island elevation.
 * Height = radial falloff (island shape) + fbm noise (hills/roughness),
 * with a few carved features (crater lake, cave-mouth cliff) layered on.
 * Everything else (regions, vegetation, structures, water) queries
 * `heightAt(x,z)` rather than storing its own copy of elevation.
 */

import { ValueNoise2D, makeRng } from './noise.js';

export class Heightmap {
    /**
     * @param seed        numeric seed
     * @param islandRadius world-unit radius of the island (coastline ~ this)
     */
    constructor(seed, islandRadius = 260) {
        this.seed = seed;
        this.radius = islandRadius;
        this.noise = new ValueNoise2D(seed, 256);
        this.detailNoise = new ValueNoise2D(seed + 777, 256);
        // The island's own build: how long and narrow it is, which way it lies, where its high ground stands.
        const rng = makeRng(seed + 5150), turn = rng() * Math.PI; this.ax = Math.cos(turn); this.az = Math.sin(turn); this.narrow = 1 + rng() * 0.24;
        const w = rng() * Math.PI * 2, o = rng() * 46; this.mx = Math.cos(w) * o; this.mz = Math.sin(w) * o;
    }

    /** Raw radial falloff in [0,1], 1 at center, 0 at/after coastline. */
    _falloff(x, z) {
        const u = x * this.ax + z * this.az, v = (z * this.ax - x * this.az) * this.narrow, d = Math.sqrt(u * u + v * v) / this.radius;
        // smooth shoulder so the coast isn't a perfect circle — bias with noise below
        const shoreNoise = (this.noise.fbm(x, z, 3, 0.006, 0.5) - 0.5) * 0.44;
        const dd = d - shoreNoise;
        if (dd >= 1) return 0;
        if (dd <= 0) return 1;
        const t = 1 - dd;
        return t * t * (3 - 2 * t);
    }

    /**
     * World-space height (Y) at (x,z).
     *
     * Vertical scale matters a lot here: the island is ~260 units across, so a
     * peak of only ~15 units makes the whole place read as a flat sheet from eye
     * level (1.7 units up). The terms below are tuned to reach ~70 units at the
     * summit — roughly a 1:4 height-to-radius ratio — so ridgelines actually
     * occlude each other and the regions feel separated by real landform.
     */
    rawHeightAt(x, z) {
        const shape = this._falloff(x, z);
        if (shape <= 0) return -7; // seabed: the dome term reaches the same depth, so there is no step

        const hills = this.noise.fbm(x, z, 5, 0.012, 0.52);
        const detail = this.detailNoise.fbm(x, z, 3, 0.08, 0.5);

        // Raising `shape` to a power >1 keeps the coastal shelf gentle (good for
        // beaches and the shore region) while letting the interior climb steeply.
        const dome = Math.pow(shape, 1.35);
        let h = dome * 50 - 7;
        h += (hills - 0.5) * 30 * shape;   // large-scale hills and valleys
        h += (detail - 0.5) * 3.0 * shape; // fine surface roughness

        // Central highland massif — the island's spine, and what the lighthouse
        // headland and cave hillside get carved out of.
        const distCenter = Math.hypot(x - this.mx, z - this.mz);
        const massifR = this.radius * 0.42;
        if (distCenter < massifR) {
            const t = 1 - distCenter / massifR;
            h += t * t * 20;
        }
        // Terraces: ease the climb into broad shelves joined by steeper banks, so there is level
        // ground to stroll on and somewhere to look out from. How strongly varies across the island.
        if (h > 1) {
            const step = 13, q = (h - 3) / step, f = Math.floor(q), t = q - f;
            const s = t * t * t * (t * (t * 6 - 15) + 10), k = 0.55 + (this.noise.get(x * 0.011 + 40, z * 0.011) - 0.5) * 0.7;
            h += ((f + s) * step + 3 - h) * Math.max(0.2, Math.min(0.88, k)) * Math.min(1, (h - 1) / 4);
        }
        return h;
    }

    /**
     * Height of the finished ground. Before land.js has sculpted the island this is the raw noise;
     * afterwards it is the sculpted grid (level ground under buildings, carved streams, trails),
     * so walking, planting and drawing all agree on one surface.
     */
    heightAt(x, z) {
        const g = this.grid;
        if (!g) return this.rawHeightAt(x, z);
        const N = this.gridN, u = x + this.gridHalf, v = z + this.gridHalf, i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return -7;
        const a = u - i, b = v - j, k = j * N + i;
        return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + N] * (1 - a) + g[k + N + 1] * a) * b;
    }

    /** Approximate surface normal via finite differences (for shading ground chunks / slope checks). */
    normalAt(x, z, eps = 1) {
        const hL = this.heightAt(x - eps, z);
        const hR = this.heightAt(x + eps, z);
        const hD = this.heightAt(x, z - eps);
        const hU = this.heightAt(x, z + eps);
        const nx = (hL - hR) / (2 * eps);
        const nz = (hD - hU) / (2 * eps);
        const ny = 1;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        return [nx / len, ny / len, nz / len];
    }

    /** Slope steepness (0 = flat, larger = steeper) — used to keep trees off cliffs, place cliff rock, etc. */
    slopeAt(x, z, eps = 1.5) {
        const n = this.normalAt(x, z, eps);
        return 1 - n[1]; // 0 flat .. ~1 vertical
    }

    isUnderwater(x, z) {
        return this.heightAt(x, z) < 0;
    }
}
