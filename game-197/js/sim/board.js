// The board: tokens, matches, gravity, blasts and what gadgets do when something next to them clears. Pure.
// G.cells[r * W + c] is a token { id, c, sp, ice, k } or null. sp: h | v (lane), bump (pop bumper), silver (silverball). k: boo | egg.
import { CHARGE, SCORE, COMBOS, RUNS } from '../config.js';
import { rule } from './machines.js';

export const W = 7, H = 8, N = W * H;
export const ix = (c, r) => r * W + c, cx = (i) => i % W, ry = (i) => Math.floor(i / W);
export const inb = (c, r) => c >= 0 && r >= 0 && c < W && r < H;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const around = (i, d8 = false) => { const o = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && (d8 || !x || !y) && inb(cx(i) + x, ry(i) + y)) o.push(ix(cx(i) + x, ry(i) + y)); return o; };
/** Is this map cell a gadget? # is a plastic and ~ is open space. */
export const isGad = (ch) => ch !== '.' && ch !== '#' && ch !== '~';
export const open = (G, i) => G.map[i] === '.';
export const movable = (t) => !!t && !t.ice && t.k !== 'boo';
const plain = (t) => t && !t.sp && !t.ice && !t.k;

/** Every event carries a picture of the counters as they were, so the scoreboard can follow the show and not run ahead of it. */
export function emit(G, type, o = {}) {
    tally(G, type, o);
    G.events.push({ type, ...o, now: { score: G.score, charge: G.charge, pfx: G.pfx, pfxT: G.pfxT, bonusX: G.bonusX, swaps: G.swaps, ball: G.ball, fed: G.toy.fed, mi: G.mi, prog: [...G.prog], combo: G.combo, streak: G.streak } });
}
/** What the feats look at. */
function tally(G, type, o) {
    const s = G.stat, up = (k, n = 1) => { s[k] = (s[k] || 0) + n; }, top = (k, v) => { s[k] = Math.max(s[k] || 0, v); };
    if (type === 'toy') { up('toyNow'); top('toyBall', s.toyNow); } else if (type === 'ballend') s.toyNow = 0; else if (type === 'drain') top('run', o.hits); else if (type === 'clear') { for (const m of o.made) if (m.sp === 'silver') up('silver'); if (o.cracked.length) up('ice', o.cracked.length); const b = o.gone.filter((g) => g.k === 'boo').length; if (b) up('boo', b); }
    else if (type === 'shot') { if (o.lit) up('shots'); } else if (type === 'call') { if (o.shot) up('jackpot'); } else if (type === 'trick') { if (o.k === 'swallow' || o.k === 'cups') up(o.k); } else if (type === 'egg') up('egg', o.list.length); else if (['skill', 'nudge', 'bank', 'letters', 'turn', 'disco', 'magnet', 'lanes'].includes(type)) up(type); top('field', G.pfx); top('bonus', G.bonusX);
}
/** Every machine pays at its own rate, so that a good game is worth a little more on each one than on the last. */
export function add(G, pts) { const m = rule(G), p = Math.round(pts * (m.pay || 1) * (G.phase === 'ball' ? m.live || 1 : 1) / 10) * 10; G.score += p; return p; }
export function note(G, k, n = 1, c = null) {
    const M = rule(G).missions[G.mi]; if (!M) return;
    M.goals.forEach((g, i) => { if (g.k === k && (k !== 'color' || g.c === c)) G.prog[i] = Math.min(g.n, G.prog[i] + n); });
}
/** A lane for the skill shot: one with a token to land on. */
export const lane = (G) => { const L = []; for (let c = 1; c < W - 1; c++) if (open(G, c)) L.push(c); return L.length ? G.rng.pick(L) : 3; };
export const charge = (G, n) => { n *= rule(G).chargeX || 1; const was = G.charge; G.charge = Math.min(CHARGE.max, G.charge + n); if (Math.floor(was / 100) < Math.floor(G.charge / 100)) { if (was < 100) G.skill = lane(G); emit(G, 'lit', { two: G.charge >= CHARGE.max }); } };
export const boost = (G, n, turns) => { G.pfx = Math.min(6, G.pfx + n); G.pfxT = Math.max(G.pfxT, turns); emit(G, 'pfx'); };
export const mult = (G) => (Math.max(1, G.chain) + Math.floor(G.streak / 2)) * G.pfx;

