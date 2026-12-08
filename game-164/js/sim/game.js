// StoryCrafter — the simulation. Pure: no DOM, no clock, no Math.random. Turn-based: every player action is a command
// passed to act(G, cmd), which validates it, changes G and pushes events. The UI, the bot and the tests all use act().
//
// Commands
//   { t: 'place',  tale, slot, el }   put a sticker in a slot (moving it if it sits in another slot of that tale)
//   { t: 'remove', tale, slot }       peel a sticker off
//   { t: 'clear',  tale }             peel every sticker off a page
//   { t: 'play',   tale }             tell the tale: crafts, endings, quests, rewards, sparks
//   { t: 'travel', to }               go to a village (gifts and its tales on the first visit)
//   { t: 'openbox' }                  free play only: every sticker of every finished book
//
// Events: placed, removed, nope (with a reason), told (the whole outcome), crafted, quest, page, gift, spark,
// village (a new place opened), book (a new book opened), bookdone, arrive, won (the whole library is finished).
//
// Books: the library holds several books (data/books.js). A book opens when the books it needs are finished; its
// places open as that book's own sparks come back; finishing its last tale finishes it. Finishing the first book
// (the kingdom) is free play (`G.free`); finishing the Multiverse, the last one, is `G.won`.

import { BY_ID, ELEMENTS } from './data/elements.js';
import { TALES, TALE_BY_ID, VILLAGES, VILLAGE_BY_ID, START, QUESTS, MAIN_COUNT } from './data/tales.js';
import { BOOKS, BOOK_BY_ID } from './data/books.js';
import { resolve, meets, fits } from './story.js';

export const SAVE_V = 2;

export function newGame(seed = 1) {
    const G = {
        v: SAVE_V,
        seed,
        at: 'thimble',
        visited: { thimble: true },
        found: {},               // id -> order found (1, 2, 3...)
        fresh: {},               // id -> true until the player looks at it (the "new!" badge)
        pages: [...START.pages],
        placed: {},              // tale -> { slot: id }
        done: {},                // quest id -> true
        endings: {},             // tale -> [ending keys seen]
        sparks: 0,
        plays: 0,
        won: false,
        free: false,
        last: null,              // the last telling, for the stage
        events: [],
    };
    for (const id of START.found) give(G, id, false);
    return G;
}

function give(G, id, announce = true, why = 'gift') {
    if (!BY_ID[id]) throw new Error(`unknown element ${id}`);
    if (G.found[id]) return false;
    G.found[id] = Object.keys(G.found).length + 1;
    G.fresh[id] = true;
    if (announce) G.events.push({ type: why === 'craft' ? 'crafted' : 'gift', el: id });
    return true;
}

function addPage(G, tale) {
    if (G.pages.includes(tale)) return false;
    G.pages.push(tale);
    G.events.push({ type: 'page', tale });
    return true;
}

export const has = (G, id) => !!G.found[id];
export const foundList = (G) => Object.keys(G.found).sort((a, b) => G.found[a] - G.found[b]);
export const bookDone = (G, b) => !!G.done[BOOK_BY_ID[b].win];
export const bookOpen = (G, b) => BOOK_BY_ID[b].needs.every((n) => bookDone(G, n));
/** Sparks restored in one book: its main quests done, not counting the one that finishes it. */
export const bookSparks = (G, b) => QUESTS.reduce((n, q) => n + (q.main && !q.win && q.book === b && G.done[q.id] ? 1 : 0), 0);
export function villageOpen(G, v) {
    const V = VILLAGE_BY_ID[v];
    return bookOpen(G, V.book) && (bookDone(G, V.book) || bookSparks(G, V.book) >= V.need);
}
const openSets = (G) => ({ v: VILLAGES.filter((v) => villageOpen(G, v.id)).map((v) => v.id), b: BOOKS.filter((b) => bookOpen(G, b.id)).map((b) => b.id) });
export const taleOpen = (G, tale) => G.pages.includes(tale);

/** Every slot filled? */
export function ready(G, tale) {
    const T = TALE_BY_ID[tale], p = G.placed[tale] || {};
    return T.slots.every((s) => p[s.k]);
}

const nope = (G, reason) => { G.events.push({ type: 'nope', reason }); return false; };

