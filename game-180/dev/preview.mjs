/**
 * preview.mjs: the Garden's 1200×630 preview of Hearthbloom: the village square a few weeks in (flower beds,
 * lanterns, the windmill, new neighbours), with the morning's visitors and their requests in the panel.
 *
 *   python3 -m http.server 8180                     # repo root
 *   node game-180/dev/preview.mjs                    # writes garden/img/games/game-180.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8180';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-180.jpg');
const SEED = +(process.env.SEED || 77);
const DAYS = +(process.env.DAYS || 16);
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-180/index.html?debug=1`);
await page.waitForFunction(() => window.__hb, null, { timeout: 60000 });
const info = await page.evaluate(([seed, days]) => {
    const H = window.__hb, S = H.Sim;
    // the bot plays the real rules in the page for a few weeks, then the game loads that save
    const G = S.newGame(seed);
    S.act(G, { t: 'create', name: 'Wren', look: { skin: 1, hairStyle: 2, hairColor: 2, eyes: 2, outfit: 1, outfitColor: 3, acc: 3, pet: 1 } });
    const bot = S.makeBot();
    for (let i = 0; i < 200000 && G.day < days; i++) { S.act(G, S.botCmd(G, bot)); G.events.length = 0; }
    // stop on a morning with visitors
    for (let i = 0; i < 20000 && !(G.mode === 'village' && G.phase === 'morning' && G.requests.length >= 3); i++) { S.act(G, S.botCmd(G, bot)); G.events.length = 0; }
    H.load(S.serialize(G));
    H.UI.hideDayCard();
    return { day: G.day, happy: G.happiness, requests: G.requests.length, residents: G.residents && G.residents.length };
}, [SEED, DAYS]);
console.log(info);
await page.waitForTimeout(1200);
await page.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 88 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
