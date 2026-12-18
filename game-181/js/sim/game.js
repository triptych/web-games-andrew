// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive step() and act() directly.
//
// A day has two halves. The walk ('walk'): real-time, step(G, inp, dt) moves you along the shore while the
// tide turns and the waves run up and slide back. The evening ('evening'): the workshop, where nothing
// moves on its own; act(G, cmd) makes art and goes to bed.
//
// Input: inp = { x, y, a }. x, y in [-1, 1]: the direction to walk in the world (x along the shore, +y out to
// sea). main.js turns the stick into this from the camera's heading. a = the action button pressed since the
// last step.

import { BEACH, PLAYER, DAY, SPAWN, SWASH, BASES, ART, WADE } from '../config.js';
import { makeRng } from '../rng.js';
import { FIND_BY_ID, CREATURE_BY_ID, JOURNAL, LETTERS, KINDS } from './data/finds.js';
import { makeDay, pickFind } from './beach.js';
import { seaLevel, waterline, wadeLimit, swash, edgeY, collide, clearOfRocks, ROCKS, SEAL_ROCK, poolExposed, ground } from './shore.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const START = { x: BEACH.door.x + 0.6, y: BEACH.door.y + 2.3 };

/** How close a creature lets you come before it bolts (m). 0 = it doesn't. */
export const FLEE = { sandpiper: 3.5, gull: 4, crab: 2.2, hermit: 0, starfish: 0, anemone: 0, jelly: 0, seal: 0 };

export function newGame(seed = 1) {
    const G = {
        v: 1,                       // save format version
        seed,
        rng: makeRng(seed),
        t: 0,                       // seconds of walking, all days (the waves run on it)
        day: 1,
        phase: 'walk',              // walk | evening
        clock: 0,                   // 0..1 through today's walk
        sea: 0,
        weather: 'clear',
        tidePhase: 0,
        wrackY: 0,
        player: { x: START.x, y: START.y, face: 0, kneel: 0, moving: 0, wet: 0, stride: 0, depth: 0 },
        items: [],
        animals: [],
        uid: 1,
        bag: {},                    // id -> how many you have (spent on art)
        journal: {},                // id -> { day, n }: everything ever found or sketched
        letters: 0,                 // letters read so far
        pieces: [],                 // the art you have made
        bottleMissed: false,
        washed: 0,                  // things the waves have brought in today
        today: [],                  // ids found today, in order (for the evening's "today" tray)
        golden: false,
        waveN: null, washN: null, wasWet: false,
        done: false,                // journal complete and every letter read
        events: [],                 // { type, ... } since the last drain; never saved
    };
    startDay(G);
    return G;
}

function startDay(G) {
    const d = makeDay(G);
    G.weather = d.weather;
    G.tidePhase = d.tidePhase;
    G.items = d.items;
    G.animals = d.animals;
    G.uid = d.uid;
    G.wrackY = d.wrackY;
    G.phase = 'walk';
    G.clock = 0;
    G.washed = 0;
    G.today = [];
    G.golden = false;
    G.waveN = G.washN = null;
    G.wasWet = false;
    Object.assign(G.player, { x: START.x, y: START.y, face: 0, kneel: 0, moving: 0, wet: 0, stride: 0, depth: 0 });
    G.sea = seaLevel(G.tidePhase, 0);
    G.events.push({ type: 'morning', day: G.day, weather: G.weather });
}

/** The hour now, e.g. 13.5. */
export const hour = (G) => DAY.startHour + G.clock * (DAY.endHour - DAY.startHour);

/** Can this item be seen and reached right now? (Pool things only at low water.) */
export function visible(G, it) {
    return it.pool == null || poolExposed(ROCKS.pools[it.pool], G.sea, SPAWN.poolExpose);
}

/** Can this creature be sketched right now? */
export function sketchable(G, a) {
    if (a.st === 'flee' || a.st === 'fly' || a.st === 'run' || a.st === 'hide') return false;
    if (a.pool != null && !poolExposed(ROCKS.pools[a.pool], G.sea, SPAWN.poolExpose)) return false;
    return true;
}

/** Distance from the player to a creature, the way its sketch range counts it (the seal: to its rock's edge). */
export function creatureDist(G, a) {
    const p = G.player;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    return a.id === 'seal' ? Math.max(0, d - SEAL_ROCK.r) : d;
}

