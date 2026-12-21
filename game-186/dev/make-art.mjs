/**
 * make-art.mjs: saves what dev/art.html draws. Then the repo's own scripts cut the sizes:
 *
 *   python3 -m http.server 8186 (repo root) ; node game-186/dev/make-art.mjs [outdir]
 *   ONLY=game-186 python3 dev/make-icons.py --src <outdir>/icon
 *   ONLY=game-186 python3 dev/make-avatars.py --src <outdir>/avatar      (then set "art" back to "code" in avatar.json)
 *   cp <outdir>/sprite/game-186.png game-186/avatar/sprite.png ; python3 dev/make-sprites.py --cast
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2] ?? '/tmp/game-186-art', BASE = process.env.BASE ?? 'http://127.0.0.1:8186';
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined }), p = await b.newPage();
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
for (const what of ['icon', 'avatar', 'sprite']) {
    await p.goto(`${BASE}/game-186/dev/art.html?what=${what}`); await p.waitForFunction(() => window.done);
    const url = await p.evaluate(() => document.getElementById('c').toDataURL('image/png')); fs.mkdirSync(path.join(out, what), { recursive: true });
    fs.writeFileSync(path.join(out, what, 'game-186.png'), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
