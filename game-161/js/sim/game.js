// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive act() and step() directly.
//
//   act(G, cmd)      the player (or the bot) does something now: raise land, build, gift, strike...
//   step(G, inp, dt) time passes. Every TICK of game time the island lives one tick.
//   check(G, cmd)    why a command would fail (a string) or null: the UI and the bot both ask it.

import * as C from '../config.js';
import { makeRng } from '../rng.js';
import { T, TOOLS, BUILDINGS, BASE_TOOLS, GOD_UNLOCKS, GODS, GOD_IDS, NEEDS_WORKER } from './data.js';
import { genWorld } from './world.js';
import { newQuests, stepQuests, questsWon } from './quests.js';

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const idx = (G, x, y) => y * G.n + x;
export const inb = (G, x, y) => x >= 0 && y >= 0 && x < G.n && y < G.n;
export function nb4(G, x, y) {
    const out = [];
    for (const [dx, dy] of D4) if (inb(G, x + dx, y + dy)) out.push(idx(G, x + dx, y + dy));
    return out;
}
const isLand = (G, i) => G.t[i] !== T.SEA;
const coastal = (G, x, y) => nb4(G, x, y).some((j) => G.t[j] === T.SEA);
export const nearRival = (G, x, y, r = 3.6) => !!G.rivalAt && Math.hypot(x - G.rivalAt.x, y - G.rivalAt.y) <= r;
const distCrater = (G, x, y) => Math.hypot(x - G.crater.x, y - G.crater.y);

// ------------------------------------------------------------------ new game
export function newGame(seed = 1, opts = {}) {
    const n = opts.size || C.SIZES.medium;
    const sandbox = !!opts.sandbox;
    const rivalOn = opts.rival ?? !sandbox;
    const w = genWorld(seed, n, rivalOn);
    const G = {
        v: 1, seed, n, rng: makeRng(seed), sandbox, rivalOn,
        ticks: 0, acc: 0, day: 0,
        t: w.t, h: w.h, bt: new Array(n * n).fill(0), b: [], nextId: 1,
        crater: w.crater, rivalAt: w.rivalAt,
        res: { ...C.START, ...(opts.stock || {}) },
        pop: C.POP0, hungry: 0, heart: C.HEART,
        fauna: { deer: 0, birds: 0, turtles: 0, monkeys: 0 },
        gods: {}, tools: [...new Set([...BASE_TOOLS, ...(opts.tools || [])])],
        rival: { hp: C.RIVAL.hp, max: C.RIVAL.hp, wrath: 0 },
        bombs: [], over: null,
        stats: { produced: { lava: 0, wood: 0, food: 0, faith: 0, pearls: 0 }, built: 0, raised: 0, bombs: 0, stopped: 0, strikes: 0, born: 0, lost: 0 },
        ver: 0,                    // bumps whenever land or buildings change, so the view rebuilds
        pending: [],               // dialogue waiting to be shown { kind, god } or { kind: 'story', ch, part }
        q: sandbox ? null : newQuests(),   // the story and its quests (see quests.js); sandbox has none
        events: [],                // { type, ... } since the last drain; never saved
    };
    for (const id of GOD_IDS) G.gods[id] = { met: false, rel: 0, wish: 0, deal: null, gifts: 0, giftDay: 0 };
    for (const id of opts.known || []) {
        const g = G.gods[id];
        if (!g) continue;
        g.met = true; g.rel = 40;
        for (const k of GOD_UNLOCKS[id]) if (!G.tools.includes(k)) G.tools.push(k);
    }
    if (G.q) stepQuests(G, census(G));         // opens chapter 0: Ember's prologue is the first thing queued
    return G;
}

// ------------------------------------------------------------------ queries
export function has(G, deal) {
    for (const id of GOD_IDS) if (G.gods[id].deal === deal) return true;
    return false;
}
export const dealDef = (god, deal) => GODS[god].deals.find((d) => d.id === deal);
export const capacity = (G) => C.CAMP_CAP + C.HUT_CAP * G.b.filter((b) => b.k === 'hut').length;

