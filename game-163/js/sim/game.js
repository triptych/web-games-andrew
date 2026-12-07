// PAGEFORGE — the pure simulation. No DOM, no Math.random, no clock, no storage.
// Meta state (progress, layouts) lives in G; a run is a deterministic tick simulation of the board.

import { TICK, BREW, CONDENSE, JAM_TICKS, MAX_TICKS, COST, SAVE_KEY } from '../config.js';
import { makeRng } from '../rng.js';
import {
    DX, DY, PAGES, PARTS, BASE_PARTS, PART_ORDER, DIRECTIONAL, brew, unbrew, inAnyRecipe,
} from './data.js';

const SAVE_VERSION = 1;
export { SAVE_KEY };

export function newGame(seed = 1) {
    const rng = makeRng(seed);
    return {
        v: SAVE_VERSION, seed, rngState: rng.state ? rng.state() : seed,
        progress: {},          // page id -> { ticks, ink, stars }
        layouts: {},           // page id -> [[t,x,y,d,f], ...]
        freed: false,
        pageId: null, page: null, board: null,   // the open page and its parts (array w*h of part|null)
        run: null,
        speed: 1,
        events: [],
    };
}

const emit = (G, e) => { G.events.push(e); };
const idx = (p, x, y) => y * p.w + x;
const inb = (p, x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h;

export function pageById(id) { return PAGES.find(p => p.id === id) || null; }
export function pageIsDone(G, id) { return !!G.progress[id]; }
export function pageAvailable(G, i) { return i === 0 || !!G.progress[PAGES[i - 1].id]; }

/** parts the player owns: the basics plus whatever completed pages gave */
export function unlockedParts(G) {
    const out = [...BASE_PARTS];
    for (const p of PAGES) if (G.progress[p.id] && p.unlocks && !out.includes(p.unlocks)) out.push(p.unlocks);
    return PART_ORDER.filter(t => out.includes(t));
}

/** fixed cell content: 'wall' | 'source' | 'sink' | null */
export function fixedAt(p, x, y) {
    if (p.walls.some(w => w[0] === x && w[1] === y)) return 'wall';
    if (p.sources.some(s => s.x === x && s.y === y)) return 'source';
    if (p.sinks.some(s => s.x === x && s.y === y)) return 'sink';
    return null;
}

export function inkUsed(G) {
    let n = 0;
    if (G.board) for (const c of G.board) if (c) n += COST[c.t];
    return n;
}

function saveLayout(G) {
    if (!G.page) return;
    G.layouts[G.page.id] = G.board.map((c, i) => c ? [c.t, i % G.page.w, Math.floor(i / G.page.w), c.d, c.f || null] : null).filter(Boolean);
}

// ---- commands ----------------------------------------------------------------------------------

/** One entry point for everything the player can do. Returns true if it changed anything. */
export function act(G, cmd) {
    switch (cmd.cmd) {
        case 'open': return openPage(G, cmd.id);
        case 'close': G.run = null; G.pageId = null; G.page = null; G.board = null; return true;
        case 'place': return place(G, cmd);
        case 'rotate': return rotate(G, cmd.x, cmd.y);
        case 'erase': return erase(G, cmd.x, cmd.y);
        case 'clear': return clearBoard(G);
        case 'run': return startRun(G);
        case 'stop': return stopRun(G);
        case 'speed': G.speed = cmd.value === 4 ? 4 : cmd.value === 2 ? 2 : 1; return true;
        default: return false;
    }
}

function openPage(G, id) {
    const i = PAGES.findIndex(p => p.id === id);
    if (i < 0 || !pageAvailable(G, i)) return false;
    const p = PAGES[i];
    G.pageId = id; G.page = p; G.run = null;
    G.board = new Array(p.w * p.h).fill(null);
    for (const [t, x, y, d, f] of (G.layouts[id] || [])) {
        if (inb(p, x, y) && PARTS[t] && unlockedParts(G).includes(t) && !fixedAt(p, x, y)) G.board[idx(p, x, y)] = { t, d: d | 0, f: f || null };
    }
    emit(G, { type: 'open', id });
    return true;
}

function place(G, { x, y, part, d = 0, f = null }) {
    const p = G.page;
    if (!p || G.run || !inb(p, x, y) || fixedAt(p, x, y) || !PARTS[part] || !unlockedParts(G).includes(part)) return false;
    const cell = { t: part, d: DIRECTIONAL.has(part) ? ((d % 4) + 4) % 4 : 0, f: null };
    if (part === 'sieve') cell.f = f || p.sieve[0];
    const old = G.board[idx(p, x, y)];
    if (old && old.t === cell.t && old.d === cell.d && old.f === cell.f) return false;
    G.board[idx(p, x, y)] = cell;
    saveLayout(G);
    emit(G, { type: 'place', x, y, part });
    return true;
}

/** tap on a placed part: belts etc. turn; a sieve cycles its filter once it has turned all the way round */
function rotate(G, x, y) {
    const p = G.page;
    if (!p || G.run || !inb(p, x, y)) return false;
    const c = G.board[idx(p, x, y)];
    if (!c) return false;
    if (c.t === 'bridge') return false;
    if (c.t === 'sieve' && c.d === 3) {
        c.d = 0; c.f = p.sieve[(p.sieve.indexOf(c.f) + 1) % p.sieve.length];
    } else c.d = (c.d + 1) % 4;
    saveLayout(G);
    emit(G, { type: 'rotate', x, y });
    return true;
}

function erase(G, x, y) {
    const p = G.page;
    if (!p || G.run || !inb(p, x, y) || !G.board[idx(p, x, y)]) return false;
    G.board[idx(p, x, y)] = null;
    saveLayout(G);
    emit(G, { type: 'erase', x, y });
    return true;
}

function clearBoard(G) {
    if (!G.page || G.run) return false;
    G.board.fill(null); saveLayout(G);
    emit(G, { type: 'erase', x: -1, y: -1 });
    return true;
}

function stopRun(G) {
    if (!G.run) return false;
    G.run = null;
    emit(G, { type: 'stop' });
    return true;
}

function startRun(G) {
    const p = G.page;
    if (!p || G.run) return false;
    const cs = G.board.map(c => c ? { item: null, held: [], timer: 0, out: [], flip: 0 } : null);
    G.run = {
        tick: 0, status: 'run', idle: 0, acc: 0, cs,
        src: p.sources.map(() => ({ emitted: 0, last: -99 })),
        got: p.sinks.map(() => ({})),
        ink: inkUsed(G), reason: '',
    };
    emit(G, { type: 'run' });
    return true;
}

// ---- stepping ----------------------------------------------------------------------------------

/** Real-time pacing: turns dt seconds into machine ticks at the chosen speed. */
export function step(G, _inp, dt) {
    const r = G.run;
    if (!r || r.status !== 'run') return;
    r.acc += dt * G.speed;
    let n = 0;
    while (r.acc >= TICK && r.status === 'run' && n < 12) { r.acc -= TICK; tickOnce(G); n++; }
    if (r.status !== 'run') r.acc = 0;
}

function target(p, board, x, y, d) {
    // follow bridges: an element hops over them in a straight line
    let nx = x + DX[d], ny = y + DY[d], hops = 0;
    while (inb(p, nx, ny) && board[idx(p, nx, ny)] && board[idx(p, nx, ny)].t === 'bridge' && hops < 4) { nx += DX[d]; ny += DY[d]; hops++; }
    if (!inb(p, nx, ny)) return null;
    return { x: nx, y: ny, i: idx(p, nx, ny) };
}

/** Does a part accept something moving in direction md into it? (state checks come after) */
function entryOk(c, md) {
    switch (c.t) {
        case 'belt': return md !== (c.d + 2) % 4;
        case 'fork': case 'sieve': case 'prism': return md === c.d;
        case 'crucible': case 'condenser': return md !== (c.d + 2) % 4;
        default: return false;
    }
}

/** Would this machine take the element right now (given its state at the start of the tick)? */
function machineTakes(c, s, e) {
    if (c.t === 'crucible') {
        if (s.held.length >= 2) return false;
        if (s.held.length === 1) return s.held[0] !== e && brew(s.held[0], e) !== null;
        return inAnyRecipe(e);
    }
    if (c.t === 'condenser') {
        if (s.held.length >= 2 || e.endsWith('+')) return false;
        return s.held.length === 0 || s.held[0] === e;
    }
    if (c.t === 'prism') return s.out.length === 0 && s.held.length === 0 && unbrew(e) !== null;
    return false;
}

const isTransit = c => c.t === 'belt' || c.t === 'fork' || c.t === 'sieve';

export function tickOnce(G) {
    const p = G.page, r = G.run, board = G.board, cs = r.cs;
    if (!r || r.status !== 'run') return;
    let progress = false;

    // 1. gather movers
    const movers = [];
    for (let i = 0; i < board.length; i++) {
        const c = board[i]; if (!c) continue;
        const s = cs[i], x = i % p.w, y = Math.floor(i / p.w);
        if (isTransit(c)) {
            if (!s.item) continue;
            let d = c.d;
            if (c.t === 'fork') d = s.flip ? (c.d + 1) % 4 : (c.d + 3) % 4;
            else if (c.t === 'sieve') d = s.item === c.f ? c.d : (c.d + 1) % 4;
            movers.push({ from: i, x, y, e: s.item, d, slot: -1, active: true });
        } else if (s.out.length) {
            s.out.forEach((o, k) => movers.push({ from: i, x, y, e: o.e, d: o.dir, slot: k, active: true }));
        }
    }
    for (const m of movers) {
        const t = target(p, board, m.x, m.y, m.d);
        m.t = t;
        m.sink = -1;
        if (t) {
            const si = p.sinks.findIndex(k => k.x === t.x && k.y === t.y);
            if (si >= 0) m.sink = si;
        }
    }

    // 2. resolve: remove movers that cannot move, to a fixed point
    const moving = new Set();
    const refresh = () => { moving.clear(); for (const m of movers) if (m.active) moving.add(m.from); };
    let changed = true;
    while (changed) {
        changed = false; refresh();
        for (const m of movers) {
            if (!m.active) continue;
            let ok = !!m.t;
            if (ok && m.sink >= 0) {
                const need = p.sinks[m.sink].need[m.e] || 0;
                ok = (r.got[m.sink][m.e] || 0) < need;
            } else if (ok) {
                const tc = board[m.t.i], ts = cs[m.t.i];
                if (!tc || !entryOk(tc, m.d)) ok = false;
                else if (isTransit(tc)) ok = !ts.item || moving.has(m.t.i);
                else ok = machineTakes(tc, ts, m.e);
            }
            if (!ok) { m.active = false; changed = true; }
        }
        if (changed) continue;
        // contention: one mover per target; the one arriving straight from behind wins, then the lowest cell
        const byT = new Map();
        for (const m of movers) if (m.active && m.t) {
            const k = m.t.i; const cur = byT.get(k);
            if (!cur) { byT.set(k, m); continue; }
            const tc = board[k];
            const mb = tc && tc.d === m.d, cb = tc && tc.d === cur.d;
            if (mb && !cb) { cur.active = false; byT.set(k, m); } else m.active = false;
            changed = true;
        }
    }

    // 3. apply: lift everything first, then land it
    const landing = [];
    const gone = new Map();
    for (const m of movers) if (m.active) {
        const s = cs[m.from];
        if (m.slot < 0) { s.item = null; if (board[m.from].t === 'fork') s.flip ^= 1; }
        else { if (!gone.has(m.from)) gone.set(m.from, []); gone.get(m.from).push(m.slot); }
        landing.push(m);
    }
    for (const [i, slots] of gone) cs[i].out = cs[i].out.filter((_, k) => !slots.includes(k));
    for (const m of landing) {
        progress = true;
        if (m.sink >= 0) {
            r.got[m.sink][m.e] = (r.got[m.sink][m.e] || 0) + 1;
            emit(G, { type: 'deliver', x: m.t.x, y: m.t.y, e: m.e, sink: m.sink });
        } else if (isTransit(board[m.t.i])) cs[m.t.i].item = m.e;
        else cs[m.t.i].held.push(m.e);
    }

    // 4. sources
    p.sources.forEach((so, k) => {
        const st = r.src[k];
        if (st.emitted >= so.n || r.tick - st.last < so.period) return;
        const e = so.seq[st.emitted % so.seq.length];
        const t = target(p, board, so.x, so.y, so.d);
        if (!t) return;
        const tc = board[t.i], ts = cs[t.i];
        if (!tc || !entryOk(tc, so.d)) return;
        if (isTransit(tc) ? ts.item : !machineTakes(tc, ts, e)) return;
        if (isTransit(tc)) ts.item = e; else ts.held.push(e);
        st.emitted++; st.last = r.tick; progress = true;
        emit(G, { type: 'emit', x: so.x, y: so.y, e });
    });

    // 5. machines work
    for (let i = 0; i < board.length; i++) {
        const c = board[i]; if (!c) continue;
        const s = cs[i], x = i % p.w, y = Math.floor(i / p.w);
        if (c.t === 'crucible' && s.held.length === 2 && s.out.length === 0) {
            progress = true;
            if (++s.timer >= BREW) {
                const e = brew(s.held[0], s.held[1]);
                s.out.push({ e, dir: c.d }); s.held = []; s.timer = 0;
                emit(G, { type: 'mix', x, y, e });
            } else if (s.timer === 1) emit(G, { type: 'brewing', x, y });
        } else if (c.t === 'condenser' && s.held.length === 2 && s.out.length === 0) {
            progress = true;
            if (++s.timer >= CONDENSE) {
                s.out.push({ e: s.held[0] + '+', dir: c.d }); s.held = []; s.timer = 0;
                emit(G, { type: 'mix', x, y, e: s.out[0].e });
            }
        } else if (c.t === 'prism' && s.held.length === 1 && s.out.length === 0) {
            const [a, b] = unbrew(s.held[0]);
            s.out.push({ e: a, dir: (c.d + 3) % 4 }, { e: b, dir: (c.d + 1) % 4 });
            s.held = []; progress = true;
            emit(G, { type: 'split', x, y });
        }
    }

    // 6. bookkeeping
    r.tick++;
    r.idle = progress ? 0 : r.idle + 1;
    emit(G, { type: 'tick', tick: r.tick });
    const won = p.sinks.every((k, i) => Object.keys(k.need).every(e => (r.got[i][e] || 0) >= k.need[e]));
    if (won) finishWin(G);
    else if (r.idle >= JAM_TICKS) { r.status = 'jam'; r.reason = 'Nothing is moving any more.'; emit(G, { type: 'jam' }); }
    else if (r.tick >= MAX_TICKS) { r.status = 'timeout'; r.reason = 'The machine ran out of time.'; emit(G, { type: 'jam' }); }
}

function finishWin(G) {
    const r = G.run, p = G.page;
    r.status = 'won';
    const par = p.par;
    const stars = 1 + (r.tick <= par.ticks ? 1 : 0) + (r.ink <= par.ink ? 1 : 0);
    const old = G.progress[p.id];
    const rec = { ticks: r.tick, ink: r.ink, stars };
    const first = !old;
    if (old) {
        rec.ticks = Math.min(old.ticks, rec.ticks); rec.ink = Math.min(old.ink, rec.ink);
        rec.stars = Math.max(old.stars, rec.stars);
    }
    G.progress[p.id] = rec;
    r.stars = stars; r.first = first;
    emit(G, { type: 'pagewin', id: p.id, stars, first });
    if (first && p.unlocks) emit(G, { type: 'unlock', part: p.unlocks });
    if (p.final && !G.freed) { G.freed = true; emit(G, { type: 'freed' }); }
}

/** Run to completion without pacing (tests, bot, fast-forward). Returns the final status. */
export function runToEnd(G, maxTicks = MAX_TICKS + 5) {
    if (!G.run) startRun(G);
    let n = 0;
    while (G.run.status === 'run' && n++ < maxTicks) tickOnce(G);
    return G.run.status;
}

// ---- save / load -------------------------------------------------------------------------------

export function serialize(G) {
    return JSON.stringify({ v: SAVE_VERSION, seed: G.seed, progress: G.progress, layouts: G.layouts, freed: G.freed, speed: G.speed,
        pages: Object.keys(G.progress).length, stars: Object.values(G.progress).reduce((a, r) => a + r.stars, 0) });
}

export function deserialize(text) {
    let o;
    try { o = JSON.parse(text); } catch { return null; }
    if (!o || o.v !== SAVE_VERSION || typeof o.progress !== 'object' || typeof o.layouts !== 'object') return null;
    const G = newGame(o.seed | 0 || 1);
    for (const k of Object.keys(o.progress)) {
        const r = o.progress[k];
        if (PAGES.some(p => p.id === k) && r && Number.isFinite(r.ticks) && Number.isFinite(r.ink)) G.progress[k] = { ticks: r.ticks, ink: r.ink, stars: r.stars | 0 || 1 };
    }
    for (const k of Object.keys(o.layouts)) if (PAGES.some(p => p.id === k) && Array.isArray(o.layouts[k])) G.layouts[k] = o.layouts[k];
    G.freed = !!o.freed && !!G.progress[PAGES[PAGES.length - 1].id];
    G.speed = o.speed === 2 || o.speed === 4 ? o.speed : 1;
    return G;
}
