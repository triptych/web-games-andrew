/**
 * seeds.mjs — the bot plays whole games on many seeds and lists every one it doesn't win cleanly.
 * The simtest's balance table uses a few seeds; this finds the valley that breaks a rule or the bot.
 *
 *   node game-176/dev/seeds.mjs                 # seeds 1–60 at skill 1
 *   node game-176/dev/seeds.mjs 1 200 0.6       # from, to, skill
 *
 * Exits 1 if any seed is lost at skill ≥ 0.6, or if more than 1 in 20 is lost below that.
 */
import { newGame, step, act } from '../js/sim/game.js';
import { makeBot, botCmds } from '../js/sim/bot.js';

const [from = 1, to = 60, skill = 1] = process.argv.slice(2).map(Number);
const DT = 1 / 120;
const lost = [], dawned = [], minutes = [];
for (let seed = from; seed <= to; seed++) {
    const G = newGame(seed), bot = makeBot({ skill, seed });
    while (!G.over && G.total < 5000) {
        for (const c of botCmds(G, bot, DT)) act(G, c);
        step(G, DT);
        G.events.length = 0;
    }
    minutes.push(G.total / 60);
    if (!G.won) lost.push({ seed, night: G.night, goals: Object.keys(G.goals).filter((k) => k.startsWith(G.night + ':')) });
    else if (G.stats.dawns) dawned.push({ seed, dawns: G.stats.dawns });
}
minutes.sort((a, b) => a - b);
const n = to - from + 1;
console.log(`skill ${skill}, seeds ${from}–${to}: won ${n - lost.length}/${n}, ${dawned.length} needed a dawn, ` +
    `median ${minutes[n >> 1].toFixed(0)} min, slowest ${minutes[n - 1].toFixed(0)} min`);
for (const l of lost) console.log('  lost', JSON.stringify(l));
for (const d of dawned) console.log('  dawn', JSON.stringify(d));
const bad = skill >= 0.6 ? lost.length > 0 : lost.length > n / 20;
process.exit(bad ? 1 : 0);