export function census(G) {
    const c = { land: 0, beach: 0, grass: 0, forest: 0, rock: 0, ash: 0, river: 0, sand: 0 };
    for (let i = 0; i < G.t.length; i++) {
        const tt = G.t[i];
        if (tt === T.SEA) continue;
        const x = i % G.n, y = (i - x) / G.n;
        if (nearRival(G, x, y)) continue;
        c.land++;
        if (tt === T.SAND) { c.sand++; if (coastal(G, x, y)) c.beach++; }
        else if (tt === T.GRASS) c.grass++;
        else if (tt === T.FOREST) c.forest++;
        else if (tt === T.ROCK) c.rock++;
        else if (tt === T.ASH) c.ash++;
        else if (tt === T.RIVER) c.river++;
    }
    for (const k of BUILDINGS) c[k + 's'] = 0;
    c.sanct = 0;
    for (const b of G.b) { c[b.k + 's']++; }
    c.sanct = c.sanctuarys;                    // 'sanctuary' + 's'
    c.pop = G.pop;
    c.fauna = G.fauna;
    c.animals = G.fauna.deer + G.fauna.birds + G.fauna.turtles + G.fauna.monkeys;
    c.species = Object.values(G.fauna).filter((v) => v > 0).length;
    return c;
}

export function score(G) {
    const c = census(G);
    const rel = GOD_IDS.reduce((a, id) => a + G.gods[id].rel, 0);
    return Math.round(G.pop * 10 + c.forest * 2 + c.animals * 3 + rel * 0.5 + c.land + G.heart * 5 + (G.over?.kind === 'rival' ? 100 : 0));
}

/** How many gods count as allies (friendship 50+). */
export const allies = (G) => GOD_IDS.filter((id) => G.gods[id].met && G.gods[id].rel >= 50).length;
export const strikeDamage = (G) => C.RIVAL.strikeBase + C.RIVAL.strikeAlly * allies(G);

const resCap = (G, c) => ({ lava: 40 + 10 * c.shrines, wood: 80, food: 100, faith: 60, pearls: 99 });
function missing(G, cost) {
    for (const k in cost) if (G.res[k] < cost[k] - 1e-9) return `Needs ${cost[k]} ${k}`;
    return null;
}
function pay(G, cost) { for (const k in cost) G.res[k] -= cost[k]; }

// ------------------------------------------------------------------ rivers
/** The tiles a spring at (x, y) would flood on its way down to the sea, or null. */
export function riverPath(G, x, y) {
    const start = idx(G, x, y);
    if (!isLand(G, start) || G.t[start] === T.LAVA || G.bt[start] || nearRival(G, x, y)) return null;
    if (G.h[start] < 2) return null;
    const prev = new Map([[start, -1]]);
    let frontier = [start];
    for (let depth = 0; depth < 14 && frontier.length; depth++) {
        const next = [];
        for (const i of frontier) {
            const ix = i % G.n, iy = (i - ix) / G.n;
            if (coastal(G, ix, iy)) {
                const path = [];
                for (let j = i; j !== -1; j = prev.get(j)) path.push(j);
                return path.reverse();
            }
            for (const j of nb4(G, ix, iy)) {
                if (prev.has(j) || !isLand(G, j) || G.t[j] === T.LAVA || G.bt[j] || G.h[j] > G.h[i]) continue;
                prev.set(j, i);
                next.push(j);
            }
        }
        frontier = next;
    }
    return null;
}

// ------------------------------------------------------------------ commands
/** Why this command can't be done right now, or null if it can. */
export function check(G, cmd) {
    if (G.over) return 'The game is over.';
    switch (cmd.t) {
        case 'terra': return checkTerra(G, cmd.k, cmd.x, cmd.y);
        case 'build': return checkBuild(G, cmd.k, cmd.x, cmd.y);
        case 'clear': {
            if (!inb(G, cmd.x, cmd.y)) return 'Off the map.';
            return G.bt[idx(G, cmd.x, cmd.y)] ? null : 'Nothing to clear.';
        }
        case 'strike': {
            if (!G.rivalOn) return 'There is no rival here.';
            if (!G.tools.includes('strike')) return `Ashmaw is out of reach until day ${C.RIVAL.firstStrikeDay}.`;
            return missing(G, TOOLS.strike.cost);
        }
        case 'gift': {
            const g = G.gods[cmd.god];
            if (!g || !g.met) return 'You have not met them yet.';
            if (!C.RES.includes(cmd.res)) return 'Not a thing to give.';
            if (g.giftDay === G.day && g.gifts >= 3) return 'They have had enough gifts for one day.';
            return missing(G, { [cmd.res]: giftAmount(cmd.res) });
        }
        case 'deal': {
            const g = G.gods[cmd.god];
            if (!g || !g.met) return 'You have not met them yet.';
            if (cmd.deal == null) return null;
            const d = dealDef(cmd.god, cmd.deal);
            if (!d) return 'No such deal.';
            if (g.rel < d.need) return `Needs friendship ${d.need}.`;
            if (g.deal === cmd.deal) return 'Already agreed.';
            return missing(G, d.upkeep);
        }
        case 'ack': return null;
        default: return 'Unknown command.';
    }
}
const giftAmount = (res) => (res === 'pearls' ? 1 : C.GIFT.amount);

