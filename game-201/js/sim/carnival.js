// The night: guests wander the midway, stop at staffed booths and spend. Pure.

import { NIGHT } from '../config.js';
import { rnd, range, int } from '../rng.js';
import { BOOTHS, BOOTH_IDS, EVENTS, ACTS, SECOND, GUESTS, plots } from './data.js';

export const width = (G) => NIGHT.slot * (plots(G).length + 1);
export const boothX = (id) => NIGHT.slot * (BOOTH_IDS.indexOf(id) + .5);
/** A guest star stands on the open ground left of the Main Stage. */
export const GUEST_X = NIGHT.slot * 3.02;
export const recruitX = (G) => NIGHT.slot * (plots(G).length + .5);
export const matched = (G, b) => G.assign[b] === BOOTHS[b].girl;
export const tonight = (G) => EVENTS[G.show] || {};
export const shut = (G, b) => !!tonight(G).shut?.includes(b);
/** Three times a night the lights find a booth, and its girl does her own little act. The better it goes, the more the booth pays for a while. */
export const SHOW = { secs: 5, first: 5, every: 11, acts: 3, last: 12, mult: [1, 1.6, 2.2, 3], word: ['Oops!', 'Good!', 'Great!', 'Perfect!'] };
const near = (d, a, b, c) => (d < a ? 3 : d < b ? 2 : d < c ? 1 : 0), tri = (x) => { const k = x % 2; return k < 1 ? k : 2 - k; };
/** Where things are, from 0 to 1, for the picture and for the judge. */
export const ACT = {
    beat: { at: (a) => a.t / a.v, judge: (a) => near(Math.abs(a.t - 3 * a.v), .1, .2, .34) },                                        // three beats, a.v seconds apart
    drift: { goal: .6, at: (a) => a.t / (3.4 / a.v) + .05 * Math.sin(a.t * 4), judge: (a) => near(Math.abs(ACT.drift.at(a) - .6), .04, .085, .15) },
    jump: { goal: .66, at: (a) => (a.t / (3.3 / a.v)) ** 1.6, judge: (a) => near(Math.abs(ACT.jump.at(a) - .66), .05, .1, .17) },
    wheel: { at: (a) => (a.t * a.v * .62 + .3) % 1, judge: (a) => { const k = ACT.wheel.at(a); return near(Math.min(k, 1 - k), .045, .09, .16); } },
    aim: { hold: true, at: (a) => tri((a.held || 0) * .75), judge: (a) => near(Math.abs(ACT.aim.at(a) - a.goal), .055, .12, .2) },
    fill: { hold: true, at: (a) => (a.held || 0) * .5 * a.v, judge: (a) => { const k = ACT.fill.at(a); return k > 1 ? 0 : near(1 - k, .12, .26, .42); } },
    rise: { at: (a) => a.t / (2.7 / a.v), judge: (a) => near(Math.abs(a.t - 2.7 / a.v), .1, .2, .34) },                                // three lanterns cross one line together
    copy: { ready: 2.1, at: (a) => a.t, judge: (a) => (a.got.length === 3 && a.got.every((i, n) => i === a.seq[n]) ? (a.t < 3.9 ? 3 : a.t < 4.5 ? 2 : 1) : 0) },      // he takes three steps; so do you
    cards: { ready: 2.5, at: (a) => a.t, judge: (a, i) => (i === starAt(a) ? (a.t < 4 ? 3 : 2) : 0) },
};
/** The star card is shown, then two pairs change places. */
export const starAt = (a) => a.swaps.reduce((p, [x, y]) => (p === x ? y : p === y ? x : p), a.star);

