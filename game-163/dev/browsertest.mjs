/**
 * browsertest.mjs — PAGEFORGE in real Chromium, driven by real clicks, keys and touches.
 *
 * desktop (1280×760): title boots without errors, ← Games link on top → New Book → the story → the contents
 *   page → page 1: Mira's note, parts built with real clicks (palette, Turn, board), Run, the result sheet,
 *   Next page, the Fork is in the palette. Keys: digits pick a part, Space runs and stops, Escape opens the menu.
 *   Save & Continue restores the progress. No sideways scroll.
 * phones (touch only) at 390×844 and 844×390: taps through the title, the story and the contents, a page is
 *   built by tapping and run, every control is ≥ 44 px and on screen, the canvas sits inside the visible
 *   viewport, no sideways scroll. The jam path shows its hint.
 * nostorage: localStorage throws; the game boots and plays without an error.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8163          # from the REPO ROOT
 *   node game-163/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8163), ONLY=desktop,phones,nostorage, SHOTS=1 keeps screenshots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8163';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const SHOTS = process.env.SHOTS === '1';
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });

let fails = 0, errors = [], browser = null;

async function open(viewport, { touch = false, nostorage = false, q = '' } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { if (!sessionStorage.getItem('c')) { localStorage.clear(); sessionStorage.setItem('c', '1'); } } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`HTTP ${r.status()} ${r.url()}`); });
    await page.goto(`${BASE}/game-163/index.html?debug=1&fast=6${q}`);
    await page.waitForFunction(() => window.__pf && !document.getElementById('title').hidden, null, { timeout: 30000 });
    return page;
}
function check(cond, msg) { console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`); if (!cond) fails++; }
function noErrors(label) { check(errors.length === 0, `${label}: no errors${errors.length ? '\n        ' + errors.slice(0, 6).join('\n        ') : ''}`); errors = []; }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);

/** A tap or a click, whichever this device does. */
const hit = async (page, touch, x, y) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
const hitSel = async (page, touch, sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await hit(page, touch, b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(60);
};
const cellXY = (page, x, y) => page.evaluate(([a, b]) => __pf.view.cellToClient(a, b), [x, y]);

/** Build a page's reference solution with real input: pick the part, turn to the right way, hit the cell. */
async function build(page, touch, id) {
    const sol = await page.evaluate((i) => __pf.solutionOf(i), id);
    for (const [part, x, y, d] of sol) {
        await hitSel(page, touch, `.pbtn[data-part="${part}"]`);
        for (let k = 0; k < 4 && (await page.evaluate(() => __pf.dir)) !== d; k++) await hitSel(page, touch, '#tool-rot');
        const p = await cellXY(page, x, y);
        await hit(page, touch, p.x, p.y);
        await page.waitForTimeout(30);
    }
}

async function playFlow(page, touch, label) {
    check(await visible(page, '#back-link'), `${label}: ← Games link is visible`);
    await hitSel(page, touch, '[data-act="new"]');
    check(await visible(page, '#story'), `${label}: New Book starts the story`);
    for (let i = 0; i < 6 && (await visible(page, '#story')); i++) await hitSel(page, touch, '#story-next');
    check(await visible(page, '#contents'), `${label}: the contents page follows the story`);
    await shot(page, `${label}-contents`);
    check(await page.evaluate(() => document.querySelectorAll('#toc .page-btn:not([disabled])').length) === 1, `${label}: only page 1 is open`);
    await hitSel(page, touch, '#toc .page-btn:not([disabled])');
    check(await page.evaluate(() => __pf.mode) === 'play', `${label}: page 1 opens`);
    check(await visible(page, '#mira'), `${label}: Mira introduces the page`);
    await shot(page, `${label}-mira`);
    await hitSel(page, touch, '#mira-ok');
    await build(page, touch, 'kindling');
    const placed = await page.evaluate(() => __pf.G.board.filter(Boolean).length);
    check(placed === 9, `${label}: the solution was built with real input (${placed} parts)`);
    await shot(page, `${label}-built`);
    await hitSel(page, touch, '#btn-run');
    await page.waitForFunction(() => __pf.G.run && __pf.G.run.status !== 'run', null, { timeout: 20000 });
    check(await page.evaluate(() => __pf.G.run.status) === 'won', `${label}: the machine wins page 1`);
    await page.waitForFunction(() => !document.getElementById('result').hidden, null, { timeout: 8000 });
    await shot(page, `${label}-result`);
    check(await page.evaluate(() => !document.getElementById('result-unlock').hidden), `${label}: the Fork unlock is announced`);
    await hitSel(page, touch, '#result-btns .btn.primary');
    check(await page.evaluate(() => __pf.G.pageId) === 'twin-hearths', `${label}: Next page opens page 2`);
    check(await page.evaluate(() => !!document.querySelector('.pbtn[data-part="fork"]')), `${label}: the Fork is in the palette`);
}

async function controlsOk(page, label) {
    const bad = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('#hud button, .screen button')) {
            if (el.hidden || !el.getClientRects().length || el.closest('[hidden]')) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 43.5 || r.height < 43.5) out.push(`${el.id || el.className} ${Math.round(r.width)}×${Math.round(r.height)}`);
            if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${el.id || el.className} off screen`);
        }
        return out;
    });
    check(bad.length === 0, `${label}: controls are ≥ 44 px and on screen${bad.length ? ' — ' + bad.join(', ') : ''}`);
}

// ---- desktop ----------------------------------------------------------------------------
if (want('desktop')) {
    console.log('desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    noErrors('boot');
    await shot(page, 'title');
    await playFlow(page, false, 'desktop');
    // keys
    await page.keyboard.press('Digit3');
    check(await page.evaluate(() => __pf.tool.part) === 'fork', 'key 3 picks the Fork');
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    check(await page.evaluate(() => !!__pf.G.run), 'Space runs');
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    check(await page.evaluate(() => !__pf.G.run), 'Space stops');
    await page.keyboard.press('Escape');
    check(await visible(page, '#pause'), 'Escape opens the menu');
    await page.keyboard.press('Escape');
    check(!(await visible(page, '#pause')), 'Escape closes it');
    // a jam shows its hint: run page 2 empty
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __pf.G.run && __pf.G.run.status !== 'run', null, { timeout: 15000 });
    check((await page.evaluate(() => __pf.G.run.status)) === 'jam', 'an empty board jams');
    check((await page.evaluate(() => document.getElementById('status').textContent)).includes('Edit'), 'the jam status says what to do');
    await page.keyboard.press('Space');
    // leaving a page through the contents and opening another must redraw the board (the 1.0.0 frozen-canvas bug)
    await page.keyboard.press('Escape');
    await hitSel(page, false, '#pause [data-act="contents"]');
    await page.waitForTimeout(300);
    await hitSel(page, false, '#toc .page-btn.next');
    await page.waitForTimeout(400);
    check(await page.evaluate(() => __pf.view.page && __pf.view.page.id === __pf.G.pageId), 'the view follows the page after a trip to the contents');
    noErrors('contents trip');
    // progress persists
    await page.evaluate(() => __pf.setMode('title'));
    await page.reload();
    await page.waitForFunction(() => window.__pf && !document.getElementById('title').hidden);
    check(await visible(page, '#btn-continue'), 'Continue is offered after a reload');
    await hitSel(page, false, '#btn-continue');
    check(await page.evaluate(() => Object.keys(__pf.G.progress).length) === 1, 'progress survives a reload');
    check(await noHScroll(page), 'no sideways scroll');
    noErrors('desktop flow');
}

// ---- phones -----------------------------------------------------------------------------
if (want('phones')) {
    for (const [w, h] of [[390, 844], [844, 390]]) {
        const label = `phone ${w}×${h}`;
        console.log(label);
        const page = await open({ width: w, height: h }, { touch: true });
        await playFlow(page, true, label);
        await controlsOk(page, label);
        const box = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); const v = window.visualViewport; return r.left >= -1 && r.top >= -1 && r.right <= v.width + 1 && r.bottom <= v.height + 1; });
        check(box, `${label}: the canvas sits inside the visible viewport`);
        // the board is on screen: every cell centre projects inside the viewport
        const inside = await page.evaluate(() => { const p = __pf.G.page; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = __pf.view.cellToClient(x, y); if (c.x < 0 || c.y < 0 || c.x > innerWidth || c.y > innerHeight) return false; } return true; });
        check(inside, `${label}: the whole board is on screen`);
        check(await noHScroll(page), `${label}: no sideways scroll`);
        noErrors(label);
    }
}

// ---- blocked storage --------------------------------------------------------------------
if (want('nostorage')) {
    console.log('nostorage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await hitSel(page, false, '[data-act="new"]');
    for (let i = 0; i < 6 && (await visible(page, '#story')); i++) await hitSel(page, false, '#story-next');
    await hitSel(page, false, '#toc .page-btn:not([disabled])');
    await hitSel(page, false, '#mira-ok');
    await build(page, false, 'kindling');
    await hitSel(page, false, '#btn-run');
    await page.waitForFunction(() => __pf.G.run && __pf.G.run.status !== 'run', null, { timeout: 20000 });
    check(await page.evaluate(() => __pf.G.run.status) === 'won', 'plays and wins with storage blocked');
    noErrors('nostorage');
}

await browser?.close();
console.log(fails ? `\n${fails} FAILED` : '\nall browser checks passed');
process.exit(fails ? 1 : 0);
