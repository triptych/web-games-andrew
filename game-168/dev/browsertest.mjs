/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL).
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Voyage →
 *   the sea chart → a battle node → nobody is selected → a click on a sailor selects them (a second keeps them) → a real mouse click on a legal
 *   tile places them → keys 1-9 select, Escape deselects, Escape pauses and the sim stops →
 *   Resume → Set Sail! calls a wave, F changes speed → Save & Quit → Continue restores the
 *   battle → the bot plays the voyage out (ff in battles, autoplay on the sheets) to the end
 *   sheet → New Voyage. No sideways scroll; the canvas fills the window.
 * phones (touch only, real CDP touches) at 390×844, 844×390 and 780×300 (an iPhone on its side behind Safari's
 *   bars): taps through the menus into a
 *   battle, a tap on a legal tile places a sailor, HUD and dock controls are ≥ 44 px and on
 *   screen, no sideways scroll, the canvas matches the visible viewport, ❚❚ pauses and stays. On its side
 *   the field takes 90% of the height and its tiles are at least 1.3× the upright ones.
 * tutorial (1280×760 mouse, 390×844 and 844×390 touch, tips on; every other run has ?tips=0): New Voyage opens the
 *   chart under a NEW! card → the first battle starts with nobody selected and the coach panel on step 1, on screen,
 *   clear of the HUD and dock, letting taps through, the sailor to tap glowing → tap it, tap the starred tile, twice
 *   (nobody is auto-picked) → step 3 points at Set Sail! → the first foe's NEW! card pauses the battle → Got it →
 *   the battle runs, the coach steps aside and the tutorial is remembered; Settings → Replay tutorial forgets it.
 * nostorage: localStorage throws; the game still boots, plays a battle and can't save.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8168          # from the REPO ROOT
 *   node game-168/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8168), ONLY=tutorial,desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8168';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, tips = false } = {}) {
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
    // the tutorial gets its own run; everywhere else its panel and NEW! cards are off (tips=0)
    await page.goto(`${BASE}/game-168/index.html?debug=1&fast=4${tips ? '' : '&tips=0'}`);
    await page.waitForFunction(() => window.__bb && __bb.mode === 'title', null, { timeout: 60000 });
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
// A legal, empty tile for the selected sailor, read from the real grid rules.
const legalTile = (page) => Q(page, async () => {
    const grid = await import(new URL('js/sim/grid.js', location.href));
    const { crewStats } = await import(new URL('js/sim/stats.js', location.href));
    const G = __bb.G, B = G.battle, sel = __bb.sel;
    if (!B || !sel) return null;
    const c = G.roster.find((r) => r.id === sel.uid);
    const kind = crewStats(G, c).kind;
    const g = grid.gridFor(B.map);
    // prefer a tile near the middle of the field, so it is well inside the canvas on any screen
    const cands = [];
    for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) {
        if (grid.placeable(g, kind, x, y) && !B.units.some((u) => u.tx === x && u.ty === y)) cands.push({ x, y, d: Math.abs(x - 7.5) + Math.abs(y - 4) });
    }
    cands.sort((a, b) => a.d - b.d);
    const t = cands[0];
    if (!t) return null;
    const p = __bb.view.toClient(t.x + 0.5, t.y + 0.5);
    return { tx: t.x, ty: t.y, x: p.x, y: p.y, uid: sel.uid };
});
const sheetShown = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);

/** Title → New Voyage → the first battle node, by whatever presses the given functions make. */
async function intoBattle(page, press) {
    await press('#title-menu [data-act="new"]');
    await until(page, () => __bb.screen === 'chart' && !document.getElementById('chart').hidden, 'New Voyage opens the sea chart');
    await press('#chart-body .node.battle[data-cmd]');
    await until(page, () => __bb.screen === 'battle' && !document.getElementById('hud').hidden, 'a battle node starts a battle with the HUD up');
    check(await Q(page, () => !__bb.sel), 'nobody is selected until the captain picks a sailor');
    await press('#dock-crew .mate.bench');
    await until(page, () => !!__bb.sel, 'tapping a sailor in the dock selects them');
    await press('#dock-crew .mate.sel');
    await page.waitForTimeout(200);
    check(await Q(page, () => !!__bb.sel), 'a second tap on the same sailor keeps them selected');
}

