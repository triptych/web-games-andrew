// An auto-player for the tests, the balance table and attract mode. Pure.
//
// It plays from what a player can see: Walt's chart (frequencies, tolerances and hours), the S-meter and clarity,
// the scope's beat (how far off the carrier the dial is, and which way), which station it is hearing (a player
// recognises the voice), the case file, the tapes, the map's two houses and the logged bearings. It never reads a
// station's frequency, drift or bearing, nor where Hollow Pine is. It walks the case file in order, like a player
// following the hints, and remembers where it found things.

import { makeRng } from '../rng.js';
import { CLOCK, RULES } from '../config.js';
import { chartFor, nightGoals, talkView, cleanOn } from './game.js';

const SKIP = 10;   // CLOCK.wait

export function makeBot({ skill = 1, seed = 1 } = {}) {
    return {
        skill, rng: makeRng((seed * 7919) ^ 0x5eed), cool: 0, seek: null, found: {}, task: null,
        played: {}, wantRerec: {},
    };
}

const entry = (G, f, label) => chartFor(G).filter((c) => c.f === f && (!label || c.label.includes(label))).pop();
const inWin = (e, clock) => !e.win || e.win.some((w) => clock >= w[0] && clock < w[1] - 1.5);
const nextWin = (e, clock) => (!e.win ? clock : Math.min(...e.win.filter((w) => w[1] - 1.5 > clock).map((w) => w[0]), Infinity));

// What each goal needs: the chart entry to listen on, the station it should turn out to be, and what to do.
function plan(G) {
    const n = G.night;
    const HP = entry(G, 6235, 'HP');
    const P = {
        1: { chart: { e: entry(G, 6000), want: 'wkts', do: 'listen' }, dale1: { e: entry(G, 7185), want: 'dale', do: 'key' },
            recKhpw: { e: HP, want: 'khpw', do: 'rec', slot: 'A' }, playback: { do: 'play', slot: 'A', speed: 1, dir: 1, need: 'recKhpw' } },
        2: { bearKhpw: { e: HP, want: 'khpw', do: 'bearing' }, daleBear: { e: entry(G, 7185), want: 'dale', do: 'key' }, pin: { do: 'pin', after: ['bearKhpw', 'daleBear'] } },
        3: { recJune: { e: entry(G, 6235, 'girl'), want: 'june', do: 'rec', slot: 'A' },
            'clue:notsnow': { do: 'play', slot: 'A', speed: 1, dir: -1, need: 'recJune', rerec: 'recJune' },
            'clue:f6440': { do: 'play', slot: 'A', speed: 0.5, dir: 1, need: 'recJune', rerec: 'recJune' } },
        4: { recA: { e: HP, want: 'khpwA', do: 'rec', slot: 'A' }, recB: { e: entry(G, 6440), want: 'khpwB', do: 'rec', slot: 'B' },
            'clue:lookout': { do: 'compare', after: ['recA', 'recB'] } },
        5: { dale5: { e: entry(G, 7185), want: 'dale', do: 'key' }, recFuture: { e: entry(G, 6000, 'voice'), want: 'future', do: 'rec', slot: 'A' },
            'clue:future': { do: 'play', slot: 'A', speed: 1, dir: -1, need: 'recFuture', rerec: 'recFuture' },
            warn: { e: entry(G, 6235, 'JUNE'), want: 'june5', do: 'key' } },
    };
    return P[n];
}

