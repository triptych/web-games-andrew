// The night: guests wander the midway, stop at staffed booths and spend. Pure.

import { NIGHT } from '../config.js';
import { rnd, range, int } from '../rng.js';
import { BOOTHS, BOOTH_IDS } from './data.js';

export const WIDTH = NIGHT.slot * (BOOTH_IDS.length + 1);
export const boothX = (id) => NIGHT.slot * (BOOTH_IDS.indexOf(id) + .5);
export const RECRUIT_X = NIGHT.slot * (BOOTH_IDS.length + .5);
export const matched = (G, b) => G.assign[b] === BOOTHS[b].girl;

/** What one visit to a booth is worth before luck: { gold, synergy, star, stage } */
export function rate(G, b) {
    const d = BOOTHS[b], girl = G.assign[b];
    if (!girl) return { gold: 0, mul: 0, synergy: false, stage: false };
    const lv = G.booths[b], synergy = matched(G, b), si = BOOTH_IDS.indexOf('stage'), i = BOOTH_IDS.indexOf(b);
    const stage = !!G.assign.stage && Math.abs(i - si) === 1;
    const mul = (1 + .35 * (lv - 1)) * (synergy ? 2 : 1) * (1 + .1 * (G.girls[girl].star - 1)) * (stage ? 1.2 : 1) * (1 + .03 * (G.stage - 1));
    return { gold: d.gold * mul, mul, synergy, stage };
}
/** Guests per second. */
export function traffic(G) {
    const n = BOOTH_IDS.filter((b) => G.assign[b]).length;
    return n ? .3 + .08 * n + (G.assign.stage ? .22 + .11 * (G.booths.stage - 1) + (matched(G, 'stage') ? .1 : 0) : 0) : 0;
}
/** How many guests a night brings. The simtest holds this to what really happens. */
export const expected = (G) => { const t = traffic(G); return t ? Math.round(NIGHT.early + t * NIGHT.secs * .99) : 0; };

export function openCarnival(G) {
    G.phase = 'open';
    G.night = { t: 0, spawn: .2, guests: [], tips: [], nid: 1, gold: 0, tickets: 0, star: 0, visits: 0, tipGold: 0, moodSum: 0, served: 0, by: {}, spin: 0, drift: 3, count: int(G, 0, 7) };
    for (let i = 0; i < NIGHT.early; i++) newGuest(G, (WIDTH * (i + .5)) / NIGHT.early + range(G, -90, 90));     // nobody opens to an empty street
    G.events.push({ type: 'open' });
}

function newGuest(G, at) {
    const N = G.night, left = rnd(G) < .5;
    N.guests.push({ id: N.nid++, kind: N.count++ * 5 % 8, x: at ?? (left ? -60 : WIDTH + 60), y: rnd(G), dir: left ? 1 : -1, spd: range(G, 120, 175), mood: 55, left: int(G, 2, 4), at: null, go: null, t: 0, seen: [], emote: null, et: 0 });
}
function choose(G, g) {
    const open = BOOTH_IDS.filter((b) => G.assign[b] && !g.seen.includes(b));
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
    const N = G.night, d = BOOTHS[b], r = rate(G, b), joy = .75 + g.mood / 200;
    let gold = r.gold * joy, luck = null;
    if (b === 'wheel') { const roll = rnd(G); luck = roll < .38 ? 0 : roll < .74 ? 1 : roll < .94 ? 2.2 : 8; gold *= luck; N.spin = 1.4; }
    gold = Math.round(gold);
    let tickets = 0, star = 0;
    if (d.ticket && rnd(G) < d.ticket * (r.synergy ? 1 : .6)) tickets = d.tickets && r.synergy ? d.tickets : 1;
    if (d.star && rnd(G) < d.star * (r.synergy ? 1.5 : .7) * (1 + .12 * (G.booths[b] - 1))) star = 1;
    G.gold += gold; G.tickets += tickets; G.star += star;
    N.gold += gold; N.tickets += tickets; N.star += star; N.visits++;
    N.by[b] = (N.by[b] || 0) + gold;
    g.mood = Math.min(100, g.mood + d.mood * (r.synergy ? 2 : 1) - (luck === 0 ? 10 : 0));
    emote(g, star ? 'star4' : luck === 0 ? 'note' : tickets ? 'ticket' : g.mood > 80 ? 'heart' : 'gold');
    G.events.push({ type: 'pay', booth: b, x: g.x, gold, tickets, star, luck });
    if (rnd(G) < .06 + .16 * g.mood / 100 + (d.tip || 0) * (r.synergy ? .7 : .35)) tip(G, g.x, 'tip');
}

export function stepCarnival(G, dt) {
    const N = G.night;
    N.t += dt;
    if (N.spin > 0) N.spin -= dt;
    if (N.t < NIGHT.secs) {
        N.spawn -= dt;
        if (N.spawn <= 0 && N.guests.length < NIGHT.max) { newGuest(G); N.spawn = 1 / Math.max(.05, traffic(G)) * range(G, .6, 1.4); }
        N.drift -= dt;
        if (N.drift <= 0) { N.drift = range(G, 5, 8); tip(G, range(G, 200, WIDTH - 200), 'confetti'); }
        for (const b of BOOTH_IDS) if (matched(G, b)) { const g = G.assign[b]; G.morale[g] = Math.min(1, (G.morale[g] || 0) + dt / (NIGHT.secs * .8)); }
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
        G.events.push({ type: 'closed', gold: N.gold, tickets: N.tickets, star: N.star });
    }
}

/** A tapped star pays a tip; a tapped confetti popper cheers everyone up. */
export function takeTip(G, id) {
    const N = G.night, t = N?.tips.find((q) => q.id === id);
    if (!t || G.phase !== 'open') return false;
    N.tips = N.tips.filter((q) => q !== t);
    let n = 0;
    if (t.kind === 'tip') { n = Math.round(6 + 1.6 * G.stage); G.gold += n; N.gold += n; N.tipGold += n; }
    else { for (const g of N.guests) { g.mood = Math.min(100, g.mood + 12); if (Math.abs(g.x - t.x) < 400) emote(g, 'heart'); } if (rnd(G) < .4) { G.tickets++; N.tickets++; n = -1; } }
    G.events.push({ type: 'tip', kind: t.kind, x: t.x, h: t.h, n });
    return true;
}