function checkTerra(G, k, x, y) {
    const tool = TOOLS[k];
    if (!tool || tool.kind !== 'terra') return 'Not a land tool.';
    if (!G.tools.includes(k)) return 'You have not unlocked that yet.';
    if (!inb(G, x, y)) return 'Off the map.';
    const i = idx(G, x, y), tt = G.t[i];
    if (k !== 'raise' && nearRival(G, x, y)) return 'That rock is the rival\'s.';
    if (k === 'raise') {
        if (tt !== T.SEA) return 'Only open sea can be raised.';
        if (!nb4(G, x, y).some((j) => isLand(G, j))) return 'Raise a tile next to land.';
        if (G.rivalAt && Math.hypot(x - G.rivalAt.x, y - G.rivalAt.y) < C.RIVAL_SAFE) return 'Too close to the rival\'s crater.';
    } else if (k === 'lift') {
        if (tt === T.SEA || tt === T.LAVA || tt === T.RIVER) return 'Pick dry land.';
        if (G.bt[i]) return 'Clear the building first.';
        if (G.h[i] >= 4) return 'Already as high as hills go.';
    } else if (k === 'sow') {
        if (G.bt[i]) return 'Clear the building first.';
        if (tt === T.SAND) { if (coastal(G, x, y)) return 'Too salty by the sea: sow further inland.'; }
        else if (tt === T.ROCK) { if (G.h[i] > 2) return 'Too steep for meadow.'; }
        else if (tt !== T.ASH) return 'Meadow grows on inland sand, low rock or ash.';
    } else if (k === 'forest') {
        if (tt !== T.GRASS || G.bt[i]) return 'Groves grow on empty meadow.';
    } else if (k === 'river') {
        if (!riverPath(G, x, y)) return 'Needs a hill (height 2+) with a downhill way to the sea.';
    }
    return missing(G, tool.cost);
}

function checkBuild(G, k, x, y) {
    if (!BUILDINGS.includes(k)) return 'Not a building.';
    if (!G.tools.includes(k)) return 'You have not unlocked that yet.';
    if (!inb(G, x, y)) return 'Off the map.';
    const i = idx(G, x, y), tt = G.t[i];
    if (G.bt[i]) return 'Something is already built here.';
    if (nearRival(G, x, y)) return 'That rock is the rival\'s.';
    const ok = {
        hut: tt === T.SAND || tt === T.GRASS,
        farm: tt === T.GRASS,
        lodge: tt === T.SAND || tt === T.GRASS,
        dock: tt === T.SAND && coastal(G, x, y),
        shrine: tt === T.SAND || tt === T.GRASS || tt === T.ROCK,
        totem: tt === T.SAND || tt === T.GRASS || tt === T.ROCK || tt === T.ASH,
        wall: tt === T.SAND && coastal(G, x, y),
        sanctuary: tt === T.GRASS,
    }[k];
    if (!ok) {
        return { hut: 'Huts go on sand or meadow.', farm: 'Farms need meadow.', lodge: 'Lodges go on sand or meadow.', dock: 'Docks need a beach by the sea.',
            shrine: 'Shrines need dry ground.', totem: 'Totems need dry ground.', wall: 'Sea walls go on a beach by the sea.', sanctuary: 'A sanctuary needs meadow.' }[k];
    }
    return missing(G, TOOLS[k].cost);
}

