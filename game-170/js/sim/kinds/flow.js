// Moonlight mirrors and mana conduits. Pure.

import { makeRng, hashSeed } from '../../rng.js';

// ------------------------------------------------------------------ moonlight mirrors
// rows: '#' wall  '.' empty  '/' '\' a mirror you can turn  '1' '2' fixed '/' and '\'  'S' a half-silvered
// pane (the light goes straight on AND turns as '/' would). def.src: [{ x, y, dir, col }]; def.gems:
// [{ x, y, col }]. Light every gem with a beam of its own colour.

const D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

export const beam = {
    init(def) {
        const rows = def.rows, h = rows.length, w = Math.max(...rows.map((r) => r.length));
        const cells = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push(rows[y][x] ?? '#');
        return { w, h, cells, src: def.src, gems: def.gems };
    },
    apply(S, c) {
        const i = c.y * S.w + c.x;
        const m = S.cells[i];
        if (m !== '/' && m !== '\\') return null;
        S.cells[i] = m === '/' ? '\\' : '/';
        return [{ type: 'turn', x: c.x, y: c.y }];
    },
    won(S) { const lit = trace(S).lit; return S.gems.every((g, k) => lit[k]); },
    solve(S) {
        const mir = [];
        S.cells.forEach((m, i) => { if (m === '/' || m === '\\') mir.push(i); });
        let best = null;
        const T = { ...S, cells: S.cells.slice() };
        for (let mask = 0; mask < 1 << mir.length; mask++) {
            let flips = 0;
            mir.forEach((i, k) => {
                const want = (mask >> k) & 1 ? '\\' : '/';
                T.cells[i] = want;
                if (want !== S.cells[i]) flips++;
            });
            if (best && flips >= best.flips) continue;
            if (beam.won(T)) best = { flips, cells: T.cells.slice() };
        }
        if (!best) return null;
        return mir.filter((i) => best.cells[i] !== S.cells[i]).map((i) => ({ x: i % S.w, y: (i / S.w) | 0 }));
    },
};

/** Every beam segment ([x0,y0,x1,y1,col]) and which gems are lit. */
export function trace(S) {
    const segs = [], lit = S.gems.map(() => false);
    const gemAt = new Map(S.gems.map((g, k) => [g.y * S.w + g.x, k]));
    const srcAt = new Set(S.src.map((s) => s.y * S.w + s.x));
    const seen = new Set();
    const stack = S.src.map((s) => ({ x: s.x, y: s.y, dx: D[s.dir][0], dy: D[s.dir][1], col: s.col || 'w' }));
    while (stack.length) {
        let { x, y, dx, dy, col } = stack.pop();
        const sx = x, sy = y;
        for (let guard = 0; guard < 400; guard++) {
            const nx = x + dx, ny = y + dy;
            const key = `${nx},${ny},${dx},${dy},${col}`;
            if (seen.has(key)) { segs.push([sx, sy, nx, ny, col]); break; }
            seen.add(key);
            if (nx < 0 || ny < 0 || nx >= S.w || ny >= S.h) { segs.push([sx, sy, x + dx * 0.5, y + dy * 0.5, col]); break; }
            const i = ny * S.w + nx, m = S.cells[i];
            if (gemAt.has(i)) {
                const k = gemAt.get(i);
                if ((S.gems[k].col || 'w') === col) lit[k] = true;
                segs.push([sx, sy, nx, ny, col]);
                break;
            }
            if (m === '#' || srcAt.has(i)) { segs.push([sx, sy, x + dx * 0.5, y + dy * 0.5, col]); break; }
            x = nx; y = ny;
            if (m === '/' || m === '1') { segs.push([sx, sy, x, y, col]); stack.push({ x, y, dx: -dy, dy: -dx, col }); break; }
            if (m === '\\' || m === '2') { segs.push([sx, sy, x, y, col]); stack.push({ x, y, dx: dy, dy: dx, col }); break; }
            if (m === 'S') { segs.push([sx, sy, x, y, col]); stack.push({ x, y, dx, dy, col }, { x, y, dx: -dy, dy: -dx, col }); break; }
        }
    }
    return { segs, lit };
}

