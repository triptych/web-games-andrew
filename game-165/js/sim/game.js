// LEXEUM: the game state and the one way to change it, act(G, cmd). Pure and seeded.
//
// The left half (the adventure) only understands words in G.lexicon; the right half (the board)
// is how words get into it. Every word you spell, main word or crossword, is yours for good.

import { N, RACK, MUSE, MIN_VOWELS, MAX_VOWELS, FREQ, VOWELS, START_WORD, START_RACK, LOG_MAX } from '../config.js';
import { makeRng, hashSeed } from '../rng.js';
import { idx, evaluate, commit, placementsFor } from './board.js';
import { ITEMS, STEPS, DIR_OPTIONS, ROOMS, roomImg, DIR_NAME } from './data/world.js';
import { perform, line, canGo, hooks, wordKind } from './adventure.js';

export const SAVE_V = 1;

// ------------------------------------------------------------------ randomness (state lives in G.rs)
const RNG = makeRng(0);
function rnd(G) { RNG.setState(G.rs); const x = RNG(); G.rs = RNG.state(); return x; }

// ------------------------------------------------------------------ new game
export function newGame(seed = 1) {
    const G = {
        v: SAVE_V, seed, rs: hashSeed(seed) | 0,
        board: Array(N * N).fill(''), gold: Array(N * N).fill(0),
        rack: [], pending: [], nextId: 1,
        lexicon: [], room: 'rotunda', visited: { rotunda: 1 },
        loc: {}, flags: {}, goldFound: [],
        log: [], events: [], hintLevel: {},
        turns: 0, moves: 0, plays: 0, score: 0, best: 0, hints: 0, swaps: 0, sweeps: 0, over: false,
    };
    for (const [id, it] of Object.entries(ITEMS)) G.loc[id] = it.at;
    const { word, r, c } = START_WORD;
    for (let k = 0; k < word.length; k++) G.board[idx(r, c + k)] = word[k];
    learn(G, word, true);
    for (const l of START_RACK) G.rack.push({ id: G.nextId++, l, g: 0 });

    line(G, 'You wake on a cold marble bench. Moonlight. Dust. A silence so big it hums.', 'narr');
    line(G, 'You can\'t remember your name. You can\'t remember any words at all, except the one spelled out in wooden tiles on the board in your lap: WAKE.', 'narr');
    line(G, 'Pinned beside it, a note in spidery ink: "Spell a word and it is yours again. Use it as often as you like. Find the way out. — A.L."', 'read');
    line(G, 'Spell words on the board to remember them, then build commands from the words you know.', 'sys');
    G.events.push({ type: 'room', room: G.room, img: roomImg(G, G.room) });
    return G;
}

// ------------------------------------------------------------------ lexicon
export const knows = (G, w) => G.lexicon.includes(w.toLowerCase());
function learn(G, word, quiet = false) {
    const w = word.toLowerCase();
    if (G.lexicon.includes(w)) return false;
    G.lexicon.push(w);
    if (!quiet) G.events.push({ type: 'learn', word: w, kind: wordKind(w) });
    return true;
}

// ------------------------------------------------------------------ the bag (never empties)
/** Letters the next needed word is missing from the rack, as a multiset. */
function museLetters(G) {
    const w = museWord(G);
    if (!w) return [];
    const pool = G.rack.map((t) => t.l);
    const out = [];
    for (const l of w.toUpperCase()) { const i = pool.indexOf(l); if (i >= 0) pool.splice(i, 1); else out.push(l); }
    return out;
}
function drawLetter(G) {
    const muse = museLetters(G);
    if (muse.length && rnd(G) < MUSE) return muse[Math.floor(rnd(G) * muse.length)];
    const vowels = G.rack.filter((t) => VOWELS.includes(t.l)).length;
    const weights = Object.entries(FREQ).map(([l, f]) => {
        const v = VOWELS.includes(l);
        if (vowels < MIN_VOWELS) return [l, v ? f * 3 : f];
        if (vowels >= MAX_VOWELS) return [l, v ? 0 : f];
        return [l, f];
    });
    const total = weights.reduce((s, [, f]) => s + f, 0);
    let x = rnd(G) * total;
    for (const [l, f] of weights) { x -= f; if (x < 0) return l; }
    return 'E';
}
function refill(G) {
    const plain = () => G.rack.filter((t) => !t.g).length + G.pending.filter((p) => !p.t.g).length;
    while (plain() < RACK) {
        const l = drawLetter(G);
        G.rack.push({ id: G.nextId++, l, g: 0 });
        G.events.push({ type: 'draw', l });
    }
}

// ------------------------------------------------------------------ the planner (hint, bot, muse)
export function nextStep(G) { return STEPS.find((s) => !s.done(G)) || null; }