/** Do a command. Returns { ok: true } or { ok: false, why }. */
export function act(G, cmd) {
    const why = check(G, cmd);
    if (why) return { ok: false, why };
    switch (cmd.t) {
        case 'terra': doTerra(G, cmd.k, cmd.x, cmd.y); break;
        case 'build': {
            pay(G, TOOLS[cmd.k].cost);
            const b = { id: G.nextId++, k: cmd.k, x: cmd.x, y: cmd.y, hp: cmd.k === 'totem' ? C.BOMB.totemHp : 1 };
            G.b.push(b);
            G.bt[idx(G, cmd.x, cmd.y)] = b.id;
            G.stats.built++;
            G.ver++;
            G.events.push({ type: 'build', k: cmd.k, x: cmd.x, y: cmd.y });
            break;
        }
        case 'clear': {
            const b = G.b.find((q) => q.id === G.bt[idx(G, cmd.x, cmd.y)]);
            const wood = TOOLS[b.k].cost.wood || 0;
            removeBuilding(G, b);
            G.res.wood = Math.min(80, G.res.wood + Math.floor(wood / 2));
            G.events.push({ type: 'clear', k: b.k, x: b.x, y: b.y });
            break;
        }
        case 'strike': {
            pay(G, TOOLS.strike.cost);
            const dmg = strikeDamage(G);
            G.rival.hp = Math.max(0, G.rival.hp - dmg);
            G.stats.strikes++;
            G.rival.wrath = Math.min(C.RIVAL.wrathMax, G.rival.wrath + 1);   // he hits back at dawn
            G.events.push({ type: 'strike', dmg, hp: G.rival.hp, x: G.rivalAt.x, y: G.rivalAt.y });
            if (G.rival.hp <= 0) finish(G, true, 'rival');
            break;
        }
        case 'gift': {
            const g = G.gods[cmd.god];
            pay(G, { [cmd.res]: giftAmount(cmd.res) });
            const gain = cmd.res === 'pearls' ? C.GIFT.pearls : cmd.res === GODS[cmd.god].likes ? C.GIFT.liked : C.GIFT.other;
            g.rel = Math.min(100, g.rel + gain);
            if (g.giftDay !== G.day) { g.giftDay = G.day; g.gifts = 0; }
            g.gifts++;
            G.events.push({ type: 'gift', god: cmd.god, res: cmd.res, gain });
            break;
        }
        case 'deal': {
            const g = G.gods[cmd.god];
            if (cmd.deal == null) { g.deal = null; G.events.push({ type: 'deal', god: cmd.god, deal: null }); break; }
            pay(G, dealDef(cmd.god, cmd.deal).upkeep);       // the first day is paid up front
            g.deal = cmd.deal;
            G.events.push({ type: 'deal', god: cmd.god, deal: cmd.deal });
            G.pending.push({ kind: 'deal', god: cmd.god });
            break;
        }
        case 'ack': G.pending.shift(); break;
    }
    return { ok: true };
}

function doTerra(G, k, x, y) {
    const i = idx(G, x, y);
    pay(G, TOOLS[k].cost);
    if (k === 'raise') { G.t[i] = T.SAND; G.h[i] = 1; G.stats.raised++; }
    else if (k === 'lift') G.h[i]++;
    else if (k === 'sow') { G.t[i] = T.GRASS; if (G.h[i] < 1) G.h[i] = 1; }
    else if (k === 'forest') G.t[i] = T.FOREST;
    else if (k === 'river') { for (const j of riverPath(G, x, y)) G.t[j] = T.RIVER; }
    G.ver++;
    G.events.push({ type: 'terra', k, x, y });
}

function removeBuilding(G, b) {
    G.b.splice(G.b.indexOf(b), 1);
    G.bt[idx(G, b.x, b.y)] = 0;
    G.ver++;
}

function unlock(G, tool) {
    if (G.tools.includes(tool)) return;
    G.tools.push(tool);
    G.events.push({ type: 'unlock', tool });
}

function finish(G, won, kind) {
    if (G.over) return;
    G.over = { won, kind, day: G.day, score: score(G) };
    G.events.push({ type: 'over', won, kind });
    if (G.q) questsWon(G, census(G));
}

// ------------------------------------------------------------------ time
export function step(G, inp, dt) {
    if (G.over) return;
    G.acc += dt;
    while (G.acc >= C.TICK - 1e-9 && !G.over) { G.acc -= C.TICK; tick(G); }
}

function tick(G) {
    const td = G.ticks % C.DAY_LEN;
    if (td === 0) dawn(G);
    if (G.over) return;
    G.ticks++;
    const c = census(G);
    meetings(G, c);
    stepQuests(G, c);
    economy(G, c);
    nature(G, c);
    people(G, c);
    while (G.bombs.length && G.bombs[0] <= td) { G.bombs.shift(); dropBomb(G); if (G.over) return; }
}

