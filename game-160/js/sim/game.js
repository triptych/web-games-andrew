// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// Real time: step(G, inp, dt) walks the apprentice and turns the day. Everything else is a command: act(G, cmd)
// validates, resolves at once, pushes events and returns { ok, msg, ... } for the UI.

import { PLAYER, TIME, REACH, BAG, XP, FRIENDSHIP, NODE, BOARD, SKILLS, levelXp, skillXp, MAX_LEVEL } from '../config.js';
import { makeRng, hash3 } from '../rng.js';
import { getWorld, walkable, collidersNear, groundAt, onPath, placeName, findPath } from './world.js';
import { ITEMS, RECIPES, RECIPE, DEVICES, SPELLS } from './data/items.js';
import { FRIENDS, FRIEND_IDS, HEART, MAX_HEARTS, SCENE_HEARTS } from './data/friends.js';
import { RANKS } from './data/story.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const SAVE_V = 1;
const WEATHERS = ['clear', 'clear', 'clear', 'clear', 'cloudy', 'cloudy', 'mist', 'rain', 'rain'];

// ------------------------------------------------------------------ new game
export function newGame(seed = 1) {
    const W = getWorld(seed);
    const T = W.stations.door;
    const G = {
        v: SAVE_V, seed, rng: makeRng(seed ^ 0xa11ce),
        day: 1, clock: TIME.dayStart, weather: 'clear', tomorrow: null,
        zone: 'over',
        player: { x: T.x, z: T.z + 4, face: 0, moving: 0, speed: 0 },
        bag: {}, pantry: {}, bagSlots: BAG.slots, silver: 20,
        xp: 0, level: 1,
        skills: Object.fromEntries(SKILLS.map((s) => [s, { lvl: 1, xp: 0 }])),
        rank: 0,
        recipesKnown: RECIPES.filter((r) => r.page === 0 && !r.hidden).map((r) => r.id),
        brewed: {}, seen: {},
        nodes: new Array(W.nodes.length).fill(-99),
        bloomed: {},
        friends: Object.fromEntries(FRIEND_IDS.map((id) => [id, { pts: 0, met: false, talked: 0, gifted: 0, trades: {}, scenes: [], dating: false, known: {} }])),
        partner: null,
        board: [],
        devices: { alembic: null, kiln: null },
        spells: {},
        flags: { prologue: false },
        stats: { picked: 0, crafted: 0, walked: 0, gifts: 0, quests: 0, discovered: 0 },
        today: { picked: 0, crafted: 0, quests: 0, xp: 0 },
        near: null,
        nav: null,
        events: [],
    };
    G.board = makeBoard(G);
    return G;
}

