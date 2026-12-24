// The simulation. Pure: no DOM, no Math.random, no clock. The view reads G and drains G.events.
import { W, H, DAY_START, DAY_END, MINUTE, SEASON_DAYS, SPEED, RADIUS, ENERGY } from '../config.js';
import { makeRng } from '../rng.js';
import { ITEMS, CROPS, FISH, ANIMALS, PLACE, JAMMABLE, RECIPES, TOKENS, TOOL, PROJECTS, PROCESS, GOALS, FESTIVALS, COLLECT } from './data.js';
import { at, xy, inside, ground, GR, solid, reserved, populate, buildingAt, BUILDINGS, COTTAGES, door, route, START, isUp, PASTURE, cottages } from './world.js';
import { dawn, minute, clean, setBloom, ripe, makeOrder, forage, collect, power, charm, recipeFor, present, inSeason } from './day.js';
import { stepPeople, talk, gift, queueScene, startScene, sceneNext, sceneChoose, placePeople, addPts, part } from './people.js';
import { PEOPLE } from './story/cast.js';

export { power, charm, ripe, present, inSeason, recipeFor };
export const absDay = (G) => (G.year * 4 + G.season) * SEASON_DAYS + G.day;
export const emit = (G, type, o) => G.events.push({ type, ...o });
export const hearts = (p) => Math.floor(p.pts / 100);

export function newGame(seed = 1, { name = 'Robin', pron = 'they', look = 0, scenes = true } = {}) {
    const rng = makeRng(seed);
    const G = {
        v: 1, seed, name, pron, look, rng, t: DAY_START + 120, sec: 0, day: 1, season: 0, year: 0, weather: 'clear', tomorrow: 'rain',
        energy: ENERGY, credits: 120, tool: 1, held: 'tool',
        inv: { seed_skyradish: 6, moonberry: 2 }, found: {},
        player: { x: START.x, y: START.y, dir: 's', moving: false, route: null, target: null, busy: 0 },
        soil: {}, placed: {}, obj: {}, animals: [], regrow: [], orders: [], people: {}, folk: [],
        built: {}, building: null, pop: 8, logs: 0, partner: null, married: null, weddingDay: 0,
        stats: { planted: 0, watered: 0, harvested: 0, earned: 0, scrubbed: 0, orders: 0, days: 0, pip: 0, fish: 0, got: {}, placed: {} },
        goals: {}, marks: {}, flags: {}, today: { earned: 0 }, report: null, fish: null, scene: null, queue: [], wish: 0, events: [],
    };
    populate(G, rng); setBloom(G);
    for (const id in PEOPLE) G.people[id] = { x: 0, y: 0, dir: 's', pts: 0, met: false, talked: 0, gifted: 0, seen: {}, route: null, wait: 0 };
    placePeople(G); forage(G, 10);
    for (let i = 0; i < 3; i++) G.orders.push(makeOrder(G));
    if (scenes) queueScene(G, 'intro');
    return G;
}

// ------------------------------------------------------------------ things
export function give(G, id, n = 1, i = null, quiet = false) {
    G.inv[id] = (G.inv[id] || 0) + n;
    if (ITEMS[id].kind !== 'seed' && ITEMS[id].kind !== 'place') G.stats.got[id] = (G.stats.got[id] || 0) + n;
    if (COLLECT.includes(id) && !G.found[id]) {
        G.found[id] = absDay(G); emit(G, 'found', { item: id });
        const have = Object.keys(G.found).length;
        for (const [m, item, k] of [[10, 'crystal', 4], [20, 'geode', 3], [30, 'alloy', 6], [COLLECT.length, 'statue', 1]]) if (have >= m && !G.marks[m]) { G.marks[m] = 1; give(G, item, k); emit(G, 'note', { text: `${m} entries in your field book! Idris sends ${k} ${ITEMS[item].name}.` }); }
    }
    emit(G, 'gain', { item: id, n, i, quiet });
}
export function take(G, id, n = 1) { if ((G.inv[id] || 0) < n) return false; G.inv[id] -= n; if (!G.inv[id]) { delete G.inv[id]; if (G.held === id) G.held = 'tool'; } return true; }
export const has = (G, cost) => Object.entries(cost).every(([k, n]) => (k === 'fish' ? Object.keys(FISH).some((f) => G.inv[f]) : (G.inv[k] || 0) >= n));
function pay(G, cost) {
    for (const [k, n] of Object.entries(cost)) take(G, k === 'fish' ? Object.keys(FISH).filter((f) => G.inv[f]).sort((a, b) => ITEMS[a].sell - ITEMS[b].sell)[0] : k, n);
}
export const price = (G, id) => Math.round(ITEMS[id].sell * (G.built.pad ? 1.15 : 1));
export function shopList(G) {
    const seeds = Object.keys(CROPS).filter((c) => CROPS[c].seasons.includes(G.season) || (G.day >= 9 && CROPS[c].seasons.includes((G.season + 1) % 4))).map((c) => ['seed_' + c, CROPS[c].seed]);
    return [...seeds, ['fiber', 4], ['wood', 8], ['stone', 6], ['copper', 20], ...(G.built.pad ? [['scrap', 14], ['cobalt', 45], ['crystal', 90]] : [])];
}
export const barnRoom = 12;

