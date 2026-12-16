// DEAD AIR '89 — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// act(G, cmd) does what the player does; step(G, dt) lets time pass. The view reads G and drains G.events.

import { BAND, CLOCK, FILTERS, RADIO, TAPE, MAP, RULES } from '../config.js';
import { makeRng } from '../rng.js';
import { NIGHTS, SCRIPTS, TALKS, CLUES, CHART, REC_GOALS } from './data/story.js';
import { CROSSOVERS } from './data/crossovers.js';
import { makeMap, buildStations } from './world.js';
import { receive, wordAt, legible, liveText, bearingTo, hashStr, parseScript } from './radio.js';

const MAX_EVENTS = 400;
const LIVE_MAX = 40;

// How many words each clue holds, from the scripts themselves.
export const CLUE_LEN = {};
for (const text of Object.values(SCRIPTS)) for (const t of parseScript(text)) if (t.clue) CLUE_LEN[t.clue] = (CLUE_LEN[t.clue] || 0) + 1;
export const SCRIPT_LEN = Object.fromEntries(Object.entries(SCRIPTS).map(([k, v]) => [k, parseScript(v).length]));

const ev = (G, e) => { G.events.push(e); if (G.events.length > MAX_EVENTS) G.events.splice(0, G.events.length - MAX_EVENTS); };

export function newGame(seed = 1) {
    const G = {
        v: 1, seed, rng: makeRng(hashStr('dead-air:' + seed)),
        map: makeMap(seed),
        night: 1, t: 0, total: 0, clock: 0,
        dial: { f: 6000, ant: 0, filter: 'wide' },
        stations: [], lock: { id: null, clarity: 0, S: 0, df: 0, noise: RADIO.noise }, noise: RADIO.noise, crash: 0,
        live: [], heard: {}, staticT: 0,
        tapes: { A: [], B: [] },
        deck: { slot: 'A', rec: false, play: false, speed: 1, dir: 1, p: 0, lastI: null },
        bearings: [], pin: null, compare: null,
        flags: {}, clues: {}, decode: {}, goals: {}, nightDone: false,
        talk: null, phone: null, calls: {}, phoneNext: {},
        caught: {}, xoRun: { id: null, n: 0 },
        stats: { dawns: 0, recs: 0, keys: 0 },
        over: false, won: false,
        events: [],
    };
    startNight(G, 1);
    return G;
}

/** Start a night (the debug hooks and the tests jump with this too). */
export function startNight(G, n, again = false) {
    const N = NIGHTS[n - 1];
    G.night = n; G.t = 0; G.clock = 0;
    G.stations = buildStations(G.seed, n, G.map);
    G.noise = N.snow ? RADIO.snowNoise : RADIO.noise;
    G.live = []; G.heard = {}; G.staticT = 0; G.crash = 0;
    G.talk = null; G.phone = null; G.phoneNext = {};
    G.lock = { id: null, clarity: 0, S: 0, df: 0, noise: G.noise };
    G.deck.rec = false; G.deck.play = false;
    G.nightDone = nightGoals(G).every((g) => g.done);
    ev(G, { type: 'night', n, again });
}

// ------------------------------------------------------------------ queries (the UI and the bot use these too)

