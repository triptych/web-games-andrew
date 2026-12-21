/**
 * play.mjs: open the real game, run a snippet, take a screenshot.
 *
 *   node game-186/dev/play.mjs <name> "<js>" [waitMs] [w h] [touch]
 *   node game-186/dev/play.mjs atrium "__wl.until(G => G.ch === 11 && G.timer && !G.mode); return __wl.G.score"
 *
 * The snippet runs with ?debug=1&fast=1 as the body of an async function: `return` a value to print it.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), BASE = process.env.BASE ?? 'http://127.0.0.1:8186';
const [name = 'shot', code = '', wait = '1200', w = '1280', h = '760', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR ?? 1), hasTouch: !!touch, isMobile: !!touch })).newPage();
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto(`${BASE}/game-186/index.html?debug=1&fast=1`); await p.waitForFunction(() => window.__wl);
if (code) { const out = await p.evaluate(`(async () => { ${code} })()`); if (out !== undefined) console.log(JSON.stringify(out, null, 1)); }
await p.waitForTimeout(+wait); await p.screenshot({ path: path.join(HERE, 'shots', name + '.png') }); await b.close();