/** What goes in the bar under the picture: the tool, the lift hand, then seeds and machines you carry. */
export function bar(G) {
    const s = Object.keys(G.inv).filter((k) => ITEMS[k].kind === 'seed'), p = Object.keys(G.inv).filter((k) => ITEMS[k].kind === 'place');
    return ['tool', 'lift', ...s, ...p];
}

// ------------------------------------------------------------------ the one action
export function canPlant(G, i) { const [x, y] = xy(i); return ground(G.seed)[i] === GR.grass && !G.murk[i] && !G.obj[i] && !G.placed[i] && !G.soil[i] && !reserved(x, y); }
export function canPlace(G, i, k) {
    const [x, y] = xy(i), g = ground(G.seed)[i];
    if (!inside(x, y) || g === GR.water || g === GR.cliff || G.murk[i] || G.placed[i] || G.soil[i] || reserved(x, y) || (G.obj[i] && !['tuft', 'forage'].includes(G.obj[i].k))) return false;
    if (PLACE[k].flat) return true;
    if (Math.floor(G.player.x) === x && Math.floor(G.player.y) === y) return false;
    return !Object.values(G.people).some((p) => Math.floor(p.x) === x && Math.floor(p.y) === y);
}
const HIT = { tree: ['Chop', 1.6], stone: ['Break', 1.8], copper: ['Mine', 1.8], cobalt: ['Mine', 2.2], crystal: ['Mine', 1.8], geode: ['Mine', 2.2], scrap: ['Salvage', 1.2], log: ['Chop', 1.4], stump: ['Dig out', 1.4], tuft: ['Cut', 0.4], bush: ['Cut', 0.6] };
/** What the button would do to tile i with what is held. null: nothing. */
export function actionAt(G, i) {
    const [x, y] = xy(i); if (!inside(x, y)) return null;
    const held = G.held, kind = ITEMS[held]?.kind, s = G.soil[i], o = G.obj[i], p = G.placed[i], m = G.murk[i];
    if (held === 'lift') {
        if (p) return { kind: 'lift', label: 'Pick up', i };
        if (s) return { kind: 'dig', label: 'Dig up', i };
    }
    const b = buildingAt(G, x, y);
    if (b) return b.startsWith('cottage') ? null : { kind: 'open', label: b === G.building ? 'Look' : OPEN[b] || 'Look', i, b };
    if (m) {
        if (m > 1 && G.tool < 2) return { kind: 'no', label: 'Too deep', i, why: 'Deep murk needs a Mk II Multitool, or a Bloom Engine.' };
        return { kind: 'scrub', label: 'Scrub', i };
    }
    if (p && (PROCESS[p.k])) return { kind: 'machine', label: p.done ? 'Collect' : p.left > 0 ? 'Check' : 'Fill', i };
    if (s?.c) {
        if (ripe(G, s)) return { kind: 'harvest', label: 'Harvest', i };
        if (!s.w) return { kind: 'water', label: 'Water', i };
    }
    if (o) {
        if (o.k === 'forage') return { kind: 'pick', label: 'Pick', i };
        if (o.k === 'bush' && o.b) return { kind: 'pick', label: 'Pick', i };
        if (o.k === 'cobalt' && G.tool < 2) return { kind: 'no', label: 'Too hard', i, why: 'Cobalt needs a Mk II Multitool. Ask Tamsin.' };
        return { kind: 'hit', label: HIT[o.k][0], i };
    }
    if (kind === 'seed' && canPlant(G, i)) return { kind: 'plant', label: 'Plant', i };
    if (kind === 'place' && canPlace(G, i, held)) return { kind: 'place', label: 'Set down', i };
    if (ground(G.seed)[i] === GR.water) return { kind: 'fish', label: 'Fish', i };
    return null;
}
const OPEN = { cabin: 'Home', ship: 'Colony', stall: 'Shop', board: 'Orders', galley: 'Cook', barn: 'Animals', workshop: 'Craft', lab: 'Field book', observatory: 'Look up', fountain: 'Wish', pad: 'Look', dome: 'Enter' };
const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const front = (G) => { const p = G.player, d = D[p.dir]; return [Math.floor(p.x + d[0] * 0.85), Math.floor(p.y + d[1] * 0.85)]; };

