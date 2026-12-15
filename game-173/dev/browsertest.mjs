/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * assets (Node, no browser): every backdrop, portrait (both looks), music track, effect and the item sheet the
 *   game can ask for exists, in every size the stage can pick.
 * desktop (1280×760): the title and the ← Games link → New Game → a typed name → Space carries the intro (the name
 *   is in the text) → the garden → a real mouse click on a bed opens the seed picker → sowing → W, O keys → the shop
 *   → keys answer every customer → the evening → L opens the ledger, an order is placed, Escape closes it → Enter
 *   sleeps → Escape menu → Save & Quit → Continue restores it → the bot plays to the festival and its card shows.
 * phones (touch only, real touches): 390×844 at 3× and 844×390 at 1×: taps through the title, the name and the
 *   intro; the garden's tools and the HUD buttons are ≥ 44 px and on screen; no sideways scroll; the canvas is
 *   drawn at device resolution; a tapped bed is sown by tapping the picker; taps serve a whole afternoon; at 3× the
 *   backdrop is the 2752 painting and a portrait at least 800 px wide.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8173          # from the REPO ROOT
 *   node game-173/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8173), ONLY=assets,desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAST } from '../js/sim/data/cast.js';
import { WIDE, POR } from '../js/view/stage.js';
import { MUSIC, SFX } from '../js/audio.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, '..');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8173';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };

// ======================================================================
function assets() {
    console.log('\n== assets');
    const missing = [];
    const need = (f) => { if (!fs.existsSync(path.join(GAME, f))) missing.push(f); };
    for (const id of ['title', 'garden', 'shop', 'evening', 'festival', 'lane']) for (const w of WIDE) need(`art/bg/${id}-${w}.webp`);
    for (const who of Object.keys(CAST)) for (const w of POR) { need(`art/por/${who}-${w}.webp`); need(`art/por/${who}-happy-${w}.webp`); }
    for (const m of MUSIC) need(`audio/music/${m}.mp3`);
    for (const s of SFX) need(`audio/sfx/${s}.mp3`);
    need('art/items.webp');
    check(!missing.length, `every painting, portrait, track and effect exists (${Object.keys(CAST).length} people, ${MUSIC.length} tracks, ${SFX.length} effects)`);
    for (const m of missing.slice(0, 10)) console.log('    missing', m);
}