// ------------------------------------------------------------------ mana conduits
// A w×h board of pipe pieces (bits: 1 up, 2 right, 4 down, 8 left). The pieces form a tree from the font; every
// piece was turned a random number of quarter turns. Turn them back until every pipe meets its neighbour.

export const pipes = {
    init(def) {
        const { w, h } = def;
        const holes = new Set((def.holes || []).map(([x, y]) => y * w + x));
        const rng = makeRng(hashSeed(def.seed));
        const sol = Array(w * h).fill(0);
        const src = def.src[1] * w + def.src[0];
        // randomised depth-first spanning tree from the font
        const seen = new Set([src]), stack = [src];
        while (stack.length) {
            const c = stack[stack.length - 1];
            const opts = [];
            for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
                const x = (c % w) + dx, y = ((c / w) | 0) + dy, n = y * w + x;
                if (x < 0 || y < 0 || x >= w || y >= h || holes.has(n) || seen.has(n)) continue;
                opts.push([bit, n, back]);
            }
            if (!opts.length) { stack.pop(); continue; }
            const [bit, n, back] = opts[Math.floor(rng() * opts.length)];
            sol[c] |= bit; sol[n] |= back; seen.add(n); stack.push(n);
        }
        const m = sol.map((v) => { let r = v; const k = Math.floor(rng() * 4); for (let i = 0; i < k; i++) r = rot(r); return r; });
        // never start solved
        if (m.every((v, i) => v === sol[i])) { const i = sol.findIndex((v) => v && v !== 5 && v !== 10 && v !== 15); m[i] = rot(m[i]); }
        return { w, h, src, holes: [...holes], m, sol };
    },
    apply(S, c) {
        const i = c.y * S.w + c.x;
        if (c.x < 0 || c.y < 0 || c.x >= S.w || c.y >= S.h || S.holes.includes(i)) return null;
        S.m[i] = rot(S.m[i]);
        return [{ type: 'turn', x: c.x, y: c.y }];
    },
    won(S) { return flowFrom(S).every((v, i) => v || S.holes.includes(i)) && sealed(S); },
    solve(S) {
        const out = [];
        S.m.forEach((v, i) => {
            if (S.holes.includes(i)) return;
            let r = v, k = 0;
            while (r !== S.sol[i] && k < 4) { r = rot(r); k++; }
            for (let j = 0; j < k; j++) out.push({ x: i % S.w, y: (i / S.w) | 0 });
        });
        return out;
    },
};

export const rot = (m) => ((m << 1) | (m >> 3)) & 15;

/** Which cells the mana reaches from the font through matched joints. */
export function flowFrom(S) {
    const on = Array(S.w * S.h).fill(false);
    const q = [S.src];
    on[S.src] = true;
    while (q.length) {
        const c = q.pop(), x = c % S.w, y = (c / S.w) | 0;
        for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
            if (!(S.m[c] & bit)) continue;
            const nx = x + dx, ny = y + dy, n = ny * S.w + nx;
            if (nx < 0 || ny < 0 || nx >= S.w || ny >= S.h || on[n] || !(S.m[n] & back)) continue;
            on[n] = true; q.push(n);
        }
    }
    return on;
}

/** No pipe end leaks: every joint meets a joint. */
function sealed(S) {
    for (let c = 0; c < S.w * S.h; c++) {
        const x = c % S.w, y = (c / S.w) | 0;
        for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
            if (!(S.m[c] & bit)) continue;
            const nx = x + dx, ny = y + dy, n = ny * S.w + nx;
            if (nx < 0 || ny < 0 || nx >= S.w || ny >= S.h || !(S.m[n] & back)) return false;
        }
    }
    return true;
}
