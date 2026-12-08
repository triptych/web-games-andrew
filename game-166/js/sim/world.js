// Geometry shared by the hero and the foes: tile collision, line of sight, angles. Pure.

import { T, tileAt, W, H } from './dungeon.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Tiles a walker can't enter. Chasms stop walkers (only a leap crosses them); fliers pass over chasms. */
export const solidFor = (t, fly) => t === T.WALL || t === T.BLOCK || t === T.GATE || (!fly && t === T.CHASM);

/** Move a circle by (dx, dy) against the tile grid, one axis at a time so it slides along walls.
 *  Returns { hitX, hitY } so chargers know they struck a wall. */
export function moveCircle(map, o, dx, dy, r, fly = false) {
    let hitX = false, hitY = false;
    // sub-steps so a fast dash never tunnels through a 1-tile wall
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.3));
    for (let i = 0; i < n; i++) {
        const sx = dx / n, sy = dy / n;
        if (sx) {
            const nx = o.x + sx;
            if (blocked(map, nx, o.y, r, fly) && !(pen(map, nx, o.y, r, fly) < pen(map, o.x, o.y, r, fly) - 1e-9)) hitX = true; else o.x = nx;
        }
        if (sy) {
            const ny = o.y + sy;
            if (blocked(map, o.x, ny, r, fly) && !(pen(map, o.x, ny, r, fly) < pen(map, o.x, o.y, r, fly) - 1e-9)) hitY = true; else o.y = ny;
        }
    }
    return { hitX, hitY };
}

export function blocked(map, x, y, r, fly = false) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!solidFor(tileAt(map, tx, ty), fly)) continue;
        // circle vs tile box
        const cx = clamp(x, tx, tx + 1), cy = clamp(y, ty, ty + 1);
        if ((x - cx) ** 2 + (y - cy) ** 2 < r * r - 1e-9) return true;
    }
    return false;
}

/** How deep a circle overlaps solid tiles (0 when it's clear). A move that lessens it is always allowed,
 *  so nothing that ends up overlapping a wall can be trapped there. */
function pen(map, x, y, r, fly) {
    let worst = 0;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!solidFor(tileAt(map, tx, ty), fly)) continue;
        const cx = clamp(x, tx, tx + 1), cy = clamp(y, ty, ty + 1);
        worst = Math.max(worst, r - Math.hypot(x - cx, y - cy));
    }
    return worst;
}

/** Push a circle out of any wall it overlaps, to the nearest clear spot (after a leap or a teleport). */
export function unstuck(map, o, r, fly = false) {
    if (!blocked(map, o.x, o.y, r, fly)) return;
    for (let d = 0.1; d <= 1.6; d += 0.1) {
        for (let k = 0; k < 16; k++) {
            const a = k / 16 * Math.PI * 2;
            const x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d;
            if (!blocked(map, x, y, r, fly)) { o.x = x; o.y = y; return; }
        }
    }
}

/** Can a straight line pass between two points? Walls, pillars and gates block sight; chasms do not. */
export function lineClear(map, ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) {
        const t = tileAt(map, ax + (bx - ax) * i / n, ay + (by - ay) * i / n);
        if (t === T.WALL || t === T.BLOCK || t === T.GATE) return false;
    }
    return true;
}

/** The furthest point along a ray (up to len) before a wall: used to aim a charge or clip a leap. */
export function rayLen(map, x, y, ang, len, stopChasm = false) {
    const cx = Math.cos(ang), cy = Math.sin(ang);
    let d = 0;
    while (d < len) {
        const t = tileAt(map, x + cx * (d + 0.2), y + cy * (d + 0.2));
        if (t === T.WALL || t === T.BLOCK || t === T.GATE || (stopChasm && t === T.CHASM)) break;
        d += 0.2;
    }
    return Math.min(d, len);
}

export function roomAt(map, x, y) {
    return map.rooms.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) || null;
}

/** A random walkable spot near (x, y), at least minD and at most maxD away. */
export function freeSpotNear(map, rng, x, y, minD, maxD, r = 0.45) {
    for (let k = 0; k < 30; k++) {
        const a = rng() * Math.PI * 2, d = rng.range(minD, maxD);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        if (px > 1 && py > 1 && px < W - 1 && py < H - 1 && !blocked(map, px, py, r) && tileAt(map, px, py) === T.FLOOR) return { x: px, y: py };
    }
    return { x, y };
}
