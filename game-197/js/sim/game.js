// One game on one machine: commands in, events out. act() resolves a whole turn at once; step() runs the ball. Pure.
import { BALLS, CHARGE, SCORE } from '../config.js';
import { makeRng } from '../../../lib/core/rng.js';
import { machine, rule, MODS } from './machines.js';
import { lane, jump, beside, isGad, W, H, N, ix, cx, ry, inb, around, open, movable, emit, add, note, charge, boost, mult, fresh, matches, moves, gadget, choose, morph, wave, together, fall, deliver, shuffle } from './board.js';
import { launch, stepBall } from './ball.js';

export function newGame(id, seed = 1, { mod = null, day = null, coin = 0, skin = null } = {}) {
    const m = rule({ m: id, mod }), G = {
        v: 2, m: id, mod: MODS[mod] ? mod : null, day, skin, stat: {}, seed, rng: makeRng(seed, { hashSeed: true }), nid: 1, map: m.map.join(''), cells: Array(N).fill(null), gads: [], lamps: {}, letters: [], tables: [], score: 0, ball: 1, swaps: m.swaps + coin, coin, extra: 0,
        bonus: 0, bonusX: 1, pfx: m.startX || 1, pfxT: m.startX ? 6 : 0, streak: 0, chain: 0, combo: 0, called: 0, best: 0, fired: false, focus: [], charge: m.startCharge || 0, skill: 3, toy: { fed: 0, modes: 0 }, pending: [], reset: [], free: 0,
        mi: 0, prog: [], tilt: 0, tiltT: 0, phase: 'idle', balls: [], flip: null, run: null, shots: 0, peak: 0, bestRun: 0, bestShots: 0, matched: false, auto: false, turns: 0, events: [],
    };
    for (let i = 0; i < N; i++) {
        if (isGad(G.map[i])) G.gads.push({ i, k: G.map[i], n: G.map[i] === 'M' ? m.coil || 0 : 0 });
        if (m.lamps?.[ry(i)][cx(i)] === 'o' && open(G, i)) G.lamps[i] = 0;
    }
    m.letters?.forEach(([c, r], n) => G.letters.push({ i: ix(c, r), ch: m.word[n], on: 0 }));
    m.turns?.forEach(([c, r]) => G.tables.push({ c, r, cd: 0 }));
    G.prog = m.missions[0].goals.map(() => 0);
    for (let tries = 0; ; tries++) {
        for (let i = 0; i < N; i++) if (open(G, i)) G.cells[i] = fresh(G, null, { ice: +(m.ice?.[ry(i)][cx(i)]) || 0 });
        for (let k = 0; k < 400; k++) { const g = matches(G); if (!g.length) break; for (const x of g) G.cells[x.cells[1]].c = G.rng.pick(m.colors); }
        if ((!matches(G).length && moves(G).length > 2) || tries > 50) break;
    }
    if (m.boos) for (const i of choose(G, 3)) Object.assign(G.cells[i], { k: 'boo', c: -1 });
    if (m.eggs) for (const i of choose(G, 1, (j) => ry(j) < 2)) Object.assign(G.cells[i], { k: 'egg', c: -1 });
    if (!moves(G).length) { shuffle(G); G.events.length = 0; }
    G.skill = lane(G); return G;
}

