// The five sectors and the waves in them. Pure.
//
// A wave is a list of orders { t, kind, props } (seconds after the wave starts), built from
// formations. Each sector unlocks more kinds of enemy; later waves stack more formations and the
// sixth wave of each sector is a set piece (a swarm, an elite squad). Then the boss.

import { W } from './util.js';

export const SECTOR_INFO = [
    { key: 'sunny',   name: 'SUNNY ORBIT',          boss: 'crabbo' },
    { key: 'candy',   name: 'CANDY NEBULA',         boss: 'gobble' },
    { key: 'glacius', name: 'ICE RINGS OF GLACIUS', boss: 'frost' },
    { key: 'scrap',   name: 'SCRAPYARD BELT',       boss: 'junk' },
    { key: 'dread',   name: 'THE DREAD MOON',       boss: 'vorgoth' },
];

// ------------------------------------------------------------------ formations
// Each returns orders relative to its own start time.
const F = {
    column(r, kind = 'bat', n = 5) {
        const x = 50 + r() * (W - 100), wob = 30 + r() * 40;
        return Array.from({ length: n }, (_, i) => ({ t: i * 0.32, kind, props: { x, y: -30, mv: { kind: 'line', vx: 0, vy: 150, wob, wf: 2.2 } } }));
    },
    vee(r, kind = 'bat') {
        const cx = 90 + r() * (W - 180);
        return [0, -1, 1, -2, 2].map((k, i) => ({ t: Math.abs(k) * 0.22, kind, props: { x: cx + k * 34, y: -30 - Math.abs(k) * 6, mv: { kind: 'line', vx: 0, vy: 130 } } }));
    },
    sweep(r, kind = 'bat', n = 6, dir = r() < 0.5 ? 1 : -1) {
        const y = 70 + r() * 120;
        return Array.from({ length: n }, (_, i) => ({
            t: i * 0.26, kind,
            props: { x: dir > 0 ? -30 : W + 30, y, mv: { kind: 'arc', vx: dir * 190, vy0: -30, vy1: 150, dur: 2.4 } },
        }));
    },
    pincer(r, kind = 'bat') {
        return [...F.sweep(r, kind, 4, 1), ...F.sweep(r, kind, 4, -1)];
    },
    divers(r, n = 3) {
        return Array.from({ length: n }, (_, i) => ({
            t: i * 0.7, kind: 'manta',
            props: { x: 60 + r() * (W - 120), y: -30, mv: { kind: 'dive', vy: 200, inT: 0.9 + r() * 0.4, track: 1.1 } },
        }));
    },
    saucers(r, n = 2) {
        const xs = n === 1 ? [W / 2] : [W * 0.27, W * 0.73];
        return xs.slice(0, n).map((x, i) => ({
            t: i * 0.4, kind: 'saucer',
            props: { x, y: -40, mv: { kind: 'hover', sx: x, sy: -40, tx: x, ty: 110 + r() * 80, inT: 1.4, stay: 5.5, exitX: i ? 1 : -1, exitY: -0.4 } },
        }));
    },
    mines(r, n = 4) {
        return Array.from({ length: n }, (_, i) => ({ t: i * 0.5, kind: 'mine', props: { x: 40 + r() * (W - 80), y: -30, mv: { kind: 'drift', vy: 55 + r() * 25, sway: 30, f: 1.5 } } }));
    },
    tusk(r) {
        const x = 90 + r() * (W - 180);
        return [{ t: 0, kind: 'tusk', props: { x, y: -50, mv: { kind: 'hover', sx: x, sy: -50, tx: x, ty: 130, inT: 2, stay: 7, exitY: 1 } } }];
    },
    gunships(r) {
        return [W * 0.25, W * 0.75].map((x, i) => ({
            t: i * 0.6, kind: 'gunship',
            props: { x, y: -50, mv: { kind: 'hover', sx: x, sy: -50, tx: x + (r() - 0.5) * 40, ty: 120 + i * 40, inT: 1.8, stay: 6.5, exitY: 1 } },
        }));
    },
    jellies(r, n = 3) {
        return Array.from({ length: n }, (_, i) => ({ t: i * 0.6, kind: 'jelly', props: { x: 60 + ((i + r()) / n) * (W - 120), y: -40, mv: { kind: 'drift', vy: 60, sway: 50, f: 1.2 } } }));
    },
    elites(r, n = 2) {
        return Array.from({ length: n }, (_, i) => ({ t: i * 0.8, kind: 'elite', props: { x: 60 + r() * (W - 120), y: -40, mv: { kind: 'strafe', ty: 120 + r() * 60, inT: 1.0, stay: 6.5 } } }));
    },
    swarm(r, kind = 'bat') {
        // a big crossing storm from both sides: the set piece of a sector's sixth wave
        const out = [];
        for (let i = 0; i < 16; i++) {
            const dir = i % 2 ? 1 : -1;
            out.push({ t: i * 0.22, kind, props: { x: dir > 0 ? -30 : W + 30, y: 60 + (i % 4) * 35, mv: { kind: 'arc', vx: dir * 210, vy0: 10, vy1: 170, dur: 2.2 } } });
        }
        return out;
    },
};

