// Reception: how much of each station reaches the speaker, which one locks, how clear it is, and which words
// survive the noise. Pure.

import { FILTERS, RADIO, CLOCK } from '../config.js';
import { hash3 } from '../rng.js';

const D2R = Math.PI / 180;

/** A stable integer from a string (station ids → hash seeds). */
export function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h | 0;
}

/** Script text → tokens. «clue|words» are reversed words, ⟦clue|WORDS⟧ is one burst token. */
export function parseScript(text) {
    const out = [];
    const re = /«(\w+)\|([^»]*)»|⟦(\w+)\|([^⟧]*)⟧|(\S+)/g;
    let m;
    while ((m = re.exec(text))) {
        if (m[1]) for (const w of m[2].split(/\s+/).filter(Boolean)) out.push({ w, k: 'rev', clue: m[1] });
        else if (m[3]) out.push({ w: m[4], k: 'burst', clue: m[3] });
        else out.push({ w: m[5], k: 'w' });
    }
    return out;
}

/** How a token reads when heard live (or on tape at 1× forward). */
export function liveText(tok) {
    if (tok.k === 'rev') return [...tok.w].reverse().join('');
    if (tok.k === 'burst') return '≋≋≋≋';
    return tok.w;
}

export const bearingTo = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) / D2R + 360) % 360;
export const angDiff = (a, b) => { const d = ((a - b) % 360 + 540) % 360 - 180; return Math.abs(d); };

export function antennaGain(ant, bearing) {
    // a two-way beam (front and back lobes along its axis), sharp enough to take a bearing on
    const c = Math.cos((ant - bearing) * D2R), c2 = c * c;
    return RADIO.nullFloor + (1 - RADIO.nullFloor) * c2 * c2 * c2 * c2;
}
export const filterGain = (df, filter) => { const x = df / FILTERS[filter]; return Math.exp(-x * x); };

export function stationFreq(s, t) {
    return s.drift ? s.f + s.drift.a * Math.sin((2 * Math.PI * t) / s.drift.p + (s.drift.ph || 0)) : s.f;
}

/** The window the station is in at this clock minute, or null. Stations with no windows are always on. */
export function windowAt(s, clock) {
    if (!s.windows) return [0, Infinity];
    for (const w of s.windows) if (clock >= w[0] && clock < w[1]) return w;
    return null;
}

export function signalOf(G, s) {
    if (!windowAt(s, G.clock)) return 0;
    const df = G.dial.f - stationFreq(s, G.t);
    const ag = s.omni ? 1 : antennaGain(G.dial.ant, s.bearing);
    return s.power * filterGain(df, G.dial.filter) * ag;
}

/** Everything the speaker gets right now: { lock (station id or null), S (total), clarity, df }. */
export function receive(G) {
    let total = 0, best = null, bs = 0;
    for (const s of G.stations) {
        const v = signalOf(G, s);
        total += v;
        if (v > bs) { bs = v; best = s; }
    }
    const noise = G.noise + (G.crash > 0 ? RADIO.crashNoise : 0);
    if (!best || bs < RADIO.lockMin) return { lock: null, S: total, clarity: 0, df: 0, noise };
    const clarity = bs / (bs + noise + (total - bs));
    return { lock: best.id, S: total, clarity, df: G.dial.f - stationFreq(best, G.t), noise };
}

/** Is word `idx` of loop `loop` legible at this clarity? A fixed hash per word, so it doesn't flicker. */
export function legible(s, idx, loop, clarity) {
    const need = (clarity - RADIO.legibleLo) / (RADIO.legibleHi - RADIO.legibleLo);
    return hash3(s.h, idx, loop) < need;
}

/** The word a station is on: { idx (in script), loop, n (absolute index since the window opened) } */
export function wordAt(s, G) {
    const w = windowAt(s, G.clock);
    if (!w) return null;
    const since = Math.max(0, G.t - w[0] * CLOCK.secPerMin);
    const n = Math.floor(since * RADIO.wordRate);
    const len = s.script.length;
    return { idx: n % len, loop: Math.floor(n / len), n };
}
