// The 1200x630 share picture: garden/img/games/game-190.jpg.   node game-190/dev/preview.mjs
import { launch, openPage, HERE } from './harness.mjs';
import path from 'node:path';
const b = await launch(), p = await openPage(b, { width: 1200, height: 630 });
await p.addScriptTag({ path: path.join(HERE, 'state.js') });
await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), G = demo(0, 17.2); delete G.built.dome; G.player.x = 36.4; G.player.y = 28.2; G.player.dir = 'e'; for (const k of ['meet','sleep','harvest','sell','scrub','galley','smelt','scrubber','order','barn','cow','friend','workshop','tool','lab','bloom40','pad','date','observatory','fountain','bloom75','dome','wed','bloom100']) G.goals[k] = 1; __sf.input.last = 'touch'; G.events.length = 0; __sf.view.zoom = 0.86; __sf.view.w = 0;
    const put = { idris: [37.6, 28.2, 'w'], pip: [47.5, 27.2, 's'], soren: [47, 29.6, 'w'], oona: [30, 28.4, 's'] }; for (const w in put) Object.assign(G.people[w], { x: put[w][0], y: put[w][1], dir: put[w][2], wait: 99, route: null }); Object.assign(G.animals[0], { x: 38.8, y: 30.2 }); Object.assign(G.animals[2], { x: 35.6, y: 29.6 });
    for (const a of G.animals) a.wait2 = 99;
    const st = document.createElement('style'); st.textContent = '#hud,#banner,#toasts,#back-link{display:none!important} .pv{position:fixed;left:0;right:0;bottom:20px;text-align:center;z-index:99;font:700 104px/1 Fredoka;color:#fffaf0;text-shadow:0 5px 0 #2f6f78,0 0 4px #2f6f78,0 8px 26px rgba(20,30,70,.7)}'; document.head.append(st); const d = document.createElement('div'); d.className = 'pv'; d.textContent = 'Starfallow'; document.body.append(d); __sf.view.cam.on = false; await wait(1800); __sf.view.hearts(37, 26.6, 6); __sf.view.texts = []; await wait(350);
});
await p.screenshot({ path: path.join(HERE, '../../garden/img/games/game-190.jpg'), type: 'jpeg', quality: 88 }); await b.close();
