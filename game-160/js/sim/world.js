// The procedural valley of Hazelmoor. buildWorld(seed) is pure and deterministic: the same seed always makes the
// same terrain, river, paths, trees, forage spots and caves, so the world is never saved, only its seed.
//
// Layout (before a seeded left/right mirror): the tower glade in the middle, the Elderwood around it and thickest in
// the north, Willowrun winding from the northern hills to the sea on the west side, Saltmere's beach along the south,
// and the Cragside hills in the east with Glimmerdeep's cave mouth. Paths are A* routes over the terrain between the
// landmarks, smoothed; bridges carry them over the river.

import { WORLD, CAVE, SEA_LEVEL } from '../config.js';
import { hash3, makeRng } from '../rng.js';
import { ITEMS } from './data/items.js';

const S = WORLD.size, CELL = WORLD.cell, N = S / CELL;  // 192 cells a side
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export const BIOME = { GLADE: 0, FOREST: 1, DEEP: 2, RIVER: 3, BEACH: 4, SEA: 5, HILLS: 6 };
export const BIOME_NAMES = ['The Glade', 'The Elderwood', 'Deep Elderwood', 'Willowrun', 'Saltmere Shore', 'Saltmere', 'Cragside'];

// ------------------------------------------------------------------ noise
function vnoise(x, z, s) {
    const x0 = Math.floor(x), z0 = Math.floor(z), tx = x - x0, tz = z - z0;
    const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
    const a = hash3(x0, z0, s), b = hash3(x0 + 1, z0, s), c = hash3(x0, z0 + 1, s), d = hash3(x0 + 1, z0 + 1, s);
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}
export function fbm(x, z, s, freq = 0.01, oct = 4) {
    let amp = 1, f = freq, sum = 0, norm = 0;
    for (let o = 0; o < oct; o++) { sum += vnoise(x * f, z * f, s + o * 101) * amp; norm += amp; amp *= 0.5; f *= 2; }
    return sum / norm;
}

// ------------------------------------------------------------------ world cache (pure: same seed, same world)
const cache = new Map();
export function getWorld(seed) {
    let W = cache.get(seed);
    if (!W) {
        W = buildWorld(seed);
        if (cache.size > 6) cache.delete(cache.keys().next().value);
        cache.set(seed, W);
    }
    return W;
}