export const world = (G) => getWorld(G.seed);
export const hearts = (G, id) => Math.floor(G.friends[id].pts / HEART);
export const isNight = (G) => G.clock >= 20 * 60 || G.clock < 6 * 60;
export const absTime = (G) => G.day * 1440 + G.clock;
export const fullMoon = (G) => G.day % 8 === 4;
export const atHome = (G) => G.zone === 'over' && Math.hypot(G.player.x - world(G).L.tower.x, G.player.z - world(G).L.tower.z) < 26;
export const spellOn = (G, s) => G.spells[s] === G.day;
export const lowTide = (G) => spellOn(G, 'tidecall') || (G.clock >= 600 && G.clock < 840) || G.clock >= 1320 || G.clock < 120;
export const clockText = (c) => { const m = Math.floor(c) % 1440; const h = Math.floor(m / 60), mm = Math.floor(m % 60); return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

// ------------------------------------------------------------------ items: the satchel and the pantry
export const keyOf = (id, q) => `${id}|${q}`;
export const parseKey = (k) => { const [id, q] = k.split('|'); return { id, q: +q }; };
export const bagUsed = (G) => Object.keys(G.bag).length;

export function addItem(G, id, q, n = 1, where = 'bag') {
    const k = keyOf(id, q);
    if (where === 'bag') {
        if (!G.bag[k] && bagUsed(G) >= G.bagSlots) {
            if (!atHome(G)) return false;
            where = 'pantry';                     // at home, an overflow goes on the shelf
        }
    }
    const box = where === 'bag' ? G.bag : G.pantry;
    box[k] = (box[k] || 0) + n;
    if (!G.seen[id]) { G.seen[id] = true; G.events.push({ type: 'newitem', item: id }); }
    return true;
}

/** How many of an item you can use here: the satchel, plus the pantry when you are home. */
export function countItem(G, id, minQ = 1, bagOnly = false) {
    let n = 0;
    for (const box of bagOnly || !atHome(G) ? [G.bag] : [G.bag, G.pantry]) {
        for (const k in box) { const p = parseKey(k); if (p.id === id && p.q >= minQ) n += box[k]; }
    }
    return n;
}
export function countCat(G, cat) {
    let n = 0;
    for (const box of atHome(G) ? [G.bag, G.pantry] : [G.bag]) for (const k in box) if (ITEMS[parseKey(k).id].cat === cat) n += box[k];
    return n;
}
/** Remove n of an item (lowest quality first unless best); returns the qualities taken. */
export function takeItem(G, id, n = 1, minQ = 1, best = false) {
    const out = [];
    const boxes = atHome(G) ? [G.pantry, G.bag] : [G.bag];
    const order = best ? [3, 2, 1] : [1, 2, 3];
    for (const q of order) {
        if (q < minQ) continue;
        for (const box of boxes) {
            const k = keyOf(id, q);
            while (box[k] && out.length < n) { box[k]--; out.push(q); if (!box[k]) delete box[k]; }
        }
    }
    return out;
}
function takeKey(G, k) {
    for (const box of atHome(G) ? [G.bag, G.pantry] : [G.bag]) if (box[k]) { box[k]--; if (!box[k]) delete box[k]; return true; }
    return false;
}
const hasKey = (G, k) => (G.bag[k] || 0) + (atHome(G) ? G.pantry[k] || 0 : 0);

// ------------------------------------------------------------------ growth
export function addXp(G, n) {
    if (n <= 0) return;
    G.xp += n; G.today.xp += n;
    while (G.level < MAX_LEVEL && G.xp >= levelXp(G.level + 1)) {
        G.level++;
        G.events.push({ type: 'level', level: G.level });
    }
}
export function addSkill(G, s, n) {
    const sk = G.skills[s];
    sk.xp += n;
    while (sk.lvl < 10 && sk.xp >= skillXp(sk.lvl + 1)) { sk.lvl++; G.events.push({ type: 'skill', skill: s, lvl: sk.lvl }); }
}

// ------------------------------------------------------------------ forage nodes
export function nodeShows(G, n) {
    const it = ITEMS[n.item];
    if (G.bloomed[n.id] === G.day) return true;
    const picked = G.nodes[n.id];
    if (picked >= 0 && G.day - picked < NODE.regrow[it.rarity]) return false;
    if (it.when === 'night' && !isNight(G)) return false;
    if (it.when === 'morning' && !(G.clock >= 300 && G.clock < 660)) return false;
    if (it.weather === 'rain' && G.weather !== 'rain') return false;
    if (it.tide === 'low' && !lowTide(G)) return false;
    let chance = NODE.showChance[it.rarity];
    if (it.rarity === 'r' && spellOn(G, 'seeker')) chance = NODE.seekerRare;
    if (fullMoon(G) && (it.asp.m || 0) >= 2) chance = 1;
    return hash3(n.id, G.day, G.seed) < chance;
}

function harvest(G, n) {
    const it = ITEMS[n.item];
    const f = G.skills.forage.lvl;
    const r = G.rng();
    let q = 1;
    const p3 = 0.025 * f + (it.rarity === 'r' ? 0.1 : 0) + (fullMoon(G) && it.asp.m ? 0.12 : 0);
    if (r < p3) q = 3; else if (r < p3 + 0.16 + 0.045 * f) q = 2;
    const extra = it.rarity === 'c' && G.rng() < 0.04 * f ? 1 : 0;
    if (!addItem(G, n.item, q, 1 + extra)) { G.events.push({ type: 'bagfull' }); return false; }
    G.nodes[n.id] = G.day;
    G.stats.picked++; G.today.picked++;
    addXp(G, XP.pick[it.rarity]);
    addSkill(G, 'forage', { c: 3, u: 6, r: 14, l: 0 }[it.rarity]);
    G.events.push({ type: 'pick', item: n.item, q, n: 1 + extra, node: n.id, x: n.x, z: n.z, rarity: it.rarity });
    return true;
}

// ------------------------------------------------------------------ friends in the world
const NPC_SPOT = (W, id) => {
    const L = W.L;
    if (id === 'elowen') return { x: L.oak.x, z: L.oak.z + 3.2, r: 2.2 };
    if (id === 'pip') return { x: L.garden.x, z: L.garden.z, r: 3.5 };
    if (id === 'sylas') return { x: L.ford.x, z: L.ford.z, r: 2.4 };
    if (id === 'grubnik') return { x: L.stall.x, z: L.stall.z, r: 0.6 };
    if (id === 'nerissa') return { x: L.cove.x, z: L.cove.z, r: 3 };
    return { x: L.tower.x, z: L.tower.z, r: 0 };
};
/** Where a friend is right now, and whether they are out. Deterministic from the clock. */
export function npcState(G, id) {
    const W = world(G);
    const F = FRIENDS[id];
    const c = G.clock;
    let [h0, h1] = F.hours;
    if (F.rainAllDay && G.weather === 'rain') h0 = 8 * 60;
    const present = G.zone === 'over' && c >= h0 && c <= h1;
    const s = NPC_SPOT(W, id);
    const idx = FRIEND_IDS.indexOf(id);
    const a = c * 0.035 + idx * 1.7;
    const pause = Math.sin(c * 0.021 + idx) > 0.2;               // stand still a while, then stroll
    const t = pause ? Math.floor(a / 1.2) * 1.2 : a;
    return { present, x: s.x + Math.cos(t) * s.r, z: s.z + Math.sin(t * 0.8) * s.r * 0.7, walking: !pause && s.r > 1, face: t + Math.PI / 2 };
}
export const orrinSpot = (W) => W.stations.orrin;

// ------------------------------------------------------------------ what is in reach
export function findNear(G) {
    const W = world(G), p = G.player;
    let best = null, bd = Infinity;
    const consider = (d, r, o) => { if (d < r && d < bd) { bd = d; best = o; } };
    for (const n of W.nodes) {
        if (n.zone !== G.zone || Math.abs(n.x - p.x) > 4 || Math.abs(n.z - p.z) > 4) continue;
        if (!nodeShows(G, n)) continue;
        consider(Math.hypot(n.x - p.x, n.z - p.z), REACH.node, { kind: 'node', id: n.id, item: n.item, label: `Pick ${ITEMS[n.item].name}` });
    }
    if (G.zone === 'over') {
        for (const id of FRIEND_IDS) {
            const s = npcState(G, id);
            if (!s.present) continue;
            consider(Math.hypot(s.x - p.x, s.z - p.z) - 0.4, REACH.npc, { kind: 'npc', id, label: `Talk to ${FRIENDS[id].name.split(' ')[0]}` });
        }
        const st = W.stations;
        if (Math.hypot(st.door.x - p.x, st.door.z - p.z) < 22) {
            for (const [id, s] of Object.entries(st)) {
                if (id === 'alembic' && G.rank < DEVICES.alembic.rank && !G.devices.alembic) continue;
                if (id === 'kiln' && G.rank < DEVICES.kiln.rank && !G.devices.kiln) continue;
                consider(Math.hypot(s.x - p.x, s.z - p.z) - (id === 'orrin' ? 0.3 : 0), id === 'orrin' ? REACH.npc : REACH.station, { kind: id === 'orrin' ? 'master' : 'station', id, label: s.label });
            }
        }
        consider(Math.hypot(W.L.mouth.x - p.x, W.L.mouth.z - p.z), REACH.door, { kind: 'gate', id: 'cave1', label: 'Enter Glimmerdeep' });
    } else {
        const C = W.caves[G.zone];
        consider(Math.hypot(C.entry.x - p.x, C.entry.z - p.z), REACH.door, { kind: 'gate', id: G.zone === 'cave1' ? 'over' : 'cave1up', label: G.zone === 'cave1' ? 'Climb out to Cragside' : 'Climb up to Glimmerdeep' });
        if (G.zone === 'cave1') consider(Math.hypot(C.far.x - p.x, C.far.z - p.z), REACH.door, { kind: 'gate', id: 'cave2', label: 'Descend to the Underglass Grotto' });
    }
    return best;
}

// ------------------------------------------------------------------ zones
export function gateOpen(G, id) {
    if (id === 'cave1') {
        if (G.rank < 1) return { ok: false, msg: 'It is pitch dark in there. Master Orrin said not until you are an Initiate.' };
        if (!spellOn(G, 'glowlight')) return { ok: false, msg: 'Too dark to see your own feet. Drink a Glowlight Draught first.' };
    }
    if (id === 'cave2') {
        if (G.rank < 3) return { ok: false, msg: 'A narrow crack leads down into blackness. Not yet: you are not an Adept.' };
        if (!spellOn(G, 'starlamp')) return { ok: false, msg: 'Even Glowlight cannot pierce the dark below. You need a Starlamp.' };
    }
    return { ok: true };
}
function enterZone(G, id) {
    const W = world(G), p = G.player;
    const g = gateOpen(G, id);
    if (!g.ok) { G.events.push({ type: 'blocked', msg: g.msg }); return false; }
    if (id === 'over') { G.zone = 'over'; p.x = W.L.mouth.x - 4.5; p.z = W.L.mouth.z + 1.5; }
    else if (id === 'cave1') { G.zone = 'cave1'; const C = W.caves.cave1; p.x = C.spawn.x; p.z = C.spawn.z; }
    else if (id === 'cave1up') { G.zone = 'cave1'; const C = W.caves.cave1; p.x = C.far.x + 2.5; p.z = C.far.z + 2.5; if (!walkable(W, 'cave1', p.x, p.z)) { p.x = C.far.x; p.z = C.far.z; } }
    else if (id === 'cave2') { G.zone = 'cave2'; const C = W.caves.cave2; p.x = C.spawn.x; p.z = C.spawn.z; }
    if (id === 'cave1' && !G.flags.cave1) { G.flags.cave1 = true; G.events.push({ type: 'firstcave', zone: 'cave1' }); }
    if (id === 'cave2' && !G.flags.cave2) { G.flags.cave2 = true; G.events.push({ type: 'firstcave', zone: 'cave2' }); }
    G.events.push({ type: 'zone', zone: G.zone });
    return true;
}

// ------------------------------------------------------------------ the fixed step
const _cols = [];
/** inp = { mx, mz, run, a }: a world-space direction (length ≤ 1), run held, a = action pressed since the last step.
 *  With a route set (act goto, a click on the world) and no steering, the apprentice walks it; any steering ends it. */
export function step(G, inp, dt) {
    const W = world(G), p = G.player;
    // the clock
    const before = G.clock;
    G.clock += dt * TIME.minPerSec;
    if (before < TIME.sleepy && G.clock >= TIME.sleepy) G.events.push({ type: 'sleepy' });
    if (G.clock >= TIME.doze) { dozeOff(G); return; }

    // walking: steering, or a route
    let mx = inp.mx || 0, mz = inp.mz || 0, run = inp.run, a = inp.a;
    if (G.nav) {
        if (Math.hypot(mx, mz) > 0.15) endNav(G, false, 'steer');
        else if (G.nav.zone !== G.zone || G.nav.day !== G.day) endNav(G, false, 'moved');
        else { const r = navStep(G, W, dt); mx = r.mx; mz = r.mz; run = run || r.run; a = a || r.a; }
    }
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    let speed = (run ? PLAYER.jog : PLAYER.walk) * (1 + PLAYER.wayfareBonus * (G.skills.wayfare.lvl - 1));
    if (spellOn(G, 'featherstep')) speed *= PLAYER.featherstep;
    if (G.zone === 'over' && onPath(W, p.x, p.z)) speed *= PLAYER.pathBonus;
    const vx = mx * speed, vz = mz * speed;
    p.speed = Math.hypot(vx, vz);
    p.moving = p.speed > 0.1 ? 1 : 0;
    if (p.moving) {
        p.face = Math.atan2(vx, vz);
        const ox = p.x, oz = p.z;
        moveTo(G, W, p.x + vx * dt, p.z + vz * dt);
        const d = Math.hypot(p.x - ox, p.z - oz);
        G.stats.walked += d;
        p.walkAcc = (p.walkAcc || 0) + d;
        if (p.walkAcc > 40) { p.walkAcc -= 40; addSkill(G, 'wayfare', 1); }
    }
    p.y = groundAt(W, G.zone, p.x, p.z);

    // reach and act
    G.near = findNear(G);
    if (a && G.near) interact(G, G.near);
}

// ------------------------------------------------------------------ routes (click to walk)
const STILL = { mx: 0, mz: 0, run: false, a: false };
const sameThing = (a, b) => a && b && a.kind === b.kind && a.id === b.id;
function endNav(G, ok, why) {
    if (!G.nav) return;
    G.events.push({ type: 'navend', ok, why, target: G.nav.target });
    G.nav = null;
}
/** Plan a route from the apprentice to (x, z); target { kind, id } is used on arrival (picked, talked to, opened). */
function planNav(G, x, z, target) {
    const W = world(G), p = G.player;
    const pts = findPath(W, G.zone, p.x, p.z, x, z);
    if (!pts) return null;
    // a spot you can't stand on (water, a rock): stop at the last cell of the way there
    if (!target && !walkable(W, G.zone, x, z) && pts.length > 1) { pts.pop(); ({ x, z } = pts[pts.length - 1]); }
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    return { x, z, pts, i: 0, len, target: target ? { kind: target.kind, id: target.id } : null, zone: G.zone, day: G.day, run: len > 18, stuck: 0, strikes: 0, sx: p.x, sz: p.z, retarget: 0.5 };
}
function navStep(G, W, dt) {
    const N = G.nav, p = G.player;
    // a friend strolls about: keep after them
    if (N.target?.kind === 'npc') {
        const s = npcState(G, N.target.id);
        if (!s.present) { endNav(G, false, 'gone'); return STILL; }
        N.retarget -= dt;
        if (N.retarget <= 0) {
            N.retarget = 0.5;
            if (Math.hypot(s.x - N.x, s.z - N.z) > 1.5) { const n = planNav(G, s.x, s.z, N.target); if (n) { Object.assign(N, { x: n.x, z: n.z, pts: n.pts, i: 0 }); } }
        }
    }
    // there: use it
    if (N.target && sameThing(G.near, N.target)) { endNav(G, true, 'arrived'); return { ...STILL, a: true }; }
    const d = Math.hypot(N.x - p.x, N.z - p.z);
    if (d < (N.target ? 0.5 : 0.7)) { endNav(G, !N.target, N.target ? 'missing' : 'arrived'); return STILL; }
    // not getting anywhere (pressed against something) for a while: give up rather than walk on the spot forever.
    // Measured by movement, not by distance to the end: a route round the river gets no closer for a long time.
    if ((N.stuck += dt) >= 1.5) {
        N.stuck = 0;
        const moved = Math.hypot(p.x - (N.sx ?? Infinity), p.z - (N.sz ?? Infinity));
        N.sx = p.x; N.sz = p.z;
        N.strikes = moved < 0.6 ? (N.strikes || 0) + 1 : 0;
        if (N.strikes >= 2) { endNav(G, false, 'stuck'); return STILL; }
    }
    let wp = N.pts[Math.min(N.i, N.pts.length - 1)];
    while (N.i < N.pts.length - 1 && Math.hypot(wp.x - p.x, wp.z - p.z) < 0.9) { N.i++; wp = N.pts[N.i]; }
    const dx = wp.x - p.x, dz = wp.z - p.z, l = Math.hypot(dx, dz) || 1;
    return { mx: dx / l, mz: dz / l, run: N.run, a: false };
}

function moveTo(G, W, nx, nz) {
    const p = G.player, R = PLAYER.radius;
    const okAt = (x, z) => walkable(W, G.zone, x, z) && walkable(W, G.zone, x + R * 0.7, z) && walkable(W, G.zone, x - R * 0.7, z) && walkable(W, G.zone, x, z + R * 0.7) && walkable(W, G.zone, x, z - R * 0.7);
    let x = nx, z = nz;
    if (!okAt(x, z)) {
        if (okAt(nx, p.z)) { x = nx; z = p.z; }
        else if (okAt(p.x, nz)) { x = p.x; z = nz; }
        else return;
    }
    // push out of trees, rocks and the tower
    for (let it = 0; it < 2; it++) {
        for (const c of collidersNear(W, G.zone, x, z, _cols)) {
            const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + R;
            if (d < min && d > 1e-6) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
        }
    }
    if (G.zone === 'over') {
        // the stations in the yard are solid too
        for (const [id, s] of Object.entries(W.stations)) {
            if (id === 'door' || id === 'orrin' || id === 'board') continue;
            const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), min = 0.9 + R;
            if (d < min && d > 1e-6) { x = s.x + (dx / d) * min; z = s.z + (dz / d) * min; }
        }
    }
    if (okAt(x, z)) { p.x = x; p.z = z; }
}

