// PAGEFORGE — static game data: elements, recipes, parts and the ten pages (puzzles).
// Every page ships with a reference solution that dev/simtest.mjs proves wins, so a page can
// never be authored unwinnable. Directions: 0 east, 1 south, 2 west, 3 north (clockwise).

export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];
export const DIR_NAME = ['east', 'south', 'west', 'north'];

/** name, display colour (view + UI), one-line description */
export const ELEMENTS = {
    ember: { name: 'Ember',  color: '#ff6a3d', glyph: '🔥' },
    tide:  { name: 'Tide',   color: '#3ea8ff', glyph: '💧' },
    gale:  { name: 'Gale',   color: '#b9f2d6', glyph: '🌬' },
    stone: { name: 'Stone',  color: '#b39b78', glyph: '🪨' },
    steam: { name: 'Steam',  color: '#eef2fb', glyph: '♨' },
    mud:   { name: 'Mud',    color: '#7a5130', glyph: '◍' },
    lava:  { name: 'Lava',   color: '#ff3b1d', glyph: '🌋' },
    dust:  { name: 'Dust',   color: '#e0c98a', glyph: '✦' },
    spark: { name: 'Spark',  color: '#ffe14d', glyph: '⚡' },
    mist:  { name: 'Mist',   color: '#9fd4f0', glyph: '☁' },
    cloud: { name: 'Cloud',  color: '#ffffff', glyph: '☁' },
    clay:  { name: 'Clay',   color: '#c0714a', glyph: '🏺' },
    storm: { name: 'Storm',  color: '#7d6bff', glyph: '🌩' },
    'steam+': { name: 'Pure Steam', color: '#d7e6ff', glyph: '♨' },
    'dust+':  { name: 'Pure Dust',  color: '#fff0b8', glyph: '✧' },
    'ember+': { name: 'Pure Ember', color: '#ff9a52', glyph: '🔥' },
    aether: { name: 'Aether', color: '#e29bff', glyph: '✨' },
};

/** Sorted-pair recipes: crucibles make them, prisms undo them. */
export const RECIPES = {};
function recipe(a, b, out) { RECIPES[[a, b].sort().join('|')] = out; }
recipe('ember', 'tide', 'steam'); recipe('stone', 'tide', 'mud'); recipe('ember', 'stone', 'lava');
recipe('gale', 'stone', 'dust'); recipe('ember', 'gale', 'spark'); recipe('gale', 'tide', 'mist');
recipe('dust', 'steam', 'cloud'); recipe('lava', 'mud', 'clay'); recipe('mist', 'spark', 'storm');
recipe('dust+', 'steam+', 'aether');

/** product of two elements, or null */
export function brew(a, b) { return RECIPES[[a, b].sort().join('|')] || null; }
/** does this element take part in any recipe? */
export function inAnyRecipe(e) { return Object.keys(RECIPES).some(k => k.split('|').includes(e)); }
/** the two ingredients of a compound (sorted alphabetically), or null */
export function unbrew(e) {
    for (const k of Object.keys(RECIPES)) if (RECIPES[k] === e) return k.split('|');
    return null;
}

export const PARTS = {
    belt:      { name: 'Rune Belt', blurb: 'Carries one element a step each beat, the way its arrow points.' },
    crucible:  { name: 'Crucible', blurb: 'Takes two different elements from any side but its spout, blends them, and pours the result out of the spout.' },
    fork:      { name: 'Fork', blurb: 'Takes elements from behind and sends them out left, then right, then left again.' },
    sieve:     { name: 'Sieve', blurb: 'Lets its chosen element straight through; everything else is shunted right. Tap again to change the choice.' },
    bridge:    { name: 'Bridge', blurb: 'An element walks over it in a straight line and lands on the far side, so two lines can cross.' },
    condenser: { name: 'Condenser', blurb: 'Presses two of the same element into one pure essence, poured out of its spout.' },
    prism:     { name: 'Prism', blurb: 'Splits a blended element back into its two parts: the first to the left, the second to the right.' },
};
export const PART_ORDER = ['belt', 'crucible', 'fork', 'sieve', 'bridge', 'condenser', 'prism'];
export const DIRECTIONAL = new Set(['belt', 'crucible', 'fork', 'sieve', 'condenser', 'prism']);
export const BASE_PARTS = ['belt', 'crucible'];

