// SAGEBOUND — dungeon floors: generation, movement, monsters, traps, puzzles and treasure. Pure.
//
// Every visit to a floor is generated afresh from the seed, the dungeon, the floor and the visit count, so the
// dungeons stay roguelike while a seed still replays exactly. Monsters walk the map as symbols: each step you
// take, they take one. Walk into one to strike first; let one walk into you and it may ambush.

import { DUNGEONS, FLOORS, CHECKPOINTS, GIFT_FOR_HAZARD, RIDDLES } from './data/regions.js';
import { MONSTERS } from './data/monsters.js';
import { ITEMS } from './data/items.js';
import { LORE } from './data/story.js';
import { gen, hashStr, rnd, rint, rpick, emit, say, addItem, takeItem, count, gainGold, rollGear, tierForLevel, itemName, hasGift } from './core.js';
import { activeParty, heroStats, partyBest } from './party.js';
import { startBattle } from './battle.js';

export const T = {
    WALL: 0, FLOOR: 1, DOOR: 2, LOCK: 3, DOWN: 4, UP: 5, THORN: 6, LAVA: 7, CHASM: 8, SAND: 9, CURRENT: 10, SHELF: 11, GATE: 12,
    PLATE: 13, BRAZIER: 14, LIT: 15, RUNE: 16, TABLET: 17, LEVER: 18, LEVER_ON: 19, RIDDLE: 20, ALTAR: 21, CRYSTAL: 22, GATHER: 23,
    SPRING: 24, WATER: 25, BRAMBLE: 26, MAGMA: 27, DEEPSAND: 28, SEALED: 29, RESET: 30, DRY: 31,
};
/** Tiles you can stand on. Gift tiles join the list while you hold the gift (see walkable). */
const OPEN = new Set([T.FLOOR, T.DOOR, T.DOWN, T.UP, T.THORN, T.LAVA, T.SAND, T.CURRENT, T.PLATE, T.RUNE, T.RESET]);
const GIFT_TILE = { [T.WATER]: 'tidebreath', [T.CHASM]: 'windstep', [T.BRAMBLE]: 'thornpath', [T.MAGMA]: 'forgeflame', [T.DEEPSAND]: 'timesand' };
/** What a key, a puzzle or a sage's gift opens. */
const BARRIER = new Set([T.GATE, T.RIDDLE, T.SEALED, T.LOCK, T.WATER, T.CHASM, T.BRAMBLE, T.MAGMA, T.DEEPSAND]);
export const OPAQUE = new Set([T.WALL, T.SHELF, T.SEALED, T.LOCK, T.GATE, T.LEVER, T.LEVER_ON, T.RIDDLE, T.GATHER, T.BRAMBLE]);
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const RUNE_NAMES = ['Flame', 'Wave', 'Leaf', 'Star', 'Moon', 'Sun'];
export { RUNE_NAMES };

export const BOSS_FLOOR = FLOORS + 1;
export function floorLevel(d, floor, endless) {
    const base = DUNGEONS[d].base;
    if (endless) return base + 10 + floor;
    return floor >= BOSS_FLOOR ? base + 10 : base + floor - 1;
}

export function walkable(G, D, x, y) {
    if (x < 0 || y < 0 || x >= D.w || y >= D.h) return false;
    const t = D.t[y * D.w + x];
    if (OPEN.has(t)) return true;
    const gift = GIFT_TILE[t];
    return !!gift && hasGift(G, gift);
}
const monWalk = (D, x, y) => x >= 0 && y >= 0 && x < D.w && y < D.h && OPEN.has(D.t[y * D.w + x]) && D.t[y * D.w + x] !== T.UP;

// ------------------------------------------------------------------ generation
/**
 * Build a floor. Returns the floor state D (all plain data). `visit` varies the layout between runs.
 */
