// The simulation's front door. Pure: no DOM, no rendering library, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive step() and act() directly.
//
// G.scene is 'village' (Oakhaven, all menus: act() in meta.js) or 'dungeon' (a run: step()).
// G.meta is everything that lasts between runs; G.run is the current floor; G.p is the hero.

import { DEATH_KEEP, PLAYER } from '../config.js';
import { makeRng } from '../rng.js';
import { BOSSES, DEPTHS, depthInfo, FLOORS_PER_DEPTH, isCheckpoint, OMENS, CHAMPIONS, MAT_KEYS, omenCount, championShare, isMistdeep } from './data.js';
import { generateFloor, T, idx, W, H, roomCenter } from './dungeon.js';
import { freeSpotNear } from './world.js';
import { heroStats } from './loot.js';
import { makeFoe, makeChampion } from './combat.js';
import { newHero, updateHero } from './hero.js';
import { updateFoes } from './foes.js';
import { updateShots } from './combat.js';
import { newMeta, act as metaAct, maxStartDepth, startFloors } from './meta.js';
import { updateQuests, migrateQuests } from './quests.js';

export const SAVE_VERSION = 1;

export function newGame(seed = 1) {
    const G = {
        v: SAVE_VERSION, seed, rng: makeRng(seed), nextId: 0, t: 0,
        scene: 'village', meta: null, run: null, p: null, hitstop: 0,
        events: [],                 // { type, ... } since the last drain; never saved
    };
    G.meta = newMeta(G);
    G.st = heroStats(G.meta);
    return G;
}

export const floorDepth = (floor) => Math.floor(floor / FLOORS_PER_DEPTH) + 1;
export const isBossFloor = (floor) => floor % FLOORS_PER_DEPTH === FLOORS_PER_DEPTH - 1;
export const floorName = (floor) => {
    const d = floorDepth(floor), n = floor % FLOORS_PER_DEPTH + 1;
    return isMistdeep(d) ? `Mistdeep ${d}: ${depthInfo(d).name}, floor ${n}` : `${depthInfo(d).name}, floor ${n}`;
};

/** A Mistdeep floor's omens: omenCount(depth) different ones, drawn from the game's rng. */
function rollOmens(G, depth) {
    const pool = Object.keys(OMENS), out = [];
    for (let k = omenCount(depth); k > 0 && pool.length; k--) out.push(pool.splice(Math.floor(G.rng() * pool.length), 1)[0]);
    return out;
}

function makeRun(G, floor, carried) {
    const depth = floorDepth(floor);
    const boss = isBossFloor(floor);
    const frng = makeRng((G.rng() * 2147483647) | 0);
    const map = generateFloor(frng, floor, { boss });
    const R = {
        floor, depth, map, seen: new Array(W * H).fill(0), foes: [], shots: [], drops: [], rings: [],
        carried, kills: 0, windUsed: false, sealed: false, bossDone: !boss, dark: 0, seenT: 0, pending: null, dead: false,
        omens: rollOmens(G, depth),
        clearDone: false,
    };
    G.run = R;
    let spawns = map.spawns;
    // Swarming: about half the packs bring a friend
    if (R.omens.includes('swarm')) {
        spawns = [...spawns];
        for (const s of map.spawns) {
            if (s.boss || G.rng() >= 0.5) continue;
            const o = freeSpotNear(map, G.rng, s.x, s.y, 0.8, 2.2, 0.45);
            spawns.push({ ...s, x: o.x, y: o.y });
        }
    }
    for (const s of spawns) {
        const f = makeFoe(G, s.kind, s.x, s.y, s.room, !!s.boss);
        if (s.boss) { f.t2 = 3; f.t3 = 2.5; }
        else if (s.kind === 'slime' && depth >= 2 && G.rng() < 0.3) { f.big = true; f.r = 0.58; f.hp = f.maxHp = Math.round(f.maxHp * 1.8); }
        R.foes.push(f);
    }
    // the Mistdeep's champions: a share of the foes (one at least), each with a trait
    const share = championShare(depth);
    if (share > 0) {
        const plain = R.foes.filter((f) => !f.boss);
        const picked = plain.filter(() => G.rng() < share);
        if (!picked.length && plain.length) picked.push(plain[Math.floor(G.rng() * plain.length)]);
        const traits = Object.keys(CHAMPIONS);
        for (const f of picked) makeChampion(f, traits[Math.floor(G.rng() * traits.length)]);
    }
    // Pip's maps: every room's outline is known on arrival
    if (G.meta.stalls.cartographer >= 1) {
        for (const r of map.rooms) for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) R.seen[idx(x, y)] = 2;
    }
    G.meta.deepest = Math.max(G.meta.deepest, floor);
    G.events.push({ type: 'floor', floor, depth, name: floorName(floor), boss, biome: map.biome, omens: R.omens, deep: isMistdeep(depth), checkpoint: isCheckpoint(floor) });
    return R;
}

