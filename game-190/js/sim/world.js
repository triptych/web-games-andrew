// The valley: ground from the seed, buildings at fixed places, murk, trees and rocks. Pure.
import { W, H } from '../config.js';
import { vnoise, hash3 } from '../rng.js';
import { PLACE } from './data.js';

export const GR = { water: 0, grass: 1, sand: 2, rock: 3, paved: 4, cliff: 5 };
export const at = (x, y) => y * W + x;
export const xy = (i) => [i % W, (i / W) | 0];
export const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// footprint in tiles; the door is the tile under the middle of the front wall
export const BUILDINGS = {
    cabin: { x: 26, y: 23, w: 4, h: 3 },
    ship: { x: 37, y: 16, w: 8, h: 4 },
    stall: { x: 47, y: 22, w: 3, h: 2 },
    board: { x: 34, y: 23, w: 2, h: 1 },
    galley: { x: 47, y: 28, w: 4, h: 3 },
    barn: { x: 14, y: 36, w: 5, h: 4 },
    workshop: { x: 53, y: 23, w: 4, h: 3 },
    lab: { x: 30, y: 17, w: 4, h: 3 },
    pad: { x: 56, y: 31, w: 6, h: 4 },
    observatory: { x: 51, y: 13, w: 4, h: 4 },
    fountain: { x: 40, y: 25, w: 3, h: 2 },
    dome: { x: 37, y: 34, w: 8, h: 5 },
};
export const COTTAGES = [{ x: 46, y: 42, w: 3, h: 2 }, { x: 34, y: 43, w: 3, h: 2 }, { x: 51, y: 39, w: 3, h: 2 }, { x: 29, y: 40, w: 3, h: 2 }, { x: 40, y: 43, w: 3, h: 2 }];
export const PASTURE = { x0: 11, y0: 41, x1: 23, y1: 48 };
export const FIELD = { x0: 17, y0: 26, x1: 31, y1: 34 };
export const door = (b) => ({ x: b.x + (b.w >> 1), y: b.y + b.h });
export const START = { x: 28.5, y: 27.5 };

// where people like to stand
export const SPOTS = {
    ship: [41, 21], plaza: [38, 27], bench: [44, 26], stall: [48, 25], board: [35, 25], farm: [32, 29], cabin: [27, 27],
    lake: [52, 43], beach: [37, 52], wood: [27, 14], flats: [60, 22], galley: [49, 32], barn: [17, 41], workshop: [55, 27],
    lab: [32, 21], pad: [59, 36], observatory: [53, 18], home: [29, 27], well: [43, 30],
};

const inRect = (x, y, r, m = 0) => x >= r.x - m && x < r.x + r.w + m && y >= r.y - m && y < r.y + r.h + m;
const RESERVED = [...Object.values(BUILDINGS), ...COTTAGES];
/** Tiles kept free for a colony building (and the tile before its door), built or not. */
const RES = new Uint8Array(W * H);
for (const b of RESERVED) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) RES[at(x, y)] = 1;
    const d = door(b); RES[at(d.x, d.y)] = 2;
}
export const reserved = (x, y) => RES[at(x, y)] > 0;

