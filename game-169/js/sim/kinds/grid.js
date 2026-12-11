// Grid puzzles: rune stones (push stones onto sigils), frost slides (slide until something stops you) and ghost
// patrols (reach the door without stepping into a ghost's gaze). Pure. They share one tile language, and the
// guardians' powers change what the apprentice may cross:
//
//   #  wall          .  floor          @  start          *  exit door (frost slides, ghost patrols)
//   o  rune stone    x  sigil          O  stone on sigil  H  heavy idol (Titan's Grip)  h  idol on sigil
//   f  fire (Ember Ward)   c  chasm (Night Wings; a pushed stone fills it)   w  water (Tidecall freezes it)
//   v  spirit veil (Veil Sight)   ,  snow (stops a slide)   (space) outside the room
//
// A level is { rows: [...], ghosts?: [{ path: [[x,y],...] }] }. A ghost walks its path one step per move of
// yours and looks RANGE cells ahead; the path is a closed loop.

export const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
export const GHOST_RANGE = 3;
const NEED = { f: 'ember', c: 'wings', v: 'veil', w: 'tide' };

export function parse(level) {
    const rows = level.rows;
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const tiles = [], stones = [];
    let px = 0, py = 0;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let c = rows[y][x] ?? ' ';
            if (c === '@') { px = x; py = y; c = '.'; }
            else if (c === 'o') { stones.push({ x, y, heavy: false }); c = '.'; }
            else if (c === 'O') { stones.push({ x, y, heavy: false }); c = 'x'; }
            else if (c === 'H') { stones.push({ x, y, heavy: true }); c = '.'; }
            else if (c === 'h') { stones.push({ x, y, heavy: true }); c = 'x'; }
            tiles.push(c);
        }
    }
    return { w, h, tiles, stones, px, py };
}

export const tileAt = (S, x, y) => (x < 0 || y < 0 || x >= S.w || y >= S.h ? '#' : S.tiles[y * S.w + x]);

/** Can the apprentice stand on this tile? */
export function walkable(t, abil) {
    if (t === '.' || t === 'x' || t === '*' || t === ',') return true;
    const need = NEED[t];
    return !!need && abil.includes(need);
}

const stoneAt = (S, x, y) => S.stones.findIndex((s) => s.x === x && s.y === y);

// ------------------------------------------------------------------ rune stones (sokoban)

export const runes = {
    init(def) { const S = parse(def.level); return { ...S, filled: [] }; },

    apply(S, c, abil) {
        const d = DIRS[c.dir];
        if (!d) return null;
        const nx = S.px + d[0], ny = S.py + d[1];
        const si = stoneAt(S, nx, ny);
        if (si >= 0) {
            const s = S.stones[si];
            if (s.heavy && !abil.includes('grip')) return null;
            const bx = nx + d[0], by = ny + d[1];
            const bt = tileAt(S, bx, by);
            if (stoneAt(S, bx, by) >= 0) return null;
            if (bt === 'c') {                       // the stone drops into the chasm and fills it
                S.stones.splice(si, 1);
                S.tiles[by * S.w + bx] = '.';
                S.filled.push(by * S.w + bx);
                S.px = nx; S.py = ny;
                return [{ type: 'fill', x: bx, y: by }];
            }
            if (bt !== '.' && bt !== 'x') return null;
            s.x = bx; s.y = by;
            S.px = nx; S.py = ny;
            return [{ type: 'push', x: bx, y: by, onSigil: bt === 'x' }];
        }
        if (!walkable(tileAt(S, nx, ny), abil)) return null;
        S.px = nx; S.py = ny;
        return [{ type: 'step' }];
    },

    won(S) {
        for (let i = 0; i < S.tiles.length; i++) {
            if (S.tiles[i] === 'x' && stoneAt(S, i % S.w, (i / S.w) | 0) < 0) return false;
        }
        return true;
    },

    key(S) {
        return S.px + ',' + S.py + '|' + S.stones.map((s) => s.y * S.w + s.x).sort((a, b) => a - b).join(',') + '|' + S.filled.join(',');
    },
};

// ------------------------------------------------------------------ frost slides