function interact(G, near) {
    if (near.kind === 'node') harvest(G, world(G).nodes[near.id]);
    else if (near.kind === 'gate') enterZone(G, near.id);
    else if (near.kind === 'npc') { G.events.push({ type: 'open', what: 'npc', id: near.id }); }
    else if (near.kind === 'master') { G.events.push({ type: 'open', what: 'master' }); }
    else if (near.kind === 'station') { G.events.push({ type: 'open', what: near.id }); }
}

// ------------------------------------------------------------------ days
function dozeOff(G) {
    G.events.push({ type: 'doze' });
    newDay(G, true);
}
export function newDay(G, late = false) {
    const W = world(G);
    const summary = { day: G.day, ...G.today };
    G.day++;
    G.clock = late ? TIME.lateStart : TIME.dayStart;
    G.weather = G.tomorrow || WEATHERS[Math.floor(G.rng() * WEATHERS.length)];
    G.tomorrow = null;
    G.zone = 'over';
    const T = W.stations.door;
    G.player.x = T.x; G.player.z = T.z + 3; G.player.face = 0;
    G.board = makeBoard(G);
    G.today = { picked: 0, crafted: 0, quests: 0, xp: 0 };
    for (const k of Object.keys(G.bloomed)) if (G.bloomed[k] < G.day) delete G.bloomed[k];
    G.events.push({ type: 'newday', day: G.day, weather: G.weather, late, summary });
}