export function fresh(G, c = null, o = {}) { const m = rule(G); return { id: G.nid++, c: c ?? G.rng.pick(m.colors), sp: null, ice: 0, ...o }; }

// ------------------------------------------------------------------ matches
/** Groups of touching runs: [{ c, cells, h, v }] where h and v are the longest run each way. */
export function matches(G) {
    const at = (c, r) => { const t = inb(c, r) && G.cells[ix(c, r)]; return t && !t.k && t.sp !== 'silver' ? t.c : -1; };
    const runs = [];
    for (const [dx, dy] of [[1, 0], [0, 1]]) for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const v = at(c, r); if (v < 0 || at(c - dx, r - dy) === v) continue;
        let n = 1; while (at(c + dx * n, r + dy * n) === v) n++;
        if (n >= 3) runs.push({ c: v, cells: Array.from({ length: n }, (_, i) => ix(c + dx * i, r + dy * i)), h: dx ? n : 0, v: dy ? n : 0 });
    }
    const out = [];
    for (const R of runs) {
        const touch = out.filter((g) => g.c === R.c && g.cells.some((i) => R.cells.includes(i)));
        const g = { c: R.c, cells: [...R.cells], h: R.h, v: R.v };
        for (const t of touch) { for (const i of t.cells) if (!g.cells.includes(i)) g.cells.push(i); g.h = Math.max(g.h, t.h); g.v = Math.max(g.v, t.v); out.splice(out.indexOf(t), 1); }
        out.push(g);
    }
    return out;
}
const kindFor = (g) => (Math.max(g.h, g.v) >= 5 ? 'silver' : g.h >= 3 && g.v >= 3 ? 'bump' : g.h === 4 ? 'v' : g.v === 4 ? 'h' : null);

/** Swaps that would do something: [{ a, b }]. */
export function moves(G) {
    const out = [];
    for (let i = 0; i < N; i++) for (const j of [i + 1, i + W]) {
        if (j >= N || (j === i + 1 && cx(i) === W - 1)) continue;
        const a = G.cells[i], b = G.cells[j]; if (!movable(a) || !movable(b)) continue;
        if ((a.sp === 'silver' && !b.k) || (b.sp === 'silver' && !a.k) || (a.sp && b.sp)) { out.push({ a: i, b: j }); continue; }
        if (a.c === b.c && !a.k && !b.k) continue;
        G.cells[i] = b; G.cells[j] = a; const ok = hot(G, i) || hot(G, j); G.cells[i] = a; G.cells[j] = b;
        if (ok) out.push({ a: i, b: j });
        else if (jump(G, i, j) !== j) out.push({ a: i, b: j }); else if (jump(G, j, i) !== i) out.push({ a: j, b: i });
    }
    return out;
}
/** Is this one cell part of a run? */
export function hot(G, i) {
    const t = G.cells[i]; if (!t || t.k || t.sp === 'silver') return false;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
        let n = 1; for (const s of [1, -1]) for (let k = 1; ; k++) { const c = cx(i) + dx * k * s, r = ry(i) + dy * k * s, u = inb(c, r) && G.cells[ix(c, r)]; if (u && !u.k && u.sp !== 'silver' && u.c === t.c) n++; else break; }
        if (n >= 3) return true;
    }
    return false;
}