export function bombsForDay(day) {
    if (day < 5) return 0;
    return Math.min(6, 1 + Math.floor((day - 5) / 5)) + (C.RIVAL.bigDays.includes(day) ? 2 : 0);
}

function dawn(G) {
    G.day++;
    if (G.day > C.DAYS && !G.sandbox) { finish(G, true, 'peace'); return; }
    // deals are paid every dawn; one that can't be paid lapses
    for (const id of GOD_IDS) {
        const g = G.gods[id];
        if (!g.deal) continue;
        const d = dealDef(id, g.deal);
        if (!missing(G, d.upkeep)) { pay(G, d.upkeep); g.rel = Math.min(100, g.rel + C.DEAL_REL); }
        else { g.deal = null; g.rel = Math.max(0, g.rel - 4); G.events.push({ type: 'lapse', god: id, deal: d.id }); G.pending.push({ kind: 'lapse', god: id }); }
    }
    // wishes
    const c = census(G);
    for (const id of GOD_IDS) {
        const g = G.gods[id];
        if (!g.met || g.wish >= 2) continue;
        if (GODS[id].wishes[g.wish].test(c)) {
            g.wish++;
            g.rel = Math.min(100, g.rel + C.WISH_REL);
            G.events.push({ type: 'wish', god: id, n: g.wish });
            G.pending.push({ kind: 'wish', god: id });
        }
    }
    if (G.day >= 3) unlock(G, 'totem');
    if (G.rivalOn) {
        G.rival.hp = Math.min(G.rival.max, G.rival.hp + C.RIVAL.regen);
        if (G.day === 3) G.events.push({ type: 'rumble' });
        const n = bombsForDay(G.day) + G.rival.wrath;
        G.rival.wrath = 0;
        G.bombs = [];
        for (let i = 0; i < n; i++) G.bombs.push(2 + Math.floor(G.rng() * (C.DAY_LEN - 5)));
        G.bombs.sort((a, b) => a - b);
        if (n) G.events.push({ type: 'warn', n, big: C.RIVAL.bigDays.includes(G.day) });
        if (G.day >= C.RIVAL.firstStrikeDay) unlock(G, 'strike');
    }
    if (G.day % 3 === 0 && G.heart < C.HEART) G.heart++;
    G.events.push({ type: 'dawn', day: G.day });
}

function meetings(G, c) {
    for (const id of GOD_IDS) {
        const g = G.gods[id];
        if (g.met || !GODS[id].meet(c, G)) continue;
        g.met = true;
        g.rel = Math.max(g.rel, 10);
        for (const k of GOD_UNLOCKS[id]) unlock(G, k);
        G.events.push({ type: 'meet', god: id });
        G.pending.push({ kind: 'meet', god: id });
    }
}

function economy(G, c) {
    const R = G.res, P = G.stats.produced, cap = resCap(G, c);
    const add = (k, v) => { const before = R[k]; R[k] = Math.max(before, Math.min(cap[k], before + v)); P[k] += R[k] - before; };
    add('lava', C.RATES.lava * (0.5 + 0.5 * G.heart / C.HEART) + C.RATES.lavaPerVillager * G.pop + C.RATES.lavaPerFaith * R.faith);
    const rain = has(G, 'rain'), fish = has(G, 'fish'), pearl = has(G, 'pearls'), regrow = has(G, 'regrow'), herds = has(G, 'herds');
    let workers = G.pop;
    for (const b of G.b) {
        if (!NEEDS_WORKER[b.k]) continue;
        let eff = C.RATES.unstaffed;
        if (workers > 0) { workers--; eff = 1; }
        const nbs = nb4(G, b.x, b.y);
        if (b.k === 'farm') {
            const river = nbs.some((j) => G.t[j] === T.RIVER);
            add('food', C.RATES.farm * eff * (1 + (river ? 0.5 : 0) + (rain ? 0.5 : 0)));
        } else if (b.k === 'lodge') {
            const trees = nbs.filter((j) => G.t[j] === T.FOREST);
            add('wood', C.RATES.lodge * Math.min(3, trees.length) * eff + C.RATES.drift * eff);
            if (trees.length && G.rng() < 0.02 * trees.length * eff) {
                if (!regrow) { G.t[trees[Math.floor(G.rng() * trees.length)]] = T.GRASS; G.ver++; }
                add('wood', 1.5);
            }
        } else if (b.k === 'dock') {
            add('food', C.RATES.dock * eff * (fish ? 2 : 1));
            if (pearl) add('pearls', 0.05 * eff);
        } else if (b.k === 'shrine') add('faith', C.RATES.shrine * eff);
        else if (b.k === 'sanctuary') add('faith', C.RATES.sanct * eff);
    }
    add('faith', C.RATES.animalFaith * c.animals * (herds ? 2 : 1));
}

