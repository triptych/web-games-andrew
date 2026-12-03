/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL), on a desktop, two touch-only phones and
 * with storage blocked. Pages are served from the repo on disk (see harness.mjs), so no server is needed.
 *   node game-160/dev/browsertest.mjs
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
const visible = (page, id) => Q(page, (i) => { const e = document.getElementById(i); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, id);
const reportErrors = (page, label) => { check(page.errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of page.errors.slice(0, 8)) console.log('    ', e); };

// ---- in-page helpers: the sim module the page already loaded (same URL, same instance)
const SIM = './js/sim/game.js';
/** Stand the apprentice beside a visible forage node in the overworld; returns its item id. */
const besideNode = (page) => Q(page, async (sim) => {
    const Gm = await import(sim);
    const Wm = await import('./js/sim/world.js');
    const G = __hz.G, W = Gm.world(G), p = G.player;
    const st = Object.values(W.stations);
    // a showing node away from the tower's people and stations, so Space can only mean "pick"
    const cands = W.nodes.filter((n) => n.zone === 'over' && Gm.nodeShows(G, n) && st.every((s) => Math.hypot(s.x - n.x, s.z - n.z) > 8))
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    for (const n of cands) for (const [dx, dz] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) {
        if (!Wm.walkable(W, 'over', n.x + dx, n.z + dz)) continue;
        p.x = n.x + dx; p.z = n.z + dz;
        return n.item;
    }
    return null;
}, SIM);
/** Stand the apprentice beside a yard station (cauldron, mortar, door, board…). */
const besideStation = (page, id) => Q(page, async ([sim, id]) => {
    const Gm = await import(sim);
    const G = __hz.G, s = Gm.world(G).stations[id];
    G.zone = 'over'; G.player.x = s.x + 1.2; G.player.z = s.z + 1.2;
    return true;
}, [SIM, id]);
const give = (page, id, n, q = 1) => Q(page, async ([sim, id, n, q]) => { (await import(sim)).addItem(__hz.G, id, q, n); }, [SIM, id, n, q]);
const bagCount = (page, id) => Q(page, (id) => Object.entries(__hz.G.bag).filter(([k]) => k.split('|')[0] === id).reduce((s, [, n]) => s + n, 0), id);
const bagTotal = (page) => Q(page, () => Object.values(__hz.G.bag).reduce((s, n) => s + n, 0));

/** Click (or tap) through the talk box until it closes, answering any menu with its last choice (Goodbye). */
async function finishTalk(page, touch = false) {
    for (let i = 0; i < 80 && await visible(page, 'talk'); i++) {
        const choices = await Q(page, () => document.querySelectorAll('#talk-choices button').length);
        const sel = choices ? '#talk-choices button:last-child' : '#talk-text';
        if (touch) await page.tap(sel, { timeout: 3000 }).catch(() => {});
        else if (choices) await click(page, sel);
        else await page.keyboard.press('Space');
        await page.waitForTimeout(150);
    }
    return !(await visible(page, 'talk'));
}
/** Close whatever screens are still open (letters, panels) with their own buttons or Escape. */
async function closeAll(page) {
    for (let i = 0; i < 8 && await Q(page, () => __hz.ui.stack.length > 0); i++) {
        if (!await click(page, '#letter:not([hidden]) button')) await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
    }
}

async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await openPage(browser, { width: 1280, height: 760 });
    check(await Q(page, () => getComputedStyle(document.getElementById('title-art')).backgroundImage.includes('title.webp')), 'title shows the fal painting');
    await shot(page, 'desktop-title');

    for (const [act, id] of [['howto', 'howto'], ['settings', 'settings'], ['credits', 'credits']]) {
        await click(page, `#title-menu [data-act="${act}"]`);
        await until(page, (i) => !document.getElementById(i).hidden, `${act} opens`, 5000, id);
        await page.keyboard.press('Escape');
        await until(page, (i) => document.getElementById(i).hidden, `${act} closes with Escape`, 5000, id);
    }

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hz.mode === 'play', 'New Apprenticeship starts play');
    await until(page, () => !document.getElementById('talk').hidden, 'Master Orrin greets the new apprentice', 8000);
    await until(page, () => { const i = document.getElementById('talk-portrait'); if (i.dataset.who !== 'orrin') document.getElementById('talk-text').click(); return i.dataset.who === 'orrin' && i.complete && i.naturalWidth > 0; }, "Orrin's portrait loads", 8000);
    await shot(page, 'desktop-prologue');
    check(await finishTalk(page), 'Space reads through the prologue to the end');
    await until(page, () => __hz.G.flags.prologue, 'the prologue is marked seen', 5000);

    const x0 = await Q(page, () => __hz.G.player.x);
    const z0 = await Q(page, () => __hz.G.player.z);
    await page.keyboard.down('ArrowUp');
    await until(page, ([x, z]) => Math.hypot(__hz.G.player.x - x, __hz.G.player.z - z) > 2, 'holding ↑ walks the apprentice', 30000, [x0, z0]);
    await until(page, () => __hz.view.player.animated && __hz.view.player.w.walk > 0.6, 'the apprentice plays the walk clip while walking', 15000);
    await page.keyboard.up('ArrowUp');
    await until(page, () => __hz.view.player.w.idle > 0.6, '…and the idle clip once stopped', 15000);
    await until(page, () => ['orrin', ...Object.keys(__hz.view.npcs)].every((k) => (k === 'orrin' ? __hz.view.orrin : __hz.view.npcs[k]).animated), 'Orrin and the five friends are rigged and animated', 30000);
    await until(page, () => !__hz.view.puck.animated && __hz.view.puck.loaded, 'Puck (not humanoid) keeps his procedural bob', 15000);
    // signposts: lettered on both faces, each the right way round, the plank's point toward the place (v1.1.1: one
    // double-sided plane showed its text mirrored from the side the camera usually sees)
    check(await Q(page, () => {
        const signs = __hz.view.over.signs, W = __hz.view.W;
        if (!signs?.length || signs.length !== W.signs.length) return false;
        return signs.every((b, i) => {
            b.updateWorldMatrix(true, true);
            const faces = b.children.filter((c) => c.userData.signText);
            if (faces.length !== 2 || faces.some((f) => f.material.side !== 0)) return false; // FrontSide only
            const e = (f, col) => { const m = f.matrixWorld.elements; const v = [m[col * 4], m[col * 4 + 1], m[col * 4 + 2]]; const l = Math.hypot(...v); return v.map((a) => a / l); };
            const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
            const [n0, n1] = faces.map((f) => e(f, 2));
            // a viewer in front of a face looks along -n; their right is (-n) × up = (n.z, 0, -n.x); text reads
            // left to right when the face's +x points that way
            const readable = faces.every((f) => { const n = e(f, 2); return dot(e(f, 0), [n[2], 0, -n[0]]) > 0.99; });
            const pt = e(b, 0).map((a) => -a), s = W.signs[i];
            return dot(n0, n1) < -0.99 && readable && dot(pt, [Math.sin(s.ang), 0, Math.cos(s.ang)]) > 0.99;
        });
    }), 'every signpost reads the right way round from both sides and points along its path');

    // the guide: a goal under the errands, a beacon over it and a gold arrow at the apprentice's feet (v1.2.0)
    await until(page, () => !!__hz.goal && !document.getElementById('hud-goal').hidden && __hz.view.guideState.beacon, 'the guide names the next goal and lights a beacon over it', 8000);
    check(await Q(page, () => document.getElementById('hud-goal').textContent.includes(__hz.goal.text)), `the goal chip says what to do (${await Q(page, () => __hz.goal.text)})`);
    check(await Q(page, () => { const s = __hz.view.guideState; return s.arrow && Math.abs(Math.hypot(s.dir.x, s.dir.z) - 1) < 1e-6; }), 'the gold arrow shows the way');
    await shot(page, 'desktop-guide');

    // click to walk: the ground a few steps away, then a sparkle further off (picked on arrival)
    // plain ground a few steps off: nothing there to use (a click by the chest would open it)
    const spot = await Q(page, async (sim) => {
        const Gd = await import(sim.replace('game.js', 'guide.js')), Wd = await import(sim.replace('game.js', 'world.js'));
        const G = __hz.G, p = G.player, W = __hz.view.W;
        for (const [dx, dz] of [[4, 2], [-4, 2], [3, 4], [-3, 4], [5, 0], [-5, 0], [0, 5]]) {
            const x = p.x + dx, z = p.z + dz;
            if (Wd.walkable(W, 'over', x, z) && !Gd.pickAt(G, x, z)) return __hz.view.project(x, Wd.groundAt(W, 'over', x, z), z);
        }
        return null;
    }, SIM);
    await page.mouse.click(spot.x, spot.y);
    await until(page, () => !!__hz.G.nav, 'a click on the ground plans a route', 3000);
    await until(page, () => !__hz.G.nav && __hz.seen.navend > 0, '…and the apprentice walks there', 15000);
    await closeAll(page);
    // stand eight steps south of a sparkle with nothing else about, the camera behind, so it is ahead on screen
    const nodeId = await Q(page, async (sim) => {
        const Gm = await import(sim), Wd = await import(sim.replace('game.js', 'world.js')), Gd = await import(sim.replace('game.js', 'guide.js'));
        const G = __hz.G, W = __hz.view.W;
        for (const n of W.nodes) {
            if (n.zone !== 'over' || !Gm.nodeShows(G, n)) continue;
            for (const [dx, dz] of [[0, 8], [2, 7.5], [-2, 7.5], [0, 6]]) {
                const x = n.x + dx, z = n.z + dz;
                if (!Wd.walkable(W, 'over', x, z) || Gd.pickAt(G, x, z) || !Wd.findPath(W, 'over', x, z, n.x, n.z)) continue;
                if (Gd.pickables(G).some((t) => t !== n && t.id !== n.id && Math.hypot(t.x - n.x, t.z - n.z) < 2.5)) continue;
                G.player.x = x; G.player.z = z; __hz.view.yawT = 0; __hz.view.snapCamera(G);
                return n.id;
            }
        }
        return null;
    }, SIM);
    await page.waitForTimeout(500);
    const far = nodeId === null ? null : await Q(page, (id) => { const n = __hz.view.W.nodes[id], p = __hz.G.player; const q = __hz.view.project(n.x, (p.y || 0) + 0.2, n.z); return q && q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < innerHeight && ['view', 'cam-zone'].includes(document.elementFromPoint(q.x, q.y)?.id) ? { ...q, id } : null; }, nodeId);
    if (check(!!far, 'a sparkle is in view a few steps off')) {
        const n0 = await bagTotal(page);
        await page.mouse.click(far.x, far.y);
        await page.waitForTimeout(150);
        if (!(await Q(page, () => !!__hz.G.nav))) console.log('  note: the sparkle click started no route', far, await Q(page, () => JSON.stringify({ stack: __hz.ui.stack, nav: __hz.G.nav, near: __hz.G.near, seen: __hz.seen.navend, p: [__hz.G.player.x, __hz.G.player.z] })));
        await until(page, (id) => __hz.G.nav?.target?.kind === 'node' && __hz.G.nav.target.id === id, 'a click on a sparkle walks to that sparkle', 3000, far.id);
        await until(page, (n) => Object.values(__hz.G.bag).reduce((s, v) => s + v, 0) > n, '…and picks it on arrival', 20000, n0);
    }
    // the goal chip walks there; any key takes over
    await page.waitForTimeout(400);
    const ends = await Q(page, () => __hz.seen.navend || 0);
    await click(page, '#hud-goal');
    await until(page, (n) => (__hz.G.nav && __hz.G.nav.target?.id === __hz.goal?.id) || __hz.seen.navend > n, 'tapping the goal walks toward it', 3000, ends);
    await page.keyboard.down('ArrowDown');
    await until(page, () => !__hz.G.nav, 'walking with the keys takes over from the route', 3000);
    await page.keyboard.up('ArrowDown');
    const ends2 = await Q(page, () => __hz.seen.navend || 0);
    await page.keyboard.press('KeyG');
    await until(page, (n) => !!__hz.G.nav || __hz.seen.navend > n, 'G walks to the next goal too', 3000, ends2);
    await Q(page, () => __hz.act({ t: 'stop' }));

    // forage
    const item = await besideNode(page);
    check(!!item, `found a forage node (${item})`);
    const before = await bagTotal(page);
    await page.waitForTimeout(300);
    await until(page, () => __hz.G.near?.kind === 'node' && !__hz.ui.stack.length, 'the node is in reach', 5000);
    await page.keyboard.press('Space');
    await until(page, (n) => Object.values(__hz.G.bag).reduce((s, v) => s + v, 0) > n, 'Space picks the ingredient into the satchel', 10000, before);

    // panels by hotkey
    for (const [key, kind] of [['KeyI', 'satchel'], ['KeyB', 'book'], ['KeyJ', 'journal'], ['KeyM', 'map']]) {
        await page.keyboard.press(key);
        await until(page, (k) => !document.getElementById('panel').hidden && __hz.panels.kind === k, `${key.slice(3)} opens the ${kind}`, 5000, kind);
        if (kind === 'satchel') {
            check(await Q(page, () => [...document.querySelectorAll('#panel-body .ico img')].every((i) => i.complete && i.naturalWidth > 0)), 'satchel icons are the painted ones');
            await shot(page, 'desktop-satchel');
        }
        const tabs = await Q(page, () => [...document.querySelectorAll('#panel-tabs [data-tab]')].map((b) => b.dataset.tab));
        for (const t of tabs.slice(1)) { await click(page, `#panel-tabs [data-tab="${t}"]`); await page.waitForTimeout(80); }
        await page.keyboard.press('Escape');
        await until(page, () => document.getElementById('panel').hidden, `Escape closes the ${kind}`, 5000);
    }

    // craft at the mortar: lavender + lavender → lavender dust, through the stir game
    await give(page, 'lavender', 2);
    await besideStation(page, 'mortar');
    await page.waitForTimeout(300);
    await page.keyboard.press('Space');
    await until(page, () => !document.getElementById('panel').hidden && __hz.panels.kind === 'workshop', 'Space at the mortar opens the workshop', 8000);
    await click(page, '#panel-body [data-rcp="lavdust"]');
    await page.waitForTimeout(150);
    await shot(page, 'desktop-workshop');
    check(await click(page, '#panel-body [data-do="craft"]'), 'the recipe has a craft button');
    await until(page, () => !document.getElementById('stir').hidden, 'crafting starts the stir game', 5000);
    for (let i = 0; i < 3 && await visible(page, 'stir'); i++) { await page.waitForTimeout(400); await page.keyboard.press('Space'); }
    await until(page, () => document.getElementById('stir').hidden, 'the stir game ends', 15000);
    await until(page, () => Object.keys(__hz.G.bag).some((k) => k.startsWith('lavdust|')), 'Lavender Dust lands in the satchel', 8000);
    await closeAll(page);

    // a friend: Pip is in his garden from morning to evening
    await Q(page, () => { __hz.G.clock = 11 * 60; });
    // Pip wanders his garden, so step up beside him and press Space at once, and again if he moved off first
    const toPip = () => Q(page, async (sim) => {
        const Gm = await import(sim);
        const G = __hz.G, s = Gm.npcState(G, 'pip');
        if (!s.present) return false;
        G.player.x = s.x + 0.8; G.player.z = s.z + 0.8;
        return true;
    }, SIM);
    const near = await toPip();
    check(near, 'Pip is out in his garden at 11 am');
    let talking = false;
    for (let i = 0; i < 5 && !talking; i++) {
        if (i) await toPip();
        await page.keyboard.press('Space');
        talking = await page.waitForFunction(() => !document.getElementById('talk').hidden, null, { timeout: 2500 }).then(() => true, () => false);
    }
    check(talking, 'Space beside Pip starts a conversation');
    await until(page, () => { const i = document.getElementById('talk-portrait'); return i.dataset.who === 'pip' && i.complete && i.naturalWidth > 0; }, "Pip's portrait loads", 8000);
    await shot(page, 'desktop-pip');
    check(await finishTalk(page), 'the conversation can be read to the end');
    await closeAll(page);

    // a night's sleep: the next morning brings a letter and day 2
    await Q(page, async (sim) => { const Gm = await import(sim); const G = __hz.G; G.clock = 21 * 60; const d = Gm.world(G).stations.door; G.player.x = d.x; G.player.z = d.z + 2; }, SIM);
    await Q(page, () => __hz.act({ t: 'sleep' }));
    await until(page, () => __hz.G.day === 2, 'sleeping starts day 2', 8000);
    await until(page, () => !document.getElementById('letter').hidden || !document.getElementById('talk').hidden, 'the morning brings a letter', 8000);
    await shot(page, 'desktop-morning');
    await closeAll(page);

    // pause, save and quit, continue
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses', 5000);
    await click(page, '#pause [data-act="settings"]');
    await until(page, () => { const r = document.querySelector('#settings .sheet').getBoundingClientRect(); return document.getElementById('settings').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }, 'Settings opened from Pause is on top of it', 5000);
    await page.focus('#settings input[type=range]');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape with a slider focused closes Settings back to Pause', 5000);
    await click(page, '#pause [data-act="quit"]');
    await until(page, () => __hz.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue', 8000);
    await click(page, '#btn-continue');
    await until(page, () => __hz.mode === 'play' && __hz.G.day === 2 && Object.keys(__hz.G.bag).some((k) => k.startsWith('lavdust|')), 'Continue restores day 2 and the satchel', 8000);
    reportErrors(page, 'desktop');
    await page.context().close();
}

