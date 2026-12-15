// Lowlight Courier — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
//
// Two kinds of input:
//   act(G, cmd)        between legs, at a haven or a town: buy, upgrade, take jobs, talk, travel
//   step(G, inp, dt)   on the road: inp = { x, y, a } (steer, gas/brake, gun mode), dt fixed
// Everything the view, the audio and the UI need to react to is pushed onto G.events.

import { PRICE, START, UPGRADES, RESCUE, CHARITY, START_HOUR } from '../config.js';
import { makeRng, mix } from '../rng.js';
import { makeWorld, distances, edgeBetween } from './world.js';
import { startLeg, stepDrive, trackOf } from './drive.js';
import { maxFuel, maxHull, maxAmmo, capacity, upgradeCost, lvl } from './car.js';
import { CHAPTERS, TALKS, BOND, CARGO, SIDE_CARGO, LINES } from './data/story.js';

export const SAVE_V = 1;

export function newGame(seed = 1) {
    const world = makeWorld(seed);
    const G = {
        v: SAVE_V, seed,
        rng: makeRng(mix(seed, 9)),
        mode: 'node', at: 0, lastHaven: 0,
        chapter: -1, job: null, bond: 0, talksDone: [], warm: 0, talk: -1, choirOpen: false, choirTries: 0,
        scrap: START.scrap, fuel: 0, hull: 0, ammo: 0,
        up: {}, cargo: [], offers: [], townFuel: 0, gunMode: 'auto',
        hour: START_HOUR, legs: 0, won: false, over: false,
        stats: { kills: 0, shots: 0, metres: 0, delivered: 0, rescues: 0, scrap: 0 },
        drive: null,
        events: [],
    };
    Object.defineProperty(G, 'world', { value: world, writable: true, enumerable: false, configurable: true });
    G.fuel = maxFuel(G) * START.fuelFrac;
    G.hull = maxHull(G);
    G.ammo = Math.round(maxAmmo(G) * START.ammoFrac);
    beginChapter(G, 0);
    atNode(G, 0, { first: true });
    return G;
}

export const node = (G, id = G.at) => G.world.nodes[id];
export const chapterDef = (G) => CHAPTERS[G.chapter];
export const chapterPlace = (G) => G.world.chapters[G.chapter];
export const isHaven = (G, id = G.at) => node(G, id).kind === 'haven';
const isOpen = (G) => (e) => !e.locked || G.choirOpen;

/** Roads out of here: [{ edge, to, len, biome, danger }]. */
export function roadsFrom(G, id = G.at) {
    return G.world.adj[id].map((e) => G.world.edges[e]).filter(isOpen(G)).map((E) => ({
        edge: E.id, to: E.a === id ? E.b : E.a, len: E.len, biome: E.biome, danger: E.danger,
    }));
}

export function pathTo(G, to, from = G.at) {
    const { D, prev } = distances(G.world, from, isOpen(G));
    if (!Number.isFinite(D[to])) return null;
    const p = [to];
    while (p[0] !== from) p.unshift(prev[p[0]]);
    return { path: p, len: D[to] };
}

/** Where the main job wants you next: the pickup, the drop, or the Choir. */
export function goal(G) {
    if (G.over || !G.job) return -1;
    const pl = chapterPlace(G);
    return G.job.stage === 'pickup' ? pl.from : pl.to;
}

function say(G, ids, extra = {}) {
    G.events.push({ type: 'story', lines: ids.filter((id) => LINES[id]), ...extra });
}

function beginChapter(G, i) {
    G.chapter = i;
    const ch = CHAPTERS[i];
    G.job = { stage: ch.cargo ? 'pickup' : 'go' };
    if (i === CHAPTERS.length - 1) G.choirOpen = true;
    G.events.push({ type: 'chapter', n: ch.id, title: ch.title });
    say(G, ch.brief, { chapter: ch.id });
}

function tryPickup(G) {
    const ch = chapterDef(G);
    if (!G.job || G.job.stage !== 'pickup' || chapterPlace(G).from !== G.at) return;
    G.cargo.push({ kind: ch.cargo, label: ch.label, to: chapterPlace(G).to, reward: ch.reward, cond: 100, main: true });
    G.job.stage = 'carry';
    G.events.push({ type: 'load', kind: ch.cargo, main: true });
    if (ch.pickup) say(G, ch.pickup);
}

function makeOffers(G) {
    const rng = G.rng;
    const { D } = distances(G.world, G.at, isOpen(G));
    const towns = G.world.nodes.filter((n) => n.kind === 'town' && n.id !== G.at && Number.isFinite(D[n.id]));
    towns.sort((a, b) => D[a.id] - D[b.id]);
    const pool = towns.slice(0, 7);
    const offers = [];
    for (let i = 0; i < 3 && pool.length; i++) {
        const t = pool.splice(Math.floor(rng() * pool.length), 1)[0];
        const kind = rng.pick(SIDE_CARGO);
        const reward = Math.round((28 + D[t.id] / 45) * (CARGO[kind].fragile ? 1.3 : 1) * (1 + Math.max(0, G.chapter) * 0.08));
        offers.push({ kind, to: t.id, reward, len: Math.round(D[t.id]) });
    }
    return offers;
}

