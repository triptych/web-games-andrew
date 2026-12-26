// Print what the bot does in one night. NIGHT=n SKILL=1 SEED=1
import { newGame } from '../js/sim/game.js';
import { botDay, botNight } from '../js/sim/bot.js';
import { visible } from '../js/sim/core.js';
const N = +(process.env.NIGHT || 1), skill = +(process.env.SKILL || 1), G = newGame(+(process.env.SEED || 1));
while (G.night < N && G.phase === 'day') { botDay(G); botNight(G, { skill: 0.35, seed: G.night }); }
botDay(G); let line = [];
const show = () => console.log(`T${G.turn} ⚡${G.power} ♥${G.vit}  ` + G.th.map((t) => `${t.kind}${visible(G, t) ? '' : '?'}@${t.room}:${t.hp}${t.stun ? ' z' + t.stun : ''}`).join('  '));
show();
botNight(G, { skill, onAct: (g, c) => { if (c.t === 'end') { console.log('     ', line.join(', ') || '(nothing)'); line = []; show(); } else line.push(Object.values(c).join(' ')); g.events.length = 0; } });
console.log(G.phase, G.report?.lines, G.report?.loose);
