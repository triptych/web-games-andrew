// The world map: tiles, features, the creation steps and paths across the land. Pure.

import { MAP, SHRINE, GENESIS, VILLAGE } from '../config.js';
import { hash3 } from '../rng.js';
import { BIOME, TOOLS } from './data.js';

export const W = MAP.w, H = MAP.h;
export const idx = (x, y) => y * W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const isShrine = (x, y) => x === SHRINE.x && y === SHRINE.y;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function newMap() {
    const tiles = new Array(W * H).fill(BIOME.VOID);
    tiles[idx(SHRINE.x, SHRINE.y)] = BIOME.PLAINS;
    return { tiles, feat: new Array(W * H).fill(null) };
}

export function biomeAt(G, x, y) { return G.map.tiles[idx(x, y)]; }
export function featAt(G, x, y) { return G.map.feat[idx(x, y)]; }

export function counts(G) {
    const c = [0, 0, 0, 0, 0, 0];
    for (const t of G.map.tiles) c[t]++;
    return c;
}
export function featCounts(G) {
    const c = { herb: 0, tree: 0, beast: 0, village: 0 };
    for (const f of G.map.feat) if (f) c[f]++;
    return c;
}

/** Painted tiles (not counting the shrine), and whether step 1's threshold is met. */
export function step1Ready(G) {
    const c = counts(G);
    const painted = W * H - c[BIOME.VOID] - 1;
    const each = [BIOME.OCEAN, BIOME.PLAINS, BIOME.FOREST, BIOME.MOUNTAIN].every((b) => c[b] >= GENESIS.each);
    return { painted, need: GENESIS.tiles, each, ok: painted >= GENESIS.tiles && each };
}
export function step2Ready(G) {
    const f = featCounts(G);
    return { ...f, ok: f.herb >= 1 && f.tree >= 1 && f.beast >= 1 };
}
export function step3Ready(G) {
    return { villages: G.villages.length, ok: G.villages.length >= GENESIS.villages };
}

/** Can a village stand here? Plains or forest, empty, not the shrine, not crowding another village. */
export function canSettle(G, x, y) {
    if (!inMap(x, y) || isShrine(x, y)) return false;
    const b = biomeAt(G, x, y);
    if (b !== BIOME.PLAINS && b !== BIOME.FOREST) return false;
    if (featAt(G, x, y)) return false;
    if (G.chaos?.fortress && G.chaos.fortress.x === x && G.chaos.fortress.y === y) return false;
    for (const v of G.villages) if (Math.max(Math.abs(v.x - x), Math.abs(v.y - y)) < VILLAGE.minGap) return false;
    return true;
}

export function canPlace(G, tool, x, y) {
    const T = TOOLS[tool];
    if (!T || !inMap(x, y) || isShrine(x, y)) return false;
    if (T.step === 1) return true;
    if (tool === 'village') return canSettle(G, x, y);
    return T.on.includes(biomeAt(G, x, y)) && (!featAt(G, x, y) || featAt(G, x, y) === tool);
}

/** Smooth value noise from the stateless hash: the same seed always dreams the same world. */
function noise(seed, x, y, s) {
    const fx = x / s, fy = y / s;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sm = (t) => t * t * (3 - 2 * t);
    const h = (a, b) => hash3(a + seed * 7, b, seed);
    const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
    return (a + (b - a) * sm(tx)) + ((c + (d - c) * sm(tx)) - (a + (b - a) * sm(tx))) * sm(ty);
}

/** The biome the world would dream for a tile: sea at the rim, mountains on the ridges, woods and meadows between. */
export function dreamBiome(seed, x, y) {
    const cx = (x + 0.5) / W - 0.5, cy = (y + 0.5) / H - 0.5;
    const rim = Math.hypot(cx * 1.15, cy * 1.35);
    const e = noise(seed, x, y, 4.5) * 0.65 + noise(seed + 11, x, y, 2.2) * 0.35 - rim * 1.05;
    const m = noise(seed + 23, x, y, 3.2);
    if (e < -0.02) return BIOME.OCEAN;
    if (e > 0.42) return BIOME.MOUNTAIN;
    return m > 0.52 ? BIOME.FOREST : BIOME.PLAINS;
}