/** What one visit to a booth is worth before luck: { gold, synergy, star, stage } */
export function rate(G, b) {
    const d = BOOTHS[b], girl = G.assign[b];
    if (!girl || shut(G, b)) return { gold: 0, mul: 0, synergy: false, stage: false };
    const E = tonight(G), lv = G.booths[b], synergy = matched(G, b), si = BOOTH_IDS.indexOf('stage'), i = BOOTH_IDS.indexOf(b);
    const stage = !!G.assign.stage && Math.abs(i - si) === 1;
    const mul = (1 + .35 * (lv - 1)) * ((E.swap ? !synergy : synergy) ? 2 : SECOND[b] === girl ? 1.5 : 1) * (E.who !== undefined && G.who === girl ? E.who : 1) * (E.pay?.[b] || 1) * (E.pay?.all || 1) * (1 + .1 * (G.girls[girl].star - 1)) * (stage ? (G.master?.stage ? 1.4 : 1.2) : 1) * (1 + .03 * (G.stage - 1));
    return { gold: d.gold * mul, mul, synergy, stage, second: SECOND[b] === girl };
}
/** Guests per second. */
export function traffic(G) {
    const n = BOOTH_IDS.filter((b) => G.assign[b] && !shut(G, b)).length;
    return n ? (G.guest && G.job === 'greet' ? 1.34 : 1) * (tonight(G).crowd || 1) * ( .3 + .08 * n + (G.assign.stage ? .22 + .11 * (G.booths.stage - 1) + (matched(G, 'stage') ? .1 : 0) : 0)) : 0;
}
/** How many guests a night brings. The simtest holds this to what really happens. */
export const expected = (G) => { const t = traffic(G); return t ? Math.round(NIGHT.early + t * NIGHT.secs * .99) : 0; };

/** About how much gold a night's staffing will bring. The simtest holds it to what really happens. */
export function takings(G) {
    const open = BOOTH_IDS.filter((b) => G.assign[b] && !shut(G, b)); if (!open.length) return 0;
    const w = open.map((b) => (1 + .25 * G.booths[b]) * (matched(G, b) ? 1.4 : 1)), all = w.reduce((a, b) => a + b, 0), visits = expected(G) * (Math.min(2.75, open.length * .93) + (open.includes('puppet') ? .2 : 0));
    return Math.round(visits * open.reduce((a, b, i) => a + rate(G, b).gold * w[i], 0) / all * .885 * early(G));
}
/** The first nights pay less: nobody has heard of the place yet. Every string of lanterns after the Gala brings a little more. */
const early = (G) => (G.day < 5 ? .78 : 1) * (1 + .02 * (G.lights || 0));

export function openCarnival(G) {
    const WIDTH = width(G);
    G.phase = 'open'; const plan = takings(G);
    G.night = { plan, t: 0, spawn: .2, guests: [], tips: [], nid: 1, gold: 0, tickets: 0, star: 0, visits: 0, tipGold: 0, moodSum: 0, served: 0, by: {}, spin: 0, act: null, hot: {}, acts: BOOTH_IDS.filter((b) => G.assign[b] && !shut(G, b)), left: SHOW.acts + (G.guest && G.job === 'show' ? 1 : 0), next: SHOW.first, best: 0, granted: 0, cloth: 0, drift: 3, count: int(G, 0, 7) };
    for (let i = 0; i < NIGHT.early; i++) newGuest(G, (WIDTH * (i + .5)) / NIGHT.early + range(G, -90, 90));     // nobody opens to an empty street
    G.events.push({ type: 'open' });
}