export function genFloor(G, d, floor, endless = false, visit = 0) {
    const seed = hashStr(`${G.seed}:${d}:${floor}:${endless ? 'e' : 'n'}:${visit}`);
    if (!endless && floor >= BOSS_FLOOR) return genBossFloor(G, d, seed);
    const r = gen(seed);
    const DG = DUNGEONS[d];
    const depth = endless ? 8 : floor;
    const gentle = d === 'forest' && !endless;      // the first dungeon teaches: smaller groups, later elites, sure springs (1.2.0)
    const w = 40 + Math.min(16, depth * 2), h = 26 + Math.min(10, depth);
    const t = new Array(w * h).fill(T.WALL);
    const I = (x, y) => y * w + x;
    const rooms = [];
    const target = Math.min(12, 6 + Math.floor(depth / 2));
    const free = (x0, y0, rw, rh, m) => {
        if (x0 - m < 1 || y0 - m < 1 || x0 + rw + m > w - 1 || y0 + rh + m > h - 1) return false;
        for (let y = y0 - m; y < y0 + rh + m; y++) for (let x = x0 - m; x < x0 + rw + m; x++) if (t[I(x, y)] !== T.WALL) return false;
        return true;
    };
    const carve = (x0, y0, rw, rh, tile = T.FLOOR) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) t[I(x, y)] = tile; };
    for (let tries = 0; tries < 400 && rooms.length < target; tries++) {
        const rw = r.int(4, 9), rh = r.int(4, 7);
        const x = r.int(2, w - rw - 3), y = r.int(2, h - rh - 3);
        if (!free(x, y, rw, rh, 2)) continue;
        carve(x, y, rw, rh);
        rooms.push({ x, y, w: rw, h: rh, cx: x + (rw >> 1), cy: y + (rh >> 1) });
    }
    const corridor = (ax, ay, bx, by, horizFirst) => {
        const path = [];
        let x = ax, y = ay;
        const stepTo = (tx, ty) => {
            while (x !== tx || y !== ty) {
                if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y);
                path.push([x, y]);
            }
        };
        if (horizFirst) { stepTo(bx, ay); stepTo(bx, by); } else { stepTo(ax, by); stepTo(bx, by); }
        return path;
    };
    rooms.sort((a, b) => a.cx - b.cx);
    for (let i = 1; i < rooms.length; i++) {
        for (const [x, y] of corridor(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, r.chance(0.5))) if (t[I(x, y)] === T.WALL) t[I(x, y)] = T.FLOOR;
    }
    for (let k = 0; k < 2 + (depth >> 2); k++) {
        const a = r.pick(rooms), b = r.pick(rooms);
        if (a !== b) for (const [x, y] of corridor(a.cx, a.cy, b.cx, b.cy, r.chance(0.5))) if (t[I(x, y)] === T.WALL) t[I(x, y)] = T.FLOOR;
    }
    // stairs: up in the first room, down in the room farthest from it
    const start = rooms[0];
    const up = [start.cx, start.cy];
    const dist = bfs(w, h, (x, y) => t[I(x, y)] !== T.WALL, up[0], up[1]);
    let end = rooms[rooms.length - 1], best = -1;
    for (const rm of rooms) { const dd = dist[I(rm.cx, rm.cy)]; if (dd > best && rm !== start) { best = dd; end = rm; } }
    t[I(up[0], up[1])] = T.UP;
    t[I(end.cx, end.cy)] = T.DOWN;
    const D = {
        d, floor, endless, w, h, t, seen: new Array(w * h).fill(0), vis: [], px: up[0], py: up[1], chests: [], traps: [], mons: [],
        boulders: [], puzzle: null, runes: [], cur: {}, torch: 0, steps: 0, lv: floorLevel(d, floor, endless), rooms: rooms.map((q) => [q.x, q.y, q.w, q.h]),
        name: DG.name, boss: null, freeze: 0, net: 0,
    };
    const used = new Set([I(up[0], up[1]), I(end.cx, end.cy)]);
    const roomCell = (rm, inset = 0) => [r.int(rm.x + inset, rm.x + rm.w - 1 - inset), r.int(rm.y + inset, rm.y + rm.h - 1 - inset)];
    const freeCell = (rm, inset = 0) => {
        for (let k = 0; k < 30; k++) {
            const [x, y] = roomCell(rm, inset);
            if (t[I(x, y)] === T.FLOOR && !used.has(I(x, y)) && Math.abs(x - up[0]) + Math.abs(y - up[1]) > 1) { used.add(I(x, y)); return [x, y]; }
        }
        return null;
    };
    const wallSpot = (rm) => {
        // a wall cell on the room's edge with floor next to it (for levers, gather points and shelves)
        for (let k = 0; k < 40; k++) {
            const side = r.int(0, 3);
            let x, y;
            if (side === 0) { x = r.int(rm.x, rm.x + rm.w - 1); y = rm.y - 1; } else if (side === 1) { x = r.int(rm.x, rm.x + rm.w - 1); y = rm.y + rm.h; }
            else if (side === 2) { x = rm.x - 1; y = r.int(rm.y, rm.y + rm.h - 1); } else { x = rm.x + rm.w; y = r.int(rm.y, rm.y + rm.h - 1); }
            if (t[I(x, y)] !== T.WALL || used.has(I(x, y))) continue;
            // only cells that are wall on both sides along the edge, so nothing blocks a corridor
            const hz = side < 2;
            const a = hz ? t[I(x - 1, y)] : t[I(x, y - 1)], b = hz ? t[I(x + 1, y)] : t[I(x, y + 1)];
            if (a === T.WALL && b === T.WALL) { used.add(I(x, y)); return [x, y]; }
        }
        return null;
    };
    // reachability as the player walks it: currents carry you along until the next cell is not open
    let opened = false;                 // true: as if every sealed door and gift barrier had been opened
    const streams = [];
    const may = (tile) => OPEN.has(tile) || (opened && BARRIER.has(tile));
    const land = (c, k) => {
        let x = c % w + DIRS[k][0], y = ((c / w) | 0) + DIRS[k][1];
        if (x < 0 || y < 0 || x >= w || y >= h || !may(t[I(x, y)])) return -1;
        for (let g = 0; t[I(x, y)] === T.CURRENT && g < 20; g++) {
            const [ux, uy] = DIRS[D.cur[I(x, y)] ?? 2];
            if (!may(t[I(x + ux, y + uy)])) break;
            x += ux; y += uy;
        }
        return I(x, y);
    };
    const connected = () => {
        // forward from the up stairs, then backward to them: every place you can get to, you can leave
        const fwd = new Uint8Array(w * h), radj = new Map();
        const q = [I(up[0], up[1])];
        fwd[q[0]] = 1;
        for (let qi = 0; qi < q.length; qi++) {
            const c = q[qi];
            for (let k = 0; k < 4; k++) {
                const n = land(c, k);
                if (n < 0) continue;
                if (!radj.has(n)) radj.set(n, []);
                radj.get(n).push(c);
                if (!fwd[n]) { fwd[n] = 1; q.push(n); }
            }
        }
        const back = new Uint8Array(w * h);
        const b = [I(up[0], up[1])];
        back[b[0]] = 1;
        for (let qi = 0; qi < b.length; qi++) for (const p of radj.get(b[qi]) || []) if (!back[p]) { back[p] = 1; b.push(p); }
        for (const c of q) if (!back[c]) return false;
        for (const rm of rooms) { const c = I(rm.cx, rm.cy); if (!fwd[c] && OPEN.has(t[c]) && t[c] !== T.CURRENT) return false; }
        return !!fwd[I(end.cx, end.cy)];
    };
    // ---------------------------------------------------------------- region terrain
    const hz = DG.hazard === 'mixed' ? ['thorn', 'lava', 'sand', 'chasm'] : [DG.hazard];
    const patches = 2 + (depth >> 1);
    for (let k = 0; k < patches; k++) {
        const kind = r.pick(hz);
        const rm = r.pick(rooms.slice(1));
        if (kind === 'thorn' || kind === 'lava' || kind === 'sand') {
            const tile = kind === 'thorn' ? T.THORN : kind === 'lava' ? T.LAVA : T.SAND;
            const [cx, cy] = roomCell(rm, 1);
            const rad = r.int(1, 2);
            for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) {
                if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || t[I(x, y)] !== T.FLOOR || used.has(I(x, y)) || r.chance(0.3)) continue;
                t[I(x, y)] = tile;
            }
        } else if (kind === 'chasm') {
            const [cx, cy] = roomCell(rm, 1);
            const changed = [];
            for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (t[I(x, y)] === T.FLOOR && !used.has(I(x, y)) && r.chance(0.7)) { t[I(x, y)] = T.CHASM; changed.push(I(x, y)); }
            if (!connected()) for (const c of changed) t[c] = T.FLOOR;
        } else if (kind === 'water') {
            // a current runs across the room; deep pools sit in the corners
            const horiz = r.chance(0.5);
            const dir = horiz ? (r.chance(0.5) ? 1 : 3) : (r.chance(0.5) ? 0 : 2);
            const stream = [];
            if (horiz) { const y = r.int(rm.y, rm.y + rm.h - 1); for (let x = rm.x; x < rm.x + rm.w; x++) if (t[I(x, y)] === T.FLOOR && !used.has(I(x, y))) { t[I(x, y)] = T.CURRENT; D.cur[I(x, y)] = dir; stream.push(I(x, y)); } }
            else { const x = r.int(rm.x, rm.x + rm.w - 1); for (let y = rm.y; y < rm.y + rm.h; y++) if (t[I(x, y)] === T.FLOOR && !used.has(I(x, y))) { t[I(x, y)] = T.CURRENT; D.cur[I(x, y)] = dir; stream.push(I(x, y)); } }
            if (!connected()) { for (const c of stream) { t[c] = T.FLOOR; delete D.cur[c]; } } else streams.push(stream);
            const changed = [];
            const [cx, cy] = [r.chance(0.5) ? rm.x : rm.x + rm.w - 1, r.chance(0.5) ? rm.y : rm.y + rm.h - 1];
            for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (t[I(x, y)] === T.FLOOR && !used.has(I(x, y))) { t[I(x, y)] = T.WATER; changed.push(I(x, y)); }
            if (!connected()) for (const c of changed) t[c] = T.FLOOR;
        } else if (kind === 'shelf') {
            for (let n = 0; n < 4; n++) {
                const c = wallSpot(rm);
                if (c) t[I(c[0], c[1])] = T.SHELF;
            }
        }
    }
    // ---------------------------------------------------------------- the vault: a sealed room behind a puzzle or a gift
    const placeVault = (vw, vh) => {
        for (let k = 0; k < 300; k++) {
            const x = r.int(2, w - vw - 3), y = r.int(2, h - vh - 3);
            if (!free(x, y, vw, vh, 1)) continue;
            // the nearest room (by centre) to tunnel to
            const cx = x + (vw >> 1), cy = y + (vh >> 1);
            let near = null, nd = 1e9;
            for (const rm of rooms) { const dd = Math.abs(rm.cx - cx) + Math.abs(rm.cy - cy); if (dd < nd && rm !== start) { nd = dd; near = rm; } }
            if (!near || nd > 26) continue;
            carve(x, y, vw, vh);
            const path = corridor(cx, cy, near.cx, near.cy, r.chance(0.5));
            let ring = null;
            const pure = [];
            for (const [px, py] of path) {
                const inRoom = px >= x && px < x + vw && py >= y && py < y + vh;
                if (inRoom) continue;
                if (!ring) ring = [px, py];
                if (t[I(px, py)] === T.WALL) { t[I(px, py)] = T.FLOOR; pure.push([px, py]); }
            }
            if (!ring) { carve(x, y, vw, vh, T.WALL); continue; }
            return { x, y, w: vw, h: vh, cx, cy, ring, pure };
        }
        return null;
    };
    const wantVault = endless ? r.chance(0.5) : floor >= 2;
    const vault = wantVault ? placeVault(r.int(3, 5), r.int(3, 4)) : null;
    if (vault) {
        const [gx, gy] = vault.ring;
        used.add(I(gx, gy));
        for (let y = vault.y; y < vault.y + vault.h; y++) for (let x = vault.x; x < vault.x + vault.w; x++) used.add(I(x, y));
        const giftVault = r.chance(0.4);
        if (giftVault) {
            const hazards = Object.keys(GIFT_FOR_HAZARD);
            const own = DG.hazard !== 'mixed' && r.chance(0.35) ? DG.hazard : r.pick(hazards);
            const gift = GIFT_FOR_HAZARD[own];
            const tile = { tidebreath: T.WATER, windstep: T.CHASM, thornpath: T.BRAMBLE, forgeflame: T.MAGMA, timesand: T.DEEPSAND, lore: T.SEALED }[gift];
            t[I(gx, gy)] = tile;
            if (tile !== T.SEALED) for (const [px, py] of vault.pure.slice(1, 3)) t[I(px, py)] = tile;
            D.puzzle = { kind: 'gift', gift, gate: [gx, gy], done: false };
        } else {
            const kinds = ['braziers', 'levers', 'runes', 'riddle', 'boulders'];
            const kind = r.pick(kinds);
            D.puzzle = { kind, gate: [gx, gy], done: false };
            t[I(gx, gy)] = kind === 'riddle' ? T.RIDDLE : T.GATE;
            const mids = rooms.slice(1).filter((rm) => rm !== end);
            if (kind === 'braziers' || kind === 'levers') {
                const n = r.int(2, 3 + (depth > 4 ? 1 : 0));
                let placed = 0;
                for (let k = 0; k < 40 && placed < n; k++) {
                    const rm = r.pick(mids.length ? mids : rooms);
                    const c = kind === 'levers' ? wallSpot(rm) : freeCell(rm, 1);
                    if (!c) continue;
                    t[I(c[0], c[1])] = kind === 'levers' ? T.LEVER : T.BRAZIER;
                    if (kind === 'braziers' && !connected()) { t[I(c[0], c[1])] = T.FLOOR; continue; }
                    placed++;
                }
                D.puzzle.n = placed;
                if (!placed) { t[I(gx, gy)] = T.FLOOR; D.puzzle.done = true; }
            } else if (kind === 'runes') {
                const rm = r.pick(mids.length ? mids : rooms);
                const n = Math.min(r.int(3, 4 + (depth > 5 ? 1 : 0)), Math.max(2, rm.w * rm.h - 4));
                const syms = r.shuffle([0, 1, 2, 3, 4, 5]).slice(0, n);
                for (let i = 0; i < n; i++) {
                    const c = freeCell(rm);
                    if (!c) break;
                    t[I(c[0], c[1])] = T.RUNE;
                    D.runes.push({ x: c[0], y: c[1], sym: syms[i] });
                }
                const order = r.shuffle(D.runes.map((q) => q.sym));
                D.puzzle.seq = order; D.puzzle.pos = 0;
                const tab = wallSpot(rm);
                if (tab) t[I(tab[0], tab[1])] = T.TABLET; else D.puzzle.known = true;
                if (D.runes.length < 2) { t[I(gx, gy)] = T.FLOOR; D.puzzle.done = true; }
            } else if (kind === 'riddle') {
                D.puzzle.riddle = r.int(0, RIDDLES.length - 1);
            } else if (kind === 'boulders') {
                if (!makeSokoban(D, vault, r, t, w)) {
                    // could not build a fair boulder puzzle here: fall back to braziers in the vault's neighbour
                    D.puzzle.kind = 'braziers';
                    const rm = r.pick(mids.length ? mids : rooms);
                    const c = freeCell(rm, 1);
                    if (c) { t[I(c[0], c[1])] = T.BRAZIER; D.puzzle.n = 1; } else { t[I(gx, gy)] = T.FLOOR; D.puzzle.done = true; }
                }
            }
        }
        // the vault's treasure (the boulder room pays out from a hidden compartment instead)
        const nc = D.puzzle?.kind === 'boulders' ? 0 : r.int(1, 2);
        for (let i = 0; i < nc; i++) {
            const x = r.int(vault.x, vault.x + vault.w - 1), y = r.int(vault.y, vault.y + vault.h - 1);
            if (D.chests.some((c) => c.x === x && c.y === y) || D.boulders.some((b) => b[0] === x && b[1] === y) || t[I(x, y)] !== T.FLOOR) continue;
            D.chests.push({ x, y, open: false, locked: false, mimic: false, vault: true });
        }
        D.vault = [vault.x, vault.y, vault.w, vault.h];
    }
    // ---------------------------------------------------------------- checkpoint crystal, spring, gather points
    if (!endless && CHECKPOINTS.includes(floor)) {
        for (const [dx, dy] of DIRS) { const x = up[0] + dx, y = up[1] + dy; if (t[I(x, y)] === T.FLOOR) { t[I(x, y)] = T.CRYSTAL; used.add(I(x, y)); if (!connected()) t[I(x, y)] = T.FLOOR; else break; } }
    }
    if (endless && floor % 5 === 0) {
        for (const [dx, dy] of DIRS) { const x = up[0] + dx, y = up[1] + dy; if (t[I(x, y)] === T.FLOOR) { t[I(x, y)] = T.CRYSTAL; if (!connected()) t[I(x, y)] = T.FLOOR; else break; } }
    }
    if (r.chance(0.3) || (gentle && (floor === 2 || floor === 5 || floor === 8))) { const c = freeCell(r.pick(rooms), 1); if (c) { t[I(c[0], c[1])] = T.SPRING; if (!connected()) t[I(c[0], c[1])] = T.FLOOR; } }
    for (let k = 0; k < 2 + (depth > 4 ? 1 : 0); k++) { const c = wallSpot(r.pick(rooms)); if (c) t[I(c[0], c[1])] = T.GATHER; }
    // a current must not hold anyone in a room behind a door that opens later (1.2.0): there was no way back out
    opened = true;
    while (streams.length && !connected()) for (const c of streams.pop()) if (t[c] === T.CURRENT) { t[c] = T.FLOOR; delete D.cur[c]; }
    opened = false;
    // ---------------------------------------------------------------- chests
    const nChests = r.int(2, 3) + (depth > 5 ? 1 : 0);
    for (let k = 0; k < nChests; k++) {
        const c = freeCell(r.pick(rooms.slice(1)), 0);
        if (!c) continue;
        D.chests.push({ x: c[0], y: c[1], open: false, locked: r.chance(0.15), mimic: r.chance(endless ? 0.08 : 0.05) });
    }
    // ---------------------------------------------------------------- traps
    const nTraps = 2 + (depth >> 1) + (endless ? 2 : 0);
    const kinds = ['spike', 'spike', 'gas', 'alarm', 'teleport', 'rune', 'net'];
    if (!endless && floor < FLOORS) kinds.push('pit');
    for (let k = 0; k < nTraps; k++) {
        const c = freeCell(r.pick(rooms), 0);
        if (c) D.traps.push({ x: c[0], y: c[1], k: r.pick(kinds), seen: false, done: false });
    }
    // ---------------------------------------------------------------- monsters
    const pool = DG.pool.filter(([, f]) => f <= Math.max(1, depth)).map(([m]) => m);
    const nGroups = 3 + Math.floor(depth / 2) + (endless ? 2 : 0);
    for (let k = 0; k < nGroups; k++) {
        const rm = r.pick(rooms.slice(1));
        const c = freeCell(rm, 0);
        if (!c) continue;
        D.mons.push(makeGroup(D, r, pool, DG, depth, c, endless, gentle));
    }
    if (endless && floor % 5 === 0) {
        const c = freeCell(end, 0);
        if (c) D.mons.push({ id: D.mons.length, x: c[0], y: c[1], kind: 'guardian', group: [{ mid: DG.elite, lv: D.lv + 3 }, { mid: r.pick(pool), lv: D.lv }, { mid: DG.echo, lv: D.lv }], chase: false, still: true, stun: 0 });
    }
    D.mons.forEach((m, i) => { m.id = i; });
    // ---------------------------------------------------------------- lore on the shelves
    revealAround(G, D);
    return D;
}

