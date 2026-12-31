/**
 * browsertest.mjs: the real game in Chromium (SwiftShader WebGL).
 *
 *   python3 -m http.server 8199                    # from the repo root
 *   node game-199/dev/browsertest.mjs              # everything, the parts side by side
 *   ONLY=trailer,desktop,portrait,landscape,small,sheets,nostorage node game-199/dev/browsertest.mjs
 *
 * desktop: title, map, keyboard aim, hook and bowl, pause and save, Continue, win, Next wall, lose, Escape in Settings.
 * portrait, landscape, small: touch only, real CDP touches: aim on the wall, hold and let go, tap-tap, hook, sizes, overlaps.
 * trailer: offered once, plays with sound and captions, fits three screens, ends or skips to the title, a broken film is survived.
 * sheets: every dialog keeps its way out on screen with long content. nostorage: localStorage throws.
 * Any console error, page error or failed request fails the run. Env: BASE, ONLY, THREE_PKG.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), BASE = process.env.BASE ?? 'http://127.0.0.1:8199', OUT = path.join(HERE, 'shots');
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;

function suite(name) {
    const lines = [`\n== ${name}`], errors = [];
    const check = (c, m) => { if (!c) fails++; lines.push(`  ${c ? 'ok' : 'FAIL'} ${m}`); return c; };
    return { name, lines, errors, check };
}
async function open(T, viewport, { touch = false, nostorage = false, save = null, query = '', film = 'real' } = {}) {
    const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });     // the site's service worker would fetch three.js past the route below
    await ctx.addInitScript(({ ns, save }) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (save && !localStorage.getItem('strikebreak.v1')) localStorage.setItem('strikebreak.v1', save);
    }, { ns: nostorage, save });
    if (film === 'none') await ctx.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => ''; });
    const page = await ctx.newPage();
    if (PKG) await page.route('https://unpkg.com/**', (r) => { const f = path.join(PKG, new URL(r.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) }) : r.abort(); });
    // python's http.server has no byte ranges, and a film cannot seek without them (GitHub Pages has them)
    if (query.includes('intro')) await page.route('**/trailer/trailer.mp4', (r) => {
        if (film === 'broken') return r.fulfill({ status: 200, contentType: 'video/mp4', body: 'not a film' });
        const all = fs.readFileSync(path.join(HERE, '../trailer/trailer.mp4')), m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || ''), from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : all.length - 1;
        return r.fulfill({ status: m ? 206 : 200, contentType: 'video/mp4', headers: { 'accept-ranges': 'bytes', ...(m ? { 'content-range': `bytes ${from}-${to}/${all.length}` } : {}) }, body: all.subarray(from, to + 1) });
    });
    page.on('console', (m) => { if (m.type() === 'error') T.errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => T.errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => !(r.url().endsWith('.mp4') && r.failure()?.errorText === 'net::ERR_ABORTED') && T.errors.push(`failed: ${r.url()} ${r.failure()?.errorText}`));
    await page.goto(`${BASE}/game-199/index.html?debug=1&fast=4${query}`);
    await page.waitForFunction(() => window.__sb?.mode === 'title', null, { timeout: 60000 });
    T.until = (fn, m, arg = null, timeout = 45000) => page.waitForFunction(fn, arg, { timeout, polling: 60 }).then(() => T.check(true, m), () => T.check(false, m));
    T.shot = (n) => page.screenshot({ path: path.join(OUT, `bt-${n}.png`) });
    T.done = async () => { T.check(!T.errors.length, `no console errors, page errors or failed requests ${T.errors.slice(0, 5).join(' | ')}`); await browser.close(); };
    T.click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
    return page;
}
const ready = () => __sb.mode === 'play' && __sb.G.phase === 'aim' && !__sb.ui.top();