/** Shortest list of directions from G.room to `to` under the current gates, or null. */
export function pathTo(G, to) {
    if (!to || to === G.room) return [];
    const prev = { [G.room]: null };
    const q = [G.room];
    while (q.length) {
        const r = q.shift();
        for (const d of Object.keys(ROOMS[r].exits)) {
            const g = canGo(G, r, d);
            if (!g.ok || g.to in prev) continue;
            prev[g.to] = [r, d];
            if (g.to === to) {
                const path = [];
                for (let x = to; prev[x]; x = prev[x][0]) path.unshift(prev[x][1]);
                return path;
            }
            q.push(g.to);
        }
    }
    return null;
}

/** The commands still to give for the next step: walking there, then doing it. Each is { slots, dir? }. */
export function plan(G) {
    const step = nextStep(G);
    if (!step) return null;
    let to = step.at(G);
    if (!ROOMS[to]) to = G.room; // carried, or anywhere
    const path = pathTo(G, to) || [];
    const cmds = path.map((d) => ({ slots: [DIR_OPTIONS[d]], dir: d }));
    cmds.push({ slots: step.words, step: step.id });
    return { step, to, path, cmds };
}

/** The first command in the plan, with the word known for each slot (or null where none is). */
export function nextCommand(G) {
    const p = plan(G);
    if (!p) return null;
    const c = p.cmds[0];
    const known = c.slots.map((opts) => opts.find((w) => knows(G, w)) || null);
    return { ...c, known, ready: known.every(Boolean), plan: p };
}

/** The word the game is steering toward: the easiest option for the first slot nobody knows yet. */
export function museWord(G) {
    const p = plan(G);
    if (!p) return null;
    for (const c of p.cmds) {
        for (const opts of c.slots) {
            if (opts.some((w) => knows(G, w))) continue;
            let best = null, bestCost = Infinity;
            for (const w of opts) {
                const pool = G.rack.map((t) => t.l);
                let miss = 0;
                for (const l of w.toUpperCase()) { const i = pool.indexOf(l); if (i >= 0) pool.splice(i, 1); else miss++; }
                const cost = miss * 10 + w.length;
                if (cost < bestCost) { bestCost = cost; best = w; }
            }
            return best;
        }
    }
    return null;
}

const SECRET = new Set(['riddle', 'dawn']);
export function hintText(G) {
    const p = plan(G);
    if (!p) return 'You are free. Nothing left to do but enjoy the sunrise.';
    const { step } = p;
    const lvl = G.hintLevel[step.id] || 0;
    const parts = [step.hint];
    if (p.path.length) parts.push(`The way to the ${ROOMS[p.to].name.replace(/^The /, '')}: ${p.path.map((d) => DIR_NAME[d].toUpperCase()).join(', then ')}.`);
    const w = museWord(G);
    if (w) {
        const opts = p.cmds.flatMap((c) => c.slots).find((o) => o.includes(w));
        const secret = SECRET.has(step.id) && step.words[step.words.length - 1] === opts;
        if (!secret || lvl >= 1) {
            const others = opts.filter((x) => x !== w).slice(0, 3).map((x) => x.toUpperCase());
            parts.push(`You'll need a word like ${w.toUpperCase()}${others.length ? ` (or ${others.join(', ')})` : ''}. Spell it on the board.`);
        } else parts.push('Think about the answer, then spell it on the board. (Ask again for the word itself.)');
    } else {
        const c = nextCommand(G);
        parts.push(`You know the words: ${c.known.join(' ').toUpperCase()}.`);
    }
    return parts.join(' ');
}

function giveHint(G) {
    const step = nextStep(G);
    G.hints++;
    if (step) G.hintLevel[step.id] = (G.hintLevel[step.id] || 0) + 1;
    const text = hintText(G);
    line(G, text, 'hint');
    // and where it would go on the board, if it fits right now
    const w = museWord(G);
    const place = w ? placementsFor(G, w.toUpperCase(), G.rack, 40)[0] || null : null;
    G.events.push({ type: 'hint', text, word: w, place: place ? place.placements.map((p) => ({ r: p.r, c: p.c, id: p.t.id })) : null });
}
hooks.hint = giveHint; // HINT typed as a command

// ------------------------------------------------------------------ act
const fail = (G, reason) => { G.events.push({ type: 'bad', reason }); return { ok: false, reason }; };
const ok = () => ({ ok: true });

/**
 * cmd.t is one of:
 *  place {id, r, c}  a rack (or pending) tile onto an empty square
 *  lift {r, c}       a pending tile back to the rack
 *  recall            every pending tile back
 *  play              commit the pending word
 *  swap {ids}        trade those rack tiles for new ones (a turn)
 *  shuffle           reorder the rack
 *  sweep             clear the board (a turn)
 *  say {words}       run a command made of known words
 *  hint              ask the museum for help
 */
