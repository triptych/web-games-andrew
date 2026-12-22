// The rules of BUTTERBOG. Pure: no DOM, no renderer, no Math.random, no clock.
// act(G, command) is everything a player can do; step(G, dt) is time passing. The view reads G and drains G.events.

import { PER_SEASON, CAMPAIGN } from '../config.js';
import { makeRng } from '../rng.js';
import { BUILDINGS, TOWERS, IDEAS, ideaCost, DECOS, LEGENDS, ABILITIES, BOSSES, UPGRADES, MODES, TRADES } from './data.js';
import { MAPS } from './maps.js';
import { has, pay, gain, buildCost, buildBlock, popCap, recruitCost, rollOffers, addGoblin, work, idea, workAway, trade, cap } from './village.js';
import { startRaid, stepRaid, upgradeCost, useAbility, payOf, seasonOf } from './raid.js';
import { GOALS } from './goals.js';

export const REROLL = 15;

export function newGame(seed = 1) {
    const G = {
        v: 1, seed, rng: makeRng(seed), t: 0,
        res: { shiny: 90, shroom: 20, wood: 30, fish: 0, ore: 0, pie: 0, trinket: 0 },
        b: Object.fromEntries(Object.entries(BUILDINGS).map(([k, B]) => [k, B.start || 0])),
        gob: [], nextId: 1, offers: [], offerT: 0,
        towers: [], ideas: {}, decos: [], friends: [], goal: 0,
        cleared: 0,                 // raids seen off; also the number of the next raid
        best: 0, auto: false, autoT: 0, ended: false,
        cd: { pie: 0, lull: 0, drum: 0 },
        stats: { home: 0, raids: 0, lost: 0, made: {}, used: { pie: 0, lull: 0, drum: 0 } },
        haggle: { wood: 0, ore: 0, trinket: 0 },
        tick: 0, R: null, events: [],
    };
    addGoblin(G, { name: 'Pipkin', kind: 'forager', trait: 'busy' });
    addGoblin(G, { name: 'Burdock', kind: 'woodcutter', trait: 'plain' });
    rollOffers(G);
    return G;
}

export const season = (G) => seasonOf(G.cleared);
export const sellValue = (G, t) => Math.round(t.spent * (G.R ? 0.7 : 1));
export const padTaken = (G, pad) => G.towers.some((t) => t.pad === pad);

