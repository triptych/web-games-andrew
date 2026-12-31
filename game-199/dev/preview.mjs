// The picture for the launcher and share cards: a pure throw meets Lights Out. Writes garden/img/games/game-199.jpg. NAME=/tmp/x.jpg writes elsewhere.
//   python3 -m http.server 8199 (repo root), then: node game-199/dev/preview.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), PKG = path.join(HERE, '../../dev/package');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
if (fs.existsSync(PKG)) await p.route('https://unpkg.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(PKG, new URL(r.request().url()).pathname.replace('/three@0.165.0/', ''))) }));
await p.goto((process.env.BASE ?? 'http://127.0.0.1:8199') + '/game-199/index.html?debug=1');
await p.waitForFunction(() => window.__sb?.mode === 'title');
await p.evaluate(async () => {
    __sb.start(5); await new Promise((r) => setTimeout(r, 2500));
    __sb.ui.play(false); __sb.ui.tip(''); __sb.view.dolly = 1; __sb.aim(1.6);
    document.querySelector('#back-link').style.display = document.querySelector('#pops').style.display = document.querySelector('#banner').style.display = 'none';
    const i = document.createElement('img'); i.src = 'art/logo.webp'; i.style.cssText = 'position:fixed;left:36px;top:30px;width:480px;z-index:9;filter:drop-shadow(0 8px 14px #000a)'; document.body.append(i); await i.decode();
    __sb.throw(1); while (__sb.G.phase === 'roll') __sb.ff(1 / 120); __sb.ff(0.16);
    const { view, G } = __sb, frame = view.frame.bind(view); view.dolly = 1; view.onEvents(G, G.events.splice(0));
    view.frame = () => {}; for (let k = 0; k < 7; k++) frame(G, 0.02); view.shake = 0; view.dolly = 1; frame(G, 0.001);
});
await p.waitForTimeout(150);
await p.screenshot({ path: process.env.NAME || path.join(HERE, '../../garden/img/games/game-199.jpg'), type: 'jpeg', quality: 86 });
await b.close();
