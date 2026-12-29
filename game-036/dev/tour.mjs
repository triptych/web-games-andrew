// Screenshots of a fixed set of viewpoints: node game-036/dev/tour.mjs [seed]
// OUT=dir where to save, ONLY=name,name to limit.
import fs from 'node:fs';
import { launch, openPage, goTo, pool, OUT } from './harness.mjs';
const seed = process.argv[2] || 'tour';
const only = process.env.ONLY?.split(',');
// Resolution is pinned: three browsers at once would otherwise starve each other into a blur.
fs.mkdirSync(OUT, { recursive: true });
const PI = Math.PI;
const VIEWS = {
    title: null,
    spawn: {},
    forest: { region: 'forest', turn: 1 }, meadow: { region: 'meadow', turn: 2, hour: 14 },
    trail: { trail: 2, hour: 8 }, trail2: { trail: 6, f: 0.3, hour: 15 },
    library: { at: 'library', lx: 7, lz: 17, hour: 10 }, library_desk: { at: 'library', lx: -1.4, lz: 2.6, in: 1, hour: 11 }, museum_side: { at: 'museum', lx: -2, lz: 4, in: 1, turn: -0.9 }, library_in: { at: 'library', lx: 0.5, lz: 3.2, in: 1 }, library_out: { at: 'library', lx: -1, lz: -2.5, in: 1, turn: PI, hour: 17 },
    museum: { at: 'museum', lx: -9, lz: 22, hour: 11 }, museum_in: { at: 'museum', lx: 0, lz: 4.6, in: 1 },
    lighthouse: { at: 'lighthouse', lx: 14, lz: 26, hour: 17.2, pitch: 0.12 }, gallery: { at: 'lighthouse', lx: 0, lz: 3, y: 'gallery', turn: PI, hour: 17.6 }, beam: { at: 'lighthouse', lx: 20, lz: 26, hour: 21, pitch: 0.12 }, beam_far: { at: 'lighthouse', lx: -40, lz: -60, hour: 20.4, pitch: 0.06 },
    garden: { at: 'garden', lz: 14, hour: 11 }, sign: { sign: 3, hour: 10 },
    waterline: { at: 'pier', lx: 6, lz: 0.5, turn: -1.9, hour: 17, pitch: -0.14 }, glare1: { glare: 15.5 }, glare2: { glare: 17.3 }, lamproom: { at: 'lighthouse', lx: 2.2, lz: 2.6, y: 'gallery', pitch: -0.1, hour: 13 }, hands: { hands: 1 }, curio0: { curio: 0, pitch: -0.12 }, curio1: { curio: 1, pitch: -0.12 }, curio2: { curio: 2, pitch: -0.12 }, ford: { ford: 1, pitch: -0.2 }, stream: { stream: 0, hour: 11 }, stream2: { stream: 1, hour: 15 }, stars: { bench: 1, hour: 0.5, pitch: 0.45 },
    oak: { tree: 'oak', d: 3.5 }, palm: { tree: 'palm', d: 5, pitch: 0.1 }, forest_trail: { trail: 4, f: 0.4, hour: 10 }, trail3: { trail: 8, f: 0.6, hour: 16 }, cemetery: { at: 'cemetery', lx: 1, lz: 18, hour: 18.3 }, ruins: { at: 'ruins', lx: 3, lz: 18, hour: 16 }, stones: { at: 'stones', lx: 4, lz: 13, hour: 6.6 },
    camp: { at: 'camp', lx: 2, lz: 7, hour: 21.5 }, pier: { at: 'pier', lx: 8, lz: -9, hour: 9 }, wreck: { at: 'wreck', lx: 9, lz: 4, hour: 13 },
    bench: { bench: 0, hour: 17.7 }, bench_night: { bench: 1, hour: 23, pitch: 0.12 },
    cave: { at: 'cave', hour: 12 }, cave_in: { cave: 8 }, cave_hall: { cave: 28 }, cave_out: { cave: 6, back: 1 },
    peak: { x: 5, z: 5, turn: 0.8, pitch: -0.1, hour: 12 },
};
const browser = await launch();
const errors = [];
const names = Object.keys(VIEWS).filter((n) => !only || only.includes(n));
const groups = [0, 1, 2].map((k) => names.filter((_, i) => i % 3 === k)).filter((g) => g.length);
await pool(groups.map((g) => async () => {
    const page = await openPage(browser, { seed, start: false, query: '&sharp=0.75' });
    let on = false;
    for (const n of g.sort((a, b) => (a === 'title' ? -1 : 0))) {
        if (VIEWS[n] && !on) { on = true; await page.click('#start-btn'); await page.waitForTimeout(1700); }
        if (VIEWS[n] && n !== 'spawn') { const v = { ...VIEWS[n] }; if (v.y === 'gallery') v.y = await page.evaluate(() => __debugWorld.sites.lighthouse.y + 15.5 + 1.7); await goTo(page, v); }
        await page.waitForTimeout(1100); // shadows are re-baked when the hour jumps
        await page.screenshot({ path: `${OUT}/${n}.png` });
    }
    errors.push(...page.errors);
}), 3);
await browser.close();
console.log(`${names.length} views -> ${OUT}`, errors.length ? errors : 'no errors');