/** The best thing to act on from here: whoever is in front, then the tile in front, then under and around. */
export function focus(G) {
    const p = G.player, d = D[p.dir];
    if (G.fish) return { kind: 'reel', label: G.fish.bite ? 'Reel in!' : 'Wait…' };
    const near = (o, r) => { const dx = o.x - p.x, dy = o.y - p.y, l = Math.hypot(dx, dy); return l < r && (l < 0.75 || (dx * d[0] + dy * d[1]) / l > 0.3) ? l : 9; };
    if (ITEMS[G.held]?.kind !== 'place' && G.held !== 'lift') {
        let best = null, bd = 9;
        for (const w in G.people) if (present(G, w)) { const l = near(G.people[w], 1.7); if (l < bd) { bd = l; best = { kind: 'talk', label: 'Talk', who: w }; } }
        G.folk.forEach((f, k) => { const l = near(f, 1.5); if (l < bd) { bd = l; best = { kind: 'folk', label: 'Hello', k }; } });
        G.animals.forEach((a, k) => { const l = near(a, 1.6); if (l < bd && (a.ready || !a.pet)) { bd = l; best = { kind: 'animal', label: a.ready ? ANIMALS[a.k].verb : 'Pet', k }; } });
        if (best) return best;
    }
    const [fx, fy] = front(G), x = Math.floor(p.x), y = Math.floor(p.y);
    const place = ITEMS[G.held]?.kind === 'place' || ITEMS[G.held]?.kind === 'seed';
    const list = [[fx, fy], [x, y]];
    let weak = null;
    for (const [a, b] of list) if (inside(a, b)) { const r = actionAt(G, at(a, b)); if (r && r.kind !== 'fish' && r.kind !== 'no') return r; weak = weak || r; }
    if (weak) return weak;
    if (place || G.held === 'lift') return null;
    // forgiving: anything just beside you
    for (const [a, b] of [[fx + d[1], fy + d[0]], [fx - d[1], fy - d[0]]]) if (inside(a, b)) { const r = actionAt(G, at(a, b)); if (r && !['fish', 'no', 'hit', 'open'].includes(r.kind)) return r; }
    return null;
}

export function pickCrop(G, i, bot) {
    const s = G.soil[i], c = CROPS[s.c], star = G.rng() < 0.06 ? 2 : 1;
    if (star > 1) emit(G, 'star', { i });
    give(G, s.c, (c.yield || 1) * star, i, bot); G.stats.harvested++;
    if (c.regrow) s.d -= c.regrow; else delete G.soil[i];
    emit(G, 'harvest', { i, bot });
}
const LOOT = { stone: ['stone', 3], copper: ['copper', 3], cobalt: ['cobalt', 2], crystal: ['crystal', 1], geode: ['geode', 1], scrap: ['scrap', 3], log: ['wood', 3], stump: ['wood', 1], tuft: ['fiber', 1] };
const BACK = { tree: 7, stone: 5, copper: 4, cobalt: 5, crystal: 6, geode: 9, scrap: 8, log: 7, tuft: 3, bush: 5 };
function hit(G, i) {
    const o = G.obj[i], n = TOOL[G.tool].power; o.hp -= n;
    emit(G, 'hit', { i, k: o.k });
    if (o.hp > 0) return;
    delete G.obj[i];
    const fresh = { tree: { k: 'tree', hp: 4, s: o.s }, bush: { k: 'bush', hp: 1, b: 1 } }[o.k] || { k: o.k, hp: { stone: 3, copper: 4, cobalt: 6, crystal: 3, geode: 6, scrap: 2, log: 3, tuft: 1 }[o.k] };
    if (BACK[o.k]) G.regrow.push({ i, day: absDay(G) + BACK[o.k] + G.rng.int(0, 3), o: fresh });
    if (o.k === 'tree') { give(G, 'wood', G.rng.int(3, 5), i); if (G.rng() < 0.12) give(G, 'moonberry', 1, i); }
    else if (o.k === 'bush') give(G, 'fiber', 2, i);
    else { const [id, k] = LOOT[o.k]; give(G, id, k, i); if (o.k === 'stone' && G.rng() < 0.05) give(G, 'crystal', 1, i); if (o.k === 'copper' && G.rng() < 0.06) give(G, 'geode', 1, i); }
    emit(G, 'fell', { i, k: o.k });
}

