// Real play for the trailer, frame by frame: steps the game by hand and photographs the canvas, so a slow machine still gives smooth film.
//   python3 -m http.server 8199 (repo root), then: node game-199/dev/trailer/capture.mjs     (or ONLY=yard)
// Writes raw/play-<name>.mp4 (1280x720, 24 fps).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), PKG = path.join(HERE, '../../../dev/package'), RAW = path.join(HERE, 'raw'), FPS = 24;
// name, wall, [where, hook, ball], seconds into the throw to start at, length
const CLIPS = [['neon', 5, [0.7, 0, 'split'], 0.4, 2], ['yard', 9, [-2.07, 0, 'blast'], 0.35, 2.3], ['ice', 16, [-2.2, 0.8, 'split'], 0.4, 2.3], ['temple', 23, [0, 0, 'blast'], 0.4, 2.3], ['moon', 26, [0, 0, 'blast'], 0.45, 2.3]];
const only = (process.env.ONLY || '').split(',').filter(Boolean);
await Promise.all(CLIPS.filter((c) => !only.length || only.includes(c[0])).map(async ([name, wall, [x, hook, ball], from, len]) => {
    const dir = path.join(RAW, `f-${name}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })).newPage();
    if (fs.existsSync(PKG)) await p.route('https://unpkg.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(PKG, new URL(r.request().url()).pathname.replace('/three@0.165.0/', ''))) }));
    await p.goto('http://127.0.0.1:8199/game-199/index.html?debug=1'); await p.waitForFunction(() => window.__sb?.mode === 'title');
    await p.evaluate(async ([wall, x, hook, ball, from]) => {
        window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 300));           // the game's own loop stops here
        const s = __sb; s.start(wall); s.view.onEvents(s.G, s.G.events.splice(0)); s.ui.play(false);
        for (const q of ['#back-link', '#banner', '#pops', '#toasts', '#trailer']) { const e = document.querySelector(q); if (e) e.style.display = 'none'; }
        s.view.setFree({ l: 0, t: 0, r: 1280, b: 720 }); s.view.frame(s.G, 0.001); await new Promise((r) => setTimeout(r, 2500));
        s.view.dolly = 0; s.aim(x, hook); s.ball(ball); s.throw(1);
        window.film = (dt) => { s.ff(dt); s.view.onEvents(s.G, s.G.events.splice(0)); s.view.frame(s.G, dt); return document.getElementById('view').toDataURL('image/jpeg', 0.93); };
        for (let t = 0; t < from; t += 1 / 24) film(1 / 24);
    }, [wall, x, hook, ball, from]);
    for (let i = 0; i < len * FPS; i++) fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.jpg`), Buffer.from((await p.evaluate(() => film(1 / 24))).split(',')[1], 'base64'));
    await b.close();
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', path.join(dir, '%03d.jpg'), '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', path.join(RAW, `play-${name}.mp4`)]);
    console.log(name);
}));
