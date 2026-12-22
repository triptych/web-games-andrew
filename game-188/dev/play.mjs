/**
 * play.mjs — screenshots of chosen moments, for looking at.
 *   python3 -m http.server 8188        # from the REPO ROOT
 *   node game-188/dev/play.mjs title raid village        # any of the SHOTS below; no names = all of them
 * Env: BASE, SIZE=1280x720 (or 390x844), OUT=folder (default dev/shots), SCALE=1.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const E = process.env, BASE = E.BASE ?? 'http://127.0.0.1:8188', [w, h] = (E.SIZE ?? '1280x720').split('x').map(Number);
const OUT = E.OUT ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots'); fs.mkdirSync(OUT, { recursive: true });
const skip = (n) => (p) => p.evaluate((k) => { __bb.skip(k); __bb.ui.queue.length = 0; }, n);
const raid = (n, secs, extra = '') => async (p) => { await skip(n)(p); await p.evaluate(([s, x]) => { __bb.act({ t: 'raid' }); for (let i = 0; i < s * 60 && __bb.G.R; i++) { __bb.ff(1 / 60); } eval(x); }, [secs, extra]); await p.waitForTimeout(1400); };
export const SHOTS = {
    title: async () => {},
    intro: async (p) => { await p.click('[data-act=new]'); await p.waitForTimeout(600); await p.click('#talk-next'); await p.waitForTimeout(700); },
    start: async (p) => { await p.evaluate(() => { __bb.start(5); }); },
    place: async (p) => { await p.evaluate(() => { __bb.start(5); __bb.ui.choose({ pad: 4 }); }); },
    raid: raid(3, 16), summer: raid(12, 22), autumn: raid(21, 24), winter: raid(29, 26),
    boss: raid(7, 80), knight: raid(15, 100), dragon: raid(31, 120),
    aim: raid(6, 20, '__bb.ui.choose({ aim: { x: 700, y: 600 } })'),
    tower: async (p) => { await skip(14)(p); await p.evaluate(() => { __bb.ui.choose({ tower: __bb.G.towers[0].id }); }); },
    village: async (p) => { await skip(6)(p); await p.evaluate(() => { __bb.ui.tab('village'); }); await p.waitForTimeout(5000); },
    late: async (p) => { await skip(32)(p); await p.evaluate(() => { __bb.ui.tab('cosy'); }); await p.waitForTimeout(5000); },
    autumnv: async (p) => { await skip(18)(p); await p.evaluate(() => { __bb.ui.tab('gate'); }); await p.waitForTimeout(4000); },
    ideas: async (p) => { await skip(9)(p); await p.evaluate(() => { __bb.ui.tab('ideas'); }); },
    book: async (p) => { await skip(9)(p); await p.evaluate(() => { __bb.ui.book(__bb.G); __bb.ui.openScreen('book'); }); },
    ending: async (p) => { await skip(9)(p); await p.evaluate(() => { __bb.ui.ending(__bb.G); }); },
    away: async (p) => { await skip(9)(p); await p.evaluate(() => { __bb.ui.away(9000, { shiny: 1200, wood: 340, pie: 22 }); }); },
    pause: async (p) => { await skip(3)(p); await p.keyboard.press('p'); }, howto: async (p) => { await p.click('#title-menu [data-act=howto]'); },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
const b = await chromium.launch({ args: ['--no-sandbox'] });
const one = async (n) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(E.SCALE ?? 1), hasTouch: w < 900 })).newPage();
    p.on('console', (m) => { if (m.type() === 'error') console.log(n, 'console:', m.text(), m.location().url); }); p.on('pageerror', (e) => console.log(n, 'pageerror:', e.stack));
    await p.goto(`${BASE}/game-188/index.html?debug=1`); await p.waitForFunction(() => window.__bb); await SHOTS[n](p); await p.waitForTimeout(900);
    await p.screenshot({ path: path.join(OUT, `${n}-${w}.png`) }); await p.context().close();
};
const q = [...names]; await Promise.all([0, 1, 2].map(async () => { while (q.length) { const n = q.shift(); try { await one(n); } catch (e) { console.log(n, 'FAILED', e.message.split('\n')[0]); } } }));
await b.close();
