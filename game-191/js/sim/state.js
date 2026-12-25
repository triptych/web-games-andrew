// The shape of a game: the profile (P, kept for ever), the run (R, lost with the mech), the mech (m) and the deck (L).
// Pure data plus the numbers derived from it.

import { makeRng, childSeed } from '../../../lib/core/rng.js';
import { MECH } from '../config.js';
import { WEAPONS, WEAPON_IDS, TRACKS, WARHEADS, RTRACKS, ROCKET_CD, BORE } from './data/weapons.js';
import { ITEMS, SHOP_ITEMS } from './data/items.js';
import { ENEMIES } from './data/enemies.js';
import { makeTopside, makeDeck } from './gen.js';
import { fillOffers, autoAccept } from './quests.js';
import { PERKS } from './data/perks.js';
import { CHASSIS, known } from './data/unlocks.js';

export const emit = (G, type, o = {}) => { G.events.push({ type, ...o }); };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export function newProfile() {
    return {
        cores: 0, up: {}, stat: {}, ach: {}, codex: {}, logs: [], bosses: 0, best: 0, runs: 0, wins: 0,
        chain: {}, chainP: {}, chainOn: {}, contracts: [], offers: [], intro: 0, tips: {}, assist: 1, history: [],
        bp: {}, chassis: { loader: 1 }, ride: 'loader', alert: 0, alertMax: 0, alertWon: {}, alertBest: {}, insured: 0,
    };
}
/** sig: 0 none, 1 or 2 for the refit it carries. bore: how many times it was overbored. */
export const makeGun = (id, dmg = 0, rate = 0, eff = 0, sig = 0, bore = 0) => ({ id, dmg, rate, eff, sig, bore });
/** Is this run at Alert level n or higher? */
export const alerted = (G, n) => (G.R.alert || 0) >= n;
export const inflate = (G) => (1 + 0.045 * (G.R.deck - 1)) * (alerted(G, 3) ? 1.33 : 1);

export function newRun(G, startDeck = 1) {
    const P = G.P, u = (k) => P.up[k] || 0;
    G.runN = (G.runN || 0) + 1;
    const seed = childSeed(G.seed, G.runN, P.runs);
    const sector = Math.floor((startDeck - 1) / 3), ride = P.chassis[P.ride] ? P.ride : 'loader', C = CHASSIS[ride];
    G.R = {
        seed, deck: startDeck, from: startDeck, ride, alert: Math.min(P.alert, P.alertMax), scrip: 140 + 60 * u('purse') + sector * 420 + (P.insured || 0), hold: [], guns: [makeGun(C.gun)], gi: 0, gunsUsed: {},
        wh: 'he', whOwned: ['he'], rt: { payload: 0, blast: 0, rack: 0, loader: 0 }, perks: {}, streak: 0, rerolls: u('reroll'), paid: 0, phoenix: u('phoenix'), up: { ...P.up },      // what is built into THIS Dolly: cores spent later go into the next one
        hullUp: 0, offers: null, owed: 0, stock: null, wanted: null, cleared: 0, stat: {}, deckStat: {}, over: null, t: 0, freeBench: u('foundry'),
    };
    if (u('drone')) G.R.perks.drone = 1;
    for (const k in C.start || {}) G.R.perks[k] = (G.R.perks[k] || 0) + C.start[k];
    for (let i = 0; i < sector * 3; i++) { const k = G.rng.pick(['dmg', 'rate', 'eff']), g = G.R.guns[0]; if (g[k] < 4) g[k]++; }
    G.R.owed = sector * 2;                         // Field Mods still to pick, for a later start
    G.m = {
        x: 0, y: 0, vx: 0, vy: 0, face: -Math.PI / 2, aim: -Math.PI / 2, hull: 1, shield: 0, shieldT: 0, bat: 1, ammo: 1, rk: 1,
        dashT: 0, dashX: 0, dashY: 0, dashCd: 0, inv: 0, fireT: 0, rkT: 0, shots: 0, still: 0, hitT: 9, slow: 0,
        pow: {}, buff: {}, hold: null, near: null, plush: 0, droneT: 0, hot: 0, tap: 0, spin: 0, idle: 0, quickT: 0, foc: 0, focN: 0, carry: 0, walk: 0, moving: false,
    };
    recalc(G);
    const m = G.m, S = G.S;
    m.hull = S.hull; m.shield = S.shield; m.bat = S.bat; m.ammo = S.ammo; m.rk = S.rk;
}

