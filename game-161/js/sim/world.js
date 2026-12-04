// Island generation. Pure and stateless (hash noise), so a seed always draws the same sea.

import { hash3 } from '../rng.js';
import { T } from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Fill the sea with a tiny player volcano at the centre and (optionally) the rival's crater out at sea. */
export function genWorld(seed, n, rivalOn) {
    const t = new Array(n * n).fill(T.SEA);
    const h = new Array(n * n).fill(0);
    const cx = Math.floor(n / 2), cy = Math.floor(n / 2);
    const ang = hash3(seed, 7, 1) * Math.PI * 2;
    const rd = n * 0.34;
    const rx = clamp(Math.round(cx + Math.cos(ang) * rd), 4, n - 5);
    const ry = clamp(Math.round(cy + Math.sin(ang) * rd), 4, n - 5);

    const blob = (x0, y0, rings, salt) => {
        for (let y = y0 - 5; y <= y0 + 5; y++) for (let x = x0 - 5; x <= x0 + 5; x++) {
            if (x < 0 || y < 0 || x >= n || y >= n) continue;
            const d = Math.hypot(x - x0, y - y0) + (hash3(seed, x, y + salt) - 0.5) * 0.9;
            for (const [maxD, terrain, height] of rings) {
                if (d < maxD) { t[y * n + x] = terrain; h[y * n + x] = height; break; }
            }
        }
    };
    // [outer distance, terrain, height]: a crater, a steep cone, a gentle ring, then beach
    blob(cx, cy, [[0.8, T.LAVA, 5], [1.6, T.ROCK, 4], [2.3, T.ROCK, 2], [3.3, T.SAND, 1]], 0);
    if (rivalOn) blob(rx, ry, [[1.0, T.LAVA, 5], [2.0, T.ROCK, 4], [2.9, T.ROCK, 2]], 99);
    // the very centre is always lava, whatever the noise did
    t[cy * n + cx] = T.LAVA; h[cy * n + cx] = 5;
    if (rivalOn) { t[ry * n + rx] = T.LAVA; h[ry * n + rx] = 5; }
    return { t, h, crater: { x: cx, y: cy }, rivalAt: rivalOn ? { x: rx, y: ry } : null };
}
