// The deck generator. Pure: a deck number and a seed always rebuild the same deck.
//
// A deck is one rectangle cut up by walls one tile thick (a BSP with corridor cuts), so every tile inside the hull is a
// room, a wall between two rooms or a door: there is no dead space to fill. Some rooms on the rim are cut away to give
// the hull a shape. Rooms are grouped into zones; the doors between zone i and zone j (i < j) need keycard j, which is
// always placed in a zone you can already reach. `proveDeck` replays that logic on the finished deck with the mech's
// own footprint (3x3 clear tiles) and is run on every deck the game makes, not only in the tests.

import { makeRng, childSeed, shuffle } from '../../../lib/core/rng.js';
import { isBossDeck, sectorOf, FINAL_DECK } from '../config.js';
import { ENEMIES, GRUNTS, BOSS_FOR } from './data/enemies.js';
import { LOGS } from './data/story.js';

export const VOID = 0, FLOOR = 1, WALL = 2, DOOR = 3, BLOCK = 4;      // BLOCK: machinery standing on the floor
export const HAZ = { NONE: 0, POOL: 1, SHOCK: 2 };
export const KEY_NAMES = { 1: 'blue', 2: 'yellow', 3: 'red', 4: 'gold' };
export const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const MINR = 8, WALLT = 1;

export const deckSize = (deck) => (isBossDeck(deck)
    ? { w: Math.min(76, 52 + deck * 2), h: Math.min(58, 40 + deck) }
    : { w: Math.min(92, 53 + deck * 3), h: Math.min(68, 40 + deck * 2) });

export const lockCount = (deck) => (deck <= 1 ? 1 : deck <= 5 ? 2 : 3);

/** Make deck `deck` of the run `seed`. Tries again (a different child seed) until the proof holds. */
/** Every job comes round once in the first twelve decks, in an order the seed decides. */
export function jobFor(seed, deck) {
    if (deck === 1) return 'power'; if (deck === 2) return 'purge';
    const lap = Math.floor((deck - 1) / 12), rng = makeRng(childSeed(seed, 9000 + lap), { hashSeed: true }), bag = shuffle(['hold', 'haul', 'hunt', 'rescue', 'data', rng() < 0.5 ? 'power' : 'purge', 'hunt', 'hold'].slice(0, lap ? 8 : 6), rng);
    const n = ((deck - 1) % 12) + 1, i = Math.floor((n - 1) / 3) * 2 + ((n - 1) % 3) - (lap ? 0 : 2);
    return bag[i % bag.length];
}
export function makeDeck(seed, deck, alert = 0) {
    let last = null;
    for (let t = 0; t < 80; t++) {
        const L = attempt(makeRng(childSeed(childSeed(seed, deck), t), { hashSeed: true }), deck, jobFor(seed, deck), alert);
        if (!L) continue;
        const p = proveDeck(L);
        if (p.ok) { L.tries = t + 1; return L; }
        last = p;
    }
    throw new Error(`no provable deck for seed ${seed}, deck ${deck}: ${last ? last.why : 'layout'}`);
}

// ------------------------------------------------------------------ layout
function cut(rng, x, y, w, h, depth, out, hall) {
    const canX = w >= MINR * 2 + WALLT, canY = h >= MINR * 2 + WALLT;
    const big = Math.max(w, h);
    if ((!canX && !canY) || (big <= 15 && (w * h <= 170 || rng() < 0.35))) { out.push({ x, y, w, h, hall: false }); return; }
    const vert = canX && (!canY || (w > h * 1.15 ? true : h > w * 1.15 ? false : rng() < 0.5));
    const len = vert ? w : h;
    // the first cuts lay corridors: a strip five tiles wide with rooms on both sides
    if (depth < hall && len >= MINR * 2 + 5 + 2 * WALLT + 4) {
        const cw = 5, a = MINR + rng.int(1, len - cw - 2 * WALLT - 2 * MINR - 1);
        if (vert) {
            cut(rng, x, y, a, h, depth + 1, out, hall);
            out.push({ x: x + a + 1, y, w: cw, h, hall: true });
            cut(rng, x + a + cw + 2, y, w - a - cw - 2, h, depth + 1, out, hall);
        } else {
            cut(rng, x, y, w, a, depth + 1, out, hall);
            out.push({ x, y: y + a + 1, w, h: cw, hall: true });
            cut(rng, x, y + a + cw + 2, w, h - a - cw - 2, depth + 1, out, hall);
        }
        return;
    }
    const a = MINR + rng.int(0, len - WALLT - 2 * MINR);
    if (vert) { cut(rng, x, y, a, h, depth + 1, out, hall); cut(rng, x + a + 1, y, w - a - 1, h, depth + 1, out, hall); }
    else { cut(rng, x, y, w, a, depth + 1, out, hall); cut(rng, x, y + a + 1, w, h - a - 1, depth + 1, out, hall); }
}

function connected(ids, adj, skip = -1) {
    const set = ids.filter((i) => i !== skip);
    if (!set.length) return true;
    const ok = new Set(set), seen = new Set([set[0]]), q = [set[0]];
    while (q.length) for (const n of adj[q.pop()]) if (ok.has(n.to) && !seen.has(n.to)) { seen.add(n.to); q.push(n.to); }
    return seen.size === set.length;
}