/** Do it. Returns true if something happened. */
export function perform(G, a) {
    const p = G.player; if (!a) return false;
    const [x, y] = a.i != null ? xy(a.i) : [0, 0];
    const tired = G.energy <= 0 ? 2 : 1, work = (e, t = 0.34) => { G.energy = Math.max(0, G.energy - e); p.busy = t * tired; };
    if (a.i != null) { const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y; if (Math.hypot(dx, dy) > 0.45) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; }
    switch (a.kind) {
        case 'talk': p.busy = 0.3; talk(G, a.who); return true;
        case 'folk': { p.busy = 0.6; const f = G.folk[a.k]; f.wait = 3; emit(G, 'folk', { k: a.k, line: FOLK[G.rng.int(0, FOLK.length - 1)] }); return true; }
        case 'animal': { const b = G.animals[a.k]; p.busy = 0.6; if (b.ready) { collect(G, b); emit(G, 'milk', { k: a.k }); } if (!b.pet) { b.pet = 1; emit(G, 'pet', { k: a.k }); } b.wait2 = 2; return true; }
        case 'open': p.busy = 0.2; emit(G, 'open', { id: a.b }); return true;
        case 'machine': { const m = G.placed[a.i]; p.busy = 0.3; if (m.done) { give(G, m.done, 1, a.i); m.done = null; } emit(G, 'machine', { i: a.i }); return true; }
        case 'scrub': { work(2.4, 0.42); const r = G.tool >= 3 ? 1 : 0; for (let b = y - r; b <= y + r; b++) for (let c = x - r; c <= x + r; c++) if (inside(c, b) && (b === y || c === x)) clean(G, at(c, b), 1); emit(G, 'scrub', { i: a.i }); return true; }
        case 'hit': work(HIT[G.obj[a.i].k][1]); hit(G, a.i); return true;
        case 'pick': { p.busy = 0.22; const o = G.obj[a.i]; if (o.k === 'forage') { give(G, o.item, 1, a.i); delete G.obj[a.i]; } else { give(G, 'moonberry', G.rng.int(2, 3), a.i); o.b = 0; o.day = absDay(G) + 3; } emit(G, 'pick', { i: a.i }); return true; }
        case 'harvest': p.busy = 0.2; pickCrop(G, a.i); return true;
        case 'water': {
            work(0.6, 0.26); const l = TOOL[G.tool].water, d = D[p.dir];
            const cells = l === 2 ? [-1, 0, 1].flatMap((b) => [-1, 0, 1].map((c) => [x + c, y + b])) : l === 1 ? [[x, y], [x + d[1], y + d[0]], [x - d[1], y - d[0]]] : [[x, y]];
            for (const [c, b] of cells) { const s = G.soil[at(c, b)]; if (s && !s.w) { s.w = 1; G.stats.watered++; } }
            emit(G, 'water', { cells: cells.map(([c, b]) => at(c, b)) }); return true;
        }
        case 'plant': { work(0.5, 0.2); const c = ITEMS[G.held].crop; if (!take(G, G.held)) return false; G.soil[a.i] = { c, d: 0, w: G.weather === 'clear' ? 0 : 1 }; G.stats.planted++; emit(G, 'plant', { i: a.i, off: !inSeason(G, a.i, c) }); return true; }
        case 'place': {
            const k = G.held; if (!canPlace(G, a.i, k) || !take(G, k)) return false; p.busy = 0.22;
            if (G.obj[a.i]) { if (G.obj[a.i].k === 'forage') give(G, G.obj[a.i].item, 1, a.i); delete G.obj[a.i]; }
            G.placed[a.i] = { k }; G.stats.placed[k] = (G.stats.placed[k] || 0) + 1; emit(G, 'place', { i: a.i, k }); return true;
        }
        case 'lift': { const m = G.placed[a.i]; p.busy = 0.25; if (m.done) give(G, m.done, 1, a.i); delete G.placed[a.i]; give(G, m.k, 1, a.i); emit(G, 'lift', { i: a.i }); return true; }
        case 'dig': { const s = G.soil[a.i]; p.busy = 0.25; if (s.c && s.d === 0) give(G, 'seed_' + s.c, 1, a.i); delete G.soil[a.i]; emit(G, 'lift', { i: a.i }); return true; }
        case 'fish': p.busy = 0.4; p.route = null; G.fish = { i: a.i, t: 1.4 + G.rng() * 3, bite: false }; emit(G, 'cast', { i: a.i }); return true;
        case 'reel': {
            p.busy = 0.4; const f = G.fish; G.fish = null;
            if (!f.bite) { emit(G, 'reel', { early: true }); return true; }
            const h = G.t / 60, pool = Object.keys(FISH).filter((k) => FISH[k].seasons.includes(G.season) && h >= FISH[k].from && h < FISH[k].to);
            let r = G.rng() * pool.reduce((s, k) => s + FISH[k].w, 0), got = pool[0]; for (const k of pool) { r -= FISH[k].w; if (r <= 0) { got = k; break; } }
            G.energy = Math.max(0, G.energy - 1.5); G.stats.fish++; give(G, got, 1); emit(G, 'catch', { item: got }); return true;
        }
        case 'no': p.busy = 0.5; emit(G, 'note', { text: a.why }); return true;
    }
    return false;
}
const FOLK = ['Morning! Or evening. Two moons, who can tell.', 'I dreamed about soup. Real soup. Then it was real!', 'You planted those? They smell like home.', 'My cottage door is teal. I chose it.', 'Did you hear the lake sing last night?', 'I used to be a tax auditor. I have never been happier.', 'The hens follow me. I have done nothing to earn it.', 'Eighty years asleep and I am still tired.', 'There are flowers where the murk was. Actual flowers!', 'If you see my hat, it blew toward the flats.'];