function makeGroup(D, r, pool, DG, depth, [x, y], endless, gentle) {
    const lv = D.lv;
    if (r.chance(0.03)) return { x, y, kind: 'treasure', group: [{ mid: 'goldling', lv }], chase: false, stun: 0 };
    if (depth >= (gentle ? 6 : 4) && r.chance(endless ? 0.18 : 0.1)) return { x, y, kind: 'elite', group: [{ mid: DG.elite, lv: lv + 1 }, ...(r.chance(0.5) ? [{ mid: r.pick(pool), lv }] : [])], chase: false, stun: 0 };
    const n = Math.min(5, r.int(1, 2) + (depth >= (gentle ? 5 : 3) ? r.int(0, 1) : 0) + (depth >= (gentle ? 8 : 6) ? r.int(0, 1) : 0) + (endless ? 1 : 0));
    const group = [];
    for (let i = 0; i < n; i++) group.push({ mid: endless && r.chance(0.15) ? DG.echo : r.pick(pool), lv: lv + (r.chance(0.2) && !gentle ? 1 : 0) });
    return { x, y, kind: 'normal', group, chase: false, stun: 0 };
}

function makeSokoban(D, vault, r, t, w) {
    // The boulder room is the vault's own antechamber: the vault becomes two rooms. The left (or top) part holds the
    // boulders and the plates; the gate between them opens when every plate is held down. Built by pulling boulders
    // off their plates from the solved position, then checked by a solver.
    const I = (x, y) => y * w + x;
    const room = { x: vault.x, y: vault.y, w: vault.w, h: vault.h };
    if (room.w * room.h < 12) return false;
    const inside = (x, y) => x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h;
    for (let attempt = 0; attempt < 20; attempt++) {
        const n = room.w * room.h >= 16 ? 2 : 1;
        const cells = [];
        for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) cells.push([x, y]);
        r.shuffle(cells);
        const plates = cells.slice(0, n);
        let boulders = plates.map((p) => [...p]);
        let pl = cells[n];
        for (let k = 0; k < 18; k++) {
            const bi = r.int(0, boulders.length - 1);
            const [dx, dy] = r.pick(DIRS);
            const b = boulders[bi];
            const p1 = [b[0] + dx, b[1] + dy], p2 = [b[0] + 2 * dx, b[1] + 2 * dy];
            if (!inside(...p1) || !inside(...p2)) continue;
            if (boulders.some((o) => (o[0] === p1[0] && o[1] === p1[1]) || (o[0] === p2[0] && o[1] === p2[1]))) continue;
            boulders[bi] = p1; pl = p2;
        }
        if (boulders.every((b, i) => b[0] === plates[i][0] && b[1] === plates[i][1])) continue;
        if (boulders.some((b) => plates.some((p) => p[0] === b[0] && p[1] === b[1]))) continue;
        // the player enters through the ring cell: the boulders must not sit right inside it
        const [rx, ry] = vault.ring;
        const entry = DIRS.map(([dx, dy]) => [rx + dx, ry + dy]).find(([x, y]) => inside(x, y));
        if (!entry || boulders.some((b) => b[0] === entry[0] && b[1] === entry[1]) || plates.some((p) => p[0] === entry[0] && p[1] === entry[1])) continue;
        if (!solveSokoban(room, boulders, plates, entry)) continue;
        // the ring cell becomes an open doorway with a reset stone; the gate moves to a chest alcove inside
        D.boulders = boulders.map((b) => [...b]);
        D.boulderStart = boulders.map((b) => [...b]);
        D.plates = plates;
        D.sokoRoom = [room.x, room.y, room.w, room.h];
        D.sokoEntry = entry;
        for (const p of plates) t[I(p[0], p[1])] = T.PLATE;
        t[I(vault.ring[0], vault.ring[1])] = T.RESET;
        D.puzzle.gate = null;
        D.puzzle.reward = true;
        return true;
    }
    return false;
}
/** Breadth-first search over boulder positions (player position normalised to its reachable region). */
export function solveSokoban(room, boulders, plates, entry, limit = 20000) {
    const inside = (x, y) => x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h;
    const key = (bs, p) => bs.map((b) => b.join(',')).sort().join(';') + '|' + p.join(',');
    const reach = (bs, p) => {
        const seen = new Set([p.join(',')]);
        const q = [p];
        let min = p;
        while (q.length) {
            const [x, y] = q.shift();
            if (y * 100 + x < min[1] * 100 + min[0]) min = [x, y];
            for (const [dx, dy] of DIRS) {
                const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
                if (!inside(nx, ny) || seen.has(k) || bs.some((b) => b[0] === nx && b[1] === ny)) continue;
                seen.add(k); q.push([nx, ny]);
            }
        }
        return { seen, min };
    };
    const solved = (bs) => plates.every((p) => bs.some((b) => b[0] === p[0] && b[1] === p[1]));
    const start = { bs: boulders, p: entry };
    const r0 = reach(boulders, entry);
    const visited = new Set([key(boulders, r0.min)]);
    const q = [start];
    let n = 0;
    while (q.length && n++ < limit) {
        const { bs, p } = q.shift();
        if (solved(bs)) return true;
        const { seen } = reach(bs, p);
        for (let i = 0; i < bs.length; i++) {
            for (const [dx, dy] of DIRS) {
                const from = [bs[i][0] - dx, bs[i][1] - dy], to = [bs[i][0] + dx, bs[i][1] + dy];
                if (!seen.has(from.join(',')) || !inside(...to) || bs.some((b) => b[0] === to[0] && b[1] === to[1])) continue;
                const nb = bs.map((b, j) => (j === i ? to : b));
                const np = [bs[i][0], bs[i][1]];
                const k = key(nb, reach(nb, np).min);
                if (visited.has(k)) continue;
                visited.add(k); q.push({ bs: nb, p: np });
            }
        }
    }
    return false;
}

