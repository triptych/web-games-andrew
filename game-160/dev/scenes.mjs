/**
 * scenes.mjs — the same views of the valley every time, for judging the look before and after a change.
 *   node game-160/dev/scenes.mjs [prefix]          # dev/shots/<prefix>-<place>.png (prefix: scene)
 * Env: Q (graphics: high|low, default high), ONLY=tower,oak (some places), SEED (7), HOUR (10)
 */
import path from 'node:path';
import { launch, openPage, OUT } from './harness.mjs';

const prefix = process.argv[2] || 'scene';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await launch();
const page = await openPage(browser, { width: 1280, height: 760 }, { query: `?debug=1&q=${process.env.Q || 'high'}` });
await page.evaluate(([seed, hour]) => { __hz.start(seed); __hz.G.flags.prologue = true; __hz.G.clock = hour * 60; }, [+(process.env.SEED || 7), +(process.env.HOUR || 10)]);
await page.waitForTimeout(1500);
await page.evaluate(() => { for (const id of [...__hz.ui.stack]) __hz.ui.closeScreen(id); __hz.ui.showHud(false); });

// [name, where to stand (from the world's places), camera yaw, distance]
const places = await page.evaluate(() => {
    const W = __hz.view.W, L = W.L, out = [];
    const T = W.stations.door;
    out.push(['tower', T.x + 2, T.z + 9, 0.5, 18]);
    out.push(['oak', L.oak.x + 2, L.oak.z + 10, 0.2, 16]);
    // deep in a wood: the densest patch of trees near the oak
    let best = null, bn = 0;
    for (const t of W.trees) { let n = 0; for (const u of W.trees) if (Math.abs(u.x - t.x) < 12 && Math.abs(u.z - t.z) < 12) n++; if (n > bn) { bn = n; best = t; } }
    out.push(['forest', best.x + 3, best.z + 3, 2.2, 12]);
    out.push(['ford', L.ford.x + 3, L.ford.z + 5, -0.6, 16]);
    out.push(['cove', L.cove.x, L.cove.z + 4, 0.9, 18]);
    out.push(['cragside', L.stall.x + 4, L.stall.z + 6, 0.3, 16]);
    out.push(['garden', L.garden.x, L.garden.z + 9, 0, 15]);
    out.push(['vista', T.x - 10, T.z + 30, 0.4, 22]);
    return out;
});
places.push(['cave', 'cave1', 0, 0, 0.4, 12]);
for (const [name, x, z, yaw, dist] of places.map((p) => (p[1] === 'cave1' ? [p[0], p[1], p[2], p[4], p[5]] : p))) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    await page.evaluate(([x, z, yaw, dist]) => {
        const G = __hz.G, v = __hz.view;
        if (x === 'cave1') { const C = v.W.caves.cave1; G.zone = 'cave1'; G.spells.glowlight = G.day; G.player.x = C.spawn.x; G.player.z = C.spawn.z; }
        else { G.zone = 'over'; G.player.x = x; G.player.z = z; }
        v.yawT = v.yaw = yaw; v.distT = v.dist = dist; v.snapCamera(G);
    }, [x, z, yaw, dist]);
    await page.waitForTimeout(900);
    await page.evaluate(() => { for (const id of [...__hz.ui.stack]) __hz.ui.closeScreen(id); __hz.ui.showHud(false); });
    await page.waitForTimeout(200);
    const file = path.join(OUT, `${prefix}-${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
}
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(f); }));
console.log('fps (SwiftShader, not a real GPU):', fps, page.errors.length ? page.errors.slice(0, 5) : '');
await browser.close();