function newGuest(G, at) {
    const N = G.night, WIDTH = width(G), left = rnd(G) < .5;
    N.guests.push({ id: N.nid++, kind: N.count++ * 5 % 8, x: at ?? (left ? -60 : WIDTH + 60), y: rnd(G), dir: left ? 1 : -1, spd: range(G, 120, 175), mood: (tonight(G).mood ?? 55) + (G.master?.candy ? 12 : 0), wish: null, left: int(G, 2, 4) + (G.assign.puppet && !shut(G, 'puppet') ? 1 : 0), at: null, go: null, t: 0, seen: [], emote: null, et: 0 });
}
function choose(G, g) {
    const WIDTH = width(G);
    const open = BOOTH_IDS.filter((b) => G.assign[b] && !shut(G, b) && !g.seen.includes(b));
    if (g.wish && (g.seen.includes(g.wish) || g.left <= 0)) g.wish = null;
    if (!g.wish && !g.wished && open.length > 1 && g.left > 0 && rnd(G) < (G.assign.lantern && !shut(G, 'lantern') ? .14 : .07)) { g.wish = open[Math.floor(rnd(G) * open.length)]; }
    if (!open.length || g.left <= 0) { g.go = null; g.dir = g.x < WIDTH / 2 ? -1 : 1; return; }
    let tot = 0;
    const w = open.map((b) => { const v = (1 + .25 * G.booths[b]) * (matched(G, b) ? 1.4 : 1) * (300 / (300 + Math.abs(boothX(b) - g.x))); tot += v; return v; });
    let r = rnd(G) * tot, i = 0;
    while (i < open.length - 1 && (r -= w[i]) > 0) i++;
    g.go = open[i]; g.stand = boothX(open[i]) + range(G, -85, 85);
}
function emote(g, e) { g.emote = e; g.et = 1.6; }
function tip(G, x, kind) {
    const N = G.night;
    if (N.tips.length > 9) return;
    N.tips.push({ id: N.nid++, x, h: 0, kind, t: 7, sway: rnd(G) * 6 });
    G.events.push({ type: 'tip-up', x, kind });
}

function pay(G, g, b) {
    const N = G.night, d = BOOTHS[b], r = rate(G, b), joy = .75 + g.mood / 200, E = tonight(G), wish = g.wished === b, hot = N.hot[b];
    let gold = early(G) * r.gold * joy * (wish ? (b === 'lantern' && G.master?.lantern ? 3 : 1.6) : 1) * (hot ? hot.x : 1), luck = null;
    if (b === 'wheel') { let roll = rnd(G) + (E.luck ? .12 : 0); if (roll < .38 && G.master?.wheel) roll = rnd(G); luck = roll < .38 ? 0 : roll < .74 ? 1 : roll < .94 ? 2.2 : 8; gold *= luck; N.spin = 1.4; }
    gold = Math.round(gold);
    let tickets = 0, star = 0;
    if (d.ticket && rnd(G) < d.ticket * (r.synergy ? 1 : .6) * (b === 'dart' && G.master?.dart ? 2 : 1)) tickets = (d.tickets && r.synergy ? d.tickets : 1) + (b === 'ring' && G.master?.ring ? 2 : 0);
    if (d.star && rnd(G) < d.star * (r.synergy ? 1.5 : .7) * (1 + .12 * (G.booths[b] - 1)) * (G.master?.tarot ? 2 : 1)) star = 1;
    if (E.kind && rnd(G) < .16) { if (rnd(G) < .6) tickets++; else { G.cloth++; N.cloth++; } }
    if (wish) g.wished = true;
    G.gold += gold; G.tickets += tickets; G.star += star;
    N.gold += gold; N.tickets += tickets; N.star += star; N.visits++;
    N.by[b] = (N.by[b] || 0) + gold; const o = G.girls[G.assign[b]]; o.earned = (o.earned || 0) + gold;
    g.mood = Math.min(100, g.mood + d.mood * (r.synergy ? 2 : 1) * (b === 'puppet' && G.master?.puppet ? 2 : 1) - (luck === 0 ? 10 : 0));
    emote(g, star ? 'star4' : luck === 0 ? 'note' : tickets ? 'ticket' : g.mood > 80 ? 'heart' : 'gold');
    G.events.push({ type: 'pay', booth: b, x: g.x, gold, tickets, star, luck });
    if (wish || rnd(G) < (E.tips || 1) * (.06 + .16 * g.mood / 100 + (d.tip || 0) * (r.synergy ? .7 : .35))) tip(G, g.x, 'tip');
}

