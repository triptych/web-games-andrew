// Counting things: the profile's statistics, story quests, contracts and achievements all listen to note().

import { CHAINS, CONTRACTS } from './data/quests.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { ENEMIES } from './data/enemies.js';

export const MAX_CONTRACTS = 3;
const ev = (G, type, o = {}) => G.events.push({ type, ...o });

/** The story quests open right now: the next one of each person's chain. */
export function storyQuests(P) {
    const out = [];
    for (const who in CHAINS) {
        const i = P.chain[who] || 0, q = CHAINS[who][i];
        if (q) out.push({ who, i, q, p: P.chainP[who] || 0, on: !!P.chainOn[who] });
    }
    return out;
}

const hits = (q, key, tag) => q.key === key && (!q.tag || q.tag === tag);
const add = (q, p, v) => (q.mode === 'max' ? Math.max(p, v) : p + v);

/** Something happened v times. `tag` says to what. mode 'max' records a best value. */
export function note(G, key, v = 1, tag = null, mode = 'sum') {
    const P = G.P, s = P.stat;
    s[key] = mode === 'max' ? Math.max(s[key] || 0, v) : (s[key] || 0) + v;
    if (tag) { const k = `${key}:${tag}`; s[k] = mode === 'max' ? Math.max(s[k] || 0, v) : (s[k] || 0) + v; }
    if (G.R?.stat && mode === 'sum') G.R.stat[key] = (G.R.stat[key] || 0) + v;
    for (const who in CHAINS) {
        const q = CHAINS[who][P.chain[who] || 0];
        if (!q || !P.chainOn[who] || !hits(q, key, tag)) continue;
        const was = P.chainP[who] || 0;
        P.chainP[who] = Math.min(q.n, add(q, was, v));
        if (was < q.n && P.chainP[who] >= q.n) ev(G, 'questready', { name: q.name, who });
    }
    for (const c of P.contracts) {
        if (c.p >= c.n || !hits(c, key, tag)) continue;
        c.p = Math.min(c.n, add(c, c.p, v));
        if (c.p >= c.n) ev(G, 'questready', { name: c.name, who: 'varga' });
    }
    checkAch(G);
}

export function checkAch(G) {
    const P = G.P;
    for (const a of ACHIEVEMENTS) if (!P.ach[a.id] && (P.stat[a.key] || 0) >= a.n) {
        P.ach[a.id] = 1; P.cores += a.cores; P.stat.cores = (P.stat.cores || 0) + a.cores;
        ev(G, 'ach', { id: a.id, name: a.name, desc: a.desc, cores: a.cores });
    }
}

/** The crew's own jobs are always on: nobody should have to sign for a favour to have it counted. */
export function autoAccept(P) { for (const who in CHAINS) if (CHAINS[who][P.chain[who] || 0]) P.chainOn[who] = 1; }

/** Fill the board with offers nobody has taken yet. */
export function fillOffers(G) {
    const P = G.P, deck = G.R?.deck || 1, rng = G.rng;
    P.offers = P.offers || [];
    for (let guard = 0; P.offers.length < 3 && guard < 40; guard++) {
        const t = rng.pick(CONTRACTS.filter((c) => c.min <= deck));
        let tag = null, n = t.n, name = t.name;
        if (t.tags) { tag = rng.pick(t.tags.filter((k) => ENEMIES[k].deck <= deck + 1)); n = t.n[tag]; name = name.replace('{t}', ENEMIES[tag].name); }
        if ([...P.offers, ...P.contracts].some((c) => c.id === t.id && c.tag === tag)) continue;
        const k = 1 + Math.min(1.2, (deck - 1) * 0.1);
        if (n >= 5) n = Math.round(n * k);
        P.offers.push({ id: t.id, tag, key: t.key, name, text: t.text.replace('{n}', n.toLocaleString('en-US')), n, p: 0, cores: t.cores + Math.floor(deck / 4), scrip: Math.round(t.scrip * k) });
    }
}

export function questAct(G, cmd) {
    const P = G.P;
    if (cmd.t === 'take') {
        const o = P.offers[cmd.i];
        if (!o) return { ok: false };
        if (P.contracts.length >= MAX_CONTRACTS) return { ok: false, why: 'Three contracts at a time' };
        P.offers.splice(cmd.i, 1); P.contracts.push(o); return { ok: true };
    }
    if (cmd.t === 'drop') { if (!P.contracts[cmd.i]) return { ok: false }; P.contracts.splice(cmd.i, 1); return { ok: true }; }
    if (cmd.t === 'accept') { P.chainOn[cmd.who] = 1; return { ok: true }; }
    if (cmd.t === 'claim') {
        const pay = (q, who) => {
            P.cores += q.cores; P.stat.cores = (P.stat.cores || 0) + q.cores; G.R.scrip += q.scrip;
            ev(G, 'questdone', { name: q.name, cores: q.cores, scrip: q.scrip, who, text: q.done || null });
            note(G, 'quest');
        };
        if (cmd.who) {
            const q = CHAINS[cmd.who][P.chain[cmd.who] || 0];
            if (!q || (P.chainP[cmd.who] || 0) < q.n) return { ok: false };
            P.chain[cmd.who] = (P.chain[cmd.who] || 0) + 1; P.chainP[cmd.who] = 0; autoAccept(P);
            pay(q, cmd.who); return { ok: true, done: q.done };
        }
        const c = P.contracts[cmd.i];
        if (!c || c.p < c.n) return { ok: false };
        P.contracts.splice(cmd.i, 1); pay(c, 'varga'); fillOffers(G); return { ok: true };
    }
    return { ok: false };
}