async function desktop() {
    const T = suite('desktop 1280x760'), page = await open(T, { width: 1280, height: 760 }), { check, until, click, shot } = T;
    check(await page.evaluate(() => { const a = document.getElementById('back-link'), r = a.getBoundingClientRect(); return a.getAttribute('href') === '../index.html' && document.elementFromPoint(r.left + 20, r.top + 20) === a; }), '← Games is on top and points home');
    check(await page.evaluate(() => document.getElementById('btn-continue').hidden), 'no Continue on a first visit');
    await until(() => __sb.G.used > 0 || __sb.G.wall !== 1, 'the title plays a wall behind the menu');
    await shot('desktop-title');
    await page.keyboard.press('Enter'); await until(() => __sb.ui.top() === 'map', 'Enter on Play opens the map');
    check(await page.evaluate(() => document.querySelectorAll('[data-wall]').length === 30 && document.querySelectorAll('[data-wall]:not(:disabled)').length === 1), 'thirty walls, one open');
    await page.keyboard.press('Enter'); await until(ready, 'Enter starts the first wall');
    check(await page.evaluate(() => !document.getElementById('tip').hidden), 'Pip explains the first throw');
    await page.keyboard.down('ArrowRight'); await until(() => __sb.G.aim > 0.8, '→ aims right'); await page.keyboard.up('ArrowRight');
    await page.keyboard.down('KeyA'); await until(() => __sb.G.hook < -0.3, 'A hooks left'); await page.keyboard.up('KeyA');
    await page.evaluate(() => __sb.aim(0));
    await page.keyboard.down('Space'); await until(() => __sb.hold && __sb.hold.t > 0.2, 'holding Space swings the meter'); await page.keyboard.up('Space');
    await until(() => __sb.G.used === 1 || __sb.seen.bowl === 1, 'letting go bowls');
    await until(ready, 'the bricks settle and the next ball is ready'); check(await page.evaluate(() => __sb.G.bricks.length < 12 && __sb.G.score > 0), 'bricks broke and scored');
    await shot('desktop-play');
    await page.keyboard.press('Escape'); await until(() => __sb.ui.top() === 'pause', 'Escape pauses');
    const c0 = await page.evaluate(() => __sb.G.clock); await page.waitForTimeout(400); check(await page.evaluate((c) => __sb.G.clock === c, c0), 'and the game stands still');
    await click('#pause [data-act=settings]'); await until(() => __sb.ui.top() === 'settings', 'Settings opens over it'); await page.focus('#set-sfx'); await page.keyboard.press('Escape'); await until(() => __sb.ui.top() === 'pause', 'Escape closes Settings with a slider focused');
    const kept = await page.evaluate(() => [__sb.G.score, __sb.G.bricks.length]);
    await click('#pause [data-act=quit]'); await until(() => __sb.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & quit offers Continue');
    await page.reload(); await page.waitForFunction(() => window.__sb?.mode === 'title', null, { timeout: 60000 });
    await click('#btn-continue'); await until((k) => __sb.mode === 'play' && __sb.G.score === k[0] && __sb.G.bricks.length === k[1], 'Continue after a reload restores the wall', kept);
    await until(ready, 'and it can be played'); await page.evaluate(() => __sb.auto()); await until(() => __sb.ui.top() === 'result', 'clearing the wall shows the result');
    check(await page.evaluate(() => __sb.P.stars[0] >= 1 && document.querySelectorAll('#res-stars .on').length === __sb.P.stars[0]), 'with the stars, which are kept'); await shot('desktop-result');
    await page.evaluate(() => __sb.auto(false)); await click('#res-next'); await until(() => __sb.mode === 'play' && __sb.G.wall === 1, 'Next wall goes on');
    await until(ready, 'wall two is ready'); await page.evaluate(() => { __sb.G.shots = 1; __sb.aim(0); __sb.throw(0.2); }); await until(() => __sb.ui.top() === 'result' && __sb.G.phase === 'lost', 'running out of balls loses');
    check(await page.evaluate(() => document.getElementById('res-next').hidden && __sb.P.fails[1] === 1), 'and does not open the next wall yet');
    await click('#res-retry'); await until(ready, 'Again starts over');
    await click('#btn-pause'); await click('#pause [data-act=quit]'); await click('[data-act=endless]'); await until(() => __sb.G.mode === 'endless' && __sb.mode === 'play', 'Endless starts');
    await until(ready, 'its first wall is ready'); await page.evaluate(() => __sb.auto()); await until(() => __sb.G.wall >= 1, 'a cleared wall leads to the next', null, 60000); check(await page.evaluate(() => __sb.P.best > 0), 'and the record is kept');
    await T.done(); return T;
}

async function phone(name, w, h) {
    const T = suite(`${name} ${w}x${h}, touch only`), page = await open(T, { width: w, height: h }, { touch: true }), { check, until, shot } = T;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const mid = (s) => page.evaluate((q) => { const e = document.querySelector(q); e.scrollIntoView?.({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
    const tap = async (s) => { const p = await mid(s); await page.touchscreen.tap(p.x, p.y); };
    await shot(`${name}-title`);
    await tap('#btn-play'); await until(() => __sb.ui.top() === 'map', 'a tap opens the map'); await page.waitForTimeout(250);
    check(await page.evaluate(() => __sb.ui.top() === 'map'), 'and lifting the finger does not press anything in it');
    await tap('[data-wall="0"]'); await until(ready, 'a tap starts a wall');
    await until(() => __sb.view.dolly === 0, 'the camera comes back to the ball');
    const L = await page.evaluate(() => {
        document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* endless */ } });
        const R = (e) => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, bad = [];
        const ctl = ['#btn-pause', '#btn-bowl', '#hook', ...[1, 2, 3, 4].map((n) => `.ball:nth-child(${n})`)], c = R(document.getElementById('view'));
        for (const s of ctl) { const e = document.querySelector(s), r = R(e); if (r.width < 44 || r.height < 44) bad.push(`${s} is ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${s} is off screen`); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!(t === e || e.contains(t))) bad.push(`${s} is covered by ${t?.id || t?.className}`); }
        const parts = ['#back-link', '#btn-pause', '#hud-wall', '#hud-score', '#hud-left', '#tip', '#rack', '#hookbox', '#btn-bowl'].map((s) => [s, R(document.querySelector(s))]);
        parts.forEach(([a, x], i) => parts.slice(i + 1).forEach(([b, y]) => { if (hit(x, y)) bad.push(`${a} overlaps ${b}`); }));
        for (const e of document.querySelectorAll('.ball span, .chip b, .btn')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) bad.push(`"${e.textContent}" is cut off`);
        if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('the page scrolls sideways');
        if (Math.abs(c.width - innerWidth) > 1 || Math.abs(c.height - innerHeight) > 1) bad.push('the canvas does not fill the screen');
        const p = [[-6, 0, -22], [6, 0, -22], [0, 6, -22], [0, 0.1, 3]].map((q) => __sb.view.project(...q)), f = __sb.ui.free(innerWidth, innerHeight, true);
        if (p.some((q) => q.x < f.l || q.x > f.r || q.y < f.t - 2 || q.y > f.b + 2)) bad.push(`the wall or the ball is outside the free part of the screen ${JSON.stringify([f, p])}`);
        return bad;
    });
    check(!L.length, `the controls are at least 44 px, apart, uncovered and on screen, and the lane fits between them ${L.join('; ')}`);
    await shot(`${name}-play`);
    // touch the wall where a brick is: the ball is aimed at that brick
    const b = await page.evaluate(() => { const k = __sb.G.bricks.find((q) => q.x > 1.5 && q.y < 1); return { x: k.x, ...{ p: __sb.view.project(k.x, k.y, k.z + 0.5) } }; });
    await touch('touchStart', b.p.x, b.p.y); await until((x) => Math.abs(__sb.G.aim - x) < 0.3, 'touching a brick aims at it, under the finger', b.x);
    await touch('touchMove', b.p.x - 40, b.p.y); await until((x) => __sb.G.aim < x - 0.5, 'dragging moves the aim', b.x); await touch('touchEnd');
    const hk = await page.evaluate(() => { const r = document.getElementById('hook').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
    await touch('touchStart', hk.x + hk.w / 2, hk.y); for (let i = 1; i < 6; i++) await touch('touchMove', hk.x + hk.w * (0.5 + i * 0.07), hk.y); await touch('touchEnd');
    await until(() => __sb.G.hook > 0.4, 'dragging the slider sets the hook'); await page.evaluate(() => __sb.aim(0));
    const bowl = await mid('#btn-bowl');
    await touch('touchStart', bowl.x, bowl.y); await until(() => __sb.hold?.t > 0.1, 'holding the button swings the meter'); await page.waitForTimeout(200); await touch('touchEnd');
    await until(() => __sb.seen.bowl === 1, 'letting go bowls'); await until(ready, 'the next ball is ready');
    await page.touchscreen.tap(bowl.x, bowl.y); await until(() => __sb.hold?.latched || __sb.seen.bowl === 2, 'a quick tap leaves the meter swinging');
    if (await page.evaluate(() => !!__sb.hold)) await page.touchscreen.tap(bowl.x, bowl.y);
    await until(() => __sb.seen.bowl === 2, 'a second tap bowls'); await until(() => __sb.G.phase === 'aim' || __sb.G.over, 'and it settles');
    await page.evaluate(() => __sb.start(5)); await until(ready, 'a wall with every ball'); await tap('.ball[data-ball=split]'); await until(() => __sb.G.ball === 'split', 'tapping a ball picks it');
    await tap('#btn-pause'); await until(() => __sb.ui.top() === 'pause', 'tapping ❚❚ pauses'); await page.waitForTimeout(250); check(await page.evaluate(() => __sb.ui.top() === 'pause'), 'and it stays open'); await shot(`${name}-pause`);
    await tap('#pause [data-act=resume]'); await until(ready, 'Resume goes on');
    await T.done(); return T;
}

async function sheets() {
    const T = suite('dialogs on small screens');
    for (const [w, h] of [[390, 664], [740, 360]]) {
        const page = await open(T, { width: w, height: h }, { touch: true });
        const bad = await page.evaluate(async () => {
            const out = [], wait = () => new Promise((r) => setTimeout(r, 120));
            for (const id of ['intro', 'map', 'howto', 'settings', 'pause', 'result']) {
                if (id === 'map') __sb.open('map'); else if (id === 'result') { __sb.start(0); __sb.G.used = 1; __sb.G.stars = 3; __sb.G.phase = 'won'; __sb.G.over = true; __sb.ui.result(__sb.G, { won: true }); } else __sb.ui.open(id);
                await wait(); document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* endless */ } });
                const sheet = document.querySelector(`#${id} .sheet`), foot = sheet.querySelector('.sheet-foot'), way = foot ? foot.querySelector('.primary') : sheet.querySelector('.primary');
                if (foot) { const f = document.createElement('div'); f.style.height = '2000px'; foot.before(f); }
                for (const y of [0, 1e6]) { if (!foot && y) continue; sheet.scrollTop = y; await wait(); const r = way.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (r.bottom > innerHeight || !(t === way || way.contains(t))) out.push(`${id} at ${y}`); }
                const b = document.getElementById('back-link').getBoundingClientRect(), s = sheet.getBoundingClientRect(); if (s.left < b.right && s.top < b.bottom) out.push(`${id} runs under ← Games`);
                sheet.querySelector('div[style*="2000px"]')?.remove(); __sb.ui.closeAll();
            }
            return out;
        });
        T.check(!bad.length, `${w}x${h}: the way out of every dialog is always on screen ${bad.join(', ')}`);
        const errs = [...T.errors]; if (!errs.length && h === 664) await page.context().browser().close(); else await T.done();
    }
    return T;
}

