// SAGEBOUND — the game state and every command the player can give. Pure: no DOM, no clock, no Math.random.
// The view reads G and drains G.events; act(G, cmd) is the only way anything changes.

import { CLASSES } from './data/classes.js';
import { EQUIP, ITEMS } from './data/items.js';
import {
    SAGES, SAGE_ORDER, DUNGEONS, DUNGEON_ORDER, NODES, EDGES, TOWNS, HEARTHMERE, HEARTH_W, HEARTH_H, HEARTH_START, HEARTH_GATE_IN,
    TOWN_BLOCK, DOORS, NPCS, PLOTS, FISH_SPOTS,
} from './data/regions.js';
import { NPC_LINES } from './data/story.js';
import { quest } from './quest.js';
import { rnd, rint, rpick, emit, say, addItem, addGear, hasFlag, flag, sagesFreed, gainGold, count } from './core.js';
import {
    makeHero, heroBy, activeParty, setClass, equip, autoEquip, learn, inscribe, erase, healAll, partyAlive, heroStats, MAX_PARTY,
} from './party.js';
import { startBattle, runRound } from './battle.js';
import { dungeonMove, enterFloor, answerRiddle, afterDungeonBattle, BOSS_FLOOR, revealAround } from './dungeon.js';
import * as L from './life.js';

export const SAVE_VERSION = 1;
export const HERO_CLASSES = ['fighter', 'knight', 'thief', 'ranger', 'monk', 'mage', 'cleric', 'druid'];

// ------------------------------------------------------------------ a new game
export function newGame(seed = 1) {
    seed = seed >>> 0 || 1;
    const G = {
        v: SAVE_VERSION, seed, rs: seed ^ 0x5bd1e995, nextId: 1, day: 1, gold: 300,
        heroes: [], party: [], gear: [], inv: {}, recruits: 0,
        flags: {}, sages: {}, gifts: {}, sceneQ: ['prologue'],
        loc: { at: 'town', town: 'hearthmere' }, pos: { ...HEARTH_START, face: 2 },
        npcs: NPCS.map((n) => ({ id: n.id, x: n.x, y: n.y, hx: n.x, hy: n.y })), talkN: {},
        shop: null, talk: null, prompt: null, battle: null, dun: null, fishing: null, travel: null,
        farm: { n: 9, plots: PLOTS.map(() => ({ crop: null, age: 0, water: false, fert: false })) },
        market: {}, quests: [], questDay: 1, rank: 0, rankPts: 0,
        cook: {}, meal: null,
        dex: { mon: {}, scan: {}, lore: {}, fish: {}, crops: {} },
        stats: {
            battles: 0, wins: 0, wipes: 0, steps: 0, traps: 0, puzzles: 0, gathered: 0, chests: 0, deepest: 0, reactions: 0, maxReso: 0, steals: 0,
            forged: 0, maxPlus: 0, crafted: 0, cooked: 0, harvests: 0, fish: 0, traded: 0, tradeGold: 0, quests: 0, days: 0,
        },
        records: { endless: {} }, runs: {}, checkpoints: {}, lastTown: 'hearthmere',
        townsSeen: { hearthmere: true }, dungeonsSeen: {},
        events: [],
    };
    for (const [id, n] of [['potion', 5], ['ether', 2], ['torch', 2], ['rod1', 1], ['worm_bait', 3], ['turnip_seed', 4], ['potato_seed', 2]]) addItem(G, id, n);
    L.refreshQuests(G);
    return G;
}

/** Starter gear for a new hero: a tier-1 weapon of the class's first type and matching armour. */
function kitOut(G, h) {
    const C = CLASSES[h.main];
    const w = addGear(G, `${C.weapons[0]}1`);
    const a = addGear(G, `${C.armor}1`);
    equip(G, h, 'weapon', w.uid);
    equip(G, h, 'armor', a.uid);
    const s = heroStats(G, h);
    h.hp = s.hp; h.mp = s.mp;
}

// ------------------------------------------------------------------ saving
export function serialize(G) { return JSON.stringify({ ...G, events: [] }); }
export function deserialize(text) {
    let G;
    try { G = JSON.parse(text); } catch { return null; }
    if (!G || G.v !== SAVE_VERSION || !Array.isArray(G.heroes)) return null;
    G.events = [];
    return G;
}