function attempt(rng, deck, kind, alert) {
    const boss = isBossDeck(deck), S = deckSize(deck);
    const W = S.w, H = S.h, sector = sectorOf(deck);
    let rects = [];
    if (boss) {
        // an arena along one side, ordinary decks beside it
        const aw = 25, ah = Math.min(H - 2, 23), left = rng() < 0.5, ay = rng.int(1, Math.max(1, H - 1 - ah));
        const ax = left ? 1 : W - 1 - aw;
        rects.push({ x: ax, y: ay, w: aw, h: ah, arena: true });
        const spare = [[1, ay - 2], [ay + ah + 1, H - 1 - (ay + ah + 1)]];
        for (const [y, h] of spare) if (h >= MINR) cut(rng, ax, y, aw, h, 9, rects, 0);
        const rx = left ? ax + aw + 1 : 1, rw = W - 2 - aw - 1;
        cut(rng, rx, 1, rw, H - 2, 0, rects, 1);
    } else cut(rng, 1, 1, W - 2, H - 2, 0, rects, deck > 4 ? 2 : 1);

    // who touches whom, and where a three-wide door would fit
    const share = (a, b) => {
        const spots = [];
        for (const [p, q] of [[a, b], [b, a]]) {
            if (p.x + p.w + 1 === q.x) {
                const y0 = Math.max(p.y, q.y), y1 = Math.min(p.y + p.h, q.y + q.h);
                for (let y = y0 + 1; y <= y1 - 4; y++) spots.push({ x: p.x + p.w, y, v: true });
            }
            if (p.y + p.h + 1 === q.y) {
                const x0 = Math.max(p.x, q.x), x1 = Math.min(p.x + p.w, q.x + q.w);
                for (let x = x0 + 1; x <= x1 - 4; x++) spots.push({ x, y: p.y + p.h, v: false });
            }
        }
        return spots;
    };
    const build = () => rects.map((a, i) => rects.map((b, j) => ({ to: j, spots: i === j ? [] : share(a, b) })).filter((e) => e.spots.length));
    let adj = build();
    if (!connected(rects.map((_, i) => i), adj)) return null;

    // cut away a few rim rooms, so the hull is not a plain box; never one that others depend on
    const rim = (r) => (r.x === 1 || r.x + r.w === W - 1) && (r.y === 1 || r.y + r.h === H - 1);
    let drop = Math.floor(rects.length * 0.12);
    for (const r of shuffle(rects.filter((q) => rim(q) && !q.hall && !q.arena), rng)) {
        if (drop <= 0) break;
        const i = rects.indexOf(r);
        if (!connected(rects.map((_, k) => k), adj, i)) continue;
        rects.splice(i, 1); adj = build(); drop--;
    }
    const n = rects.length;
    if (n < (boss ? 7 : 9)) return null;
    const ids = rects.map((_, i) => i);
    const dist = (from) => { const d = Array(n).fill(-1); d[from] = 0; const q = [from]; while (q.length) { const c = q.shift(); for (const e of adj[c]) if (d[e.to] < 0) { d[e.to] = d[c] + 1; q.push(e.to); } } return d; };

    // the start: a room near the edge, as far as can be from the arena
    let start, exit = -1;
    const plain = ids.filter((i) => !rects[i].hall && !rects[i].arena);
    if (boss) {
        const ar = rects.findIndex((r) => r.arena), d = dist(ar), far = Math.max(...plain.map((i) => d[i]));
        start = rng.pick(plain.filter((i) => d[i] >= far - 1)); exit = ar;
    } else start = rng.pick(plain.filter((i) => rects[i].x === 1 || rects[i].y === 1 || rects[i].x + rects[i].w === W - 1 || rects[i].y + rects[i].h === H - 1));

    // zones
    const K = Math.min(lockCount(deck), Math.floor(n / 4));
    const zone = Array(n).fill(-1);
    const dStart = dist(start);
    zone[start] = 0;
    const want = [Math.ceil(n * (K === 1 ? 0.55 : 0.4))];
    for (let k = 1; k <= K; k++) want.push(Math.ceil((n - want[0]) / K));
    for (let k = 0; k <= K; k++) {
        if (k > 0) {
            const front = ids.filter((i) => zone[i] < 0 && adj[i].some((e) => zone[e.to] >= 0) && !(boss && i === exit && k < K));
            if (!front.length) return null;
            const deep = Math.max(...front.map((i) => dStart[i]));
            zone[rng.pick(front.filter((i) => dStart[i] >= deep - 1))] = k;
        }
        for (let c = zone.filter((z) => z === k).length; c < want[k]; c++) {
            const grow = ids.filter((i) => zone[i] < 0 && adj[i].some((e) => zone[e.to] === k) && !(boss && i === exit));
            if (!grow.length) break;
            const near = Math.min(...grow.map((i) => dStart[i]));
            zone[rng.pick(k === 0 ? grow.filter((i) => dStart[i] <= near + 1) : grow)] = k;
        }
    }
    if (boss && zone[exit] < 0) zone[exit] = K;
    for (let guard = 0; guard < n && zone.includes(-1); guard++) for (const i of shuffle([...ids], rng)) if (zone[i] < 0) {
        const nb = adj[i].filter((e) => zone[e.to] >= 0 && !(boss && e.to === exit)); if (nb.length) zone[i] = zone[rng.pick(nb).to];
    }
    if (zone.includes(-1)) return null;
    if (boss && zone[exit] !== K) return null;
    const inZone = (k) => ids.filter((i) => zone[i] === k);
    for (let k = 0; k <= K; k++) if (!inZone(k).length || !connected(inZone(k), adj)) return null;

    // the exit lift: deep in the last zone
    if (!boss) {
        const cand = inZone(K).filter((i) => !rects[i].hall && i !== start);
        if (!cand.length) return null;
        const far = Math.max(...cand.map((i) => dStart[i]));
        exit = rng.pick(cand.filter((i) => dStart[i] >= far - 1));
    }

    // side rooms: a gold vault and a cracked-wall cache, each hanging off one door
    const role = Array(n).fill(null);
    role[start] = 'start'; role[exit] = boss ? 'arena' : 'exit';
    const side = [];
    const sideRoom = (r) => {
        const cand = shuffle(ids.filter((i) => !role[i] && !rects[i].hall && !side.includes(i)), rng);
        for (const i of cand) {
            const mates = inZone(zone[i]).filter((j) => !side.includes(j));
            if (mates.length < 3 || !connected(mates, adj, i)) continue;
            const nb = adj[i].filter((e) => zone[e.to] === zone[i] && !side.includes(e.to) && e.to !== start && !(boss && e.to === exit));
            if (!nb.length) continue;
            side.push(i); role[i] = r; return { i, via: rng.pick(nb) };
        }
        return null;
    };
    const hang = [];
    if (deck >= 2) { const v = sideRoom('vault'); if (v) hang.push({ ...v, lock: 4 }); }
    if (deck >= 2 && rng() < 0.75) { const s = sideRoom('cache'); if (s) hang.push({ ...s, lock: 9 }); }

    // doors: a spanning tree in every zone, loops on top, and locked doors between zones
    const doors = [];
    const has = (a, b) => doors.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
    const addDoor = (a, e, lock) => {
        if (has(a, e.to)) return;
        const clear = e.spots.filter((s) => doors.every((d) => Math.abs(d.x - s.x) + Math.abs(d.y - s.y) > 4));
        const s = clear.length ? clear[Math.floor(clear.length / 2 + (rng() - 0.5) * clear.length * 0.7)] : null;
        if (!s) return;
        doors.push({ id: doors.length, a, b: e.to, x: s.x, y: s.y, v: s.v, lock });
    };
    for (let k = 0; k <= K; k++) {
        const mates = inZone(k).filter((i) => !side.includes(i));
        if (!connected(mates, adj)) return null;
        const seen = new Set([mates[0]]);
        while (seen.size < mates.length) {
            const opts = [];
            for (const i of seen) for (const e of adj[i]) if (mates.includes(e.to) && !seen.has(e.to)) opts.push([i, e]);
            const [i, e] = rng.pick(opts);
            const before = doors.length; addDoor(i, e, 0);
            if (doors.length === before) return null;
            seen.add(e.to);
        }
        for (const i of mates) for (const e of adj[i]) if (i < e.to && mates.includes(e.to) && rng() < 0.42 && !(boss && (i === exit || e.to === exit))) addDoor(i, e, 0);
    }
    for (let k = 1; k <= K; k++) {
        const opts = [];
        for (const i of inZone(k)) if (!side.includes(i)) for (const e of adj[i]) if (zone[e.to] < k && !side.includes(e.to) && !(e.to === start)) opts.push([i, e]);
        if (!opts.length) return null;
        const c = doors.length;
        for (const [i, e] of shuffle(opts, rng).slice(0, boss && inZone(k).includes(exit) ? 1 : 1 + rng.int(0, 1))) addDoor(i, e, k);
        if (doors.length === c) return null;
    }
    for (const h of hang) { const c = doors.length; addDoor(h.i, h.via, h.lock); if (doors.length === c) return null; }

    // ---------------------------------------------------------------- paint the tiles
    const tile = new Array(W * H).fill(VOID), roomAt = new Array(W * H).fill(-1), haz = new Array(W * H).fill(0);
    const at = (x, y) => y * W + x;
    rects.forEach((r, i) => {
        for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
            const inside = x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
            if (inside) { tile[at(x, y)] = FLOOR; roomAt[at(x, y)] = i; } else if (tile[at(x, y)] === VOID) tile[at(x, y)] = WALL;
        }
    });
    for (const d of doors) for (let k = 0; k < 3; k++) tile[d.v ? at(d.x, d.y + k) : at(d.x + k, d.y)] = DOOR;

    // tiles nothing may stand on: in front of doors
    const keep = new Uint8Array(W * H);
    for (const d of doors) for (let k = -1; k < 4; k++) for (let s = -3; s <= 3; s++) {
        const x = d.v ? d.x + s : d.x + k, y = d.v ? d.y + k : d.y + s;
        if (x >= 0 && y >= 0 && x < W && y < H) keep[at(x, y)] = 1;
    }

    const rooms = rects.map((r, i) => ({ id: i, x: r.x, y: r.y, w: r.w, h: r.h, hall: !!r.hall, zone: zone[i], role: role[i], deg: doors.filter((d) => d.a === i || d.b === i).length }));
    const L = { deck, sector, W, H, tile, roomAt, haz, rooms, doors, objs: [], foes: [], blocks: [], K, start, exit, boss: boss ? BOSS_FOR(deck) : null, objective: null };
    let oid = 1;
    const used = new Uint8Array(W * H);
    const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && tile[at(x, y)] === FLOOR && !used[at(x, y)] && !keep[at(x, y)] && !haz[at(x, y)];
    const put = (k, x, y, room, extra = {}) => {
        const o = { id: oid++, k, x: x + 0.5, y: y + 0.5, room, ...extra };
        L.objs.push(o); used[at(x, y)] = 1; return o;
    };
    // a free tile in a room; `edge` 1 hugs the walls, -1 stays off them; pad keeps other things away
    const spot = (r, { edge = 0, pad = 0, tries = 60 } = {}) => {
        for (let t = 0; t < tries; t++) {
            const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1);
            const e = Math.min(x - r.x, y - r.y, r.x + r.w - 1 - x, r.y + r.h - 1 - y);
            if (edge > 0 && e > 0) continue;
            if (edge < 0 && e < 2) continue;
            let ok = true;
            for (let dy = -pad; dy <= pad && ok; dy++) for (let dx = -pad; dx <= pad; dx++) if (!free(x + dx, y + dy) && !(tile[at(x + dx, y + dy)] === WALL && edge > 0)) { ok = false; break; }
            if (ok) return [x, y];
        }
        return null;
    };
    const mid = (r) => {      // the free tile nearest the middle with clear ground round it
        const cx = Math.floor(r.x + r.w / 2), cy = Math.floor(r.y + r.h / 2);
        for (let rad = 0; rad < 7; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
            const x = cx + dx, y = cy + dy;
            if (x < r.x + 1 || y < r.y + 1 || x > r.x + r.w - 2 || y > r.y + r.h - 2) continue;
            if (free(x, y)) return [x, y];
        }
        return null;
    };
    function place(r, px, py, ww, hh, s, kind) {
        for (let yy = py - 3; yy < py + hh + 3; yy++) for (let xx = px - 3; xx < px + ww + 3; xx++) {
            const inside = xx >= px && yy >= py && xx < px + ww && yy < py + hh;
            if (inside) { if (!free(xx, yy)) return false; } else if (xx >= 0 && yy >= 0 && xx < W && yy < H && (tile[at(xx, yy)] === BLOCK)) return false;
        }
        for (let yy = py; yy < py + hh; yy++) for (let xx = px; xx < px + ww; xx++) { tile[at(xx, yy)] = BLOCK; used[at(xx, yy)] = 1; }
        L.blocks.push({ x: px, y: py, w: ww, h: hh, kind, side: s, room: r.id });
        return true;
    }
    function corner(r) {
        const w = rng.int(4, Math.floor(r.w * 0.45)), h = rng.int(3, Math.floor(r.h * 0.42)), q = shuffle([0, 1, 2, 3], rng);
        for (const c of q) if (place(r, c & 1 ? r.x + r.w - w : r.x, c & 2 ? r.y + r.h - h : r.y, w, h, 5, 'plant')) return;
    }
    // machinery: a w x h block. Never leaves a gap too narrow for the mech.
    const block = (r, w, h, kind, wall) => {
        for (let t = 0; t < 30; t++) {
            let x, y;
            if (wall) {
                const s = rng.int(0, 3), ww = s < 2 ? w : h, hh = s < 2 ? h : w;
                if (ww > r.w - 4 || hh > r.h - 4) continue;
                x = s === 2 ? r.x : s === 3 ? r.x + r.w - ww : rng.int(r.x, r.x + r.w - ww);
                y = s === 0 ? r.y : s === 1 ? r.y + r.h - hh : rng.int(r.y, r.y + r.h - hh);
                // flush in a corner is fine; one or two tiles from it is a trap
                const gx = Math.min(x - r.x, r.x + r.w - ww - x), gy = Math.min(y - r.y, r.y + r.h - hh - y);
                if ((gx > 0 && gx < 3) || (gy > 0 && gy < 3)) continue;
                if (place(r, x, y, ww, hh, s, kind)) return true;
            } else {
                if (r.w < w + 8 || r.h < h + 8) return false;
                x = rng.int(r.x + 4, r.x + r.w - w - 4); y = rng.int(r.y + 4, r.y + r.h - h - 4);
                if (place(r, x, y, w, h, 4, kind)) return true;
            }
        }
        return false;
    };

    // ---------------------------------------------------------------- roles
    const open = shuffle(rooms.filter((r) => !r.role && !r.hall), rng);
    const take = (test = () => true) => { const i = open.findIndex(test); return i < 0 ? null : open.splice(i, 1)[0]; };

    // keycards first: key k in a zone before k, as deep as possible
    const keyRooms = [];
    for (let k = 1; k <= K; k++) {
        const cand = open.filter((r) => r.zone < k);
        if (!cand.length) return null;
        const best = Math.max(...cand.map((r) => r.zone * 100 + dStart[r.id]));
        const r = rng.pick(cand.filter((q) => q.zone * 100 + dStart[q.id] >= best - 2));
        open.splice(open.indexOf(r), 1);
        r.role = 'keyroom'; r.key = k; keyRooms.push(r);
    }
    // the job
    if (boss) L.objective = { kind: 'boss', n: 1, done: 0 };
    else {
        const count = kind === 'hold' ? 0 : deck === 1 || kind === 'hunt' || kind === 'haul' ? 2 : Math.min(3, 2 + Math.floor(deck / 4));
        L.objective = { kind, n: 0, done: 0 };
        for (let c = 0; c < count; c++) {
            const r = (c === 0 && take((q) => q.zone === K)) || (c === 1 && take((q) => q.zone === 0)) || take();
            if (!r) break;
            r.role = { power: 'generator', purge: 'hive', rescue: 'refuge', data: 'archive', haul: 'depot', hunt: 'den' }[kind]; r.job = true; L.objective.n++;
        }
        if (kind === 'hold') L.objective.n = 1;
        if (!L.objective.n) return null;
    }
    // the rest: one of each useful thing, then flavour
    const pool = ['medbay', 'armory', 'fab', ...(deck >= 2 ? ['ambush', 'hive'] : []), ...(deck >= 3 ? ['hazard'] : []), 'storage', 'quarters', 'lab', 'storage', ...(deck >= 5 ? ['ambush', 'hazard'] : []), 'quarters', 'storage', 'lab', 'hazard', 'quarters', 'hive', 'storage', 'ambush'];
    for (const kind of pool) {
        if (!open.length) break;
        const r = take((q) => kind !== 'ambush' || (q.w >= 10 && q.h >= 9)); if (r) r.role = kind;
    }
    for (const r of open) r.role = rng.pick(['storage', 'quarters', 'lab']);
    for (const r of rooms) if (r.hall) r.role = 'hall';

    // the gold key hangs on a warden, in an ordinary room
    const vault = rooms.find((r) => r.role === 'vault');
    let warden = null;
    if (vault) {
        warden = rng.pick(rooms.filter((r) => ['storage', 'quarters', 'lab', 'hall', 'hazard', 'armory'].includes(r.role) && r.id !== vault.id));
        if (!warden) return null;
        warden.warden = true;
    }

    // ---------------------------------------------------------------- furnish
    const MACH = [
        { wall: [['bunk', 4, 2], ['galley', 5, 2], ['washer', 3, 2], ['lockers', 5, 1]], isle: [['table', 3, 2], ['planter', 2, 2], ['pillar', 2, 2]] },
        { wall: [['furnace', 4, 3], ['pipes', 6, 1], ['press', 3, 2], ['lockers', 4, 1]], isle: [['crucible', 3, 3], ['pillar', 2, 2], ['conveyor', 5, 2]] },
        { wall: [['console', 4, 1], ['specimen', 5, 2], ['freezer', 3, 2], ['pipes', 5, 1]], isle: [['centrifuge', 3, 3], ['table', 4, 2], ['pillar', 2, 2]] },
        { wall: [['ribs', 5, 2], ['eggs', 4, 2], ['pipes', 5, 1], ['ribs', 4, 1]], isle: [['stalagmite', 2, 2], ['eggs', 3, 3], ['pillar', 2, 2]] },
    ][sector];
    for (const r of rooms) {
        const area = r.w * r.h;
        if (r.role === 'start' || r.role === 'exit') {
            const m = mid(r); if (!m) return null;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keep[at(m[0] + dx, m[1] + dy)] = 1;
            const o = { id: oid++, k: r.role === 'start' ? 'liftup' : 'lift', x: m[0] + 0.5, y: m[1] + 0.5, room: r.id };
            L.objs.push(o);
            // what the lift itself needs stands beside it, flush with the floor
            const job = r.role === 'exit' && { hold: 'beacon', haul: 'socket' }[L.objective.kind];
            if (job) { const c = [[3, 0], [-3, 0], [0, 3], [0, -3]].find(([dx, dy]) => { const x = m[0] + dx, y = m[1] + dy; return x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1 && tile[at(x, y)] === FLOOR; }); if (!c) return null; const i = at(m[0] + c[0], m[1] + c[1]); used[i] = 1; L.objs.push({ id: oid++, k: job, x: m[0] + c[0] + 0.5, y: m[1] + c[1] + 0.5, room: r.id, job: true }); }
        }
        if (r.role === 'arena') {
            // four pillars to hide behind, a lift at the back that opens when the boss is dead
            for (const [px, py] of [[5, 5], [r.w - 7, 5], [5, r.h - 7], [r.w - 7, r.h - 7]]) {
                for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) { if (!free(r.x + px + xx, r.y + py + yy)) return null; }
                for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) { tile[at(r.x + px + xx, r.y + py + yy)] = BLOCK; used[at(r.x + px + xx, r.y + py + yy)] = 1; }
                L.blocks.push({ x: r.x + px, y: r.y + py, w: 2, h: 2, kind: 'pillar', side: 4, room: r.id });
            }
            const m = mid(r); if (!m) return null;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keep[at(m[0] + dx, m[1] + dy)] = 1;
            L.objs.push({ id: oid++, k: 'lift', x: m[0] + 0.5, y: m[1] + 0.5, room: r.id });
            continue;
        }
        // the thing the room is for goes in before the furniture
        const M = mid(r), core = (k, extra) => { if (!M) return null; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keep[at(M[0] + dx, M[1] + dy)] = 1; keep[at(M[0], M[1])] = 0; const o = put(k, M[0], M[1], r.id, extra); keep[at(M[0], M[1])] = 1; return o; };
        let okRoom = true;
        if (r.role === 'keyroom') okRoom = !!core('key', { key: r.key });
        else if (r.role === 'generator') okRoom = !!core('gen', { job: true });
        else if (r.role === 'refuge') okRoom = !!core('pod', { job: true, who: rng.int(0, 11) });
        else if (r.role === 'depot') okRoom = !!core('fuel', { job: true });
        else if (r.role === 'den') { okRoom = !!M; if (M) L.foes.push({ k: deck < 4 ? 'lurker' : rng.pick(deck < 7 ? ['lurker', 'brute'] : ['lurker', 'brute', 'stalker']), x: M[0] + 0.5, y: M[1] + 0.5, room: r.id, job: true, alpha: true }); }
        else if (r.role === 'archive') okRoom = !!core('archive', { job: true });
        else if (r.role === 'hive') { okRoom = !!M; if (M) { L.foes.push({ k: 'nest', x: M[0] + 0.5, y: M[1] + 0.5, room: r.id, job: !!r.job }); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keep[at(M[0] + dx, M[1] + dy)] = 1; } }
        else if (r.role === 'medbay') okRoom = !!core('med', {});
        else if (r.role === 'fab') okRoom = !!core('fab', {});
        else if (r.role === 'armory') okRoom = !!core('gun', { roll: rng() });
        else if (r.role === 'ambush') okRoom = !!core('chest', { tier: 2, bait: true });
        else if (r.role === 'vault') { okRoom = !!core('chest', { tier: 3 }); for (let c = 0; c < 3; c++) { const s = spot(r, { edge: -1, pad: 1 }); if (s) put('chest', s[0], s[1], r.id, { tier: 2 }); } }
        else if (r.role === 'cache') { okRoom = !!core('chest', { tier: 2 }); for (let c = 0; c < 4; c++) { const s = spot(r, { pad: 0 }); if (s) put('crate', s[0], s[1], r.id, {}); } }
        if (!okRoom) return null;

        // hazards: pools that never close off the room, or a shock floor that breathes
        if (r.role === 'hazard') {
            if (rng() < 0.5) for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) { if (((x >> 1) + (y >> 1)) % 2 === 0) haz[at(x, y)] = HAZ.SHOCK; }
            else for (let c = 0; c < 2 + Math.floor(area / 70); c++) pool2(r);
            const m = mid2(r); if (m) put('chest', m[0], m[1], r.id, { tier: 1 });
        } else if (deck >= 2 && !['start', 'exit', 'medbay', 'fab', 'keyroom'].includes(r.role) && rng() < 0.12 + deck * 0.012) pool2(r);

        // a corner filled in: the room turns into an L
        if (!r.hall && r.w >= 12 && r.h >= 11 && !['start', 'exit', 'vault', 'cache'].includes(r.role) && rng() < 0.42) corner(r);
        // machinery against the walls, and an island in a big room
        const nWall = r.hall ? 0 : Math.max(1, Math.floor(area / 62));
        for (let c = 0; c < nWall; c++) { const m = rng.pick(MACH.wall); block(r, m[1], m[2], m[0], true); }
        if (!r.hall && area > 150 && !M2(r)) { const m = rng.pick(MACH.isle); block(r, m[1], m[2], m[0], false); }

        // crates, barrels, lockers, chests
        const crates = { storage: area / 13, hall: area / 34, start: 2, exit: 2, armory: 3, quarters: area / 45, vault: 0, cache: 0, arena: 0 }[r.role] ?? area / 38;
        for (let c = 0; c < crates; c++) {
            const s = spot(r, { edge: r.role === 'storage' ? 0 : rng() < 0.7 ? 1 : 0 }); if (!s) continue;
            const k = rng() < (r.role === 'start' ? 0 : 0.34) ? 'barrel' : 'crate';
            put(k, s[0], s[1], r.id);
            if (rng() < 0.5) for (const [dx, dy] of shuffle([...D4], rng)) if (free(s[0] + dx, s[1] + dy) && roomAt[at(s[0] + dx, s[1] + dy)] === r.id) { put(rng() < 0.3 && r.role !== 'start' ? 'barrel' : 'crate', s[0] + dx, s[1] + dy, r.id); break; }
        }
        if (r.role === 'armory' || r.role === 'storage' || (r.role === 'start' && deck > 1) || rng() < 0.24) { const s = spot(r, { edge: 1 }); if (s) put('locker', s[0], s[1], r.id); }
        if (r.role === 'quarters') for (let c = 0; c < 2; c++) { const s = spot(r, { edge: 1 }); if (s) put('footlocker', s[0], s[1], r.id); }
        if (r.role === 'lab') for (let c = 0; c < 2 + Math.floor(area / 80); c++) { const s = spot(r, { edge: -1, pad: 1 }); if (s) put('tank', s[0], s[1], r.id, { live: rng() < 0.4 && deck > 1 }); }
        if (r.role === 'quarters' || r.role === 'lab' || r.role === 'archive') { const s = spot(r, { edge: 1 }); if (s) put('log', s[0], s[1], r.id, { log: -1 }); }
    }
    const logs = L.objs.filter((o) => o.k === 'log');
    const mine = LOGS.map((q, i) => (q.sector === sector ? i : -1)).filter((i) => i >= 0);
    shuffle(mine, rng);
    logs.forEach((o, i) => { if (i < mine.length) o.log = mine[i]; else o.k = 'footlocker'; });

    // ---------------------------------------------------------------- xenos
    const kinds = GRUNTS.filter((k) => ENEMIES[k].deck <= deck);
    const wt = (k) => (k === 'skitter' ? 4.4 : k === 'spitter' ? 1.7 : k === 'watcher' ? 0.5 : k === 'weaver' ? 0.6 : 1);
    const heat = { start: 0, exit: 0.8, medbay: 0.35, fab: 0.35, vault: 0.5, cache: 0.3, ambush: 0, hive: 0.75, storage: 1.1, keyroom: 1.35, generator: 0.9, refuge: 1, archive: 1.1, hall: 0.8, armory: 1.1, arena: 0.12, depot: 1, den: 0.45 };
    for (const r of rooms) {
        const h = heat[r.role] ?? 1;
        let budget = Math.min(48, (3.2 + r.w * r.h * 0.042) * (0.98 + deck * 0.112) * h * (alert >= 1 ? 1.25 : 1));
        if (h > 0 && deck === 1 && dStart[r.id] <= 1) budget *= 0.6;
        const picks = [];
        const lead = rng.pick(kinds);
        for (let g = 0; g < 60 && budget >= 1; g++) {
            let tot = 0; const w = kinds.map((k) => { const v = ENEMIES[k].cost <= budget ? wt(k) * (k === lead ? 2.4 : 1) : 0; tot += v; return v; });
            if (!tot) break;
            let q = rng() * tot, i = 0; while ((q -= w[i]) > 0) i++;
            if (kinds[i] === 'weaver' && picks.includes('weaver')) continue;
            picks.push(kinds[i]); budget -= ENEMIES[kinds[i]].cost;
        }
        for (const k of picks) {
            const s = spot(r, { edge: k === 'watcher' ? 1 : k === 'brute' ? -1 : 0, pad: k === 'brute' ? 1 : 0 }) || spot(r);
            if (s) { L.foes.push({ k, x: s[0] + 0.5, y: s[1] + 0.5, room: r.id }); if (k === 'watcher') used[at(s[0], s[1])] = 1; }
        }
        if (r.warden) { const s = spot(r, { edge: -1 }) || spot(r); if (!s) return null; L.foes.push({ k: deck >= 4 ? 'brute' : deck >= 2 ? 'lurker' : 'spitter', x: s[0] + 0.5, y: s[1] + 0.5, room: r.id, warden: true }); }
        // no empty rooms: something to find in every one
        if (!['start', 'exit'].includes(r.role) && !L.objs.some((o) => o.room === r.id) && !L.foes.some((f) => f.room === r.id)) { const s = spot(r); if (!s) return null; put('crate', s[0], s[1], r.id); }
    }
    if (boss) { const r = rooms[exit]; L.foes.push({ k: L.boss, x: r.x + r.w / 2, y: r.y + r.h / 2 - 0.5, room: exit, boss: true }); }
    return L;

    function M2(r) { return ['start', 'exit', 'keyroom', 'generator', 'refuge', 'archive', 'depot', 'den', 'hive', 'medbay', 'fab', 'armory', 'ambush', 'vault', 'cache'].includes(r.role); }
    function mid2(r) { const m = mid(r); return m; }
    function pool2(r) {
        if (r.w < 8 || r.h < 8) return;
        const px = rng.int(r.x + 3, r.x + r.w - 5), py = rng.int(r.y + 3, r.y + r.h - 5);
        for (let yy = py; yy < py + 2; yy++) for (let xx = px; xx < px + 2 + rng.int(0, 1); xx++) if (free(xx, yy)) haz[at(xx, yy)] = HAZ.POOL;
    }
}

