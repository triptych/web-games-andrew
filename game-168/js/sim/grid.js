// Broadside Bay — the battle grid: terrain, lanes and paths. Pure.
//
// Tiles are addressed (x, y) with x the column; world coordinates are in tiles, a tile's centre at (x + .5, y + .5).

import { COLS, ROWS } from '../config.js';
import { MAPS } from './data/maps.js';

export const WATER = '~', SAND = '.', REEF = 'o', PALM = 'T', ROCK = '^', HOARD = 'H';

export const tileAt = (grid, x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : grid.rows[y][x]);
export const key = (x, y) => y * COLS + x;

/** What a crew kind can stand on or move through. */
export function terrainOk(kind, ch) {
    return kind === 'ship' ? ch === WATER : ch === SAND;
}

/** Expand a waypoint list into the tile path it walks, one tile a step. */
function expand(pts) {
    const out = [[pts[0][0], pts[0][1]]];
    for (let i = 1; i < pts.length; i++) {
        let [x, y] = out[out.length - 1];
        const [tx, ty] = pts[i];
        while (x !== tx || y !== ty) {
            x += Math.sign(tx - x);
            y += Math.sign(ty - y);
            out.push([x, y]);
        }
    }
    return out;
}

/**
 * Every lane as a tile path that ends on the hoard. A lane that ends on another lane of its kind (a merge) carries on
 * along that lane from the meeting tile.
 */
export function buildLanes(map) {
    const hx = map.rows.findIndex((r) => r.includes(HOARD));
    const H = [map.rows[hx].indexOf(HOARD), hx];
    const tiles = map.lanes.map((l) => expand(l.pts));
    const adjH = ([x, y]) => Math.abs(x - H[0]) + Math.abs(y - H[1]) === 1;
    const lanes = map.lanes.map((l, i) => {
        let path = tiles[i].slice();
        let guard = 0;
        while (!adjH(path[path.length - 1]) && guard++ < 4) {
            const [ex, ey] = path[path.length - 1];
            let joined = false;
            for (let j = 0; j < tiles.length && !joined; j++) {
                if (j === i || map.lanes[j].kind !== l.kind) continue;
                const at = tiles[j].findIndex(([x, y]) => x === ex && y === ey);
                if (at >= 0) { path = path.concat(tiles[j].slice(at + 1)); joined = true; }
            }
            if (!joined) break;
        }
        path.push(H.slice());
        return { kind: l.kind, path, len: path.length - 1 };
    });
    return { lanes, hoard: H };
}

/** The battle grid for a map id: rows, lanes, which tiles are lane tiles. Derived, never saved. */
const cache = {};
export function gridFor(mapId) {
    if (cache[mapId]) return cache[mapId];
    const map = MAPS[mapId];
    const { lanes, hoard } = buildLanes(map);
    const laneSet = new Set();
    for (const l of lanes) for (const [x, y] of l.path) laneSet.add(key(x, y));
    return (cache[mapId] = { id: mapId, rows: map.rows, lanes, hoard, laneSet });
}

/** A point `d` tiles along a lane path, in world coordinates, and the direction it faces. */
export function along(lane, d) {
    const p = lane.path;
    const n = p.length - 1;
    const c = Math.max(0, Math.min(n, d));
    const i = Math.min(n - 1, Math.floor(c));
    const f = c - i;
    const [x0, y0] = p[i], [x1, y1] = p[i + 1];
    return { x: x0 + (x1 - x0) * f + 0.5, y: y0 + (y1 - y0) * f + 0.5, dx: x1 - x0, dy: y1 - y0 };
}

/** Can a crew member of this kind be placed on (x, y)? Occupancy is checked by the caller. */
export function placeable(grid, kind, x, y) {
    const ch = tileAt(grid, x, y);
    return ch !== null && terrainOk(kind, ch) && !grid.laneSet.has(key(x, y));
}

/** Shortest 4-way path over the kind's own terrain (lane tiles may be crossed). [] if unreachable. */
export function findPath(grid, kind, sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    const prev = new Map([[key(sx, sy), -1]]);
    const q = [[sx, sy]];
    for (let qi = 0; qi < q.length; qi++) {
        const [x, y] = q[qi];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, k = key(nx, ny);
            if (prev.has(k)) continue;
            const ch = tileAt(grid, nx, ny);
            if (ch === null || !terrainOk(kind, ch)) continue;
            prev.set(k, key(x, y));
            if (nx === tx && ny === ty) {
                const out = [];
                let c = k;
                while (c !== key(sx, sy)) { out.unshift([c % COLS, Math.floor(c / COLS)]); c = prev.get(c); }
                return out;
            }
            q.push([nx, ny]);
        }
    }
    return [];
}