/** Do one thing. Returns true if it happened, or a short reason why it didn't. */
export function act(G, c) {
    const t = c.id !== undefined ? G.towers.find((o) => o.id === c.id) : null;
    switch (c.t) {
        case 'place': {
            const T = TOWERS[c.kind];
            if (!T || G.cleared < T.open) return 'Not yet';
            if (!(c.pad >= 0 && c.pad < MAPS[season(G)].pads.length) || padTaken(G, c.pad)) return 'Somebody is there already';
            if (G.res.shiny < T.cost) return 'Not enough shinies';
            G.res.shiny -= T.cost;
            const o = { id: G.nextId++, kind: c.kind, pad: c.pad, lvl: 1, mastery: null, mode: 'first', cd: 0, nap: 0, spent: T.cost };
            G.towers.push(o);
            G.events.push({ type: 'place', kind: c.kind, tower: o.id });
            return true;
        }
        case 'train': {
            if (!t) return 'Nobody there';
            const cost = upgradeCost(t);
            if (!cost) return 'Knows everything already';
            const u = UPGRADES[t.lvl - 1] || { shop: t.lvl + 2 };
            if (G.b.workshop < u.shop) return `Needs Tinker Shed ${u.shop}`;
            if (t.lvl === 3 && !TOWERS[t.kind].m.some((m) => m.id === c.mastery)) return 'Choose a mastery';
            if (!has(G, cost)) return 'cost';
            pay(G, cost);
            t.spent += cost.shiny;
            t.lvl++;
            if (t.lvl === 4) t.mastery = c.mastery;
            G.events.push({ type: 'train', tower: t.id, lvl: t.lvl, mastery: t.mastery });
            return true;
        }
        case 'sell':
            if (!t) return 'Nobody there';
            gain(G, 'shiny', sellValue(G, t));
            G.towers.splice(G.towers.indexOf(t), 1);
            G.events.push({ type: 'sell', kind: t.kind });
            return true;
        case 'move': {
            if (!t || G.R) return 'Not during a raid';
            const other = G.towers.find((o) => o.pad === c.pad);
            if (other) other.pad = t.pad;
            t.pad = c.pad;
            G.events.push({ type: 'place', kind: t.kind, tower: t.id });
            return true;
        }
        case 'mode':
            if (!t || !MODES.includes(c.mode)) return 'No';
            t.mode = c.mode;
            return true;
        case 'build': {
            const why = BUILDINGS[c.b] ? buildBlock(G, c.b) : 'No';
            if (why) return why;
            pay(G, buildCost(G, c.b));
            G.b[c.b]++;
            G.events.push({ type: 'built', b: c.b, lvl: G.b[c.b] });
            if (G.b[c.b] === 1) rollOffers(G);
            return true;
        }
        case 'recruit': {
            const o = G.offers[c.i], cost = recruitCost(G);
            if (!o) return 'Nobody there';
            if (G.gob.length >= popCap(G)) return 'Dig more Burrows first';
            if (!has(G, cost)) return 'cost';
            pay(G, cost);
            const g = addGoblin(G, o);
            G.offers[c.i] = null;
            G.events.push({ type: 'recruit', gob: g.id, kind: g.kind });
            if (!G.offers.some(Boolean)) rollOffers(G);
            return true;
        }
        case 'reroll':
            if (G.res.shiny < REROLL) return 'cost';
            G.res.shiny -= REROLL;
            rollOffers(G);
            G.events.push({ type: 'offers' });
            return true;
        case 'farewell': {
            const g = G.gob.find((o) => o.id === c.gob);
            if (!g || g.legend || G.gob.length <= 1) return 'They would rather stay';
            G.gob.splice(G.gob.indexOf(g), 1);
            G.events.push({ type: 'farewell', name: g.name });
            return true;
        }
        case 'trade': {
            if (!TRADES[c.res] || !G.b.market) return 'Needs a Market Cart';
            const d = trade(G, c.res);
            if (G.res[c.res] >= cap(G, c.res)) return 'No room on the shelves';
            if (G.res.shiny < d.cost) return 'cost';
            G.res.shiny -= d.cost;
            gain(G, c.res, d.n);
            G.haggle[c.res]++;
            G.events.push({ type: 'trade', res: c.res, n: d.n });
            return true;
        }
        case 'idea': {
            const l = idea(G, c.idea), I = IDEAS[c.idea];
            if (!I || l >= I.max) return 'Already thought of';
            if (!has(G, { trinket: ideaCost(l) })) return 'cost';
            G.res.trinket -= ideaCost(l);
            G.ideas[c.idea] = l + 1;
            G.events.push({ type: 'idea', id: c.idea });
            return true;
        }
        case 'deco':
            if (!DECOS[c.deco] || G.decos.includes(c.deco)) return 'Already up';
            if (!has(G, DECOS[c.deco].cost)) return 'cost';
            pay(G, DECOS[c.deco].cost);
            G.decos.push(c.deco);
            G.events.push({ type: 'deco', id: c.deco });
            return true;
        case 'raid':
            if (G.R) return 'One at a time';
            if (c.again && G.cleared % PER_SEASON === 0) return 'Nobody to rematch yet';
            startRaid(G, c.again ? G.cleared - 1 : G.cleared);
            return true;
        case 'ability': {
            const A = ABILITIES[c.a];
            if (!A || !G.R) return 'Only in a raid';
            if (c.a === 'pie' && !G.b.bakery) return 'Needs a Bakery';
            if (c.a === 'drum' && !G.b.dock) return 'Needs a Fishing Dock';
            if (G.cd[c.a] > 0) return 'Not ready';
            if (!has(G, A.cost)) return 'cost';
            pay(G, A.cost);
            G.stats.used[c.a]++;
            useAbility(G, c.a, c.x || 0, c.y || 0);
            return true;
        }
        case 'auto':
            G.auto = !!c.on; G.autoT = 4;
            return true;
        case 'goal': {
            const g = GOALS[G.goal];
            if (!g || !g.done(G)) return 'Not yet';
            for (const [k, n] of Object.entries(g.pay)) gain(G, k, n);
            G.goal++;
            G.events.push({ type: 'goal', id: g.id, pay: g.pay });
            return true;
        }
        default: return 'No such thing';
    }
}

