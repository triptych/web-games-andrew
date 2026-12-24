// What time does: machines by the minute, and everything that happens overnight. Pure.
import { W, H, DAY_START, SEASON_DAYS, ENERGY } from '../config.js';
import { CROPS, ANIMALS, PLACE, PROCESS, ITEMS, PROJECTS, SEASONS } from './data.js';
import { at, xy, inside, ground, GR, solid, reserved, PASTURE, START } from './world.js';
import { give, emit, pickCrop, absDay } from './game.js';
import { PEOPLE, ROMANCE } from './story/cast.js';
import { queueScene, addPts } from './people.js';

const around = (i, r, fn) => { const [x, y] = xy(i); for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (inside(a, b)) fn(at(a, b), a, b); };

export function power(G) {
    let make = 3, use = 0;
    for (const p of Object.values(G.placed)) { const w = PLACE[p.k].power || 0; if (w > 0) make += w; else use -= w; }
    return { make, use, ratio: use ? Math.min(1, make / use) : 1 };
}
export function charm(G) {
    const n = {}; let c = 0;
    for (const p of Object.values(G.placed)) { const v = PLACE[p.k].charm; if (!v) continue; n[p.k] = (n[p.k] || 0) + 1; c += v / (1 + n[p.k] * 0.08); }
    return Math.round(c);
}
export function setBloom(G) { let s = 0; for (let i = 0; i < G.murk.length; i++) s += G.murk[i]; G.bloom = G.murk0 ? 1 - s / G.murk0 : 1; }

/** Clean one tile by n. Buried logs come up here. */
export function clean(G, i, n) {
    if (!G.murk[i]) return false;
    G.murk[i] = Math.max(0, G.murk[i] - n);
    if (!G.murk[i]) {
        G.stats.scrubbed++;
        emit(G, 'clean', { i });
        const k = G.logAt.indexOf(i);
        if (k >= 0) { G.logAt[k] = -1; const nth = G.logs; G.logs++; emit(G, 'log', { i, nth }); queueScene(G, 'log' + nth); }
        else if (G.rng() < 0.09) give(G, 'scrap', 1, i);
    }
    setBloom(G);
    return true;
}

export const recipeFor = (k, inv) => { for (const r of PROCESS[k] || []) if (Object.entries(r.in).every(([id, n]) => id === 'any' || (inv[id] || 0) >= n)) return r; return null; };

/** One game minute of every machine. */
export function minute(G) {
    const P = power(G).ratio;
    for (const key in G.placed) {
        const p = G.placed[key], d = PLACE[p.k], i = +key;
        if (p.left > 0) { p.left--; if (p.left <= 0) { p.left = 0; p.done = p.out; p.out = null; emit(G, 'ding', { i, item: p.done }); } continue; }
        if (!(d.power < 0) || P <= 0) continue;
        p.t = (p.t || 0) + P;
        if (p.k === 'scrubber' && p.t >= 30) { p.t = 0; dirtiest(G, i, d.r, 1, 1); }
        else if (p.k === 'scrubber2' && p.t >= 9) { p.t = 0; dirtiest(G, i, d.r, 2, 2); }
        else if (p.k === 'harvester' && p.t >= 6) { p.t = 0; let got = false; around(i, d.r, (j) => { if (!got && G.soil[j]?.c && ripe(G, G.soil[j])) { got = true; pickCrop(G, j, true); } }); }
        else if (p.k === 'sawbot' && p.t >= 35) { p.t = 0; let tree = false; around(i, d.r, (j) => { if (G.obj[j]?.k === 'tree') tree = true; }); if (tree) give(G, 'wood', 1, i, true); }
        else if (p.k === 'drill' && p.t >= 45) { p.t = 0; if (ground(G.seed)[i] === GR.rock) { const r = G.rng(); give(G, r < 0.55 ? 'stone' : r < 0.82 ? 'copper' : r < 0.94 ? 'cobalt' : 'crystal', 1, i, true); } }
    }
}
function dirtiest(G, i, r, max, n) {
    const [x, y] = xy(i); let best = -1, bd = 1e9;
    around(i, r, (j, a, b) => { const m = G.murk[j], dd = (a - x) ** 2 + (b - y) ** 2; if (m && m <= max && dd <= (r + 0.5) ** 2 && dd < bd) { bd = dd; best = j; } });
    if (best >= 0) clean(G, best, n);
}