// ------------------------------------------------------------------ the proof
/** Can the mech's footprint stand on this tile centre? (3x3 clear.) Locked doors count as open here. */
export function navGrid(L) {
    const { W, H, tile } = L, nav = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        let ok = 1;
        for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) { const t = tile[(y + dy) * W + x + dx]; if (t !== FLOOR && t !== DOOR) { ok = 0; break; } }
        nav[y * W + x] = ok;
    }
    // the middle tile of a door: its two neighbours are door tiles and the walls beside them are fine
    for (const d of L.doors) { nav[d.v ? (d.y + 1) * W + d.x : d.y * W + d.x + 1] = 1; if (d.v) { nav[(d.y + 1) * W + d.x - 1] = 1; nav[(d.y + 1) * W + d.x + 1] = 1; } else { nav[(d.y - 1) * W + d.x + 1] = 1; nav[(d.y + 1) * W + d.x + 1] = 1; } }
    return nav;
}

const FIXED = ['gen', 'pod', 'archive', 'med', 'fab', 'gun', 'chest'];
/** Walk the deck as a player would: reach, take the keys in reach, open what they open, repeat. Nothing optional is needed. */
export function proveDeck(L) {
    const { W, H, tile, roomAt } = L, nav = navGrid(L), fail = (why) => ({ ok: false, why });
    // fixtures stand in the way too: nobody should have to squeeze past a generator to cross a room
    for (const o of L.objs) if (FIXED.includes(o.k)) { const c = Math.floor(o.y) * W + Math.floor(o.x); for (const n of [c, c + 1, c - 1, c + W, c - W]) nav[n] = 0; }
    const startObj = L.objs.find((o) => o.k === 'liftup'), idx = (o) => Math.floor(o.y) * W + Math.floor(o.x);
    if (!startObj) return fail('no start');
    const doorAt = new Map();
    for (const d of L.doors) for (let k = 0; k < 3; k++) doorAt.set(d.v ? (d.y + k) * W + d.x : d.y * W + d.x + k, d);
    const walk = (keys, cracked) => {
        const seen = new Uint8Array(W * H), q = [idx(startObj)]; seen[q[0]] = 1;
        while (q.length) {
            const c = q.pop();
            for (const [dx, dy] of D4) {
                const n = c + dx + dy * W;
                if (seen[n] || !nav[n]) continue;
                const d = doorAt.get(n);
                if (d && d.lock && !(d.lock === 9 ? cracked : keys.has(d.lock))) continue;
                seen[n] = 1; q.push(n);
            }
        }
        return seen;
    };
    const near = (seen, o) => { const cx = Math.floor(o.x), cy = Math.floor(o.y); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (seen[(cy + dy) * W + cx + dx] && roomAt[(cy + dy) * W + cx + dx] === o.room && Math.hypot(dx, dy) <= 2) return true; return false; };
    // 1. keycards, in any order they can be reached, without the gold key or explosives
    const keys = new Set(); let seen = walk(keys, false), order = [];
    for (let more = true; more;) {
        more = false;
        for (const o of L.objs) if (o.k === 'key' && !keys.has(o.key) && near(seen, o)) { keys.add(o.key); order.push(o.key); more = true; }
        if (more) seen = walk(keys, false);
    }
    if (keys.size !== L.K) return fail('a keycard is out of reach');
    // 2. the lift and every part of the job, with the coloured cards only
    const lift = L.objs.find((o) => o.k === 'lift');
    if (!lift || !near(seen, lift)) return fail('the lift is out of reach');
    for (const o of L.objs) if (o.job && !near(seen, o)) return fail('a job is out of reach');
    for (const f of L.foes) if ((f.job || f.boss || f.warden || f.k === 'nest') && !near(seen, f)) return fail(`${f.k} is out of reach`);
    // 3. each card matters: without card k some of the deck stays shut
    for (const k of keys) { const s = walk(new Set([...keys].filter((q) => q !== k)), false); let a = 0, b = 0; for (let i = 0; i < s.length; i++) { a += s[i]; b += seen[i]; } if (a >= b) return fail(`card ${k} opens nothing`); }
    // 4. everything optional too, with the gold key and a charge
    const all = walk(new Set([...keys, 4]), true);
    for (const o of L.objs) if (!near(all, o)) return fail(`${o.k} ${o.id} is out of reach`);
    // 5. no dead space: every room walkable from door to door, every floor tile next to somewhere the mech can stand,
    //    every wall has a floor beside it, and no hole inside the hull
    const roomSeen = new Set(); for (let i = 0; i < all.length; i++) if (all[i] && roomAt[i] >= 0) roomSeen.add(roomAt[i]);
    if (roomSeen.size !== L.rooms.length) return fail('a room is out of reach');
    for (let i = 0; i < all.length; i++) if (nav[i] && !all[i]) return fail('a pocket is cut off');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, t = tile[i];
        if (t === FLOOR) { let ok = false; for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2; dx++) if (all[(y + dy) * W + x + dx]) { ok = true; break; } if (!ok) return fail('a floor tile nobody can reach'); }
        if (t === WALL) { let ok = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && roomAt[yy * W + xx] >= 0) ok = true; } if (!ok) return fail('solid wall with no room beside it'); }
    }
    const out = new Uint8Array(W * H), q = [];
    for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (tile[y * W + x] === VOID) { out[y * W + x] = 1; q.push(y * W + x); }
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (tile[y * W + x] === VOID && !out[y * W + x]) { out[y * W + x] = 1; q.push(y * W + x); }
    while (q.length) { const c = q.pop(), cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of D4) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (tile[i] === VOID && !out[i]) { out[i] = 1; q.push(i); } } }
    for (let i = 0; i < tile.length; i++) if (tile[i] === VOID && !out[i]) return fail('a hole inside the hull');
    // 6. a purpose for every room
    for (const r of L.rooms) if (!L.objs.some((o) => o.room === r.id) && !L.foes.some((f) => f.room === r.id)) return fail('an empty room');
    return { ok: true, order };
}