function genBossFloor(G, d, seed) {
    const DG = DUNGEONS[d];
    const w = 31, h = 26;
    const t = new Array(w * h).fill(T.WALL);
    const I = (x, y) => y * w + x;
    const carve = (x0, y0, rw, rh) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) t[I(x, y)] = T.FLOOR; };
    carve(11, 19, 9, 5);           // the landing
    carve(15, 12, 1, 7);           // the long walk
    carve(7, 2, 17, 10);           // the sanctum
    const up = [15, 22];
    t[I(up[0], up[1])] = T.UP;
    t[I(13, 21)] = T.CRYSTAL;
    t[I(17, 21)] = T.SPRING;
    // pillars and a few hazards for flavour
    for (const [x, y] of [[9, 4], [21, 4], [9, 9], [21, 9]]) t[I(x, y)] = T.WALL;
    const tile = { thorn: T.THORN, lava: T.LAVA, sand: T.SAND, chasm: T.CHASM, water: T.CURRENT, shelf: T.SHELF, mixed: T.THORN }[DG.hazard];
    const cur = {};
    for (const [x, y] of [[8, 3], [22, 3], [8, 10], [22, 10]]) { t[I(x, y)] = tile; if (tile === T.CURRENT) cur[I(x, y)] = 2; }
    const lv = floorLevel(d, BOSS_FLOOR, false);
    const D = {
        d, floor: BOSS_FLOOR, endless: false, w, h, t, seen: new Array(w * h).fill(0), vis: [], px: up[0], py: up[1], chests: [], traps: [], mons: [],
        boulders: [], puzzle: null, runes: [], cur, torch: 0, steps: 0, lv, rooms: [[11, 19, 9, 5], [7, 2, 17, 10]], name: DG.name, boss: { x: 15, y: 5, dead: false }, freeze: 0, net: 0,
    };
    const kind = d === 'hush' ? 'final' : 'boss';
    const escorts = d === 'hush' ? [] : d === 'starwell' ? [{ mid: 'comet_drake', lv: lv - 2 }] : [];
    D.mons.push({ id: 0, x: 15, y: 5, kind, group: [{ mid: DG.boss, lv }, ...escorts], chase: false, still: true, stun: 0 });
    void seed;
    revealAround(G, D);
    return D;
}

