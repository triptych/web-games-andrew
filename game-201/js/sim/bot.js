// An auto-player for the tests, the balance table and the debug hook. It only ever uses act() and step().

import { BOOTHS, BOOTH_IDS, GIRLS, GIRL_IDS, TREATS } from './data.js';
import { act, upgradeCost, draftCost, trainCost } from './game.js';
import { COST } from '../config.js';
import { girlStats } from './battle.js';

/** style: tap encores and tips; match booths to girls; run the carnival; spend */
export const makeBot = (o = {}) => ({ tap: true, match: true, carnival: true, spend: true, ...o });

function bestSquad(G) {
    const val = (g) => { const s = girlStats(G, g); return s.max * s.atk; };
    const all = Object.keys(G.girls).sort((a, b) => val(b) - val(a));
    const front = all.filter((g) => GIRLS[g].row === 'front').slice(0, 2), back = all.filter((g) => !front.includes(g)).slice(0, 4 - front.length);
    return [front[0] || null, front[1] || (back.length > 2 ? back.pop() : null), back[0] || null, back[1] || null];
}

/** One decision, called between steps. */
export function botAct(G, bot) {
    if (G.phase === 'day') {
        const want = bestSquad(G);
        want.forEach((g, i) => { if (g && G.squad[i] !== g) act(G, { t: 'slot', slot: i, girl: g }); });
        if (bot.spend && G.tickets >= 30) act(G, { t: 'treat', id: G.tickets > 45 ? 'apple' : 'lemon' });
        act(G, { t: 'fight' });
    } else if (G.phase === 'battle') {
        if (bot.tap) for (const u of G.battle.units) if (u.side === 0 && u.mana >= 100 && u.hp > 0) act(G, { t: 'encore', girl: u.kind });
    } else if (G.phase === 'result') act(G, { t: 'dusk' });
    else if (G.phase === 'open') { if (bot.tap && G.night.tips.length) act(G, { t: 'tip', id: G.night.tips[0].id }); }
    else if (G.phase === 'night') {
        if (G.draft) {
            const c = G.draft.cards, fresh = c.findIndex((g) => !G.girls[g]);
            act(G, { t: 'pick', i: fresh >= 0 ? fresh : c.reduce((a, g, i) => ((G.girls[g].star < 3 ? G.girls[g].dup : -1) > (G.girls[c[a]].star < 3 ? G.girls[c[a]].dup : -1) ? i : a), 0) });
            return;
        }
        if (bot.spend) {
            if (G.star >= COST.star) { act(G, { t: 'draft', star: true }); return; }
            const need = GIRL_IDS.some((g) => !G.girls[g] || G.girls[g].star < 3);
            const ups = BOOTH_IDS.filter((b) => G.girls[BOOTHS[b].girl]).map((b) => [b, upgradeCost(G, b)]).filter(([, k]) => k).sort((a, b) => a[1].gold - b[1].gold);
            for (const [b] of ups) if (act(G, { t: 'upgrade', booth: b })) return;
            if (need && G.drafts < 1 && G.gold >= draftCost(G) + 60) { act(G, { t: 'draft' }); return; }
            const low = G.squad.filter(Boolean).map((g) => [g, trainCost(G, g)]).filter(([, k]) => k && k <= G.gold).sort((a, b) => a[1] - b[1])[0];
            if (low) { act(G, { t: 'train', girl: low[0] }); return; }
            if (need && G.gold >= draftCost(G) + 60) { act(G, { t: 'draft' }); return; }
        }
        if (bot.carnival && !G.opened) {
            if (bot.match) act(G, { t: 'auto' });
            else { const g = Object.keys(G.girls); BOOTH_IDS.forEach((b, i) => { const q = g[i % g.length]; if (i < g.length && BOOTHS[b].girl !== q) act(G, { t: 'assign', booth: b, girl: q }); }); }
            if (act(G, { t: 'open' })) return;
        }
        act(G, { t: 'dawn' });
    }
}
export { TREATS };
