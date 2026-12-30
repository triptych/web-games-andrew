/**
 * regions.js — assigns a named region to any (x,z) via nearest-seed-point
 * (Voronoi-style) lookup. Region seed points are placed procedurally from
 * the world seed, biased so each named region type gets a sensible spot
 * on the island (e.g. lighthouse near the coast, cave into a hillside).
 *
 * Regions drive: ground tint, vegetation density/type, structure spawns,
 * and item-placement weighting.
 */

import { makeRng, ValueNoise2D } from './noise.js';

export const REGION_TYPES = [
    'shore', 'forest', 'cave', 'lighthouse', 'cemetery',
    'garden', 'ruins', 'library', 'museum', 'meadow',
];

// Base tint applied to ground triangles per region (flat-shaded low-poly palette).
export const REGION_GROUND_COLOR = {
    shore:      [214, 196, 148],
    forest:     [78, 108, 50],
    cave:       [112, 116, 84],
    lighthouse: [122, 142, 84],
    cemetery:   [102, 118, 74],
    garden:     [98, 136, 70],
    ruins:      [138, 142, 92],
    library:    [104, 136, 74],
    museum:     [110, 138, 76],
    meadow:     [112, 144, 72],
};

export class RegionMap {
    /**
     * @param seed          numeric seed
     * @param islandRadius  world-unit radius of the island
     * @param heightmap     Heightmap, used to keep seed points on viable land.
     *                      Optional; without it points land wherever the plan says.
     */
    constructor(seed, islandRadius, heightmap = null) {
        const rng = makeRng(seed + 12345);
        this.radius = islandRadius;
        this.heightmap = heightmap;
        this.points = [];
        // Drives the per-quad ground tint variation in groundColorAt().
        this._tintNoise = new ValueNoise2D(seed + 8191, 256);

        // Ten places round the island in an order drawn from the seed, each at the distance from the
        // middle that suits it; woods and meadows take the heart. No two islands share a plan.
        const FAR = { lighthouse: 0.92, cave: 0.8, cemetery: 0.68, garden: 0.62, library: 0.55, museum: 0.58, ruins: 0.75, shore: 0.96 };
        const places = Object.keys(FAR).filter((t) => t !== 'shore');
        for (let i = places.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [places[i], places[j]] = [places[j], places[i]]; }
        // Beaches fall between, never two together.
        const ring = [...places]; [8, 5, 2].forEach((at) => ring.splice(Math.max(0, at - ((rng() * 2) | 0)), 0, 'shore'));
        const base = rng() * Math.PI * 2, plan = ring.map((type, i) => ({ type, angle: base + i / ring.length * Math.PI * 2, dist: FAR[type] }));
        const heart = rng() < 0.5 ? ['forest', 'meadow', 'forest', 'meadow', 'forest'] : ['meadow', 'forest', 'forest', 'meadow', 'forest'], b2 = rng() * Math.PI * 2;
        heart.forEach((type, i) => plan.push({ type, angle: b2 + i / 5 * Math.PI * 2, dist: 0.28 + rng() * 0.2 }));

        // Every one of these becomes a place with a footprint of its own, so none may crowd another. If a
        // spot is taken, look along the coast and up the hill for the nearest that is free.
        const APART = 58, room = (q) => this.points.reduce((m, o) => Math.min(m, Math.hypot(o.x - q.x, o.z - q.z)), 1e9);
        for (const p of plan) {
            const a0 = p.angle + (rng() - 0.5) * 0.3, d0 = p.dist + (rng() - 0.5) * 0.12; let best = null, bs = -1e9;
            for (let i = 0; i < 60; i++) {
                const swing = (i >> 1) * 0.105 * (i & 1 ? 1 : -1), q = this._placeOnLand(a0 + swing, FAR[p.type] ? d0 : 0.18 + ((i * 0.37 + d0) % 1) * 0.42, p.type, islandRadius), free = room(q);
                if (free >= APART) { best = q; break; }
                if (free - Math.abs(swing) * 6 > bs) { bs = free - Math.abs(swing) * 6; best = q; }
            }
            this.points.push({ x: best.x, z: best.z, type: p.type });
        }
        // A few extra forest/meadow filler seeds near center for variety
        for (let i = 0; i < 6; i++) {
            const a = rng() * Math.PI * 2, d = rng() * 0.3;
            this.points.push({
                x: Math.cos(a) * d * islandRadius,
                z: Math.sin(a) * d * islandRadius,
                type: rng() < 0.5 ? 'forest' : 'meadow',
            });
        }
    }