/** Breadth-first distances from (sx, sy) over cells where ok(x, y). Unreached cells are -1. */
export function bfs(w, h, ok, sx, sy) {
    const dist = new Int32Array(w * h).fill(-1);
    const q = [sy * w + sx];
    dist[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
        const c = q[i], x = c % w, y = (c / w) | 0;
        for (const [dx, dy] of DIRS) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const n = ny * w + nx;
            if (dist[n] >= 0 || !ok(nx, ny)) continue;
            dist[n] = dist[c] + 1;
            q.push(n);
        }
    }
    return dist;
}

// ------------------------------------------------------------------ sight
export function lightRadius(G, D) {
    return 4 + (partyBest(G, 'light') ? 1 : 0) + (D.torch > 0 ? 2 : 0);
}
export function revealAround(G, D) {
    const r = lightRadius(G, D);
    const vis = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + r) continue;
        const x = D.px + dx, y = D.py + dy;
        if (x < 0 || y < 0 || x >= D.w || y >= D.h) continue;
        if (!los(D, D.px, D.py, x, y)) continue;
        const i = y * D.w + x;
        D.seen[i] = 1;
        vis.push(i);
    }
    D.vis = vis;
}
function los(D, x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, x = x0, y = y0;
    while (x !== x1 || y !== y1) {
        if ((x !== x0 || y !== y0) && OPAQUE.has(D.t[y * D.w + x])) return false;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x += sx; }
        if (e2 <= dx) { err += dx; y += sy; }
    }
    return true;
}
export const isVisible = (D, x, y) => D.vis.includes(y * D.w + x);

// ------------------------------------------------------------------ the player's step
/**
 * Move one tile (or bump into what is there). Returns a short code for the bot: 'move', 'bump', 'battle', 'stairs'...
 */
export function dungeonMove(G, dx, dy) {
    const D = G.dun;
    if (!D || G.battle || G.prompt) return 'busy';
    const nx = D.px + dx, ny = D.py + dy;
    if (nx < 0 || ny < 0 || nx >= D.w || ny >= D.h) return 'wall';
    D.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
    // a monster there: you charge it
    const m = D.mons.find((q) => q.x === nx && q.y === ny);
    if (m) return engage(G, D, m, true);
    const i = ny * D.w + nx, tile = D.t[i];
    // boulders
    const bi = D.boulders.findIndex((b) => b[0] === nx && b[1] === ny);
    if (bi >= 0) {
        const tx = nx + dx, ty = ny + dy;
        const [rx, ry, rw, rh] = D.sokoRoom;
        const ok = tx >= rx && ty >= ry && tx < rx + rw && ty < ry + rh && !D.boulders.some((b) => b[0] === tx && b[1] === ty) && OPEN.has(D.t[ty * D.w + tx]) && !D.mons.some((q) => q.x === tx && q.y === ty);
        if (!ok) { emit(G, 'bump', { x: nx, y: ny }); return 'bump'; }
        D.boulders[bi] = [tx, ty];
        emit(G, 'push', { x: tx, y: ty });
        if (!D.puzzle.done && D.plates.every((p) => D.boulders.some((b) => b[0] === p[0] && b[1] === p[1]))) solvePuzzle(G, D, 'The last boulder grinds into place. Something clicks open.');
    }
    if (!walkable(G, D, nx, ny) && bi < 0) return interact(G, D, nx, ny, tile);
    if (bi >= 0 && !walkable(G, D, nx, ny)) return 'bump';
    D.px = nx; D.py = ny; D.steps++; G.stats.steps++;
    if (D.torch > 0) D.torch--;
    emit(G, 'dmove', { x: nx, y: ny });
    let extra = onTile(G, D, nx, ny);
    if (G.battle || G.prompt || G.dun !== D) { revealAround(G, D); return G.battle ? 'battle' : 'tile'; }
    // currents carry you
    let guard = 0;
    const wet = D.t[ny * D.w + nx] === T.CURRENT && !hasGift(G, 'tidebreath');
    while (D.t[D.py * D.w + D.px] === T.CURRENT && !hasGift(G, 'tidebreath') && guard++ < 20) {
        const [cx, cy] = DIRS[D.cur[D.py * D.w + D.px] ?? 2];
        const qx = D.px + cx, qy = D.py + cy;
        if (!walkable(G, D, qx, qy) || D.mons.some((q) => q.x === qx && q.y === qy)) break;
        D.px = qx; D.py = qy;
        emit(G, 'dmove', { x: qx, y: qy, slide: true });
        extra = onTile(G, D, qx, qy) || extra;
        if (G.battle || G.prompt || G.dun !== D) { revealAround(G, D); return G.battle ? 'battle' : 'tile'; }
    }
    if (wet && shutIn(G, D)) {
        for (let i = 0; i < D.t.length; i++) if (D.t[i] === T.CURRENT) D.t[i] = T.FLOOR;
        D.cur = {};
        say(G, 'The current slackens and runs dry. You can walk back.');
    }
    revealAround(G, D);
    detectTraps(G, D);
    if (hasGift(G, 'thornpath')) for (const h of activeParty(G)) if (h.hp > 0) { const s = heroStats(G, h); h.hp = Math.min(s.hp, h.hp + Math.max(1, Math.round(s.hp * 0.01))); }
    // the monsters' turn (quicksand and nets give them extra steps)
    let turns = 1 + (extra === 'slow' ? 1 : 0);
    if (D.net > 0) { turns += 1; D.net--; }
    for (let k = 0; k < turns && !G.battle; k++) monstersTurn(G, D);
    return G.battle ? 'battle' : 'move';
}

function hurtParty(G, frac, why) {
    for (const h of activeParty(G)) {
        if (h.hp <= 0) continue;
        const s = heroStats(G, h);
        h.hp = Math.max(1, h.hp - Math.max(1, Math.round(s.hp * frac)));
    }
    emit(G, 'phurt', { why });
}

