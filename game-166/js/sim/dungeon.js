// Floor generation. Pure: a seeded rng in, a floor out.
//
// A floor is a 4 × 3 grid of cells, one room in each, joined by a random spanning tree of 2-wide
// corridors plus a few extra loops. The start room and the exit room are as far apart as the room
// graph allows; on a boss floor the exit room is the boss arena, sealed by gates while the boss lives.
// Some rooms hold a chasm ring around a treasure island that only a charged leap can reach; chasms
// never sit on the way from the start to the exit (proved in dev/simtest.mjs over many seeds).

import { MAP, DASH } from '../config.js';
import { depthInfo, FOES } from './data.js';

export const T = { WALL: 0, FLOOR: 1, CHASM: 2, GATE: 3, BLOCK: 4 };
export const W = MAP.cols * MAP.cellW, H = MAP.rows * MAP.cellH;

export const idx = (x, y) => y * W + x;
export const tileAt = (map, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : map.tiles[idx(x | 0, y | 0)]);
export const walkable = (t) => t === T.FLOOR;
export const roomCenter = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Build floor `floor` (0-based) of a run. boss: this floor ends in a boss arena. */
export function generateFloor(rng, floor, { boss = false } = {}) {
    const depth = Math.floor(floor / 2) + 1;
    const info = depthInfo(depth);
    const tiles = new Array(W * H).fill(T.WALL);
    const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) tiles[idx(x, y)] = v; };

    // ---- the room graph: a random spanning tree over the cell grid, plus loops
    const N = MAP.cols * MAP.rows;
    const cellOf = (i) => ({ cx: i % MAP.cols, cy: Math.floor(i / MAP.cols) });
    const nbrs = (i) => {
        const { cx, cy } = cellOf(i), out = [];
        if (cx > 0) out.push(i - 1);
        if (cx < MAP.cols - 1) out.push(i + 1);
        if (cy > 0) out.push(i - MAP.cols);
        if (cy < MAP.rows - 1) out.push(i + MAP.cols);
        return out;
    };
    const edges = new Set();
    const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    const seen = new Set([rng.int(0, N - 1)]);
    const stack = [...seen];
    while (stack.length) {
        const c = stack[stack.length - 1];
        const open = nbrs(c).filter((n) => !seen.has(n));
        if (!open.length) { stack.pop(); continue; }
        const n = rng.pick(open);
        edges.add(key(c, n));
        seen.add(n);
        stack.push(n);
    }
    for (let k = 0; k < 3; k++) {
        const a = rng.int(0, N - 1), b = rng.pick(nbrs(a));
        edges.add(key(a, b));
    }
    const adj = Array.from({ length: N }, () => []);
    for (const e of edges) { const [a, b] = e.split('-').map(Number); adj[a].push(b); adj[b].push(a); }
    const graphDist = (from) => {
        const d = new Array(N).fill(-1); d[from] = 0; const q = [from];
        while (q.length) { const c = q.shift(); for (const n of adj[c]) if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); } }
        return d;
    };
    // start in a corner cell; the exit is the room furthest from it
    const corners = [0, MAP.cols - 1, N - MAP.cols, N - 1];
    const startCell = rng.pick(corners);
    const dist = graphDist(startCell);
    let exitCell = 0;
    for (let i = 0; i < N; i++) {
        const better = dist[i] > dist[exitCell] ||
            (dist[i] === dist[exitCell] && Math.abs(cellOf(i).cx - cellOf(startCell).cx) + Math.abs(cellOf(i).cy - cellOf(startCell).cy) >
             Math.abs(cellOf(exitCell).cx - cellOf(startCell).cx) + Math.abs(cellOf(exitCell).cy - cellOf(startCell).cy));
        if (better) exitCell = i;
    }

    // ---- rooms
    const rooms = [];
    for (let i = 0; i < N; i++) {
        const { cx, cy } = cellOf(i);
        const big = i === exitCell && boss;
        const w = big ? MAP.cellW - 2 : rng.int(7, MAP.cellW - 3);
        const h = big ? MAP.cellH - 2 : rng.int(6, MAP.cellH - 3);
        const x = cx * MAP.cellW + 1 + rng.int(0, MAP.cellW - 2 - w);
        const y = cy * MAP.cellH + 1 + rng.int(0, MAP.cellH - 2 - h);
        rooms.push({ i, x, y, w, h, kind: i === startCell ? 'start' : i === exitCell ? (boss ? 'boss' : 'exit') : 'room', dist: dist[i] });
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, T.FLOOR);
    }
    // ---- corridors: L-shaped, 2 wide, from centre to centre
    const carve = (x0, y0, x1, y1) => {
        const hFirst = rng() < 0.5;
        const line = (ax, ay, bx, by) => {
            const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
            let x = ax, y = ay;
            for (;;) {
                set(x, y, T.FLOOR); set(x + (sy ? 1 : 0), y + (sx ? 1 : 0), T.FLOOR);
                if (x === bx && y === by) break;
                x += sx; y += sy;
            }
        };
        if (hFirst) { line(x0, y0, x1, y0); line(x1, y0, x1, y1); } else { line(x0, y0, x0, y1); line(x0, y1, x1, y1); }
    };
    for (const e of edges) {
        const [a, b] = e.split('-').map(Number);
        const ra = rooms[a], rb = rooms[b];
        carve(Math.floor(ra.x + ra.w / 2), Math.floor(ra.y + ra.h / 2), Math.floor(rb.x + rb.w / 2), Math.floor(rb.y + rb.h / 2));
    }
    // corridors must not cut through the boss arena's walls except at its doors: they can't, a corridor
    // ends at the room centre, so every floor tile on the ring just outside the arena is a doorway.
    const start = rooms[startCell], exit = rooms[exitCell];
    const gates = [];
    if (boss) {
        for (let x = exit.x - 1; x <= exit.x + exit.w; x++) for (const y of [exit.y - 1, exit.y + exit.h]) if (tiles[idx(x, y)] === T.FLOOR) gates.push([x, y]);
        for (let y = exit.y; y < exit.y + exit.h; y++) for (const x of [exit.x - 1, exit.x + exit.w]) if (tiles[idx(x, y)] === T.FLOOR) gates.push([x, y]);
    }

    const map = { w: W, h: H, tiles, rooms, start: startCell, exit: exitCell, gates, depth, floor, boss, biome: info.biome };
    const inRoom = (r, x, y, m = 0) => x >= r.x + m && y >= r.y + m && x < r.x + r.w - m && y < r.y + r.h - m;
    const free = (x, y) => tiles[idx(x, y)] === T.FLOOR;
    const others = rooms.filter((r) => r.kind === 'room');

    // ---- chasm islands with a relic chest (1 or 2 a floor, in rooms big enough)
    const islands = [];
    const big = others.filter((r) => r.w >= 11 && r.h >= 9);
    const nIsl = Math.min(big.length, rng() < 0.5 ? 1 : 2);
    for (let k = 0; k < nIsl; k++) {
        const r = big.splice(rng.int(0, big.length - 1), 1)[0];
        const c = roomCenter(r);
        const ix = Math.floor(c.x) - 2, iy = Math.floor(c.y) - 2;          // island 4 × 4 at ix..ix+3
        // chasm ring 2 wide around it, clipped to the room's inner area (1 tile of floor kept round the edge)
        for (let y = iy - 2; y < iy + 6; y++) for (let x = ix - 2; x < ix + 6; x++) {
            const onIsland = x >= ix && x < ix + 4 && y >= iy && y < iy + 4;
            if (!onIsland && inRoom(r, x, y, 1)) tiles[idx(x, y)] = T.CHASM;
        }
        r.kind = 'island';
        islands.push({ room: r.i, x: ix + 2, y: iy + 2 });
    }
    // corridors that ran through a chasm ring must still connect: re-carve any chasm tile that a corridor
    // needs by checking reachability below and, if broken, filling the ring back (rare; keeps the proof true)
    const reach = floodWalk(map, start);
    for (const isl of islands) {
        const r = rooms[isl.room];
        // every doorway tile next to this room must still be reachable from the start
        let ok = true;
        for (let y = r.y - 1; y <= r.y + r.h && ok; y++) for (let x = r.x - 1; x <= r.x + r.w && ok; x++) {
            if (inRoom(r, x, y)) continue;
            if (tiles[idx(x, y)] === T.FLOOR && !reach[idx(x, y)]) ok = false;
        }
        if (!ok || !reach[idx(Math.floor(exit.x + exit.w / 2), Math.floor(exit.y + exit.h / 2))]) {
            for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (tiles[idx(x, y)] === T.CHASM) tiles[idx(x, y)] = T.FLOOR;
            r.kind = 'room';
            isl.dead = true;
        }
    }
    map.islands = islands.filter((i) => !i.dead);

    // ---- decorative pits in some room corners (never in the start or exit rooms)
    for (const r of others) {
        if (r.kind !== 'room' || r.w < 9 || r.h < 8 || rng() > 0.35) continue;
        const cx = rng() < 0.5 ? r.x + 1 : r.x + r.w - 3, cy = rng() < 0.5 ? r.y + 1 : r.y + r.h - 3;
        for (let y = cy; y < cy + 2; y++) for (let x = cx; x < cx + 2; x++) tiles[idx(x, y)] = T.CHASM;
        if (!connected(map)) for (let y = cy; y < cy + 2; y++) for (let x = cx; x < cx + 2; x++) tiles[idx(x, y)] = T.FLOOR;
    }

    // ---- props: pillars (solid), pots and crates (solid, breakable), and floor dressing
    const props = [];
    const deco = { ruins: ['mushrooms', 'bush', 'stump'], caverns: ['mushrooms', 'amethyst', 'stump'], heart: ['amethyst', 'mushrooms', 'bush'] }[info.biome];
    for (const r of rooms) {
        if (r.kind === 'boss') continue;
        if (r.w >= 9 && r.h >= 8 && r.kind === 'room' && rng() < 0.6) {
            for (const [px, py] of [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]]) {
                if (!free(px, py)) continue;
                tiles[idx(px, py)] = T.BLOCK;
                if (connected(map)) props.push({ kind: 'pillar', x: px + 0.5, y: py + 0.5, solid: true });
                else tiles[idx(px, py)] = T.FLOOR;
            }
        }
        const nb = r.kind === 'start' || r.kind === 'island' ? 0 : rng.int(0, 3);
        for (let k = 0; k < nb; k++) {
            const px = rng.int(r.x, r.x + r.w - 1), py = rng.int(r.y, r.y + r.h - 1);
            if (!free(px, py) || nearDoor(map, px, py)) continue;
            tiles[idx(px, py)] = T.BLOCK;
            if (connected(map)) props.push({ kind: rng() < 0.5 ? 'pot' : 'crate', x: px + 0.5, y: py + 0.5, solid: true, hp: 1 });
            else tiles[idx(px, py)] = T.FLOOR;
        }
        const nd = rng.int(1, 4);
        for (let k = 0; k < nd; k++) {
            const px = rng.int(r.x, r.x + r.w - 1), py = rng.int(r.y, r.y + r.h - 1);
            if (free(px, py)) props.push({ kind: rng.pick(deco), x: px + 0.5, y: py + 0.5 });
        }
    }

    // ---- chests, lantern posts, the stairs and the waystone
    const chests = [];
    const spot = (r, m = 1) => {
        for (let tries = 0; tries < 40; tries++) {
            const x = rng.int(r.x + m, r.x + r.w - 1 - m), y = rng.int(r.y + m, r.y + r.h - 1 - m);
            if (free(x, y) && !props.some((p) => p.solid && Math.abs(p.x - x - 0.5) < 1.5 && Math.abs(p.y - y - 0.5) < 1.5)) return { x: x + 0.5, y: y + 0.5 };
        }
        return null;
    };
    for (const isl of map.islands) chests.push({ x: isl.x, y: isl.y, kind: 'relic', open: false });
    const chestRooms = others.filter((r) => r.kind === 'room');
    const nChest = Math.min(chestRooms.length, rng.int(2, 3));
    for (let k = 0; k < nChest; k++) {
        const r = chestRooms.splice(rng.int(0, chestRooms.length - 1), 1)[0];
        const s = spot(r);
        if (s) chests.push({ x: s.x, y: s.y, kind: 'chest', open: false });
    }
    const posts = [];
    const postRooms = rooms.filter((r) => r.kind !== 'start' && r.kind !== 'boss');
    for (let k = 0; k < 2 && postRooms.length; k++) {
        const r = postRooms.splice(rng.int(0, postRooms.length - 1), 1)[0];
        const s = spot(r);
        if (s) posts.push({ x: s.x, y: s.y, lit: false });
    }
    const ec = roomCenter(exit);
    map.stairs = boss ? null : { x: Math.floor(ec.x) + 0.5, y: Math.floor(ec.y) + 0.5 };
    map.waystone = boss ? null : { x: Math.floor(ec.x) + 2.5, y: Math.floor(ec.y) + 0.5 };
    if (map.waystone && tileAt(map, map.waystone.x, map.waystone.y) !== T.FLOOR) map.waystone = { x: map.stairs.x - 2, y: map.stairs.y };
    const sc = roomCenter(start);
    map.entry = { x: Math.floor(sc.x) + 0.5, y: Math.floor(sc.y) + 0.5 };
    // the start room keeps a waystone too, so a hard floor can be left the way you came
    map.homestone = { x: map.entry.x + 1.5, y: map.entry.y - 1 };
    if (tileAt(map, map.homestone.x, map.homestone.y) !== T.FLOOR) map.homestone = { x: map.entry.x - 1.5, y: map.entry.y };
    for (const o of [map.stairs, map.waystone, map.entry, map.homestone]) if (o) clearAround(map, props, o.x, o.y);

    // ---- foes: packs in every room but the start (and the arena, which holds the boss)
    const spawns = [];
    const weights = Object.entries(info.foes);
    const total = weights.reduce((a, [, w]) => a + w, 0);
    const pickFoe = () => { let r = rng() * total; for (const [k, w] of weights) { if ((r -= w) < 0) return k; } return weights[0][0]; };
    const extra = Math.min(3, Math.floor((depth - 1) / 3));
    for (const r of rooms) {
        if (r.kind === 'start' || r.kind === 'boss') continue;
        const n = Math.max(1, Math.round((r.w * r.h) / 24)) + (floor % 2) + extra + (r.kind === 'exit' ? 1 : 0);
        for (let k = 0; k < n; k++) {
            const s = spot(r, 1);
            if (!s || (map.stairs && Math.hypot(s.x - map.stairs.x, s.y - map.stairs.y) < 2)) continue;
            const kind = pickFoe();
            if (FOES[kind]) spawns.push({ kind, x: s.x, y: s.y, room: r.i });
        }
    }
    if (boss) spawns.push({ kind: info.boss, boss: true, x: ec.x, y: ec.y - 1, room: exit.i });

    map.props = props; map.chests = chests; map.posts = posts; map.spawns = spawns;
    return map;
}

