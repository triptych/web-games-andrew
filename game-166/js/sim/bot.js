// An auto-player. In the Deepwood it plays through the same input the player uses; in Oakhaven it
// goes through the same act() the UI calls. The tests, the balance table and the title screen's
// attract demo all exercise the real rules this way. Pure, like the rest of js/sim.
//
// skill (0..1) sets how quickly and how often it reads a telegraph and gets out of the way.

import { currentQuest } from './quests.js';
import { PLAYER, COMBO, DASH, SPELLS } from '../config.js';
import { POTIONS, STALLS, BLESSINGS, BEACONS, SKILLS, SLOTS } from './data.js';
import { T, tileAt, idx, W, H, leapReachable, floodWalk, roomCenter } from './dungeon.js';
import { dist, angDiff, lineClear, rayLen, blocked } from './world.js';
import { tangible, lightRadius } from './combat.js';
import { nearestUsable, BAG_MAX } from './hero.js';
import { act, price, canAfford, isUpgrade, maxStartDepth, skillState } from './meta.js';
import { itemScore, upgradeCost, maxUpgrade } from './loot.js';
import { startRun } from './game.js';

const SKILL_ORDER = ['v1', 'v1', 'a1', 'a2', 'v1', 'v2', 'c1', 'v3b', 'a3a', 'v4b', 'c2', 'c3b', 'a1', 'a1', 'a3b', 'v3a', 'v4a',
    'a4a', 'a4b', 'c1', 'c1', 'c3a', 'c4a', 'c4b'];

export function makeBot({ skill = 1 } = {}) {
    return { skill, field: null, fieldKey: '', fieldT: 0, goal: null, atkT: 0, stuckT: 0, lx: 0, ly: 0, jig: 0, jigA: 0,
        dodged: {}, potT: 0, leap: null, floorT: 0, floor: -1, deathsRow: 0, lastDeaths: 0, castT: 0 };
}

// ------------------------------------------------------------------ paths
function goalField(G, bot, gx, gy) {
    const key = `${gx | 0},${gy | 0}`;
    bot.fieldT -= 1;
    if (bot.field && bot.fieldKey === key && bot.fieldT > 0) return bot.field;
    const tiles = G.run.map.tiles;
    const f = new Int16Array(W * H).fill(-1);
    const s = idx(gx | 0, gy | 0);
    f[s] = 0;
    const q = [s];
    for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = idx(x + dx, y + dy);
            if (f[j] < 0 && tiles[j] === T.FLOOR) { f[j] = f[i] + 1; q.push(j); }
        }
    }
    bot.field = f; bot.fieldKey = key; bot.fieldT = 90;
    return f;
}

/** A unit vector toward (gx, gy) along walkable ground, or null if there is no way. */
function steer(G, bot, gx, gy) {
    const p = G.p, map = G.run.map;
    const d = Math.hypot(gx - p.x, gy - p.y);
    if (d < 0.15) return { x: 0, y: 0 };
    if (d < 3 && walkLine(map, p.x, p.y, gx, gy)) return { x: (gx - p.x) / d, y: (gy - p.y) / d };
    const f = goalField(G, bot, gx, gy);
    const cx = p.x | 0, cy = p.y | 0;
    let here = f[idx(cx, cy)];
    if (here < 0) {
        // standing on a tile the field doesn't reach (an island): head straight
        return { x: (gx - p.x) / d, y: (gy - p.y) / d, lost: true };
    }
    let best = null, bv = here;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const v = f[idx(cx + dx, cy + dy)];
        if (v < 0 || v >= bv) continue;
        if (dx && dy && (map.tiles[idx(cx + dx, cy)] !== T.FLOOR || map.tiles[idx(cx, cy + dy)] !== T.FLOOR)) continue;
        bv = v; best = [cx + dx + 0.5, cy + dy + 0.5];
    }
    if (!best) return { x: (gx - p.x) / d, y: (gy - p.y) / d };
    // aim at the next tile's centre, nudged away from walls
    const ax = best[0] - p.x, ay = best[1] - p.y, l = Math.hypot(ax, ay) || 1;
    return { x: ax / l, y: ay / l };
}

function walkLine(map, ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.25);
    for (let i = 1; i <= n; i++) {
        const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n;
        if (tileAt(map, x, y) !== T.FLOOR || blocked(map, x, y, PLAYER.radius)) return false;
    }
    return true;
}

