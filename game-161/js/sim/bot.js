// An auto-player. It plays through the same commands the player uses (act), so the tests, the
// balance table and an attract-mode demo all exercise the real rules. Pure, like the rest of js/sim.
//
//   skill 1   never idle, always defends, keeps every deal it can
//   skill 0.3 acts about half the time and forgets the totems a lot

import { makeRng, hash3 } from '../rng.js';
import { T, GODS, GOD_IDS } from './data.js';
import { act, check, census, capacity, riverPath, nb4, has } from './game.js';

export function makeBot({ skill = 1, seed = 1 } = {}) {
    return { skill, rng: makeRng((hash3(seed, 3, 9) * 4294967296) | 0), acts: 0 };
}

const PREFER = { sky: ['shield', 'rain'], ocean: ['tide', 'fish', 'pearls'], land: ['ward', 'regrow'], animals: ['guard', 'herds'] };

/** One decision pass: up to two commands. Returns how many it made. */
export function botAct(G, bot) {
    if (G.over) return 0;
    while (G.pending.length) act(G, { t: 'ack' });
    if (bot.rng() > bot.skill ** 1.5) return 0;
    let acts = 0;
    const R = G.res, day = G.day, n = G.n;
    const go = (cmd) => {
        if (acts >= 2 || check(G, cmd) !== null) return false;
        act(G, cmd); acts++; bot.acts++;
        return true;
    };
    const xy = (i) => ({ x: i % n, y: (i - (i % n)) / n });
    const dist = (x, y) => Math.hypot(x - G.crater.x, y - G.crater.y);
    const adj = (x, y, pred) => nb4(G, x, y).filter((j) => pred(j)).length;
    const bAt = (k) => G.b.filter((b) => b.k === k);
    const best = (cmdOf, score) => {
        let bi = -1, bs = -Infinity;
        for (let i = 0; i < G.t.length; i++) {
            const { x, y } = xy(i);
            if (check(G, cmdOf(x, y)) !== null) continue;
            const s = score(x, y, i);
            if (s > bs) { bs = s; bi = i; }
        }
        return bi < 0 ? null : xy(bi);
    };
    const place = (k, score) => {
        const p = best((x, y) => ({ t: 'build', k, x, y }), score);
        return p ? go({ t: 'build', k, x: p.x, y: p.y }) : false;
    };
    const terra = (k, score) => {
        const p = best((x, y) => ({ t: 'terra', k, x, y }), score);
        return p ? go({ t: 'terra', k, x: p.x, y: p.y }) : false;
    };
    const c = census(G);

    // --- deals: take the best one each god offers that we can keep paying for
    for (const id of GOD_IDS) {
        const g = G.gods[id];
        if (!g.met || acts >= 2) continue;
        const order = PREFER[id].filter((d) => G.rivalOn || (d !== 'shield' && d !== 'tide'));
        const cur = order.indexOf(g.deal);
        for (let k = 0; k < order.length && (cur < 0 || k < cur); k++) {
            const d = GODS[id].deals.find((q) => q.id === order[k]);
            if (g.rel < d.need) continue;
            if (d.id === 'pearls' && R.food < 40) continue;
            const four = {};
            for (const r in d.upkeep) four[r] = d.upkeep[r] * 4;
            if (Object.keys(four).some((r) => R[r] < four[r])) continue;
            if (go({ t: 'deal', god: id, deal: d.id })) break;
        }
    }
    // --- gifts to the gods who still need warming up
    for (const id of GOD_IDS) {
        const g = G.gods[id];
        if (!g.met || g.rel >= 55 || acts >= 2) continue;
        const like = GODS[id].likes;
        if (R.pearls >= 1 && go({ t: 'gift', god: id, res: 'pearls' })) continue;
        if (R[like] >= 22) go({ t: 'gift', god: id, res: like });
    }

    // --- defence: totems near the crater and the huts
    if (G.rivalOn && G.tools.includes('totem') && bot.rng() < 0.4 + 0.6 * bot.skill) {
        const want = Math.min(7, 1 + Math.floor(day / 4));
        if (c.totems < want) {
            place('totem', (x, y) => {
                const huts = bAt('hut').filter((h) => Math.hypot(h.x - x, h.y - y) <= 3).length;
                const near = bAt('totem').filter((t) => Math.hypot(t.x - x, t.y - y) <= 3).length;
                return huts * 2 + (dist(x, y) <= 3.5 ? 3 : 0) - near * 4 - dist(x, y) * 0.1;
            });
        }
    }
    // --- strike back once the island is safe enough to spare the lava
    if (G.rivalOn && G.tools.includes('strike') && day >= 8 && c.totems >= 2 && c.land >= 50 + 2 * day && R.lava >= 17) go({ t: 'strike' });

    // --- the island: houses, food, wood, faith
    const pop = G.pop;
    if (capacity(G) <= pop + 1 && R.wood >= 4) {
        place('hut', (x, y) => -dist(x, y) + (G.t[y * n + x] === T.SAND ? 2 : 0) - (adj(x, y, (j) => G.t[j] === T.SEA) ? 1 : 0));
    }
    const farmWant = Math.max(1, Math.ceil(pop / 4));
    if (c.farms < farmWant || R.food < 6) {
        place('farm', (x, y) => -dist(x, y) * 0.5 + adj(x, y, (j) => G.t[j] === T.RIVER) * 3);
    }
    if (c.lodges < Math.min(4, 1 + Math.floor(pop / 5))) {
        place('lodge', (x, y) => adj(x, y, (j) => G.t[j] === T.FOREST) * 2 - dist(x, y) * 0.3);
    }
    if (G.tools.includes('shrine') && c.shrines < (c.land >= 60 ? 3 : 2)) place('shrine', (x, y) => -dist(x, y));
    if (G.tools.includes('dock') && c.docks < 2) place('dock', (x, y) => -dist(x, y));
    if (G.tools.includes('sanctuary') && c.sanctuarys < 1 && R.faith >= 2) {
        place('sanctuary', (x, y) => adj(x, y, (j) => G.t[j] === T.FOREST) * 2 - dist(x, y) * 0.2);
    }
    // --- the land: meadows, groves, a river, a wider shore
    const reserve = G.rivalOn && G.tools.includes('strike') && day >= 8 && c.land >= 50 + 2 * day ? 15 : 0;
    const spare = R.lava - reserve;
    if (c.grass + c.forest < 8 + day * 1.5 && spare >= 1) {
        terra('sow', (x, y) => -dist(x, y) + (G.t[y * n + x] === T.ASH ? 6 : 0) + adj(x, y, (j) => G.t[j] === T.RIVER) * 2);
    }
    if (G.tools.includes('forest') && c.forest < Math.min(30, 6 + 2 * day) && spare >= 2) {
        terra('forest', (x, y) => adj(x, y, (j) => G.t[j] === T.FOREST) + bAt('lodge').filter((l) => Math.hypot(l.x - x, l.y - y) <= 1.2).length * 3 - dist(x, y) * 0.1);
    }
    if (G.tools.includes('river') && c.river === 0 && spare >= 5) {
        terra('river', (x, y) => riverPath(G, x, y).length * (riverPath(G, x, y).length >= 4 ? 1 : 0.1) - dist(x, y) * 0.2);
    }
    if (c.land < Math.min(110, 44 + 5 * day) && spare >= 3) {
        terra('raise', (x, y) => -dist(x, y) + adj(x, y, (j) => G.t[j] !== T.SEA) * 0.7);
    }
    return acts;
}
