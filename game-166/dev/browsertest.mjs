/**
 * browsertest.mjs — Lanterns of the Deepwood in real Chromium.
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Game by
 *   click → Oakhaven → a villager's sheet opens and Escape closes it → Into the Deepwood → real
 *   key presses walk, swing (Space), dash (Shift) and cast (E) → Escape pauses and the sim stops
 *   → Resume → Save & Quit → Continue restores the floor → falling in battle shows the result
 *   sheet and brings you home → the satchel opens with I. No sideways scroll; the canvas fills
 *   the window.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: taps through the menus and
 *   Oakhaven, the touch deck appears in the Deepwood, the stick moves Pip, the buttons swing,
 *   dash and cast, every control is ≥ 44 px and on screen, a sheet opened by a tap stays open
 *   after the finger lifts, no sideways scroll, the canvas matches the visible viewport.
 *   Also a tap on the ground walks Wick there, nothing overlaps in a guardian fight, the skill tree and
 *   the title menu fit, and messages stay off the touch buttons.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8166          # from the REPO ROOT
 *   node game-166/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8166), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8166';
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
    await page.goto(`${BASE}/game-166/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__ld && __ld.mode === 'title', null, { timeout: 60000 });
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
const walked = (page) => Q(page, () => { const p = __ld.G.p; return { x: p.x, y: p.y }; });
const moved = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Put Wick a few tiles from a thing on this floor, with the floor revealed, and return where it is on screen. */
async function besideThing(page, kind) {
    const ok = await Q(page, async (kind) => {
        const G = __ld.G, m = G.run.map;
        const { blocked } = await import('./js/sim/world.js');
        const { W, T } = await import('./js/sim/dungeon.js');
        const all = kind === 'foe' ? G.run.foes.filter((f) => f.hp > 0 && !f.boss) : kind === 'chest' ? m.chests.filter((c) => !c.open) : kind === 'home' ? [m.homestone || m.waystone].filter(Boolean) : m.posts.filter((q) => !q.lit);
        // teleporting next to foes again and again must not end the run: full health, a long moment untouchable
        G.p.hp = G.st.maxHp; G.p.inv = 20;
        G.run.seen.fill(1);
        for (const o of all) for (let r = 2.5; r < 5; r += 0.5) for (let k = 0; k < 24; k++) {
            window.__thing = o;
            const a = k / 24 * Math.PI * 2, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
            if (m.tiles[Math.floor(y) * W + Math.floor(x)] !== T.FLOOR || blocked(m, x, y, 0.4)) continue;
            // the same side of any chasm: a path from here must reach it
            const { findPath } = await import('./js/sim/path.js');
            const sx = G.p.x, sy = G.p.y;
            G.p.x = x; G.p.y = y;
            const P = findPath(G, o.x, o.y);
            if (!P || Math.hypot(P.end.x - o.x, P.end.y - o.y) > 1.2) { G.p.x = sx; G.p.y = sy; continue; }
            // an order from the last click (chasing a foe) would walk Wick straight back: drop it
            __ld.mouse.cancel();
            // a foe standing over a chest or a post would take the click (a click on a foe fights it), a crowd
            // round the one being fought could end the run, and one wandering in could take the click: only the
            // target stays, and it stands still
            G.run.foes = kind === 'foe' ? [o] : [];
            if (kind === 'foe') { o.st = 'stun'; o.stT = 999; o.aware = false; }
            return true;
        }
        return false;
    }, kind);
    if (!ok) return null;
    await page.waitForTimeout(700);             // the camera eases onto Wick's new spot
    return Q(page, (kind) => { const o = window.__thing; return __ld.view.toScreen(o.x, o.y - (kind === 'foe' ? 0.35 : kind === 'post' ? 0.8 : 0)); }, kind);
}