/** What is left to do on a floor before it counts as cleared: foes standing, chests shut, posts dark. */
export function clearLeft(R) {
    return {
        foes: R.foes.filter((f) => f.hp > 0).length,
        chests: R.map.chests.filter((c) => !c.open).length,
        posts: R.map.posts.filter((q) => !q.lit).length,
    };
}

/** A checkpoint floor with nothing left on it: later expeditions may start on the floor below. */
function checkClear(G) {
    const R = G.run, M = G.meta;
    if (R.clearDone || !isCheckpoint(R.floor)) return;
    const l = clearLeft(R);
    if (l.foes || l.chests || l.posts) return;
    R.clearDone = true;
    const first = !M.checkpoints.includes(R.floor);
    if (first) { M.checkpoints.push(R.floor); M.checkpoints.sort((a, b) => a - b); }
    G.events.push({ type: 'floorClear', floor: R.floor, next: R.floor + 1, first, name: floorName(R.floor + 1) });
}

/** Leave Oakhaven for the Deepwood, starting at `depth` (1 unless the cartographer's skip allows), or at a
 *  `floor` from startFloors (the first floor of a depth, or the floor below a cleared checkpoint). */
export function startRun(G, depth = 1, floor = null) {
    if (G.scene !== 'village') return { ok: false, msg: 'Already out in the Deepwood.' };
    let f;
    if (Number.isInteger(floor)) {
        if (!startFloors(G).includes(floor)) return { ok: false, msg: 'Pip has no way to that floor yet.' };
        f = floor;
    } else {
        depth = Math.max(1, Math.min(depth, maxStartDepth(G)));
        f = (depth - 1) * FLOORS_PER_DEPTH;
    }
    depth = floorDepth(f);
    G.st = heroStats(G.meta);
    G.scene = 'dungeon';
    G.meta.runs++;
    const R = makeRun(G, f, { gold: 0, moss: 0, cogs: 0, dust: 0, amber: 0, star: 0 });
    G.p = newHero(G, R.map.entry.x, R.map.entry.y);
    G.events.push({ type: 'depart', depth });
    updateQuests(G, G.events.length);   // a quest about reaching a depth may be met on arrival
    return { ok: true };
}

/** One action from the UI or the bot. Village actions live in meta.js; starting a run is here. */
export function act(G, a) {
    return a.type === 'start' ? startRun(G, a.depth, a.floor ?? null) : metaAct(G, a);
}

function descend(G) {
    const R = G.run, p = G.p;
    const next = makeRun(G, R.floor + 1, R.carried);
    p.x = next.map.entry.x; p.y = next.map.entry.y; p.safe = { x: p.x, y: p.y };
    p.kx = p.ky = 0; p.air = null; p.dashT = 0; p.charging = false;
    // a short breather on the stairs: a little health and all your mana back
    p.hp = Math.min(G.st.maxHp, p.hp + G.st.maxHp * 0.15);
    p.mana = G.st.maxMana;
    G.events.push({ type: 'descend', floor: next.floor });
}

/** Back to Oakhaven: everything carried is banked. */
function goHome(G, died) {
    const M = G.meta, R = G.run;
    const c = { ...R.carried };
    const fresh = M.bag.filter((it) => it.fresh);
    let lostItems = [];
    if (died) {
        for (const k in c) c[k] = Math.floor(c[k] * DEATH_KEEP);
        // each newly found item has an even chance to be lost in the dark
        lostItems = fresh.filter(() => G.rng() < 0.5);
        M.bag = M.bag.filter((it) => !lostItems.includes(it));
        M.deaths++;
    }
    M.gold += c.gold;
    for (const k of MAT_KEYS) M.mats[k] = (M.mats[k] || 0) + (c[k] || 0);
    for (const it of M.bag) delete it.fresh;
    M.last = {
        died, floor: R.floor, depth: R.depth, name: floorName(R.floor), kills: R.kills,
        kept: c, lost: died ? Object.fromEntries(Object.keys(R.carried).map((k) => [k, R.carried[k] - c[k]])) : null,
        items: fresh.length - lostItems.length, lostItems: lostItems.map((it) => it.name),
    };
    G.scene = 'village';
    G.run = null;
    G.p = null;
    G.hitstop = 0;
    G.events.push({ type: died ? 'death' : 'home', ...M.last });
}