// ------------------------------------------------------------------ what the player is doing right now
/** The one thing the screen is about: scene, create, battle, prompt, fishing, talk, shop, dungeon, world, town. */
export function mode(G) {
    if (G.sceneQ.length) return 'scene';
    if (!G.heroes.length) return 'create';
    if (G.battle) return 'battle';
    if (G.prompt) return 'prompt';
    if (G.fishing) return 'fishing';
    if (G.talk) return 'talk';
    if (G.shop) return 'shop';
    return G.loc.at;
}

// ------------------------------------------------------------------ the world map
export function roads(G, from = G.loc.node) {
    const out = [];
    for (const [a, b, days, gate] of EDGES) {
        if (a !== from && b !== from) continue;
        out.push({ to: a === from ? b : a, days: G.flags.skylark ? Math.min(1, days) : days, open: !gate || hasFlag(G, gate), gate });
    }
    return out;
}
function travel(G, to) {
    const r = roads(G).find((q) => q.to === to);
    if (!r || !r.open) return 'closed';
    if (r.days) L.advanceDay(G, r.days);
    G.stats.days += r.days;
    emit(G, 'travel', { from: G.loc.node, to, days: r.days });
    // the road is not always quiet
    if (r.days > 0 && rnd(G) < Math.min(0.55, 0.25 + 0.12 * r.days)) {
        G.travel = to;
        const lv = Math.max(NODES[G.loc.node].lv, NODES[to].lv);
        const d = roadRegion(G, lv);
        const pool = DUNGEONS[d].pool.filter(([, f]) => f <= 3).map(([m]) => m);
        const n = rint(G, 1, Math.min(4, 1 + Math.floor(lv / 6)));
        const foes = Array.from({ length: n }, () => ({ mid: rpick(G, pool), lv: Math.max(1, lv - 2 + rint(G, 0, 2)) }));
        startBattle(G, foes, { kind: 'road', first: rnd(G) < 0.15 ? 'e' : null, bg: d === 'forest' ? 'bg-meadow' : DUNGEONS[d].bg, ctx: { from: 'road', to } });
        return 'battle';
    }
    arrive(G, to);
    return 'ok';
}
function roadRegion(G, lv) {
    let best = 'forest', bd = 1e9;
    for (const d of DUNGEON_ORDER) {
        if (d === 'starwell' && !hasFlag(G, 'ending')) continue;
        const k = Math.abs(DUNGEONS[d].base - lv);
        if (k < bd) { bd = k; best = d; }
    }
    return best;
}
function arrive(G, to) {
    G.travel = null;
    const N = NODES[to];
    if (N.kind === 'town') {
        G.loc = { at: 'town', town: to, node: to };
        G.lastTown = to;
        if (!G.townsSeen[to]) { G.townsSeen[to] = true; if (TOWNS[to].desc) say(G, TOWNS[to].desc); }
        if (to === 'hearthmere') G.pos = { ...HEARTH_GATE_IN, face: 0 };
    } else {
        G.loc = { at: 'world', node: to };
    }
    emit(G, 'arrive', { node: to });
}
function leaveTown(G) {
    const node = G.loc.town;
    G.loc = { at: 'world', node };
    G.shop = null;
    emit(G, 'arrive', { node });
}