/** Walking distance (tiles) from the hero to a point, from one BFS out of the hero's tile, rebuilt
 *  every quarter second; -1 when there's no way on foot. */
function pathLen(G, bot, gx, gy) {
    const p = G.p, tiles = G.run.map.tiles;
    const here = idx(p.x | 0, p.y | 0);
    if (!bot.pfield || bot.pfT <= 0 || bot.pfFloor !== G.run.floor || bot.pfield[here] < 0 || (bot.pfHere !== here && bot.pfT < 20)) {
        const f = new Int16Array(W * H).fill(-1);
        f[here] = 0;
        const q = [here];
        for (let h = 0; h < q.length; h++) {
            const i = q[h], x = i % W, y = (i / W) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const j = idx(x + dx, y + dy);
                if (f[j] < 0 && tiles[j] === T.FLOOR) { f[j] = f[i] + 1; q.push(j); }
            }
        }
        bot.pfield = f; bot.pfT = 30; bot.pfHere = here; bot.pfFloor = G.run.floor;
    }
    bot.pfT--;
    const f = bot.pfield, x = gx | 0, y = gy | 0;
    if (f[idx(x, y)] >= 0) return f[idx(x, y)];
    // a goal on a solid tile (a chest) counts as reached from any open side
    let n = -1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const v = f[idx(x + dx, y + dy)];
        if (v >= 0 && (n < 0 || v + 1 < n)) n = v + 1;
    }
    return n;
}

// ------------------------------------------------------------------ danger
function inLine(p, t, extra) {
    const dx = Math.cos(t.ang), dy = Math.sin(t.ang);
    const px = p.x - t.x, py = p.y - t.y;
    const along = px * dx + py * dy;
    if (along < -0.5 || along > t.len + 0.5) return null;
    const side = px * dy - py * dx;
    return Math.abs(side) < t.w / 2 + extra ? { side } : null;
}

/** The way out of the most urgent danger, or null. */
function danger(G, bot) {
    const p = G.p, R = G.run, skill = bot.skill;
    const react = (1 - skill) * 0.5;
    let best = null;
    const consider = (urg, ax, ay, key) => {
        // a weaker bot misses some dodges altogether
        if (key) {
            if (bot.dodged[key] === undefined) bot.dodged[key] = hashRoll(key, G.seed) < 0.1 + 0.9 * skill ** 1.5;
            if (!bot.dodged[key]) return;
        }
        if (!best || urg > best.urg) best = { urg, x: ax, y: ay };
    };
    for (const f of R.foes) {
        if (f.hp <= 0) continue;
        for (const t of f.tels || []) {
            if (t.kind !== 'beam' && t.T - t.t < react) continue;
            const key = `${f.id}:${Math.round((G.t - (t.T - t.t)) * 10)}:${t.kind}`;
            if (t.kind === 'circle') {
                const d = dist(p, t);
                if (d < t.r + 0.7) {
                    const a = d > 0.05 ? Math.atan2(p.y - t.y, p.x - t.x) : f.face + Math.PI / 2;
                    consider(2 + (1 - t.t / t.T), Math.cos(a), Math.sin(a), key);
                }
            } else if (t.kind === 'line' || t.kind === 'beam') {
                const hit = inLine(p, t, 0.65);
                if (hit) {
                    const s = hit.side >= 0 ? 1 : -1;
                    consider(t.kind === 'beam' ? 3 : 2 + (1 - t.t / t.T), Math.sin(t.ang) * s, -Math.cos(t.ang) * s, key);
                }
            }
        }
        // a beetle or the Gearmother mid-charge, a goblin mid-lunge
        if ((f.st === 'charge' || f.st === 'lunge') && f.ang !== undefined) {
            const hit = inLine(p, { x: f.x, y: f.y, ang: f.ang, len: 6, w: f.r * 2 }, 0.5);
            if (hit) { const s = hit.side >= 0 ? 1 : -1; consider(3, Math.sin(f.ang) * s, -Math.cos(f.ang) * s, null); }
        }
    }
    for (const s of R.shots) {
        if (s.from !== 'e') continue;
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
        if (d > 2.6) continue;
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const closing = (dx * s.vx + dy * s.vy) / (d * sp);
        if (closing < 0.6) continue;
        const side = Math.sign(dx * s.vy - dy * s.vx) || 1;
        consider(1.5 + (2.6 - d), -s.vy / sp * side, s.vx / sp * side, `s${s.id}`);
    }
    for (const r of R.rings) {
        const d = dist(p, r);
        if (r.r < d && d - r.r < 1.4) consider(4, (r.x - p.x) / (d || 1), (r.y - p.y) / (d || 1), `r${Math.round(r.life * 10)}${r.x | 0}`);
    }
    return best;
}