function nature(G, c) {
    const rain = has(G, 'rain'), herds = has(G, 'herds');
    for (let i = 0; i < G.t.length; i++) {
        const tt = G.t[i];
        if (tt === T.FOREST) {
            if (G.rng() < 0.004 * (rain ? 2 : 1)) {
                const x = i % G.n, y = (i - x) / G.n;
                const free = nb4(G, x, y).filter((j) => G.t[j] === T.GRASS && !G.bt[j]);
                if (free.length) { G.t[free[Math.floor(G.rng() * free.length)]] = T.FOREST; G.ver++; }
            }
        } else if (tt === T.ASH && G.rng() < 0.01 * (rain ? 3 : 1)) { G.t[i] = T.GRASS; G.ver++; }
    }
    const s = c.sanct;
    const room = c.forest + c.grass > 0;
    const cap = {
        deer: room ? Math.floor(c.forest / 3 + c.grass / 10) + 2 * s : 0,
        birds: Math.floor(c.forest / 2) + (room ? 2 * s : 0),
        turtles: Math.floor(c.beach / 3),
        monkeys: c.forest >= 10 ? Math.floor(c.forest / 6) : 0,
    };
    for (const k of ['deer', 'birds', 'turtles', 'monkeys']) {
        if (G.fauna[k] < cap[k]) {
            if (G.rng() < 0.05 * (herds ? 2 : 1) * (1 + 0.5 * s)) { G.fauna[k]++; G.events.push({ type: 'animal', kind: k }); }
        } else if (G.fauna[k] > cap[k] && G.rng() < 0.3) G.fauna[k]--;
    }
}

function people(G, c) {
    const R = G.res, cap = capacity(G);
    const eat = G.pop * C.RATES.eat;
    if (R.food >= eat) { R.food -= eat; G.hungry = 0; }
    else if (G.pop > 0) {
        R.food = 0;
        if (++G.hungry >= 8) { G.pop--; G.hungry = 4; G.stats.lost++; G.events.push({ type: 'hunger' }); }
    }
    if (G.pop < cap && R.food > G.pop * 2 + 2 && G.rng() < 0.06) { G.pop++; G.stats.born++; G.events.push({ type: 'birth' }); }
    else if (G.pop > cap && !has(G, 'guard') && G.ticks % 3 === 0) { G.pop--; G.stats.lost++; G.events.push({ type: 'homeless' }); }
}