// ------------------------------------------------------------------ gadgets
export const gadget = (G, i) => G.gads.find((g) => g.i === i);
/** Something cleared beside a gadget, or the ball struck it. Returns cells its own effect clears. */
export function strike(G, g, by = 'match') {
    const m = mult(G);
    if (g.k === 'B') {
        g.n++; const pop = g.n % 3 === 0; add(G, SCORE.bumper * m); note(G, 'bumper'); emit(G, 'bumper', { i: g.i, pop, by });
        if (pop && by === 'ball') return G.run && (G.run.pops = (G.run.pops || 0) + 1) <= 3 ? around(g.i) : []; return pop ? around(g.i, true) : [];
    }
    if (g.k === 'D' || g.k === 'E') {
        if (g.n) return []; g.n = 1; add(G, 5000 * m); emit(G, 'target', { i: g.i, by });
        if (G.gads.every((x) => x.k !== g.k || x.n)) { G.bonusX = Math.min(8, G.bonusX + 1); const pts = add(G, SCORE.bank * m); note(G, 'bank'); emit(G, 'bank', { k: g.k, cells: G.gads.filter((x) => x.k === g.k).map((x) => x.i), pts }); charge(G, G.phase === 'ball' ? 6 : 30); note(G, 'bridge'); G.reset.push(g.k); morph(G, beside(G).map((i) => [i, G.rng.pick(['h', 'v', 'bump'])]), 'bank'); }
        return [];
    }
    if (g.k === 'H') {
        if (!g.n) { g.n = 1; add(G, 5000 * m); emit(G, 'sink', { i: g.i, by }); return []; }
        g.n = 0; const pts = add(G, SCORE.saucer * m), a = G.rng.pick(['swaps', 'pfx', 'charge', 'specials', 'cash']); note(G, 'saucer');
        if (a === 'swaps') G.swaps += 2; else if (a === 'cash') add(G, 100000 * G.pfx);
        emit(G, 'kickout', { i: g.i, award: a, pts, by });
        if (a === 'pfx') boost(G, 1, 4); else if (a === 'charge') charge(G, G.phase === 'ball' ? 10 : 50); else if (a === 'specials') for (let k = 0; k < 2; k++) morph(G, beside(G).map((i) => [i, G.rng.pick(['h', 'v', 'bump'])]), 'kickout');
        return [];
    }
    if (g.k === 'M') { if (g.n < (by === 'ball' ? 3 : 4)) { // the last turn of the coil has to come from a match
            g.n++; add(G, 1000 * m); emit(G, 'coil', { i: g.i, n: g.n, by }); } return []; }
    if (g.k === 'S' && by === 'ball') spin(G, g, 6);
    return [];
}
export function spin(G, g, n) { g.n += n; add(G, SCORE.spin * n * G.pfx); note(G, 'spin', n); if (G.phase !== 'ball') charge(G, n * 0.5); emit(G, 'spin', { i: g.i, n }); }

/** Pick n plain tokens at random. */
export function choose(G, n, ok = () => true) { const L = []; for (let i = 0; i < N; i++) if (plain(G.cells[i]) && ok(i)) L.push(i); const o = []; while (o.length < n && L.length) o.push(L.splice(G.rng.int(0, L.length - 1), 1)[0]); return o; }
/** Change tokens in place: [[cell, sp, colour?]]. */
export function morph(G, list, by) { const L = []; for (const [i, sp, c] of list) { const t = G.cells[i]; if (!t) continue; if (sp !== undefined) t.sp = sp; if (c !== undefined) t.c = c; L.push({ i, id: t.id, sp: t.sp, c: t.c }); } if (L.length) emit(G, 'morph', { list: L, by }); }