function hashRoll(key, seed) {
    let h = seed | 0;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 2654435761);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
}

/** A free direction near `ang` (tries the given way first, then turns). */
function openWay(G, ang, need = 1.4) {
    const p = G.p, map = G.run.map;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, Math.PI]) {
        const a = ang + o;
        if (rayLen(map, p.x, p.y, a, need, true) >= need - 0.05) return a;
    }
    return ang;
}

// ------------------------------------------------------------------ the dungeon
const NONE = () => ({ x: 0, y: 0, atk: false, cast: false, dash: false, dashHeld: false, swap: false, potion: false, use: false });

export function botInput(G, bot) {
    if (G.scene !== 'dungeon' || !G.p) return NONE();
    const p = G.p, R = G.run, S = G.st;
    const out = NONE();
    bot.atkT -= 1 / 120; bot.potT -= 1 / 120; bot.castT -= 1 / 120;
    if (bot.floor !== R.floor) { bot.floor = R.floor; bot.floorT = 0; bot.leap = null; bot.dodged = {}; bot.field = null; bot.skipped = new Set(); }
    bot.floorT += 1 / 120;
    if (p.air) return out;

    // ---- a leap in progress: walk to the take-off spot, hold, let go at the charge that reaches the landing spot
    if (bot.leap) {
        const L = bot.leap;
        L.wait = (L.wait || 0) + 1 / 120;
        if (L.wait > 8) { bot.leap = null; return out; }
        if (L.from && !L.held && dist(p, L.from) > 0.3) {
            const v = steer(G, bot, L.from.x, L.from.y);
            out.x = v.x; out.y = v.y;
            return out;
        }
        const d = dist(p, L.land);
        const a = Math.atan2(L.land.y - p.y, L.land.x - p.x);
        out.x = Math.cos(a) * 0.01; out.y = Math.sin(a) * 0.01;
        if (!L.held) {
            if (d > DASH.leapMaxDist - 0.2 || d < DASH.leapMinDist - 0.6) { bot.leap = null; return out; }
            out.dash = p.dashCd <= 0; out.dashHeld = true; L.held = true; L.t = 0;
            return out;
        }
        L.t += 1 / 120;
        const need = Math.max(0, Math.min(DASH.chargeMax, (d - DASH.leapMinDist) / (DASH.leapMaxDist - DASH.leapMinDist) * DASH.chargeMax));
        out.dashHeld = !(p.charging && p.charge >= need - 1e-6);
        if (!out.dashHeld || L.t > 2) bot.leap = null;
        return out;
    }

    // ---- 1. get out of the way
    const dz = danger(G, bot);
    if (dz) {
        const a = openWay(G, Math.atan2(dz.y, dz.x));
        out.x = Math.cos(a); out.y = Math.sin(a);
        if (p.dashCd <= 0 && dz.urg >= 2.3) out.dash = true;
        return out;
    }

    // ---- 2. a potion when it's getting dangerous
    if (bot.potT <= 0 && G.meta.belt.length && (p.hp < S.maxHp * 0.42 || (p.mana < 8 && G.meta.belt.includes('blue')))) {
        out.potion = true; bot.potT = 1.2;
    }

    // ---- 3. fight
    const target = pickTarget(G, bot);
    if (target) {
        const d = dist(p, target);
        const reach = COMBO.hits[0].reach + target.r;
        const touchable = tangible(G, target);
        const sp = SPELLS[S.elements[p.el % S.elements.length]];
        // ranged first at a distance, if there's mana to spare and a clear shot
        if (d > 2.6 && d < 9 && touchable && bot.castT <= 0 && p.mana >= sp.cost + 6 && lineClear(R.map, p.x, p.y, target.x, target.y)) {
            out.cast = true; bot.castT = 0.35;
            const a = Math.atan2(target.y - p.y, target.x - p.x);
            out.x = Math.cos(a) * 0.2; out.y = Math.sin(a) * 0.2;
            return out;
        }
        // keep frost/spark handy: swap now and then when they exist
        if (S.elements.length > 1 && (R.kills + bot.floor) % 7 === 0 && p.el === 0 && d > 3) out.swap = true;
        if (d <= reach - 0.1 && touchable) {
            const a = Math.atan2(target.y - p.y, target.x - p.x);
            if (bot.atkT <= 0 && p.swingT <= 0) { out.atk = true; bot.atkT = 0.1; }
            // step back out of a slime's landing or a troll's reach between swings
            out.x = Math.cos(a) * 0.3; out.y = Math.sin(a) * 0.3;
            return out;
        }
        const v = steer(G, bot, target.x, target.y);
        out.x = v.x; out.y = v.y;
        unstick(G, bot, out);
        return out;
    }

    // ---- 4. loot, chests, posts, islands
    const goal = pickGoal(G, bot);
    if (goal) {
        if (goal.use && dist(p, goal) < 1.2) { out.use = true; out.sure = true; return out; }
        if (goal.leap) { bot.leap = goal.leap; return out; }
        const v = steer(G, bot, goal.x, goal.y);
        if (goal.kind === 'out') { bot.leap = islandExit(G); return out; }
        out.x = v.x; out.y = v.y;
        unstick(G, bot, out);
        return out;
    }
    return out;
}

