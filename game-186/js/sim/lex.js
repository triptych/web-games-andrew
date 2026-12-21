// Words. Turns a typed line into { verb, a, b } where a and b are noun phrases. Pure.

const V = {
    look: ['look', 'l', 'look around'],
    x: ['examine', 'x', 'ex', 'look at', 'look in', 'look out', 'look under', 'look behind', 'look through', 'inspect', 'check', 'study', 'describe'],
    read: ['read'], search: ['search', 'frisk'],
    take: ['take', 'get', 'grab', 'pick up', 'pick', 'collect', 'pocket', 'steal', 'buy', 'pack'],
    drop: ['drop', 'put down', 'discard', 'throw away'],
    use: ['use', 'put', 'press', 'activate', 'try', 'apply', 'set', 'place', 'throw', 'toss', 'hold', 'grade', 'dial', 'cut', 'squeeze', 'fire', 'shoot', 'draw', 'sketch', 'compare'],
    open: ['open', 'unwrap', 'lift', 'uncover', 'unveil', 'pry', 'pry up', 'raise'], close: ['close', 'shut'],
    unlock: ['unlock'], push: ['push'], pull: ['pull'], touch: ['touch', 'feel', 'stroke'],
    turnon: ['turn on', 'switch on', 'start'], turnoff: ['turn off', 'switch off', 'cut off', 'kill', 'douse'],
    talk: ['talk to', 'talk with', 'talk', 'speak to', 'speak with', 'speak', 'ask', 'greet', 'hello', 'say', 'tell', 'chat'],
    give: ['give', 'offer', 'hand'], show: ['show'],
    enchant: ['enchant', 'imbue', 'charm', 'channel', 'cast', 'bewitch', 'magic'],
    focus: ['focus', 'concentrate', 'breathe', 'meditate', 'reach for willow', 'reach out'],
    wait: ['wait', 'z', 'stay still', 'stay', 'listen', 'keep quiet', 'be quiet'], hide: ['hide'],
    wake: ['wake up', 'wake'],
    sleep: ['sleep', 'go to sleep', 'go to bed', 'lie down', 'nap'], rest: ['rest', 'sit', 'sit down'],
    eat: ['eat', 'drink', 'have'], wear: ['wear', 'put on', 'don'],
    drive: ['drive', 'steer', 'accelerate'], run: ['run', 'flee', 'escape'], row: ['row'], fly: ['fly', 'float', 'ascend'],
    climb: ['climb', 'climb over', 'hop'], jump: ['jump', 'leap'],
    enter: ['enter', 'go in', 'get in', 'get into', 'board'],
    go: ['go to', 'go', 'walk to', 'walk', 'head', 'follow', 'return to', 'cross'], leave: ['leave', 'get out', 'exit', 'go out'],
    text: ['text', 'message', 'reply', 'phone', 'call', 'type'], answer: ['answer'],
    hit: ['hit', 'attack', 'swing', 'strike', 'fight', 'punch', 'paralyze'], knock: ['knock', 'knock on'],
    pray: ['pray'], smell: ['smell', 'sniff'], yes: ['yes', 'y'], no: ['no'],
    inv: ['inventory', 'i', 'inv'], score: ['score', 'status'], hint: ['hint', 'hints', 'clue'], help: ['help', '?', 'commands', 'verbs'],
    save: ['save'], restore: ['restore', 'load'], undo: ['undo', 'rewind', 'retry'], restart: ['restart'], quit: ['quit', 'menu'], about: ['about', 'credits'],
};
const PHRASES = Object.entries(V).flatMap(([v, list]) => list.map((p) => [p.split(' '), v])).sort((p, q) => q[0].length - p[0].length);

// when nothing answers to a verb, try this one
export const FALLBACK = {
    read: 'x', search: 'x', answer: 'text', show: 'give', touch: 'use', push: 'use', pull: 'use', turnon: 'use', turnoff: 'use', wear: 'use',
    unlock: 'use', open: 'use', close: 'use', enter: 'go', leave: 'go', run: 'go', drive: 'go', climb: 'go', fly: 'go', row: 'use', hit: 'use', knock: 'use',
    eat: 'use', text: 'use', jump: 'go',
};
// looking and thinking never spend a turn, even with someone at the door
export const FREE = new Set(['look', 'x', 'read', 'inv', 'score', 'hint', 'help', 'save', 'restore', 'undo', 'restart', 'quit', 'about', 'smell']);