/** Which formations a sector may draw on, by the wave they first appear in. */
const POOL = [
    [['column', 0], ['vee', 0], ['sweep', 0], ['divers', 1], ['saucers', 2], ['mines', 2], ['tusk', 4], ['pincer', 3]],
    [['column', 0], ['vee', 0], ['sweep', 0], ['divers', 0], ['saucers', 0], ['mines', 1], ['jellies', 0], ['tusk', 2], ['pincer', 1]],
    [['vee', 0], ['sweep', 0], ['divers', 0], ['saucers', 0], ['mines', 0], ['jellies', 0], ['tusk', 0], ['gunships', 1], ['pincer', 0]],
    [['vee', 0], ['pincer', 0], ['divers', 0], ['saucers', 0], ['mines', 0], ['jellies', 0], ['tusk', 0], ['gunships', 0], ['elites', 1]],
    [['pincer', 0], ['divers', 0], ['saucers', 0], ['mines', 0], ['jellies', 0], ['tusk', 0], ['gunships', 0], ['elites', 0], ['sweep', 0]],
];

/** The kind of small fry a sector's swarms and columns are made of. */
const FRY = ['bat', 'bat', 'manta', 'bat', 'manta'];

/**
 * Build wave `w` (0-based, 0..5) of sector `s`. rng is the game's generator, so a seed always builds
 * the same waves. Returns { orders, set } where set names a set piece, if any.
 */
export function planWave(s, w, rng) {
    const pool = POOL[s].filter(([, from]) => w >= from).map(([name]) => name);
    const n = 5 + w + Math.min(3, s);
    const gap = Math.max(1.3, 2.3 - s * 0.18 - w * 0.06);
    const orders = [];
    let set = null;
    let t = 0;
    for (let i = 0; i < n; i++) {
        let name = rng.pick(pool);
        if (i === 0 && w === 0) name = s === 0 ? 'vee' : 'column';      // every sector opens gently
        const r = () => rng();
        let list;
        if (name === 'column') list = F.column(r, FRY[s], 4 + Math.min(3, s));
        else if (name === 'vee') list = F.vee(r, s >= 3 && rng() < 0.4 ? 'manta' : 'bat');
        else if (name === 'sweep') list = F.sweep(r, FRY[s], 5 + Math.min(3, s));
        else if (name === 'pincer') list = F.pincer(r, FRY[s]);
        else if (name === 'divers') list = F.divers(r, 2 + Math.min(3, s));
        else if (name === 'saucers') list = F.saucers(r, s === 0 && w < 4 ? 1 : 2);
        else if (name === 'mines') list = F.mines(r, 3 + s);
        else if (name === 'jellies') list = F.jellies(r, 2 + Math.min(2, s));
        else list = F[name](r);
        for (const o of list) orders.push({ ...o, t: o.t + t });
        t += gap + (name === 'tusk' || name === 'gunships' ? 1.5 : 0);
    }
    if (w === WAVES_LAST) {
        // the set piece: a swarm in the early sectors, an elite squad later, both at the end
        set = s < 3 ? 'swarm' : s === 3 ? 'elites' : 'both';
        const extra = set === 'swarm' ? F.swarm(() => rng(), FRY[s]) : set === 'elites' ? F.elites(() => rng(), 3) : [...F.swarm(() => rng(), 'manta'), ...F.elites(() => rng(), 3).map((o) => ({ ...o, t: o.t + 2 }))];
        for (const o of extra) orders.push({ ...o, t: o.t + t });
    }
    orders.sort((a, b) => a.t - b.t);
    return { orders, set };
}

export const WAVES_LAST = 5;