function unstick(G, bot, out) {
    const p = G.p;
    if (bot.jig > 0) { bot.jig -= 1 / 120; out.x = Math.cos(bot.jigA); out.y = Math.sin(bot.jigA); return; }
    bot.stuckT += 1 / 120;
    if (bot.stuckT > 1.5) {
        if (Math.hypot(p.x - bot.lx, p.y - bot.ly) < 0.3 && (out.x || out.y)) { bot.jig = 0.35; bot.jigA = G.t * 7.3 % (Math.PI * 2); bot.field = null; }
        bot.stuckT = 0; bot.lx = p.x; bot.ly = p.y;
    }
}

function pickTarget(G, bot) {
    const p = G.p, R = G.run;
    let best = null, bs = Infinity;
    for (const f of R.foes) {
        if (f.hp <= 0 || f.st === 'sleep') continue;
        const d = dist(p, f);
        if (d > (f.aware ? 11 : 7)) continue;
        if (!lineClear(R.map, p.x, p.y, f.x, f.y) && d > 3) continue;
        const score = d - (f.aware ? 2 : 0) - (f.boss ? 3 : 0) + (f.st === 'stun' ? -2 : 0);
        if (score < bs) { bs = score; best = f; }
    }
    return best;
}

const OUT = (map) => ({ kind: 'out', x: map.entry.x, y: map.entry.y });

