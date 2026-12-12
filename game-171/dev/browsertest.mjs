/**
 * browsertest.mjs — ONE MORE SPIN in real Chromium.
 *
 * desktop (1280×760): boot to the title with no errors and the ← Games link on top → Drop a Coin → Space spins, the
 *   reels turn and the HUD waits for them → the stake keys change the stake → a click on the lever spins → a win shows
 *   Collect / Heads / Tails, and a coin flip plays → a hold is offered, the 1 key and a click toggle it → a haunting is
 *   armed and shown → a memory opens as a page, the voice plays, the page folds away and play goes on → Escape pauses,
 *   Settings sits on top and closes from a slider → Save & Quit → Continue restores → the logbook replays a memory →
 *   the walk-away ending → the bound ending → the ElevenLabs audio decodes and the music plays. No sideways scroll.
 * phones (touch only, real taps) at 390×844 and 844×390: a tap on Drop a Coin, a tap on SPIN spins, the dock, HUD and
 *   hold buttons are ≥ 44 px, on screen and on top, the gamble buttons fit on one row and the machine and dock keep
 *   their size through a gamble, a memory page scrolls to its button, the
 *   pause screen stays open after the finger lifts.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8171          # from the REPO ROOT
 *   node game-171/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8171), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8171';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, fast = 4 } = {}) {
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
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon') && !r.url().includes('fonts.gstatic')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-171/index.html?debug=1&fast=${fast}`);
    await page.waitForFunction(() => window.__oms && __oms.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const vis = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);
/** Wait until the machine has played everything back. A real spin can fill the letters and open a memory page: fold it
 *  away, as a player would. */