const cache = new Map();
/** The ground never changes, so it is made from the seed and never saved. */
export function ground(seed) {
    if (cache.has(seed)) return cache.get(seed);
    const g = new Uint8Array(W * H), n = (x, y, s, z) => vnoise(x / s, y / s, seed + z);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const e = n(x, y, 5, 1) * 2.4;
        let k = GR.grass;
        const lake = ((x - 62) / 11) ** 2 + ((y - 48) / 4.8) ** 2 + (n(x, y, 4, 2) - 0.5) * 0.4;
        const pond = ((x - 14) / 4.6) ** 2 + ((y - 13) / 3.2) ** 2 + (n(x, y, 3, 3) - 0.5) * 0.4;
        if (x > 60 + e && y < 30 + e * 2) k = GR.rock;
        if (lake < 1.45 && k === GR.grass) k = GR.sand;
        if (y > 51 + e) k = GR.sand;
        if (lake < 1 || pond < 1 || y > 54 + e) k = GR.water;
        if (y < 2 + e || x < 1 + e * 0.8 || x > W - 2 - e * 0.8) k = y > 53 ? GR.water : GR.cliff;
        g[at(x, y)] = k;
    }
    const pave = (x, y) => { if (inside(x, y) && g[at(x, y)] !== GR.water) g[at(x, y)] = GR.paved; };
    for (let y = 22; y <= 28; y++) for (let x = 35; x <= 46; x++) if (!((x === 35 || x === 46) && (y === 22 || y === 28))) pave(x, y);
    const road = (x0, y0, x1, y1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) pave(x, y0); for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) pave(x1, y); };
    road(35, 27, 28, 26); road(41, 22, 41, 20); road(46, 25, 48, 24); road(46, 26, 55, 26); road(34, 24, 35, 24); road(35, 22, 32, 20);
    road(41, 28, 49, 31); road(41, 31, 41, 39); road(49, 31, 59, 35); road(48, 24, 53, 17); road(35, 31, 41, 31); road(35, 31, 35, 40); road(35, 40, 16, 40);
    for (const b of RESERVED) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (g[at(x, y)] !== GR.paved) g[at(x, y)] = GR.grass;
    if (cache.size > 40) cache.clear();
    cache.set(seed, g);
    return g;
}

const nearRoad = (g, x, y) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b) && g[at(x + a, y + b)] === GR.paved) return true; return false; };

const pasture = (x, y) => x >= PASTURE.x0 && x <= PASTURE.x1 && y >= PASTURE.y0 && y <= PASTURE.y1;
/** How deep the murk lay here on the first day: 0, 1 or 2. */
export function firstMurk(seed, x, y) {
    const g = ground(seed)[at(x, y)]; if (g === GR.water || g === GR.cliff || g === GR.paved) return 0;
    if (pasture(x, y) || (inRect(x, y, { x: 14, y: 21, w: 40, h: 16 }) && !(x > 50 && y > 33)) || RESERVED.some((b) => inRect(x, y, b, 1))) return 0;
    const d = Math.hypot((x - 38) / 1.25, y - 29), n = vnoise(x / 6, y / 6, seed + 9);
    return d > 12 && n > 0.56 - (d - 12) * 0.012 ? (d > 19 && n > 0.52 ? 2 : 1) : 0;
}
/** Murk, trees, rocks and the ten buried logs of a new valley. */
export function populate(G, rng) {
    const g = ground(G.seed), murk = new Uint8Array(W * H), obj = {};
    let total;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = at(x, y);
        if (g[i] === GR.water || g[i] === GR.cliff || g[i] === GR.paved) continue;
        const res = RESERVED.some((b) => inRect(x, y, b, 1));
        murk[i] = firstMurk(G.seed, x, y); if (murk[i]) continue;
        if (res || nearRoad(g, x, y) || pasture(x, y)) continue;
        const r = hash3(x, y, G.seed + 4), wood = x < 27 && y < 22 || y < 13 && x < 60, field = x >= FIELD.x0 && x <= FIELD.x1 && y >= FIELD.y0 && y <= FIELD.y1;
        const put = (k, hp, extra) => { obj[i] = { k, hp, ...extra }; };
        if (g[i] === GR.rock) {
            if (r < 0.11) put('stone', 3); else if (r < 0.17) put('copper', 4); else if (r < 0.205) put('cobalt', 6); else if (r < 0.225) put('crystal', 3); else if (r < 0.232) put('geode', 6);
        } else if (g[i] === GR.grass) {
            const tree = field ? 0.012 : wood ? 0.3 : 0.085;
            if (r < tree) put('tree', 4, { s: (hash3(x, y, G.seed + 5) * 3) | 0 });
            else if (r < tree + 0.025) put('bush', 1, { b: 1 });
            else if (r < tree + (field ? 0.05 : 0.075)) put('tuft', 1);
            else if (r < tree + (field ? 0.06 : 0.095)) put('stone', 3);
            else if (r < tree + (field ? 0.06 : 0.102)) put('scrap', 2);
            else if (r < tree + (field ? 0.06 : 0.11)) put('log', 3);
        }
    }
    // a little copper and scrap close to home, so the first machines need no long walk
    for (const [x, y, k, hp] of [[56, 20, 'copper', 4], [57, 21, 'copper', 4], [55, 20, 'copper', 4], [58, 24, 'copper', 4], [58, 27, 'copper', 4], [52, 20, 'scrap', 2], [45, 33, 'scrap', 2], [33, 33, 'scrap', 2], [24, 24, 'scrap', 2], [22, 23, 'bush', 1], [24, 22, 'tree', 4], [22, 25, 'tree', 4], [20, 24, 'tree', 4]]) {
        if (g[at(x, y)] !== GR.paved && !reserved(x, y)) { murk[at(x, y)] = 0; obj[at(x, y)] = { k, hp, ...(k === 'bush' ? { b: 1 } : {}), ...(k === 'tree' ? { s: 0 } : {}) }; }
    }
    for (const [x, y] of Object.values(SPOTS)) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { murk[at(x + a, y + b)] = 0; delete obj[at(x + a, y + b)]; }
    total = murk.reduce((a, b) => a + b, 0);
    // the logs of the first ship, from the nearest murk to the farthest
    const cells = [...murk.keys()].filter((i) => murk[i]).map((i) => { const [x, y] = xy(i); return [i, Math.hypot(x - 38, y - 29)]; }).sort((a, b) => a[1] - b[1]);
    const logs = [];
    for (let k = 0; k < 10; k++) { const lo = Math.floor((k / 10) * cells.length), hi = Math.floor(((k + 1) / 10) * cells.length); logs.push(cells[lo + Math.floor(rng() * (hi - lo))][0]); }
    G.murk = murk; G.murk0 = total; G.obj = obj; G.logAt = logs;
}