// ------------------------------------------------------------------ commands from the menus. Returns null, or why not.
export function act(G, c) {
    const p = G.player;
    switch (c.type) {
        case 'hold': G.held = c.id; return null;
        case 'cycle': { const b = bar(G), k = Math.max(0, b.indexOf(G.held)); G.held = b[(k + c.d + b.length) % b.length]; return null; }
        case 'goto': return goTo(G, c.x, c.y);
        case 'buy': { const s = shopList(G).find(([id]) => id === c.item), n = c.n || 1; if (!s) return 'Not for sale today.'; if (G.credits < s[1] * n) return 'Not enough credits.'; G.credits -= s[1] * n; G.inv[c.item] = (G.inv[c.item] || 0) + n; G.stats.pip = 1; emit(G, 'buy', { item: c.item, n }); return null; }
        case 'sell': { const n = Math.min(c.n || 1, G.inv[c.item] || 0); if (!n || !ITEMS[c.item].sell) return 'Nothing to sell.'; const v = price(G, c.item) * n; take(G, c.item, n); G.credits += v; G.stats.earned += v; G.today.earned += v; G.stats.pip = 1; emit(G, 'sell', { v }); return null; }
        case 'animal': { const d = ANIMALS[c.k]; if (!G.built.barn) return 'Build the Barn first.'; if (G.animals.length >= barnRoom) return 'The barn is full.'; if (G.credits < d.price) return 'Not enough credits.'; G.credits -= d.price; const used = G.animals.map((a) => a.name), free = d.names.filter((n) => !used.includes(n)); G.animals.push({ k: c.k, name: free.length ? G.rng.pick(free) : `${d.names[0]} ${G.animals.length}`, x: 17.5, y: 42.5, dir: 1, age: 0, love: 30, pet: 0, ready: 0, wait: 0 }); emit(G, 'animal', { k: c.k, name: G.animals.at(-1).name }); return null; }
        case 'craft': { const d = PLACE[c.id] || TOKENS[c.id], n = c.n || 1; if (d.need && !G.built[d.need]) return `Needs ${PROJECTS[d.need].name}.`; const cost = Object.fromEntries(Object.entries(d.cost).map(([k, v]) => [k, v * n])); if (!has(G, cost)) return 'Missing materials.'; pay(G, cost); give(G, c.id, n * (c.id === 'path' ? 2 : 1)); emit(G, 'craft', { id: c.id }); return null; }
        case 'cook': if (!G.built.galley) return 'Build the Galley first.'; if (!has(G, RECIPES[c.id])) return 'Missing ingredients.'; pay(G, RECIPES[c.id]); give(G, c.id); emit(G, 'cook', { id: c.id }); return null;
        case 'upgrade': { const d = TOOL[G.tool + 1]; if (!d) return 'As good as it gets.'; if (!has(G, d.cost)) return 'Missing materials.'; if (G.credits < d.credits) return 'Not enough credits.'; pay(G, d.cost); G.credits -= d.credits; G.tool++; emit(G, 'upgrade', { level: G.tool }); addPts(G, 'tamsin', 20); return null; }
        case 'build': { const d = PROJECTS[c.id]; if (G.built[c.id]) return 'Already built.'; if (G.building) return `The colony is busy with ${PROJECTS[G.building].name}.`; if (c.id === 'dome' && Object.keys(G.built).length < 6) return 'Build at least six other projects first.'; if (!has(G, d.cost)) return 'Missing materials.'; if (G.credits < d.credits) return 'Not enough credits.'; pay(G, d.cost); G.credits -= d.credits; G.building = c.id; emit(G, 'build', { id: c.id }); return null; }
        case 'fill': {
            const m = G.placed[c.i]; if (!m || m.left > 0) return 'Busy.'; if (m.done) { give(G, m.done, 1, c.i); m.done = null; }
            const r = PROCESS[m.k][c.k || 0];
            if (r.in.any) { if (!JAMMABLE.includes(c.item) || (G.inv[c.item] || 0) < r.in.any) return 'Needs two of the same.'; take(G, c.item, r.in.any); } else { if (!has(G, r.in)) return 'Missing ingredients.'; pay(G, r.in); }
            m.out = r.out; m.left = r.min; m.of = r.min; emit(G, 'fill', { i: c.i }); return null;
        }
        case 'order': { const o = G.orders[c.k]; if (!o || (G.inv[o.item] || 0) < o.n) return 'You need more of those.'; take(G, o.item, o.n); G.credits += o.pay; G.stats.earned += o.pay; G.today.earned += o.pay; G.stats.orders++; G.orders.splice(c.k, 1); if (G.people[o.who].met) addPts(G, o.who, 25); emit(G, 'order', { pay: o.pay, who: o.who }); return null; }
        case 'eat': { const f = ITEMS[c.id].food; if (!f) return 'Not food.'; if (G.energy >= ENERGY) return 'You are full of energy already.'; if (!take(G, c.id)) return 'None left.'; G.energy = Math.min(ENERGY, G.energy + f); emit(G, 'eat', { id: c.id }); return null; }
        case 'gift': return gift(G, c.who, c.item);
        case 'talk': talk(G, c.who); return null;
        case 'part': return part(G, c.who);
        case 'wish': if (G.wish === absDay(G)) return 'One wish a day. The fountain needs to think.'; if (G.credits < 10) return 'You need 10 credits to toss in.'; G.credits -= 10; G.wish = absDay(G); for (const w in G.people) if (G.people[w].met && w !== 'pip') addPts(G, w, 4, true); emit(G, 'wish', {}); return null;
        case 'sleep': if (G.scene) return 'Not now.'; dawn(G, false); return null;
        case 'report': G.report = null; return null;
        case 'next': sceneNext(G); return null;
        case 'choose': sceneChoose(G, c.k); return null;
        case 'name': G.name = c.name; return null;
    }
    return 'unknown';
}