// ------------------------------------------------------------------ recipes
/** Do these item ids fill this recipe's slots (in any order)? */
export function fills(recipe, ids) {
    if (ids.length !== recipe.need.length) return false;
    const left = [...ids];
    const cats = [];
    for (const need of recipe.need) {
        if (typeof need === 'string') { const i = left.indexOf(need); if (i < 0) return false; left.splice(i, 1); }
        else cats.push(need.cat);
    }
    for (const cat of cats) { const i = left.findIndex((id) => ITEMS[id].cat === cat); if (i < 0) return false; left.splice(i, 1); }
    return left.length === 0;
}
export function aspectsOf(ids) {
    const a = { e: 0, w: 0, a: 0, f: 0, m: 0, l: 0 };
    for (const id of ids) for (const k in ITEMS[id].asp) a[k] += ITEMS[id].asp[k];
    return a;
}
export function aspectsMet(recipe, ids) {
    const a = aspectsOf(ids);
    return Object.entries(recipe.asp).every(([k, v]) => a[k] >= v);
}
export const deviceOpen = (G, dev) => G.rank >= DEVICES[dev].rank;

/** The best keys in hand for a recipe (highest quality first), or null if something is missing. */
/** Satchel picks for a recipe (pantry too when at home, or when everywhere is set, for planning), or null. */
export function autoPick(G, recipe, everywhere = false) {
    const avail = {};
    for (const box of atHome(G) || everywhere ? [G.bag, G.pantry] : [G.bag]) for (const k in box) avail[k] = (avail[k] || 0) + box[k];
    const take = (pred) => {
        const ks = Object.keys(avail).filter((k) => avail[k] > 0 && pred(parseKey(k).id)).sort((a, b) => parseKey(b).q - parseKey(a).q);
        if (!ks.length) return null;
        avail[ks[0]]--;
        return ks[0];
    };
    const picks = new Array(recipe.need.length);
    // exact items first, so a cat slot can't steal what a named slot needs
    for (let i = 0; i < recipe.need.length; i++) { const nd = recipe.need[i]; if (typeof nd === 'string') { const k = take((id) => id === nd); if (!k) return null; picks[i] = k; } }
    for (let i = 0; i < recipe.need.length; i++) {
        const nd = recipe.need[i];
        if (typeof nd !== 'string') {
            const k = take((id) => ITEMS[id].cat === nd.cat);
            if (!k) return null; picks[i] = k;
        }
    }
    return picks;
}

