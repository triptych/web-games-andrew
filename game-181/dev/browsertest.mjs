/**
 * browsertest.mjs — Tideline in real Chromium (SwiftShader WebGL): a desktop with keyboard and mouse, a touch-only
 * phone in portrait and one in landscape, and a run with storage blocked. Pages are served from the repo on disk
 * (see harness.mjs), so no server is needed.
 *   node game-181/dev/browsertest.mjs
 * Env: ONLY=desktop,portrait,landscape,nostorage   BASE (serve from a real server instead)
 * Every page must finish with no console errors, page errors or failed requests: every asset has to exist.
 */
import path from 'node:path';
import { launch, openPage, OUT } from './harness.mjs';

const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
let fails = 0;
const browser = await launch();
const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `bt-${name}.png`) });
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const shown = (page, id) => Q(page, (i) => { const e = document.getElementById(i); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, id);
const reportErrors = (page, label) => { check(page.errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of page.errors.slice(0, 8)) console.log('    ', e); };

/** Stand beside the nearest find showing on the sand, on its landward side; returns its id. */
const besideFind = (page) => Q(page, async () => {
    const Gm = await import('./js/sim/game.js');
    const G = __tl.G, p = G.player;
    const it = G.items.filter((i) => Gm.visible(G, i)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .find((i) => Math.hypot(i.x - 12, i.y + 17) > 3);
    if (!it) return null;
    p.x = it.x; p.y = it.y - 0.6;
    if (Gm.target(G).type !== 'item') p.y = it.y + 0.6;
    __tl.view.camInit = false;
    return Gm.target(G).type === 'item' ? Gm.target(G).it.id : null;
});
const bagTotal = (page) => Q(page, () => Object.values(__tl.G.bag).reduce((s, n) => s + n, 0));

/** Shared by every device: from the evening bar through the bench, a rename, the shelf and the window, then sleep. */
async function evening(page, label, touch = false) {
    const tap = (sel) => touch ? page.tap(sel, { timeout: 5000 }).then(() => true, () => false) : click(page, sel);
    await until(page, () => __tl.mode === 'evening' && !document.getElementById('evening').hidden, `${label}: the evening in the workshop`, 20000);
    await until(page, () => __tl.view.mode === 'workshop', `${label}: the view moves inside`, 10000);
    // a bottle found today leaves its letter open: fold it away first
    for (let i = 0; i < 8 && await Q(page, () => __tl.ui.stack.length > 0); i++) {
        await tap(`#${await Q(page, () => __tl.ui.top())} [data-close]`);
        await page.waitForTimeout(250);
    }
    check(await Q(page, () => __tl.ui.stack.length === 0), `${label}: any letters fold away`);
    check(await Q(page, () => [...document.querySelectorAll('#evening-bar .ebtn')].every((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 30 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    })), `${label}: every evening button fits on screen`);
    await page.waitForTimeout(1500);
    await shot(page, `${label}-workshop`);

    // the bench: put the first thing in the tray on a plank, finish, name it
    await tap('#evening-bar [data-ev="bench"]');
    await until(page, () => !document.getElementById('bench').hidden, `${label}: Make opens the bench`, 5000);
    const trayN = await Q(page, () => document.querySelectorAll('#bench-tray button').length);
    check(trayN > 0, `${label}: the tray holds today's finds (${trayN})`);
    await tap('#bench-tray button');
    await tap('#bench-tray button');
    await until(page, () => __tl.bench.piece.parts.length >= 1, `${label}: tapping the tray puts a find on the board`, 5000);
    if (!touch) {
        // drag the selected part across the board
        const box = await page.locator('#bench-board').boundingBox();
        const before = await Q(page, () => ({ ...__tl.bench.piece.parts[__tl.bench.piece.parts.length - 1] }));
        const px = box.x + before.x * box.width, py = box.y + before.y * box.height;
        await page.mouse.move(px, py); await page.mouse.down();
        await page.mouse.move(px + 60, py + 30, { steps: 6 }); await page.mouse.up();
        const after = await Q(page, () => ({ ...__tl.bench.piece.parts[__tl.bench.piece.parts.length - 1] }));
        check(Math.abs(after.x - before.x) > 0.02, `${label}: a part can be dragged on the board`);
        await click(page, '#bench-tools [data-tool="rr"]');
        check(await Q(page, () => __tl.bench.piece.parts.at(-1).r !== 0), `${label}: and turned`);
    }
    await shot(page, `${label}-bench`);
    await tap('#bench-done');
    await until(page, () => __tl.G.pieces.length === 1 && !document.getElementById('rename').hidden, `${label}: Finish makes a piece and asks its name`, 5000);
    await page.fill('#rename-input', 'Morning, small');
    await tap('#rename-ok');
    await until(page, () => __tl.G.pieces[0].title === 'Morning, small' && document.getElementById('rename').hidden, `${label}: the piece is named`, 5000);
    await until(page, () => __tl.view.workshop.wall.children.length >= 1, `${label}: it hangs on the wall`, 5000);

    await tap('#evening-bar [data-ev="shelf"]');
    await until(page, () => !document.getElementById('shelf').hidden && document.querySelectorAll('#pieces-list > *').length === 1, `${label}: the shelf lists the piece`, 5000);
    await page.waitForTimeout(800);
    await shot(page, `${label}-shelf`);
    if (touch) await tap('#shelf [data-close]'); else await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('shelf').hidden, `${label}: and closes`, 5000);

    await tap('#evening-bar [data-ev="journal"]');
    await until(page, () => !document.getElementById('journal').hidden && document.querySelectorAll('#journal-grid > *').length >= 40, `${label}: the journal shows every entry slot`, 5000);
    if (touch) await tap('#journal [data-close]'); else await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('journal').hidden, `${label}: and closes`, 5000);

    await tap('#evening-bar [data-ev="window"]');
    await until(page, () => __tl.view.shot === 'window', `${label}: Window looks out at the sunset`, 5000);
    await page.waitForTimeout(2200);
    await shot(page, `${label}-window`);
    if (touch) await page.touchscreen.tap(20, 300); else await page.keyboard.press('Space');
    await until(page, () => __tl.view.shot !== 'window' && !document.getElementById('evening').classList.contains('away'), `${label}: and comes back`, 5000);

    await tap('#evening-bar [data-ev="sleep"]');
    await until(page, () => __tl.mode === 'walk' && __tl.G.day === 2, `${label}: Sleep brings day 2`, 15000);
    await until(page, () => !document.getElementById('morning').hidden, `${label}: with a morning card`, 8000);
    await tap('#morning-go');
    await until(page, () => document.getElementById('morning').hidden, `${label}: which closes`, 5000);
}

