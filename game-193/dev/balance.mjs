// Whole lives, played by the bot, as a table. SEEDS=n DIFF=balanced SKILL=1 AWAY=8 node game-193/dev/balance.mjs
import { newGame } from '../js/sim/game.js';
import { playLife } from '../js/sim/bot.js';
import { makeRng } from '../js/rng.js';
const E = process.env, N = +(E.SEEDS || 4), diff = E.DIFF || 'balanced', skill = +(E.SKILL || 1), away = +(E.AWAY || 0), mercy = +(E.MERCY || 0.5);
const agg = {}; let js = [], ends = 0, trials = [0, 0], t0 = Date.now();
for (let s = 1; s <= N; s++) {
    const G = newGame(s * 101, { diff });
    const r = playLife(G, { skill, mercy, love: E.LOVE || ['mei', 'oye', 'killa'][s % 3], hoursAway: away, rng: makeRng(s * 77), maxJourneys: +(E.MAX || 50) });
    if (r.done) ends++;
    js.push(G.stats.journeys);
    for (const b of r.log) {
        if (b.kind === 'trial') { trials[b.won ? 0 : 1]++; continue; }
        if (b.kind === 'stall') { console.log('STALL', s, b); continue; }
        const k = `${b.region ?? '-'}${b.region ? (b.road === 'near' ? 'a' : 'b') : ''} ${b.node === 'gate' ? 'gate' : b.kind}${b.boss === 'void2' ? '2' : ''}`, a = agg[k] || (agg[k] = { n: 0, w: 0, r: 0, l: 0, fl: 0, hp: 0, c: 0 });
        a.n++; a.w += b.won; a.r += b.rounds; a.l += b.lvl; a.fl += b.flvl; a.hp += b.won ? b.hp : 0; a.c += b.chars;
    }
    if (E.V) console.log('seed', s, r.done ? 'finished' : 'NOT', 'journeys', G.stats.journeys, 'L', G.hero.level, 'temper', G.hero.temper, 'arts', Object.values(G.hero.arts).map((a) => a.lv).join('/'), 'stations', Object.values(G.stations).map((x) => x.lvl).join(''), 'bond', Object.values(G.comp).map((c) => c.bond | 0).join('/'), 'res', JSON.stringify(G.res), 'R/C', G.hero.resolveAll, G.hero.compassionAll, 'wed', G.wed, G.ending, 'ch', Object.values(G.comp).map((c) => c.ch).join(''), 'keeps', Object.keys(G.keepsakes).length, 'nodes', G.hero.nodes.length, 'perks', Object.values(G.stations).map((x) => x.perks.length).join(''));
}
console.log(`${diff} skill ${skill} away ${away}h: finished ${ends}/${N}, journeys ${js.join(' ')}, tribulations won ${trials[0]} lost ${trials[1]}, ${Date.now() - t0} ms`);
console.log('where        n   win  rounds  level  foe   hp left  characters');
for (const k of Object.keys(agg).sort()) { const a = agg[k], f = (x, d = 1) => (x / a.n).toFixed(d).padStart(5); console.log(k.padEnd(10), String(a.n).padStart(3), f(a.w * 100, 0) + '%', f(a.r), ' ', f(a.l), f(a.fl), ' ', ((a.hp / Math.max(1, a.w)) * 100).toFixed(0).padStart(4) + '%', '   ', f(a.c)); }