// ------------------------------------------------------------------ Hearthmere on foot
const tileAt = (x, y) => (x < 0 || y < 0 || x >= HEARTH_W || y >= HEARTH_H ? 't' : HEARTHMERE[y][x]);
function townMove(G, dx, dy) {
    const p = G.pos;
    p.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
    const nx = p.x + dx, ny = p.y + dy;
    const npc = G.npcs.find((n) => n.x === nx && n.y === ny);
    if (npc) { talkTo(G, npc.id); return 'talk'; }
    const t = tileAt(nx, ny);
    if (DOORS[t]) {
        const shop = DOORS[t].shop;
        if (shop === 'gate') { if (askAlone(G)) return 'prompt'; leaveTown(G); return 'gate'; }
        openShop(G, shop);
        return 'door';
    }
    if (t === 'f') { openShop(G, 'farm'); return 'door'; }
    if (TOWN_BLOCK.has(t)) { emit(G, 'bump'); return 'bump'; }
    p.x = nx; p.y = ny;
    emit(G, 'tmove', { x: nx, y: ny });
    wander(G);
    return 'move';
}
/** At the gate with free companions still waiting at the Guild: ask first. Every time when alone, once with a small party. */
function askAlone(G) {
    if (sagesFreed(G) || L.recruitCost(G) || G.heroes.length > 3) return false;
    const n = G.heroes.length;
    if (n > 1 && hasFlag(G, 'gate_asked')) return false;
    flag(G, 'gate_asked');
    G.prompt = {
        kind: 'alone',
        text: n === 1 ? 'You are about to set out alone, and the Thornwood is no place for one. The Guild has companions who will join you for free.'
            : `There is still room for ${4 - n} more in your party, and the Guild's first three companions join for free.`,
        opts: ['Go to the Guild', n === 1 ? 'Set out alone' : 'Set out as we are'],
    };
    return true;
}
function toGuild(G) {
    const y = HEARTHMERE.findIndex((r) => r.includes('G')), x = HEARTHMERE[y].indexOf('G');
    G.npcs = G.npcs.map((n) => (n.x === x && n.y === y + 1 ? { ...n, x: n.hx, y: n.hy } : n));
    G.pos = { x, y: y + 1, face: 0 };
    openShop(G, 'guild');
}
function wander(G) {
    for (const n of G.npcs) {
        const def = NPCS.find((q) => q.id === n.id);
        if (def.fixed || rnd(G) > 0.3) continue;
        const [dx, dy] = rpick(G, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
        const x = n.x + dx, y = n.y + dy;
        if (Math.abs(x - n.hx) > 4 || Math.abs(y - n.hy) > 3) continue;
        if (TOWN_BLOCK.has(tileAt(x, y)) || tileAt(x, y) === 'b') continue;
        if ((x === G.pos.x && y === G.pos.y) || G.npcs.some((o) => o.x === x && o.y === y)) continue;
        n.x = x; n.y = y;
    }
}
function talkTo(G, id) {
    const def = NPCS.find((q) => q.id === id);
    const s = hasFlag(G, 'ending') ? 7 : sagesFreed(G);
    const lines = (NPC_LINES[id] || []).filter(([n]) => n <= s).map(([, t]) => t).reverse();
    const k = (G.talkN[id] || 0) % Math.max(1, lines.length);
    G.talkN[id] = (G.talkN[id] || 0) + 1;
    G.talk = { id, name: def.name, portrait: def.portrait || null, text: lines[k] || '...' };
    emit(G, 'talk', { id });
}
function openShop(G, shop) {
    G.shop = shop;
    emit(G, 'door', { shop });
}

// ------------------------------------------------------------------ dungeons
export function dungeonAt(G) { return G.loc.at === 'world' ? NODES[G.loc.node]?.dungeon || null : null; }
export const canEndless = (G, d) => hasFlag(G, `clear_${d}`);
export const startFloors = (G, d) => (G.checkpoints[d] || [1]).filter((f) => f <= BOSS_FLOOR);
function enterDungeon(G, d, floor, endless) {
    if (dungeonAt(G) !== d) return 'far';
    if (endless && !canEndless(G, d)) return 'locked';
    if (!endless && !startFloors(G, d).includes(floor)) return 'locked';
    if (!partyAlive(G)) return 'ko';
    if (!G.dungeonsSeen[d]) {
        G.dungeonsSeen[d] = true;
        if (d === 'forest') G.sceneQ.push('forest_enter');
        else say(G, DUNGEONS[d].intro);
    }
    G.runs[d] = (G.runs[d] || 0) + 1;
    enterFloor(G, d, endless ? 1 : floor, endless);
    return 'ok';
}
function exitDungeon(G) {
    const d = G.dun?.d;
    G.dun = null;
    G.prompt = null;
    const town = d ? DUNGEONS[d].town : G.lastTown;
    // back out on the world map at the dungeon's door; Hearthmere's own wood leads straight home
    if (d === 'forest' || !d) { arrive(G, 'hearthmere'); return; }
    const node = Object.keys(NODES).find((k) => NODES[k].dungeon === d);
    G.loc = { at: 'world', node };
    emit(G, 'arrive', { node, town });
}
/** A sage's sanctum: free the sage the first time, then offer the way home or down into the Echo Depths. */
function sanctum(G, d) {
    if (SAGES[d] && !G.sages[d]) freeSage(G, d);
    G.prompt = {
        kind: 'sanctum', d,
        text: canEndless(G, d) ? 'The sanctum is quiet now. Below it, the Echo Depths wait.' : 'The sanctum is quiet now.',
        opts: canEndless(G, d) ? ['Return to town', 'Descend into the Echo Depths', 'Stay a while'] : ['Return to town', 'Stay a while'],
    };
}
function freeSage(G, d) {
    const S = SAGES[d];
    G.sages[d] = G.day;
    flag(G, `sage_${d}`);
    flag(G, `clear_${d}`);
    G.gifts[S.gift] = true;
    const w = addGear(G, S.weapon, 4);
    emit(G, 'sage', { d, weapon: w.uid, gift: S.gift, art: S.art });
    G.sceneQ.push(`sage_${d}`);
    if (!hasFlag(G, 'seen_endless')) { flag(G, 'seen_endless'); G.sceneQ.push('endless_open'); }
    if (d === 'forest') G.sceneQ.push('after_forest');
    if ((d === 'tide' || d === 'ember') && G.sages.tide && G.sages.ember) G.sceneQ.push('jory_plans');
    if (d === 'sky') G.sceneQ.push('after_sky');
    if (SAGE_ORDER.every((k) => G.sages[k])) { flag(G, 'six_sages'); G.sceneQ.push('six_sages'); }
    emit(G, 'save');
}

// ------------------------------------------------------------------ battles end here
function battleEnd(G) {
    const B = G.battle;
    if (!B || B.phase !== 'over') return 'busy';
    const how = B.result.how;
    const ctx = B.ctx || {};
    G.battle = null;
    if (how === 'lose') { wipe(G); return 'wipe'; }
    if (ctx.from === 'road') { arrive(G, ctx.to); return 'ok'; }
    if (ctx.from === 'dungeon' && G.dun) {
        const D = G.dun;
        const m = D.mons.find((q) => q.id === ctx.mon);
        const bossDown = how === 'win' && m && (m.kind === 'boss' || m.kind === 'final');
        afterDungeonBattle(G, ctx, how);
        if (bossDown && !D.endless) {
            if (D.d === 'hush' && !hasFlag(G, 'ending')) {
                flag(G, 'ending'); flag(G, 'clear_hush');
                G.sceneQ.push('ending');
                emit(G, 'ending');
                emit(G, 'save');
            } else if (D.d === 'starwell' && !hasFlag(G, 'starwell_clear')) {
                flag(G, 'starwell_clear'); flag(G, 'clear_starwell');
                G.sceneQ.push('starwell_clear');
                emit(G, 'save');
            }
        }
        if (bossDown && D.endless) {
            G.records.endlessBoss = (G.records.endlessBoss || 0) + 1;
        }
    }
    return 'ok';
}
function wipe(G) {
    G.stats.wipes++;
    // a fall in the first wood costs nothing: the opening hours are for learning (1.2.0)
    const lost = sagesFreed(G) ? Math.floor(G.gold * 0.2) : 0;
    gainGold(G, -lost);
    G.dun = null; G.prompt = null; G.fishing = null; G.travel = null; G.shop = null; G.talk = null;
    healAll(G);
    L.advanceDay(G);
    G.loc = { at: 'town', town: 'hearthmere', node: 'hearthmere' };
    G.pos = { x: 7, y: 8, face: 2 };
    G.sceneQ.push('wiped');
    emit(G, 'wipe', { lost });
    emit(G, 'save');
}

// ------------------------------------------------------------------ the dispatcher
const inTown = (G) => G.loc.at === 'town' && !G.battle && !G.dun;
const free = (G) => !G.battle && !G.prompt && !G.sceneQ.length && !G.fishing;

/** Apply one player command. Returns a short result code (the UI turns failures into a toast). */
export function act(G, cmd) {
    const r = command(G, cmd);
    // a new quest is announced once, when the story moves on
    const q = G.heroes.length ? quest(G) : null;
    if (q && q.id !== G.quest) { G.quest = q.id; emit(G, 'newquest', { id: q.id, title: q.title }); }
    return r;
}
function command(G, cmd) {
    const c = cmd || {};
    switch (c.t) {
        // story and creation
        case 'scene': if (G.sceneQ.length) G.sceneQ.shift(); return 'ok';
        case 'create': {
            if (G.heroes.length) return 'bad';
            if (!HERO_CLASSES.includes(c.cls)) return 'bad';
            const h = makeHero(G, { name: c.name || 'Hero', cls: c.cls, look: c.look });
            G.heroes.push(h); G.party = [h.id];
            kitOut(G, h);
            G.sceneQ.push('maribel_intro');
            emit(G, 'save');
            return 'ok';
        }
        case 'close': G.shop = null; G.talk = null; return 'ok';

        // moving about
        case 'tmove':
            if (!inTown(G) || G.loc.town !== 'hearthmere' || !free(G) || G.shop || G.talk) return 'busy';
            return townMove(G, Math.sign(c.dx | 0), Math.sign(c.dy | 0));
        case 'shop':            // outposts: open a counter from the town menu
            if (!inTown(G)) return 'busy';
            if (G.loc.town === 'hearthmere' && !['farm', 'docks'].includes(c.shop)) return 'bad';
            openShop(G, c.shop);
            return 'ok';
        case 'leave': if (!inTown(G) || !free(G)) return 'busy'; leaveTown(G); return 'ok';
        case 'visit':           // step back into the town you are standing outside
            if (G.loc.at !== 'world' || !free(G) || NODES[G.loc.node]?.kind !== 'town') return 'bad';
            arrive(G, G.loc.node);
            return 'ok';
        case 'travel': if (G.loc.at !== 'world' || !free(G)) return 'busy'; return travel(G, c.to);
        case 'enter': if (!free(G)) return 'busy'; return enterDungeon(G, c.d, c.floor | 0 || 1, !!c.endless);
        case 'dmove': {
            if (!G.dun || !free(G)) return 'busy';
            const r = dungeonMove(G, Math.sign(c.dx | 0), Math.sign(c.dy | 0));
            if (G.prompt?.kind === 'sage') { const d = G.prompt.d; G.prompt = null; sanctum(G, d); }
            return r;
        }
        case 'warp': {
            if (!G.dun || !free(G)) return 'busy';
            if (!G.gifts.timesand && !(count(G, 'warp_wing') && L.useField(G, 'warp_wing') === 'warp')) return 'none';
            exitDungeon(G);
            return 'ok';
        }
        case 'answer': {
            const P = G.prompt;
            if (!P || G.sceneQ.length) return 'busy';
            const i = c.i | 0;
            if (P.kind === 'riddle') { answerRiddle(G, i); return 'ok'; }
            if (P.kind === 'leave' || P.kind === 'crystal') { G.prompt = null; if (i === 0) exitDungeon(G); return 'ok'; }
            if (P.kind === 'alone') { G.prompt = null; if (i === 0) toGuild(G); else leaveTown(G); return 'ok'; }
            if (P.kind === 'sage') { G.prompt = null; sanctum(G, P.d); return 'ok'; }
            if (P.kind === 'sanctum') {
                G.prompt = null;
                const opt = P.opts[i];
                if (opt === 'Return to town') exitDungeon(G);
                else if (opt === 'Descend into the Echo Depths') { G.runs[P.d] = (G.runs[P.d] || 0) + 1; enterFloor(G, P.d, 1, true); }
                return 'ok';
            }
            G.prompt = null;
            return 'ok';
        }

        // battle
        case 'round':
            if (!G.battle || G.battle.phase !== 'cmd') return 'busy';
            runRound(G, c.cmds || []);
            return 'ok';
        case 'battleEnd': return battleEnd(G);

        // the party (anywhere but in a fight)
        case 'equip': { if (G.battle) return 'busy'; const h = heroBy(G, c.hid); return h ? equip(G, h, c.slot, c.uid ?? null) : 'bad'; }
        case 'autoequip': {
            if (G.battle) return 'busy';
            if (c.all) return { changed: autoEquip(G, activeParty(G).concat(G.heroes.filter((x) => !G.party.includes(x.id)))) };
            const h = heroBy(G, c.hid); return h ? { changed: autoEquip(G, [h]) } : 'bad';
        }
        case 'learn': { if (G.battle) return 'busy'; const h = heroBy(G, c.hid); return h && learn(h, c.c, c.node) ? 'ok' : 'bad'; }
        case 'inscribe': { if (G.battle) return 'busy'; const h = heroBy(G, c.hid); return h ? inscribe(G, h, c.ab, c.glyph) : 'bad'; }
        case 'erase': { if (G.battle) return 'busy'; const h = heroBy(G, c.hid); return h ? erase(h, c.ab, c.i | 0) : 'bad'; }
        case 'use': { if (G.battle || G.prompt) return 'busy'; const r = L.useField(G, c.id, c.hid); if (r === 'warp') exitDungeon(G); return r === 'warp' ? 'ok' : r; }
        case 'setParty': if (G.battle || G.dun) return 'busy'; return L.setParty(G, c.ids || []);
        case 'swap': {     // move one hero up or down the marching order
            if (G.battle) return 'busy';
            const i = G.party.indexOf(c.hid), j = i + (c.dir | 0);
            if (i < 0 || j < 0 || j >= G.party.length) return 'bad';
            [G.party[i], G.party[j]] = [G.party[j], G.party[i]];
            return 'ok';
        }

        // town life
        case 'rest': if (!inTown(G)) return 'busy'; return L.rest(G, G.loc.town);
        case 'buy': if (!inTown(G)) return 'busy'; return L.buy(G, c.id, c.n || 1, c.shop || null, G.loc.town);
        case 'sell': if (!inTown(G)) return 'busy'; return L.sell(G, c.id, c.n || 1);
        case 'sellGear': if (!inTown(G)) return 'busy'; return L.sellGear(G, c.uid);
        case 'sellJunk': if (!inTown(G)) return 'busy'; return L.sellJunk(G);
        case 'forge': if (!inTown(G)) return 'busy'; return L.forge(G, c.uid);
        case 'socket': if (!inTown(G)) return 'busy'; return L.socket(G, c.uid, c.slot | 0, c.gem);
        case 'unsocket': if (!inTown(G)) return 'busy'; return L.unsocket(G, c.uid, c.slot | 0);
        case 'masterwork': { if (!inTown(G)) return 'busy'; const r = L.masterwork(G, c.type, c.tier | 0, c.trophy); return typeof r === 'string' ? r : 'ok'; }
        case 'shard': if (!inTown(G)) return 'busy'; return L.shardBuy(G, c.id);
        case 'craft': if (!inTown(G)) return 'busy'; return L.craft(G, c.id);
        case 'polish': if (!inTown(G)) return 'busy'; return L.polish(G, c.gem);
        case 'cook': { if (!inTown(G)) return 'busy'; const r = L.cook(G, c.ings || []); return r; }
        case 'recruit': {
            if (!inTown(G) || G.loc.town !== 'hearthmere') return 'busy';
            const h = L.recruit(G, c.name, c.cls, c.look);
            if (typeof h === 'string') return h;
            kitOut(G, h);
            return 'ok';
        }
        case 'dismiss': if (!inTown(G)) return 'busy'; return L.dismiss(G, c.hid);
        case 'setClass': {
            if (!inTown(G) || G.loc.town !== 'hearthmere') return 'busy';
            const h = heroBy(G, c.hid);
            return h ? setClass(G, h, c.main, c.sub || null) : 'bad';
        }
        case 'plant': if (!inTown(G) || G.loc.town !== 'hearthmere') return 'busy'; return L.plant(G, c.plot | 0, c.seed);
        case 'water': if (!inTown(G) || G.loc.town !== 'hearthmere') return 'busy'; return L.water(G) ? 'ok' : 'none';
        case 'harvest': if (!inTown(G) || G.loc.town !== 'hearthmere') return 'busy'; return L.harvest(G, c.plot | 0);
        case 'cast': {
            if (!inTown(G) || G.fishing) return 'busy';
            if (!fishSpots(G).includes(c.spot)) return 'bad';
            return L.cast(G, c.spot, c.bait || null);
        }
        case 'reel': return L.reel(G, +c.q || 0);
        case 'trade': if (!inTown(G)) return 'busy'; return L.trade(G, TOWNS[G.loc.town].market, c.good, c.n | 0);
        case 'takeQuest': if (!inTown(G)) return 'busy'; return L.takeQuest(G, c.id);
        case 'turnIn': if (!inTown(G)) return 'busy'; return L.turnIn(G, c.id);
        default: return 'bad';
    }
}
export function fishSpots(G) {
    if (G.loc.at !== 'town') return [];
    const t = G.loc.town;
    const out = [TOWNS[t].fish];
    if (t === 'emberfall' && hasFlag(G, 'ending')) out.push('void');
    return out.filter((s) => FISH_SPOTS[s]);
}

/** Kept for the scaffold's fixed-step loop: SAGEBOUND is turn-based, so time does nothing. */
export function step() {}

export { L as life, revealAround as _revealAround, ITEMS as _ITEMS, EQUIP as _EQUIP, activeParty, heroStats, MAX_PARTY };