/** What the action button would do here: { type: 'door' | 'item' | 'creature' | 'none', it?, a? }. */
export function target(G) {
    const p = G.player;
    if (Math.hypot(p.x - BEACH.door.x, p.y - BEACH.door.y) < 1.7) return { type: 'door' };
    let best = null, bd = PLAYER.reach;
    for (const it of G.items) {
        if (!visible(G, it)) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (d < bd) { bd = d; best = it; }
    }
    if (best) return { type: 'item', it: best };
    let ba = null, br = 1;
    for (const a of G.animals) {
        if (!sketchable(G, a)) continue;
        const r = creatureDist(G, a) / CREATURE_BY_ID[a.id].range;
        if (r < br) { br = r; ba = a; }
    }
    return ba ? { type: 'creature', a: ba } : { type: 'none' };
}

/** Is the player standing in the water right now, and how deep (m)? */
export function wetness(G, x, y) {
    const edge = edgeY(x, G.t, G.sea);
    if (y <= edge) return { inWater: false, depth: 0 };
    return { inWater: true, depth: Math.max(0.01, (y - edge) * BEACH.slope + 0.02) };
}

/** Is the sand at y dark and wet (the waves were here a moment ago)? */
export const wetSand = (G, y) => y > waterline(G.sea) - SWASH.runup * 0.95;

function note(G, id) {
    const j = G.journal[id];
    if (j) { j.n++; return false; }
    G.journal[id] = { day: G.day, n: 1 };
    if (!G.done && JOURNAL.every((k) => G.journal[k]) && G.letters >= LETTERS.length) {
        G.done = true;
        G.events.push({ type: 'complete' });
    }
    return true;
}

/** Advance one fixed step. */
export function step(G, inp, dt) {
    if (G.phase !== 'walk') return;
    G.t += dt;
    G.clock = Math.min(1, G.clock + dt / DAY.seconds);
    G.sea = seaLevel(G.tidePhase, G.clock);
    const p = G.player;

    // ---------------------------------------------------------------- kneeling
    if (p.kneel > 0) {
        p.kneel -= dt;
        p.moving = 0;
        if (p.kneel <= 0) { p.kneel = 0; resolveKneel(G); }
    } else if (inp.a) {
        const tg = target(G);
        if (tg.type === 'door') G.events.push({ type: 'door' });
        else {
            p.kneel = PLAYER.kneel;
            if (tg.type === 'item') p.face = Math.atan2(tg.it.y - p.y, tg.it.x - p.x);
            else if (tg.type === 'creature') p.face = Math.atan2(tg.a.y - p.y, tg.a.x - p.x);
            G.events.push({ type: 'kneel', what: tg.type });
        }
    }

    // ---------------------------------------------------------------- walking and wading
    const w0 = wetness(G, p.x, p.y);
    if (p.kneel <= 0) {
        let ix = clamp(+inp.x || 0, -1, 1), iy = clamp(+inp.y || 0, -1, 1);   // missing or bad input is no input
        const len = Math.hypot(ix, iy);
        if (len > 1) { ix /= len; iy /= len; }
        const spd = PLAYER.speed * (w0.inWater ? PLAYER.wade + (1 - PLAYER.wade) * (1 - Math.min(1, w0.depth / WADE.depth)) * 0.5 : 1);
        const nx = p.x + ix * spd * dt, ny = p.y + iy * spd * dt;
        const c = collide(clamp(nx, BEACH.minX, BEACH.maxX), clamp(ny, BEACH.minY, wadeLimit(G.sea)), PLAYER.radius);
        const moved = Math.hypot(c.x - p.x, c.y - p.y);
        if (len > 0.15) p.face = Math.atan2(iy, ix);
        p.moving = moved / dt;
        p.x = c.x; p.y = c.y;
        p.stride += moved;
        if (p.stride >= PLAYER.stride) {
            p.stride -= PLAYER.stride;
            const w = wetness(G, p.x, p.y);
            G.events.push({ type: 'step', surf: w.inWater ? 'water' : wetSand(G, p.y) ? 'wet' : 'dry', x: p.x, y: p.y, depth: w.depth });
        }
    }
    // the rising tide nudges you back up the beach
    const lim = wadeLimit(G.sea);
    if (p.y > lim) p.y = lim;
    if (!clearOfRocks(p.x, p.y, PLAYER.radius)) { const c = collide(p.x, p.y, PLAYER.radius); p.x = c.x; p.y = c.y; }

    // ---------------------------------------------------------------- the sea
    const w = wetness(G, p.x, p.y);
    p.depth = w.depth;
    p.wet = w.inWater ? 1 : Math.max(0, p.wet - dt * 0.4);
    const sw = swash(p.x, G.t);
    if (sw.n !== G.waveN) {
        if (G.waveN !== null) G.events.push({ type: 'wave', amp: sw.amp, d: Math.abs(waterline(G.sea) - p.y) });
        G.waveN = sw.n;
    }
    // the water running up over your feet (not you walking into it)
    if (w.inWater && !G.wasWet && sw.p < SWASH.rise + 0.05) G.events.push({ type: 'wash', depth: w.depth });
    G.wasWet = w.inWater;
    // as a wave slides back it sometimes leaves something behind, near you
    if (sw.n !== G.washN && sw.p > 0.55) {
        G.washN = sw.n;
        const chance = G.weather === 'storm' ? SPAWN.stormWashChance : SPAWN.washChance;
        if (G.washed < SPAWN.washMax && G.rng() < chance) washUp(G, sw);
    }

    stepAnimals(G, dt);

    // ---------------------------------------------------------------- the day
    if (!G.golden && G.clock >= DAY.golden) { G.golden = true; G.events.push({ type: 'golden' }); }
    if (G.clock >= 1) goHome(G, 'dusk');
}

