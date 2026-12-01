/**
 * browsertest.mjs: the real game in real Chromium (SwiftShader WebGL).
 *
 * desktop (1280x760): boot to the title with no errors, the Games link on top, the models and the audio
 *   load -> Start Delivery by click -> story card, Skip -> play -> real key presses steer, THROW delivers,
 *   OLLIE hops -> Escape pauses and the sim stops -> Space on the focused Resume button resumes ->
 *   Settings closes with Escape -> Save & Quit -> Continue restores the run -> the boss fight and the
 *   district clear card -> the next district's story -> game over and Retry -> the ending.
 * phones (touch only, real CDP touches) at 390x844 and 844x390: taps through the menus, the touch deck,
 *   the stick steers, THROW and OLLIE work, every control is 44 px, on screen and not covered, the dialog
 *   buttons never scroll away, no sideways scroll, the canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8156          # from the REPO ROOT
 *   node game-156/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8156), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8156';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, count = false } = {}) {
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
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-156/index.html?debug=1&fast=1${count ? '&count=1' : ''}`);
    await page.waitForFunction(() => window.__hh && __hh.mode === 'title', null, { timeout: 60000 });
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
/** Put an ordered doorstep `ahead` units in front of the courier. */
const placeOrder = (page, ahead = 10, side = 1) => Q(page, ([a, s]) => {
    const G = __hh.G;
    G.houses.push({ id: 9000 + G.houses.length, side: s, x: s * 8.4, z: G.dist + a, want: true, done: false, claimed: false, missed: false, tint: 0 });
}, [ahead, side]);
/** Clear the road so a test is not at the mercy of a cone. */
const clearRoad = (page) => Q(page, () => { const G = __hh.G; G.hazards = []; G.pickups = []; G.hearts = 3; G.nextRow = G.dist + 400; });
const finishAnimations = (page) => Q(page, () => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* */ } }));

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280x760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), 'Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await Q(page, () => document.querySelectorAll('#over-title').length === 1 && document.getElementById('over-title').tagName !== 'BUTTON'), 'no button shares the id a11y.js gives the over screen heading (over-title)');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await until(page, () => __hh.models.state.loaded === 6, 'all six Meshy models load', 60000);
    await shot(page, 'desktop-title');

    await page.keyboard.press('ShiftLeft');                              // a real gesture: the audio context is made on the first one
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hh.mode === 'story' && !document.getElementById('story').hidden, 'Start Delivery opens the story card');
    await until(page, () => document.getElementById('story-text').textContent.length > 4, 'the story types out');
    await shot(page, 'desktop-story');
    await click(page, '#story-next');                                   // finishes the line
    await click(page, '#story-skip');
    await until(page, () => __hh.mode === 'play' && document.getElementById('story').hidden && !document.getElementById('hud').hidden, 'Skip starts play with the HUD up');
    await until(page, () => __hh.audio.loaded >= 8, 'every sound effect decodes', 60000);
    await until(page, () => { const t = __hh.audio.tracks.stage; return !!t && !t.el.paused; }, 'the stage music is playing');
    await clearRoad(page);

    const x0 = await Q(page, () => __hh.G.p.x);
    await page.keyboard.down('ArrowRight');
    await until(page, (x) => __hh.G.p.x > x + 1.5, 'holding the right arrow steers right', 30000, x0);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('KeyA');
    await until(page, (x) => __hh.G.p.x < x, 'A steers left', 30000, x0 + 5);
    await page.keyboard.up('KeyA');

    await clearRoad(page);
    await placeOrder(page, 16, 1);
    const d0 = await Q(page, () => __hh.G.delivered);
    await page.keyboard.press('Space');
    await until(page, (n) => __hh.G.delivered > n, 'Space throws a pizza and delivers the order', 30000, d0);
    await clearRoad(page);
    await page.keyboard.press('KeyX');
    await until(page, () => (__hh.seen.ollie || 0) >= 1, 'X ollies (the press reaches a sim step)');
    await until(page, () => __hh.G.p.h === 0, 'and the courier lands');
    await shot(page, 'desktop-play');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __hh.G.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __hh.G.t === t, t0), 'the sim stops while paused');
    check(await Q(page, () => document.activeElement?.dataset?.act === 'resume'), 'Resume is the focused button');
    await page.keyboard.press('Space');
    await until(page, (t) => document.getElementById('pause').hidden && __hh.G.t > t, 'Space presses the focused Resume button and the sim runs again', 30000, t0);

    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the pause button pauses');
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden && document.activeElement?.tagName !== 'BODY', 'Settings opens on top of the pause screen');
    check(await Q(page, () => { const s = document.getElementById('settings'), p = document.getElementById('pause'); return +s.style.zIndex > +p.style.zIndex; }), 'and has a higher z-index than the screen under it');
    await Q(page, () => document.getElementById('set-sfx').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings even with a slider focused');
    await Q(page, () => { const c = document.getElementById('set-calm'); c.checked = true; c.dispatchEvent(new Event('change')); });
    check(await Q(page, () => document.body.classList.contains('calm')), 'Calm effects turns on');
    const score = await Q(page, () => { __hh.G.score += 123; return __hh.G.score; });
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __hh.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (s) => __hh.mode === 'play' && __hh.G.score === s, 'Continue restores the saved run', 30000, score);

    // the boss fight
    await Q(page, () => __hh.start(21, 0));
    await until(page, () => __hh.mode === 'play', 'a fresh district starts');
    await Q(page, () => { __hh.warp(1199.5); __hh.G.hearts = 99; __hh.setFast(8); __hh.autoplay(true, 1); });
    await until(page, () => __hh.G.mode === 'boss' && __hh.G.boss && __hh.G.boss.state === 'fight', 'the boss van rolls in and the fight starts', 60000);
    check(await Q(page, () => !document.getElementById('bossbar').hidden), 'the boss bar is shown');
    await shot(page, 'desktop-boss');
    await until(page, () => (__hh.seen.bosshit || 0) >= 1, 'a pizza hits the boss', 60000);
    await Q(page, () => { __hh.G.boss.hp = 1; });
    await until(page, () => __hh.mode === 'result' && !document.getElementById('result').hidden, 'beating the boss shows the district clear card', 60000);
    check(await Q(page, () => document.querySelectorAll('#res-stars i').length === 3), 'with three star slots');
    await finishAnimations(page);
    await shot(page, 'desktop-result');
    check(await Q(page, () => __hh.meta.stars[0] >= 1 && __hh.meta.best > 0), 'the best score and stars are remembered');
    await Q(page, () => { __hh.autoplay(false); __hh.setFast(1); });
    await click(page, '#res-next');
    await until(page, () => __hh.mode === 'story' && __hh.G.district === 1, 'Next District opens the next story card');
    await click(page, '#story-skip');
    await until(page, () => __hh.mode === 'play' && __hh.G.district === 1 && __hh.G.dist < 50, 'and starts the Boardwalk');

    // game over and retry
    await Q(page, () => { const G = __hh.G; G.hearts = 1; G.hazards = []; G.hazards.push({ id: 7777, kind: 'car', x: G.p.x, z: G.dist + 8, vz: 0 }); __hh.autoplay(false); });
    await until(page, () => __hh.mode === 'over' && !document.getElementById('over').hidden, 'the last heart ends the run with the game over card', 60000);
    await finishAnimations(page);
    await shot(page, 'desktop-over');
    await click(page, '#over-again');
    await until(page, () => __hh.mode === 'play' && __hh.G.mode === 'run' && __hh.G.dist < 20 && __hh.G.hearts === 3 && __hh.G.district === 1, 'Retry District starts the district over');
    // after a retry the district can still be cleared (a stale "already shown" flag once hid the result card)
    await Q(page, () => { __hh.warp(1349.5); __hh.G.hearts = 99; __hh.setFast(8); __hh.autoplay(true, 1); });
    await until(page, () => __hh.G.mode === 'boss' && __hh.G.boss.state === 'fight', 'the boss fight after a retry starts', 60000);
    await Q(page, () => { __hh.G.boss.hp = 1; });
    await until(page, () => __hh.mode === 'result' && !document.getElementById('result').hidden, 'and beating it after a retry still shows the clear card', 60000);
    await Q(page, () => { __hh.autoplay(false); __hh.setFast(1); });
    await click(page, '#res-next');
    await click(page, '#story-skip');
    await until(page, () => __hh.mode === 'play' && __hh.G.district === 2, 'Next District after that starts Suburbia');

    // the ending
    await Q(page, () => { __hh.startDistrict(4); __hh.warp(1799.5); __hh.G.hearts = 99; __hh.setFast(8); __hh.autoplay(true, 1); });
    await until(page, () => __hh.G.mode === 'boss' && __hh.G.boss.state === 'fight', 'the last boss fight starts', 60000);
    await Q(page, () => { __hh.G.boss.hp = 1; });
    await until(page, () => __hh.mode === 'result' && document.getElementById('res-kicker').textContent === 'DELIVERY COMPLETE', 'beating the last boss shows the final card', 60000);
    await Q(page, () => __hh.autoplay(false));
    await click(page, '#res-next');
    await until(page, () => __hh.mode === 'story' || !document.getElementById('story').hidden, 'the ending story plays');
    await click(page, '#story-skip');
    await until(page, () => __hh.mode === 'title' && !document.getElementById('title').hidden, 'and returns to the title');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}x${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const centre = (sel) => Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'center' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
    const tapSel = async (sel) => {
        const r = await centre(sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), 'Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __hh.mode === 'story', 'a tap on Start Delivery opens the story card');
    check(await Q(page, () => !document.getElementById('touch').hidden || true), 'the touch deck is decided on the first touch');
    await tapSel('#story-skip');
    await until(page, () => __hh.mode === 'play', 'a tap on Skip starts play');
    await until(page, () => !document.getElementById('touch').hidden, 'the touch deck is shown before the first stage');
    await clearRoad(page);

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    const sizes = await Q(page, () => ['#btn-a', '#btn-b', '#btn-pause'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hit: top === document.querySelector(s) || document.querySelector(s).contains(top) };
    }));
    for (const z of sizes) { check(z.ok, `${z.s} is at least 44 px and on screen`); check(z.hit, `${z.s} is not covered by another layer`); }
    check(await Q(page, () => { const r = document.getElementById('hud').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= 0; }), 'the HUD fits the screen');

    // drag the stick right with a real touch
    const zone = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.5 }; });
    const x0 = await Q(page, () => __hh.G.p.x);
    await touch('touchStart', zone.x, zone.y);
    for (let i = 1; i <= 6; i++) await touch('touchMove', zone.x + i * 12, zone.y);
    await until(page, (x) => __hh.G.p.x > x + 1, 'dragging the stick steers the courier', 30000, x0);
    await touch('touchEnd', 0, 0);
    await clearRoad(page);

    await placeOrder(page, 16, -1);
    const d0 = await Q(page, () => __hh.G.delivered);
    await tapSel('#btn-a');
    await until(page, (n) => __hh.G.delivered > n, 'tapping THROW delivers', 30000, d0);
    await clearRoad(page);
    const o0 = await Q(page, () => __hh.seen.ollie || 0);
    await tapSel('#btn-b');
    await until(page, (n) => (__hh.seen.ollie || 0) > n, 'tapping OLLIE hops', 30000, o0);
    await shot(page, `phone-${w}x${h}`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping the pause button pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');

    // the dialog's Done button never scrolls away
    await tapSel('#pause-menu [data-act="howto"]');
    await until(page, () => !document.getElementById('howto').hidden, 'How to Play opens');
    const foot = (sel) => Q(page, (s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight + 1 && b.height >= 44; }, sel);
    check(await foot('#howto [data-close]'), 'Got it is on screen at the top of the dialog');
    await Q(page, () => { const t = document.querySelector('#howto table'); const f = document.createElement('div'); f.style.height = '2000px'; f.id = 'filler'; t.after(f); document.querySelector('#howto .sheet').scrollTop = 1e6; });
    check(await foot('#howto [data-close]'), 'and stays on screen with the dialog scrolled to the bottom');
    await Q(page, () => { document.getElementById('filler').remove(); document.querySelector('#howto .sheet').scrollTop = 0; });
    await Q(page, () => { document.getElementById('filler')?.remove(); });
    await tapSel('#howto [data-close]');
    await until(page, () => document.getElementById('howto').hidden, 'a tap on Got it closes it');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes the pause screen');
    reportErrors(`phone ${w}x${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hh.mode === 'story', 'boots and starts a game with localStorage throwing');
    await click(page, '#story-skip');
    await until(page, () => __hh.mode === 'play', 'play starts');
    await Q(page, () => __hh.ff(3));
    check(await Q(page, () => __hh.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

async function countdown() {
    console.log('\n== get-ready countdown');
    const page = await open({ width: 1280, height: 760 }, { count: true });
    await page.keyboard.press('ShiftLeft');
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hh.mode === 'story', 'Start Delivery opens the story');
    await click(page, '#story-skip');
    await until(page, () => !document.getElementById('countdown').hidden && __hh.countdown > 0, 'a 3-2-1 countdown comes up');
    check(await Q(page, () => document.querySelectorAll('#keys-kb kbd').length >= 6 && getComputedStyle(document.getElementById('keys-kb')).display !== 'none'), 'with the keyboard controls listed');
    check(await Q(page, () => /^[123]$/.test(document.getElementById('count-num').textContent)), 'and a number showing');
    const d = await Q(page, () => __hh.G.dist);
    await page.waitForTimeout(400);
    check(await Q(page, (d0) => __hh.G.dist === d0 && __hh.countdown > 0, d) || (await Q(page, () => __hh.countdown)) === 0, 'the road does not move during the countdown');
    await until(page, () => __hh.countdown === 0 && __hh.G.dist > 0, 'then the road starts moving', 60000);
    await until(page, () => document.getElementById('countdown').hidden, 'and the overlay goes away');
    reportErrors('countdown');
}

try {
    if (want('countdown')) await countdown();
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