export function act(G, cmd) {
    switch (cmd.t) {
        case 'place': {
            const T = TALE_BY_ID[cmd.tale];
            if (!T || !taleOpen(G, cmd.tale)) return nope(G, 'That page is not in your book yet.');
            const s = T.slots.find((x) => x.k === cmd.slot);
            if (!s) return nope(G, 'No such slot.');
            const e = BY_ID[cmd.el];
            if (!e || !has(G, cmd.el)) return nope(G, 'You have not found that sticker yet.');
            if (!fits(s, e)) return nope(G, `${e.name} doesn't fit there. This slot wants ${kindWords(s.kinds)}.`);
            const p = G.placed[cmd.tale] || (G.placed[cmd.tale] = {});
            for (const k of Object.keys(p)) if (p[k] === cmd.el && k !== cmd.slot) delete p[k];
            p[cmd.slot] = cmd.el;
            delete G.fresh[cmd.el];
            G.events.push({ type: 'placed', tale: cmd.tale, slot: cmd.slot, el: cmd.el });
            return true;
        }
        case 'remove': {
            const p = G.placed[cmd.tale];
            if (!p || !p[cmd.slot]) return false;
            const el = p[cmd.slot];
            delete p[cmd.slot];
            G.events.push({ type: 'removed', tale: cmd.tale, slot: cmd.slot, el });
            return true;
        }
        case 'clear': {
            if (!G.placed[cmd.tale]) return false;
            G.placed[cmd.tale] = {};
            G.events.push({ type: 'removed', tale: cmd.tale });
            return true;
        }
        case 'play': return play(G, cmd.tale);
        case 'travel': {
            const v = VILLAGE_BY_ID[cmd.to];
            if (!v) return nope(G, 'No such place.');
            if (!bookOpen(G, v.book)) return nope(G, `${v.name} is in a book that is still locked.`);
            if (!villageOpen(G, cmd.to)) return nope(G, `${v.name} is still lost in the grey. Restore ${v.need} sparks of ${BOOK_BY_ID[v.book].short}'s magic to find it.`);
            G.at = cmd.to;
            const first = !G.visited[cmd.to];
            G.visited[cmd.to] = true;
            G.events.push({ type: 'arrive', village: cmd.to, first });
            if (first) {
                for (const id of v.gifts) give(G, id, true, 'gift');
                if (cmd.to !== 'thimble') for (const t of v.tales) addPage(G, t);
            }
            return true;
        }
        case 'openbox': {
            if (!G.free) return nope(G, 'The whole sticker box opens in free play, after the last tale.');
            let n = 0;
            for (const e of ELEMENTS) if ((G.won || bookDone(G, e.book)) && give(G, e.id, false)) n++;
            G.events.push({ type: 'box', count: n });
            return true;
        }
        case 'seen': { for (const id of cmd.ids || []) delete G.fresh[id]; return true; }
        default: return nope(G, 'Unknown command.');
    }
}

function play(G, tale) {
    const T = TALE_BY_ID[tale];
    if (!T || !taleOpen(G, tale)) return nope(G, 'That page is not in your book yet.');
    if (!ready(G, tale)) return nope(G, 'Fill every empty slot on the page first.');
    const slots = { ...G.placed[tale] };
    const out = resolve(T, slots);
    G.plays++;
    const ends = G.endings[tale] || (G.endings[tale] = []);
    const newEnding = !!out.end && !ends.includes(out.end);
    if (newEnding) ends.push(out.end);
    const crafted = out.made.filter((id) => give(G, id, false));
    const quests = [];
    const before = openSets(G);
    for (const q of T.quests) {
        if (G.done[q.id] || !meets(T, slots, out, q.need)) continue;
        G.done[q.id] = true;
        quests.push(q.id);
    }
    G.last = { tale, slots, ...out, crafted, quests, newEnding };
    G.events.push({ type: 'told', tale, end: out.end, newEnding, crafted, quests });
    for (const id of crafted) G.events.push({ type: 'crafted', el: id, tale });
    for (const qid of quests) {
        const q = T.quests.find((x) => x.id === qid);
        G.events.push({ type: 'quest', quest: qid, tale, main: q.main });
        for (const id of q.give) give(G, id, true, 'gift');
        for (const p of q.pages) addPage(G, p);
        if (q.main && !q.win) {
            G.sparks++;
            G.events.push({ type: 'spark', sparks: G.sparks, book: T.book, bookSparks: bookSparks(G, T.book) });
        }
        if (q.win) {
            for (const t of TALES) if (t.book === T.book) addPage(G, t.id);
            G.events.push({ type: 'bookdone', book: T.book });
            if (T.book === 'kingdom') G.free = true;
            if (BOOKS.every((b) => bookDone(G, b.id)) && !G.won) {
                G.won = true;
                for (const t of TALES) addPage(G, t.id);
                G.events.push({ type: 'won' });
            }
        }
    }
    const after = openSets(G);
    for (const b of after.b) if (!before.b.includes(b)) G.events.push({ type: 'book', book: b });
    for (const v of after.v) if (!before.v.includes(v)) G.events.push({ type: 'village', village: v });
    return true;
}

function kindWords(kinds) {
    const w = { being: 'a person or creature', person: 'a person', beast: 'a creature', thing: 'a thing', place: 'a place', magic: 'some magic' };
    const parts = kinds.split(' ').map((k) => w[k]);
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' or ' + parts[parts.length - 1] : parts[0];
}
export { kindWords };

export const progress = (G) => ({ sparks: G.sparks, of: MAIN_COUNT, found: Object.keys(G.found).length, of2: ELEMENTS.length });
/** The book a player is in: the one their current place belongs to. */
export const bookAt = (G) => VILLAGE_BY_ID[G.at]?.book || 'kingdom';

// ------------------------------------------------------------------ save
export function serialize(G) {
    const { events, ...rest } = G;
    return JSON.parse(JSON.stringify(rest));
}

export function deserialize(d) {
    if (d && d.v === 1) d = { ...d, v: 2, won: false };   // v1 had one book: its `won` is free play now, and stays
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const G = { ...JSON.parse(JSON.stringify(d)), events: [] };
    if (!VILLAGE_BY_ID[G.at]) G.at = 'thimble';
    // catch an old save up with content added since: gifts and pages of the places it has been, rewards of its quests
    for (const v of VILLAGES) {
        if (!G.visited[v.id]) continue;
        for (const id of v.gifts) give(G, id, false);
        if (v.id !== 'thimble') for (const t of v.tales) if (!G.pages.includes(t)) G.pages.push(t);
    }
    for (const q of QUESTS) {
        if (!G.done[q.id]) continue;
        for (const id of q.give) give(G, id, false);
        for (const t of q.pages) if (!G.pages.includes(t)) G.pages.push(t);
    }
    G.fresh = G.fresh || {};
    // drop anything a later content change removed, rather than half-loading it
    for (const id of Object.keys(G.found)) if (!BY_ID[id]) delete G.found[id];
    G.pages = G.pages.filter((t) => TALE_BY_ID[t]);
    return G;
}
