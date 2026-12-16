// The valley and the band, generated from the seed. The map is fixed for a game; the stations are built per
// night (filler frequencies are fixed per game, their hours change nightly). Pure.

import { BAND, MAP } from '../config.js';
import { makeRng } from '../rng.js';
import { NIGHTS, SCRIPTS } from './data/story.js';
import { FILLER_KINDS, FILLER_SET } from './data/filler.js';
import { CROSSOVERS } from './data/crossovers.js';
import { hashStr, parseScript, bearingTo, angDiff } from './radio.js';

const rngFor = (seed, ...tags) => makeRng(hashStr(`${seed >>> 0}:${tags.join(':')}`));
export const axialDiff = (a, b) => { const d = angDiff(a, b); return Math.min(d, 180 - d); };
const STORY_FREQS = [6000, 6235, 6440, 7185];

/** The fix quality of two bearings on the source: the angle the two lines cross at (0..180). */
export function crossAngle(map) {
    return angDiff(bearingTo(map.home, map.hp), bearingTo(map.dale, map.hp));
}

export function mapOk(m) {
    const c = crossAngle(m);
    const inside = (p) => Math.abs(p.x) < MAP.size - 4 && Math.abs(p.y) < MAP.size - 4;
    return c >= MAP.minCross && c <= MAP.maxCross && inside(m.hp) && inside(m.dale) && inside(m.lookout);
}

export function makeMap(seed) {
    const r = rngFor(seed, 'map');
    for (let tries = 0; tries < 60; tries++) {
        const m = buildMap(r);
        if (mapOk(m)) return m;
    }
    return buildMap(makeRng(7));   // a known-good valley (the simtest proves it)
}

function buildMap(r) {
    const home = { x: 0, y: 0 };
    const dale = { x: r.range(14, 22), y: r.range(-9, 7) };
    const b = r.range(292, 342) * Math.PI / 180, d = r.range(13, 21);
    const hp = { x: Math.sin(b) * d, y: Math.cos(b) * d };
    const lookout = { x: hp.x + r.range(-2.5, 2.5), y: hp.y + r.range(2.8, 4) };
    const diner = { x: 1.6, y: -1.1 };
    const reservoir = [];
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, rad = r.range(2.6, 4.2) * (i % 4 === 0 ? 1.15 : 1);
        reservoir.push({ x: hp.x + Math.cos(a) * rad * 1.3, y: hp.y + Math.sin(a) * rad * 0.85 });
    }
    // the river leaves the dam and runs down past town and away south-east
    const dam = { x: hp.x + (home.x - hp.x) * 0.22, y: hp.y + (home.y - hp.y) * 0.22 };
    const river = [dam];
    for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        river.push({ x: dam.x + (home.x + 2.4 - dam.x) * t + r.range(-1.2, 1.2), y: dam.y + (home.y - 1 - dam.y) * t + r.range(-1, 1) });
    }
    river.push({ x: 10, y: -14 }, { x: 18, y: -26 });
    const peaks = [];
    for (let i = 0; i < 26; i++) {
        const p = { x: r.range(-28, 28), y: r.range(4, 28) };
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 5 || Math.hypot(p.x, p.y) < 6) continue;
        peaks.push({ x: p.x, y: p.y, h: r.range(1.2, 2.6) });
    }
    const roads = [
        [home, { x: dale.x * 0.5, y: dale.y * 0.5 + r.range(-2, 2) }, dale],
        [home, { x: dam.x * 0.5 + r.range(-1, 1), y: dam.y * 0.5 }, dam],
        [{ x: hp.x + 2, y: hp.y + 1 }, lookout],
        [home, { x: -8, y: -12 }, { x: -20, y: -26 }],
    ];
    return { home, dale, hp, lookout, diner, dam, reservoir, river, peaks, roads };
}

/** Filler frequencies and bearings, fixed for the game. */
export function bandPlan(seed) {
    const r = rngFor(seed, 'band');
    const used = [...STORY_FREQS];
    const plan = {};
    for (const kind of FILLER_SET) {
        let f = 0;
        for (let i = 0; i < 200; i++) {
            f = Math.round(r.range(BAND.lo + 20, BAND.hi - 20) * 10) / 10;
            if (used.every((u) => Math.abs(u - f) >= 14)) break;
        }
        used.push(f);
        plan[kind] = { f, bearing: r.range(0, 360) };
    }
    return { plan, used };
}