export function act(G, cmd) {
    if (G.over && cmd.t !== 'say') return fail(G, 'You have escaped.');
    switch (cmd.t) {
        case 'place': {
            const { r, c } = cmd;
            if (r < 0 || c < 0 || r >= N || c >= N) return fail(G, 'Off the board.');
            if (G.board[idx(r, c)]) return fail(G, 'That square is taken.');
            let t;
            const pi = G.pending.findIndex((p) => p.t.id === cmd.id);
            if (pi >= 0) [t] = G.pending.splice(pi, 1).map((p) => p.t);
            else {
                const ri = G.rack.findIndex((x) => x.id === cmd.id);
                if (ri < 0) return fail(G, 'No such tile.');
                [t] = G.rack.splice(ri, 1);
            }
            const there = G.pending.findIndex((p) => p.r === r && p.c === c);
            if (there >= 0) G.rack.push(G.pending.splice(there, 1)[0].t);
            G.pending.push({ r, c, t });
            G.events.push({ type: 'place', r, c, l: t.l });
            return ok();
        }
        case 'lift': {
            const i = G.pending.findIndex((p) => p.r === cmd.r && p.c === cmd.c);
            if (i < 0) return fail(G, 'Nothing to lift there.');
            G.rack.push(G.pending.splice(i, 1)[0].t);
            G.events.push({ type: 'lift' });
            return ok();
        }
        case 'recall': {
            for (const p of G.pending) G.rack.push(p.t);
            G.pending = [];
            G.events.push({ type: 'lift' });
            return ok();
        }
        case 'play': {
            const ev = evaluate(G, G.pending);
            if (!ev.ok) return fail(G, ev.reason);
            commit(G, G.pending);
            const used = G.pending.length;
            G.pending = [];
            G.turns++; G.plays++;
            G.score += ev.score;
            G.best = Math.max(G.best, ev.score);
            const fresh = ev.words.map((w) => w.word).filter((w) => learn(G, w));
            G.events.push({ type: 'play', score: ev.score, words: ev.words.map((w) => w.word), main: ev.main, fresh, bingo: used >= 7 });
            if (fresh.length) line(G, `${fresh.length > 1 ? 'Words come' : 'A word comes'} back to you: ${fresh.join(', ')}.`, 'learn');
            refill(G);
            return ok();
        }
        case 'swap': {
            const ids = new Set(cmd.ids || []);
            const out = G.rack.filter((t) => ids.has(t.id) && !t.g);
            if (!out.length) return fail(G, 'Pick the tiles you want to swap.');
            for (const p of G.pending) G.rack.push(p.t);
            G.pending = [];
            G.rack = G.rack.filter((t) => !out.includes(t));
            G.turns++; G.swaps++;
            refill(G);
            G.events.push({ type: 'swap', n: out.length });
            return ok();
        }
        case 'shuffle': {
            for (let i = G.rack.length - 1; i > 0; i--) {
                const j = Math.floor(rnd(G) * (i + 1));
                [G.rack[i], G.rack[j]] = [G.rack[j], G.rack[i]];
            }
            G.events.push({ type: 'shuffle' });
            return ok();
        }
        case 'sweep': {
            for (const p of G.pending) G.rack.push(p.t);
            G.pending = [];
            G.board.fill('');
            G.gold.fill(0);
            G.turns++; G.sweeps++;
            G.events.push({ type: 'sweep' });
            return ok();
        }
        case 'say': {
            const words = (cmd.words || []).map((w) => String(w).toLowerCase()).filter(Boolean);
            if (!words.length) return fail(G, 'Pick some words for your command first.');
            const unknown = words.find((w) => !knows(G, w));
            if (unknown) return fail(G, `You don't remember the word ${unknown.toUpperCase()} yet. Spell it on the board first.`);
            perform(G, words);
            return ok();
        }
        case 'hint': {
            giveHint(G);
            return ok();
        }
        default:
            return fail(G, 'Unknown command.');
    }
}

// ------------------------------------------------------------------ save
export function serialize(G) {
    const { events, ...rest } = G;
    return JSON.stringify(rest);
}
export function deserialize(s) {
    let o;
    try { o = JSON.parse(s); } catch { return null; }
    if (!o || o.v !== SAVE_V || !Array.isArray(o.board) || o.board.length !== N * N) return null;
    o.events = [];
    if (o.log.length > LOG_MAX) o.log = o.log.slice(-LOG_MAX);
    return o;
}

/** Words in the lexicon grouped for the command builder. */
export function lexiconGroups(G) {
    const g = { dir: [], verb: [], thing: [], other: [] };
    for (const w of G.lexicon) g[wordKind(w)].push(w);
    return g;
}
