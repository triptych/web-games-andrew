// Board puzzles: sigil lights, astrolabe rings, alchemy flasks, glyph locks and portrait restoration. Pure.
// Each kind: init(def) → state, apply(S, cmd) → events or null (illegal), won(S), solve(S) → commands or null.

import { makeRng, hashSeed } from '../../rng.js';

// ------------------------------------------------------------------ sigil lights
// A w×h board of sigils (holes in def.holes are not part of it). Pressing one flips it and the cells of its
// pattern. Light them all. def.presses are applied from the all-lit board, so every board is solvable.

export const PATTERNS = {
    plus: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]],
    cross: [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]],
    ring: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]],
    line: [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0]],
};

export const lights = {
    init(def) {
        const { w, h } = def;
        const holes = new Set((def.holes || []).map(([x, y]) => y * w + x));
        const S = { w, h, pattern: def.pattern || 'plus', holes: [...holes], on: Array(w * h).fill(1) };
        for (let i = 0; i < w * h; i++) if (holes.has(i)) S.on[i] = 0;
        for (const [x, y] of def.presses) flip(S, x, y);
        return S;
    },
    apply(S, c) {
        if (c.x < 0 || c.y < 0 || c.x >= S.w || c.y >= S.h || S.holes.includes(c.y * S.w + c.x)) return null;
        flip(S, c.x, c.y);
        return [{ type: 'flip', x: c.x, y: c.y }];
    },
    won(S) { return S.on.every((v, i) => v || S.holes.includes(i)); },
    /** Gaussian elimination over GF(2), then the lightest solution over the null space. */
    solve(S) {
        const cells = [];
        for (let i = 0; i < S.w * S.h; i++) if (!S.holes.includes(i)) cells.push(i);
        const n = cells.length, col = new Map(cells.map((c, k) => [c, k]));
        const rows = cells.map((c) => {
            const r = Array(n + 1).fill(0);
            r[n] = S.on[c] ? 0 : 1;
            return r;
        });
        cells.forEach((c, k) => {          // pressing cell k flips every cell in its pattern
            for (const t of reach(S, c % S.w, (c / S.w) | 0)) rows[col.get(t)][k] ^= 1;
        });
        const piv = [];
        let r = 0;
        for (let k = 0; k < n && r < n; k++) {
            const p = rows.findIndex((row, i) => i >= r && row[k]);
            if (p < 0) continue;
            [rows[r], rows[p]] = [rows[p], rows[r]];
            for (let i = 0; i < n; i++) if (i !== r && rows[i][k]) for (let j = k; j <= n; j++) rows[i][j] ^= rows[r][j];
            piv.push(k); r++;
        }
        if (rows.slice(r).some((row) => row[n])) return null;
        const free = [...Array(n).keys()].filter((k) => !piv.includes(k));
        let best = null;
        for (let m = 0; m < 1 << Math.min(free.length, 12); m++) {
            const x = Array(n).fill(0);
            free.forEach((k, i) => { x[k] = (m >> i) & 1; });
            piv.forEach((k, i) => { let v = rows[i][n]; for (const f of free) if (rows[i][f] && x[f]) v ^= 1; x[k] = v; });
            const cnt = x.reduce((a, b) => a + b, 0);
            if (!best || cnt < best.cnt) best = { cnt, x };
        }
        return best.x.map((v, k) => (v ? { x: cells[k] % S.w, y: (cells[k] / S.w) | 0 } : null)).filter(Boolean);
    },
};

function reach(S, x, y) {
    const out = [];
    for (const [dx, dy] of PATTERNS[S.pattern]) {
        const a = x + dx, b = y + dy;
        if (a < 0 || b < 0 || a >= S.w || b >= S.h) continue;
        const i = b * S.w + a;
        if (!S.holes.includes(i)) out.push(i);
    }
    return out;
}
function flip(S, x, y) { for (const i of reach(S, x, y)) S.on[i] ^= 1; }

// ------------------------------------------------------------------ astrolabe rings
// n rings of `size` notches. Each lever turns several rings at once (def.levers: deltas per ring), either way
// (cmd.d = 1 or -1). Bring every ring's mark to the top. def.scramble pulls levers from the solved state, so
// every start is solvable.

export const rings = {
    init(def) {
        const S = { size: def.size, levers: def.levers, pos: Array(def.levers[0].length).fill(0) };
        for (const b of def.scramble) turn(S, b);
        return S;
    },
    apply(S, c) {
        const d = c.d ?? 1;
        if (!(c.b >= 0 && c.b < S.levers.length) || (d !== 1 && d !== -1)) return null;
        turn(S, c.b, d);
        return [{ type: 'turn', b: c.b, d }];
    },
    won(S) { return S.pos.every((p) => p === 0); },
    solve(S) { return bfsSmall(S, rings, S.levers.flatMap((_, b) => [{ b, d: 1 }, { b, d: -1 }]), (T) => T.pos.join(',')); },
};
function turn(S, b, d = 1) { S.pos = S.pos.map((p, i) => (((p + d * S.levers[b][i]) % S.size) + S.size) % S.size); }

// ------------------------------------------------------------------ alchemy flasks
// Flasks with capacities; pour one into another until the source is empty or the target full. def.goal is
// { amount } (any flask holds exactly that) or { exact: [...] }.