/** Everything a stat depends on, in one place. Called whenever a perk, an upgrade or a bench level changes. */
export function recalc(G) {
    const R = G.R, u = (k) => R.up[k] || 0, p = (k) => R.perks[k] || 0, C = CHASSIS[R.ride] || CHASSIS.loader;
    G.S = {
        hull: Math.round((MECH.hull + (C.hull || 0) + 12 * u('hull') + 18 * p('plates') + R.hullUp) * (p('canopy') ? 0.75 : 1)),
        shield: MECH.shield + (C.shield || 0) + 8 * u('shield'),
        shieldDelay: MECH.shieldDelay - p('capac'),
        batFloor: MECH.batFloor + (C.floor || 0),
        bat: MECH.battery + (C.bat || 0) + 15 * u('battery') + 25 * p('capac'),
        batRegen: MECH.batRegen * (1 + 0.15 * u('battery')),
        ammo: MECH.ammo + (C.ammo || 0) + 50 * u('drums'),
        rk: MECH.rockets + u('ordnance') + RTRACKS.rack.per * R.rt.rack + 2 * p('rocketeer'),
        hold: MECH.hold + 2 * u('hold'),
        speed: MECH.speed * (1 + (C.speed || 0) + 0.04 * u('servos') + 0.09 * p('runner')),
        dashCd: MECH.dashCd * (1 + (C.dashCd || 0)) * (1 - 0.15 * p('runner')), dashCost: MECH.dashCost * (C.dashCost || 1),
        dashDmg: MECH.dashDmg * (1 + (C.dash || 0) + 0.6 * p('crusher')),
        dmg: 1 + 0.06 * u('gunnery'),
        rkDmg: (1 + 0.08 * u('ordnance')) * (1 + RTRACKS.payload.per * R.rt.payload) * (1 + 0.25 * p('demo')),
        blast: 1 + RTRACKS.blast.per * R.rt.blast,
        rkCd: ROCKET_CD * (1 - RTRACKS.loader.per * R.rt.loader),
        boom: 1 + 0.25 * p('demo'),
        pickup: MECH.pickup + 2.6 * p('salvage'),
        scrip: 1 + 0.1 * p('salvage'),
        crit: 0.1 * p('crit'), all: p('canopy') ? 1.4 : 1,
    };
    const m = G.m, S = G.S;
    if (m) { m.hull = Math.min(m.hull, S.hull); m.shield = Math.min(m.shield, S.shield); m.ammo = Math.min(m.ammo, S.ammo); m.rk = Math.min(m.rk, S.rk); }
}

/** One gun's working numbers at its bench levels. */
export function gunStats(G, g) {
    const w = WEAPONS[g.id], s = g.sig || 0, on = (id, n) => g.id === id && s === n, choke = on('scattergun', 2), blue = on('flamer', 2);
    return {
        ...w, dmg: w.dmg * (1 + TRACKS.dmg.per * g.dmg) * (1 + BORE.per * (g.bore || 0)) * (G ? G.S.dmg : 1) * (blue ? 1.33 : on('saw', 1) ? 0.6 : 1), rate: w.rate * (1 + TRACKS.rate.per * g.rate),
        cost: w.cost * (1 - TRACKS.eff.per * g.eff), range: w.range * (1 + 0.06 * g.eff) * (choke || blue ? 1.33 : 1), sig: s,
        spread: w.spread * (choke || blue ? 0.5 : 1), pierce: w.pierce + (choke ? 1 : 0), noarm: w.noarm || blue ? 1 : 0, bounce: (w.bounce || 0) + (on('saw', 2) ? 2 : 0), pellets: on('saw', 1) ? 2 : w.pellets,
    };
}
export const curGun = (G) => G.R.guns[G.R.gi];
export const warhead = (G) => WARHEADS[G.R.wh];
export const streakMult = (G) => 1 + 0.15 * Math.min(4, G.R.streak);

/** Fresh goods for the store, each time you come up. */
export function restock(G) {
    const rng = G.rng, R = G.R, d = R.deck, k = inflate(G);
    const pool = SHOP_ITEMS.filter((id) => ITEMS[id].min <= d), items = [];
    for (let g = 0; items.length < 6 && g < 60; g++) { const id = rng.pick(pool); if (items.filter((q) => q.id === id).length < 1) items.push({ id, price: Math.round(ITEMS[id].buy * k), n: 1 + (rng() < 0.4 ? 1 : 0) }); }
    const guns = [];
    const shelf = WEAPON_IDS.filter((id) => known(G.P, id) && id !== 'autocannon');
    for (let g = 0; guns.length < 3 && g < 60; g++) {
        const id = rng.pick(shelf);
        if (guns.some((q) => q.g.id === id)) continue;
        const gun = makeGun(id), lv = Math.min(8, Math.floor((d - 1) * 0.7));
        for (let i = 0; i < lv; i++) { const t = rng.pick(['dmg', 'rate', 'eff']); if (gun[t] < 4) gun[t]++; }
        guns.push({ g: gun, price: Math.round((WEAPONS[id].price * 0.75 + lv * 60) * (alerted(G, 3) ? 1.33 : 1)) });
    }
    // one Field Mod off the back of the shelf, from deck 4 on: dear, and dearer every time
    const own = R.boughtMods || 0, w = perkWeights(G), mod = d >= 4 && w.length ? rng.pick(w.sort((a, b) => b.w - a.w).slice(0, 8)).id : null;
    R.stock = { items, guns, mod: mod ? { id: mod, price: Math.round((300 + 220 * own) * k) } : null };
    R.wanted = rng.pick(['gland', 'claw', 'wiring', 'watch', 'egg', 'ration', 'plush', 'whisky']);
}