/** What to walk to when nothing is fighting: loot, then chests and posts, then unexplored rooms, then the way on. */
function pickGoal(G, bot) {
    const p = G.p, R = G.run, M = G.meta, S = G.st, map = R.map;
    const reach = (o) => { const n = pathLen(G, bot, o.x, o.y); return n >= 0 ? n : Infinity; };
    // drops: items (if the bag has room) and potions (if the belt does)
    let bd = 14, drop = null;
    for (const d of R.drops) {
        if (d.kind === 'item' && M.bag.length >= BAG_MAX) continue;
        if (d.kind === 'potion' && M.belt.length >= S.belt) continue;
        if (bot.skipped.has(d.id)) continue;
        const n = Math.abs(d.x - p.x) + Math.abs(d.y - p.y) < bd ? reach(d) : Infinity;
        if (n < bd) { bd = n; drop = d; }
    }
    if (drop) {
        if (reach(drop) === Infinity) bot.skipped.add(drop.id); else return { x: drop.x, y: drop.y };
    }
    const lowHp = p.hp < S.maxHp * 0.3 && !M.belt.length;
    const stranded = tileAt(map, p.x, p.y) === T.FLOOR && pathLen(G, bot, map.entry.x, map.entry.y) < 0;
    // go home when it's gone badly (off an island first: no waystone can be walked to from one)
    if (lowHp && stranded) return OUT(map);
    if (lowHp) return homeGoal(G, bot);
    // unopened chests and unlit posts we can walk to
    let best = null; bd = Infinity;
    for (const c of map.chests) {
        if (c.open || bot.skipped.has(`c${c.x},${c.y}`)) continue;
        const n = reach(c);
        if (n < bd) { bd = n; best = { x: c.x, y: c.y, use: true }; }
    }
    for (const q of map.posts) {
        if (q.lit) continue;
        const n = reach(q);
        if (n < bd) { bd = n; best = { x: q.x, y: q.y, use: true }; }
    }
    if (best && bd < Infinity) return best;
    // stranded on an island (its chest open): jump back
    if (stranded) return OUT(map);
    // relic chests on islands: leap over
    for (const isl of map.islands) {
        const c = map.chests.find((ch) => ch.x === isl.x && ch.y === isl.y);
        if (!c || c.open || bot.skipped.has(`c${c.x},${c.y}`)) continue;
        if (bot.skill < 0.5) { bot.skipped.add(`c${c.x},${c.y}`); continue; }
        const from = leapReachable(map, isl);
        if (!from) { bot.skipped.add(`c${c.x},${c.y}`); continue; }
        if (dist(p, from) > 0.4) return { x: from.x, y: from.y };
        return { leap: { from, land: { x: isl.x, y: isl.y } } };
    }
    // rooms not yet seen
    let room = null; bd = Infinity;
    for (const r of map.rooms) {
        if (r.kind === 'boss' || r.kind === 'exit') continue;
        const c = roomCenter(r);
        if (R.seen[idx(c.x | 0, c.y | 0)] === 1) continue;
        const spot = nearestFloor(map, r);
        if (!spot) continue;
        const n = reach(spot);
        if (n < bd) { bd = n; room = spot; }
    }
    if (room && bot.floorT < 240) return room;
    // the way on
    if (map.boss && !R.bossDone) { const a = roomCenter(map.rooms[map.exit]); return { x: a.x, y: a.y }; }
    if (shouldGoHome(G, bot)) return homeGoal(G, bot);
    if (map.stairs) return { x: map.stairs.x, y: map.stairs.y, use: true };
    return null;
}

function nearestFloor(map, r) {
    const c = roomCenter(r);
    let best = null, bd = Infinity;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (map.tiles[idx(x, y)] !== T.FLOOR) continue;
        const d = Math.abs(x + 0.5 - c.x) + Math.abs(y + 0.5 - c.y);
        if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    return best;
}

function homeGoal(G, bot) {
    const map = G.run.map;
    const opts = [map.waystone, map.homestone].filter(Boolean);
    let best = opts[0], bd = Infinity;
    for (const o of opts) { const n = pathLen(G, bot, o.x, o.y); if (n >= 0 && n < bd) { bd = n; best = o; } }
    return { x: best.x, y: best.y, use: true };
}

function shouldGoHome(G, bot) {
    const R = G.run, p = G.p, S = G.st, M = G.meta;
    if (R.map.boss && R.bossDone) return true;                // a boss down: bank it and spend it
    if (p.hp < S.maxHp * 0.45 && M.belt.length === 0) return true;
    if (M.bag.length >= BAG_MAX - 1) return true;
    return false;
}

function islandExit(G) {
    const p = G.p, map = G.run.map;
    const reach = floodWalk(map, map.rooms[map.start]);
    let best = null, bd = Infinity;
    for (let y = (p.y | 0) - 6; y <= (p.y | 0) + 6; y++) for (let x = (p.x | 0) - 6; x <= (p.x | 0) + 6; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H || !reach[idx(x, y)]) continue;
        const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (d < bd && d < DASH.leapMaxDist - 0.7 && d > 1 && lineClear(map, p.x, p.y, x + 0.5, y + 0.5)) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    if (!best) return null;
    // land a little past the edge tile's centre, so the hero clears the chasm with room to spare
    const a = Math.atan2(best.y - p.y, best.x - p.x);
    const dd = Math.max(DASH.leapMinDist, bd + 0.3);
    return { from: null, land: { x: p.x + Math.cos(a) * dd, y: p.y + Math.sin(a) * dd } };
}

