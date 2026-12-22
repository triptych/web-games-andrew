/**
 * balance.mjs — a macro bot plays the whole campaign and prints one line per raid.
 *   SKILL=1 SEED=5 HOURS=3 TO=34 node game-188/dev/balance.mjs
 * Run several skills or seeds at once as separate processes; each takes a few seconds.
 */
import { newGame, step } from '../js/sim/game.js';
import { makeBot, botPlay, botEvents } from '../js/sim/bot.js';
const E = process.env, G = newGame(+(E.SEED || 5)), b = makeBot({ skill: +(E.SKILL || 1) });
let lost = 0, k = 0;
const t0 = Date.now();
while (G.cleared < +(E.TO || 34) && G.t < +(E.HOURS || 3) * 3600) {
    step(G, 1 / 30);
    if (++k % 8 === 0) botPlay(G, b, 8 / 30);
    if (!G.events.length) continue;
    botEvents(b, G.events);
    for (const e of G.events) {
        if (e.type === 'raidlost') lost++;
        if (e.type === 'raidwon') { console.log(`${String(e.n + 1).padStart(3)} ${(G.t / 60).toFixed(0).padStart(4)}m lost ${lost} hearts ${e.hearts}/${e.max} defenders ${G.towers.map((t) => t.lvl).join('')} goblins ${G.gob.length} hearth ${G.b.hearth} shed ${G.b.workshop} · ${Object.entries(G.res).map(([r, n]) => `${r} ${Math.round(n)}`).join(' ')}`); lost = 0; }
    }
    G.events.length = 0;
}
console.log(`skill ${b.skill}: cleared ${G.cleared} in ${(G.t / 60).toFixed(0)} min, lost since ${lost}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