async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await sheetShown(page, 'title'), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await intoBattle(page, (s) => click(page, s));
    const t1 = await legalTile(page);
    check(!!t1, 'there is a legal tile for the selected sailor');
    if (t1) {
        await page.mouse.click(t1.x, t1.y);
        await until(page, (t) => __bb.G.battle.units.some((u) => u.uid === t.uid && u.tx === t.tx && u.ty === t.ty), 'a mouse click on a legal tile places the sailor there', 30000, t1);
    }
    await page.keyboard.press('Digit1');
    await until(page, () => __bb.sel && __bb.sel.uid === __bb.G.roster[0].id, 'key 1 selects the first sailor');
    await page.keyboard.press('Escape');
    await until(page, () => !__bb.sel, 'Escape deselects');
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'a second Escape pauses');
    await click(page, '#btn-wave');                    // under the pause sheet: must do nothing
    await page.waitForTimeout(400);
    check(await Q(page, () => __bb.G.battle.wave === 0), 'nothing happens behind the pause sheet');
    await click(page, '#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'Resume closes the pause screen');

    await click(page, '#btn-wave');
    await until(page, () => __bb.G.battle.wave >= 1, 'Set Sail! calls the first wave');
    const bt0 = await Q(page, () => __bb.G.battle.t);
    await until(page, (t) => __bb.G.battle.t > t + 0.5, 'the battle runs', 30000, bt0);
    await page.keyboard.press('KeyF');
    await until(page, () => __bb.G.speed === 2, 'F speeds the battle up');
    await shot(page, 'desktop-battle');

    await page.keyboard.press('Escape');              // nothing selected now, so this pauses
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses with nothing selected');
    const bt = await Q(page, () => __bb.G.battle.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __bb.G.battle.t === t, bt), 'the battle stops while paused');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __bb.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    // the battle runs on as soon as it loads, so its clock is at or a little past the saved one
    await until(page, (t) => __bb.screen === 'battle' && __bb.G.battle.t >= t - 1e-6 && __bb.G.battle.t < t + 5 && __bb.G.battle.wave >= 1 && __bb.G.battle.units.length >= 1 && __bb.G.speed === 2, 'Continue restores the battle as it was', 30000, bt);

    // The bot plays the rest of the voyage: ff() captains each battle, autoplay picks on the sheets.
    await Q(page, () => __bb.autoplay(true));
    const deadline = Date.now() + 240000;
    while (Date.now() < deadline) {
        const s = await Q(page, () => (__bb.mode === 'play' && __bb.G.over ? 'done' : __bb.screen));
        if (s === 'done' || s === 'title') break;
        if (s === 'battle') await Q(page, () => __bb.ff(900));
        if (s === 'end') await Q(page, () => __bb.skip());
        if (s === 'reward') await shot(page, 'desktop-reward');
        await page.waitForTimeout(150);
    }
    await Q(page, () => __bb.autoplay(false));
    await until(page, () => __bb.G && __bb.G.over && (!document.getElementById('over').hidden || !document.getElementById('won').hidden), 'the voyage ends on the over or won sheet', 60000);
    console.log(`     (${await Q(page, () => __bb.seen.battleStart)} battles fought, ${await Q(page, () => (__bb.G.won ? 'won' : 'lost'))})`);
    check(await Q(page, () => !__bb.hasSave()), 'a finished voyage leaves no save behind');
    await shot(page, 'desktop-end');
    await click(page, '#over:not([hidden]) [data-ui="new"], #won:not([hidden]) [data-ui="new"]');
    await until(page, () => __bb.screen === 'chart' && __bb.G.step === 0 && !__bb.G.over, 'New Voyage starts a fresh voyage');
    reportErrors('desktop');
}

