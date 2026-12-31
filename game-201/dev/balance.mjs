/** balance.mjs: how strong is each girl? The level every squad of four needs (three seeds, encores tapped) to win a stage.
 *    node game-201/dev/balance.mjs [stage=15] */
import { newGame, act, step } from '../js/sim/game.js';
import { GIRLS, GIRL_IDS } from '../js/sim/data.js';
import { makeBot, botAct } from '../js/sim/bot.js';
const stage = +(process.argv[2] || 15), bot = makeBot(), need = [];
const wins = (sq, lv) => { let w = 0; for (let s = 1; s <= 3; s++) { const G = newGame(s * 97); for (const g of GIRL_IDS) G.girls[g] = { lv, xp: 0, star: 2, dup: 0 }; G.stage = stage; G.best = stage - 1; G.squad = sq; act(G, { t: 'fight' }); for (let i = 0; G.phase === 'battle'; i++) { if (i % 6 === 0) botAct(G, bot); step(G, 1 / 60); G.events.length = 0; } w += G.result.won; } return w >= 2; };
for (let m = 0; m < 128; m++) {
    const four = GIRL_IDS.filter((_, i) => m >> i & 1);
    if (four.length !== 4) continue;
    const f = four.filter((g) => GIRLS[g].row === 'front'), b = four.filter((g) => GIRLS[g].row === 'back'), sq = [f[0], f[1], b[0], b[1]];
    const rest = four.filter((g) => !sq.includes(g)); for (let i = 0; i < 4; i++) sq[i] = sq[i] || rest.shift() || null;
    let lo = 1, hi = 60; while (lo < hi) { const mid = (lo + hi) >> 1; if (wins(sq, mid)) hi = mid; else lo = mid + 1; }
    need.push([lo, four]);
}
need.sort((a, b) => a[0] - b[0]);
const av = (l) => (l.reduce((a, q) => a + q[0], 0) / l.length).toFixed(1);
console.log(`stage ${stage}: mean level needed ${av(need)}, best ${need[0]}, worst ${need[need.length - 1]}`);
for (const g of GIRL_IDS) console.log(g.padEnd(8), 'with her', av(need.filter((q) => q[1].includes(g))), ' without', av(need.filter((q) => !q[1].includes(g))));
