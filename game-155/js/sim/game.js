// The simulation. Pure: no DOM, no renderer, no Math.random, no clock. A turn-based layout: everything the
// player can do is a command given to act(G, cmd), which changes plain data and pushes G.events. The view reads G
// and answers the events; the bot and the tests call act() directly.
//
// Phases: brief -> queue -> debrief -> (brief of the next day) ... -> climb -> battle -> won.   (failed: retry the day)

import { QUESTIONS, CANDLE, UNREST, LINKS, BATTLE } from '../config.js';
import { makeRng } from '../rng.js';
import { BY_ID, TRUTH, WRIT, markOf } from './data/cast.js';
import { DAYS, ROMAN, MEMORIES, CLIMB } from './data/days.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------- derived facts about a soul

/** Every real reason to turn a soul back today: lies in the Writ and the day's edicts, judged on the truth. */
export function faultsOf(c, edicts) {
    const out = [];
    const t = TRUTH(c), w = WRIT(c);
    if (w.name !== t.name) out.push({ code: 'lie:name', text: `The Writ names them "${w.name}", but they are ${t.name}.` });
    if (w.role !== t.role) out.push({ code: 'lie:role', text: `The Writ says ${w.role}; in truth they are a ${t.role}.` });
    if (w.origin !== t.origin) out.push({ code: 'lie:origin', text: `The Writ claims ${w.origin}; the Mark says ${t.origin}.` });
    if (w.item.n !== t.item.n) out.push({ code: 'lie:item', text: `The Writ lists ${w.item.n.toLowerCase()}; the satchel holds ${t.item.n.toLowerCase()}.` });
    edicts.forEach((e, i) => {
        if (violates(e, t.origin, t.item.cat, t.role, c.group)) out.push({ code: `edict:${i}`, text: `Edict ${ROMAN[i]}: ${e.text}` });
    });
    return out;
}

function violates(e, origin, itemCat, role, group) {
    switch (e.t) {
        case 'item': return itemCat === e.v;
        case 'origin': return origin === e.v;
        case 'mark': return markOf(origin) === e.v;
        case 'kind': return group === e.v;
        case 'role': return role === e.v;
        default: return false;
    }
}

/** Which questions the chain has already answered for free. */
export function freeQuestions(links) {
    const f = new Set();
    if (links >= 2) f.add('mark');
    if (links >= 3) { f.add('name'); f.add('purpose'); }
    if (links >= 4) f.add('satchel');
    return f;
}

/** What the desk can conclude, given the questions answered so far (a Set of question names). */
export function knownFaults(c, edicts, asked) {
    const out = [];
    const t = TRUTH(c), w = WRIT(c);
    const origin = asked.has('mark') ? t.origin : w.origin;
    const item = asked.has('satchel') ? t.item : w.item;
    const role = asked.has('purpose') ? t.role : w.role;
    if (asked.has('name') && w.name !== t.name) out.push('lie:name');
    if (asked.has('purpose') && w.role !== t.role) out.push('lie:role');
    if (asked.has('mark') && w.origin !== t.origin) out.push('lie:origin');
    if (asked.has('satchel') && w.item.n !== t.item.n) out.push('lie:item');
    edicts.forEach((e, i) => { if (violates(e, origin, item.cat, role, c.group)) out.push(`edict:${i}`); });
    return out;
}

const EDICT_Q = { item: 'satchel', origin: 'mark', mark: 'mark', role: 'purpose' };

/** The questions a careful clerk asks of this soul, in order, stopping as soon as a fault is proved. */
export function plan(c, edicts, links = 0) {
    const asked = new Set(freeQuestions(links));
    if (knownFaults(c, edicts, asked).length) return [];
    const wanted = [];
    for (const e of edicts) { const q = EDICT_Q[e.t]; if (q && !wanted.includes(q)) wanted.push(q); }
    if (c.tell && !wanted.includes(c.tell.hint)) wanted.push(c.tell.hint);
    const list = [];
    for (const q of wanted) {
        if (asked.has(q)) continue;
        list.push(q);
        asked.add(q);
        if (knownFaults(c, edicts, asked).length) break;
    }
    return list;
}

