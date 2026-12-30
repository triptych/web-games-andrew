// The four mini-games, one for each school of magic. Each is a small pure state machine in G.mg:
//   startMg(G, game, level) deals it from G.rng, mgAct(G, cmd) takes one input, mgStep(G, dt) runs its clock.
// When it is over mg.done is true and mg.score is 0..1. The view only reads this; the bot plays it through mgAct.

import { MG, GENTLE } from '../config.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];        // N E S W; a ward tile is a 4-bit mask of these
export const rot = (m) => ((m << 1) | (m >> 3)) & 15;          // a quarter turn clockwise

export function startMg(G, game, level) {
    const ease = G.assist === 1 ? GENTLE : 1;
    const mg = { game, level, ease, t: 0, done: false, score: 0 };
    if (game === 'runes') dealRunes(G, mg);
    else if (game === 'brew') dealBrew(G, mg);
    else if (game === 'charm') dealCharm(G, mg);
    else if (game === 'ward') dealWard(G, mg);
    else throw new Error('no such mini-game: ' + game);
    G.mg = mg;
    G.events.push({ type: 'mgstart', game });
    return mg;
}

function finish(G, score) {
    const mg = G.mg;
    mg.done = true;
    mg.score = Math.max(0, Math.min(1, score));
    G.events.push({ type: 'mgdone', game: mg.game, score: mg.score });
}

// ------------------------------------------------------------------ RUNES: remember a path of dots, draw it back
function dealRunes(G, mg) {
    const { glyphs, len, size } = MG.runes;
    mg.size = size[mg.level];
    mg.glyphs = Array.from({ length: glyphs }, () => dealGlyph(G.rng, mg.size, len[mg.level]));
    mg.i = 0; mg.marks = [];
    openGlyph(mg);
}
function openGlyph(mg) { mg.phase = 'show'; mg.pt = MG.runes.show[mg.level] * mg.ease; mg.pos = 0; mg.slips = 0; mg.wrong = -1; }

/** A path of king's moves that never visits a dot twice. */
export function dealGlyph(rng, size, len) {
    for (let tries = 0; tries < 200; tries++) {
        const path = [rng.int(0, size * size - 1)];
        while (path.length < len) {
            const c = path[path.length - 1], x = c % size, y = Math.floor(c / size), next = [];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx, ny = y + dy, n = ny * size + nx;
                if ((dx || dy) && nx >= 0 && ny >= 0 && nx < size && ny < size && !path.includes(n)) next.push(n);
            }
            if (!next.length) break;
            path.push(rng.pick(next));
        }
        if (path.length === len) return path;
    }
    return Array.from({ length: Math.min(len, size) }, (_, i) => i);
}

function actRunes(G, mg, cmd) {
    if (mg.phase !== 'draw' || !(cmd.a >= 0 && cmd.a < mg.size * mg.size)) return false;
    const path = mg.glyphs[mg.i];
    if (mg.pos > 0 && path[mg.pos - 1] === cmd.a) return false;          // still on the dot you just drew
    if (path[mg.pos] === cmd.a) {
        mg.pos++; mg.wrong = -1;
        G.events.push({ type: 'dot', n: mg.pos });
        if (mg.pos === path.length) closeGlyph(G, mg);
    } else {
        mg.slips++; mg.wrong = cmd.a;
        G.events.push({ type: 'slip' });
        if (mg.slips >= MG.runes.slips) closeGlyph(G, mg);
    }
    return true;
}
function closeGlyph(G, mg) {
    const len = mg.glyphs[mg.i].length;
    mg.marks.push(Math.max(0, mg.pos / len - mg.slips * 0.12));
    mg.phase = 'rest'; mg.pt = 0.9;
    G.events.push({ type: 'glyph', good: mg.pos === len });
}

// ------------------------------------------------------------------ BREWING: hold to pour, let go on the line
const POURS = [
    { name: 'moon milk', flow: 0.34, col: '#dfe4ff' }, { name: 'ember syrup', flow: 0.24, col: '#ff8b3d' }, { name: 'frog tonic', flow: 0.42, col: '#7ddb6c' },
    { name: 'starlight', flow: 0.52, col: '#ffe27a' }, { name: 'rose vinegar', flow: 0.38, col: '#ff7ba0' }, { name: 'ink of dusk', flow: 0.29, col: '#8a7bff' },
];
function dealBrew(G, mg) {
    const pool = POURS.slice();
    mg.pours = Array.from({ length: MG.brew.pours }, () => {
        const p = pool.splice(G.rng.int(0, pool.length - 1), 1)[0];
        return { ...p, target: Math.round(G.rng.range(0.42, 0.86) * 100) / 100 };
    });
    mg.band = MG.brew.band[mg.level] * mg.ease;
    mg.i = 0; mg.marks = [];
    openPour(mg);
}
function openPour(mg) { mg.phase = 'pour'; mg.fill = 0; mg.held = false; mg.ht = 0; mg.left = MG.brew.time * mg.ease; mg.started = false; }

