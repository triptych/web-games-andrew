// The shape of the beach and the movement of the sea, as plain functions of position and time.
// Pure. The view runs the same formulas in GLSL (view/shaders.js), so the foam you see is the water the
// sim thinks is touching your feet. Change one, change the other.

import { BEACH, TIDE, SWASH, WADE } from '../config.js';
import { makeRng } from '../rng.js';

const TAU = Math.PI * 2;

/** Height of the sand at (x, y), before the view's small ripples. */
export function ground(x, y) {
    const base = -BEACH.slope * y;
    if (y >= BEACH.duneToe) return base;
    const d = BEACH.duneToe - y;                        // metres into the dunes
    return -BEACH.slope * BEACH.duneToe + d * 0.2 + d * d * 0.012;
}

/** Sea level (m) at a point in the day. clock runs 0..1 over the walk; half a tide cycle per walk. */
export function seaLevel(tidePhase, clock) {
    return TIDE.amp * Math.cos(TAU * (tidePhase + 0.5 * clock));
}

/** Where the still water meets the sand (y). */
export const waterline = (sea) => -sea / BEACH.slope;

/** The deepest point (largest y) the player will wade to. */
export const wadeLimit = (sea) => waterline(sea) + WADE.depth / BEACH.slope;

/**
 * The swash: each wave runs up the sand quickly and slides back slowly, a little past the still line.
 * The front is oblique and gently curved along the shore. Every wave has its own size (n is its number).
 * Returns { n, p, amp, run }: run = metres the water reaches landward of the still water line.
 * GLSL twin: swash() in view/shaders.js.
 */
export function swash(x, t) {
    const ph = (t + 3.2 * Math.sin(x * 0.019) + x * 0.011) / SWASH.period;
    const n = Math.floor(ph);
    const p = ph - n;
    const amp = waveAmp(n);
    let s;
    if (p < SWASH.rise) s = Math.sin((p / SWASH.rise) * Math.PI * 0.5);
    else {
        const q = (p - SWASH.rise) / (1 - SWASH.rise);
        s = 1 - (1 + SWASH.back) * q * q * (3 - 2 * q);
    }
    return { n, p, amp, run: SWASH.runup * amp * s };
}

/** A wave's size: the sets come in sevens or so, with a big one now and then. */
export function waveAmp(n) {
    return 0.74 + 0.26 * Math.sin(n * 2.39996 + 1.3) * Math.cos(n * 0.61);
}

/** The highest any wave reaches above the still line (for the wet sand and the wrack line). */
export const MAX_RUN = SWASH.runup * 1.0;

/** y of the water's edge at x right now. */
export const edgeY = (x, t, sea) => waterline(sea) - swash(x, t).run;

// ------------------------------------------------------------------ the rocky point
// Fixed for every game (a place, not a seed): boulders block the way, tide pools sit between them.
function buildRocks() {
    const r = makeRng(1810);
    const boulders = [];
    const pools = [];
    const { x0, x1 } = BEACH.rocks;
    for (let i = 0; i < 26; i++) {
        const x = x0 + 6 + r() * (x1 - x0 - 4);
        const y = -9 + r() * 22 + (x - x0) * 0.12;
        const rad = 0.7 + r() * r() * 2.4;
        boulders.push({ x: +x.toFixed(2), y: +y.toFixed(2), r: +rad.toFixed(2), h: +(0.5 + rad * 0.7).toFixed(2) });
    }
    // the seal's rock, out past the wading line
    boulders.push({ x: 247, y: 16.5, r: 3.4, h: 1.9, seal: true });
    for (let i = 0; i < 6; i++) {
        const x = x0 + 9 + i * 7 + r() * 3;
        const y = -1.5 + r() * 6.5;
        pools.push({ x: +x.toFixed(2), y: +y.toFixed(2), r: +(1.2 + r() * 0.8).toFixed(2) });
    }
    // boulders never sit in a pool
    return { boulders: boulders.filter((b) => b.seal || pools.every((p) => Math.hypot(p.x - b.x, p.y - b.y) > p.r + b.r + 0.8)), pools };
}
export const ROCKS = buildRocks();
export const SEAL_ROCK = ROCKS.boulders.find((b) => b.seal);

/** Is a pool above the water right now (its things can be seen and reached)? */
export function poolExposed(pool, sea, margin) {
    return pool.y + margin < waterline(sea);
}

/** Push a circle of radius rad out of the boulders and the hut. Returns the new {x, y}. */
export function collide(x, y, rad) {
    // the hut and its steps: boxes that reach back into the dunes
    for (const b of BEACH.blocks) {
        if (x > b.x0 - rad && x < b.x1 + rad && y < b.y + rad) {
            const up = b.y + rad - y, left = x - (b.x0 - rad), right = b.x1 + rad - x;
            const m = Math.min(up, left, right);
            if (m === up) y = b.y + rad; else if (m === left) x = b.x0 - rad; else x = b.x1 + rad;
        }
    }
    for (const b of ROCKS.boulders) {
        const dx = x - b.x, dy = y - b.y;
        const d = Math.hypot(dx, dy);
        const min = b.r + rad;
        if (d < min) {
            if (d < 1e-6) { x = b.x + min; continue; }
            x = b.x + (dx / d) * min;
            y = b.y + (dy / d) * min;
        }
    }
    return { x, y };
}

/** Can a body of radius rad stand at (x, y)? (Inside the boulders, no.) */
export function clearOfRocks(x, y, rad) {
    if (BEACH.blocks.some((b) => x > b.x0 - rad && x < b.x1 + rad && y < b.y + rad)) return false;
    return ROCKS.boulders.every((b) => Math.hypot(x - b.x, y - b.y) >= b.r + rad);
}

/** Hour of the day, as text: 8.5 → "8:30 am". */
export function clockText(hour) {
    const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
    const hh = ((h + 11) % 12) + 1;
    return `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** The low point of the tide during a walk, as { clock, sea } (for the morning tide table). */
export function lowTide(tidePhase) {
    let best = { clock: 0, sea: Infinity };
    for (let c = 0; c <= 1.0001; c += 0.01) {
        const s = seaLevel(tidePhase, c);
        if (s < best.sea) best = { clock: c, sea: s };
    }
    return best;
}