async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await openPage(browser, { width: 1280, height: 760 });
    await until(page, () => { const i = document.querySelector('#title .title-art'); return i && i.complete && i.naturalWidth > 0; }, 'the title shows the painting', 10000);
    check(await Q(page, () => __tl.demo && __tl.G.phase === 'walk'), 'a demo walker strolls behind the title');
    await page.waitForTimeout(1500);
    await shot(page, 'desktop-title');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');

    for (const act of ['howto', 'settings']) {
        await click(page, `#title-menu [data-act="${act}"]`);
        await until(page, (i) => !document.getElementById(i).hidden, `${act} opens`, 5000, act);
        await page.keyboard.press('Escape');
        await until(page, (i) => document.getElementById(i).hidden, `${act} closes with Escape`, 5000, act);
    }

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __tl.mode === 'walk' && !__tl.demo, 'New walk starts the day');
    await until(page, () => !document.getElementById('morning').hidden, 'with a morning card', 8000);
    await shot(page, 'desktop-morning');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('morning').hidden, 'Escape closes it', 5000);
    await until(page, () => !document.getElementById('hud').hidden && document.getElementById('hud-time').textContent.includes('am'), 'the HUD shows the time', 5000);

    const x0 = await Q(page, () => __tl.G.player.x), y0 = await Q(page, () => __tl.G.player.y);
    await page.keyboard.down('ArrowUp');
    await until(page, ([x, y]) => Math.hypot(__tl.G.player.x - x, __tl.G.player.y - y) > 2, 'holding ↑ walks', 30000, [x0, y0]);
    check(await Q(page, () => __tl.G.player.y > -15), '↑ heads toward the sea (away from the camera)');
    await page.keyboard.up('ArrowUp');
    const x1 = await Q(page, () => __tl.G.player.x);
    await page.keyboard.down('ArrowRight');
    await until(page, (x) => __tl.G.player.x > x + 1.5, '→ walks along the shore', 30000, x1);
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(800);
    check(await Q(page, () => __tl.view.prints.mesh.count > 0), 'footprints in the sand');
    // the walk cycle, measured on the ground: the lower foot stays nearly planted and the knee bends on the foot that
    // swings forward (v1.0.1: the knee bent on the backward stroke, so the planted foot slid at twice the walking speed)
    const gait = await Q(page, () => {
        const W = __tl.view.walker, P = { x: 50, y: -8, face: 0, kneel: 0, depth: 0 }, G = { player: P }, v = 1.2;
        W.lastX = null;
        let prev = null, slide = 0, n = 0, fwd = 0, back = 0;
        for (let i = 0; i < 240; i++) {
            P.x += v / 60;
            W.frame(G, 1 / 60, i / 60);
            W.root.updateMatrixWorld(true);
            const feet = W.legs.map((L) => { const e = L.ankle.children[0].matrixWorld.elements; return { x: e[12], y: e[13], bent: L.knee.rotation.x }; });
            if (prev && i > 30) {
                const lo = feet[0].y < feet[1].y ? 0 : 1;
                slide += Math.abs(feet[lo].x - prev[lo].x) * 60; n++;
                feet.forEach((f, k) => { if (f.bent > 0.2) ((f.x - prev[k].x) * 60 > v ? fwd++ : back++); });
            }
            prev = feet;
        }
        W.lastX = null;
        return { slide: slide / n, fwd, back };
    });
    check(gait.slide < 0.6 && gait.fwd > gait.back * 4, `the walk cycle: the planted foot holds (${gait.slide.toFixed(2)} m/s at 1.2 m/s) and the bent leg swings forward (${gait.fwd}/${gait.fwd + gait.back})`);
    await shot(page, 'desktop-walk');

    // pick something up
    const id = await besideFind(page);
    check(!!id, `stood beside a find (${id})`);
    await page.waitForTimeout(400);
    await until(page, () => !document.getElementById('prompt').hidden && /pick|glint|buried/i.test(document.getElementById('prompt').textContent), 'a prompt offers to pick it up', 5000);
    const bag0 = await bagTotal(page);
    await page.keyboard.press('Space');
    await until(page, (n) => Object.values(__tl.G.bag).reduce((s, k) => s + k, 0) > n, 'Space kneels and picks it up', 10000, bag0);
    await until(page, () => !document.getElementById('findcard').hidden && document.getElementById('findcard-img').naturalWidth > 0, 'a find card with its painting', 8000);
    await page.waitForTimeout(500);
    await shot(page, 'desktop-find');

    // pause
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses', 5000);
    const t0 = await Q(page, () => __tl.G.t);
    await page.waitForTimeout(600);
    check(await Q(page, (t) => __tl.G.t === t, t0), 'time stands still while paused');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('pause').hidden, 'Escape resumes', 5000);

    // walk the rest of the day with the bot, then the evening
    await Q(page, () => __tl.ff(500));
    await evening(page, 'desktop');
    check(await Q(page, () => __tl.hasSave()), 'the game saved');
    reportErrors(page, 'desktop');

    // reload: Continue
    await page.reload();
    await page.waitForFunction(() => window.__tl && __tl.mode === 'title', null, { timeout: 90000 });
    check(await shown(page, 'btn-continue'), 'Continue appears after a reload');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, () => __tl.mode === 'walk' && __tl.G.day === 2 && __tl.G.pieces.length === 1, 'Continue resumes day 2 with the piece', 10000);
    reportErrors(page, 'desktop after reload');
    await page.context().close();
}