function onTile(G, D, x, y) {
    const i = y * D.w + x, tile = D.t[i];
    let out = null;
    checkChest(G);
    if (G.battle) return null;
    if (tile === T.THORN && !hasGift(G, 'thornpath')) hurtParty(G, 0.03, 'thorn');
    if (tile === T.LAVA && !hasGift(G, 'forgeflame')) hurtParty(G, 0.07, 'lava');
    if (tile === T.SAND && !hasGift(G, 'timesand')) { out = 'slow'; emit(G, 'sink'); }
    // traps
    const tr = D.traps.find((q) => q.x === x && q.y === y && !q.done);
    if (tr) {
        const dis = partyBest(G, 'disarm');
        if (tr.seen && rnd(G) < Math.max(0.35, dis)) { tr.done = true; emit(G, 'disarm', { x, y, k: tr.k }); say(G, 'Trap disarmed.'); }
        else springTrap(G, D, tr);
    }
    if (tile === T.DOWN) { descend(G, D); return 'stairs'; }
    if (tile === T.UP) { G.prompt = { kind: 'leave', text: D.floor === 1 || D.endless || D.floor === BOSS_FLOOR ? 'Leave the dungeon and return to town?' : 'Climb back to the surface and return to town?' }; return 'prompt'; }
    if (tile === T.RESET && D.boulderStart) { if (D.boulders.some((b, j) => b[0] !== D.boulderStart[j][0] || b[1] !== D.boulderStart[j][1]) && !D.puzzle.done) { D.boulders = D.boulderStart.map((b) => [...b]); emit(G, 'reset'); say(G, 'The boulders roll back to where they began.'); } }
    if (tile === T.RUNE && D.puzzle?.kind === 'runes' && !D.puzzle.done) {
        const rn = D.runes.find((q) => q.x === x && q.y === y);
        if (rn) {
            if (D.puzzle.seq[D.puzzle.pos] === rn.sym) {
                D.puzzle.pos++;
                emit(G, 'rune', { x, y, ok: true, n: D.puzzle.pos });
                if (D.puzzle.pos >= D.puzzle.seq.length) solvePuzzle(G, D, 'The runes flare in sequence. A gate grinds open.');
            } else {
                D.puzzle.pos = 0;
                emit(G, 'rune', { x, y, ok: false });
                hurtParty(G, 0.04, 'rune');
                say(G, 'The rune spits sparks. The sequence resets.');
            }
        }
    }
    return out;
}

function springTrap(G, D, tr) {
    tr.done = true; tr.seen = true;
    G.stats.traps++;
    emit(G, 'trap', { x: tr.x, y: tr.y, k: tr.k });
    switch (tr.k) {
        case 'spike': hurtParty(G, 0.12, 'spike'); say(G, 'Spikes shoot from the floor!'); break;
        case 'gas': hurtParty(G, 0.08, 'gas'); for (const h of activeParty(G)) h.mp = Math.max(0, h.mp - 3); say(G, 'A cloud of choking gas!'); break;
        case 'rune': for (const h of activeParty(G)) h.mp = Math.round(h.mp * 0.7); say(G, 'A drain rune! Your magic ebbs away.'); break;
        case 'net': D.net = 3; say(G, 'A net drops over you! The monsters close in.'); break;
        case 'alarm':
            for (const m of D.mons) if (!m.still) m.chase = true;
            say(G, 'An alarm wails through the halls!');
            break;
        case 'teleport': {
            const cells = [], reach = reachable(G, D);     // never into a sealed vault (1.2.0): there was no way out of one
            for (let i = 0; i < D.t.length; i++) if (D.t[i] === T.FLOOR && reach[i] >= 0 && !D.mons.some((m) => m.y * D.w + m.x === i)) cells.push(i);
            const c = cells.length ? cells[Math.floor(rnd(G) * cells.length)] : D.py * D.w + D.px;
            D.px = c % D.w; D.py = (c / D.w) | 0;
            emit(G, 'dmove', { x: D.px, y: D.py, warp: true });
            say(G, 'A teleport rune! The world lurches.');
            break;
        }
        case 'pit':
            hurtParty(G, 0.1, 'pit');
            say(G, 'The floor gives way! You fall to the floor below.');
            descend(G, D);
            break;
    }
}

/** Steps from the party to every tile it could walk to from here (-1: no way). */
const reachable = (G, D) => bfs(D.w, D.h, (x, y) => walkable(G, D, x, y), D.px, D.py);
/** Shut in with no way back to the stairs up, currents and all? Floors made before 1.2.0 could do that. */
function shutIn(G, D) {
    const W = D.w, seen = new Uint8Array(W * D.h), q = [D.py * W + D.px], drift = !hasGift(G, 'tidebreath');
    seen[q[0]] = 1;
    for (let qi = 0; qi < q.length; qi++) for (const [dx, dy] of DIRS) {
        let x = q[qi] % W + dx, y = ((q[qi] / W) | 0) + dy;
        if (!walkable(G, D, x, y)) continue;
        for (let g = 0; drift && D.t[y * W + x] === T.CURRENT && g < 20; g++) {
            const [ux, uy] = DIRS[D.cur[y * W + x] ?? 2];
            if (!walkable(G, D, x + ux, y + uy)) break;
            x += ux; y += uy;
        }
        const n = y * W + x;
        if (D.t[n] === T.UP) return false;
        if (!seen[n]) { seen[n] = 1; q.push(n); }
    }
    return D.t.includes(T.UP) && D.t[q[0]] !== T.UP;
}

function detectTraps(G, D) {
    const det = partyBest(G, 'detect');
    for (const tr of D.traps) {
        if (tr.seen || tr.done) continue;
        const dd = Math.abs(tr.x - D.px) + Math.abs(tr.y - D.py);
        if (dd <= 2 && rnd(G) < 0.04 + det * 0.6) { tr.seen = true; emit(G, 'spot', { x: tr.x, y: tr.y }); }
    }
}

export function solvePuzzle(G, D, text) {
    D.puzzle.done = true;
    G.stats.puzzles++;
    if (D.puzzle.gate) { const [gx, gy] = D.puzzle.gate; D.t[gy * D.w + gx] = T.FLOOR; }
    emit(G, 'solve', { kind: D.puzzle.kind });
    say(G, text);
    if (D.puzzle.reward) {
        const items = [...chestLoot(G, D, true), ...chestLoot(G, D, true)];
        emit(G, 'chest', { x: D.px, y: D.py, items });
    }
}
/** The party's answer to a riddle door. Wrong answers bring the door's guardians. */
export function answerRiddle(G, i) {
    const D = G.dun;
    const P = G.prompt;
    G.prompt = null;
    if (!D || !P) return;
    if (i === 0) { solvePuzzle(G, D, `"${P.opts[0]}," you answer. The door sighs and swings open.`); return; }
    say(G, 'Wrong! The door\'s guardians stir.');
    const DG = DUNGEONS[D.d];
    const pool = DG.pool.filter(([, f]) => f <= Math.max(1, D.floor)).map(([m]) => m);
    startBattle(G, [{ mid: rpick(G, pool), lv: D.lv + 1 }, { mid: rpick(G, pool), lv: D.lv + 1 }], { kind: 'normal', first: 'e', bg: DG.bg, ctx: { from: 'dungeon', riddle: true } });
}

