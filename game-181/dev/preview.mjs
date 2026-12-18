/**
 * preview.mjs — the 1200×630 Garden preview: late afternoon on the beach, the walker at the water's edge with a
 * wave running up the sand, HUD hidden.
 *   node game-181/dev/preview.mjs        → garden/img/games/game-181.jpg (and dev/shots/preview.png)
 * Env: SEED (default 3), HOUR (default 15.2), X, Y (where to stand; default 70, the swash zone)
 */
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openPage, OUT, HERE } from './harness.mjs';

const browser = await launch();
const page = await openPage(browser, { width: 1200, height: 630 });
await page.evaluate(async ([seed, hour, x]) => {
    __tl.start(seed);
    __tl.closeAll();
    const { waterline } = await import('./js/sim/shore.js');
    __tl.view.hourOverride = hour;
    __tl.view.weatherOverride = 'clear';
    __tl.place(x, waterline(__tl.G.sea) - 3.2, 1.2);
}, [+(process.env.SEED || 3), +(process.env.HOUR || 15.2), +(process.env.X || 70)]);
await page.waitForTimeout(800);
await page.evaluate(() => {
    __tl.closeAll();
    for (const id of ['hud', 'touch', 'prompt', 'findcard']) document.getElementById(id).hidden = true;
    for (const id of ['back-link', 'toasts']) document.getElementById(id).style.visibility = 'hidden';
});
await page.waitForTimeout(4000);
const png = path.join(OUT, 'preview.png');
await page.screenshot({ path: png });
for (const e of page.errors) console.log(e);
await browser.close();
const jpg = path.join(HERE, '../../garden/img/games/game-181.jpg');
execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGB').save(${JSON.stringify(jpg)}, quality=86)`]);
console.log(jpg);