export function step(G, dt) {
    G.t += dt;
    G.tick += dt;
    if (G.tick >= 0.25) {                   // the village moves four times a second
        work(G, G.tick);
        G.tick = 0;
    }
    G.offerT -= dt;
    if (G.offerT <= 0) rollOffers(G);
    for (const k in G.haggle) G.haggle[k] = Math.max(0, G.haggle[k] - dt / 25);
    for (const k in G.cd) G.cd[k] = Math.max(0, G.cd[k] - dt);
    if (G.R) {
        const r = stepRaid(G, dt);
        if (r) endRaid(G, r === 'won');
    } else if (G.auto) {
        G.autoT -= dt;
        if (G.autoT <= 0) act(G, { t: 'raid' });
    }
}

function endRaid(G, won) {
    const R = G.R;
    G.R = null;
    G.stats.raids++;
    G.autoT = 6;
    for (const t of G.towers) { t.nap = 0; t.cd = 0; }
    if (!won) {
        G.stats.lost++;
        G.auto = false;
        const ate = Math.floor(G.res.pie * 0.15);
        G.res.pie -= ate;
        G.events.push({ type: 'raidlost', n: R.n, purse: Math.round(R.purse), ate });
        return;
    }
    const k = R.rematch ? 0.4 : 1;
    const got = { shiny: Math.round(payOf(R.n) * 14 * k * (1 + 0.1 * idea(G, 'pockets'))), wood: Math.round((12 + 4 * R.n) * k) };
    if (G.b.workshop && !R.rematch) got.trinket = 2 + Math.floor(R.n / 3);
    for (const [r, n] of Object.entries(got)) gain(G, r, n);
    const e = { type: 'raidwon', n: R.n, purse: Math.round(R.purse), got, hearts: R.hearts, max: R.max, flawless: R.hearts === R.max, rematch: R.rematch };
    G.events.push(e);
    if (R.rematch) return;
    G.cleared++;
    G.best = Math.max(G.best, G.cleared);
    rollOffers(G);
    const L = LEGENDS.find((l) => l.after === G.cleared);
    if (L) { addGoblin(G, { ...L, legend: true }); G.events.push({ type: 'legend', name: L.name, kind: L.kind, line: L.line }); }
    if (G.cleared % PER_SEASON === 0) {
        // the boss moves in and the road changes. Defenders walk over and take the same stumps (every road has twelve)
        const b = BOSSES[R.season];
        if (!G.friends.includes(b)) { G.friends.push(b); G.events.push({ type: 'friend', kind: b }); }
        G.auto = false;
        G.events.push({ type: 'season', season: seasonOf(G.cleared), n: G.cleared });
    }
    if (G.cleared === CAMPAIGN && !G.ended) { G.ended = true; G.events.push({ type: 'ending' }); }
}

/** Time passed while the game was closed. */
export function away(G, secs) {
    const r = workAway(G, secs);
    G.offerT = 0;
    return r;
}

/** A raid in progress is not saved: it is simply rung again. */
export function serialize(G) {
    const { rng, events, R, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d));
    const G = { ...rest, rng: makeRng(0), events: [], R: null };
    G.rng.setState(rngState);
    return G;
}