export const need = (G, c) => Math.max(1, CROPS[c].days - (G.built.lab ? 1 : 0));
export const ripe = (G, s) => s.c && s.d >= need(G, s.c);
export function inSeason(G, i, c) {
    if (CROPS[c].seasons.includes(G.season)) return true;
    let lit = false; around(i, PLACE.warmlamp.r, (j) => { if (G.placed[j]?.k === 'warmlamp') lit = true; }); return lit;
}

export function makeOrder(G) {
    const r = G.rng, who = r.pick(Object.keys(PEOPLE).filter((w) => w !== 'pip' && present(G, w)));
    const pool = Object.keys(ITEMS).filter((k) => {
        const it = ITEMS[k];
        if (it.kind === 'crop') return CROPS[k].seasons.includes(G.season);
        if (it.kind === 'forage') return it.season == null || it.season === G.season;
        return ['wood', 'stone', 'fiber'].includes(k) || (['fish', 'animal', 'artisan', 'meal', 'mineral'].includes(it.kind) && G.found[k]);
    });
    const item = r.pick(pool), it = ITEMS[item], n = Math.max(1, Math.min(it.kind === 'material' ? 15 : 6, Math.round((60 + r() * 120 + absDay(G) * 3) / Math.max(8, it.sell))));
    return { who, item, n, pay: Math.round((it.sell * n * 1.6 + 30) / 5) * 5, days: 4 };
}
export const present = (G, w) => { const p = PEOPLE[w].arrives; return !p || !!G.built[p]; };

/** Everything between going to bed and six in the morning. */
export function dawn(G, tired) {
    const r = G.rng, rep = { got: {}, notes: [], earned: G.today.earned };
    // machines work through the night
    let mins = Math.max(0, 24 * 60 - G.t) + DAY_START;
    const before = { ...G.inv };
    while (mins-- > 0) minute(G);
    G.day++; G.stats.days++; G.today = { earned: 0 };
    if (G.day > SEASON_DAYS) { G.day = 1; G.season++; if (G.season > 3) { G.season = 0; G.year++; } emit(G, 'season', { season: G.season }); rep.notes.push(`${SEASONS[G.season]} begins.`); }
    G.t = DAY_START;
    G.energy = tired ? ENERGY * 0.75 : ENERGY;

    // growth: yesterday's water counts
    for (const k in G.soil) { const s = G.soil[k]; if (s.c && s.w && !ripe(G, s) && inSeason(G, +k, s.c)) s.d++; s.w = 0; }
    // weather, then whatever waters by itself
    G.weather = G.tomorrow === 'clear' || G.day === SEASON_DAYS ? 'clear' : G.season === 3 ? 'snow' : 'rain';
    G.tomorrow = r() < 0.26 ? 'rain' : 'clear';
    if (G.weather !== 'clear') for (const k in G.soil) G.soil[k].w = 1;
    const P = power(G).ratio;
    for (const k in G.placed) {
        const p = G.placed[k], d = PLACE[p.k];
        if ((p.k === 'sprinkler' || p.k === 'raindrone') && (P >= 1 || r() < P)) around(+k, d.r, (j) => { if (G.soil[j]) G.soil[j].w = 1; });
    }
    // animals
    const winter = G.season === 3; let fed = 0, hungry = 0;
    for (const a of G.animals) {
        a.age++; const d = ANIMALS[a.k];
        let ate = !winter;
        if (winter) { if ((G.inv.fiber || 0) > 0) { G.inv.fiber--; fed++; ate = true; } else hungry++; }
        a.love = Math.max(0, Math.min(100, a.love + (a.pet ? 6 : -2) + (ate ? 0 : -6)));
        a.pet = 0;
        if (ate && a.age >= d.grow) { a.wait = (a.wait || 0) + 1; if (a.wait >= d.every && !a.ready) { a.ready = 1; a.wait = 0; } }
    }
    if (fed) rep.notes.push(`The animals ate ${fed} Reed Fibre.`);
    if (hungry) rep.notes.push(`${hungry} of the animals went without fodder. Reed Fibre keeps them fed in Longnight.`);
    for (const k in G.placed) if (G.placed[k].k === 'milker' && P > 0) { const [mx, my] = xy(+k); for (const a of G.animals) if (a.ready && Math.hypot(a.x - mx, a.y - my) <= PLACE.milker.r) collect(G, a, true); }

    // the project the colony was building
    if (G.building) {
        const id = G.building, p = PROJECTS[id]; G.building = null; G.built[id] = absDay(G); G.pop += p.pop;
        shoveOut(G); emit(G, 'built', { id }); rep.notes.push(`${p.name} is finished!`); queueScene(G, 'built_' + id);
    }
    // things grow back
    for (let q = G.regrow.length - 1; q >= 0; q--) {
        const g = G.regrow[q]; if (absDay(G) < g.day) continue;
        const [x, y] = xy(g.i);
        if (G.murk[g.i] || G.obj[g.i] || G.placed[g.i] || G.soil[g.i] || reserved(x, y) || (Math.abs(x - G.player.x) < 2 && Math.abs(y - G.player.y) < 2)) { if (G.placed[g.i] || G.soil[g.i]) G.regrow.splice(q, 1); continue; }
        G.obj[g.i] = g.o; G.regrow.splice(q, 1);
    }
    for (const k in G.obj) { const o = G.obj[k]; if (o.k === 'bush' && !o.b && absDay(G) >= o.day) o.b = 1; if (o.k === 'forage' && absDay(G) - o.day > 4) delete G.obj[k]; }
    forage(G, 4 + Math.round(G.bloom * 6));
    // orders
    for (const o of G.orders) o.days--;
    G.orders = G.orders.filter((o) => o.days > 0);
    while (G.orders.length < 3) G.orders.push(makeOrder(G));
    // people
    for (const w in G.people) { G.people[w].talked = 0; G.people[w].gifted = 0; }
    if (G.married) {
        addPts(G, G.married, 6, true); let n = 0;
        for (const k in G.soil) if (G.soil[k].c && !G.soil[k].w && n < 14) { G.soil[k].w = 1; n++; }
        for (const a of G.animals) a.love = Math.min(100, a.love + 3);
        const name = PEOPLE[G.married].name; rep.notes.push(n ? `${name} was up first and watered ${n} plants.` : `${name} left breakfast on the table.`);
        if (r() < 0.3) { const m = r.pick(['flatbread', 'salad', 'omelette', 'cocoa']); give(G, m, 1, null, true); }
    }
    if (G.weddingDay && absDay(G) >= G.weddingDay && !G.married) queueScene(G, 'wed_' + G.partner);
    for (const w of ROMANCE) if (present(G, w) && !G.flags['came_' + w]) G.flags['came_' + w] = 1;
    if (G.day === SEASON_DAYS) rep.notes.push('A festival tonight! It starts at 18:00, wherever you are.');
    if (G.weather === 'rain') rep.notes.push('Rain. The crops are watered.');
    for (const k in G.inv) { const n = G.inv[k] - (before[k] || 0); if (n > 0) rep.got[k] = n; }
    G.report = rep;
    Object.assign(G.player, { x: START.x, y: START.y, dir: 's', route: null, target: null });
    emit(G, 'morning', {});
}