function actBrew(G, mg, cmd) {
    if (mg.phase !== 'pour') return false;
    if (cmd.a === 'down' && !mg.held) {
        mg.held = true; mg.ht = 0; mg.started = true;
        mg.fill = Math.min(1.1, mg.fill + 0.02);                          // every tip of the bottle gushes a little
        G.events.push({ type: 'pour' });
        return true;
    }
    if (cmd.a === 'up' && mg.held) { mg.held = false; closePour(G, mg); return true; }
    return false;
}
/** How good a pour is: 1 in the middle of the band, 0.6 at its edge, falling to 0 one band further out. */
export function pourMark(fill, target, band) {
    const d = Math.abs(fill - target), h = band / 2;
    return d <= h ? 1 - 0.4 * (d / h) ** 2 : Math.max(0, 0.6 * (1 - (d - h) / band));
}
function closePour(G, mg) {
    const m = pourMark(mg.fill, mg.pours[mg.i].target, mg.band);
    mg.marks.push(m); mg.held = false;
    mg.phase = 'rest'; mg.pt = 0.8;
    G.events.push({ type: 'poured', mark: m });
}

// ------------------------------------------------------------------ CHARMS: four strings, notes falling to the line
function dealCharm(G, mg) {
    const spb = 60 / MG.charm.bpm[mg.level], beats = MG.charm.beats[mg.level];
    mg.spb = spb; mg.notes = [];
    let lane = G.rng.int(0, 3);
    for (let b = 0; b < beats; b += 0.5) {
        const on = b % 1 === 0;
        const p = on ? (b % 4 === 0 ? 1 : 0.72) : 0.06 + 0.09 * mg.level;
        if (!G.rng.chance(p)) continue;
        if (G.rng.chance(0.75)) lane = (lane + G.rng.pick([1, 3, 1, 2])) % 4;
        mg.notes.push({ t: 2 + b * spb, lane, hit: 0 });                  // hit: 0 waiting, 1 good, 2 perfect, -1 missed
    }
    mg.end = 2 + beats * spb + 0.8;
    mg.combo = 0; mg.best = 0; mg.beat = -1; mg.last = null;
}
function actCharm(G, mg, cmd) {
    if (!(cmd.a >= 0 && cmd.a < 4)) return false;
    const good = MG.charm.good * mg.ease;
    let n = null;
    for (const x of mg.notes) if (!x.hit && x.lane === cmd.a && Math.abs(x.t - mg.t) <= good && (!n || Math.abs(x.t - mg.t) < Math.abs(n.t - mg.t))) n = x;
    if (!n) { G.events.push({ type: 'pluck', lane: cmd.a }); mg.combo = 0; mg.last = { lane: cmd.a, q: 0, t: mg.t }; return true; }
    n.hit = Math.abs(n.t - mg.t) <= MG.charm.perfect * mg.ease ? 2 : 1;
    mg.combo++; mg.best = Math.max(mg.best, mg.combo);
    mg.last = { lane: cmd.a, q: n.hit, t: mg.t };
    G.events.push({ type: 'note', lane: cmd.a, q: n.hit });
    return true;
}

