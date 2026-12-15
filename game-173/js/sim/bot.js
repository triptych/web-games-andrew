// An auto-player. It sends the same commands as the player through act(), so the tests, the balance table and
// the ?debug=1 autoplay all exercise the real rules. Pure, like the rest of js/sim: its own seeded rng.
//
// skill 1 plans the garden around quests and the festival, keeps quest stock back, buys upgrades and bed kits,
// ships spare flowers and spends its evenings with friends (a ready chapter first, otherwise whoever is closest to
// their next one); lower skills forget to water, sell what they should keep, buy less and wander about.

import { makeRng } from '../rng.js';
import { FESTIVAL_DAY, UPGRADES } from '../config.js';
import {
    FLOWERS, FERTS, KITS, QUESTS, act, choices, count, altFor, ready, energyMax, wholesale, catalog, bouquetValue,
    chapter, friends, hearts,
} from './game.js';

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, rng: makeRng(seed) };
}

/** What the bot wants to keep back: quest items, and from day 22 one of each of its three best flowers. */
function reserve(G) {
    const r = {};
    for (const [id, st] of Object.entries(G.quests)) {
        const Q = QUESTS[id];
        if (st.state === 'active' && Q.item && Q.item !== 'bouquet') r[Q.item] = (r[Q.item] || 0) + Q.n;
        if (st.state === 'active' && Q.item === 'bouquet') for (const f of bestThree(G)) r[f] = (r[f] || 0) + 1;
    }
    // from a week out, keep one stem of every flower: the bouquet needs three different ones
    if (G.day >= FESTIVAL_DAY - 8 && !G.festival) for (const f of Object.keys(FLOWERS)) if (count(G, f) > 0) r[f] = (r[f] || 0) + 1;
    return r;
}

/** The three most valuable distinct flowers in stock. */
function bestThree(G) {
    return Object.keys(FLOWERS).filter((f) => count(G, f) > 0)
        .sort((a, b) => FLOWERS[b].price - FLOWERS[a].price).slice(0, 3);
}

/** Which flower to sow next: quest needs first, then the best coins per day the bot can grow. */
function pickSeed(G, bot) {
    const have = Object.keys(FLOWERS).filter((f) => count(G, 'seed:' + f) > 0);
    if (!have.length) return null;
    const res = reserve(G);
    const growing = {};
    for (const b of G.beds) if (b.f) growing[b.f] = (growing[b.f] || 0) + FLOWERS[b.f].yield;
    const canFeed = (f) => !FLOWERS[f].needs || count(G, FLOWERS[f].needs) > 0;
    const ok = have.filter(canFeed);
    if (!ok.length) return null;
    const needed = ok.find((f) => (res[f] || 0) > count(G, f) + (growing[f] || 0));
    if (needed && bot.skill > 0.4) return needed;
    if (bot.skill < 0.5) return bot.rng.pick(ok);
    // the festival bouquet wants three different flowers ready by the eve
    const left = FESTIVAL_DAY - 1 - G.day;
    if (!G.festival && left <= 12 && bot.skill > 0.6) {
        const inTime = G.beds.filter((b) => b.f && FLOWERS[b.f].days - b.g <= left).map((b) => b.f);
        const have3 = new Set([...Object.keys(FLOWERS).filter((f) => count(G, f) > 0), ...inTime]);
        const missing = ok.filter((f) => !have3.has(f) && FLOWERS[f].days <= left).sort((a, b) => FLOWERS[b].price - FLOWERS[a].price);
        if (have3.size < 4 && missing.length) return missing[0];
    }
    // variety: customers ask for many flowers, and one bed of each sells better than six of one
    const beds = {};
    for (const b of G.beds) if (b.f) beds[b.f] = (beds[b.f] || 0) + 1;
    const score = (f) => (FLOWERS[f].price * FLOWERS[f].yield) / FLOWERS[f].days / (1 + (beds[f] || 0) * 0.7);
    return ok.sort((a, b) => score(b) - score(a))[0];
}

