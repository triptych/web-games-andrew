/**
 * preview.mjs: the launcher and share picture: a grand night on the midway, everyone at her own booth.
 *   python3 -m http.server 8201 (repo root), then: node game-201/dev/preview.mjs
 * Writes garden/img/games/game-201.jpg. NAME=/tmp/x.jpg writes elsewhere.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:8201'}/game-201/index.html?debug=1`);
await p.waitForFunction(() => window.__tm && !document.getElementById('btn-gates').disabled);
await p.evaluate(() => {
    const T = window.__tm; T.start(12); T.everyone(3, 12); T.G.phase = 'night'; T.G.day = 12;
    for (const k in T.G.booths) T.G.booths[k] = 4;
    T.act({ t: 'auto' }); T.act({ t: 'open' }); T.view.night.x = T.view.night.tx = 1190; T.ff(13);
    for (const s of ['#hud', '#deck', '#coach', '#back-link', '#toasts']) document.querySelector(s).style.visibility = 'hidden';
    T.view.top = 0; T.view.bottom = -60; T.ui.measure = () => {};
    const l = document.createElement('img'); l.src = 'art/logo.webp'; l.style.cssText = 'position:fixed;left:18px;bottom:12px;width:290px;filter:drop-shadow(0 4px 10px #1b0a30)'; document.body.append(l);
});
await p.waitForTimeout(1500);
await p.screenshot({ path: process.env.NAME || path.join(HERE, '../../garden/img/games/game-201.jpg'), type: 'jpeg', quality: 86 });
await b.close();
