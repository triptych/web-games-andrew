// WYRM ROM — the simulation. Pure: no DOM, no rendering, no Math.random, no clock, no storage.
//
// Two halves share one state G:
//   - the desktop runs in real time: step(G, dt) ticks the dragons' needs, sneezes, junk files, the mill, the eggs;
//   - a dungeon is turn-based: every act(G, cmd) that spends a turn moves the monsters once.
// act(G, cmd) is the only way anything changes on purpose (the UI, the bot and the tests all call it); it returns true
// if the command did something. Things that happened are pushed to G.events for the view, the audio and the UI.

import { makeRng } from '../rng.js';
import { USER, DRAGON, AWAY, DUNGEON, INCUBATE, MAX_FILES, MAX_DRAWINGS } from '../config.js';
import {
    ELEMENTS, EL_IDS, BREATH_MULT, HYBRIDS, STAGE_NAMES, ENEMIES, BOSSES, REGIONS, APPS, SPELLS, HARDWARE,
    DISK_DRAGONS, DISK_PLOTS, BUILDINGS, JUNK, DOT,
} from './data.js';
import { makeFloor, reveal, wall, itemAt, foeAt, stepToward, DX, DY } from './dungeon.js';

export const SAVE_VERSION = 1;
const NAMES = ['Kibi', 'Pip', 'Ember', 'Nyx', 'Bramble', 'Fizz', 'Glimmer', 'Sorbet', 'Tock', 'Mochi', 'Rune', 'Wisp',
    'Pixel', 'Crumb', 'Drift', 'Biscuit'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ======================================================================= creation
export function newGame(seed = 1) {
    const rng = makeRng(seed);
    const G = {
        v: SAVE_VERSION, seed, rng,
        t: 0, turn: 0,
        mode: 'desktop',
        bytes: 40,
        hw: { ram: 0, cpu: 0, disk: 0, gfx: 0, drive: 0 },
        apps: { lair: true, files: true, control: true },
        spells: {},
        floppies: [], disc: false,
        dragons: [newDragon(0, null)], active: 0, nextDragon: 1,
        eggs: [],
        frags: {},                         // element -> count, carried data fragments (dragon food)
        files: [],                         // junk files on the desktop
        folk: 0,                           // Bitlings rescued
        buildings: [],                     // { type, plot }
        drawings: [],                      // { seed, at } pictures the dragon drew while you were away
        regions: REGIONS.map(() => ({ beaten: 0, visits: 0, best: 0 })),
        said: {},                          // Old Dot lines already spoken
        seenEgg: false,
        ended: false, kingdom: false,
        timers: { sneeze: rng.range(...DRAGON.sneezeEvery), file: 60, starve: DRAGON.starveFileEvery, mill: 0 },
        stats: { kills: 0, crashes: 0, eaten: 0, runs: 0, floors: 0, sneezes: 0, turns: 0 },
        D: null,                           // the dungeon floor while in one
        run: null,                         // what this dungeon trip has gathered
        user: { hp: USER.hp[0], mp: USER.mp[0], ward: 0 },
        events: [],
    };
    for (let i = 0; i < 4; i++) addFile(G);
    return G;
}

function newDragon(id, el) {
    const diet = {};
    if (el) { diet[el[0]] = 6; if (el[1]) diet[el[1]] = 5; }
    return {
        id, name: NAMES[id % NAMES.length] + (id >= NAMES.length ? ' ' + (1 + Math.floor(id / NAMES.length)) : ''),
        level: 1, xp: 0, hunger: 80, mood: 80, energy: 100, petCd: 0, diet, el: el ? el[0] : 'data', el2: el && el[1] ? el[1] : null,
    };
}

function addFile(G) {
    if (G.files.length >= MAX_FILES) return false;
    const taken = new Set(G.files);
    const free = JUNK.filter((n) => !taken.has(n));
    if (!free.length) return false;
    G.files.push(G.rng.pick(free));
    return true;
}

const ev = (G, type, extra = {}) => G.events.push({ type, ...extra });
const say = (G, key) => {
    if (G.said[key]) return;
    G.said[key] = 1;
    ev(G, 'say', { key, text: DOT[key].text, vo: DOT[key].vo });
};

// ======================================================================= derived values
export const dragon = (G) => G.dragons[G.active] || G.dragons[0];
export const stageOf = (d) => DRAGON.stages.reduce((s, lv, i) => (d.level >= lv ? i : s), 0);
export const stageName = (d) => STAGE_NAMES[stageOf(d)];
export const elName = (d) => (d.el2 ? HYBRIDS[[d.el, d.el2].sort().join('+')] : d.el === 'data' ? 'Data' : ELEMENTS[d.el].name);
export const maxHp = (G) => USER.hp[G.hw.ram];
export const maxMp = (G) => USER.mp[G.hw.cpu];
export const maxDragons = (G) => DISK_DRAGONS[G.hw.disk];
export const maxPlots = (G) => DISK_PLOTS[G.hw.disk];
export const has = (G, b) => G.buildings.filter((x) => x.type === b).length;
export const folkUsed = (G) => G.buildings.reduce((s, b) => s + BUILDINGS[b.type].folk, 0);
export const hwCost = (G, k) => {
    const c = HARDWARE[k].cost[G.hw[k] + 1];
    return c === undefined ? null : Math.round(c * (has(G, 'market') ? 0.9 : 1));
};

/** Why a region is locked, or null if you can go in. */
export function gateReason(G, ri) {
    const g = REGIONS[ri].gate;
    if (!g) return null;
    if (g.ram && G.hw.ram < g.ram) return 'Needs 1 MB of memory.';
    if (g.cpu && G.hw.cpu < g.cpu) return 'Needs a 386 processor.';
    if (g.floppies && G.floppies.length < g.floppies) return `Needs three boot floppies (${G.floppies.length}/3).`;
    if (g.drive && G.hw.drive < g.drive) return 'Needs a CD-ROM drive.';
    if (g.disc && !G.disc) return 'There is no disc in the drive.';
    return null;
}

/** Why a building can't be built right now, or null. */
export function buildReason(G, type) {
    const B = BUILDINGS[type];
    if (!G.apps.castle) return 'Find CASTLE.EXE first.';
    if (type === 'castle' && has(G, 'castle')) return 'There is already a castle.';
    if (type === 'castle' && G.buildings.length < 5) return 'Build five other buildings first.';
    if (G.buildings.length >= maxPlots(G)) return 'No free plots. A bigger hard drive has room for more.';
    if (G.folk - folkUsed(G) < B.folk) return `Needs ${B.folk} free Bitlings (you have ${G.folk - folkUsed(G)}).`;
    if (G.bytes < B.cost) return `Costs ${B.cost} KB.`;
    return null;
}

/** Why two dragons can't merge, or null. */
export function mergeReason(G, a, b) {
    if (!G.apps.merge) return 'Find MERGE.EXE first.';
    const A = G.dragons[a], B = G.dragons[b];
    if (!A || !B || a === b) return 'Pick two dragons.';
    if (A.level < DRAGON.breedLevel || B.level < DRAGON.breedLevel) return `Both must be level ${DRAGON.breedLevel}.`;
    if (G.dragons.length + G.eggs.length >= maxDragons(G)) return 'No room on the disk for another dragon.';
    if (G.bytes < DRAGON.breedCost) return `Costs ${DRAGON.breedCost} KB.`;
    return null;
}

// ======================================================================= dragons
function gainXp(G, d, xp) {
    if (d.level >= DRAGON.maxLevel) return;
    d.xp += Math.round(xp * (has(G, 'library') ? 1.15 : 1));
    while (d.level < DRAGON.maxLevel && d.xp >= DRAGON.xpNext(d.level)) {
        d.xp -= DRAGON.xpNext(d.level);
        const before = stageOf(d);
        d.level++;
        ev(G, 'levelup', { id: d.id, level: d.level, grew: stageOf(d) > before, stage: stageName(d) });
    }
    if (d.level >= DRAGON.maxLevel) d.xp = 0;
}

function settleElement(d) {
    const ranked = EL_IDS.filter((e) => d.diet[e]).sort((a, b) => d.diet[b] - d.diet[a] || EL_IDS.indexOf(a) - EL_IDS.indexOf(b));
    const total = ranked.reduce((s, e) => s + d.diet[e], 0);
    if (total < 3) return;
    const was = d.el + (d.el2 || '');
    d.el = ranked[0];
    d.el2 = d.level >= DRAGON.hybridMin && ranked[1] && d.diet[ranked[1]] >= d.diet[ranked[0]] * DRAGON.hybridRatio ? ranked[1] : null;
    return was !== d.el + (d.el2 || '');
}

function feed(G, d, el) {
    if (!G.frags[el]) return false;
    G.frags[el]--;
    d.hunger = clamp(d.hunger + DRAGON.feed.hunger, 0, 100);
    d.mood = clamp(d.mood + DRAGON.feed.mood, 0, 100);
    d.energy = clamp(d.energy + DRAGON.feed.energy, 0, 100);
    d.diet[el] = (d.diet[el] || 0) + 1;
    const changed = settleElement(d);
    ev(G, 'feed', { id: d.id, el });
    gainXp(G, d, DRAGON.feed.xp);
    if (changed) ev(G, 'change', { id: d.id, el: d.el, el2: d.el2, name: elName(d) });
    return true;
}

function hatch(G, i) {
    if (G.dragons.length >= maxDragons(G)) return false;
    const egg = G.eggs.splice(i, 1)[0];
    const d = newDragon(G.nextDragon++, egg.el);
    G.dragons.push(d);
    ev(G, 'hatch', { id: d.id, name: d.name, el: d.el, el2: d.el2 });
    return true;
}

function warmEggs(G, amount) {
    if (!G.apps.incub) return;
    for (const e of G.eggs) e.warmth = Math.min(100, e.warmth + amount);
    for (let i = G.eggs.length - 1; i >= 0; i--) if (G.eggs[i].warmth >= 100) hatch(G, i);
}

// ======================================================================= the desktop clock
/** Advance the desktop by dt seconds of real time. The dungeon is turn-based and ignores this. */
export function step(G, dt) {
    G.t += dt;
    if (G.mode !== 'desktop') return;
    const T = G.timers;
    G.dragons.forEach((d, i) => {
        const rest = i === G.active ? 1 : 0.5;                       // dragons in the sanctuary get hungry slower
        d.hunger = Math.max(0, d.hunger - DRAGON.hungerPerSec * dt * rest);
        d.mood = Math.max(0, d.mood - DRAGON.moodPerSec * dt * (has(G, 'well') ? 0.4 : 1) * rest);
        d.energy = Math.min(100, d.energy + DRAGON.energyPerSec * dt);
        d.petCd = Math.max(0, d.petCd - dt);
    });
    const d = dragon(G);
    if (d.hunger < 25) say(G, 'hungry');
    if (d.hunger <= 0) {
        T.starve -= dt;
        if (T.starve <= 0) {
            T.starve = DRAGON.starveFileEvery;
            if (G.files.length) {
                const name = G.files.splice(G.rng.int(0, G.files.length - 1), 1)[0];
                d.hunger = clamp(d.hunger + DRAGON.fileSnack, 0, 100);
                G.stats.eaten++;
                ev(G, 'ateFile', { name, id: d.id });
            }
        }
    } else T.starve = DRAGON.starveFileEvery;

    T.sneeze -= dt;
    if (T.sneeze <= 0) {
        T.sneeze = G.rng.range(...DRAGON.sneezeEvery);
        G.stats.sneezes++;
        // a sneeze toasts a junk file: it crumbles into a few clean bytes
        const burnt = G.files.length && G.rng() < 0.5 ? G.files.splice(G.rng.int(0, G.files.length - 1), 1)[0] : null;
        if (burnt) G.bytes += 3;
        ev(G, 'sneeze', { id: d.id, el: d.el, burnt, dir: G.rng() < 0.5 ? -1 : 1 });
    }
    T.file -= dt;
    if (T.file <= 0) { T.file = 120; if (addFile(G)) ev(G, 'newFile'); }
    const mills = has(G, 'mill');
    if (mills) {
        T.mill += dt * mills / 60;
        while (T.mill >= 1) { T.mill -= 1; G.bytes += 1; }
    }
    warmEggs(G, INCUBATE.perSec * dt);
}

// ======================================================================= commands
/** Apply one command. Returns true if it did something. */
export function act(G, cmd) {
    const fn = (G.mode === 'dungeon' ? DUNGEON_CMDS : DESKTOP_CMDS)[cmd.t] || ANY_CMDS[cmd.t];
    if (!fn) return false;
    return !!fn(G, cmd);
}

const ANY_CMDS = {
    feed(G, c) { return feed(G, c.id !== undefined ? G.dragons.find((d) => d.id === c.id) || dragon(G) : dragon(G), c.el); },
};

const DESKTOP_CMDS = {
    /** Time passed with the game closed (main.js measures it; the sim stays pure). */
    away(G, { sec }) {
        sec = clamp(sec | 0, 0, AWAY.cap);
        if (sec < 60) return false;
        G.dragons.forEach((d) => {
            d.hunger = Math.max(0, d.hunger - AWAY.hungerPerSec * sec);
            d.mood = Math.max(0, d.mood - AWAY.moodPerSec * sec);
            d.energy = 100;
        });
        let files = 0;
        for (let k = Math.floor(sec / AWAY.fileEvery); k > 0; k--) if (addFile(G)) files++;
        const mills = has(G, 'mill');
        const income = Math.floor(sec / 60 * mills * 0.5);           // the mill runs at half speed with nobody watching
        G.bytes += income;
        warmEggs(G, INCUBATE.awayPerSec * sec);
        let drawing = null;
        if (G.apps.paint && sec >= AWAY.drawingAfter) {
            drawing = { seed: G.rng.int(1, 1e9), at: G.t, by: dragon(G).id, el: dragon(G).el };
            G.drawings.push(drawing);
            if (G.drawings.length > MAX_DRAWINGS) G.drawings.shift();
        }
        ev(G, 'away', { sec, files, income, drawing: !!drawing });
        if (drawing) ev(G, 'drawing', { seed: drawing.seed });
        return true;
    },
    pet(G, c) {
        const d = c.id !== undefined ? G.dragons.find((x) => x.id === c.id) : dragon(G);
        if (!d || d.petCd > 0) return false;
        d.petCd = DRAGON.pet.cooldown;
        d.mood = clamp(d.mood + DRAGON.pet.mood, 0, 100);
        ev(G, 'pet', { id: d.id });
        return true;
    },
    snack(G, { name }) {                    // feed a junk file to the dragon
        const i = G.files.indexOf(name);
        if (i < 0) return false;
        G.files.splice(i, 1);
        const d = dragon(G);
        d.hunger = clamp(d.hunger + DRAGON.fileSnack, 0, 100);
        gainXp(G, d, 2);
        G.stats.eaten++;
        ev(G, 'ateFile', { name, id: d.id, fed: true });
        return true;
    },
    trash(G, { name }) {
        const i = G.files.indexOf(name);
        if (i < 0) return false;
        G.files.splice(i, 1);
        G.bytes += 2;
        ev(G, 'trash', { name });
        return true;
    },
    buy(G, { hw }) {
        const cost = HARDWARE[hw] ? hwCost(G, hw) : null;
        if (cost === null || G.bytes < cost) return false;
        G.bytes -= cost;
        G.hw[hw]++;
        G.user.hp = maxHp(G); G.user.mp = maxMp(G);
        ev(G, 'upgrade', { hw, level: G.hw[hw], name: HARDWARE[hw].levels[G.hw[hw]] });
        REGIONS.forEach((R, ri) => { if (R.gate && !gateReason(G, ri) && !G.regions[ri].open) { G.regions[ri].open = 1; ev(G, 'unlock', { ri, path: R.path }); } });
        return true;
    },
    build(G, { type }) {
        if (!BUILDINGS[type] || buildReason(G, type)) return false;
        G.bytes -= BUILDINGS[type].cost;
        const usedPlots = new Set(G.buildings.map((b) => b.plot));
        let plot = 0;
        while (usedPlots.has(plot)) plot++;
        G.buildings.push({ type, plot });
        ev(G, 'build', { building: type, plot });
        if (type === 'castle') { G.kingdom = true; ev(G, 'kingdom'); say(G, 'kingdom'); }
        return true;
    },
    pick(G, { i }) {
        if (!G.dragons[i] || i === G.active) return false;
        G.active = i;
        ev(G, 'pick', { id: G.dragons[i].id });
        return true;
    },
    merge(G, { a, b }) {
        if (mergeReason(G, a, b)) return false;
        const A = G.dragons[a], B = G.dragons[b];
        G.bytes -= DRAGON.breedCost;
        const ea = A.el === 'data' ? G.rng.pick(EL_IDS) : A.el;
        let eb = B.el === 'data' ? G.rng.pick(EL_IDS) : B.el;
        if (eb === ea) eb = A.el2 || B.el2 || EL_IDS[(EL_IDS.indexOf(ea) + 1 + G.rng.int(0, 3)) % EL_IDS.length];
        if (eb === ea) eb = EL_IDS[(EL_IDS.indexOf(ea) + 1) % EL_IDS.length];
        G.eggs.push({ el: [ea, eb], warmth: 0, from: [A.id, B.id] });
        ev(G, 'egg', { el: [ea, eb], merged: true });
        return true;
    },
    hatchNow(G, { i }) {                    // an egg that finished warming while the disk was full
        if (!G.eggs[i] || G.eggs[i].warmth < 100) return false;
        return hatch(G, i);
    },
    enter(G, { ri }) {
        const R = REGIONS[ri];
        if (!R || gateReason(G, ri)) return false;
        G.mode = 'dungeon';
        G.user.hp = maxHp(G); G.user.mp = maxMp(G); G.user.ward = 0;
        G.run = { ri, floor: 0, bytes: 0, frags: {}, kills: 0, turns: 0, seed: G.rng.int(1, 2e9), boss: false };
        G.regions[ri].visits++;
        G.stats.runs++;
        if (ri === 3) say(G, 'floppy');
        if (ri === 4) say(G, 'final');
        loadFloor(G, 0);
        ev(G, 'enter', { ri, path: R.path, name: R.name });
        return true;
    },
};

// ======================================================================= dungeons
function wants(G, ri, floor) {
    const list = (REGIONS[ri].guaranteed[floor] || []).filter((w) => {
        const [k, v] = w.split(':');
        if (k === 'spell') return !G.spells[v];
        if (k === 'app') return !G.apps[v];
        if (k === 'floppy') return !G.floppies.includes(+v);
        if (k === 'egg') return !G.seenEgg;
        if (k === 'cdrom') return !G.disc;
        return true;
    });
    return list;
}

function loadFloor(G, floor) {
    const r = G.run;
    r.floor = floor;
    G.D = makeFloor((r.seed + floor * 7919) >>> 0, r.ri, floor, { want: wants(G, r.ri, floor) });
    ev(G, 'floor', { ri: r.ri, floor, last: G.D.last });
}

function leave(G, how) {
    const r = G.run;
    const keep = how === 'crash' ? DUNGEON.crashKeep : 1;
    const bytes = Math.floor(r.bytes * keep);
    G.bytes += bytes;
    const frags = {};
    for (const e in r.frags) {
        const k = Math.floor(r.frags[e] * keep);
        if (k) { G.frags[e] = (G.frags[e] || 0) + k; frags[e] = k; }
    }
    if (how === 'crash') G.stats.crashes++;
    G.regions[r.ri].best = Math.max(G.regions[r.ri].best, r.floor + (how === 'boss' ? 1 : 0));
    G.mode = 'desktop';
    G.D = null;
    G.run = null;
    G.user.hp = maxHp(G); G.user.mp = maxMp(G); G.user.ward = 0;
    ev(G, how === 'crash' ? 'crash' : 'leave', { how, bytes, lost: r.bytes - bytes, frags, kills: r.kills, ri: r.ri, floor: r.floor });
}

const front = (D) => [D.x + DX[D.dir], D.y + DY[D.dir]];

function damageFoe(G, f, amount, src) {
    const D = G.D;
    amount = Math.max(1, Math.round(amount));
    f.hp -= amount;
    f.awake = true;
    ev(G, 'hit', { id: f.id, x: f.x, y: f.y, amount, src, boss: f.boss });
    if (f.hp > 0) return amount;
    const T = f.boss ? BOSSES[f.type] : ENEMIES[f.type];
    const repeat = f.boss && G.regions[D.ri].beaten > 0;
    const bytes = Math.round(T.bytes * (has(G, 'tower') ? 1.15 : 1) * (repeat ? 0.4 : 1));
    G.run.bytes += bytes;
    G.run.kills++;
    G.stats.kills++;
    gainXp(G, dragon(G), T.xp * (repeat ? 0.5 : 1));
    D.foes = D.foes.filter((x) => x !== f);
    ev(G, f.boss ? 'bossDown' : 'kill', { id: f.id, foe: f.type, x: f.x, y: f.y, bytes });
    if (f.boss) bossDown(G, f);
    return amount;
}

function bossDown(G, f) {
    const D = G.D, ri = D.ri;
    const first = G.regions[ri].beaten === 0;
    G.regions[ri].beaten++;
    G.run.boss = true;
    D.items.push({ x: f.x, y: f.y, kind: 'exit' });
    if (!first) return;
    if (ri === 0) say(G, 'boss1');
    if (ri === 1) say(G, 'boss2');
    if (ri === 2) say(G, 'boss3');
    if (ri === 4) {
        G.ended = true;
        ev(G, 'ending');
        say(G, 'ending');
    }
}

function playerAttack(G) {
    const D = G.D;
    const [fx, fy] = front(D);
    const f = foeAt(D, fx, fy);
    ev(G, 'swing');
    if (!f) return true;
    const T = f.boss ? BOSSES[f.type] : ENEMIES[f.type];
    if (T.special === 'dodge' && G.rng() < 0.25) { ev(G, 'miss', { id: f.id }); return true; }
    let dmg = USER.atk[G.hw.cpu] + G.rng.int(0, 2);
    if (T.special === 'armor') dmg -= 3;
    damageFoe(G, f, dmg, 'you');
    return true;
}

/** The dragon's breath: element decides the shape. Returns false if it is too tired. */
function breathe(G) {
    const D = G.D, d = dragon(G);
    const cost = d.el === 'void' || d.el2 === 'void' ? DRAGON.voidCost : DRAGON.breathCost;
    if (d.energy < cost) return false;
    if (d.hunger < 5) { ev(G, 'refuse', { id: d.id, why: 'hungry' }); return false; }
    d.energy -= cost;
    const els = d.el2 ? [d.el, d.el2] : [d.el];
    const mult = els.reduce((s, e) => s + BREATH_MULT[e], 0) / els.length + (d.el2 ? 0.25 : 0);
    const base = DRAGON.breath(d.level) * mult;
    const targets = [];
    if (els.includes('spark')) {
        for (const f of D.foes) if (Math.abs(f.x - D.x) + Math.abs(f.y - D.y) <= 3) targets.push(f);
    }
    const reach = els.includes('void') ? 5 : 3;
    for (let s = 1; s <= reach; s++) {
        const x = D.x + DX[D.dir] * s, y = D.y + DY[D.dir] * s;
        if (wall(D, x, y)) break;
        const f = foeAt(D, x, y);
        if (f && !targets.includes(f)) targets.push(f);
    }
    ev(G, 'breath', { el: d.el, el2: d.el2, n: targets.length });
    let dealt = 0;
    for (const f of targets) {
        const T = f.boss ? BOSSES[f.type] : ENEMIES[f.type];
        let k = 1;
        for (const e of els) { if (T.weak === e) k = Math.max(k, 2); }
        if (k === 1) for (const e of els) if (T.resist === e) k = 0.5;
        if (els.includes('frost')) f.frozen = f.boss ? 1 : 2;
        dealt += damageFoe(G, f, base * k * (0.9 + G.rng() * 0.2), 'breath');
    }
    if (els.includes('moss') && dealt) {
        const heal = Math.max(1, Math.round(dealt * 0.3));
        G.user.hp = Math.min(maxHp(G), G.user.hp + heal);
        ev(G, 'heal', { amount: heal, src: 'moss' });
    }
    return true;
}

function dragonAssist(G) {
    const D = G.D, d = dragon(G);
    if (d.hunger < 5) return;
    const [fx, fy] = front(D);
    let f = foeAt(D, fx, fy);
    if (!f) for (let k = 0; k < 4 && !f; k++) f = foeAt(D, D.x + DX[k], D.y + DY[k]);
    if (!f) return;
    const T = f.boss ? BOSSES[f.type] : ENEMIES[f.type];
    let dmg = DRAGON.bite(d.level) + G.rng.int(0, 1);
    if (T.special === 'armor') dmg -= 2;
    damageFoe(G, f, dmg, 'bite');
}

function cast(G, spell) {
    const S = SPELLS[spell];
    if (!S || !G.spells[spell] || G.user.mp < S.mp) return false;
    const D = G.D;
    G.user.mp -= S.mp;
    ev(G, 'cast', { spell });
    if (spell === 'heal') {
        const amount = 12 + 4 * G.hw.cpu;
        G.user.hp = Math.min(maxHp(G), G.user.hp + amount);
        ev(G, 'heal', { amount, src: 'spell' });
    } else if (spell === 'bolt') {
        for (let s = 1; s <= 6; s++) {
            const x = D.x + DX[D.dir] * s, y = D.y + DY[D.dir] * s;
            if (wall(D, x, y)) break;
            const f = foeAt(D, x, y);
            if (f) { damageFoe(G, f, 10 + 3 * G.hw.cpu, 'bolt'); break; }
        }
    } else if (spell === 'map') {
        D.seen.fill(1);
    } else if (spell === 'ward') {
        G.user.ward = 8;
    } else if (spell === 'undo') {
        leave(G, 'undo');
        return 'left';
    }
    return true;
}

function pickup(G) {
    const D = G.D;
    const it = itemAt(D, D.x, D.y);
    if (!it || it.kind === 'up') return null;
    if (it.kind === 'down') {
        G.stats.floors++;
        warmEggs(G, INCUBATE.perFloor);
        ev(G, 'stairs', { floor: D.floor + 1 });
        loadFloor(G, D.floor + 1);
        return 'floor';
    }
    if (it.kind === 'exit') { G.stats.floors++; warmEggs(G, INCUBATE.perFloor); leave(G, 'boss'); return 'left'; }
    D.items = D.items.filter((x) => x !== it);
    const [k, v] = it.kind.split(':');
    const r = G.run;
    if (k === 'frag') { r.frags[it.el] = (r.frags[it.el] || 0) + 1; ev(G, 'pickup', { kind: 'frag', el: it.el, text: ELEMENTS[it.el].file }); }
    else if (k === 'bytes') { r.bytes += it.amount; ev(G, 'pickup', { kind: 'bytes', amount: it.amount, text: `${it.amount} KB` }); }
    else if (k === 'chest') {
        const amount = 14 + D.ri * 10 + G.rng.int(0, 10 + D.ri * 6);
        r.bytes += amount;
        r.frags[it.el] = (r.frags[it.el] || 0) + 2;
        ev(G, 'chest', { amount, el: it.el, text: `${amount} KB and 2 ${ELEMENTS[it.el].file}` });
    } else if (k === 'cage') {
        G.folk++;
        ev(G, 'rescue', { folk: G.folk });
        if (G.folk === 1) say(G, 'meet');
        else if (G.folk === 3) say(G, 'folk');
    } else if (k === 'spell') {
        G.spells[v] = 1;
        ev(G, 'spell', { spell: v, text: SPELLS[v].name });
    } else if (k === 'app') {
        G.apps[v] = 1;
        ev(G, 'app', { app: v, text: APPS[v].name });
        if (v === 'castle') say(G, 'castle');
    } else if (k === 'floppy') {
        G.floppies.push(+v);
        G.floppies.sort();
        ev(G, 'floppy', { n: +v, text: `BOOT DISK ${v} OF 3` });
        if (G.floppies.length === 3 && !G.regions[3].open) { G.regions[3].open = 1; ev(G, 'unlock', { ri: 3, path: REGIONS[3].path }); }
    } else if (k === 'egg') {
        G.seenEgg = true;
        G.eggs.push({ el: [G.rng.pick(EL_IDS)], warmth: 0 });
        ev(G, 'egg', { el: G.eggs[G.eggs.length - 1].el });
    } else if (k === 'cdrom') {
        G.disc = true;
        ev(G, 'pickup', { kind: 'cdrom', text: 'WYRM ROM (CD-ROM disc)' });
        say(G, 'boss4');
    }
    return 'item';
}

/** Everything that happens after the player spends a turn. */
function endTurn(G) {
    const D = G.D, d = dragon(G), u = G.user;
    G.turn++; G.stats.turns++; G.run.turns++;
    d.hunger = Math.max(0, d.hunger - DRAGON.hungerPerTurn);
    d.energy = Math.min(100, d.energy + DRAGON.energyPerTurn);
    if (G.run.turns % USER.mpRegenTurns === 0) u.mp = Math.min(maxMp(G), u.mp + 1);
    if (u.ward > 0) u.ward--;
    if (G.rng() < DUNGEON.sneezeChance) {
        const [fx, fy] = front(D);
        const f = foeAt(D, fx, fy);
        ev(G, 'sneeze', { id: d.id, el: d.el, dungeon: true });
        if (f) damageFoe(G, f, 3 + d.level, 'sneeze');
    }
    dragonAssist(G);
    if (G.mode !== 'dungeon' || G.D !== D) return;
    for (const f of [...D.foes]) {
        if (f.hp <= 0) continue;
        const T = f.boss ? BOSSES[f.type] : ENEMIES[f.type];
        if (T.special === 'regen' && f.hp < f.max) f.hp = Math.min(f.max, f.hp + (f.boss ? 3 : 1));
        if (f.frozen > 0) { f.frozen--; continue; }
        if (f.boss && f.awake && (f.slow = 1 - f.slow) === 1) { ev(G, 'bossWind', { id: f.id }); continue; }   // bosses wind up between blows
        const dist = Math.abs(f.x - D.x) + Math.abs(f.y - D.y);
        if (dist === 1) {
            if (!f.awake && f.boss) ev(G, 'boss', { foe: f.type, name: BOSSES[f.type].name });
            f.awake = true;
            let dmg = T.atk + G.rng.int(0, 2) + (f.boss ? 0 : Math.floor(D.floor / 2));
            if (u.ward > 0) dmg = Math.ceil(dmg / 2);
            u.hp -= dmg;
            ev(G, 'hurt', { amount: dmg, id: f.id, foe: f.type });
            if (T.special === 'drain') { f.hp = Math.min(f.max, f.hp + Math.ceil(dmg / (f.boss ? 4 : 2))); u.mp = Math.max(0, u.mp - 1); }
            if (T.special === 'eat') {
                const els = Object.keys(G.run.frags).filter((e) => G.run.frags[e] > 0);
                if (els.length && G.rng() < 0.4) { const e = G.rng.pick(els); G.run.frags[e]--; ev(G, 'eaten', { el: e, id: f.id }); }
            }
            if (u.hp <= 0) {
                u.hp = 0;
                leave(G, 'crash');
                return;
            }
            continue;
        }
        if (!f.awake) {
            if (dist <= DUNGEON.sight && (f.boss ? dist <= 3 : true) && lineOfSight(D, f)) {
                f.awake = true;
                if (f.boss) ev(G, 'boss', { foe: f.type, name: BOSSES[f.type].name });
            } else continue;
        }
        if (f.boss) continue;                                    // bosses guard their hall
        const slow = f.type === 'golem' || f.type === 'knight' || f.type === 'slime';
        if (slow && (f.slow = 1 - f.slow) === 1) continue;
        const k = stepToward(D, f.x, f.y, D.x, D.y, (x, y) => !!foeAt(D, x, y) || (x === D.x && y === D.y));
        if (k >= 0) { f.x += DX[k]; f.y += DY[k]; }
    }
}

/** True if nothing but floor lies on the straight row or column between a foe and the player. */
function lineOfSight(D, f) {
    if (f.x !== D.x && f.y !== D.y) return Math.abs(f.x - D.x) + Math.abs(f.y - D.y) <= 2;
    const sx = Math.sign(D.x - f.x), sy = Math.sign(D.y - f.y);
    for (let x = f.x + sx, y = f.y + sy; x !== D.x || y !== D.y; x += sx, y += sy) if (wall(D, x, y)) return false;
    return true;
}

function move(G, k) {
    const D = G.D;
    const nx = D.x + DX[k], ny = D.y + DY[k];
    if (wall(D, nx, ny)) { ev(G, 'bump'); return false; }
    const f = foeAt(D, nx, ny);
    if (f) {
        if (k === D.dir) { playerAttack(G); endTurn(G); return true; }
        ev(G, 'bump'); return false;
    }
    D.x = nx; D.y = ny;
    ev(G, 'move');
    reveal(D);
    const got = pickup(G);
    if (got === 'left' || got === 'floor') return true;
    endTurn(G);
    if (G.mode === 'dungeon') reveal(G.D);
    return true;
}

const DUNGEON_CMDS = {
    fwd: (G) => move(G, G.D.dir),
    back: (G) => move(G, (G.D.dir + 2) % 4),
    left: (G) => move(G, (G.D.dir + 3) % 4),
    right: (G) => move(G, (G.D.dir + 1) % 4),
    turnL(G) { G.D.dir = (G.D.dir + 3) % 4; reveal(G.D); ev(G, 'turn'); return true; },
    turnR(G) { G.D.dir = (G.D.dir + 1) % 4; reveal(G.D); ev(G, 'turn'); return true; },
    face(G, { dir }) { if (dir < 0 || dir > 3 || dir === G.D.dir) return false; G.D.dir = dir; reveal(G.D); ev(G, 'turn'); return true; },
    attack(G) { playerAttack(G); endTurn(G); return true; },
    breath(G) { if (!breathe(G)) return false; endTurn(G); return true; },
    cast(G, { spell }) {
        const r = cast(G, spell);
        if (!r) return false;
        if (r !== 'left') endTurn(G);
        return true;
    },
    wait(G) { ev(G, 'wait'); endTurn(G); return true; },
    leave(G) {
        const D = G.D;
        const it = itemAt(D, D.x, D.y);
        if (!it || it.kind !== 'up') return false;          // the ladder up on any floor takes you out of the folder
        leave(G, 'ladder');
        return true;
    },
};

// ======================================================================= saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_VERSION) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}

/** A one-line summary of a save, for the cloud save list. */
export function summary(G) {
    const d = dragon(G);
    return `${d.name}, ${stageName(d)} Lv ${d.level} · ${G.bytes} KB · ${G.regions.reduce((s, r) => s + (r.beaten ? 1 : 0), 0)}/5 bosses`;
}

export { APPS, REGIONS, HARDWARE, BUILDINGS, SPELLS, ELEMENTS, EL_IDS, ENEMIES, BOSSES, DOT };
