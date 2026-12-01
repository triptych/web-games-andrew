/**
 * browsertest.mjs: the real game in real Chromium.
 *
 * desktop (1280x760): boot to the title with no errors; the generated art decodes and the sound loads and plays;
 *   New Game by click -> the brief -> Begin -> real key presses ask and decide -> Escape pauses -> Space presses
 *   Resume -> Escape closes Settings from a focused slider -> the Desk (L) and the chain -> shift two, three
 *   (a coin is learned and asked for) -> Save & Quit -> Continue -> the climb, the Rally and the ending -> title.
 * phones (touch only, real CDP touches) at 390x844 and 844x390: taps through the menus and a decision, every
 *   control at least 44 px and on screen, nothing under the HUD buttons, the pinned foot of every sheet
 *   reachable after scrolling to the end, the art and the panel never overlap, the canvas matches the viewport.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8155          # from the REPO ROOT
 *   node game-155/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8155), ONLY=desktop,phones,nostorage, PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8155';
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
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-155/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__th && __th.mode === 'title' && __th.ready, null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 20000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => page.click(sel, { timeout: 8000 }).then(() => true, (e) => { console.log('    click failed', sel, e.message.split('\n')[0]); return false; });
const visible = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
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
const phase = (page) => Q(page, () => __th.G.phase);
/** Dismiss the story card for the phase we are in (a real click on its button). */
const storyClick = async (page) => { await page.waitForSelector('#story-sheet [data-story]', { state: 'visible', timeout: 8000 }); return click(page, '#story-sheet [data-story]'); };

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280x760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await visible(page, '#title') && await Q(page, () => document.getElementById('btn-continue').hidden), 'title screen is up, no Continue without a save');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    check(await Q(page, () => Object.keys(__th.view.port).length === 42 && !!__th.view.img.room && !!__th.view.img.hall && !!__th.view.img.stairs && !!__th.view.img.hypnos), 'the 42 portraits and the four backdrops decoded');
    check(await Q(page, () => Object.values(__th.view.port).every((im) => im.naturalWidth >= 256)), 'every portrait is at least 256 px');
    await shot(page, 'desktop-title');

    // a first gesture starts the sound: effects decode, the desk music plays
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __th.audio.ctx && __th.audio.ctx.state === 'running', 'the first click wakes the audio context');
    await until(page, () => Object.keys(__th.audio.buffers).length === 14, 'all 14 sound effects decode');
    await until(page, () => __th.audio.tracks.desk && !__th.audio.tracks.desk.paused && __th.audio.tracks.desk.currentTime > 0, 'the desk music is playing');

    // the brief, then the shift
    await until(page, () => __th.mode === 'play' && __th.G.phase === 'brief' && !document.getElementById('story').hidden, 'New Game opens the first shift\'s brief');
    check(await Q(page, () => document.getElementById('story-sheet').textContent.includes('No weapons') && document.getElementById('story-sheet').textContent.includes('farmer')), 'the brief lists the edicts and the quest');
    await shot(page, 'desktop-brief');
    await storyClick(page);
    await until(page, () => __th.G.phase === 'queue' && !document.getElementById('panel').hidden && document.getElementById('story').hidden, 'Begin the shift shows the desk panel');
    check(await Q(page, () => document.querySelector('.writ dd').textContent.length > 2 && document.querySelectorAll('.writ dd').length === 5), 'the Writ is filled in');
    check(await Q(page, () => { const p = document.getElementById('panel').getBoundingClientRect(), v = __th.view.lay.art; return p.left >= v.x + v.w - 1; }), 'on a wide window the panel stays beside the art');
    await until(page, () => __th.view.shown && __th.view.shown.t > 0.3, 'the soul appears in the portal');
    await shot(page, 'desktop-queue');

    // real keys: ask, then pause
    const w0 = await Q(page, () => __th.G.candle);
    await page.keyboard.press('Digit3');
    await until(page, () => __th.G.cur.known.mark === true, 'the 3 key asks for the Mark');
    check(await Q(page, (w) => __th.G.candle === w - 1 && document.querySelector('.bubble .mk') !== null, w0), 'it costs one wick and the answer appears');
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const frozen = await Q(page, () => JSON.stringify(__th.G.cur));
    await page.keyboard.press('KeyA');
    await page.waitForTimeout(300);
    check(await Q(page, (f) => JSON.stringify(__th.G.cur) === f && __th.G.admitted.length === 0, frozen), 'keys do nothing to the game while it is paused');
    // Space must press the focused Resume button
    check(await Q(page, () => document.activeElement?.dataset?.act === 'resume'), 'Resume has focus');
    await page.keyboard.press('Space');
    await until(page, () => document.getElementById('pause').hidden, 'Space presses Resume');
    // Escape closes Settings even with a slider focused
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'pause again');
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden && document.activeElement?.tagName === 'INPUT', 'Settings opens with a slider focused');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings from the slider');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('pause').hidden, 'Escape closes the pause screen');

    // the Desk
    await page.keyboard.press('KeyL');
    await until(page, () => !document.getElementById('ledger').hidden, 'L opens the Desk');
    check(await Q(page, () => document.getElementById('ledger-sheet').textContent.includes('No weapons')), 'the Desk lists today\'s edicts');
    await shot(page, 'desktop-desk');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('ledger').hidden, 'Escape closes the Desk');

    // decide all three souls of shift 1 with real clicks and keys, following what the Writ says
    for (let n = 0; n < 3; n++) {
        await Q(page, () => document.querySelector('[data-t="admit"]').scrollIntoView());
        const before = await Q(page, () => __th.G.dayLog.length);
        // a careful clerk: ask the Satchel (weapons) with the real button, then decide with the real button
        if (await Q(page, () => !__th.G.cur.known.satchel)) await click(page, '[data-t="ask"][data-q="satchel"]');
        const refuse = await Q(page, () => {
            const dd = [...document.querySelectorAll('.writ dd')].map((d) => d.textContent);
            return /Longsword|Dagger/.test(dd[4]) || /Dagger/.test(document.querySelector('.talk').textContent);
        });
        await click(page, refuse ? '[data-t="refuse"]' : '[data-t="admit"]');
        await until(page, (b) => __th.G.dayLog.length === b + 1 || __th.G.phase === 'debrief', `soul ${n + 1} decided by a real click`, 15000, before);
    }
    await until(page, () => __th.G.phase === 'debrief' && !document.getElementById('story').hidden, 'the shift ends with the debrief');
    check(await Q(page, () => __th.G.mistakes === 0 && __th.G.unrest === 0), 'shift one was played without a mistake');
    check(await Q(page, () => document.getElementById('story-sheet').textContent.includes('Tobbin Reedle') && document.getElementById('story-sheet').textContent.includes('done')), 'the debrief names the souls and the quest');
    await shot(page, 'desktop-debrief');
    await storyClick(page);
    await until(page, () => __th.G.phase === 'brief' && __th.G.day === 1, 'Next shift opens the second brief');

    // coins: shift three
    await Q(page, () => { __th.bot({ coin: false, chain: false }); __th.until((g) => g.phase === 'brief' && g.day === 2); });
    await until(page, () => !document.getElementById('story').hidden && __th.G.day === 2, 'the third brief is up');
    await storyClick(page);
    await until(page, () => __th.G.phase === 'queue' && __th.G.coinUnlocked, 'the third shift unlocks coins');
    check(await visible(page, '[data-t="ask"][data-q="coin"]') && await Q(page, () => document.querySelector('.toast.good')?.textContent.includes('coin')), 'the coin button and the toast appear');
    const ob = await Q(page, () => __th.G.obols);
    const coinSoul = await Q(page, () => __th.G.cur.id);
    await click(page, '[data-t="ask"][data-q="coin"]');
    await until(page, () => __th.G.cur.coinAsked, 'asking for a coin is a real button');
    const paid = await Q(page, () => __th.G.cur.coinPaid);
    check(await Q(page, (o) => __th.G.obols === o + (__th.G.cur.coinPaid ? 1 : 0), ob), `the coin is paid or not as the soul can (${coinSoul}: ${paid})`);

    // the chain
    await Q(page, () => { __th.G.obols = 50; __th.ui.hud(__th.G); });
    await click(page, '#btn-desk');
    await until(page, () => !document.getElementById('ledger').hidden, 'the Desk button opens the Desk');
    await click(page, '[data-t="strain"]');
    await until(page, () => __th.G.links === 1 && !document.getElementById('story').hidden && document.getElementById('story-sheet').textContent.includes('Link 1 breaks'), 'straining the chain breaks a link and a memory returns');
    await shot(page, 'desktop-memory');
    await click(page, '#story-sheet [data-memory]');
    await until(page, () => document.getElementById('story').hidden, 'the memory card closes');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('ledger').hidden, 'Escape closes the Desk again');

    // save and continue
    const dayNow = await Q(page, () => __th.G.day);
    await Q(page, () => document.getElementById('btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the pause button pauses');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __th.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (d) => __th.mode === 'play' && __th.G.day === d && __th.G.phase === 'queue' && !document.getElementById('panel').hidden, 'Continue restores the shift in progress', 20000, dayNow);
    check(await Q(page, () => __th.G.links === 1 && __th.G.coinUnlocked), 'with its chain and its coins');

    // the climb and the Rally
    await Q(page, () => { __th.bot({}); __th.until((g) => g.phase === 'climb'); });
    await until(page, () => __th.G.phase === 'climb' && !document.getElementById('story').hidden, 'after the ninth shift, the climb');
    for (let i = 0; i < 4; i++) {
        const t = await Q(page, () => document.getElementById('story-sheet').textContent);
        if (i === 3) check(/Charon/.test(t) && /ferryman/.test(t), 'the fourth page reveals who you are');
        await storyClick(page);
        await page.waitForTimeout(120);
    }
    await shot(page, 'desktop-climb');
    await until(page, () => __th.G.phase === 'climb' && __th.G.page === 4, 'the last page of the climb');
    await storyClick(page);
    await until(page, () => __th.G.phase === 'battle' && !document.getElementById('panel').hidden && document.querySelector('[data-t="battle"]'), 'the Rally begins');
    await until(page, () => __th.audio.tracks.battle && !__th.audio.tracks.battle.paused, 'the battle music takes over');
    await click(page, '[data-t="battle"][data-cmd="charge"]');
    await until(page, () => __th.G.battle.round === 1 && __th.G.battle.hypnos < __th.G.battle.hypnosMax, 'Charge is a real button and hurts Hypnos');
    await page.keyboard.press('Digit2');
    await until(page, () => __th.G.battle.round === 2, 'the 2 key mends');
    await shot(page, 'desktop-battle');
    await Q(page, () => { __th.G.battle.hypnos = 1; });
    await click(page, '[data-t="battle"][data-cmd="charge"]');
    await until(page, () => __th.G.phase === 'won' && !document.getElementById('story').hidden, 'defeating Hypnos shows the ending');
    await until(page, () => __th.audio.tracks.end && !__th.audio.tracks.end.paused, 'the ending music plays');
    await shot(page, 'desktop-ending');
    check(await Q(page, () => !__th.hasSave()), 'a finished game leaves no save to continue');
    await storyClick(page);
    await until(page, () => __th.mode === 'title' && !document.getElementById('title').hidden, 'the ending returns to the title');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}x${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapEl = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'nearest' }); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };
    check(await backLinkOk(page), '← Games link is on top');
    await tapEl('#title-menu [data-act="new"]');
    await until(page, () => __th.G.phase === 'brief' && !document.getElementById('story').hidden, 'a tap on New Game opens the brief');
    // the pinned foot of a long sheet is reachable: scroll the story to its end
    await Q(page, () => { const s = document.getElementById('story-sheet'); s.scrollTop = 1e6; });
    check(await Q(page, () => { const b = document.querySelector('#story-sheet [data-story]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.width >= 44 && b.height >= 44; }), 'Begin the shift stays on screen at the end of the brief');
    await Q(page, () => { const s = document.getElementById('story-sheet'); s.scrollTop = 0; });
    check(await Q(page, () => { const b = document.querySelector('#story-sheet [data-story]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), 'and at the start of it');
    await tapEl('#story-sheet [data-story]');
    await until(page, () => __th.G.phase === 'queue' && !document.getElementById('panel').hidden, 'a tap on Begin shows the desk panel');

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    const wide = w / h >= 1.1;
    check(await Q(page, (wd) => {
        const p = document.getElementById('panel').getBoundingClientRect(), a = __th.view.lay.art;
        return wd ? p.left >= a.x + a.w - 1 : p.top >= a.y + a.h - 1;
    }, wide), 'the panel never covers the art');
    check(await Q(page, (wd) => { const a = __th.view.lay.art; const p = document.getElementById('panel').getBoundingClientRect(); return wd ? Math.abs(p.left - (innerWidth - p.width)) < 2 : Math.abs(p.bottom - innerHeight) < 2; }, wide), 'the panel sits on the screen edge');

    // every control is at least 44 px and on screen (the panel scrolls, so check after scrolling each into view)
    const sizes = await Q(page, () => [...document.querySelectorAll('#panel button, #hud .ibtn, #back-link')].map((b) => {
        b.scrollIntoView({ block: 'nearest' });
        const r = b.getBoundingClientRect();
        return { s: b.dataset.key || b.id || b.textContent.trim().slice(0, 12), ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    // nothing sits on top of the HUD buttons
    check(await Q(page, () => ['#btn-desk', '#btn-pause'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === document.querySelector(s); })), 'nothing covers the Desk and pause buttons');
    check(await Q(page, () => { const h = document.getElementById('hud').getBoundingClientRect(), b = document.getElementById('back-link').getBoundingClientRect(); return h.top >= b.bottom - 1; }), 'the HUD row is clear of the back link');

    // a real tap asks a question; a real tap decides
    const w0 = await Q(page, () => __th.G.candle);
    await tapEl('[data-t="ask"][data-q="mark"]');
    await until(page, (c) => __th.G.cur.known.mark && __th.G.candle === c - 1, 'tapping Mark asks it', 15000, w0);
    const n0 = await Q(page, () => __th.G.dayLog.length);
    await tapEl('[data-t="refuse"]');
    await until(page, (n) => __th.G.dayLog.length === n + 1, 'tapping Turn back decides', 15000, n0);

    // the Desk sheet: its foot is reachable after scrolling to the end
    await tapEl('#btn-desk');
    await until(page, () => !document.getElementById('ledger').hidden, 'tapping Desk opens the Desk');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('ledger').hidden), 'the Desk stays open after the finger lifts');
    await Q(page, () => { const s = document.getElementById('ledger-sheet'); const f = document.createElement('div'); f.id = 'filler'; f.style.height = '2000px'; s.insertBefore(f, s.querySelector('.sheet-foot')); s.scrollTop = 1e6; });
    check(await Q(page, () => { const b = document.querySelector('#ledger-sheet [data-close]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.height >= 44; }), 'Close is pinned on screen after scrolling a long Desk to its end');
    await tapEl('#ledger-sheet [data-close]');
    await until(page, () => document.getElementById('ledger').hidden, 'a tap on Close closes it');
    await Q(page, () => document.getElementById('filler')?.remove());
    check(await Q(page, () => document.querySelectorAll('[id$="-title"]:not(h1):not(h2)').length === 0), 'no button or panel shares an id with a screen heading');

    // pause by tap
    await tapEl('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tapEl('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    await shot(page, `phone-${w}x${h}`);

    // the Rally on a phone
    await Q(page, () => { __th.bot({}); __th.until((g) => g.phase === 'climb'); __th.until((g) => g.phase === 'battle' || g.phase === 'won'); });
    await until(page, () => __th.G.phase === 'battle' || __th.G.phase === 'climb', 'on to the climb and the Rally');
    for (let i = 0; i < 6 && await phase(page) === 'climb'; i++) { await tapEl('#story-sheet [data-story]'); await page.waitForTimeout(150); }
    await until(page, () => __th.G.phase === 'battle' && !document.getElementById('panel').hidden, 'the Rally panel is up');
    check(await Q(page, () => [...document.querySelectorAll('.cmds .btn')].every((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return r.height >= 44 && r.bottom <= innerHeight + 0.5 && r.top >= 0; })), 'the four Rally commands are on screen and finger-sized');
    await tapEl('[data-cmd="charge"]');
    await until(page, () => __th.G.battle.round === 1, 'tapping Charge fights a round');
    await shot(page, `phone-battle-${w}x${h}`);
    reportErrors(`phone ${w}x${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __th.mode === 'play' && __th.G.phase === 'brief', 'boots and starts a game with localStorage throwing');
    await storyClick(page);
    await Q(page, () => __th.step(4));
    check(await Q(page, () => __th.save() === false && !__th.hasSave()), 'saving fails quietly');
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