function washUp(G, sw) {
    const p = G.player;
    for (let k = 0; k < 6; k++) {
        const x = clamp(p.x + G.rng.range(-9, 9), 16, BEACH.rocks.x0 - 2);
        const y = waterline(G.sea) - SWASH.runup * sw.amp * G.rng.range(0.25, 0.85);
        if (!clearOfRocks(x, y, 0.6)) continue;
        const id = pickFind(G.rng, 'wash', G.day, G.journal);
        const it = { u: G.uid++, id, x: +x.toFixed(2), y: +y.toFixed(2), r: +(G.rng() * 6.283).toFixed(2), buried: 0, fresh: 1 };
        G.items.push(it);
        G.washed++;
        G.events.push({ type: 'washup', u: it.u, x: it.x, y: it.y });
        return;
    }
}

function resolveKneel(G) {
    const tg = target(G);
    if (tg.type === 'item') {
        const it = tg.it;
        G.items.splice(G.items.indexOf(it), 1);
        const f = FIND_BY_ID[it.id];
        const first = note(G, it.id);
        G.today.push(it.id);
        if (it.id === 'bottle') {
            const i = G.letters;
            G.letters++;
            G.bottleMissed = false;
            G.events.push({ type: 'pick', id: it.id, u: it.u, first, kind: f.kind, x: it.x, y: it.y, buried: it.buried });
            G.events.push({ type: 'letter', i });
            if (!G.done && JOURNAL.every((k) => G.journal[k]) && G.letters >= LETTERS.length) { G.done = true; G.events.push({ type: 'complete' }); }
            return;
        }
        if (f.kind !== 'treasure') G.bag[it.id] = (G.bag[it.id] || 0) + 1;
        G.events.push({ type: 'pick', id: it.id, u: it.u, first, kind: f.kind, x: it.x, y: it.y, buried: it.buried });
    } else if (tg.type === 'creature') {
        const a = tg.a;
        const first = note(G, a.id);
        G.today.push(a.id);
        a.drawn = 1;
        G.events.push({ type: 'sketch', id: a.id, a: a.a, first });
    } else G.events.push({ type: 'nothing' });
}