export function daySpec(G) { return DAYS[Math.min(G.day, DAYS.length - 1)]; }
export function curChar(G) { return G.cur ? BY_ID[G.cur.id] : null; }
export const edictsOf = (G) => daySpec(G).edicts;
export const nextLink = (G) => LINKS[G.links] || null;

/** Wicks a shift is given: what a careful clerk needs, plus a decision for each soul, plus slack. */
export function dayCandle(G, dayIndex = G.day) {
    const d = DAYS[dayIndex];
    let n = 0, w = 0;
    for (const id of d.cast) { n++; w += plan(BY_ID[id], d.edicts, G.links).length; }
    const coin = (G.coinUnlocked || d.unlock === 'coin') ? Math.ceil(n * CANDLE.coinShare) + CANDLE.coinBase : 0;
    return w + n + CANDLE.slack + coin + (G.links >= 1 ? 2 : 0);
}

// ---------------------------------------------------------------- new game, save format

export function newGame(seed = 1) {
    const G = {
        v: 1, seed, rng: makeRng(seed),
        phase: 'brief', day: 0,
        candle: 0, candleMax: 0, queue: [], qi: 0, cur: null,
        coinUnlocked: false, obols: 0, links: 0, snapped: 0,
        unrest: 0, mistakes: 0,
        admitted: [], refused: [], army: [],        // army: { id, bad }
        dayLog: [], quotaDone: [],
        page: 0, battle: null, ending: null, lost: 0, battleLosses: 0,
        snap: null,
        events: [],
    };
    G.snap = snapshot(G);
    return G;
}

function snapshot(G) {
    const { rng, events, snap, ...rest } = G;
    return JSON.stringify({ ...rest, rngState: rng.state() });
}
function restore(G, str) {
    const d = JSON.parse(str);
    const { rngState, ...rest } = d;
    for (const k of Object.keys(G)) if (k !== 'rng' && k !== 'events' && k !== 'snap') delete G[k];
    Object.assign(G, rest);
    G.rng.setState(rngState);
}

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

// ---------------------------------------------------------------- the commands

const ev = (G, type, extra = {}) => G.events.push({ type, ...extra });
const ok = () => ({ ok: true });
const no = (err) => ({ ok: false, err });