// ------------------------------------------------------------------ the rival's bombs
/** One of Ashmaw's bombs. `forced` (a tile index) lets the tests aim it. */
export function dropBomb(G, forced) {
    const land = [];
    for (let i = 0; i < G.t.length; i++) {
        if (G.t[i] === T.SEA) continue;
        const x = i % G.n, y = (i - x) / G.n;
        if (!nearRival(G, x, y)) land.push(i);
    }
    if (!land.length) return;
    let target;
    const aim = G.rng();
    if (forced != null) target = forced;
    else if (aim < C.RIVAL.aimCrater) {                       // he wants the volcano itself
        const near = land.filter((i) => distCrater(G, i % G.n, (i - (i % G.n)) / G.n) <= C.BOMB.craterRadius + 0.5);
        target = near.length ? near[Math.floor(G.rng() * near.length)] : land[0];
    } else if (G.b.length && aim < C.RIVAL.aimCrater + C.RIVAL.aimBuilding) { const b = G.b[Math.floor(G.rng() * G.b.length)]; target = idx(G, b.x, b.y); }
    else target = land[Math.floor(G.rng() * land.length)];
    const x = target % G.n, y = (target - x) / G.n;
    G.stats.bombs++;
    const ev = { type: 'bomb', x, y, from: G.rivalAt, result: 'hit' };
    const stop = (result) => { ev.result = result; G.stats.stopped++; G.events.push(ev); };

    const radius = C.BOMB.totemRadius + (has(G, 'ward') ? 1 : 0);
    for (const tm of G.b.filter((b) => b.k === 'totem' && Math.hypot(b.x - x, b.y - y) <= radius)) {
        if (G.rng() < C.BOMB.totemBlock) {
            tm.hp--;
            ev.by = tm.id;
            if (tm.hp <= 0) { removeBuilding(G, tm); ev.broke = true; }
            return stop('totem');
        }
    }
    if (has(G, 'shield') && G.rng() < C.BOMB.shieldChance) return stop('shield');
    if (has(G, 'tide') && (G.t[target] === T.SAND || coastal(G, x, y))) return stop('tide');

    // impact: the building is gone, the meadow burns, the neighbours may catch
    const hit = G.b.find((b) => b.id === G.bt[target]);
    if (hit) {
        removeBuilding(G, hit);
        ev.destroyed = hit.k;
        if (hit.k === 'hut' && !has(G, 'guard')) G.pop = Math.max(0, G.pop - 1), G.stats.lost++;
    }
    const burn = (i, p) => {
        if ((G.t[i] === T.GRASS || G.t[i] === T.FOREST) && G.rng() < p) { G.t[i] = T.ASH; return true; }
        return false;
    };
    burn(target, 1);
    for (const j of nb4(G, x, y)) burn(j, 0.6);
    if (distCrater(G, x, y) <= C.BOMB.craterRadius) { G.heart = Math.max(0, G.heart - 1); ev.heart = G.heart; }
    G.ver++;
    G.events.push(ev);
    if (G.heart <= 0) finish(G, false, 'heart');
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    if (G.q === undefined) {
        // a save from before the story existed: give it quests, credit what the island already has, skip the speeches
        G.q = G.sandbox ? null : newQuests();
        if (G.q) {
            stepQuests(G, census(G));
            G.pending = G.pending.filter((p) => p.kind !== 'story');
        }
    }
    return G;
}

// ------------------------------------------------------------------ what the sandbox gets from what you unlocked
/** Fold a finished (or abandoned) game into the player's lifetime record: tools and stock for the sandbox. */
export function updateMeta(meta, G) {
    const m = meta || { v: 1, tools: [], known: [], life: {}, best: 0, wins: 0 };
    if (G.q) { m.ach = m.ach || {}; for (const id of [...Object.keys(G.q.done), ...Object.keys(G.q.side)]) m.ach[id] = 1; }
    for (const k of G.tools) if (!BASE_TOOLS.includes(k) && !m.tools.includes(k)) m.tools.push(k);
    for (const id of GOD_IDS) if (G.gods[id].met && !m.known.includes(id)) m.known.push(id);
    for (const k of C.RES) m.life[k] = (m.life[k] || 0) + Math.floor(G.stats.produced[k]);
    if (!G.sandbox && G.over) { m.best = Math.max(m.best, G.over.score); if (G.over.won) m.wins++; }
    return m;
}

/** Starting stock for a sandbox island, from the lifetime totals (so every game feeds the next). */
export function sandboxStock(meta) {
    const life = meta?.life || {};
    const stock = {};
    for (const k of C.RES) stock[k] = Math.min(k === 'pearls' ? 20 : 60, Math.floor((life[k] || 0) / (k === 'pearls' ? 10 : 40)));
    stock.lava = (stock.lava || 0) + C.START.lava;
    stock.wood = (stock.wood || 0) + C.START.wood;
    stock.food = (stock.food || 0) + C.START.food;
    return stock;
}

// ------------------------------------------------------------------ hints
/**
 * Where the tutorial should point for a tool: the tile nearest the crater (or the rival's for a strike)
 * where that tool would work right now. Null when it would work nowhere, or the tool has no target.
 */
export function suggest(G, tool) {
    if (!tool || G.over) return null;
    if (tool === 'strike') return G.rivalAt && !check(G, { t: 'strike' }) ? { x: G.rivalAt.x, y: G.rivalAt.y } : null;
    const def = TOOLS[tool];
    if (!def || (def.kind !== 'terra' && def.kind !== 'build')) return null;
    const home = G.b.length ? G.b[0] : G.crater;
    let best = null, bd = Infinity;
    for (let y = 0; y < G.n; y++) for (let x = 0; x < G.n; x++) {
        const d = Math.hypot(x - home.x, y - home.y);
        if (d >= bd) continue;
        if (check(G, def.kind === 'terra' ? { t: 'terra', k: tool, x, y } : { t: 'build', k: tool, x, y })) continue;
        best = { x, y }; bd = d;
    }
    return best;
}