// ======================================================================
const tileSize = {};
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
    await intoBattle(page, tapSel);
    await page.waitForTimeout(300);                    // let the HUD and dock lay out and the view fit them

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');

    const sizes = await Q(page, () => ['#btn-wave', '#btn-speed', '#btn-pause', '#btn-hire', '#dock-crew .mate'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);

    // the field the player taps must not sit under the HUD or the dock (on a phone on its side both are columns)
    const clear = await Q(page, () => {
        const v = __bb.view, a = v.toClient(0, 0), b = v.toClient(16, 9);
        const hud = document.getElementById('hud').getBoundingClientRect(), dock = document.getElementById('dock').getBoundingClientRect();
        const hudSide = hud.height > hud.width, side = dock.height > dock.width;
        return (hudSide ? a.x >= hud.right - 2 : a.y >= hud.bottom - 2) && (side ? b.x <= dock.left + 2 : b.y <= dock.top + 2) && b.x - a.x > 200;
    });
    check(clear, 'the whole field is clear of the HUD and the dock, and big enough to tap');
    tileSize[`${w}x${h}`] = await Q(page, () => __bb.view.ts);
    if (w > h) {
        // turning the phone must make the field clearly bigger (1.0.0 grew it by a tenth behind a real browser's bars)
        check(await Q(page, () => __bb.view.ts * 9 >= __bb.view.h * 0.9), 'on its side the field takes at least 90% of the height');
        const up = tileSize['390x844'];
        if (up) check(tileSize[`${w}x${h}`] >= up * 1.3, `on its side the tiles are at least 1.3× as big as upright (${tileSize[`${w}x${h}`].toFixed(1)} vs ${up.toFixed(1)} px)`);
    }

    const t = await legalTile(page);
    if (check(!!t, 'there is a legal tile for the selected sailor')) {
        await page.touchscreen.tap(t.x, t.y);
        await until(page, (q) => __bb.G.battle.units.some((u) => u.uid === q.uid && u.tx === q.tx && u.ty === q.ty), 'a tap on a legal tile places the sailor there', 30000, t);
    }
    await tapSel('#btn-wave');
    await until(page, () => __bb.G.battle.wave >= 1, 'tapping Set Sail! calls a wave');
    await page.waitForTimeout(600);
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
// The first battle's tutorial, with real clicks or taps: NEW! cards pause, the coach panel points the way.
async function tutorial(w, h, touch) {
    console.log(`\n== tutorial ${w}×${h}${touch ? ' (touch only)' : ''}`);
    const page = await open({ width: w, height: h }, { touch, tips: true });
    const at = async (p) => { if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
    const press = async (sel) => {
        const p = await Q(page, (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (p) await at(p);
        return !!p;
    };
    const star = () => Q(page, () => { const t = __bb.view.coachTile; return t && { ...__bb.view.toClient(t.x + 0.5, t.y + 0.5), tx: t.x, ty: t.y, uid: __bb.sel && __bb.sel.uid }; });
    const coach = () => Q(page, () => {
        const c = document.getElementById('coach');
        if (c.hidden) return null;
        const r = c.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height - 8);
        const hud = document.getElementById('hud').getBoundingClientRect(), dock = document.getElementById('dock').getBoundingClientRect();
        const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return {
            text: document.getElementById('coach-text').textContent, step: document.getElementById('coach-step').textContent,
            onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
            clear: !over(r, hud) && !over(r, dock), passThrough: !c.contains(hit),
            glow: document.querySelector('.coach-glow')?.id || document.querySelector('.coach-glow')?.className || null,
        };
    });

    await press('#title-menu [data-act="new"]');
    await until(page, () => __bb.ui.top() === 'tip' && !document.getElementById('chart').hidden, 'the sea chart opens with a NEW! card about it');
    await shot(page, `tut-${w}x${h}-chart`);
    await press('#tip-ok');
    await until(page, () => document.getElementById('tip').hidden, '"Got it!" closes the card');
    await press('#chart-body .node.battle[data-cmd]');
    await until(page, () => __bb.screen === 'battle' && !document.getElementById('coach').hidden, 'the first battle opens with the coach panel');
    await page.waitForTimeout(300);
    let c = await coach();
    check(await Q(page, () => !__bb.sel), 'nobody is selected: picking a sailor is step one');
    check(c && c.step === 'Step 1 of 4' && /tap .+ in your crew dock/.test(c.text), `step 1 asks for a sailor from the dock ("${c?.text.slice(0, 50)}…")`);
    check(c && c.onScreen && c.clear, 'the panel is on screen and clear of the HUD and the dock');
    check(c && c.passThrough, 'a tap on the panel goes through to the field');
    check(c && /mate/.test(c.glow || ''), 'the sailor to tap glows');
    await shot(page, `tut-${w}x${h}-1pick`);

    for (let n = 0; n < 2; n++) {
        await until(page, () => !!document.querySelector('#dock-crew .mate.bench.coach-glow'), `sailor ${n + 1}: a sailor on the bench glows`);
        await press('#dock-crew .coach-glow');
        await until(page, () => !!__bb.sel && !!__bb.view.coachTile, `sailor ${n + 1}: tapping the glowing sailor selects them and stars a tile`);
        c = await coach();
        check(c && c.step === 'Step 2 of 4' && /tap the ★ tile/.test(c.text), 'step 2 asks for the starred tile');
        if (n === 0) await shot(page, `tut-${w}x${h}-2place`);
        const t = await star();
        await at(t);
        await until(page, (q) => __bb.G.battle.units.some((u) => u.uid === q.uid && u.tx === q.tx && u.ty === q.ty) && !__bb.sel, `sailor ${n + 1}: tapping the star places them, and nobody else is picked for you`, 30000, t);
    }
    await page.waitForTimeout(300);
    c = await coach();
    check(c && c.step === 'Step 3 of 4' && /Set Sail!/.test(c.text) && c.glow === 'btn-wave', 'step 3 points at Set Sail!, which glows');
    await shot(page, `tut-${w}x${h}-3sail`);
    await press('#btn-wave');
    await until(page, () => __bb.G.battle.wave === 1 && __bb.ui.top() === 'tip' && /New foe/.test(document.getElementById('tip-title').textContent), 'the first foe brings a NEW! card about it', 60000);
    const t0 = await Q(page, () => __bb.G.battle.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __bb.G.battle.t === t, t0), 'the battle waits while the card is open');
    c = await coach();
    check(c && c.step === 'Step 4 of 4', 'step 4 explains the fight');
    await shot(page, `tut-${w}x${h}-4card`);
    // every card the first battle brings, then the battle runs and the tutorial is remembered
    for (let i = 0; i < 6; i++) {
        if (!(await Q(page, () => __bb.ui.top() === 'tip'))) break;
        await press('#tip-ok');
        await page.waitForTimeout(400);
    }
    await until(page, (t) => __bb.G.battle.t > t + 0.3, 'closing the cards lets the battle run', 30000, t0);
    await Q(page, () => { __bb.coach.fightT = 99; });
    await until(page, () => document.getElementById('coach').hidden && JSON.parse(localStorage.getItem('broadside-bay.v1.tips') || '[]').includes('intro'), 'the coach steps aside, and the tutorial is remembered');
    await Q(page, () => document.getElementById('set-tips').click());
    check(await Q(page, () => !JSON.parse(localStorage.getItem('broadside-bay.v1.tips')).includes('intro')), 'Settings → Replay tutorial forgets it');
    reportErrors(`tutorial ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await intoBattle(page, (s) => click(page, s));
    await Q(page, () => __bb.ff(30));
    check(await Q(page, () => __bb.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('tutorial')) { await tutorial(1280, 760, false); await tutorial(390, 844, true); await tutorial(844, 390, true); }
    if (want('desktop')) await desktop();
    // 780×300 is an iPhone on its side behind Safari's bars: the shortest landscape a player will see
    if (want('phones')) { await phone(390, 844); await phone(844, 390); await phone(780, 300); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