export const station = (G, id) => G.stations.find((s) => s.id === id) || null;
export const nightOf = (G) => NIGHTS[G.night - 1];
export const chartFor = (G) => CHART.filter((c) => c.night <= G.night);
export const clockText = (min) => {
    const m = Math.floor(CLOCK.start + min) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Script coverage of one station on one tape: share of its script recorded legibly. */
export function coverage(tape, id) {
    const len = SCRIPT_LEN[id];
    if (!len) return 0;
    const seen = new Set();
    for (const t of tape) if (t.s === id && t.ok) seen.add(t.i);
    return seen.size / len;
}
export const cleanOn = (G, id) => ['A', 'B'].some((k) => coverage(G.tapes[k], id) >= TAPE.clean);

function goalMet(G, id) {
    if (id.startsWith('clue:')) return !!G.clues[id.slice(5)];
    if (REC_GOALS[id]) return cleanOn(G, REC_GOALS[id]);
    switch (id) {
        case 'chart': return !!G.flags.chart;
        case 'playback': return !!G.flags.playback;
        case 'bearKhpw': return G.bearings.some((b) => b.by === 'you' && b.s === 'khpw');
        case 'pin': return !!G.flags.pinned;
        case 'warn': return !!G.flags.warned;
        default: return !!G.flags[id];
    }
}

export function nightGoals(G) {
    return nightOf(G).goals.map((g) => ({ ...g, done: !!G.goals[`${G.night}:${g.id}`] }));
}
const goalDone = (G, id) => !!G.goals[`${G.night}:${id}`];

/** The current line of a conversation and its visible choices. */
export function talkView(G) {
    if (!G.talk) return null;
    const node = TALKS[G.talk.tree][G.talk.node];
    const daleB = Math.round(bearingTo(G.map.dale, G.map.hp));
    const text = node.text.replace('{daleBearing}', String(daleB).padStart(3, '0'));
    const choices = node.choices.filter((c) => !c.need || G.clues[c.need] || G.flags[c.need]);
    return { who: node.who, text, choices: choices.map((c) => c.text), raw: choices };
}

/** How a tape token reads at this speed and direction, and whether it is readable for its clue. */
export function tapeText(tok, speed, dir) {
    if (!tok.ok) return { text: '~~~', readable: false };
    if (tok.k === 'burst') return speed === 0.5 && dir === 1 ? { text: tok.w, readable: true } : { text: '≋≋≋≋', readable: false };
    const back = [...tok.w].reverse().join('');
    if (tok.k === 'rev') return dir === -1 ? { text: tok.w, readable: true } : { text: back, readable: false };
    return { text: dir === -1 ? back : tok.w, readable: dir === 1 };
}

// ------------------------------------------------------------------ commands

export function act(G, cmd) {
    if (G.over) return;
    const d = G.dial, deck = G.deck;
    switch (cmd.t) {
        case 'tune': d.f = Math.round(Math.max(BAND.lo, Math.min(BAND.hi, cmd.f)) * 10) / 10; break;
        case 'nudge': d.f = Math.round(Math.max(BAND.lo, Math.min(BAND.hi, d.f + cmd.df)) * 10) / 10; break;
        case 'ant': d.ant = ((Math.round(cmd.b) % 360) + 360) % 360; break;
        case 'filter': if (FILTERS[cmd.w]) { d.filter = cmd.w; ev(G, { type: 'deck', what: 'filter' }); } break;
        case 'slot':
            if (cmd.s !== 'A' && cmd.s !== 'B') break;
            deck.rec = false; deck.play = false; deck.slot = cmd.s; deck.p = 0;
            ev(G, { type: 'deck', what: 'slot' });
            break;
        case 'rec':
            if (deck.rec) { deck.rec = false; ev(G, { type: 'rec', on: false }); break; }
            deck.play = false; G.tapes[deck.slot] = []; deck.p = 0; deck.rec = true;
            G.stats.recs++;
            ev(G, { type: 'rec', on: true });
            break;
        case 'play': {
            const tape = G.tapes[deck.slot];
            if (!tape.length) { ev(G, { type: 'refuse', msg: `Tape ${deck.slot} is blank.` }); break; }
            deck.rec = false;
            deck.speed = TAPE.speeds.includes(cmd.speed) ? cmd.speed : 1;
            deck.dir = cmd.dir === -1 ? -1 : 1;
            if (deck.dir === 1 && deck.p >= tape.length - 1e-9) deck.p = 0;
            if (deck.dir === -1 && deck.p <= 1e-9) deck.p = tape.length - 1e-6;
            deck.play = true; deck.lastI = null;
            ev(G, { type: 'deck', what: 'play' });
            break;
        }
        case 'stop':
            if (deck.rec) ev(G, { type: 'rec', on: false });
            deck.rec = false; deck.play = false;
            ev(G, { type: 'deck', what: 'stop' });
            break;
        case 'rewind': deck.play = false; deck.rec = false; deck.p = 0; ev(G, { type: 'deck', what: 'rewind' }); break;
        case 'bearing': {
            const s = station(G, G.lock.id);
            if (!s || G.lock.clarity < RULES.bearingClarity) { ev(G, { type: 'refuse', msg: 'Not clear enough to take a bearing.' }); break; }
            if (s.omni) { ev(G, { type: 'refuse', msg: 'The needle will not settle. It is coming from everywhere.' }); break; }
            G.bearings = G.bearings.filter((b) => !(b.by === 'you' && b.s === s.id));
            G.bearings.push({ by: 'you', s: s.id, name: s.name, b: d.ant, night: G.night });
            ev(G, { type: 'bearing', by: 'you', b: d.ant, name: s.name });
            break;
        }
        case 'pin': {
            const x = Math.max(-MAP.size, Math.min(MAP.size, cmd.x)), y = Math.max(-MAP.size, Math.min(MAP.size, cmd.y));
            G.pin = { x, y };
            const ok = Math.hypot(x - G.map.hp.x, y - G.map.hp.y) <= MAP.pinRadius;
            if (ok && G.night >= 2) G.flags.pinned = true;
            ev(G, { type: 'pin', ok: ok && G.night >= 2 });
            break;
        }
        case 'key': keyMike(G); break;
        case 'say': say(G, cmd.i | 0); break;
        case 'answer':
            if (!G.phone || G.talk) break;
            G.calls[G.phone.call] = true;
            G.talk = { tree: G.phone.call, node: 'start' };
            G.phone = null;
            ev(G, { type: 'talk', tree: G.talk.tree, phone: true });
            break;
        case 'compare': compare(G); break;
        case 'wait': {
            if (G.talk || deck.rec) { ev(G, { type: 'refuse', msg: deck.rec ? 'Not while the tape is recording.' : 'Not now.' }); break; }
            G.t += CLOCK.wait * CLOCK.secPerMin;
            G.total += CLOCK.wait * CLOCK.secPerMin;
            G.clock = G.t / CLOCK.secPerMin;
            G.heard = {};
            ev(G, { type: 'wait' });
            break;
        }
        case 'sleep':
            if (!G.nightDone || G.night >= NIGHTS.length || G.talk) break;
            startNight(G, G.night + 1);
            break;
    }
}

function keyMike(G) {
    if (G.talk) return;
    G.stats.keys++;
    const s = station(G, G.lock.id);
    const need = G.flags.boost ? RULES.keyClarity * 0.6 : RULES.keyClarity;
    let msg = null;
    if (!s) msg = 'Only static answers.';
    else if (s.id === 'june') msg = 'She can\'t hear you. Not yet.';
    else if (!s.talk) msg = `No one answers on ${s.name}.`;
    else if (G.lock.clarity < need) msg = 'Too much noise. They can\'t make you out.';
    if (msg) { ev(G, { type: 'key', ok: false, msg }); return; }
    G.talk = { tree: s.talk, node: 'start' };
    ev(G, { type: 'key', ok: true });
    ev(G, { type: 'talk', tree: s.talk });
}

function say(G, i) {
    const v = talkView(G);
    if (!v || !v.raw[i]) return;
    const c = v.raw[i];
    for (const f of c.set || []) G.flags[f] = true;
    ev(G, { type: 'line', who: 'you', text: c.text });
    if (c.end) {
        const tree = G.talk.tree;
        G.talk = null;
        if (tree === 'dale2' && G.flags.daleBear && !G.bearings.some((b) => b.by === 'dale')) {
            G.bearings.push({ by: 'dale', s: 'khpw', name: 'KHPW Hollow Pine', b: Math.round(bearingTo(G.map.dale, G.map.hp)), night: G.night });
            ev(G, { type: 'bearing', by: 'dale' });
        }
        ev(G, { type: 'talkEnd', tree });
        return;
    }
    G.talk.node = c.next;
    ev(G, { type: 'line', who: TALKS[G.talk.tree][c.next].who });
}

/** The words that differ between the two forecasts, by position. */
export function diffAB() {
    const a = parseScript(SCRIPTS.khpwA), b = parseScript(SCRIPTS.khpwB);
    const out = [];
    for (let i = 0; i < a.length; i++) if (a[i].w !== b[i].w) out.push(i);
    return out;
}

function compare(G) {
    const A = G.tapes.A, B = G.tapes.B;
    let msg = null;
    if (!A.length || !B.length) msg = `Tape ${!A.length ? 'A' : 'B'} is blank. Put one broadcast on each.`;
    else {
        const pair = (x, y) => coverage(x, 'khpwA') >= TAPE.clean && coverage(y, 'khpwB') >= TAPE.clean;
        if (pair(A, B) || pair(B, A)) {
            G.compare = { diff: diffAB() };
            const first = !G.clues.lookout;
            G.clues.lookout = true;
            ev(G, { type: 'compare', ok: true });
            if (first) ev(G, { type: 'clue', id: 'lookout', text: CLUES.lookout.text });
            return;
        }
        const ids = (t) => new Set(t.filter((x) => x.s).map((x) => x.s));
        const ia = ids(A), ib = ids(B);
        if ([...ia].some((x) => ib.has(x))) msg = 'Word for word the same broadcast. Nothing to compare.';
        else if ((ia.has('khpwA') || ib.has('khpwA')) && (ia.has('khpwB') || ib.has('khpwB'))) msg = 'Too much noise on the tapes to line them up. Record them cleaner.';
        else msg = 'These two tapes have nothing in common.';
    }
    ev(G, { type: 'compare', ok: false, msg });
}

// ------------------------------------------------------------------ time

export function step(G, dt) {
    if (G.over || G.talk) return;
    G.t += dt; G.total += dt;
    G.clock = G.t / CLOCK.secPerMin;
    if (G.clock >= CLOCK.minutes) { dawn(G); return; }

    // static crashes
    if (G.crash > 0) G.crash -= dt;
    else if (G.rng() < dt / RADIO.crashEvery) { G.crash = RADIO.crashLen; ev(G, { type: 'crash' }); }

    const r = receive(G);
    if (r.lock !== G.lock.id) ev(G, { type: 'lock', id: r.lock });
    G.lock = { id: r.lock, clarity: r.clarity, S: r.S, df: r.df, noise: r.noise };
    hear(G, r, dt);
    playDeck(G, dt);
    phone(G, dt);
    checkGoals(G);
}

function dawn(G) {
    G.stats.dawns++;
    ev(G, { type: 'dawn', night: G.night });
    startNight(G, G.night, true);
}

function pushTape(G, tok) {
    const tape = G.tapes[G.deck.slot];
    tape.push(tok);
    if (tape.length >= TAPE.max) { G.deck.rec = false; ev(G, { type: 'rec', on: false, full: true }); }
}

function hear(G, r, dt) {
    const s = r.lock ? station(G, r.lock) : null;
    if (!s) {
        G.xoRun = { id: null, n: 0 };
        G.staticT += dt;
        if (G.staticT >= 1.5 / RADIO.wordRate) {
            G.staticT = 0;
            const tok = { s: null, i: -1, ok: false, w: '·', k: 'w' };
            G.live.push(tok); if (G.live.length > LIVE_MAX) G.live.shift();
            if (G.deck.rec) pushTape(G, tok);
        }
        return;
    }
    const wa = wordAt(s, G);
    if (!wa || G.heard[s.id] === wa.n) return;
    G.heard[s.id] = wa.n;
    const t = s.script[wa.idx];
    const ok = legible(s, wa.idx, wa.loop, r.clarity);
    const tok = { s: s.id, i: wa.idx, ok, w: t.w, k: t.k };
    if (t.clue) tok.clue = t.clue;
    G.live.push(tok); if (G.live.length > LIVE_MAX) G.live.shift();
    if (G.deck.rec) pushTape(G, tok);
    ev(G, { type: 'word', s: s.id, voice: s.voice, text: ok ? liveText(t) : '~~~', ok, k: t.k, clarity: r.clarity });

    if (ok && r.clarity >= RULES.chartClarity && (s.chart || s.id === 'dale' || s.id === 'khpw')) G.flags.chart = true;
    if (s.xo) {
        if (G.xoRun.id !== s.id) G.xoRun = { id: s.id, n: 0 };
        G.xoRun.n = ok ? G.xoRun.n + 1 : 0;
        if (G.xoRun.n >= RULES.catchRun && !G.caught[s.xo]) {
            G.caught[s.xo] = G.night;
            const X = CROSSOVERS.find((c) => c.id === s.xo);
            ev(G, { type: 'catch', id: s.xo, who: X.who, title: X.title });
        }
    } else G.xoRun = { id: null, n: 0 };
}

function playDeck(G, dt) {
    const deck = G.deck;
    if (!deck.play) return;
    const tape = G.tapes[deck.slot];
    deck.p += dt * RADIO.wordRate * deck.speed * deck.dir;
    if (deck.p >= tape.length || deck.p < 0) {
        deck.p = Math.max(0, Math.min(tape.length, deck.p));
        deck.play = false;
        ev(G, { type: 'deck', what: 'end' });
        return;
    }
    const i = Math.floor(deck.p);
    if (i === deck.lastI) return;
    deck.lastI = i;
    const tok = tape[i];
    const { text, readable } = tapeText(tok, deck.speed, deck.dir);
    const s = tok.s ? station(G, tok.s) : null;
    ev(G, { type: 'tapeword', text, ok: tok.ok, k: tok.k, voice: s ? s.voice : (tok.s ? 'announcer' : null), speed: deck.speed, dir: deck.dir });
    if (tok.ok && tok.s === 'khpw') G.flags.playback = true;
    if (tok.clue && readable && !G.clues[tok.clue]) {
        const set = (G.decode[tok.clue] = G.decode[tok.clue] || []);
        if (!set.includes(tok.i)) set.push(tok.i);
        if (set.length >= Math.ceil(TAPE.decode * CLUE_LEN[tok.clue])) {
            G.clues[tok.clue] = true;
            ev(G, { type: 'clue', id: tok.clue, text: CLUES[tok.clue].text });
        }
    }
}

function phone(G, dt) {
    if (G.phone) {
        G.phone.t += dt;
        if (G.phone.t > RULES.ringFor) {
            G.phoneNext[G.phone.call] = G.clock + RULES.ringAgain;
            G.phone = null;
            ev(G, { type: 'ringStop' });
        }
        return;
    }
    for (const c of nightOf(G).calls || []) {
        if (G.calls[c.call] || G.clock < (G.phoneNext[c.call] || 0)) continue;
        const due = c.at != null ? G.clock >= c.at : goalDone(G, c.after);
        if (due) { G.phone = { call: c.call, t: 0 }; ev(G, { type: 'ring', call: c.call }); return; }
    }
}

function checkGoals(G) {
    const N = nightOf(G);
    let all = true;
    for (const g of N.goals) {
        const key = `${G.night}:${g.id}`;
        if (!G.goals[key] && goalMet(G, g.id)) {
            G.goals[key] = true;
            ev(G, { type: 'goal', id: g.id, text: g.text });
        }
        if (!G.goals[key]) all = false;
    }
    if (all && !G.nightDone) {
        G.nightDone = true;
        if (G.night === NIGHTS.length) {
            G.over = true; G.won = true;
            ev(G, { type: 'over', won: true });
        } else ev(G, { type: 'nightDone', n: G.night });
    }
}

// ------------------------------------------------------------------ save

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}

export { NIGHTS, CLUES, CHART };
