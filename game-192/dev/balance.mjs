// The balance table: the bot plays the whole story at several skills. SEEDS=n, SKILL=1,0.5, LEVEL=steady, LONG=1.
import { newGame } from '../js/sim/game.js';
import { botDay, botNight } from '../js/sim/bot.js';
const SEEDS = +(process.env.SEEDS || 6), LEVEL = process.env.LEVEL || 'steady', LONG = !!process.env.LONG, CAP = +(process.env.CAP || 16);
for (const skill of (process.env.SKILL || '1,0.5,0.25').split(',').map(Number)) {
    const rows = {}; let won = 0, first = 0, t0 = Date.now(), reach = 0;
    for (let s = 1; s <= SEEDS; s++) {
        const G = newGame(s, { mode: LONG ? 'long' : 'story', level: LEVEL }); let tries = 0;
        while (G.phase !== 'won' && (LONG ? G.phase !== 'dead' && G.night < CAP : tries < 40)) {
            const n = G.night, r = rows[n] ||= { n, plays: 0, deaths: 0, wounds: 0, turns: 0, early: 0, lives: 0, drove: 0, loose: 0 };
            if (G.phase === 'dead') { G.stats.retries++; const res = (await import('../js/sim/game.js')).act(G, { t: 'retry' }); if (!res.ok) throw 1; } else botDay(G);
            const w = G.stats.wounds, l = G.cat.lives; botNight(G, { skill, seed: s * 100 + n * 10 + tries });
            r.plays++; r.turns += G.turn; if (G.phase === 'dead') { r.deaths++; tries++; } else { r.wounds += G.stats.wounds - w; r.early += G.report.lines.some((x) => /quiet/.test(x[0])) ? 1 : 0; r.drove += G.report.lines.some((x) => /Drove/.test(x[0])) ? 1 : 0; r.lives += l - G.cat.lives; r.loose += G.report?.loose?.length || 0; }
        }
        if (G.phase === 'won') { won++; if (!tries) first++; } reach += G.night;
    }
    console.log(`\nskill ${skill}: won ${won}/${SEEDS}, without dying ${first}, mean night ${(reach / SEEDS).toFixed(1)}, ${Date.now() - t0} ms`);
    for (const r of Object.values(rows)) { const k = Math.max(1, r.plays - r.deaths); console.log(`  night ${String(r.n).padStart(2)}  plays ${String(r.plays).padStart(3)}  deaths ${String(r.deaths).padStart(3)}  wounds ${(r.wounds / k).toFixed(1)}  turns ${(r.turns / r.plays).toFixed(1)}  quiet early ${(r.early / k).toFixed(2)}  drove off ${(r.drove / k).toFixed(2)}  loose ${(r.loose / k).toFixed(1)}  cat lives ${(r.lives / k).toFixed(1)}`); }
}