/** Tap: walk to the tile and do whatever there is to do there. */
function goTo(G, wx, wy) {
    const p = G.player, x = Math.floor(wx), y = Math.floor(wy); if (!inside(x, y)) return null;
    G.fish = null;
    const px = Math.floor(p.x), py = Math.floor(p.y);
    const lively = (o, r) => Math.hypot(o.x - wx, o.y - 0.5 - wy) < r;
    let t = null;
    if (ITEMS[G.held]?.kind !== 'place') {
        for (const w in G.people) if (present(G, w) && lively(G.people[w], 0.85)) t = { kind: 'talk', who: w };
        if (!t) G.folk.forEach((f, k) => { if (lively(f, 0.8)) t = { kind: 'folk', k }; });
        if (!t) G.animals.forEach((a, k) => { if (lively(a, 0.95)) t = { kind: 'animal', k }; });
    }
    if (t) { p.target = t; chase(G); return null; }
    let b = buildingAt(G, x, y);
    // the painted building stands taller than its footprint
    if (!b) for (const dy of [1, 2]) { const u = inside(x, y + dy) && buildingAt(G, x, y + dy); if (u && !actionAt(G, at(x, y))) b = u; }
    if (b) {
        const d = door(b.startsWith('cottage') ? COTTAGES[+b.slice(7)] : BUILDINGS[b]);
        p.route = px === d.x && py === d.y ? [] : route(G, px, py, d.x, d.y); p.target = p.route && !b.startsWith('cottage') ? { kind: 'open', b, i: at(d.x, d.y - 1) } : null;
        if (!p.route) emit(G, 'note', { text: 'No way through.' });
        return null;
    }
    const a = actionAt(G, at(x, y));
    if (a) {
        const close = Math.abs(x + 0.5 - p.x) < 1.5 && Math.abs(y + 0.5 - p.y) < 1.5;
        p.route = close && !(a.kind === 'place' && px === x && py === y) ? [] : route(G, px, py, x, y, true);
        if (!p.route && !solid(G, x, y)) p.route = route(G, px, py, x, y);
        p.target = p.route ? { ...a, again: ['hit', 'scrub'].includes(a.kind) } : null;
        if (!p.route) emit(G, 'note', { text: 'No way through. Clear a path?' });
        return null;
    }
    p.target = null; p.route = route(G, px, py, x, y) || route(G, px, py, x, y, true);
    return null;
}
function chase(G) {
    const p = G.player, t = p.target, o = t.kind === 'talk' ? G.people[t.who] : t.kind === 'folk' ? G.folk[t.k] : G.animals[t.k];
    if (!o) { p.target = null; return; }
    if (Math.hypot(o.x - p.x, o.y - p.y) < 1.45) { p.route = []; return; }
    p.route = route(G, Math.floor(p.x), Math.floor(p.y), Math.floor(o.x), Math.floor(o.y), true) || null; if (!p.route) p.target = null;
}