// ------------------------------------------------------------------ toy modes: what each animatronic does when it has had enough to eat
// Each is pointed at a token by the player (G.toy.aim), or picks for itself when it is -1.
const near = (G, n) => { const a = G.toy.aim ?? -1; if (a < 0) return choose(G, n); const L = []; for (let i = 0; i < N; i++) if (G.cells[i] && !G.cells[i].k && !G.cells[i].sp) L.push(i); return L.sort((p, q) => Math.hypot(cx(p) - cx(a), ry(p) - ry(a)) - Math.hypot(cx(q) - cx(a), ry(q) - ry(a)) || p - q).slice(0, n); };
const aimed = (G) => { const t = G.cells[G.toy.aim ?? -1]; return t && !t.k ? t : null; };
const MODES = {
    lay: (G) => morph(G, near(G, 3).map((i) => [i, 'bump']), 'toy'),
    lanes: (G) => { const a = near(G, 1), L = [...a, ...choose(G, 3, (j) => !a.includes(j))]; morph(G, L.map((i, n) => [i, n % 2 ? 'h' : 'v']), 'toy'); wave(G, L.map((i, n) => [i, n * 0.12]), { by: 'toy' }); },
    eat: (G) => { const n = {}; G.cells.forEach((t) => { if (t && !t.k) n[t.c] = (n[t.c] || 0) + 1; }); const c = aimed(G)?.c ?? +Object.keys(n).sort((a, b) => n[b] - n[a])[0], L = []; for (let i = 0; i < N; i++) if (G.cells[i] && !G.cells[i].k && G.cells[i].c === c) L.push(i); wave(G, L.map((i, k) => [i, k * 0.05]), { by: 'toy', extra: L.map((i, k) => ({ i, sp: 'tongue', d: k * 0.05 })) }); },
    disco: (G) => { boost(G, 2, 5); morph(G, near(G, 1).map((i) => [i, 'silver']), 'toy'); },
    plough: (G) => { const b = G.toy.aim >= 0 ? Math.max(1, ry(G.toy.aim)) : H - 1, L = []; for (const r of [b, b - 1]) for (let c = 0; c < W; c++) if (open(G, ix(c, r))) L.push([ix(c, r), c * 0.06 + (b - r) * 0.1]); for (const [i] of L) if (G.cells[i]?.ice) { G.cells[i].ice = 0; note(G, 'ice'); emit(G, 'crack', { i }); } wave(G, L, { by: 'toy', extra: [{ i: ix(0, b), sp: 'plough', d: 0 }] }); },
    drum: (G) => { const L = near(G, 9); wave(G, L.map((i, k) => [i, k * 0.09]), { by: 'toy', extra: L.map((i, k) => ({ i, sp: 'slap', d: k * 0.09 })) }); },
    party: (G) => { const c = aimed(G)?.c ?? G.rng.pick(rule(G).colors), b = []; for (let i = 0; i < N; i++) if (G.cells[i]?.k === 'boo') b.push([i, b.length * 0.08]); if (b.length) wave(G, b, { by: 'toy' }); morph(G, choose(G, 9).map((i) => [i, undefined, c]), 'toy'); },
    launch: (G) => { G.free = 3; },
    fire: (G) => { const a = G.toy.aim ?? -1, r = a >= 0 ? Math.min(H - 2, ry(a)) : G.rng.int(H - 4, H - 2), c = a >= 0 ? cx(a) : G.rng.int(1, W - 2), L = []; for (let x = 0; x < W; x++) { L.push([ix(x, r), 0.1 + x * 0.09], [ix(x, r + 1), 0.14 + x * 0.09]); } for (let y = 0; y < H; y++) L.push([ix(c, y), 0.84 + y * 0.04]); wave(G, L, { by: 'toy', extra: [{ i: ix(0, r), sp: 'fire', c, d: 0 }] }); },
    wish: (G) => { const L = ['lay', 'lanes', 'eat', 'disco', 'drum'], a = L.splice(G.rng.int(0, 4), 1)[0], b = L[G.rng.int(0, 3)]; MODES[a](G); fall(G); MODES[b](G); },
};
/** Where a show does most good: the colour the mission wants, the iciest rows, under an egg. */
export function aimFor(G) {
    const m = rule(G), goals = m.missions[G.mi]?.goals.filter((g, i) => G.prog[i] < g.n) || [], at = (f) => { for (let i = N - 1; i >= 0; i--) if (G.cells[i] && !G.cells[i].k && !G.cells[i].sp && f(G.cells[i], i)) return i; return -1; };
    if (m.mode === 'eat' || m.mode === 'party') { const w = goals.find((g) => g.k === 'color'); if (w) return at((t) => t.c === w.c); const n = {}; G.cells.forEach((t) => { if (t && !t.k) n[t.c] = (n[t.c] || 0) + 1; }); const c = +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return at((t) => t.c === c); }
    if (m.mode === 'plough') { let b = H - 1, k = -1; for (let r = 1; r < H; r++) { let q = 0; for (let c = 0; c < W; c++) for (const y of [r, r - 1]) if (G.cells[ix(c, y)]) q += G.cells[ix(c, y)].ice ? 3 : 1; if (q >= k) { k = q; b = r; } } return at((t, i) => ry(i) === b); }
    if (m.mode === 'fire') { const e = G.cells.findIndex((t) => t?.k === 'egg'); if (e >= 0) return at((t, i) => cx(i) === cx(e)); } return at((t, i) => Math.abs(cx(i) - 3) < 2 && ry(i) > 2 && ry(i) < H - 1);
}
/** The cells a show pointed at i will touch, as far as that can be known: the view lights them while the player chooses. */
export function footprint(G, i) {
    const t = G.cells[i], was = G.toy.aim; if (i < 0 || !t) return []; const all = (f) => { const o = []; for (let j = 0; j < N; j++) if (G.cells[j] && f(j)) o.push(j); return o; }, k = rule(G).mode;
    if (k === 'eat' || k === 'party') return t.k ? [] : all((j) => !G.cells[j].k && G.cells[j].c === t.c); if (k === 'plough') { const b = Math.max(1, ry(i)); return all((j) => ry(j) === b || ry(j) === b - 1); } if (k === 'fire') { const y = Math.min(H - 2, ry(i)); return all((j) => ry(j) === y || ry(j) === y + 1 || cx(j) === cx(i)); }
    G.toy.aim = i; const o = near(G, { lay: 3, drum: 9 }[k] || 1); G.toy.aim = was; return o;
}
/** The player's cue: the toy does its turn, pointed at a token. It costs nothing. */
function perform(G, i) { G.toy.ready = false; G.toy.fed = 0; G.toy.aim = i; G.pending.push(rule(G).mode); const s = G.streak; resolve(G); G.streak = Math.max(s, G.streak); G.toy.aim = -1; settle(G, false); }