/** Topside: the hangar at the top of the station. One big safe room with a stall in each corner and the lift in the middle. */
export function makeTopside() {
    const W = 27, H = 20, tile = new Array(W * H).fill(WALL), roomAt = new Array(W * H).fill(-1), haz = new Array(W * H).fill(0);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { tile[y * W + x] = FLOOR; roomAt[y * W + x] = 0; }
    const blocks = [];
    const block = (x, y, w, h, kind, side = 0) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) tile[yy * W + xx] = BLOCK; blocks.push({ x, y, w, h, kind, side, room: 0 }); };
    block(2, 1, 6, 2, 'stall'); block(10, 1, 7, 2, 'board'); block(19, 1, 6, 2, 'stall');
    block(1, 10, 2, 6, 'gantry', 2); block(24, 10, 2, 6, 'specimen', 3);
    block(5, 17, 6, 2, 'bunk', 1); block(16, 17, 6, 2, 'lockers', 1);
    const o = (id, k, x, y, extra = {}) => ({ id, k, x, y, room: 0, ...extra });
    const objs = [
        o(1, 'lift', 13.5, 10), o(2, 'npc', 5, 4, { who: 'oda', screen: 'store' }), o(3, 'npc', 22, 4, { who: 'quill', screen: 'sell' }),
        o(4, 'npc', 4.2, 13, { who: 'rivet', screen: 'bench' }), o(5, 'npc', 22.8, 13, { who: 'varga', screen: 'jobs' }), o(6, 'board', 13.5, 3.9, { screen: 'records' }),
    ];
    return { deck: 0, sector: 0, W, H, tile, roomAt, haz, rooms: [{ id: 0, x: 1, y: 1, w: W - 2, h: H - 2, hall: false, zone: 0, role: 'topside', deg: 0 }], doors: [], objs, foes: [], blocks, K: 0, start: 0, exit: 0, boss: null, objective: null, spawn: { x: 13.5, y: 13.6 }, tries: 1 };
}
export { FINAL_DECK };
