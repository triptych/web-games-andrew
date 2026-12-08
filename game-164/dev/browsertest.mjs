/**
 * browsertest.mjs — StoryCrafter in real Chromium, driven by real mouse drags, clicks, keys and touches.
 *
 * desktop (1440×900): the title boots with no errors → New Book → the intro → the book. A real mouse drag puts the
 *   Princess in the first space; a click on the Prince then a click on the second space puts him in the other; Enter
 *   tells the tale; clicks on the caption step through it; the result card shows the main quest; Back returns to the
 *   book with the spark lit and the new pages. A placed sticker dragged off the page is peeled. M opens the map and Esc
 *   closes it; the contents and the album open and close; Save & Close → Continue restores the same book; autoplay
 *   finishes Fablemere, whose screen leads to the library shelf (three books open, the Multiverse locked); a new book
 *   takes you to its first place, with its own sparks and map; autoplay then finishes every book and the won screen
 *   opens free play. No sideways scroll.
 * phones (touch only) at 390×844 and 844×390: taps through the title and the intro, tap-a-sticker-then-tap-a-space
 *   fills the page, a tap tells the tale and taps step the caption, the result card's buttons are on screen; every
 *   top-bar control and the play button are ≥ 44 px; no sideways scroll.
 * nostorage: localStorage throws; the game boots, plays a tale and "saves" without an error.
 * Fails on any console error, page error or failed request.
 *
 *   node game-164/dev/browsertest.mjs
 *
 * Files are served from disk (dev/serve.mjs); set BASE to use a real server. Env: ONLY=desktop,phones,nostorage,
 * SHOTS=1 to keep screenshots in dev/shots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, serveFromDisk } from './serve.mjs';
import { ELEMENTS } from '../js/sim/data/elements.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const missingArt = new Set();
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
const SHOTS = process.env.SHOTS === '1';
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

function check(cond, msg) {
    if (cond) console.log(`  ok  ${msg}`);
    else { fails++; console.log(`  FAIL ${msg}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(viewport, { touch = false, nostorage = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await serveFromDisk(ctx);
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    // a picture that has not been painted yet (no file in art/) falls back to a badge or the paper: listed, not an error
    const unpainted = (u) => /\/art\/[\w-]+\.webp$/.test(u) && !fs.existsSync(path.join(HERE, '..', new URL(u).pathname.replace(/^\/game-164\//, '')));
    // (the browser also logs every 404 to the console; the response handler below decides whether it matters)
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource: .*404/.test(m.text())) errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    // an <img> removed while its picture is still loading (a screen changed) aborts the request; that is not an error
    page.on('requestfailed', (r) => {
        if (r.failure()?.errorText === 'net::ERR_ABORTED' && /\/art\/[^/]+\.webp$/.test(new URL(r.url()).pathname)) return;
        errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => {
        if (r.status() === 404 && unpainted(r.url())) { missingArt.add(new URL(r.url()).pathname.split('/').pop()); return; }
        if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
    });
    await page.goto(`${BASE}/game-164/index.html?debug=1`);
    await page.waitForFunction(() => window.__sc && !document.getElementById('title').hidden, null, { timeout: 30000 });
    return page;
}

async function shot(page, name) { if (SHOTS) await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); }
const noErrors = (label) => { check(!errors.length, `${label}: no errors${errors.length ? `\n      ${errors.slice(0, 6).join('\n      ')}` : ''}`); errors = []; };
const noSideScroll = async (page, label) => check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: no sideways scroll`);
const center = async (page, sel) => {
    const b = await page.locator(sel).first().boundingBox();
    return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
};
const placed = (page, k) => page.evaluate((k) => (__sc.G.placed.wedding || {})[k] || null, k);

/** Through the title and the intro by the given press (click or tap). */
async function newBook(page, press) {
    await press('#title-menu [data-act="new"]');
    for (let i = 0; i < 3; i++) { await page.waitForSelector('#intro-next', { state: 'visible' }); await sleep(120); await press('#intro-next'); }
    await page.waitForFunction(() => __sc.mode === 'book' && !document.getElementById('desk').hidden);
    await sleep(300);
}

/** Wait out a telling, stepping the caption with the given press, until the result card shows. */
async function tellThrough(page, press) {
    await page.waitForFunction(() => __sc.mode === 'stage' && __sc.stage.open, null, { timeout: 15000 });
    for (let i = 0; i < 40; i++) {
        if (await page.evaluate(() => !document.getElementById('result').hidden)) break;
        if (await page.locator('#caption').isVisible()) await press('#caption');
        await sleep(250);
    }
    await page.waitForSelector('#result', { state: 'visible', timeout: 10000 });
}