// ------------------------------------------------------------------ bumping into things
function interact(G, D, x, y, tile) {
    const i = y * D.w + x;
    emit(G, 'bump', { x, y });
    if (BARRIER.has(tile) && shutIn(G, D)) { D.t[i] = T.FLOOR; say(G, 'From this side it gives way, and you are free.'); return 'bump'; }
    switch (tile) {
        case T.LOCK:
            if (takeItem(G, 'dungeon_key') || takeItem(G, 'lockpick')) { D.t[i] = T.DOOR; say(G, 'The lock clicks open.'); emit(G, 'unlock', { x, y }); }
            else say(G, 'Locked. A key or a lockpick would open it.');
            return 'bump';
        case T.GATE: say(G, D.puzzle?.kind === 'braziers' ? 'A sealed gate. Cold braziers stand somewhere on this floor.' : D.puzzle?.kind === 'levers' ? 'A sealed gate. Somewhere, levers wait to be pulled.' : D.puzzle?.kind === 'runes' ? 'A sealed gate, carved with runes. A stone tablet nearby may explain.' : 'A sealed gate.'); return 'bump';
        case T.BRAZIER:
            if (hasGift(G, 'forgeflame') || takeItem(G, 'torch')) {
                D.t[i] = T.LIT; emit(G, 'lit', { x, y });
                const left = countTiles(D, T.BRAZIER);
                if (!left && D.puzzle?.kind === 'braziers' && !D.puzzle.done) solvePuzzle(G, D, 'The last brazier roars alight. A gate grinds open.');
                else say(G, left ? `The brazier blazes. ${left} still cold.` : 'The brazier blazes.');
            } else say(G, 'A cold brazier. A torch would light it.');
            return 'bump';
        case T.LEVER: {
            D.t[i] = T.LEVER_ON; emit(G, 'lever', { x, y });
            const left = countTiles(D, T.LEVER);
            if (!left && D.puzzle?.kind === 'levers' && !D.puzzle.done) solvePuzzle(G, D, 'Clunk. Far away, a gate rumbles open.');
            else say(G, `Clunk. ${left} lever${left === 1 ? '' : 's'} to go.`);
            return 'bump';
        }
        case T.TABLET:
            if (D.puzzle?.kind === 'runes') { D.puzzle.known = true; say(G, `The tablet reads: ${D.puzzle.seq.map((s) => RUNE_NAMES[s]).join(', then ')}.`, { tablet: D.puzzle.seq }); }
            else say(G, 'A worn tablet. The words have been listened away.');
            return 'bump';
        case T.RIDDLE: {
            const R = RIDDLES[D.puzzle.riddle];
            if (hasGift(G, 'lore')) { solvePuzzle(G, D, `The door asks: "${R[0]}" Quillon's lore answers for you: "${R[1][0]}." It swings open.`); return 'bump'; }
            G.prompt = { kind: 'riddle', text: R[0], opts: R[1], x, y };
            return 'prompt';
        }
        case T.SEALED:
            if (hasGift(G, 'lore')) { D.t[i] = T.FLOOR; if (D.puzzle?.kind === 'gift') D.puzzle.done = true; say(G, 'You speak the shelf\'s true title. It slides aside.'); emit(G, 'unlock', { x, y }); }
            else say(G, 'A shelf of sealed books, too neatly placed. A scholar\'s lore might open it.');
            return 'bump';
        case T.SHELF: {
            if (!D.read) D.read = {};
            if (D.read[i]) { say(G, 'Dusty books.'); return 'bump'; }
            D.read[i] = true;
            if (rnd(G) < (hasGift(G, 'lore') ? 0.5 : 0.15)) loreOrLoot(G, D);
            else say(G, 'Dusty books, their pages half blank.');
            return 'bump';
        }
        case T.GATHER: {
            const DG = DUNGEONS[D.d];
            const n = rint(G, 1, 3);
            const got = {};
            for (let k = 0; k < n; k++) { const m = DG.mats[Math.min(DG.mats.length - 1, Math.floor(rnd(G) * rnd(G) * DG.mats.length * 1.3))]; got[m] = (got[m] || 0) + 1; addItem(G, m); }
            D.t[i] = T.WALL;
            G.stats.gathered += n;
            emit(G, 'gather', { x, y, items: got });
            say(G, `Gathered ${Object.entries(got).map(([k, v]) => `${itemName(k)}${v > 1 ? ` ×${v}` : ''}`).join(', ')}.`);
            return 'bump';
        }
        case T.SPRING:
            for (const h of activeParty(G)) { const s = heroStats(G, h); h.hp = s.hp; h.mp = s.mp; }
            D.t[i] = T.DRY;
            emit(G, 'spring', { x, y });
            say(G, 'You drink from the spring. Everyone is restored.');
            return 'bump';
        case T.CRYSTAL:
            G.prompt = { kind: 'crystal', text: 'A checkpoint crystal hums. You can start from this floor next time. Return to town?' };
            if (!D.endless) {
                const cp = G.checkpoints[D.d] || (G.checkpoints[D.d] = [1]);
                if (!cp.includes(D.floor)) { cp.push(D.floor); cp.sort((a, b) => a - b); emit(G, 'checkpoint', { floor: D.floor }); }
            }
            return 'prompt';
        case T.ALTAR:
            G.prompt = { kind: 'sage', d: D.d };
            return 'prompt';
        case T.WATER: say(G, 'Deep, dark water. Only one who breathes the tide could cross.'); return 'bump';
        case T.CHASM: say(G, 'A sheer drop into cloud. Only the wind could carry you across.'); return 'bump';
        case T.BRAMBLE: say(G, 'A wall of living brambles. The forest sage might part them.'); return 'bump';
        case T.MAGMA: say(G, 'A river of molten rock. Only the forge-sage\'s flame could make it safe.'); return 'bump';
        case T.DEEPSAND: say(G, 'Sand that swallows everything. Only the hourglass sage could hold it still.'); return 'bump';
        case T.LIT: case T.LEVER_ON: case T.DRY: return 'bump';
        default: return 'wall';
    }
}
function countTiles(D, tile) { let n = 0; for (const v of D.t) if (v === tile) n++; return n; }

function loreOrLoot(G, D) {
    const missing = LORE.map((_, i) => i).filter((i) => !G.dex.lore[i]);
    if (missing.length && rnd(G) < 0.6) {
        const i = missing[Math.floor(rnd(G) * missing.length)];
        G.dex.lore[i] = true;
        emit(G, 'lore', { i });
        say(G, `You found a lore page: "${LORE[i][0]}".`);
    } else {
        const it = rpick(G, ['mana_dust', 'ink_vial', 'vellum', 'glyph_thrift', 'glyph_amplify', 'ether']);
        addItem(G, it);
        say(G, `Tucked between the pages: ${itemName(it)}.`);
    }
}

// ------------------------------------------------------------------ chests and loot
function engage(G, D, m, playerFirst) {
    if (m.kind === 'chest') return 'bump';
    const DG = DUNGEONS[D.d];
    let first = null;
    if (playerFirst) first = hasGift(G, 'windstep') || rnd(G) < 0.5 ? 'p' : null;
    else first = rnd(G) < Math.max(0.05, 0.25 - partyBest(G, 'stealth') * 0.3) ? 'e' : null;
    if (m.kind === 'boss' || m.kind === 'final') {
        first = null;
        if (m.kind === 'final' && !G.flags.met_vesper) { G.flags.met_vesper = true; G.sceneQ.push('vesper_meet'); }
    }
    const kind = m.kind === 'boss' ? 'boss' : m.kind === 'final' ? 'final' : m.kind === 'elite' || m.kind === 'guardian' ? 'elite' : 'normal';
    startBattle(G, m.group, { kind, first, bg: DG.bg, music: kind === 'final' ? 'final' : undefined, ctx: { from: 'dungeon', mon: m.id } });
    return 'battle';
}

