// An auto-player. It uses the same act() as the player, so it proves the game can be finished and sets the difficulty.
// skill 1 plans well and aims its pies; 0.5 is a relaxed first-timer who forgets abilities and builds slowly.

import { BUILDINGS, TOWERS, JOBS, IDEAS, ideaCost, DECOS } from './data.js';
import { MAPS, road, toRoad } from './maps.js';
import { act, padTaken, season } from './game.js';
import { buildBlock, buildCost, recruitCost, popCap, slots, workersAt, has, trade, cap } from './village.js';
import { upgradeCost } from './raid.js';
import { GOALS } from './goals.js';

export const makeBot = ({ skill = 1 } = {}) => ({ skill, wait: 0, rest: 0, lost: 0 });

/** How much road a stump can see: good spots are near bends. */
const seen = new Map();
export function padScore(s, i, range = 250) {
    const k = `${s}:${i}:${range}`;
    if (!seen.has(k)) { const [x, y] = MAPS[s].pads[i]; seen.set(k, road(s).pts.filter((p) => Math.hypot(p[0] - x, p[1] - y) < range).length); }
    return seen.get(k);
}
const WANT = ['turnip', 'turnip', 'mud', 'bees', 'turnip', 'harp', 'bees', 'pie', 'pie', 'zap', 'frog', 'drum', 'zap', 'bees', 'zap', 'pie'];

/** Call every so often with the seconds since the last call. */
export function botPlay(G, bot, dt) {
    bot.wait -= dt;
    if (G.R) {
        if (bot.skill < 0.6 && Math.floor(G.t) % 3) return;
        const F = G.R.foes;
        if (F.length >= 3 || F.some((f) => f.d > road(season(G)).len * 0.65)) {
            let best = null, n = 0;
            for (const f of F) { const c = F.filter((o) => Math.hypot(o.x - f.x, o.y - f.y) < 180).reduce((a, o) => a + Math.min(1, o.hp / o.max) + (o.d > 3000 ? 1 : 0), 0); if (c > n) { n = c; best = f; } }
            if (best && n >= 2) act(G, { t: 'ability', a: 'pie', x: best.x, y: best.y });
            if (F.length >= 6 || G.R.hearts < G.R.max * 0.6) { act(G, { t: 'ability', a: 'drum' }); act(G, { t: 'ability', a: 'lull' }); }
        }
    }
    if (bot.wait > 0) return;
    bot.wait = bot.skill >= 1 ? 1 : 3;
    while (GOALS[G.goal]?.done(G)) if (act(G, { t: 'goal' }) !== true) break;

    // defenders first: fill the best stumps, then train whoever sees the most road
    const s = season(G);
    const free = MAPS[s].pads.map((_, i) => i).filter((i) => !padTaken(G, i)).sort((a, b) => padScore(s, b) - padScore(s, a));
    if (free.length) {
        const have = {};
        for (const t of G.towers) have[t.kind] = (have[t.kind] || 0) + 1;
        const need = {};
        for (const k of WANT) {
            if (G.cleared < TOWERS[k].open) continue;
            need[k] = (need[k] || 0) + 1;
            if ((have[k] || 0) < need[k]) {
                if (G.res.shiny >= TOWERS[k].cost) act(G, { t: 'place', kind: k, pad: free[0] });
                break;
            }
        }
    }
    const list = [...G.towers].filter((t) => upgradeCost(t)).sort((a, b) => a.lvl - b.lvl || padScore(s, b.pad) - padScore(s, a.pad));
    for (const t of list) {
        const c = upgradeCost(t);
        if (has(G, c) && (free.length < 5 || t.lvl < 2)) { act(G, { t: 'train', id: t.id, mastery: TOWERS[t.kind].m[t.id % 2].id }); break; }
    }
    // the village: grow whatever is cheapest that helps
    const order = Object.keys(BUILDINGS).filter((b) => buildBlock(G, b) === null)
        .sort((a, b) => (G.b[a] ? 1 : 0) - (G.b[b] ? 1 : 0) || (buildCost(G, a).shiny || 0) - (buildCost(G, b).shiny || 0));
    const save = free.length && G.cleared < 6 ? 60 : 0;
    if (order.length && (!G.b[order[0]] || G.res.shiny - buildCost(G, order[0]).shiny >= save)) act(G, { t: 'build', b: order[0] });
    if (G.gob.length < popCap(G) && has(G, recruitCost(G))) {
        const good = G.offers.findIndex((o) => o && slots(G, JOBS[o.kind].at) > workersAt(G, JOBS[o.kind].at).length);
        if (good >= 0) act(G, { t: 'recruit', i: good });
        else if (G.res.shiny > 200 && bot.skill >= 1) act(G, { t: 'reroll' });
    }
    for (const k of ['trinket', 'wood', 'ore']) if (G.b.market && G.res[k] < cap(G, k) * 0.5 && G.res.shiny > trade(G, k).cost * 4) act(G, { t: 'trade', res: k });
    const i = Object.keys(IDEAS).filter((k) => (G.ideas[k] || 0) < IDEAS[k].max).sort((a, b) => (G.ideas[a] || 0) - (G.ideas[b] || 0))[0];
    if (i && G.res.trinket >= ideaCost(G.ideas[i] || 0) + (list.length ? 8 : 0)) act(G, { t: 'idea', idea: i });
    const d = Object.keys(DECOS).find((k) => !G.decos.includes(k));
    if (d && G.res.shiny > DECOS[d].cost.shiny * 2) act(G, { t: 'deco', deco: d });

    // ring the bell when there is something on the road; after a loss, tinker a while first
    if (!G.R) {
        bot.rest += bot.wait;
        const min = (bot.skill >= 1 ? 15 : 30) + bot.lost * 60;
        if (G.towers.length >= Math.min(2, 1 + G.cleared) && bot.rest > min) { bot.rest = 0; act(G, { t: 'raid' }); }
    }
}
/** Tell the bot how the last raid went. */
export function botEvents(bot, events) {
    for (const e of events) { if (e.type === 'raidlost') bot.lost = Math.min(5, bot.lost + 1); if (e.type === 'raidwon') bot.lost = 0; }
}
