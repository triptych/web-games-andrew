// Finding the way: walls and doors, circles against tiles, lines of sight, and two flow fields that lead to the mech.

import { FLOOR, DOOR, navGrid } from './gen.js';
import { objsNear } from './state.js';

/** Radius of the objects that get in the way. Lockers and logs hug the walls and do not. */
export const SOLID = { crate: 0.52, barrel: 0.42, tank: 0.6, chest: 0.6, gen: 1, pod: 0.8, archive: 0.8, med: 0.8, fab: 1, gun: 0.7, npc: 0.6 };

export const passDoor = (d) => (d.lock === 0 || d.unlocked) && !d.seal;         // a door that opens for whoever walks up
export function solidAt(G, x, y) {
    const L = G.L; x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= L.W || y >= L.H) return true;
    const t = L.tile[y * L.W + x];
    if (t === FLOOR) return false;
    if (t === DOOR) return !L.doors[L.doorAt[y * L.W + x]].on;
    return true;
}
/** Push a circle out of walls, machinery and closed doors. Returns true if it touched something. */
export function collide(G, e, r) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
        const x0 = Math.floor(e.x - r), x1 = Math.floor(e.x + r), y0 = Math.floor(e.y - r), y1 = Math.floor(e.y + r);
        let bx = 0, by = 0, best = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            if (!solidAt(G, x, y)) continue;
            const cx = Math.max(x, Math.min(x + 1, e.x)), cy = Math.max(y, Math.min(y + 1, e.y));
            let dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
            if (d >= r) continue;
            if (d < 1e-6) {          // centre inside the tile: out through the nearest side
                const l = e.x - x, t = e.y - y, m = Math.min(l, 1 - l, t, 1 - t);
                if (m === l) { dx = -1; dy = 0; } else if (m === 1 - l) { dx = 1; dy = 0; } else if (m === t) { dx = 0; dy = -1; } else { dx = 0; dy = 1; }
                if (r + m > best) { best = r + m; bx = dx; by = dy; }
            } else if (r - d > best) { best = r - d; bx = dx / d; by = dy / d; }
        }
        if (!best) break;
        e.x += bx * best; e.y += by * best; hit = true;
    }
    return hit;
}
export function move(G, e, dx, dy, r) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.35));
    let hit = false;
    for (let i = 0; i < n; i++) { e.x += dx / n; e.y += dy / n; if (collide(G, e, r)) { hit = true; if (r > 0.3) collide(G, e, r); } }
    return hit;
}
/** Out of crates, machines and the like. */
export function collideObjs(G, e, r, onto) {
    objsNear(G, e.x, e.y, r + 1.1, (o) => {
        const s = SOLID[o.k]; if (!s || (o.k === 'chest' && o.used)) return;
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), min = s + r;
        if (d >= min) return;
        if (onto && onto(o)) return;
        const k = d > 1e-4 ? (min - d) / d : 0, nx = e.x + (d > 1e-4 ? dx * k : min), ny = e.y + dy * k;
        if (solidAt(G, nx, ny)) return;      // several crates at once must not squeeze anybody through a wall
        e.x = nx; e.y = ny;
        if (e.id && d > 1e-4) { const t = (e.id % 2 ? 0.05 : -0.05); e.x -= dy / d * t; e.y += dx / d * t; }     // xenos slide round, they never lean on it for ever
    });
}
/** Can one point see another? Steps through the tiles in between. */
export function los(G, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), n = Math.ceil(d / 0.4);
    for (let i = 1; i < n; i++) if (solidAt(G, ax + (dx * i) / n, ay + (dy * i) / n)) return false;
    return true;
}
/** Walk a ray until something solid; returns the distance covered. */
export function castRay(G, x, y, dx, dy, max) {
    let d = 0; while (d < max) { d += 0.2; if (solidAt(G, x + dx * d, y + dy * d)) return d - 0.2; } return max;
}

function flood(G, ok, seeds, out) {
    const { W } = G.L; out.fill(-1);
    const q = G._tmp && G._tmp.length === out.length ? G._tmp : (G._tmp = new Int32Array(out.length));
    let h = 0, t = 0;
    for (const s of seeds) if (out[s] < 0) { out[s] = 0; q[t++] = s; }
    while (h < t) {
        const c = q[h++], v = out[c] + 1;
        for (const n of [c + 1, c - 1, c + W, c - W]) if (out[n] < 0 && ok(n)) { out[n] = v; q[t++] = n; }
    }
}
/** Distances (in tiles) to the mech, for small and for big bodies. Only redone when it changes tile or a door changes. */
export function fields(G) {
    const L = G.L, m = G.m, W = L.W, tx = m.x | 0, ty = m.y | 0, key = `${tx},${ty},${G.doorV}`;
    if (G._fieldKey === key) return;
    G._fieldKey = key;
    if (!G._small || G._small.length !== L.tile.length) { G._small = new Int16Array(L.tile.length); G._big = new Int16Array(L.tile.length); }
    if (!G._nav) G._nav = navGrid(L);
    const door = (i) => { const d = L.doorAt[i]; return d < 0 || passDoor(L.doors[d]); };
    const small = (i) => (L.tile[i] === FLOOR || L.tile[i] === DOOR) && door(i);
    flood(G, small, [ty * W + tx], G._small);
    const seeds = [];
    for (let r = 0; r < 4 && !seeds.length; r++) for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) { const i = y * W + x; if (G._nav[i] && door(i)) seeds.push(i); }
    flood(G, (i) => G._nav[i] && door(i), seeds, G._big);
}
/** Which way is downhill from here: a unit vector, or null when there is no way. */
export function downhill(G, field, x, y) {
    const W = G.L.W, c = (y | 0) * W + (x | 0), here = field[c];
    let best = here < 0 ? 1e9 : here, bx = 0, by = 0, any = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const v = field[c + dx + dy * W]; if (v === undefined || v < 0) continue;
        if (dx && dy && (field[c + dx] < 0 || field[c + dy * W] < 0)) continue;
        const s = v + (dx && dy ? 0.4 : 0);
        if (s < best) { best = s; bx = dx; by = dy; any = true; }
    }
    if (!any) return null;
    const tx = (x | 0) + bx + 0.5 - x, ty = (y | 0) + by + 0.5 - y, l = Math.hypot(tx, ty) || 1;
    return { x: tx / l, y: ty / l };
}