function gardenTurn(G, bot) {
    const B = G.beds;
    // build any bed kits on hand (free, no energy)
    for (const kit of Object.keys(KITS)) {
        if (count(G, kit) < 1) continue;
        const i = B.findIndex((b) => !b.kind);
        if (i >= 0) return act(G, { t: 'build', bed: i, kit });
    }
    // harvest what's ready
    for (let i = 0; i < B.length; i++) if (ready(B[i]) && G.energy > 0) return act(G, { t: 'harvest', bed: i });
    // water what's growing (a clumsy bot forgets some)
    for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (b.f && !b.wet && !ready(b) && G.energy > 0 && bot.rng() < 0.55 + bot.skill * 0.45) return act(G, { t: 'water', bed: i });
    }
    // sow the empty beds, feeding them first
    for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (b.f || G.energy < 1) continue;
        const f = pickSeed(G, bot);
        if (!f) break;
        const need = FLOWERS[f].needs;
        if (need && b.fert !== need) {
            if (b.fert) { act(G, { t: 'clear', bed: i }); }
            return act(G, { t: 'fert', bed: i, item: need });
        }
        if (!b.fert && count(G, 'compost') > 0 && bot.skill > 0.5) return act(G, { t: 'fert', bed: i, item: 'compost' });
        if (!b.fert && count(G, 'dust') > 0 && FLOWERS[f].price >= 40) return act(G, { t: 'fert', bed: i, item: 'dust' });
        return act(G, { t: 'plant', bed: i, flower: f });
    }
    return act(G, { t: 'open' });
}

function shopTurn(G, bot) {
    const V = G.visit;
    if (!V) return act(G, { t: 'close' });
    const opts = choices(G).filter((c) => !c.off);
    if (!opts.length) return act(G, { t: 'line' });
    const has = (o) => opts.some((c) => c.opt === o);
    const pick = (o) => act(G, { t: 'serve', opt: o });
    if (has('next')) return pick('next');
    switch (V.kind) {
        case 'buy': {
            const res = reserve(G);
            const keep = (res[V.item] || 0) && count(G, V.item) - V.n < res[V.item];
            if (has('sell') && (!keep || bot.skill < 0.5)) return pick(bot.rng() < 0.25 ? 'discount' : 'sell');
            if (has('alt') && bot.skill > 0.3) {
                // offering something else must not sell the stems kept back for a favour or the festival
                const alt = altFor(G, V);
                const altKeep = (res[alt] || 0) && count(G, alt) - Math.min(count(G, alt), V.n) < res[alt];
                if (!altKeep || bot.skill < 0.5) return pick('alt');
            }
            return pick('decline');
        }
        case 'offer': {
            const total = V.price * V.n;
            if (has('buy') && G.coins - total > 40 && bot.rng() < 0.4 + bot.skill * 0.5) return pick('buy');
            return pick('pass');
        }
        case 'quest': return pick('accept');
        case 'deliver': return pick(has('give') ? 'give' : 'later');
        default: return pick('ok');
    }
}

function eveningTurn(G, bot) {
    const res = reserve(G);
    // a bouquet for Hollis, and the best one for the festival
    const wantBouquet = Object.entries(G.quests).some(([id, st]) => st.state === 'active' && QUESTS[id].item === 'bouquet') && !G.bouquets.length;
    const festivalEve = G.day === FESTIVAL_DAY - 1 && !G.festival;
    if ((wantBouquet || festivalEve) && bestThree(G).length === 3) {
        const fl = bestThree(G);
        const best = Math.max(0, ...G.bouquets.map((b) => b.value));
        if (wantBouquet || bouquetValue(fl) > best) return act(G, { t: 'arrange', flowers: fl });
    }
    // upgrades, cheapest first, keeping some coins for seeds
    if (bot.skill > 0.2) {
        const ups = Object.entries(UPGRADES).filter(([id, U]) => !G.upgrades[id] && (!U.needs || G.upgrades[U.needs]))
            .sort((a, b) => a[1].cost - b[1].cost);
        const buffer = 60 + (1 - bot.skill) * 120;
        for (const [id, U] of ups) if (G.coins - U.cost >= buffer) return act(G, { t: 'upgrade', id });
    }
    // ship spare flowers that would only wilt in the bucket
    if (bot.skill > 0.4) {
        for (const f of Object.keys(FLOWERS)) {
            const spare = count(G, f) - (res[f] || 0) - 12;
            if (spare > 0) return act(G, { t: 'ship', item: f, n: spare });
        }
    }
    // seeds for the beds that will be free tomorrow
    const free = G.beds.filter((b) => !b.f || ready(b)).length;
    const seeds = Object.keys(FLOWERS).reduce((s, f) => s + count(G, 'seed:' + f), 0);
    if (seeds < free) {
        const want = orderPick(G, bot);
        if (want && G.coins >= wholesale('seed:' + want)) {
            const n = Math.min(free - seeds, 4, Math.floor(G.coins / wholesale('seed:' + want)));
            if (n > 0) return act(G, { t: 'order', item: 'seed:' + want, n });
        }
    }
    if (count(G, 'compost') < 2 && G.coins > 120 && bot.skill > 0.6) return act(G, { t: 'order', item: 'compost', n: 3 });
    // a raised bed for every plain bed, once the upgrades are paid for
    const plain = G.beds.filter((b) => !b.kind).length - count(G, 'raised');
    if (bot.skill > 0.6 && plain > 0 && G.coins - wholesale('raised') >= 160) return act(G, { t: 'order', item: 'raised', n: 1 });
    // an evening out
    if (!G.today.outing && bot.skill > 0.2) {
        const who = outingPick(G, bot);
        if (who) return act(G, { t: 'visit', who });
    }
    return act(G, { t: 'sleep' });
}

