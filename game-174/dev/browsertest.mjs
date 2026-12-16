/**
 * browsertest.mjs — the real game in real Chromium (the picture is software-rendered into a 2D canvas).
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Run by click →
 *   the stop screen with the map and its tabs → Drive → real keys: ↑ is gas, → steers, G cycles the gun →
 *   Escape pauses and the road stops → Resume → ❚❚ → Save & Quit → Continue restores the leg → the bot
 *   drives to the next stop → the bot plays the whole run to the end card → New Run.
 *   No sideways scroll; the canvas fills the window.
 * phones (touch only, real CDP touches) at 390×844, 412×740 and 844×390: taps through the stop screen, the
 *   touch deck appears, holding GAS speeds the car up, the stick steers, the gun button cycles,
 *   controls ≥ 44 px and on screen, no sideways scroll, the canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and plays. The title's attract drive runs.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8174          # from the REPO ROOT
 *   node game-174/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8174), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8174';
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
    await page.goto(`${BASE}/game-174/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__lc && __lc.mode === 'title', null, { timeout: 60000 });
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
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __lc.mode === 'stop' && !document.getElementById('stop').hidden && document.getElementById('title').hidden, 'New Run opens the stop screen');
    check(await Q(page, () => {
        const c = document.getElementById('map'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150) lit++;
        return lit > 30;
    }), 'the map is drawn');
    check(await Q(page, () => document.querySelectorAll('#stop-body .item.road').length >= 2), 'the roads out are listed');
    await click(page, '#stop .tab[data-tab="supply"]');
    check(await Q(page, () => /Fuel/.test(document.getElementById('stop-body').textContent)), 'the Supplies tab shows fuel');
    await click(page, '#stop .tab[data-tab="garage"]');
    check(await Q(page, () => /Engine/.test(document.getElementById('stop-body').textContent)), 'the Garage tab shows upgrades');
    await shot(page, 'desktop-stop');
    check(await Q(page, () => !document.getElementById('stop-go').disabled), 'a road is chosen toward the job');
    await click(page, '#stop-go');
    await until(page, () => __lc.mode === 'drive' && !document.getElementById('hud').hidden, 'Drive starts the leg');

    const v0 = await Q(page, () => __lc.G.drive.car.v);
    await page.keyboard.down('ArrowUp');
    await until(page, (v) => __lc.G.drive.car.v > v + 3, 'holding ↑ is the gas', 30000, v0);
    await page.keyboard.down('ArrowRight');
    await until(page, () => __lc.G.drive.car.steer > 0.2, 'holding → steers right');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('KeyG');
    await until(page, () => __lc.G.drive.gun === 'guard' && __lc.seen.gunmode >= 1, 'G switches the gun to GUARD');
    check(await Q(page, () => document.querySelector('#btn-gun-desk b').textContent === 'GUARD'), 'the gun chip says GUARD');
    await page.keyboard.press('KeyC');
    await until(page, () => __lc.view.camMode === 'cockpit', 'C moves the camera inside the car');
    check(await Q(page, () => JSON.parse(localStorage.getItem('lowlight-courier.v1.settings')).camera === 'cockpit'
        && document.getElementById('set-camera').value === 'cockpit'), 'the camera choice is saved and shown in Settings');
    await page.waitForTimeout(400);
    await shot(page, 'desktop-cockpit');
    await page.keyboard.press('KeyC');
    await until(page, () => __lc.view.camMode === 'chase', 'C again goes back to the chase camera');

    // the radio: R goes up the dial; Ivy is held off the Lighthouse, with an alert; R then goes straight back to her
    check(await Q(page, () => !document.getElementById('tuner-wrap').hidden && document.getElementById('tuner-freq').textContent === '104.1'), 'the dial shows 104.1 on the road');
    await page.keyboard.press('KeyR');
    await until(page, () => __lc.tuner.st.id === 'choir' && document.getElementById('tuner-freq').textContent === '107.7', 'R tunes to the next station');
    await Q(page, () => { __lc.tuner.held.length = 0; __lc.tuner.tune(3); });
    await until(page, () => __lc.tuner.st.id === 'kdrp', 'on to the news');
    await until(page, () => document.getElementById('radio').classList.contains('station') && /KDRP/.test(document.getElementById('radio-who').textContent), 'the news station talks, with subtitles', 20000);
    await Q(page, () => __lc.ui.radio('c1_b'));
    await until(page, () => __lc.tuner.calling && !document.getElementById('ivy-call').hidden, 'Ivy is held off 104.1, and the alert shows');
    check(await Q(page, () => __lc.ui.radioOn?.id !== 'c1_b'), 'her line waits instead of playing');
    await shot(page, 'desktop-radio-call');
    await page.keyboard.press('KeyR');
    await until(page, () => __lc.tuner.st.id === 'lighthouse' && document.getElementById('ivy-call').hidden, 'R while she calls goes straight to 104.1');
    await until(page, () => __lc.ui.radioOn?.id === 'c1_b' || __lc.ui.radioQ.includes('c1_b'), 'and her held line plays');
    // the roadside: one of everything, and lightning, must draw without an error
    await Q(page, () => {
        const o = __lc.view.odd, D = __lc.G.drive, c = { car: D.car, L: __lc.view.L, biome: D.biome };
        for (const k of ['paper', 'crows', 'deer', 'moths', 'jelly', 'tortoise']) o.spawn(k, c);
        o.boltT = 0;
    });
    await until(page, () => __lc.view.odd.flash > 0 || __lc.view.odd.boltLife > 0, 'lightning flashes');
    await page.waitForTimeout(500);
    // the road's own trouble: a hole under a wheel, then a gate to push open with the gas held
    await Q(page, () => {
        const D = __lc.G.drive, c = D.car;
        D.ents = []; c.v = 0; c.d = 0; c.yaw = 0;
        D.holes.push({ s: c.s + 4, d: 0.85, r: 0.8 }); D.holes.sort((a, b) => a.s - b.s);
        D.gates.push({ s: c.s + 9, kind: 'wood', open: 0, touch: false, burst: false }); D.gates.sort((a, b) => a.s - b.s);
    });
    await page.keyboard.down('ArrowUp');
    await until(page, () => __lc.seen.hole >= 1, 'a wheel finds the pothole');
    await until(page, () => __lc.seen.gatepush >= 1 && !__lc.G.drive.gates.some((g) => g.burst), 'the car meets the gate slowly and leans on it');
    await shot(page, 'desktop-gate');
    await until(page, () => __lc.seen.gateopen >= 1, 'holding the gas pushes the gate open', 30000);
    await page.keyboard.up('ArrowUp');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __lc.G.drive.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __lc.G.drive.t === t, t0), 'the road stops while paused');
    await click(page, '#pause-menu [data-act="resume"]');
    await until(page, (t) => document.getElementById('pause').hidden && __lc.G.drive.t > t, 'Resume closes the pause screen and the road runs again', 30000, t0);
    await shot(page, 'desktop-drive');

    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    const saved = await Q(page, () => ({ s: __lc.G.drive.car.s, edge: __lc.G.drive.edge }));
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __lc.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (sv) => __lc.mode === 'drive' && __lc.G.drive.edge === sv.edge && Math.abs(__lc.G.drive.car.s - sv.s) < 15, 'Continue restores the leg where it was', 30000, saved);

    await Q(page, () => { __lc.autoplay(true); for (let i = 0; i < 400 && __lc.mode === 'drive'; i++) __lc.ff(1, { untilStop: true }); __lc.autoplay(false); });
    await until(page, () => __lc.mode === 'stop' && __lc.seen.arrive >= 1, 'the bot drives the leg to the next stop');
    await Q(page, () => { __lc.autoplay(true); for (let i = 0; i < 200 && __lc.mode !== 'over'; i++) __lc.ff(30); });
    await until(page, () => __lc.mode === 'over' && __lc.G.won, 'the bot plays the whole run to the Choir and wins');
    await until(page, () => !document.getElementById('over').hidden, 'the end card comes up', 60000);
    await shot(page, 'desktop-over');
    check(await Q(page, () => document.getElementById('btn-continue').hidden && !localStorage.getItem('lowlight-courier.v1')), 'a finished run leaves no save behind');
    await click(page, '#over-again');
    await until(page, () => __lc.mode === 'stop' && __lc.G.legs === 0, 'New Run starts a fresh run');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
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

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __lc.mode === 'stop', 'a tap on New Run opens the stop');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('stop').hidden), 'the stop screen stays open after the finger lifts');
    check(await Q(page, () => {
        const row = document.querySelector('#stop .tabs').getBoundingClientRect();
        return [...document.querySelectorAll('#stop .tab')].every((t) => { const r = t.getBoundingClientRect(); return r.height >= 44 && r.top >= row.top - 1 && r.bottom <= row.bottom + 1; });
    }), 'the stop tabs are whole, not clipped by their row');
    await tapSel('#stop .tab[data-tab="jobs"]');
    await until(page, () => __lc.ui.tab === 'jobs', 'a tap switches the tab');
    await shot(page, `phone-${w}x${h}-stop`);
    await tapSel('#stop-go');
    await until(page, () => __lc.mode === 'drive', 'a tap on Drive starts the leg');
    await until(page, () => !document.getElementById('touch').hidden, 'the touch deck is shown');

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    await until(page, () => !document.getElementById('tuner-wrap').hidden, 'the radio dial is up on the road');
    const sizes = await Q(page, () => ['#btn-gas', '#btn-brake', '#btn-gun', '#btn-cam', '#btn-pause', '#tuner'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        const el = document.querySelector(s), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
            onTop: !!top && (top === el || el.contains(top)), over: top ? (top.id || top.className || top.tagName) : 'nothing' };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    // nothing lies over a control: the stick's zone once took the dial's taps on shorter phones
    for (const z of sizes) check(z.onTop, `${z.s} is on top where it is tapped${z.onTop ? '' : ` (under #${z.over})`}`);
    check(await Q(page, () => {
        const a = document.getElementById('hud-top').getBoundingClientRect();
        return [...document.querySelectorAll('#hud-right > *')].every((el) => {
            const b = el.getBoundingClientRect();
            return b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom;
        });
    }), 'the clock and the corner buttons clear the gauges');

    // hold GAS with a real touch
    const gas = await centre('#btn-gas');
    const v0 = await Q(page, () => __lc.G.drive.car.v);
    await touch('touchStart', gas.x, gas.y);
    await until(page, (v) => __lc.G.drive.car.v > v + 3, 'holding GAS speeds the car up', 30000, v0);
    await touch('touchEnd', 0, 0);

    // drag the stick right
    const zone = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.5 }; });
    await touch('touchStart', zone.x, zone.y);
    for (let i = 1; i <= 6; i++) await touch('touchMove', zone.x + i * 12, zone.y);
    await until(page, () => __lc.G.drive.car.steer > 0.2, 'dragging the stick steers');
    await touch('touchEnd', 0, 0);

    const modes = await Q(page, () => __lc.seen.gunmode || 0);
    await tapSel('#btn-gun');
    await until(page, (n) => (__lc.seen.gunmode || 0) > n, 'tapping the gun button cycles the gun', 30000, modes);
    await tapSel('#tuner');
    await until(page, () => __lc.tuner.st.id === 'choir', 'tapping the dial changes the station');
    await Q(page, () => __lc.ui.radio('c1_b'));
    await until(page, () => !document.getElementById('ivy-call').hidden, 'Ivy calling shows the alert on a phone too');
    check(await Q(page, () => {
        const el = document.getElementById('ivy-call'), r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!top && el.contains(top);
    }), 'the alert is on top where it is tapped');
    check(await Q(page, () => {
        const r = document.getElementById('ivy-call').getBoundingClientRect();
        return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
    }), 'the alert is at least 44 px and on screen');
    await page.waitForTimeout(450);           // let its slide-in finish before the picture
    await shot(page, `phone-${w}x${h}-radio`);
    await tapSel('#ivy-call');
    await until(page, () => __lc.tuner.st.id === 'lighthouse' && document.getElementById('ivy-call').hidden, 'tapping the alert tunes back to Ivy');
    await tapSel('#btn-cam');
    await until(page, () => __lc.view.camMode === 'cockpit', 'tapping 🎥 moves the camera inside the car');
    await page.waitForTimeout(400);
    await shot(page, `phone-${w}x${h}-cockpit`);
    await tapSel('#btn-cam');
    await until(page, () => __lc.view.camMode === 'chase', 'tapping 🎥 again goes back to the chase camera');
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
    await Q(page, () => __lc.attractNow());
    await until(page, () => document.getElementById('title').classList.contains('attract') && __lc.attract && __lc.attract.legs + (__lc.attract.drive ? 1 : 0) > 0, 'an idle title shows a bot driving behind the menu');
    await shot(page, 'attract');
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __lc.mode === 'stop', 'boots and starts a run with localStorage throwing');
    await click(page, '#stop-go');
    await until(page, () => __lc.mode === 'drive', 'and drives');
    await Q(page, () => __lc.ff(3));
    check(await Q(page, () => __lc.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(412, 740); await phone(375, 553); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
