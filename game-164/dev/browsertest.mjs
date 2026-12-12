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
 * studio (1440×900, then a 390×844 touch phone): S opens the Sticker Studio; a click adds a sticker and a real drag
 *   from the sheet drops one where it lands; dragging moves, the turn and size handles turn and size, the wheel sizes
 *   the picked sticker or zooms the page; ] F D Delete Ctrl+Z Ctrl+Shift+Z and the toolbar; clicks pass through a
 *   sticker's transparent corners; tale and paper backdrops; Save PNG downloads a 1600×1000 PNG; Print prints only
 *   the page; pages; everything is still there after a reload, from the title. On the phone, one finger drags and two
 *   fingers size and turn a sticker, every control is ≥ 44 px and the toolbar sits below the page.
 * Files are served from disk (dev/serve.mjs); set BASE to use a real server. Env: ONLY=desktop,studio,phones,nostorage,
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

// ------------------------------------------------------------------ the Sticker Studio
/** A page point of the studio, on the screen. */
const studioPt = (page, x, y) => page.evaluate(([x, y]) => {
    const r = document.getElementById('studio-canvas').getBoundingClientRect(), p = __sc.studio.toScreen(x, y);
    return { x: r.left + p.x, y: r.top + p.y };
}, [x, y]);
const studioItems = (page) => page.evaluate(() => __sc.studio.page.items.map((it) => ({ ...it })));
const selItem = (page) => page.evaluate(() => { const it = __sc.studio.item; return it && { ...it }; });
const handle = (page, name) => page.evaluate((name) => {
    const r = document.getElementById('studio-canvas').getBoundingClientRect(), h = __sc.studio.handles()[name];
    return { x: r.left + h.x, y: r.top + h.y };
}, name);
/** A real mouse drag between two screen points. */
async function mouseDrag(page, a, b, steps = 12) {
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps }); await page.mouse.up();
}
/** PNG width and height from its IHDR. */
const pngSize = (buf) => (buf.slice(1, 4).toString() === 'PNG' ? { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) } : null);