export const pour = {
    init(def) { return { caps: def.caps, vol: def.start.slice(), goal: def.goal }; },
    apply(S, c) {
        const { a, b } = c;
        if (a === b || !(a >= 0 && a < S.caps.length) || !(b >= 0 && b < S.caps.length)) return null;
        const n = Math.min(S.vol[a], S.caps[b] - S.vol[b]);
        if (n <= 0) return null;
        S.vol[a] -= n; S.vol[b] += n;
        return [{ type: 'pour', a, b, n }];
    },
    won(S) {
        if (S.goal.exact) return S.goal.exact.every((v, i) => v < 0 || S.vol[i] === v);
        return S.vol.includes(S.goal.amount);
    },
    solve(S) {
        const cmds = [];
        for (let a = 0; a < S.caps.length; a++) for (let b = 0; b < S.caps.length; b++) if (a !== b) cmds.push({ a, b });
        return bfsSmall(S, pour, cmds, (T) => T.vol.join(','));
    },
};

// ------------------------------------------------------------------ glyph locks
// Wheels of glyphs; turn each until the lock reads the answer. The answer is a clue found on another floor.

export const GLYPHS = ['moon', 'sun', 'star', 'eye', 'key', 'flame', 'wave', 'leaf'];

export const cipher = {
    init(def) { return { n: GLYPHS.length, at: def.answer.map(() => 0), answer: def.answer.slice() }; },
    apply(S, c) {
        if (!(c.w >= 0 && c.w < S.at.length) || (c.d !== 1 && c.d !== -1)) return null;
        S.at[c.w] = (S.at[c.w] + c.d + S.n) % S.n;
        return [{ type: 'click', w: c.w }];
    },
    won(S) { return S.at.every((g, i) => g === S.answer[i]); },
    solve(S) {
        const out = [];
        S.at.forEach((g, w) => {
            const fwd = (S.answer[w] - g + S.n) % S.n;
            const d = fwd <= S.n / 2 ? 1 : -1, k = d > 0 ? fwd : S.n - fwd;
            for (let i = 0; i < k; i++) out.push({ w, d });
        });
        return out;
    },
};

// ------------------------------------------------------------------ portrait restoration (sliding tiles)
// An n×n painting cut into tiles with one missing. def.seed and def.scramble shuffle it by legal moves from the
// solved picture, so it is always solvable. A command names the tile to slide into the gap.

export const slide = {
    init(def) {
        const n = def.n, S = { n, art: def.art, t: [...Array(n * n).keys()] };   // t[cell] = tile; tile n*n-1 is the gap
        const rng = makeRng(hashSeed(def.seed));
        let last = -1;
        for (let k = 0; k < def.scramble; k++) {
            const g = S.t.indexOf(n * n - 1);
            const opts = nbrs(n, g).filter((c) => c !== last);
            const c = opts[Math.floor(rng() * opts.length)];
            [S.t[g], S.t[c]] = [S.t[c], S.t[g]];
            last = g;
        }
        return S;
    },
    apply(S, c) {
        const g = S.t.indexOf(S.n * S.n - 1);
        if (!nbrs(S.n, g).includes(c.i)) return null;
        [S.t[g], S.t[c.i]] = [S.t[c.i], S.t[g]];
        return [{ type: 'slide', from: c.i, to: g }];
    },
    won(S) { return S.t.every((v, i) => v === i); },
    /** IDA* with the Manhattan distance: optimal and quick for 3×3 and the gentle 4×4s used here. */
    solve(S) {
        const n = S.n, gap = n * n - 1, t = S.t.slice();
        const h = () => { let s = 0; t.forEach((v, i) => { if (v !== gap) s += Math.abs((v % n) - (i % n)) + Math.abs(((v / n) | 0) - ((i / n) | 0)); }); return s; };
        const path = [];
        let found = null;
        const dfs = (g, depth, bound, prev) => {
            const f = depth + h();
            if (f > bound) return f;
            if (t.every((v, i) => v === i)) { found = path.slice(); return -1; }
            let min = Infinity;
            for (const c of nbrs(n, g)) {
                if (c === prev) continue;
                [t[g], t[c]] = [t[c], t[g]]; path.push({ i: c });
                const r = dfs(c, depth + 1, bound, g);
                path.pop(); [t[g], t[c]] = [t[c], t[g]];
                if (r === -1) return -1;
                if (r < min) min = r;
            }
            return min;
        };
        let bound = h();
        for (let k = 0; k < 80 && !found; k++) {
            const r = dfs(t.indexOf(gap), 0, bound, -1);
            if (r === -1) break;
            bound = r;
        }
        return found;
    },
};

export function nbrs(n, i) {
    const x = i % n, y = (i / n) | 0, out = [];
    if (y > 0) out.push(i - n);
    if (y < n - 1) out.push(i + n);
    if (x > 0) out.push(i - 1);
    if (x < n - 1) out.push(i + 1);
    return out;
}

/** Shortest command list for a small state space. */
export function bfsSmall(S0, K, cmds, key) {
    const clone = (S) => JSON.parse(JSON.stringify(S));
    if (K.won(S0)) return [];
    const seen = new Set([key(S0)]);
    let q = [{ S: S0, p: [] }];
    while (q.length) {
        const nq = [];
        for (const { S, p } of q) {
            for (const c of cmds) {
                const T = clone(S);
                if (!K.apply(T, c)) continue;
                const k = key(T);
                if (seen.has(k)) continue;
                seen.add(k);
                const np = p.concat([c]);
                if (K.won(T)) return np;
                nq.push({ S: T, p: np });
            }
        }
        q = nq;
    }
    return null;
}