// ------------------------------------------------------------------ clearing
const reach = (i, sp) => {
    const c = cx(i), r = ry(i), o = [];
    if (sp === 'h') for (let x = 0; x < W; x++) o.push([ix(x, r), Math.abs(x - c) * 0.035]);
    else if (sp === 'v') for (let y = 0; y < H; y++) o.push([ix(c, y), Math.abs(y - r) * 0.035]);
    else if (sp === 'bump') { o.push([i, 0]); for (const j of around(i, true)) o.push([j, 0.06]); }
    else if (sp === 'big') for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (inb(c + x, r + y)) o.push([ix(c + x, r + y), Math.hypot(x, y) * 0.05]);
    return o;
};
/** Five machines have their own special in place of the pop bumper: [cell, delay, or true to dye it]. */
const SIG = {
    // fireflies: the tokens round the jar, and four more of its colour wherever they are
    jar: (G, i, c) => { const near = [i, ...around(i, true)], far = []; for (let j = 0; j < N; j++) if (!near.includes(j) && plain(G.cells[j]) && G.cells[j].c === c) far.push(j); const o = near.map((j) => [j, 0.06]); for (let k = 0; k < 4 && far.length; k++) o.push([far.splice(G.rng.int(0, far.length - 1), 1)[0], 0.25 + k * 0.09]); return o; },
    // a record: itself and the groove two tokens out, all the way round
    record: (G, i) => { const c = cx(i), r = ry(i), o = [[i, 0]]; for (const j of around(i)) o.push([j, 0.05]); [[0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2]].forEach(([x, y], k) => { if (inb(c + x, r + y)) o.push([ix(c + x, r + y), 0.12 + k * 0.045]); }); return o; },
    // a snowball: rolls to the far side and gets bigger on the way
    snowball: (G, i) => { const c = cx(i), r = ry(i), d = c < W / 2 ? 1 : -1, o = []; for (let k = 0, x = c; x >= 0 && x < W; x += d, k++) for (let y = -Math.min(1, k >> 1); y <= Math.min(1, k >> 1); y++) if (inb(x, r + y)) o.push([ix(x, r + y), k * 0.07]); return o; },
    // a potion: clears a cross, and turns what is just beyond to its own colour
    potion: (G, i) => { const c = cx(i), r = ry(i), o = [[i, 0], ...around(i).map((j) => [j, 0.05])]; for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (inb(c + x, r + y)) o.push([ix(c + x, r + y), 0.3, true]); return o; },
    // a rocket: its whole column, and the ones beside it from there to the top
    rocket: (G, i) => { const c = cx(i), r = ry(i), o = []; for (let y = H - 1; y >= 0; y--) for (const x of [0, -1, 1]) if ((!x || y <= r) && inb(c + x, y)) o.push([ix(c + x, y), Math.abs(r - y) * 0.045 + Math.abs(x) * 0.03]); return o; },
};
const wild = (G, t) => { const n = {}; for (const u of G.cells) if (u && !u.k && u.sp !== 'silver') n[u.c] = (n[u.c] || 0) + 1; let b = t?.c ?? 0, k = -1; for (const c in n) if (n[c] > k) { k = n[c]; b = +c; } return b; };

/**
 * Clear cells in one wave. seeds: [[cell, delay]]; groups: the matches behind them (their neighbours feel it).
 * Specials caught in it go off in turn; ice cracks instead of clearing; gadgets beside or under it are struck.
 */