// ---- authoring helpers --------------------------------------------------------------------

const DCH = { E: 0, S: 1, W: 2, N: 3 };
/** belts along a route: each letter is the direction of the belt in the current cell, then we step that way */
function path(x, y, dirs) {
    const out = [];
    for (const ch of dirs) {
        const d = DCH[ch];
        out.push(['belt', x, y, d]);
        x += DX[d]; y += DY[d];
    }
    return out;
}
const at = (t, x, y, d = 0, f = null) => [t, x, y, d, f];
const mirrorD = d => (d === 0 ? 2 : d === 2 ? 0 : d);
function mirrorX(p, id, over) {
    const mx = x => p.w - 1 - x;
    const q = {
        ...p, id, ...over,
        walls: p.walls.map(([x, y]) => [mx(x), y]),
        sources: p.sources.map(s => ({ ...s, x: mx(s.x), d: mirrorD(s.d) })),
        sinks: p.sinks.map(s => ({ ...s, x: mx(s.x) })),
        solution: p.solution.map(([t, x, y, d, f]) => [t, mx(x), y, mirrorD(d), f]),
    };
    return q;
}

// ---- the ten pages ------------------------------------------------------------------------

const src = (x, y, d, seq, n, period = 2) => ({ x, y, d, seq: Array.isArray(seq) ? seq : [seq], n, period });
const sink = (x, y, need) => ({ x, y, need });

const P1 = {
    id: 'kindling', name: 'Kindling', w: 7, h: 5, walls: [],
    sources: [src(0, 1, 0, 'ember', 3), src(0, 3, 0, 'tide', 3)],
    sinks: [sink(6, 2, { steam: 3 })],
    intro: "Oh! You can see me? I'm Mira. Please, this first page is easy: a little fire and a little water make steam. Bring me three puffs of it!",
    outro: "Steam! The page is drying out and the ink is swirling into a new shape... a Fork!",
    unlocks: 'fork',
    par: { ticks: 15, ink: 12 },
    solution: [...path(1, 1, 'EES'), ...path(1, 3, 'EEN'), at('crucible', 3, 2, 0), ...path(4, 2, 'EE')],
};

const P2 = {
    id: 'twin-hearths', name: 'Twin Hearths', w: 7, h: 7, walls: [],
    sources: [src(0, 3, 0, 'ember', 4), src(3, 0, 1, 'tide', 2), src(3, 6, 3, 'tide', 2)],
    sinks: [sink(6, 2, { steam: 2 }), sink(6, 4, { steam: 2 })],
    intro: 'One ember source, but two hearths to light. The new Fork takes whatever arrives from behind and deals it out left, right, left...',
    outro: 'Both hearths are roaring. The page curls and a Sieve falls out of the ink!',
    unlocks: 'sieve',
    par: { ticks: 14, ink: 20 },
    solution: [
        at('belt', 1, 3, 0), at('fork', 2, 3, 0),
        at('belt', 2, 2, 0), at('crucible', 3, 2, 0), at('belt', 3, 1, 1), ...path(4, 2, 'EE'),
        at('belt', 2, 4, 0), at('crucible', 3, 4, 0), at('belt', 3, 5, 3), ...path(4, 4, 'EE'),
    ],
};

const P3 = {
    id: 'sorting', name: 'Sorting', w: 8, h: 5, walls: [],
    sources: [src(0, 2, 0, ['ember', 'tide'], 8)],
    sinks: [sink(5, 2, { ember: 4 }), sink(5, 4, { tide: 4 })],
    intro: "Uh oh, everything is coming down one pipe, all muddled together. A Sieve passes the element you choose straight on and shoves the rest to its right.",
    outro: 'Sorted! The Sieve fizzles and the ink pools into a Bridge.',
    unlocks: 'bridge',
    par: { ticks: 21, ink: 10 },
    solution: [
        at('belt', 1, 2, 0), at('sieve', 2, 2, 0, 'ember'), ...path(3, 2, 'EE'),
        at('belt', 2, 3, 1), ...path(2, 4, 'EEE'),
    ],
};

