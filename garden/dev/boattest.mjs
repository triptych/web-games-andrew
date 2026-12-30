/**
 * boattest.mjs — the flying rowboat and the midnight fireworks, in real Chromium.
 *
 * Boat: moored clear of the dock with its rope to the bollard; a click walks you
 * over and boards; the circuit clears every tree, tower and mast by a good margin,
 * keeps near the coast and never jerks; a drag looks about without ending the
 * ride; a tap (and Esc, and a tap in the cut scene) does what it says, from any
 * part of the circuit; travelling by the map while aloft gets you there; you are
 * always left on the dock with the walking back. Fireworks: ?fireworks starts a
 * show at once, every shell bursts, no more points are uploaded than were written,
 * the show ends, and with reduced motion nothing strobes. Desktop, then a phone
 * (390×844, touch).
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/boattest.mjs
 *
 * Env: BASE, THREE_PKG, PW_CHROMIUM_PATH (see browsertest.mjs), ONLY=boat|fireworks|phone.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
const OUT = path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
let browser;
const check = (cond, msg) => {
    if (!cond) throw new Error(msg);
    console.log('  ok  ' + msg);
};

async function open(viewport, query, extra = {}) {
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, ...extra });
    const page = await ctx.newPage();
    page.setDefaultTimeout(120000);
    if (fs.existsSync(PKG)) {
        await ctx.route('https://unpkg.com/**', (route) => {
            const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto(`${BASE}/index.html?debug=1&pr=0.5&bigdt&enter&fox=0&dragonfly=0&samples=0&w=clear&t=0.4${query}`);
    await page.waitForFunction(() => window.__garden?.entered, null, { timeout: 240000 });
    // flying is stepped by hand, a thirtieth of a second at a time: software GL is far too slow to judge it by the clock
    await page.evaluate(() => {
        const b = window.__garden.boat;
        window.fly = (until, max = 400) => {
            const done = new Function('b', 'return ' + until);
            const out = { s: 0, speed: 0, turn: 0, view: 0 };
            const cam = window.__garden.camera, wrap = (d) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
            const at = b.group.position.clone();
            let t = performance.now() / 1000, yaw = b.group.rotation.y, look = cam.rotation.y, phase = b.phase;
            while (out.s < max && !done(b)) {
                out.s += 1 / 30;
                t += 1 / 30;
                b.update(1 / 30, t);
                out.speed = Math.max(out.speed, at.distanceTo(b.group.position) * 30);
                out.turn = Math.max(out.turn, wrap(b.group.rotation.y - yaw) * 30);
                if (b.phase === 'flight' && phase === 'flight') out.view = Math.max(out.view, wrap(cam.rotation.y - look) * 30);
                at.copy(b.group.position);
                yaw = b.group.rotation.y;
                look = cam.rotation.y;
                phase = b.phase;
            }
            out.done = !!done(b);
            return out;
        };
    });
    return { ctx, page };
}

const frames = (page, n) => page.evaluate((n) => new Promise((r) => {
    let k = 0;
    const f = () => (++k >= n ? r() : requestAnimationFrame(f));
    requestAnimationFrame(f);
}), n);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 180000 });
const fly = (page, until) => page.evaluate((u) => window.fly(u), until);
const phase = (page) => page.evaluate(() => window.__garden.boat.phase);
const landed = async (page, how) => {
    const r = await fly(page, "b.phase === 'idle'");
    const s = await page.evaluate(() => {
        const { boat, controls, world } = window.__garden, c = controls;
        return { d: Math.hypot(c.pos.x - boat.stand.x, c.pos.z - boat.stand.z), on: c.enabled, deck: world.onDeck(c.pos.x, c.pos.z), wings: boat.wings.some((w) => w.pivot.visible), rope: boat.rope.visible, yaw: Math.abs(boat.group.rotation.y) };
    });
    check(r.done && s.d < 0.1 && s.on && s.deck && !s.wings && s.rope && s.yaw < 0.2, `${how}: back on the dock in ${r.s.toFixed(0)} s, walking again, the boat moored with its wings away`);
    return r;
};

async function boat() {
    console.log('the rowboat, 1000x640');
    const { page } = await open({ width: 1000, height: 640 }, '');
    await frames(page, 2);
    const moor = await page.evaluate(() => {
        const { boat, world, layout } = window.__garden;
        const V = boat.group.position.constructor, hull = boat.group.children[0];
        const p = hull.geometry.attributes.position, v = new V();
        let dockGap = Infinity;
        for (let i = 0; i < p.count; i++) dockGap = Math.min(dockGap, v.fromBufferAttribute(p, i).applyMatrix4(hull.matrixWorld).x - 1.7);
        const end = (s) => new V(0, s * 0.5, 0).applyMatrix4(boat.rope.matrixWorld);
        const bow = boat.group.localToWorld(new V(0, 0.55, 1.7)), bollard = new V(boat.bollard.x, boat.bollard.y, boat.bollard.z);
        const near = (q) => Math.min(end(-1).distanceTo(q), end(1).distanceTo(q));
        return { dockGap, rope: Math.max(near(bow), near(bollard)), y: boat.group.position.y, deck: world.walkHeight(boat.stand.x, boat.stand.z) - layout.dock.y, depth: world.groundAt(boat.home.x, boat.home.z) };
    });
    check(moor.dockGap > 0.1 && moor.dockGap < 1 && moor.depth < -1, `she floats ${moor.dockGap.toFixed(2)} m off the dock's edge, in ${(-moor.depth).toFixed(1)} m of water`);
    check(moor.rope < 0.05 && Math.abs(moor.deck) < 0.01 && Math.abs(moor.y) < 0.6, 'the rope runs from her bow to the bollard, and you board from the deck');

    // click her from along the dock
    const at = await page.evaluate(() => {
        const { boat, controls, camera } = window.__garden;
        controls.teleport(0.2, boat.home.z - 7, Math.PI);
        controls.pitch = -0.25;
        controls.update(0.01);
        camera.updateMatrixWorld();
        const v = boat.group.position.clone();
        v.y += 0.35;
        v.project(camera);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
    });
    await frames(page, 1);
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction(() => window.__garden.boat.busy, null, { timeout: 90000 });
    check(true, 'a click on her walks you over and climbs in');

    // the whole circuit
    await fly(page, "b.phase === 'flight'");
    const whole = await fly(page, "b.phase === 'unmorph'");
    check(whole.done && whole.s > 90 && whole.s < 190, `once round the island takes ${(whole.s / 60).toFixed(1)} minutes`);
    check(whole.speed < 11 && whole.turn < 1.5 && whole.view < 2, `smoothly: ${whole.speed.toFixed(1)} m/s, turning ${whole.turn.toFixed(2)} rad/s and the view ${whole.view.toFixed(2)} rad/s at most`);
    await landed(page, 'the whole way round');

    // nothing stands in the way of it, nor of the way home from anywhere on it
    const clear = await page.evaluate(() => {
        const g = window.__garden, b = g.boat, V = b.group.position.constructor;
        const own = new Set();
        b.group.traverse((o) => own.add(o));
        own.add(b.rope);
        // tall things as points: every vertex over 12 m up that isn't sky, sea or smoke
        const pts = [], v = new V(), m = b.group.matrixWorld.clone();
        const take = (o, mat) => {
            const p = o.geometry.attributes.position;
            o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
            const s = o.geometry.boundingSphere.clone().applyMatrix4(mat);
            if (s.center.y + s.radius < 12 || s.center.length() > 320 || s.radius > 330) return;
            for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).applyMatrix4(mat).y > 12) pts.push([v.x, v.y, v.z]);
        };
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
            if (!o.isMesh || own.has(o) || !o.visible || o.material?.isShaderMaterial || (o.material?.transparent && o.material.depthWrite === false)) return;
            if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); take(o, m); }
            else take(o, o.matrixWorld);
        });
        const cells = new Map(), C = 6, key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
        for (const p of pts) { const k = key(p[0], p[2]); (cells.get(k) ?? cells.set(k, []).get(k)).push(p); }
        const gap = (q) => {
            let best = C;
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get(key(q.x + i * C, q.z + j * C)) ?? []) best = Math.min(best, Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z));
            return best;
        };
        let round = C, home = C, homeU = 0, off = 0, n = 0;
        for (let u = 0; u <= 1; u += 0.002) round = Math.min(round, gap(b.path.getPointAt(u, v)));
        const phase = b.phase, onPhase = b.onPhase;
        b.onPhase = null;
        for (let u = 0.01; u < 0.93; u += 0.02) {
            b.phase = 'flight';
            b.u = u;
            b.home2 = null;
            b.skip();
            for (let s = 0; s <= 1; s += 0.01) { const d = gap(b.home2.curve.getPointAt(s, v)); if (d < home) { home = d; homeU = u; } }
            // how far off the land the circuit runs
            b.path.getPointAt(u, v);
            const r = Math.hypot(v.x, v.z);
            let c = r;
            while (c > 0 && g.island.heightAt((v.x / r) * c, (v.z / r) * c) < 0) c -= 2;
            off += r - c;
            n++;
        }
        b.home2 = null;
        b.phase = phase;
        b.u = 0;
        b.onPhase = onPhase;
        return { pts: pts.length, round, home, homeU, off: off / n };
    });
    check(clear.pts > 500 && clear.round > 3.5, `nothing comes within ${clear.round.toFixed(1)} m of the circuit (${clear.pts} high points checked)`);
    check(clear.home > 3.5, `nor of the short way home from any part of it (nearest ${clear.home.toFixed(1)} m, from u ${clear.homeU.toFixed(2)})`);
    // (measured straight in towards the hub, so across the bays it reads long; the old circle averaged some 120 m)
    check(clear.off < 80, `the circuit keeps near the coast (${clear.off.toFixed(0)} m off on average)`);

    // a drag looks about; it doesn't end the ride. Then a click does.
    const board = () => page.evaluate(() => window.__garden.boat.board());
    await board();
    await fly(page, "b.t > 1");
    await page.mouse.click(500, 320);
    const hurried = await fly(page, "b.phase === 'board'");
    check(hurried.done && hurried.s < 3, `a click hurries the cut scene along (${hurried.s.toFixed(1)} s)`);
    await fly(page, "b.phase === 'flight' && b.u > 0.3");
    await page.mouse.move(500, 320);
    await page.mouse.down();
    await page.mouse.move(380, 330, { steps: 4 });
    await page.mouse.up();
    const look = await page.evaluate(() => ({ yaw: window.__garden.boat.look.yaw, home: !!window.__garden.boat.home2 }));
    check(Math.abs(look.yaw) > 0.2 && !look.home && (await phase(page)) === 'flight', `a drag turns the view (${look.yaw.toFixed(2)} rad) and the ride goes on`);
    await frames(page, 1);
    await shot(page, 'boat1-aloft');
    await page.mouse.click(500, 320);
    check(await page.evaluate(() => !!window.__garden.boat.home2), 'a click turns her for home');
    await fly(page, 'b.home2 && b.home2.s > 0.45');
    await frames(page, 1);
    await shot(page, 'boat2-home');
    const short = await landed(page, 'the short way');
    check(short.s < 30, 'the short way is short');
    for (const u of [0.01, 0.05, 0.6, 0.9]) {
        await board();
        await fly(page, `b.phase === 'flight' && b.u >= ${u}`);
        // (Esc behind an open map closes the map, not the ride)
        if (u === 0.6) {
            await page.keyboard.press('m');
            await page.waitForFunction(() => window.__garden.ui.open === 'map');
            await page.keyboard.press('Escape');
            check(await page.evaluate(() => !window.__garden.ui.open && !window.__garden.boat.home2), 'Esc closes the map first, and she flies on');
        }
        await page.keyboard.press('Escape');
        const r = await landed(page, `Esc at ${Math.round(u * 100)}% of the way`);
        check(r.turn < 4 && r.speed < 42 && r.s < 32, `  without a jerk (${r.turn.toFixed(1)} rad/s, ${r.speed.toFixed(0)} m/s)`);
    }

    // travelling by the map from the air gets you there, and leaves her at the dock
    await board();
    await fly(page, "b.phase === 'flight' && b.u > 0.2");
    await page.evaluate(() => window.__garden.linkToGame(window.__garden.statues[30].game));
    await page.waitForFunction(() => {
        const g = window.__garden, s = g.controls.standFor(g.statues[30]);
        return !g.boat.busy && g.controls.enabled && Math.hypot(g.controls.pos.x - s.x, g.controls.pos.z - s.z) < 0.6;
    }, null, { timeout: 60000 });
    await frames(page, 3);
    const away = await page.evaluate(() => {
        const g = window.__garden, b = g.boat;
        return { cam: Math.hypot(g.camera.position.x - g.controls.pos.x, g.camera.position.z - g.controls.pos.z), d: Math.hypot(b.group.position.x - b.home.x, b.group.position.z - b.home.z), wings: b.wings.some((w) => w.pivot.visible) };
    });
    check(away.cam < 0.5 && away.d < 0.1 && !away.wings, 'travelling to a statue from the air works, and she is back at the dock');
    await browser.close();
}

async function fireworks() {
    for (const calm of [false, true]) {
        console.log(calm ? 'the fireworks, reduced motion' : 'the fireworks');
        const { page } = await open({ width: 1000, height: 640 }, '&fireworks', calm ? { reducedMotion: 'reduce' } : {});
        check(await page.evaluate(() => /look up/.test(document.getElementById('hint').textContent) || window.__garden.fireworks.time > 1), '?fireworks starts the show');
        const r = await page.evaluate(() => {
            const F = window.__garden.fireworks;
            F.stop();
            F.start();
            const out = { shells: F.queue.length, booms: 0, launches: 0, types: new Set(), strobes: 0, t: 0 };
            const mock = (n) => { const f = F.audio[n]; F.audio[n] = () => out[n === 'fireworkBoom' ? 'booms' : 'launches']++; return () => (F.audio[n] = f); };
            const undo = [mock('fireworkBoom'), mock('fireworkLaunch')];
            const emit = F.emit;
            F.emit = function (x, y, z, o = {}) {
                const i = this.cursor;
                emit.call(this, x, y, z, o);
                if (this.geo.attributes.aKind.array[i] === 2) out.strobes++;
            };
            const burst = F._burst;
            F._burst = function (s) { out.types.add(s.type); out.sideways = Math.abs(this.side.y); burst.call(this, s); };
            const step = F.update;
            for (; out.t < 90 && F.active; out.t += 1 / 30) step.call(F, 1 / 30, 600);
            delete F.emit;
            delete F._burst;
            undo.forEach((f) => f());
            // what one ordinary frame sends to the GPU
            const a = F.geo.attributes.position;
            a.clearUpdateRanges();
            F.emit(0, 50, 0, {});
            F.emit(0, 50, 0, {});
            step.call(F, 1e-3, 600);
            out.sent = a.updateRanges.reduce((n, q) => n + q.count, 0) / 3;
            return { ...out, types: [...out.types], glow: F.glow };
        });
        check(r.booms === r.shells && r.launches === r.shells && r.shells > 25, `every one of ${r.shells} shells goes up and bursts`);
        check(r.t > 25 && r.t < 50 && r.types.length >= 5 && r.types.includes('willow'), `the show runs ${r.t.toFixed(0)} s, with ${r.types.length} kinds of shell`);
        check(r.sent === 2, 'only the points that changed are sent to the GPU');
        check(calm ? r.strobes === 0 : r.strobes > 0, calm ? 'nothing strobes' : 'the silver ones glitter');
        if (!calm) {
            // a heart, a star and a willow over the island, from the dock
            await page.evaluate(() => {
                const g = window.__garden, F = g.fireworks;
                g.sky.setTime(0.97);
                g.controls.teleport(g.layout.spawn.x, g.layout.spawn.z, 0);
                g.controls.pitch = 0.25;
                window.step = F.update.bind(F);
                F.update = () => window.step(1e-4, 600);
            });
            await frames(page, 4);
            await page.evaluate(() => {
                const F = window.__garden.fireworks;
                F.start();
                F.stop();
                [['heart', -45], ['star', 5], ['willow', 50]].forEach(([type, lat]) => {
                    F._launch({ finale: false, lat });
                    Object.assign(F.rockets.at(-1), { type, rise: 2 });
                });
                for (let i = 0; i < 88; i++) window.step(1 / 30, 600);
            });
            await frames(page, 2);
            await shot(page, 'boat3-fireworks');
        }
        await browser.close();
    }
}

async function phone() {
    console.log('phone 390x844, touch');
    const { page } = await open({ width: 390, height: 844 }, '', { hasTouch: true, isMobile: true });
    await page.evaluate(() => window.__garden.boat.board());
    await fly(page, "b.phase === 'flight' && b.u > 0.3");
    check(/tap to turn for home/.test(await page.evaluate(() => document.getElementById('hint').textContent)) || (await page.evaluate(() => /port/.test(document.getElementById('hint').textContent))), 'the hints speak of tapping');
    await frames(page, 1);
    await shot(page, 'boat4-phone');
    await page.touchscreen.tap(195, 500);
    check(await page.evaluate(() => !!window.__garden.boat.home2), 'a tap turns her for home');
    await landed(page, 'by touch');
    await browser.close();
}

try {
    const only = process.env.ONLY;
    if (!only || only === 'boat') await boat();
    if (!only || only === 'fireworks') await fireworks();
    if (!only || only === 'phone') await phone();
    if (errors.length) throw new Error('errors:\n' + errors.join('\n'));
    console.log('PASS');
} catch (e) {
    console.error('FAIL', e.message);
    if (errors.length) console.error(errors.join('\n'));
    await browser?.close();
    process.exit(1);
}
