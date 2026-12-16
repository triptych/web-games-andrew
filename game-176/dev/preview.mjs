/**
 * preview.mjs — the Garden's 1200×630 preview of DEAD AIR '89: the receiver locked on Hollow Pine's weather,
 * the scope standing still, the forecast coming through on the computer.
 *
 *   python3 -m http.server 8176                     # repo root
 *   node game-176/dev/preview.mjs                    # writes garden/img/games/game-176.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8176';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-176.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-176/index.html?debug=1`);
await page.waitForFunction(() => window.__da && __da.mode === 'title', null, { timeout: 60000 });
await page.evaluate(() => {
    __da.start(3);
    __da.night(3);                 // snow on the window
    __da.ui.closeTop();
    // a quarter past midnight, then dial Hollow Pine in by hand (a dev script may read the station)
    for (let i = 0; i < 8; i++) __da.send({ t: 'wait' });
    const s = __da.G.stations.find((x) => x.id === 'khpw');
    __da.send({ t: 'tune', f: s.f });
    __da.send({ t: 'ant', b: Math.round(s.bearing) });
    __da.send({ t: 'filter', w: 'mid' });
});
// let the forecast come through in real time
const found = await page.waitForFunction(() => {
    const G = __da.G, L = G.live.slice(-30);
    return G.lock.id === 'khpw' && L.length === 30 && L.filter((t) => t.s === 'khpw' && t.ok).length >= 27 && G.crash <= 0 && G.clock;
}, null, { timeout: 90000, polling: 100 }).then((h) => h.jsonValue(), () => null);
console.log('clock', found);
await page.evaluate(() => {
    __da.ui.setScreen('live');
    __da.ui.setPane('pc');
    document.getElementById('toasts').innerHTML = '';
});
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
