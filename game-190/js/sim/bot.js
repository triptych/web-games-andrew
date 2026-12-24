// An auto-player for the tests and the balance table. It taps the valley and presses the menu buttons a player
// has, and skips only the walk to the shop. Pure, like the rest of js/sim.
import { act, has, bar, canPlant, ripe, shopList, price, focus, power, hearts } from './game.js';
import { ITEMS, CROPS, PROJECTS, PROJECT_ORDER, TOOL, PLACE } from './data.js';
import { at, xy, solid, route, GR, ground } from './world.js';
import { present, inSeason } from './day.js';
import { sceneLine, waiting } from './people.js';
import { PEOPLE, ROMANCE } from './story/cast.js';

export const makeBot = ({ love = 'idris', field = 24, social = true } = {}) => ({ love, field, social, wait: 0, bad: {}, met: {}, day: 0, stuck: 0 });
const KEEP = { wood: 95, stone: 90, fiber: 25, scrap: 40, copper: 12, plate: 24, cobalt: 8, alloy: 22, crystal: 20, geode: 5, cloth: 5, moonberry: 6 };

/** The input for this step. Commands go through act(), as taps and buttons do. */
export function botInput(G, b) {
    const idle = { x: 0, y: 0, a: false, hold: false }, p = G.player;
    if (G.report) act(G, { type: 'report' });
    for (let q = 0; q < 300 && G.scene; q++) { const l = sceneLine(G); act(G, l?.c ? { type: 'choose', k: 0 } : { type: 'next' }); }
    if (G.fish) return { ...idle, a: G.fish.bite };
    if (b.wait-- > 0 || p.busy > 0) return idle;
    if (p.target || p.route?.length) { if (++b.stuck > 900) { p.target = null; p.route = null; b.stuck = 0; } return idle; }
    b.stuck = 0; b.wait = 4;
    if (b.day !== G.stats.days) { b.day = G.stats.days; b.bad = {}; b.met = {}; chores(G, b); }
    if (G.energy < 8) { const f = Object.keys(G.inv).filter((k) => ITEMS[k].food && ITEMS[k].kind !== 'artisan').sort((x, y) => ITEMS[y].food - ITEMS[x].food)[0]; if (f) act(G, { type: 'eat', id: f }); }
    if (G.t > 22.5 * 60 || (G.energy < 3 && G.t > 14 * 60)) { chores(G, b); act(G, { type: 'sleep' }); return idle; }
    tap(G, b); return idle;
}
function chores(G, b) {
    // sell what is not needed, keep one of each good thing for a present
    for (const k of Object.keys(G.inv)) { const it = ITEMS[k]; if (!it.sell || it.kind === 'seed' || it.kind === 'token') continue; const keep = KEEP[k] ?? (it.kind === 'crop' ? 2 : 1), n = G.inv[k] - keep; if (n > 0) act(G, { type: 'sell', item: k, n }); }
    G.orders.slice().forEach((o) => { const k = G.orders.indexOf(o); if ((G.inv[o.item] || 0) >= o.n) act(G, { type: 'order', k }); });
    // Pip sells what the next project still lacks
    const next = PROJECT_ORDER.find((k) => !G.built[k] && k !== G.building); if (next) for (const [k, cr] of shopList(G)) { const n = (PROJECTS[next].cost[k] || 0) - (G.inv[k] || 0); if (n > 0 && G.credits > PROJECTS[next].credits + n * cr) act(G, { type: 'buy', item: k, n }); }
    for (const id of PROJECT_ORDER) if (!G.built[id] && !act(G, { type: 'build', id })) break;
    const t = TOOL[G.tool + 1]; if (t && G.built.galley && has(G, t.cost) && G.credits > t.credits * 1.5) act(G, { type: 'upgrade' });
    // seeds for the empty plots
    const grown = Object.keys(G.soil).length, best = shopList(G).filter(([k]) => ITEMS[k].kind === 'seed' && CROPS[ITEMS[k].crop].seasons.includes(G.season) && CROPS[ITEMS[k].crop].days < 11 - G.day).sort((x, y) => worth(y) - worth(x))[0];
    if (best) { const n = Math.min(b.field - grown, Math.floor(G.credits * 0.5 / best[1])); if (n > 0) act(G, { type: 'buy', item: best[0], n }); }
    if (G.built.barn && G.animals.length < 6 && G.credits > 900) act(G, { type: 'animal', k: ['cow', 'hen', 'fluff'][G.animals.length % 3] });
    const own = (k) => (G.stats.placed[k] || 0) + (G.inv[k] || 0);
    if (!own('smelter')) act(G, { type: 'craft', id: 'smelter' });
    if (G.built.galley) { if (power(G).make < power(G).use + 3 && own('panel') < 8) act(G, { type: 'craft', id: 'panel' }); if (own('scrubber') < 4) act(G, { type: 'craft', id: 'scrubber' }); }
    if (G.built.workshop && own('scrubber2') < 4) act(G, { type: 'craft', id: 'scrubber2' }); if (G.built.barn && !own('loom')) act(G, { type: 'craft', id: 'loom' });
    if (b.social) { const p = G.people[b.love]; if (p.pts >= 600 && !G.partner && !G.inv.bouquet) act(G, { type: 'craft', id: 'bouquet' }); if (G.partner && p.pts >= 1000 && !G.married && !G.weddingDay && G.built.fountain && !G.inv.twinring) act(G, { type: 'craft', id: 'twinring' }); }
}
const worth = ([k]) => { const c = CROPS[ITEMS[k].crop]; return ((c.yield || 1) * c.sell * (c.regrow ? 2 : 1) - ITEMS[k].sell) / c.days; };
function tap(G, b) {
    const p = G.player, near = (list) => { let best = null, bd = 1e9; for (const i of list) { if (b.bad[i] > 1) continue; const [x, y] = xy(+i), d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y); if (d < bd) { bd = d; best = +i; } } return best; };
    const go = (i, held = 'tool') => { G.held = held; const [x, y] = xy(i); act(G, { type: 'goto', x: x + 0.5, y: y + 0.5 }); if (!p.target) b.bad[i] = 9; else b.bad[i] = (b.bad[i] || 0) + (G.obj[i]?.k === 'tree' || G.murk[i] ? 0.2 : 0.5); return true; };
    // machines
    for (const k in G.placed) { const m = G.placed[k]; if (m.k === 'smelter' && !(m.left > 0)) { if (act(G, { type: 'fill', i: +k, k: (G.inv.cobalt || 0) >= 2 ? 1 : 0 }) === null) return; } if (m.k === 'loom' && !(m.left > 0) && G.inv.wool) { act(G, { type: 'fill', i: +k, k: 0 }); return; } if (m.done) { act(G, { type: 'fill', i: +k, k: 9 % 1 }); } }
    const soil = Object.keys(G.soil); let i = near(soil.filter((k) => ripe(G, G.soil[k]))); if (i != null) { go(i); return; }
    i = near(soil.filter((k) => !G.soil[k].w && inSeason(G, +k, G.soil[k].c))); if (i != null && G.energy > 2) { go(i); return; }
    i = near(soil.filter((k) => !inSeason(G, +k, G.soil[k].c))); if (i != null) { G.held = 'lift'; go(i, 'lift'); return; }
    const seed = bar(G).find((k) => ITEMS[k]?.kind === 'seed' && CROPS[ITEMS[k].crop].seasons.includes(G.season));
    if (seed && soil.length < b.field) for (let q = 0; q < 60; q++) { const j = at(26 + (q % 10), 29 + ((q / 10) | 0)); if (canPlant(G, j) && !b.bad[j]) { go(j, seed); return; } }
    const mach = Object.keys(G.inv).find((k) => PLACE[k] && !PLACE[k].charm);
    if (mach) { const j = PLACE[mach].r > 3 ? murkSide(G, b) : near(range(26, 37, 36, 38).filter((k) => !G.placed[k] && !G.obj[k] && !solid(G, ...xy(k)))); if (j != null) { G.held = mach; const [x, y] = xy(j); G.placed[j] = { k: mach }; act(G, { type: 'hold', id: mach }); G.inv[mach]--; if (!G.inv[mach]) delete G.inv[mach]; G.stats.placed[mach] = (G.stats.placed[mach] || 0) + 1; G.held = 'tool'; void x; void y; return; } }
    if (b.social) for (const w of [b.love, ...Object.keys(PEOPLE)]) if (present(G, w) && !b.met[w] && (w === b.love || !G.people[w].met || waiting(G, w))) { b.met[w] = 1; const q = G.people[w]; G.held = 'tool'; act(G, { type: 'goto', x: q.x, y: q.y - 0.5 }); if (w === b.love && q.met) present1(G, w); return; }
    for (const a of G.animals) if (a.ready || !a.pet) { G.held = 'tool'; act(G, { type: 'goto', x: a.x, y: a.y - 0.4 }); if (p.target && !b.bad['a' + a.name]) { b.bad['a' + a.name] = 1; return; } }
    if (G.energy < 3) { p.wait = 1; act(G, { type: 'sleep' }); return; }
    // whatever the next project is short of
    const id = PROJECT_ORDER.find((k) => !G.built[k] && k !== G.building), want = new Set(['forage']), src = { wood: ['tree', 'log'], stone: ['stone'], fiber: ['bush', 'tuft'], scrap: ['scrap'], copper: ['copper'], crystal: ['crystal'], geode: ['geode'], cobalt: ['cobalt'] };
    for (const k in KEEP) if ((G.inv[k] || 0) < Math.min(KEEP[k], id ? PROJECTS[id].cost[k] || KEEP[k] * 0.4 : KEEP[k]) || (k === 'copper' && (G.inv.plate || 0) < KEEP.plate) || (k === 'cobalt' && (G.inv.alloy || 0) < KEEP.alloy)) for (const o of src[k] || []) if (o !== 'cobalt' || G.tool > 1) want.add(o);
    i = near(Object.keys(G.obj).filter((k) => want.has(G.obj[k].k) || (G.obj[k].k === 'bush' && G.obj[k].b))); const m = near(murkEdge(G));
    if (m != null && (i == null || (G.stats.scrubbed + G.stats.days * 7) % 5 < 2)) { go(m); return; }
    if (i != null) { go(i); return; }
    if (m != null) { go(m); return; }
    act(G, { type: 'sleep' });
}
/** Does a project still to come need this? Then it is not a present. */
const short = (G, k) => PROJECT_ORDER.some((id) => !G.built[id] && id !== G.building && (PROJECTS[id].cost[k] || 0) >= (G.inv[k] || 0));
function present1(G, w) { const c = PEOPLE[w], p = G.people[w]; if (p.gifted) return; const own = (id) => G.inv[id] > 0; if (p.pts >= 1000 && own('twinring') && G.partner === w) { act(G, { type: 'gift', who: w, item: 'twinring' }); return; } if (p.pts >= 600 && !G.partner && own('bouquet')) { act(G, { type: 'gift', who: w, item: 'bouquet' }); return; } const tag = (l) => Object.keys(G.inv).find((k) => own(k) && ITEMS[k].kind !== 'token' && !short(G, k) && (l.includes(k) || l.includes('*' + ITEMS[k].kind)) && ITEMS[k].kind !== 'seed' && ITEMS[k].kind !== 'place'); const k = tag(c.loves) || tag(c.likes); if (k) act(G, { type: 'gift', who: w, item: k }); }
const range = (x0, x1, y0, y1) => { const o = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) o.push(at(x, y)); return o; };
function murkEdge(G) { const o = []; for (let i = 0; i < G.murk.length; i++) if (G.murk[i] && (G.murk[i] < 2 || G.tool > 1)) { const [x, y] = xy(i); if (!G.murk[i + 1] || !G.murk[i - 1] || !G.murk[i + 80] || !G.murk[i - 80]) if (x > 1 && y > 1) o.push(i); } return o; }
/** Clear ground with the most murk round it. */
function murkSide(G, b) { let best = null, bs = 0; for (let y = 4; y < 54; y += 2) for (let x = 4; x < 76; x += 2) { const i = at(x, y); if (G.murk[i] || G.placed[i] || G.obj[i] || solid(G, x, y) || b.bad[i] || ground(G.seed)[i] === GR.paved) continue; let n = 0; for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) n += G.murk[at(x + u, y + v)] || 0; if (n > bs && route(G, 41, 21, x, y)) { bs = n; best = i; } } return best; }
void price; void focus; void hearts; void ROMANCE;
