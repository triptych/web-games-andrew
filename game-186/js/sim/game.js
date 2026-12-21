// The whole game is act(G, line). It changes G and pushes events; the page prints them. Pure.
import { MAX_ENERGY, MAX_SCORE } from '../config.js';
import { parse, match, intentOf, words, FALLBACK, FREE, INTENTS, DIRNAME } from './lex.js';
import { W, val, say, sp, snd, fx, emit, has, visible, exitsOf, describe, go, talk, options, energy, rewind, begin, join, die } from './core.js';
import './story/act1.js';
import './story/act2.js';
import './story/act3.js';
import './story/act4.js';

export function newGame() {
    const G = { v: 1, ch: 0, room: null, at: {}, f: {}, seen: {}, said: {}, scored: {}, score: 0, turns: 0, deaths: 0, energy: MAX_ENERGY, trust: 0, intents: [], mode: null, timer: null, who: null, over: false, hinted: -1, events: [] };
    for (const id in W.things) G.at[id] = W.things[id].at ?? null;
    begin(G, 1);
    return G;
}
export function serialize(G) { const { events, ...rest } = G; return JSON.parse(JSON.stringify(rest)); }
export function deserialize(d) {
    if (!d || d.v !== 1 || !W.rooms[d.room]) throw new Error('unknown save');
    const at = {}; for (const id in W.things) at[id] = W.things[id].at ?? null;
    return { ...JSON.parse(JSON.stringify(d)), at: { ...at, ...d.at }, events: [] };
}

/** The next sensible step: [hint, command]. The hints, the bot and Willow's advice all read this. */
export function nextStep(G) {
    if (G.over) return null;
    if (G.mode?.type === 'dead') return ['Press Enter to go back.', ''];
    const step = W.chapters[G.ch].steps.find(([when]) => when(G));
    return step ? [val(step[1], G), val(step[2], G)] : null;
}

export function act(G, line) {
    if (G.over) return false;
    line = String(line).trim();
    if (G.mode?.type === 'dead') { rewind(G); say(G, 'Time folds. You are back where it could still go differently.', 'sys'); describe(G); return true; }
    if (!line) return false;
    const parts = /^\s*\d+\s*$/.test(line) ? [line] : line.split(/\s*(?:\.|;|\bthen\b)\s*/).filter(Boolean);
    for (const p of parts.slice(0, 6)) {
        one(G, p);
        if (G.over || G.mode) break;
    }
    return true;
}

function one(G, line) {
    if (G.mode?.type !== 'talk') G.who = null;
    const cmd = parse(line);
    if (G.mode?.type === 'talk') { if (!meta(G, cmd)) choose(G, line); return; }
    if (G.mode?.type === 'intent') { if (!meta(G, cmd)) chooseIntent(G, line, cmd); return; }
    if (meta(G, cmd)) return;
    G.turns++;
    const before = G.timer, ch = G.ch;
    const spent = command(G, cmd, line);
    if (spent !== 'free' && !FREE.has(cmd.verb) && G.mode?.type !== 'intent') tick(G, before, ch);
}
function tick(G, before, ch) {
    if (!G.timer || G.timer !== before || G.ch !== ch || G.mode?.type === 'dead') return;
    G.timer.n--;
    W.chapters[G.ch].timers[G.timer.id](G, G.timer.n);
}