if (want('studio')) {
    console.log('studio 1440×900');
    const page = await open({ width: 1440, height: 900 });
    const click = (sel) => page.locator(sel).first().click();
    await page.evaluate(() => __sc.start(5));
    await page.waitForFunction(() => __sc.mode === 'book');
    await page.keyboard.press('s');
    await page.waitForFunction(() => __sc.mode === 'studio' && !document.getElementById('studio').hidden);
    check(true, 'S opens the Sticker Studio');
    const found = await page.evaluate(() => Object.keys(__sc.G.found).length);
    check(await page.locator('#studio-grid .stk').count() === found, 'the sheet holds every sticker found so far');

    await click('#studio-grid .stk[data-id="princess"]');
    let items = await studioItems(page);
    check(items.length === 1 && items[0].id === 'princess' && (await selItem(page))?.id === 'princess', 'a click on a sticker adds it, picked');

    // a real drag from the sheet onto the page
    const from = await center(page, '#studio-grid .stk[data-id="horse"]'), to = await studioPt(page, 400, 700);
    await mouseDrag(page, from, to, 16);
    items = await studioItems(page);
    const horse = items.find((it) => it.id === 'horse');
    check(horse && Math.abs(horse.x - 400) < 12 && Math.abs(horse.y - 700) < 12, 'a sticker dragged from the sheet lands where it is dropped');

    // drag the princess across the page
    const pr0 = items.find((it) => it.id === 'princess');
    const pa = await studioPt(page, pr0.x, pr0.y), pb = await studioPt(page, pr0.x + 300, pr0.y - 100);
    await mouseDrag(page, pa, pb);
    let pr = (await studioItems(page)).find((it) => it.id === 'princess');
    check(Math.abs(pr.x - (pr0.x + 300)) < 6 && Math.abs(pr.y - (pr0.y - 100)) < 6 && (await selItem(page))?.id === 'princess', 'dragging a sticker moves it');
    // the turn handle and the size handle
    let h = await handle(page, 'rot'), c = await studioPt(page, pr.x, pr.y);
    await mouseDrag(page, h, { x: c.x + (c.y - h.y), y: c.y }); // a quarter turn clockwise
    pr = await selItem(page);
    check(Math.abs(pr.r - Math.PI / 2) < 0.12, `the turn handle turns it (${(pr.r * 180 / Math.PI).toFixed(0)}°)`);
    const s0 = pr.s;
    h = await handle(page, 'size'); c = await studioPt(page, pr.x, pr.y);
    await mouseDrag(page, h, { x: c.x + (h.x - c.x) * 1.5, y: c.y + (h.y - c.y) * 1.5 });
    pr = await selItem(page);
    check(Math.abs(pr.s / s0 - 1.5) < 0.08, `the size handle sizes it (×${(pr.s / s0).toFixed(2)})`);
    // the wheel over the picked sticker sizes it; elsewhere it zooms the page
    c = await studioPt(page, pr.x, pr.y);
    await page.mouse.move(c.x, c.y); await page.mouse.wheel(0, -200); await sleep(100);
    check((await selItem(page)).s > pr.s * 1.2, 'the wheel over the picked sticker makes it bigger');
    const corner = await studioPt(page, 1500, 120);
    await page.mouse.move(corner.x, corner.y); await page.mouse.wheel(0, -300); await sleep(100);
    check(await page.evaluate(() => __sc.studio.zoom > 1.3), 'the wheel over the page zooms in');
    await click('#studio-zoomv');
    check(await page.evaluate(() => __sc.studio.zoom === 1), 'the zoom button shows the whole page again');

    // keys and the toolbar
    pr = await selItem(page);
    await page.keyboard.press(']');
    check(Math.abs((await selItem(page)).r - ((pr.r + Math.PI / 12) % (Math.PI * 2))) < 1e-6, '] turns it 15°');
    await page.keyboard.press('f');
    check((await selItem(page)).f === !pr.f, 'F flips it');
    await page.keyboard.press('d');
    check((await studioItems(page)).length === 3, 'D copies it');
    await page.keyboard.press('Delete');
    check((await studioItems(page)).length === 2, 'Delete peels it off');
    await page.keyboard.press('Control+z');
    check((await studioItems(page)).length === 3, 'Ctrl+Z undoes');
    await page.keyboard.press('Control+Shift+z');
    check((await studioItems(page)).length === 2, 'Ctrl+Shift+Z redoes');
    const hz = (await studioItems(page)).find((it) => it.id === 'horse'), hp = await studioPt(page, hz.x, hz.y);
    await page.mouse.click(hp.x, hp.y);
    check((await selItem(page))?.id === 'horse', 'a click on a sticker picks it');
    await click('#studio-sel [data-act="down"]');
    check((await studioItems(page))[0].k === (await selItem(page)).k, 'the toolbar sends it to the back');
    await click('#studio-sel [data-act="bigger"]');
    await click('#studio-sel [data-act="done"]');
    check(!(await selItem(page)) && await page.locator('#studio-sel').isHidden(), '✓ lets it go and hides the toolbar');
    // a click on a sticker's see-through corner reaches what is under it
    const top = (await studioItems(page)).at(-1);
    await page.evaluate((k) => __sc.studio.add('prince', { x: 800, y: 500 }), top.k);
    await page.evaluate(() => { __sc.studio.sel = null; __sc.studio.changed(false); });
    const prince = (await studioItems(page)).at(-1);
    await page.evaluate(() => __sc.studio.sticker('prince').ready);
    const cornerHit = await page.evaluate((k) => {
        const S = __sc.studio, it = S.page.items.find((x) => x.k === k), e = S.sticker(it.id);
        return { box: S.hit(it.x, it.y)?.k === k, corner: S.hit(it.x + e.w * 0.5 * it.s * 0.95 * 220 / Math.max(e.w, e.h), it.y - e.h * 0.5 * it.s * 0.95 * 220 / Math.max(e.w, e.h))?.k !== k };
    }, prince.k);
    check(cornerHit.box && cornerHit.corner, 'clicks go through a sticker\'s transparent corners');

    // backdrops: a tale's picture and a paper
    await click('#studio-tabs [data-tab="backdrops"]');
    const tale = await page.evaluate(() => 'tale:' + __sc.G.pages[0]);
    await click(`#studio-grid .bd[data-bg="${tale}"]`);
    check(await page.evaluate(() => __sc.studio.page.bg) === tale, 'a tale\'s picture becomes the backdrop');
    const offered = await page.locator('#studio-grid .bd[data-bg^="tale:"]').evaluateAll((ns) => ns.map((n) => n.dataset.bg.slice(5)));
    const pages = await page.evaluate(() => __sc.G.pages);
    check(offered.length === pages.length && offered.every((t) => pages.includes(t)), 'only the tales on your pages are offered');
    await click('#studio-grid .bd[data-bg="paper:night"]');
    check(await page.evaluate(() => __sc.studio.page.bg) === 'paper:night', 'a paper becomes the backdrop');
    await shot(page, 'studio');

    // a PNG of the page
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), click('#studio-png')]);
    const file = await dl.path();
    const size = file && pngSize(fs.readFileSync(file));
    check(dl.suggestedFilename() === 'storycrafter-page-1.png' && size?.w === 1600 && size?.h === 1000, `Save PNG downloads a 1600×1000 picture (${dl.suggestedFilename()}, ${size?.w}×${size?.h})`);
    // printing: just the page
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; window.__printMode = document.body.classList.contains('print-studio'); }; });
    await click('#studio-print');
    await page.waitForFunction(() => window.__printed === 1, null, { timeout: 10000 });
    check(await page.evaluate(() => document.getElementById('print-img').naturalWidth === 1600 && window.__printMode), 'Print prints the page picture');
    const printed = async () => { await page.emulateMedia({ media: 'print' }); const r = await page.evaluate(() => getComputedStyle(document.getElementById('print-sheet')).display === 'block' && getComputedStyle(document.getElementById('studio')).display === 'none'); await page.emulateMedia({ media: 'screen' }); return r; };
    await page.evaluate(() => document.body.classList.add('print-studio'));
    check(await printed(), 'the printout shows only the page');
    await page.evaluate(() => document.body.classList.remove('print-studio'));
    check(!(await printed()), 'printing anywhere else prints the screen as usual');

    // pages
    await click('#studio-top [data-act="newpage"]');
    check(await page.evaluate(() => __sc.studio.st.pages.length === 2 && __sc.studio.st.at === 1 && !__sc.studio.page.items.length), '+ Page adds an empty page after this one');
    await page.evaluate(() => __sc.studio.add('wolf'));
    await click('#studio-prev');
    check(await page.evaluate(() => __sc.studio.st.at === 0 && __sc.studio.page.bg === 'paper:night'), '‹ goes back to the first page');

    // it is all still there after closing the studio, saving the book and coming back from the title
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => __sc.mode === 'book' && !document.getElementById('desk').hidden);
    check(true, 'Esc closes the studio back to the book');
    // (the harness clears storage on every page load, so: quit to the title and forget the studio held in memory)
    await page.keyboard.press('Escape');
    await click('#pause-menu [data-act="quit"]');
    await page.waitForFunction(() => __sc.mode === 'title' && !document.getElementById('title').hidden);
    await page.evaluate(() => { __sc.studio.st = null; });
    check(await page.locator('#btn-studio').isVisible(), 'the title offers the Sticker Studio once a book is saved');
    await click('#btn-studio');
    await page.waitForFunction(() => __sc.mode === 'studio');
    check(await page.evaluate(() => __sc.studio.st.pages.length === 2 && __sc.studio.page.items.length === 3 && __sc.studio.st.pages[1].items[0]?.id === 'wolf'), 'the studio\'s pages are saved');
    await click('#studio-top [data-act="close"]');
    await page.waitForFunction(() => __sc.mode === 'title' && !document.getElementById('title').hidden);
    check(true, 'Back from a studio opened on the title returns to the title');
    noErrors('studio');

    // a touch phone: one finger moves, two fingers size and turn
    console.log('studio phone 390×844 (touch)');
    const ph = await open({ width: 390, height: 844 }, { touch: true });
    await ph.evaluate(() => __sc.start(5));
    await ph.waitForFunction(() => __sc.mode === 'book');
    const tap = async (sel) => { const b = await center(ph, sel); await ph.touchscreen.tap(b.x, b.y); };
    await tap('#top-btns [data-act="studio"]');
    await ph.waitForFunction(() => __sc.mode === 'studio');
    await tap('#studio-grid .stk[data-id="wolf"]');
    let w = await selItem(ph);
    check(w?.id === 'wolf', 'a tap on a sticker adds it');
    const cdp = await ph.context().newCDPSession(ph);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1 })) });
    let a = await studioPt(ph, w.x, w.y);
    await touch('touchStart', [a]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x: a.x + i * 10, y: a.y + i * 5 }]);
    await touch('touchEnd', []);
    const w1 = await selItem(ph);
    check(w1.x > w.x + 40 && w1.y > w.y + 20, 'one finger drags a sticker');
    a = await studioPt(ph, w1.x, w1.y);
    const p0 = [{ x: a.x - 30, y: a.y }, { x: a.x + 30, y: a.y }];
    await touch('touchStart', p0);
    for (let i = 1; i <= 10; i++) { // spread to twice the distance while turning a quarter
        const ang = (i / 10) * Math.PI / 2, d = 30 * (1 + i / 10);
        await touch('touchMove', [{ x: a.x - d * Math.cos(ang), y: a.y - d * Math.sin(ang) }, { x: a.x + d * Math.cos(ang), y: a.y + d * Math.sin(ang) }]);
    }
    await touch('touchEnd', []);
    const w2 = await selItem(ph);
    check(Math.abs(w2.s / w1.s - 2) < 0.15 && Math.abs(w2.r - Math.PI / 2) < 0.15, `two fingers size and turn it (×${(w2.s / w1.s).toFixed(2)}, ${(w2.r * 180 / Math.PI).toFixed(0)}°)`);
    const sz = await ph.evaluate(() => [...document.querySelectorAll('#studio .tbtn')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { a: b.dataset.act, w: r.width, h: r.height }; }));
    const tiny = sz.filter((s) => s.w < 44 || s.h < 44);
    check(!tiny.length, `studio controls are ≥ 44 px${tiny.length ? ` (${JSON.stringify(tiny)})` : ''}`);
    const pageBox = await ph.evaluate(() => { const v = __sc.studio.view, r = document.getElementById('studio-canvas').getBoundingClientRect(), t = document.getElementById('studio-sel').getBoundingClientRect(); return { bottom: r.top + v.oy + 1000 * v.s, bar: t.top }; });
    check(pageBox.bottom <= pageBox.bar + 1, 'the toolbar sits below the page, not on it');
    await shot(ph, 'studio-phone');
    await noSideScroll(ph, 'studio phone');
    noErrors('studio phone');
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
    const sizes = await page.evaluate(() => [...document.querySelectorAll('#desk .tbtn:not([hidden]), #btn-play, #flip-prev, #flip-next')]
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