// ------------------------------------------------------------------ Oakhaven
/** Spend, equip, learn and set off again. Returns the actions taken (for the tests' log). */
export function botVillage(G, bot) {
    const M = G.meta, log = [];
    const doo = (a) => { const r = act(G, a); if (r.ok) log.push(a.type + (a.key || a.kind || a.stall || '')); return r.ok; };
    if (M.deaths > bot.lastDeaths) bot.deathsRow++; else bot.deathsRow = 0;
    bot.lastDeaths = M.deaths;
    // the opening talk, then hand in whatever quest is done (rewards first, spending after)
    if (!M.intro) doo({ type: 'intro' });
    while (M.quest.ready && doo({ type: 'quest' }));
    while (M.quest.ready && doo({ type: 'quest' }));
    // do what the current quest asks when it's a purchase (a player following the quests would)
    const q = currentQuest(G);
    if (q && !M.quest.ready && q.id === 'blessing') doo({ type: 'bless', key: 'vigor' });
    if (q && !M.quest.ready && q.id === 'stall') for (const s of ['smithy', 'apothecary', 'cartographer']) if (doo({ type: 'stall', stall: s })) break;
    while (M.quest.ready && doo({ type: 'quest' }));
    // gear: wear the best of each slot, salvage the rest
    for (const it of [...M.bag]) if (isUpgrade(G, it)) doo({ type: 'equip', id: it.id });
    for (const it of [...M.bag]) doo({ type: 'salvage', id: it.id });
    // skills in a fixed order
    for (const k of SKILL_ORDER) { if (M.points <= 0) break; const s = skillState(G, k); if (s.can) doo({ type: 'learn', key: k }); }
    // a beacon whenever one can be lit
    while (M.beacons < BEACONS.length && doo({ type: 'beacon' }));
    // potions: fill the belt with draughts (a tonic or two once the apothecary brews them)
    const want = ['red', 'red', 'blue', 'red', 'orange', 'green'];
    for (const k of want) {
        if (M.belt.length >= G.st.belt) break;
        if ((POTIONS[k].stall || 0) > M.stalls.apothecary) continue;
        doo({ type: 'buyPotion', kind: k });
    }
    while (M.belt.length < G.st.belt && doo({ type: 'buyPotion', kind: 'red' }));
    // keep enough for the next beacon if it's close; otherwise invest
    const next = BEACONS[M.beacons];
    const saving = next && (!next.cost.heart || M.hearts[next.cost.heart - 1]) && M.gold >= next.cost.gold * 0.6;
    if (!saving) {
        for (const s of ['blade', 'cloak', 'focus']) {
            const it = M.equip[s];
            if (it && it.up < maxUpgrade(M.stalls.smithy)) doo({ type: 'upgrade', id: it.id });
        }
        for (const s of ['apothecary', 'smithy', 'cartographer']) doo({ type: 'stall', stall: s });
        const order = Object.keys(BLESSINGS).sort((a, b) => (M.blessings[a] || 0) - (M.blessings[b] || 0));
        for (const k of order) doo({ type: 'bless', key: k });
    }
    // past the ending: Starlight into the Starwell, the cheapest constellation of the fox, the bear and the owl
    if (M.ended) {
        for (let guard = 0; guard < 20; guard++) {
            const k = ['fox', 'bear', 'owl'].sort((a, b) => (M.stars[a] || 0) - (M.stars[b] || 0))[0];
            if (!doo({ type: 'star', key: k })) break;
        }
    }
    // and whatever the shopping finished
    while (M.quest.ready && doo({ type: 'quest' }));
    // set off
    const depth = Math.max(1, maxStartDepth(G) - (bot.deathsRow >= 2 ? 1 : 0));
    startRun(G, depth);
    log.push('start' + depth);
    return log;
}

/** Play the whole game: village and Deepwood, for up to `limit` seconds of game time.
 *  stepFn is game.step (passed in so this module needn't import it twice). */
export function playCampaign(G, bot, stepFn, limit, { dt = 1 / 120, onStep = null, post = false } = {}) {
    let t = 0;
    while (t < limit) {
        if (G.scene === 'village') {
            if (G.meta.ended && !post) break;
            botVillage(G, bot);
            continue;
        }
        stepFn(G, botInput(G, bot), dt);
        t += dt;
        if (onStep) onStep(G);
        G.events.length = 0;
    }
    return t;
}

export { SLOTS, STALLS, SKILLS, itemScore, upgradeCost, price, canAfford, lightRadius };
