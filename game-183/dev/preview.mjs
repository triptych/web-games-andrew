/**
 * preview.mjs — the 1200×630 share and Garden Library picture: a three-monster squad mid-fight.
 *
 * The generic dev/screenshots.mjs photographs the title; this one sets the picture up through the debug
 * hooks. It writes dev/shots/preview.jpg; copy it to garden/img/games/game-183.jpg, then
 * `ONLY=game-183 node dev/add-meta.mjs`.
 *
 *   python3 -m http.server 8183          # from the REPO ROOT
 *   node game-183/dev/preview.mjs
 *   cp game-183/dev/shots/preview.jpg garden/img/games/game-183.jpg
 *
 * Env: BASE (default http://127.0.0.1:8183), AREA (default 2, the graveyard), WAIT (ms), PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8183';
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-183/index.html?debug=1`);
await page.waitForFunction(() => window.__mlm, null, { timeout: 60000 });
await page.evaluate((area) => {
    __mlm.start(11);
    __mlm.talkAll();
    // a hand-stitched squad of mixed families, so the picture shows off the parts system
    const G = __mlm.G;
    const sets = [
        [['bat', 'head'], ['pumpkin', 'torso'], ['fuzz', 'arms'], ['bone', 'legs'], ['bat', 'back'], ['squid', 'tail']],
        [['squid', 'head'], ['slime', 'torso'], ['squid', 'arms'], ['slime', 'legs'], ['ghost', 'back'], ['fuzz', 'tail']],
        [['pumpkin', 'head'], ['bone', 'torso'], ['mummy', 'arms'], ['fuzz', 'legs'], ['pumpkin', 'back'], ['bat', 'tail']],
    ];
    sets.forEach((set, m) => { for (const [fam, type] of set) { const uid = G.nextUid++; G.parts[uid] = { uid, fam, type, lvl: 6 }; G.mons[m].slots[type] = uid; } });
    G.unlocked = 6;
    __mlm.send({ t: 'send', area });
}, +(process.env.AREA ?? 2));
// let the squad walk in and trade a few hits (and keep the quest toast out of the picture)
await page.addStyleTag({ content: '#toasts { display: none !important; }' });
await page.waitForFunction(() => (__mlm.seen.hit || 0) >= 6, null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(+(process.env.WAIT ?? 300));
await page.screenshot({ path: path.join(HERE, 'shots', 'preview.jpg'), type: 'jpeg', quality: 82 });
console.log('wrote', path.join('game-183/dev/shots/preview.jpg'));
await browser.close();
