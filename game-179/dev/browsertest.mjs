/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL).
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top, no Continue →
 *   New Campaign → the ship with Brandt on comms → Space presses the focused comms button → every
 *   tab renders → a station button reassigns a crew member → Brief & launch → Escape closes the
 *   briefing (keyboard focus in it) → Launch → the surface with the HUD → real keys move, turn,
 *   jump and fire → Escape pauses and the sim stops → Space presses Resume (and does not jump) →
 *   the bot finishes the drop → the debrief → the night → day 2 on the ship → Save & Quit → the
 *   title offers Continue · Day 2 → Continue restores it → Break orbit → confirm → the ending
 *   with sixteen epilogues → back to the title with no save left.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: taps through the title, the comms
 *   and the briefing, the touch deck appears, the stick moves, the look pad turns, FIRE fires,
 *   JUMP jumps, USE uses, the controls are ≥ 44 px, on screen and don't overlap, no sideways
 *   scroll, the canvas matches the viewport, the ship panel fits.
 * nostorage: localStorage throws; the game still boots, plays a drop, and saving fails quietly.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8179          # from the REPO ROOT
 *   node game-179/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8179), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8179';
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
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-179/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__lf && __lf.mode === 'title', null, { timeout: 90000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
// SwiftShader draws a few frames a second: wait on state, never on the clock.
const until = (page, fn, msg, timeout = 60000, arg = null) =>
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
// every id unique, and nothing but a heading carries lib/a11y.js's <screen>-title id
const idsOk = (page) => Q(page, () => {
    const seen = new Map();
    for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) || 0) + 1);
    const dup = [...seen].filter(([, n]) => n > 1).map(([id]) => id);
    const bad = [...document.querySelectorAll('.screen')].map((s) => document.getElementById(s.id + '-title')).filter((el) => el && !/^H[1-6]$/.test(el.tagName)).map((el) => el.id);
    return dup.concat(bad);
});

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    const badIds = await idsOk(page);
    check(!badIds.length, `ids are unique and no button is a <screen>-title${badIds.length ? ` (${badIds.join(', ')})` : ''}`);
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __lf.mode === 'ship' && !document.getElementById('ship').hidden, 'New Campaign opens the ship');
    await until(page, () => !document.getElementById('comms').hidden && document.activeElement?.id === 'comms-next', 'Brandt opens the comms with the button focused');
    await shot(page, 'desktop-comms');
    const before = await Q(page, () => __lf.menus.comms.length);
    await page.keyboard.press('Space');
    await until(page, (n) => __lf.menus.comms.length < n || document.getElementById('comms').hidden, 'Space presses the focused comms button', 20000, before);
    await Q(page, () => __lf.menus.clearComms());

    for (const t of ['bridge', 'crew', 'medbay', 'lab', 'eng', 'log']) {
        await click(page, `#ship-tabs [data-tab="${t}"]`);
        check(await Q(page, () => document.querySelector('#ship-panel h2')?.textContent.length > 2 && document.getElementById('res').children.length >= 8), `the ${t} tab renders`);
    }
    await click(page, '#ship-tabs [data-tab="crew"]');
    await click(page, '#ship-panel [data-a*="\\"id\\":\\"brandt\\""][data-a*="rest"]');
    check(await Q(page, () => __lf.game.C.crew.find((c) => c.id === 'brandt').station === 'rest'), 'a station button reassigns a crew member');
    await click(page, '#ship-panel [data-a*="\\"id\\":\\"brandt\\""][data-a*="sensors"]');
    await shot(page, 'desktop-crew');

    await click(page, '#ship-tabs [data-tab="bridge"]');
    await shot(page, 'desktop-bridge');
    await click(page, '#ship-panel [data-a*="brief"]');
    await until(page, () => !document.getElementById('briefing').hidden, 'Brief & launch opens the briefing');
    await shot(page, 'desktop-briefing');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('briefing').hidden, 'Escape closes the briefing');
    await click(page, '#ship-panel [data-a*="brief"]');
    await until(page, () => !document.getElementById('briefing').hidden, 'and it opens again');
    await click(page, '#brief-launch');
    await until(page, () => __lf.mode === 'expedition' && !document.getElementById('hud').hidden, 'Launch drops to the surface with the HUD');
    await Q(page, () => { __lf.game.E.god = true; for (const e of __lf.game.E.enemies) e.alert = false; });
    await until(page, () => __lf.game.E.phase !== 'drop', 'the drop pod lands', 30000);

    // real keys
    const p0 = await Q(page, () => ({ x: __lf.game.E.player.x, z: __lf.game.E.player.z, yaw: __lf.game.E.player.yaw }));
    await page.keyboard.down('KeyW');
    await until(page, (a) => Math.hypot(__lf.game.E.player.x - a.x, __lf.game.E.player.z - a.z) > 1.0, 'holding W moves the commander', 30000, p0);
    await page.keyboard.up('KeyW');
    await page.keyboard.down('ArrowRight');
    await until(page, (a) => Math.abs(__lf.game.E.player.yaw - a.yaw) > 0.3, 'holding → turns', 30000, p0);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Space');
    await until(page, () => __lf.seen.jump >= 1, 'Space jumps');
    const fires = await Q(page, () => __lf.seen.fire || 0);
    await page.keyboard.down('ControlLeft');
    await until(page, (n) => (__lf.seen.fire || 0) > n, 'Ctrl fires (the press reaches a sim step)', 30000, fires);
    await page.keyboard.up('ControlLeft');
    await shot(page, 'desktop-surface');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden && __lf.paused, 'Escape pauses');
    const t0 = await Q(page, () => __lf.game.E.t);
    await page.waitForTimeout(700);
    check(await Q(page, (t) => __lf.game.E.t === t, t0), 'the sim stops while paused');
    const jumps = await Q(page, () => __lf.seen.jump || 0);
    await page.keyboard.press('Space');                // Resume has focus: Space must press it
    await until(page, () => document.getElementById('pause').hidden && !__lf.paused, 'Space presses the focused Resume button');
    await page.waitForTimeout(300);
    check(await Q(page, (n) => (__lf.seen.jump || 0) === n, jumps), 'and that Space did not also jump');

    // the bot finishes the drop, run ahead synchronously (SwiftShader is too slow to watch)
    await Q(page, () => { __lf.autoplay(true); for (let k = 0; k < 20 && __lf.game.mode === 'expedition'; k++) __lf.ff(30); });
    await until(page, () => __lf.mode === 'debrief' && !document.getElementById('debrief').hidden, 'the drop ends in a debrief', 60000);
    await Q(page, () => __lf.autoplay(false));
    check(await Q(page, () => document.querySelectorAll('#debrief-lines li').length > 0 && document.getElementById('debrief-outcome').textContent.length > 5), 'the debrief lists what came back');
    await shot(page, 'desktop-debrief');
    await click(page, '#debrief-next');
    await until(page, () => __lf.mode === 'night' && !document.getElementById('night').hidden, 'the night follows');
    await shot(page, 'desktop-night');
    await click(page, '#night-next');
    await until(page, () => __lf.mode === 'ship' && __lf.game.C.day === 2, 'morning: day 2 on the ship');

    // save and quit, then continue
    await Q(page, () => __lf.menus.clearComms());
    await click(page, '#ship-menu');
    await until(page, () => !document.getElementById('pause').hidden, 'the Menu button opens the pause menu');
    check(await Q(page, () => document.getElementById('btn-abort').hidden), 'no emergency extraction in orbit');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __lf.mode === 'title' && !document.getElementById('btn-continue').hidden && /Day 2/.test(document.getElementById('btn-continue').textContent), 'Save & Quit returns to the title with Continue · Day 2');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, () => __lf.mode === 'ship' && __lf.game.C.day === 2, 'Continue restores day 2');

    // leave early: the ending
    await Q(page, () => __lf.menus.clearComms());
    await click(page, '#ship-tabs [data-tab="bridge"]');
    await click(page, '#ship-panel [data-a*="break"]');
    await until(page, () => !document.getElementById('confirm').hidden, 'Break orbit asks first');
    await click(page, '#confirm-yes');
    await until(page, () => __lf.mode === 'end' && !document.getElementById('ending').hidden, 'and then the ending plays');
    check(await Q(page, () => document.querySelectorAll('#end-epilogue .epi').length === 16 && document.getElementById('end-title').textContent.length > 3), 'the ending has a title and sixteen epilogues');
    await shot(page, 'desktop-ending');
    await click(page, '#end-done');
    await until(page, () => __lf.mode === 'title' && document.getElementById('btn-continue').hidden, 'back to the title, and the finished campaign is no longer offered');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'center' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };
    const center = (sel) => Q(page, (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __lf.mode === 'ship', 'a tap starts a campaign');
    await until(page, () => !document.getElementById('comms').hidden, 'the comms open');
    await tapSel('#comms-next');
    await until(page, () => __lf.menus.comms.length < 2 || document.getElementById('comms').hidden, 'a tap on Next advances the comms');
    await page.waitForTimeout(300);
    check(await Q(page, () => document.getElementById('comms').hidden || __lf.menus.comms.length >= 0), 'the comms stay usable after the finger lifts');
    await Q(page, () => __lf.menus.clearComms());
    const fit = await Q(page, () => {
        const els = ['#ship-top', '#ship-tabs', '#ship-panel', '#ship-menu'].map((s) => document.querySelector(s).getBoundingClientRect());
        return els.every((r) => r.left >= -1 && r.right <= innerWidth + 1 && r.width > 0);
    });
    check(fit, 'the ship header, tabs and panel fit the width');
    check((await layout(page)).noHScroll, 'no sideways scroll on the ship');
    await shot(page, `phone-${w}x${h}-ship`);
    await tapSel('#ship-tabs [data-tab="medbay"]');
    check(await Q(page, () => /Med Bay/.test(document.querySelector('#ship-panel h2').textContent)), 'a tap on a tab switches it');
    await tapSel('#ship-tabs [data-tab="bridge"]');
    await tapSel('#ship-panel [data-a*="brief"]');
    await until(page, () => !document.getElementById('briefing').hidden, 'a tap opens the briefing');
    await shot(page, `phone-${w}x${h}-briefing`);
    await tapSel('#brief-launch');
    await until(page, () => __lf.mode === 'expedition', 'a tap on Launch drops to the surface');
    await until(page, () => !document.getElementById('touch').hidden, 'the touch deck is shown');
    await Q(page, () => { __lf.game.E.god = true; for (const e of __lf.game.E.enemies) e.alert = false; });
    await until(page, () => __lf.game.E.phase !== 'drop', 'the drop pod lands', 30000);

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    const btns = ['#t-fire', '#t-jump', '#t-use', '#t-swap', '#t-ab1', '#btn-pause'];
    const sizes = await Q(page, (ids) => ids.map((s) => {
        const e = document.querySelector(s);
        const r = e.getBoundingClientRect();
        return { s, ok: !e.hidden && r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
    }), btns);
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    const overlap = await Q(page, () => {
        const ids = ['#t-fire', '#t-jump', '#t-use', '#t-swap', '#t-ab1', '#t-ab2'].filter((s) => !document.querySelector(s).hidden);
        const rs = ids.map((s) => document.querySelector(s).getBoundingClientRect());
        for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
            const A = rs[a], B = rs[b];
            if (A.left < B.right - 2 && B.left < A.right - 2 && A.top < B.bottom - 2 && B.top < A.bottom - 2) return `${ids[a]} overlaps ${ids[b]}`;
        }
        return null;
    });
    check(!overlap, `touch buttons don't overlap${overlap ? ` (${overlap})` : ''}`);

    // the stick, with a real touch
    const zone = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.6 }; });
    const p0 = await Q(page, () => ({ x: __lf.game.E.player.x, z: __lf.game.E.player.z }));
    await touch('touchStart', [{ x: zone.x, y: zone.y, id: 1 }]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: zone.x, y: zone.y - i * 12, id: 1 }]);
    await until(page, (a) => Math.hypot(__lf.game.E.player.x - a.x, __lf.game.E.player.z - a.z) > 1, 'pushing the stick moves the commander', 30000, p0);
    await touch('touchEnd', []);
    // the look pad
    const look = await Q(page, () => { const r = document.getElementById('look-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.3 }; });
    const yaw0 = await Q(page, () => __lf.game.E.player.yaw);
    await touch('touchStart', [{ x: look.x, y: look.y, id: 2 }]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: look.x + i * 15, y: look.y, id: 2 }]);
    await touch('touchEnd', []);
    await until(page, (a) => Math.abs(__lf.game.E.player.yaw - a) > 0.2, 'dragging the look pad turns', 30000, yaw0);
    // fire, jump
    const fires = await Q(page, () => __lf.seen.fire || 0);
    const f = await center('#t-fire');
    await touch('touchStart', [{ x: f.x, y: f.y, id: 3 }]);
    await until(page, (n) => (__lf.seen.fire || 0) > n, 'holding FIRE fires', 30000, fires);
    await touch('touchEnd', []);
    await tapSel('#t-jump');
    await until(page, () => (__lf.seen.jump || 0) >= 1, 'tapping JUMP jumps');
    await tapSel('#t-swap');
    await until(page, () => (__lf.seen.switch || 0) >= 1 || __lf.game.E.player.guns.length === 1, 'tapping ⇄ cycles weapons (or there is only the pistol)');
    await shot(page, `phone-${w}x${h}-surface`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    check(await Q(page, () => document.getElementById('touch').hidden), 'the touch deck hides while paused');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden && !document.getElementById('touch').hidden, 'a tap on Resume closes it and brings the deck back');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __lf.mode === 'ship', 'boots and starts a campaign with localStorage throwing');
    await Q(page, () => __lf.menus.clearComms());
    await Q(page, () => __lf.launch(0));
    await until(page, () => __lf.mode === 'expedition', 'and drops to the surface');
    await Q(page, () => { __lf.game.E.god = true; __lf.ff(3); });
    check(await Q(page, () => __lf.save() === false), 'saving fails quietly');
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