function brewResult(G, recipe, qs, stirs) {
    const avg = qs.reduce((a, b) => a + b, 0) / qs.length;
    const ids = qs.ids;
    const a = aspectsOf(ids);
    const tgt = Object.values(recipe.asp).reduce((x, y) => x + y, 0);
    const got = Object.keys(recipe.asp).reduce((x, k) => x + a[k], 0);
    const excess = tgt ? (got - tgt) / tgt : 0;
    const raw = avg + clamp(stirs, 0, 3) * 0.25 + (G.skills.alchemy.lvl - 1) * 0.06 + (excess >= 0.4 ? 0.35 : 0) - 0.35;
    const q = clamp(Math.round(raw), 1, 3);
    const n = recipe.out + (G.skills.alchemy.lvl >= 5 && G.rng() < 0.25 ? 1 : 0);
    return { q, n };
}

function doCraft(G, recipe, picks, stirs, discovered) {
    const dev = DEVICES[recipe.device];
    if (dev.time > 0 && G.devices[recipe.device]) return { ok: false, msg: `The ${dev.name} is still working.` };
    const qs = [];
    qs.ids = picks.map((k) => parseKey(k).id);
    for (const k of picks) { takeKey(G, k); qs.push(parseKey(k).q); }
    const { q, n } = brewResult(G, recipe, qs, stirs);
    const item = ITEMS[recipe.id];
    G.stats.crafted++; G.today.crafted++;
    G.brewed[recipe.id] = (G.brewed[recipe.id] || 0) + 1;
    const tier = item.tier ?? 0;
    addXp(G, XP.craftTier[tier] + (discovered ? XP.discover : 0));
    addSkill(G, 'alchemy', 4 + tier * 4);
    if (dev.time > 0) {
        G.devices[recipe.device] = { item: recipe.id, n, q, ready: absTime(G) + dev.time };
        G.events.push({ type: 'started', device: recipe.device, item: recipe.id, n, q, mins: dev.time });
        return { ok: true, started: true, item: recipe.id, n, q, msg: `${dev.name}: ${item.name} ready in ${dev.time >= 60 ? dev.time / 60 + ' h' : dev.time + ' min'}.` };
    }
    addItem(G, recipe.id, q, n);
    G.events.push({ type: 'craft', device: recipe.device, item: recipe.id, n, q, discovered });
    return { ok: true, item: recipe.id, n, q, msg: `${dev.verb}: ${n > 1 ? n + '× ' : ''}${item.name} ${'★'.repeat(q)}` };
}

// ------------------------------------------------------------------ the errand board
const OBTAIN = (G, id) => {
    const it = ITEMS[id];
    if (!it.spot) return false;
    if (it.spot === 'cave1' && G.rank < 1) return false;
    if (it.spot === 'cave2') return false;
    if (it.when === 'night' && it.rarity === 'r') return false;
    return true;
};
function craftableSoon(G, rid) {
    const r = RECIPE[rid];
    if (!G.recipesKnown.includes(rid) || !deviceOpen(G, r.device)) return false;
    return r.need.every((nd) => (typeof nd === 'string' ? (OBTAIN(G, nd) || (RECIPE[nd] && craftableSoon(G, nd))) : true));
}
export function makeBoard(G) {
    const rng = makeRng((G.seed * 31 + G.day * 977) >>> 0);
    const posts = [];
    const met = FRIEND_IDS.filter((id) => G.friends[id].met);
    const rawPool = Object.values(ITEMS).filter((it) => it.kind === 'raw' && it.rarity !== 'r' && it.rarity !== 'l' && OBTAIN(G, it.id) && !it.weather);
    const brewPool = RECIPES.filter((r) => r.device !== 'kiln' || G.rank >= 2).filter((r) => r.id !== 'everbloom' && r.id !== 'locket' && craftableSoon(G, r.id));
    for (let i = 0; i < BOARD.perDay; i++) {
        const from = i === 0 || !met.length ? 'orrin' : rng.pick(met);
        let item, n, kind;
        if (from !== 'orrin') {
            const F = FRIENDS[from];
            const wants = [...F.loves, ...F.likes].filter((x) => !x.startsWith('cat:') && (OBTAIN(G, x) || (RECIPE[x] && craftableSoon(G, x))) && ITEMS[x].rarity !== 'r');
            if (wants.length && rng() < 0.85) item = rng.pick(wants);
        }
        if (!item) {
            if (brewPool.length && rng() < 0.45) item = rng.pick(brewPool).id;
            else item = rng.pick(rawPool).id;
        }
        if (posts.some((p) => p.item === item)) { item = rng.pick(rawPool).id; if (posts.some((p) => p.item === item)) continue; }
        const it = ITEMS[item];
        kind = it.kind === 'made' ? 'brew' : 'gather';
        n = kind === 'brew' ? 1 : it.rarity === 'u' ? rng.int(1, 2) : rng.int(2, 5);
        const minQ = kind === 'brew' && G.rank >= 1 && rng() < 0.3 ? 2 : 1;
        const worth = it.value * n * (minQ > 1 ? 1.5 : 1);
        posts.push({ from, item, n, minQ, kind, silver: Math.round(worth * 1.8 + 10), xp: Math.round(XP.quest + worth * 0.6), done: false });
    }
    return posts;
}

// ------------------------------------------------------------------ the rank trials
export function trialStatus(G) {
    const next = RANKS[G.rank + 1];
    if (!next) return null;
    const t = next.trial, goals = [];
    if (t.level) goals.push({ text: `Reach level ${t.level}`, done: G.level >= t.level });
    if (t.brew) goals.push({ text: `Brew ${ITEMS[t.brew].name}`, done: !!G.brewed[t.brew] });
    if (t.give) for (const [id, n] of Object.entries(t.give)) goals.push({ text: `Bring ${n}× ${ITEMS[id].name}`, done: countItem(G, id) >= n, give: id });
    if (t.hearts) {
        const k = FRIEND_IDS.filter((id) => hearts(G, id) >= t.hearts).length;
        goals.push({ text: `${t.friends} friends at ${t.hearts}♥ (${k}/${t.friends})`, done: k >= t.friends });
    }
    return { rank: next, goals, ready: goals.every((g) => g.done) };
}