/** The commands for this moment (usually none or one). dt is the step the caller is about to run. */
export function botCmds(G, bot, dt) {
    if (G.over) return [];
    bot.cool -= dt;
    if (bot.cool > 0) return [];
    bot.cool = 0.05 + (1 - bot.skill) * 0.35;

    if (G.talk) return [{ t: 'say', i: chooseLine(G) }];
    if (G.phone) return [{ t: 'answer' }];
    if (G.nightDone) return [{ t: 'sleep' }];

    const P = plan(G);
    const goals = nightGoals(G).filter((g) => !g.done);
    // dale5 is optional help on night 5: do it while the net is up
    const todo = goals.map((g) => g.id);
    if (G.night === 5 && !G.flags.dale5) todo.unshift('dale5');

    // a pin that missed means a sloppy bearing: take it again
    if (G.night === 2 && G.pin && !G.flags.pinned && bot.pinTried === myBearing(G) && inWin(P.bearKhpw.e, G.clock)) {
        return run(G, bot, 'bearKhpw', P.bearKhpw);
    }
    let earliest = Infinity;
    for (const id of todo) {
        const p = P[id];
        if (!p) continue;
        if (p.after && p.after.some((a) => !goalOk(G, a))) continue;
        // the clean tape was recorded over (a retake cut short): record it again
        if (p.need && !cleanOn(G, recStation(P, p.need)) && goalOk(G, p.need)) bot.wantRerec[p.need] = true;
        if (p.need && !cleanOn(G, recStation(P, p.need)) && !bot.wantRerec[p.need]) continue;
        if (p.need && bot.wantRerec[p.need]) {
            // a decode failed: the clue words were lost to noise. Record it again.
            const r = P[p.need];
            if (inWin(r.e, G.clock)) return run(G, bot, p.need, r);
            earliest = Math.min(earliest, nextWin(r.e, G.clock));
            continue;
        }
        if (p.e && !inWin(p.e, G.clock)) { earliest = Math.min(earliest, nextWin(p.e, G.clock)); continue; }
        if (id === 'dale5' && G.clock > 200) continue;
        return run(G, bot, id, p);
    }
    // nothing to do right now: let time pass (skip ahead if the next window is far)
    if (G.deck.rec) return [{ t: 'stop' }];
    bot.seek = null;
    if (earliest - G.clock > SKIP + 1) return [{ t: 'wait' }];
    return [];
}

const recStation = (P, goalId) => P[goalId].want;
const myBearing = (G) => G.bearings.find((b) => b.by === 'you' && b.s === 'khpw')?.b;
const goalOk = (G, id) => nightGoals(G).some((g) => g.id === id && g.done);

function chooseLine(G) {
    const v = talkView(G);
    const i = v.choices.findIndex((c) => /Lookout/.test(c));
    if (i >= 0) return i;
    const j = v.choices.findIndex((c) => /nephew/.test(c));
    return j >= 0 ? j : 0;
}

function run(G, bot, id, p) {
    if (bot.task !== id) { bot.task = id; bot.seek = null; }
    switch (p.do) {
        case 'listen': return listen(G, bot, p, 0.7);
        case 'key': {
            const c = listen(G, bot, p, 0.75);
            if (c.length) return c;
            return [{ t: 'key' }];
        }
        case 'bearing': {
            const c = listen(G, bot, p, 0.8, true);
            if (c.length) return c;
            if (G.lock.id !== p.want) return [];
            const err = (1 - bot.skill) * 12 * (bot.rng() * 2 - 1);
            return [{ t: 'ant', b: G.dial.ant + err }, { t: 'bearing' }];
        }
        case 'rec': {
            if (G.deck.slot !== p.slot) return [{ t: 'slot', s: p.slot }];
            const c = listen(G, bot, p, 0.78, false, G.deck.rec);
            if (G.deck.rec) {
                if (cleanOn(G, p.want) && bot.wantRerec[id] === undefined) return [{ t: 'stop' }];
                if (bot.wantRerec[id] && fullCover(G, p)) { bot.wantRerec[id] = false; return [{ t: 'stop' }]; }
                return c;   // keep tracking the drift
            }
            if (c.length) return c;
            if (G.lock.id !== p.want) return [];
            return [{ t: 'rec' }];
        }
        case 'play': {
            if (G.deck.slot !== p.slot) return [{ t: 'slot', s: p.slot }];
            if (G.deck.play) return [];
            const key = `${G.night}:${id}`;
            bot.played[key] = (bot.played[key] || 0) + 1;
            if (bot.played[key] > 1 && p.rerec) { bot.wantRerec[p.rerec] = true; bot.played[key] = 0; return [{ t: 'stop' }]; }
            return [{ t: 'rewind' }, { t: 'play', speed: p.speed, dir: p.dir }];
        }
        case 'pin': {
            const you = G.bearings.find((b) => b.by === 'you' && b.s === 'khpw'), dale = G.bearings.find((b) => b.by === 'dale');
            if (!you || !dale || bot.pinTried === you.b) return [];
            bot.pinTried = you.b;
            const x = intersect(G.map.home, you.b, G.map.dale, dale.b);
            return x ? [{ t: 'pin', x: x.x, y: x.y }] : [];
        }
        case 'compare': return [{ t: 'compare' }];
    }
    return [];
}

