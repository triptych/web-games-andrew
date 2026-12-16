// WYRM ROM — the filesystem dungeons. Pure: a floor is generated from a seed, and the turn rules only read and
// write the floor and the game state handed to them. No DOM, no clock, no Math.random.
//
// A floor is a square grid of '#' (wall) and '.' (floor), a perfect maze carved on odd cells with some walls knocked
// out for loops and a few small rooms. You start on the up ladder ('<' in the item list as kind 'up'); the stairs down
// are the floor cell farthest from it, or on a region's last floor, the boss stands there.

import { makeRng } from '../rng.js';
import { DUNGEON } from '../config.js';
import { REGIONS, ENEMIES, BOSSES, EL_IDS } from './data.js';

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const DIR_NAMES = ['north', 'east', 'south', 'west'];

export const wall = (D, x, y) => x < 0 || y < 0 || x >= D.n || y >= D.n || D.grid[y * D.n + x] === '#';
export const itemAt = (D, x, y) => D.items.find((it) => it.x === x && it.y === y) || null;
export const foeAt = (D, x, y) => D.foes.find((f) => f.x === x && f.y === y && f.hp > 0) || null;

/** Breadth-first distances from (x, y) over floor cells. -1 = unreachable. */
export function distances(D, x, y) {
    const d = new Int16Array(D.n * D.n).fill(-1);
    const q = [x + y * D.n];
    d[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
        const c = q[i], cx = c % D.n, cy = (c / D.n) | 0;
        for (let k = 0; k < 4; k++) {
            const nx = cx + DX[k], ny = cy + DY[k];
            if (wall(D, nx, ny)) continue;
            const ni = nx + ny * D.n;
            if (d[ni] < 0) { d[ni] = d[c] + 1; q.push(ni); }
        }
    }
    return d;
}

/** The first step (a direction 0-3) of a shortest path from (x, y) to (tx, ty), or -1. block(x, y) marks cells to avoid. */
export function stepToward(D, x, y, tx, ty, block = null) {
    const d = distances(D, tx, ty);
    let best = -1, bd = d[x + y * D.n];
    if (bd < 0) return -1;
    for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (wall(D, nx, ny)) continue;
        const v = d[nx + ny * D.n];
        if (v >= 0 && v < bd && !(block && block(nx, ny))) { bd = v; best = k; }
    }
    return best;
}

