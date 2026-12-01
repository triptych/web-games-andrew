/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top, the art loads →
 *   New Collection → the story theme plays in the prologue, the attic theme after it → (the chest rattles before it opens and wobbles when left alone) → Bixie's prologue (real Space, Escape skips) → a real K meets her first goal and
 *   chapter 2's scene plays (clicked through) → the story journal and a replay → poking Bixie →
 *   Bixie and the chest stand centred at 1280×760 and 1920×990, the chest a quarter of the painting's
 *   width, nothing moving when the find card comes up → a real Space opens the chest → K keeps → a real mouse press on the chest opens
 *   (pressing it again while it is open does nothing but a nudge) → Sell on a new find asks twice → B opens the
 *   Scrapbook, tabs, a set, an item, Escape closes each → the Workshop buys a chest and an upgrade →
 *   a duplicate kept goes to the Satchel, Sell all → the Store buys → Escape opens the menu, a real
 *   Space presses its focused button → Save & Quit → Continue restores the collection.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: taps through the title and the
 *   prologue (Next and Skip finger-sized and on top), the chest standing on the rug and never moving,
 *   the find card above it and the find between (also at 412×740, a real Android phone), the chest
 *   opens under the finger, Keep, the Scrapbook opens and stays open after the finger lifts, its Close
 *   stays pinned on screen with a long list, controls ≥ 44 px and on top, no sideways scroll, the
 *   canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8154          # from the REPO ROOT
 *   node game-154/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8154), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8154';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-154/index.html?debug=1`);
    await page.waitForFunction(() => window.__tt && __tt.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 20000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 50 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const visible = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const layout = (page) => Q(page, () => {
    const vv = window.visualViewport;
    const c = document.getElementById('view').getBoundingClientRect();
    return {
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
        canvas: Math.abs(c.width - (vv?.width ?? innerWidth)) < 2 && Math.abs(c.height - (vv?.height ?? innerHeight)) < 2 && c.left === 0 && c.top === 0,
    };
});
const chestPoint = (page) => Q(page, () => ({ x: __tt.view.cx, y: __tt.view.base - __tt.view.ch * 0.45 }));
// Bixie and the chest as one group: its middle, and whether the find card overlaps the chest
const stageLayout = (page) => Q(page, () => {
    const v = __tt.view, bw = v.bh * 0.62;
    const left = Math.min(v.bx - bw / 2, v.cx - v.cw / 2), right = Math.max(v.bx + bw / 2, v.cx + v.cw / 2);
    const card = document.getElementById('reveal');
    const r = card.hidden ? null : card.getBoundingClientRect();
    const overlap = r && !(r.bottom <= v.base - v.ch || r.top >= v.base || r.right <= v.cx - v.cw / 2 || r.left >= v.cx + v.cw / 2);
    return { mid: (left + right) / 2, w: innerWidth, overlap: !!overlap };
});
async function centred(page, label) {
    // reported at 1920×990: the chest and Bixie sat in the left third; then, centred, the chest was
    // shrunk to dodge the find card. The chest is the point of the game: it is sized from the painting
    // (about a quarter of its width on screen, like a big chest on the rug) and the card may overlap it.
    await Q(page, () => { __tt.G.pending = null; __tt.ui.refresh(__tt.G); });
    const a = await stageLayout(page);
    check(Math.abs(a.mid - a.w / 2) < a.w * 0.04, `${label}: Bixie and the chest stand in the middle (group centre ${Math.round(a.mid)} of ${a.w})`);
    const size = await Q(page, () => { const v = __tt.view, bg = v.bg, k = Math.max(v.w / bg.naturalWidth, v.h / bg.naturalHeight); return { cw: v.cw, paint: bg.naturalWidth * k }; });
    check(size.cw >= size.paint * 0.25, `${label}: the chest is big against the painting (${Math.round(size.cw)} px, ${Math.round(size.cw / size.paint * 100)}% of its width)`);
    await Q(page, () => { __tt.act({ t: 'open' }); });
    await page.waitForTimeout(400);
    const b = await stageLayout(page);
    check(Math.abs(b.mid - a.mid) < 1, `${label}: with the find card up, nothing moves`);
    const it = await Q(page, () => { const v = __tt.view, p = v.itemPos(0); return { top: p.y - p.s / 2, bottom: p.y + p.s / 2, chestTop: v.base - v.ch, s: p.s }; });
    check(it.top >= 0 && it.bottom <= it.chestTop + 2 && it.s >= 60, `${label}: the find floats over the chest, on screen (${Math.round(it.s)} px)`);
    await Q(page, () => { __tt.act({ t: 'keep' }); });
}
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await visible(page, 'title') && await Q(page, () => document.getElementById('btn-continue').hidden), 'the title is up, with no Continue before a save');
    await until(page, () => [...document.querySelectorAll('img')].filter((i) => i.src.includes('chest-')).every((i) => i.complete && i.naturalWidth > 0)
        && __tt.view.bg.naturalWidth > 0 && __tt.view.chests.every((c) => c.closed.naturalWidth > 0), 'the painted backdrop and chests load');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __tt.mode === 'play' && document.getElementById('title').hidden && !document.getElementById('nav').hidden, 'New Collection starts play');

    // Bixie's story: the prologue plays first
    await until(page, () => !document.getElementById('scene').hidden && __tt.ui.sc?.k === 0, 'a new collection opens with the prologue');
    check(await Q(page, () => document.activeElement?.id === 'sc-next'), 'the scene focuses Next');
    check(await Q(page, () => document.getElementById('reveal').hidden && document.getElementById('tap-hint').hidden && document.getElementById('bubble').hidden), 'nothing on the stage shows through the scene');
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await until(page, () => __tt.ui.sc && __tt.ui.sc.i >= 1, 'real Space presses finish a line and advance the scene');
    await shot(page, 'desktop-prologue');
    await until(page, () => { const t = __tt.audio.tracks.story; return t && !t.el.paused && t.el.readyState >= 2 && t.el.duration > 50 && __tt.audio.theme === 'story'; },
        "the ElevenLabs story theme decodes and plays during Bixie's scene");
    if (process.env.VERBOSE) console.log('    audio:', await Q(page, () => JSON.stringify({ stack: __tt.ui.stack, sc: !!__tt.ui.sc, mode: __tt.mode, theme: __tt.audio.theme, wanted: __tt.audio.wanted, ctx: __tt.audio.ctx?.state, fallback: __tt.audio.fallback, tracks: Object.fromEntries(Object.entries(__tt.audio.tracks).map(([k, t]) => [k, { paused: t.el.paused, rs: t.el.readyState, d: t.el.duration, err: t.el.error?.code }])) })));
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('scene').hidden && __tt.G.scene === 1, 'Escape skips the rest and marks it watched');
    await until(page, () => { const t = __tt.audio.tracks.attic; return t && !t.el.paused && t.el.readyState >= 2 && t.el.duration > 80 && __tt.audio.theme === 'attic' && !__tt.audio.fallback; },
        'back at the chest, the attic theme takes over');
    check(await Q(page, () => !document.getElementById('goal').hidden && /Paste 10/.test(document.getElementById('goal-text').textContent)), "Bixie's first goal is on screen");
    // the tenth find meets the goal: chapter 2 begins and its scene plays
    await Q(page, () => { for (let u = 0; u < 9; u++) __tt.G.found[u * 6 + 1] = 1; __tt.G.pending = { uid: 60, isNew: true, lucky: false }; __tt.ui.refresh(__tt.G); });
    const coinsBefore = await Q(page, () => __tt.G.coins);
    await page.keyboard.press('KeyK');
    await until(page, () => __tt.G.chapter === 1 && !document.getElementById('scene').hidden && __tt.ui.sc?.k === 1, 'meeting the goal begins chapter 2 and plays its scene');
    check(await Q(page, (c) => __tt.G.coins >= c + 30, coinsBefore), 'and pays the chapter reward');
    await until(page, () => /A Magpie/.test(document.getElementById('sc-chapter').textContent) && document.getElementById('sc-name').textContent === 'Opaline', 'Opaline speaks');
    const box = await Q(page, () => { const r = document.querySelector('#scene .sc-box').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 30 }; });
    for (let i = 0; i < 24 && await visible(page, 'scene'); i++) { await page.mouse.click(box.x, box.y); await page.waitForTimeout(60); }
    await until(page, () => document.getElementById('scene').hidden && __tt.G.scene === 2, 'clicking through the scene finishes it');
    check(await Q(page, () => /Iron-Bound/.test(document.getElementById('goal-text').textContent)), 'the goal moves on to the Iron-Bound Chest');
    await click(page, '#goal');
    await until(page, () => !document.getElementById('story').hidden && document.querySelectorAll('#story-list .chap').length === 12 && document.querySelectorAll('#story-list [data-replay]').length === 2, 'the goal opens the story journal: two chapters open, ten locked');
    await click(page, '#story-list [data-replay="0"]');
    await until(page, () => !document.getElementById('scene').hidden && __tt.ui.sc?.k === 0 && __tt.ui.sc.replay, 'a chapter can be replayed');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('scene').hidden && !document.getElementById('story').hidden && __tt.G.scene === 2, 'closing a replay returns to the journal and changes nothing');
    await page.keyboard.press('Escape');
    await until(page, () => !__tt.ui.anyScreen(), 'Escape closes the journal');
    // Bixie on the stage
    await until(page, () => Object.values(__tt.view.bixieImgs).every((i) => i.naturalWidth > 0), "Bixie's six poses load");
    const bx = await Q(page, () => ({ x: __tt.view.bx, y: __tt.view.base - __tt.view.bh * 0.5 }));
    await page.mouse.click(bx.x, bx.y);
    await until(page, () => !document.getElementById('bubble').hidden && document.getElementById('bubble').textContent.length > 3, 'poking Bixie makes her talk');
    // the rest of this run is not about the story
    await Q(page, () => { __tt.scenes(false); __tt.G.pending = null; __tt.G.opens = 0; __tt.ui.refresh(__tt.G); });
    await centred(page, '1280×760');
    await page.setViewportSize({ width: 1920, height: 990 });
    await page.waitForTimeout(300);
    await centred(page, '1920×990');
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.waitForTimeout(300);
    await Q(page, () => { __tt.G.pending = null; __tt.G.opens = 0; __tt.ui.refresh(__tt.G); });

    await page.keyboard.press('Space');
    await until(page, () => __tt.G.opens === 1 && __tt.G.pending && !document.getElementById('reveal').hidden, 'a real Space opens the chest and shows the find');
    await until(page, () => __tt.view.item && document.getElementById('rv-name').textContent.length > 2, 'the find is named on its card and hovers over the chest');
    const first = await Q(page, () => __tt.G.pending.uid);
    await page.keyboard.press('KeyK');
    await until(page, (u) => __tt.G.found[u] === 1 && !__tt.G.pending && document.getElementById('reveal').hidden, 'K keeps it into the scrapbook', 20000, first);
    await until(page, () => __tt.view.flying.length === 0, 'the kept find flies off to the scrapbook');

    // the chest rattles before it bursts open, and wobbles when left alone
    await page.keyboard.press('Space');
    await until(page, () => __tt.view.item && __tt.view.item.t >= __tt.view.lastTap + 0.1 - 1e-6 && __tt.view.rattleLen >= 0.1, 'a tap rattles the chest first: the find comes out after the rattle');
    await until(page, () => __tt.view.rattle === 0 && __tt.view.lid === 1, 'then the lid bursts open');
    await page.keyboard.press('KeyK');
    await until(page, () => !__tt.G.pending, 'K empties it');
    const w0 = await Q(page, () => { __tt.view.lastTap -= 100; return __tt.view.wobbles; });
    await until(page, (w) => __tt.view.wobbles > w, 'a chest left alone wobbles to show there is more inside', 10000, w0);
    await Q(page, () => __tt.ui.open('book'));
    const w1 = await Q(page, () => { __tt.view.lastTap -= 100; return __tt.view.wobbles; });
    await page.waitForTimeout(4000);
    check(await Q(page, (w) => __tt.view.wobbles === w, w1), 'but not while a sheet is open');
    await page.keyboard.press('Escape');
    await Q(page, () => { __tt.G.opens = 1; });

    // a real mouse press on the chest
    let pt = await chestPoint(page);
    await page.mouse.click(pt.x, pt.y);
    await until(page, () => __tt.G.opens === 2 && __tt.G.pending, 'a mouse press on the chest opens it');
    const pend = await Q(page, () => ({ uid: __tt.G.pending.uid, isNew: __tt.G.pending.isNew }));
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(300);
    check(await Q(page, (p) => __tt.G.opens === 2 && __tt.G.pending?.uid === p.uid && !(p.isNew && __tt.G.found[p.uid]), pend), 'pressing the open chest again does nothing: the same find still waits');
    await until(page, () => !document.getElementById('bubble').hidden && document.getElementById('rv-keep').classList.contains('nudge') && __tt.seen.deny >= 1,
        'Bixie says to keep or sell first, and the buttons nudge');
    // the hovering find is really painted: sample the canvas where it floats and compare with no find
    const painted = async () => Q(page, () => {
        const v = __tt.view, p = v.itemPos(0), c = document.getElementById('view');
        return Array.from(c.getContext('2d').getImageData(Math.round(p.x * v.dpr) - 20, Math.round(p.y * v.dpr) - 20, 40, 40).data);
    });
    await page.waitForTimeout(600);
    const withFind = await painted();
    await Q(page, () => { __tt.G.pending = null; __tt.ui.refresh(__tt.G); });
    await page.waitForTimeout(300);
    const without = await painted();
    let diff = 0;
    for (let i = 0; i < withFind.length; i += 4) diff += Math.abs(withFind[i] - without[i]) + Math.abs(withFind[i + 1] - without[i + 1]) + Math.abs(withFind[i + 2] - without[i + 2]);
    check(diff / (40 * 40) > 60, `the find is painted over the chest (mean change ${(diff / 1600).toFixed(0)} per pixel)`);

    // the sell guard: a new find asks twice
    await Q(page, () => { __tt.G.pending = null; __tt.ui.refresh(__tt.G); });
    for (let i = 0; i < 40; i++) {
        if (await Q(page, () => __tt.G.pending && __tt.G.found[__tt.G.pending.uid])) await page.keyboard.press('KeyS');
        await page.keyboard.press('Space');
        if (await Q(page, () => __tt.G.pending && !__tt.G.found[__tt.G.pending.uid])) break;
    }
    const c0 = await Q(page, () => __tt.G.coins);
    await click(page, '#rv-sell');
    check(await Q(page, () => !!__tt.G.pending && /Sure/.test(document.getElementById('rv-sell').textContent)), 'Sell on a new find asks "Sure?" first');
    await click(page, '#rv-sell');
    await until(page, (c) => !__tt.G.pending && __tt.G.coins > c, 'a second press sells it', 20000, c0);

    // the scrapbook with real keys
    await page.keyboard.press('KeyB');
    await until(page, () => !document.getElementById('book').hidden && document.querySelectorAll('#book-list .gcard').length === 12, 'B opens the Scrapbook on its 12 kinds');
    await click(page, '#book-tabs [data-tab="spec"]');
    await until(page, () => document.querySelectorAll('#book-list .gcard').length > 300, 'the Spectrums tab lists every item');
    await until(page, () => [...document.querySelectorAll('#book-list img')].slice(0, 6).every((i) => i.src && i.naturalWidth > 0), 'the scrapbook paints its pictures');
    await click(page, '#book-tabs [data-tab="from"]');
    await click(page, '#book-list .gcard');
    await until(page, () => !document.getElementById('group').hidden && document.querySelectorAll('#grp-grid .icell').length > 3, 'a set opens with its members');
    await shot(page, 'desktop-group');
    await click(page, '#grp-grid .icell');
    await until(page, () => !document.getElementById('item').hidden && document.querySelectorAll('#it-finishes .icell').length === 6, 'an item opens with its six finishes');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('item').hidden && !document.getElementById('group').hidden, 'Escape closes the item');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await until(page, () => !document.querySelector('.screen:not([hidden])') && __tt.ui.stack.length === 0, 'Escape closes the set and the book');

    // the workshop
    await Q(page, () => { __tt.G.coins = 5000; __tt.ui.refresh(__tt.G); });
    await page.keyboard.press('KeyW');
    await until(page, () => !document.getElementById('shop').hidden, 'W opens the Workshop');
    await click(page, '#buy-chest');
    await until(page, () => __tt.G.tier === 1 && document.querySelector('#shop-chest img').src.includes('chest-2'), 'buying the next chest');
    await click(page, '#shop-ups [data-up="seeker"]');
    await until(page, () => __tt.G.up.seeker === 1, "buying a Seeker's Lens level");
    await click(page, '#shop-focus [data-focus="toy"]');
    await until(page, () => __tt.G.focus === 'toy' && document.querySelector('#shop-focus .chip.on').dataset.focus === 'toy', 'focusing the chest on toys');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('shop').hidden, 'Escape closes it');

    // a duplicate into the satchel, then Sell all
    await Q(page, () => { const u = __tt.G.store.stock[0].uid; __tt.G.found[u] = 1; __tt.G.pending = { uid: u, isNew: false }; __tt.ui.refresh(__tt.G); });
    await until(page, () => /spare/.test(document.getElementById('rv-keep').textContent), 'a duplicate offers Keep spare');
    await click(page, '#rv-keep');
    await until(page, () => Object.keys(__tt.G.hoard).length === 1 && /1\//.test(document.getElementById('nav-satchel-n').textContent), 'it goes in the satchel');
    await page.keyboard.press('KeyH');
    await until(page, () => !document.getElementById('satchel').hidden && document.querySelectorAll('#sat-list .lrow').length === 1, 'H opens the satchel with it');
    await click(page, '#sat-sellall');
    await until(page, () => Object.keys(__tt.G.hoard).length === 0 && document.querySelectorAll('#sat-list .lrow').length === 0, 'Sell all empties it');
    await page.keyboard.press('Escape');

    // the store
    await Q(page, () => { __tt.G.coins = 1e5; __tt.ui.refresh(__tt.G); });
    await page.keyboard.press('KeyT');
    await until(page, () => !document.getElementById('store').hidden && document.querySelectorAll('#store-stock .stock').length === 6, 'T opens the Store with six items');
    const bought = await Q(page, () => __tt.G.stats.bought);
    await click(page, '#store-stock .stock:nth-child(2) .btn');
    await until(page, (b) => __tt.G.stats.bought === b + 1 && document.querySelector('#store-stock .stock:nth-child(2)').classList.contains('sold'), 'buying from the store', 20000, bought);
    await page.keyboard.press('Escape');

    // the menu and a real Space on its focused button
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape opens the menu');
    check(await Q(page, () => document.activeElement?.dataset?.act === 'resume'), 'the menu focuses "Back to the chest"');
    await page.keyboard.press('Space');
    await until(page, () => document.getElementById('pause').hidden, 'a real Space presses it');
    await shot(page, 'desktop-play');

    const coins = await Q(page, () => { __tt.ff(150); return __tt.G.coins; });
    const found = await Q(page, () => __tt.G.found.reduce((a, b) => a + b, 0));
    await click(page, '#btn-menu');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __tt.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (s) => __tt.mode === 'play' && __tt.G.coins === s.coins && __tt.G.found.reduce((a, b) => a + b, 0) === s.found, 'Continue restores the collection', 20000, { coins, found });
    await click(page, '#btn-menu');
    await click(page, '#pause-menu [data-act="quit"]');
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('confirm-new').hidden, 'New Collection over a save asks first');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('confirm-new').hidden && !document.getElementById('title').hidden, 'and Escape backs out');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tapAt = async (x, y) => { await touch('touchStart', x, y); await touch('touchEnd', 0, 0); };
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'center' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await tapAt(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __tt.mode === 'play', 'a tap on New Collection starts play');
    await until(page, () => !document.getElementById('scene').hidden, 'the prologue plays');
    const scBtns = await Q(page, () => ['#sc-next', '#sc-skip'].map((s) => {
        const e = document.querySelector(s), r = e.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.width >= 44 && r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && (top === e || e.contains(top));
    }).every(Boolean));
    check(scBtns, 'the scene\'s Next and Skip are finger-sized, on screen and on top');
    await shot(page, `phone-${w}x${h}-prologue`);
    await tapSel('#sc-next');
    await tapSel('#sc-next');
    await until(page, () => __tt.ui.sc && __tt.ui.sc.i >= 1, 'taps on Next advance it');
    await tapSel('#sc-skip');
    await until(page, () => document.getElementById('scene').hidden && __tt.G.scene === 1, 'a tap on Skip ends it');
    await Q(page, () => __tt.scenes(false));

    // where the chest stands (reported on a 412×740 Android phone: it hung high over the shelves with
    // the rug empty below, when no find card was up)
    if (h > w) {
        await page.waitForTimeout(700);
        const rest = await Q(page, () => {
            const nav = document.getElementById('nav').getBoundingClientRect().top;
            return { base: __tt.view.base, nav, h: innerHeight };
        });
        check(rest.nav - rest.base < rest.h * 0.2, `with no find card the chest stands low, on the rug (${Math.round(rest.nav - rest.base)} px above the nav)`);
    }

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');

    const pt = await chestPoint(page);
    await tapAt(pt.x, pt.y);
    await until(page, () => __tt.G.opens === 1 && !document.getElementById('reveal').hidden, 'a tap on the chest opens it');
    const card = await Q(page, () => { const r = document.getElementById('reveal').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
    check(card, 'the find card is fully on screen');
    if (h > w) {
        // the chest never moves: a fast second tap on the same spot must hit the chest, not the card
        await page.waitForTimeout(500);
        const up = await Q(page, (pt0) => {
            const v = __tt.view, r = document.getElementById('reveal').getBoundingClientRect(), it = v.itemPos(0);
            const hit = document.elementFromPoint(pt0.x, pt0.y);
            return { cardBottom: r.bottom, chestTop: v.base - v.ch, itemTop: it.y - it.s / 2, itemBottom: it.y + it.s / 2, s: it.s, onCanvas: hit?.id === 'view' };
        }, pt);
        check(up.onCanvas && up.cardBottom <= up.chestTop, `with the card up, the spot just tapped is still the chest, under the card (card ends ${Math.round(up.chestTop - up.cardBottom)} px above it)`);
        check(up.itemTop >= up.cardBottom - 1 && up.itemBottom <= up.chestTop + 1 && up.s >= 60, `the find floats between the card and the chest (${Math.round(up.s)} px)`);
    }
    const notCovered = await Q(page, () => {
        const r = document.getElementById('reveal').getBoundingClientRect();
        const v = __tt.view;   // the card's rectangle and the chest's do not overlap
        return r.bottom <= v.base - v.ch || r.top >= v.base || r.right <= v.cx - v.cw / 2 || r.left >= v.cx + v.cw / 2;
    });
    if (h > w || h < 500) check(notCovered, 'the card does not cover the chest');   // a desktop's card may overlap it
    await shot(page, `phone-${w}x${h}-find`);
    await tapSel('#rv-keep');
    await until(page, () => !__tt.G.pending && __tt.G.found.some((f) => f), 'a tap on Keep keeps it');
    const o0 = await Q(page, () => __tt.G.opens);
    for (let i = 0; i < 5; i++) { await tapAt(pt.x, pt.y); }
    await until(page, (o) => __tt.G.opens === o + 1 && __tt.G.pending, 'of five quick taps, the first opens the chest', 20000, o0);
    await page.waitForTimeout(300);
    check(await Q(page, (o) => __tt.G.opens === o + 1, o0), 'and the other four, on an open chest, open nothing');
    await tapSel('#rv-keep');
    await tapAt(pt.x, pt.y);
    await until(page, (o) => __tt.G.opens === o + 2, 'after a tap on Keep the chest opens again', 20000, o0);

    const sizes = await Q(page, () => ['#rv-keep', '#rv-sell', '#btn-menu', '#nav-book', '#nav-satchel', '#nav-store', '#nav-shop', '#hud-coins'].map((s) => {
        const e = document.querySelector(s), r = e.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && (top === e || e.contains(top)) };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px, on screen and on top`);

    await tapSel('#nav-book');
    await until(page, () => !document.getElementById('book').hidden, 'a tap on Scrapbook opens it');
    await page.waitForTimeout(300);
    check(await visible(page, 'book'), 'the Scrapbook stays open after the finger lifts');
    await tapSel('#book-tabs [data-tab="spec"]');
    await until(page, () => document.querySelectorAll('#book-list .gcard').length > 300, 'a tap on Spectrums lists them');
    const pinned = await Q(page, () => {
        const sh = document.querySelector('#book .sheet');
        sh.scrollTop = 1e6;
        const f = document.querySelector('#book .sheet-foot .btn').getBoundingClientRect();
        const t = document.querySelector('#book-tabs').getBoundingClientRect();
        const s = sh.getBoundingClientRect();
        return f.bottom <= innerHeight && f.top >= 0 && f.bottom <= s.bottom + 1 && t.top >= s.top - 1;
    });
    check(pinned, 'scrolled to the end, Close stays pinned at the bottom and the tabs at the top');
    await shot(page, `phone-${w}x${h}-book`);
    await tapSel('#book .sheet-foot .btn');
    await until(page, () => document.getElementById('book').hidden, 'a tap on Close closes it');
    await tapSel('#nav-shop');
    await until(page, () => !document.getElementById('shop').hidden, 'a tap on Workshop opens it');
    const shopFits = await Q(page, () => { const c = document.getElementById('shop-chest'); return c.scrollWidth <= c.clientWidth + 1; });
    check(shopFits, 'the Workshop chest card does not overflow');
    await tapSel('#shop .sheet-foot .btn');
    await until(page, () => document.getElementById('shop').hidden, 'and closes');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __tt.mode === 'play', 'boots and starts with localStorage throwing');
    await until(page, () => !document.getElementById('scene').hidden, 'the prologue plays');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Space');
    await until(page, () => __tt.G.opens === 1, 'the chest opens');
    check(await Q(page, () => __tt.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(412, 740); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
