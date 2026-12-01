/**
 * balance.mjs — the bot plays long games and prints how the collection grows.
 *   node game-154/dev/balance.mjs            SEEDS=4 OPENS=20000
 */
import * as Gm from '../js/sim/game.js';
import { makeBot, botCommand } from '../js/sim/bot.js';
import { GROUPS, NU, NB } from '../js/sim/data/catalog.js';
import { CHESTS } from '../js/config.js';

const SEEDS = +(process.env.SEEDS || 3), OPENS = +(process.env.OPENS || 20000);
const MARKS = [100, 250, 500, 1000, 2000, 5000, 10000, 20000, 40000].filter((m) => m <= OPENS);
export function play(seed, skill, opens, onMark) {
    const G = Gm.newGame(seed), bot = makeBot({ skill, seed });
    const tierAt = [];
    let cmds = 0;
    while (G.opens < opens && cmds < opens * 4) {
        const c = botCommand(G, bot);
        const t0 = G.tier;
        Gm.act(G, c); cmds++;
        G.events.length = 0;
        if (G.tier > t0) tierAt[G.tier] = G.opens;
        if (c.t === 'open' && MARKS.includes(G.opens)) onMark?.(G);
    }
    return { G, tierAt };
}
if (import.meta.url === `file://${process.argv[1]}`) {
    for (const skill of [1, 0.5]) {
        console.log(`\n== skill ${skill}   (${NB} items, ${NU} finds, ${GROUPS.length} groups)`);
        const rows = {};
        const tiers = [];
        for (let s = 1; s <= SEEDS; s++) {
            const { tierAt } = play(s * 101, skill, OPENS, (G) => {
                const r = rows[G.opens] ||= { found: 0, bases: 0, groups: 0, coins: 0, tier: 0, broad: 0 };
                r.found += Gm.foundCount(G) / NU / SEEDS;
                let bf = 0; for (let b = 0; b < NB; b++) if (Gm.baseFound(G, b)) bf++;
                r.bases += bf / NB / SEEDS;
                r.groups += G.done.reduce((a, d) => a + d, 0) / SEEDS;
                r.broad += GROUPS.filter((g, i) => G.done[i] && ['kind', 'size', 'use', 'from'].includes(g.type)).length / SEEDS;
                r.tier += G.tier / SEEDS; r.coins += G.stats.earned / SEEDS;
            });
            tiers.push(tierAt);
        }
        console.log('opens   finds%  items%  groups  broad/42  tier  earned');
        for (const m of MARKS) { const r = rows[m]; if (r) console.log(String(m).padEnd(8), (r.found * 100).toFixed(1).padStart(5), (r.bases * 100).toFixed(1).padStart(7), r.groups.toFixed(1).padStart(7), r.broad.toFixed(1).padStart(8), r.tier.toFixed(1).padStart(6), Math.round(r.coins).toString().padStart(8)); }
        for (let t = 1; t < CHESTS.length; t++) console.log(`  ${CHESTS[t].name.padEnd(22)} reached at opens: ${tiers.map((x) => x[t] ?? '-').join(', ')}`);
    }
}
