// SAGEBOUND — tap to walk (1.1.0). Turns a tap on the picture into a walk: which tile, villager, door or monster was
// meant, and the next step toward it. It only reads G; ui.js takes the steps through act(), one at a time, so a walk is
// the same as pressing the d-pad and the sim needs to know nothing about it.

import { HEARTHMERE, HEARTH_W, HEARTH_H, DOORS, TOWN_BLOCK } from '../sim/data/regions.js';
import { T, walkable, bfs } from '../sim/dungeon.js';

/** Tiles a walk never crosses by itself: they hurt, slow, carry or ask something. Tapping one of them still goes to it. */
const CARE = new Set([T.THORN, T.LAVA, T.SAND, T.CURRENT, T.RUNE, T.RESET, T.UP, T.DOWN]);
/** Things to bump into: a walk ends beside them with one more step at them. */
const USE = new Set([T.LOCK, T.GATE, T.BRAZIER, T.TABLET, T.LEVER, T.RIDDLE, T.ALTAR, T.CRYSTAL, T.GATHER, T.SPRING, T.SHELF, T.SEALED, T.WATER, T.CHASM, T.BRAMBLE, T.MAGMA, T.DEEPSAND]);
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The place as the walker sees it: its size, the hero, where one may stand and what is worth bumping into. */
function ground(G) {
    if (G.dun) {
        const D = G.dun, vis = new Set(D.vis), seen = (x, y) => x >= 0 && y >= 0 && x < D.w && y < D.h && !!D.seen[y * D.w + x];
        const mon = (x, y) => D.mons.find((m) => m.x === x && m.y === y && vis.has(y * D.w + x));
        const stand = (x, y) => seen(x, y) && walkable(G, D, x, y) && !D.boulders.some((b) => b[0] === x && b[1] === y);
        const safe = (x, y) => stand(x, y) && !CARE.has(D.t[y * D.w + x]) && !mon(x, y) && !D.traps.some((t) => t.seen && !t.done && t.x === x && t.y === y);
        return { w: D.w, h: D.h, x: D.px, y: D.py, face: D.face, stand, safe, seen, mon, use: (x, y) => seen(x, y) && !stand(x, y) && (USE.has(D.t[y * D.w + x]) || D.boulders.some((b) => b[0] === x && b[1] === y)) };
    }
    const at = (x, y) => HEARTHMERE[y]?.[x] ?? 't', npc = (x, y) => G.npcs.find((n) => n.x === x && n.y === y);
    const stand = (x, y) => !TOWN_BLOCK.has(at(x, y)) && !npc(x, y);
    return { w: HEARTH_W, h: HEARTH_H, x: G.pos.x, y: G.pos.y, face: G.pos.face, stand, safe: stand, seen: () => true, npc, use: (x, y) => !!npc(x, y) || !!DOORS[at(x, y)] || at(x, y) === 'f' };
}

/**
 * What a tap at `hit` means ({ x, y, px, py }: the tile and the map pixel, door: the letter of the building under it).
 * Returns { x, y } for a place, { npc } or { mon } for someone who may move, or null when there is no way there at all.
 */
export function target(G, hit) {
    const A = ground(G);
    let { x, y } = hit;
    if (G.dun) {
        const D = G.dun;
        // a monster or a tall thing reaches into the tile above its feet
        for (const yy of [y, y + 1]) { const m = A.mon(x, yy); if (m) return { mon: m.id }; }
        const below = D.t[(y + 1) * D.w + x];
        if (A.seen(x, y + 1) && (below === T.CRYSTAL || below === T.ALTAR)) y++;
    } else {
        for (const n of G.npcs) { const cx = n.x * 16 + 8, foot = n.y * 16 + 16; if (Math.abs(hit.px - cx) < 10 && hit.py > foot - 26 && hit.py < foot + 3) return { npc: n.id }; }
        const at = (a, b) => HEARTHMERE[b]?.[a];
        if (hit.door) { for (let b = 0; b < HEARTH_H; b++) { const a = HEARTHMERE[b].indexOf(hit.door); if (a >= 0) return { x: a, y: b }; } }
        if (at(x, y + 1) === 'F') y++;
        if (y >= HEARTH_H - 3 && Math.abs(x - 23.5) < 3) { x = x < 24 ? 23 : 24; y = HEARTH_H - 2; }
        if (at(x, y) === '~') for (let b = y - 2; b <= y + 2; b++) for (let a = x - 2; a <= x + 2; a++) if (at(a, b) === 'D') return { x: a, y: b };
    }
    if (x === A.x && y === A.y) return null;
    if (next(G, { x, y })) return { x, y };
    // nothing to stand on there (a wall, the dark, a pond): the nearest place that can be reached
    const d = bfs(A.w, A.h, A.safe, A.x, A.y);
    const here = Math.hypot(A.x - x, A.y - y);
    let best = null, bd = here - 0.01;
    for (let i = 0; i < d.length; i++) {
        if (d[i] < 1) continue;
        const q = Math.hypot((i % A.w) - x, ((i / A.w) | 0) - y) + d[i] * 0.001;
        if (q < bd) { bd = q; best = { x: i % A.w, y: (i / A.w) | 0 }; }
    }
    return best;
}

/** Where a target is now, or null once it is gone. */
export function spot(G, goal) {
    if (goal.npc) { const n = G.npcs.find((q) => q.id === goal.npc); return n ? { x: n.x, y: n.y } : null; }
    if (goal.mon !== undefined) { const m = G.dun?.mons.find((q) => q.id === goal.mon); return m && G.dun.vis.includes(m.y * G.dun.w + m.x) ? { x: m.x, y: m.y } : null; }
    return { x: goal.x, y: goal.y };
}

/** The next step toward a target: { dx, dy, last }, or null when there, or when no way leads there. */
export function next(G, goal) {
    const A = ground(G), g = spot(G, goal);
    if (!g || (g.x === A.x && g.y === A.y) || !A.seen(g.x, g.y)) return null;
    const bump = goal.npc || goal.mon !== undefined || A.use(g.x, g.y);
    if (!bump && !A.stand(g.x, g.y)) return null;
    // distances from the goal; the goal itself may be anything
    const d = bfs(A.w, A.h, (x, y) => (x === A.x && y === A.y) || A.safe(x, y), g.x, g.y);
    const here = d[A.y * A.w + A.x];
    if (here < 1) return null;
    // keep going the way the hero faces when it is as short, so a walk has few corners
    for (const [dx, dy] of [DIRS[A.face], ...DIRS].filter(Boolean)) {
        const x = A.x + dx, y = A.y + dy;
        if (x < 0 || y < 0 || x >= A.w || y >= A.h || d[y * A.w + x] !== here - 1) continue;
        if (here > 1 && !A.safe(x, y)) continue;
        return { dx, dy, last: here === 1 };
    }
    return null;
}

/** A pressed in the field: the way to whatever the hero faces, or failing that stands beside, or null. */
export function beside(G) {
    const A = ground(G);
    for (const [dx, dy] of [DIRS[A.face], ...DIRS].filter(Boolean)) if (A.use(A.x + dx, A.y + dy) || A.mon?.(A.x + dx, A.y + dy)) return { dx, dy };
    return null;
}
/** The monsters in sight, as one string: a walk stops when a new one appears. */
export const watch = (G) => (G.dun ? G.dun.mons.filter((m) => G.dun.vis.includes(m.y * G.dun.w + m.x)).map((m) => m.id) : []);
