/** preview.mjs: the 1200×630 Library preview, garden/img/games/game-186.jpg, from a real moment of the story.
 *  python3 -m http.server 8186 (repo root), then: node game-186/dev/preview.mjs */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), BASE = process.env.BASE ?? 'http://127.0.0.1:8186';
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(`${BASE}/game-186/index.html?debug=1&fast=1`); await p.waitForFunction(() => window.__wl); await p.waitForTimeout(1200);
await p.addStyleTag({ content: '#back-link, #menu > :not(p) { display: none !important } #app { display: block !important; padding: 14px !important } #tube { width: 100%; height: 602px !important } #menu { padding: 0 !important } #menu p { font-size: 34px }' });
await p.waitForTimeout(900);
await p.screenshot({ path: path.join(ROOT, 'garden/img/games/game-186.jpg'), type: 'jpeg', quality: 86 });
await b.close();