function nearDoor(map, x, y) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const r = map.rooms.find((rr) => x >= rr.x && y >= rr.y && x < rr.x + rr.w && y < rr.y + rr.h);
        if (!r) return true;
        const xx = x + dx, yy = y + dy;
        const outside = xx < r.x || yy < r.y || xx >= r.x + r.w || yy >= r.y + r.h;
        if (outside && tileAt(map, xx, yy) === T.FLOOR) return true;
    }
    return false;
}

function clearAround(map, props, x, y) {
    for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i];
        if (Math.abs(p.x - x) < 1.6 && Math.abs(p.y - y) < 1.6) {
            if (p.solid) map.tiles[idx(p.x | 0, p.y | 0)] = T.FLOOR;
            props.splice(i, 1);
        }
    }
}

/** Walkable tiles reachable on foot from a room's centre. */
export function floodWalk(map, room) {
    const c = roomCenter(room);
    const seen = new Uint8Array(W * H);
    const q = [idx(Math.floor(c.x), Math.floor(c.y))];
    if (!walkable(map.tiles[q[0]])) return seen;
    seen[q[0]] = 1;
    while (q.length) {
        const i = q.pop(), x = i % W, y = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = idx(x + dx, y + dy);
            if (!seen[j] && walkable(map.tiles[j])) { seen[j] = 1; q.push(j); }
        }
    }
    return seen;
}