function shuffle(G, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(G.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

function remaining(G) { return G.queue.length - G.qi; }

/** Can the desk ask q of the soul now? Every soul still waiting keeps one wick for the decision. */
export function canAsk(G, q) {
    if (G.phase !== 'queue' || !G.cur || G.cur.decided) return false;
    if (q === 'coin') {
        if (!G.coinUnlocked || G.cur.coinAsked) return false;
    } else if (!QUESTIONS.includes(q) || G.cur.known[q]) return false;
    return G.candle - 1 >= remaining(G);
}

function applyFree(G) {
    if (!G.cur) return;
    for (const q of freeQuestions(G.links)) G.cur.known[q] = true;
}

function arrive(G) {
    const id = G.queue[G.qi];
    G.cur = { id, known: {}, coinAsked: false, coinPaid: false, decided: false };
    applyFree(G);
    ev(G, 'arrive', { id });
}

function beginDay(G) {
    const d = DAYS[G.day];
    G.queue = shuffle(G, d.cast);
    G.qi = 0;
    G.dayLog = [];
    G.candleMax = G.candle = dayCandle(G);
    G.quotaDone = d.quotas.map(() => 0);
    G.phase = 'queue';
    ev(G, 'daybegin', { day: G.day });
    arrive(G);
}

export function act(G, cmd) {
    switch (cmd.t) {
        case 'begin': {
            if (G.phase !== 'brief') return no('not at a brief');
            const d = DAYS[G.day];
            if (d.unlock === 'coin' && !G.coinUnlocked) { G.coinUnlocked = true; G.obols += d.gift || 0; ev(G, 'coin', { gift: true }); }
            G.snap = snapshot(G);
            beginDay(G);
            return ok();
        }
        case 'ask': {
            const q = cmd.q;
            if (!canAsk(G, q)) return no('cannot ask');
            G.candle -= 1;
            const c = curChar(G);
            if (q === 'coin') {
                G.cur.coinAsked = true;
                if (c.coin) { G.obols += 1; G.cur.coinPaid = true; ev(G, 'coin', { id: c.id }); }
                else ev(G, 'nocoin', { id: c.id });
            } else {
                G.cur.known[q] = true;
                ev(G, 'asked', { id: c.id, q });
            }
            return ok();
        }
        case 'admit': case 'refuse': return decide(G, cmd.t);
        case 'strain': {
            if (!['brief', 'queue', 'debrief'].includes(G.phase)) return no('not now');
            const L = nextLink(G);
            if (!L || G.obols < L.cost) return no('not enough obols');
            G.obols -= L.cost;
            breakLink(G);
            return ok();
        }
        case 'continue': {
            if (G.phase !== 'debrief') return no('not at a debrief');
            G.unrest = Math.max(0, G.unrest - UNREST.rest);
            if (G.day + 1 >= DAYS.length) {
                while (G.links < LINKS.length) { G.snapped++; breakLink(G, true); }
                G.phase = 'climb'; G.page = 0;
                ev(G, 'climb');
            } else {
                G.day++;
                G.phase = 'brief';
                G.cur = null;
                G.snap = snapshot(G);
            }
            return ok();
        }
        case 'retry': {
            if (G.phase !== 'failed') return no('not failed');
            const lost = (G.lost || 0) + 1;
            restore(G, G.snap);
            G.lost = lost;
            G.phase = 'brief';
            ev(G, 'retry');
            return ok();
        }
        case 'next': {
            if (G.phase !== 'climb') return no('not climbing');
            G.page++;
            if (G.page >= CLIMB.length) startBattle(G);
            return ok();
        }
        case 'battle': return battleCmd(G, cmd.cmd);
        case 'again': {
            if (G.phase !== 'lost') return no('not lost');
            startBattle(G);
            return ok();
        }
        default: return no('unknown command');
    }
}

function breakLink(G, auto = false) {
    const L = LINKS[G.links];
    G.links++;
    if (L.power === 'wick') { G.candle += 2; G.candleMax += 2; }
    applyFree(G);
    ev(G, 'link', { n: G.links, power: L.power, memory: MEMORIES[G.links - 1], auto });
    if (G.links >= LINKS.length) ev(G, 'free');
}

function decide(G, act) {
    if (G.phase !== 'queue' || !G.cur || G.cur.decided) return no('nothing to decide');
    const c = curChar(G);
    const d = DAYS[G.day];
    const faults = faultsOf(c, d.edicts);
    const bad = faults.length > 0;
    const correct = (act === 'admit') === !bad;
    G.candle = Math.max(0, G.candle - 1);
    G.cur.decided = true;
    const entry = { id: c.id, act, ok: correct, faults: faults.map((f) => f.text), checked: Object.keys(G.cur.known).length };
    G.dayLog.push(entry);
    if (act === 'admit') {
        G.admitted.push(c.id);
        G.army.push({ id: c.id, bad: lieOf(c) });
        d.quotas.forEach((qq, i) => {
            if (qq.t === 'role' && !bad && c.role === qq.role) G.quotaDone[i] = (G.quotaDone[i] || 0) + 1;
            if (qq.t === 'count' && !bad) G.quotaDone[i] = (G.quotaDone[i] || 0) + 1;
        });
    } else G.refused.push(c.id);
    if (!correct) {
        const pen = act === 'admit' ? UNREST.badAdmit : UNREST.badRefuse;
        G.unrest += pen;
        G.mistakes++;
        ev(G, 'trouble', { id: c.id, act, pen, faults: entry.faults });
    }
    ev(G, 'decision', { id: c.id, act, ok: correct });
    if (G.unrest >= UNREST.max) return fail(G);
    G.qi++;
    if (G.qi < G.queue.length) { arrive(G); return ok(); }
    G.cur = null;
    return endDay(G);
}

/** A soul the Writ lied about fights for the Sleeper, if let through. */
function lieOf(c) { return !!c.lie; }

function endDay(G) {
    const d = DAYS[G.day];
    const res = d.quotas.map((q, i) => {
        const need = q.n;
        const done = G.quotaDone[i] || 0;
        return { text: q.text, need, done, ok: done >= need };
    });
    for (const r of res) if (!r.ok) { G.unrest += UNREST.quotaFail; ev(G, 'quota', { ok: false, text: r.text }); } else ev(G, 'quota', { ok: true, text: r.text });
    G.report = { day: G.day, quotas: res, log: G.dayLog, unrest: G.unrest };
    if (G.unrest >= UNREST.max) return fail(G);
    G.phase = 'debrief';
    ev(G, 'dayend', { day: G.day });
    return ok();
}

function fail(G) {
    G.phase = 'failed';
    G.cur = null;
    ev(G, 'fail');
    return ok();
}

// ---------------------------------------------------------------- the Rally

export function armyStats(G) {
    const s = { good: 0, bad: 0, vanguard: 0, healer: 0, caster: 0, rogue: 0 };
    for (const a of G.army) {
        if (a.bad) { s.bad++; continue; }
        s.good++;
        s[BY_ID[a.id].bucket]++;
    }
    return s;
}

function startBattle(G) {
    const s = armyStats(G);
    const max = BATTLE.armyBase + BATTLE.armyPerSoul * s.good + BATTLE.linkHp * (G.links - G.snapped)
        + BATTLE.secondWind * Math.min(BATTLE.windCap, G.battleLosses);      // each defeat leaves the survivors a little hardier
    G.battle = { stats: s, hp: max, hpMax: max, hypnos: BATTLE.hypnosHp, hypnosMax: BATTLE.hypnosHp, fog: 0, round: 0, obols: G.obols, last: null };
    G.phase = 'battle';
    ev(G, 'battle');
}

export function battleCmd(G, cmd) {
    if (G.phase !== 'battle') return no('no battle');
    const B = G.battle, s = B.stats;
    let dmg = 0, heal = 0;
    if (cmd === 'charge') {
        dmg = (BATTLE.charge + BATTLE.chargeVan * s.vanguard + BATTLE.chargeRogue * s.rogue) * (B.fog > 0 ? 0.6 : 1);
    } else if (cmd === 'mend') {
        heal = BATTLE.mend + BATTLE.mendHealer * s.healer;
        B.hp = Math.min(B.hpMax, B.hp + heal);
    } else if (cmd === 'rouse') {
        dmg = BATTLE.rouseBase + BATTLE.rouseCaster * s.caster;
        B.fog = 0;
    } else if (cmd === 'obol') {
        if (B.obols < BATTLE.obolCost) return no('not enough obols');
        B.obols -= BATTLE.obolCost;
        dmg = BATTLE.obolStrike;
    } else return no('unknown battle command');
    dmg = Math.round(dmg);
    B.hypnos = Math.max(0, B.hypnos - dmg);
    B.round++;
    B.last = { cmd, dmg, heal, taken: 0 };
    ev(G, 'round', { cmd, dmg, heal });
    if (B.hypnos <= 0) return win(G);
    const taken = BATTLE.wave + BATTLE.wavePerTraitor * s.bad;
    B.hp = Math.max(0, B.hp - taken);
    B.last.taken = taken;
    B.fog = Math.min(BATTLE.fogMax, B.fog + 1);
    ev(G, 'wave', { taken });
    if (B.hp <= 0 || B.round >= BATTLE.rounds) {
        G.phase = 'lost';
        G.battleLosses++;
        ev(G, 'lose');
    }
    return ok();
}

function win(G) {
    const s = G.battle.stats;
    G.phase = 'won';
    G.ending = s.bad <= 1 && G.battle.hp >= G.battle.hpMax * 0.35 ? 'restored' : 'hardwon';
    ev(G, 'win', { ending: G.ending });
    return ok();
}
