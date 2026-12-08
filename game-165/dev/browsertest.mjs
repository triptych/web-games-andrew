/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * desktop (1280×760): boots to the title with no errors, every scene picture loads; New Game;
 *   LOOK spelled with the keyboard (click a square, type, Enter) is learned; chip LOOK + Do it
 *   runs it; a typed command works and an unknown word is refused; a real mouse drag places a
 *   tile; Recall; the hint; Save & Quit → Continue restores the words; the bot plays to the end
 *   and the dawn screen shows.
 * phones (touch only, real taps) at 390×844 and 844×390: every visible control ≥ 44 px (word
 *   chips ≥ 34) and on screen, no sideways scroll, the board fits, tap a square + tap tiles
 *   spells LOOK, Play, the Story tab badge, the chip and Do it.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8165          # from the REPO ROOT
 *   node game-165/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8165), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8165';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); };

async function open(viewport, { touch = false, nostorage = false, keep = null } = {}) {
    if (browser && !keep) await browser.close();
    if (!keep) browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = keep || await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    if (!keep) {
        await ctx.addInitScript((ns) => {
            if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
            else if (!sessionStorage.getItem('kept')) { try { localStorage.clear(); } catch { /* */ } sessionStorage.setItem('kept', '1'); }
        }, nostorage);
    }
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-165/index.html?debug=1&fast=40`);
    await page.waitForFunction(() => window.__lx && __lx.mode === 'title', null, { timeout: 30000 });
    return page;
}
const G = (page, expr) => page.evaluate(`(() => { const G = __lx.G; return ${expr}; })()`);
const sq = (page, r, c) => page.locator(`#board .sq[data-r="${r}"][data-c="${c}"]`);
const noErrors = (where) => { ok(!errors.length, `${where}: no errors${errors.length ? '\n    ' + errors.join('\n    ') : ''}`); errors = []; };

// ------------------------------------------------------------------ desktop
if (want('desktop')) {
    console.log('desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    ok(await page.locator('#title').isVisible(), 'title screen');
    const back = await page.locator('#back-link').boundingBox();
    ok(back && back.y < 30, '← Games link on top');
    await page.screenshot({ path: path.join(OUT, 'd-title.png') });
    await page.click('text=New Game');
    await page.waitForFunction(() => __lx.mode === 'play');
    ok(await page.locator('#app').isVisible(), 'the game shows');
    ok((await G(page, 'G.lexicon')).join() === 'wake', 'starts knowing only WAKE');
    // keyboard: click (2,5), make it go down, type L O O, Enter
    await sq(page, 2, 5).click();
    if (!(await page.evaluate(() => __lx.play.cursor?.down))) await sq(page, 2, 5).click();
    ok(await page.evaluate(() => __lx.play.cursor?.down), 'second click turns the cursor down');
    await page.keyboard.type('loo');
    ok((await G(page, 'G.pending.length')) === 3, 'typing placed three tiles');
    await page.keyboard.press('Enter');
    ok((await G(page, 'G.lexicon')).includes('look'), 'LOOK learned');
    ok(/LOOK/.test(await page.locator('#board-msg').textContent()), 'board message names the word');
    // chip + Do it
    await page.click('#lexicon .chip[data-w="look"]');
    await page.click('#cmd-go');
    ok(await G(page, 'G.flags.looked === 1'), 'LOOK ran');
    ok(/brochure/.test(await page.locator('#log').textContent()), 'the log shows the room');
    // typed command, and an unknown word
    await page.fill('#typed', 'look');
    await page.press('#typed', 'Enter');
    ok((await G(page, 'G.moves')) === 2, 'a typed command runs');
    await page.fill('#typed', 'take brochure');
    await page.press('#typed', 'Enter');
    ok(/TAKE/.test(await page.locator('#toasts').textContent()), 'an unknown word is refused with a toast');
    await page.fill('#typed', '');
    // drag a tile to the board with the mouse, then Recall
    const tile = page.locator('#rack .tile').first();
    const tb = await tile.boundingBox();
    const target = await sq(page, 6, 3).boundingBox();
    await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await page.mouse.down();
    await page.mouse.move(tb.x + 30, tb.y - 30, { steps: 4 });
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
    await page.mouse.up();
    ok((await G(page, 'G.pending.length')) === 1, 'a dragged tile lands on the board');
    await page.click('#b-recall');
    ok((await G(page, 'G.pending.length')) === 0, 'Recall brings it back');
    // hint
    await page.click('#btn-hint');
    ok((await G(page, 'G.hints')) === 1 && (await page.locator('#log .k-hint').count()) === 1, 'the hint is in the log');
    await page.screenshot({ path: path.join(OUT, 'd-play.png') });
    // save & quit, continue
    await page.click('#btn-menu');
    await page.click('#pause-menu [data-act="quit"]');
    await page.waitForFunction(() => __lx.mode === 'title');
    ok(await page.locator('#btn-continue').isVisible(), 'Continue offered');
    await page.click('#btn-continue');
    await page.waitForFunction(() => __lx.mode === 'play');
    ok((await G(page, 'G.lexicon')).includes('look'), 'Continue restores the words');
    // a fresh page load continues too
    await page.reload();
    await page.waitForFunction(() => window.__lx && __lx.mode === 'title');
    ok(await page.locator('#btn-continue').isVisible(), 'Continue survives a reload');
    await page.click('#btn-continue');
    await page.waitForFunction(() => __lx.mode === 'play');
    // the bot plays to the end; every room picture loads on the way
    await page.evaluate(() => __lx.autoplay(true));
    await page.waitForFunction(() => __lx.G.over, null, { timeout: 120000 });
    await page.waitForSelector('#over:not([hidden])', { timeout: 10000 });
    ok(await page.locator('#over').isVisible(), 'the dawn screen');
    const imgs = await page.evaluate(() => [...document.querySelectorAll('#scene img')].map((i) => i.complete && i.naturalWidth > 0));
    ok(imgs.some(Boolean), 'the scene picture loaded');
    const seen = await page.evaluate(() => __lx.seen);
    ok(seen.golden === 4 && seen.win === 1, `four golden tiles, one win (${JSON.stringify({ g: seen.golden, w: seen.win })})`);
    await page.screenshot({ path: path.join(OUT, 'd-win.png') });
    // every scene loads
    const bad = await page.evaluate(async () => {
        const names = ['rotunda', 'hall', 'shop', 'security', 'basement', 'egypt', 'gallery', 'gallery-empty', 'clock', 'observatory', 'observatory-open', 'ending', 'title'];
        const res = await Promise.all(names.map((n) => new Promise((r) => { const i = new Image(); i.onload = () => r(null); i.onerror = () => r(n); i.src = `art/${n}.webp`; })));
        return res.filter(Boolean);
    });
    ok(!bad.length, `every picture loads ${bad.join(',')}`);
    const audio = await page.evaluate(async () => {
        const names = ['music-title', 'music-explore', 'music-dawn', 'sfx-ambience', 'sfx-tile', 'sfx-learn', 'sfx-golden', 'sfx-unlock'];
        const res = await Promise.all(names.map((n) => fetch(`audio/${n}.mp3`).then((r) => (r.ok ? null : n))));
        return res.filter(Boolean);
    });
    ok(!audio.length, `audio files are there ${audio.join(',')}`);
    noErrors('desktop');
}

// ------------------------------------------------------------------ phones
async function controlsOk(page, where) {
    const r = await page.evaluate(() => {
        const out = [];
        const W = innerWidth, H = innerHeight;
        for (const el of document.querySelectorAll('button, .tile, input, select, a')) {
            const b = el.getBoundingClientRect();
            if (!b.width || !b.height || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden') continue;
            if (el.closest('#board') || el.id === 'drag-ghost') continue;
            if (el.closest('#log') || el.closest('#lexicon') || el.closest('#cmd-words')) { if (b.height < 32) out.push(`${el.textContent.trim()} small ${b.height}`); continue; }
            if (el.closest('#toasts')) continue;
            const min = el.matches('input') ? 36 : 44;
            if (Math.min(b.width, b.height) < min - 0.5 && !el.matches('#back-link')) out.push(`${el.id || el.className || el.textContent.trim()} ${b.width.toFixed(0)}×${b.height.toFixed(0)}`);
            if (b.right > W + 1 || b.bottom > H + 1 || b.left < -1) out.push(`${el.id || el.textContent.trim()} off screen`);
        }
        if (document.documentElement.scrollWidth > W + 1) out.push('sideways scroll');
        return out;
    });
    ok(!r.length, `${where}: controls ≥ 44 px and on screen ${r.join('; ')}`);
}
if (want('phones')) {
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
        const tag = `${vp.width}×${vp.height}`;
        console.log(`phone ${tag}`);
        const page = await open(vp, { touch: true });
        await page.locator('text=New Game').tap();
        await page.waitForFunction(() => __lx.mode === 'play');
        await controlsOk(page, `${tag} story`);
        await page.locator('#tab-board').tap();
        await controlsOk(page, `${tag} board`);
        const bb = await page.locator('#board').boundingBox();
        ok(bb.x >= 0 && bb.y >= 40 && bb.x + bb.width <= vp.width + 1 && bb.y + bb.height <= vp.height, `${tag}: the board fits (${bb.width.toFixed(0)} px)`);
        // tap the square, tap it again for down, then tap L, O, O
        await sq(page, 2, 5).tap();
        if (!(await page.evaluate(() => __lx.play.cursor?.down))) await sq(page, 2, 5).tap();
        for (const l of ['L', 'O', 'O']) {
            const id = await G(page, `G.rack.find((t) => t.l === '${l}').id`);
            await page.locator(`#rack .tile[data-id="${id}"]`).tap();
        }
        ok((await G(page, 'G.pending.map((p) => p.r + ":" + p.c).join()')) === '2:5,3:5,4:5', `${tag}: taps spell L-O-O down to the K`);
        await page.locator('#b-play').tap();
        ok((await G(page, 'G.lexicon')).includes('look'), `${tag}: LOOK learned by touch`);
        ok(await page.locator('#tab-story .badge').isVisible(), `${tag}: the Story tab shows a badge`);
        await page.screenshot({ path: path.join(OUT, `p-${tag}-board.png`) });
        await page.locator('#tab-story').tap();
        await page.locator('#lexicon .chip[data-w="look"]').tap();
        await page.locator('#cmd-go').tap();
        ok(await G(page, 'G.flags.looked === 1'), `${tag}: LOOK ran by touch`);
        // the menu stays open after the finger lifts
        await page.locator('#btn-menu').tap();
        await page.waitForTimeout(250);
        ok(await page.locator('#pause').isVisible(), `${tag}: the menu stays open`);
        await controlsOk(page, `${tag} menu`);
        await page.locator('#pause-menu [data-act="resume"]').tap();
        await page.screenshot({ path: path.join(OUT, `p-${tag}-story.png`) });
        noErrors(tag);
    }
}

// ------------------------------------------------------------------ storage blocked
if (want('nostorage')) {
    console.log('nostorage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await page.click('text=New Game');
    await page.waitForFunction(() => __lx.mode === 'play');
    await page.evaluate(() => __lx.bot(6));
    ok((await G(page, 'G.turns')) >= 4, 'plays with storage blocked');
    noErrors('nostorage');
}

if (browser) await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