/** Every room (but island interiors) reachable on foot from the start. */
export function connected(map) {
    const reach = floodWalk(map, map.rooms[map.start]);
    return map.rooms.every((r) => {
        if (r.kind === 'island') {
            // the room's floor edge must be reachable (the island itself needs a leap)
            for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (reach[idx(x, y)]) return true;
            return false;
        }
        const c = roomCenter(r);
        // a pillar or pit may sit on the exact centre: any reachable tile of the room will do
        if (reach[idx(Math.floor(c.x), Math.floor(c.y))]) return true;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (reach[idx(x, y)]) return true;
        return false;
    });
}

/** Can a full-charge leap carry you from walkable ground to this island (over chasm only)? */
export function leapReachable(map, isl, reach = floodWalk(map, map.rooms[map.start])) {
    const maxD = DASH.leapMaxDist - 0.4;
    for (let y = isl.y - 6; y <= isl.y + 6; y++) for (let x = isl.x - 6; x <= isl.x + 6; x++) {
        const xi = Math.floor(x), yi = Math.floor(y);
        if (!reach[idx(xi, yi)]) continue;
        // straight line from this tile's centre toward the island centre: chasm, then island floor
        const ax = xi + 0.5, ay = yi + 0.5, d = Math.hypot(isl.x - ax, isl.y - ay);
        if (d > maxD) continue;
        let ok = true;
        for (let s = 0.25; s < d; s += 0.25) {
            const t = tileAt(map, ax + (isl.x - ax) * s / d, ay + (isl.y - ay) * s / d);
            if (t === T.WALL || t === T.BLOCK || t === T.GATE) { ok = false; break; }
        }
        if (ok) return { x: ax, y: ay };
    }
    return null;
}