const idle = async (page) => {
    for (let i = 0; i < 4; i++) {
        await page.waitForFunction(() => !__oms.busy() || (__oms.blocking === 'memory' && !document.getElementById('memory').hidden), null, { timeout: 30000, polling: 100 }).catch(async (e) => {
            console.log('    stuck:', await page.evaluate(() => JSON.stringify({ phase: __oms.G.phase, blocking: __oms.blocking, reels: __oms.view.reelsBusy(), screens: __oms.ui.stack, q: __oms.queue })));
            throw e;
        });
        if (!(await Q(page, () => __oms.blocking === 'memory'))) return;
        await click(page, '#memory-next');
    }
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
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
/** Is the element at least 44 px, inside the window and not covered? */
const target = (page, sel) => Q(page, (s) => {
    const e = document.querySelector(s), r = e.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { s, ok: r.width >= 43.5 && r.height >= 43.5 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, onTop: top === e || e.contains(top) };
}, sel);

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await vis(page, 'title'), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    let L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await page.focus('#btn-new');
    await page.keyboard.press('Space');
    await until(page, () => __oms.mode === 'play' && document.getElementById('title').hidden && document.getElementById('hud-coins-n').textContent === '40', 'Space on the focused Drop a Coin starts a game with 40 coins');
    check(await Q(page, () => (__oms.seen.spin || 0) === 0), 'and the same Space does not also spin');
    await page.keyboard.press('Space');
    await until(page, () => (__oms.seen.spin || 0) === 1, 'Space spins');
    check(await Q(page, () => __oms.busy() && __oms.view.reelsBusy()), 'the reels turn and the machine is busy');
    await page.keyboard.press('Space');
    await idle(page);
    check(await Q(page, () => (__oms.seen.spin || 0) === 1), 'a Space while the reels turn hurries them, never spins again');
    check(await Q(page, () => __oms.D.coins === __oms.G.coins && document.getElementById('hud-coins-n').textContent === String(__oms.G.coins)), 'once the reels stop the HUD matches the sim');
    await shot(page, 'desktop-play');

    // a win must be collected before the stake changes: play until idle
    await Q(page, () => { if (__oms.G.phase === 'pending') __oms.act({ t: 'collect' }); });
    await idle(page);
    await page.keyboard.press('ArrowLeft');
    await until(page, () => __oms.G.bet === 0 && document.getElementById('stake-cost').textContent === '1', '← lowers the stake to 1 coin');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await until(page, () => __oms.G.bet === 2 && document.getElementById('stake-lines').textContent === '5 lines', '→ twice raises it to 5 coins, 5 lines');

    // the lever
    const lever = await Q(page, () => { const v = __oms.view; return { x: v.X(100), y: v.Y(30) }; });
    const s0 = await Q(page, () => __oms.seen.spin || 0);
    await page.mouse.click(lever.x, lever.y);
    await until(page, (n) => (__oms.seen.spin || 0) > n, 'a click on the lever spins', 30000, s0);
    await idle(page);

    // a win: Collect, Heads and Tails show; a flip plays
    await Q(page, () => { __oms.ff(400, {}, (G) => G.phase === 'pending'); });
    await idle(page);
    await until(page, () => __oms.G.phase === 'pending' && !document.getElementById('gamble').hidden && document.getElementById('btn-spin').hidden, 'a win shows Collect, Heads and Tails in place of SPIN');
    check(await Q(page, () => document.getElementById('pending-n').textContent === String(__oms.G.pending)), 'Collect names the win');
    await shot(page, 'desktop-win');
    const g0 = await Q(page, () => __oms.seen.gamble || 0);
    await page.keyboard.press('KeyH');
    await until(page, (n) => (__oms.seen.gamble || 0) > n, 'H calls heads', 30000, g0);
    await page.waitForTimeout(300);
    await shot(page, 'desktop-flip');
    await idle(page);
    if (await Q(page, () => __oms.G.phase === 'pending')) {
        await page.keyboard.press('Space');
        await until(page, () => __oms.G.phase !== 'pending', 'Space collects a win');
    }
    await idle(page);

    // a hold
    await Q(page, () => { __oms.ff(600, {}, (G) => G.holdOffered && G.phase === 'idle' && !G.haunt); });
    await idle(page);
    await until(page, () => __oms.G.holdOffered && !document.getElementById('holds').hidden, 'after a loss the HOLD buttons appear');
    await page.keyboard.press('Digit1');
    await until(page, () => __oms.G.holds[0] && document.querySelector('.hold[data-reel="0"]').textContent === 'HELD', 'the 1 key holds the first reel');
    const hb = await Q(page, () => { const r = document.querySelector('.hold[data-reel="2"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
    check(hb.w >= 44 && hb.h >= 44, 'the hold buttons are at least 44 px');
    await page.mouse.click(hb.x, hb.y);
    await until(page, () => __oms.G.holds[2], 'a click holds the third');
    await shot(page, 'desktop-holds');
    const stops = await Q(page, () => __oms.G.stops.slice());
    await page.keyboard.press('Space');
    await idle(page);
    check(await Q(page, (st) => __oms.G.stops[0] === st[0] && __oms.G.stops[2] === st[2], stops), 'the held reels stay where they were');

    // a haunting
    await Q(page, () => { if (__oms.G.phase === 'pending') __oms.act({ t: 'collect' }); });
    await idle(page);
    await Q(page, () => { __oms.ff(800, {}, (G) => !!G.haunt && G.phase === 'idle'); });
    await idle(page);
    await until(page, () => !!__oms.G.haunt && __oms.D.haunt === __oms.G.haunt.kind, 'a haunting is armed and the display knows it');
    await page.waitForTimeout(400);
    await shot(page, `desktop-haunt-${await Q(page, () => __oms.G.haunt.kind)}`);
    await page.keyboard.press('Space');
    await until(page, () => (__oms.seen.haunted || 0) >= 1, 'the next spin is haunted');
    await idle(page);

    // a memory
    await Q(page, () => { if (__oms.G.phase === 'pending') __oms.act({ t: 'collect' }); });
    await idle(page);
    await Q(page, () => { __oms.ff(2000, {}, (G) => G.phase === 'memory'); });
    await until(page, () => __oms.G.phase === 'memory' && !document.getElementById('memory').hidden, 'enough letters open a memory as a page');
    check(await Q(page, () => document.getElementById('memory-title').textContent.length > 3 && document.querySelectorAll('#memory-text p').length >= 2), 'the page has a title and the story');
    await until(page, () => document.getElementById('memory-art').complete && document.getElementById('memory-art').naturalWidth > 0, 'and its picture loads');
    await shot(page, 'desktop-memory');
    const sp = await Q(page, () => __oms.seen.spin || 0);
    await Q(page, () => document.activeElement?.blur());
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    check(await Q(page, (n) => __oms.G.phase === 'memory' && (__oms.seen.spin || 0) === n && !document.getElementById('memory').hidden, sp), 'Space does not spin under the page');
    await click(page, '#memory-next');
    await idle(page);   // leftover letters can open the next memory straight away: idle() folds that one too
    check(await Q(page, () => __oms.G.phase === 'idle' && document.getElementById('memory').hidden), 'the page folds away and play goes on');
    await idle(page);

    // pause and settings
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden, 'Settings opens over the pause screen');
    check(await Q(page, () => +getComputedStyle(document.getElementById('settings')).zIndex >= +getComputedStyle(document.getElementById('pause')).zIndex), 'and sits on top of it');
    await page.focus('#set-music');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings even with a slider focused');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('pause').hidden, 'Escape again resumes');

    // save and continue
    const coins = await Q(page, () => __oms.G.coins);
    const mem = await Q(page, () => __oms.G.memory);
    await click(page, '#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __oms.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, ([c, m]) => __oms.mode === 'play' && __oms.G.coins === c && __oms.G.memory === m, 'Continue restores the coins and the memories', 30000, [coins, mem]);

    // the logbook
    await click(page, '#btn-pause');
    await click(page, '#pause-menu [data-act="logbook"]');
    await until(page, () => !document.getElementById('logbook').hidden && document.querySelectorAll('.log-item:not(.locked)').length >= 1 && document.querySelectorAll('.log-item.locked').length >= 1, 'the logbook lists the found letters and the sealed ones');
    await shot(page, 'desktop-logbook');
    await click(page, '.log-item:not(.locked)');
    await until(page, () => !document.getElementById('memory').hidden && document.getElementById('memory-next').textContent === 'Close', 'a found letter opens again to reread');
    await click(page, '#memory-next');
    await until(page, () => document.getElementById('memory').hidden && !document.getElementById('logbook').hidden && __oms.G.phase === 'idle', 'Close goes back to the logbook and changes nothing');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await until(page, () => !__oms.ui.anyScreen(), 'Escape twice is back at the machine');

    // the walk-away ending
    await Q(page, () => { __oms.ff(6000, {}, (G) => G.phase === 'final'); });
    await until(page, () => __oms.G.phase === 'final' && !document.getElementById('final').hidden, 'the eighth memory leads to the last choice');
    await shot(page, 'desktop-final');
    await click(page, '#final-walk');
    await until(page, () => __oms.G.ending === 'free' && !document.getElementById('ending').hidden, 'Walk away ends the game, and says so');
    await until(page, () => document.getElementById('ending-art').complete && document.getElementById('ending-art').naturalWidth > 0, 'the ending picture loads');
    check(await Q(page, () => __oms.profile().endings.includes('free') && !__oms.hasSave()), 'the ending is kept and the save is cleared');
    await page.waitForTimeout(400);
    await shot(page, 'desktop-ending-free');
    await click(page, '#ending-done');
    await until(page, () => __oms.mode === 'title' && document.getElementById('btn-continue').hidden, 'back at the title, with nothing to continue');

    // the bound ending
    await Q(page, () => { __oms.start(9); __oms.ff(9000, { ending: 'spin' }, (G) => G.bound >= 2 && G.phase === 'final'); });
    await until(page, () => __oms.G.phase === 'final' && __oms.G.bound === 2 && /again/.test(document.getElementById('final-title').textContent), 'choosing one more spin twice brings the choice back, colder');
    await click(page, '#final-spin');
    await until(page, () => __oms.G.ending === 'bound' && !document.getElementById('ending').hidden, 'a third one more spin binds the player to the machine');
    await page.waitForTimeout(400);
    await shot(page, 'desktop-ending-bound');

    // audio: the ElevenLabs files decode and a theme plays
    await until(page, () => Object.keys(__oms.audio.buffers).length >= 43, 'the ElevenLabs effects and voices decode (43)', 30000);
    await until(page, () => __oms.audio.playing(), 'a music theme is playing');
    L = await layout(page);
    check(L.noHScroll && L.canvas, 'still no sideways scroll; the canvas fills the window');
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
    await shot(page, `phone-${w}x${h}-title`);
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __oms.mode === 'play', 'a tap on Drop a Coin starts');
    let L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    await tapSel('#btn-spin');
    await until(page, () => (__oms.seen.spin || 0) >= 1, 'a tap on SPIN spins');
    await idle(page);
    await Q(page, () => { if (__oms.G.phase === 'pending') __oms.act({ t: 'collect' }); });
    await idle(page);
    await tapSel('#bet-down');
    await until(page, () => __oms.G.bet === 0, 'a tap on − lowers the stake');

    for (const s of ['#btn-pause', '#btn-spin', '#bet-up']) { const z = await target(page, s); check(z.ok, `${s} is at least 44 px and on screen`); check(z.onTop, `${s} is not covered`); }
    // the reels must not hide under the HUD or the dock
    const fit = await Q(page, () => {
        const v = __oms.view;
        const top = v.Y(4), bottom = v.Y(112);
        const hud = document.getElementById('hud').getBoundingClientRect(), dock = document.getElementById('dock').getBoundingClientRect();
        return { top, bottom, hud: hud.bottom, dock: dock.top, wide: innerWidth > innerHeight * 1.25 };
    });
    check(fit.bottom <= fit.dock + 2, 'the machine sits above the dock');
    if (!fit.wide) check(fit.top >= fit.hud - 2, 'and below the HUD');

    await Q(page, () => { __oms.ff(600, {}, (G) => G.holdOffered && G.phase === 'idle' && !G.haunt); });
    await idle(page);
    await until(page, () => !document.getElementById('holds').hidden, 'the HOLD buttons appear');
    for (const r of [0, 1, 2]) { const z = await target(page, `.hold[data-reel="${r}"]`); check(z.ok && z.onTop, `HOLD ${r + 1} is at least 44 px, on screen and on top`); }
    await tapSel('.hold[data-reel="1"]');
    await until(page, () => __oms.G.holds[1], 'a tap holds a reel');
    await shot(page, `phone-${w}x${h}`);
    await Q(page, () => { __oms.act({ t: 'hold', reel: 1 }); });

    const sizeIdle = await Q(page, () => ({ s: __oms.view.s, dock: document.getElementById('dock').offsetHeight }));
    await Q(page, () => { __oms.ff(600, {}, (G) => G.phase === 'pending'); });
    await idle(page);
    await until(page, () => !document.getElementById('gamble').hidden, 'a win shows the gamble buttons');
    // 1.0.0: the gamble's buttons wrapped onto a second row, the dock grew from 76 to 122 px and the machine shrank
    const sizeGamble = await Q(page, () => {
        const rs = ['btn-collect', 'btn-heads', 'btn-tails'].map((i) => document.getElementById(i).getBoundingClientRect());
        return { s: __oms.view.s, dock: document.getElementById('dock').offsetHeight, oneRow: rs.every((r) => r.top < rs[0].bottom && r.bottom > rs[0].top) };
    });
    check(sizeGamble.s === sizeIdle.s && sizeGamble.dock === sizeIdle.dock, `the machine and the dock keep their size through a gamble (dock ${sizeIdle.dock} → ${sizeGamble.dock} px)`);
    check(sizeGamble.oneRow, 'Collect, Heads and Tails sit on one row');
    for (const s of ['#btn-collect', '#btn-heads', '#btn-tails']) { const z = await target(page, s); check(z.ok && z.onTop, `${s} is at least 44 px, on screen and on top`); }
    await tapSel('#btn-collect');
    await until(page, () => __oms.G.phase !== 'pending' && (__oms.seen.collect || 0) >= 1, 'a tap collects');   // the letters it won may open a memory
    await idle(page);

    await Q(page, () => { __oms.ff(2000, {}, (G) => G.phase === 'memory'); });
    await until(page, () => !document.getElementById('memory').hidden, 'a memory page opens');
    await page.waitForTimeout(300);
    await Q(page, () => { for (const el of document.querySelectorAll('#memory, #memory *')) { el.scrollTop = 1e6; el.getAnimations?.().forEach((a) => a.finish()); } });
    for (const sel of ['#memory-next', '#memory-replay']) { const z = await target(page, sel); check(z.ok && z.onTop, `${sel} stays pinned on screen and on top, scrolled to the end or not`); }
    await shot(page, `phone-${w}x${h}-memory`);
    await tapSel('#memory-next');
    await until(page, () => (__oms.seen.read || 0) >= 1, 'its button can be tapped');
    await idle(page);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await vis(page, 'pause'), 'the pause screen stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    L = await layout(page);
    check(L.noHScroll, 'still no sideways scroll');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __oms.mode === 'play', 'a game starts with localStorage throwing');
    await page.keyboard.press('Space');
    await until(page, () => (__oms.seen.spin || 0) >= 1, 'and spins');
    await Q(page, () => __oms.ff(30));
    check(await Q(page, () => __oms.save() === false), 'saving fails quietly');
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