function learnPage(G, page) {
    const learned = [];
    for (const r of RECIPES) if (r.page === page && !r.hidden && !G.recipesKnown.includes(r.id)) { G.recipesKnown.push(r.id); learned.push(r.id); }
    return learned;
}

// ------------------------------------------------------------------ friendship
export function giftTaste(id, itemId) {
    const F = FRIENDS[id], it = ITEMS[itemId];
    const hit = (list) => list.some((x) => x === itemId || x === 'cat:' + it.cat);
    if (hit(F.dislikes)) return 'dislike';
    if (F.loves.includes(itemId)) return 'love';
    if (hit(F.loves) || hit(F.likes)) return 'like';
    return 'neutral';
}
function friendCap(G, id) {
    const F = FRIENDS[id], f = G.friends[id];
    return F.romance && !f.dating ? FRIENDSHIP.romanceCap * HEART + HEART - 1 : MAX_HEARTS * HEART;
}
export function addPts(G, id, n) {
    const f = G.friends[id];
    const before = hearts(G, id);
    f.pts = clamp(f.pts + Math.round(n * (n > 0 ? 1 + (G.skills.charm.lvl - 1) * 0.05 : 1)), 0, friendCap(G, id));
    const after = hearts(G, id);
    if (after > before) G.events.push({ type: 'heart', npc: id, hearts: after });
    if (n > 0) addSkill(G, 'charm', Math.ceil(n / 10));
}
/** The next heart scene ready to play for this friend, or null. */
export function pendingScene(G, id) {
    const F = FRIENDS[id], f = G.friends[id], h = hearts(G, id);
    if (F.romance && f.dating && !f.scenes.includes('locket')) return 'locket';
    for (const s of SCENE_HEARTS) {
        if (f.scenes.includes(s) || h < s) continue;
        if (s === 10 && F.romance && !f.dating) continue;
        return s;
    }
    return null;
}

// ------------------------------------------------------------------ the shop (Grubnik's Wonder Wagon)
export function shopStock(G) {
    const rng = makeRng((G.seed * 7 + G.day * 131) >>> 0);
    const pool = Object.values(ITEMS).filter((it) => it.kind === 'raw' && it.spot && it.rarity !== 'l' && (it.spot !== 'cave2' || G.rank >= 3));
    const list = [];
    for (let i = 0; i < 6; i++) {
        const it = rng.pick(pool);
        if (list.some((x) => x.item === it.id)) continue;
        list.push({ item: it.id, price: Math.max(4, Math.round(it.value * 3.2)) });
    }
    const up = BAG.upgrades.find((u) => u.slots > G.bagSlots);
    if (up) list.push({ upgrade: up.slots, price: up.price });
    return list;
}
export const sellPrice = (id, q) => Math.max(1, Math.round(ITEMS[id].value * (0.8 + 0.3 * (q - 1))));