export function wave(G, seeds, { groups = [], by = 'match', extra = [] } = {}) {
    // only what the player set off feeds the toy and the plunger; toys, the ball and last call don't, or the machine plays itself for ever
    const played = by !== 'ball' && by !== 'toy' && by !== 'last' && G.phase === 'idle' && !G.auto;
    const m = mult(G), M = rule(G), hit = new Map(), shots = [...extra], gone = [], cracked = [], Q = [], lamps = [], letters = [], struck = new Map(), made = [], dye = [];
    const push = (i, d) => { if (!hit.has(i)) { hit.set(i, d); Q.push(i); } };
    const inGroup = new Set(groups.flatMap((g) => g.cells));
    for (const g of groups) {
        const sp = kindFor(g); g.pts = add(G, (g.cells.length * SCORE.token + Math.max(0, g.cells.length - 3) * SCORE.long) * m); G.combo++;
        for (const i of g.cells) for (const j of around(i)) { if (isGad(G.map[j])) struck.set(j, struck.get(j) ?? 0.05); if (G.cells[j]?.k === 'boo') push(j, 0.08); }
        if (sp) { const free = g.cells.filter((i) => !G.cells[i].ice && !G.cells[i].sp); const at = free.find((i) => G.focus.includes(i)) ?? free[Math.floor(free.length / 2)]; if (at !== undefined) made.push({ i: at, sp, c: g.c }); }
    }
    for (const [i, d] of seeds) push(i, d);
    while (Q.length) {
        const i = Q.shift(), d = hit.get(i), t = G.cells[i];
        if (G.map[i] !== '.') { if (isGad(G.map[i]) && !inGroup.has(i)) struck.set(i, d); continue; }
        if (!t || t.k === 'egg') continue;
        if (t.ice) { t.ice--; cracked.push({ i, d, left: t.ice }); add(G, SCORE.ice * m); note(G, 'ice'); continue; }
        G.cells[i] = null; gone.push({ i, id: t.id, c: t.c, sp: t.sp, k: t.k, d });
        if (t.k === 'boo') { add(G, SCORE.boo * m); note(G, 'boo'); }
        else { if (!inGroup.has(i)) add(G, SCORE.token * m); note(G, 'color', 1, t.c); if (played) { if (t.c === M.feed && !G.toy.ready && !G.pulled) G.toy.fed++; charge(G, CHARGE.token); } G.bonus += 100; }
        if (G.lamps[i] === 0) { G.lamps[i] = 1; lamps.push(i); note(G, 'lamps'); add(G, 2000 * m); }
        const L = G.letters.find((l) => l.i === i && !l.on); if (L) { L.on = 1; letters.push(L.ch); }
        if (t.sp) {
            G.combo += 2; G.fired = true;
            if (t.sp === 'silver') { const c = wild(G, t); for (let j = 0; j < N; j++) if (G.cells[j] && !G.cells[j].k && G.cells[j].c === c) push(j, d + 0.1 + 0.02 * (j % 9)); shots.push({ i, sp: 'silver', c, d }); }
            else { const sig = t.sp === 'bump' && M.sig?.k, L = sig ? SIG[sig](G, i, t.c, hit) : reach(i, t.sp); for (const [j, e, tint] of L) if (tint) dye.push([j, undefined, t.c]); else push(j, d + e); shots.push({ i, sp: t.sp, c: t.c, d, ...(sig ? { sig, cells: L.map(([j, e]) => [j, e]) } : {}) }); }
        }
    }
    for (const s of made) if (!G.cells[s.i]) { const o = gone.find((x) => x.i === s.i); G.cells[s.i] = { id: G.nid++, c: s.c, sp: s.sp, ice: 0 }; s.id = G.cells[s.i].id; s.from = o?.id; add(G, SCORE.made * m); note(G, 'special'); G.fired = true; }
    const loose = gone.filter((g) => !inGroup.has(g.i)).length; if (by !== 'ball') G.combo += Math.floor(loose / 4);
    emit(G, 'clear', { by, chain: G.chain, m, gone, cracked, lamps, letters, shots, made: made.filter((s) => s.id), groups: groups.map((g) => ({ c: g.c, cells: g.cells, pts: g.pts })), live: G.phase === 'ball' });
    { const L = dye.filter(([j]) => plain(G.cells[j]) && !G.cells[j].ice); if (L.length) morph(G, L, 'potion'); }
    // gadgets answer after the wave, and may start another
    const more = []; for (const [i] of struck) { const g = gadget(G, i); if (g) more.push(...strike(G, g, by === 'ball' ? 'ball' : 'match')); }
    if (letters.length && G.letters.every((l) => l.on)) { for (const l of G.letters) l.on = 0; G.bonusX = Math.min(8, G.bonusX + 1); add(G, SCORE.letters * m); note(G, 'letters'); emit(G, 'letters', { word: M.word }); boost(G, 1, 4); }
    calls(G);
    feed(G);
    if (more.length) { G.combo++; wave(G, more.map((i) => [i, 0.05]), { by: 'pop' }); }
}
/** A full toy waits, ready, until the player asks for its show. */
export function feed(G) { const M = rule(G); if (G.toy.fed >= M.need) { G.toy.fed = M.need; if (!G.toy.ready) { G.toy.ready = true; emit(G, 'ready', {}); } } }
/** Call out the combo. Every mark it passes pays; only the biggest is announced. */
export function calls(G) {
    const live = G.phase === 'ball', L = live ? RUNS : COMBOS, n = live ? (G.run.zone ? G.run.hits - G.run.free0 : 0) : G.combo; let pts = 0, C = null; while (G.called < L.length && n >= L[G.called].at) { C = L[G.called++]; pts += add(G, C.pts * G.pfx); if (!live && G.called === 2) note(G, 'big'); }
    if (C) emit(G, 'call', { name: C.name, say: C.say, tier: G.called, pts, combo: n, run: live });
}