// ------------------------------------------------------------------ time
export const paused = (G) => !!(G.scene || G.report);
/** One fixed step. inp: { x, y, a: pressed, hold: held down, clock: day speed } */
export function step(G, inp, dt) {
    if (!G.scene && !G.report && G.queue.length) startScene(G, G.queue.shift());
    if (paused(G)) return;
    movePlayer(G, inp, dt);
    if (paused(G)) return;
    stepPeople(G, dt); stepAnimals(G, dt);
    if (G.fish) { const f = G.fish; f.t -= dt; if (f.t <= 0) { if (f.bite) { G.fish = null; emit(G, 'reel', { missed: true }); } else { f.bite = true; f.t = 1.1; emit(G, 'bite', { i: f.i }); } } }
    G.sec += dt * (inp.clock ?? 1);
    while (G.sec >= MINUTE) {
        G.sec -= MINUTE; G.t++; minute(G);
        if (G.t === 18 * 60 && G.day === SEASON_DAYS) queueScene(G, 'fest_' + FESTIVALS[G.season].id);
        if (G.t === 23 * 60) emit(G, 'late', {});
        if (G.t >= DAY_END) { dawn(G, true); return; }
    }
    if ((G.tick = (G.tick || 0) + 1) % 30 === 0) goals(G);
}
export function goals(G) {
    for (const g of GOALS) if (!G.goals[g.id] && g.test(G)) {
        G.goals[g.id] = 1; if (g.credits) G.credits += g.credits; for (const k in g.give || {}) give(G, k, g.give[k], null, true);
        emit(G, 'goal', { id: g.id }); break;
    }
}
export const goal = (G) => GOALS.find((g) => !G.goals[g.id]) || null;
/** 0..5: how the colony is doing. */
export function rank(G) {
    const s = Object.keys(G.built).length * 10 + G.bloom * 40 + Math.min(100, charm(G)) * 0.35 + Object.values(G.people).reduce((a, p) => a + p.pts, 0) / 250;
    return Math.min(5, [20, 45, 75, 105, 140].filter((n) => s >= n).length);
}
export const RANKS = ['Campsite', 'Outpost', 'Hamlet', 'Village', 'Township', 'Home'];

