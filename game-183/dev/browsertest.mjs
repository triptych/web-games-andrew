/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Game by click →
 *   Ivy's talk box appears and real Space presses move it along → a slot, a part and Stitch on (real
 *   clicks) → a second monster by double-tapping parts → E opens the map (real key) → Go → a battle →
 *   real Space ZAPs → Escape pauses and the sim stops → Resume → the expedition ends → the result
 *   screen → back to the lab → Save & Quit → Continue restores the game. No sideways scroll; the canvas
 *   fills the window; the map's foot stays pinned with a long list.
 * phones (touch only, real touches) at 390×844 and 844×390: taps through the talk, the lab panel, the
 *   map and a battle; ZAP! by tap; every control ≥ 44 px, on screen and not covered; the pause menu
 *   stays open after the finger lifts; no sideways scroll; the canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8183          # from the REPO ROOT
 *   node game-183/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8183), ONLY=desktop,phones,nostorage, PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8183';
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
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon') && !/google|gstatic/.test(r.url())) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-183/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__mlm && __mlm.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
// SwiftShader draws a few frames a second: wait on state, never on the clock.
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const vis = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); return !!e && !e.hidden && !e.closest('[hidden]') && e.getClientRects().length > 0; }, sel);
/** A real mouse click at the centre of an element (finishes any pop-in animation first). */
const clickReal = async (page, sel) => {
    const r = await Q(page, (s) => {
        const e = document.querySelector(s);
        if (!e) return null;
        for (let n = e; n; n = n.parentElement) n.getAnimations?.().forEach((a) => a.finish());
        e.scrollIntoView({ block: 'nearest' });
        const b = e.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    }, sel);
    if (!r) return false;
    await page.mouse.click(r.x, r.y);
    return true;
};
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
/** Size, on-screen and not covered by anything else. */
const controlsOk = (page, sels) => Q(page, (list) => list.map((s) => {
    const e = document.querySelector(s);
    if (!e) return { s, ok: false, why: 'missing' };
    const r = e.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const size = r.width >= 44 && r.height >= 44;
    const on = r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
    const free = top === e || e.contains(top);
    return { s, ok: size && on && free, why: `${Math.round(r.width)}×${Math.round(r.height)} on:${on} free:${free}` };
}), sels);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
const uidOf = (page, fam, type) => Q(page, ([f, t]) => Object.values(__mlm.G.parts).find((p) => p.fam === f && p.type === t)?.uid, [fam, type]);

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await vis(page, '#title'), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    let L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await clickReal(page, '#title-menu [data-act="new"]');
    await until(page, () => __mlm.mode === 'play' && document.getElementById('title').hidden, 'New Game starts play in the lab');
    await until(page, () => !document.getElementById('talk').hidden, 'the Doctor greets you in the talk box');
    const n0 = await Q(page, () => __mlm.G.talk.length);
    await page.keyboard.press('Space');
    await until(page, (n) => __mlm.G.talk.length === n - 1, 'a real Space press moves the talk along', 30000, n0);
    for (let i = 0; i < 6; i++) { if (await Q(page, () => __mlm.G.talk.length === 0)) break; await page.keyboard.press('Space'); await page.waitForFunction((n) => __mlm.G.talk.length < n, await Q(page, () => __mlm.G.talk.length), { timeout: 10000 }).catch(() => {}); }
    await until(page, () => document.getElementById('talk').hidden, 'the talk box closes when the intro is done');
    await shot(page, 'desktop-lab-empty');

    // stitch with real clicks: the head slot, the pumpkin head, Stitch on
    await clickReal(page, '#slots [data-slot="head"]');
    await until(page, () => document.querySelector('#slots [data-slot="head"]').classList.contains('on'), 'clicking the head slot filters the bin to heads');
    const head = await uidOf(page, 'pumpkin', 'head');
    await clickReal(page, `#bin [data-uid="${head}"]`);
    await until(page, () => !document.getElementById('card').hidden, 'clicking a part opens its card');
    await clickReal(page, '#card [data-do="equip"]');
    await until(page, (u) => __mlm.G.mons[0].slots.head === u, 'Stitch on puts the head on the slab', 30000, head);
    // the torso by double-clicking the part
    await clickReal(page, '#slots [data-slot="torso"]');
    const torso = await uidOf(page, 'slime', 'torso');
    await clickReal(page, `#bin [data-uid="${torso}"]`);
    await clickReal(page, `#bin [data-uid="${torso}"]`);
    await until(page, (u) => __mlm.G.mons[0].slots.torso === u && __mlm.G.quest >= 1, 'a second click on a selected part stitches it; the first quest completes', 30000, torso);
    for (const [f, t] of [['fuzz', 'arms'], ['bone', 'legs']]) {
        await clickReal(page, `#slots [data-slot="${t}"]`);
        const u = await uidOf(page, f, t);
        await clickReal(page, `#bin [data-uid="${u}"]`);
        await clickReal(page, `#bin [data-uid="${u}"]`);
    }
    await until(page, () => Object.keys(__mlm.G.mons[0].slots).length === 4, 'arms and legs go on too');
    await page.keyboard.press('Digit2');
    await until(page, () => __mlm.ui.sel === 1 && document.querySelector('#slab-tabs .tab.on')?.dataset.slab === '1', 'key 2 picks the second slab');
    await Q(page, () => __mlm.talkAll());
    await shot(page, 'desktop-lab');

    // the map, by key
    await page.keyboard.press('KeyE');
    await until(page, () => !document.getElementById('map').hidden, 'E opens the expedition map');
    check(await Q(page, () => document.querySelectorAll('#areas .area.locked').length === 5), 'five areas are locked at the start');
    // the map's foot stays pinned with a long list (2000 px of filler)
    await page.setViewportSize({ width: 390, height: 664 });
    const pinned = await Q(page, () => {
        const sheet = document.querySelector('#map .sheet');
        const filler = document.createElement('div'); filler.style.height = '2000px'; filler.id = 'filler';
        sheet.querySelector('.areas').after(filler);
        const res = [];
        for (const top of [0, 1e6]) {
            sheet.scrollTop = top;
            const f = sheet.querySelector('.sheet-foot').getBoundingClientRect(), s = sheet.getBoundingClientRect();
            res.push(f.bottom <= s.bottom + 1 && f.top >= s.top);
        }
        filler.remove();
        return res.every(Boolean);
    });
    check(pinned, 'the map\'s foot stays pinned at 390×664 with a long list, top and bottom');
    await page.setViewportSize({ width: 1280, height: 760 });
    await clickReal(page, '#areas [data-area="0"]');
    await until(page, () => __mlm.G.mode === 'battle' && document.body.classList.contains('battle'), 'Go! starts an expedition');
    await until(page, () => !document.getElementById('btn-a').hidden, 'the ZAP! button shows in battle (on desktop too)');
    await page.keyboard.press('Space');
    await until(page, () => (__mlm.seen.zap || 0) >= 1, 'a real Space press ZAPs (the press reaches a sim step)');
    await shot(page, 'desktop-battle');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __mlm.G.battle.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __mlm.G.battle.t === t, t0), 'the battle stops while paused');
    await page.keyboard.press('Space');   // Space presses the focused Resume button
    await until(page, (t) => document.getElementById('pause').hidden && __mlm.G.battle && __mlm.G.battle.t > t, 'Space on Resume closes the pause screen and the battle runs again', 30000, t0);

    // finish the expedition quickly
    await page.waitForFunction(() => __mlm.G.mode !== 'battle', null, { timeout: 120000, polling: 200 }).catch(() => {});
    await until(page, () => __mlm.G.mode === 'result' && !document.getElementById('result').hidden, 'the expedition ends on the result screen', 120000);
    await shot(page, 'desktop-result');
    await clickReal(page, '#result-done');
    await until(page, () => __mlm.G.mode === 'lab' && !document.getElementById('lab').hidden, 'To the lab! returns to the lab');
    const goo = await Q(page, () => __mlm.G.goo);
    await Q(page, () => __mlm.talkAll());
    await clickReal(page, '#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    await clickReal(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __mlm.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await clickReal(page, '#title-menu [data-act="continue"]');
    await until(page, (g) => __mlm.mode === 'play' && __mlm.G.goo === g && __mlm.G.mons[0].slots.head != null, 'Continue restores the saved game', 30000, goo);
    // settings: Escape closes it even with a slider focused
    await Q(page, () => document.querySelector('#btn-pause').click());
    await clickReal(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden && document.getElementById('settings').style.zIndex > document.getElementById('pause').style.zIndex, 'Settings opens above the pause menu');
    await Q(page, () => document.getElementById('set-sfx').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden, 'Escape closes Settings with a slider focused');
    L = await layout(page);
    check(L.noHScroll && L.canvas, 'still no sideways scroll');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => {
            const e = document.querySelector(s);
            if (!e) return null;
            for (let n = e; n; n = n.parentElement) n.getAnimations?.().forEach((a) => a.finish());
            e.scrollIntoView({ block: 'nearest' });
            const b = e.getBoundingClientRect();
            return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
        }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __mlm.mode === 'play', 'a tap on New Game starts play');
    await until(page, () => !document.getElementById('talk').hidden, 'the talk box shows');
    for (let i = 0; i < 8 && await Q(page, () => __mlm.G.talk.length > 0); i++) {
        const n = await Q(page, () => __mlm.G.talk.length);
        await tapSel('#talk .talk-box');
        await page.waitForFunction((k) => __mlm.G.talk.length < k, n, { timeout: 10000 }).catch(() => {});
    }
    check(await Q(page, () => __mlm.G.talk.length === 0), 'taps on the talk box read through the intro');
    let L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');

    // stitch a monster with taps
    for (const [f, t] of [['pumpkin', 'head'], ['slime', 'torso']]) {
        await tapSel(`#slots [data-slot="${t}"]`);
        const u = await uidOf(page, f, t);
        await tapSel(`#bin [data-uid="${u}"]`);
        await tapSel('#card [data-do="equip"]');
    }
    await until(page, () => __mlm.G.mons[0].slots.head != null && __mlm.G.mons[0].slots.torso != null, 'taps on a slot, a part and Stitch on build a monster');
    await Q(page, () => __mlm.talkAll());
    const labSizes = await controlsOk(page, ['#btn-pause', '#btn-go', '#slots [data-slot="head"]', '#slab-tabs [data-slab="2"]', '#filters [data-f="all"]', '#card [data-do="level"]']);
    for (const z of labSizes) check(z.ok, `${z.s} is at least 44 px, on screen and not covered (${z.why})`);
    await shot(page, `phone-${w}x${h}-lab`);

    await tapSel('#btn-go');
    await until(page, () => !document.getElementById('map').hidden, 'tapping Expedition! opens the map');
    await tapSel('#areas [data-area="0"]');
    await until(page, () => __mlm.G.mode === 'battle', 'a tap on Go! starts a battle');
    await until(page, () => !document.getElementById('touch').hidden, 'the battle buttons are shown');
    const sizes = await controlsOk(page, ['#btn-a', '#btn-pause', '#btn-retreat']);
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px, on screen and not covered (${z.why})`);
    const zaps = await Q(page, () => __mlm.seen.zap || 0);
    await tapSel('#btn-a');
    await until(page, (n) => (__mlm.seen.zap || 0) > n, 'tapping ZAP! zaps', 30000, zaps);
    await page.waitForTimeout(400);
    await shot(page, `phone-${w}x${h}`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    await tapSel('#btn-retreat');
    await until(page, () => __mlm.G.mode === 'result' && !document.getElementById('result').hidden, 'Run retreats to the result screen');
    await tapSel('#result-done');
    await until(page, () => __mlm.G.mode === 'lab', 'a tap on To the lab! goes home');
    L = await layout(page);
    check(L.noHScroll && L.canvas, 'still no sideways scroll; the canvas fits');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await clickReal(page, '#title-menu [data-act="new"]');
    await until(page, () => __mlm.mode === 'play', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __mlm.ff(30));
    check(await Q(page, () => __mlm.G.stats.expeditions >= 1), 'the bot plays an expedition');
    check(await Q(page, () => __mlm.save() === false), 'saving fails quietly');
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
