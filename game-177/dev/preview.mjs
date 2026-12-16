/**
 * preview.mjs — the Garden's 1200×630 preview of WYRM ROM: down in C:\GAMES on a VGA card, a Pixel Ghoul two steps
 * down the corridor, your fire drake beside you breathing at it.
 *
 *   python3 -m http.server 8177                     # repo root
 *   node game-177/dev/preview.mjs                    # writes garden/img/games/game-177.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8177';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-177.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-177/index.html?debug=1`);
await page.waitForFunction(() => window.__wr && __wr.mode === 'title' && __wr.sprites().failed === 0, null, { timeout: 60000 });
const ok = await page.evaluate(() => {
    __wr.start(7);
    const G = __wr.G, d = G.dragons[0];
    Object.assign(G.hw, { ram: 1, cpu: 1, gfx: 1 });            // VGA, and C:\GAMES open
    Object.assign(d, { level: 7, el: 'ember', hunger: 90, mood: 90, energy: 100 });
    __wr.enter(1);
    // face the longest straight corridor from the ladder and put a ghoul two cells down it
    const D = G.D, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    const open = (x, y) => D.grid[y * D.n + x] !== '#';
    let best = -1, len = 0;
    for (let k = 0; k < 4; k++) {
        let n = 0;
        while (open(D.x + DX[k] * (n + 1), D.y + DY[k] * (n + 1))) n++;
        if (n > len) { len = n; best = k; }
    }
    if (best < 0 || len < 2) return false;
    D.dir = best;
    D.foes = D.foes.filter((f) => Math.abs(f.x - D.x) + Math.abs(f.y - D.y) > 6);
    D.foes.push({ id: 'pv', type: 'ghoul', boss: false, x: D.x + DX[best] * 2, y: D.y + DY[best] * 2, hp: 90, max: 90, frozen: 0, awake: true, slow: 0 });
    __wr.crawl.snap(D);
    return len;
});
console.log('corridor', ok);
await page.waitForFunction(() => !__wr.busy(), null, { timeout: 20000 });
await page.waitForTimeout(600);
// the drake breathes: the flames are on screen a moment later
await page.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
await page.keyboard.press('KeyB');
await page.waitForTimeout(220);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
