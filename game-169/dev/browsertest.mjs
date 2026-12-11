/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * desktop (1280×760): boots to the title with no errors, the ← Games link on top, every sound and picture loads →
 *   LAUNCH! plays the intro scene (Space moves it on, Skip ends it) → play with the HUD up → the arrow keys fly
 *   the ship, a mouse drag on the field moves it too → X sets off a bomb, C a full Supernova → Escape pauses and
 *   the game stops → Settings opens on top of Pause and Escape closes it from a slider → Space presses Resume → Save & Quit → Continue restores the game → a boss fight → Pip's radio call shows →
 *   losing the last ship shows Game Over and its scene → Continue flies on → the last boss falls → the ending
 *   scene → the victory sheet with no save left behind → back to the title.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: How to Play keeps Got it on screen however long
 *   it is, taps into play, the whole field is on screen, the Bomb, Nova and ❚❚ buttons are ≥ 44 px, on screen and
 *   uncovered, a finger dragged anywhere on the field moves the
 *   ship by the drag, a tap on Bomb sets one off, ❚❚ pauses and stays paused after the finger lifts.
 * nostorage: localStorage throws; the game still boots, plays and can't save.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8169          # from the REPO ROOT
 *   node game-169/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8169), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8169';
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
    page.on('requestfailed', (r) => {
        // music <audio> elements cancel their range requests when a track changes; that is not a failure
        if (r.url().includes('favicon') || (r.url().includes('/audio/music/') && /ABORTED/.test(r.failure()?.errorText || ''))) return;
        errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-169/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__ss && __ss.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const shown = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);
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
    const v = __ss.view;
    return {
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
        canvas: Math.abs(c.width - (vv?.width ?? innerWidth)) < 2 && Math.abs(c.height - (vv?.height ?? innerHeight)) < 2 && c.left === 0 && c.top === 0,
        field: v.ox >= -0.5 && v.oy >= -0.5 && v.ox + 360 * v.scale <= c.width + 0.5 && v.oy + 640 * v.scale <= c.height + 0.5,
        scale: v.scale,
    };
});
/** The ship's position in client px. */
const shipAt = (page) => Q(page, () => { const v = __ss.view, p = __ss.G.player; return { x: v.ox + p.x * v.scale, y: v.oy + p.y * v.scale, fx: p.x, fy: p.y }; });
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
/** Hold the ship out of harm's way while a test looks at something else. */
const safe = (page) => Q(page, () => { const G = __ss.G; G.player.inv = 3; G.player.shield = 2; G.lives = Math.max(G.lives, 3); });

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await shown(page, 'title'), 'the title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await Q(page, async () => { await document.fonts.ready; return document.fonts.check('32px Bangers') && document.fonts.check('16px Fredoka'); }), 'the comic fonts load');
    let L = await layout(page);
    check(L.noHScroll && L.canvas && L.field, 'no sideways scroll; the canvas fills the window and the whole field is on it');
    await shot(page, 'desktop-title');

    // a real mouse click: only a trusted gesture unlocks the sound
    const launch = await Q(page, () => { const r = document.querySelector('#title-menu [data-act="new"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(launch.x, launch.y);
    await until(page, () => __ss.mode === 'play' && __ss.ui.inScene() && !document.getElementById('scene').hidden, 'LAUNCH! starts the intro scene');
    await until(page, () => __ss.audio.ctx && __ss.audio.ctx.state === 'running', 'the click unlocked the sound');
    await until(page, () => __ss.audio.loaded >= 15 && __ss.audio.failed === 0, 'every sound effect loads');
    await until(page, () => document.getElementById('scene-text').textContent.length > 20, 'the first line types itself out');
    await shot(page, 'desktop-intro');
    const i0 = await Q(page, () => __ss.ui.scene.i);
    await page.keyboard.press('Space'); await page.waitForTimeout(80); await page.keyboard.press('Space');
    await until(page, (i) => __ss.ui.scene && __ss.ui.scene.i > i, 'Space finishes a line, then moves on', 10000, i0);
    await until(page, () => Object.keys(__ss.audio.played).some((k) => k.startsWith('vo:p_')), 'Pip speaks her lines');
    await click(page, '#scene-skip');
    await until(page, () => !__ss.ui.inScene() && document.getElementById('scene').hidden && !document.getElementById('hud').hidden, 'Skip ends the scene and play begins with the HUD up');
    await until(page, () => __ss.audio.musicPlaying && __ss.audio.musicPlaying(), 'the stage music plays', 15000);

    await safe(page);
    const a = await shipAt(page);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500); await page.keyboard.up('ArrowLeft');
    const b = await shipAt(page);
    check(b.fx < a.fx - 20, `the arrow keys fly the ship (${a.fx.toFixed(0)} → ${b.fx.toFixed(0)})`);
    await page.mouse.move(640, 400); await page.mouse.down();
    await page.mouse.move(700, 380, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(150);
    const c = await shipAt(page);
    check(c.fx - b.fx > 20, `a mouse drag on the field moves the ship (${b.fx.toFixed(0)} → ${c.fx.toFixed(0)})`);
    await until(page, () => __ss.G.stats.shots > 10 && __ss.G.pbullets.length > 0, 'the ship fires on its own');

    const bombs = await Q(page, () => __ss.G.bombs);
    await page.keyboard.press('KeyX');
    await until(page, (n) => __ss.G.bombs === n - 1 && __ss.seen.bomb >= 1, 'X sets off a bomb', 10000, bombs);
    await page.waitForTimeout(250);
    await shot(page, 'desktop-bomb');
    await Q(page, () => { __ss.G.nova = 100; });
    await page.keyboard.press('KeyC');
    await until(page, () => __ss.G.novaT > 0, 'C sets off a full Supernova');
    await page.waitForTimeout(400);
    await shot(page, 'desktop-nova');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __ss.G.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __ss.G.t === t, t0), 'the game stops while paused');
    // Settings from the pause menu sits on top of it, and Escape closes it even from a slider
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => { const b = document.querySelector('#settings [data-close]'); const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b; }, 'Settings opened from Pause sits on top of it');
    await Q(page, () => document.getElementById('set-music').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings with a slider focused, back to Pause');
    // a real Space on the focused Resume button presses it (and doesn't set off the Supernova)
    await Q(page, () => { __ss.G.novaT = 0; __ss.G.nova = 100; document.querySelector('#pause-menu [data-act="resume"]').focus(); });
    await page.keyboard.press('Space');
    await until(page, (t) => document.getElementById('pause').hidden && __ss.G.t > t, 'Space on the focused Resume carries on', 10000, t0);
    check(await Q(page, () => __ss.G.novaT === 0), 'and the Space that pressed it did not fire the Supernova');
    await Q(page, () => { __ss.G.nova = 0; });

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses again');
    const st = await Q(page, () => ({ t: __ss.G.t, score: __ss.G.score, wave: __ss.G.wave }));
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __ss.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await until(page, () => __ss.audio.music.name === 'title', 'the title music comes back');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (s) => __ss.mode === 'play' && !__ss.ui.inScene() && __ss.G.t >= s.t - 1e-6 && __ss.G.t < s.t + 5 && __ss.G.score >= s.score && __ss.G.wave === s.wave, 'Continue restores the game, with no scene replayed', 30000, st);

    // a boss: the warning, the boss's entrance and its scene, then the fight
    await Q(page, () => { __ss.jump(1, 'boss'); });
    await until(page, () => __ss.ui.inScene() && __ss.story.includes('boss1'), "the boss's scene plays when it arrives", 30000);
    await shot(page, 'desktop-boss-scene');
    await click(page, '#scene-skip');
    await until(page, () => __ss.G.phase === 'boss' && __ss.audio.music.name === 'boss', 'the fight is on, to the boss music', 30000);
    await Q(page, () => __ss.autoplay(true));
    await until(page, () => __ss.G.ebullets.length > 8, 'the boss fills the air with bullets', 30000);
    await shot(page, 'desktop-boss');
    // a radio call over the action
    await Q(page, () => { __ss.G.player.inv = 0; __ss.G.player.shield = 2; });
    await Q(page, () => { const p = __ss.G.player; __ss.G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, k: 0, r: 5, t: 1 }); });
    await until(page, () => !document.getElementById('comm').hidden && document.getElementById('comm-text').textContent.length > 4, "Pip's radio call shows when the ship is hit", 10000);
    await shot(page, 'desktop-comm');
    await Q(page, () => __ss.autoplay(false));

    // game over, its scene, and a continue
    await Q(page, () => { const G = __ss.G, p = G.player; G.lives = 1; p.shield = 0; p.inv = 0; for (let i = 0; i < 4; i++) G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, k: 0, r: 5, t: 1 }); });
    await until(page, () => __ss.G.over && __ss.mode === 'over', 'losing the last ship ends the game', 10000);
    await until(page, () => __ss.ui.inScene() && __ss.ui.scene.lines.some((l) => l.vo.startsWith('v_')), 'Vorgoth gloats in the game over scene', 15000);
    await click(page, '#scene-skip');
    await until(page, () => !document.getElementById('over').hidden, 'then the Game Over sheet', 10000);
    await shot(page, 'desktop-over');
    await click(page, '#over-continue');
    await until(page, () => __ss.mode === 'play' && !__ss.G.over && __ss.G.continues === 1 && __ss.G.lives === 3, 'Continue flies on with fresh ships', 10000);

    // the last boss falls: the ending
    await Q(page, () => { __ss.scenes(true); __ss.jump(4, 'boss'); __ss.G.player.inv = 99; });
    await until(page, () => __ss.ui.inScene(), "Vorgoth's scene plays", 30000);
    await click(page, '#scene-skip');
    await until(page, () => __ss.G.phase === 'boss', 'the last fight begins', 30000);
    await Q(page, () => { const b = __ss.G.enemies.find((e) => e.kind === 'boss'); b.hp = 1; __ss.G.player.inv = 99; __ss.autoplay(true); });
    await until(page, () => __ss.seen.bossdie >= 1, 'Vorgoth falls', 30000);
    await page.waitForTimeout(500);
    await shot(page, 'desktop-vorgoth-down');
    // the bossdown scene comes first, then the victory and the ending
    for (let i = 0; i < 3 && !(await Q(page, () => __ss.G.won)); i++) {
        await page.waitForFunction(() => __ss.ui.inScene() || __ss.G.won, null, { timeout: 30000 }).catch(() => {});
        if (await Q(page, () => __ss.ui.inScene() && !__ss.G.won)) await click(page, '#scene-skip');
    }
    await until(page, () => __ss.G.won && __ss.mode === 'victory', 'the sun is saved', 30000);
    await until(page, () => __ss.ui.inScene() && document.getElementById('scene-art').classList.contains('on'), 'the ending scene plays over its picture', 30000);
    await shot(page, 'desktop-ending');
    await click(page, '#scene-skip');
    await until(page, () => !document.getElementById('victory').hidden, 'the victory sheet shows', 10000);
    check(await Q(page, () => /Final score/.test(document.getElementById('victory-stats').textContent)), 'with the final stats');
    check(await Q(page, () => !__ss.hasSave()), 'a won game leaves no save behind');
    await shot(page, 'desktop-victory');
    await click(page, '#victory-home');
    await until(page, () => __ss.mode === 'title' && /Best:/.test(document.getElementById('best').textContent), 'back on the title, the best score shows', 10000);
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    // How to Play: its Got it button stays on screen, even with a long sheet scrolled to the end
    await tapSel('#title-menu [data-act="howto"]');
    await until(page, () => !document.getElementById('howto').hidden, 'How to Play opens');
    const footOk = await Q(page, () => {
        const sheet = document.querySelector('#howto .sheet'), b = document.querySelector('#howto [data-close]');
        const vis = () => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight && r.top >= 0 && (hit === b || b.contains(hit)); };
        const a = vis();
        const filler = document.createElement('div'); filler.style.height = '2000px'; sheet.insertBefore(filler, sheet.querySelector('.sheet-foot'));
        const c = vis(); sheet.scrollTop = 1e6; const d = vis();
        filler.remove();
        return a && c && d;
    });
    check(footOk, 'its Got it button stays on screen and on top, however long the sheet');
    await tapSel('#howto [data-close]');
    await until(page, () => document.getElementById('howto').hidden, 'Got it closes it');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __ss.ui.inScene(), 'a tap on LAUNCH! starts the intro');
    const i0 = await Q(page, () => __ss.ui.scene.i);
    await tapSel('#scene .scene-box'); await page.waitForTimeout(60); await tapSel('#scene .scene-box');
    await until(page, (i) => __ss.ui.scene && __ss.ui.scene.i > i, 'taps move the scene on', 10000, i0);
    await shot(page, `phone-${w}x${h}-scene`);
    await tapSel('#scene-skip');
    await until(page, () => !__ss.ui.inScene() && __ss.mode === 'play' && !document.getElementById('touch').hidden, 'Skip starts play with the touch deck up');
    await page.waitForTimeout(300);

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    check(L.field, `the whole field is on screen (scale ${L.scale.toFixed(2)})`);
    const sizes = await Q(page, () => ['#btn-bomb', '#btn-nova', '#btn-pause'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    const onTop = await Q(page, () => ['#btn-bomb', '#btn-nova', '#btn-pause'].every((s) => {
        const b = document.querySelector(s), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit === b || b.contains(hit);
    }));
    check(onTop, 'nothing covers the Bomb, Nova and ❚❚ buttons');

    // a finger anywhere on the field (not on the ship) drags it by the same amount, a little more
    await safe(page);
    const s0 = await shipAt(page);
    const fx = Math.min(w - 80, s0.x + 20), fy = Math.max(120, s0.y - 200);
    await touch('touchStart', fx, fy);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', fx - i * 8, fy - i * 6); await page.waitForTimeout(16); }
    await touch('touchEnd');
    await page.waitForTimeout(200);
    const s1 = await shipAt(page);
    const moved = { x: s1.x - s0.x, y: s1.y - s0.y };
    check(moved.x < -40 && moved.y < -30, `a finger dragged on the field flies the ship the same way (${moved.x.toFixed(0)}, ${moved.y.toFixed(0)} px for -64, -48)`);
    await until(page, () => __ss.G.stats.shots > 10, 'the ship fires on its own');

    const bombs = await Q(page, () => __ss.G.bombs);
    await tapSel('#btn-bomb');
    await until(page, (n) => __ss.G.bombs === n - 1, 'a tap on Bomb sets one off', 10000, bombs);
    await page.waitForTimeout(300);
    await shot(page, `phone-${w}x${h}`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await shot(page, `phone-${w}x${h}-pause`);
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');

    // a radio call must not cover the ship's lane or the controls
    await Q(page, () => { __ss.G.player.inv = 0; const p = __ss.G.player; __ss.G.ebullets.push({ x: p.x, y: p.y, vx: 0, vy: 0, k: 0, r: 5, t: 1 }); });
    await until(page, () => !document.getElementById('comm').hidden, 'a radio call shows', 10000);
    const commOk = await Q(page, () => {
        const c = document.getElementById('comm').getBoundingClientRect();
        const btns = ['#btn-bomb', '#btn-nova', '#btn-pause'].map((s) => document.querySelector(s).getBoundingClientRect());
        const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const v = __ss.view, field = { left: v.ox, right: v.ox + 360 * v.scale, top: v.oy + 90 * v.scale, bottom: v.oy + 640 * v.scale };
        // on a phone on its side there is room beside the field, and the panel must use it
        const wide = innerWidth / innerHeight >= 4 / 3;
        return c.left >= 0 && c.right <= innerWidth + 0.5 && !btns.some((b) => over(b, c)) && (!wide || !over(field, c));
    });
    check(commOk, 'the radio panel sits on screen, clear of the buttons (and beside the field when there is room)');
    await shot(page, `phone-${w}x${h}-comm`);
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await Q(page, () => __ss.scenes(false));
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __ss.mode === 'play', 'the game starts');
    await Q(page, () => __ss.ff(30));
    check(await Q(page, () => __ss.G.stats.kills > 0), 'and plays');
    check(await Q(page, () => __ss.save() === false), 'saving fails quietly');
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
