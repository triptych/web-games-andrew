// StoryCrafter — the solver. Pure. One brain for the bot, the Hint button and the proofs in dev/simtest.mjs.
//
// A tale's outcome depends only on how each sticker answers the tests that mention its slot (A.royal, A=prince, the
// keys of a make map). So the solver groups the stickers that fit a slot by that answer vector and tries one sticker
// per group, through the real resolve(). Thousands of combinations instead of millions, and nothing is assumed.

import { BY_ID, hasTag } from './data/elements.js';
import { TALE_BY_ID, VILLAGES, QUEST_BY_ID } from './data/tales.js';
import { resolve, meets, fits, atoms } from './story.js';
import { foundList, villageOpen, act } from './game.js';

const memo = new Map();

/** For each slot of a tale: the tag tests and id tests anything in the tale makes of it. */
export function slotTests(T) {
    if (memo.has(T.id)) return memo.get(T.id);
    const out = Object.fromEntries(T.slots.map((s) => [s.k, { tags: new Set(), ids: new Set() }]));
    const add = (a) => {
        if (!a.s || !out[a.s]) return;
        if (a.k === 'tag') out[a.s].tags.add(a.v); else if (a.k === 'id') out[a.s].ids.add(a.v);
    };
    for (const beat of T.beats) for (const v of beat) {
        atoms(v.if).forEach(add);
        if (v.make && typeof v.make === 'object' && out[v.make.of]) {
            for (const k of Object.keys(v.make.map)) {
                if (k === '*') continue;
                if (k[0] === '.') out[v.make.of].tags.add(k.slice(1)); else out[v.make.of].ids.add(k);
            }
        }
    }
    for (const q of T.quests) atoms(q.need).forEach(add);
    memo.set(T.id, out);
    return out;
}

function signature(e, t) {
    let s = '';
    for (const tag of t.tags) s += hasTag(e, tag) ? '1' : '0';
    s += '|';
    for (const id of t.ids) if (e.id === id) s += id;
    return s;
}

/** Groups of interchangeable stickers per slot, from a list of ids. */
export function groups(T, ids) {
    const tests = slotTests(T);
    const res = {};
    for (const s of T.slots) {
        const m = new Map();
        for (const id of ids) {
            const e = BY_ID[id];
            if (!fits(s, e)) continue;
            const g = signature(e, tests[s.k]);
            if (!m.has(g)) m.set(g, []);
            m.get(g).push(id);
        }
        res[s.k] = [...m.values()];
    }
    return res;
}

/**
 * Every distinct way to fill a tale from `ids`, one combination per group choice. Calls visit(slots, out) for each;
 * stop early by returning true. Returns how many were tried.
 */
export function explore(T, ids, visit, cap = 400000) {
    const gs = groups(T, ids);
    const keys = T.slots.map((s) => s.k);
    if (keys.some((k) => !gs[k].length)) return 0;
    const slots = {};
    const used = new Set();
    let n = 0, stop = false;
    const rec = (i) => {
        if (stop || n >= cap) return;
        if (i === keys.length) {
            n++;
            if (visit({ ...slots }, resolve(T, slots))) stop = true;
            return;
        }
        const k = keys[i];
        for (const grp of gs[k]) {
            const id = grp.find((x) => !used.has(x));
            if (!id) continue;
            slots[k] = id; used.add(id);
            rec(i + 1);
            used.delete(id); delete slots[k];
            if (stop) return;
        }
    };
    rec(0);
    return n;
}

/** Slots that satisfy a quest with the stickers in hand, or null. Prefers stickers already on the page. */
export function solve(G, questId) {
    const q = QUEST_BY_ID[questId];
    const T = TALE_BY_ID[q.tale];
    const ids = foundList(G);
    let best = null;
    explore(T, ids, (slots, out) => {
        if (meets(T, slots, out, q.need)) { best = slots; return true; }
        return false;
    });
    return best;
}

/** The next quest the bot (or the Hint button) should go for in an open tale: main quests first. */
export function openQuests(G, tale) {
    const T = TALE_BY_ID[tale];
    return T.quests.filter((q) => !G.done[q.id]).sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
}

/**
 * The bot's next move, as a list of commands (place each slot, then play), or a travel, or null when stuck.
 * opts.bonus: also chase secret endings when no main quest can be done.
 */
export function plan(G, { bonus = true } = {}) {
    for (const v of VILLAGES) if (villageOpen(G, v.id) && !G.visited[v.id]) return [{ t: 'travel', to: v.id }];
    const tries = (wantMain) => {
        for (const tale of G.pages) {
            for (const q of openQuests(G, tale)) {
                if (q.main !== wantMain) continue;
                const slots = solve(G, q.id);
                if (slots) return [...Object.entries(slots).map(([slot, el]) => ({ t: 'place', tale, slot, el })), { t: 'play', tale, quest: q.id }];
            }
        }
        return null;
    };
    return tries(true) || (bonus ? tries(false) : null);
}

/** Play until won or stuck. Returns a log of { quest, tale } in order. */
export function playThrough(G, opts = {}) {
    const log = [];
    for (let guard = 0; guard < 3000 && !G.won; guard++) {
        const p = plan(G, opts);
        if (!p) break;
        for (const c of p) act(G, c);
        G.events.length = 0;
        const last = p[p.length - 1];
        if (last.t === 'play') log.push({ tale: last.tale, quest: last.quest, done: !!G.done[last.quest] });
        else log.push({ travel: last.to });
    }
    return log;
}

/** A hint for an open tale: one slot of a working answer, worded gently. */
export function hint(G, tale) {
    const q = openQuests(G, tale)[0];
    if (!q) return { text: 'Every quest on this page is done. Try odd combinations for new endings!' };
    const slots = solve(G, q.id);
    const T = TALE_BY_ID[tale];
    if (!slots) return { quest: q.id, text: `"${q.goal}" You don't have the right stickers for that yet. Another tale may craft one.` };
    const placed = G.placed[tale] || {};
    const s = T.slots.find((x) => placed[x.k] !== slots[x.k]) || T.slots[0];
    return { quest: q.id, slot: s.k, el: slots[s.k], text: `"${q.goal}" Try ${BY_ID[slots[s.k]].name} as ${s.label}.` };
}
