/**
 * browsertest.mjs — WORLDBREAK in real Chromium.
 *
 * desktop (1280×720): boot to the title with no errors, the ← Games link → Versus by click →
 *   character select keeps focus off its buttons (Enter picks, never presses Back) → three picks
 *   by keys → a stage → the VS splash → the fight. Real keys walk (D) and attack (J), Escape
 *   pauses and the sim stops, Resume, U tags the next fighter in, the CPU finishing the match
 *   shows the result sheet, and Title goes back. Story: Chapter 1's scene steps with Enter and
 *   skips with Escape into its fight; Quit to Title from Pause. How to Play and Settings open
 *   and close with Escape. No sideways scroll; the canvas fills the window.
 * phones (touch only, real CDP touches) at 844×390 and 390×844: taps through Versus, select and
 *   the stages, the touch deck appears in the fight, the stick walks, L attacks, every control
 *   is ≥ 44 px and on screen, no sideways scroll, the canvas matches the visible viewport.
 * nostorage: localStorage throws; the game still boots and fights.
 * Fails on any console error, page error or failed request.
 *
 *   node game-167/dev/browsertest.mjs                     # serves the repo from disk itself
 *   BASE=http://127.0.0.1:8167 node game-167/dev/browsertest.mjs   # or a static server at the repo root
 *
 * poses: every pose atlas loads and fits its meta; a bot fight shows the frames; a heavy attack draws the punch.
 * trainer: Title → Trainer → pick → J passes the first lesson (saved), ‹ › step, a full clear shows the
 *   result and the title count; on a portrait phone the panel sits between the bars and the touch deck.
 * tutorial: a brand-new player's Story starts the tutorial, and real keys pass every lesson (D, A, W, S,
 *   D-D dash, A-A backdash, blocking the sparring partner high and low, J K L, U throw, I super, O tag,
 *   ; assist), naming the keys as they go; TUTORIAL CLEAR continues to Story and is saved. A second new
 *   player skips it from Arcade and lands in Arcade's select. Every other section plays as a returning player.
 *
 * Env: BASE, ONLY=desktop,phones,poses,trainer,tutorial,nostorage.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const BASE = process.env.BASE || 'http://wb.local';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
};

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, fresh = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    if (!process.env.BASE) {
        // no server: answer every request from the repo on disk
        await ctx.route('http://wb.local/**', async (r) => {
            let p = decodeURIComponent(new URL(r.request().url()).pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = path.join(ROOT, p);
            if (!file.startsWith(ROOT) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
            r.fulfill({ status: 200, contentType: TYPES[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(file) });
        });
    }
    await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    // a clean save each time; one that has done the tutorial unless `fresh` (a brand-new player)
    await ctx.addInitScript(([ns, fr]) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); if (!fr) localStorage.setItem('worldbreak-garden.v1', JSON.stringify({ v: 1, tutorial: true })); } catch { /* */ }
    }, [nostorage, fresh]);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-167/index.html?debug=1&fast=3`);
    await page.waitForFunction(() => window.__wb && !document.getElementById('title').hidden, null, { timeout: 30000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `bt-${name}.png`) });
const until = (page, fn, msg, timeout = 20000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 50 }).then(() => check(true, msg), () => check(false, msg));
const visible = (page, id) => Q(page, (i) => { const e = document.getElementById(i); return !!e && !e.hidden && e.getClientRects().length > 0; }, id);
const noSideScroll = (page) => Q(page, () => document.documentElement.scrollWidth <= window.innerWidth + 1);
const canvasFits = (page) => Q(page, () => {
    const c = document.getElementById('view').getBoundingClientRect();
    const vw = window.visualViewport?.width || innerWidth, vh = window.visualViewport?.height || innerHeight;
    return Math.abs(c.width - vw) < 2 && Math.abs(c.height - vh) < 2;
});
const errCheck = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests${errors.length ? '\n    ' + errors.join('\n    ') : ''}`); errors = []; };
const p1x = (page) => Q(page, () => __wb.point(0).x);

