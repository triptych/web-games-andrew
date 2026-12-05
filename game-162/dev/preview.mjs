/**
 * preview.mjs — the 1200×630 Garden preview and share picture: a party of four against the Sunken Choir.
 *
 *   python3 -m http.server 8162          # from the REPO ROOT
 *   node game-162/dev/preview.mjs        # writes garden/img/games/game-162.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8162';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-162.jpg');

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-162/index.html?debug=1`);
await page.waitForFunction(() => window.__sb);
await page.evaluate(async () => {
    const { startBattle } = await import('./js/sim/battle.js');
    __sb.start(12);
    while (__sb.mode === 'scene') __sb.act({ t: 'scene' });
    __sb.act({ t: 'create', name: 'Ash', cls: 'knight', look: 'knight_f' });
    while (__sb.mode === 'scene') __sb.act({ t: 'scene' });
    const G = __sb.G;
    G.gold = 99999;
    __sb.act({ t: 'recruit', name: 'Wren', cls: 'mage', look: 'mage_m' });
    __sb.act({ t: 'recruit', name: 'Lia', cls: 'cleric', look: 'cleric_f' });
    __sb.act({ t: 'recruit', name: 'Rook', cls: 'monk', look: 'monk_m' });
    G.sages.forest = 1; G.flags.sage_forest = 1;
    G.loc = { at: 'world', node: 'saltreach' };
    __sb.act({ t: 'enter', d: 'tide', floor: 3 });
    while (__sb.mode === 'scene') __sb.act({ t: 'scene' });
    startBattle(G, [{ mid: 'lantern_eel', lv: 14 }, { mid: 'angler', lv: 16 }, { mid: 'siren_jelly', lv: 14 }], { bg: 'bg-tide', music: 'tide' });
    __sb.act({ t: 'noop' });
});
await page.waitForTimeout(1500);
// the picture is the game, not the toasts from setting it up or the touch deck (headless reports a coarse pointer)
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; document.getElementById('touch').hidden = true; });
await page.waitForTimeout(100);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
