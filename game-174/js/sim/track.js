// The road of one leg: a ribbon sampled every ROAD.seg metres. Pure and seeded.
//
// Each sample has the road's curvature k (1/m, + bends right), heading h (radians; forward is
// (sin h, cos h) in world x/z), centre x/z, height y and the bank. The same edge always makes the
// same road: the seed is the world seed mixed with the edge id.

import { ROAD } from '../config.js';
import { makeRng, mix } from '../rng.js';

const STYLE = {
    // straightness: chance a stretch is straight; bend: max curvature; hills: height amplitude (m)
    ruins: { straight: 0.55, bend: 1 / 70, hills: 1.2 },
    coast: { straight: 0.3, bend: 1 / 55, hills: 3.5 },
    forest: { straight: 0.25, bend: 1 / 50, hills: 4 },
    desert: { straight: 0.6, bend: 1 / 110, hills: 6 },
    wastes: { straight: 0.5, bend: 1 / 90, hills: 2.5 },
    choir: { straight: 0.7, bend: 1 / 120, hills: 0.8 },
};

export function makeTrack(seed, length, biome) {
    const rng = makeRng(mix(seed, 77));
    const st = STYLE[biome] || STYLE.wastes;
    const n = Math.ceil(length / ROAD.seg) + 1;
    const k = new Float32Array(n), h = new Float32Array(n), x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n);
    let target = 0, left = 0, cur = 0;
    const p1 = rng() * 6.28, p2 = rng() * 6.28, f1 = rng.range(0.004, 0.008), f2 = rng.range(0.011, 0.02);
    for (let i = 0; i < n; i++) {
        const s = i * ROAD.seg;
        if (left <= 0) {
            left = rng.range(70, 240);
            target = rng() < st.straight ? 0 : (rng() < 0.5 ? -1 : 1) * rng.range(0.35, 1) * st.bend;
            // the first and last 120 m are gentle: you leave a gate and arrive at one
            if (s < 120 || s > length - 160) target *= 0.2;
        }
        left -= ROAD.seg;
        cur += (target - cur) * 0.08;
        k[i] = cur;
        if (i > 0) {
            h[i] = h[i - 1] + k[i - 1] * ROAD.seg;
            x[i] = x[i - 1] + Math.sin(h[i - 1]) * ROAD.seg;
            z[i] = z[i - 1] + Math.cos(h[i - 1]) * ROAD.seg;
        }
        const fade = Math.min(1, s / 150, (length - s) / 150);
        y[i] = (Math.sin(s * f1 + p1) * 0.65 + Math.sin(s * f2 + p2) * 0.35) * st.hills * Math.max(0, fade);
    }
    return { seed, length, biome, n, k, h, x, z, y };
}

/** Interpolated road frame at distance s: { x, z, y, h, k }. */
export function frameAt(T, s) {
    const f = Math.max(0, Math.min(T.n - 1.001, s / ROAD.seg));
    const i = Math.floor(f), t = f - i;
    return {
        x: T.x[i] + (T.x[i + 1] - T.x[i]) * t,
        z: T.z[i] + (T.z[i + 1] - T.z[i]) * t,
        y: T.y[i] + (T.y[i + 1] - T.y[i]) * t,
        h: T.h[i] + (T.h[i + 1] - T.h[i]) * t,
        k: T.k[i] + (T.k[i + 1] - T.k[i]) * t,
    };
}

export function curvAt(T, s) {
    const f = Math.max(0, Math.min(T.n - 1.001, s / ROAD.seg));
    const i = Math.floor(f), t = f - i;
    return T.k[i] + (T.k[i + 1] - T.k[i]) * t;
}

/** World position of road coordinates (s along, d to the right). */
export function toWorld(T, s, d, up = 0) {
    const F = frameAt(T, s);
    return { x: F.x + Math.cos(F.h) * d, z: F.z - Math.sin(F.h) * d, y: F.y + up, h: F.h };
}
