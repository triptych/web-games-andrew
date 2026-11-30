// pressure.mjs — how much threat a wave carries: the lowest integrity reached per wave, and where enemy damage goes.
//   SKILL=1 HOURS=1 node game-153/dev/pressure.mjs        (OV='{"WAVE":{...}}' overrides config, like balance.mjs)
import * as Gm from '../js/sim/game.js';
import * as Bt from '../js/sim/bot.js';
import * as C from '../js/config.js';
const OV = JSON.parse(process.env.OV || '{}');
for (const k in OV) Object.assign(C[k], OV[k]);
const HOURS = +(process.env.HOURS || 1), SKILL = +(process.env.SKILL ?? 1);
const G = Gm.newGame(+(process.env.SEED || 1)), bot = Bt.makeBot({ skill: SKILL });
const bands = {}; let downs = 0;
const band = (w) => `${G.planet}:${Math.floor((w - 1) / 10) * 10 + 1}-${Math.floor((w - 1) / 10) * 10 + 10}`;
while (G.t < HOURS * 3600 && G.planet < 6) {
    for (const c of Bt.botCommands(G, bot, 0.1)) Gm.act(G, c);
    const t0 = G.run.taken || 0, s0 = G.run.soaked || 0;
    Gm.step(G, 0.1);
    for (const e of G.events) {
        if (e.type === 'wavestats') { const b = (bands[band(e.wave)] ||= { n: 0, min: 0, low: 0, taken: 0, soaked: 0 }); b.n++; b.min += e.minHp; if (e.minHp < 0.5) b.low++; }
        if (e.type === 'down') downs++;
    }
    const b = bands[band(G.wave)] ||= { n: 0, min: 0, low: 0, taken: 0, soaked: 0 };
    b.taken += (G.run.taken || 0) - t0; b.soaked += (G.run.soaked || 0) - s0;
    G.events.length = 0;
}
if (!process.env.SUMMARY) console.log('planet:waves   waves  avg-min-hp  waves<50%  dmg-to-probe-share');
for (const [k, b] of Object.entries(bands)) if (b.n && !process.env.SUMMARY) console.log(k.padEnd(14), String(b.n).padStart(5), (b.min / b.n * 100).toFixed(0).padStart(9) + '%', String(b.low).padStart(9), ((b.taken / Math.max(1e-9, b.taken + b.soaked)) * 100).toFixed(0).padStart(12) + '%');
console.log('downs', downs, 'hours', (G.t / 3600).toFixed(2), 'planet', G.planet);
// one line per world: average lowest integrity for waves 1–40 and 41–50, downs, minutes
if (process.env.SUMMARY) {
    const per = {};
    for (const [k, b] of Object.entries(bands)) {
        const [p, r] = k.split(':'); const late = r.startsWith('41');
        const o = (per[p] ||= { e: 0, en: 0, l: 0, ln: 0 });
        if (late) { o.l += b.min; o.ln += b.n; } else { o.e += b.min; o.en += b.n; }
    }
    console.log('SUMMARY', Object.entries(per).map(([p, o]) => `P${p} ${(o.e / Math.max(1, o.en) * 100).toFixed(0)}/${(o.l / Math.max(1, o.ln) * 100).toFixed(0)}%`).join('  '));
}