function movePlayer(G, inp, dt) {
    const p = G.player; p.busy = Math.max(0, p.busy - dt);
    let mx = inp.x, my = inp.y; const l = Math.hypot(mx, my);
    if (l > 0.15) { if (l > 1) { mx /= l; my /= l; } p.route = null; p.target = null; if (G.fish) { G.fish = null; emit(G, 'reel', { early: true }); } } else {
        mx = my = 0;
        if (p.route?.length && p.busy <= 0) {
            const [tx, ty] = xy(p.route[0]), dx = tx + 0.5 - p.x, dy = ty + 0.5 - p.y, d = Math.hypot(dx, dy);
            if (d < 0.12) p.route.shift(); else { const k = Math.min(1, d / (SPEED * dt)); mx = dx / d * k; my = dy / d * k; }
        } else if (p.target && p.busy <= 0) {
            const t = p.target;
            if (t.i == null) { chase(G); if (p.target && !p.route?.length) { p.target = null; const o = t.kind === 'talk' ? G.people[t.who] : t.kind === 'folk' ? G.folk[t.k] : G.animals[t.k]; face(p, o); perform(G, t); } return; }
            if (t.kind === 'open') { p.target = null; perform(G, t); return; }
            const a = actionAt(G, t.i);
            if (a && a.kind === t.kind) perform(G, a);
            if (!t.again || !a || a.kind !== t.kind || !(G.obj[t.i] || G.murk[t.i])) p.target = null;
        }
    }
    p.moving = false;
    if ((mx || my) && p.busy <= 0.12) {
        const i = at(Math.floor(p.x), Math.floor(p.y)), pv = ground(G.seed)[i] === GR.paved || G.placed[i]?.k === 'path';
        const v = SPEED * (G.murk[i] ? 0.55 : pv ? 1.15 : 1) * dt, ox = p.x, oy = p.y;
        if (free(G, p.x + mx * v, p.y, p.x, p.y)) p.x += mx * v; else if (!my || Math.abs(my) < 0.3) slip(G, p, 'y', mx * v, v);
        if (free(G, p.x, p.y + my * v, p.x, p.y)) p.y += my * v; else if (!mx || Math.abs(mx) < 0.3) slip(G, p, 'x', my * v, v);
        p.dir = Math.abs(mx) > Math.abs(my) * 0.9 ? (mx > 0 ? 'e' : 'w') : my > 0 ? 's' : 'n';
        p.moving = Math.hypot(p.x - ox, p.y - oy) > v * 0.2;
        if (!p.moving && p.route) p.route = null;
    }
    if ((inp.a || inp.hold) && p.busy <= 0) { const f = focus(G); if (f && (inp.a || !['open', 'machine', 'talk', 'folk', 'no', 'reel', 'fish', 'animal'].includes(f.kind))) { p.route = null; p.target = null; perform(G, f); } }
}
const face = (p, o) => { const dx = o.x - p.x, dy = o.y - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; };
/** Free to stand there; a body that is already stuck in something may always leave. */
function free(G, x, y, ox, oy) {
    const hx = Math.floor(ox), hy = Math.floor(oy);
    for (const [a, b] of [[-RADIUS, -RADIUS], [RADIUS, -RADIUS], [-RADIUS, RADIUS * 0.6], [RADIUS, RADIUS * 0.6]]) { const cx = Math.floor(x + a), cy = Math.floor(y + b); if ((cx !== hx || cy !== hy) && solid(G, cx, cy)) return false; }
    return true;
}
/** Round a corner instead of sticking to it. */
function slip(G, p, axis, d, v) {
    const c = Math.floor(p[axis]) + 0.5, off = c - p[axis]; if (Math.abs(off) < 0.02 || Math.abs(off) > 0.42) return;
    const s = Math.sign(off) * Math.min(Math.abs(off), v * 0.7);
    const ax = axis === 'y' ? Math.floor(p.x + Math.sign(d) * 0.6) : Math.floor(p.x), ay = axis === 'y' ? Math.floor(p.y) : Math.floor(p.y + Math.sign(d) * 0.6);
    if (!solid(G, ax, ay)) p[axis] += s;
}

function stepAnimals(G, dt) {
    for (const a of G.animals) {
        if (a.wait2 > 0) { a.wait2 -= dt; a.moving = false; continue; }
        if (a.tx == null) { a.wait2 = 1 + G.rng() * 5; a.tx = G.rng.range(PASTURE.x0 + 1, PASTURE.x1); a.ty = G.rng.range(PASTURE.y0 + 1, PASTURE.y1); const l = Math.hypot(a.tx - a.x, a.ty - a.y); if (l > 3) { a.tx = a.x + (a.tx - a.x) * 3 / l; a.ty = a.y + (a.ty - a.y) * 3 / l; } continue; }
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), v = (a.k === 'hen' ? 1.1 : 0.6) * dt;
        if (d < 0.1 || solid(G, Math.floor(a.x + dx / d * 0.4), Math.floor(a.y + dy / d * 0.4))) { a.tx = null; a.moving = false; continue; }
        a.x += dx / d * v; a.y += dy / d * v; a.moving = true; if (Math.abs(dx) > 0.1) a.dir = dx > 0 ? 1 : -1;
    }
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, murk, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, murk: Array.from(murk).join(''), rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, murk, ...rest } = JSON.parse(JSON.stringify(d));
    const G = { ...rest, murk: Uint8Array.from(murk, Number), rng: makeRng(0), events: [] };
    if (G.murk.length !== W * H) throw new Error('bad save');
    G.rng.setState(rngState);
    return G;
}
export { isUp, cottages };