const P4 = {
    id: 'crossroads', name: 'Crossroads', w: 7, h: 7, walls: [],
    sources: [src(0, 3, 0, 'ember', 3), src(3, 0, 1, 'tide', 3)],
    sinks: [sink(6, 3, { ember: 3 }), sink(3, 6, { tide: 3 })],
    intro: "Two lines, and they have to cross in the middle! A Bridge lets an element hop over whatever is underneath.",
    outro: 'Over and across! The Bridge ripples and a Condenser bubbles up from the page.',
    unlocks: 'condenser',
    par: { ticks: 9, ink: 10 },
    solution: [...path(1, 3, 'EE'), at('bridge', 3, 3), ...path(4, 3, 'EE'), ...path(3, 1, 'SS'), ...path(3, 4, 'SS')],
};

const P5 = {
    id: 'distillation', name: 'Distillation', w: 8, h: 5, walls: [],
    sources: [src(0, 1, 0, 'ember', 4), src(0, 3, 0, 'tide', 4)],
    sinks: [sink(7, 2, { 'steam+': 2 })],
    intro: 'Steam is nice, but pure steam is nicer. Squeeze two puffs together in a Condenser and out comes one pure essence.',
    outro: 'Pure steam! The page shivers, and a Prism shines through it.',
    unlocks: 'prism',
    par: { ticks: 20, ink: 16 },
    solution: [
        ...path(1, 1, 'EES'), ...path(1, 3, 'EEN'), at('crucible', 3, 2, 0), at('belt', 4, 2, 0),
        at('condenser', 5, 2, 0), at('belt', 6, 2, 0),
    ],
};

const P6 = {
    id: 'unmaking', name: 'Unmaking', w: 7, h: 5, walls: [],
    sources: [src(0, 2, 0, 'steam', 3)],
    sinks: [sink(6, 1, { ember: 3 }), sink(6, 3, { tide: 3 })],
    intro: "Ooh, a Prism! It unpicks a blended element. The first ingredient leaves on its left, the second on its right.",
    outro: 'Taken apart and sorted. The page is turning faster now... I can feel the last pages getting closer.',
    unlocks: null,
    par: { ticks: 11, ink: 12 },
    solution: [
        ...path(1, 2, 'EE'), at('prism', 3, 2, 0),
        ...path(3, 1, 'EEE'), ...path(3, 3, 'EEE'),
    ],
};

const P7 = {
    id: 'cloudmaking', name: 'Cloudmaking', w: 10, h: 7, walls: [],
    sources: [src(0, 1, 0, 'ember', 2), src(3, 0, 1, 'tide', 2), src(0, 5, 0, 'gale', 2), src(3, 6, 3, 'stone', 2)],
    sinks: [sink(9, 3, { cloud: 2 })],
    intro: 'Blended things can be blended again. Make steam, make dust, and bring the two together for a cloud.',
    outro: 'A little cloud floats out of the book! The next page smells of rain.',
    unlocks: null,
    par: { ticks: 17, ink: 26 },
    solution: [
        ...path(1, 1, 'EE'), at('crucible', 3, 1, 0), ...path(4, 1, 'EES'), ...path(6, 2, 'S'),
        ...path(1, 5, 'EE'), at('crucible', 3, 5, 0), ...path(4, 5, 'EENN'),
        at('crucible', 6, 3, 0), ...path(7, 3, 'EE'),
    ],
};

