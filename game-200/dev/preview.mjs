/**
 * preview.mjs: the launcher and share picture. The Vesper on the desk, half brushed, with the loupe on its warning.
 *   python3 -m http.server 8200 (repo root), then: node game-200/dev/preview.mjs
 * Writes garden/img/games/game-200.jpg. NAME=/tmp/x.jpg writes elsewhere.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:8200'}/game-200/index.html?debug=1`);
await p.waitForFunction(() => window.__poc);
await p.evaluate(async () => {
    await document.fonts.load('40px "IM Fell English"');
    const { GameState: G, Renderer: R, Parlor } = __poc;
    G.s.index = 11; G.arrive(); G.s.coins = 107; G.s.rep = 4.6; G.s.insight = 31; document.querySelector('#title').hidden = true; document.querySelector('#shop').inert = false; Parlor.playing = true;
    R.tab = 'notices'; R.all(); R.say(G.curio.patron.hello, true);
    G.s.visit.clean.front = [...R.dustCells].filter((c) => c % 21 < 13); R.curio();
    G.s.tool = 'loupe'; Parlor.use('band'); R.over = true; R.pos = { x: 196, y: 288 }; R.held = null; R.cursor(); R.note('<b>The etched warning.</b> WHAT I GIVE YOU OF AN EVENING I TAKE FROM ANOTHER.');
    for (const s of ['#stats > :last-child', '#back-link', '#toast', '#btn-save', '#btn-reset', '#btn-help']) document.querySelector(s).style.display = 'none';
    document.querySelector('#bar').style.paddingLeft = 0;
    const t = document.createElement('div'); t.innerHTML = 'Parlor of Curios'; t.style.cssText = 'position:fixed;left:0;right:0;top:4px;text-align:center;font:46px/1 var(--serif);color:#f8e6b4;text-shadow:0 2px 0 #5c3210,0 4px 14px #000'; document.body.append(t);
    document.querySelector('#title-plate').style.display = 'none';
});
await p.waitForTimeout(500);
await p.screenshot({ path: process.env.NAME || path.join(HERE, '../../garden/img/games/game-200.jpg'), type: 'jpeg', quality: 86 });
await b.close();
