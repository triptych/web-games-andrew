// The picture for the launcher and share cards: a combo on Sunny Side Up. Writes garden/img/games/game-197.jpg. NAME=/tmp/x.jpg writes elsewhere.
import { launch, openPage, HERE } from './harness.mjs';
import path from 'node:path';
const b = await launch(), p = await openPage(b, { width: 1200, height: 630 });
await p.evaluate(async () => {
    __lt.halt(); __lt.settings.taught = 'swap,plunge,flip,bumper,toy,fire'; __lt.settings.hints = false; __lt.start('sunny', 11); await new Promise((r) => setTimeout(r, 2500)); await __lt.settle(); const G = __lt.G; G.score = 8245300; G.charge = 160; G.pfx = 3; G.pfxT = 4; for (const [i, s] of [[9, 'silver'], [26, 'bump'], [40, 'v']]) G.cells[i].sp = s; await __lt.settle();
    for (const s of ['#hud', '#back-link', '#tip']) document.querySelector(s).style.display = 'none'; const v = __lt.view; v.table.setGlass(2.9); v.stage.frame({ l: 480, r: 20, t: 6, b: 6 }, v.table.corners); const h = document.createElement('div'); h.innerHTML = '<h1 class="logo" style="position:fixed;left:60px;top:170px;font-size:128px;z-index:20;text-align:left"><span>Lucky</span><span>Tilt</span></h1>'; document.body.append(h);
    const m = __lt.best(); __lt.act({ t: 'swap', ...m }); __lt.tick(0.3); v.call({ type: 'call', name: 'JACKPOT', say: '', tier: 3, combo: 12, pts: 0 }); document.getElementById('banner').style.display = 'none'; v.shot({ i: 26, sp: 'bump', c: 4, d: 0 }); v.shot({ i: 40, sp: 'v', c: 1, d: 0 }); v.board.say('JACKPOT', { top: 'COMBO 12', now: true, hold: 9 }); __lt.tick(0.42); v.layout = () => {}; __lt.tick(0.12);
});
await p.waitForTimeout(700); await p.screenshot({ path: process.env.NAME || path.join(HERE, '../../garden/img/games/game-197.jpg'), type: 'jpeg', quality: 86 }); console.log(p.errors.join('\n') || 'ok'); await b.close();