// ------------------------------------------------------------------ commands
export function act(G, cmd) {
    const W = world(G);
    switch (cmd.t) {
        case 'craft': {
            const recipe = RECIPE[cmd.recipe];
            if (!recipe) return { ok: false, msg: 'Unknown recipe.' };
            if (!G.recipesKnown.includes(recipe.id)) return { ok: false, msg: 'You have not learned that one yet.' };
            if (!deviceOpen(G, recipe.device)) return { ok: false, msg: `The ${DEVICES[recipe.device].name} is not yours to use yet.` };
            const picks = cmd.picks || autoPick(G, recipe);
            if (!picks) return { ok: false, msg: 'Something is missing.' };
            const ids = picks.map((k) => parseKey(k).id);
            const need = {};
            for (const k of picks) need[k] = (need[k] || 0) + 1;
            if (Object.entries(need).some(([k, n]) => hasKey(G, k) < n)) return { ok: false, msg: 'You do not have those.' };
            if (!fills(recipe, ids)) return { ok: false, msg: 'Those do not fit this recipe.' };
            if (!aspectsMet(recipe, ids)) return { ok: false, msg: 'Not quite: the aspects fall short. Try stronger ingredients.' };
            return doCraft(G, recipe, picks, cmd.stirs || 0, false);
        }
        case 'experiment': {
            const dev = cmd.device;
            if (!DEVICES[dev] || !deviceOpen(G, dev)) return { ok: false, msg: 'Not yet.' };
            const picks = cmd.picks || [];
            if (picks.length < 2) return { ok: false, msg: 'Put in at least two things.' };
            const need = {};
            for (const k of picks) need[k] = (need[k] || 0) + 1;
            if (Object.entries(need).some(([k, n]) => hasKey(G, k) < n)) return { ok: false, msg: 'You do not have those.' };
            const ids = picks.map((k) => parseKey(k).id);
            const recipe = RECIPES.find((r) => r.device === dev && r.page <= G.rank + 1 && fills(r, ids) && aspectsMet(r, ids));
            if (!recipe) { G.events.push({ type: 'fizzle', device: dev }); return { ok: false, fizzle: true, msg: 'It bubbles, sighs, and settles. Nothing happens. Your ingredients are safe.' }; }
            const isNew = !G.recipesKnown.includes(recipe.id);
            if (isNew) { G.recipesKnown.push(recipe.id); G.stats.discovered++; G.events.push({ type: 'discover', recipe: recipe.id }); }
            return { ...doCraft(G, recipe, picks, cmd.stirs || 0, isNew), discovered: isNew };
        }
        case 'collect': {
            const d = G.devices[cmd.device];
            if (!d) return { ok: false, msg: 'Nothing inside.' };
            if (absTime(G) < d.ready) return { ok: false, msg: `Not ready: ${Math.ceil(d.ready - absTime(G))} minutes to go.` };
            addItem(G, d.item, d.q, d.n);
            G.devices[cmd.device] = null;
            G.events.push({ type: 'collect', device: cmd.device, item: d.item, n: d.n, q: d.q });
            return { ok: true, msg: `Collected ${d.n}× ${ITEMS[d.item].name} ${'★'.repeat(d.q)}` };
        }
        case 'stash': {
            if (!atHome(G)) return { ok: false, msg: 'The pantry is at the tower.' };
            const keys = cmd.key ? [cmd.key] : Object.keys(G.bag);
            let n = 0;
            for (const k of keys) { if (!G.bag[k]) continue; G.pantry[k] = (G.pantry[k] || 0) + G.bag[k]; n += G.bag[k]; delete G.bag[k]; }
            return { ok: true, n, msg: n ? `Put ${n} things away.` : 'Your satchel is already empty.' };
        }
        case 'take': {
            if (!atHome(G)) return { ok: false, msg: 'The pantry is at the tower.' };
            const have = G.pantry[cmd.key] || 0, n = Math.min(have, cmd.n || have);
            if (!n) return { ok: false, msg: 'None left.' };
            if (!G.bag[cmd.key] && bagUsed(G) >= G.bagSlots) return { ok: false, msg: 'Your satchel is full.' };
            G.pantry[cmd.key] -= n; if (!G.pantry[cmd.key]) delete G.pantry[cmd.key];
            G.bag[cmd.key] = (G.bag[cmd.key] || 0) + n;
            return { ok: true, n };
        }
        case 'drink': {
            const { id } = parseKey(cmd.key);
            const it = ITEMS[id];
            if (!it?.spell) return { ok: false, msg: 'That is not something to drink.' };
            if (!hasKey(G, cmd.key)) return { ok: false, msg: 'You have none.' };
            if (!SPELLS[it.spell].instant && spellOn(G, it.spell)) return { ok: false, msg: `${SPELLS[it.spell].name} is already on you today.` };
            takeKey(G, cmd.key);
            if (it.spell === 'bloom') {
                let n = 0;
                for (const nd of W.nodes) if (nd.zone === G.zone && Math.hypot(nd.x - G.player.x, nd.z - G.player.z) < 24 && G.nodes[nd.id] === G.day) { G.bloomed[nd.id] = G.day; G.nodes[nd.id] = -99; n++; }
                G.events.push({ type: 'spell', spell: 'bloom', n });
                return { ok: true, msg: n ? `${n} picked plants spring back!` : 'Flowers burst open around you. (Nothing nearby was picked.)' };
            }
            if (it.spell === 'rain') { G.tomorrow = 'rain'; G.events.push({ type: 'spell', spell: 'rain' }); return { ok: true, msg: SPELLS.rain.text }; }
            G.spells[it.spell] = G.day;
            G.events.push({ type: 'spell', spell: it.spell });
            return { ok: true, msg: SPELLS[it.spell].text };
        }
        case 'talk': {
            const id = cmd.npc, F = FRIENDS[id], f = G.friends[id];
            if (!F) return { ok: false };
            const first = !f.met;
            if (first) { f.met = true; G.events.push({ type: 'met', npc: id }); if (id === 'grubnik') G.flags.metGrubnik = true; }
            const sc = first ? null : pendingScene(G, id);
            if (sc !== null) return { ok: true, scene: sc, lines: F.scenes[sc].lines, choice: F.scenes[sc].choice || null };
            const tier = Math.min(3, Math.floor(hearts(G, id) / 3));
            const lines = [...F.hello[tier]];
            if (!first) lines.push(F.chat[Math.floor(hash3(G.day, FRIEND_IDS.indexOf(id), G.seed) * F.chat.length)]);
            if (f.talked !== G.day) { f.talked = G.day; addPts(G, id, FRIENDSHIP.talk); }
            return { ok: true, lines, first };
        }
        case 'scene': {
            const id = cmd.npc, F = FRIENDS[id], f = G.friends[id];
            const sc = pendingScene(G, id);
            if (sc === null || String(sc) !== String(cmd.scene)) return { ok: false, msg: 'No scene.' };
            const def = F.scenes[sc];
            f.scenes.push(sc);
            let reply = null;
            if (def.choice) {
                const opt = def.choice.options[clamp(cmd.choice | 0, 0, def.choice.options.length - 1)];
                reply = opt.reply;
                addPts(G, id, opt.pts);
            }
            if (def.gift) {
                addItem(G, def.gift, 3, 1) || (G.pantry[keyOf(def.gift, 3)] = (G.pantry[keyOf(def.gift, 3)] || 0) + 1);
                G.events.push({ type: 'heirloom', npc: id, item: def.gift });
            }
            if (f.talked !== G.day) { f.talked = G.day; addPts(G, id, FRIENDSHIP.talk); }
            addXp(G, XP.scene);
            G.events.push({ type: 'scene', npc: id, scene: sc });
            if (sc === 10 && F.romance) G.events.push({ type: 'promise', npc: id });
            return { ok: true, reply, gift: def.gift || null };
        }
        case 'gift': {
            const id = cmd.npc, F = FRIENDS[id], f = G.friends[id];
            if (!F || !hasKey(G, cmd.key)) return { ok: false, msg: 'You have none.' };
            const { id: itemId, q } = parseKey(cmd.key);
            if (ITEMS[itemId].cat === 'heirloom') return { ok: false, msg: 'An heirloom is for the Great Working, not for giving away again.' };
            if (itemId === 'locket') {
                if (!F.romance) return { ok: false, msg: `${F.name.split(' ')[0]} admires the locket, but gently hands it back: "That's for someone special."` };
                if (G.partner && G.partner !== id) return { ok: false, msg: `${F.name.split(' ')[0]} smiles, but shakes their head: "Your heart already walks with someone."` };
                if (f.dating) return { ok: false, msg: 'They already wear your locket.' };
                if (hearts(G, id) < FRIENDSHIP.romanceCap) return { ok: false, msg: `${F.name.split(' ')[0]} blushes: "Perhaps… when we know each other better." (8♥)` };
                takeKey(G, cmd.key);
                f.dating = true; G.partner = id;
                addPts(G, id, 60);
                G.events.push({ type: 'locket', npc: id });
                return { ok: true, taste: 'love', reaction: F.react.love, scene: 'locket' };
            }
            if (f.gifted === G.day) return { ok: false, msg: `You already gave ${F.name.split(' ')[0]} something today.` };
            takeKey(G, cmd.key);
            f.gifted = G.day;
            G.stats.gifts++;
            const taste = giftTaste(id, itemId);
            f.known[itemId] = taste;
            const pts = FRIENDSHIP[taste] + (taste !== 'dislike' ? FRIENDSHIP.perStar * (q - 1) : 0);
            addPts(G, id, pts);
            G.events.push({ type: 'gift', npc: id, item: itemId, taste });
            return { ok: true, taste, reaction: F.react[taste], pts };
        }
        case 'trade': {
            const id = cmd.npc, F = FRIENDS[id], f = G.friends[id];
            const tr = F?.trades[cmd.idx];
            if (!tr) return { ok: false };
            if (hearts(G, id) < tr.hearts) return { ok: false, msg: `Needs ${tr.hearts}♥.` };
            if (f.trades[cmd.idx] === G.day) return { ok: false, msg: 'Already traded today. Come back tomorrow.' };
            for (const [it, n] of Object.entries(tr.give)) if (countItem(G, it, 1, !atHome(G)) < n) return { ok: false, msg: `You need ${n}× ${ITEMS[it].name}.` };
            for (const [it, n] of Object.entries(tr.give)) takeItem(G, it, n);
            for (const [it, n] of Object.entries(tr.get)) if (!addItem(G, it, 2, n)) G.pantry[keyOf(it, 2)] = (G.pantry[keyOf(it, 2)] || 0) + n;
            f.trades[cmd.idx] = G.day;
            addPts(G, id, FRIENDSHIP.trade);
            G.events.push({ type: 'trade', npc: id });
            return { ok: true, msg: `Traded for ${Object.entries(tr.get).map(([it, n]) => `${n}× ${ITEMS[it].name}`).join(', ')}.` };
        }
        case 'buy': {
            const s = shopStock(G)[cmd.idx];
            if (!s) return { ok: false };
            if (G.silver < s.price) return { ok: false, msg: 'Not enough silver.' };
            if (s.upgrade) { G.silver -= s.price; G.bagSlots = s.upgrade; G.events.push({ type: 'upgrade', slots: s.upgrade }); return { ok: true, msg: `Your satchel now holds ${s.upgrade} kinds of things!` }; }
            if (!addItem(G, s.item, 1, 1)) return { ok: false, msg: 'Your satchel is full.' };
            G.silver -= s.price;
            G.events.push({ type: 'buy', item: s.item });
            return { ok: true, msg: `Bought ${ITEMS[s.item].name}.` };
        }
        case 'sell': {
            const { id, q } = parseKey(cmd.key);
            if (!G.bag[cmd.key]) return { ok: false, msg: 'Not in your satchel.' };
            if (ITEMS[id].cat === 'heirloom') return { ok: false, msg: 'Grubnik gasps. "Never sell an heirloom! Bad luck for a hundred years!"' };
            const n = Math.min(G.bag[cmd.key], cmd.n || 1);
            G.bag[cmd.key] -= n; if (!G.bag[cmd.key]) delete G.bag[cmd.key];
            G.silver += sellPrice(id, q) * n;
            G.events.push({ type: 'sell', item: id, n });
            return { ok: true, msg: `Sold ${n}× ${ITEMS[id].name} for ${sellPrice(id, q) * n} silver.` };
        }
        case 'goto': {
            // walk to a spot (a click on the world); target { kind, id } is picked, talked to or opened on arrival
            if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) return { ok: false };
            const n = planNav(G, cmd.x, cmd.z, cmd.target || null);
            if (!n) { G.events.push({ type: 'navend', ok: false, why: 'noway' }); return { ok: false, msg: 'There is no way through to there.' }; }
            G.nav = n;
            return { ok: true, x: n.x, z: n.z, len: n.len };
        }
        case 'stop': { const had = !!G.nav; G.nav = null; return { ok: had }; }
        case 'deliver': {
            const post = G.board[cmd.idx];
            if (!post || post.done) return { ok: false };
            if (!atHome(G)) return { ok: false, msg: 'Bring it to the board at the tower.' };
            if (countItem(G, post.item, post.minQ) < post.n) return { ok: false, msg: `You need ${post.n}× ${ITEMS[post.item].name}${post.minQ > 1 ? ' ' + '★'.repeat(post.minQ) + ' or better' : ''}.` };
            takeItem(G, post.item, post.n, post.minQ);
            post.done = true;
            G.silver += post.silver;
            addXp(G, post.xp);
            if (post.from !== 'orrin') addPts(G, post.from, FRIENDSHIP.quest);
            G.stats.quests++; G.today.quests++;
            G.events.push({ type: 'quest', from: post.from, item: post.item, silver: post.silver, xp: post.xp });
            return { ok: true, msg: `+${post.silver} silver, +${post.xp} XP` };
        }
        case 'claim': {
            const st = trialStatus(G);
            if (!st) return { ok: false, msg: 'You are already a Magus.' };
            if (!st.ready) return { ok: false, msg: 'Not yet. Finish the trial first.' };
            for (const [id, n] of Object.entries(st.rank.trial.give || {})) takeItem(G, id, n, 1, true);
            G.rank = st.rank.id;
            const learned = learnPage(G, G.rank);
            addXp(G, XP.trial);
            G.events.push({ type: 'rank', rank: G.rank, learned });
            if (G.rank === 4) { G.flags.ended = true; G.events.push({ type: 'ending' }); }
            return { ok: true, rank: G.rank, learned, letter: st.rank.letter };
        }
        case 'sleep': {
            if (!atHome(G)) return { ok: false, msg: 'Your bed is in the tower.' };
            if (G.clock < TIME.bedAfter) return { ok: false, msg: 'It is far too early for bed. The day is still out there!' };
            G.events.push({ type: 'sleep' });
            newDay(G, false);
            return { ok: true };
        }
        case 'home': {
            if (G.zone === 'over' && atHome(G)) return { ok: false, msg: 'You are already home.' };
            G.zone = 'over';
            const T = W.stations.door;
            G.player.x = T.x; G.player.z = T.z + 3;
            G.clock += 60;
            G.events.push({ type: 'zone', zone: 'over' }, { type: 'home' });
            return { ok: true, msg: 'Puck leads you home by owl-ways. (An hour passes.)' };
        }
        case 'flag': { G.flags[cmd.flag] = true; return { ok: true }; }
        default: return { ok: false, msg: 'Unknown command.' };
    }
}

// ------------------------------------------------------------------ save
export function serialize(G) {
    const { rng, events, near, nav, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [], near: null, nav: null };
    G.rng.setState(rngState);
    const W = getWorld(G.seed);
    if (!Array.isArray(G.nodes) || G.nodes.length !== W.nodes.length) throw new Error('save does not match its world');
    G.near = findNear(G);
    return G;
}

export { placeName };