export const ice = {
    init(def) { return parse(def.level); },

    apply(S, c, abil) {
        const d = DIRS[c.dir];
        if (!d) return null;
        let x = S.px, y = S.py, n = 0;
        for (;;) {
            const t = tileAt(S, x + d[0], y + d[1]);
            if (stoneAt(S, x + d[0], y + d[1]) >= 0 || !walkable(t, abil)) break;
            x += d[0]; y += d[1]; n++;
            if (t === '*' || t === ',') break;          // the door catches you; snow stops you
        }
        if (!n) return null;
        S.px = x; S.py = y;
        return [{ type: 'slide', n }];
    },

    won(S) { return tileAt(S, S.px, S.py) === '*'; },
    key(S) { return S.px + ',' + S.py; },
};

// ------------------------------------------------------------------ ghost patrols

/** Where ghost g stands at time t, and which way it faces (the direction of its last step). */
export function ghostPose(g, t) {
    const n = g.path.length;
    const [x, y] = g.path[t % n];
    const [qx, qy] = g.path[(t + n - 1) % n];
    let fx = Math.sign(x - qx), fy = Math.sign(y - qy);
    if (!fx && !fy) { const [ax, ay] = g.path[(t + 1) % n]; fx = Math.sign(ax - x); fy = Math.sign(ay - y); }
    return { x, y, fx, fy };
}

/** Every cell ghost g can see at time t: its own and up to GHOST_RANGE ahead, until a wall or veil. */
export function ghostSight(S, g, t) {
    const p = ghostPose(g, t);
    const out = [[p.x, p.y]];
    if (!p.fx && !p.fy) return out;
    for (let i = 1; i <= GHOST_RANGE; i++) {
        const x = p.x + p.fx * i, y = p.y + p.fy * i, tl = tileAt(S, x, y);
        if (tl === '#' || tl === ' ' || tl === 'v') break;
        out.push([x, y]);
    }
    return out;
}

const period = (gs) => gs.reduce((l, g) => { const n = g.path.length; let a = l, b = n; while (b) [a, b] = [b, a % b]; return (l * n) / a; }, 1);

export const ghosts = {
    init(def) {
        const S = parse(def.level);
        return { ...S, sx: S.px, sy: S.py, t: 0, gs: def.level.ghosts.map((g) => ({ path: g.path })), period: period(def.level.ghosts) };
    },

    seen(S) { return S.gs.some((g) => ghostSight(S, g, S.t).some(([x, y]) => x === S.px && y === S.py)); },

    apply(S, c, abil) {
        let nx = S.px, ny = S.py;
        if (c.dir !== 'z') {
            const d = DIRS[c.dir];
            if (!d) return null;
            nx += d[0]; ny += d[1];
            if (!walkable(tileAt(S, nx, ny), abil)) return null;
        }
        const ox = S.px, oy = S.py;
        S.px = nx; S.py = ny; S.t++;
        // caught in a gaze, or walked through a ghost walking through you
        const swap = S.gs.some((g) => {
            const a = ghostPose(g, S.t - 1), b = ghostPose(g, S.t);
            return a.x === nx && a.y === ny && b.x === ox && b.y === oy;
        });
        if (swap || ghosts.seen(S)) {
            S.px = S.sx; S.py = S.sy; S.t = 0;
            return [{ type: 'caught', x: nx, y: ny }];
        }
        return [{ type: c.dir === 'z' ? 'wait' : 'step' }];
    },

    won(S) { return tileAt(S, S.px, S.py) === '*'; },
    key(S) { return S.px + ',' + S.py + ',' + (S.t % S.period); },
};

/** Breadth-first search over a kind's states. Returns the shortest list of commands, or null. */
export function bfs(K, S0, abil, cmds, limit = 400000) {
    const clone = (S) => JSON.parse(JSON.stringify(S));
    if (K.won(S0)) return [];
    const seen = new Set([K.key(S0)]);
    let frontier = [{ S: S0, path: [] }];
    while (frontier.length) {
        const next = [];
        for (const { S, path } of frontier) {
            for (const c of cmds) {
                const T = clone(S);
                const ev = K.apply(T, c, abil);
                if (!ev || ev.some((e) => e.type === 'caught')) continue;
                const k = K.key(T);
                if (seen.has(k)) continue;
                seen.add(k);
                const p = path.concat([c]);
                if (K.won(T)) return p;
                if (seen.size > limit) return null;
                next.push({ S: T, path: p });
            }
        }
        frontier = next;
    }
    return null;
}

const MOVE = ['u', 'd', 'l', 'r'].map((dir) => ({ dir }));
export const MOVE_CMDS = MOVE;
export const GHOST_CMDS = MOVE.concat([{ dir: 'z' }]);
