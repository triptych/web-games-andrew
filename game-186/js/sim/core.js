// The world registry and the small vocabulary the story files are written in. Pure: no DOM, no clock, no chance.
import { MAX_ENERGY } from '../config.js';

export const W = { rooms: {}, things: {}, nodes: {}, chapters: [] };
export const room = (id, def) => { W.rooms[id] = { id, exits: {}, on: {}, ...def }; };
export const thing = (id, names, short, desc, def = {}) => { W.things[id] = { id, names: names.split('|'), short, desc, on: {}, ...def }; };
export const nodes = (obj) => Object.assign(W.nodes, obj);
export const chapter = (n, def) => { W.chapters[n] = { n, ...def }; };

export const val = (v, G, ...r) => (typeof v === 'function' ? v(G, ...r) : v);
export const emit = (G, type, data = {}) => { G.events.push({ type, ...data }); return true; };

/** Print. A blank line in the text starts a new paragraph. */
export function say(G, text, kind = 'p') {
    for (const p of String(text).split(/\n\s*\n/)) emit(G, 'say', { text: p.replace(/\s+/g, ' ').trim(), kind });
    return true;
}
export const snd = (G, id) => emit(G, 'snd', { id });
export const fx = (G, id) => emit(G, 'fx', { id });
/** Somebody speaks: SPEAKER: "words", with their portrait in the picture. */
export function sp(G, who, text) { G.who = who; return say(G, `${who}: “${text}”`, 'speech'); }
/** A line on the phone's little blue screen. */
export function ph(G, text, who = 'WILLOW') { snd(G, 'buzz'); G.who = 'PHONE'; return say(G, `${who}: ${text}`, 'phone'); }

export const has = (G, id) => G.at[id] === 'inv';
export const here = (G, id) => { const at = G.at[id]; return at === 'inv' || at === G.room || (Array.isArray(at) && at.includes(G.room)); };
export const mv = (G, id, to) => { G.at[id] = to; return true; };
export const give = (G, ...ids) => { for (const id of ids) G.at[id] = 'inv'; return true; };
export const gone = (G, ...ids) => { for (const id of ids) G.at[id] = null; return true; };
export function pts(G, id, n) {
    if (G.scored[id]) return false;
    G.scored[id] = n; G.score += n;
    emit(G, 'score', { n });
    return true;
}
export function energy(G, d) { G.energy = Math.max(0, Math.min(MAX_ENERGY, G.energy + d)); emit(G, 'energy', { d }); return true; }
export const trust = (G, n = 1) => { G.trust += n; return true; };
export const learn = (G, ...ids) => { for (const id of ids) if (!G.intents.includes(id)) G.intents.push(id); return true; };
export const clock = (G, id, n) => { G.timer = { id, n }; return true; };
export const calm = (G) => { G.timer = null; return true; };

export function visible(G) {
    const out = [];
    for (const id in W.things) if (here(G, id) && !(W.things[id].hid && W.things[id].hid(G))) out.push(id);
    return out;
}
export const exitsOf = (G, r = W.rooms[G.room]) => { const x = val(r.exits, G); return Object.fromEntries(Object.entries(x).filter(([, v]) => v)); };

export function describe(G, brief = false) {
    const r = W.rooms[G.room];
    emit(G, 'room');
    say(G, val(r.name, G), 'room');
    if (!(brief && G.seen[G.room])) say(G, val(r.desc, G));
    G.seen[G.room] = 1;
    const list = visible(G).filter((id) => G.at[id] === G.room && W.things[id].list).map((id) => val(W.things[id].short, G));
    if (list.length) say(G, `You can see ${join(list)} here.`);
    const ex = Object.entries(exitsOf(G));
    if (ex.length) say(G, 'Ways to go: ' + ex.map(([d, v]) => `${v[1]}${d.length === 1 ? ` (${d.toUpperCase()})` : ''}`).join(', ') + '.', 'dim');
    return true;
}
export const join = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);

export function go(G, id) {
    G.room = id;
    const r = W.rooms[id];
    describe(G);
    if (r.enter) r.enter(G);
    return true;
}
/** Open a conversation node. */
export function talk(G, id) {
    const n = W.nodes[id];
    if (!n) throw new Error('no node ' + id);
    G.mode = { type: 'talk', id };
    if (n.do) n.do(G);
    if (G.mode?.type !== 'talk' || G.mode.id !== id) return true;
    const lines = [].concat(val(n.say, G) ?? []);
    for (const l of lines) {
        const m = /^([A-Z][A-Z .]+): ([\s\S]*)$/.exec(l);
        if (!m) say(G, l);
        else if (n.phone && (m[1] === 'WILLOW' || m[1] === 'UNKNOWN')) ph(G, m[2], m[1]);
        else sp(G, m[1], m[2]);
    }
    const opts = options(G);
    if (!opts.length) { G.mode = null; if (n.end) n.end(G); return true; }
    emit(G, 'options');
    return true;
}
/** What can be answered now. A node with hub: true drops each question once asked. */
export function options(G) {
    if (G.mode?.type !== 'talk') return [];
    const n = W.nodes[G.mode.id];
    return val(n.opts, G)?.filter((o) => o && !(n.hub && !o[3] && G.said[`${G.mode.id}:${o[0]}`])) ?? [];
}

const strip = (G) => { const { cp, events, ...rest } = G; return JSON.parse(JSON.stringify(rest)); };
export const checkpoint = (G) => { G.cp = JSON.stringify(strip(G)); emit(G, 'checkpoint'); return true; };
export function rewind(G) {
    const cp = G.cp; if (!cp) return false;
    const events = G.events, deaths = G.deaths;
    for (const k of Object.keys(G)) delete G[k];
    Object.assign(G, JSON.parse(cp), { cp, events, deaths });
    return true;
}
export function die(G, title, text) {
    say(G, text);
    say(G, title, 'dead');
    snd(G, 'dead');
    G.timer = null; G.mode = { type: 'dead' }; G.deaths++; G.who = null;
    emit(G, 'dead');
    return true;
}
export function begin(G, n) {
    const c = W.chapters[n];
    G.ch = n; G.mode = null; G.timer = null; G.who = null; G.energy = MAX_ENERGY; G.hinted = -1;
    emit(G, 'chapter', { n, title: c.title });
    say(G, `CHAPTER ${n}: ${c.title.toUpperCase()}`, 'title');
    c.start(G);
    checkpoint(G);
    return true;
}
