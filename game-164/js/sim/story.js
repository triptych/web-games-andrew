// StoryCrafter — the story engine. Pure: resolves a tale with the stickers in its slots into scenes, an ending, the
// flags it set and the Elements it crafted. The UI, the bot, the hint button and the tests all call resolve().
//
// A tale is a list of beats; each beat is a list of variants, and the first variant whose `if` holds is told.
// Conditions are tiny boolean expressions:
//     A.royal        the sticker in slot A has the tag `royal` (see TAGS in data/elements.js)
//     A=prince       the sticker in slot A is the prince
//     #refused       an earlier beat set the flag `refused`
//     end=royal      the ending set so far (or, in a quest, the final ending)
//     made=cake      this telling crafted the wedding cake
//   joined with & (and), | (or), ! (not) and parentheses.

import { BY_ID, hasTag } from './data/elements.js';

// ------------------------------------------------------------------ conditions
const cache = new Map();

function tokenize(src) {
    const out = [];
    const re = /\s*(?:(end|made)=([a-z0-9]+)|([A-Z])([.=])([a-z0-9]+)|#([a-z0-9]+)|([&|!()]))/y;
    let m;
    re.lastIndex = 0;
    while (re.lastIndex < src.length) {
        const at = re.lastIndex;
        if (/^\s*$/.test(src.slice(at))) break;
        m = re.exec(src);
        if (!m) throw new Error(`bad condition at ${at}: "${src}"`);
        if (m[1]) out.push({ t: 'atom', k: m[1], v: m[2] });
        else if (m[3]) out.push({ t: 'atom', k: m[4] === '.' ? 'tag' : 'id', s: m[3], v: m[5] });
        else if (m[6]) out.push({ t: 'atom', k: 'flag', v: m[6] });
        else out.push({ t: m[7] });
    }
    return out;
}

function parse(src) {
    const toks = tokenize(src);
    let i = 0;
    const peek = () => toks[i]?.t;
    const or = () => { let n = and(); while (peek() === '|') { i++; n = { op: '|', a: n, b: and() }; } return n; };
    const and = () => { let n = not(); while (peek() === '&') { i++; n = { op: '&', a: n, b: not() }; } return n; };
    const not = () => {
        if (peek() === '!') { i++; return { op: '!', a: not() }; }
        if (peek() === '(') { i++; const n = or(); if (peek() !== ')') throw new Error(`missing ) in "${src}"`); i++; return n; }
        const t = toks[i++];
        if (!t || t.t !== 'atom') throw new Error(`expected a test in "${src}"`);
        return t;
    };
    const n = or();
    if (i !== toks.length) throw new Error(`junk after test in "${src}"`);
    return n;
}

export function compile(src) {
    let n = cache.get(src);
    if (!n) { n = parse(src); cache.set(src, n); }
    return n;
}

/** ctx = { els: { A: element }, flags: Set, end, made: Set } */
function ev(n, ctx) {
    switch (n.op) {
        case '|': return ev(n.a, ctx) || ev(n.b, ctx);
        case '&': return ev(n.a, ctx) && ev(n.b, ctx);
        case '!': return !ev(n.a, ctx);
        default: break;
    }
    switch (n.k) {
        case 'tag': return hasTag(ctx.els[n.s], n.v);
        case 'id': return ctx.els[n.s]?.id === n.v;
        case 'flag': return ctx.flags.has(n.v);
        case 'end': return ctx.end === n.v;
        case 'made': return ctx.made.has(n.v);
        default: return false;
    }
}

export const test = (src, ctx) => (src ? ev(compile(src), ctx) : true);

/** Every atom in a condition, for the solver and the content checks. */
export function atoms(src, out = []) {
    const walk = (n) => { if (n.op) { walk(n.a); if (n.b) walk(n.b); } else out.push(n); };
    if (src) walk(compile(src));
    return out;
}

// ------------------------------------------------------------------ words
const ARTICLE = { fire: '', frost: '', luck: '', invisibility: '', kiss: '', speech: 'the', growth: 'a', storm: 'a', flight: 'the', goldtouch: 'the' };

/** "the prince", "Jack", "a sleeping spell" */
export function phrase(e) {
    if (!e) return 'someone';
    if (e.tags.includes('named')) return e.name;
    const art = e.id in ARTICLE ? ARTICLE[e.id] : e.tags[0] === 'magic' ? 'a' : 'the';
    const name = e.name.charAt(0).toLowerCase() + e.name.slice(1);
    return (art ? art + ' ' : '') + name;
}
export const plainName = (e) => (e.tags.includes('named') ? e.name : e.name.charAt(0).toLowerCase() + e.name.slice(1));

function fill(text, els, made) {
    let s = text.replace(/\{([A-Z])(?:\.(says|name))?\}|\{made\}/g, (m, k, f) => {
        if (m === '{made}') return phrase(BY_ID[made]);
        const e = els[k];
        if (f === 'says') return e?.says || '...';
        if (f === 'name') return e ? plainName(e) : 'thing';
        return phrase(e);
    });
    // capital at the start of the text and of every sentence (also after an opening quote)
    s = s.replace(/(^|[.!?]\s+["'‘“]?)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    return s.replace(/^(["'‘“])([a-z])/, (m, a, b) => a + b.toUpperCase());
}

// ------------------------------------------------------------------ makes
/** A variant's `make`: an id, several ids separated by spaces, or { of: 'B', map: { id | .tag | '*': result } }. */
export function makeOf(make, els) {
    if (!make) return [];
    if (typeof make === 'string') return make.split(' ').filter(Boolean);
    const e = els[make.of];
    if (!e) return [];
    const m = make.map;
    if (e.id in m) return m[e.id] ? [m[e.id]] : [];
    for (const k of Object.keys(m)) if (k[0] === '.' && hasTag(e, k.slice(1))) return m[k] ? [m[k]] : [];
    return m['*'] ? [m['*']] : [];
}

// ------------------------------------------------------------------ telling
/**
 * Tell a tale. slots = { A: 'prince', B: 'horse' }. Returns
 * { scenes: [{ say, act: ['love','A','B'], made: [ids], morph: 'B' | null }], flags: [..], end, made: [ids] }.
 * Every slot must be filled (the caller checks); the same sticker can't sit in two slots.
 */
export function resolve(tale, slots) {
    const els = {};
    for (const s of tale.slots) els[s.k] = BY_ID[slots[s.k]];
    const ctx = { els, flags: new Set(), end: null, made: new Set() };
    const scenes = [];
    const made = [];
    const trace = [];
    for (const beat of tale.beats) {
        const i = beat.findIndex((x) => test(x.if, ctx));
        trace.push(i);
        if (i < 0) continue;
        const v = beat[i];
        const m = makeOf(v.make, els);
        for (const id of m) { ctx.made.add(id); if (!made.includes(id)) made.push(id); }
        if (v.set) for (const f of v.set.split(' ')) ctx.flags.add(f);
        if (v.end) ctx.end = v.end;
        if (v.say) {
            scenes.push({
                say: fill(v.say, els, m[0]),
                act: v.act ? v.act.split(' ') : ['tell'],
                made: m,
                morph: v.morph || null,
            });
        }
        // a morph changes who stands in that slot for the rest of the telling (the frog is a prince again)
        if (v.morph && m[0]) els[v.morph] = BY_ID[m[0]];
    }
    return { scenes, flags: [...ctx.flags], end: ctx.end, made, trace };
}

/** Does the told outcome satisfy a quest? Quests read the stickers as placed (before any morph). */
export function meets(tale, slots, out, need) {
    const els = {};
    for (const s of tale.slots) els[s.k] = BY_ID[slots[s.k]];
    return test(need, { els, flags: new Set(out.flags), end: out.end, made: new Set(out.made) });
}

/** Can element e go in slot s? s.kinds is a space-separated list of kinds ('being' = person or beast). */
export function fits(s, e) {
    if (!e) return false;
    return s.kinds.split(' ').some((k) => hasTag(e, k));
}
