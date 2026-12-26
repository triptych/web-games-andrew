// A contact sheet of effects and creatures, for looking at. node dev/tour.mjs
import { launch, openPage, OUT } from './harness.mjs';
import path from 'node:path';
const only = process.env.SET || 'a', b = await launch(), p = await openPage(b, { width: 1280, height: 760 });
const go = async (name, code, wait = 300) => { await p.evaluate(`(async () => { ${code} })()`); await p.waitForTimeout(wait); await p.screenshot({ path: path.join(OUT, `tour-${name}.png`) }); };
const set = (list) => `__ds.G.power = 9; __ds.G.th.length = 0; let i = 90; for (const [k, room, hp] of ${JSON.stringify(list)}) __ds.G.th.push({ id: i++, kind: k, room, prev: null, hp, max: hp, claw: 1, acts: 2, stun: 0, shown: 9, brittle: 0, lure: null, lureT: 0, age: 0 }); __ds.view.sync(__ds.G);`;
await p.evaluate(() => { __ds.night(8); __ds.view.queue.length = 0; });
if (only === 'a') {
    await go('kinds', set([['stow', 'mess', 12], ['skit', 'atrium', 2], ['skit', 'atrium', 2], ['shade', 'ward', 4], ['drool', 'lab', 5], ['ram', 'armoury', 8], ['queen', 'water', 14]]) + `__ds.view.look('atrium', 1.9);`, 2500);
    await go('close', `__ds.view.look('mess', 4);`, 2500);
} else {
    await go('fx', set([['stow', 'lab', 12], ['ram', 'boiler', 8], ['drool', 'galley', 5]]) + `for (const c of [{t:'sys',room:'boiler',s:'flame'},{t:'sys',room:'lab',s:'water'},{t:'sys',room:'lab',s:'cryo'},{t:'sys',room:'galley',s:'water'}]) __ds.act(c); __ds.view.look('atrium', 1.3);`, 2600);
    await go('arc', `__ds.G.rooms.water.wet = 2; ` + set([['stow', 'water', 12]]) + `__ds.act({t:'sys',room:'water',s:'arc'}); __ds.view.look('water', 2.4);`, 1100);
}
console.log(p.errors.join('\n') || 'ok'); await b.close();