export function buildingAt(G, x, y) {
    for (const id in BUILDINGS) if (inRect(x, y, BUILDINGS[id])) return isUp(G, id) || G.building === id ? id : null;
    for (let c = 0; c < cottages(G); c++) if (inRect(x, y, COTTAGES[c])) return 'cottage' + c;
    return null;
}
const ALWAYS = { cabin: 1, ship: 1, stall: 1, board: 1 };
export const isUp = (G, id) => !!(ALWAYS[id] || G.built[id]);
export const cottages = (G) => Math.min(COTTAGES.length, Math.floor((G.pop - 8) / 7));

const SOFT = { tuft: 1, forage: 1 };
export function solid(G, x, y) {
    if (!inside(x, y)) return true;
    const i = at(x, y), g = ground(G.seed)[i];
    if (g === GR.water || g === GR.cliff) return true;
    if (RES[i] === 1 && buildingAt(G, x, y)) return true;
    const o = G.obj[i];
    if (o && !SOFT[o.k]) return true;
    const p = G.placed[i];
    return !!(p && !PLACE[p.k].flat);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Shortest walk from one tile to another (or to a tile beside it). Returns tiles, or null. */
export function route(G, x0, y0, x1, y1, beside = false) {
    const start = at(x0, y0), goal = at(x1, y1);
    const done = (i) => { if (!beside) return i === goal; const [x, y] = xy(i); return Math.abs(x - x1) + Math.abs(y - y1) === 1; };
    if (done(start)) return [];
    const from = new Int32Array(W * H).fill(-1); from[start] = start;
    let q = [start];
    while (q.length) {
        const next = [];
        for (const i of q) {
            const [x, y] = xy(i);
            for (const [dx, dy] of DIRS) {
                const a = x + dx, b = y + dy; if (!inside(a, b)) continue;
                const j = at(a, b); if (from[j] >= 0 || solid(G, a, b)) continue;
                from[j] = i;
                if (done(j)) { const path = []; let k = j; while (k !== start) { path.push(k); k = from[k]; } return path.reverse(); }
                next.push(j);
            }
        }
        q = next;
    }
    return null;
}
/** Every tile that can be walked to. Used by the tests. */
export function flood(G, x0, y0) {
    const seen = new Uint8Array(W * H), q = [at(x0, y0)]; seen[q[0]] = 1;
    while (q.length) { const [x, y] = xy(q.pop()); for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (inside(a, b) && !seen[at(a, b)] && !solid(G, a, b)) { seen[at(a, b)] = 1; q.push(at(a, b)); } } }
    return seen;
}
