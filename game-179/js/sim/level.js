// Seeded expedition maps. Pure: the same spec always builds the same map, so nothing about it is
// ever saved. A map is a W×H grid of CELL-metre cells: open canyon floor at a height, or solid rock.
//
// 1. Cellular-automaton canyons; keep the largest open region.
// 2. Smooth heights from value noise, quantised to 0.5 m and relaxed so neighbours differ by at
//    most 0.5 m (walkable everywhere), then a few mesas raised 1 m (reached by jumping: pickups).
// 3. Pools of lava or toxic water in the lowest hollows (biomes that have them).
// 4. The landing zone, then objectives spread by walking distance, enemies, pickups and hazards.
// validate() proves every objective and the extraction zone can be walked to from the start.

import { CELL, SKY, STEP_UP } from '../config.js';
import { makeRng, seedOf } from '../rng.js';
import { BIOMES, ENEMIES } from './data.js';

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function generateLevel(spec) {
    for (let attempt = 0; attempt < 30; attempt++) {
        const L = tryGenerate(spec, attempt);
        if (L && validate(L).ok) { L.attempt = attempt; return L; }
    }
    throw new Error(`no valid map for seed ${spec.seed}`);
}

function valueNoise(rng, W, H, scale) {
    const gw = Math.ceil(W / scale) + 2, gh = Math.ceil(H / scale) + 2;
    const g = new Float32Array(gw * gh).map(() => rng());
    const out = new Float32Array(W * H);
    const sm = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = sm(fx - ix), ty = sm(fy - iy);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        out[y * W + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
    return out;
}

function tryGenerate(spec, attempt) {
    const rng = makeRng(seedOf(spec.seed, attempt, 177));
    const B = BIOMES[spec.biome];
    const big = spec.type === 'final' || spec.type === 'clash';
    const W = big ? 46 : 42, H = big ? 46 : 42, N = W * H;
    const L = {
        W, H, N, biome: spec.biome, type: spec.type,
        solid: new Uint8Array(N).fill(1),
        floor: new Float32Array(N),
        ceil: new Float32Array(N).fill(SKY),
        top: new Float32Array(N),           // solid cells: rock height for the view
        liquid: new Uint8Array(N),          // 1 lava, 2 toxic
        mesa: new Uint8Array(N),
        start: -1, startYaw: 0, extract: -1,
        objectives: [], enemies: [], pickups: [], vents: [], puffs: [],
    };

    // ---------------------------------------------------------------- 1. canyons
    let open = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const edge = x < 2 || y < 2 || x >= W - 2 || y >= H - 2;
        open[y * W + x] = !edge && rng() > 0.4 ? 1 : 0;
    }
    for (let it = 0; it < 5; it++) {
        const nx = new Uint8Array(N);
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            let n = 0;
            for (const [ox, oy] of D8) n += open[(y + oy) * W + x + ox];
            const i = y * W + x;
            nx[i] = (n >= 5 || (open[i] && n >= 4)) ? 1 : 0;
            if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) nx[i] = 0;
        }
        open = nx;
    }
    // keep the largest region
    const comp = new Int32Array(N).fill(-1);
    let best = -1, bestN = 0;
    for (let i = 0; i < N; i++) {
        if (!open[i] || comp[i] >= 0) continue;
        const q = [i]; comp[i] = i; let n = 0;
        while (q.length) {
            const c = q.pop(); n++;
            const x = c % W, y = (c / W) | 0;
            for (const [ox, oy] of D4) {
                const j = (y + oy) * W + x + ox;
                if (open[j] && comp[j] < 0) { comp[j] = i; q.push(j); }
            }
        }
        if (n > bestN) { bestN = n; best = i; }
    }
    if (bestN < N * 0.32) return null;
    for (let i = 0; i < N; i++) L.solid[i] = comp[i] === best ? 0 : 1;

    // ---------------------------------------------------------------- 2. heights
    const n1 = valueNoise(rng, W, H, 9), n2 = valueNoise(rng, W, H, 4);
    const amp = spec.biome === 'volcanic' ? 9 : spec.biome === 'marsh' ? 4 : 7;
    for (let i = 0; i < N; i++) L.floor[i] = Math.round((n1[i] * 0.8 + n2[i] * 0.2) * amp * 2) / 2;
    relax(L);
    // rock pillars and boulders for cover: single cells and the odd 2×2
    const nPillar = Math.round(N * 0.012);
    for (let k = 0; k < nPillar; k++) {
        const c = randomOpen(L, rng);
        const x = c % W, y = (c / W) | 0, s = rng() < 0.3 ? 2 : 1;
        for (let oy = 0; oy < s; oy++) for (let ox = 0; ox < s; ox++) {
            if (x + ox < W - 2 && y + oy < H - 2) L.solid[(y + oy) * W + x + ox] = 1;
        }
    }
    // mesas: small plateaus 1 m up (a jump), never under the landing zone
    const nMesa = rng.int(4, 7);
    for (let k = 0; k < nMesa; k++) {
        const c = randomOpen(L, rng);
        const cx = c % W, cy = (c / W) | 0, r = rng.int(1, 2);
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
            const i = y * W + x;
            if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || L.solid[i]) continue;
            L.mesa[i] = 1;
        }
    }
    // rock heights for the view
    for (let i = 0; i < N; i++) {
        if (!L.solid[i]) continue;
        let f = 0, n = 0;
        const x = i % W, y = (i / W) | 0;
        for (const [ox, oy] of D8) { const j = (y + oy) * W + x + ox; if (j >= 0 && j < N && !L.solid[j]) { f = Math.max(f, L.floor[j]); n++; } }
        L.top[i] = f + (n ? 3.5 : 8) + rng() * 7;
    }

    // ---------------------------------------------------------------- 4a. landing zone: the flattest wide spot
    let lz = -1, lzScore = -1e9;
    for (let tries = 0; tries < 300; tries++) {
        const c = randomOpen(L, rng);
        const x = c % W, y = (c / W) | 0;
        let ok = true, spread = 0;
        for (let oy = -2; oy <= 2 && ok; oy++) for (let ox = -2; ox <= 2; ox++) {
            const j = (y + oy) * W + x + ox;
            if (x + ox < 1 || y + oy < 1 || x + ox >= W - 1 || y + oy >= H - 1 || L.solid[j]) { ok = false; break; }
            spread = Math.max(spread, Math.abs(L.floor[j] - L.floor[c]));
        }
        if (!ok) continue;
        const edge = Math.min(x, y, W - x, H - y);
        const score = -spread * 4 - edge * 0.2 + rng();
        if (score > lzScore) { lzScore = score; lz = c; }
    }
    if (lz < 0) return null;
    // flatten it into a pad
    {
        const x = lz % W, y = (lz / W) | 0, f = L.floor[lz];
        for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) { const j = (y + oy) * W + x + ox; L.floor[j] = f; L.mesa[j] = 0; }
        relaxAround(L, lz, 4);
    }
    // raise the mesas now that the pad is cut
    for (let i = 0; i < N; i++) if (L.mesa[i] && !L.solid[i]) L.floor[i] += 1.0;

    // ---------------------------------------------------------------- 3. liquid
    const liq = B.liquid === 'lava' ? 1 : B.liquid === 'toxic' ? 2 : 0;
    const dStart = bfs(L, lz, true);
    if (liq) {
        const hs = [];
        for (let i = 0; i < N; i++) if (!L.solid[i] && !L.mesa[i] && dStart[i] > 5) hs.push(L.floor[i]);
        hs.sort((a, b) => a - b);
        const cut = hs[Math.floor(hs.length * 0.11)] ?? -1;
        for (let i = 0; i < N; i++) if (!L.solid[i] && !L.mesa[i] && dStart[i] > 5 && L.floor[i] <= cut) { L.liquid[i] = liq; L.floor[i] -= 0.1; }
    }

    L.start = lz;
    // face the most open direction
    {
        let bestD = -1;
        for (let k = 0; k < 8; k++) {
            const a = k * Math.PI / 4, dx = Math.sin(a), dz = -Math.cos(a);
            let d = 0;
            for (let s = 1; s < 20; s++) {
                const j = cellIdx(L, (lz % W + 0.5) * CELL + dx * s * CELL, (((lz / W) | 0) + 0.5) * CELL + dz * s * CELL);
                if (j < 0 || L.solid[j]) break;
                d = s;
            }
            if (d > bestD) { bestD = d; L.startYaw = a; }
        }
    }

    // ---------------------------------------------------------------- 4b. objectives
    const walk = bfs(L, lz, false);
    const reach = [];
    for (let i = 0; i < N; i++) if (walk[i] >= 0 && !L.liquid[i] && !L.mesa[i]) reach.push(i);
    if (reach.length < 200) return null;
    const taken = [lz];
    const far = (minFrac) => {
        // farthest-ish reachable cell that is also far from objectives already placed
        let bi = -1, bs = -1;
        const maxW = Math.max(...reach.map((i) => walk[i]));
        for (let k = 0; k < 400; k++) {
            const i = reach[Math.floor(rng() * reach.length)];
            if (walk[i] < maxW * minFrac) continue;
            if (!flatAround(L, i)) continue;
            let dmin = 1e9;
            for (const t of taken) dmin = Math.min(dmin, Math.hypot((i % W) - (t % W), ((i / W) | 0) - ((t / W) | 0)));
            const s = dmin * 1.5 + walk[i] * 0.3 + rng() * 3;
            if (s > bs) { bs = s; bi = i; }
        }
        if (bi >= 0) taken.push(bi);
        return bi;
    };
    const obj = (kind, minFrac, extra = {}) => {
        const c = far(minFrac);
        if (c < 0) return false;
        L.objectives.push({ kind, cell: c, ...extra });
        return true;
    };
    let ok = true;
    if (spec.type === 'rescue') ok = obj('pod', 0.6);
    else if (spec.type === 'recon') ok = obj('blackbox', 0.55) && obj('scan', 0.35) && obj('scan', 0.35);
    else if (spec.type === 'resource') for (let k = 0; k < 4 && ok; k++) ok = obj('node', 0.3);
    else if (spec.type === 'clash') ok = obj('core', 0.6, { camp: true });
    else if (spec.type === 'final') ok = obj('tempest', 0.7, { camp: true, boss: true });
    if (!ok) return null;
    L.extract = spec.type === 'rescue' ? L.objectives[0].cell : lz;

    // ---------------------------------------------------------------- 4c. enemies
    const th = spec.threat || 1;
    let nFauna = Math.round((8 + th * 4) * (spec.research?.pheromone ? 0.75 : 1));
    let nPirates = 0;
    if (spec.type === 'clash') { nPirates = 1 + th; nFauna = Math.round(nFauna * 0.5); }
    if (spec.type === 'final') { nPirates = 2 + th; nFauna = Math.round(nFauna * 0.4); }
    if ((spec.type === 'rescue' || spec.type === 'resource') && th >= 3) nPirates = 2 + (th - 3) * 2;
    const fauna = B.fauna;
    const spot = (minD, nearCell = -1, rad = 0) => {
        for (let k = 0; k < 200; k++) {
            let i;
            if (nearCell >= 0) {
                const x = nearCell % W + rng.int(-rad, rad), y = ((nearCell / W) | 0) + rng.int(-rad, rad);
                if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
                i = y * W + x;
            } else i = reach[Math.floor(rng() * reach.length)];
            if (L.solid[i] || L.liquid[i] || walk[i] < 0 || walk[i] < minD) continue;
            return i;
        }
        return -1;
    };
    // groups of fauna
    let placed = 0;
    while (placed < nFauna) {
        const anchor = spot(8);
        if (anchor < 0) break;
        const kind = fauna[Math.min(fauna.length - 1, Math.floor(Math.pow(rng(), 1.4) * fauna.length))];
        const n = kind === 'skitter' ? rng.int(3, 5) : kind === 'brute' ? 1 : rng.int(1, 2);
        for (let k = 0; k < n && placed < nFauna; k++) {
            const c = spot(7, anchor, 2);
            if (c < 0) continue;
            L.enemies.push({ type: kind, cell: c, yaw: rng() * 6.28 });
            placed++;
        }
    }
    // pirates around the camp (or roaming)
    const camp = L.objectives.find((o) => o.camp);
    for (let k = 0; k < nPirates; k++) {
        const c = camp ? spot(6, camp.cell, 5) : spot(10);
        if (c < 0) continue;
        L.enemies.push({ type: rng() < 0.28 ? 'heavy' : 'raider', cell: c, yaw: rng() * 6.28 });
    }
    if (spec.type === 'final') {
        const c = spot(6, camp.cell, 2);
        L.enemies.push({ type: 'sable', cell: c >= 0 ? c : camp.cell, yaw: 0, boss: true });
    }

    // ---------------------------------------------------------------- 4d. pickups
    const pick = (kind, n, onMesa = false) => {
        for (let k = 0; k < n; k++) {
            let c = -1;
            if (onMesa) {
                const m = []; for (let i = 0; i < N; i++) if (L.mesa[i] && !L.solid[i]) m.push(i);
                if (m.length) c = m[Math.floor(rng() * m.length)];
            } else c = spot(4);
            if (c >= 0 && !L.pickups.some((p) => p.cell === c)) L.pickups.push({ kind, cell: c });
        }
    };
    pick('health', 4); pick('shell', 3); pick('rivet', 3); pick('cell', 1);
    pick('salvage', 3); pick('salvage', 2, true); pick('health', 1, true); pick('armor', 1, true);
    if (spec.biome === 'marsh') pick('spore', 3);
    if (spec.biome === 'ash') pick('fuel', 2);
    if (spec.type === 'recon') pick('datapad', 2);
    pick('medkit', spec.type === 'rescue' ? 2 : 1);
    if (rng() < 0.5) pick('datapad', 1, true);

    // ---------------------------------------------------------------- 4e. fixed hazards
    if (B.hazards.includes('vent')) {
        for (let k = 0; k < 9; k++) { const c = spot(5); if (c >= 0) L.vents.push({ cell: c, phase: rng() * 6 }); }
    }
    if (B.hazards.includes('puff')) {
        for (let k = 0; k < 12; k++) { const c = spot(4); if (c >= 0) L.puffs.push({ cell: c }); }
    }
    return L;
}