/** Arrive at (or start at, or be towed to) a node. */
function atNode(G, id, how = {}) {
    G.at = id;
    G.mode = 'node';
    G.drive = null;
    const n = node(G, id);
    if (!how.first) G.events.push({ type: 'arrive', at: id, kind: n.kind, towed: !!how.towed });
    if (n.kind === 'haven') {
        G.lastHaven = id;
        G.offers = makeOffers(G);
        if (!how.first && !how.towed) G.events.push({ type: 'bark', id: G.rng() < 0.5 ? 'arrive_haven' : 'arrive_haven2' });
        // nobody is left stranded at a haven for want of scrap
        // nobody is left stranded at a haven for want of scrap: they patch you up to half and send you out again
        if (G.scrap < CHARITY.scrap) {
            const f = Math.max(G.fuel, maxFuel(G) * CHARITY.fuel), h = Math.max(G.hull, maxHull(G) * CHARITY.hull), a = Math.max(G.ammo, Math.round(maxAmmo(G) * CHARITY.ammo));
            if (f > G.fuel || h > G.hull || a > G.ammo) {
                G.fuel = f; G.hull = h; G.ammo = a;
                G.events.push({ type: 'charity' });
            }
        }
        const next = TALKS.findIndex((t, i) => !G.talksDone.includes(i) && G.bond >= t.bond);
        G.talk = next;
    } else {
        G.offers = [];
        G.talk = -1;
        G.townFuel = PRICE.townFuelMax;
        if (!how.first && !how.towed && n.kind === 'town') G.events.push({ type: 'bark', id: 'arrive_town' });
    }
    // deliveries
    let delivered = false;
    for (let i = G.cargo.length - 1; i >= 0; i--) {
        const c = G.cargo[i];
        if (c.to !== id) continue;
        G.cargo.splice(i, 1);
        const pay = Math.round(c.reward * (0.5 + 0.5 * c.cond / 100));
        G.scrap += pay;
        G.stats.scrap += pay;
        G.stats.delivered++;
        G.bond += BOND.deliver + (c.main ? BOND.main : 0);
        G.fuel = Math.min(maxFuel(G), G.fuel + 15);
        G.events.push({ type: 'deliver', kind: c.kind, pay, main: !!c.main, cond: Math.round(c.cond), at: id });
        delivered = true;
        if (c.main) {
            const ch = chapterDef(G);
            G.job.stage = 'done';
            say(G, ch.done);
            if (G.chapter + 1 < CHAPTERS.length) beginChapter(G, G.chapter + 1);
        }
    }
    if (delivered && !G.events.some((e) => e.type === 'story')) G.events.push({ type: 'bark', id: ['deliver', 'deliver2', 'deliver3'][G.stats.delivered % 3] });
    tryPickup(G);
    if (n.kind === 'haven') {
        const next = TALKS.findIndex((t, i) => !G.talksDone.includes(i) && G.bond >= t.bond);
        G.talk = next;
    }
}

const price = (G, what) => what === 'fuel' ? (isHaven(G) ? PRICE.fuel : PRICE.townFuel) : what === 'ammo' ? PRICE.ammo : isHaven(G) ? PRICE.repair : PRICE.townRepair;
export { price };

/** The most of `what` the player can buy here right now, and what it costs. */
export function buyable(G, what) {
    if (G.mode !== 'node') return { n: 0, cost: 0 };
    const haven = isHaven(G);
    let room = what === 'fuel' ? maxFuel(G) - G.fuel : what === 'ammo' ? maxAmmo(G) - G.ammo : maxHull(G) - G.hull;
    // a town has no armoury, but someone there can hammer the panels back to half, for a price
    if (!haven && what === 'ammo') room = 0;
    if (!haven && what === 'repair') room = Math.max(0, Math.floor(maxHull(G) * PRICE.townRepairTo - G.hull));
    if (!haven && what === 'fuel') room = Math.min(room, G.townFuel);
    if (node(G).kind === 'choir') room = 0;
    const p = price(G, what);
    const n = Math.max(0, Math.floor(Math.min(room, G.scrap / p)));
    return { n, cost: Math.ceil(n * p) };
}

