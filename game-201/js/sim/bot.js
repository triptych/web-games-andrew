// An auto-player for the tests, the balance table and the debug hook. It only ever uses act() and step().

import { BOOTHS, BOOTH_IDS, GIRLS, GIRL_IDS, TREATS, MASTER_COST, pairOf, fills } from './data.js';
import { act, haggleCost, upgradeCost, draftCost, trainCost } from './game.js';
import { COST, MAX_BOOTH, CRAFT } from '../config.js';
import { TALENTS, PROPS, onSale, worn, gownCost, willTire } from './troupe.js';
import { girlStats, window4, atTwelve } from './battle.js';
import { ACT, starAt, shut, tonight } from './carnival.js';

/** style: tap encores (hold them for a combo or a boss's wind-up; `mash` taps at once; without `tap` they go off by themselves) and tips; match booths to girls; run the carnival; spend */
export const makeBot = (o = {}) => ({ tap: true, match: true, carnival: true, spend: true, ...o });

function bestSquad(G) {
    const val = (g) => { const s = girlStats(G, g); return s.max * s.atk; };
    const all = Object.keys(G.girls).sort((a, b) => val(b) - val(a));
    const front = all.filter((g) => GIRLS[g].row === 'front').slice(0, 2), back = all.filter((g) => !front.includes(g)).slice(0, 4 - front.length);
    return [front[0] || null, front[1] || (back.length > 2 ? back.pop() : null), back[0] || null, back[1] || null];
}