// ------------------------------------------------------------------ desktop
if (want('desktop')) {
    console.log('\n== desktop 1280×720');
    const page = await open({ width: 1280, height: 720 });
    check(await Q(page, () => document.getElementById('back-link')?.getAttribute('href') === '../index.html'), 'the ← Games link goes to the collection');
    check(/\d+\.\d+\.\d+/.test(await Q(page, () => document.getElementById('version').textContent)), 'the title shows the version');
    check(await noSideScroll(page), 'no sideways scroll on the title');
    await shot(page, 'title');

    await page.click('#title-menu [data-act="versus"]');
    await until(page, () => !document.getElementById('versus').hidden, 'Versus opens its setup sheet');
    await page.click('#versus [data-act="go"]');
    await until(page, () => !document.getElementById('select').hidden && document.getElementById('versus').hidden, 'Choose Fighters opens character select');
    check(await Q(page, () => document.activeElement === document.body || !document.activeElement || document.activeElement.tagName !== 'BUTTON'), 'no button in character select holds focus');
    for (const k of ['ArrowRight', 'Enter', 'ArrowRight', 'Enter', 'ArrowDown', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(80); }
    await shot(page, 'select');
    await until(page, () => !document.getElementById('stages').hidden, 'three picks by keys lead to the stage choice');
    await page.click('#stage-grid .stage-card:nth-child(2)');
    await until(page, () => !document.getElementById('vs').hidden, 'a stage card shows the VS splash');
    await until(page, () => __wb.mode === 'fight' && __wb.G && __wb.G.phase === 'fight', 'the fight starts', 30000);
    check(await canvasFits(page), 'the canvas fills the window');

    await Q(page, () => { __wb.run.bots[1] = null; });   // an idle opponent, so nothing pushes P1 around
    const x0 = await p1x(page);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(450); await page.keyboard.up('KeyD');
    check((await p1x(page)) > x0 + 10, 'holding D walks forward');
    const sw = await Q(page, () => __wb.seen.swing || 0);
    await page.keyboard.press('KeyJ');
    await until(page, (n) => (__wb.seen.swing || 0) > n, 'J swings a light attack', 5000, sw);
    await shot(page, 'fight');

    {   // latency: display frames from a key press to the attack pose on screen
        await until(page, () => { const P = __wb.point(0); return P.st === 'idle' && P.y === 0; }, 'the fighter is back at rest', 5000);
        const r = await Q(page, () => new Promise((res) => {
            let n = 0;
            const P = () => __wb.point(0);
            const tick = () => {
                n++;
                const p = P();
                if (p.st === 'attack' && (__wb.view.shown?.[p.id] ?? -1) >= 0) return res({ frames: n, t: p.t });
                if (n > 30) return res({ frames: n, st: p.st });
                requestAnimationFrame(tick);
            };
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'j', bubbles: true }));
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ', key: 'j', bubbles: true }));
            requestAnimationFrame(tick);
        }));
        check(r.frames <= 2, `a press shows its attack pose within 2 display frames (${r.frames})`);
    }

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __wb.G.tick);
    await page.waitForTimeout(400);
    check((await Q(page, () => __wb.G.tick)) === t0, 'the sim stops while paused');
    await page.click('#pause-menu [data-act="resume"]');
    await until(page, (t) => __wb.G.tick > t, 'Resume runs it again', 5000, t0);

    const tags = await Q(page, () => __wb.seen.tag || 0);
    for (let i = 0; i < 12 && (await Q(page, () => __wb.seen.tag || 0)) === tags; i++) { await page.keyboard.press('KeyO'); await page.waitForTimeout(250); }
    check((await Q(page, () => __wb.seen.tag || 0)) > tags, 'O tags the next teammate in');

    await Q(page, () => { __wb.autoplay(8); __wb.run.bots[1] = __wb.run.bots[0]; __wb.ff(600); });
    await until(page, () => !document.getElementById('result').hidden, 'the match ends on the result sheet', 15000);
    await shot(page, 'result');
    await Q(page, () => [...document.querySelectorAll('#result-menu button')].find((b) => b.textContent === 'Title').click());
    await until(page, () => !document.getElementById('title').hidden, 'Title goes back to the title');

    // story: the scene steps and skips into the chapter's fight
    await page.click('#title-menu [data-act="story"]');
    await until(page, () => !document.getElementById('chapters').hidden, 'Story opens the chapter list');
    await page.click('#ch-play');
    await until(page, () => !document.getElementById('scene').hidden, 'Play opens the chapter scene');
    const line = () => Q(page, () => document.querySelector('#scene').textContent);
    const l0 = await line();
    await page.waitForTimeout(600);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    check((await line()) !== l0, 'Enter steps the scene on');
    // step to the first spoken line: the speaker's portrait must show their face, not an empty frame
    for (let i = 0; i < 10 && (await Q(page, () => document.getElementById('scene-face').classList.contains('none'))); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(350); }
    check(await Q(page, () => {
        const e = document.getElementById('scene-face');
        return !e.classList.contains('none') && getComputedStyle(e).backgroundImage.includes('heads.webp');
    }), 'a spoken line shows the speaker\'s portrait');
    // Chapter 1 is the prologue and then the chapter's own scene: Escape skips each
    for (let i = 0; i < 4 && (await visible(page, 'scene')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight', 'Escape skips the scenes into the chapter fight', 30000);
    await shot(page, 'story');
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses the story fight');
    await page.click('#pause-menu [data-act="quit"]');
    await until(page, () => !document.getElementById('title').hidden && __wb.mode !== 'fight', 'Quit to Title leaves the fight');

    for (const id of ['howto', 'settings']) {
        await page.click(`#title-menu [data-act="${id}"]`);
        await until(page, (i) => !document.getElementById(i).hidden, `${id} opens`, 5000, id);
        await page.keyboard.press('Escape');
        await until(page, (i) => document.getElementById(i).hidden, `Escape closes ${id}`, 5000, id);
    }
    check(await noSideScroll(page), 'no sideways scroll');
    errCheck('desktop');
}

// ------------------------------------------------------------------ phones
if (want('phones')) {
    for (const [w, h] of [[844, 390], [390, 844]]) {
        console.log(`\n== phone ${w}×${h} (touch only)`);
        const page = await open({ width: w, height: h }, { touch: true });
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        const tap = async (sel) => {
            const r = await Q(page, (s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, sel);
            if (!r) return check(false, `tap target ${sel} exists`);
            await page.touchscreen.tap(r.x, r.y);
            await page.waitForTimeout(120);
            return true;
        };
        await tap('#title-menu [data-act="versus"]');
        await until(page, () => !document.getElementById('versus').hidden, 'a tap opens Versus');
        await tap('#versus [data-act="go"]');
        await until(page, () => !document.getElementById('select').hidden, 'a tap opens character select');
        for (const n of [3, 4, 5]) { await tap(`#sel-grid .tile:nth-child(${n})`); await tap(`#sel-grid .tile:nth-child(${n})`); }
        await until(page, () => !document.getElementById('stages').hidden, 'taps pick a team (first tap points, second picks)');
        await tap('#stage-grid .stage-card:nth-child(3)');
        await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight', 'a tap on a stage starts the fight', 30000);
        await until(page, () => !document.getElementById('touch').hidden, 'the touch deck is up in the fight');
        const ctrls = await Q(page, () => [...document.querySelectorAll('#touch .tbtn, #btn-pause')].map((e) => {
            const b = e.getBoundingClientRect();
            return { id: e.id, ok: b.width >= 44 && b.height >= 44 && b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight };
        }));
        check(ctrls.length >= 7 && ctrls.every((c) => c.ok), `every touch control is ≥ 44 px and on screen${ctrls.filter((c) => !c.ok).map((c) => ' ' + c.id).join('')}`);
        check(await canvasFits(page), 'the canvas matches the visible viewport');
        check(await noSideScroll(page), 'no sideways scroll');

        const zone = await Q(page, () => { const b = document.getElementById('stick-zone').getBoundingClientRect(); return { x: b.x + Math.min(90, b.width / 2), y: b.y + b.height * 0.6 }; });
        await Q(page, () => { __wb.run.bots[1] = null; });
        const x0 = await p1x(page);
        await touch('touchStart', zone.x, zone.y);
        for (let i = 1; i <= 6; i++) { await touch('touchMove', zone.x + i * 10, zone.y); await page.waitForTimeout(30); }
        await page.waitForTimeout(450);
        await touch('touchEnd', 0, 0);
        check((await p1x(page)) > x0 + 10, 'the stick walks forward');
        const sw = await Q(page, () => __wb.seen.swing || 0);
        await tap('#t-L');
        await until(page, (n) => (__wb.seen.swing || 0) > n, 'the L button attacks', 5000, sw);
        // every fighter, backed into either corner, stays whole on screen (the camera once stopped short
        // of the wall, so a cornered fighter's back leg or weapon was drawn past the edge)
        const cut = await Q(page, async () => {
            const { SPRITES } = await import('./js/view/spritemeta.js');
            const { G, view } = __wb, A = G.teams[0].f.find((f) => f.field === 'point'), B = G.teams[1].f.find((f) => f.field === 'point');
            const keep = { ak: A.key, ax: A.x, af: A.face, bk: B.key, bx: B.x, bf: B.face };
            const bad = [];
            const keys = Object.keys(SPRITES);
            for (const k of keys) for (const side of [-1, 1]) {
                A.key = k; A.x = side * 700; A.face = -side; B.x = side * 450; B.face = side;
                view.snapCam(); view.updateCam(G, 1);
                const [l, r] = view.extent(A);
                if (view.sx(l) < -1 || view.sx(r) > view.w + 1) bad.push(`${k}@${side < 0 ? 'left' : 'right'}`);
            }
            Object.assign(A, { key: keep.ak, x: keep.ax, face: keep.af }); Object.assign(B, { key: keep.bk, x: keep.bx, face: keep.bf });
            view.snapCam();
            return { n: keys.length, bad };
        });
        check(cut.n >= 160 && !cut.bad.length, `a cornered fighter stays on screen (${cut.n} fighters; cut: ${cut.bad.slice(0, 6).join(' ') || 'none'})`);
        await shot(page, `phone-${w}x${h}`);
        errCheck(`phone ${w}×${h}`);
    }
}

// ------------------------------------------------------------------ poses
if (want('poses')) {
    console.log('\n== poses');
    const page = await open({ width: 1280, height: 720 });
    // every pose atlas decodes, and every frame rectangle lies inside it
    const atl = await Q(page, async () => {
        const { POSES } = await import('./js/view/posemeta.js');
        const bad = [];
        await Promise.all(Object.entries(POSES).map(([k, rects]) => new Promise((res) => {
            const im = new Image();
            im.onload = () => { if (rects.length !== 5 || rects.some(([x, y, w, h]) => x + w > im.naturalWidth || y + h > im.naturalHeight)) bad.push(k); res(); };
            im.onerror = () => { bad.push(k + ' (no file)'); res(); };
            im.src = `art/fighters/poses/${k}.webp`;
        })));
        return { n: Object.keys(POSES).length, bad };
    });
    check(atl.n >= 160 && !atl.bad.length, `${atl.n} pose atlases load and hold their five frames${atl.bad.length ? ': ' + atl.bad.join(' ') : ''}`);
    // a bot fight shows the frames: punch or kick, special, guard and hurt all come up
    await Q(page, () => { __wb.fight([['c001', 'c021', 'c137'], ['c089', 'c014', 'c048']], { stage: 'neon', bot: 7 }); });
    await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight', 'a bot fight starts', 30000);
    const seen = await Q(page, () => new Promise((res) => {
        const got = new Set();
        const t0 = performance.now();
        const tick = () => {
            for (const v of Object.values(__wb.view.shown || {})) got.add(v);
            if (performance.now() - t0 > 12000 || __wb.G?.phase === 'end') res([...got].sort()); else requestAnimationFrame(tick);
        };
        tick();
    }));
    check([0, 1].some((v) => seen.includes(v)) && seen.includes(4), `fighters show their pose frames in a fight (seen: ${seen.join(',')})`);
    // a heavy attack frozen mid-swing: the punch frame is what is drawn
    // (set and read in one go: the live fight moves on between two evaluations)
    const fi = await Q(page, () => {
        const G = __wb.G, P = G.teams[0].f[G.teams[0].point];
        P.st = 'attack'; P.mid = 'H5'; P.t = 12; P.dead = false; P.field = 'point';
        __wb.view.drawFighter(G, P, 1);
        return __wb.view.shown[P.id];
    });
    check(fi === 0, `a heavy attack draws the punch frame (drew ${fi})`);
    await shot(page, 'poses');
    errCheck('poses');
}

// ------------------------------------------------------------------ trainer
if (want('trainer')) {
    console.log('\n== trainer');
    const page = await open({ width: 1280, height: 720 });
    await page.click('#title-menu [data-act="trainer"]');
    await until(page, () => !document.getElementById('select').hidden && /Trainer/.test(document.getElementById('sel-title').textContent), 'Trainer opens the fighter select');
    await page.keyboard.press('Enter');
    await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight' && !document.getElementById('trainer-hud').hidden, 'picking a fighter starts the lesson, with the lesson panel up', 30000);
    check(await Q(page, () => /Light attack/.test(document.getElementById('tr-title').textContent) && /1 \/ 14/.test(document.getElementById('tr-count').textContent)), 'the first lesson is the light attack');
    await page.keyboard.press('KeyJ');
    await until(page, () => __wb.lessons?.i === 1 && __wb.lessons.done.has('L5'), 'pressing J passes it and moves on to the heavy attack', 8000);
    check(await Q(page, () => /2 \/ 14/.test(document.getElementById('tr-count').textContent) && document.querySelectorAll('#tr-dots i.ok').length === 1), 'the panel counts the lesson passed');
    check(await Q(page, () => { try { return JSON.parse(localStorage.getItem('worldbreak-garden.v1')).trainer[__wb.lessons.key].includes('L5'); } catch { return false; } }), 'the lesson passed is saved');
    await page.click('#trainer-hud [data-tr="next"]');
    check(await Q(page, () => __wb.lessons.i === 2), 'the › button skips to the next lesson');
    await page.click('#trainer-hud [data-tr="prev"]');
    check(await Q(page, () => __wb.lessons.i === 1), 'the ‹ button goes back');
    await shot(page, 'trainer');
    errCheck('trainer desktop');
    // a whole plan cleared, then the result sheet offers the next fighter
    await Q(page, () => { const t = __wb.lessons; for (const l of t.lessons) if (l.id !== 'combo') t.done.add(l.id); t.go(t.lessons.length - 1); });
    await Q(page, () => { const t = __wb.lessons; t.watch = () => { t.done.add(t.lesson.id); return t.lesson; }; });
    await until(page, () => !document.getElementById('result').hidden && /TRAINER CLEAR/.test(document.getElementById('res-title').textContent), 'clearing every lesson shows TRAINER CLEAR', 8000);
    check(await Q(page, () => /Next:/.test(document.getElementById('result-menu').textContent)), 'the result offers the next fighter');
    await Q(page, () => [...document.querySelectorAll('#result-menu button')].find((b) => /Title/.test(b.textContent)).click());
    await until(page, () => !document.getElementById('title').hidden && document.getElementById('trainer-badge').textContent === `1/166`, 'the title shows 1/166 cleared');
    // phone, portrait: the panel sits between the health bars and the fighters, its buttons big enough to tap
    const ph = await open({ width: 390, height: 844 }, { touch: true });
    await Q(ph, () => __wb.trainer('c021'));
    await until(ph, () => __wb.mode === 'fight' && !document.getElementById('trainer-hud').hidden, 'the Trainer runs on a phone', 30000);
    await ph.waitForTimeout(1000);   // the camera settles on the fighters
    const box = await Q(ph, () => {
        const r = document.getElementById('trainer-hud').getBoundingClientRect();
        const navs = [...document.querySelectorAll('#trainer-hud .tr-nav')].map((b) => b.getBoundingClientRect());
        // the top of the point fighters' heads, standing
        const v = __wb.view, heads = v.ground - 200 * 1.18 * v.cam.s;
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, navOk: navs.every((n) => n.width >= 44 && n.height >= 44), heads, legend: document.getElementById('tr-keys').textContent };
    });
    check(box.left >= 0 && box.right <= 390 && box.top >= 100 && box.bottom < box.heads, `the lesson panel is on screen, under the bars, above the fighters' heads (${Math.round(box.top)}–${Math.round(box.bottom)}, heads at ${Math.round(box.heads)})`);
    check(box.legend === '', 'a touch phone gets no keyboard legend');
    check(box.navOk, 'the lesson buttons are at least 44 px');
    await shot(ph, 'trainer-phone');
    errCheck('trainer phone');
}

// ------------------------------------------------------------------ tutorial
if (want('tutorial')) {
    console.log('\n== tutorial');
    const page = await open({ width: 1280, height: 720 }, { fresh: true });
    await page.click('#title-menu [data-act="story"]');
    await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight' && __wb.lessons?.tutorial && !document.getElementById('trainer-hud').hidden, "a new player's Story starts with the tutorial", 30000);
    check(await Q(page, () => /Tutorial · 1 \/ 15/.test(document.getElementById('tr-count').textContent) && !document.querySelector('#trainer-hud .tr-skip').hidden), 'the panel counts 1 / 15 and offers Skip');
    check(await Q(page, () => document.querySelector('#tr-how kbd')?.textContent === 'D'), 'the first lesson names the key: D');
    check(await Q(page, () => /J light/.test(document.getElementById('tr-keys').textContent)), 'the legend lists the keys');
    await shot(page, 'tutorial');
    const at = (id) => Q(page, (i) => __wb.lessons?.lesson?.id === i || !__wb.lessons?.tutorial, id);
    const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(ms); for (const k of keys) await page.keyboard.up(k); };
    // the page runs at fast=3, so a quick human double tap (about 0.2 s) is a third of that here
    const tap2 = async (k) => { await hold([k], 25); await page.waitForTimeout(25); await hold([k], 25); };
    // each lesson: do it (again, if need be) until the panel moves on
    const lesson = async (id, act, msg, tries = 8) => {
        await until(page, (i) => __wb.lessons?.lesson?.id === i && !__wb.lessons.wait, `lesson: ${msg}`, 8000, id);
        for (let k = 0; k < tries && (await at(id)); k++) { await act(); await page.waitForTimeout(250); }
        check(await Q(page, (i) => !!__wb.lessons?.done.has(i), id), `${msg}: passed`);
    };
    await lesson('fwd', () => hold(['KeyD'], 500), 'hold D to walk forward');
    await lesson('back', () => hold(['KeyA'], 500), 'hold A to walk back');
    await lesson('jump', () => hold(['KeyW'], 80), 'W jumps');
    await lesson('crouch', () => hold(['KeyS'], 400), 'hold S to crouch');
    await lesson('dash', () => tap2('KeyD'), 'D D dashes');
    await lesson('backdash', () => tap2('KeyA'), 'A A backdashes');
    await lesson('block', () => hold(['KeyA'], 2500), 'hold A to block the sparring partner', 6);
    await lesson('low', () => hold(['KeyS', 'KeyA'], 2500), 'hold S+A to block low', 6);
    await lesson('L', () => hold(['KeyJ'], 60), 'J: light attack');
    await lesson('H', () => hold(['KeyK'], 60), 'K: heavy attack');
    await lesson('S', () => hold(['KeyL'], 60), 'L: special');
    await lesson('throw', async () => {
        // walk up to them first
        for (let i = 0; i < 20 && (await Q(page, () => Math.abs(__wb.point(0).x - __wb.point(1).x))) > 95; i++) await hold([await Q(page, () => (__wb.point(1).x > __wb.point(0).x ? 'KeyD' : 'KeyA'))], 120);
        await hold(['KeyU'], 60);
    }, 'walk in and U throws');
    await lesson('super', () => hold(['KeyI'], 60), 'I: super');
    await lesson('tag', () => hold(['KeyO'], 60), 'O: tag');
    await lesson('assist', () => hold(['Semicolon'], 60), '; calls an assist');
    await until(page, () => !document.getElementById('result').hidden && /TUTORIAL CLEAR/.test(document.getElementById('res-title').textContent), 'every lesson done shows TUTORIAL CLEAR', 10000);
    check(await Q(page, () => { try { return JSON.parse(localStorage.getItem('worldbreak-garden.v1')).tutorial === true; } catch { return false; } }), 'the tutorial is saved as done');
    await shot(page, 'tutorial-clear');
    await Q(page, () => [...document.querySelectorAll('#result-menu button')].find((b) => /Continue to Story/.test(b.textContent)).click());
    await until(page, () => document.getElementById('result').hidden && __wb.mode !== 'fight' && !__wb.lessons, 'Continue goes on to Story');
    await Q(page, () => __wb.toTitle());
    await page.click('#title-menu [data-act="arcade"]');
    await until(page, () => !document.getElementById('select').hidden, 'once done, Arcade goes straight to its select');
    errCheck('tutorial');
    // another new player skips it
    const p2 = await open({ width: 1280, height: 720 }, { fresh: true });
    await p2.click('#title-menu [data-act="arcade"]');
    await until(p2, () => __wb.lessons?.tutorial && !document.getElementById('trainer-hud').hidden, "a new player's Arcade starts with the tutorial too", 30000);
    await p2.click('#trainer-hud .tr-skip');
    await until(p2, () => !document.getElementById('select').hidden && !__wb.lessons, 'Skip tutorial goes on to Arcade');
    check(await Q(p2, () => JSON.parse(localStorage.getItem('worldbreak-garden.v1')).tutorial === true), 'skipping counts: it is not asked again');
    errCheck('tutorial skip');
    // a landscape phone: every title button on screen, and the lesson strip clear of the fighters
    const ph = await open({ width: 844, height: 390 }, { touch: true, fresh: true });
    check(await Q(ph, () => [...document.querySelectorAll('#title-menu .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.height >= 44; })), 'landscape phone: all nine title buttons are on screen and at least 44 px tall');
    await Q(ph, () => __wb.startTutorial(null));
    await until(ph, () => __wb.mode === 'fight' && !document.getElementById('trainer-hud').hidden, 'the tutorial runs on a landscape phone', 30000);
    await ph.waitForTimeout(1000);
    const strip = await Q(ph, () => { const r = document.getElementById('trainer-hud').getBoundingClientRect(), v = __wb.view; return { bottom: r.bottom, heads: v.ground - 200 * 1.18 * v.cam.s, skip: document.querySelector('#trainer-hud .tr-skip').getBoundingClientRect().height }; });
    check(strip.bottom < strip.heads && strip.skip >= 44, `landscape phone: the lesson strip ends above the fighters' heads (${Math.round(strip.bottom)} < ${Math.round(strip.heads)}), Skip ≥ 44 px`);
    await shot(ph, 'tutorial-landscape');
    errCheck('tutorial landscape');
}

// ------------------------------------------------------------------ nostorage
if (want('nostorage')) {
    console.log('\n== nostorage');
    const page = await open({ width: 1024, height: 640 }, { nostorage: true });
    await Q(page, () => { __wb.fight([['c001', 'c028', 'c137'], ['c022', 'c064', 'c014']], { stage: 'castle', bot: 5 }); });
    await until(page, () => __wb.mode === 'fight' && __wb.G?.phase === 'fight', 'boots and fights with localStorage blocked', 30000);
    await Q(page, () => __wb.ff(20));
    check(await Q(page, () => __wb.G.tick > 600), 'the fight runs');
    errCheck('nostorage');
}

await browser?.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
