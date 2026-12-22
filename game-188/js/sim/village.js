// The village: goblins, buildings, production, and what happens while you are away. Pure.

import { BUILDINGS, JOBS, NAMES, TRAITS, DECOS, DECO_CHEER, RES, BOSSES, TRADES } from './data.js';

export const OFFER_SECS = 120;            // new faces at the gate this often
export const AWAY_HOURS = 6;              // work done while away, before Softer Beds

export const has = (G, cost) => Object.entries(cost).every(([k, n]) => G.res[k] >= n);
export function pay(G, cost) { for (const [k, n] of Object.entries(cost)) G.res[k] -= n; }
export const idea = (G, id) => G.ideas[id] || 0;
export const isFriend = (G, id) => G.friends.includes(id);

/** Shelf space for each resource. Shinies are kept in a sock and never run out of room. */
export function cap(G, k) {
    if (k === 'shiny') return Infinity;
    const base = k === 'pie' || k === 'trinket' ? 60 : 160;
    return Math.round(base * Math.pow(1.5, G.b.hearth - 1) * (1 + 0.25 * idea(G, 'shelves')));
}
export function gain(G, k, n) {
    const before = G.res[k];
    G.res[k] = Math.max(before, Math.min(cap(G, k), before + n));
    G.stats.made[k] = (G.stats.made[k] || 0) + G.res[k] - before;
    return G.res[k] - before;
}

export function buildCost(G, id) {
    const B = BUILDINGS[id], n = G.b[id] - (B.start || 0) + (B.start ? 1 : 0);
    return Object.fromEntries(Object.entries(B.cost).map(([k, v]) => [k, Math.round(v * Math.pow(B.grow, n))]));
}
/** Why a building can't grow right now, or null. */
export function buildBlock(G, id) {
    const B = BUILDINGS[id];
    if (G.cleared < B.open) return `Opens after raid ${B.open}`;
    if (G.b[id] >= B.max) return 'As grand as it gets';
    if (id !== 'hearth' && G.b[id] >= G.b.hearth + 2) return `Needs Great Hearth ${G.b[id] - 1}`;
    return has(G, buildCost(G, id)) ? null : 'cost';
}

export const popCap = (G) => 2 + 2 * G.b.burrow;
export const slots = (G, id) => (G.b[id] ? 1 + Math.floor(G.b[id] / 2) : 0);
export const workersAt = (G, id) => G.gob.filter((g) => JOBS[g.kind].at === id);
export const cheer = (G) => 1 + DECO_CHEER * G.decos.length + (isFriend(G, 'unicorn') ? 0.15 : 0);

/** How much faster than a plain level-1 goblin this one works. */
export function workRate(G, g, away = false) {
    const j = JOBS[g.kind];
    let r = (1 + 0.08 * (g.lvl - 1)) * (1 + 0.2 * (G.b[j.at] - 1)) * cheer(G) * (1 + 0.06 * idea(G, 'mittens'));
    r *= 1 + 0.03 * G.gob.filter((o) => o.trait === 'singer').length;
    const tellers = Math.min(slots(G, 'circle'), workersAt(G, 'circle').length);
    r *= 1 + tellers * (0.05 + 0.01 * G.b.circle);
    if (g.trait === 'busy') r *= 1.2;
    if (away && g.trait === 'snoozy') r *= 2;
    return r;
}
export const xpNeed = (lvl) => Math.round(12 * Math.pow(lvl, 1.5));
export const outputOf = (G, g) => {
    const out = { ...JOBS[g.kind].out };
    if (g.kind === 'baker' && isFriend(G, 'dragon')) out.pie = 2;
    return out;
};

