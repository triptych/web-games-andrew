/**
 * preview.mjs — the 1200×630 share and Garden Library picture: the painted title and logo on the left, a live
 * boss fight (bullets, wingmen, a radio call and all) as a tilted panel on the right.
 *
 * The field is a tall column, so a plain 1200×630 screenshot would be mostly dimmed sides. This renders the fight
 * at 720×1280 in one page, then lays it over the title screen in another. It writes dev/shots/preview.jpg; copy
 * it to garden/img/games/game-169.jpg, then `ONLY=game-169 node dev/add-meta.mjs`.
 *
 *   python3 -m http.server 8169          # from the REPO ROOT
 *   node game-169/dev/preview.mjs [sector] [seconds of the fight, real time]
 *   cp game-169/dev/shots/preview.jpg garden/img/games/game-169.jpg
 *
 * Env: BASE (default http://127.0.0.1:8169), PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8169';
const [sector = '1', secs = '9'] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });

// 1. the fight, at the field's own shape
const fight = await (await browser.newContext({ viewport: { width: 720, height: 1280 } })).newPage();
fight.on('pageerror', (e) => console.log('[pageerror]', e.message));
await fight.goto(`${BASE}/game-169/index.html?debug=1&noscenes=1`);
await fight.waitForFunction(() => window.__ss && __ss.mode === 'title');
await fight.evaluate((sector) => {
    __ss.start(7);
    const G = __ss.G;
    Object.assign(G.player, { power: 5, wing: 2 });
    G.score = 1284650; G.chain = 37; G.bestChain = 37; G.nova = 82;
    __ss.jump(sector, 'boss');
    __ss.autoplay(true);                            // the bot flies while the boss arrives and opens fire
}, +sector);
// real time, so the WARNING banner plays out and the boss's entrance finishes
await fight.waitForTimeout(+secs * 1000);
await fight.evaluate(() => { const G = __ss.G; G.player.inv = 0; G.chain = Math.max(G.chain, 37); });
await fight.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = '#hud, #touch, #back-link, #toasts, #comm { visibility: hidden !important; }';
    document.head.appendChild(st);
});
await fight.waitForTimeout(120);
const shot = await fight.screenshot({ type: 'jpeg', quality: 92 });
console.log(await fight.evaluate(() => ({ phase: __ss.G.phase, bullets: __ss.G.ebullets.length, enemies: __ss.G.enemies.length })));

// 2. the title, with the fight laid over it
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await page.goto(`${BASE}/game-169/index.html?debug=1`);
await page.waitForFunction(() => window.__ss && __ss.mode === 'title');
await page.evaluate(async (src) => {
    await document.fonts.ready;
    const st = document.createElement('style');
    st.textContent = `
        #back-link, #title-menu, #version, #best { display: none !important; }
        .title-art { animation: none !important; }
        #title { justify-content: flex-start; padding: 0 0 0 70px; background: none; }
        .title-sheet { width: 520px; background: rgba(16, 6, 40, 0.72); }
        .title-sheet .logo { font-size: 84px; }
        .title-sheet .tagline { font-size: 20px; }
        #pv { position: fixed; right: 70px; top: 22px; height: 586px; border-radius: 14px; transform: rotate(3deg);
              border: 4px solid #4dfcff; box-shadow: 0 0 28px rgba(77, 252, 255, 0.7), 0 14px 40px #000c; z-index: 100; }`;
    document.head.appendChild(st);
    const img = new Image();
    img.id = 'pv';
    img.src = src;
    await img.decode();
    document.body.appendChild(img);
}, 'data:image/jpeg;base64,' + shot.toString('base64'));
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(HERE, 'shots/preview.jpg'), type: 'jpeg', quality: 88 });
await browser.close();
console.log('wrote', path.relative(process.cwd(), path.join(HERE, 'shots/preview.jpg')));
