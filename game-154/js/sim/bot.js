// An auto-player for the tests, the balance table and ?debug=1 autoplay. It plays only through act()
// commands, the same ones the buttons send. Pure, like the rest of js/sim.
//
// skill 1: keeps every new find, keeps duplicates of unfinished kinds for trade-ups, sells the rest,
//          focuses the kind with the most missing items, buys upgrades and store finds sensibly.
// skill < 1: a casual player: never trades up or focuses, sells duplicates, and buys late.

import { CHESTS, UPGRADES, upgradeCost, FOCUS } from '../config.js';
import { makeRng } from '../../../lib/core/rng.js';
import { ITEMS, KIND_IDS, baseOf, uidOf, NC, BASES_BY_KIND } from './data/catalog.js';
import { hoardCount, hoardCap, hoardOfKind, undiscoveredInKind, isWanted, tradeupPrice } from './game.js';

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, rng: makeRng(seed, { hashSeed: true }), lastFocus: -1 };
}

function missingBases(G, kind) {
    let n = 0;
    for (const b of BASES_BY_KIND[kind]) {
        let any = false;
        for (let c = 0; c < NC; c++) if (G.found[uidOf(b, c)]) { any = true; break; }
        if (!any) n++;
    }
    return n;
}

/** The next command the bot would send. */
export function botCommand(G, bot) {
    const smart = bot.skill >= 0.8;
    const p = G.pending;
    if (p) {
        if (!G.found[p.uid]) return { t: 'keep' };
        if (smart && !isWanted(G, p.uid) && hoardCount(G) < hoardCap(G) &&
            undiscoveredInKind(G, ITEMS[baseOf(p.uid)].kind).length) return { t: 'keep' };
        return { t: 'sell' };
    }
    if (smart) {
        for (const k of KIND_IDS) {
            if (undiscoveredInKind(G, k).length && hoardOfKind(G, k) >= tradeupPrice(G, k)) return { t: 'tradeup', kind: k };
        }
    }
    // spending: the casual player saves up longer before buying anything
    const thrift = smart ? 1 : 2.5;
    if (G.tier < CHESTS.length - 1 && G.coins >= CHESTS[G.tier + 1].cost * thrift) return { t: 'chest' };
    const nextChest = G.tier < CHESTS.length - 1 ? CHESTS[G.tier + 1].cost : Infinity;
    const order = smart ? ['seeker', 'luck', 'satchel', 'appraiser'] : ['appraiser', 'luck', 'satchel', 'seeker'];
    for (const id of order) {
        const lv = G.up[id];
        if (lv >= UPGRADES[id].max) continue;
        const cost = upgradeCost(id, lv);
        // don't starve the next chest: buy an upgrade only when it is cheap next to the chest
        if (G.coins >= cost * thrift && (cost < nextChest * 0.35 || G.coins - cost >= nextChest)) return { t: 'upgrade', id };
    }
    if (smart && G.tier >= FOCUS.fromTier && G.opens - bot.lastFocus >= 60) {
        bot.lastFocus = G.opens;
        let best = null, bn = 0;
        for (const k of KIND_IDS) { const n = missingBases(G, k); if (n > bn) { bn = n; best = k; } }
        if (best !== G.focus) return { t: 'focus', kind: best };
    }
    if (smart) {
        for (let i = 0; i < G.store.stock.length; i++) {
            const s = G.store.stock[i];
            if (!s.sold && !G.found[s.uid] && s.price <= G.coins * 0.25) return { t: 'buy', slot: i };
        }
    }
    return { t: 'open' };
}
