// One morning's beach, generated from the save's seed and the day number. Pure.
// What the night tide left: shells and stones on the upper beach and along the wrack line, glass and
// pebbles in the swash zone, small things in the tide pools, one treasure lost to time, and some days a
// bottle with a letter in it. Plus the creatures about today.

import { BEACH, SPAWN, TIDE } from '../config.js';
import { FINDS, CREATURES, TREASURES, LETTERS, FIND_BY_ID } from './data/finds.js';
import { makeRng, hash3 } from '../rng.js';
import { seaLevel, waterline, MAX_RUN, ROCKS, SEAL_ROCK, clearOfRocks, ground } from './shore.js';

export const WEATHERS = ['clear', 'hazy', 'breezy', 'storm'];

/** Weighted pick of a find id from a zone, gated by day. Something you have never found, that has been
 *  possible for a couple of days, turns up three times as often: the sea is kind to beachcombers. */
export function pickFind(rng, zone, day, journal = {}) {
    const pool = FINDS.filter((f) => f.zone === zone && f.w > 0 && f.day <= day);
    const wt = (f) => f.w * (!journal[f.id] && day >= f.day + 2 ? 3 : 1);
    let sum = 0;
    for (const f of pool) sum += wt(f);
    let r = rng() * sum;
    for (const f of pool) { r -= wt(f); if (r <= 0) return f.id; }
    return pool[pool.length - 1].id;
}

/** The treasure (if any) that turns up today: the first one not yet found whose day has come. */
export function treasureFor(G) {
    return TREASURES.find((t) => t.id !== 'bottle' && !G.journal[t.id] && t.day <= G.day) || null;
}

/** A bottle turns up on the first day and every other day after, until every letter is read. */
export function bottleToday(G) {
    return G.letters < LETTERS.length && (G.day === 1 || G.day % 2 === 1 || G.bottleMissed);
}

export function makeDay(G) {
    const day = G.day;
    const rng = makeRng(Math.floor(hash3(G.seed, day, 77) * 4294967296));
    // Day 4 is always the morning after a storm; otherwise mostly fine.
    const wr = rng();
    const weather = day === 4 ? 'storm' : day < 3 ? (wr < 0.7 ? 'clear' : 'hazy')
        : wr < 0.5 ? 'clear' : wr < 0.72 ? 'hazy' : wr < 0.9 ? 'breezy' : 'storm';
    // Make sure the first walk has a low tide in it, so the pools are found on day one.
    const tidePhase = day === 1 ? 0.12 : rng();
    const storm = weather === 'storm';
    const items = [];
    let uid = G.uid || 1;
    const add = (id, x, y, extra = {}) => { items.push({ u: uid++, id, x: +x.toFixed(2), y: +y.toFixed(2), r: +(rng() * 6.283).toFixed(2), buried: 0, ...extra }); };

    const seaMax = TIDE.amp, seaNow = seaLevel(tidePhase, 0);
    const wrackY = waterline(seaMax) - MAX_RUN;                 // the high-tide line
    const spot = (y0, y1, x0 = 16, x1 = BEACH.rocks.x0 - 2) => {
        for (let k = 0; k < 30; k++) {
            const x = rng.range(x0, x1), y = rng.range(y0, y1);
            if (clearOfRocks(x, y, 0.6) && items.every((o) => Math.hypot(o.x - x, o.y - y) > 1.6)) return { x, y };
        }
        return { x: rng.range(x0, x1), y: rng.range(y0, y1) };
    };

    // the upper beach: the wrack line holds most of the flotsam
    const nDry = SPAWN.dry + (storm ? SPAWN.stormDry : 0);
    for (let i = 0; i < nDry; i++) {
        const id = pickFind(rng, 'dry', day, G.journal);
        const kind = FIND_BY_ID[id].kind;
        const band = kind === 'flotsam' || id === 'mussel' || id === 'feather' ? [wrackY - 1.4, wrackY + 1.2] : [BEACH.minY + 0.8, wrackY + 2];
        const s = spot(band[0], band[1], 14, BEACH.len - 6);
        add(id, s.x, s.y, { buried: kind === 'stone' && rng() < 0.4 ? 1 : 0 });
    }
    if (storm && (!G.journal.glassfloat || rng() < 0.75)) { const s = spot(wrackY - 1, wrackY + 1); add('glassfloat', s.x, s.y); }

    // the swash zone: everything between the high-tide line and this morning's water
    const nWash = SPAWN.wash + (storm ? SPAWN.stormWash : 0);
    const lowY = Math.min(waterline(seaNow) - 0.5, waterline(-TIDE.amp));
    for (let i = 0; i < nWash; i++) {
        const s = spot(wrackY + 1.5, lowY);
        add(pickFind(rng, 'wash', day, G.journal), s.x, s.y);
    }

    // the tide pools: one or two things in each, seen only when the tide is out
    const pools = ROCKS.pools;
    for (let i = 0; i < SPAWN.pools; i++) {
        const p = pools[i % pools.length];
        const a = rng() * 6.283, d = rng() * p.r * 0.6;
        add(pickFind(rng, 'pool', day, G.journal), p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { pool: pools.indexOf(p) });
    }

    // one treasure, half-buried in its zone, somewhere you'll walk past
    const tr = treasureFor(G);
    if (tr) {
        const s = tr.zone === 'dry' ? spot(BEACH.minY + 1.5, wrackY, 30, 200) : spot(wrackY + 2, lowY - 1, 30, 200);
        add(tr.id, s.x, s.y, { buried: 1 });
    }
    if (bottleToday(G)) {
        const s = spot(wrackY - 0.5, wrackY + 1.5, 25, 190);
        add('bottle', s.x, s.y);
    }

    // creatures
    const animals = [];
    let aid = 1;
    const beast = (id, x, y, extra = {}) => animals.push({ a: aid++, id, x: +x.toFixed(2), y: +y.toFixed(2), vx: 0, vy: 0, h: 0, st: 'idle', t: 0, home: [+x.toFixed(2), +y.toFixed(2)], ...extra });
    const have = (id) => CREATURES.find((c) => c.id === id).day <= day;
    const flock = rng.range(40, 170);
    const nPipers = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < nPipers; i++) beast('sandpiper', flock + i * 1.6 + rng() * 1.2, waterline(seaNow) - 3);
    for (let i = 0; i < 2; i++) { const s = spot(BEACH.minY + 2, wrackY + 1, 20, 200); beast('gull', s.x, s.y); }
    if (rng() < 0.75) { const s = spot(wrackY + 3, lowY - 1, 30, 200); beast('crab', s.x, s.y); }
    if (have('jelly') && rng() < (storm ? 0.85 : 0.3)) { const s = spot(wrackY + 2, lowY - 1, 30, 200); beast('jelly', s.x, s.y); }
    // pool creatures: each in its own pool
    const order = [0, 1, 2].map((k) => (k * 2 + day) % pools.length);
    beast('starfish', pools[order[0]].x + 0.3, pools[order[0]].y - 0.2, { pool: order[0] });
    beast('hermit', pools[order[1]].x - 0.4, pools[order[1]].y + 0.3, { pool: order[1] });
    if (have('anemone')) beast('anemone', pools[order[2]].x, pools[order[2]].y + 0.4, { pool: order[2] });
    if (have('seal') && (rng() < 0.55 || day === 3)) beast('seal', SEAL_ROCK.x, SEAL_ROCK.y);

    return { weather, tidePhase, items, animals, uid, wrackY: +wrackY.toFixed(2), groundAtDoor: ground(BEACH.door.x, BEACH.door.y) };
}