/** Which card of a draft the bot takes, and why, in Bella's words. */
export function choice(G) {
    const c = G.draft.cards, fresh = c.findIndex((g) => !G.girls[g]), i = fresh >= 0 ? fresh : c.reduce((a, g, k) => ((G.girls[g].star < 3 ? G.girls[g].dup : -1) > (G.girls[c[a]].star < 3 ? G.girls[c[a]].dup : -1) ? k : a), 0), n = GIRLS[c[i]].name, need = fresh >= 0 && fills(G, c[i]);
    return { i, why: need ? `Bella: “${need.text.replace('You have', 'We have').replace('Nobody can', 'Nobody here can')}. ${n}, come in!”` : fresh >= 0 ? `Bella: “Somebody new! Welcome, ${n}!”` : `Bella: “${n} again! That helps her to her next star.”` };
}
/** One decision, called between steps. */
export function botAct(G, bot) {
    if (G.offer) { act(G, { t: 'relic', id: G.offer[0] }); return; }
    if ((G.phase === 'day' || G.phase === 'night') && !G.draft && bot.spend) {
        for (const g in G.girls) for (const k of [2, 3]) if (G.girls[g].star >= k && !G.girls[g].tal?.[k]) act(G, { t: 'talent', girl: g, tier: k, id: TALENTS[g][k][0][0] });
        for (const p in G.props) if (!G.props[p]) { const who = G.squad.find((g) => g && !worn(G, g).some((q) => PROPS[q].slot === PROPS[p].slot)); if (who) act(G, { t: 'equip', prop: p, girl: who }); }
    }
    if (G.phase === 'day') {
        const want = bestSquad(G);
        want.forEach((g, i) => { if (g && G.squad[i] !== g) act(G, { t: 'slot', slot: i, girl: g }); });
        if (bot.spend) { const p = onSale(G).find((q) => G.tickets >= PROPS[q].cost + 8); if (p) act(G, { t: 'buy', prop: p }); }
        if (bot.spend && G.tickets >= 20) act(G, { t: 'treat', id: G.stage % 5 === 0 ? 'whistle' : 'apple' });
        act(G, { t: 'fight' });
    } else if (G.phase === 'battle') {
        if (G.auto === !!bot.tap) act(G, { t: 'auto-encore', on: !bot.tap });
        if (!bot.tap || G.battle.mode !== 'fight') return;
        const B = G.battle, mine = B.units.filter((u) => u.side === 0 && !u.pet && u.hp > 0), up = mine.filter((u) => u.mana >= 100), boss = B.units.find((u) => u.boss && u.hp > 0);
        if (!up.length) return;
        // play freely, in pairs where there is one, but save up when the boss is about to wind up
        const chain = B.t - B.combo.t < 2.3 && B.combo.n < 4, big = B.units.find((u) => u.elite && u.hp > 0 && u.tell > 0), blind = bot.blind && boss?.tell > 0, tell = blind || (boss && window4(boss) > 1) || (big && big.tell < (B.hard ? CRAFT.perfect - .1 : 1.6)), song = B.song && !(B.hush > 0), trap = !bot.blind && !bot.mash && boss && boss.tell > 0 && window4(boss) === 0, soon = boss && !tell && !(boss.broken > 0) && (boss.sp < 4 || boss.brk > 40), weak = mine.some((u) => u.hp < u.max * .3);
        if (!bot.mash && !bot.blind && !boss && B.hard) {                                         // the two questions of an ordinary fight: who first, and when
            if (B.charm) { const right = up.find((u) => GIRLS[u.kind].does === B.charm.does); if (right) act(G, { t: 'encore', girl: right.kind }); if (right || B.charm.t > 1) return; }
            if (big && !tell) return;
            const E = !big && B.units.find((u) => u.elite && u.hp > 0 && !(u.broken > 0) && !(u.stun > 0)); if (E && up.length < 2 && E.sp < 1.5) return;
        }
        const free = !boss && B.hard, go = bot.mash || free || tell || (song && !boss) || boss?.broken > 0 || (!soon && (up.length >= 2 || chain)) || up.some((u) => u.mana >= 195) || weak || (!bot.blind && boss?.mark && atTwelve(boss) && up.some((u) => u.id === boss.mark));
        if (trap && !(boss.mark && atTwelve(boss) && up.some((u) => u.id === boss.mark))) return;
        if (go && (bot.mash || B.t - B.combo.t > .3)) {
            const first = (!bot.blind && !bot.mash && boss?.mark && up.find((u) => u.id === boss.mark)) || up.find((u) => pairOf(u.kind, up.find((q) => q !== u)?.kind)) || up[0], follow = chain && B.last && up.find((u) => pairOf(B.last, u.kind));
            act(G, { t: 'encore', girl: (follow || first).kind });
        }
    } else if (G.phase === 'result') act(G, { t: 'dusk' });
    else if (G.phase === 'open') {
        if (!bot.tap) return;
        const N = G.night; if (N.tips.length) act(G, { t: 'tip', id: N.tips[0].id });
        const w = N.guests.find((g) => g.wish); if (w) act(G, { t: 'wish', id: w.id });
        const a = N.act, K = a && ACT[a.kind];
        if (a && a.t > .4) { if (a.kind === 'cards') { if (a.t > K.ready + .3) act(G, { t: 'act', i: starAt(a) }); } else if (a.kind === 'copy') { if (a.t > K.ready + .25 * (a.got.length + 1)) act(G, { t: 'act', i: a.seq[a.got.length] }); } else if (K.hold && !a.on) act(G, { t: 'act' }); else if (K.judge(a) > 2) act(G, { t: 'act', up: !!K.hold }); }
    }
    else if (G.phase === 'night') {
        if (G.draft) {
            act(G, { t: 'pick', i: choice(G).i });
            return;
        }
        if (bot.spend) {
            if (G.star >= COST.star) { act(G, { t: 'draft', star: true }); return; }
            const need = GIRL_IDS.some((g) => !G.girls[g] || G.girls[g].star < 3);
            const ups = BOOTH_IDS.filter((b) => G.girls[BOOTHS[b].girl]).map((b) => [b, upgradeCost(G, b)]).filter(([, k]) => k).sort((a, b) => a[1].gold - b[1].gold);
            for (const [b] of ups) if (act(G, { t: 'upgrade', booth: b })) return;
            if (need && G.drafts < 1 && G.gold >= draftCost(G) + 60) { act(G, { t: 'draft' }); return; }
            if (G.tickets > 50 && G.cloth < 6) act(G, { t: 'trade' });
            if (G.cloth < 4 && haggleCost(G) && G.gold > haggleCost(G) + 250 && act(G, { t: 'haggle' })) return;
            const star = G.squad.find((g) => g && G.girls[g].star > 2 && !G.girls[g].gown) || Object.keys(G.girls).find((g) => G.girls[g].star > 2 && !G.girls[g].gown);
            if (star && G.gold >= gownCost(G) && act(G, { t: 'gown', girl: star })) return;
            for (const b of BOOTH_IDS) if (G.booths[b] >= MAX_BOOTH && !G.master[b] && G.gold > MASTER_COST.gold + 800 && act(G, { t: 'master', booth: b })) return;
            if (G.phase === 'night' && act(G, { t: 'garland' })) return;
            const low = G.squad.filter(Boolean).map((g) => [g, trainCost(G, g)]).filter(([, k]) => k && k <= G.gold).sort((a, b) => a[1] - b[1])[0];
            if (low) { act(G, { t: 'train', girl: low[0] }); return; }
            if (need && G.gold >= draftCost(G) + 60) { act(G, { t: 'draft' }); return; }
        }
        if (G.guest && !G.job && !G.opened) act(G, { t: 'job', id: G.cloth < 8 ? 'lift' : 'show' });
        if (bot.carnival && !G.opened) {
            if (bot.match && tonight(G).swap) { for (const b of BOOTH_IDS) act(G, { t: 'assign', booth: b, girl: null }); const g = Object.keys(G.girls); BOOTH_IDS.forEach((b, i) => { const q = g[i]; if (q && BOOTHS[b].girl !== q) act(G, { t: 'assign', booth: b, girl: q }); }); }
            else if (bot.match) act(G, { t: 'auto', rest: G.squad.filter((g) => g && willTire(G, g)).length > 2 && (G.stage + 1) % 5 === 0 });
            else { const g = Object.keys(G.girls); BOOTH_IDS.forEach((b, i) => { const q = g[i % g.length]; if (i < g.length && BOOTHS[b].girl !== q) act(G, { t: 'assign', booth: b, girl: q }); }); }
            if (act(G, { t: 'open' })) return;
        }
        if (bot.hold) return 'dawn';                                     // Story Mode turns this page itself
        act(G, { t: 'dawn' });
    }
}
export { TREATS };