/** Specials pull at each other: dragged at one two cells off, over a token it makes no match with, a special jumps the gap. Returns the cell it really goes to. */
export function jump(G, a, b) {
    const A = G.cells[a], B = G.cells[b], d = b - a; if (!A?.sp || !B || B.sp || A.sp === 'silver' || A.ice || ![1, -1, W, -W].includes(d) || (Math.abs(d) === 1 && ry(a) !== ry(b))) return b; const c = b + d; if (c < 0 || c >= N || (Math.abs(d) === 1 && ry(c) !== ry(a)) || !G.cells[c]?.sp || G.cells[c].ice) return b;
    G.cells[a] = B; G.cells[b] = A; const hit = matches(G).length; G.cells[a] = A; G.cells[b] = B; return hit ? b : c;
}
/** Every special that could meet another in one move. */
export function pairs(G) { const S = new Set(); for (let i = 0; i < N; i++) { const A = G.cells[i]; if (!A?.sp || A.ice) continue; for (const d of [1, -1, W, -W]) { const j = i + d; if (j < 0 || j >= N || !G.cells[j] || (Math.abs(d) === 1 && ry(j) !== ry(i))) continue; const k = jump(G, i, j); if (G.cells[k]?.sp && !G.cells[k].ice) { S.add(i); S.add(k); } } } return S; }
/** A cell beside a special that is already there, so that a new one has company. */
export const beside = (G) => { const o = []; for (let i = 0; i < N; i++) if (G.cells[i]?.sp) for (const j of around(i)) if (plain(G.cells[j])) o.push(j); return o.length ? [G.rng.pick(o)] : choose(G, 1); };

/** Two specials swapped together. */
export function together(G, a, b) {
    const A = G.cells[a], B = G.cells[b], s = [A.sp, B.sp], silver = s.filter((x) => x === 'silver').length, seeds = [], extra = []; note(G, 'pair'); G.combo += 2; G.fired = true; G.chain++;
    if (silver === 2) { for (let i = 0; i < N; i++) if (G.cells[i] || isGad(G.map[i])) seeds.push([i, Math.hypot(cx(i) - cx(b), ry(i) - ry(b)) * 0.06]); A.sp = B.sp = null; extra.push({ i: b, sp: 'all', d: 0 }); emit(G, 'combo', { a, b, kind: 'all' }); G.called = COMBOS.length; G.combo = Math.max(G.combo, 46); wave(G, seeds, { by: 'combo', extra }); const pts = add(G, 4000000 * G.pfx); emit(G, 'call', { name: 'SILVER STORM', say: 'wizard', tier: 5, pts, combo: G.combo }); return; }
    else if (silver) {
        const S = A.sp === 'silver' ? A : B, O = S === A ? B : A, si = S === A ? a : b, c = O.c, L = []; S.sp = null; extra.push({ i: si, sp: 'silver', c, d: 0 });
        for (let i = 0; i < N; i++) { const t = G.cells[i]; if (t && !t.k && t.c === c && i !== si) L.push(i); }
        emit(G, 'combo', { a, b, kind: 'silver' }); if (O.sp) morph(G, L.filter((i) => plain(G.cells[i])).map((i) => [i, O.sp === 'bump' ? 'bump' : G.rng.pick(['h', 'v'])]), 'silver');
        seeds.push([si, 0], ...L.map((i, n) => [i, 0.1 + n * 0.03]));
    } else {
        const lanes = s.filter((x) => x !== 'bump').length, c = cx(b), r = ry(b); A.sp = B.sp = null; seeds.push([a, 0], [b, 0]);
        let k = 0; const lane = (sp, i) => { seeds.push(...reach(i, sp)); extra.push({ i, sp, d: 0, c: k++ % 2 ? B.c : A.c }); };
        if (lanes === 2) { lane('h', b); lane('v', b); } else if (!lanes) { seeds.push(...reach(b, 'big')); extra.push({ i: b, sp: 'big', d: 0, c: A.c }); }
        else for (const o of [-1, 0, 1]) { if (inb(c + o, r)) lane('v', ix(c + o, r)); if (inb(c, r + o)) lane('h', ix(c, r + o)); }
        emit(G, 'combo', { a, b, kind: lanes === 2 ? 'cross' : lanes ? 'wide' : 'big' });
    }
    wave(G, seeds, { by: 'combo', extra });
}