function choose(G, line) {
    const opts = options(G);
    let i = /^\d+$/.test(line.trim()) ? +line - 1 : -1;
    if (i < 0) {
        const p = words(line).filter((w) => w.length > 2);
        let best = 0;
        opts.forEach((o, k) => { const w = words(o[0]); const s = p.filter((x) => w.includes(x)).length; if (s > best) { best = s; i = k; } });
    }
    const o = opts[i];
    if (!o) { say(G, `Answer with a number, 1 to ${opts.length}.`, 'sys'); emit(G, 'options'); return; }
    const n = W.nodes[G.mode.id];
    G.said[`${G.mode.id}:${o[0]}`] = 1;
    if (/^\(/.test(o[0])) say(G, o[0], 'me');
    else say(G, n.phone ? `THOMAS: ${o[0]}` : `THOMAS: “${o[0]}”`, 'me');
    if (n.phone) snd(G, 'send');
    const id = G.mode.id, chapterNow = G.ch;
    G.mode = null; G.who = null;
    if (o[2]) o[2](G);
    if (G.mode || G.over || G.ch !== chapterNow) return;
    if (o[1]) talk(G, o[1]);
    else if (W.nodes[id].end) W.nodes[id].end(G);
}

export function intentList(G) { return G.intents.map((id) => [id, INTENTS[id][0]]); }
function chooseIntent(G, line, cmd) {
    const list = G.intents;
    const id = /^\d+$/.test(line.trim()) ? list[+line - 1] : intentOf(line);
    if (id && list.includes(id)) { const t = G.mode.thing, timer = G.timer, ch = G.ch; G.mode = null; enchant(G, t, id); tick(G, timer, ch); return; }
    if (id) { say(G, 'You reach for that, and there is nothing there to hold. You don’t know how to mean it yet.'); emit(G, 'options'); return; }
    G.mode = null;
    if (cmd.verb && cmd.verb !== 'no') { say(G, 'You let the warmth go.'); one(G, line); } else say(G, 'You let the warmth go.');
}
function enchant(G, id, intent) {
    const t = W.things[id], hit = t.enchant?.[intent];
    const cost = hit?.cost ?? 2;
    if (G.energy < (hit ? cost : 1)) return say(G, G.f.thread ? 'You reach for the warmth and find only cold ash. You need to FOCUS on the golden thread first.' : 'You reach for the warmth and find only cold ash. You need to REST first.');
    if (!hit) {
        energy(G, -1); snd(G, 'fizz');
        return say(G, val(t.fizz, G, intent) || `You push the idea of ${intent} at ${val(t.short, G)}. It sparks once, blue, and gutters out. That is not what this thing is for.`);
    }
    energy(G, -cost); snd(G, 'enchant'); fx(G, 'glow');
    return (hit.do ?? hit)(G);
}

function meta(G, { verb }) {
    switch (verb) {
        case 'help': say(G, `Type what you want to do, in plain words: LOOK, EXAMINE THE DESK, TAKE PHONE, TALK TO GABRIEL, USE KEY ON GATE, GO EAST (or E). ENCHANT a thing and you will be asked for an intention: match it to what the thing is for. TEXT WILLOW for her advice. REST or FOCUS brings your energy back. WAIT lets time pass.

        HINT nudges you; HINT again tells you what to type. When someone is hunting you the clock moves with each thing you do, but looking is always free. UNDO goes back to the last checkpoint. SAVE, RESTORE, SCORE, INVENTORY (I) and QUIT do what they say.`, 'sys'); return true;
        case 'hint': {
            if (G.mode?.type === 'talk') { say(G, 'Say what you would say. Most answers here only change how it feels; the bad ones look bad.', 'sys'); return true; }
            if (G.mode?.type === 'intent') { say(G, val(W.things[G.mode.thing].nature, G) || 'Ask what the thing is for, not what you want from it.', 'sys'); return true; }
            const s = nextStep(G); if (!s) return true;
            const key = `${G.ch}:${s[0]}`;
            say(G, G.hinted === key ? `Type: ${s[1].toUpperCase()}` : `${s[0]} (HINT again for the exact words.)`, 'sys');
            G.hinted = key; return true;
        }
        case 'score': say(G, `${G.score} of ${MAX_SCORE} points in ${G.turns} turns. Resonance ${G.trust}. ${G.deaths ? `Captured or killed ${G.deaths} time${G.deaths > 1 ? 's' : ''}, not counting this one.` : 'They have not caught you yet.'}`, 'sys'); return true;
        case 'inv': {
            const l = Object.keys(W.things).filter((id) => has(G, id)).map((id) => val(W.things[id].short, G));
            say(G, l.length ? `You are carrying ${join(l)}.` : 'You are carrying nothing but your car keys and three years.', 'sys'); return true;
        }
        case 'undo': rewind(G); say(G, 'Time folds. Back to the last checkpoint.', 'sys'); describe(G); return true;
        case 'about': say(G, 'A WITCH ON THE LINE, from the novel by Andrew Wooldridge. Drawn at 720 by 348 in one colour, for a machine that no longer exists.', 'sys'); return true;
        case 'save': case 'restore': case 'restart': case 'quit': emit(G, 'shell', { verb }); return true;
        case 'look': if (G.mode) { emit(G, 'options'); return true; } return false;
        default: return false;
    }
}

export function resolve(G, phrase, prefer) {
    if (!phrase) return null;
    if ((phrase === 'it' || phrase === 'them' || phrase === 'him') && G.it && visible(G).includes(G.it)) return G.it;
    let best = null, bs = 0;
    for (const id of visible(G)) {
        let s = match(phrase, W.things[id].names);
        if (s && prefer === 'take' && has(G, id)) s -= 0.5;
        if (s > bs) { bs = s; best = id; }
    }
    return best;
}

function handle(G, verb, a, b) {
    const r = W.rooms[G.room], c = W.chapters[G.ch];
    for (let v = verb, guard = 0; v && guard < 4; v = FALLBACK[v], guard++) {
        for (const h of [c.on?.[v], r.on[v], a && W.things[a].on[v]]) {
            if (h == null) continue;
            if (typeof h === 'string') { say(G, h); return true; }
            const res = h(G, a, b);
            if (res !== false) return res ?? true;
        }
        if (b && v === 'use' && W.things[b].on.with) { const res = W.things[b].on.with(G, a); if (res !== false) return true; }
        if (v === 'x' && a) { say(G, val(W.things[a].desc, G)); return true; }
        if (v === 'go') return false;
    }
    return false;
}

function command(G, { verb, a, b, dir, raw }, line) {
    if (verb === null) {
        // a bare noun means "examine it"; a bare exit means "go there"
        const id = resolve(G, a); if (id) { G.it = id; return handle(G, 'x', id, null) && 'free'; }
        if (leaveBy(G, a, true)) return;
        const first = words(line)[0] ?? '';
        say(G, `“${first}” means nothing to this machine. HELP lists what does.`, 'sys'); return 'free';
    }
    if (verb === 'look' && !a) { describe(G); return; }
    let A = resolve(G, a, verb), B = resolve(G, b);
    if (['go', 'run', 'drive', 'climb', 'enter', 'leave', 'fly', 'jump', 'row'].includes(verb)) {
        const v = W.rooms[G.room].on[verb] ?? W.chapters[G.ch].on?.[verb];
        if (v && !dir) { const res = typeof v === 'string' ? say(G, v) : v(G, A, B, a); if (res !== false) return res; }
        if (A && handle(G, verb, A, B)) return;
        if (dir && exitsOf(G)[dir]) return void walk(G, exitsOf(G)[dir]);
        if (verb === 'leave' && !a && exitsOf(G).out) return void walk(G, exitsOf(G).out);
        if (a && leaveBy(G, a)) return;
        const ex = Object.values(exitsOf(G));
        if (!a && !dir && ex.length === 1) return void walk(G, ex[0]);
        say(G, dir ? `You can’t go ${DIRNAME[dir]} from here.` : ex.length ? `Go where? You could try ${join(ex.map((e) => e[1]))}.` : 'There is nowhere to go from here. Not yet.', 'sys');
        return 'free';
    }
    if (verb === 'enchant') {
        if (G.ch < 4) { say(G, G.f.lesson ? 'Willow has only taught you to breathe. Anything more, tonight, would light you up like a beacon.' : 'You teach American history. You would not know where to begin.'); return 'free'; }
        if (!A) { say(G, a ? 'There is nothing like that to enchant.' : 'Enchant what?', 'sys'); return 'free'; }
        G.it = A;
        if (!W.things[A].enchant) { say(G, W.things[A].person ? 'People are not for enchanting. You made that rule early and you intend to keep it.' : `${cap(val(W.things[A].short, G))} has no quarrel with being what it is. You feel nothing to take hold of.`); return 'free'; }
        const intent = b && intentOf(b);
        if (intent && G.intents.includes(intent)) return enchant(G, A, intent);
        G.mode = { type: 'intent', thing: A };
        say(G, `You close your hand on ${val(W.things[A].short, G)} and the warmth starts in your chest. ${val(W.things[A].nature, G) ?? ''} What do you need it to be?`);
        emit(G, 'options'); return 'free';
    }
    if (verb === 'focus') {
        const h = W.rooms[G.room].on.focus ?? W.chapters[G.ch].on?.focus; if (h) { const res = h(G, A); if (res !== false) return res; }
        if (!G.f.thread) return say(G, G.f.lesson ? 'You breathe, and picture the light inside you turned down low, like a lamp in a sickroom.' : 'You try to clear your head. It has other plans.');
        energy(G, 4); snd(G, 'thread'); fx(G, 'gold');
        return say(G, G.f.together ? 'You take Willow’s hand. The golden cord hums between you, and the cold goes out of your bones.' : 'You shut your eyes and find the golden thread, running west. Strength comes down it, a trickle at a time.');
    }
    if (verb === 'rest' || verb === 'sleep') {
        if (handle(G, verb, A, B)) return;
        if (G.timer) return say(G, 'There is no time for that.');
        if (verb === 'sleep') return handle(G, 'rest', null, null) || say(G, 'Not here. Not yet.');
        energy(G, MAX_ENERGY); return say(G, 'You sit until your hands stop shaking. The warmth comes back, slowly, like feeling into a cold foot.');
    }
    if (verb === 'use' && A === 'phone' && !b && G.f.contact) { if (handle(G, 'use', A, null)) return; verb = 'text'; }
    if (verb === 'text' && (!A || A === 'phone' || a === 'willow')) {
        const h = W.rooms[G.room].on.text ?? W.chapters[G.ch].on?.text; if (h) { const res = h(G); if (res !== false) return res; }
        const s = nextStep(G);
        if (G.f.together) { say(G, 'She is right beside you. You ask her instead.'); if (s) sp(G, 'WILLOW', s[0]); return 'free'; }
        if (!has(G, 'phone') && !visible(G).includes('phone')) { say(G, 'You have no phone to hand.'); return 'free'; }
        if (!G.f.contact || G.f.silent) { say(G, 'The screen stays dark.'); return 'free'; }
        say(G, 'THOMAS: What should I do?', 'me'); emit(G, 'snd', { id: 'buzz' }); G.who = 'PHONE'; if (s) say(G, `WILLOW: ${s[0]}`, 'phone'); return 'free';
    }
    if (a && !A) {
        if (handle(G, verb, null, B, a)) return;
        say(G, `You don’t see any “${a}” here.`, 'sys'); return 'free';
    }
    if (A) G.it = A;
    if (verb === 'talk' && !A) { const p = visible(G).filter((id) => W.things[id].person); if (p.length) A = p[0]; }
    if (verb === 'x' && !A) { describe(G); return; }
    if (handle(G, verb, A, B)) return;
    return defaults(G, verb, A, B);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function walk(G, ex) { if (typeof ex[0] === 'function') ex[0](G); else go(G, ex[0]); }
function leaveBy(G, phrase, strict) {
    let best = null, bs = strict ? 1.5 : 0;
    for (const ex of Object.values(exitsOf(G))) { const s = match(phrase, [ex[1], ...(ex[2] ?? [])]); if (s > bs) { bs = s; best = ex; } }
    if (!best) return false;
    walk(G, best); return true;
}

function defaults(G, verb, a, b) {
    const t = a && W.things[a], name = a && val(t.short, G);
    if (!a && ['take', 'use', 'open', 'give', 'show', 'hit', 'eat', 'read', 'wear', 'push', 'pull', 'touch'].includes(verb)) return say(G, `${cap(verb)} what?`, 'sys'), 'free';
    switch (verb) {
        case 'take':
            if (has(G, a)) return say(G, 'You already have it.', 'sys'), 'free';
            if (t.get) { G.at[a] = 'inv'; snd(G, 'take'); return say(G, typeof t.get === 'string' ? t.get : `You take ${name}.`); }
            return say(G, t.person ? 'They would have something to say about that.' : `You leave ${name} where it is.`);
        case 'drop': return say(G, has(G, a) ? 'You may need it. You keep it.' : 'You aren’t carrying that.');
        case 'talk': return say(G, a ? (t.person ? `${cap(name)} has nothing more to say just now.` : `You address ${name}. It keeps its own counsel.`) : 'Nobody here but you. You talk to Sarah instead, under your breath. It’s an old habit.');
        case 'give': return say(G, b ? `${cap(val(W.things[b].short, G))} doesn’t need that.` : 'To whom?');
        case 'wait': return say(G, 'You wait. A minute goes by, in no hurry.');
        case 'hide': return say(G, 'There is nowhere here to hide, and nobody yet to hide from.');
        case 'pray': return say(G, 'You say the short one, the one you said in the hospital. It is still a prayer. It still counts.');
        case 'smell': return say(G, 'Nothing you’d put in a report.');
        case 'jump': return say(G, 'You jump. The world is unmoved.');
        case 'yes': case 'no': return say(G, 'Nobody asked.', 'sys');
        case 'hit': return say(G, 'You have never hit anyone in your life.');
        default: return say(G, a ? `Nothing happens with ${name}.` : 'Nothing comes of it.');
    }
}

/** What the tap shortcuts offer. Everything the story needs can be built from these. */
export function suggest(G) {
    if (G.mode?.type === 'dead') return { opts: [['Go back', '']] };
    if (G.mode?.type === 'talk') return { opts: options(G).map((o, i) => [o[0], String(i + 1)]) };
    if (G.mode?.type === 'intent') return { opts: [...intentList(G).map(([, l], i) => [l, String(i + 1)]), ['Let it go', 'no']], grid: true };
    const r = W.rooms[G.room], vis = visible(G);
    const nm = (id) => W.things[id].names[0];
    return {
        verbs: [['Examine', 'examine'], ['Take', 'take'], ['Use', 'use'], ['Talk', 'talk to'], ...(G.ch >= 4 ? [['Enchant', 'enchant']] : [])],
        things: vis.map((id) => ({ id, name: nm(id), held: has(G, id), person: !!W.things[id].person, get: !!(W.things[id].get || W.things[id].on.take) && !has(G, id), magic: !!W.things[id].enchant, two: !!W.things[id].two })),
        exits: Object.values(exitsOf(G)).map((e) => [e[1], `go ${e[1]}`]),
        acts: [...(val(r.acts, G) ?? []), ...(G.f.lesson ? ['focus'] : []), 'wait'].filter((x, i, l) => l.indexOf(x) === i),
        more: ['look', 'inventory', ...(G.f.contact ? ['text willow'] : []), 'hint'],
    };
}
export { rewind };