// ------------------------------------------------------------------ desktop
if (want('desktop')) {
    console.log('desktop 1440×900');
    const page = await open({ width: 1440, height: 900 });
    const click = (sel) => page.locator(sel).first().click();
    noErrors('title boots');
    check(await page.evaluate(() => {
        const r = document.getElementById('back-link').getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#back-link') != null;
    }), '← Games link is on top');
    await newBook(page, click);
    check(await page.locator('#guide').isVisible(), 'Folio greets you');
    await click('#guide-ok');

    // a real drag: the Princess onto space A
    const from = await center(page, '#tray-grid .stk[data-id="princess"]');
    const to = await center(page, '#slots .slot[data-k="A"]');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 30, from.y + 10, { steps: 4 });
    check(await page.locator('#ghost').isVisible(), 'dragging shows the sticker under the pointer');
    check(await page.locator('#slots .slot.can').count() === 2, 'both spaces light up for a person');
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    check(await placed(page, 'A') === 'princess', 'drag drops the Princess in space A');

    // click a sticker, then a space
    await click('#tray-grid .stk[data-id="prince"]');
    check(await page.locator('#tray-grid .stk.picked').count() === 1, 'a clicked sticker is picked');
    await click('#slots .slot[data-k="B"]');
    check(await placed(page, 'B') === 'prince', 'click sticker → click space places the Prince');
    check(await page.locator('#btn-play.ready').count() === 1, 'the play button is ready');

    await page.locator('#slots').click({ position: { x: 2, y: 2 } }).catch(() => {});
    await page.keyboard.press('Enter');
    await tellThrough(page, click);
    await shot(page, 'desktop-result');
    check(await page.locator('#result-quests li.main').count() === 1, 'the result card shows the ✦ quest');
    check(await page.locator('#result-made .gift').count() >= 1, 'the result card shows crafted stickers');
    await click('#result-back');
    await page.waitForFunction(() => __sc.mode === 'book');
    check(await page.evaluate(() => __sc.G.sparks === 1 && __sc.G.pages.length === 3), 'a spark is lit and two pages added');
    check(await page.locator('#spark-stars i.lit').count() === 1, 'the top bar shows the spark');
    check(await page.locator('#quests li.main.done').count() === 1, 'the quest is ticked on the page');

    // drag a placed sticker off the page to peel it
    const s = await center(page, '#slots .slot[data-k="A"]');
    const off = await center(page, '#tale-pic');
    await page.mouse.move(s.x, s.y); await page.mouse.down();
    await page.mouse.move(off.x, off.y, { steps: 10 }); await page.mouse.up();
    check(await placed(page, 'A') === null, 'dragging a placed sticker off the page peels it');

    // panels by keyboard and by click
    await page.keyboard.press('ArrowRight');
    check(await page.evaluate(() => __sc.book.page === 1), '→ turns the page');
    await page.keyboard.press('m');
    check(await page.locator('#map').isVisible(), 'M opens the map');
    check(await page.locator('.pin:not(.locked)').count() === 1 && await page.locator('.pin.locked').count() === 6, 'one village found, six lost');
    await page.keyboard.press('Escape');
    check(await page.locator('#map').isHidden(), 'Esc closes the map');
    await click('.tbtn[data-act="contents"]');
    check(await page.locator('#contents-list .cv button').count() === 3, 'the contents list three pages');
    await click('#contents-list .cv button >> nth=2');
    check(await page.evaluate(() => __sc.book.page === 2) && await page.locator('#contents').isHidden(), 'a contents entry turns to its page');
    await click('.tbtn[data-act="album"]');
    check(await page.locator('#album-grid .stk').count() > 250, 'the album lists every sticker');
    check(await page.locator('#album-grid .stk:not(.unknown)').count() === await page.evaluate(() => Object.keys(__sc.G.found).length), 'found stickers are coloured, the rest are silhouettes');
    await click('#album [data-close]');
    check(await page.locator('#album').isHidden(), 'the album closes');

    // save and continue
    const before = await page.evaluate(() => JSON.stringify({ f: __sc.G.found, d: __sc.G.done, p: __sc.G.pages }));
    await page.keyboard.press('Escape');
    check(await page.locator('#pause').isVisible(), 'Esc opens the menu');
    await click('#pause-menu [data-act="quit"]');
    await page.waitForSelector('#btn-continue', { state: 'visible' });
    await click('#btn-continue');
    await page.waitForFunction(() => __sc.mode === 'book');
    check(await page.evaluate(() => JSON.stringify({ f: __sc.G.found, d: __sc.G.done, p: __sc.G.pages })) === before, 'Continue restores the same book');
    check(await page.evaluate(() => __sc.book.page === 2), 'Continue reopens the same page');
    await noSideScroll(page, 'desktop');

    // the whole game
    await page.evaluate(() => { __sc.autoplay(true, 25); });
    // finishing Fablemere opens three more books: its screen leads to the library shelf
    await page.waitForFunction(() => __sc.top === 'won' || __sc.G.done.finale, null, { timeout: 180000, polling: 10 });
    await page.evaluate(() => __sc.autoplay(false));
    await page.evaluate(() => { if (__sc.mode === 'stage') __sc.back(); });
    await page.waitForSelector('#won', { state: 'visible', timeout: 5000 });
    check((await page.textContent('#won-title')).includes('Fablemere'), 'finishing the kingdom shows its book-done screen');
    await click('#won-ok');
    check(await page.locator('#library').isVisible(), 'and then the library shelf');
    check(await page.locator('.bk-cover:not(.locked)').count() === 4 && await page.locator('.bk-cover.locked').count() === 1, 'three new books are open on the shelf, the Multiverse is locked');
    await shot(page, 'desktop-shelf');
    await click('.bk-cover[data-book="stars"]');
    await page.waitForFunction(() => __sc.G.at === 'dock' && __sc.top === 'arrive', null, { timeout: 5000 });
    check(true, 'a new book on the shelf takes you to its first place');
    await click('#arrive [data-close]');
    check(await page.evaluate(() => document.body.dataset.book === 'stars' && document.getElementById('spark-stars').children.length === 12), 'the top bar counts the book\'s own sparks');
    await page.keyboard.press('m');
    check(await page.locator('#map-title').textContent() === 'The Starlight Voyages', 'M opens the book\'s own map');
    await page.keyboard.press('Escape');
    // every book
    await page.evaluate(() => { __sc.autoplay(true, 25); });
    await page.waitForFunction(() => __sc.G.won, null, { timeout: 300000, polling: 50 });
    await page.evaluate(() => { __sc.autoplay(false); if (__sc.mode === 'stage') __sc.back(); });
    await page.waitForSelector('#won', { state: 'visible', timeout: 5000 });
    await shot(page, 'desktop-won');
    check(await page.evaluate(() => __sc.G.won), 'autoplay finishes every book');
    check((await page.textContent('#won-title')).includes('Every Story'), 'the last book shows the end of the game');
    await click('#won-ok');
    check(await page.locator('#btn-box').isVisible(), 'free play shows the sticker box');
    await click('#btn-box');
    check(await page.evaluate(() => Object.keys(__sc.G.found).length) === ELEMENTS.length, 'the sticker box opens every sticker');
    noErrors('desktop');
}