/** Every word of the script, clue words included, legible on the tape (a re-recording aims for this). */
function fullCover(G, p) {
    const tape = G.tapes[G.deck.slot];
    const ok = new Set(tape.filter((t) => t.s === p.want && t.ok).map((t) => t.i));
    const len = new Set(tape.filter((t) => t.s === p.want).map((t) => t.i)).size;
    return ok.size >= len && len > 10 && cleanOn(G, p.want) && tape.some((t) => t.s === p.want && t.clue && t.ok);
}

/** Lines through a and b at bearings ba and bb (degrees, north = +y, clockwise). */
export function intersect(a, ba, b, bb) {
    const r = Math.PI / 180;
    const da = { x: Math.sin(ba * r), y: Math.cos(ba * r) }, db = { x: Math.sin(bb * r), y: Math.cos(bb * r) };
    const den = da.x * db.y - da.y * db.x;
    if (Math.abs(den) < 1e-6) return null;
    const t = ((b.x - a.x) * db.y - (b.y - a.y) * db.x) / den;
    return { x: a.x + da.x * t, y: a.y + da.y * t };
}

/**
 * Get the wanted station locked and clear. Returns commands while still working, [] when it is good enough.
 * Phases: sweep the chart's range at four loop angles → peak the loop → try the filters → track the drift.
 */