// ==================================================================== helpers

function cellIdx(L, x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (cx < 0 || cz < 0 || cx >= L.W || cz >= L.H) return -1;
    return cz * L.W + cx;
}

function randomOpen(L, rng) {
    for (let k = 0; k < 2000; k++) {
        const i = Math.floor(rng() * L.N);
        if (!L.solid[i]) return i;
    }
    return L.solid.indexOf(0);
}

/** Lower any cell more than 0.5 m above an open neighbour until none is. */
function relax(L) {
    const { W, H, N } = L;
    for (let pass = 0; pass < 60; pass++) {
        let changed = false;
        for (let i = 0; i < N; i++) {
            if (L.solid[i]) continue;
            const x = i % W, y = (i / W) | 0;
            for (const [ox, oy] of D8) {
                const nx = x + ox, ny = y + oy;
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                const j = ny * W + nx;
                if (L.solid[j]) continue;
                if (L.floor[i] - L.floor[j] > 0.5 + 1e-6) { L.floor[i] = L.floor[j] + 0.5; changed = true; }
            }
        }
        if (!changed) break;
    }
}
function relaxAround(L, c, r) {
    // pull cells round the pad toward it, then relax the whole map again
    const { W } = L, x0 = c % W, y0 = (c / W) | 0, f = L.floor[c];
    for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) {
        if (x < 0 || y < 0 || x >= L.W || y >= L.H) continue;
        const i = y * W + x;
        if (L.solid[i]) continue;
        const d = Math.max(Math.abs(x - x0), Math.abs(y - y0)) - 2;
        if (d <= 0) continue;
        L.floor[i] = Math.max(f - d * 0.5, Math.min(f + d * 0.5, L.floor[i]));
    }
    relax(L);
}