/** Run the board until nothing more happens. */
export function resolve(G, keep = false) {
    if (!keep) { G.auto = false; G.chain = 0; G.combo = 0; G.called = 0; G.fired = false; }
    for (let guard = 0; guard < 300; guard++) {
        const g = matches(G);
        if (g.length) { G.chain++; if (G.chain === 4) note(G, 'chain'); wave(G, g.flatMap((x) => x.cells.map((i) => [i, 0])), { groups: g }); G.focus = []; fall(G); continue; }
        if (fall(G)) continue;
        if (deliver(G)) continue;
        if (G.pending.length) { const k = G.pending[0]; G.toy.modes++; G.combo += 2; G.chain++; const pts = add(G, SCORE.toy * G.pfx); note(G, 'toy'); emit(G, 'toy', { mode: k, pts, aim: G.toy.aim ?? -1 }); G.auto = true; MODES[k](G); G.pending.shift(); continue; }
        break;
    }
    // a long chain leaves something behind, next to a special if there is one
    if (!keep && G.chain >= 3 && G.phase === 'idle') morph(G, beside(G).map((i) => [i, G.rng.pick(['h', 'v', 'bump'])]), 'chain');
    G.best = Math.max(G.best, G.combo); G.peak = Math.max(G.peak || 0, G.combo);
    const good = G.chain >= 2 || G.fired; G.streak = good ? G.streak + 1 : 0;
    G.auto = false; emit(G, 'settle', { chain: G.chain, combo: G.combo, streak: G.streak });
}