const P8 = {
    id: 'tempest', name: 'Tempest', w: 9, h: 7, walls: [],
    sources: [src(0, 3, 0, 'gale', 4), src(0, 1, 0, 'tide', 2), src(0, 5, 0, 'ember', 2)],
    sinks: [sink(8, 3, { storm: 2 })],
    intro: "Gale makes mist with tide and sparks with ember, and mist and spark together make a storm. One wind feeds both, so you will want the Fork.",
    outro: 'Thunder in the margins! Two pages left... and then the last page.',
    unlocks: null,
    par: { ticks: 20, ink: 30 },
    solution: [],
};
P8.solution = [
    at('belt', 1, 3, 0), at('fork', 2, 3, 0),
    at('belt', 2, 2, 3), at('belt', 1, 1, 0), at('crucible', 2, 1, 0),
    at('belt', 3, 1, 0), at('belt', 4, 1, 0), at('belt', 5, 1, 1), at('belt', 5, 2, 1),
    at('belt', 2, 4, 1), at('belt', 1, 5, 0), at('crucible', 2, 5, 0),
    at('belt', 3, 5, 0), at('belt', 4, 5, 0), at('belt', 5, 5, 3), at('belt', 5, 4, 3),
    at('crucible', 5, 3, 0), at('belt', 6, 3, 0), at('belt', 7, 3, 0),
];

// Same machine as the storm, mirrored, with stone as the shared element.
const P9 = mirrorX({
    ...P8,
    sources: [src(0, 3, 0, 'stone', 4), src(0, 1, 0, 'tide', 2), src(0, 5, 0, 'ember', 2)],
    sinks: [sink(8, 3, { clay: 2 })],
}, 'potters-clay', {
    name: "Potter's Clay",
    intro: "Mud from stone and tide, lava from stone and ember, and the two together fire into clay. Same trick as the storm, the other way round!",
    outro: 'Clay, warm from the kiln! Only the last page is left, and I think I know what it wants.',
    unlocks: null,
    par: { ticks: 20, ink: 30 },
});

const P10 = {
    id: 'aether', name: 'The Last Page', w: 10, h: 7, walls: [],
    sources: [src(0, 1, 0, 'ember', 4), src(3, 0, 1, 'tide', 4), src(0, 5, 0, 'gale', 4), src(3, 6, 3, 'stone', 4)],
    sinks: [sink(9, 3, { aether: 2 })],
    intro: 'This is it, the last page. It wants aether: pure steam meets pure dust. Everything you have learned goes into this one machine.',
    outro: '',
    unlocks: null,
    final: true,
    par: { ticks: 21, ink: 32 },
    solution: [
        ...path(1, 1, 'EE'), at('crucible', 3, 1, 0), at('belt', 4, 1, 0), at('condenser', 5, 1, 0), ...path(6, 1, 'SS'),
        ...path(1, 5, 'EE'), at('crucible', 3, 5, 0), at('belt', 4, 5, 0), at('condenser', 5, 5, 0), ...path(6, 5, 'NN'),
        at('crucible', 6, 3, 0), ...path(7, 3, 'EE'),
    ],
};

export const PAGES = [P1, P2, P3, P4, P5, P6, P7, P8, P9, P10];
for (const p of PAGES) { p.sieve = sieveChoices(p); }

function sieveChoices(p) {
    const s = [];
    for (const so of p.sources) for (const e of so.seq) if (!s.includes(e)) s.push(e);
    for (const k of p.sinks) for (const e of Object.keys(k.need)) if (!s.includes(e)) s.push(e);
    return s;
}

export function pageIndex(id) { return PAGES.findIndex(p => p.id === id); }

/** Mira's story beats (shown by the UI between the screens). */
export const STORY = {
    intro: [
        'A dusty yard sale on a sleepy Sunday. Between a chipped teapot and a box of mismatched mittens sits a leather book with a tiny brass lock that is already open.',
        'You open it. The pages are blank, but a hand-drawn girl in a pointy hat is waving at you from the margin.',
        '"Hello?! Can you really see me? I\'m Mira. I was experimenting with a spell and the book swallowed me whole. Please, there is only one way out: finish each page by building a device that makes the element it asks for."',
        'The yard sale melts away like wet ink, and you fall into the book.',
    ],
    ending: [
        'The last page lights up. Aether swirls into the margin, the letters rearrange themselves, and the book gives a long, happy sigh.',
        'Mira steps out of the drawing, tumbling onto the yard sale grass in a puff of glitter. "I\'m free! I\'m really free!"',
        'She hugs the book, then you, then the book again. "Keep it, you are better at this than I ever was. There are a few pages left blank at the back, and I think they are for the two of us."',
    ],
};