    /**
     * Walk a seed point inland along its ray until the terrain under it is high
     * enough to build on. The plan above places regions at fixed fractions of the
     * island radius, but the coastline is noise-displaced, so a nominally-inland
     * fraction can still land in the water for some seeds — which would sink the
     * lighthouse, cemetery, or garden below sea level.
     *
     * Coastal regions only need to clear the waterline; inland ones want enough
     * height that their buildings sit clearly above the shore.
     */
    _placeOnLand(angle, distFrac, type, islandRadius) {
        // Preferred standing height per region, in world units above sea level.
        // Walking inland from the coast the terrain climbs steeply, so rather than
        // accepting the first spot that clears the waterline (which always lands
        // right at the shelf edge) each region aims for the elevation that suits
        // it: the lighthouse and shore want to be low and near the water, the
        // cemetery and ruins want a bit of prominence, gardens want gentle ground.
        const TARGET = {
            shore: 1.5, lighthouse: 6, cave: 10,
            cemetery: 16, ruins: 20, garden: 12, library: 12, museum: 10,
        };
        const target = TARGET[type] ?? 12;
        const maxSlope = (type === 'garden' || type === 'library' || type === 'museum') ? 0.25 : 0.45;

        const toXZ = (frac) => ({
            x: Math.cos(angle) * frac * islandRadius,
            z: Math.sin(angle) * frac * islandRadius,
        });

        if (!this.heightmap) return toXZ(distFrac);

        // Scan inland along the ray and keep whichever point best matches the
        // target height while staying buildable (not on a cliff face).
        let best = null, bestCost = Infinity;
        for (let frac = distFrac; frac > 0.05; frac -= 0.015) {
            const p = toXZ(frac);
            const h = this.heightmap.heightAt(p.x, p.z);
            if (h < 1.0) continue; // underwater or tidal
            const slope = this.heightmap.slopeAt(p.x, p.z);
            const cost = Math.abs(h - target) + (slope > maxSlope ? 40 : 0);
            if (cost < bestCost) { bestCost = cost; best = p; }
        }
        return best ?? toXZ(0.1); // centre massif is always well above water
    }

    /** Region type at world (x,z). Falls back to 'shore' beyond the island edge influence. */
    regionAt(x, z) {
        let best = null, bestD = Infinity;
        for (const p of this.points) {
            const dx = p.x - x, dz = p.z - z;
            const d = dx * dx + dz * dz;
            if (d < bestD) { bestD = d; best = p; }
        }
        return best ? best.type : 'meadow';
    }

    /**
     * How much each region has a say at (x,z), as [type, weight] pairs. The borders are pushed about
     * by noise and shared over ~14 units, so a wood thins into a meadow instead of ending on a line.
     */
    blendAt(x, z) {
        const n = this._tintNoise;
        const qx = x + (n.fbm(x, z, 2, 0.035, 0.5) - 0.5) * 34, qz = z + (n.fbm(x + 700, z - 300, 2, 0.035, 0.5) - 0.5) * 34;
        let d0 = 1e9;
        const P = this.points, D = this._d || (this._d = new Float32Array(P.length));
        for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i].x - qx, P[i].z - qz); D[i] = d; if (d < d0) d0 = d; }
        const out = this._b || (this._b = []);
        out.length = 0;
        let tot = 0;
        for (let i = 0; i < P.length; i++) { const w = 1 - (D[i] - d0) / 14; if (w > 0) { out.push([P[i].type, w]); tot += w; } }
        for (const o of out) o[1] /= tot;
        return out;
    }

    /**
     * Ground tint at (x,z): the region's base colour, varied per-quad.
     *
     * A single flat colour per region makes large open slopes read as untextured
     * plastic — the terrain mesh is dense enough now that big areas share one
     * exact RGB and the eye reads them as a single surface rather than ground.
     * Three cheap modifiers break it up without any texturing:
     *
     *   - two octaves of noise, one broad (patchiness across a hillside) and one
     *     tight (per-quad grain), so neighbouring triangles differ slightly;
     *   - altitude, cooling and greying the palette toward the tops of ridges;
     *   - slope, exposing brown earth where the ground is too steep to hold turf,
     *     which also makes cliffs read as cliffs rather than tilted lawn.
     */
    groundColorAt(x, z) {
        const base = [0, 0, 0];
        for (const [type, w] of this.blendAt(x, z)) for (let i = 0; i < 3; i++) base[i] += REGION_GROUND_COLOR[type][i] * w;

        // Three scales, because one doesn't read as ground: a wide sweep that
        // gives a whole hillside lighter and darker regions, a mid band for
        // patchiness within that, and a tight per-quad grain so no two adjacent
        // triangles match exactly.
        const sweep = this._tintNoise.fbm(x, z, 2, 0.008, 0.5) - 0.5;
        const patch = this._tintNoise.fbm(x, z, 2, 0.04, 0.5) - 0.5;
        const grain = this._tintNoise.get(x * 0.45, z * 0.45) - 0.5;
        const v = sweep * 60 + patch * 46 + grain * 10;

        let r = base[0] + v, g = base[1] + v * 1.15, b = base[2] + v * 0.8;

        if (this.heightmap) {
            const h = this.heightmap.heightAt(x, z);
            // Above ~28 units the turf thins out: desaturate toward cool grey.
            const alt = Math.max(0, Math.min(1, (h - 46) / 34));
            if (alt > 0) {
                r += (150 - r) * alt * 0.55;
                g += (152 - g) * alt * 0.55;
                b += (146 - b) * alt * 0.55;
            }
            // Steep faces show bare earth rather than grass.
            const slope = this.heightmap.slopeAt(x, z, 2.5);
            const bare = Math.max(0, Math.min(1, (slope - 0.22) / 0.4));
            if (bare > 0) {
                r += (124 - r) * bare * 0.7;
                g += (104 - g) * bare * 0.7;
                b += (80 - b) * bare * 0.7;
            }
        }

        return [
            r < 0 ? 0 : (r > 255 ? 255 : r),
            g < 0 ? 0 : (g > 255 ? 255 : g),
            b < 0 ? 0 : (b > 255 ? 255 : b),
        ];
    }
}