/** A bonus for doing a mission quickly. It starts to fall after three swaps and is gone after thirteen. */
export const hurry = (G) => Math.round(SCORE.hurry * (G.mi + 1) * Math.max(0, Math.min(1, 1.3 - (G.miT || 0) * 0.1)) / 1000) * 1000;
function missions(G) {
    const m = rule(G); let M = m.missions[G.mi], any = false;
    while (M && M.goals.every((g, i) => G.prog[i] >= g.n)) {
        any = true; const quick = add(G, hurry(G) * G.pfx), pts = add(G, SCORE.mission * (G.mi + 1) * G.pfx) + quick; emit(G, 'mission', { n: G.mi, name: M.name, pts, quick }); G.miT = 0; G.mi++; M = m.missions[G.mi]; G.prog = M ? M.goals.map((g) => (g.k === 'lamps' ? Object.values(G.lamps).filter(Boolean).length : 0)) : [];
        if (M) { G.swaps += 2; charge(G, 25); emit(G, 'next', { n: G.mi, name: M.name }); }
    }
    // with balls or swaps to spare the player chooses: last call now, or play on for score with every shot lit
    if (any && G.mi >= m.missions.length) { if (G.ball < BALLS || G.swaps > 3) { G.encore = 'ask'; emit(G, 'encore', {}); return false; } lastCall(G); return true; }
    return false;
}
/** Every mission done: each swap left over turns a token into something loud, and they all go off. */
function lastCall(G) {
    const n = G.swaps + (BALLS - G.ball) * 3, L = choose(G, Math.min(10, Math.max(3, n))); emit(G, 'lastcall', { n });
    for (let k = 0; k < n; k++) add(G, SCORE.swap * G.bonusX); G.swaps = 0;
    morph(G, L.map((i) => [i, G.rng.pick(['h', 'v', 'bump'])]), 'last'); G.combo = 0; G.called = 0; G.chain = 1; wave(G, L.map((i, k) => [i, k * 0.1]), { by: 'last' }); resolve(G, true); G.pending.length = 0; G.free = 0;
    const b = add(G, G.bonus * G.bonusX); emit(G, 'won', { bonus: G.bonus, x: G.bonusX, pts: b }); G.phase = 'won';
}

/** After anything that changed the board. turn: it used a swap, so clocks move on. */
function settle(G, turn) {
    if (turn) {
        const m = rule(G); G.turns++; G.miT = (G.miT || 0) + 1; if (G.pfxT > 0 && --G.pfxT === 0) { G.pfx = 1; emit(G, 'pfx'); }
        if (++G.tiltT >= 5) { G.tiltT = 0; G.tilt = Math.max(0, G.tilt - 1); }
        for (const t of G.tables) t.cd = Math.max(0, t.cd - 1); for (const g of G.gads) if (g.cd) g.cd--;
        for (const k of G.reset.splice(0)) { for (const g of G.gads) if (g.k === k) g.n = 0; emit(G, 'reset', { k }); }
        if (m.ice && G.turns % 2 === 0) { const f = G.cells.filter((t) => t?.ice).length; if (f < 9) for (const i of choose(G, 1, (j) => ry(j) > 2)) { G.cells[i].ice = 1; emit(G, 'freeze', { i }); } }
        if (m.silver && G.turns % m.silver === 0) morph(G, choose(G, 1).map((i) => [i, 'silver']), 'rain');
        if (m.belts) {
            const L = []; for (const [r, d] of m.belts) { const I = []; for (let c = 0; c < W; c++) if (open(G, ix(c, r))) I.push(ix(c, r)); const T = I.map((i) => G.cells[i]); I.forEach((i, n) => { const t = T[(n - d + I.length) % I.length]; G.cells[i] = t; L.push({ id: t.id, i, wrap: d > 0 ? n === 0 : n === I.length - 1, d }); }); }
            emit(G, 'belt', { list: L }); if (matches(G).length) { const s = G.streak; resolve(G); G.streak = Math.max(s, G.streak); }
        }
    }
    if (missions(G)) return;
    if (G.free) { const n = G.free; G.free = 0; const pre = serialize(G); pre.charge = Math.min(CHARGE.max, G.charge + CHARGE.full); launch(G, G.rng(), n, true); G.pre = JSON.stringify(pre); return; }
    if (!moves(G).length) shuffle(G);
    if (G.swaps <= 0 && G.charge < CHARGE.full) { if (G.toy.ready) perform(G, aimFor(G)); else ballOver(G); }
}
function ballOver(G) {
    const pts = add(G, G.bonus * G.bonusX), m = rule(G), again = G.extra > 0; if (again) G.extra--; else G.ball++;
    emit(G, 'ballend', { bonus: G.bonus, x: G.bonusX, pts, again, last: G.ball > BALLS }); G.bonus = 0; G.bonusX = 1; G.pfx = 1; G.pfxT = 0; G.streak = 0; G.tilt = 0;
    if (G.ball > BALLS && G.encore) { G.ball = BALLS; lastCall(G); return; }
    if (G.ball > BALLS) { G.phase = 'lost'; emit(G, 'lost', {}); return; }
    G.swaps = m.swaps + (G.coin || 0); emit(G, 'ballup', { ball: G.ball, again });
}

