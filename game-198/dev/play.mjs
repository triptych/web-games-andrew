/**
 * play.mjs: open the real game, run a snippet, take a screenshot. For iterating on how things look.
 *
 *   node game-198/dev/play.mjs name "js run after boot" [WxH] [touch]
 *   node game-198/dev/play.mjs --set [names...]        every moment in SET below, four pages at a time
 *
 * The snippet is the body of an async function with window.__ns there (see dev/README.md); `return` prints a value.
 * Screenshots go to game-198/dev/shots/. Needs a static server for the repo root on port 8198 (or BASE).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8198';
fs.mkdirSync(OUT, { recursive: true });
const D = '1280x720', P = '390x844', L = '844x390';
const scene = (id, n, route = 'all') => `__ns.start(3); __ns.until((g) => g.scene?.id === '${id}', { route: '${route}' }); for (let i = 0; i < ${n}; i++) __ns.send(__ns.G.scene.cur.choice ? { t: 'choose', i: 0 } : { t: 'next' }); __ns.vn.finish();`;
const mg = (skill, secs, play = true) => `__ns.start(5); __ns.until((g) => g.week === 5 && g.phase === 'evening'); __ns.send({ t: 'study', skill: '${skill}' }); __ns.send({ t: 'start' }); __ns.ui.closeAll(); await new Promise((r) => setTimeout(r, ${secs * 1000}));`;
export const SET = {
    title: [D, ''], 'title-p': [P, ''], 'title-l': [L, ''], talk: [D, scene('wk1', 6)], 'talk-p': [P, scene('wk1', 6)], 'talk-l': [L, scene('wk1', 6)], many: [D, scene('exam', 7)], cg: [D, scene('date:mari:3', 9, 'mari')],
    seat: [D, `__ns.start(3); __ns.until('seat')`], 'seat-p': [P, `__ns.start(3); __ns.until('seat')`], evening: [D, `__ns.start(3); __ns.until((g) => g.week === 4 && g.phase === 'evening')`], 'evening-p': [P, `__ns.start(3); __ns.until((g) => g.week === 4 && g.phase === 'evening')`], 'evening-l': [L, `__ns.start(3); __ns.until((g) => g.week === 4 && g.phase === 'evening')`],
    date: [D, `__ns.start(3); __ns.until((g) => g.week === 5 && g.phase === 'date')`], 'date-p': [P, `__ns.start(3); __ns.until((g) => g.week === 5 && g.phase === 'date')`], runes: [D, mg('runes', 1.6)], 'runes-p': [P, mg('runes', 1.6)], brew: [D, mg('brew', 0.2) + `__ns.mini.go('down'); await new Promise((r) => setTimeout(r, 1500));`], 'brew-l': [L, mg('brew', 0.2) + `__ns.mini.go('down'); await new Promise((r) => setTimeout(r, 1500));`],
    charm: [D, mg('charm', 4)], 'charm-p': [P, mg('charm', 4)], ward: [D, mg('ward', 1)], 'ward-p': [P, mg('ward', 1)], sunday: [D, `__ns.start(3); __ns.until((g) => g.week === 3 && g.phase === 'sunday')`], theory: [P, `__ns.start(3); __ns.until('theory')`], marks: [D, `__ns.start(3); __ns.until('marks')`], choose: [D, `__ns.start(3); __ns.until('choose')`],
    result: [D, `__ns.start(3); __ns.until((g) => g.week === 2 && g.phase === 'task' && g.result)`], end: [D, `__ns.start(3); __ns.until('nothing', { route: 'odette' })`], 'end-p': [P, `__ns.start(3); __ns.until('nothing', { route: 'mari' })`], notes: [D, `__ns.start(3); __ns.until((g) => g.week === 5 && g.phase === 'evening'); __ns.ui.openNotes(__ns.G)`], market: [P, `__ns.start(3); __ns.until((g) => g.week === 5 && g.phase === 'evening'); __ns.G.coins = 60; __ns.send({ t: 'buy', gift: 'tea' }); __ns.ui.openMarket(__ns.G)`],
    settings: [P, `__ns.start(3); __ns.ui.openScreen('settings')`], howto: [P, `__ns.ui.openScreen('howto')`],
};

const args = process.argv.slice(2), set = args[0] === '--set';
const jobs = set ? Object.entries(SET).filter(([k]) => args.length < 2 || args.includes(k)).map(([k, [size, js]]) => [k, js, size]) : [[args[0] ?? 'shot', args[1] ?? '', args[2] ?? D, args[3]]];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function shoot([name, js, size, touch]) {
    const [width, height] = size.split('x').map(Number), phone = touch === 'touch' || width < 500 || height < 500;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }), page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') console.log(name, '[error]', m.text()); });
    page.on('pageerror', (e) => console.log(name, '[pageerror]', e.message));
    await page.goto(`${BASE}/game-198/index.html?debug=1`);
    await page.waitForFunction(() => window.__ns);
    const out = await page.evaluate(`(async () => { ${js} })()`).catch((e) => 'FAILED ' + e.message.slice(0, 300));
    if (out !== undefined && (!set || String(out).startsWith('FAILED'))) console.log(name, JSON.stringify(out));
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    // let new pictures start their fades, then finish every fade at once instead of waiting for it
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* endless */ } }));
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await ctx.close();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await shoot(jobs.shift()); }));
await browser.close();
