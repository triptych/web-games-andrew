/**
 * browsertest.mjs — EBBTIDE in real Chromium (SwiftShader WebGL), with real keys, clicks and touches.
 *
 * desktop (1280×760): the title with no errors and no Continue; New Journey; Space advances the dialogue, Skip runs
 *   to the battle; Enter on the focused command acts and the battle moves on; Escape pauses and Resume returns; the
 *   whole prologue to the road; a real click on a travel option walks there; the Ebb: a card, Let it go, the memory
 *   card, Enter; the journal opens with J and closes with Escape; a camp kindness; a village restoration; Save & Quit
 *   then Continue restores the same place; the last battle's Let Go; the ending's credits. Music plays after a gesture.
 * phones (touch only, real touches) at 390×844 and 844×390: taps through the title and dialogue, the battle menu's
 *   buttons are ≥44 px, on screen and on top, a tap acts, the road's travel buttons and ❚❚ are tappable, no sideways
 *   scroll, the canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8157          # from the REPO ROOT
 *   node game-157/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8157), ONLY=desktop,phones,nostorage, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8157';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, q = '&fast=6&q=low' } = {}) {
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
            const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
            const file = path.join(PKG, rel);
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon') && !r.failure()?.errorText.includes('ERR_ABORTED')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-157/index.html?debug=1${q}`);
    await page.waitForFunction(() => window.__eb && __eb.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 60000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 150 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
/** Run the sim ahead with the bot until pred(G) (a string of JS taking g), skipping the animation. */
const ff = (page, pred, n = 3000) => Q(page, ([p, n]) => __eb.ff(n, new Function('g', 'return ' + p)), [pred, n]);
const settle = (page) => page.waitForFunction(() => !__eb.busy, null, { timeout: 60000, polling: 150 }).catch(() => {});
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
/** Every visible button in a container is ≥44 px, inside the viewport and the topmost element at its centre. */
const tappable = (page, sel) => Q(page, (s) => {
    const bad = [];
    for (const b of document.querySelectorAll(s)) {
        const r = b.getBoundingClientRect();
        if (!r.width) continue;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const top = document.elementFromPoint(cx, cy);
        if (r.height < 43.5 || r.width < 43.5) bad.push(`${b.textContent.trim().slice(0, 20)} ${r.width | 0}×${r.height | 0}`);
        else if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${b.textContent.trim().slice(0, 20)} off screen`);
        else if (!(top === b || b.contains(top))) bad.push(`${b.textContent.trim().slice(0, 20)} covered by ${top?.id || top?.className}`);
    }
    return bad;
}, sel);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden && document.getElementById('btn-continue').hidden), 'the title is up, with no Continue yet');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __eb.mode === 'play' && __eb.G.mode === 'scene' && !document.getElementById('dialogue').hidden, 'New Journey opens the prologue in the dialogue box');
    await until(page, () => document.getElementById('backdrop').classList.contains('on'), 'with the Citadel painted behind it');
    const key0 = await Q(page, () => JSON.stringify(__eb.G.scene.frames.map((f) => f.i)));
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await until(page, (k) => JSON.stringify(__eb.G.scene.frames.map((f) => f.i)) !== k, 'Space finishes the line and then moves the story on', 20000, key0);
    await click(page, '#btn-skip');
    await until(page, () => __eb.G.mode === 'battle' && __eb.showing === 'battle', 'Skip runs on to the battle with the Hollow King');
    await until(page, () => !document.getElementById('command').hidden, 'Corwen\'s command menu opens');
    await shot(page, 'desktop-battle');
    const tags = await Q(page, () => document.querySelectorAll('#anchors .foe-tag').length);
    check(tags === 1, 'the Hollow King has a Shell tag over him');
    // keyboard: the first command is focused; Enter attacks
    const r0 = await Q(page, () => __eb.G.stats.turns);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await until(page, (r) => __eb.G.stats.turns > r, 'Enter on the focused Attack acts', 30000, r0);
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    await click(page, '#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'Resume closes the pause screen');
    // Embers: E adds one when there is one to spend
    await until(page, () => !document.getElementById('command').hidden, 'the next turn comes back to the player', 60000);
    await page.keyboard.press('KeyE');
    check(await Q(page, () => +document.getElementById('boost-n').textContent >= 1), 'E puts an Ember on the next action');

    // the rest of the prologue: through the victory screen and the curse, to the gate's Ebb
    await ff(page, "g.mode === 'victory'");
    await until(page, () => !document.getElementById('victory').hidden, 'the victory screen lists who was restored');
    await shot(page, 'desktop-victory');
    await page.keyboard.press('Enter');
    await until(page, () => __eb.G.mode !== 'victory', 'Enter continues');
    await ff(page, "g.mode === 'ebb'");
    await until(page, () => !document.getElementById('ebb').hidden, 'the first Ebb asks what to let go of');
    check(await Q(page, () => document.querySelectorAll('#ebb-grid .card.locked').length === 3), 'the relics of friends not yet met are locked');
    await click(page, '#ebb-grid .card');
    await until(page, () => !document.getElementById('ebb-go').disabled, 'choosing a card enables Let it go');
    await shot(page, 'desktop-ebb');
    await click(page, '#ebb-go');
    await until(page, () => !document.getElementById('memory').hidden && document.querySelector('.memory-text').textContent.length > 40, 'the memory of what was lost is shown');
    await shot(page, 'desktop-memory');
    await Q(page, () => document.activeElement?.blur());
    await page.keyboard.press('Enter');
    await until(page, () => document.getElementById('memory').hidden, 'Enter lets it go');
    check(await Q(page, () => __eb.G.released.length === 1), 'and it is gone from what he holds');

    // the road: a real click on a travel option walks there
    await ff(page, "g.mode === 'map' && g.ch === 1 && g.node === 'p_camp'");
    await until(page, () => !document.getElementById('hud').hidden && document.querySelectorAll('#travel-opts .opt').length > 0, 'the road shows where Corwen can go');
    await shot(page, 'desktop-map');
    const opt = await Q(page, () => { const b = [...document.querySelectorAll('#travel-opts .opt')].find((x) => x.dataset.to === 'a_road'); const r = b?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (check(!!opt, 'the Charred Road is offered')) await page.mouse.click(opt.x, opt.y);
    await until(page, () => __eb.G.node === 'a_road', 'clicking it travels there');
    await until(page, () => __eb.G.mode === 'scene' && !document.getElementById('dialogue').hidden && __eb.showing === 'world', 'after the walk, chapter I opens with its scene', 60000);

    // the journal
    await settle(page);
    await page.keyboard.press('KeyJ');
    await until(page, () => !document.getElementById('journal').hidden, 'J opens the journal');
    await Q(page, () => document.querySelector('#journal-tabs [data-tab="lost"]').click());
    check(await Q(page, () => document.querySelectorAll('#journal-body .jentry .mem').length === 1), 'it remembers what was lost');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('journal').hidden, 'Escape closes it');

    // a camp kindness, a village restoration
    await ff(page, "g.mode === 'camp' && g.node === 'a_camp'");
    await until(page, () => !document.getElementById('camp').hidden, 'Hayloft Camp opens');
    const k = await Q(page, () => { const b = [...document.querySelectorAll('#camp-actions .opt')].find((x) => !x.classList.contains('lostk')); if (!b) return null; b.click(); return b.textContent; });
    if (check(!!k, 'a moment can be spent at the fire')) await until(page, () => __eb.G.mode === 'scene' && !document.getElementById('dialogue').hidden, 'and plays a little scene');
    await shot(page, 'desktop-camp');
    await ff(page, "g.mode === 'village'", 4000);
    await Q(page, () => { __eb.G.gratitude = 50; });
    await until(page, () => !document.getElementById('village').hidden, 'a village opens');
    const v0 = await Q(page, () => JSON.stringify(__eb.G.villages));
    await Q(page, () => document.querySelector('#village-list .btn.primary')?.click());
    await until(page, (v) => JSON.stringify(__eb.G.villages) !== v, 'Restore spends Gratitude and mends the place', 20000, v0);

    // save and continue
    await ff(page, "g.mode === 'map'", 200);
    await settle(page);
    const where = await Q(page, () => __eb.G.node);
    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __eb.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (w) => __eb.mode === 'play' && __eb.G.node === w, 'Continue restores the journey where it was', 30000, where);

    // the end: Let Go, then the credits
    await ff(page, "g.mode === 'battle' && g.battle.final && g.battle.actor === 'corwen'", 60000);
    await until(page, () => __eb.showing === 'battle' && !document.getElementById('command').hidden, 'the last battle: Corwen\'s turn');
    check(await Q(page, () => [...document.querySelectorAll('#cmd-list .opt')].some((b) => b.textContent.includes('Let Go'))), 'Let Go is offered');
    await shot(page, 'desktop-final');
    await ff(page, "g.mode === 'end'", 60000);
    await until(page, () => !document.getElementById('credits').hidden && document.getElementById('cg').classList.contains('on'), 'the ending shows the credits over the partner\'s illustration');
    await shot(page, 'desktop-end');
    check(await Q(page, () => __eb.audio.musicPlaying()), 'music is playing');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };
    check(await backLinkOk(page), '← Games link is on top');
    check(await tapSel('#title-menu [data-act="new"]'), 'New Journey can be tapped');
    await until(page, () => __eb.G?.mode === 'scene' && !document.getElementById('dialogue').hidden, 'a tap starts the journey');
    const i0 = await Q(page, () => __eb.G.scene.frames[0].i);
    await tapSel('.dlg-box'); await page.waitForTimeout(200); await tapSel('.dlg-box');
    await until(page, (i) => __eb.G.scene.frames[0].i > i, 'tapping the dialogue moves it on', 20000, i0);
    await shot(page, `phone-${w}x${h}-scene`);
    await tapSel('#btn-skip');
    await until(page, () => !document.getElementById('command').hidden, 'Skip reaches the battle menu');
    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    const bad = await tappable(page, '#cmd-list .opt, #cmd-boost .bbtn');
    check(!bad.length, `battle buttons are ≥44 px, on screen and on top${bad.length ? ': ' + bad.join(', ') : ''}`);
    await shot(page, `phone-${w}x${h}-battle`);
    const t0 = await Q(page, () => __eb.G.stats.turns);
    await tapSel('#cmd-list .opt');
    await until(page, (t) => __eb.G.stats.turns > t, 'tapping Attack acts', 30000, t0);
    // 1.0.1: with three foes in a column, 1.0.0's tags jumped between two spots from one frame to the next.
    await ff(page, "g.mode === 'battle' && g.battle.units.filter((u) => u.side === 'foe' && !u.ko).length >= 3");
    await until(page, () => !__eb.busy && !document.getElementById('command').hidden && document.querySelectorAll('.foe-tag').length >= 3, 'a battle with three foes');
    const tagRun = await Q(page, async () => {
        const rect = (t) => t.getBoundingClientRect();
        let moved = 0, overlaps = 0, last = null;
        for (let i = 0; i < 24; i++) {
            await new Promise((r) => requestAnimationFrame(r));
            const rs = [...document.querySelectorAll('.foe-tag')].map(rect);
            for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
                const ox = Math.min(rs[a].right, rs[b].right) - Math.max(rs[a].left, rs[b].left);
                const oy = Math.min(rs[a].bottom, rs[b].bottom) - Math.max(rs[a].top, rs[b].top);
                if (ox > 6 && oy > 6) overlaps++;
            }
            if (last) rs.forEach((r, k) => { if (last[k]) moved = Math.max(moved, Math.hypot(r.left - last[k].left, r.top - last[k].top)); });
            last = rs;
        }
        return { moved: Math.round(moved), overlaps };
    });
    check(tagRun.moved <= 6, `foe tags hold still between frames on an idle turn (largest step ${tagRun.moved} px)`);
    check(tagRun.overlaps === 0, `foe tags don't cover each other (${tagRun.overlaps} overlapping frames)`);
    await shot(page, `phone-${w}x${h}-tags`);
    await ff(page, "g.mode === 'map' && g.ch === 1");
    await until(page, () => !document.getElementById('hud').hidden && !__eb.busy, 'the road');
    await page.waitForTimeout(400);
    const bad2 = await tappable(page, '#travel-opts .opt, #btn-pause, #btn-journal');
    check(!bad2.length, `the road's buttons are tappable${bad2.length ? ': ' + bad2.join(', ') : ''}`);
    await shot(page, `phone-${w}x${h}-map`);
    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    await ff(page, "g.mode === 'ebb'");
    await until(page, () => !document.getElementById('ebb').hidden, 'an Ebb');
    const bad3 = await tappable(page, '#ebb .sheet-foot .btn');
    check(!bad3.length, `Let it go stays on screen and on top${bad3.length ? ': ' + bad3.join(', ') : ''}`);
    await shot(page, `phone-${w}x${h}-ebb`);
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __eb.mode === 'play', 'boots and starts a journey with localStorage throwing');
    await ff(page, "g.mode === 'map'");
    check(await Q(page, () => __eb.save() === false), 'saving fails quietly');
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