// ------------------------------------------------------------------ phones
for (const [w, h] of [[390, 844], [844, 390]]) {
    if (!want('phones')) break;
    console.log(`phone ${w}×${h} (touch)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tap = async (sel) => {
        const loc = page.locator(sel).first();
        await loc.scrollIntoViewIfNeeded();
        const c = await center(page, sel);
        await page.touchscreen.tap(c.x, c.y);
    };
    await newBook(page, tap);
    await tap('#guide-ok');
    await tap('#tray-grid .stk[data-id="princess"]');
    await tap('#slots .slot[data-k="A"]');
    await tap('#slots .slot[data-k="B"]');
    await tap('#tray-grid .stk[data-id="prince"]');
    check(await placed(page, 'A') === 'princess' && await placed(page, 'B') === 'prince', 'tap sticker → space and tap space → sticker both place');
    if (await page.locator('#guide').isVisible()) await tap('#guide-ok');
    const sizes = await page.evaluate(() => [...document.querySelectorAll('.tbtn:not([hidden]), #btn-play, #flip-prev, #flip-next')]
        .map((b) => { const r = b.getBoundingClientRect(); return { id: b.id || b.dataset.act, w: r.width, h: r.height }; }));
    const small = sizes.filter((s) => s.w < 44 || s.h < 44);
    check(!small.length, `controls are ≥ 44 px${small.length ? ` (${JSON.stringify(small)})` : ''}`);
    await tap('#btn-play');
    await tellThrough(page, tap);
    await shot(page, `phone-${w}-result`);
    const back = await page.locator('#result-back').boundingBox();
    check(back && back.y >= 0 && back.y + back.height <= h && back.x >= 0 && back.x + back.width <= w, 'the result card\'s button is on screen');
    await tap('#result-back');
    await page.waitForFunction(() => __sc.mode === 'book');
    check(await page.evaluate(() => __sc.G.sparks === 1), 'the tale restored a spark');
    await shot(page, `phone-${w}-book`);
    await noSideScroll(page, `phone ${w}×${h}`);
    noErrors(`phone ${w}×${h}`);
}

// ------------------------------------------------------------------ blocked storage
if (want('nostorage')) {
    console.log('nostorage');
    const page = await open({ width: 1280, height: 800 }, { nostorage: true });
    const click = (sel) => page.locator(sel).first().click();
    await newBook(page, click);
    await page.evaluate(() => { __sc.act({ t: 'place', tale: 'wedding', slot: 'A', el: 'princess' }); __sc.act({ t: 'place', tale: 'wedding', slot: 'B', el: 'prince' }); __sc.book.render(); });
    await click('#btn-play');
    await tellThrough(page, click);
    await click('#result-back');
    await page.evaluate(() => __sc.save());
    check(await page.evaluate(() => __sc.G.sparks === 1), 'plays a tale with storage blocked');
    noErrors('nostorage');
}

if (browser) await browser.close();
// every picture the game asks for is painted; a missing one still shows a fallback, but it is a bug
if (missingArt.size) { fails++; console.log(`\n  FAIL missing pictures: ${missingArt.size}, e.g. ${[...missingArt].slice(0, 6).join(', ')}`); }
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