export function buildWorld(seed) {
    const rng = makeRng(seed ^ 0x5eed);
    const ns = (seed % 100000) | 0;            // noise salt
    const W = { seed, size: S, cell: CELL, n: N, mirror: rng() < 0.5 };

    // ---------------------------------------------------------- landmarks (canonical: river west, hills east)
    const GC = { x: 192 + rng.range(-8, 8), z: 178 + rng.range(-6, 6) };
    const coastZ = (x) => 322 + (fbm(x, 0, ns + 7, 0.012, 3) - 0.5) * 26;
    const hillMask = (x, z) => smooth(250, 318, x + (fbm(x, z, ns + 3, 0.02, 2) - 0.5) * 40) * (1 - smooth(coastZ(x) - 70, coastZ(x) - 30, z));

    // river: control points from the north edge to the sea, kept well west of the glade
    const ctrl = [];
    const rx0 = rng.range(80, 130);
    ctrl.push({ x: rx0, z: -6 });
    for (let i = 1; i <= 5; i++) {
        const z = i * 60;
        ctrl.push({ x: clamp(rx0 + rng.range(-38, 30) - i * 4, 40, GC.x - 70), z: z + rng.range(-10, 10) });
    }
    ctrl.push({ x: clamp(ctrl[5].x + rng.range(-20, 20), 50, 150), z: coastZ(ctrl[5].x) + 40 });
    const river = [];
    for (let i = 0; i < ctrl.length - 1; i++) {
        const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
        for (let t = 0; t < 1; t += 0.04) {
            const t2 = t * t, t3 = t2 * t;
            const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
            river.push({ x: cr(p0.x, p1.x, p2.x, p3.x), z: cr(p0.z, p1.z, p2.z, p3.z) });
        }
    }
    river.push({ ...ctrl[ctrl.length - 1] });
    for (const p of river) p.w = 4.2 + clamp(p.z / S, 0, 1) * 4;   // wider toward the sea

    // ---------------------------------------------------------- height (canonical)
    const baseH = (x, z) => {
        let h = 2.4 + fbm(x, z, ns, 0.011, 4) * 5.5;
        h += hillMask(x, z) * (12 + fbm(x, z, ns + 11, 0.035, 3) * 12);
        h += smooth(70, 0, z) * 7;                                              // northern rise
        h += smooth(80, 0, x) * 4 + smooth(S - 40, S, x) * 4;                   // rims
        const dg = Math.hypot(x - GC.x, z - GC.z);
        h = lerp(h, 3.2 + fbm(x, z, ns + 5, 0.05, 2) * 0.6, smooth(50, 26, dg)); // the glade is a gentle meadow
        const s = z - coastZ(x);
        if (s > -28) h = lerp(h, 1.1 - Math.max(0, s) * 0.12 - Math.min(0, s) * 0.02, smooth(-28, -4, s));
        return h;
    };
    // river surface level along the centreline: follows the land, always falling toward the sea
    let lvl = Infinity;
    for (const p of river) { lvl = Math.min(lvl, baseH(p.x, p.z) - 1.4); p.level = Math.max(SEA_LEVEL, lvl); }

    const NV = N + 1;
    const H = new Float32Array(NV * NV);
    const RD = new Float32Array(N * N).fill(1e9);  // distance to the river centreline (per cell)
    const RL = new Float32Array(N * N);            // river surface level nearest the cell
    const RW = new Float32Array(N * N);            // river width there
    const nearRiver = (x, z) => {
        let best = 1e9, bi = 0;
        for (let i = 0; i < river.length; i += 1) {
            const dx = river[i].x - x, dz = river[i].z - z, d = dx * dx + dz * dz;
            if (d < best) { best = d; bi = i; }
        }
        // refine against the two neighbouring segments
        let bd = Math.sqrt(best), bl = river[bi].level, bw = river[bi].w;
        for (const j of [bi - 1, bi]) {
            if (j < 0 || j + 1 >= river.length) continue;
            const a = river[j], b = river[j + 1];
            const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1;
            const t = clamp(((x - a.x) * vx + (z - a.z) * vz) / L2, 0, 1);
            const d = Math.hypot(a.x + vx * t - x, a.z + vz * t - z);
            if (d < bd) { bd = d; bl = lerp(a.level, b.level, t); bw = lerp(a.w, b.w, t); }
        }
        return { d: bd, level: bl, w: bw };
    };
    const carve = (h, r) => {
        if (r.d > r.w + 9) return h;
        const bed = r.level - 1.3 * (1 - (r.d / r.w) ** 2);
        if (r.d < r.w) return Math.min(h, bed);
        const bank = r.level + 0.35 + (r.d - r.w) * 0.55;               // gentle banks
        return Math.min(h, lerp(bank, h, smooth(r.w, r.w + 9, r.d)));
    };
    for (let j = 0; j < NV; j++) {
        for (let i = 0; i < NV; i++) {
            const x = i * CELL, z = j * CELL;
            H[j * NV + i] = carve(baseH(x, z), nearRiver(x, z));
        }
    }
    for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
            const r = nearRiver((i + 0.5) * CELL, (j + 0.5) * CELL);
            RD[j * N + i] = r.d; RL[j * N + i] = r.level; RW[j * N + i] = r.w;
        }
    }

    // ---------------------------------------------------------- biomes and walkability
    const B = new Uint8Array(N * N), WALK = new Uint8Array(N * N), PATH = new Uint8Array(N * N);
    const cellH = (i, j) => (H[j * NV + i] + H[j * NV + i + 1] + H[(j + 1) * NV + i] + H[(j + 1) * NV + i + 1]) / 4;
    for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
            const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, k = j * N + i;
            const h = cellH(i, j);
            const s = z - coastZ(x);
            const inRiver = RD[k] < RW[k] && h < RL[k] - 0.05;
            let b;
            if (h < SEA_LEVEL - 0.05 && s > -6) b = BIOME.SEA;
            else if (inRiver) b = BIOME.RIVER;
            else if (s > -24) b = BIOME.BEACH;
            else if (hillMask(x, z) > 0.45) b = BIOME.HILLS;
            else if (Math.hypot(x - GC.x, z - GC.z) < 44) b = BIOME.GLADE;
            else if (z < 96 + (fbm(x, z, ns + 9, 0.03, 2) - 0.5) * 30) b = BIOME.DEEP;
            else b = BIOME.FOREST;
            B[k] = b;
            const slope = Math.max(
                Math.abs(H[j * NV + i] - H[(j + 1) * NV + i + 1]),
                Math.abs(H[j * NV + i + 1] - H[(j + 1) * NV + i]),
            ) / (CELL * 1.414);
            const edge = i < 3 || j < 3 || i >= N - 3 || j >= N - 3;
            const deepWater = b === BIOME.SEA ? h < SEA_LEVEL - 0.45 : b === BIOME.RIVER;
            WALK[k] = !edge && !deepWater && slope < 0.85 ? 1 : 0;
        }
    }
    W.H = H; W.B = B; W.WALK = WALK; W.PATH = PATH; W.RD = RD; W.RL = RL; W.RW = RW; W.river = river;

    // ---------------------------------------------------------- landmarks on the terrain
    const toCell = (x, z) => [clamp(Math.floor(x / CELL), 0, N - 1), clamp(Math.floor(z / CELL), 0, N - 1)];
    const walkAt = (x, z) => { const [i, j] = toCell(x, z); return WALK[j * N + i] === 1; };
    /** The walkable cell nearest (x, z), searching outward. */
    const snap = (x, z, want = () => true) => {
        const [ci, cj] = toCell(x, z);
        for (let r = 0; r < 40; r++) {
            let best = null, bd = 1e9;
            for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
                if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
                const i = ci + di, j = cj + dj;
                if (i < 0 || j < 0 || i >= N || j >= N || !WALK[j * N + i]) continue;
                const px = (i + 0.5) * CELL, pz = (j + 0.5) * CELL;
                if (!want(px, pz, j * N + i)) continue;
                const d = di * di + dj * dj;
                if (d < bd) { bd = d; best = { x: px, z: pz }; }
            }
            if (best) return best;
        }
        return { x, z };
    };
    // the ford: the river sample level with the glade
    let fi = 0, fd = 1e9;
    river.forEach((p, i) => { const d = Math.abs(p.z - GC.z) + (p.z < 20 ? 1e6 : 0); if (d < fd) { fd = d; fi = i; } });
    const bridgeAt = (idx) => {
        const a = river[Math.max(0, idx - 2)], b = river[Math.min(river.length - 1, idx + 2)], p = river[idx];
        let nx = -(b.z - a.z), nz = b.x - a.x; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        if (nx < 0) { nx = -nx; nz = -nz; }                       // +n points east (toward the glade)
        const half = p.w + 5;
        return { x1: p.x - nx * half, z1: p.z - nz * half, x2: p.x + nx * half, z2: p.z + nz * half, y: p.level + 0.75, w: 2.6 };
    };
    const bridges = [bridgeAt(fi)];
    // the south bridge: near the river mouth, where the beach begins
    let si = fi;
    for (let i = fi; i < river.length; i++) { if (river[i].z < coastZ(river[i].x) - 34) si = i; }
    if (si > fi + 6) bridges.push(bridgeAt(si));
    // mark bridge cells walkable (and path)
    for (const br of bridges) {
        const len = Math.hypot(br.x2 - br.x1, br.z2 - br.z1);
        for (let t = 0; t <= len; t += 0.5) {
            const x = lerp(br.x1, br.x2, t / len), z = lerp(br.z1, br.z2, t / len);
            for (const o of [-0.9, 0, 0.9]) {
                const ox = -(br.z2 - br.z1) / len * o, oz = (br.x2 - br.x1) / len * o;
                const [i, j] = toCell(x + ox, z + oz);
                WALK[j * N + i] = 1; PATH[j * N + i] = 2;
            }
        }
    }
    W.bridges = bridges;
    // everything that matters must be reachable on foot from the tower door
    const REACH = new Uint8Array(N * N);
    {
        const [di0, dj0] = toCell(GC.x, GC.z + 13);
        const q = [dj0 * N + di0]; REACH[q[0]] = 1;
        while (q.length) {
            const k = q.pop(), i = k % N, j = (k / N) | 0;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const ni = i + a, nj = j + b, nk = nj * N + ni;
                if (ni < 0 || nj < 0 || ni >= N || nj >= N || REACH[nk] || !WALK[nk]) continue;
                REACH[nk] = 1; q.push(nk);
            }
        }
        for (let k = 0; k < N * N; k++) if (!REACH[k]) WALK[k] = 0;   // islands and cut-off pockets are scenery
    }
    const L = {};
    L.tower = { x: GC.x, z: GC.z };
    L.garden = snap(GC.x + 34, GC.z - 22, (x, z, k) => B[k] !== BIOME.RIVER);
    L.oak = snap(GC.x + rng.range(-30, 30), 82 + rng.range(-14, 14), (x, z, k) => B[k] === BIOME.FOREST || B[k] === BIOME.DEEP);
    L.ford = snap(bridges[0].x2 + 3, bridges[0].z2, (x, z, k) => B[k] !== BIOME.RIVER);
    const fordW = snap(bridges[0].x1 - 3, bridges[0].z1, (x, z, k) => B[k] !== BIOME.RIVER);
    L.cove = snap(GC.x + rng.range(-20, 30), coastZ(GC.x) - 8, (x, z, k) => B[k] === BIOME.BEACH);
    L.tidepools = snap(L.cove.x + rng.range(22, 36), coastZ(L.cove.x + 30) - 3, (x, z, k) => B[k] === BIOME.BEACH);
    // Cragside: the cave mouth on a hillside, the stall in front of it
    let mouth = null;
    for (let tries = 0; tries < 200 && !mouth; tries++) {
        const x = rng.range(296, 340), z = rng.range(120, 230);
        const [i, j] = toCell(x, z);
        if (B[j * N + i] === BIOME.HILLS && WALK[j * N + i] && cellH(i, j) > 7) mouth = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL };
    }
    if (!mouth) mouth = snap(320, 170);
    L.mouth = mouth;
    L.stall = snap(mouth.x - 7, mouth.z + 2);
    L.stones = snap(rng.range(30, 70), rng.range(40, 90), (x, z, k) => B[k] !== BIOME.RIVER);
    L.dunes = bridges[1] ? snap(bridges[1].x1 - 14, bridges[1].z1 + 12, (x, z, k) => B[k] === BIOME.BEACH || B[k] === BIOME.FOREST) : snap(40, coastZ(40) - 10);
    L.heronpool = snap(river[Math.min(river.length - 1, fi + 14)].x + 8, river[Math.min(river.length - 1, fi + 14)].z);
    W.L = L;

    // ---------------------------------------------------------- paths: A* over slope, soft on water crossing only at bridges
    const astar = (a, b) => {
        const [si2, sj] = toCell(a.x, a.z), [ti, tj] = toCell(b.x, b.z);
        const start = sj * N + si2, goal = tj * N + ti;
        const g = new Float64Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
        const heap = [];
        const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
        const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
        g[start] = 0; push(start, 0);
        const hz = (k) => Math.hypot((k % N) - ti, ((k / N) | 0) - tj);
        while (heap.length) {
            const [, k] = pop();
            if (closed[k]) continue;
            closed[k] = 1;
            if (k === goal) break;
            const i = k % N, j = (k / N) | 0;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                if (!di && !dj) continue;
                const ni = i + di, nj = j + dj;
                if (ni < 1 || nj < 1 || ni >= N - 1 || nj >= N - 1) continue;
                const nk = nj * N + ni;
                if (!WALK[nk]) continue;
                const dh = Math.abs(cellH(ni, nj) - cellH(i, j));
                const step = (di && dj ? 1.414 : 1) * (1 + dh * 3 + (PATH[nk] ? -0.45 : 0) + fbm(ni, nj, ns + 77, 0.15, 1) * 0.6);
                const ng = g[k] + step;
                if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + hz(nk) * 0.9); }
            }
        }
        if (from[goal] < 0 && goal !== start) return null;
        const cells = [];
        for (let k = goal; k >= 0; k = from[k]) { cells.push(k); if (k === start) break; }
        cells.reverse();
        let pts = cells.map((k) => ({ x: ((k % N) + 0.5) * CELL, z: (((k / N) | 0) + 0.5) * CELL }));
        // Chaikin twice: soft curves
        for (let it = 0; it < 2; it++) {
            const out = [pts[0]];
            for (let i = 0; i < pts.length - 1; i++) {
                const p = pts[i], q = pts[i + 1];
                out.push({ x: p.x * 0.75 + q.x * 0.25, z: p.z * 0.75 + q.z * 0.25 }, { x: p.x * 0.25 + q.x * 0.75, z: p.z * 0.25 + q.z * 0.75 });
            }
            out.push(pts[pts.length - 1]);
            pts = out;
        }
        return pts;
    };
    const door = { x: GC.x, z: GC.z + 13 };
    const routes = [
        ['garden', door, L.garden], ['oak', door, L.oak], ['ford', door, L.ford], ['stones', fordW, L.stones],
        ['cove', door, L.cove], ['cragside', door, L.stall], ['tidepools', L.cove, L.tidepools], ['oakloop', L.oak, L.stones],
        ['ridge', L.oak, L.stall], ['riverwalk', L.ford, L.heronpool],
    ];
    if (bridges[1]) {
        routes.push(['southbridge', L.cove, snap(bridges[1].x2 + 3, bridges[1].z2)]);
        routes.push(['dunes', snap(bridges[1].x1 - 3, bridges[1].z1), L.dunes]);
    }
    const paths = [];
    for (const [name, a, b] of routes) {
        const pts = astar(a, b);
        if (!pts) continue;
        paths.push({ name, pts });
        for (const p of pts) {
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                const x = p.x + di * 1.1, z = p.z + dj * 1.1;
                const [i, j] = toCell(x, z);
                if (WALK[j * N + i] && !PATH[j * N + i]) PATH[j * N + i] = 1;
            }
        }
    }
    W.paths = paths;

    // signposts where paths leave the tower yard
    const LABEL = { garden: "Pip's Garden", oak: 'The Great Oak', ford: 'Willowrun Ford', cove: 'Saltmere Cove', cragside: 'Cragside & Glimmerdeep' };
    W.signs = [];
    for (const p of paths) {
        if (!LABEL[p.name]) continue;
        const i = Math.min(p.pts.length - 1, Math.floor(p.pts.length * 0.12) + 6);
        const a = p.pts[i], b = p.pts[Math.min(p.pts.length - 1, i + 3)];
        const ang = Math.atan2(b.x - a.x, b.z - a.z);
        W.signs.push({ x: a.x + Math.cos(ang) * 1.8, z: a.z - Math.sin(ang) * 1.8, ang, label: LABEL[p.name] });
    }

    // ---------------------------------------------------------- colliders: the tower, trees, rocks, logs
    const colliders = [];
    const keepClear = [
        { ...L.tower, r: 24 }, { ...L.oak, r: 9 }, { ...L.garden, r: 9 }, { ...L.ford, r: 6 }, { ...L.cove, r: 9 },
        { ...L.stall, r: 10 }, { ...L.mouth, r: 6 }, { ...L.stones, r: 9 }, { ...L.tidepools, r: 8 }, { ...L.heronpool, r: 5 },
    ];
    const clearOf = (x, z, pad = 0) => keepClear.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + pad);
    const pathNear = (x, z, r) => {
        const [ci, cj] = toCell(x, z), rc = Math.ceil(r / CELL);
        for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
            const i = ci + di, j = cj + dj;
            if (i >= 0 && j >= 0 && i < N && j < N && PATH[j * N + i]) return true;
        }
        return false;
    };
    colliders.push({ x: L.tower.x, z: L.tower.z, r: 6.2, kind: 'tower' });
    colliders.push({ x: L.oak.x, z: L.oak.z - 3.5, r: 2.6, kind: 'oak' });
    // the standing stones: a ring
    W.stones = [];
    for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + rng() * 0.2;
        const st = { x: L.stones.x + Math.cos(a) * 6, z: L.stones.z + Math.sin(a) * 6, h: rng.range(2.2, 3.6), rot: rng() * 6 };
        W.stones.push(st);
        colliders.push({ x: st.x, z: st.z, r: 0.9, kind: 'stone' });
    }
    const trees = [], rocks = [], logs = [];
    const G2 = 4.4;
    for (let gz = 0; gz < S / G2; gz++) {
        for (let gx = 0; gx < S / G2; gx++) {
            const x = (gx + 0.15 + rng() * 0.7) * G2, z = (gz + 0.15 + rng() * 0.7) * G2;
            const pick = rng(), kindR = rng(), sc = rng(), rot = rng();
            const [i, j] = toCell(x, z), k = j * N + i;
            if (!WALK[k]) continue;
            const b = B[k];
            const clearing = fbm(x, z, ns + 21, 0.02, 3);
            let dens = 0, kind = 'oak';
            if (b === BIOME.FOREST) { dens = 0.62 * smooth(0.32, 0.55, clearing); kind = kindR < 0.5 ? 'oak' : kindR < 0.8 ? 'birch' : 'pine'; }
            else if (b === BIOME.DEEP) { dens = 0.8 * smooth(0.28, 0.5, clearing); kind = kindR < 0.55 ? 'pine' : kindR < 0.85 ? 'oak' : 'birch'; }
            else if (b === BIOME.GLADE) { dens = Math.hypot(x - GC.x, z - GC.z) > 32 ? 0.12 : 0; kind = 'blossom'; }
            else if (b === BIOME.HILLS) { dens = 0.22; kind = 'pine'; }
            else if (b === BIOME.BEACH) { dens = z - coastZ(x) < -16 ? 0.06 : 0; kind = 'pine'; }
            if (RD[k] < RW[k] + 7 && b !== BIOME.BEACH) { dens = Math.max(dens * 0.5, 0.3); kind = 'willow'; }
            if (pick > dens || !clearOf(x, z) || pathNear(x, z, 2.6)) continue;
            const s = 0.75 + sc * 0.65;
            const t = { x, z, kind, s, rot: rot * Math.PI * 2 };
            trees.push(t);
            colliders.push({ x, z, r: kind === 'willow' ? 0.6 * s : 0.45 * s, kind: 'tree' });
        }
    }
    for (let n = 0; n < 900; n++) {
        const x = rng.range(6, S - 6), z = rng.range(6, S - 6), sc = rng(), rot = rng();
        const [i, j] = toCell(x, z), k = j * N + i;
        if (!WALK[k] || !clearOf(x, z, -3) || pathNear(x, z, 2.2)) continue;
        const b = B[k];
        const p = b === BIOME.HILLS ? 0.7 : b === BIOME.BEACH ? 0.18 : b === BIOME.DEEP ? 0.22 : b === BIOME.FOREST ? 0.12 : 0.03;
        if (hash3(i, j, ns + 31) > p) continue;
        const s = 0.5 + sc * (b === BIOME.HILLS ? 1.6 : 0.9);
        rocks.push({ x, z, s, rot: rot * 6.28, kind: b === BIOME.BEACH ? 'beach' : 'stone' });
        if (s > 0.7) colliders.push({ x, z, r: 0.55 * s, kind: 'rock' });
    }
    // fallen logs at the forest edges: honeycomb grows in them
    for (let n = 0; n < 400 && logs.length < 12; n++) {
        const x = rng.range(20, S - 20), z = rng.range(20, S - 20), rot = rng();
        const [i, j] = toCell(x, z), k = j * N + i;
        if (!WALK[k] || (B[k] !== BIOME.FOREST && B[k] !== BIOME.GLADE) || !clearOf(x, z) || pathNear(x, z, 3)) continue;
        const dg = Math.hypot(x - GC.x, z - GC.z);
        if (dg < 30 || dg > 110) continue;
        if (logs.some((l) => Math.hypot(l.x - x, l.z - z) < 20)) continue;
        logs.push({ x, z, rot: rot * Math.PI });
        colliders.push({ x, z, r: 1.0, kind: 'log' });
    }
    W.trees = trees; W.rocks = rocks; W.logs = logs; W.colliders = colliders;

    // ---------------------------------------------------------- forage nodes
    const nodes = [];
    const SPOTS = {
        glade: { n: 44, test: (x, z, k) => B[k] === BIOME.GLADE && Math.hypot(x - GC.x, z - GC.z) > 10 },
        forest: { n: 95, test: (x, z, k) => B[k] === BIOME.FOREST && RD[k] > RW[k] + 4 },
        deep: { n: 46, test: (x, z, k) => B[k] === BIOME.DEEP },
        oak: { n: 5, at: L.oak, r: 20, test: (x, z) => Math.hypot(x - L.oak.x, z - L.oak.z) > 6 },
        riverbank: { n: 60, test: (x, z, k) => B[k] !== BIOME.RIVER && B[k] !== BIOME.SEA && RD[k] > RW[k] && RD[k] < RW[k] + 6 },
        shallows: { n: 18, test: (x, z, k) => B[k] !== BIOME.RIVER && RD[k] > RW[k] - 0.4 && RD[k] < RW[k] + 1.6 },
        beach: { n: 46, test: (x, z, k) => B[k] === BIOME.BEACH && z - coastZ(x) < -2 },
        shore: { n: 30, test: (x, z, k) => B[k] === BIOME.BEACH && z - coastZ(x) > -6 },
        tidepool: { n: 14, at: L.tidepools, r: 16, test: (x, z, k) => B[k] === BIOME.BEACH || B[k] === BIOME.SEA },
        hills: { n: 40, test: (x, z, k) => B[k] === BIOME.HILLS },
    };
    const itemsBySpot = {};
    for (const it of Object.values(ITEMS)) if (it.spot) (itemsBySpot[it.spot] ||= []).push(it);
    const WEIGHT = { c: 10, u: 3.4, r: 1.2 };
    const pickItem = (spot) => {
        const list = itemsBySpot[spot];
        const tot = list.reduce((a, it) => a + WEIGHT[it.rarity], 0);
        let r = rng() * tot;
        for (const it of list) { r -= WEIGHT[it.rarity]; if (r <= 0) return it.id; }
        return list[0].id;
    };
    const spacingOk = (list, x, z, d) => list.every((n) => Math.hypot(n.x - x, n.z - z) >= d);
    for (const [spot, def] of Object.entries(SPOTS)) {
        let placed = 0;
        // guarantee one of each item that lives at this spot, then fill by weight
        const must = (itemsBySpot[spot] || []).map((it) => it.id);
        for (let tries = 0; tries < def.n * 80 && placed < def.n; tries++) {
            const x = def.at ? def.at.x + rng.range(-def.r, def.r) : rng.range(8, S - 8);
            const z = def.at ? def.at.z + rng.range(-def.r, def.r) : rng.range(8, S - 8);
            if (x < 8 || z < 8 || x > S - 8 || z > S - 8) continue;
            const [i, j] = toCell(x, z), k = j * N + i;
            if (!WALK[k] || !def.test(x, z, k)) continue;
            if (colliders.some((c) => Math.abs(c.x - x) < c.r + 1.2 && Math.abs(c.z - z) < c.r + 1.2 && Math.hypot(c.x - x, c.z - z) < c.r + 1.0)) continue;
            if (!spacingOk(nodes, x, z, 3.2)) continue;
            const item = placed < must.length ? must[placed] : pickItem(spot);
            nodes.push({ id: nodes.length, zone: 'over', item, spot, x, z });
            placed++;
        }
    }
    for (const lg of logs) nodes.push({ id: nodes.length, zone: 'over', item: 'honeycomb', spot: 'log', x: lg.x + Math.cos(lg.rot) * 1.6, z: lg.z - Math.sin(lg.rot) * 1.6 });

    // ---------------------------------------------------------- caves
    W.caves = { cave1: buildCave(seed * 7 + 1, 'cave1'), cave2: buildCave(seed * 13 + 5, 'cave2') };
    for (const zone of ['cave1', 'cave2']) {
        const C = W.caves[zone];
        for (const n of C.nodes) nodes.push({ id: nodes.length, zone, item: n.item, spot: zone, x: n.x, z: n.z });
    }
    W.nodes = nodes;

    // ---------------------------------------------------------- the mirror
    if (W.mirror) mirrorWorld(W);
    buildColliderHash(W);
    W.stations = stationsFor(W.L.tower);
    return W;
}