function stepAnimals(G, dt) {
    const p = G.player;
    const xLo = 16, xHi = BEACH.rocks.x0 - 2;
    for (const a of G.animals) {
        a.t += dt;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        const scared = FLEE[a.id] && d < FLEE[a.id] && p.kneel <= 0;
        if (a.id === 'sandpiper') {
            if (a.st === 'flee') {
                a.x += a.vx * dt;
                if (a.x < xLo || a.x > xHi) { a.x = clamp(a.x, xLo, xHi); a.vx = -a.vx; }
                if (a.t > 1.5) { a.st = 'idle'; a.t = 0; }
            } else if (scared) {
                a.st = 'flee'; a.t = 0; a.vx = (a.x >= p.x ? 1 : -1) * 4.2;
                if (a.x > xHi - 6 || a.x < xLo + 6) a.vx = -a.vx;
                G.events.push({ type: 'flee', id: a.id, a: a.a });
            } else {
                // chase the edge out, run from it coming in
                const ty = Math.min(edgeY(a.x, G.t, G.sea) - 0.45, wadeLimit(G.sea) - 1);
                a.y += clamp(ty - a.y, -3.2 * dt, 3.2 * dt);
                a.vy = ty - a.y;
                a.x = clamp(a.x + Math.sin(a.t * 0.6 + a.a * 1.7) * 0.5 * dt, xLo, xHi);
            }
        } else if (a.id === 'gull') {
            if (a.st === 'fly') {
                a.x += a.vx * dt; a.y += a.vy * dt;
                a.h = a.t < 5 ? Math.min(7, a.h + 2.6 * dt) : Math.max(0, a.h - 2.2 * dt);
                if (a.x < xLo || a.x > xHi) { a.x = clamp(a.x, xLo, xHi); a.vx = -a.vx; }
                a.y = clamp(a.y, BEACH.minY + 1, waterline(G.sea) - SWASH.runup - 0.5);
                if (a.t > 6 && a.h <= 0) { a.st = 'idle'; a.t = 0; a.h = 0; a.vx = a.vy = 0; }
            } else if (scared) {
                a.st = 'fly'; a.t = 0;
                a.vx = (a.x >= p.x ? 1 : -1) * 4.5; a.vy = 0.4;
                G.events.push({ type: 'gull', a: a.a });
            } else {
                // a slow, important walk
                const s = Math.sin(a.t * 0.35 + a.a * 2.1);
                a.x = clamp(a.x + (s > 0.6 ? 0.35 : s < -0.6 ? -0.35 : 0) * dt, xLo, xHi);
                a.vx = s > 0.6 ? 1 : s < -0.6 ? -1 : 0;
            }
        } else if (a.id === 'crab') {
            if (a.st === 'hide') {
                if (a.t > 5 && d > 3) { a.st = 'idle'; a.t = 0; }
            } else if (a.st === 'run') {
                a.x += a.vx * dt;
                if (a.t > 0.9) { a.st = 'hide'; a.t = 0; a.vx = 0; }
            } else if (scared) {
                a.st = 'run'; a.t = 0; a.vx = (a.x >= p.x ? 1 : -1) * 2.6;
                G.events.push({ type: 'flee', id: a.id, a: a.a });
            } else {
                a.vx = Math.sin(a.t * 0.5 + a.a) * 0.35;
                a.x = clamp(a.x + a.vx * dt, xLo, xHi);
            }
            a.y = Math.min(a.y, wadeLimit(G.sea) - 0.5);
        } else if (a.id === 'hermit') {
            const pool = ROCKS.pools[a.pool];
            a.x = pool.x + Math.cos(a.t * 0.08 + a.a) * pool.r * 0.45;
            a.y = pool.y + Math.sin(a.t * 0.08 + a.a) * pool.r * 0.45;
        }
    }
}

function goHome(G, why) {
    if (G.phase !== 'walk') return;
    if (G.items.some((it) => it.id === 'bottle')) G.bottleMissed = true;
    G.phase = 'evening';
    G.player.kneel = 0;
    G.events.push({ type: 'home', why, today: G.today.length });
}

// ------------------------------------------------------------------ the evening

/** What a base costs, and whether you can afford it. */
export function canAffordBase(G, base) {
    const b = BASES[base];
    if (!b) return false;
    return Object.entries(b.needs).every(([id, n]) => (G.bag[id] || 0) >= n);
}

/** Which things in the bag can go into a piece (everything but the treasures, which live on the shelf). */
export const craftable = (id) => !!FIND_BY_ID[id] && FIND_BY_ID[id].kind !== 'treasure';

