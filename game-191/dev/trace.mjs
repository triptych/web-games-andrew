// One run, deck by deck: node dev/trace.mjs seed skill [upgrades 0..1] [maxdeck]
import { newGame, step, act } from '../js/sim/game.js';
import { makeBot, botInput, botShop } from '../js/sim/bot.js';
import { UPGRADES } from '../js/sim/data/upgrades.js';
import { recalc } from '../js/sim/state.js';
const [seed = '1', skill = '0.6', ups = '0', max = '12'] = process.argv.slice(2), DT = 1 / 60;
const G = newGame(+seed); for (const k in UPGRADES) G.R.up[k] = G.P.up[k] = Math.floor(UPGRADES[k].max * +ups + 0.001); recalc(G); Object.assign(G.m, { hull: G.S.hull, bat: G.S.bat, ammo: G.S.ammo, rk: G.S.rk });
let line = `s${seed} k${skill} u${ups}:`;
while (G.R.deck <= +max && G.phase !== 'dead') {
    if (G.phase === 'won') { if (+max <= 12) break; act(G, { t: 'deeper' }); }
    while (G.R.owed) botShop(G); if (G.phase === 'topside') botShop(G, { up: false });
    if (G.phase === 'deck' && (G.m.hull < G.S.hull * 0.6 || G.R.hold.length >= G.S.hold || G.R.streak >= 3)) { act(G, { t: 'topside' }); botShop(G, { up: false }); }
    const c0 = G.P.stat.cores | 0, s0 = G.R.scrip; act(G, { t: 'descend' }); const bot = makeBot({ skill: +skill, thorough: 0.7 }); let q = 0, hits = 0, hurt = 0, by = {}, hull0 = G.m.hull | 0, k0 = G.P.stat.kill | 0;
    for (; q < 800 && !G.left && G.phase === 'deck'; q += DT) { step(G, botInput(G, bot), DT); for (const e of G.events) { if (e.type === 'hurt') { hits++; hurt += e.n; by[e.by] = (by[e.by] || 0) + e.n; } if (e.type === 'open' && e.screen === 'cleared') act(G, { t: 'leave' }); } G.events.length = 0; }
    if (q >= 800 && process.env.DIAG) for (let i = 0; i < 60; i++) { for (let k = 0; k < 30; k++) { step(G, botInput(G, bot), DT); G.events.length = 0; } console.log(G.m.x.toFixed(1), G.m.y.toFixed(1), bot.goal?.id, bot.goal?.o?.k, bot.goal?.path.length, 'stuck', bot.stuck.toFixed(1), 'foes', G.foes.filter((f) => f.st !== 'sleep').map((f) => f.k + ':' + Math.hypot(f.x - G.m.x, f.y - G.m.y).toFixed(0) + ':' + f.st).slice(0, 5).join(' '), 'live', G.live, Object.keys(bot.skip).join(), G.m.near, 'bat', G.m.bat | 0, 'am', G.m.ammo | 0); }
    if (q >= 800) { line += ` | ${G.L.deck} TIMEOUT hull ${G.m.hull | 0} goal ${bot.goal?.id} ${bot.goal?.o?.k} at ${G.m.x.toFixed(1)},${G.m.y.toFixed(1)}`; break; }
    line += `\n  d${G.L.deck} ${G.L.objective.kind} ${q | 0}s hull ${hull0}->${G.m.hull | 0}/${G.S.hull} hurt ${hurt} in ${hits} kills ${(G.P.stat.kill | 0) - k0} +c${(G.P.stat.cores | 0) - c0} +¢${G.R.scrip - s0} guns ${G.R.guns.map((g) => g.id.slice(0, 4) + g.dmg + g.rate + g.eff + g.sig).join(',')} ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e.join(' ')).join(', ')}`;
}
console.log(line, G.phase);