// ======================================================================
async function open(viewport, { touch = false, nostorage = false, dpr = 1 } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => {
        const u = r.url();
        // a music element switched off mid-load reports ERR_ABORTED; that is not a missing file
        if (u.includes('favicon') || (/\/audio\//.test(u) && /ABORTED/.test(r.failure()?.errorText || ''))) return;
        errors.push(`requestfailed: ${u} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-173/index.html?debug=1`);
    await page.waitForFunction(() => window.__mm && __mm.mode === 'title', null, { timeout: 60000 });
    return page;
}

const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 20000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const noHScroll = (page) => Q(page, () => document.documentElement.scrollWidth <= innerWidth + 1);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
// The beds must not move when the seed row opens or the info line wraps (they are laid out against the bar's tallest state).
const bedsAt = (page) => Q(page, () => JSON.stringify(__mm.garden.rects.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)])));
const bedsClear = (page) => Q(page, () => __mm.garden.rects.every((b) => b.y + b.h < document.getElementById('gbar').getBoundingClientRect().top + 4));
// A favour in progress (Bramble's daisies, none in stock), so the morning requests card shows.
const favour = (page) => Q(page, () => { const G = __mm.G; G.quests.post = { state: 'active', day: 1, due: 5 }; G.inv.daisy = 0; __mm.act({ t: 'noop' }); });
// The card is on screen, clear of the beds and of the garden bar.
const reqsClear = (page) => Q(page, () => {
    const r = document.getElementById('reqs').getBoundingClientRect(), bar = document.getElementById('gbar').getBoundingClientRect();
    const hit = (b) => b.x < r.right && b.x + b.w > r.left && b.y < r.bottom && b.y + b.h > r.top;
    return r.height > 0 && r.bottom <= bar.top + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5 && !__mm.garden.rects.some(hit);
});
/** Dig all fifteen beds (The Last Three Beds), then check they sit between the HUD and the bar, big enough to tap. */
const fifteen = (page) => Q(page, () => {
    const G = __mm.G;
    G.coins += 2000;
    for (const u of ['beds1', 'beds2', 'beds3']) if (!G.upgrades[u]) __mm.act({ t: 'upgrade', id: u });
    __mm.act({ t: 'noop' });
    return G.beds.length;
});
const fifteenOk = (page) => Q(page, () => {
    const hud = document.getElementById('hud').getBoundingClientRect().bottom, bar = document.getElementById('gbar').getBoundingClientRect().top;
    const R = __mm.garden.rects;
    return R.length === 15 && R.every((b) => b.y >= hud - 0.5 && b.y + b.h < bar + 4 && b.x >= 0 && b.x + b.w <= innerWidth && b.h >= 44 && b.w >= 44);
});
const bedPoint = (page, i) => Q(page, (k) => { const b = __mm.garden.rects[k]; return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }, i);
/** The first answer button that can be pressed, as its 1-based number and its centre. */
const firstChoice = (page) => Q(page, () => {
    const list = [...document.querySelectorAll('#vn-choices button')];
    const i = list.findIndex((b) => !b.disabled);
    if (i < 0) return null;
    const r = list[i].getBoundingClientRect();
    return { n: i + 1, x: r.left + r.width / 2, y: r.top + r.height / 2 };
});

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await noHScroll(page), 'no sideways scroll');
    await until(page, () => [...document.querySelectorAll('#bg img.on')].some((i) => i.complete && i.naturalWidth >= 1280), 'the title painting is up');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('name').hidden, 'New Game asks for a name');
    await page.fill('#name-input', 'Morgan');
    await page.press('#name-input', 'Enter');
    await until(page, () => __mm.mode === 'play' && __mm.G.mode === 'scene' && !document.getElementById('vn').hidden, 'Enter opens the shop door into the intro');
    let sawName = false;
    for (let i = 0; i < 40 && (await Q(page, () => __mm.G.mode === 'scene')); i++) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(30);
        sawName ||= await Q(page, () => document.getElementById('vn-text').textContent.includes('Morgan'));
        await page.keyboard.press('Space');
    }
    check(sawName, 'the typed name appears in the dialogue');
    await until(page, () => __mm.G.mode === 'garden' && !document.getElementById('gbar').hidden, 'the intro ends in the back garden');
    const ratio = await Q(page, () => { const c = document.getElementById('garden'); return c.width / c.getBoundingClientRect().width; });
    check(Math.abs(ratio - 1) < 0.02, 'the garden is drawn at device resolution');
    check(await Q(page, () => document.getElementById('reqs').hidden), 'no favours yet: no requests card');
    await favour(page);
    await until(page, () => !document.getElementById('reqs').hidden && /Bramble/.test(document.getElementById('reqs').textContent) && /Sow 2 beds of Sunny Daisy/.test(document.getElementById('reqs').textContent),
        'a favour shows in the morning requests card, with what to sow');
    await page.waitForTimeout(100);
    check(await reqsClear(page), 'the requests card sits clear of the beds and the garden bar');
    const before = await bedsAt(page);
    const p = await bedPoint(page, 4);
    await page.mouse.click(p.x, p.y);
    await until(page, () => __mm.sel === 4 && !document.getElementById('picker').hidden, 'a mouse click on an empty bed selects it and opens the seed picker');
    await page.waitForTimeout(50);
    check(await bedsAt(page) === before && await bedsClear(page), 'opening the seed picker does not move the beds, and none sits under the bar');
    check(await Q(page, () => { const b = document.querySelector('#picker [data-sow]'); return b?.dataset.sow === 'daisy' && b.classList.contains('want') && /for Bramble/.test(b.textContent); }),
        'the wanted seeds come first in the picker, marked for Bramble');
    await shot(page, 'desktop-picker');
    await click(page, '#picker [data-sow="daisy"]');
    await until(page, () => __mm.G.beds[4].f === 'daisy' && __mm.sel !== 4, 'a seed sows the bed and the cursor hops to the next empty one');
    await page.keyboard.press('Digit1');
    await until(page, () => __mm.G.beds.filter((b) => b.f).length === 2, 'with the picker open, 1 sows the next bed');
    await until(page, () => /growing/.test(document.getElementById('reqs').textContent), 'once enough is sown, the request says it is growing');
    await click(page, '#reqs');
    await until(page, () => !document.getElementById('friends').hidden && document.querySelector('#friends-tabs .tab.on')?.dataset.tab === 'quests', 'tapping the requests card opens the favours list');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('friends').hidden, 'Esc closes it');
    await page.keyboard.press('KeyO');
    await until(page, () => __mm.G.mode === 'shop' && __mm.seen.bell >= 1, 'O opens the shop and the bell rings');
    check(await Q(page, () => document.getElementById('reqs').hidden), 'the requests card is only in the morning');

    // serve the afternoon with keys
    for (let i = 0; i < 200 && (await Q(page, () => __mm.G.mode === 'shop')); i++) {
        const c = await firstChoice(page);
        if (c) await page.keyboard.press(`Digit${c.n}`);
        else await page.keyboard.press('Space');
        await page.waitForTimeout(40);
        if (i === 6) await shot(page, 'desktop-shop');
    }
    await until(page, () => __mm.G.mode === 'evening' || __mm.G.mode === 'scene', 'keys carry the afternoon through to closing time');
    check(await Q(page, () => __mm.seen.bell >= 3), 'customers came in, one after another');
    for (let i = 0; i < 40 && (await Q(page, () => __mm.G.mode === 'scene')); i++) { const c = await firstChoice(page); await page.keyboard.press(c ? `Digit${c.n}` : 'Space'); await page.waitForTimeout(30); }
    await until(page, () => __mm.G.mode === 'evening' && !document.getElementById('eve').hidden, 'the evening panel shows');
    await page.keyboard.press('KeyL');
    await until(page, () => !document.getElementById('ledger').hidden && document.querySelectorAll('#ledger-body [data-order]').length > 0, 'L opens the ledger at the seed order');
    const coins = await Q(page, () => __mm.G.coins);
    await click(page, '#ledger-body [data-order="seed:tulip"][data-n="1"]');
    await page.waitForTimeout(100);
    check(await Q(page, (c) => __mm.G.coins < c && __mm.seen.order === 1, coins), 'ordering a packet of seeds spends coins');
    await shot(page, 'desktop-ledger');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('ledger').hidden, 'Escape closes the ledger');

    // an evening out: Pip has 2 hearts and her first chapter is ready
    await Q(page, () => { const G = __mm.G; G.met.pip = true; G.pts.pip = 8; G.today.sceneDone = true; __mm.act({ t: 'noop' }); });
    await until(page, () => /✦/.test(document.getElementById('eve-out').textContent), 'the evening panel marks that a friend\'s chapter is ready');
    await page.keyboard.press('KeyE');
    await until(page, () => !document.getElementById('outing').hidden && document.querySelector('#outing-body [data-who]')?.dataset.who === 'pip'
        && /Chapter 1 of 3 is ready/.test(document.getElementById('outing-body').textContent), 'E opens "Spend the evening with…", Pip first, her chapter ready');
    check(await Q(page, () => !!document.querySelector('#outing-body [data-who="biscuit"]')), 'staying in with Biscuit is offered too');
    await shot(page, 'desktop-outing');
    await click(page, '#outing-body [data-who="pip"]');
    await until(page, () => document.getElementById('outing').hidden && __mm.G.mode === 'scene' && __mm.G.scene.id === 'pip-1', 'choosing Pip plays her first chapter');
    for (let i = 0; i < 40 && (await Q(page, () => __mm.G.mode === 'scene')); i++) { const c = await firstChoice(page); await page.keyboard.press(c ? `Digit${c.n}` : 'Space'); await page.waitForTimeout(30); }
    await until(page, () => __mm.G.mode === 'evening' && document.getElementById('eve-out').disabled, 'back to the evening; one outing a night');
    await click(page, '#btn-friends');
    await click(page, '#friends-tabs [data-tab="friends"]');
    await until(page, () => /Chapter 2 of 3 at 5 ♥/.test(document.getElementById('friends-body').textContent), 'the Friends sheet shows where each story stands');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('friends').hidden, 'Esc closes it');
    await page.keyboard.press('Enter');
    await until(page, () => __mm.G.day === 2 && __mm.G.mode === 'garden', 'Enter sleeps; day 2 dawns in the garden');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape opens the menu');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    await until(page, () => document.activeElement?.dataset?.act === 'settings', 'arrow keys move through the menu');
    await page.keyboard.press('Space');
    await until(page, () => !document.getElementById('settings').hidden, 'Space presses the focused Settings button');
    await page.focus('#set-sfx');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings even with a slider focused');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __mm.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, () => __mm.mode === 'play' && __mm.G.day === 2 && __mm.G.name === 'Morgan', 'Continue restores the saved game');

    // a bed kit, built from the Feed picker
    await Q(page, () => { __mm.G.inv.raised = 1; __mm.act({ t: 'noop' }); });
    const p0 = await bedPoint(page, 0);
    await page.mouse.click(p0.x, p0.y);
    await until(page, () => __mm.sel === 0, 'select bed 1');
    await page.keyboard.press('KeyF');
    await until(page, () => !!document.querySelector('#picker [data-kit="raised"]'), 'F opens the Feed picker, which offers the raised bed kit');
    await shot(page, 'desktop-build');
    await click(page, '#picker [data-kit="raised"]');
    await until(page, () => __mm.G.beds[0].kind === 'raised' && /raised bed/.test(document.getElementById('gbar-info').textContent), 'building it makes bed 1 a raised bed, and the bar says so');
    await page.waitForTimeout(100);
    await shot(page, 'desktop-raised');
    await fifteen(page);
    await page.waitForTimeout(150);
    check(await fifteenOk(page), 'all fifteen beds fit between the HUD and the bar, each at least 44 px');
    await shot(page, 'desktop-fifteen');

    const ffOut = await Q(page, () => { const d = __mm.ff(40); return [d, __mm.G.mode, !!__mm.G.festival, __mm.ui.stack.join(',')]; });
    if (process.env.VERBOSE) console.log('    ff', ffOut);
    await until(page, () => !!__mm.G.festival && !document.getElementById('end').hidden, 'the bot plays to the Bloom Festival and its ribbon card shows', 30000);
    await shot(page, 'desktop-end');
    await click(page, '#end [data-close]');
    await until(page, () => document.getElementById('end').hidden && (__mm.G.mode === 'evening' || __mm.G.mode === 'scene'), 'the card closes onto the festival evening; the shop stays open');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h, dpr) {
    console.log(`\n== phone ${w}×${h} at ${dpr}× (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true, dpr });
    const tap = (x, y) => page.touchscreen.tap(x, y);
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await tap(r.x, r.y);
        return true;
    };
    const tapVn = () => Q(page, () => { const r = document.getElementById('vn-text').getBoundingClientRect(); return { x: r.left + 20, y: r.top + 10 }; }).then((r) => tap(r.x, r.y));

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('name').hidden, 'a tap on New Game asks for a name');
    await page.waitForTimeout(150);
    check(await Q(page, () => !document.getElementById('name').hidden), 'the name sheet stays open after the finger lifts');
    await tapSel('#name-go');
    await until(page, () => __mm.mode === 'play' && __mm.G.mode === 'scene', 'a tap on "Open the door" starts the intro');
    for (let i = 0; i < 3; i++) { await tapVn(); await page.waitForTimeout(60); }      // past the narration: Biscuit speaks
    await until(page, () => [...document.querySelectorAll('.actor')].some((i) => i.complete && i.naturalWidth >= (devicePixelRatio >= 2 ? 800 : 480)), 'Biscuit is on stage, sharp enough for this screen');
    if (dpr >= 3) await until(page, () => [...document.querySelectorAll('#bg img.on')].some((i) => /-2752\.webp$/.test(i.src) && i.complete), 'at 3× the backdrop is the 2752-wide painting');
    await shot(page, `phone-${w}x${h}-intro`);
    for (let i = 0; i < 60 && (await Q(page, () => __mm.G.mode === 'scene')); i++) { await tapVn(); await page.waitForTimeout(25); }
    await until(page, () => __mm.G.mode === 'garden', 'taps carry the intro through to the garden');
    check(await noHScroll(page), 'no sideways scroll');
    const sizes = await Q(page, () => ['#btn-ledger', '#btn-friends', '#btn-menu', ...[...document.querySelectorAll('#gbar-tools .tool')].map((b) => `[data-g="${b.dataset.g}"]`)].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    const ratio = await Q(page, () => { const c = document.getElementById('garden'); return c.width / c.getBoundingClientRect().width; });
    check(Math.abs(ratio - dpr) < 0.05, `the garden's backing store is ${dpr}× its size (crisp)`);
    const beds = await Q(page, () => __mm.garden.rects.every((b) => b.y > document.getElementById('hud').getBoundingClientRect().bottom - 4 && b.y + b.h < document.getElementById('gbar').getBoundingClientRect().top + 4));
    check(beds, 'every bed sits between the HUD and the garden bar');
    await favour(page);
    await until(page, () => !document.getElementById('reqs').hidden, 'a favour shows the requests card');
    await page.waitForTimeout(100);
    check(await reqsClear(page), 'the requests card sits clear of the beds and the garden bar');
    const before = await bedsAt(page);
    const p = await bedPoint(page, 2);
    await tap(p.x, p.y);
    await until(page, () => __mm.sel === 2 && !document.getElementById('picker').hidden, 'a tapped bed opens the seed picker');
    await page.waitForTimeout(50);
    check(await bedsAt(page) === before && await bedsClear(page), 'opening the seed picker does not move the beds, and none sits under the bar');
    check(await reqsClear(page), 'with the picker open, the requests card is still clear of the bar');
    // the longest info line (out of energy) wraps to two lines on a phone: still no move
    await Q(page, () => { __mm.G.energy = 0; __mm.act({ t: 'noop' }); });
    await page.waitForTimeout(50);
    check(await bedsAt(page) === before, 'a two-line info message does not move the beds');
    await Q(page, () => { __mm.G.energy = 9; __mm.act({ t: 'noop' }); });
    await tapSel('#picker [data-sow="tulip"]');
    await until(page, () => __mm.G.beds[2].f === 'tulip', 'tapping a seed sows it');
    await shot(page, `phone-${w}x${h}-garden`);
    await tapSel('[data-g="open"]');
    await until(page, () => __mm.G.mode === 'shop', 'a tap opens the shop');
    for (let i = 0; i < 200 && (await Q(page, () => __mm.G.mode === 'shop' || __mm.G.mode === 'scene')); i++) {
        const c = await firstChoice(page);
        if (c) await tap(c.x, c.y); else await tapVn();
        await page.waitForTimeout(30);
        if (i === 5) await shot(page, `phone-${w}x${h}-shop`);
    }
    await until(page, () => __mm.G.mode === 'evening', 'taps serve the whole afternoon');
    check(await noHScroll(page), 'still no sideways scroll');
    const eve = await Q(page, () => [...document.querySelectorAll('#eve .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; }));
    check(eve, 'the evening buttons are at least 44 px and on screen');
    // a long sheet: the tabs and the Close button stay pinned while the list scrolls under them
    await tapSel('[data-e="ledger"]');
    await until(page, () => !document.getElementById('ledger').hidden, 'a tap on Ledger opens it');
    const pinned = await Q(page, () => {
        const sheet = document.querySelector('#ledger .sheet');
        document.getElementById('ledger-body').insertAdjacentHTML('afterbegin', '<div id="filler" style="height:2000px"></div>');
        const inView = (el) => { const r = el.getBoundingClientRect(), s = sheet.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1 && r.bottom <= innerHeight && (top === el || el.contains(top)); };
        const a = inView(document.querySelector('#ledger [data-close]')) && inView(document.querySelector('#ledger .tab'));
        sheet.scrollTop = 1e6;
        const b = inView(document.querySelector('#ledger [data-close]')) && inView(document.querySelector('#ledger .tab'));
        document.getElementById('filler').remove();
        return a && b;
    });
    check(pinned, 'with a long list, the ledger tabs and Close stay on screen and on top, scrolled or not');
    await tapSel('#ledger [data-close]');
    await until(page, () => document.getElementById('ledger').hidden, 'a tap on Close closes it');
    // the menu button, tapped for real (it sits on the HUD's second row on a narrow phone), and Settings over it
    await tapSel('#btn-menu');
    await until(page, () => !document.getElementById('pause').hidden, 'a tap on ☰ opens the menu');
    await tapSel('#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden, 'Settings opens from the menu');
    check(await Q(page, () => { const b = document.querySelector('#settings [data-close]'); const r = b.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === b || b.contains(t); }), 'Settings is on top of the menu');
    await tapSel('#settings [data-close]');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'Resume closes the menu');
    await tapSel('[data-e="sleep"]');
    await until(page, () => __mm.G.day === 2, 'a tap on Sleep starts day 2');
    while (await Q(page, () => __mm.G.mode === 'scene')) await Q(page, () => __mm.act({ t: 'line' }));
    await fifteen(page);
    await page.waitForTimeout(150);
    check(await fifteenOk(page), 'all fifteen beds fit between the HUD and the bar, each at least 44 px');
    await shot(page, `phone-${w}x${h}-fifteen`);
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await click(page, '#name-go');
    await until(page, () => __mm.mode === 'play', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __mm.ff(5));
    check(await Q(page, () => __mm.G.day >= 6), 'and plays on');
    reportErrors('nostorage');
}

try {
    if (want('assets')) assets();
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844, 3); await phone(844, 390, 1); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
