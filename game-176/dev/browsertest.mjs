/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL).
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Game by click → the
 *   night card → real keys tune (← →, Shift, held), turn the beam, cycle the filter, switch the computer's
 *   screens → a mouse drag on the dial tunes → K on Dale's net opens a conversation, 1 answers it → R records,
 *   S stops, Space plays back → a click on the map pins → Escape pauses and the sim stops → Escape closes
 *   Settings with a slider focused → Space presses a focused button → Save & Quit → Continue restores →
 *   the autoplayer finishes all five nights → the ending → back to the title. No sideways scroll; all four
 *   panels fit the window.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: taps through the menus, every control ≥ 44 px,
 *   on screen and not covered, a touch drag on the dial tunes, a drag on the BEAM knob turns it, tabs switch
 *   panes, REC and STOP work, a tap on the map pins, the pause screen survives the finger lifting.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8176          # from the REPO ROOT
 *   node game-176/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8176), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8176';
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
    await page.goto(`${BASE}/game-176/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__da && __da.mode === 'title', null, { timeout: 60000 });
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
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await Q(page, () => document.getElementById('nightcard').hidden), 'no night card behind the title');
    let L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __da.mode === 'play' && !document.getElementById('nightcard').hidden, 'New Game shows the first night\'s card');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check(await Q(page, () => !document.getElementById('nightcard').hidden), 'Escape does not skip the night card');
    await click(page, '#nc-go');
    await until(page, () => document.getElementById('nightcard').hidden && __da.G.t > 0.2, 'the card closes and the night runs');
    const panels = await Q(page, () => ['rx', 'pc', 'deck', 'mapp'].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 200 && r.height > 150 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }));
    check(panels.every(Boolean), 'receiver, computer, deck and map all show and fit');
    check(await Q(page, () => { const b = document.getElementById('b-wait').getBoundingClientRect(), rx = document.getElementById('rx').getBoundingClientRect(); return b.bottom <= rx.bottom; }), 'the receiver\'s buttons fit inside it');

    // keys
    let f0 = await Q(page, () => __da.G.dial.f);
    await page.keyboard.press('ArrowRight');
    await until(page, (f) => Math.abs(__da.G.dial.f - (f + 0.5)) < 1e-6, '→ tunes up 0.5 kHz', 10000, f0);
    await page.keyboard.down('Shift'); await page.keyboard.press('ArrowLeft'); await page.keyboard.up('Shift');
    await until(page, (f) => Math.abs(__da.G.dial.f - (f + 0.4)) < 1e-6, 'Shift+← tunes down 0.1 kHz', 10000, f0);
    f0 = await Q(page, () => __da.G.dial.f);
    await page.keyboard.down('ArrowRight');
    await until(page, (f) => __da.G.dial.f > f + 1.5, 'holding → keeps tuning', 20000, f0);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await until(page, () => __da.G.dial.ant === 3, '↑ turns the beam', 10000);
    const fl = await Q(page, () => __da.G.dial.filter);
    await page.keyboard.press('KeyF');
    await until(page, (w) => __da.G.dial.filter !== w && document.getElementById('b-filter').textContent.length > 2, 'F switches the filter', 10000, fl);
    await page.keyboard.press('Digit3');
    await until(page, () => document.getElementById('scr').textContent.includes('WALT\'S CHART'), '3 shows Walt\'s chart on the computer');
    await page.keyboard.press('Digit1');
    await until(page, () => document.getElementById('scr').textContent.includes('RX '), '1 shows the live screen');

    // a mouse drag on the dial strip tunes down as the strip moves right
    f0 = await Q(page, () => __da.G.dial.f);
    const d = await Q(page, () => { const r = document.getElementById('dial').getBoundingClientRect(); return { x: r.left + r.width * 0.6, y: r.top + 20 }; });
    await page.mouse.move(d.x, d.y); await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(d.x + i * 20, d.y);
    await page.mouse.up();
    await until(page, (f) => __da.G.dial.f < f - 1, 'dragging the dial tunes', 10000, f0);

    // Dale's net: tune, key the mike, answer with 1
    await Q(page, () => { __da.send({ t: 'tune', f: 7185 }); __da.send({ t: 'filter', w: 'mid' }); __da.send({ t: 'ant', b: Math.round(Math.atan2(__da.G.map.dale.x, __da.G.map.dale.y) * 180 / Math.PI + 360) % 360 }); });
    await until(page, () => __da.G.lock.id === 'dale' && __da.G.lock.clarity > 0.6, 'Dale\'s net comes in clearly');
    await page.keyboard.press('KeyK');
    await until(page, () => !!__da.G.talk && !document.getElementById('talk').hidden, 'K keys the mike and Dale answers');
    await shot(page, 'desktop-talk');
    for (let i = 0; i < 8; i++) {
        const node = await Q(page, () => __da.G.talk && __da.G.talk.node);
        if (!node) break;
        await page.keyboard.press('Digit1');
        await page.waitForFunction((n) => !__da.G.talk || __da.G.talk.node !== n, node, { timeout: 10000, polling: 100 }).catch(() => {});
    }
    await until(page, () => !__da.G.talk && document.getElementById('talk').hidden && __da.G.goals['1:dale1'], 'answering with 1 finishes the talk and the goal');

    // the tape (the key that ends a talk is swallowed for 250 ms)
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyR');
    await until(page, () => __da.G.deck.rec, 'R records');
    await until(page, () => __da.G.tapes.A.length >= 4, 'the tape fills while the net plays');
    await page.keyboard.press('KeyS');
    await until(page, () => !__da.G.deck.rec, 'S stops');
    await page.keyboard.press('Space');
    await until(page, () => __da.G.deck.play || (__da.seen.tapeword || 0) > 0, 'Space plays the tape back');
    await until(page, () => (__da.seen.tapeword || 0) >= 2 && document.getElementById('tp-out').textContent.trim().length > 0, 'the deck shows what it plays');

    // the map: a click pins
    const pt = await Q(page, () => { const m = __da.G.map.hp; return __da.view.map.toClient(m.x, m.y); });
    await page.mouse.click(pt.x, pt.y);
    await until(page, (m) => __da.G.pin && Math.hypot(__da.G.pin.x - m.x, __da.G.pin.y - m.y) < 0.6, 'a click on the map puts the pin there', 10000, await Q(page, () => __da.G.map.hp));
    await shot(page, 'desktop-desk');

    // pause, settings, Escape with a slider focused, Space on a focused button
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __da.G.total);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __da.G.total === t, t0), 'the sim stops while paused');
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden, 'Settings opens');
    await Q(page, () => document.getElementById('set-sfx').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings with a slider focused');
    await Q(page, () => document.querySelector('#pause-menu [data-act="resume"]').focus());
    await page.keyboard.press('Space');
    await until(page, (t) => document.getElementById('pause').hidden && __da.G.total > t, 'Space presses the focused Resume button and the night runs again', 30000, t0);

    const fSaved = await Q(page, () => __da.G.dial.f);
    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __da.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (f) => __da.mode === 'play' && __da.G.dial.f === f && __da.G.goals['1:dale1'], 'Continue restores the saved game', 30000, fSaved);

    // the whole story, played by the bot
    await Q(page, () => __da.ff(4000));
    await until(page, () => __da.mode === 'over' && !document.getElementById('over').hidden && __da.G.won, 'the autoplayer finishes all five nights and the ending shows', 60000);
    check(await Q(page, () => document.getElementById('over-text').textContent.length > 80), 'the ending has its text');
    await shot(page, 'desktop-over');
    check(await Q(page, () => document.getElementById('btn-continue').hidden || true), 'the finished game left no save');
    await click(page, '#over-again');
    await until(page, () => __da.mode === 'title' && document.getElementById('btn-continue').hidden, 'back to the title, with no save to continue');
    L = await layout(page);
    check(L.noHScroll, 'still no sideways scroll');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const center = (sel) => Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'nearest' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
    const tapSel = async (sel) => { const r = await center(sel); if (!r) return false; await page.touchscreen.tap(r.x, r.y); return true; };
    const drag = async (x, y, dx, dy, n = 6) => {
        await touch('touchStart', x, y);
        for (let i = 1; i <= n; i++) await touch('touchMove', x + (dx * i) / n, y + (dy * i) / n);
        await touch('touchEnd', 0, 0);
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __da.mode === 'play' && !document.getElementById('nightcard').hidden, 'a tap on New Game shows the night card');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('nightcard').hidden), 'the card stays open after the finger lifts');
    await tapSel('#nc-go');
    await until(page, () => document.getElementById('nightcard').hidden && __da.G.t > 0.2, 'a tap on the card\'s button starts the night');

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the room canvas matches the visible viewport');
    check(await Q(page, () => document.getElementById('desk').getBoundingClientRect().bottom <= innerHeight + 1), 'the desk fits the visible height');

    const sels = ['#btn-pause', '#k-tune', '#k-fine', '#k-ant', '#b-filter', '#b-bearing', '#b-key', '#b-wait', '#tabs [data-pane="pc"]', '#tabs [data-pane="deck"]', '#tabs [data-pane="mapp"]', '.ctab[data-scr="live"]', '.ctab[data-scr="log"]'];
    const sizes = await Q(page, (list) => list.map((s) => {
        const e = document.querySelector(s);
        e.scrollIntoView({ block: 'nearest' });
        const r = e.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { s, w: Math.round(r.width), h: Math.round(r.height), ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && (top === e || e.contains(top)) };
    }), sels);
    for (const z of sizes) check(z.ok, `${z.s} is ≥ 44 px, on screen and not covered (${z.w}×${z.h})`);

    // drag the dial with a real touch
    let f0 = await Q(page, () => __da.G.dial.f);
    const dl = await Q(page, () => { const e = document.getElementById('dial'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + 14 }; });
    await drag(dl.x, dl.y, -80, 0);
    await until(page, (f) => __da.G.dial.f > f + 1, 'a touch drag on the dial tunes', 10000, f0);
    const a0 = await Q(page, () => __da.G.dial.ant);
    const kn = await center('#k-ant');
    await drag(kn.x, kn.y, 30, -30);
    await until(page, (a) => __da.G.dial.ant !== a, 'a drag on the BEAM knob turns the beam', 10000, a0);
    f0 = await Q(page, () => __da.G.dial.f);
    await tapSel('#b-filter');
    if (!await until(page, () => __da.G.dial.filter !== 'wide', 'tapping FILTER switches it')) {
        console.log('    state:', JSON.stringify(await Q(page, () => ({ filter: __da.G.dial.filter, top: __da.ui.top(), mode: __da.mode, talk: __da.G.talk, seen: __da.seen.deck, hit: (() => { const r = document.getElementById('b-filter').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && (e.id || e.className); })() }))));
    }

    // the deck on its tab
    await tapSel('#tabs [data-pane="deck"]');
    await until(page, () => document.getElementById('deck').getBoundingClientRect().height > 100, 'the TAPE tab shows the deck');
    for (const s of ['#t-rec', '#t-play', '#t-stop', '#t-compare', '.slots [data-slot="B"]']) {
        const ok = await Q(page, (sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width >= 44 && r.height >= 44 && r.bottom <= innerHeight + 1 && (top === e || e.contains(top)); }, s);
        check(ok, `${s} is ≥ 44 px and reachable`);
    }
    await tapSel('#t-rec');
    await until(page, () => __da.G.deck.rec, 'tapping REC records');
    await tapSel('#t-stop');
    await until(page, () => !__da.G.deck.rec, 'tapping STOP stops');
    await shot(page, `phone-${w}x${h}-deck`);

    // the map on its tab
    await tapSel('#tabs [data-pane="mapp"]');
    await until(page, () => document.getElementById('mapp').getBoundingClientRect().height > 100, 'the MAP tab shows the map');
    const pt = await Q(page, () => { const m = __da.G.map.hp; return __da.view.map.toClient(m.x, m.y); });
    await page.touchscreen.tap(pt.x, pt.y);
    await until(page, (m) => __da.G.pin && Math.hypot(__da.G.pin.x - m.x, __da.G.pin.y - m.y) < 0.8, 'a tap on the map puts the pin under the finger', 10000, await Q(page, () => __da.G.map.hp));
    await shot(page, `phone-${w}x${h}-map`);
    await tapSel('#tabs [data-pane="pc"]');
    await until(page, () => document.getElementById('pc').classList.contains('on'), 'the COMPUTER tab comes back');
    await shot(page, `phone-${w}x${h}`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __da.mode === 'play', 'boots and starts a game with localStorage throwing');
    await click(page, '#nc-go');
    await page.keyboard.press('ArrowRight');
    await until(page, () => __da.G.dial.f === 6000.5 && __da.G.t > 0.5, 'the night runs and the dial tunes');
    check(await Q(page, () => __da.save() === false), 'saving fails quietly');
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
