// An auto-player. It walks through the same input the player uses (and the same evening commands), so the
// tests, the balance table and the title screen's demo all exercise the real rules. Pure, like the rest of js/sim.
//
// botInput(G, bot) returns { x, y, a } during the walk, plus cmd when it wants to go inside; in the evening it
// returns only { cmd }. The caller applies cmd with act().

import { BEACH, PLAYER, BASES, ART } from '../config.js';
import { CREATURE_BY_ID, FIND_BY_ID } from './data/finds.js';
import { wadeLimit, SEAL_ROCK } from './shore.js';
import { visible, sketchable, creatureDist, canAffordBase, craftable, FLEE } from './game.js';

export function makeBot({ demo = false } = {}) {
    return { demo, goal: null, goalT: 0, skip: {}, lastX: 0, lastY: 0, stuckT: 0, dodge: 0, dodgeT: 0, craftedDay: 0, n: 0 };
}

const idle = { x: 0, y: 0, a: false };

function pickGoal(G, bot) {
    const p = G.player;
    const lim = wadeLimit(G.sea);
    let best = null, bs = Infinity;
    for (const it of G.items) {
        if (bot.skip['i' + it.u] || !visible(G, it) || it.y > lim + PLAYER.reach * 0.7) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        const s = d * (G.journal[it.id] ? 1 : 0.35);
        if (s < bs) { bs = s; best = { kind: 'item', u: it.u }; }
    }
    for (const a of G.animals) {
        if (G.journal[a.id] && !bot.demo) continue;
        if (a.drawn || bot.skip['a' + a.a] || !sketchable(G, a)) continue;
        const d = creatureDist(G, a);
        const s = d * 0.3;
        if (s < bs) { bs = s; best = { kind: 'creature', a: a.a }; }
    }
    return best;
}

function resolveGoal(G, goal) {
    if (!goal) return null;
    if (goal.kind === 'item') {
        const it = G.items.find((o) => o.u === goal.u);
        return it && visible(G, it) ? { x: it.x, y: it.y, it } : null;
    }
    const a = G.animals.find((o) => o.a === goal.a);
    if (!a || a.drawn || !sketchable(G, a)) return null;
    const range = CREATURE_BY_ID[a.id].range;
    const p = G.player;
    if (a.id === 'seal') return { x: SEAL_ROCK.x, y: Math.min(SEAL_ROCK.y, wadeLimit(G.sea) - 0.3), a, range };
    // stop outside the distance that would scare it off
    const stand = Math.max(FLEE[a.id] + 0.6, range * 0.6);
    const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy) || 1;
    return { x: a.x + (dx / d) * stand, y: a.y + (dy / d) * stand, a, range };
}

function steer(G, bot, tx, ty, dt) {
    const p = G.player;
    let dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return idle;
    // stuck on a boulder? step sideways for a moment
    const prog = Math.hypot(p.x - bot.lastX, p.y - bot.lastY);
    bot.lastX = p.x; bot.lastY = p.y;
    bot.stuckT = prog < PLAYER.speed * dt * 0.25 ? bot.stuckT + dt : 0;
    if (bot.stuckT > 0.4) { bot.dodge = (bot.n++ % 2) ? 1 : -1; bot.dodgeT = 0.9; bot.stuckT = 0; }
    dx /= d; dy /= d;
    if (bot.dodgeT > 0) {
        bot.dodgeT -= dt;
        const ox = -dy * bot.dodge, oy = dx * bot.dodge;
        dx = ox * 0.9 + dx * 0.3; dy = oy * 0.9 + dy * 0.3;
    }
    const k = d < 0.6 ? Math.max(0.3, d / 0.6) : 1;
    return { x: dx * k, y: dy * k, a: false };
}

export function botInput(G, bot, dt = 1 / 120) {
    if (G.phase === 'evening') return { cmd: eveningCmd(G, bot) };
    const p = G.player;
    if (p.kneel > 0) return idle;

    if (G.clock > 0.95 || bot.home) {
        const dd = Math.hypot(p.x - BEACH.door.x, p.y - BEACH.door.y);
        if (dd < 1.4) return { ...idle, cmd: { type: 'home' } };
        return steer(G, bot, BEACH.door.x, BEACH.door.y, dt);
    }

    bot.goalT += dt;
    let g = resolveGoal(G, bot.goal);
    if (!g || bot.goalT > 25) {
        if (bot.goal && bot.goalT > 25) bot.skip[bot.goal.kind === 'item' ? 'i' + bot.goal.u : 'a' + bot.goal.a] = 1;
        bot.goal = pickGoal(G, bot);
        bot.goalT = 0;
        g = resolveGoal(G, bot.goal);
    }
    if (!g) {
        // nothing in sight: drift toward the rocks if the pools might open later, else go home
        if (!bot.demo && G.clock > 0.8) { bot.home = true; return idle; }
        const tx = G.clock < 0.5 ? 150 : 220;
        return steer(G, bot, tx, 0, dt);
    }
    if (g.it) {
        const d = Math.hypot(g.x - p.x, g.y - p.y);
        if (d < PLAYER.reach * 0.75) return { ...idle, a: true };
        return steer(G, bot, g.x, g.y, dt);
    }
    if (creatureDist(G, g.a) < g.range * 0.85) return { ...idle, a: true };
    return steer(G, bot, g.x, g.y, dt);
}

/** The evening: make one piece from whatever there is most of, then go to bed. */
function eveningCmd(G, bot) {
    if (bot.craftedDay !== G.day) {
        bot.craftedDay = G.day;
        bot.home = false;
        bot.goal = null;
        bot.skip = {};
        const base = ['drift', 'slate', 'wreath'].find((b) => canAffordBase(G, b)) || 'plank';
        const left = { ...G.bag };
        for (const [id, n] of Object.entries(BASES[base].needs)) left[id] -= n;
        const ids = Object.keys(left).filter((id) => craftable(id) && left[id] > 0).sort((a, b) => left[b] - left[a]);
        const parts = [];
        // keep one of everything for the shelf; spend the spares
        for (const id of ids) for (let k = 1; k < left[id] && parts.length < ART.maxParts - 4; k++) parts.push(id);
        if (parts.length >= 3) {
            const n = parts.length;
            return {
                type: 'craft', base,
                parts: parts.map((id, i) => ({ id, x: 0.5 + 0.32 * Math.cos((i / n) * 6.283), y: 0.5 + 0.32 * Math.sin((i / n) * 6.283), r: i * 0.7, s: FIND_BY_ID[id].kind === 'flotsam' ? 1.3 : 1 })),
            };
        }
    }
    return { type: 'sleep' };
}
