// node dev/bottest.mjs god [seeds] [decks]   |   run [n] [skill]
import { newGame, step, act } from '../js/sim/game.js';
import { makeBot, botInput, botShop } from '../js/sim/bot.js';
const [mode = 'god', a = '3', b = '6'] = process.argv.slice(2), DT = 1 / 60;
if (mode === 'god') for (let s = 1; s <= +a; s++) {
    const G = newGame(s); G.god = true;
    for (let d = 1; d <= +b; d++) {
        while (G.R.owed) botShop(G); if (G.phase === 'won') act(G, { t: 'deeper' }); while (G.R.owed) botShop(G); const r = act(G, { t: 'descend' }); if (!r.ok) { console.log(r); break; }
        const bot = makeBot({ skill: 0.8, thorough: 0.4 }); let t = 0; const w = performance.now();
        for (; t < 900 && !G.left; t += DT) { step(G, botInput(G, bot), DT); if (G.events.some((e) => e.type === 'open' && e.screen === 'cleared')) act(G, { t: 'leave' }); G.events.length = 0; }
        console.log(`seed ${s} deck ${d} ${G.L.objective.kind} ${G.left ? 'clear' : 'STUCK'} ${t.toFixed(0)}s hurt ${(G.godHurt || 0).toFixed(0)} seen ${G.seen.filter(Boolean).length}/${G.L.rooms.length} scrip ${G.R.scrip} cores ${G.P.cores} hold ${G.R.hold.length} foes ${G.foes.length} ammo ${G.m.ammo | 0} wall ${(performance.now() - w | 0)}ms`);
        if (!G.left) { console.log(bot.goal && { ...bot.goal, path: bot.goal.path.length }, G.m.x, G.m.y, G.L.objective, G.R.keys, Object.keys(bot.skip)); break; }
        G.godHurt = 0;
    }
}
else {
    // whole campaigns: one profile, run after run, shopping between. a = runs, b = skill, 5th arg = campaigns, 6th = first seed
    const camps = +(process.argv[5] || 3), s0 = +(process.argv[6] || 1), depth = [];
    for (let s = s0; s < s0 + camps; s++) {
        const G = newGame(s), row = []; let T = 0;
        for (let r = 0; r < +a; r++) {
            let bot = null, t = 0, up = 0;
            for (let g = 0; g < 60 && G.phase !== 'dead'; g++) {
                while (G.R.owed) botShop(G); if (G.phase === 'topside') { botShop(G); up++; }
                if (G.phase === 'won') break;
                const m = G.m, home = G.phase === 'deck' && (m.hull < G.S.hull * 0.6 || G.R.hold.length >= G.S.hold || G.R.streak >= 3);
                if (home) { act(G, { t: 'topside' }); botShop(G); up++; }
                if (G.R.deck > 12) break;
                act(G, { t: 'descend' }); bot = makeBot({ skill: +b, thorough: 0.7 }); let q = 0;
                for (; q < 700 && !G.left && G.phase === 'deck'; q += DT) { step(G, botInput(G, bot), DT); if (G.events.some((e) => e.type === 'open' && e.screen === 'cleared')) act(G, { t: 'leave' }); G.events.length = 0; }
                t += q; if (q >= 700) { G.R.over = { by: 'timeout', t: 9 }; step(G, {}, DT); }
            }
            T += t; row.push(`${G.phase === 'dead' ? G.L.deck : 'WON'}(${G.R.over?.by?.slice(0, 9) || ''} ${(t / 60).toFixed(0)}m ${G.R.over?.t === undefined ? '' : ''}c${G.P.stat.cores | 0} u${G.P.stat.upgrade | 0} ¢${G.R.scrip})`);
            if (G.phase === 'dead') act(G, { t: 'newrun' }); else if (G.phase === 'won') act(G, { t: 'newrun' }); else { G.R.over = { by: 'win' }; G.phase = 'dead'; act(G, { t: 'newrun' }); }
        }
        console.log(`camp ${s} skill ${b}: ${row.join(' ')} total ${(T / 60).toFixed(0)}m ach ${Object.keys(G.P.ach).length}`);
    }
}