/** Fill every misty tile with the dreamed biome, then make sure each biome has its minimum. Returns the tiles changed. */
export function inspireBiomes(G) {
    const changed = [];
    const seed = G.seed % 100000;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (biomeAt(G, x, y) !== BIOME.VOID || isShrine(x, y)) continue;
        G.map.tiles[idx(x, y)] = dreamBiome(seed, x, y);
        changed.push([x, y]);
    }
    // top up any biome the dream left short, on the tiles that are most nearly that biome
    for (const b of [BIOME.MOUNTAIN, BIOME.FOREST, BIOME.OCEAN, BIOME.PLAINS]) {
        let c = counts(G)[b];
        for (let k = 0; c < GENESIS.each && k < W * H; k++) {
            const x = (k * 7 + seed) % W, y = Math.floor(((k * 5 + seed) % (W * H)) / W);
            const t = G.map.tiles[idx(x, y)];
            if (isShrine(x, y) || t === b || counts(G)[t] <= GENESIS.each + 1) continue;
            G.map.tiles[idx(x, y)] = b;
            changed.push([x, y]);
            c++;
        }
    }
    return changed;
}

/** Place the missing flora and fauna on good tiles. Returns [[x, y, feat]]. */
export function inspireFeatures(G) {
    const out = [];
    const f = featCounts(G);
    const want = { herb: 2, tree: 2, beast: 2 };
    for (const feat of ['tree', 'herb', 'beast']) {
        for (let k = 0; f[feat] < want[feat] && k < W * H; k++) {
            const i = Math.floor(hash3(k, G.seed, feat.length) * W * H);
            const x = i % W, y = Math.floor(i / W);
            if (!canPlace(G, feat, x, y) || featAt(G, x, y) || nearVillageSpot(G, x, y)) continue;
            G.map.feat[i] = feat;
            f[feat]++;
            out.push([x, y, feat]);
        }
    }
    return out;
}
const nearVillageSpot = (G, x, y) => dist(x, y, SHRINE.x, SHRINE.y) < 1.5;

/** The best empty spot for a village: open land, close-ish to the shrine but not crowding it. */
export function bestVillageSpot(G) {
    let best = null, bs = -Infinity;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!canSettle(G, x, y)) continue;
        const d = dist(x, y, SHRINE.x, SHRINE.y);
        let s = -Math.abs(d - 4) + hash3(x, y, G.seed) * 0.8 + (biomeAt(G, x, y) === BIOME.PLAINS ? 0.4 : 0);
        for (const v of G.villages) s += Math.min(3, dist(x, y, v.x, v.y)) * 0.6;
        if (s > bs) { bs = s; best = { x, y }; }
    }
    return best;
}

/** Cheapest route over the land (Dijkstra): meadows and woods 1, mountains 2, sea 5 (the party takes a boat). */
export function findPath(G, sx, sy, tx, ty) {
    const cost = (x, y) => {
        const b = biomeAt(G, x, y);
        return b === BIOME.OCEAN ? 5 : b === BIOME.MOUNTAIN ? 2 : 1;
    };
    const N = W * H;
    const d = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), done = new Array(N).fill(false);
    d[idx(sx, sy)] = 0;
    for (;;) {
        let u = -1, best = Infinity;
        for (let i = 0; i < N; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; }
        if (u < 0) break;
        done[u] = true;
        const ux = u % W, uy = Math.floor(u / W);
        if (ux === tx && uy === ty) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const x = ux + dx, y = uy + dy;
            if (!inMap(x, y)) continue;
            const v = idx(x, y), nd = d[u] + cost(x, y);
            if (nd < d[v]) { d[v] = nd; prev[v] = u; }
        }
    }
    const path = [];
    for (let u = idx(tx, ty); u >= 0; u = prev[u]) path.unshift([u % W, Math.floor(u / W)]);
    return path[0] && path[0][0] === sx && path[0][1] === sy ? path : [[sx, sy], [tx, ty]];
}

/** Where a quest's guardian waits: the tile of its biome farthest from the shrine (land next to the sea for the ocean). */
export function questSite(G, biome) {
    let best = null, bs = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (biomeAt(G, x, y) !== biome || featAt(G, x, y) || isShrine(x, y)) continue;
        const s = dist(x, y, SHRINE.x, SHRINE.y) + hash3(x, y, G.seed + biome) * 0.5;
        if (s > bs) { bs = s; best = { x, y }; }
    }
    return best || { x: SHRINE.x, y: SHRINE.y - 2 };
}