const TITLES = {
    shell: ['Shell garland', 'Tide spiral', 'Sea fan', 'Shell rosette', 'Little shore'],
    glass: ['Sea glass window', 'Glass constellation', 'Frosted mosaic', 'Bottle-green dream', 'Sea lantern'],
    stone: ['Pebble cairn', 'Stone path', 'Quiet stones', 'Pebble moon', 'Weathered'],
    flotsam: ['Driftwood boat', 'Wrack line', 'Flotsam mobile', 'What the tide kept', 'Beach comber'],
    mixed: ['Beach collage', 'A morning', 'Low tide', 'Tideline', 'The walk home', 'Washed up', 'Pocketful'],
};
const NAMES_AFTER = ['', '', ' no. 2', ', at dusk', ', in June', ' for Ada', ', small', ' (blue)', ', by the window'];

/**
 * Evening commands. Returns { ok, why? }.
 *   { type: 'home' }                          go inside (from the door, or any time; the UI asks first)
 *   { type: 'craft', base, parts: [{ id, x, y, r, s }] }   x, y in 0..1 on the board, r radians, s scale
 *   { type: 'rename', i, title }
 *   { type: 'sleep' }                         to bed; the next morning starts
 */
export function act(G, cmd) {
    if (!cmd || typeof cmd !== 'object') return { ok: false, why: 'bad command' };
    if (cmd.type === 'home') {
        if (G.phase !== 'walk') return { ok: false, why: 'already home' };
        goHome(G, 'door');
        return { ok: true };
    }
    if (G.phase !== 'evening') return { ok: false, why: 'only in the evening' };
    if (cmd.type === 'craft') {
        const parts = Array.isArray(cmd.parts) ? cmd.parts : [];
        if (!BASES[cmd.base]) return { ok: false, why: 'no such base' };
        if (!canAffordBase(G, cmd.base)) return { ok: false, why: 'not enough for the base' };
        if (parts.length < ART.minParts || parts.length > ART.maxParts) return { ok: false, why: 'too few or too many pieces' };
        const need = { ...BASES[cmd.base].needs };
        for (const q of parts) {
            if (!q || !craftable(q.id)) return { ok: false, why: 'that can\u2019t go on a piece' };
            need[q.id] = (need[q.id] || 0) + 1;
        }
        for (const [id, n] of Object.entries(need)) if ((G.bag[id] || 0) < n) return { ok: false, why: 'not enough ' + id };
        for (const [id, n] of Object.entries(need)) { G.bag[id] -= n; if (!G.bag[id]) delete G.bag[id]; }
        const clean = parts.map((q) => ({
            id: q.id,
            x: +clamp(+q.x || 0, 0, 1).toFixed(3), y: +clamp(+q.y || 0, 0, 1).toFixed(3),
            r: +((+q.r || 0) % 6.2832).toFixed(3), s: +clamp(+q.s || 1, 0.5, 1.8).toFixed(2),
        }));
        // name it after what it is mostly made of
        const count = {};
        for (const q of clean) { const k = FIND_BY_ID[q.id].kind; count[k] = (count[k] || 0) + 1; }
        const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
        const kind = top && top[1] / clean.length >= 0.6 ? top[0] : 'mixed';
        const title = G.rng.pick(TITLES[kind]) + G.rng.pick(NAMES_AFTER);
        G.pieces.push({ n: G.pieces.length + 1, day: G.day, base: cmd.base, parts: clean, title });
        G.events.push({ type: 'craft', i: G.pieces.length - 1, title });
        return { ok: true };
    }
    if (cmd.type === 'rename') {
        const pc = G.pieces[cmd.i];
        const t = String(cmd.title || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40);
        if (!pc || !t) return { ok: false, why: 'no such piece' };
        pc.title = t;
        return { ok: true };
    }
    if (cmd.type === 'sleep') {
        G.day++;
        G.events.push({ type: 'sleep' });
        startDay(G);
        return { ok: true };
    }
    return { ok: false, why: 'unknown command' };
}

// ------------------------------------------------------------------ for the UI and the tests

/** How many journal entries you have, of how many. */
export const journalCount = (G) => JOURNAL.filter((k) => G.journal[k]).length;
export const JOURNAL_SIZE = JOURNAL.length;
export { KINDS, ground };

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