export function collect(G, a, quiet) {
    const d = ANIMALS[a.k]; a.ready = 0;
    give(G, d.good, a.love > 60 && G.rng() < 0.5 ? 2 : 1, at(Math.floor(a.x), Math.floor(a.y)), quiet);
}

export function forage(G, n) {
    const g = ground(G.seed), kinds = ['pinkcap', 'sunpetal', 'copperleaf', 'snowbell'];
    let have = 0; for (const k in G.obj) if (G.obj[k].k === 'forage') have++;
    for (let t = 0; t < 400 && n > 0 && have < 24; t++) {
        const x = G.rng.int(3, W - 4), y = G.rng.int(4, H - 5), i = at(x, y);
        if (G.murk[i] || G.obj[i] || G.placed[i] || G.soil[i] || reserved(x, y) || solid(G, x, y)) continue;
        if (g[i] === GR.sand) G.obj[i] = { k: 'forage', item: 'shell', day: absDay(G) };
        else if (g[i] === GR.grass) G.obj[i] = { k: 'forage', item: kinds[G.season], day: absDay(G) };
        else if (g[i] === GR.rock && G.rng() < 0.25) G.obj[i] = { k: 'forage', item: 'crystal', day: absDay(G) };
        else continue;
        n--; have++;
    }
}
/** A new building must not close on anybody's head, or on a machine. */
function shoveOut(G) {
    for (const k in G.obj) { const [x, y] = xy(+k); if (reserved(x, y)) delete G.obj[k]; }
    for (const p of Object.values(G.people)) if (solid(G, Math.floor(p.x), Math.floor(p.y))) { p.x = 41.5; p.y = 21.5; p.route = null; }
    for (const p of G.folk) if (solid(G, Math.floor(p.x), Math.floor(p.y))) { p.x = 41.5; p.y = 21.5; p.route = null; }
}
export { PASTURE };
