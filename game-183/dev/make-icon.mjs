/**
 * make-icon.mjs — screenshot dev/icon.html (the icon, painted in code) to a 1024 px PNG, then derive the sizes:
 *
 *   node game-183/dev/make-icon.mjs                        # → /tmp/game-183-icon/game-183.png
 *   ONLY=game-183 python3 dev/make-icons.py --src /tmp/game-183-icon
 *
 * AVATAR=1 does the same for Ivy's Pocket Garden portrait (dev/avatar.html):
 *   AVATAR=1 node game-183/dev/make-icon.mjs               # → /tmp/game-183-avatar/game-183.png
 *   ONLY=game-183 python3 dev/make-avatars.py --src /tmp/game-183-avatar
 *
 * AVATAR=sprite does Ivy's Lounge turnaround (dev/sprite.html):
 *   AVATAR=sprite node game-183/dev/make-icon.mjs          # → /tmp/game-183-sprite/game-183.png
 *   python3 dev/make-sprites.py --src /tmp/game-183-sprite --only game-183 && python3 dev/make-sprites.py --cast
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE ?? 'http://127.0.0.1:8183';
const AV = process.env.AVATAR || '';
const PAGE = AV === 'sprite' ? 'sprite' : AV ? 'avatar' : 'icon';
const OUT = process.env.OUT ?? `/tmp/game-183-${PAGE}`;
const SIZE = PAGE === 'sprite' ? { width: 1600, height: 900 } : { width: 1024, height: 1024 };
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: SIZE });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-183/dev/${PAGE}.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
await page.screenshot({ path: `${OUT}/game-183.png` });
console.log('wrote', `${OUT}/game-183.png`);
await browser.close();