// ------------------------------------------------------------------ commands
const no = (why) => ({ ok: false, why });
export function act(G, c) {
    if (c.t === 'match') return theMatch(G);
    if (G.phase !== 'idle') return no(''); if (G.encore === 'ask' && c.t !== 'lastcall') G.encore = 'on';
    if (c.t === 'swap') {
        const a = c.a, b = jump(G, a, c.b), A = G.cells[a], B = G.cells[b]; if (G.swaps <= 0) return no('Pull the plunger!');
        if (!A || !B || (b === c.b && Math.abs(cx(a) - cx(b)) + Math.abs(ry(a) - ry(b)) !== 1)) return no('');
        if (A.ice || B.ice) return no('It’s frozen in. Match it where it is.'); if (!movable(A) || !movable(B)) return no('Match beside a ghost to shoo it.');
        const two = (A.sp && B.sp) || (A.sp === 'silver' && !B.k) || (B.sp === 'silver' && !A.k);
        G.cells[a] = B; G.cells[b] = A;
        if (!two && !matches(G).length) { G.cells[a] = A; G.cells[b] = B; emit(G, 'noswap', { a, b, ida: A.id, idb: B.id }); return { ok: false, why: '', shown: true }; }
        G.swaps--; emit(G, 'swap', { a, b, ida: A.id, idb: B.id, jump: b !== c.b }); G.focus = [a, b];
        if (two) { G.chain = 0; G.combo = 0; G.called = 0; together(G, a, b); fall(G); resolve(G, true); } else resolve(G);
        settle(G, true); return { ok: true };
    }
    if (c.t === 'lastcall') { if (!G.encore) return no(''); lastCall(G); return { ok: true }; } if (c.t === 'encore') { if (!G.encore) return no(''); G.encore = 'on'; boost(G, 1, 6); return { ok: true }; }
    if (c.t === 'show') { if (!G.toy.ready) return no(`${rule(G).toy.name} is still hungry.`); perform(G, c.i >= 0 && G.cells[c.i] ? c.i : aimFor(G)); return { ok: true }; }
    if (c.t === 'fire') {
        const t = G.cells[c.a]; if (G.swaps <= 0) return no('Pull the plunger!'); if (!t?.sp || t.ice || t.sp === 'silver') return no('');
        G.swaps--; G.chain = 1; G.combo = 0; G.called = 0; wave(G, [[c.a, 0]], { by: 'fire' }); fall(G); resolve(G, true); settle(G, true); return { ok: true };
    }
    if (c.t === 'turn') {
        const T = G.tables[c.n]; if (!T) return no(''); if (T.cd) return no(`Ready in ${T.cd} swap${T.cd > 1 ? 's' : ''}.`);
        const I = [ix(T.c, T.r), ix(T.c + 1, T.r), ix(T.c + 1, T.r + 1), ix(T.c, T.r + 1)]; if (I.some((i) => !G.cells[i])) return no('');
        const S = I.map((i) => G.cells[i]); I.forEach((i, n) => { G.cells[i] = S[(n + 3) % 4]; }); T.cd = 2; note(G, 'turn'); add(G, 2000 * G.pfx); emit(G, 'turn', { n: c.n, list: I.map((i) => ({ i, id: G.cells[i].id })) }); G.focus = I; const s = G.streak; resolve(G); G.streak = Math.max(s, G.streak); settle(G, false); return { ok: true };
    }
    if (c.t === 'magnet') {
        const g = gadget(G, c.i); if (g?.k !== 'M') return no(''); if (g.n < 4) return no(`Match beside it ${4 - g.n} more time${g.n < 3 ? 's' : ''}.`);
        if (g.cd) return no(`The coil is hot. Ready in ${g.cd} swap${g.cd > 1 ? 's' : ''}.`);
        g.n = 0; g.cd = 3; const L = around(c.i, true).filter((i) => { const t = G.cells[i]; return t && !t.k && t.sp !== 'silver'; }), n = {}; for (const i of L) n[G.cells[i].c] = (n[G.cells[i].c] || 0) + 1; const col = +Object.keys(n).sort((a, b) => n[b] - n[a])[0];
        note(G, 'magnet'); emit(G, 'magnet', { i: c.i, c: col }); morph(G, L.map((i) => [i, undefined, col]), 'magnet'); G.focus = L; const s = G.streak; G.pulled = true; resolve(G); G.pulled = false; G.streak = Math.max(s, G.streak); settle(G, false); return { ok: true };
    }
    if (c.t === 'nudge') {
        G.tilt++; G.tiltT = 0; if (G.tilt >= 3) { G.tilt = 0; G.swaps = Math.max(0, G.swaps - 3); G.pfx = 1; G.pfxT = 0; G.streak = 0; emit(G, 'tilt', {}); settle(G, false); return { ok: true }; }
        emit(G, 'nudge', { d: c.d || 1, warn: G.tilt }); shuffle(G, 'nudge'); return { ok: true };
    }
    if (c.t === 'plunge') {
        if (G.charge < CHARGE.full) return no('Clear tokens to charge the plunger.'); const n = G.charge >= CHARGE.max ? 2 : 1; G.pre = null; const pre = JSON.stringify(serialize(G)); G.charge -= n * CHARGE.full; launch(G, Math.max(0, Math.min(1, c.power)), n); G.pre = pre; return { ok: true };
    }
    return no('');
}
/** End of game: the machine draws a number. If it matches your last two digits you get a ball back. The cat leans on it a little. */
function theMatch(G) {
    if (G.phase !== 'lost' || G.matched) return no(''); G.matched = true; const mine = Math.floor(G.score / 10) % 10, luck = G.rng() < 0.35, draw = luck ? mine : (mine + G.rng.int(1, 9)) % 10;
    emit(G, 'match', { mine: mine * 10, draw: draw * 10, won: luck }); if (luck) { G.ball = BALLS; G.phase = 'idle'; G.swaps = rule(G).swaps; emit(G, 'ballup', { ball: G.ball, again: true }); if (!moves(G).length) shuffle(G); } return { ok: true, won: luck };
}

