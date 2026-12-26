// Open the real game, run a snippet, take a screenshot. node game-193/dev/play.mjs name "js" [waitMs] [w h] [touch]   (window.__iv is there; Q='&fast=4')
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [name = 'shot', code = '', wait = '900', w = '1280', h = '760', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }), t = touch === 'touch';
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: t, isMobile: t })).newPage();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text(), m.location().url); }); p.on('pageerror', (e) => console.log('[pageerror]', e.stack));
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:8193'}/game-193/index.html?debug=1${process.env.Q || ''}`); await p.waitForFunction(() => window.__iv, null, { timeout: 30000 });
if (code) { const o = await p.evaluate(`(async () => { const iv = window.__iv, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); ${code} })()`); if (o !== undefined) console.log(JSON.stringify(o)); }
await p.waitForTimeout(+wait); await p.screenshot({ path: path.join(HERE, 'shots', name + '.png') }); await b.close();