function listen(G, bot, p, target, peakAnt = false, recording = false) {
    const want = p.want, e = p.e;
    const skill = bot.skill;
    const crash = G.crash > 0;
    const hit = G.lock.id === want;
    let S = bot.seek;
    if (!S || S.want !== want) {
        const mem = bot.found[want];
        S = bot.seek = mem
            ? { want, phase: 'track', f: mem.f, best: 0, i: 0 }
            : { want, phase: 'sweepF', list: sweepList(e), i: 0, angles: firstAngles(bot, want, e), ai: 0, best: 0, bestF: e.f, bestA: 0 };
        if (mem) return [{ t: 'tune', f: mem.f }, { t: 'ant', b: mem.ant }, { t: 'filter', w: mem.filter }];
        return [{ t: 'filter', w: 'mid' }, { t: 'ant', b: S.angles[0] }, { t: 'tune', f: S.list[0] }];
    }
    const HOLD = [{ t: 'nudge', df: 0 }];   // busy, nothing to change this moment
    if (crash && S.phase !== 'track') return HOLD;
    const clar = hit ? G.lock.clarity : 0;

    if (S.phase === 'sweepF') {
        if (hit && G.lock.S > S.best) { S.best = G.lock.S; S.bestF = G.dial.f; S.bestA = G.dial.ant; }
        S.i++;
        if (S.i < S.list.length) return [{ t: 'tune', f: S.list[S.i] }];
        if (S.best > 0) {
            // pick the filter first, so a neighbour bleeding in doesn't pull the beam off the station
            S.phase = 'filter'; S.fi = 0; S.best = 0; S.bestW = 'mid'; S.settle = 0;
            return [{ t: 'tune', f: S.bestF }, { t: 'ant', b: S.bestA }, { t: 'filter', w: 'wide' }];
        }
        S.ai++;
        if (S.ai >= S.angles.length) { bot.seek = null; return [{ t: 'ant', b: 0 }]; }   // not heard: start over
        S.i = 0;
        return [{ t: 'ant', b: S.angles[S.ai] }, { t: 'tune', f: S.list[0] }];
    }
    if (S.phase === 'sweepA') {
        // follow the drift while swinging the loop, so the reading is the loop's and not the dial's
        if (clar > S.best) { S.best = clar; S.bestA = G.dial.ant; }
        S.i++;
        const retune = hit ? [{ t: 'tune', f: G.dial.f - G.lock.df }] : [];
        if (S.i < S.alist.length) return [...retune, { t: 'ant', b: S.alist[S.i] }];
        S.phase = 'refine'; S.i = 0; S.best = 0; S.base = S.bestA;
        return [...retune, { t: 'ant', b: S.bestA - 4 }];
    }
    if (S.phase === 'refine') {
        if (clar > S.best) { S.best = clar; S.bestA = G.dial.ant; }
        S.i++;
        const retune = hit ? [{ t: 'tune', f: G.dial.f - G.lock.df }] : [];
        if (S.i <= 8) return [...retune, { t: 'ant', b: S.base - 4 + S.i }];
        S.phase = 'track';
        bot.found[want] = { f: G.dial.f, ant: S.bestA, filter: G.dial.filter };
        if (HP_FAMILY.includes(want)) bot.hpAnt = S.bestA % 180;
        return [...retune, { t: 'ant', b: S.bestA }];
    }
    if (S.phase === 'filter') {
        const order = ['wide', 'mid', 'narrow'];
        S.settle = (S.settle || 0) + 1;
        const retune = hit ? [{ t: 'tune', f: G.dial.f - G.lock.df }] : [];
        if (S.settle < 3) return retune;
        S.settle = 0;
        if (clar > S.best) { S.best = clar; S.bestW = order[S.fi]; }
        S.fi++;
        if (S.fi < 3) return [...retune, { t: 'filter', w: order[S.fi] }];
        S.phase = 'sweepA'; S.i = 0; S.best = 0;
        S.alist = []; for (let a = 0; a < 180; a += 5 + Math.round((1 - skill) * 10)) S.alist.push(a);
        return [...retune, { t: 'filter', w: S.bestW }, { t: 'ant', b: S.alist[0] }];
    }
    // track: keep the dial on the carrier by the scope's beat, with a hand that is as steady as the skill
    if (!hit) {
        S.lost = (S.lost || 0) + 1;
        if (S.lost > 40) { delete bot.found[want]; bot.seek = null; }
        return HOLD;
    }
    S.lost = 0;
    if (bot.found[want]) bot.found[want].f = G.dial.f;
    const k = 0.5 + 0.5 * skill, jit = (1 - skill) * 0.5 * (bot.rng() * 2 - 1);
    const fix = Math.abs(G.lock.df) > 0.05 ? [{ t: 'tune', f: G.dial.f - G.lock.df * k + jit }] : [];
    S.good = clar >= target && !crash ? (S.good || 0) + 1 : 0;
    if (recording) return fix;
    if (S.good >= 3 || (peakAnt && S.good >= 3)) return [];
    return fix.length ? fix : [{ t: 'tune', f: G.dial.f }];
}

// Everything from Hollow Pine comes from the same place: once the loop has found it, start there. Before that, the
// chart's own hint ("swing the loop NW-ish") says where to start.
const HP_FAMILY = ['khpw', 'june', 'khpwA', 'khpwB', 'khpw5', 'june5'];
function firstAngles(bot, want, e) {
    const first = HP_FAMILY.includes(want) ? (bot.hpAnt ?? (/NW/.test(e.label) ? 135 : null)) : null;
    return first == null ? [0, 45, 90, 135] : [0, 45, 90, 135].map((d) => (first + d) % 180);
}

function sweepList(e) {
    if (!e.tol) return [e.f];
    const out = [];
    for (let f = e.f - e.tol; f <= e.f + e.tol + 1e-9; f += 0.4) out.push(Math.round(f * 10) / 10);
    return out;
}

export { CLOCK, RULES };
