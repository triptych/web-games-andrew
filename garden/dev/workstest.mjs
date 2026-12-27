/**
 * workstest.mjs — plays the Works, the machine hall under the clock tower, in
 * real Chromium: down the stair, walks round the shaft, stokes the four
 * boilers to full steam by mouse, by the Enter key and by touch, turns a
 * valve, opens a game's card from a table and a screen, checks every GitHub
 * panel's address, rides the lift down and back up, leaves half way through a
 * ride, comes back, and climbs out. Then the same hall on a phone and with
 * reduced motion. Fails on any console error or page error. Needs ?debug.
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/workstest.mjs
 *
 * Env: BASE, THREE_PKG (see browsertest.mjs), SHOTS=0 to skip screenshots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
const OUT = path.join(HERE, 'shots');
const SHOTS = process.env.SHOTS !== '0';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (cond, msg) => {
    if (!cond) throw new Error('FAILED: ' + msg + (errors.length ? '\n  ' + errors.slice(0, 5).join('\n  ') : ''));
    console.log('  ok  ' + msg);
};
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

/** A browser context standing in the garden, with helpers. */
async function open(opts) {
    const ctx = await browser.newContext({ deviceScaleFactor: 1, ...opts });
    await ctx.addInitScript(() => localStorage.clear());
    const page = await ctx.newPage();
    page.setDefaultTimeout(300000);
    if (fs.existsSync(PKG)) {
        await ctx.route('https://unpkg.com/**', (route) => {
            const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
    const G = (expr) => page.evaluate(`(() => { const g = window.__garden; return ${expr}; })()`);
    const until = (expr, timeout = 300000) => page.waitForFunction(`(() => { const g = window.__garden; return ${expr}; })()`, null, { timeout, polling: 100 });
    const frames = (n) => page.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const shot = async (name) => {
        if (!SHOTS) return;
        await frames(4);
        await page.screenshot({ path: path.join(OUT, `works-${name}.jpg`), type: 'jpeg', quality: 80 });
    };
    const stand = async (x, z, yaw, pitch = 0) => {
        await G(`(g.controls.teleport(${x}, ${z}, ${yaw}), g.controls.pitch = ${pitch})`);
        await frames(3);
    };
    /** Where a world point is on the page. */
    const spot = (x, y, z) => page.evaluate(([x, y, z]) => {
        const g = window.__garden, v = new g.camera.position.constructor(x, y, z).project(g.camera);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
    }, [x, y, z]);
    /** Play the hall forward by `s` seconds at a steady 30 steps a second, whatever the frame rate. */
    const play = (s) => G(`(() => { for (let i = 0; i < ${s * 30}; i++) { g.controls.update(1 / 30); g.works.steam.update(1 / 30); g.works.car.update(1 / 30); } })()`);
    /** A walk, stepped the same way, until it ends or `s` seconds are up; the nearest it came to the shaft. */
    const walk = (s) => G(`(() => { let near = 99; for (let i = 0; i < ${s * 30} && g.controls.route; i++) { g.controls.update(1 / 30); near = Math.min(near, Math.hypot(g.controls.pos.x, g.controls.pos.z)); } return { near, ended: !g.controls.route, x: g.controls.pos.x, z: g.controls.pos.z }; })()`);
    await page.goto(`${BASE}/index.html?debug&enter&bigdt&fox=0&pr=0.6&samples=0&w=clear&t=0.42`);
    await until('g?.entered');
    return { ctx, page, G, until, frames, shot, stand, spot, play, walk };
}

/** Down the stair, and the flash over. */
async function goDown({ G, until, frames }) {
    // (asked again until it takes: a door does nothing while the last one is still fading)
    await until('g.roomKind === "works" || (g.throughDoor(true), false)');
    await new Promise((r) => setTimeout(r, 500));
    await frames(4);
}

// ================================================================== with a mouse
{
    const it = await open({ viewport: { width: 1000, height: 600 } });
    const { ctx, page, G, until, frames, shot, stand, spot, play, walk } = it;
    await goDown(it);
    check(errors.length === 0, 'the Works builds without errors');
    check(await G('g.works.boilers.length === 4 && g.works.valves.length === 6'), 'four boilers and six valves');
    await shot('0-hall');

    // the painted floor faces up (the hazard stripe round the shaft was wound face down, and never seen)
    check(await G('(() => { const n = g.works._ringStrip(10, 11, 0).attributes.normal; return n.getY(0) > 0.9 && n.getY(50) > 0.9; })()'), 'the stripes on the floor face up');
    // every place you are sent to stand is clear floor
    const bad = await G(`g.works.things.map((m) => m.userData.what?.stand).filter(Boolean).filter((s) => !g.works.walkable(s.x, s.z) || g.works.world.collidersNear(s.x, s.z).some((c) => Math.hypot(c.x - s.x, c.z - s.z) < c.r + 0.32)).length`);
    check(bad === 0, 'you can stand in front of everything there is to touch');

    // walks go round the shaft (they used to run into its railing and stop)
    await G('(g.controls.teleport(0, 25, 0), g.controls.walkTo([{ x: 0, z: -22 }]))');
    const w = await walk(40);
    check(w.ended && Math.hypot(w.x, w.z + 22) < 0.6 && w.near > 10.5, `a walk to the far side goes round the shaft (${w.near.toFixed(1)} m from its middle)`);
    const away = await G(`(() => { const L = g.works.lift; g.controls.teleport(0, 25, 0); g.controls.walkTo([{ x: L.x, z: L.z + 3 }]); return 1; })()`) && await walk(40);
    check(Math.hypot(away.x, away.z + 23.9) < 0.6, 'and so does the walk to the lift');

    // screens: all drawn within a few seconds, and only what you can see keeps drawing
    await until('g.works.screens.every((s) => s.next > 0)');
    check(true, 'every screen has a picture');
    const redraws = await G(`(() => { const W = g.works, seen = new Set(), old = W._draw; W._draw = (s, t) => { seen.add(s); old.call(W, s, t); }; for (let i = 0; i < 90; i++) W._screens(W.time + i / 30); delete W._draw; for (const s of W.screens) s.next = Math.min(s.next, W.time); const d = g.camera.getWorldDirection(g.camera.position.clone()); return { n: seen.size, all: W.screens.length, behind: [...seen].filter((s) => s.at.clone().sub(g.camera.position).dot(d) < 0).length }; })()`);
    check(redraws.n > 0 && redraws.n < redraws.all && redraws.behind === 0, `only the screens in view are redrawn (${redraws.n} of ${redraws.all})`);

    // the panels all lead to a file and line on GitHub
    await until('g.works.sources.length > 5');
    const urls = await G('g.works.linkPanels.map((m) => { const s = m.userData.screen; if (!g.works.sources.includes(s.state.src)) { s.state.left = 0; g.works._draw(s, g.works.time + 1); } return g.works.sourceUrl(s); })');
    check(urls.length >= 4 && urls.every((u) => /\/blob\/main\/garden\/js\/[\w-]+\.js#L\d+$/.test(u)), `${urls.length} GitHub panels, each to a file and line`);
    check(urls.every((u) => fs.existsSync(path.join(HERE, '../..', u.match(/main\/(.*)#/)[1]))), 'and the files are there');

    // a boiler, by mouse: from across the floor you walk to it, then the shovel goes in
    const b0 = await G('(({ stand, p, n }) => ({ stand, p, n }))(g.works.boilers[0])');
    const face = (b) => ({ x: b.stand.x - Math.sin(b.stand.yaw) * 3.3, z: b.stand.z - Math.cos(b.stand.yaw) * 3.3 });
    await stand(b0.stand.x + Math.sin(b0.stand.yaw) * 6, b0.stand.z + Math.cos(b0.stand.yaw) * 6, b0.stand.yaw);
    let at = await spot(face(b0).x, 1.6, face(b0).z);
    await page.mouse.move(at.x, at.y);
    await frames(3);
    check(/Boiler 1/.test(await page.textContent('#tooltip')) && await page.isVisible('#tooltip'), 'the pointer says what a boiler is');
    await page.mouse.click(at.x, at.y);
    check(await G('!!g.controls.route?.thing'), 'a click on a far boiler walks you there');
    await walk(10);
    const p1 = await G('g.works.boilers[0].p');
    check(p1 > b0.p + 0.2, `and stokes it on arrival (${Math.round(b0.p * 100)} → ${Math.round(p1 * 100)} psi)`);
    await page.mouse.move(5, 300);
    // the Enter key does the one in front of you
    await stand(b0.stand.x, b0.stand.z, b0.stand.yaw, 0.1);
    await page.keyboard.press('Enter');
    check(await G('g.works.steam.ready === 1'), 'Enter stokes the boiler in front of you, into the green');
    await shot('1-boiler');
    await play(30);
    check(await G('g.works.steam.ready === 1'), 'it is still in the green half a minute later');
    await play(200);
    check(await G('g.works.steam.ready === 0 && g.works.boilers[0].p >= 0.3'), 'left alone it cools, and rests at idle');

    // all four, walking between them for real: the round must fit inside the time they hold
    const tour = await G(`(() => {
        const W = g.works, c = g.controls; let s = 0;
        const step = () => { c.update(1 / 30); W.steam.update(1 / 30); s += 1 / 30; };
        c.teleport(0, 25, 0);
        for (const b of W.boilers) {
            W.use(b);
            for (let i = 0; i < 1800 && c.route; i++) step();
            while (b.p < 0.95 && !W.steam.full) { for (let i = 0; i < 15; i++) step(); W.use(b); }
        }
        return { s, full: W.steam.full, ready: W.steam.ready };
    })()`);
    check(tour.full > 0, `a round of all four boilers makes full steam (${tour.s.toFixed(0)} s, walking)`);
    await play(4);
    check(await G('g.works.steam.speed > 2'), 'and the machinery runs faster');
    await stand(0, 25, 0, 0.12);
    await shot('2-full-steam');
    await play(60);
    check(await G('g.works.steam.full <= 0 && g.works.steam.speed < 1.05 && g.works.steam.ready === 0'), 'then it settles, ready to be done again');

    // a valve
    const v = await G('(({ stand, x, y, z }) => ({ stand, x, y, z }))(g.works.valves[1])');
    await stand(v.stand.x, v.stand.z, v.stand.yaw, 0.15);
    at = await spot(v.x, v.y, v.z);
    const rot = await G('g.works.valves[1].wheel.rotation.z');
    await page.mouse.click(at.x, at.y);
    check(await G('g.works.steam.puffs.pool.some((s) => s.p.visible)'), 'a click on a valve lets out a jet of steam');
    await play(5);
    check(await G(`g.works.valves[1].wheel.rotation.z > ${rot} + 5 && !g.works.steam.puffs.pool.some((s) => s.p.visible)`), 'the wheel turned, and the steam cleared');

    // a projector table opens its game's card; Enter closes nothing behind it
    const t = await G('(() => { const w = g.works.things.map((m) => m.userData.what).find((w) => w?.kind === "table" && w.game); return { stand: w.stand, title: w.game.title }; })()');
    await stand(t.stand.x, t.stand.z, t.stand.yaw);
    at = await spot(t.stand.x - Math.sin(t.stand.yaw) * 2.2, 1.9, t.stand.z - Math.cos(t.stand.yaw) * 2.2);
    await page.mouse.click(at.x, at.y);
    check(await page.isVisible('#card') && (await page.textContent('#card-title')) === t.title, `a projector table opens its game’s card (${t.title})`);
    await G('g.ui.closeAll()');
    const gs = await G('(() => { const s = g.works.things.map((m) => m.userData.screen).find((s) => s?.kind === "game" && s.at.y < 3); return { x: s.at.x, y: s.at.y, z: s.at.z, fx: s.facing.x, fz: s.facing.z }; })()');
    await stand(gs.x + gs.fx * 2.4, gs.z + gs.fz * 2.4, Math.atan2(gs.fx, gs.fz));
    at = await spot(gs.x, gs.y, gs.z);
    await page.mouse.click(at.x, at.y);
    check(await page.isVisible('#card'), 'so does a screen with a game on it');
    await shot('3-card');
    await G('g.ui.closeAll()');

    // the lift: shut the gate, sink, and arrive in the Foundry
    await stand(0, -21, 0, 0.1);
    await shot('4-lift');
    at = await spot(0, 1.4, -26);
    await page.mouse.click(at.x, at.y);
    await until('g.works.riding');
    check(await G('g.controls.seated'), 'a click on the lift walks you in, and it takes you');
    await page.mouse.click(500, 500);
    check(await G('!g.controls.route'), 'taps during the ride do not queue a walk');
    await until('g.roomKind === "foundry"');
    check(await G('!g.works.riding && g.works.car.y === 0 && g.works.car.gateOpen === 1'), 'the ride hands over to the Foundry and the car is put back');
    await new Promise((r) => setTimeout(r, 500));
    await until('g.roomKind === "works" || (g.rideLift(false), false)');
    check(await G('g.works.riding && g.works.car.y < -1'), 'coming back, the car rises out of the shaft');
    await G('(g.works.car.ride.t = 0.25, g.works.car.update(0.01))');
    await play(1);
    await shot('5-rising');
    await until('!g.works.riding && !g.controls.route');
    check(await G('Math.hypot(g.controls.pos.x - g.works.liftOut.x, g.controls.pos.z - g.works.liftOut.z) < 0.5 && !g.controls.seated'), 'and you are walked out in front of it');
    await play(6);
    check(await G('g.roomKind === "works" && !g.works.riding'), 'and it does not take you straight down again');

    // leave in the middle of a ride: nothing sticks
    await G('g.works.rideLift("down")');
    await play(1.4);
    await shot('6-sinking');
    await G('g.works.rideLift("down", () => { window.__late = true; })');
    await G('g.linkToGame(g.statues[0].game)');
    await until('!g.below');
    await new Promise((r) => setTimeout(r, 1500));
    check(await G('!g.works.riding && !g.controls.seated && !window.__late && !g.works.inside'), 'travelling away mid-ride frees you and drops the ride');
    await page.keyboard.press('Enter');
    check(await G('g.works.boilers.every((b) => b.p <= 0.46)'), 'and the hall no longer listens to the keyboard');

    // back down, and out by the stair door
    const geo = await G('g.renderer.info.memory.geometries');
    await goDown(it);
    await frames(6);
    const at1 = await G('({ g: g.renderer.info.memory.geometries, t: g.renderer.info.memory.textures })');
    await until('!g.below || (g.throughDoor(false), false)');
    await new Promise((r) => setTimeout(r, 500));
    await goDown(it);
    await frames(6);
    const at2 = await G('({ g: g.renderer.info.memory.geometries, t: g.renderer.info.memory.textures })');
    check(at2.g <= at1.g + 2 && at2.t <= at1.t + 2, `coming and going leaks nothing (${geo} → ${at1.g} → ${at2.g} geometries)`);
    const cost = await page.evaluate(() => {
        const g = window.__garden, r = g.renderer, out = [];
        const auto = r.info.autoReset;
        r.info.autoReset = false;
        for (let k = 0; k < 6; k++) {
            g.camera.position.set(Math.sin(k) * 24, 1.65, Math.cos(k) * 24);
            g.camera.rotation.set(0.1, k, 0, 'YXZ');
            g.camera.updateMatrixWorld();
            r.info.reset();
            r.render(g.works.scene, g.camera);
            out.push(r.info.render.calls);
        }
        r.info.autoReset = auto;
        return Math.max(...out);
    });
    check(cost < 150, `the hall draws in ${cost} calls at most`);
    await stand(0, 25, 0);
    await G('g.controls.walkTo([{ x: g.works.exit.x, z: g.works.exit.z }])');
    await until('!g.below');
    check(errors.length === 0, 'walking into the stair door climbs out, with no errors');
    await ctx.close();
}

// ================================================================== on a phone, with reduced motion
{
    const it = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const { ctx, page, G, until, shot, stand, spot } = it;
    await goDown(it);
    await new Promise((r) => setTimeout(r, 1300));
    await shot('7-phone');
    const b = await G('(({ stand }) => stand)(g.works.boilers[1])');
    await stand(b.x, b.z, b.yaw, 0.1);
    const at = await spot(b.x - Math.sin(b.yaw) * 3.3, 1.5, b.z - Math.cos(b.yaw) * 3.3);
    await page.touchscreen.tap(at.x, at.y);
    check(await G('g.works.boilers[1].p > 0.5'), 'a tap on a phone stokes a boiler');
    await shot('8-phone-boiler');
    await stand(0, -22, 0);
    const l = await spot(0, 1.4, -26);
    await page.touchscreen.tap(l.x, l.y);
    await until('g.roomKind === "foundry"');
    check(true, 'a tap takes the lift');
    await new Promise((r) => setTimeout(r, 500));
    await until('g.roomKind === "works" || (g.rideLift(false), false)');
    check(await G('!g.works.riding && Math.hypot(g.controls.pos.x - g.works.liftOut.x, g.controls.pos.z - g.works.liftOut.z) < 0.5'), 'with reduced motion there is only the fade, both ways');
    check(errors.length === 0, 'no errors');
    await ctx.close();
}

await browser.close();
console.log('workstest: all passed');