function flatAround(L, i) {
    const x = i % L.W, y = (i / L.W) | 0;
    for (const [ox, oy] of D8) {
        const j = (y + oy) * L.W + x + ox;
        if (L.solid[j] || L.liquid[j] || Math.abs(L.floor[j] - L.floor[i]) > 0.6) return false;
    }
    return true;
}

/** Walking distance in cells from c (step rule; liquid passes when `wet`). -1 = unreachable. */
export function bfs(L, c, wet) {
    const d = new Int16Array(L.N).fill(-1);
    const q = new Int32Array(L.N);
    let h = 0, t = 0;
    q[t++] = c; d[c] = 0;
    while (h < t) {
        const i = q[h++], x = i % L.W, y = (i / L.W) | 0;
        for (const [ox, oy] of D4) {
            const nx = x + ox, ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= L.W || ny >= L.H) continue;
            const j = ny * L.W + nx;
            if (d[j] >= 0 || L.solid[j]) continue;
            if (!wet && L.liquid[j]) continue;
            if (L.floor[j] - L.floor[i] > STEP_UP + 1e-4) continue;
            d[j] = d[i] + 1;
            q[t++] = j;
        }
    }
    return d;
}

/** Every objective and the extraction cell walkable (dry, no jumps) from the start, and back. */
export function validate(L) {
    const from = bfs(L, L.start, false);
    for (const o of L.objectives) if (from[o.cell] < 0) return { ok: false, why: 'objective unreachable' };
    if (from[L.extract] < 0) return { ok: false, why: 'extraction unreachable' };
    const back = bfs(L, L.extract, false);
    for (const o of L.objectives) if (back[o.cell] < 0) return { ok: false, why: 'one-way objective' };
    return { ok: true };
}

export { ENEMIES };