async function drag(page, x0, y0, x1, y1) {
    const cdp = await page.context().newCDPSession(page);
    const pt = (x, y) => [{ x, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8) });
    return async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function phone(w, h, name) {
    console.log(`\n== ${name} ${w}×${h} (touch only)`);
    const page = await openPage(browser, { width: w, height: h }, { touch: true });
    check(await Q(page, () => document.documentElement.scrollWidth <= innerWidth + 1), 'title: no sideways scroll');
    await page.tap('#title-menu [data-act="new"]');
    await until(page, () => __hz.mode === 'play', 'tapping New Apprenticeship starts play');
    await until(page, () => !document.getElementById('touch').hidden, 'the touch deck is shown', 5000);
    await until(page, () => !document.getElementById('talk').hidden, 'Orrin greets the apprentice', 8000);
    await shot(page, `${name}-prologue`);
    check(await finishTalk(page, true), 'tapping reads through the prologue');

    const box = await Q(page, () => { const r = document.getElementById('btn-a').getBoundingClientRect(); return { w: r.width, h: r.height, in: r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0 && r.top >= 0 }; });
    check(box.w >= 44 && box.h >= 44 && box.in, `the action button is ≥44 px and on screen (${Math.round(box.w)}×${Math.round(box.h)})`);

    const z = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.6 }; });
    const p0 = await Q(page, () => [__hz.G.player.x, __hz.G.player.z]);
    const end = await drag(page, z.x, z.y, z.x, z.y - 60);
    await until(page, ([x, zz]) => Math.hypot(__hz.G.player.x - x, __hz.G.player.z - zz) > 1.5, 'dragging the stick walks the apprentice', 20000, p0);
    await end();

    // a tap on the world (right of the stick) walks there
    const tz = await Q(page, () => {
        const r = document.getElementById('cam-zone').getBoundingClientRect(), p = __hz.G.player;
        const q = __hz.view.project(p.x + 2.5, p.y || 0, p.z + 1.5);
        const inside = q && q.x > r.left + 10 && q.x < r.right - 10 && q.y > r.top + 10 && q.y < r.bottom - 10;
        return inside ? q : { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
    await page.touchscreen.tap(tz.x, tz.y);
    await until(page, () => !!__hz.G.nav || __hz.seen.navend > 0, 'tapping the world walks there', 5000);
    await Q(page, () => __hz.act({ t: 'stop' }));
    await page.waitForTimeout(300);
    await closeAll(page);   // the tap may have landed on Orrin or a station, which opens it

    await besideNode(page);
    const before = await bagTotal(page);
    await until(page, () => __hz.G.near?.kind === 'node' && !__hz.ui.stack.length, 'the node is in reach', 5000);
    await page.tap('#btn-a');
    await until(page, (n) => Object.values(__hz.G.bag).reduce((s, v) => s + v, 0) > n, 'tapping ✋ picks the ingredient', 10000, before);

    await page.tap('[data-panel="satchel"]');
    await until(page, () => !document.getElementById('panel').hidden, 'the satchel button opens the satchel', 5000);
    const fit = await Q(page, () => { const r = document.querySelector('#panel .sheet').getBoundingClientRect(); const c = document.querySelector('#panel [data-close]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && c.bottom <= innerHeight && c.height >= 44 && document.documentElement.scrollWidth <= innerWidth + 1; });
    check(fit, 'the satchel fits the screen and its Close button is reachable');
    await shot(page, `${name}-satchel`);
    await page.tap('#panel [data-close]');
    await until(page, () => document.getElementById('panel').hidden, 'Close shuts the satchel', 5000);
    await page.tap('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'the pause button pauses', 5000);
    await shot(page, `${name}-pause`);
    reportErrors(page, name);
    await page.context().close();
}

async function nostorage() {
    console.log('\n== blocked storage');
    const page = await openPage(browser, { width: 1024, height: 700 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hz.mode === 'play', 'the game starts with localStorage throwing');
    await finishTalk(page);
    await Q(page, () => __hz.ff(60));
    check(await Q(page, () => __hz.G.clock > 6 * 60), 'the day runs');
    await page.keyboard.press('Escape');
    await click(page, '#pause [data-act="quit"]');
    await until(page, () => __hz.mode === 'title', 'Save & Quit still returns to the title', 8000);
    reportErrors(page, 'nostorage');
    await page.context().close();
}

for (const [name, fn] of [['desktop', desktop], ['portrait', () => phone(390, 844, 'portrait')], ['landscape', () => phone(844, 390, 'landscape')], ['nostorage', nostorage]]) {
    if (!want(name)) continue;
    try { await fn(); } catch (err) { fails++; console.log('  FAIL threw:', err.message.split('\n')[0]); }
}
await browser.close();
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`);
process.exit(fails ? 1 : 0);