/** Inside the arena with its boss alive: shut the gates. Boss down: open them and raise the stairs. */
function bossArena(G) {
    const R = G.run, p = G.p, m = R.map;
    if (!m.boss) return;
    const arena = m.rooms[m.exit];
    const boss = R.foes.find((f) => f.boss);
    if (!R.sealed && boss && p.x > arena.x + 1 && p.y > arena.y + 1 && p.x < arena.x + arena.w - 1 && p.y < arena.y + arena.h - 1) {
        R.sealed = true;
        for (const [x, y] of m.gates) m.tiles[idx(x, y)] = T.GATE;
        G.events.push({ type: 'seal' });
    }
    // no guardian left means the floor is won, sealed or not: before 1.7 one could be shot asleep from the doorway,
    // and a save from then has neither stairs nor heart
    if (!R.bossDone && !boss) {
        R.bossDone = true;
        for (const [x, y] of m.gates) m.tiles[idx(x, y)] = T.FLOOR;
        for (const f of R.foes) if (f.summoned) { f.hp = 0; G.events.push({ type: 'poof', x: f.x, y: f.y }); }
        R.foes = R.foes.filter((f) => f.hp > 0);
        R.shots = R.shots.filter((s) => s.from !== 'e');
        R.rings = [];
        R.dark = 0;
        const c = roomCenter(arena);
        m.stairs = { x: Math.floor(c.x) + 0.5, y: Math.floor(c.y) + 0.5 };
        m.waystone = { x: m.stairs.x + 2, y: m.stairs.y };
        const kind = depthInfo(R.depth).boss, heart = BOSSES[kind].heart;
        G.meta.bossBeat[R.depth] = (G.meta.bossBeat[R.depth] || 0) + 1;
        const first = !G.meta.hearts[heart - 1];
        if (first) G.meta.hearts[heart - 1] = true;
        else R.carried.amber += 3;
        // a Mistdeep guardian leaves Starlight behind, more the deeper it was
        if (isMistdeep(R.depth)) R.carried.star += 3 + Math.floor((R.depth - 4) / 2);
        G.events.push({ type: 'bossDead', kind, heart: first ? heart : 0, x: c.x, y: c.y });
    }
}

/** Advance one fixed step. inp = { x, y, atk, cast, dash, dashHeld, swap, potion, use }: x and y in [-1, 1]
 *  (y down); the rest are presses since the last step, except dashHeld, which is the button held now. */
export function step(G, inp, dt) {
    const from = G.events.length;
    stepInner(G, inp, dt);
    // quests count what just happened (and re-read the state it changed)
    if (G.events.length > from) updateQuests(G, from);
}

function stepInner(G, inp, dt) {
    G.t += dt;
    if (G.scene !== 'dungeon') return;
    if (G.hitstop > 0) { G.hitstop = Math.max(0, G.hitstop - dt); return; }
    const i = {
        x: inp.x || 0, y: inp.y || 0, atk: !!(inp.atk ?? inp.a), cast: !!inp.cast, dash: !!inp.dash,
        dashHeld: !!(inp.dashHeld ?? inp.dash), swap: !!inp.swap, potion: !!inp.potion, use: !!inp.use,
        // an angle to face before a swing or a spell (the mouse aims with it; keys and sticks leave it out)
        aim: Number.isFinite(inp.aim) ? inp.aim : null,
        // the stairs and the waystones only take you when this is set (after the player said yes)
        sure: !!inp.sure,
        // a belt slot to drink from (a click on a potion in the HUD); R drinks the best one instead
        drink: Number.isInteger(inp.drink) ? inp.drink : null,
    };
    updateHero(G, i, dt);
    if (G.scene !== 'dungeon') return;
    updateFoes(G, dt);
    updateShots(G, dt);
    bossArena(G);
    checkClear(G);
    const R = G.run;
    if (R.dead) { goHome(G, true); return; }
    if (R.pending === 'descend') { R.pending = null; descend(G); }
    else if (R.pending === 'home') { R.pending = null; goHome(G, false); }
}

export function serialize(G) {
    const { rng, events, st, ...rest } = G;
    // keys starting with _ are caches; typed arrays (the foes' flow field) save as plain arrays
    const out = JSON.parse(JSON.stringify(rest, (k, v) => (k.startsWith('_') ? undefined : ArrayBuffer.isView(v) ? Array.from(v) : v)));
    out.rngState = rng.state();
    return out;
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_VERSION) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    // saves from before the Mistdeep (1.5)
    const M = G.meta;
    M.mats.star = M.mats.star || 0;
    M.stars = M.stars || {};
    M.champs = M.champs || 0;
    M.checkpoints = M.checkpoints || [];
    if (G.run) G.run.clearDone = !!G.run.clearDone;
    if (G.run) { G.run.carried.star = G.run.carried.star || 0; G.run.omens = G.run.omens || []; }
    G.st = heroStats(G.meta);
    migrateQuests(G);
    return G;
}

export { DEPTHS, PLAYER, startFloors };