function mkStation(o) {
    const s = { drift: null, omni: false, talk: null, xo: null, kind: 'story', ...o };
    s.h = hashStr(s.id + ':' + (o.night || 0));
    s.script = parseScript(o.text);
    delete s.text;
    return s;
}

/** Every station on the air for this night (story, filler, an interferer, strange signals). */
export function buildStations(seed, night, map) {
    const N = NIGHTS[night - 1];
    const r = rngFor(seed, 'night', night);
    const out = [];
    const bearingOf = (at) => (at === 'hp' ? bearingTo(map.home, map.hp) : at === 'dale' ? bearingTo(map.home, map.dale) : 0);

    for (const d of N.stations) {
        out.push(mkStation({
            id: d.id, name: d.name, voice: d.voice, f: d.f, power: d.power, windows: d.windows, night,
            drift: d.drift ? { a: d.drift.a, p: d.drift.p, ph: r.range(0, 6.28) } : null,
            bearing: bearingOf(d.at), omni: d.at === 'omni', talk: d.talk || null, text: SCRIPTS[d.id],
        }));
    }

    const { plan, used } = bandPlan(seed);
    // the time station is always on 6000, except when something else is using its frequency
    const replaced = N.stations.find((d) => d.replaces === 'wkts');
    let wktsWin = null;
    if (replaced) {
        wktsWin = [];
        let from = 0;
        for (const w of replaced.windows) { wktsWin.push([from, w[0]]); from = w[1]; }
        wktsWin.push([from, 400]);
    }
    const K = FILLER_KINDS.wkts;
    out.push(mkStation({ id: 'wkts', name: K.name, kind: 'wkts', voice: K.voice, f: 6000, power: K.power, night,
        bearing: 95, windows: wktsWin, chart: true, text: K.script(r, night) }));

    for (const kind of FILLER_SET) {
        const K2 = FILLER_KINDS[kind];
        const windows = [];
        let t = r.int(0, 40);
        while (t < 340) { const len = r.int(30, 90); windows.push([t, t + len]); t += len + r.int(15, 60); }
        out.push(mkStation({ id: kind, name: K2.name, kind, voice: K2.voice, f: plan[kind].f, power: K2.power * r.range(0.85, 1.1),
            bearing: plan[kind].bearing, windows, chart: !!K2.chart, night, text: K2.script(r, night) }));
    }

    if (N.interferer) {
        const I = N.interferer, near = N.stations.find((d) => d.id === I.near);
        const K3 = FILLER_KINDS[I.kind];
        const hpb = bearingOf('hp');
        // close enough to Hollow Pine's bearing that the beam cannot separate them: only the NARROW filter can
        const b = (hpb + (r() < 0.5 ? -1 : 1) * r.range(8, 18) + 360) % 360;
        out.push(mkStation({ id: 'qrm', name: K3.name, kind: I.kind, voice: K3.voice, f: near.f + I.df, power: I.power,
            bearing: b, windows: I.windows, night, text: K3.script(r, night) }));
    }

    // strange signals: 3, 3, 2, 2, 2 over the five nights, in an order fixed for the game
    const order = CROSSOVERS.map((c) => c.id);
    const ro = rngFor(seed, 'xo');
    for (let i = order.length - 1; i > 0; i--) { const j = ro.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
    const counts = [3, 3, 2, 2, 2], start = counts.slice(0, night - 1).reduce((a, b) => a + b, 0);
    for (const id of order.slice(start, start + counts[night - 1])) {
        const X = CROSSOVERS.find((c) => c.id === id);
        let f = 0;
        for (let i = 0; i < 200; i++) {
            f = Math.round(r.range(BAND.lo + 20, BAND.hi - 20) * 10) / 10;
            if (used.every((u) => Math.abs(u - f) >= 10) && out.every((s) => Math.abs(s.f - f) >= 10)) break;
        }
        const st = r.int(10, 310);
        out.push(mkStation({ id: 'xo-' + id, name: '???', kind: 'xo', xo: id, voice: X.voice, f, power: 0.6, bearing: r.range(0, 360),
            windows: [[st, st + 25]], night, text: X.text }));
    }
    return out;
}