const DIRS = { n: 'n', north: 'n', s: 's', south: 's', e: 'e', east: 'e', w: 'w', west: 'w', u: 'u', up: 'u', upstairs: 'u', d: 'd', down: 'd', downstairs: 'd', in: 'in', inside: 'in', out: 'out', outside: 'out', left: 'w', right: 'e', forward: 'n', back: 's' };
export const DIRNAME = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down', in: 'in', out: 'out' };
const PREP = new Set(['with', 'on', 'onto', 'to', 'in', 'into', 'at', 'about', 'for', 'against', 'from', 'over', 'of', 'using']);
const DROP = new Set(['the', 'a', 'an', 'my', 'some', 'please', 'his', 'her', 'your', 'that', 'this']);

export const words = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9? -]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);

export function parse(line) {
    const all = words(line);
    const w = all.filter((x) => !DROP.has(x));
    if (!w.length) return { verb: '' };
    if (w.length === 1 && w[0] in DIRS) return { verb: 'go', dir: DIRS[w[0]], a: '', b: '' };
    let verb = null, rest = w;
    for (const [p, v] of PHRASES) if (p.length <= w.length && p.every((x, i) => w[i] === x)) { verb = v; rest = w.slice(p.length); break; }
    if (!verb) return { verb: null, a: w.join(' '), b: '', raw: line };
    if (['go', 'run', 'drive', 'climb', 'enter', 'leave', 'fly', 'row'].includes(verb)) {
        const r = rest.filter((x) => !['to', 'through', 'toward', 'towards'].includes(x));
        if (r.length === 1 && r[0] in DIRS) return { verb, dir: DIRS[r[0]], a: r[0], b: '' };
        return { verb, a: r.join(' '), b: '' };
    }
    while (rest.length && PREP.has(rest[0])) rest = rest.slice(1);
    const i = rest.findIndex((x, k) => k > 0 && PREP.has(x));
    let a = i < 0 ? rest : rest.slice(0, i), b = i < 0 ? [] : rest.slice(i + 1).filter((x) => !PREP.has(x));
    if (verb === 'talk' && b.length && !a.length) a = b;
    return { verb, a: a.join(' '), b: b.join(' ') };
}

function near(p, q) {                    // at most one typo
    if (p === q) return true;
    if (p.length < 5 || Math.abs(p.length - q.length) > 1) return false;
    let i = 0; while (p[i] === q[i] && i < p.length) i++;
    return p.slice(i + 1) === q.slice(i + 1) || p.slice(i) === q.slice(i + 1) || p.slice(i + 1) === q.slice(i)
        || (p[i] === q[i + 1] && p[i + 1] === q[i] && p.slice(i + 2) === q.slice(i + 2));
}
/** How well a phrase names something with these names: 0 for not at all. */
export function match(phrase, names) {
    const p = words(phrase); if (!p.length) return 0;
    let best = 0;
    for (const n of names) {
        const nw = words(n);
        if (nw.join(' ') === p.join(' ')) return 4;
        if (nw.every((x) => p.some((y) => near(y, x)))) best = Math.max(best, 2 + nw.length / 10);
        else if (p.every((x) => nw.some((y) => near(x, y)))) best = Math.max(best, 1);
    }
    return best;
}

// The intentions. Gabriel's rule: you don't force a thing, you find the purpose it already has.
export const INTENTS = {
    time: ['TIME', 'slow, slower, seconds, stretch, clock, stop'],
    protection: ['PROTECTION', 'protect, shield, guard, defend, defence, defense, safety, safe'],
    concealment: ['CONCEALMENT', 'conceal, hide, hidden, unseen, invisible, invisibility, unnoticed, overlooked, forgettable, mask, camouflage'],
    warmth: ['WARMTH', 'warm, heat, hot, fire'],
    connection: ['CONNECTION', 'connect, find, finding, willow, compass, link, bind, binding, guide, reach, entangle, together, bond'],
    light: ['LIGHT', 'glow, bright, lamp, candle, shine'],
    access: ['ACCESS', 'open, unlock, key, enter, entry, door'],
    harmony: ['HARMONY', 'harmonize, resonance, resonate, tune, tuning, in tune, accord'],
    passage: ['PASSAGE', 'sanctuary, transport, teleport, away, carry, journey, portkey, travel, home'],
    cold: ['COLD', 'freeze, frozen, ice, frost, chill'],
    force: ['FORCE', 'surge, pulse, power, blast, overpower, break, energy, lightning'],
    lightness: ['LIGHTNESS', 'float, weightless, weightlessness, lift, fly, gravity, feather, rise'],
};
export function intentOf(phrase) {
    const p = words(phrase);
    for (const [id, [label, syn]] of Object.entries(INTENTS)) if (p.includes(label.toLowerCase())) return id;
    for (const [id, [, syn]] of Object.entries(INTENTS)) if (syn.split(', ').some((s) => p.includes(s))) return id;
    return null;
}
