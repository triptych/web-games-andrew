/**
 * browsertest.mjs — NEON MEGAPEDE '84 in real Chromium (SwiftShader WebGL), with real keys, clicks and touches.
 *
 * desktop (1280×760): the attract loop boots clean with 0 credits; a key inserts a coin (CREDIT 01, PRESS START) and a
 *   second starts the game; 1 builds a tower, Q/E move the pad cursor, a real click on a pad selects it, a dock button
 *   upgrades; Space fires a smart bomb; Escape pauses and resumes; the wave clears into the perk draft (three cards, Next
 *   Wave locked until one is taken); Save & Quit → Continue restores the same wave; Game Over takes initials with the
 *   keyboard, writes the high-score table and Play Again starts a new run; the bot plays a stretch through the real UI.
 * phones (touch only) at 390×844 and 844×390: a tap inserts the coin, a tap starts, dock buttons are ≥44 px, on screen
 *   and on top; a tap on a pad selects it; a drag on the field flies the ship; no sideways scroll; the canvas matches the
 *   visible viewport; the ← Games link is reachable.
 * nostorage: localStorage throws; the game still boots, plays and ends.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8159          # from the REPO ROOT
 *   node game-159/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8159), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8159';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0, errors = [], browser = null;

async function open(viewport, { touch = false, nostorage = false, q = '&fast=4&q=low' } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    if (PKG) {
        await page.route('https://unpkg.com/**', (route) => {
            const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon') && !r.failure()?.errorText.includes('ERR_ABORTED')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-159/index.html?debug=1${q}`);
    await page.waitForFunction(() => window.__nm && __nm.app.mode === 'attract', null, { timeout: 90000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `bt-${name}.png`) });
const until = (page, fn, msg, timeout = 60000, arg = null) => page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), async () => {
    check(false, msg);
    const d = await page.evaluate(() => ({ overHidden: document.getElementById('over')?.hidden, tblHidden: document.getElementById('over-scores')?.hidden, initHidden: document.getElementById('initials')?.hidden, app: __nm.app.mode, G: __nm.G?.mode, hp: __nm.G?.lives, between: document.getElementById('between')?.hidden, offer: __nm.G?.offer, credits: __nm.credits(), active: document.activeElement?.id || document.activeElement?.tagName })).catch(() => null);
    console.log('    state:', JSON.stringify(d), errors.slice(0, 2).join(' | '));
});
const text = (page, sel) => Q(page, (s) => document.querySelector(s)?.textContent?.trim() ?? null, sel);
const visible = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return !e.hidden && r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
const mode = (page) => Q(page, () => __nm.app.mode);
const noErrors = (name) => check(errors.length === 0, `${name}: no console/page errors${errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''}`);
/** the screen position of a tower pad, from the real camera */
const padXY = (page, i) => Q(page, (i) => { const s = __nm.G.slots[i]; return __nm.stage.project(s.x + 0.5, s.y + 0.5, 0.1); }, i);
const onTop = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return 'missing'; const r = e.getBoundingClientRect(); if (r.width < 44 || r.height < 44) return `small ${Math.round(r.width)}x${Math.round(r.height)}`; if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return 'offscreen'; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === e || e.contains(t) ? 'ok' : 'covered by ' + (t?.id || t?.className || t?.tagName); }, sel);
const geometry = (page) => Q(page, () => {
    const c = document.getElementById('view'), vv = window.visualViewport;
    return { canvasW: c.clientWidth, canvasH: c.clientHeight, vvW: Math.round(vv?.width ?? innerWidth), vvH: Math.round(vv?.height ?? innerHeight), scrollW: document.documentElement.scrollWidth, innerW: innerWidth };
});

