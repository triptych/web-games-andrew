// An auto-player. It plays through the same input the player uses, so the tests, the balance
// table and the title screen's attract demo all exercise the real rules. Pure, like the rest of js/sim.
//
// skill 1 plays cleanly; lower skills react late, miss the sweet spot and forget to ollie.

import { ROAD, KINDS, THROW } from '../config.js';

const LANES = ROAD.lanes;

export function makeBot({ skill = 1, seed = 1 } = {}) {
    return { skill, s: (seed * 2654435761) >>> 0, lane: 1, lastB: -9, think: 0, goalX: 0 };
}

// a tiny private generator: the bot must not touch G.rng or the game would change when it is watched
function rand(bot) {
    bot.s = (Math.imul(bot.s, 1664525) + 1013904223) >>> 0;
    return bot.s / 4294967296;
}

export function botInput(G, bot) {
    const p = G.p;
    const out = { x: 0, a: false, b: false };
    if (G.mode !== 'run' && G.mode !== 'boss') return out;
    const look = 8 + 16 * bot.skill;             // how far ahead it reads the road
    const lateReact = (1 - bot.skill) * 15;       // a weaker bot sees a hazard later

    // ---- lane costs
    const cost = [0, 0, 0];
    let jumpNeeded = false;
    for (const h of G.hazards) {
        if (h.dead || h.tel > 0) continue;
        const K = KINDS[h.kind];
        const ahead = h.z - G.dist - K.l;
        if (ahead < -K.l * 2 || ahead > look - lateReact) continue;
        for (let l = 0; l < 3; l++) {
            if (Math.abs(h.x - LANES[l]) > K.w + 0.9) continue;
            let c;
            if (h.kind === 'ramp') c = bot.skill > 0.7 ? -1.5 : 0.5;
            else if (h.kind === 'oil') c = 7;
            else if (K.low) c = bot.skill > 0.45 ? 3 : 14;
            else c = 120;
            cost[l] += c / (Math.max(0, ahead) * 0.25 + 1);
        }
        if (K.low && !K.flat && Math.abs(h.x - p.x) < K.w + 0.5 && ahead > 0.4 && ahead < 3.6 + G.speed * 0.05) jumpNeeded = true;
    }
    for (const q of G.pickups) {
        if (q.got) continue;
        const ahead = q.z - G.dist;
        if (ahead < 1 || ahead > look * 0.8) continue;
        const l = LANES.indexOf(q.x);
        if (l < 0) continue;
        const w = q.kind === 'box' ? (G.ammo < 6 ? 7 : 3) : q.kind === 'heart' ? (G.hearts < 3 ? 6 : 2) : 0.8;
        cost[l] -= (w * bot.skill) / (ahead * 0.12 + 1);
    }

    // ---- boss fight: stay in line with the van and out of the warned lanes
    if (G.mode === 'boss') {
        const b = G.boss;
        if (!b) return out;
        const danger = [0, 0, 0];
        for (const w of b.warns || []) danger[LANES.indexOf(w.x)] += 5 / (w.t + 0.3);
        for (const h of G.hazards) {
            if (h.dead) continue;
            const ahead = h.z - G.dist;
            if (ahead < -2 || ahead > 40) continue;
            const l = LANES.indexOf(h.x);
            if (l >= 0) danger[l] += (KINDS[h.kind].low ? 3 : 20) / (Math.max(0, ahead) * 0.15 + 1);
        }
        let best = 1, bc = Infinity;
        for (let l = 0; l < 3; l++) {
            const c = danger[l] * 3 + Math.abs(LANES[l] - b.x) * 0.8 + Math.abs(LANES[l] - p.x) * 0.15;
            if (c < bc) { bc = c; best = l; }
        }
        const here = Math.max(0, Math.min(2, Math.round((p.x + ROAD.laneW) / ROAD.laneW)));
        const tx = danger[here] < 0.6 && Math.abs(p.x - b.x) < ROAD.laneW * 0.7 ? p.x : LANES[best];
        out.x = Math.max(-1, Math.min(1, (tx - p.x) * 3));
        if (b.state === 'fight' && p.cd <= 0 && Math.abs(p.x - b.x) < 1.3 && rand(bot) < 0.3 + 0.7 * bot.skill) out.a = true;
        if (jumpNeeded && p.h <= 0 && rand(bot) < bot.skill) out.b = true;
        return out;
    }

    // ---- road: lane choice with a little stickiness so it does not dither
    const here = Math.max(0, Math.min(2, Math.round((p.x + ROAD.laneW) / ROAD.laneW)));
    let best = here, bc = Infinity;
    for (let l = 0; l < 3; l++) {
        const c = cost[l] + Math.abs(l - here) * 0.9 + (l === 1 ? -0.05 : 0);
        if (c < bc) { bc = c; best = l; }
    }
    bot.lane = best;
    out.x = Math.max(-1, Math.min(1, (LANES[best] - p.x) * 3));

    if (jumpNeeded && p.h <= 0 && rand(bot) < 0.35 + 0.65 * bot.skill) out.b = true;
    // a trick in the air
    if (p.h > 1.5 && !p.tricked && p.air > 0.25 && bot.skill > 0.6) out.b = true;

    // ---- throw at the nearest ordered doorstep once it is in the sweet spot
    if (G.ammo > 0 && p.cd <= 0) {
        const lo = THROW.sweetLo + (1 - bot.skill) * 6 * (rand(bot) - 0.4);
        for (const h of G.houses) {
            if (!h.want || h.done || h.claimed || h.missed) continue;
            const ahead = h.z - G.dist;
            if (ahead >= lo && ahead <= THROW.sweetHi + 3 && ahead >= THROW.minAhead) { out.a = true; break; }
        }
    }
    return out;
}
