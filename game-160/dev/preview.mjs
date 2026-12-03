/**
 * preview.mjs — the 1200×630 Garden preview: a sunny late morning in the valley, the apprentice out by a sparkling node
 * by Pip's garden, HUD hidden.
 *   node game-160/dev/preview.mjs        → garden/img/games/game-160.jpg (and dev/shots/preview.png)
 * Env: SEED (world, default 7), FRIEND (who stands nearby, default pip)
 */
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openPage, OUT, HERE } from './harness.mjs';

const browser = await launch();
const page = await openPage(browser, { width: 1200, height: 630 }, { query: '?debug=1&fast=1&q=high' });
await page.evaluate(async ([seed, who]) => {
    __hz.start(seed);
    const Gm = await import('./js/sim/game.js');
    const G = __hz.G;
    G.flags.prologue = true;
    G.clock = 10.5 * 60;
    const s = Gm.npcState(G, who);
    // stand a few steps from the friend
    G.player.x = s.x + (+(new URLSearchParams(location.search).get('dx')) || 5); G.player.z = s.z + 6; G.player.face = Math.PI * 0.8;
}, [+(process.env.SEED || 7), process.env.FRIEND || 'pip']);
await page.waitForFunction(() => __hz.mode === 'play');
await page.waitForTimeout(1500);
for (let i = 0; i < 6 && await page.evaluate(() => __hz.ui.stack.length > 0); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
await page.evaluate(() => { document.getElementById('hud').hidden = true; document.getElementById('touch').hidden = true; for (const id of ['back-link', 'hint', 'toasts']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
await page.waitForTimeout(4000);
const png = path.join(OUT, 'preview.png');
await page.screenshot({ path: png });
for (const e of page.errors) console.log(e);
await browser.close();
const jpg = path.join(HERE, '../../garden/img/games/game-160.jpg');
execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGB').save(${JSON.stringify(jpg)}, quality=86)`]);
console.log(jpg);