async function nostorage() {
    const T = suite('blocked storage'), page = await open(T, { width: 1000, height: 700 }, { nostorage: true });
    await page.evaluate(() => { __sb.start(0); __sb.auto(); }); await T.until(() => __sb.ui.top() === 'result' && __sb.G.phase === 'won', 'a wall can be played and won with localStorage throwing'); await T.done();
    const T2 = suite('old and damaged saves'), p2 = await open(T2, { width: 1000, height: 700 }, { save: '{"v":1,"stars":{"0":7,"1":-2,"99":3},"best":"x","game":{"v":1,"mode":"tour","wall":500}}' });
    T2.check(await p2.evaluate(() => __sb.P.stars[0] === 3 && !__sb.P.stars[1] && __sb.P.totalStars === 3 && __sb.P.best === 0), 'nonsense in a save is dropped'); await T2.click('#btn-continue'); await T2.until(() => __sb.mode === 'title' && document.getElementById('btn-continue').hidden, 'a broken game in it is refused politely'); await T2.done();
    T.lines.push(...T2.lines); return T;
}

async function trailer() {
    const T = suite('the trailer, first visit');
    const vtt = fs.readFileSync(path.join(HERE, '../trailer/captions.vtt'), 'utf8'), size = fs.statSync(path.join(HERE, '../trailer/trailer.mp4')).size;
    T.check(size < 10e6, `the film is ${(size / 1e6).toFixed(1)} MB`); T.check((vtt.match(/-->/g) || []).length === 10, 'ten captions');
    for (const [w, h] of [[390, 844], [844, 390], [1280, 760]]) {
        const touch = w < 1000, page = await open(T, { width: w, height: h }, { touch, query: '&intro=1' }), { check, until, shot } = T, wh = `${w}x${h}`;
        const tap = async (s) => { const p = await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s); return touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y); };
        check(await page.evaluate(() => __sb.ui.top() === 'intro' && !document.getElementById('film-video').src), `${wh}: it is offered, and nothing is downloaded yet`); await shot(`trailer-offer-${w}`);
        await tap('#intro .btn.primary'); await until(() => __sb.ui.top() === 'trailer' && document.getElementById('film-video').currentTime > 0.6, 'Watch plays it');
        check(await page.evaluate(() => { const v = document.getElementById('film-video'); return !v.muted && v.volume > 0 && __sb.audio.muted; }), 'with its sound on, and the game silent behind it');
        await until(() => document.getElementById('film-cap').textContent.includes('eleven years'), 'the captions follow the voice');
        const bad = await page.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(), v = R('#film-video'), k = R('#trailer [data-act=back]'), p = R('#film-pause'), b = R('#back-link'), c = R('#film-cap'), out = []; const hit = (a, z) => a.left < z.right && z.left < a.right && a.top < z.bottom && z.top < a.bottom; for (const [n, r] of [['film', v], ['Skip', k], ['Pause', p], ['caption', c]]) if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${n} off screen`); if (hit(v, k) || hit(v, b) || hit(k, p)) out.push('overlap'); if (k.height < 44 || p.height < 44) out.push('small button'); if (Math.abs(v.width / v.height - 16 / 9) > 0.03) out.push('stretched'); return out; });
        check(!bad.length, `film, caption and buttons fit ${bad.join(', ')}`);
        await page.evaluate(() => new Promise((r) => { const v = document.getElementById('film-video'); v.pause(); v.onseeked = r; v.currentTime = 17.3; })); await until(() => document.getElementById('film-cap').textContent.includes('dynamite'), 'a later line shows at its time'); await page.waitForTimeout(300); await shot(`trailer-${w}`);
        if (w === 390) {
            check(await page.evaluate(() => document.getElementById('film-pause').textContent === 'Play'), 'paused, the button says Play'); await tap('#film-pause'); await until(() => !document.getElementById('film-video').paused, 'and plays on');
            await page.evaluate(() => { const v = document.getElementById('film-video'); v.currentTime = v.duration - 0.4; }); await until(() => __sb.ui.top() === 'title' && !__sb.audio.muted, 'the end leads to the title, with the sound back');
            await page.reload(); await page.waitForFunction(() => window.__sb?.mode === 'title', null, { timeout: 60000 }); check(await page.evaluate(() => __sb.ui.top() === 'title'), 'it is not offered twice');
            await tap('#title [data-act=trailer]'); await until(() => __sb.ui.top() === 'trailer' && document.getElementById('film-video').currentTime > 0.2, 'the title has it for later'); await tap('#trailer [data-act=back]'); await until(() => __sb.ui.top() === 'title', 'Skip leaves it');
            await page.evaluate(() => { document.getElementById('set-intro').click(); }); await page.reload(); await page.waitForFunction(() => window.__sb?.mode === 'title', null, { timeout: 60000 }); check(await page.evaluate(() => __sb.ui.top() === 'intro'), 'the setting offers it at every start');
        } else { await page.keyboard.press('Escape'); await until(() => __sb.ui.top() === 'title', 'Escape skips it'); }
        if (w < 1000) await page.context().browser().close(); else await T.done();
    }
    const page = await open(T, { width: 1000, height: 700 }, { query: '&intro=1', film: 'broken', nostorage: true }); await T.click('#intro .primary'); await T.until(() => __sb.ui.top() === 'title' && document.querySelector('.toast'), 'a film that will not play says so and gives the game back'); await T.done();
    const p2 = await open(T, { width: 1000, height: 700 }, { query: '&intro=1', film: 'none' });
    T.check(await p2.evaluate(() => __sb.ui.top() === 'title' && document.querySelector('#title [data-act=trailer]').hidden), 'a browser that cannot show it is not offered it'); await T.done();
    return T;
}

const all = { trailer, desktop, portrait: () => phone('portrait', 390, 844), landscape: () => phone('landscape', 844, 390), small: () => phone('small', 360, 640), sheets, nostorage };
const jobs = Object.keys(all).filter((n) => !ONLY.length || ONLY.includes(n));
const run = async (n) => { try { console.log((await all[n]()).lines.join('\n')); } catch (e) { fails++; console.log(`\n== ${n}\n  FAIL threw: ${e.stack}`); } };
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(run));       // three browsers at a time
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}. Look at the pictures in game-199/dev/shots/`);
process.exit(fails ? 1 : 0);