export function clearDeckState(G) { G.here = -1;
    Object.assign(G, { foes: [], shots: [], bolts: [], rockets: [], zones: [], drops: [], pals: [], waves: [], doorV: 1, seen: [], mapped: false, pack: null, bossId: 0, ambush: null, live: false, deckT: 0, nid: 1, fuses: [], bossFoe: 0, bossCall: 0, bossShut: 0 });
}

export function gotoTopside(G) {
    G.L = makeTopside(); clearDeckState(G); indexDeck(G);
    G.seen[0] = 1; G.phase = 'topside'; G.deckNo = 0;
    const m = G.m; Object.assign(m, { x: G.L.spawn.x, y: G.L.spawn.y, vx: 0, vy: 0, dashT: 0, pow: {}, buff: {}, hold: null, near: null, slow: 0, shield: G.S.shield, face: -Math.PI / 2, aim: -Math.PI / 2 });
    restock(G); fillOffers(G); autoAccept(G.P);
}
/** What this Dolly is about: how much of each tag she carries. */
export function perkTags(G) {
    const R = G.R, t = {}, add = (k, n = 1) => { t[k] = (t[k] || 0) + n; };
    for (const k in R.perks) for (const q of PERKS[k]?.tags || []) add(q, R.perks[k]);
    for (const g of R.guns) for (const q of WEAPONS[g.id].tags) add(q);
    if (R.guns.length > 1) add('two'); if (R.wh === 'cryo') add('ice', 2); if (R.wh !== 'he') add('rocket');
    return t;
}
/** Every mod that could be offered now, weighted toward what is already aboard. */
export function perkWeights(G) {
    const R = G.R, t = perkTags(G);
    return Object.keys(PERKS).filter((k) => (R.perks[k] || 0) < PERKS[k].max && known(G.P, k) && (!PERKS[k].needs || PERKS[k].needs.some((q) => t[q]))).map((id) => {
        let m = 0; for (const q of PERKS[id].tags) m += Math.min(2, t[q] || 0);
        return { id, w: 1 + 0.55 * Math.min(4, m) + (R.perks[id] ? 0.6 : 0) + (PERKS[id].icon > 15 ? 0.5 : 0) };
    });
}

/** Tables that can be rebuilt from the deck: never saved. */
export function indexDeck(G) {
    const L = G.L, n = L.W * L.H;
    L.doorAt = new Int16Array(n).fill(-1);
    for (const d of L.doors) for (let k = 0; k < 3; k++) L.doorAt[d.v ? (d.y + k) * L.W + d.x : d.y * L.W + d.x + k] = d.id;
    G._cells = new Map();
    for (const o of L.objs) if (!o.dead) addCell(G, o);
    G._fieldKey = ''; G._nav = null;
}
const cellKey = (x, y) => ((x >> 2) << 8) | (y >> 2);
export function addCell(G, o) { const k = cellKey(o.x, o.y); if (!G._cells.has(k)) G._cells.set(k, []); G._cells.get(k).push(o); }
/** Live objects within about r of a point (r up to 4). */
export function objsNear(G, x, y, r, fn) {
    const x0 = Math.max(0, (x - r) | 0) >> 2, x1 = ((x + r) | 0) >> 2, y0 = Math.max(0, (y - r) | 0) >> 2, y1 = ((y + r) | 0) >> 2;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const c = G._cells.get((cx << 8) | cy); if (!c) continue;
        for (const o of c) if (!o.dead && fn(o) === false) return;
    }
}

export function newGame(seed = 1, P = null) {
    const G = { v: 1, seed, rng: makeRng(seed, { hashSeed: true }), t: 0, P: P || newProfile(), events: [], runN: 0, phase: 'topside' };
    newRun(G); gotoTopside(G);
    return G;
}

// ------------------------------------------------------------------ saving
const SKIP = new Set(['rng', 'events', 'L', '_cells', '_fieldKey', '_nav', '_small', '_big', '_tmp']);
export function serialize(G) {
    const out = { rngState: G.rng.state() };
    for (const k in G) if (!SKIP.has(k)) out[k] = G[k];
    const L = G.L;
    out.Ls = { deck: L.deck, objs: L.objs, doors: L.doors, objective: L.objective };
    return JSON.parse(JSON.stringify(out));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, Ls, ...rest } = JSON.parse(JSON.stringify(d));
    const G = { ...rest, rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    G.P = { ...newProfile(), ...G.P };
    G.L = Ls.deck === 0 ? makeTopside() : makeDeck(G.R.seed, Ls.deck, G.R.alert || 0);
    Object.assign(G.L, { objs: Ls.objs, doors: Ls.doors, objective: Ls.objective });
    indexDeck(G); recalc(G);
    return G;
}
export { ENEMIES };