// ---------------------------------------------------------------------------------------------------- desktop
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    await shot(page, 'desktop-title');
    check(await visible(page, '#attract'), 'the attract screen is up');
    check((await text(page, '#credit-n')) === '00', 'no credits yet');
    check((await text(page, '#coin-msg')) === 'INSERT COIN', 'INSERT COIN blinks');
    check(!(await visible(page, '#btn-continue')), 'no Continue without a save');
    const g = await geometry(page);
    check(g.canvasW === g.vvW && g.canvasH === g.vvH, `canvas matches the viewport (${g.canvasW}×${g.canvasH})`);
    check(await Q(page, () => document.getElementById('back-link').getAttribute('href') === '../index.html'), '← Games link points home');
    // the attract loop cycles panes
    const panes = new Set();
    await Q(page, () => { __nm.app.phaseT = 99; });
    for (let i = 0; i < 6; i++) { panes.add(await Q(page, () => document.getElementById('attract').dataset.phase)); await Q(page, () => { __nm.app.phaseT = 99; }); await page.waitForTimeout(150); }
    check(panes.size >= 4, `the attract loop cycles through panes (${[...panes].join(',')})`);
    await Q(page, () => { __nm.app.phase = 'title'; __nm.app.phaseIdx = 0; __nm.app.phaseT = 0; });

    // a key inserts the coin, a second starts
    await page.keyboard.press('Enter');
    await until(page, () => __nm.credits() === 1, 'Enter inserts a coin');
    check((await text(page, '#coin-msg')) === 'PRESS START' && (await text(page, '#credit-n')) === '01', 'CREDIT 01 · PRESS START');
    await page.keyboard.press('Enter');
    await until(page, () => __nm.app.mode === 'play' && __nm.G.wave === 1, 'a second Enter starts wave 1');
    check(await visible(page, '#hud') && await visible(page, '#dock'), 'the HUD and the dock are up');
    check(!(await visible(page, '#attract')), 'the attract screen is gone');
    check((await Q(page, () => __nm.G.lives)) === 3 && (await text(page, '#h-lives')) === '3', 'three lives on the HUD');
    check(await Q(page, () => __nm.audio.ctx?.state === 'running'), 'audio is running after a gesture');
    await Q(page, () => { __nm.G.ship.inv = 9999; });                // the bot-less ship must survive the long test

    // building
    await page.keyboard.press('Digit1');
    await until(page, () => __nm.G.slots[4].tower?.kind === 'blaster', '1 builds a Blaster on the selected pad');
    await page.keyboard.press('KeyE');
    check((await Q(page, () => __nm.app.sel)) === 5, 'E moves the pad cursor');
    await page.keyboard.press('KeyQ'); await page.keyboard.press('KeyQ');
    check((await Q(page, () => __nm.app.sel)) === 3, 'Q moves it back');
    const p0 = await padXY(page, 7);
    await page.mouse.click(p0.x, p0.y);
    await until(page, () => __nm.app.sel === 7, 'a real click on a pad selects it');
    await page.keyboard.press('Digit3');
    await until(page, () => __nm.G.slots[7].tower?.kind === 'scatter', '3 builds a Scatter there');
    await Q(page, () => { __nm.G.gold = 500; });
    await page.waitForTimeout(250);
    const up = page.locator('#dock-buttons button', { hasText: 'UPGRADE' });
    await up.click();
    await until(page, () => __nm.G.slots[7].tower?.lvl === 1, 'the dock button upgrades it');
    await shot(page, 'desktop-play');
    await page.keyboard.press('KeyX');
    await until(page, () => !__nm.G.slots[7].tower, 'X sells it');

    // bomb
    const bombs0 = await Q(page, () => __nm.G.bombs);
    await page.keyboard.press('Space');
    await until(page, (b) => __nm.G.bombs === b - 1 && __nm.G.stats.bombs >= 1, 'Space fires a smart bomb', 20000, bombs0);

    // pause
    await page.keyboard.press('Escape');
    await until(page, () => __nm.app.mode === 'pause', 'Escape pauses');
    check(await visible(page, '#pause'), 'the pause menu shows');
    const t0 = await Q(page, () => __nm.G.t); await page.waitForTimeout(500);
    check((await Q(page, () => __nm.G.t)) === t0, 'the sim is frozen while paused');
    await page.keyboard.press('Escape');
    await until(page, () => __nm.app.mode === 'play', 'Escape resumes');

    // the wave clears into the perk draft
    await Q(page, () => { for (const c of __nm.G.chains) for (const s of c.segs) s.hp = 0.0001; __nm.G.queue.length = 0; });
    await until(page, () => __nm.G.mode === 'between', 'killing the centipede clears the wave', 30000);
    await until(page, () => !document.getElementById('between').hidden && document.querySelectorAll('#perks .perk').length === 3, 'the perk draft shows three cards');
    check(await Q(page, () => document.getElementById('btn-next').disabled), 'Next Wave is locked until a perk is taken');
    await shot(page, 'desktop-between');
    await page.locator('#perks .perk').first().click();
    await until(page, () => __nm.G.offer === null && Object.keys(__nm.G.perks).length === 1, 'clicking a card takes the perk');
    await until(page, () => !document.getElementById('btn-next').disabled, 'Next Wave unlocks');
    await page.locator('#btn-next').click();
    await until(page, () => __nm.G.wave === 2 && __nm.G.mode === 'play', 'Next Wave starts wave 2');

    // save & quit → continue
    const before = await Q(page, () => ({ wave: __nm.G.wave, score: __nm.G.score, gold: __nm.G.gold }));
    await page.keyboard.press('Escape'); await until(page, () => __nm.app.mode === 'pause', 'pause again');
    await page.locator('#pause-menu [data-act=quit]').click();
    await until(page, () => __nm.app.mode === 'attract' && !document.getElementById('btn-continue').hidden, 'Save & Quit → title with Continue');
    await page.locator('#btn-continue').click();
    await until(page, () => __nm.app.mode === 'play', 'Continue resumes the run');
    const after = await Q(page, () => ({ wave: __nm.G.wave, score: __nm.G.score, gold: __nm.G.gold }));
    check(after.wave === before.wave && after.score === before.score && after.gold === before.gold, `the saved run is restored (${JSON.stringify(after)})`);

    // the bot plays a while through the real UI
    await Q(page, () => __nm.autoplay(true));
    await page.waitForTimeout(4000);
    check(await Q(page, () => __nm.G.stats.kills > 0), 'the bot plays through the real UI and kills things');
    await Q(page, () => __nm.autoplay(false));

    // game over → initials → table
    await Q(page, () => { const G = __nm.G; G.score = 123456; G.lives = 0; G.ship.alive = false; G.ship.respawn = 0.01; G.ship.inv = 0; });
    await until(page, () => __nm.app.mode === 'over', 'losing the last ship ends the game');
    check(await visible(page, '#over') && await visible(page, '#initials'), 'the initials entry shows for a high score');
    await shot(page, 'desktop-initials');
    for (const k of ['KeyN', 'KeyE', 'KeyO']) await page.keyboard.press(k);
    check((await Q(page, () => [...document.querySelectorAll('.lt b')].map((b) => b.textContent).join(''))) === 'NEO', 'typing letters fills the initials');
    await page.keyboard.press('Enter');
    await until(page, () => !document.getElementById('over-scores').hidden, 'confirming shows the table');
    const table = await Q(page, () => JSON.parse(localStorage.getItem('neon-megapede.scores.v1') || '[]'));
    check(table.some((r) => r.name === 'NEO' && r.score === 123456), 'the score is saved as NEO 123,456');
    check((await Q(page, () => document.querySelector('#over-scores li.me span:nth-child(2)')?.textContent.trim())) === 'NEO', 'the new row is highlighted');
    await shot(page, 'desktop-scores');
    await page.locator('#over-again').click();
    await until(page, () => __nm.app.mode === 'play' && __nm.G.wave === 1 && __nm.G.score === 0, 'Play Again starts a fresh run');
    await page.keyboard.press('Escape'); await page.locator('#pause-menu [data-act=quit]').click();
    await until(page, () => __nm.app.mode === 'attract', 'back to the title');
    await page.locator('#title-menu [data-act=scores]').click();
    check(await visible(page, '#scores'), 'High Scores opens from the title');
    check((await Q(page, () => document.querySelector('#scores-list li:nth-child(1) span:nth-child(2)').textContent.trim())) !== '', 'the table lists names');
    await page.keyboard.press('Escape');
    noErrors('desktop');
}

