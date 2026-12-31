// An auto-player for the tests, the balance table and the title screen. It uses the same calls as the player: pick a
// ball, aim, set the hook, throw. It picks the spot with the most brick above it that the ball can reach. Pure.

import { setAim, setHook, setBall, bowl, laneEnv, has } from './game.js';
import { solveAngle, track } from './lane.js';
import { CELL } from '../config.js';

const VALUE = { a: 1, b: 1, s: 1.6, t: 4, p: 1, '=': 1.4 };

/** How much stands on a strip of the floor around x. */
function worth(G, x, reach) {
    let sum = 0;
    for (const b of G.bricks) { const d = Math.max(0, Math.abs(b.x - x) - (b.w - CELL.w) / 2); if (d < reach) sum += VALUE[b.k] * (1 - (d / reach) * 0.5) * (b.y < 1 ? 1.3 : 1); }
    return sum;
}

export function plan(G, { skill = 1, rng = null } = {}) {
    const n = G.bricks.length, env = laneEnv(G);
    const steel = G.bricks.filter((b) => b.k === 's').length;
    let id = 'classic';
    if (n > 5) id = ['blast', steel > 1 ? 'heavy' : 'split', 'split', 'heavy'].find((k) => has(G, k)) || 'classic';
    const reach = { classic: 1.3, heavy: 1.6, blast: 2.4, split: 2.6 }[id];
    let best = null;
    for (let x = -5; x <= 5; x += 0.25) for (const hook of [0, -0.5, 0.5, -1, 1]) {
        if (!G.bricks.some((b) => b.y < 1.2 && Math.abs(b.x - x) < b.w / 2 + 0.3)) break;      // a gap: the ball would sail through
        const a = solveAngle(x, hook, id, env), t = track(a, hook, 0.94, id, env, G.clock);
        if (!t.ok || t.hit || Math.abs(t.x - x) > 0.4) continue;
        const v = worth(G, x, reach) - Math.abs(hook) * 0.1;
        if (!best || v > best.v) best = { x, hook, v };
        if (hook === 0) break;                  // straight on is open: no need to bend it
    }
    if (!best) return null;                     // a gate is in the way: wait
    const miss = rng ? (rng() - 0.5) * 2 * (1 - skill) * 3 : 0;
    return { id, x: best.x + miss, hook: best.hook, power: rng ? 1 - rng() * (1 - skill) : 0.97 };
}

/** Play one step's worth: throws when it can. Returns true when it threw. */
export function botThrow(G, opts) {
    if (G.phase !== 'aim' || G.over) return false;
    const p = plan(G, opts); if (!p) return false;
    setBall(G, p.id); setHook(G, p.hook); setAim(G, p.x);
    return bowl(G, p.power);
}