/** The tower yard: work stations in a half ring on the south side of the tower. */
export function stationsFor(T) {
    return {
        board: { x: T.x - 3.2, z: T.z + 9.2, label: 'Errand board' },
        door: { x: T.x, z: T.z + 6.8, label: 'Tower door' },
        orrin: { x: T.x + 2.4, z: T.z + 7.6, label: 'Talk to Master Orrin' },
        chest: { x: T.x + 3.2, z: T.z + 9.4, label: 'Pantry chest' },
        cauldron: { x: T.x + 7.5, z: T.z + 11, label: 'Cauldron' },
        mortar: { x: T.x + 10.5, z: T.z + 6.5, label: 'Mortar & Pestle' },
        alembic: { x: T.x - 7.5, z: T.z + 11, label: 'Alembic' },
        kiln: { x: T.x - 10.5, z: T.z + 6.5, label: 'Moon Kiln' },
    };
}

function mirrorWorld(W) {
    const NV = N + 1;
    const flipRows = (arr, w) => {
        for (let j = 0; j < arr.length / w; j++) {
            for (let i = 0; i < (w >> 1); i++) { const a = j * w + i, b = j * w + (w - 1 - i); const t = arr[a]; arr[a] = arr[b]; arr[b] = t; }
        }
    };
    flipRows(W.H, NV);
    for (const a of [W.B, W.WALK, W.PATH, W.RD, W.RL, W.RW]) flipRows(a, N);
    const fx = (o) => { o.x = S - o.x; };
    W.river.forEach(fx);
    for (const k in W.L) fx(W.L[k]);
    for (const br of W.bridges) { br.x1 = S - br.x1; br.x2 = S - br.x2; }
    for (const p of W.paths) p.pts.forEach(fx);
    for (const s of W.signs) { s.x = S - s.x; s.ang = -s.ang; }
    for (const list of [W.trees, W.rocks, W.colliders, W.stones]) list.forEach(fx);
    for (const lg of W.logs) { lg.x = S - lg.x; lg.rot = Math.PI - lg.rot; }
    for (const n of W.nodes) if (n.zone === 'over') fx(n);
}