function orderPick(G, bot) {
    const list = catalog(G).filter((id) => id.startsWith('seed:')).map((id) => id.slice(5))
        .filter((f) => !FLOWERS[f].needs || count(G, FLOWERS[f].needs) > 0);
    if (!list.length) return null;
    const res = reserve(G);
    const needed = list.find((f) => (res[f] || 0) > count(G, f));
    if (needed) return needed;
    if (bot.skill < 0.5) return bot.rng.pick(list);
    const left = FESTIVAL_DAY - 2 - G.day;          // sown tomorrow, ready by the eve
    if (!G.festival && left <= 13 && bot.skill > 0.6) {
        const inTime = G.beds.filter((b) => b.f && FLOWERS[b.f].days - b.g <= left + 1).map((b) => b.f);
        const have = new Set([...Object.keys(FLOWERS).filter((f) => count(G, f) > 0 || count(G, 'seed:' + f) > 0), ...inTime]);
        const missing = list.filter((f) => !have.has(f) && FLOWERS[f].days <= left).sort((a, b) => FLOWERS[b].price - FLOWERS[a].price);
        if (have.size < 4 && missing.length) return missing[0];
    }
    // variety, as in pickSeed: beds already growing a flower and stock on hand count against it
    const beds = {};
    for (const b of G.beds) if (b.f) beds[b.f] = (beds[b.f] || 0) + 1;
    const score = (f) => (FLOWERS[f].price * FLOWERS[f].yield) / FLOWERS[f].days / (1 + (beds[f] || 0) * 0.7 + count(G, f) * 0.08);
    const affordable = list.filter((f) => wholesale('seed:' + f) * 2 <= G.coins);
    const pool = affordable.length ? affordable : list;
    return pool.sort((a, b) => score(b) - score(a))[0];
}

/** Who to spend the evening with: a friend whose chapter is ready, else whoever is nearest their next chapter. */
function outingPick(G, bot) {
    const list = friends(G);
    if (!list.length) return null;
    if (bot.skill < 0.5) { const r = bot.rng(); return r < 0.1 ? 'biscuit' : r < 0.45 ? bot.rng.pick(list) : null; }
    const ready = list.find((w) => chapter(G, w)?.ready);
    if (ready) return ready;
    const gap = (w) => { const c = chapter(G, w); return c?.need?.hearts ? c.need.hearts - hearts(G, w) : c ? 99 : 999; };
    return list.sort((a, b) => gap(a) - gap(b) || G.pts[b] - G.pts[a])[0];
}

function sceneTurn(G, bot) {
    const S = G.scene;
    const cur = S.lines[S.i];
    if (cur && typeof cur !== 'string') {
        const ch = cur.choice;
        let i = 0;
        if (bot.skill >= 0.7) i = ch.reduce((bi, c, k) => ((c.pts || 0) > (ch[bi].pts || 0) ? k : bi), 0);
        else i = bot.rng.int(0, ch.length - 1);
        return act(G, { t: 'choose', i });
    }
    return act(G, { t: 'line' });
}

/** Make one move. Returns whatever act() returned; false means the bot is stuck (a test failure). */
export function botStep(G, bot) {
    if (G.mode === 'scene') return sceneTurn(G, bot);
    if (G.mode === 'garden') return gardenTurn(G, bot);
    if (G.mode === 'shop') return shopTurn(G, bot);
    if (G.mode === 'evening') return eveningTurn(G, bot);
    return false;
}

export { energyMax, FERTS };