// ---------------------------------------------------------------------------------------------------- phones
async function tapXY(page, x, y) { await page.touchscreen.tap(x, y); }
async function drag(page, x0, y0, x1, y1) {
    const cdp = await page.context().newCDPSession(page);
    const pt = (x, y) => [{ x, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8) });
    await page.waitForTimeout(350);
    return async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function phone(w, h, name) {
    console.log(`\n== phone ${w}×${h}`);
    const page = await open({ width: w, height: h }, { touch: true });
    await shot(page, `${name}-title`);
    const g = await geometry(page);
    check(g.canvasW === g.vvW && g.canvasH === g.vvH, `canvas matches the visible viewport (${g.canvasW}×${g.canvasH})`);
    check(g.scrollW <= g.innerW, 'no sideways scroll');
    check((await onTop(page, '#btn-start')) === 'ok', `START is ≥44 px and tappable (${await onTop(page, '#btn-start')})`);
    await tapXY(page, w / 2, h * 0.3);
    await until(page, () => __nm.credits() === 1, 'a tap on the screen inserts the coin');
    check(await Q(page, () => document.body.classList.contains('touch')), 'the touch deck switched on at the first touch');
    await page.waitForTimeout(300);
    const r = await Q(page, () => { const b = document.getElementById('btn-start').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await tapXY(page, r.x, r.y);
    await until(page, () => __nm.app.mode === 'play', 'tapping START starts the game');
    await page.waitForTimeout(400);
    for (const sel of ['#btn-bomb', '#btn-shop', '#btn-pause']) { const s = await onTop(page, sel); check(s === 'ok', `${sel} is finger-sized and on top (${s})`); }
    await Q(page, () => { __nm.G.gold = 400; });
    // a tap on a pad selects it; then a dock button builds
    const pp = await padXY(page, 2);
    await tapXY(page, pp.x, pp.y);
    await until(page, () => __nm.app.sel === 2, 'a tap on a pad selects it');
    await page.waitForTimeout(300);
    const btn = page.locator('#dock-buttons button').first();
    const bb = await btn.boundingBox();
    check(bb && bb.height >= 44 && bb.width >= 44, `dock buttons are ≥44 px (${Math.round(bb?.width)}×${Math.round(bb?.height)})`);
    await btn.tap();
    await until(page, () => !!__nm.G.slots[2].tower, 'tapping a dock button builds');
    // a drag flies the ship
    const x0 = await Q(page, () => __nm.G.ship.x);
    const fieldY = h * 0.45;
    const end = await drag(page, w * 0.5, fieldY, w * 0.5 + 90, fieldY);
    const x1 = await Q(page, () => __nm.G.ship.x);
    await end();
    check(x1 > x0 + 0.5, `dragging on the field flies the ship (${x0.toFixed(1)} → ${x1.toFixed(1)})`);
    await shot(page, `${name}-play`);
    await Q(page, () => { __nm.start(11); __nm.G.ship.inv = 9999; for (const c of __nm.G.chains) for (const s of c.segs) s.hp = 9999; });   // a fresh run, so the wave is still going when the bomb is tapped
    await tapXY(page, (await Q(page, () => { const b = document.getElementById('btn-bomb').getBoundingClientRect(); return b.left + b.width / 2; })), (await Q(page, () => { const b = document.getElementById('btn-bomb').getBoundingClientRect(); return b.top + b.height / 2; })));
    await until(page, () => __nm.G.stats.bombs >= 1, 'tapping ✸ fires a bomb');
    // the draft on a phone
    await Q(page, () => { for (const c of __nm.G.chains) for (const s of c.segs) s.hp = 0.0001; __nm.G.queue.length = 0; });
    await until(page, () => __nm.G.mode === 'between' && !document.getElementById('between').hidden && !!document.querySelector('#perks .perk'), 'the draft shows on the phone', 30000);
    await shot(page, `${name}-between`);
    const perk = await Q(page, () => { const b = document.querySelector('#perks .perk').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; });
    check(perk.w >= 44 && perk.h >= 44, 'perk cards are finger-sized');
    await page.waitForTimeout(650);                                  // cards ignore taps for 0.5 s (ghost-tap guard)
    await tapXY(page, perk.x, perk.y);
    await until(page, () => __nm.G.offer === null, 'tapping a perk takes it');
    check((await onTop(page, '#btn-next')) === 'ok', `NEXT WAVE is tappable (${await onTop(page, '#btn-next')})`);
    const g2 = await geometry(page);
    check(g2.scrollW <= g2.innerW, 'still no sideways scroll in play');
    noErrors(`phone ${w}×${h}`);
}

// ---------------------------------------------------------------------------------------------------- no storage
async function nostorage() {
    console.log('\n== localStorage blocked');
    const page = await open({ width: 1000, height: 700 }, { nostorage: true });
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await until(page, () => __nm.app.mode === 'play', 'the game starts with storage blocked');
    await Q(page, () => __nm.ff(30));
    check(await Q(page, () => __nm.G.score > 0), 'and plays');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await Q(page, () => { const G = __nm.G; G.lives = 0; G.ship.alive = false; G.ship.respawn = 0.01; G.ship.inv = 0; });
    await until(page, () => __nm.app.mode === 'over', 'it ends');
    noErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844, 'phone'); await phone(844, 390, 'landscape'); }
    if (want('nostorage')) await nostorage();
} catch (err) { fails++; console.log('  CRASH', err.message); }
if (browser) await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