/** Real time, while the ball is in play. inp: { l, r, nudge }. */
export function step(G, inp, dt) {
    if (G.phase !== 'ball') return; stepBall(G, inp, dt);
    if (!G.balls.length) {
        const { hits, shots } = G.run, DX = G.run.x * G.pfx, DB = G.run.x; G.bestRun = Math.max(G.bestRun, hits); G.bestShots = Math.max(G.bestShots, shots); if (!G.run.free) note(G, 'ball', hits); G.phase = 'idle'; G.run = null; G.pre = null; G.combo = 0; G.called = 0; G.chain = Math.floor(hits / 10); G.fired = true; G.auto = true; emit(G, 'drain', { shots, x: DX, ball: DB, field: G.pfx, hits, shots, best: G.bestRun });
        resolve(G, true); settle(G, false);
    }
}

/** A live ball can't be saved, so a game saved mid-run is the game as it was before the plunger went, with the pull refunded. */
export function serialize(G) { if (G.phase === 'ball' && G.pre) return JSON.parse(G.pre); const { rng, events, balls, flip, run, pre, ...rest } = G; return JSON.parse(JSON.stringify({ ...rest, phase: G.phase === 'ball' ? 'idle' : G.phase, rngState: rng.state() })); }
export function deserialize(d) { if (!d || d.v !== 2 || !machine(d.m)) throw new Error('unknown save version'); const { rngState, ...rest } = JSON.parse(JSON.stringify(d)); const G = { ...rest, rng: makeRng(0), events: [], balls: [], flip: null, run: null }; G.rng.setState(rngState); return G; }
