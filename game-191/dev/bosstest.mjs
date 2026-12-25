// Boss fights on their own, with the gear a run has about then: how long, how much hull, who wins.
//   node game-191/dev/bosstest.mjs [seeds] [skill]
import { newGame, step, act } from '../js/sim/game.js'; import { makeBot, botInput } from '../js/sim/bot.js'; import { recalc, perkWeights } from '../js/sim/state.js';
const [N = 8, skill = 0.75] = (process.argv[1]?.endsWith('bosstest.mjs') ? process.argv.slice(2) : []).map(Number), DT = 1 / 60;
export function bossRun(d, s, { skill = 0.75, alert = 0, god = false } = {}) {
    const G = newGame(s * 71 + d), P = G.P, R = G.R, gun = R.guns[0]; R.alert = alert;
    for (const k of ['hull', 'shield', 'gunnery', 'battery', 'ordnance']) R.up[k] = P.up[k] = Math.min(4, Math.floor(d / 3));
    const lv = Math.min(12, Math.round(d * 0.9)); for (let i = 0; i < lv; i++) gun[['dmg', 'rate', 'eff'][i % 3]]++; for (const k of ['dmg', 'rate', 'eff']) gun[k] = Math.min(4, gun[k]); if (d > 5) gun.sig = 1 + s % 2; if (d > 5) R.rt.payload = 2;
    for (let i = 1; i < d; i++) { const w = perkWeights(G); let t = 0; for (const q of w) t += q.w; let r = G.rng() * t, j = 0; while (j < w.length - 1 && (r -= w[j].w) > 0) j++; R.perks[w[j].id] = (R.perks[w[j].id] || 0) + 1; }
    recalc(G); R.deck = d; act(G, { t: 'descend' }); recalc(G); const m = G.m, S = G.S; Object.assign(m, { hull: S.hull, shield: S.shield, ammo: S.ammo, bat: S.bat, rk: S.rk }); G.god = god;
    const b = G.foes.find((f) => f.id === G.bossFoe), r = G.L.rooms[b.room]; G.foes = G.foes.filter((f) => f.room === b.room); m.x = r.x + r.w / 2; m.y = r.y + r.h - 3; R.hold = ['foam', 'foam'];
    const bot = makeBot({ skill, thorough: 0.4 }), out = { t: 0, intro: 0, won: false, order: '' };
    for (; out.t < 240; out.t += DT) { step(G, botInput(G, bot), DT); for (const e of G.events) { if (e.type === 'boss') out.order += 'b'; if (e.type === 'bossdead') out.order += 'd'; } G.events.length = 0; if (out.order.includes('d')) { out.won = true; break; } if (R.over) break; }
    out.lost = Math.round(G.R.deckStat.lost || 0); out.hull = S.hull; return out;
}
if (process.argv[1]?.endsWith('bosstest.mjs')) for (const d of [3, 6, 9, 12]) { const q = Array.from({ length: N }, (_, i) => bossRun(d, i + 1, { skill })); const med = (k) => q.map((x) => x[k]).sort((a, b) => a - b)[N >> 1]; console.log(`deck ${d}: won ${q.filter((x) => x.won).length}/${N}, median ${med('t').toFixed(0)} s, hull lost ${med('lost')} of ${q[0].hull}, each: ${q.map((x) => `${x.won ? '' : '✗'}${x.t.toFixed(0)}`).join(' ')}`); }