// ------------------------------------------------------------------ falling
/** Let everything drop (or rise), and fill the holes. Returns true if anything moved. */
/**
 * Tokens that drop into a chain are kind: now and then one takes a colour that lines up where it lands, so chains grow instead of fizzling out.
 * It helps for the first four steps of a swap, more on a streak, and never during a ball run or a toy's show.
 */
function kind(G, i, m) {
    if (G.phase !== 'idle' || G.auto || G.chain < 1 || G.chain > 4 || G.rng() > Math.min(0.62, (m.luck ?? 0.3) + 0.03 * G.streak)) return null;
    const was = G.cells[i], at = Math.floor(G.rng() * m.colors.length); let got = null; for (let k = 0; k < m.colors.length && got === null; k++) { const c = m.colors[(at + k) % m.colors.length]; G.cells[i] = { c }; if (hot(G, i)) got = c; } G.cells[i] = was; return got;
}
export function fall(G) {
    const m = rule(G), up = !!m.up, moved = [], spins = new Map(); let boos = G.cells.filter((t) => t?.k === 'boo').length, eggs = G.cells.filter((t) => t?.k === 'egg').length;
    for (let c = 0; c < W; c++) {
        const slots = []; for (let k = 0; k < H; k++) { const i = ix(c, up ? k : H - 1 - k); if (open(G, i) && !G.cells[i]?.ice) slots.push(i); }
        const have = slots.filter((i) => G.cells[i]); let n = 0;
        const put = (t, i, r0, born) => { const r1 = ry(i); moved.push({ id: t.id, c, r0, r1, born: born || undefined, t: born ? { ...t } : undefined }); for (const g of G.gads) if (g.k === 'S' && cx(g.i) === c) { const gr = ry(g.i); if ((r0 < gr) !== (r1 < gr)) spins.set(g.i, (spins.get(g.i) || 0) + 1); } };
        for (const i of have) { const j = slots[n++]; if (i !== j) { const t = G.cells[i]; G.cells[i] = null; G.cells[j] = t; put(t, j, ry(i)); } }
        for (let b = 1; n < slots.length; b++, n++) {
            const i = slots[n]; let t;
            if (m.boos && boos < m.boos && G.rng() < 0.16) { t = fresh(G, -1, { k: 'boo' }); boos++; } else if (m.eggs && eggs < m.eggs && G.rng() < 0.12) { t = fresh(G, -1, { k: 'egg' }); eggs++; } else t = fresh(G, kind(G, i, m));
            G.cells[i] = t; put(t, i, up ? H - 1 + b : -b, true);
        }
    }
    if (moved.length) emit(G, 'fall', { moved, up });
    for (const [i, n] of spins) spin(G, gadget(G, i), n);
    return moved.length > 0;
}
/** Eggs that have reached the end of their column are home. */
export function deliver(G) {
    const m = rule(G), L = []; if (!m.eggs) return false;
    for (let c = 0; c < W; c++) { let i = -1; for (let r = H - 1; r >= 0; r--) if (open(G, ix(c, r))) { i = ix(c, r); break; } const t = G.cells[i]; if (t?.k === 'egg') { G.cells[i] = null; L.push({ i, id: t.id }); add(G, SCORE.egg * mult(G)); note(G, 'egg'); G.combo++; } }
    if (L.length) { emit(G, 'egg', { list: L }); if (G.phase !== 'ball') charge(G, 15); } return L.length > 0;
}
/** Shuffle the loose tokens until there is a move and nothing already matches. */
export function shuffle(G, by = 'stuck') {
    const L = []; for (let i = 0; i < N; i++) if (plain(G.cells[i])) L.push(i);
    for (let tries = 0; tries < 200; tries++) {
        const T = L.map((i) => G.cells[i]); for (let i = T.length - 1; i > 0; i--) { const j = G.rng.int(0, i); [T[i], T[j]] = [T[j], T[i]]; } L.forEach((i, n) => { G.cells[i] = T[n]; });
        if (tries > 120) for (const i of L) G.cells[i].c = G.rng.pick(rule(G).colors);
        if (!matches(G).length && moves(G).length) break;
    }
    emit(G, 'shuffle', { by, list: L.map((i) => ({ i, id: G.cells[i].id, c: G.cells[i].c })) });
}