/** Make floor `floor` of region index `ri`. opts.want: permanent items the player still lacks for this floor. */
export function makeFloor(seed, ri, floor, opts = {}) {
    const R = REGIONS[ri];
    const rng = makeRng(seed);
    const n = DUNGEON.size(ri, floor);
    const g = new Array(n * n).fill('#');
    const set = (x, y) => { g[y * n + x] = '.'; };

    // recursive backtracker on odd cells
    const cells = [];
    const sx = 1 + 2 * rng.int(0, (n - 3) / 2), sy = 1 + 2 * rng.int(0, (n - 3) / 2);
    const visited = new Set([sx + ',' + sy]);
    const stack = [[sx, sy]];
    set(sx, sy);
    while (stack.length) {
        const [cx, cy] = stack[stack.length - 1];
        const opts4 = [];
        for (let k = 0; k < 4; k++) {
            const nx = cx + DX[k] * 2, ny = cy + DY[k] * 2;
            if (nx > 0 && ny > 0 && nx < n - 1 && ny < n - 1 && !visited.has(nx + ',' + ny)) opts4.push(k);
        }
        if (!opts4.length) { stack.pop(); continue; }
        const k = rng.pick(opts4);
        const nx = cx + DX[k] * 2, ny = cy + DY[k] * 2;
        set(cx + DX[k], cy + DY[k]); set(nx, ny);
        visited.add(nx + ',' + ny);
        stack.push([nx, ny]);
        cells.push([nx, ny]);
    }
    // loops: knock out some inner walls that sit between two floor cells
    for (let y = 1; y < n - 1; y++) {
        for (let x = 1; x < n - 1; x++) {
            if (g[y * n + x] !== '#') continue;
            const h = g[y * n + x - 1] === '.' && g[y * n + x + 1] === '.';
            const v = g[(y - 1) * n + x] === '.' && g[(y + 1) * n + x] === '.';
            if ((h || v) && rng() < 0.09) set(x, y);
        }
    }
    // a few small rooms
    const rooms = 1 + Math.floor(n / 10);
    for (let i = 0; i < rooms; i++) {
        const rx = 1 + 2 * rng.int(0, (n - 5) / 2), ry = 1 + 2 * rng.int(0, (n - 5) / 2);
        for (let y = ry; y < ry + 3; y++) for (let x = rx; x < rx + 3; x++) set(x, y);
    }

    const D = {
        ri, floor, n, grid: g.join(''), x: 0, y: 0, dir: 0,
        items: [], foes: [], seen: new Array(n * n).fill(0),
        last: floor === R.floors - 1, boss: null,
    };
    // the start: a dead end if there is one, so the first view is a corridor
    const floorCells = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (g[y * n + x] === '.') floorCells.push([x, y]);
    const deadEnds = floorCells.filter(([x, y]) => [0, 1, 2, 3].filter((k) => !wall(D, x + DX[k], y + DY[k])).length === 1);
    const [stx, sty] = rng.pick(deadEnds.length ? deadEnds : floorCells);
    D.x = stx; D.y = sty;
    D.dir = [0, 1, 2, 3].find((k) => !wall(D, stx + DX[k], sty + DY[k]));
    D.items.push({ x: stx, y: sty, kind: 'up' });

    const dist = distances(D, stx, sty);
    let far = null, fd = -1;
    for (const [x, y] of floorCells) if (dist[x + y * n] > fd) { fd = dist[x + y * n]; far = [x, y]; }
    if (D.last) {
        const B = BOSSES[R.boss];
        D.boss = R.boss;
        D.foes.push({ id: 'b', type: R.boss, boss: true, x: far[0], y: far[1], hp: B.hp, max: B.hp, frozen: 0, awake: false, slow: 0 });
    } else {
        D.items.push({ x: far[0], y: far[1], kind: 'down' });
    }

    // free cells for loot and monsters, nearest first is never used: shuffle deterministically
    const used = new Set([stx + ',' + sty, far[0] + ',' + far[1]]);
    const free = floorCells.filter(([x, y]) => !used.has(x + ',' + y) && dist[x + y * n] > 0);
    for (let i = free.length - 1; i > 0; i--) { const j = rng.int(0, i); [free[i], free[j]] = [free[j], free[i]]; }
    const take = (minDist = 0) => {
        const i = free.findIndex(([x, y]) => dist[x + y * n] >= minDist);
        return i < 0 ? null : free.splice(i, 1)[0];
    };
    const put = (kind, extra = {}, minDist = 0) => {
        const c = take(minDist) || take(0);
        if (c) D.items.push({ x: c[0], y: c[1], kind, ...extra });
    };

    for (const w of opts.want || []) put(w, {}, 3);
    put('cage', {}, 4);                                         // a Bitling to rescue on every floor
    const chests = 1 + (rng() < 0.5 ? 1 : 0) + (n > 20 ? 1 : 0);
    for (let i = 0; i < chests; i++) put('chest', { el: pickLoot(rng, R.loot) }, 5);
    const frags = 2 + Math.floor(floorCells.length / 60);
    for (let i = 0; i < frags; i++) put('frag', { el: pickLoot(rng, R.loot) });
    const coins = 2 + Math.floor(floorCells.length / 70);
    for (let i = 0; i < coins; i++) put('bytes', { amount: 4 + ri * 3 + rng.int(0, 4 + ri * 2) });

    const count = Math.max(3, Math.round(floorCells.length / 26));
    for (let i = 0; i < count; i++) {
        const c = take(4);
        if (!c) break;
        const type = rng.pick(R.enemies);
        const E = ENEMIES[type];
        const hp = Math.round(E.hp * (1 + floor * 0.12));
        D.foes.push({ id: 'f' + i, type, boss: false, x: c[0], y: c[1], hp, max: hp, frozen: 0, awake: false, slow: 0 });
    }
    D.startFoes = D.foes.length;
    reveal(D);
    return D;
}

function pickLoot(rng, loot) {
    const ids = Object.keys(loot);
    let t = rng() * ids.reduce((s, k) => s + loot[k], 0);
    for (const k of ids) { t -= loot[k]; if (t < 0) return k; }
    return ids[0];
}

/** Mark what the player can see: the cells around them and down the view cone until walls stop it. */
export function reveal(D) {
    const n = D.n;
    const mark = (x, y) => { if (x >= 0 && y >= 0 && x < n && y < n) D.seen[y * n + x] = 1; };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mark(D.x + dx, D.y + dy);
    const fx = DX[D.dir], fy = DY[D.dir], rx = -fy, ry = fx;
    for (let s = -1; s <= 1; s++) {
        for (let d = 1; d <= DUNGEON.viewDepth + 1; d++) {
            const x = D.x + fx * d + rx * s, y = D.y + fy * d + ry * s;
            mark(x, y);
            mark(x + rx, y + ry); mark(x - rx, y - ry);
            if (wall(D, x, y)) break;
        }
    }
}

/** Floor cells reachable from the start; used by the reach proofs in dev/simtest.mjs. */
export function reachable(D) {
    const st = D.items.find((it) => it.kind === 'up');
    return distances(D, st.x, st.y);
}

export { EL_IDS };
