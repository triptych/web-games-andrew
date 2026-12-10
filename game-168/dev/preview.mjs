/**
 * preview.mjs — the 1200×630 share and Garden Library picture: a full crew mid-battle, BOOM! and all.
 *
 * The generic dev/screenshots.mjs photographs the title; this one sets up a battle through the debug
 * hooks. It writes dev/shots/preview.jpg; copy it to garden/img/games/game-168.jpg, then
 * `ONLY=game-168 node dev/add-meta.mjs`.
 *
 *   python3 -m http.server 8168          # from the REPO ROOT
 *   node game-168/dev/preview.mjs [seed] [seconds]
 *   cp game-168/dev/shots/preview.jpg garden/img/games/game-168.jpg
 *
 * Env: BASE (default http://127.0.0.1:8168), PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8168';
const [seed = '4', secs = '38'] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-168/index.html?debug=1`);
await page.waitForFunction(() => window.__bb && __bb.mode === 'title');
await page.evaluate(({ seed, secs }) => {
    __bb.start(seed);
    const G = __bb.G;
    G.gold = 5000;
    G.act = 2;                                     // act 2 foes: sirens, crabs, skeletons, a captain
    __bb.act({ type: 'go', i: 0 });
    for (const crew of ['galleon', 'brig', 'cannon', 'harpoon']) __bb.act({ type: 'hire', crew });
    for (const c of G.roster) { c.lv = 3 + (c.id % 4); c.pend = 0; c.offer = null; }
    __bb.ff(secs);                                 // the bot places everyone and calls the waves
    __bb.select(null);
}, { seed: +seed, secs: +secs });
// a moment of real time, so the shots, bursts and banners of the live frame are on screen
await page.waitForTimeout(900);
// the field alone fills the picture: no HUD, dock, back link or toasts
await page.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = '#hud, #dock, #back-link, #toasts { visibility: hidden !important; }';
    document.head.appendChild(st);
    const v = __bb.view, set = v.setInsets.bind(v);
    v.setInsets = () => { if (v.insets?.top !== 6) set(6, 6, 0); };
});
await page.waitForTimeout(250);
const info = await page.evaluate(() => ({ wave: __bb.G.battle?.wave, foes: __bb.G.battle?.foes.length, units: __bb.G.battle?.units.length, screen: __bb.screen }));
console.log(info);
await page.screenshot({ path: path.join(HERE, 'shots/preview.jpg'), type: 'jpeg', quality: 88 });
await browser.close();
console.log('wrote', path.relative(process.cwd(), path.join(HERE, 'shots/preview.jpg')));