export function stepCarnival(G, dt) {
    const N = G.night, WIDTH = width(G);
    N.t += dt;
    if (N.spin > 0) N.spin -= dt;
    if (N.t < NIGHT.secs) {
        N.spawn -= dt;
        if (N.spawn <= 0 && N.guests.length < NIGHT.max) { newGuest(G); N.spawn = 1 / Math.max(.05, traffic(G)) * range(G, .6, 1.4); }
        N.drift -= dt;
        if (N.drift <= 0) { N.drift = range(G, 5, 8); tip(G, range(G, 200, WIDTH - 200), 'confetti'); }
        for (const b in N.hot) { N.hot[b].t -= dt; if (N.hot[b].t <= 0) delete N.hot[b]; }
        if (N.act) { const a = N.act; a.t += dt; if (a.on) { a.held += dt; if (a.kind === 'fill' && ACT.fill.at(a) > 1.04) finishAct(G, true); } if (N.act && a.t >= SHOW.secs) finishAct(G, a.on ? true : null); }
        else if (N.acts.length && N.left > 0 && N.t >= N.next && N.t < NIGHT.secs - SHOW.secs) { N.left--; const star = G.guest && G.job === 'show' && !N.starred && N.left < 2; if (star) N.starred = true; const b = star ? 'all' : N.acts.splice(Math.floor(rnd(G) * N.acts.length), 1)[0], who = star ? G.guest : G.assign[b], kind = star ? GUESTS[who].kind : ACTS[who].kind; N.act = { b, girl: who, kind, t: 0, v: kind === 'beat' ? range(G, .62, .85) : range(G, .9, 1.25), held: 0, on: false, goal: range(G, .5, .85), seq: [int(G, 0, 2), int(G, 0, 2), int(G, 0, 2)], got: [], star: int(G, 0, 2), swaps: rnd(G) < .5 ? [[0, 1], [1, 2]] : [[0, 2], [0, 1]] }; N.next = N.t + (N.left > 2 || (G.guest && G.job === 'show') ? SHOW.every * .74 : SHOW.every); G.events.push({ type: 'act', booth: b, girl: who }); }
        for (const b of BOOTH_IDS) if (matched(G, b) && !shut(G, b)) { const g = G.assign[b]; G.morale[g] = Math.min(1, (G.morale[g] || 0) + dt / (NIGHT.secs * .8)); }
    }
    for (const g of N.guests) {
        if (g.et > 0) { g.et -= dt; if (g.et <= 0) g.emote = null; }
        if (g.at) {
            g.t -= dt;
            if (g.t <= 0) { pay(G, g, g.at); g.at = null; g.left--; choose(G, g); }
            continue;
        }
        if (!g.go && !g.seen.length && N.t < NIGHT.secs) choose(G, g);
        if (N.t >= NIGHT.secs + 1 && g.go) { g.go = null; g.dir = g.x < WIDTH / 2 ? -1 : 1; }
        const hurry = N.t > NIGHT.secs ? 2.4 : 1;
        if (g.go) {
            const d = g.stand - g.x;
            g.dir = Math.sign(d) || 1;
            if (Math.abs(d) < 6) { g.at = g.go; g.seen.push(g.go); g.go = null; g.t = range(G, 1.1, 1.9); emote(g, 'note'); } else g.x += g.dir * g.spd * dt;
        } else g.x += g.dir * g.spd * hurry * dt;
    }
    for (const g of N.guests) if (g.x < -80 || g.x > WIDTH + 80) { g.gone = true; N.moodSum += g.mood; N.served++; }
    N.guests = N.guests.filter((g) => !g.gone);
    for (const t of N.tips) { t.t -= dt; t.h += 26 * dt; }
    N.tips = N.tips.filter((t) => t.t > 0);
    if (N.t >= NIGHT.secs + 6 || (N.t > NIGHT.secs && !N.guests.length)) {
        for (const g of N.guests) { N.moodSum += g.mood; N.served++; }
        N.guests = []; N.tips = [];
        G.phase = 'night'; G.opened = true;
        const S = G.squad;
        for (const id in G.girls) {                                 // fighting by day and working by night, two days running, wears a girl out
            const o = G.girls[id], works = BOOTH_IDS.find((b) => G.assign[b] === id);
            o.run = works && S.includes(id) ? (o.run || 0) + 1 : 0; o.tired = o.run >= 2;
            if (works) o.nights = (o.nights || 0) + 1;
            if (works && BOOTHS[works].girl === id) G.events.push({ type: 'own-booth', girl: id });
        }
        N.joy = N.served ? N.moodSum / N.served : 0;
        if (G.guest && G.job === 'lift') { G.cloth += 8; N.cloth += 8; }
        if (tonight(G).goal) { N.passed = N.joy >= tonight(G).goal; if (N.passed) { G.tickets += 15; N.tickets += 15; } }
        G.events.push({ type: 'closed', gold: N.gold, tickets: N.tickets, star: N.star });
    }
}