async function phone(label, viewport) {
    console.log(`\n== ${label} ${viewport.width}×${viewport.height} (touch only)`);
    const page = await openPage(browser, viewport, { touch: true });
    await shot(page, `${label}-title`);
    await page.tap('#title-menu [data-act="new"]');
    await until(page, () => __tl.mode === 'walk', `${label}: tapping New walk starts`);
    await until(page, () => !document.getElementById('morning').hidden, `${label}: morning card`, 8000);
    await page.tap('#morning-go');
    await until(page, () => document.getElementById('morning').hidden, `${label}: tapped away`, 5000);
    await until(page, () => !document.getElementById('touch').hidden && getComputedStyle(document.getElementById('touch')).display !== 'none', `${label}: the touch deck shows`, 5000);

    // the stick: drag up from the lower left
    const zone = await page.locator('#stick-zone').boundingBox();
    const cx = zone.x + zone.width * 0.5, cy = zone.y + zone.height * 0.6;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const p0 = await Q(page, () => ({ x: __tl.G.player.x, y: __tl.G.player.y }));
    await touch('touchStart', cx, cy);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', cx + i * 5, cy - i * 8); await page.waitForTimeout(16); }
    await until(page, (p) => Math.hypot(__tl.G.player.x - p.x, __tl.G.player.y - p.y) > 1.5, `${label}: the stick walks`, 20000, p0);
    await touch('touchEnd', 0, 0);
    await shot(page, `${label}-walk`);

    const id = await besideFind(page);
    await page.waitForTimeout(300);
    const bag0 = await bagTotal(page);
    if (id) {
        await page.tap('#btn-a');
        await until(page, (n) => Object.values(__tl.G.bag).reduce((s, k) => s + k, 0) > n, `${label}: ✋ picks up the find`, 10000, bag0);
    } else check(false, `${label}: stood beside a find`);
    check(await Q(page, () => { const r = document.getElementById('hud').getBoundingClientRect(); return r.right <= innerWidth + 1; }), `${label}: the HUD fits`);

    await Q(page, () => __tl.ff(500));
    await evening(page, label, true);
    reportErrors(page, label);
    await page.context().close();
}

async function nostorage() {
    console.log('\n== storage blocked');
    const page = await openPage(browser, { width: 1024, height: 700 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __tl.mode === 'walk', 'the game starts without storage');
    await page.keyboard.press('Escape');
    await Q(page, () => __tl.ff(500));
    await until(page, () => __tl.mode === 'evening', 'and reaches the evening (saving quietly fails)', 20000);
    await Q(page, () => __tl.closeAll());
    await click(page, '#evening-bar [data-ev="sleep"]');
    await until(page, () => __tl.G.day === 2, 'and the next morning', 15000);
    reportErrors(page, 'nostorage');
    await page.context().close();
}

if (want('desktop')) await desktop();
if (want('portrait')) await phone('portrait', { width: 390, height: 844 });
if (want('landscape')) await phone('landscape', { width: 844, height: 390 });
if (want('nostorage')) await nostorage();
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall browser checks passed');
process.exit(fails ? 1 : 0);