function buildColliderHash(W) {
    const B = 8, M = Math.ceil(S / B);
    const grid = Array.from({ length: M * M }, () => []);
    W.colliders.forEach((c, idx) => {
        const i0 = clamp(Math.floor((c.x - c.r) / B), 0, M - 1), i1 = clamp(Math.floor((c.x + c.r) / B), 0, M - 1);
        const j0 = clamp(Math.floor((c.z - c.r) / B), 0, M - 1), j1 = clamp(Math.floor((c.z + c.r) / B), 0, M - 1);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[j * M + i].push(idx);
    });
    W.chash = { B, M, grid };
}

// ------------------------------------------------------------------ caves: cellular automata, one connected hollow
export function buildCave(seed, kind) {
    const w = CAVE.w, h = CAVE.h, cell = CAVE.cell;
    for (let attempt = 0; attempt < 20; attempt++) {
        const rng = makeRng(seed + attempt * 977);
        let g = new Uint8Array(w * h);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const edge = i < 2 || j < 2 || i >= w - 2 || j >= h - 2;
            g[j * w + i] = edge || rng() < 0.45 ? 1 : 0;
        }
        for (let it = 0; it < 5; it++) {
            const n = new Uint8Array(w * h);
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
                if (i < 1 || j < 1 || i >= w - 1 || j >= h - 1) { n[j * w + i] = 1; continue; }
                let c = 0;
                for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) c += g[(j + dj) * w + i + di];
                n[j * w + i] = c >= 5 ? 1 : 0;
            }
            g = n;
        }
        // the entrance: a corridor from the south edge up into the hollow
        const ex = w >> 1;
        let jj = h - 2;
        while (jj > 4 && g[jj * w + ex] === 1) { for (const di of [-1, 0, 1]) g[jj * w + ex + di] = 0; jj--; }
        for (const di of [-1, 0, 1]) g[(h - 3) * w + ex + di] = 0;
        // keep only the region joined to the entrance
        const start = (h - 3) * w + ex;
        const dist = new Int32Array(w * h).fill(-1);
        const q = [start]; dist[start] = 0;
        while (q.length) {
            const k = q.shift(), i = k % w, j = (k / w) | 0;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const ni = i + di, nj = j + dj;
                if (ni < 1 || nj < 1 || ni >= w - 1 || nj >= h - 1) continue;
                const nk = nj * w + ni;
                if (g[nk] || dist[nk] >= 0) continue;
                dist[nk] = dist[k] + 1; q.push(nk);
            }
        }
        let open = 0, far = start;
        for (let k = 0; k < w * h; k++) {
            if (!g[k] && dist[k] < 0) g[k] = 1;
            if (!g[k]) { open++; if (dist[k] > dist[far]) far = k; }
        }
        if (open < 850 || dist[far] < 40) continue;
        const C = { kind, w, h, cell, grid: g, size: w * cell };
        const cx = (k) => ((k % w) + 0.5) * cell, cz = (k) => (((k / w) | 0) + 0.5) * cell;
        C.entry = { x: ex * cell + cell / 2, z: (h - 3) * cell + cell / 2 };
        C.spawn = { x: C.entry.x, z: C.entry.z - 4 };
        C.far = { x: cx(far), z: cz(far) };
        // an underground pool in the grotto: open cells far from the walls turn to water
        C.pool = [];
        // nodes: things that grow against the walls, and in the open
        const wallNear = (k) => { const i = k % w, j = (k / w) | 0; let c = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c += g[(j + dj) * w + i + di]; return c; };
        const spotItems = Object.values(ITEMS).filter((it) => it.spot === kind);
        const WEIGHT = { c: 10, u: 3.4, r: 1.6 };
        const tot = spotItems.reduce((a, it) => a + WEIGHT[it.rarity], 0);
        const nodes = [];
        const want = kind === 'cave1' ? 46 : 34;
        for (let tries = 0; tries < 6000 && nodes.length < want; tries++) {
            const k = rng.int(0, w * h - 1);
            if (g[k] || dist[k] < 6) continue;
            if (wallNear(k) < 1 && rng() < 0.7) continue;
            const x = cx(k) + rng.range(-0.4, 0.4), z = cz(k) + rng.range(-0.4, 0.4);
            if (nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 3.5)) continue;
            if (Math.hypot(x - C.far.x, z - C.far.z) < 5) continue;
            let item;
            if (nodes.length < spotItems.length) item = spotItems[nodes.length].id;
            else { let r = rng() * tot; item = spotItems[0].id; for (const it of spotItems) { r -= WEIGHT[it.rarity]; if (r <= 0) { item = it.id; break; } } }
            nodes.push({ item, x, z });
        }
        C.nodes = nodes;
        // crystals and stalagmites for the view (stalagmites block)
        C.crystals = []; C.colliders = [];
        for (let tries = 0; tries < 3000 && C.crystals.length < 70; tries++) {
            const k = rng.int(0, w * h - 1);
            if (g[k] || wallNear(k) < 1) continue;
            C.crystals.push({ x: cx(k) + rng.range(-0.6, 0.6), z: cz(k) + rng.range(-0.6, 0.6), s: rng.range(0.5, 1.4), hue: rng(), rot: rng() * 6 });
        }
        for (let tries = 0; tries < 2000 && C.colliders.length < 26; tries++) {
            const k = rng.int(0, w * h - 1);
            if (g[k] || dist[k] < 8 || wallNear(k) > 0) continue;
            const x = cx(k), z = cz(k);
            if (nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 2.5) || Math.hypot(x - C.far.x, z - C.far.z) < 6) continue;
            C.colliders.push({ x, z, r: 0.5, h: rng.range(1, 2.6), kind: 'stalagmite' });
        }
        C.dist = dist;
        return C;
    }
    throw new Error('cave generation failed');
}

