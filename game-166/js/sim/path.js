// Paths for click-to-move: the way from Wick to a point, over tiles already seen. Pure.
//
// The mouse controller (js/mouse.js) asks for a path when a click lands somewhere, and steers along it by
// feeding the sim the same { x, y } a stick would. Only explored tiles are searched, so a click into the
// dark can't find a way the player hasn't uncovered: it walks to the nearest known spot instead.

import { PLAYER } from '../config.js';
import { T, W, H, idx, tileAt } from './dungeon.js';
import { blocked } from './world.js';

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/** Can Wick walk on this tile, and has the player seen it? */
function open(G, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const i = idx(x, y);
    return G.run.map.tiles[i] === T.FLOOR && G.run.seen[i] !== 0;
}

/**
 * The way from Wick to (tx, ty): tile centres to walk through, ending on the exact point when it can be
 * stood on. If the point can't be reached (a wall, a chasm, the dark), the path ends on the reachable tile
 * nearest to it. Returns { pts: [{x, y}], exact } where exact says the goal itself was reached;
 * null when Wick is somewhere the search can't start (in the air over a chasm).
 */
export function findPath(G, tx, ty) {
    const p = G.p;
    const sx = Math.floor(p.x), sy = Math.floor(p.y);
    const gx = Math.floor(tx), gy = Math.floor(ty);
    // Dijkstra over 8 directions; no cutting a corner past a wall
    // Float64: a Float32 store rounds a diagonal's cost down, and the c > cost[i] check would then skip the tile
    const cost = new Float64Array(W * H).fill(Infinity);
    const from = new Int32Array(W * H).fill(-1);
    const start = idx(sx, sy);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return null;
    cost[start] = 0;
    // a small binary heap of [cost, index]
    const heap = [[0, start]];
    const push = (c, i) => {
        heap.push([c, i]);
        let k = heap.length - 1;
        while (k > 0) { const up = (k - 1) >> 1; if (heap[up][0] <= heap[k][0]) break; [heap[up], heap[k]] = [heap[k], heap[up]]; k = up; }
    };
    const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
            heap[0] = last;
            let k = 0;
            for (;;) {
                const l = k * 2 + 1, r = l + 1;
                let m = k;
                if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                if (m === k) break;
                [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
            }
        }
        return top;
    };
    let best = start, bestD = Math.hypot(sx + 0.5 - tx, sy + 0.5 - ty);
    while (heap.length) {
        const [c, i] = pop();
        if (c > cost[i]) continue;
        const x = i % W, y = (i / W) | 0;
        const d = Math.hypot(x + 0.5 - tx, y + 0.5 - ty);
        if (d < bestD - 1e-6) { bestD = d; best = i; }
        if (x === gx && y === gy) { best = i; break; }
        for (const [dx, dy, w] of DIRS) {
            const nx = x + dx, ny = y + dy;
            if (!open(G, nx, ny)) continue;
            if (dx && dy && (!open(G, x + dx, y) || !open(G, x, y + dy))) continue;
            const j = idx(nx, ny), nc = c + w;
            if (nc < cost[j]) { cost[j] = nc; from[j] = i; push(nc, j); }
        }
    }
    const tiles = [];
    for (let i = best; i !== -1 && i !== start; i = from[i]) tiles.push(i);
    tiles.reverse();
    const pts = tiles.map((i) => ({ x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 }));
    const exact = best === idx(gx, gy) && tileAt(G.run.map, tx, ty) === T.FLOOR && !blocked(G.run.map, tx, ty, PLAYER.radius);
    if (exact) { if (pts.length) pts[pts.length - 1] = { x: tx, y: ty }; else pts.push({ x: tx, y: ty }); }
    return { pts, exact, end: pts.length ? pts[pts.length - 1] : { x: p.x, y: p.y } };
}

/** Can a circle of radius r slide straight from a to b without touching a wall or a chasm? */
export function clearWalk(map, ax, ay, bx, by, r = PLAYER.radius) {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(d / 0.2));
    for (let i = 1; i <= n; i++) if (blocked(map, ax + (bx - ax) * i / n, ay + (by - ay) * i / n, r)) return false;
    return true;
}
