/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL).
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Hoard by click →
 *   Space rolls and the roll is scored → a click on the tray throws at that spot → B opens the shop and the
 *   game keeps rolling → a shop button buys → 3 opens the Trays tab → Escape closes the shop, Escape again
 *   pauses (the sim stops) → Resume → the dragon wakes and a click gives dragonfire → Save & Quit → Continue an
 *   hour later shows the gold earned away → an offering gives scales → every sound file decodes.
 * phones (touch only, real taps) at 390×844 and 844×390: taps through the menus, ROLL and a tap on the tray
 *   throw, the shop opens without covering the tray, controls ≥ 44 px and on screen, no sideways scroll, the
 *   canvas matches the visible viewport, a menu opened by a tap stays open when the finger lifts.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8172          # from the REPO ROOT
 *   node game-172/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8172), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8172';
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
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    if (PKG) {
        // No network to the CDN? Serve the genuine three.js package from disk.
        await page.route('https://unpkg.com/**', (route) => {
            const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
            const file = path.join(PKG, rel);
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-172/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__cdd && __cdd.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
// SwiftShader draws a few frames a second: wait on state, never on the clock.
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
// Playwright's click() waits for animation frames to settle, which SwiftShader never does; click from inside.
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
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
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };

// ======================================================================
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Screen px of a point in the tray. */
const trayPoint = (page, x, z) => Q(page, ([x, z]) => __cdd.view.project(x, 0, z), [x, z]);

async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __cdd.mode === 'play' && document.getElementById('title').hidden, 'New Hoard starts play');
    check(await backLinkOk(page), '← Games link is still on top in play');
    await until(page, () => __cdd.G.dice.every((b) => b.asleep), 'the first die drops in and settles');

    await page.keyboard.press('Space');
    await until(page, () => (__cdd.seen.throw || 0) >= 1, 'Space throws the dice');
    await until(page, () => (__cdd.seen.roll || 0) >= 1 && __cdd.G.gold > 0, 'the roll is read and pays gold', 60000);
    await until(page, () => __cdd.G.phase === 'idle' && __cdd.G.cool <= 0, 'ready to throw again');

    const p = await trayPoint(page, 3, 1.5);
    const throws = await Q(page, () => __cdd.seen.throw);
    await page.mouse.click(p.x, p.y);
    await until(page, (n) => __cdd.seen.throw > n, 'a click on the tray throws', 30000, throws);
    check(await Q(page, () => Math.abs(__cdd.view.aimRing.position.x - 3) < 0.3 && Math.abs(__cdd.view.aimRing.position.z - 1.5) < 0.3), 'the throw aims where the click landed');
    await shot(page, 'desktop-play');

    await Q(page, () => { __cdd.G.gold = 1e6; });
    await page.keyboard.press('KeyB');
    await until(page, () => !document.getElementById('shop').hidden, 'B opens the shop');
    const t0 = await Q(page, () => __cdd.G.t);
    await until(page, (t) => __cdd.G.t > t + 0.5, 'the game keeps running with the shop open', 30000, t0);
    const free = await Q(page, () => { const s = document.getElementById('shop').getBoundingClientRect(); const c = __cdd.view.project(6, 0, 0); return c.x < s.left; });
    check(free, 'the side panel leaves the whole tray in view');
    const owned = await Q(page, () => __cdd.G.owned.d6 + __cdd.G.up.d6.val);
    await until(page, () => [...document.querySelectorAll('#shop-body .buy')].some((b) => !b.disabled), 'something in the shop is affordable');
    await Q(page, () => [...document.querySelectorAll('#shop-body .buy')].find((b) => !b.disabled).click());
    await until(page, (n) => __cdd.G.owned.d6 + __cdd.G.up.d6.val > n, 'a shop button buys', 30000, owned);
    await page.keyboard.press('Digit3');
    await until(page, () => document.querySelectorAll('#shop-body .tray-card').length === 7, '3 opens the Trays tab with all seven trays');
    await shot(page, 'desktop-shop');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('shop').hidden, 'Escape closes the shop');
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('menu').hidden, 'Escape again pauses');
    const t1 = await Q(page, () => __cdd.G.t);
    await wait(500);
    check(await Q(page, (t) => __cdd.G.t === t, t1), 'the sim stops while paused');
    await click(page, '#pause-menu [data-act="resume"]');
    await until(page, (t) => document.getElementById('menu').hidden && __cdd.G.t > t, 'Resume closes the menu and the sim runs again', 30000, t1);

    await Q(page, () => { __cdd.G.dragon.next = 0; });
    await until(page, () => document.getElementById('dragon').dataset.state === 'awake', 'Argent wakes up');
    await click(page, '#dragon');
    await until(page, () => __cdd.seen.dragonFire >= 1 && !document.getElementById('chip-fire').hidden, 'a click on him gives dragonfire');
    await shot(page, 'desktop-fire');

    await Q(page, () => document.getElementById('btn-menu').click());
    await until(page, () => !document.getElementById('menu').hidden, 'the ☰ button opens the menu');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __cdd.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    // pretend the save was written an hour ago, with a Dragonling Thrower at work
    await Q(page, () => {
        const k = 'chrome-dragon-dice.v1', s = JSON.parse(localStorage.getItem(k));
        s.savedAt -= 3600e3; s.data.glob.auto = 1; s.data.rate = 50;
        localStorage.setItem(k, JSON.stringify(s));
    });
    const gold = await Q(page, () => JSON.parse(localStorage.getItem('chrome-dragon-dice.v1')).data.gold);
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, () => __cdd.mode === 'play' && !document.getElementById('welcome').hidden, 'Continue an hour later welcomes you back');
    check(await Q(page, (g) => __cdd.G.gold >= g + 50 * 3600 * 0.5 - 1, gold), 'with the gold the thrower earned while away');
    await click(page, '#welcome [data-close]');
    await until(page, () => document.getElementById('welcome').hidden, 'Collect closes it');

    await Q(page, () => { __cdd.G.lifetime = 1e13; __cdd.ui.toggleShop(true); __cdd.ui.setTab('hoard'); });
    await until(page, () => [...document.querySelectorAll('#shop-body .offer .buy')].some((b) => !b.disabled), 'the Hoard tab offers the hoard');
    await Q(page, () => document.querySelector('#shop-body .offer .buy').click());
    await until(page, () => !document.getElementById('confirm').hidden, 'an offering asks first');
    await click(page, '#confirm-yes');
    await until(page, () => __cdd.G.scales === 4 && __cdd.G.gold === 0 && __cdd.G.dice.length === 1, 'and gives 4 scales for 10^13, starting a fresh hoard');

    await until(page, () => __cdd.audio.ctx && __cdd.audio.pending === 0, 'the sound files finish loading', 60000);
    const n = await Q(page, () => Object.keys(__cdd.audio.buffers).length);
    check(n === 35, `all 35 effects and voice lines decode (${n})`);
    check(await Q(page, () => !!__cdd.audio.tracks.play && !__cdd.audio.synthMusic), 'the music plays from its file');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'center' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __cdd.mode === 'play', 'a tap on New Hoard starts play');
    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    check(await backLinkOk(page), '← Games link is not covered by the HUD');

    await until(page, () => __cdd.G.dice.every((b) => b.asleep), 'the first die settles');
    await tapSel('#btn-roll');
    await until(page, () => (__cdd.seen.throw || 0) >= 1, 'a tap on ROLL throws');
    await until(page, () => __cdd.G.phase === 'idle' && __cdd.G.cool <= 0 && (__cdd.seen.roll || 0) >= 1, 'the roll is scored', 60000);
    const p = await trayPoint(page, -2, 1);
    await page.touchscreen.tap(p.x, p.y);
    await until(page, () => __cdd.seen.throw >= 2, 'a tap on the tray throws');

    // the tray fits between the HUD and the bar
    const fit = await Q(page, () => {
        const pts = [[-6, -4], [6, -4], [-6, 4], [6, 4]].map(([x, z]) => __cdd.view.project(x, 0, z));
        const bar = document.getElementById('bar').getBoundingClientRect();
        return pts.every((q) => q.x >= 0 && q.x <= innerWidth && q.y >= 0 && q.y <= bar.top + 2);
    });
    check(fit, 'the whole tray is on screen above the ROLL bar');
    await shot(page, `phone-${w}x${h}`);

    await Q(page, () => { __cdd.G.gold = 1e5; });
    await tapSel('#btn-shop');
    await until(page, () => !document.getElementById('shop').hidden, 'a tap on Shop opens it');
    await page.waitForTimeout(400);
    const fit2 = await Q(page, () => {
        const s = document.getElementById('shop').getBoundingClientRect();
        const pts = [[-6, -4], [6, -4], [-6, 4], [6, 4]].map(([x, z]) => __cdd.view.project(x, 0, z));
        return pts.every((q) => q.x >= 0 && q.y >= 0 && !(q.x > s.left && q.y > s.top));
    });
    check(fit2, 'the tray moves out from under the shop');
    const sizes = await Q(page, () => ['#btn-roll', '#btn-shop', '#btn-menu', '#shop-close', '#shop-tabs .tab', '#shop-body .buy'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    const covered = await Q(page, () => ['#btn-roll', '#btn-shop', '#btn-menu', '#shop-close', '#dragon'].filter((s) => {
        const e = document.querySelector(s), r = e.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !(top === e || e.contains(top));
    }));
    check(covered.length === 0, `nothing covers the buttons (${covered.join(', ') || 'none covered'})`);
    const t0 = await Q(page, () => __cdd.G.t);
    await until(page, (t) => __cdd.G.t > t + 0.3, 'the game keeps running with the shop open', 30000, t0);
    await shot(page, `phone-${w}x${h}-shop`);
    await tapSel('#shop-close');
    await until(page, () => document.getElementById('shop').hidden, 'a tap on ✕ closes the shop');

    await tapSel('#btn-menu');
    await until(page, () => !document.getElementById('menu').hidden, 'a tap on ☰ opens the menu');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('menu').hidden), 'the menu stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('menu').hidden, 'a tap on Resume closes it');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __cdd.mode === 'play', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __cdd.ff(20));
    check(await Q(page, () => __cdd.G.rolls > 0), 'and plays');
    check(await Q(page, () => __cdd.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