async function mousePlay(page) {
    // the ground: a seen floor spot a few tiles off, with a clear way to it
    const g = await Q(page, async () => {
        const G = __ld.G, p = G.p, m = G.run.map;
        const { W, T } = await import('./js/sim/dungeon.js');
        const { clearWalk } = await import('./js/sim/path.js');
        for (let r = 4; r >= 2; r -= 0.5) for (let k = 0; k < 16; k++) {
            const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
            if (m.tiles[Math.floor(y) * W + Math.floor(x)] === T.FLOOR && G.run.seen[Math.floor(y) * W + Math.floor(x)] && clearWalk(m, p.x, p.y, x, y)) {
                const s = __ld.view.toScreen(x, y);
                return { x, y, sx: s.x, sy: s.y };
            }
        }
        return null;
    });
    check(!!g, 'a spot to walk to');
    if (g) {
        await page.mouse.click(g.sx, g.sy);
        await until(page, (g) => Math.hypot(__ld.G.p.x - g.x, __ld.G.p.y - g.y) < 0.6 && !__ld.mouse.order, 'a click on the ground walks Wick there', 30000, g);
    }
    const post = await besideThing(page, 'post');
    if (post) {
        await page.mouse.move(post.x, post.y);
        await until(page, () => document.getElementById('view').classList.contains('cur-use'), 'the pointer changes over a lantern post');
        await page.mouse.click(post.x, post.y);
        await until(page, () => window.__thing.lit, 'a click on a lantern post walks to it and lights it');
    } else console.log('  (no unlit post on this floor: skipped)');
    const chest = await besideThing(page, 'chest');
    if (chest) {
        await page.mouse.click(chest.x, chest.y);
        await until(page, () => window.__thing.open, 'a click on a chest walks to it and opens it');
    } else console.log('  (no chest within reach on this floor: skipped)');
    const foe = await besideThing(page, 'foe');
    if (foe) {
        const hp0 = await Q(page, () => window.__thing.hp);
        await page.mouse.move(foe.x, foe.y);
        await until(page, () => document.getElementById('view').classList.contains('cur-foe'), 'the pointer changes over a foe');
        await page.mouse.click(foe.x, foe.y);
        await until(page, (hp0) => window.__thing.hp < hp0 || window.__thing.hp <= 0, 'a click on a foe walks up to it and strikes', 30000, hp0);
    } else console.log('  (no foe on foot on this floor: skipped)');
    // a waystone asks before it ends the run: Stay (focused, or Escape) keeps Wick here; F asks again; Go home leaves
    const home = await besideThing(page, 'home');
    check(!!home, 'a waystone on the first floor');
    if (home) {
        await page.mouse.click(home.x, home.y);
        await until(page, () => !document.getElementById('leave').hidden && document.activeElement?.id === 'leave-no', 'a click on a waystone asks first, with Stay focused');
        await page.waitForTimeout(400);
        check(await Q(page, () => __ld.G.scene === 'dungeon'), 'and does not leave while it asks');
        await page.keyboard.press('Escape');
        await until(page, () => document.getElementById('leave').hidden && __ld.G.scene === 'dungeon', 'Escape (Stay) keeps Wick in the Deepwood');
        await Q(page, () => { const o = window.__thing; __ld.G.p.x = o.x + 0.9; __ld.G.p.y = o.y; });
        await page.waitForTimeout(200);
        await page.keyboard.press('KeyF');
        await until(page, () => !document.getElementById('leave').hidden, 'F at a waystone asks too');
        await click(page, '#leave-yes');
        await until(page, () => __ld.G.scene === 'village' && !document.getElementById('result').hidden, 'Go home takes Wick home');
        await click(page, '#result [data-close]');
        await until(page, () => document.getElementById('result').hidden, 'the result sheet closes');
        await click(page, '#v-go');
        await until(page, () => __ld.G.scene === 'dungeon', 'and back into the Deepwood');
        await page.waitForTimeout(500);
    }
    // potions: a click on one in the HUD drinks it; low health says how
    await Q(page, () => { __ld.G.meta.belt = ['red', 'blue']; __ld.G.p.hp = 8; __ld.G.p.inv = 20; });
    await until(page, () => document.querySelectorAll('#hud-belt .hud-pot').length === 2 && /Low on health/.test(document.getElementById('toasts').textContent), 'low health says how to drink a potion');
    await click(page, '#hud-belt .hud-pot[data-i="0"]');
    await until(page, () => __ld.G.meta.belt.join() === 'blue' && __ld.G.p.hp > 8, 'a click on a potion in the HUD drinks it');
    // a right-click casts toward the pointer
    const c0 = await Q(page, () => __ld.seen.cast || 0);
    await page.waitForTimeout(600);             // the spell cooldown from the E test above
    await page.mouse.click(640, 200, { button: 'right' });
    await until(page, (c0) => (__ld.seen.cast || 0) > c0, 'a right-click casts a spell', 30000, c0);
}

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
    await until(page, () => __ld.mode === 'play' && __ld.G.scene === 'village' && !document.getElementById('intro').hidden, 'New Game opens Oakhaven with the opening talk');
    await shot(page, 'desktop-intro');
    // Enter on the focused Next: the first press finishes the typing, the next moves on
    for (let k = 0; k < 20; k++) {
        if (await Q(page, () => document.getElementById('intro').hidden)) break;
        await page.keyboard.press('Enter');
        await page.waitForTimeout(60);
    }
    await until(page, () => document.getElementById('intro').hidden && __ld.G.meta.intro, 'Enter steps through the talk to the end');
    await until(page, () => !document.getElementById('quest').hidden && /First Light/.test(document.getElementById('quest').textContent), 'the first quest shows on the quest card');
    await click(page, '.spot[data-spot="fennick"]');
    await until(page, () => !document.getElementById('npc').hidden, 'clicking Fennick opens the apothecary sheet');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('npc').hidden, 'Escape closes it');
    await shot(page, 'desktop-village');

    await click(page, '#v-go');
    await until(page, () => __ld.G.scene === 'dungeon' && !document.getElementById('hud').hidden, 'Into the Deepwood starts a run and shows the HUD');

    // walk: whichever way the start room is open; the walk cycle steps through its frames on the way
    const p0 = await walked(page);
    const COL = { ArrowRight: 'hero_2_', ArrowLeft: 'hero_2_', ArrowDown: 'hero_0_', ArrowUp: 'hero_4_' };
    let steps = [], facing = '';
    for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
        // every frame drawn while the key is held (at fast=4 Wick crosses a room in a few frames, so polling misses them)
        await Q(page, () => {
            window.__frames = new Set();
            const rec = () => { if (!window.__frames) return; if (__ld.view.heroFrame) window.__frames.add(__ld.view.heroFrame); requestAnimationFrame(rec); };
            requestAnimationFrame(rec);
        });
        await page.keyboard.down(k);
        const ok = await page.waitForFunction((p) => Math.hypot(__ld.G.p.x - p.x, __ld.G.p.y - p.y) > 1, p0, { timeout: 8000, polling: 50 }).then(() => true, () => false);
        if (ok) await page.waitForTimeout(600);
        await page.keyboard.up(k);
        steps = await Q(page, () => { const s = [...window.__frames]; window.__frames = null; return s; });
        facing = k;
        if (ok) break;
    }
    check(moved(await walked(page), p0) > 1, 'held arrow keys walk Wick');
    check(steps.some((n) => n.startsWith(COL[facing]) && n.endsWith('<') === (facing === 'ArrowLeft')), `Wick faces the way he walks (${facing}: ${steps.join(' ')})`);
    check(new Set(steps.map((n) => n.replace('<', '').slice(-1))).size >= 2, `the walk cycle steps through its frames (${steps.join(' ')})`);
    // eight ways from five painted columns: the left-hand three are mirrored
    const eight = await Q(page, async () => {
        const p = __ld.G.p, out = [];
        for (let i = 0; i < 8; i++) {
            p.face = i * Math.PI / 4;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            out.push(__ld.view.heroFrame.replace(/_\d(<?)$/, '$1'));
        }
        return out;
    });
    check(eight.join(',') === 'hero_2,hero_1,hero_0,hero_1<,hero_2<,hero_3<,hero_4,hero_3', `Wick has eight facings (${eight.join(',')})`);

    await Q(page, () => {
        window.__frames = new Set();
        const rec = () => { if (!window.__frames) return; window.__frames.add(__ld.view.heroFrame); requestAnimationFrame(rec); };
        requestAnimationFrame(rec);
    });
    await page.keyboard.press('Space');
    await until(page, () => (__ld.seen.swing || 0) >= 1, 'Space swings (the press reaches a sim step)');
    await page.keyboard.press('Shift');
    await until(page, () => (__ld.seen.dash || 0) >= 1, 'Shift dashes');
    // a spell pressed mid-dash is dropped (as in 1.0), so wait for the dash to end first
    await until(page, () => __ld.G.p.dashT <= 0 && !__ld.G.p.air, 'the dash ends');
    await page.keyboard.press('KeyE');
    await until(page, () => (__ld.seen.cast || 0) >= 1, 'E casts a spell');
    await page.waitForTimeout(300);
    const acts = await Q(page, async () => {
        // the painted actions one by one, each held long enough to be drawn
        const p = __ld.G.p, v = __ld.view, out = [];
        for (const f of window.__frames) if (/^(slash|cast|leap)/.test(f)) out.push(f);
        window.__frames = null;
        return out;
    });
    check(['slash', 'leap', 'cast'].filter((n) => acts.some((f) => f.startsWith(n))).length >= 2, `Wick swings, leaps and casts in painted poses (${acts.join(' ')})`);
    check(await Q(page, () => !!(__ld.view.terrain && __ld.view.villageTall && __ld.view.act)), 'the stone, the upright Oakhaven and the poses are loaded');

    // the mouse: click the ground to walk there, click a post, a chest or a foe to go and use or fight it
    await mousePlay(page);
    // the foes walk with their own cycles (a stride frame is _0 or _2)
    const ff = await Q(page, () => [...__ld.view.foeFrames]);
    check(ff.some((n) => /_[0-4]_[02]$/.test(n)), `foes are drawn mid-stride as they move (${ff.slice(0, 8).join(' ')})`);

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __ld.G.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __ld.G.t === t, t0), 'the sim stops while paused');
    // a screen opened from Pause draws over it (they share a z-index, and How to Play comes first in the page)
    for (const s of ['howto', 'settings']) {
        await click(page, `#pause-menu [data-act="${s}"]`);
        await until(page, (s) => {
            const sheet = document.querySelector(`#${s} .sheet`);
            if (!sheet || document.getElementById(s).hidden) return false;
            const r = sheet.getBoundingClientRect();
            return sheet.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }, `${s === 'howto' ? 'How to Play' : 'Settings'} from Pause is on top of it`, 30000, s);
        await page.keyboard.press('Escape');
        await until(page, (s) => document.getElementById(s).hidden && !document.getElementById('pause').hidden, 'Escape goes back to Pause', 30000, s);
    }
    await click(page, '#pause-menu [data-act="resume"]');
    // wait for the sim to run again, not just for the screen to close: Resume flushes presses on its next frame
    await until(page, (t) => document.getElementById('pause').hidden && __ld.G.t > t, 'Resume closes the pause screen and the sim runs again', 30000, t0);

    await shot(page, 'desktop-play');
    await Q(page, () => __ld.ff(5));
    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    // what Continue must bring back: read once paused, so the live game can't move on before the save
    const snap = await Q(page, () => ({ floor: __ld.G.run && __ld.G.run.floor, kills: __ld.G.run && __ld.G.run.kills, scene: __ld.G.scene }));
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __ld.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    // New Game must not write over the saved game without asking
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('overwrite').hidden && /level \d/.test(document.getElementById('over-text').textContent) && document.activeElement?.id === 'over-no', 'New Game asks before writing over a save, with Keep my game focused');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('overwrite').hidden && __ld.mode === 'title', 'Escape keeps the game');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (s) => __ld.mode === 'play' && __ld.G.scene === s.scene && (!__ld.G.run || (__ld.G.run.floor === s.floor && __ld.G.run.kills === s.kills)),
        'Continue restores the saved game', 30000, snap);

    if (await Q(page, () => __ld.G.scene === 'village')) await click(page, '#v-go');
    await until(page, () => __ld.G.scene === 'dungeon', 'back in the Deepwood');
    // the blow that drops Wick to 0 is what ends a run (combat.js hurtP), so set both
    await Q(page, () => { __ld.G.p.hp = 0; __ld.G.run.dead = true; });
    await until(page, () => __ld.G.scene === 'village' && !document.getElementById('result').hidden, 'falling in battle carries Wick home and shows the result sheet');
    await shot(page, 'desktop-result');
    await click(page, '#result [data-close]');
    await until(page, () => document.getElementById('result').hidden && !document.getElementById('village').hidden, 'the result sheet closes onto Oakhaven');
    await Q(page, () => { __ld.G.meta.belt = ['red', 'blue']; });
    // the potion belt: shown in Oakhaven's top bar, which opens Fennick's brews with a Give back per potion
    await until(page, () => document.querySelectorAll('#v-belt .ico').length === __ld.G.meta.belt.length && __ld.G.meta.belt.length > 0, 'the top bar shows the potion belt');
    await click(page, '#v-belt');
    await until(page, () => !document.getElementById('npc').hidden && document.querySelectorAll('#npc-body [data-ret]').length === __ld.G.meta.belt.length, 'the belt opens Fennick with a Give back for each potion');
    const nb = await Q(page, () => __ld.G.meta.belt.length);
    await click(page, '#npc-body [data-ret="0"]');
    await until(page, (n) => __ld.G.meta.belt.length === n - 1 && document.querySelectorAll('#npc-body [data-ret]').length === n - 1, 'Give back takes the potion off the belt', 30000, nb);
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('npc').hidden, 'Escape closes Fennick');
    await page.keyboard.press('KeyI');
    await until(page, () => !document.getElementById('satchel').hidden, 'I opens the satchel');
    await click(page, '#bag-tabs [data-tab="potions"]');
    await until(page, () => /Potion belt/.test(document.getElementById('bag-body').textContent), 'the satchel has a Potions tab with the belt');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('satchel').hidden, 'Escape closes it');

    // a finished quest: the card says so, Pip's spot is marked, and the card takes you to Pip to hand it in
    const q0 = await Q(page, () => __ld.G.meta.quest.i);
    await Q(page, () => { const Q = __ld.G.meta.quest; Q.ready = true; Q.n = 1; });
    await until(page, () => document.getElementById('quest').classList.contains('ready') && document.querySelector('.spot.q-ready'), 'a finished quest marks the card and its giver');
    await click(page, '#quest');
    await until(page, () => !document.getElementById('npc').hidden && document.getElementById('nq-claim'), 'the quest card opens the giver with a Hand in button');
    const g0 = await Q(page, () => __ld.G.meta.gold);
    await page.keyboard.press('Enter');
    await until(page, ([i, g]) => __ld.G.meta.quest.i === i + 1 && __ld.G.meta.gold > g, 'Enter on Hand in pays the reward and moves to the next quest', 30000, [q0, g0]);
    await shot(page, 'desktop-handin');
    await page.keyboard.press('Escape');

    // the post-game: once the mist lifts, bounties, the Starwell and the Mistdeep
    await until(page, () => document.getElementById('npc').hidden, 'Escape closes the sheet');
    await Q(page, () => {
        const M = __ld.G.meta;
        Object.assign(M, { ended: true, beacons: 5, hearts: [true, true, true], gold: 5000 });
        Object.assign(M.quest, { i: 16, n: 0, ready: false, seen: false });
        M.mats.star = 30; M.stalls.cartographer = 1;
        for (let d = 1; d <= 4; d++) M.bossBeat[d] = 1;
        __ld.act({ type: 'talk', who: 'pip' });
    });
    await until(page, () => /Into the Mistdeep/.test(document.getElementById('quest').textContent), 'after the story, Pip offers the first bounty');
    await click(page, '.spot[data-spot="shrine"]');
    await until(page, () => !document.getElementById('shrine').hidden && document.querySelectorAll('#shrine-body [data-star]').length === 4, 'the Oak Shrine has the Starwell with four constellations');
    const s0 = await Q(page, () => __ld.G.meta.mats.star);
    await click(page, '#shrine-body [data-star="fox"]');
    await until(page, (s) => __ld.G.meta.stars.fox === 1 && __ld.G.meta.mats.star < s && /rank 1/.test(document.getElementById('shrine-body').textContent), 'Gaze buys a rank of The Fox with Starlight', 30000, s0);
    await shot(page, 'desktop-starwell');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('shrine').hidden, 'Escape closes the shrine');
    await Q(page, () => __ld.setOut(5));
    await until(page, () => __ld.G.scene === 'dungeon' && /Mistdeep 5/.test(document.getElementById('hud-floor').textContent), 'Pip sends Wick to Mistdeep 5');
    await until(page, () => !document.getElementById('hud-omens').hidden && document.querySelectorAll('#hud-omens .omen').length === __ld.G.run.omens.length && __ld.G.run.omens.length >= 1,
        "the floor's omens show under the purse");
    check(await Q(page, () => __ld.G.run.foes.some((f) => f.champ)), 'the Mistdeep floor has champions');
    await shot(page, 'desktop-mistdeep');

    // checkpoints: floor 10 says what is left; clearing it offers floor 11 at the next departure
    await Q(page, () => { __ld.G.run.pending = 'descend'; });
    await until(page, () => __ld.G.run?.floor === 9 && /Checkpoint: .*left/.test(document.getElementById('hud-omens').textContent), 'a checkpoint floor shows what is left to clear');
    await Q(page, () => {
        const R = __ld.G.run;
        for (const f of R.foes) f.hp = 0;
        R.foes = [];
        for (const c of R.map.chests) c.open = true;
        for (const q of R.map.posts) q.lit = true;
        __ld.G.p.inv = 99;
    });
    await until(page, () => __ld.G.meta.checkpoints.includes(9) && /Checkpoint cleared/.test(document.getElementById('hud-omens').textContent), 'clearing it marks the checkpoint cleared');
    await shot(page, 'desktop-checkpoint');
    await Q(page, () => { __ld.G.run.pending = 'home'; });
    await until(page, () => __ld.G.scene === 'village' && !document.getElementById('result').hidden, 'home again');
    await click(page, '#result [data-close]');
    await until(page, () => document.getElementById('result').hidden, 'the result sheet closes');
    await click(page, '#v-go');
    await until(page, () => !document.getElementById('depart').hidden && document.querySelector('#depart-body [data-f="10"]'), 'Into the Deepwood offers floor 11, below the cleared checkpoint');
    await shot(page, 'desktop-depart');
    await click(page, '#depart-body [data-f="10"]');
    await until(page, () => __ld.G.scene === 'dungeon' && __ld.G.run.floor === 10, 'and starts Wick there');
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
    const sizes = (sels) => Q(page, (ss) => ss.map((s) => {
        const e = document.querySelector(s);
        if (e.hidden) return { s: `${s} (hidden for now)`, ok: true };
        const r = e.getBoundingClientRect();
        // layout size, not the box: a sheet may still be scaling in as it opens
        return { s, ok: e.offsetWidth >= 44 && e.offsetHeight >= 44 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 };
    }), sels);

    check(await backLinkOk(page), '← Games link is on top');
    for (const z of await sizes(['#title-menu [data-act="new"]', '#title-menu [data-act="cloud"]'])) check(z.ok, `${z.s} is at least 44 px and on screen`);
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __ld.mode === 'play' && __ld.G.scene === 'village' && !document.getElementById('intro').hidden, 'a tap on New Game opens Oakhaven with the opening talk');
    for (const z of await sizes(['#intro-next', '#intro-skip'])) check(z.ok, `${z.s} is at least 44 px and on screen`);
    await tapSel('#intro-next');
    await until(page, () => __ld.ui.introI === 1 || (__ld.ui.typing && __ld.ui.typing.i >= __ld.ui.typing.text.length), 'a tap on Next moves the talk along');
    await shot(page, `phone-${w}x${h}-intro`);
    await tapSel('#intro-skip');
    await until(page, () => document.getElementById('intro').hidden && __ld.G.meta.intro && !document.getElementById('quest').hidden, 'Skip ends the talk and shows the quest card');
    for (const z of await sizes(['#quest', '#v-belt', '#v-menu', '#v-bag', '#v-go', '.spot[data-spot="fennick"]', '.spot[data-spot="brun"]', '.spot[data-spot="pip"]', '.spot[data-spot="beacons"]', '.spot[data-spot="shrine"]'])) check(z.ok, `${z.s} is at least 44 px and on screen`);

    await tapSel('.spot[data-spot="brun"]');
    await until(page, () => !document.getElementById('npc').hidden, 'a tap on Brun opens the forge sheet');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('npc').hidden), 'the sheet stays open after the finger lifts');
    await shot(page, `phone-${w}x${h}-npc`);
    await tapSel('#npc .sheet-foot [data-close]');
    await until(page, () => document.getElementById('npc').hidden, 'a tap on Close closes it');

    // the skill tree: every skill inside the sheet, none cut off at the side
    await Q(page, () => { __ld.G.meta.points = 2; __ld.ui.openSatchel(__ld.G, 'skills'); });
    check(await Q(page, () => { const n = [...document.querySelectorAll('#satchel .node')]; return n.length >= 18 && n.every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }); }), 'every skill fits the width of the screen');
    await Q(page, () => { __ld.ui.closeAll(); __ld.G.meta.points = 0; });

    await tapSel('#v-go');
    await until(page, () => __ld.G.scene === 'dungeon' && !document.getElementById('touch').hidden, 'a tap on Into the Deepwood starts a run with the touch deck');

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    for (const z of await sizes(['#t-atk', '#t-dash', '#t-cast', '#t-use', '#t-potion', '#t-swap', '#btn-pause', '#btn-bag', '#btn-map'])) check(z.ok, `${z.s} is at least 44 px and on screen`);

    // drag the stick with a real touch, trying each way out of the start room
    const zone = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.45, y: r.top + r.height * 0.55 }; });
    const p0 = await walked(page);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        await touch('touchStart', zone.x, zone.y);
        for (let i = 1; i <= 6; i++) await touch('touchMove', zone.x + dx * i * 10, zone.y + dy * i * 10);
        const ok = await page.waitForFunction((p) => Math.hypot(__ld.G.p.x - p.x, __ld.G.p.y - p.y) > 1, p0, { timeout: 8000, polling: 100 }).then(() => true, () => false);
        await touch('touchEnd', 0, 0);
        if (ok) break;
    }
    check(moved(await walked(page), p0) > 1, 'dragging the stick walks Wick');

    for (const [sel, ev, what] of [['#t-atk', 'swing', 'swings'], ['#t-dash', 'dash', 'dashes'], ['#t-cast', 'cast', 'casts']]) {
        const n = await Q(page, (e) => __ld.seen[e] || 0, ev);
        await tapSel(sel);
        await until(page, ([e, k]) => (__ld.seen[e] || 0) > k, `tapping ${sel} ${what}`, 30000, [ev, n]);
        await page.waitForTimeout(250);
    }
    await shot(page, `phone-${w}x${h}`);

    // a tap on the ground: Wick walks there. Once on the canvas, once inside the stick's half of the screen
    for (const side of ['right', 'left']) {
        const g = await Q(page, async (side) => {
            const G = __ld.G, p = G.p, m = G.run.map;
            G.run.foes = []; p.hp = G.st.maxHp; G.run.seen.fill(1); __ld.mouse.cancel();
            const { W, H, T } = await import('./js/sim/dungeon.js');
            const { clearWalk } = await import('./js/sim/path.js');
            const spots = [];
            for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (m.tiles[y * W + x] === T.FLOOR) spots.push([x + 0.5, y + 0.5]);
            spots.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
            for (const [sx, sy] of spots.slice(0, 300)) {
                p.x = sx; p.y = sy; m.props = m.props?.filter((q) => Math.hypot(q.x - sx, q.y - sy) > 6);
                __ld.view.snap?.();
                await new Promise((r) => setTimeout(r, 450));
                for (let k = 0; k < 60; k++) {
                    const a = k / 20 * Math.PI * 2, r = 1.6 + Math.floor(k / 20) * 0.7, x = sx + Math.cos(a) * r, y = sy + Math.sin(a) * r;
                    if (m.tiles[Math.floor(y) * W + Math.floor(x)] !== T.FLOOR || !clearWalk(m, sx, sy, x, y)) continue;
                    const s = __ld.view.toScreen(x, y), at = document.elementFromPoint(s.x, s.y)?.id;
                    const o = __ld.mouse.pick(G, x, y, true);
                    if (o.kind === 'go' && at === (side === 'left' ? 'stick-zone' : 'view')) return { x, y, sx: s.x, sy: s.y };
                }
            }
            return null;
        }, side);
        if (!check(!!g, `a spot to tap on the ${side}`)) continue;
        await page.touchscreen.tap(g.sx, g.sy);
        await until(page, (g) => Math.hypot(__ld.G.p.x - g.x, __ld.G.p.y - g.y) < 0.6, `a tap on the ground walks Wick there (${side === 'left' ? "on the stick's half" : 'on the open picture'})`, 30000, g);
    }

    // a guardian fight: its health bar, Wick's own bars, the buttons and the messages all keep apart
    await Q(page, () => { __ld.G.run.pending = 'descend'; });
    await until(page, () => __ld.G.run?.floor === 1, 'down to the guardian');
    await Q(page, () => {
        const G = __ld.G, a = G.run.map.rooms[G.run.map.exit];
        Object.assign(G.p, { x: a.x + a.w / 2, y: a.y + a.h - 2.5, hp: G.st.maxHp, inv: 60 });
    });
    await until(page, () => !document.getElementById('boss-bar').hidden, "the guardian's health bar shows");
    await Q(page, () => __ld.ui.toast('A message to look at, long enough to take two lines on a narrow phone', 9000));
    await page.waitForTimeout(500);
    const clash = await Q(page, () => {
        const box = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return e.hidden || !r.width ? null : r; };
        const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const out = [];
        for (const [a, bs] of [['#boss-bar', ['#hud-stats', '#hud-kit', '#btn-map', '#btn-bag', '#btn-pause', '#back-link']], ['#toasts', ['#t-atk', '#t-dash', '#t-cast', '#t-use', '#t-potion', '#hud-stats', '#boss-bar']], ['#hud-floor', ['#back-link', '#hud-stats', '#btn-map']]])
            for (const b of bs) if (hit(box(a), box(b))) out.push(`${a} × ${b}`);
        return out;
    });
    check(clash.length === 0, `nothing overlaps in a guardian fight${clash.length ? ': ' + clash.join(', ') : ''}`);
    await shot(page, `phone-${w}x${h}-guardian`);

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
    await until(page, () => __ld.mode === 'play', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __ld.ff(3));
    check(await Q(page, () => __ld.save() === false), 'saving fails quietly');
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