// ------------------------------------------------------------------ WARDS: turn the tiles so the moon reaches every candle
function dealWard(G, mg) {
    const n = MG.ward.size[mg.level], want = MG.ward.candles[mg.level];
    for (let tries = 0; ; tries++) {
        const cells = growTree(G.rng, n);
        const src = Math.floor(n / 2) * n + Math.floor(n / 2);
        const leaves = cells.map((m, i) => i).filter((i) => i !== src && [1, 2, 4, 8].includes(cells[i]));
        if (leaves.length < want && tries < 60) continue;
        while (leaves.length > want) leaves.splice(G.rng.int(0, leaves.length - 1), 1);
        mg.n = n; mg.src = src; mg.solution = cells.slice();
        mg.candles = leaves;
        mg.cells = cells.map((m) => { let r = m; for (let k = G.rng.int(0, 3); k > 0; k--) r = rot(r); return r; });
        light(mg);
        if (mg.lit.length < want / 2 || tries > 80) break;                // not half solved already
    }
    mg.left = MG.ward.time[mg.level] * mg.ease; mg.total = mg.left; mg.turns = 0;
}
/** A random spanning tree over the grid, as masks of open sides: always solvable, because this is the solution. */
function growTree(rng, n) {
    const cells = Array(n * n).fill(0), seen = new Set(), src = Math.floor(n / 2) * n + Math.floor(n / 2);
    const open = [src]; seen.add(src);
    while (open.length) {
        const k = rng.chance(0.55) ? open.length - 1 : rng.int(0, open.length - 1), c = open[k], x = c % n, y = Math.floor(c / n);
        const ways = DIRS.map((d, i) => [x + d[0], y + d[1], i]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(b * n + a));
        if (!ways.length) { open.splice(k, 1); continue; }
        const [a, b, i] = rng.pick(ways), t = b * n + a;
        cells[c] |= 1 << i; cells[t] |= 1 << ((i + 2) % 4);
        seen.add(t); open.push(t);
    }
    return cells;
}
/** Flood moonlight from the source through tiles whose open sides meet. */
export function light(mg) {
    const { n, cells } = mg, on = new Set([mg.src]), q = [mg.src];
    while (q.length) {
        const c = q.pop(), x = c % n, y = Math.floor(c / n);
        DIRS.forEach(([dx, dy], i) => {
            const a = x + dx, b = y + dy, t = b * n + a;
            if (!(cells[c] & (1 << i)) || a < 0 || b < 0 || a >= n || b >= n || on.has(t) || !(cells[t] & (1 << ((i + 2) % 4)))) return;
            on.add(t); q.push(t);
        });
    }
    mg.on = [...on];
    mg.lit = mg.candles.filter((c) => on.has(c));
}
function actWard(G, mg, cmd) {
    if (!(cmd.a >= 0 && cmd.a < mg.cells.length)) return false;
    const before = mg.lit.length;
    mg.cells[cmd.a] = rot(mg.cells[cmd.a]); mg.turns++;
    light(mg);
    G.events.push({ type: 'turn', lit: mg.lit.length - before });
    if (mg.lit.length === mg.candles.length) finish(G, 0.6 + 0.4 * Math.min(1, (mg.left / mg.total) / 0.6));
    return true;
}

// ------------------------------------------------------------------ the shared entry points
const ACT = { runes: actRunes, brew: actBrew, charm: actCharm, ward: actWard };
export function mgAct(G, cmd) {
    const mg = G.mg;
    return !!mg && !mg.done && ACT[mg.game](G, mg, cmd);
}

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export function mgStep(G, dt) {
    const mg = G.mg;
    if (!mg || mg.done) return;
    mg.t += dt;
    if (mg.game === 'runes') {
        if (mg.phase === 'draw') return;
        mg.pt -= dt;
        if (mg.pt > 0) return;
        if (mg.phase === 'show') { mg.phase = 'draw'; G.events.push({ type: 'yourturn' }); return; }
        mg.i++;
        if (mg.i >= mg.glyphs.length) { mg.i = mg.glyphs.length - 1; finish(G, avg(mg.marks)); } else openGlyph(mg);
    } else if (mg.game === 'brew') {
        if (mg.phase === 'pour') {
            if (mg.held) { mg.ht += dt; mg.fill += mg.pours[mg.i].flow * Math.min(1, 0.35 + mg.ht * 1.3) * dt; if (mg.fill >= 1.08) closePour(G, mg); }
            else { mg.left -= dt; if (mg.left <= 0) closePour(G, mg); }
            return;
        }
        mg.pt -= dt;
        if (mg.pt > 0) return;
        mg.i++;
        if (mg.i >= mg.pours.length) { mg.i = mg.pours.length - 1; finish(G, avg(mg.marks)); } else openPour(mg);
    } else if (mg.game === 'charm') {
        const b = Math.floor((mg.t - 2) / mg.spb);
        if (b !== mg.beat && mg.t >= 2 - mg.spb * 2) { mg.beat = b; G.events.push({ type: 'beat', n: b }); }
        const good = MG.charm.good * mg.ease;
        for (const n of mg.notes) if (!n.hit && mg.t - n.t > good) { n.hit = -1; mg.combo = 0; }
        if (mg.t >= mg.end) finish(G, mg.notes.reduce((s, n) => s + (n.hit === 2 ? 1 : n.hit === 1 ? 0.7 : 0), 0) / mg.notes.length);
    } else if (mg.game === 'ward') {
        mg.left -= dt;
        if (mg.left <= 0) { mg.left = 0; finish(G, 0.7 * mg.lit.length / mg.candles.length); }
    }
}
