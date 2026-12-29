// Frame cost at heavy viewpoints and on a sprint across the island: node game-036/dev/perf.mjs [seed]
// Run it alone: anything else using the CPU skews the numbers. Headless Chromium has no GPU, so read
// the numbers against each other, not as what a player's machine gets. W, H, DPR set the size.
import { launch, openPage, goTo } from './harness.mjs';
const seed = process.argv[2] || 'tour';
const browser = await launch();
const page = await openPage(browser, { seed, width: +(process.env.W || 1280), height: +(process.env.H || 720), dpr: +(process.env.DPR || 1) });
const sample = (ms) => page.evaluate((ms) => new Promise((res) => {
    const R = window.__debugRenderer, d = [], f0 = R.stats.frames, t0 = performance.now(); let last = t0;
    const f = () => { const n = performance.now(); d.push(n - last); last = n; n < t0 + ms ? requestAnimationFrame(f) : done(); };
    const done = () => { d.shift(); d.sort((a, b) => a - b); const s = R.stats;
        res({ pictures: +((s.frames - f0) * 1000 / (last - t0)).toFixed(1), raf95: +d[Math.floor(d.length * 0.95)].toFixed(1), rafMax: +d[d.length - 1].toFixed(1), size: `${s.W}x${s.H}`, drawMs: +s.ms.toFixed(1), tris: s.tris }); };
    requestAnimationFrame(f);
}), ms);
const out = {};
for (const [n, v] of Object.entries({ forest: { region: 'forest', turn: 1 }, meadow: { region: 'meadow', turn: 2 }, garden: { at: 'garden', lz: 14 }, peak: { x: 5, z: 5, turn: 0.8 }, shore: { at: 'pier', lx: 8, lz: -9 }, library: { at: 'library', lx: 0.5, lz: 3.2, in: 1 }, cave: { cave: 28 } })) {
    await goTo(page, v); await page.waitForTimeout(1300); out[n] = await sample(1300);
}
await goTo(page, { trail: 2, f: 0.1 });
await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
out.sprint = await sample(6000);
console.table(out);
if (page.errors.length) console.log(page.errors);
await browser.close();