/** A finger (or a key) goes down or comes up on a booth's act; `i` is the card it went down on. True if it did something. */
export function touchAct(G, up, i) {
    const a = G.night?.act; if (!a || G.phase !== 'open') return false;
    const K = ACT[a.kind];
    if (K.hold) { if (!up) { if (a.on) return false; a.on = true; return true; } return a.on ? finishAct(G, true) : false; }
    if (up || a.t < (K.ready || .25)) return false;
    if (a.kind === 'copy') { a.got.push(i ?? 1); const n = a.got.length; G.events.push({ type: 'step', n }); return n === 3 || a.got[n - 1] !== a.seq[n - 1] ? finishAct(G, true) : true; }
    return finishAct(G, true, i ?? 1);
}
/** The act is over: judged if it was played, missed if not. */
export function finishAct(G, tap, i) {
    const N = G.night, a = N?.act;
    if (!a || G.phase !== 'open') return false;
    const q = tap ? ACT[a.kind].judge(a, i) : 0, big = tonight(G).acts || 1;
    N.act = null; N.best = Math.max(N.best, q);
    if (q) { for (const b of a.b === 'all' ? BOOTH_IDS.filter((k) => G.assign[k]) : [a.b]) N.hot[b] = { t: SHOW.last, x: 1 + (SHOW.mult[q] - 1) * (a.b === 'all' ? .5 : q > 1 ? big : 1) }; for (const g of N.guests) if (a.b === 'all' || Math.abs(g.x - boothX(a.b)) < 700) { g.mood = Math.min(100, g.mood + 5 * q); emote(g, 'heart'); } }
    else if (big > 1) for (const g of N.guests) g.mood = Math.max(0, g.mood - 12);
    G.events.push({ type: 'acted', booth: a.b, girl: a.girl, q, x: a.b === 'all' ? GUEST_X : boothX(a.b), missed: !tap });
    return q + 1;
}
/** A guest with a wish: point her to the booth she wants. She pays 60% more there, and leaves a tip. */
export function grant(G, id) {
    const g = G.night?.guests.find((q) => q.id === id);
    if (!g || !g.wish || G.phase !== 'open' || !G.assign[g.wish]) return false;
    g.go = g.wished = g.wish; g.wish = null; g.at = null; g.left = Math.max(1, g.left); g.stand = boothX(g.go) + range(G, -60, 60); g.spd = Math.max(g.spd, 210); g.mood = Math.min(100, g.mood + 15); emote(g, 'heart'); G.night.granted++;
    G.events.push({ type: 'granted', x: g.x, booth: g.go });
    return true;
}

/** A tapped star pays a tip; a tapped confetti popper cheers everyone up. */
export function takeTip(G, id) {
    const N = G.night, t = N?.tips.find((q) => q.id === id);
    if (!t || G.phase !== 'open') return false;
    N.tips = N.tips.filter((q) => q !== t);
    let n = 0;
    if (t.kind === 'tip') { n = Math.round((6 + 1.6 * G.stage) * (G.master?.acro ? 2 : 1)); G.gold += n; N.gold += n; N.tipGold += n; }
    else { for (const g of N.guests) { g.mood = Math.min(100, g.mood + 12); if (Math.abs(g.x - t.x) < 400) emote(g, 'heart'); } if (rnd(G) < .4) { G.tickets++; N.tickets++; n = -1; } }
    G.events.push({ type: 'tip', kind: t.kind, x: t.x, h: t.h, n });
    return true;
}
