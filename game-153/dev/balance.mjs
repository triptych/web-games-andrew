// balance.mjs — the macro bot plays planets at a coarse step and prints where it gets to. Not a test; a table.
//   HOURS=6 SKILL=1 SEED=1 DT=0.1 node game-153/dev/balance.mjs
import * as Gm from '../js/sim/game.js';
import * as Bt from '../js/sim/bot.js';
import * as C from '../js/config.js';
const OV = JSON.parse(process.env.OV || '{}');
for (const k in OV) Object.assign(C[k], OV[k]);
const ONLYTAKE = !!process.env.T;
const HOURS = +(process.env.HOURS || 3), SKILL = +(process.env.SKILL ?? 1), DT = +(process.env.DT || 0.1);
const G = Gm.newGame(+(process.env.SEED || 1)), bot = Bt.makeBot({ skill: SKILL });
let lastPlanet = 0, t0 = 0, nextLog = 0;
const log = (msg) => console.log(`${(G.t / 60).toFixed(1).padStart(6)} min  P${G.planet} w${String(G.wave).padStart(3)} max${G.maxWave} L${G.level} N=${G.nanites.toExponential(2)} D=${G.data.toFixed(0)} C=${G.cores} defs=${Object.keys(G.defenders).length} downs=${G.run.downs} ${msg}`);
while (G.t < HOURS * 3600) {
    for (const c of Bt.botCommands(G, bot, DT)) Gm.act(G, c);
    Gm.step(G, DT);
    for (const e of G.events) {
        if (e.type === 'takeover') log(`TAKEOVER planet ${e.planet} after ${((G.t - t0) / 60).toFixed(0)} min`);
        if (e.type === 'launch') { log(`launch +${e.cores} cores`); t0 = G.t; }
        if (e.type === 'assimilate' && process.env.V) log('assimilate ' + e.id);
    }
    G.events.length = 0;
    if (G.t >= nextLog) { nextLog += 600; log(''); }
}
log('end');