// ------------------------------------------------------------------ queries
const NV = N + 1;
/** Terrain height at a point (bilinear over the vertex grid). */
export function hAt(W, x, z) {
    const fx = clamp(x / CELL, 0, N - 0.001), fz = clamp(z / CELL, 0, N - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const H = W.H;
    return lerp(lerp(H[j * NV + i], H[j * NV + i + 1], tx), lerp(H[(j + 1) * NV + i], H[(j + 1) * NV + i + 1], tx), tz);
}

/** Where your feet are: the terrain, or a bridge deck over the river. */
export function groundAt(W, zone, x, z) {
    if (zone !== 'over') return 0;
    let h = hAt(W, x, z);
    for (const br of W.bridges) {
        const vx = br.x2 - br.x1, vz = br.z2 - br.z1, L2 = vx * vx + vz * vz;
        const t = ((x - br.x1) * vx + (z - br.z1) * vz) / L2;
        if (t < -0.02 || t > 1.02) continue;
        const d = Math.abs((x - br.x1) * vz - (z - br.z1) * vx) / Math.sqrt(L2);
        if (d < br.w / 2 + 0.3) h = Math.max(h, br.y + Math.sin(clamp(t, 0, 1) * Math.PI) * 0.6);
    }
    return h;
}

export function cellIndex(W, x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    if (i < 0 || j < 0 || i >= N || j >= N) return -1;
    return j * N + i;
}
export function biomeAt(W, x, z) { const k = cellIndex(W, x, z); return k < 0 ? BIOME.SEA : W.B[k]; }
export function onPath(W, x, z) { const k = cellIndex(W, x, z); return k >= 0 && W.PATH[k] > 0; }

/** Can you stand here? Terrain, water and cave walls (not trees: those are colliders). */
export function walkable(W, zone, x, z) {
    if (zone === 'over') { const k = cellIndex(W, x, z); return k >= 0 && W.WALK[k] === 1; }
    const C = W.caves[zone];
    const i = Math.floor(x / C.cell), j = Math.floor(z / C.cell);
    if (i < 0 || j < 0 || i >= C.w || j >= C.h) return false;
    return C.grid[j * C.w + i] === 0;
}

/** Colliders near a point (trees, rocks, the tower; stalagmites in caves). */
export function collidersNear(W, zone, x, z, out = []) {
    out.length = 0;
    if (zone !== 'over') { for (const c of W.caves[zone].colliders) if (Math.abs(c.x - x) < 3 && Math.abs(c.z - z) < 3) out.push(c); return out; }
    const { B, M, grid } = W.chash;
    const i = clamp(Math.floor(x / B), 0, M - 1), j = clamp(Math.floor(z / B), 0, M - 1);
    for (const idx of grid[j * M + i]) out.push(W.colliders[idx]);
    return out;
}

/** A region name for the HUD. */
export function placeName(W, zone, x, z) {
    if (zone === 'cave1') return 'Glimmerdeep';
    if (zone === 'cave2') return 'Underglass Grotto';
    const L = W.L;
    const near = (p, r) => Math.hypot(p.x - x, p.z - z) < r;
    if (near(L.tower, 30)) return 'Hazel Tower';
    if (near(L.oak, 22)) return 'The Great Oak';
    if (near(L.garden, 14)) return "Pip's Garden";
    if (near(L.stones, 16)) return 'The Standing Stones';
    if (near(L.stall, 18)) return 'Cragside Stall';
    if (near(L.tidepools, 18)) return 'The Tidepools';
    if (near(L.cove, 20)) return 'Saltmere Cove';
    const k = cellIndex(W, x, z);
    if (k >= 0 && W.RD[k] < W.RW[k] + 10) return 'Willowrun';
    return BIOME_NAMES[biomeAt(W, x, z)];
}

// ------------------------------------------------------------------ navigation (the bot, tap-to-walk)
/** A* over the zone's grid, avoiding colliders. Returns world points, or null. */
export function findPath(W, zone, ax, az, bx, bz, maxNodes = 250000) {
    const over = zone === 'over';
    const C = over ? null : W.caves[zone];
    const w = over ? N : C.w, h = over ? N : C.h, cell = over ? CELL : C.cell;
    if (!W._block) W._block = {};
    if (!W._block[zone]) {
        const blk = new Uint8Array(w * h);
        for (let k = 0; k < w * h; k++) blk[k] = over ? (W.WALK[k] ? 0 : 1) : C.grid[k];
        const cols = over ? W.colliders : C.colliders;
        for (const c of cols) {
            const r = c.r + 0.25;
            for (let j = Math.floor((c.z - r) / cell); j <= Math.floor((c.z + r) / cell); j++) {
                for (let i = Math.floor((c.x - r) / cell); i <= Math.floor((c.x + r) / cell); i++) {
                    if (i < 0 || j < 0 || i >= w || j >= h) continue;
                    const px = (i + 0.5) * cell, pz = (j + 0.5) * cell;
                    if (Math.hypot(px - c.x, pz - c.z) < r + cell * 0.35) blk[j * w + i] = 1;
                }
            }
        }
        W._block[zone] = blk;
    }
    const blk = W._block[zone];
    const toK = (x, z) => clamp(Math.floor(z / cell), 0, h - 1) * w + clamp(Math.floor(x / cell), 0, w - 1);
    const free = (k) => {
        if (!blk[k]) return k;
        const i0 = k % w, j0 = (k / w) | 0;
        for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
            const i = i0 + di, j = j0 + dj;
            if (i >= 0 && j >= 0 && i < w && j < h && !blk[j * w + i]) return j * w + i;
        }
        return -1;
    };
    const s = free(toK(ax, az)), t = free(toK(bx, bz));
    if (s < 0 || t < 0) return null;
    const g = new Float64Array(w * h).fill(Infinity), from = new Int32Array(w * h).fill(-1), closed = new Uint8Array(w * h);
    const heap = [];
    const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const ti = t % w, tj = (t / w) | 0;
    g[s] = 0; push(s, 0);
    let seen = 0;
    while (heap.length && seen++ < maxNodes) {
        const [, k] = pop();
        if (closed[k]) continue;
        closed[k] = 1;
        if (k === t) break;
        const i = k % w, j = (k / w) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const ni = i + di, nj = j + dj;
            if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
            const nk = nj * w + ni;
            if (blk[nk]) continue;
            if (di && dj && (blk[j * w + ni] || blk[nj * w + i])) continue;   // no corner cutting
            const cost = (di && dj ? 1.414 : 1) * (over && W.PATH[nk] ? 0.8 : 1);
            const ng = g[k] + cost;
            if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + Math.hypot(ni - ti, nj - tj) * 0.8); }
        }
    }
    if (from[t] < 0 && s !== t) return null;
    const out = [];
    for (let k = t; k >= 0; k = from[k]) { out.push({ x: ((k % w) + 0.5) * cell, z: (((k / w) | 0) + 0.5) * cell }); if (k === s) break; }
    out.reverse();
    // drop points on a straight run
    const simp = [out[0]];
    for (let i = 1; i < out.length - 1; i++) {
        const a = simp[simp.length - 1], b = out[i], c = out[i + 1];
        if (Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) > 0.01) simp.push(b);
    }
    simp.push(out[out.length - 1]);
    simp.push({ x: bx, z: bz });
    return simp;
}
