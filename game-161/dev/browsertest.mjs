/**
 * browsertest.mjs — the real game in Chromium (SwiftShader WebGL).
 *
 * Desktop 1280×760: boots with no errors, ← Games is on top → title → New Island →
 * a real click on a tile builds a hut → the gods panel → pause, Settings (Escape closes it) →
 * Save & Quit → Continue restores the island → Sandbox sheet → a sandbox island starts →
 * a game that ends shows the end screen.
 * Touch-only phones at 390×844 and 844×390: no sideways scroll, controls ≥ 44 px, the toolbar
 * is reachable, a drag pans the camera without building, a tap builds, the HUD buttons are
 * on top (nothing covers them).
 * With localStorage blocked the game still boots and plays.
 * Media: when assets/audio/manifest.json exists, every clip decodes.
 * Fails on any console error, page error, failed request or 4xx.
 *
 *   python3 -m http.server 8161                  # from the REPO ROOT
 *   node game-161/dev/browsertest.mjs            # ONLY=desktop|phones|storage|media
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8161';
const OUT = path.join(HERE, 'shots');
const ONLY = process.env.ONLY ?? '';
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
let browser = null;
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) { passes++; console.log('  ok  ', msg); } else { fails++; console.log('  FAIL', msg); } };
const run = (n) => !ONLY || ONLY.split(',').includes(n);

async function newPage(viewport, touch = false, opts = {}) {
    if (!browser) browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((blocked) => {
        if (blocked) { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); return; }
        try { localStorage.clear(); localStorage.setItem('little-caldera.v1.settings', JSON.stringify({ sfx: 0, music: 0, voice: 0 })); } catch { /* ignore */ }
    }, !!opts.blockStorage);
    const page = await ctx.newPage();
    if (PKG) {
        // three.js comes from a CDN in production; the harness serves the local copy.
        await page.route('https://unpkg.com/**', (route) => {
            const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-161/index.html?debug=1${opts.q || ''}`);
    await page.waitForFunction(() => window.__lc && __lc.mode === 'title', null, { timeout: 60000 });
    await page.waitForTimeout(1500); // SwiftShader compiles shaders on the first frames
    return { page, ctx };
}

const mode = (page) => page.evaluate(() => __lc.mode);
const waitMode = (page, m, timeout = 15000) => page.waitForFunction((m) => __lc.mode === m, m, { timeout }).then(() => true, () => false);
const until = (page, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);

function checkErrors(label) {
    ok(errors.length === 0, `${label}: no console errors, page errors, failed requests or 4xx${errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''}`);
    errors.length = 0;
}

/** A free GRASS tile near the volcano, away from the HUD, that the camera shows on screen. */
async function freeGrass(page) {
    return page.evaluate(() => {
        const G = __lc.G, n = G.n, c = (n / 2) | 0;
        let best = null, bd = 1e9;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const i = y * n + x;
            if ((G.t[i] !== 2 && G.t[i] !== 1) || G.bt[i]) continue;
            const p = __lc.tileXY(x, y);
            if (!p || p.x < 80 || p.x > innerWidth - 90 || p.y < (innerHeight < 500 ? 100 : 160) || p.y > innerHeight - (innerHeight < 500 ? 190 : 250)) continue;
            const d = Math.hypot(x - c, y - c);
            if (d < bd && d > 2) { bd = d; best = { x, y, px: p.x, py: p.y }; }
        }
        return best;
    });
}

// ===================================================================== desktop
if (run('desktop')) {
    console.log('\n== desktop 1280×760');
    const { page, ctx } = await newPage({ width: 1280, height: 760 });
    const link = await page.evaluate(() => {
        const a = document.getElementById('back-link'), r = a.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { href: a.getAttribute('href'), on: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight, top: top === a };
    });
    ok(link.href === '../index.html' && link.on && link.top, 'the ← Games link is on screen, on top, and points at the launcher');
    ok(await visible(page, '#title'), 'the title screen shows');
    await shot(page, 'desk-title');
    // How to play, Settings, Escape closes
    await page.click('#title-menu [data-act=howto]');
    ok(await visible(page, '#howto'), 'How to Play opens');
    await page.keyboard.press('Escape');
    ok(!(await visible(page, '#howto')), 'Escape closes it');
    await page.click('#title-menu [data-act=settings]');
    ok(await visible(page, '#settings'), 'Settings opens');
    await page.focus('#set-music');
    await page.keyboard.press('Escape');
    ok(!(await visible(page, '#settings')), 'Escape closes Settings even with a slider focused');
    // new island
    await page.click('#title-menu [data-act=new]');
    ok(await waitMode(page, 'play'), 'New Island starts play');
    // the tutorial: Ember's prologue opens by itself, then the first quest is on a card above the tools
    ok(await until(page, () => !document.getElementById('talk').hidden), 'the prologue opens on its own');
    ok((await page.textContent('#talk-name')) === 'Ember', 'the narrator is Ember');
    ok(!(await page.evaluate(() => document.querySelector('#talk-face img'))), 'Ember has no portrait file to fetch (a flame, not a 404)');
    await shot(page, 'desk-prologue');
    for (let i = 0; i < 6 && await visible(page, '#talk'); i++) await page.click('#talk-next');
    ok(!(await visible(page, '#talk')), 'the prologue ends after its last page');
    ok(await visible(page, '#quest') && (await page.textContent('#q-title')) === 'Raise the shore', 'the quest card shows the first quest');
    ok((await page.textContent('#q-prog')) === '0/3', 'with its progress, 0/3');
    ok(await until(page, () => !!__lc.hint), 'the map marks a tile to tap with the quest\'s tool selected');
    await page.evaluate(() => __lc.select('look'));
    ok(await until(page, () => document.querySelector('#toolbar .tool[data-tool=raise]').classList.contains('hint')), 'the quest\'s tool pulses in the toolbar when another is selected');
    await page.evaluate(() => __lc.select('raise'));
    // play the first quest by real taps on the marked tile, and get the achievement
    for (let i = 0; i < 3; i++) {
        const h = await page.evaluate(() => { const t = __lc.hint; return t ? { ...t, ...__lc.tileXY(t.x, t.y) } : null; });
        if (!h) break;
        await page.mouse.move(h.x, h.y);
        await page.mouse.click(h.x, h.y);
        await page.waitForTimeout(250);
    }
    ok(await until(page, () => !!__lc.G.q.done.shore), 'three taps on the marked tiles finish "Raise the shore"');
    ok(await until(page, () => !!document.querySelector('.toast.ach')), 'an achievement card pops up');
    ok((await page.textContent('#q-title')) === 'Sow a meadow', 'and the card moves on to the next quest');
    ok(await page.evaluate(() => !!JSON.parse(localStorage.getItem('little-caldera.meta.v1') || '{}').ach?.shore), 'the achievement is saved the moment it is earned');
    await page.click('#quest');
    ok(await visible(page, '#journal'), 'tapping the quest card opens the journal');
    ok(await page.evaluate(() => document.querySelectorAll('#journal-body .chap-block').length) >= 6, 'it lists five chapters and the bonus quests');
    await shot(page, 'desk-journal');
    await page.click('#tab-ach');
    ok(await page.evaluate(() => document.querySelectorAll('#journal-body .ach-card.got').length) >= 1, 'the achievements tab shows what you have earned');
    ok(await page.evaluate(() => document.querySelectorAll('#journal-body .ach-card').length) === 34, 'and every achievement there is (34)');
    await shot(page, 'desk-achievements');
    await page.keyboard.press('Escape');
    ok(!(await visible(page, '#journal')), 'Escape closes the journal');
    await page.evaluate(() => { __lc.G.pending.length = 0; __lc.ui.closeAll(); });
    await page.waitForTimeout(600);
    ok(await visible(page, '#toolbar'), 'the toolbar is there');
    ok(await page.evaluate(() => document.querySelectorAll('#toolbar .tool').length) >= 6, 'with tools to pick');
    // build a hut with real pointer events
    await page.evaluate(() => { __lc.G.res.wood = 50; __lc.G.res.lava = 50; });
    const spot = await freeGrass(page);
    ok(!!spot, 'a free buildable tile is on screen');
    const before = await page.evaluate(() => __lc.G.b.length);
    await page.evaluate(() => __lc.select('hut'));
    await page.mouse.move(spot.px, spot.py);
    await page.mouse.click(spot.px, spot.py);
    ok(await until(page, (b) => __lc.G.b.length === b + 1, before), `a click on tile ${spot.x},${spot.y} builds a hut`);
    await shot(page, 'desk-play');
    // the gods
    await page.click('#btn-gods');
    ok(await visible(page, '#gods'), 'the gods panel opens');
    ok(await page.evaluate(() => document.querySelectorAll('#gods-list .god').length) === 4, 'with four gods');
    await shot(page, 'desk-gods');
    await page.keyboard.press('Escape');
    ok(!(await visible(page, '#gods')), 'Escape closes it');
    // pause, save & quit, continue
    await page.click('#btn-pause');
    ok(await waitMode(page, 'play') && await visible(page, '#pause'), '❚❚ opens the pause menu');
    const tp = await page.evaluate(() => __lc.G.ticks);
    await page.waitForTimeout(700);
    ok(await page.evaluate((t) => __lc.G.ticks === t, tp), 'time stands still while paused');
    const bs = await page.evaluate(() => __lc.G.b.length);
    await page.click('#pause-menu [data-act=quit]');
    ok(await waitMode(page, 'title'), 'Save & Quit returns to the title');
    ok(await visible(page, '#btn-continue'), 'Continue is offered');
    await page.click('#btn-continue');
    ok(await waitMode(page, 'play'), 'Continue resumes');
    ok(await page.evaluate((b) => __lc.G.b.length === b, bs), 'and the island is as it was');
    // sandbox
    await page.evaluate(() => { __lc.ui.closeAll(); });
    await page.evaluate(() => __lc.G.pending.length = 0);
    // ending: force a win
    await page.evaluate(() => { const G = __lc.G; G.day = 31; });
    await page.evaluate(() => __lc.ff(30));
    ok(await until(page, () => __lc.mode === 'over' || __lc.G.over, null, 15000), 'reaching the end of the month ends the game');
    for (let k = 0; k < 6 && !(await visible(page, '#over')); k++) {
        if (await visible(page, '#talk')) await page.click('#talk-next'); // Ashmaw's last words
        await page.waitForTimeout(400);
    }
    ok(await visible(page, '#over'), 'the end screen shows after the rival has spoken');
    await shot(page, 'desk-over');
    await page.click('#over-home');
    ok(await waitMode(page, 'title'), 'Title returns to the title');
    await page.click('#btn-sandbox');
    ok(await visible(page, '#sandbox'), 'Sandbox opens');
    await shot(page, 'desk-sandbox');
    await page.fill('#sb-seed', '77');
    await page.click('#sb-start');
    ok(await waitMode(page, 'play'), 'Raise the island starts a sandbox island');
    ok(await page.evaluate(() => __lc.G.sandbox === true), 'and it is a sandbox');
    ok(!(await visible(page, '#quest')) && !(await visible(page, '#talk')), 'a sandbox island has no quest card and no speeches');
    checkErrors('desktop flow');
    await ctx.close();
}

// ===================================================================== phones
async function touchTap(page, cdp, x, y) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
}
async function touchDrag(page, cdp, x, y, dx, dy) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * k / 8, y: y + dy * k / 8, id: 1 }] }); await page.waitForTimeout(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
}
const center = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel);

if (run('phones')) {
    for (const [w, h, want] of [[390, 844, 'portrait'], [844, 390, 'landscape']]) {
        console.log(`\n== touch-only phone ${w}×${h} (${want})`);
        const { page, ctx } = await newPage({ width: w, height: h }, true);
        const cdp = await ctx.newCDPSession(page);
        const t = await page.evaluate(() => {
            const bad = [...document.querySelectorAll('#title .btn')].filter((b) => !b.hidden).filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length;
            return { bad, scroll: document.documentElement.scrollWidth <= innerWidth + 1 };
        });
        ok(t.scroll, 'nothing scrolls sideways');
        ok(t.bad === 0, 'title buttons are at least 44 px');
        await shot(page, `phone-${want}-title`);
        let c = await center(page, '#title-menu [data-act=new]');
        await touchTap(page, cdp, c.x, c.y);
        ok(await waitMode(page, 'play'), 'tapping New Island starts');
        await page.evaluate(() => { __lc.G.pending.length = 0; __lc.ui.closeAll(); });
        await page.waitForTimeout(600);
        const geo = await page.evaluate(() => {
            const sels = ['#btn-pause', '#btn-speed', '#btn-gods', '#btn-quests', '#quest', '#cam-left', '#cam-right', '#cam-in', '#cam-out', '#back-link'];
            const out = { small: [], covered: [], off: [] };
            for (const s of sels) {
                const e = document.querySelector(s), r = e.getBoundingClientRect();
                if (s !== '#back-link' && (r.width < 44 || r.height < 44)) out.small.push(s);
                if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.off.push(s);
                const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                if (!(top === e || e.contains(top))) out.covered.push(s);
            }
            const tb = document.getElementById('toolbar'), tr = tb.getBoundingClientRect();
            out.toolbar = { on: tr.left >= 0 && tr.right <= innerWidth && tr.bottom <= innerHeight, scrolls: tb.scrollWidth > tb.clientWidth };
            out.tools = [...document.querySelectorAll('#toolbar .tool')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length;
            out.hscroll = document.documentElement.scrollWidth > innerWidth + 1;
            return out;
        });
        ok(geo.small.length === 0, `HUD buttons are at least 44 px${geo.small.length ? ' — ' + geo.small : ''}`);
        ok(geo.off.length === 0, `HUD buttons are on screen${geo.off.length ? ' — ' + geo.off : ''}`);
        ok(geo.covered.length === 0, `nothing covers a HUD button${geo.covered.length ? ' — ' + geo.covered : ''}`);
        ok(geo.toolbar.on && geo.tools === 0, 'the toolbar is on screen with tools ≥ 44 px');
        ok(!geo.hscroll, 'the page does not scroll sideways in play');
        await shot(page, `phone-${want}-play`);
        // the toolbar scrolls by touch to its last tool
        if (geo.toolbar.scrolls) {
            await page.evaluate(() => { document.getElementById('toolbar').scrollLeft = 99999; });
            const last = await page.evaluate(() => { const e = [...document.querySelectorAll('#toolbar .tool')].pop(), r = e.getBoundingClientRect(); return r.right <= innerWidth + 1; });
            ok(last, 'the last tool can be scrolled into reach');
            await page.evaluate(() => { document.getElementById('toolbar').scrollLeft = 0; });
        }
        // a drag pans and builds nothing; a tap builds
        await page.evaluate(() => { __lc.G.res.wood = 50; __lc.G.res.lava = 50; __lc.select('hut'); });
        const b0 = await page.evaluate(() => __lc.G.b.length);
        const tg0 = await page.evaluate(() => __lc.view.cam.tx + ',' + __lc.view.cam.tz);
        const spot = await freeGrass(page);
        ok(!!spot, 'a free buildable tile is on screen');
        await touchDrag(page, cdp, spot.px, spot.py, 60, 40);
        ok(await page.evaluate((b) => __lc.G.b.length === b, b0), 'dragging does not build');
        ok(await page.evaluate((t) => (__lc.view.cam.tx + ',' + __lc.view.cam.tz) !== t, tg0), 'dragging pans the camera');
        await page.waitForTimeout(900);          // the camera eases toward where the drag left it; aim only once it has settled
        const spot2 = await freeGrass(page);
        await touchTap(page, cdp, spot2.px, spot2.py);
        const built = await until(page, (b) => __lc.G.b.length === b + 1, b0);
        const why = built ? '' : ' — ' + JSON.stringify(await page.evaluate(([x, y]) => ({ top: __lc.ui.top(), tool: __lc.tool, pend: __lc.G.pending.length, res: __lc.G.res, at: (document.elementFromPoint(x, y) || {}).id || (document.elementFromPoint(x, y) || {}).className, tile: __lc.view.pick(x, y) }), [spot2.px, spot2.py]));
        ok(built, 'a tap builds' + why);
        // HUD buttons answer touch
        c = await center(page, '#btn-gods');
        await touchTap(page, cdp, c.x, c.y);
        ok(await visible(page, '#gods'), 'the gods button answers a tap');
        const done = await page.evaluate(() => { const b = document.querySelector('#gods .sheet-foot .btn'); const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight && (top === b || b.contains(top)); });
        ok(done, 'the sheet\'s Close button is reachable');
        await page.keyboard.press('Escape');
        checkErrors(`phone ${w}×${h}`);
        await ctx.close();
    }
}

// ===================================================================== blocked storage
if (run('storage')) {
    console.log('\n== localStorage blocked');
    const { page, ctx } = await newPage({ width: 1280, height: 760 }, false, { blockStorage: true });
    ok(await mode(page) === 'title', 'boots to the title');
    await page.click('#title-menu [data-act=new]');
    ok(await waitMode(page, 'play'), 'and the game plays');
    await page.evaluate(() => __lc.ff(60));
    ok(await page.evaluate(() => __lc.G.ticks > 50), 'and runs');
    checkErrors('blocked storage');
    await ctx.close();
}

// ===================================================================== media
if (run('media')) {
    console.log('\n== generated media');
    const manifest = path.join(HERE, '../assets/audio/manifest.json');
    if (!fs.existsSync(manifest)) console.log('  (no assets/audio/manifest.json yet — synth fallbacks only)');
    else {
        const { page, ctx } = await newPage({ width: 1000, height: 700 });
        const res = await page.evaluate(async () => {
            const m = await (await fetch('assets/audio/manifest.json')).json();
            const ac = new (window.AudioContext || window.webkitAudioContext)();
            const bad = [], n = { sfx: 0, voice: 0, music: 0 };
            for (const group of ['sfx', 'voice', 'music']) {
                for (const [k, f] of Object.entries(m[group] || {})) {
                    const file = typeof f === 'string' ? f : f.file;
                    try {
                        const buf = await (await fetch('assets/audio/' + file)).arrayBuffer();
                        if (group === 'music') { const a = new Audio('assets/audio/' + file); await new Promise((ok, no) => { a.oncanplaythrough = ok; a.onerror = no; setTimeout(no, 8000); a.load(); }); }
                        else { const d = await ac.decodeAudioData(buf); if (!(d.duration > 0.05)) throw new Error('empty'); }
                        n[group]++;
                    } catch (e) { bad.push(`${group}/${k}`); }
                }
            }
            return { bad, n };
        });
        ok(res.bad.length === 0, `every clip decodes (${res.n.sfx} sfx, ${res.n.voice} voices, ${res.n.music} music)${res.bad.length ? ' — bad: ' + res.bad.join(' ') : ''}`);
        const art = ['sky', 'ocean', 'land', 'animals', 'rival'].filter((id) => !fs.existsSync(path.join(HERE, `../assets/art/${id}.webp`)));
        ok(art.length === 0, `god portraits exist${art.length ? ' — missing ' + art.join(' ') : ''}`);
        checkErrors('media');
        await ctx.close();
    }
}

if (browser) await browser.close();
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