/** Commands between legs. Returns true if it did something. */
export function act(G, cmd) {
    if (G.over) return false;
    if (cmd.t === 'gun') { if (['auto', 'guard', 'off'].includes(cmd.mode)) { G.gunMode = cmd.mode; if (G.drive) G.drive.gun = cmd.mode; return true; } return false; }
    if (G.mode !== 'node') return false;
    switch (cmd.t) {
        case 'buy': {
            const b = buyable(G, cmd.what);
            let n = cmd.n == null ? b.n : Math.min(b.n, cmd.n);
            if (n <= 0) return false;
            const cost = Math.ceil(n * price(G, cmd.what));
            G.scrap -= cost;
            if (cmd.what === 'fuel') { G.fuel += n; if (!isHaven(G)) G.townFuel -= n; }
            else if (cmd.what === 'ammo') G.ammo += n;
            else G.hull += n;
            G.events.push({ type: 'buy', what: cmd.what, n, cost });
            return true;
        }
        case 'upgrade': {
            if (!isHaven(G) || !UPGRADES[cmd.key]) return false;
            const cost = upgradeCost(G, cmd.key);
            if (cost == null || cost > G.scrap) return false;
            G.scrap -= cost;
            const before = { fuel: maxFuel(G), hull: maxHull(G), ammo: maxAmmo(G) };
            G.up[cmd.key] = lvl(G, cmd.key) + 1;
            // new capacity arrives empty, except armour, which comes bolted on
            if (cmd.key === 'armor') G.hull += maxHull(G) - before.hull;
            G.events.push({ type: 'upgrade', key: cmd.key, level: G.up[cmd.key], cost });
            return true;
        }
        case 'accept': {
            const o = G.offers[cmd.i];
            if (!o || G.cargo.filter((c) => !c.main).length >= capacity(G)) return false;
            G.offers.splice(cmd.i, 1);
            G.cargo.push({ kind: o.kind, label: CARGO[o.kind].name, to: o.to, reward: o.reward, cond: 100, main: false });
            G.events.push({ type: 'load', kind: o.kind, main: false });
            return true;
        }
        case 'drop': {
            const c = G.cargo[cmd.i];
            if (!c || c.main) return false;
            G.cargo.splice(cmd.i, 1);
            G.events.push({ type: 'drop', kind: c.kind });
            return true;
        }
        case 'talk': {
            if (G.talk < 0 || !isHaven(G)) return false;
            const T = TALKS[G.talk];
            G.talksDone.push(G.talk);
            G.bond += cmd.warm ? BOND.warm : BOND.cool;
            if (cmd.warm) G.warm++;
            G.events.push({ type: 'talk', id: T.id, warm: !!cmd.warm });
            say(G, [T.id + '_q', T.id + (cmd.warm ? '_warm' : '_cool')], { talk: T.id });
            G.talk = TALKS.findIndex((t, i) => !G.talksDone.includes(i) && G.bond >= t.bond);
            return true;
        }
        case 'travel': {
            const E = edgeBetween(G.world, G.at, cmd.to);
            if (!E || (E.locked && !G.choirOpen) || G.fuel <= 0.5) return false;
            const D = startLeg(G, E, G.at, cmd.to);
            D.gun = G.gunMode;
            G.mode = 'drive';
            G.events.push({ type: 'depart', to: cmd.to });
            if (D.final) {
                D.story = [
                    { at: 15, id: 'leg_choir' }, { at: 420, id: 'c6_final_a' },
                    { at: Math.round(D.len * 0.5), id: 'c6_final_c' }, { at: D.wall - 280, id: 'c6_final_b' },
                ];
            } else if (G.rng() < 0.55) G.events.push({ type: 'bark', id: 'leg_' + D.biome });
            return true;
        }
    }
    return false;
}

/** One fixed step. Only the road moves in real time. */
export function step(G, inp, dt) {
    if (G.over || G.mode !== 'drive') return;
    const r = stepDrive(G, inp, dt);
    const D = G.drive;
    if (D && D.final && !D.flags.cantor) {
        const h = D.ents.find((e) => e.type === 'heart');
        if (h && h.hp < 55) { D.flags.cantor = true; G.events.push({ type: 'radio', id: 'c6_cantor_c' }); }
    }
    if (r === 'arrive') { G.legs++; atNode(G, D.to); }
    else if (r === 'fuel' || r === 'hull') strand(G, r);
    else if (r === 'heart') win(G);
}

function strand(G, cause) {
    G.stats.rescues++;
    if (G.drive?.final) { G.choirTries = (G.choirTries || 0) + 1; G.events.push({ type: 'jam', tries: G.choirTries }); }
    const loss = Math.floor(G.scrap * RESCUE.scrapLoss);
    G.scrap -= loss;
    G.hull = Math.max(G.hull, Math.round(maxHull(G) * RESCUE.hull / 100));
    G.fuel = Math.max(G.fuel, maxFuel(G) * RESCUE.fuel);
    for (const c of G.cargo) if (CARGO[c.kind].fragile) c.cond = Math.max(0, c.cond - RESCUE.cargoHit);
    G.events.push({ type: 'stranded', cause, loss });
    G.events.push({ type: 'radio', id: cause === 'fuel' ? 'stranded_fuel' : 'stranded_hull' });
    G.legs++;
    atNode(G, G.lastHaven, { towed: true });
}

/** You and Ivy grew close: you answered her warmly on most of the long nights. */
export const closeEnding = (G) => G.warm >= BOND.warmClose;

function win(G) {
    G.won = true;
    G.over = true;
    G.mode = 'over';
    const lines = ['end_a', 'end_b'];
    if (closeEnding(G)) lines.push('end_close');
    say(G, lines, { ending: true });
    G.events.push({ type: 'over', won: true });
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    Object.defineProperty(G, 'world', { value: makeWorld(G.seed), writable: true, enumerable: false, configurable: true });
    if (G.drive) trackOf(G);
    return G;
}

export { maxFuel, maxHull, maxAmmo, capacity, upgradeCost, lvl, trackOf };
