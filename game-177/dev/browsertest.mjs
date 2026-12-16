/**
 * browsertest.mjs — WYRM ROM in real Chromium.
 *
 * desktop (1280×760): boots to the title with no errors, the ← Games link on top, the fonts, every art sheet and
 *   sound effect loads → a real click on New Game shows the boot screen (a click skips it) and the hatching message
 *   → OK → the desktop with its icons, the dragon drawn and the status bar → clicking LAIR opens its window, Feed and
 *   Pet act, Escape closes it → a locked folder says why → C:\DOCS → Open puts you in the dungeon with the music →
 *   W, Q, E, A, D, S really move and turn, a turn waits for the camera, presses made during a glide are kept →
 *   Space swings, B breathes, M opens the big map → a monster in front: W attacks it → L on the ladder leaves, the
 *   trip's message, back on the desktop → Escape pauses, the desktop clock stops → Settings opens on top of Pause,
 *   Escape closes it from a slider → Space presses the focused Resume → Save & Quit → Continue restores the dragon
 *   → a save from five hours ago brings a Welcome back message and, with PAINT.EXE, a drawing → a crash shows the
 *   General Protection Fault box → the bot plays on through the real UI with no errors → the last boss falls: the
 *   ending sheet → Back to the desktop.
 * phones (touch only, real touches) at 390×844 and 844×390: How to Play keeps Got it on screen however long it is,
 *   a tap starts the game, the boot screen skips on a tap, icons are tappable, a LAIR window's Close stays pinned
 *   with 2000 px of filler, tapping the dragon pets it, the dungeon picture is on screen and every deck button is
 *   ≥ 44 px, on screen and uncovered, a tap on ▲ steps, ↻ turns, a tap on the view's right third turns, ≡ pauses.
 * nostorage: localStorage throws; the game still boots, plays a dungeon trip and can't save.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8177          # from the REPO ROOT
 *   node game-177/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8177), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8177';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, fast = 8, keep = false } = {}) {
    if (browser && !keep) await browser.close();
    if (!browser || !keep) {
        browser = await chromium.launch({
            executablePath: process.env.PW_CHROMIUM_PATH || undefined,
            args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
        });
    }
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (!sessionStorage.getItem('bt-keep')) try { localStorage.clear(); sessionStorage.setItem('bt-keep', '1'); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => {
        // music <audio> elements cancel their range requests when a track changes; that is not a failure
        if (r.url().includes('favicon') || (r.url().includes('/audio/music-') && /ABORTED/.test(r.failure()?.errorText || ''))) return;
        errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-177/index.html?debug=1&fast=${fast}`);
    await page.waitForFunction(() => window.__wr && __wr.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const centre = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const mclick = async (page, sel) => { const c = await centre(page, sel); if (!c) return false; await page.mouse.click(c.x, c.y); return true; };
const tap = async (page, sel) => { const c = await centre(page, sel); if (!c) return false; await page.touchscreen.tap(c.x, c.y); return true; };
const shown = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);
const idle = (page) => page.waitForFunction(() => !__wr.busy() && __wr.input.queue.length === 0, null, { timeout: 10000, polling: 50 });
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
const sized = (page, sels) => Q(page, (list) => list.map((s) => {
    const b = document.querySelector(s);
    if (!b) return { s, big: false, on: false, top: false };
    const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
        s, big: r.width >= 44 && r.height >= 44,
        on: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
        top: hit === b || b.contains(hit),
    };
}), sels);
const pos = (page) => Q(page, () => ({ x: __wr.G.D?.x, y: __wr.G.D?.y, dir: __wr.G.D?.dir, turn: __wr.G.turn }));
/** Clear the way: no monsters near the ladder, so a test of the controls isn't a fight. */
const calm = (page) => Q(page, () => { const D = __wr.G.D; D.foes = D.foes.filter((f) => Math.abs(f.x - D.x) + Math.abs(f.y - D.y) > 6); });
/** The direction (0-3) of an open cell next to you, or -1. */
const openDir = (page) => Q(page, () => { const D = __wr.G.D, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; for (let k = 0; k < 4; k++) if (D.grid[(D.y + DY[k]) * D.n + D.x + DX[k]] !== '#') return k; return -1; });
const DIRKEY = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];      // relative moves, facing north
const pinned = (page, sel) => Q(page, async (s) => {
    // 2000 px of filler before the foot, scrolled to the top and to the bottom: the foot never leaves the screen
    const sheet = document.querySelector(s);
    const foot = sheet.querySelector('.sheet-foot');
    const filler = document.createElement('div');
    filler.style.height = '2000px';
    foot.before(filler);
    const ok = [];
    for (const top of [0, 1e6]) {
        sheet.scrollTop = top;
        await new Promise((r) => requestAnimationFrame(r));
        const r = foot.getBoundingClientRect(), btn = foot.querySelector('button').getBoundingClientRect();
        const hit = document.elementFromPoint(btn.left + btn.width / 2, btn.top + btn.height / 2);
        ok.push(r.bottom <= innerHeight + 1 && r.top >= 0 && !!hit && foot.contains(hit));
    }
    filler.remove();
    sheet.scrollTop = 0;
    return ok.every(Boolean);
}, sel);

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    let page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await shown(page, 'title'), 'the title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await Q(page, async () => { await document.fonts.load("16px 'Pixelify Sans'"); await document.fonts.load('20px VT323'); return document.fonts.check("16px 'Pixelify Sans'") && document.fonts.check('20px VT323'); }), 'Pixelify Sans and VT323 load');
    await until(page, () => __wr.sprites().loaded === 8, 'all eight art sheets load');
    await shot(page, 'desktop-title');

    // a real mouse click: only a trusted gesture unlocks the sound
    await mclick(page, '#title-menu [data-act="new"]');
    await until(page, () => __wr.mode === 'play' && __wr.ui.top() === 'boot', 'New Game shows the boot screen');
    await until(page, () => __wr.audio.ctx && __wr.audio.ctx.state === 'running', 'the click unlocked the sound');
    await until(page, () => __wr.audio.loaded === 33, 'all 33 sound effects load and decode', 30000);
    await shot(page, 'desktop-boot');
    await mclick(page, '#boot');
    await until(page, () => __wr.ui.top() === 'msg' && document.getElementById('msg-text').textContent.includes('EGG.DAT'), 'a click skips the boot; the hatching message is up');
    await page.keyboard.press('Enter');
    await until(page, () => !__wr.ui.anyScreen() && __wr.layer === 'desk', 'Enter presses OK; the desktop');
    await until(page, () => __wr.audio.musicPlaying(), 'the desktop music plays');
    const desk = await Q(page, () => ({
        icons: document.querySelectorAll('#icons .ico-btn').length,
        locked: document.querySelectorAll('#icons .ico-btn.locked').length,
        dragon: !!__wr.desk.dragonRect && __wr.desk.dragonRect.w >= 96,
        kb: document.getElementById('st-kb').textContent,
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
    }));
    check(desk.icons >= 12 && desk.locked === 4, `the desktop shows the programs, five drives (four locked) and the files (${desk.icons} icons)`);
    check(desk.dragon, 'the dragon is drawn on the desktop, at least 96 px');
    check(desk.kb.includes('40 KB'), `the status bar shows 40 KB (${desk.kb})`);
    check(desk.noHScroll, 'no sideways scroll');
    const t0 = await Q(page, () => __wr.G.t);
    await page.waitForTimeout(600);
    check(await Q(page, (t) => __wr.G.t > t + 1, t0), 'the desktop clock runs (dragons get hungry in real time)');
    await shot(page, 'desktop-desk');

    // LAIR: feed and pet
    await Q(page, () => { __wr.G.frags = { ember: 2 }; });
    await mclick(page, '#icons [data-open="lair"]');
    await until(page, () => __wr.ui.top() === 'win' && __wr.ui.win.kind === 'lair', 'clicking LAIR opens its window');
    const fed = await Q(page, () => __wr.G.dragons[0].diet.ember || 0);
    await mclick(page, '#win-body [data-k="feed-ember"]');
    check(await Q(page, (f) => (__wr.G.dragons[0].diet.ember || 0) === f + 1 && __wr.G.frags.ember === 1, fed), 'Feed EMBER.DAT feeds the dragon a fragment');
    await mclick(page, '#win-body [data-k="pet"]');
    check(await Q(page, () => __wr.seen.pet >= 1 && document.querySelector('#win-body [data-k="pet"]').disabled), 'Pet pets it, and the button waits out its cooldown');
    await shot(page, 'desktop-lair');
    await page.keyboard.press('Escape');
    await until(page, () => !__wr.ui.anyScreen(), 'Escape closes the window');

    // a locked folder explains itself
    await mclick(page, '#icons [data-region="1"]');
    check(await Q(page, () => document.querySelector('#win-body .why')?.textContent.includes('1 MB')), 'C:\\GAMES is locked: needs 1 MB of memory');
    await page.keyboard.press('Escape');

    // C:\DOCS
    await mclick(page, '#icons [data-region="0"]');
    await mclick(page, '#win-extra [data-act="enter"]');
    await until(page, () => __wr.layer === 'dun' && __wr.G.mode === 'dungeon', 'Open C:\\DOCS: the dungeon');
    await until(page, () => __wr.audio.music.name === 'dungeon', 'the dungeon music');
    while (await shown(page, 'msg')) await page.keyboard.press('Enter');
    await calm(page);
    await idle(page);
    const view = await Q(page, () => { const r = document.getElementById('dun-cv').getBoundingClientRect(); return r.width >= 480 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
    check(view, 'the dungeon picture is big and on screen');
    await shot(page, 'desktop-dungeon');

    // real keys: face an open cell, then walk into it and back
    let p0 = await pos(page);
    await page.keyboard.press('KeyE');
    await idle(page);
    check(await Q(page, (d) => __wr.G.D.dir === (d + 1) % 4, p0.dir), 'E turns right');
    check(await Q(page, (t) => __wr.G.turn === t, p0.turn), 'turning is free (no turn passes)');
    await page.keyboard.press('KeyQ');
    await idle(page);
    const k = await openDir(page);
    // face north first, so the relative keys line up with DIRKEY
    for (let i = 0; i < 4 && (await pos(page)).dir !== 0; i++) { await page.keyboard.press('KeyQ'); await idle(page); }
    p0 = await pos(page);
    await page.keyboard.press(DIRKEY[k]);
    await idle(page);
    const p1 = await pos(page);
    check(Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) === 1 && p1.turn === p0.turn + 1, `${DIRKEY[k]} steps into the open cell and spends a turn`);
    // two presses in one glide: both are kept, in order
    await page.keyboard.press(DIRKEY[(k + 2) % 4]);
    await page.keyboard.press('KeyE');
    await idle(page);
    const p2 = await pos(page);
    check(p2.x === p0.x && p2.y === p0.y && p2.dir === 1, 'a step back and a turn pressed together both happen, in order');
    await page.keyboard.press('KeyQ');
    await idle(page);
    // Space, B and M
    const sw = await Q(page, () => __wr.seen.swing || 0);
    await page.keyboard.press('Space');
    await idle(page);
    check(await Q(page, (s) => (__wr.seen.swing || 0) === s + 1, sw), 'Space swings');
    await Q(page, () => { __wr.G.dragons[0].energy = 100; __wr.G.dragons[0].hunger = 90; });
    await page.keyboard.press('KeyB');
    await idle(page);
    check(await Q(page, () => __wr.seen.breath >= 1 && __wr.G.dragons[0].energy < 80), 'B: the dragon breathes');
    await page.keyboard.press('KeyM');
    await page.waitForTimeout(150);
    check(await Q(page, () => __wr.crawl.bigMap && document.getElementById('minimap').classList.contains('big')), 'M opens the big map');
    await shot(page, 'desktop-bigmap');
    await page.keyboard.press('KeyM');
    // a monster right in front: W attacks it
    await Q(page, () => {
        const D = __wr.G.D, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
        for (let k = 0; k < 4; k++) if (D.grid[(D.y + DY[k]) * D.n + D.x + DX[k]] !== '#') { D.dir = k; D.foes.push({ id: 'bt', type: 'mite', boss: false, x: D.x + DX[k], y: D.y + DY[k], hp: 40, max: 40, frozen: 0, awake: true, slow: 0 }); break; }
        __wr.G.dragons[0].hunger = 0;           // no help from the dragon
    });
    await page.waitForTimeout(300);
    await idle(page);
    await shot(page, 'desktop-monster');
    const hp0 = await Q(page, () => __wr.G.D.foes.find((f) => f.id === 'bt').hp);
    const where = await pos(page);
    await page.keyboard.press('KeyW');
    await idle(page);
    const after = await Q(page, () => ({ hp: __wr.G.D.foes.find((f) => f.id === 'bt')?.hp, x: __wr.G.D.x, y: __wr.G.D.y }));
    check(after.hp < hp0 && after.x === where.x && after.y === where.y, 'W into a monster attacks it and you stay put');
    await Q(page, () => { const D = __wr.G.D; D.foes = D.foes.filter((f) => f.id !== 'bt'); __wr.G.dragons[0].hunger = 80; });
    // back to the ladder and out with L
    await Q(page, () => { const D = __wr.G.D, up = D.items.find((i) => i.kind === 'up'); D.x = up.x; D.y = up.y; __wr.crawl.snap(D); __wr.G.run.bytes = 25; });
    await idle(page);
    check(await Q(page, () => !document.getElementById('btn-leave').disabled), 'on the ladder the ⬆ button lights up');
    await page.keyboard.press('KeyL');
    await until(page, () => __wr.layer === 'desk' && __wr.ui.top() === 'msg' && document.getElementById('msg-text').textContent.includes('25 KB'), 'L climbs out: back on the desktop with the trip\'s 25 KB');
    await page.keyboard.press('Escape');
    await until(page, () => !__wr.ui.anyScreen() && __wr.G.bytes >= 65, 'Escape answers the message; the KB are banked');

    // pause, settings, resume with Space
    await page.keyboard.press('Escape');
    await until(page, () => __wr.ui.top() === 'pause', 'Escape pauses');
    const tp = await Q(page, () => __wr.G.t);
    await page.waitForTimeout(400);
    check(await Q(page, (t) => __wr.G.t === t, tp), 'the desktop clock stops while paused');
    await mclick(page, '#pause-menu [data-act="settings"]');
    await until(page, () => __wr.ui.top() === 'settings' && getComputedStyle(document.getElementById('settings')).zIndex > getComputedStyle(document.getElementById('pause')).zIndex, 'Settings opens on top of Pause');
    await Q(page, () => document.getElementById('set-music').focus());
    await page.keyboard.press('Escape');
    await until(page, () => __wr.ui.top() === 'pause', 'Escape closes Settings even from a slider');
    await Q(page, () => document.querySelector('#pause-menu [data-act="resume"]').focus());
    await page.keyboard.press('Space');
    await until(page, () => !__wr.ui.anyScreen(), 'Space presses the focused Resume');

    // save & quit, continue
    const lv = await Q(page, () => { const d = __wr.G.dragons[0]; d.level = 4; d.xp = 3; return JSON.stringify(__wr.G.dragons[0]); });
    await Q(page, () => { __wr.G.events.length = 0; });
    await page.keyboard.press('Escape');
    await mclick(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __wr.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit: the title, with Continue');
    await mclick(page, '#title-menu [data-act="continue"]');
    await until(page, () => __wr.ui.top() === 'boot', 'Continue boots');
    await mclick(page, '#boot');
    await until(page, () => __wr.layer === 'desk', 'and lands on the desktop');
    check(await Q(page, (s) => { const a = JSON.parse(s), b = __wr.G.dragons[0]; return a.name === b.name && b.level === 4 && b.xp === 3; }, lv), 'the dragon is the one you left');

    // five hours away with PAINT.EXE: a welcome back and a drawing
    await Q(page, () => { __wr.G.apps.paint = 1; });
    await page.keyboard.press('Escape');
    await mclick(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __wr.mode === 'title', 'Save & Quit again');
    await Q(page, () => { const k = 'wyrm-rom.v1', s = JSON.parse(localStorage.getItem(k)); s.savedAt -= 5 * 3600 * 1000; localStorage.setItem(k, JSON.stringify(s)); });
    await page.reload();
    await page.waitForFunction(() => window.__wr && __wr.mode === 'title', null, { timeout: 30000 });
    await mclick(page, '#title-menu [data-act="continue"]');
    await mclick(page, '#boot');
    await until(page, () => __wr.ui.top() === 'msg' && document.getElementById('msg-text').textContent.includes('away 5 hours'), 'five hours later: "You were away 5 hours"');
    check(await Q(page, () => __wr.G.drawings.length === 1 && document.getElementById('msg-text').textContent.includes('drew you')), 'and the dragon drew you a picture');
    await mclick(page, '#msg-foot .primary');
    await until(page, () => __wr.ui.win?.kind === 'paint' && document.querySelector('#win-body canvas[data-seed]'), 'Look opens PAINT.EXE on the drawing');
    const inked = await Q(page, () => { const c = document.querySelector('#win-body canvas[data-seed]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200) n++; return n / (d.length / 4); });
    check(inked > 0.02, `the drawing has crayon on it (${(inked * 100).toFixed(1)}% inked)`);
    await shot(page, 'desktop-paint');
    await mclick(page, '#win-body [data-tab="canvas"]');
    await until(page, () => !!document.getElementById('paint-cv'), 'the canvas tab');
    const pc = await centre(page, '#paint-cv');
    await page.mouse.move(pc.x - 60, pc.y); await page.mouse.down(); await page.mouse.move(pc.x + 60, pc.y + 20, { steps: 8 }); await page.mouse.up();
    check(await Q(page, () => (localStorage.getItem('wyrm-rom.v1.paint') || '').startsWith('data:image/png')), 'a stroke on your canvas is saved under wyrm-rom.v1.paint');
    await page.keyboard.press('Escape');

    // a crash: the General Protection Fault box
    await Q(page, () => { __wr.enter(0); });
    while (await shown(page, 'msg')) await page.keyboard.press('Enter');
    await Q(page, () => { const G = __wr.G, D = G.D, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; G.user.hp = 1; G.run.bytes = 40; for (let k = 0; k < 4; k++) if (D.grid[(D.y + DY[k]) * D.n + D.x + DX[k]] !== '#') { D.foes.push({ id: 'k', type: 'knight', boss: false, x: D.x + DX[k], y: D.y + DY[k], hp: 99, max: 99, frozen: 0, awake: true, slow: 0 }); break; } });
    await idle(page);
    await page.keyboard.press('KeyX');
    await until(page, () => document.getElementById('msg').classList.contains('gpf') && __wr.ui.top() === 'msg', 'at 0 HP: a General Protection Fault box');
    check(await Q(page, () => document.getElementById('msg-text').textContent.includes('kept 20 KB') && __wr.layer === 'desk'), 'it says you kept half (20 KB), and you are back on the desktop');
    await shot(page, 'desktop-gpf');
    await page.keyboard.press('Enter');

    // the bot plays on through the real UI
    await Q(page, () => __wr.autoplay(true));
    await page.waitForTimeout(8000);
    await Q(page, () => __wr.autoplay(false));
    check(await Q(page, () => (__wr.seen.kill || 0) > 3 && (__wr.seen.enter || 0) >= 2), 'the bot plays on through the UI: trips, kills');
    // the end: everything but the last blow
    await Q(page, () => { __wr.ui.closeAll(); __wr.ff(80); });
    check(await Q(page, () => __wr.G.ended), 'fast-forwarding a whole game reaches the ending');
    await Q(page, async () => {
        const { makeFloor } = await import('./js/sim/dungeon.js');
        const G = __wr.G; G.ended = false; G.regions[4].beaten = 0; G.said.ending = 0;
        if (G.mode === 'dungeon') { G.mode = 'desktop'; G.D = null; G.run = null; }
        __wr.enter(4);
        G.D = makeFloor(77, 4, 4, { want: [] }); G.run.floor = 4;
        const D = G.D, boss = D.foes.find((f) => f.boss), DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
        D.foes = [boss]; boss.hp = 1; boss.awake = true;
        for (let k = 0; k < 4; k++) if (D.grid[(boss.y - DY[k]) * D.n + boss.x - DX[k]] !== '#') { D.x = boss.x - DX[k]; D.y = boss.y - DY[k]; D.dir = k; break; }
        __wr.crawl.snap(D);
    });
    while (await shown(page, 'msg')) await page.keyboard.press('Enter');
    await idle(page);
    await shot(page, 'desktop-boss');
    await page.keyboard.press('Space');
    await until(page, () => __wr.G.ended && __wr.ui.top() === 'msg', 'the Null Wyrm falls; Old Dot speaks');
    while (await shown(page, 'msg')) { await page.keyboard.press('Enter'); await page.waitForTimeout(60); }
    await idle(page);
    await page.keyboard.press('KeyW');
    await until(page, () => __wr.layer === 'desk', 'the exit takes you home');
    while (await shown(page, 'msg')) { await page.keyboard.press('Enter'); await page.waitForTimeout(80); }
    await until(page, () => __wr.ui.top() === 'ending', 'the ending sheet');
    await until(page, () => __wr.audio.music.name === 'ending', 'the ending music');
    await shot(page, 'desktop-ending');
    await mclick(page, '#end-done');
    await until(page, () => !__wr.ui.anyScreen() && __wr.layer === 'desk', 'Back to the desktop: the game goes on');
    check(await Q(page, () => __wr.audio.level() >= 0 && Object.keys(__wr.audio.played).length > 15), 'many different sounds played');
    check(await Q(page, () => (__wr.audio.played['vo:dot-ending'] || 0) >= 1), 'Old Dot\'s voice played');
    reportErrors('desktop');
}

// ======================================================================
async function phone(vp) {
    console.log(`\n== phone ${vp.width}×${vp.height} (touch)`);
    const page = await open(vp, { touch: true });
    check(await backLinkOk(page), '← Games link on top');
    await tap(page, '#title-menu [data-act="howto"]');
    await until(page, () => __wr.ui.top() === 'howto', 'How to Play opens on a tap');
    check(await pinned(page, '#howto .sheet'), 'How to Play keeps Got it on screen, however long it is');
    await tap(page, '#howto .sheet-foot .btn');
    await until(page, () => __wr.ui.top() === 'title', 'Got it closes it');
    await tap(page, '#title-menu [data-act="new"]');
    await until(page, () => __wr.ui.top() === 'boot', 'a tap starts a new game');
    await tap(page, '#boot');
    await until(page, () => __wr.ui.top() === 'msg', 'a tap skips the boot screen');
    await tap(page, '#msg-foot .primary');
    await until(page, () => !__wr.ui.anyScreen() && __wr.layer === 'desk', 'OK on a tap: the desktop');
    const d = await Q(page, () => ({ r: __wr.desk.dragonRect, area: __wr.ui.freeArea(), ih: innerHeight, noH: document.documentElement.scrollWidth <= innerWidth + 1 }));
    check(d.r && d.r.y >= d.area.y - 2 && d.r.y + d.r.h <= d.ih && d.noH, 'the dragon sits in the free space, on screen; no sideways scroll');
    const icons = await sized(page, ['#icons [data-open="lair"]', '#icons [data-region="0"]', '#btn-pause']);
    check(icons.every((x) => x.big && x.on && x.top), 'icons and ≡ are ≥ 44 px, on screen and uncovered');
    await shot(page, `phone-${vp.width}-desk`);
    // tapping the dragon pets it
    await Q(page, () => { __wr.G.dragons[0].petCd = 0; __wr.G.dragons[0].mood = 50; });
    const r = d.r;
    await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h * 0.6);
    await until(page, () => (__wr.seen.pet || 0) >= 1, 'tapping the dragon pets it');
    await tap(page, '#icons [data-open="lair"]');
    await until(page, () => __wr.ui.win?.kind === 'lair', 'tapping LAIR opens it');
    check(await pinned(page, '#win .sheet'), 'the window keeps Close pinned on screen with 2000 px of filler');
    await shot(page, `phone-${vp.width}-lair`);
    await tap(page, '#win .sheet-foot .btn');
    await until(page, () => !__wr.ui.anyScreen(), 'Close closes it');
    await tap(page, '#icons [data-region="0"]');
    await until(page, () => __wr.ui.win?.kind === 'region', 'tapping C:\\DOCS opens the folder');
    await tap(page, '#win-extra [data-act="enter"]');
    await until(page, () => __wr.layer === 'dun', 'Open: the dungeon');
    while (await shown(page, 'msg')) await tap(page, '#msg-foot .primary');
    await calm(page);
    await idle(page);
    const view = await Q(page, () => { const r = document.getElementById('dun-cv').getBoundingClientRect(); return { ok: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, w: r.width, h: r.height }; });
    check(view.ok && view.w >= Math.min(vp.width, vp.height) * 0.9, `the dungeon picture is on screen and big (${Math.round(view.w)}×${Math.round(view.h)})`);
    const deck = await sized(page, ['[data-dc="turnL"]', '[data-dc="fwd"]', '[data-dc="turnR"]', '[data-dc="left"]', '[data-dc="back"]', '[data-dc="right"]', '[data-dc="attack"]', '[data-dc="breath"]', '[data-dc="wait"]', '[data-dc="leave"]', '#btn-pause2']);
    const bad = deck.filter((x) => !(x.big && x.on && x.top));
    check(!bad.length, `every deck button is ≥ 44 px, on screen and uncovered${bad.length ? ': ' + bad.map((x) => x.s).join(' ') : ''}`);
    await shot(page, `phone-${vp.width}-dungeon`);
    // ▲ steps (face an open cell first with ↻), ↻ turns, the view's right third turns
    const k = await openDir(page);
    for (let i = 0; i < 4 && (await pos(page)).dir !== k; i++) { await tap(page, '[data-dc="turnR"]'); await idle(page); }
    check((await pos(page)).dir === k, 'tapping ↻ turns');
    const p0 = await pos(page);
    await tap(page, '[data-dc="fwd"]');
    await idle(page);
    const p1 = await pos(page);
    check(Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) === 1, 'tapping ▲ steps forward');
    const cv = await Q(page, () => { const r = document.getElementById('dun-cv').getBoundingClientRect(); return { x: r.left + r.width * 0.9, y: r.top + r.height / 2 }; });
    await page.touchscreen.tap(cv.x, cv.y);
    await idle(page);
    check((await pos(page)).dir === (p1.dir + 1) % 4, 'a tap on the right of the view turns right');
    await tap(page, '#btn-pause2');
    await until(page, () => __wr.ui.top() === 'pause', '≡ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => __wr.ui.top() === 'pause'), 'and stays paused after the finger lifts');
    await tap(page, '#pause-menu [data-act="resume"]');
    reportErrors(`phone ${vp.width}×${vp.height}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== storage blocked');
    const page = await open({ width: 1000, height: 700 }, { nostorage: true });
    check(await shown(page, 'title'), 'the title comes up with localStorage throwing');
    await mclick(page, '#title-menu [data-act="new"]');
    await mclick(page, '#boot');
    while (await shown(page, 'msg')) await page.keyboard.press('Enter');
    await until(page, () => __wr.layer === 'desk', 'a new game starts');
    await Q(page, () => __wr.enter(0));
    while (await shown(page, 'msg')) await page.keyboard.press('Enter');
    await Q(page, () => __wr.autoplay(true));
    await until(page, () => (__wr.seen.leave || 0) + (__wr.seen.crash || 0) >= 1, 'a whole dungeon trip plays', 60000);
    await Q(page, () => __wr.autoplay(false));
    check(await Q(page, () => !__wr.hasSave()), 'there is no save, and nothing broke');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone({ width: 390, height: 844 }); await phone({ width: 844, height: 390 }); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
}
if (browser) await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
