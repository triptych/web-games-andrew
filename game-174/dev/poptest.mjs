/**
 * poptest.mjs — look for scenery popping in. Steps the camera along a whole leg 1 m a frame (grain off, no
 * oddities, no enemies) and counts, per frame, the pixels in the top 62% of the picture that jump by more than
 * 60 (r + g + b) from the frame before. A frame well above its neighbours is a pop, or a near thing leaving
 * the frame: dump those frames to see which.
 *
 *   node game-174/dev/poptest.mjs [biome] [weather] [hour] [metres] [dump frames, e.g. 450,806]
 *   node game-174/dev/poptest.mjs ruins clear 19 900
 *
 * Needs the dev server (BASE, default http://127.0.0.1:8174). Dumped frames go to dev/shots/pop-*.png.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8174';
const [biome = 'ruins', weather = 'clear', hour = '13', len = '900', dump = ''] = process.argv.slice(2);
const DUMP = dump.split(',').filter(Boolean).map(Number);
import fs from 'node:fs';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-174/index.html?debug=1`);
await page.waitForFunction(() => window.__lc);
const out = await page.evaluate(async ([biome, weather, hour, len, DUMP]) => {
    let D, T;
    for (let seed = 1; seed < 80 && !D; seed++) {
        __lc.start(seed);
        for (const r of __lc.Gm.roadsFrom(__lc.G)) {
            __lc.start(seed); __lc.travel(r.to);
            if (__lc.G.drive.biome === biome && __lc.G.drive.len > +len + 100) { D = __lc.G.drive; T = __lc.Gm.trackOf(__lc.G); break; }
        }
    }
    if (!D) return 'none';
    const G = __lc.G, v = __lc.view;
    D.ents = []; D.runnerT = D.wraithT = D.droneT = 1e9; D.weather = weather; G.hour = +hour;
    // freeze the main loop: pause the game so only our frames draw
    __lc.ui.openScreen('pause');
    await new Promise((r) => setTimeout(r, 300));
    __lc.ui.closeScreen('pause');
    const W = v.R.W, H = v.R.H;
    let prev = null; const res = [];
    v.odd.list = []; v.odd.boltT = 1e9; v.odd.spawn = () => {};
    let tt = 0, tmax = 0, tris = 0;
    for (let s = 40; s < +len; s += 1) {
        D.car.s = s; D.car.d = 0; D.car.v = 0; D.car.a = 0; G.hour = +hour;
        const t0 = performance.now();
        v.frame(G, 1 / 30, s, { grain: 0, cam: 'chase' });
        const tf = performance.now() - t0; tt += tf; tmax = Math.max(tmax, tf); tris = Math.max(tris, v.R.tris);
        const px = v.R.img.data;
        if (DUMP.includes(s) || DUMP.includes(s + 1)) (globalThis.__dumps = globalThis.__dumps || {})[s] = v.canvas.toDataURL();
        if (prev) {
            let n = 0;
            for (let y = 0; y < H * 0.62; y++) for (let x = 0; x < W; x++) {
                const o = (y * W + x) * 4;
                if (Math.abs(px[o] - prev[o]) + Math.abs(px[o + 1] - prev[o + 1]) + Math.abs(px[o + 2] - prev[o + 2]) > 60) n++;
            }
            res.push([s, n]);
        }
        prev = px.slice();
    }
    return { W, H, seedLen: D.len, res, dumps: globalThis.__dumps || {}, ms: (tt / (+len - 40)).toFixed(2), tmax: tmax.toFixed(1), tris };
}, [biome, weather, hour, len, DUMP]);
if (out === 'none') { console.log('no leg'); process.exit(); }
const r = out.res, sc = [];
for (let i = 2; i < r.length - 2; i++) sc.push([r[i][0], r[i][1] - Math.max(r[i - 1][1], r[i + 1][1], r[i - 2][1], r[i + 2][1])]);
sc.sort((a, b) => b[1] - a[1]);
const big = sc.filter((x) => x[1] > 25);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
for (const [k, u] of Object.entries(out.dumps)) fs.writeFileSync(path.join(HERE, 'shots', `pop-${biome}-${k}.png`), Buffer.from(u.split(',')[1], 'base64'));
console.log('ms/frame', out.ms, 'max', out.tmax, 'max tris', out.tris);
console.log(biome, weather, hour, 'pops>25px:', big.length, 'top', JSON.stringify(sc.slice(0, 8)));
await browser.close();
