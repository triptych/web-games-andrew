// The picture for the launcher and share cards: a crowded night, set up through the debug hooks. Writes garden/img/games/game-192.jpg.
import { launch, openPage, HERE } from './harness.mjs';
import path from 'node:path';
const b = await launch(), p = await openPage(b, { width: 1200, height: 630 });
await p.evaluate(() => {
    __ds.night(8); const v = __ds.view, G = __ds.G; v.queue.length = 0; v.wait = 0; let i = 90; G.th.length = 0; G.queue.length = 0;
    for (const [kind, room, hp, prev] of [['stow', 'mess', 14, 'hydro'], ['skit', 'lab', 2, 'engine'], ['ram', 'boiler', 8, 'reactor'], ['queen', 'water', 14, 'cold']]) G.th.push({ id: i++, kind, room, prev, hp, max: hp, claw: 1, acts: 2, stun: 0, shown: 9, brittle: 0, lure: null, lureT: 0, age: 0 });
    G.rooms.boiler.fire = 2; G.rooms.water.wet = 2; G.doors['atrium-ward'].shut = true; G.cat.room = 'atrium'; v.sel = 'ward'; v.reset(G); v.nums = false;
    document.querySelector('#panel').style.display = document.querySelector('#hud').style.display = document.querySelector('#say').style.display = document.querySelector('#back-link').style.display = 'none';
});
await p.waitForTimeout(2500); await p.evaluate(() => { const s = __ds.view.stage; s.tz = 1.75; s.tx = 2.2; s.ty = 0.3; }); await p.waitForTimeout(5000);
await p.screenshot({ path: path.join(HERE, '../../garden/img/games/game-192.jpg'), type: 'jpeg', quality: 86 }); console.log(p.errors.join('\n') || 'ok'); await b.close();