/** Move the whole village on by dt seconds. Goblins beyond a building's room wait their turn. */
export function work(G, dt, away = false) {
    const used = {};
    for (const g of G.gob) {
        const j = JOBS[g.kind];
        used[j.at] = (used[j.at] || 0) + 1;
        if (used[j.at] > slots(G, j.at)) { g.state = 'room'; continue; }
        const out = outputOf(G, g), outK = Object.keys(out);
        if (outK.length && outK.every((k) => G.res[k] >= cap(G, k))) { g.state = 'full'; continue; }
        if (!g.busy) {                      // take the ingredients at the start of the job
            if (j.in && !(g.trait === 'tidy' && G.rng() < 0.25)) {
                if (!has(G, j.in)) { g.state = 'wait'; continue; }
                pay(G, j.in);
            }
            g.busy = true;
        }
        g.state = 'work';
        g.prog += (dt * workRate(G, g, away)) / j.secs;
        while (g.prog >= 1) {
            g.prog -= 1;
            g.busy = false;
            const twice = g.trait === 'lucky' && G.rng() < 1 / 6 ? 2 : 1;
            for (const k of outK) {
                const n = gain(G, k, out[k] * twice);
                if (!away && n > 0) G.events.push({ type: 'made', gob: g.id, res: k, n });
            }
            learn(G, g, (g.trait === 'curious' ? 2 : 1) * (G.b.circle ? 1.25 : 1), away);
            if (g.prog >= 1) {              // a very fast goblin starts the next one in the same tick
                if (j.in) { if (!has(G, j.in)) { g.prog = 0; break; } pay(G, j.in); }
                g.busy = true;
            }
        }
    }
}

function learn(G, g, n, away) {
    g.xp += n;
    while (g.xp >= xpNeed(g.lvl) && g.lvl < 30) {
        g.xp -= xpNeed(g.lvl);
        g.lvl++;
        if (!away) G.events.push({ type: 'goblinup', gob: g.id, lvl: g.lvl });
    }
}

// ------------------------------------------------------------------ recruiting
export function recruitCost(G) {
    const n = G.gob.filter((g) => !g.legend).length - 2;
    const c = { shiny: Math.round(25 * Math.pow(1.3, Math.max(0, n))) };
    // never pies before there is a baker: with an empty pantry nobody could ever be hired to fill it
    if (G.gob.some((g) => g.kind === 'baker')) c.pie = Math.round(2 + n * 0.8);
    return c;
}
export function rollOffers(G) {
    const open = Object.keys(JOBS).filter((k) => G.b[JOBS[k].at] > 0);
    // whoever is needed most is a little likelier to turn up
    const bag = [];
    for (const k of open) {
        const room = slots(G, JOBS[k].at) - workersAt(G, JOBS[k].at).length;
        for (let i = 0; i < (room > 0 ? 4 : 1); i++) bag.push(k);
    }
    // a building with nobody in it always finds somebody at the gate
    const empty = open.filter((k) => !workersAt(G, JOBS[k].at).length);
    const used = new Set(G.gob.map((g) => g.name));
    G.offers = [0, 1, 2].map((i) => {
        const free = NAMES.filter((n) => !used.has(n));
        const name = free.length ? G.rng.pick(free) : `${G.rng.pick(NAMES)} the ${G.rng.pick(['Younger', 'Other', 'Third'])}`;
        used.add(name);
        return { name, kind: empty[i] || G.rng.pick(bag), trait: G.rng() < 0.3 ? 'plain' : G.rng.pick(Object.keys(TRAITS)), lvl: 1 + Math.floor(G.rng() * (1 + G.cleared / 6)) };
    });
    G.offerT = OFFER_SECS;
}
export function addGoblin(G, o) {
    const g = { id: G.nextId++, name: o.name, kind: o.kind, trait: o.trait, lvl: o.lvl || 1, xp: 0, prog: 0, busy: false, state: 'work' };
    if (o.legend) g.legend = true;
    G.gob.push(g);
    return g;
}

/** Work done while the game was closed. Half speed; Softer Beds adds hours. Returns what was made. */
export function workAway(G, secs) {
    const max = (AWAY_HOURS + idea(G, 'beds')) * 3600;
    const s = Math.min(max, Math.max(0, secs));
    const before = { ...G.res };
    const DT = 5;
    for (let t = 0; t < s; t += DT) work(G, DT * 0.5, true);
    const got = {};
    for (const k of Object.keys(RES)) if (Math.floor(G.res[k]) > Math.floor(before[k])) got[k] = Math.floor(G.res[k]) - Math.floor(before[k]);
    return { secs: s, got };
}

/** One trade at the cart: a bigger cart carries more, for the same price a piece. */
export function trade(G, k) {
    const T = TRADES[k], load = Math.pow(1.35, G.b.market - 1);
    return { n: Math.round(T.n * load), cost: Math.round(T.cost * load * (1 + 0.2 * G.haggle[k])) };
}
export const decoLeft = (G) => Object.keys(DECOS).filter((d) => !G.decos.includes(d));
export const nextBoss = (G) => BOSSES[Math.floor(G.cleared / 8) % 4];