export function openChest(G, D, c) {
    c.open = true;
    G.stats.chests++;
    if (c.mimic) {
        const lv = D.lv + 1;
        startBattle(G, [{ mid: 'mimic', lv }], { kind: 'elite', bg: DUNGEONS[D.d].bg, ctx: { from: 'dungeon', mimic: true } });
        say(G, 'The chest bares its teeth! A mimic!');
        return;
    }
    const got = chestLoot(G, D, c.vault);
    emit(G, 'chest', { x: c.x, y: c.y, items: got });
}
export function chestLoot(G, D, vault) {
    const lv = D.lv;
    const tier = tierForLevel(lv);
    const luck = partyBest(G, 'drop');
    const roll = rnd(G);
    const out = [];
    const give = (id, n = 1) => { addItem(G, id, n); out.push({ id, n }); };
    if (vault) {
        if (roll < 0.45) { const g = rollGear(G, Math.min(7, tier + (rnd(G) < 0.25 ? 1 : 0)), { minRar: 2, luck }); out.push({ gear: g.uid }); }
        else if (roll < 0.65) give(rpick(G, ['glyph_amplify', 'glyph_echo', 'glyph_spread', 'glyph_siphon', 'glyph_pierce', 'glyph_hex', 'glyph_ward', 'glyph_linger']));
        else if (roll < 0.85) give(rpick(G, ['ruby', 'sapphire', 'emerald', 'topaz', 'diamond', 'onyx', 'pearl']) + (tier >= 5 ? 2 : 1));
        else { const g = Math.round(lv * 40 * (1 + rnd(G))); gainGold(G, g); out.push({ gold: g }); }
        if (rnd(G) < 0.5) give(D.endless ? 'echo_shard' : rpick(G, DUNGEONS[D.d].mats), D.endless ? rint(G, 2, 5) : 2);
        if (rnd(G) < 0.35) loreOrLoot(G, D);
        return out;
    }
    if (roll < 0.25) { const g = Math.round(lv * (8 + rnd(G) * 10)); gainGold(G, g); out.push({ gold: g }); }
    else if (roll < 0.55) give(rpick(G, tier <= 2 ? ['potion', 'potion', 'ether', 'antidote', 'torch', 'lockpick', 'phoenix', 'tent'] : tier <= 4 ? ['hi_potion', 'hi_potion', 'ether', 'remedy', 'phoenix', 'tent', 'warp_wing', 'holy_water'] : ['hi_potion', 'x_potion', 'hi_ether', 'remedy', 'phoenix', 'elixir', 'warp_wing']));
    else if (roll < 0.78) give(rpick(G, DUNGEONS[D.d].mats), rint(G, 1, 3));
    else if (roll < 0.9 + luck * 0.05) { const g = rollGear(G, tier, { luck }); out.push({ gear: g.uid }); }
    else if (roll < 0.96) give(rpick(G, ['ruby', 'sapphire', 'emerald', 'topaz', 'diamond', 'onyx', 'pearl']) + '1');
    else give(rpick(G, ['glyph_thrift', 'glyph_amplify', 'glyph_hex', 'glyph_linger', 'glyph_ward']));
    if (D.endless && rnd(G) < 0.5) give('echo_shard', rint(G, 1, 3));
    if (rnd(G) < 0.06) loreOrLoot(G, D);
    return out;
}

// ------------------------------------------------------------------ monsters
function monstersTurn(G, D) {
    if (D.freeze > 0) { D.freeze--; return; }
    const sight = Math.max(2, 6 - Math.round(partyBest(G, 'stealth') * 4) + (partyBest(G, 'scout') ? 0 : 0));
    const field = bfs(D.w, D.h, (x, y) => monWalk(D, x, y) || (x === D.px && y === D.py), D.px, D.py);
    for (const m of D.mons) {
        if (G.battle) return;
        if (m.still) continue;
        if (m.stun > 0) { m.stun--; continue; }
        const dist = Math.abs(m.x - D.px) + Math.abs(m.y - D.py);
        if (!m.chase && dist <= sight && isVisible(D, m.x, m.y)) { m.chase = m.kind !== 'treasure'; if (m.chase) emit(G, 'notice', { id: m.id }); }
        if (m.chase && dist > 16) m.chase = false;
        let step = null;
        if (m.kind === 'treasure') {
            // goldlings run away
            let best = -1;
            for (const [dx, dy] of DIRS) {
                const x = m.x + dx, y = m.y + dy;
                if (!monWalk(D, x, y) || D.mons.some((o) => o.x === x && o.y === y)) continue;
                const dd = Math.abs(x - D.px) + Math.abs(y - D.py);
                if (dd > best) { best = dd; step = [x, y]; }
            }
            if (dist > 5 && rnd(G) < 0.6) step = null;
        } else if (m.chase) {
            const here = field[m.y * D.w + m.x];
            const opts = [];
            for (const [dx, dy] of DIRS) {
                const x = m.x + dx, y = m.y + dy;
                if (x < 0 || y < 0 || x >= D.w || y >= D.h) continue;
                const f = field[y * D.w + x];
                if (f >= 0 && (here < 0 || f < here) && !D.mons.some((o) => o !== m && o.x === x && o.y === y)) opts.push([x, y]);
            }
            if (opts.length) step = opts[Math.floor(rnd(G) * opts.length)];
        } else if (rnd(G) < 0.5) {
            const [dx, dy] = DIRS[Math.floor(rnd(G) * 4)];
            const x = m.x + dx, y = m.y + dy;
            if (monWalk(D, x, y) && !D.mons.some((o) => o.x === x && o.y === y) && !(x === D.px && y === D.py)) step = [x, y];
        }
        if (!step) continue;
        if (step[0] === D.px && step[1] === D.py) { engage(G, D, m, false); return; }
        if (D.chests.some((c) => c.x === step[0] && c.y === step[1] && !c.open)) continue;
        m.x = step[0]; m.y = step[1];
    }
}

// ------------------------------------------------------------------ stairs
function descend(G, D) {
    const next = D.floor + 1;
    if (!D.endless && next > BOSS_FLOOR) return;
    G.runs[D.d] = (G.runs[D.d] || 0) + 1;
    enterFloor(G, D.d, next, D.endless);
    emit(G, 'stairs', { floor: next });
}
export function enterFloor(G, d, floor, endless = false) {
    const D = genFloor(G, d, floor, endless, G.runs[d] || 0);
    G.dun = D;
    G.loc = { at: 'dungeon', d };
    if (endless) {
        G.records.endless[d] = Math.max(G.records.endless[d] || 0, floor);
        G.stats.deepest = Math.max(G.stats.deepest, floor);
    }
    // the chest/step pickup: a chest sitting where you land is opened on arrival
    emit(G, 'floor', { d, floor, endless });
    return D;
}

/** Walking onto a chest opens it (chests block monsters but not you). */
export function checkChest(G) {
    const D = G.dun;
    if (!D) return;
    const c = D.chests.find((q) => q.x === D.px && q.y === D.py && !q.open);
    if (!c) return;
    if (c.locked) {
        const dis = partyBest(G, 'disarm');
        if (dis >= 0.5 || takeItem(G, 'lockpick') || takeItem(G, 'dungeon_key')) { c.locked = false; say(G, dis >= 0.5 ? 'Your thief picks the lock.' : 'You pick the lock.'); }
        else { say(G, 'The chest is locked. A lockpick would open it.'); return; }
    }
    openChest(G, D, c);
}

/** Remove the monster group the battle was fought against; the boss floor's sanctum opens. */
export function afterDungeonBattle(G, ctx, how) {
    const D = G.dun;
    if (!D) return;
    if (ctx.mimic) {
        if (how === 'win') { const got = chestLoot(G, D, true); emit(G, 'chest', { x: D.px, y: D.py, items: got }); }
        return;
    }
    const m = D.mons.find((q) => q.id === ctx.mon);
    if (!m) return;
    if (how === 'win' || how === 'escaped') {
        D.mons = D.mons.filter((q) => q !== m);
        if (m.kind === 'boss' || m.kind === 'final') {
            D.boss.dead = true;
            D.t[m.y * D.w + m.x] = T.ALTAR;
            emit(G, 'bossdown', { d: D.d });
        }
    } else if (how === 'fled') {
        m.stun = 4; m.chase = false;
        // step back from the monster you fled
        const dx = Math.sign(D.px - m.x), dy = Math.sign(D.py - m.y);
        if (walkable(G, D, D.px + dx, D.py + dy) && !D.mons.some((q) => q.x === D.px + dx && q.y === D.py + dy)) { D.px += dx; D.py += dy; }
        else if (m.x === D.px && m.y === D.py) { /* never share a tile */ m.x -= dx || 1; }
    }
    revealAround(G, D);
}
export { ITEMS as _ITEMS, count as _count, MONSTERS as _MONSTERS };
