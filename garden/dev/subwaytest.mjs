/**
 * subwaytest.mjs — drives the hut's train ticket in real Chromium: into the hut,
 * click the ticket, wait for the train at Hearthside, board it, ride (shortened
 * with ?ride=SECONDS), step off at Prism Halt, walk through the passage into the
 * Spectrum Rotunda, touch the pool, board again, ride home and climb the stair.
 * Then a second visit: dozing through the ride, and leaving half way.
 * Fails on any console error or page error. Screenshots -> garden/dev/shots/.
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/subwaytest.mjs
 *
 * Env: BASE, THREE_PKG (see browsertest.mjs), RIDE (seconds, default 24), VERBOSE=1.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
const RIDE = process.env.RIDE ?? '24';
const OUT = path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const check = (cond, msg) => {
    if (!cond) throw new Error('FAILED: ' + msg);
    console.log('  ok  ' + msg);
};

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => localStorage.clear());
const page = await ctx.newPage();
if (fs.existsSync(PKG)) {
    await ctx.route('https://unpkg.com/**', (route) => {
        const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
        const file = path.join(PKG, rel);
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    else if (process.env.VERBOSE) console.log('   console.' + m.type(), m.text());
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const frames = (n) =>
    page.evaluate((n) => new Promise((r) => {
        let k = 0;
        const f = () => (++k >= n ? r() : requestAnimationFrame(f));
        requestAnimationFrame(f);
    }), n);
const shot = (name) => page.screenshot({ path: path.join(OUT, 'subway-' + name + '.png'), timeout: 180000 });
const sub = () => page.evaluate(() => {
    const s = window.__garden.subway;
    return s && { state: s.state, at: s.at, zt: s.zt, tRide: s.tRide, doorAmt: s.doorAmt, below: window.__garden.below };
});
const waitState = (state, timeout = 120000) => page.waitForFunction((st) => window.__garden.subway?.state === st, state, { timeout });
/** Runs the line and the walk on by `sec` seconds at sixty steps a second, without drawing; stops early on `stop`. */
const step = (sec, stop = 'false', dt = 1 / 60) => page.evaluate(`(() => {
    const g = window.__garden, s = g.subway, c = g.controls;
    for (let t = 0; t < ${sec} && !(${stop}); t += ${dt}) { c.update(${dt}); s.update(${dt}, s.time, g.camera, c); }
    return ${stop};
})()`);
/** A real click on a point in the world. */
const clickWorld = async (x, y, z) => {
    await frames(2);
    const p = await page.evaluate(([x, y, z]) => {
        const c = window.__garden.camera, v = c.position.clone().set(x, y, z).project(c);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, ok: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
    }, [x, y, z]);
    if (!p.ok) throw new Error(`FAILED: (${x}, ${y}, ${z}) is not on the screen`);
    await page.mouse.click(p.x, p.y);
};
const hud = () => page.evaluate(() => ({ hint: document.getElementById('hint').textContent, zone: document.getElementById('hud-zone').textContent, doze: !document.getElementById('subway-doze').hidden }));
const goto = (x, z, yaw, pitch = -0.05) => page.evaluate(([x, z, yaw, pitch]) => {
    const c = window.__garden.controls;
    c.teleport(x, z, yaw);
    c.pitch = pitch;
}, [x, z, yaw, pitch]);

try {
    await page.goto(`${BASE}/index.html?debug=1&pr=0.5&bigdt&enter=1&t=0.36&ride=${RIDE}&fox=0`);
    await page.waitForFunction(() => window.__garden?.entered, null, { timeout: 180000 });
    await frames(2);

    // the hut is sited before the statues, lamps and benches are built; none may stand
    // under its roof (the eaves reach 2.95 m by 2.75 m from its centre) or crowd its walls
    const crowd = await page.evaluate(() => {
        const g = window.__garden, h = g.world.hut;
        const face = Math.atan2(h.out.x - h.cx, h.out.z - h.cz), c = Math.cos(face), s = Math.sin(face);
        const things = g.layout.spokes.flatMap((sp) => [
            ...sp.statues.map((st) => ({ name: `the ${st.game.title} statue`, x: st.x, z: st.z, r: 1 })),
            ...sp.lamps.map((l) => ({ name: 'a lamp', x: l.x, z: l.z, r: 0.3 })),
            ...sp.benches.map((b) => ({ name: 'a bench', x: b.x, z: b.z, r: 1 })),
        ]);
        return things.filter((t) => {
            const dx = t.x - h.cx, dz = t.z - h.cz;
            const lx = dx * c - dz * s, lz = dx * s + dz * c;
            return Math.abs(lx) < 2.95 + t.r + 0.5 && Math.abs(lz) < 2.75 + t.r + 0.5;
        }).map((t) => t.name);
    });
    check(crowd.length === 0, `nothing stands in the hut (${crowd.join(', ') || 'clear'})`);

    // into the hut, and the ticket on the desk
    await page.evaluate(() => window.__garden.throughDoor(true, 'hut'));
    await page.waitForFunction(() => window.__garden.below && window.__garden.hut, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await goto(0.5, -0.4, 0, -0.55);
    await frames(3);
    await shot('01-hut-ticket');
    const tk = await page.evaluate(() => {
        const g = window.__garden, h = g.hut;
        const v = h.ticketPos.clone().project(g.camera);
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, onscreen: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
    });
    check(tk.onscreen, 'the ticket is in view from the desk');
    await page.mouse.click(tk.x, tk.y);
    await page.waitForFunction(() => window.__garden.subway?.state, null, { timeout: 120000 });
    check((await sub()).below, 'clicking the ticket puts the player in the subway');

    // the platform and the arriving train
    await frames(3);
    await shot('02-platform-waiting');
    await waitState('arriving');
    await goto(-3.2, -8, -Math.PI / 2, -0.05);
    await frames(4);
    await shot('03-train-arriving');
    await waitState('docked');
    await frames(3);
    await shot('04-train-docked');
    check((await sub()).doorAmt === 1, 'the doors are open at Hearthside');

    // look at the exit stair
    await goto(-7, -22, Math.PI, -0.1);
    await frames(3);
    await shot('05-stair-entrance');

    // board: walk through a door
    // a click on the carriage floor, seen through a window, from a spot with no door in front of it:
    // the walk has to find its own way round to a door
    await goto(-4.2, 0.4, -Math.PI / 2, -0.35);
    await clickWorld(-0.6, 0, 0.4);
    check(await step(12, "s.inTrainAisle(c.pos.x, c.pos.z)"), 'a click on the carriage floor walks in by the nearest door');
    await step(12, "s.state === 'ride'");
    await frames(3);
    await shot('06-ride-start');
    check((await sub()).state === 'ride', 'the train has left Hearthside');
    // let it get going, then look out of the window at the tunnel
    await page.waitForTimeout(2500);
    await goto(0.0, 18.85, -Math.PI / 2, 0.0);
    await frames(3);
    await shot('07-ride-window');
    await goto(0.0, 18.85, Math.PI / 2 + 0.3, 0.0);
    await frames(3);
    await shot('08-ride-other-window');
    await goto(0.0, 18.85, 0, -0.05);
    await frames(2);
    await shot('09-ride-aisle');

    // jump through the zones to see them (positions along the line)
    for (const [name, f] of [['brick', 0.36], ['cavern', 0.5], ['rock', 0.55], ['aurora', 0.8]]) {
        await page.evaluate((f) => {
            const s = window.__garden.subway;
            s.__hold = s.D * f;
        }, f);
        await goto(0.0, 14.5, Math.PI / 2, 0.0);
        await frames(3);
        await shot('zone-' + name);
        await goto(0.0, 14.5, -Math.PI / 2, 0.0);
        await frames(2);
        await shot('zone-' + name + '-right');
    }
    await page.evaluate(() => (window.__garden.subway.__hold = null));
    await step(60, "s.state === 'docked'");
    await frames(3);
    const at = await sub();
    check(at.at === 'B', 'arrived at Prism Halt');
    await shot('10-prism-halt');
    await step(25);
    check((await sub()).state === 'docked', 'the train waits while its rider is still aboard');

    // off the train, through the passage
    await goto(-4.5, 0, Math.PI / 2, -0.05);
    await frames(3);
    await shot('11-prism-platform');
    await goto(-14, 0, Math.PI / 2, -0.05);
    await frames(3);
    await shot('12-passage');
    await goto(-23.5, 0, Math.PI / 2, 0.0);
    await frames(3);
    await shot('13-rotunda-entrance');
    await goto(-24, -12, Math.PI + 0.2, -0.1);
    await frames(3);
    await shot('14-rotunda-pool');
    await goto(-44, 15, 0, 0.45);
    await frames(3);
    await shot('15-rotunda-dome');
    await goto(-44, -14.5, Math.PI, -0.35);
    await frames(2);
    await goto(-44, 14, 0, -0.15);
    await clickWorld(-43, 0.34, 6);
    const awake = () => page.evaluate(() => window.__garden.subway.rotunda.awake);
    check((await awake()) === 1, 'a click on the water wakes the crystal behind it');
    // the keyboard's way: walk up to one
    await page.evaluate(() => {
        const g = window.__garden, o = g.subway.rotunda.obelisks[4];
        g.controls.teleport(-44 + o.x * 1.12, o.z * 1.12, 0);
    });
    await step(0.2);
    check((await awake()) === 2, 'walking up to a crystal wakes it');
    await goto(-44, 14, 0, -0.1);
    await page.evaluate(() => {
        for (let i = 0; i < 8; i++) window.__garden.subway.touchPool({ x: -44 + Math.sin((i + 0.5) * Math.PI / 4) * 5, z: Math.cos((i + 0.5) * Math.PI / 4) * 5 });
    });
    await step(2);
    check((await awake()) === 8 && (await hud()).hint.includes('alight'), 'all eight awake, and the room answers');
    await frames(3);
    await shot('16-pool-ripple');

    // back to the train and home
    // on foot all the way, from the far side of the pool
    await page.evaluate(() => {
        const c = window.__garden.controls;
        c.teleport(-60, 6, 0);
        c.walkTo([{ x: -0.3, z: 18.85 }]);
    });
    check(await step(60, "s.inTrainAisle(c.pos.x, c.pos.z)"), 'one walk leads from behind the pool, through the passage, onto the train');
    await step(12, "s.state === 'ride'");
    check((await sub()).at === 'B' && (await sub()).state === 'ride', 'riding home from Prism Halt');
    await step(60, "s.state === 'docked'");
    check((await sub()).at === 'A', 'back at Hearthside');
    check((await hud()).hint.includes('WAY OUT'), 'the way out is pointed out');

    // out: walking at a real sixty steps a second, on the keys, up the stair and through the door
    await goto(-7, -30, Math.PI / 2, 0);
    await page.keyboard.down('w');
    check(await step(6, 'c.pos.x < -14', 1 / 60), 'the stair can be climbed on the keys');
    await page.waitForFunction(() => window.__garden.roomKind === 'hut', null, { timeout: 60000 });
    await page.keyboard.up('w');
    check(true, 'the door at the top leads back into the hut');
    await page.waitForTimeout(1200);
    await frames(3);
    await shot('17-back-in-hut');
    check(await page.evaluate(() => !window.__garden.subway.sound?.on && window.__garden.subway.doze.hidden), 'the railway is quiet once you have left');

    // a second visit starts afresh, and the ride can be slept through
    await page.evaluate(() => window.__garden.startSubway());
    await page.waitForFunction(() => window.__garden.roomKind === 'subway', null, { timeout: 60000 });
    await page.waitForTimeout(600);
    check((await awake()) === 0 && (await sub()).at === 'A', 'the second visit starts at Hearthside, the crystals asleep again');
    await step(30, "s.state === 'docked'");
    await goto(0.3, 4.35, Math.PI, 0);
    await step(12, "s.state === 'ride' && s.tRide > 5");
    check((await hud()).doze, 'the ride offers a doze');
    await page.click('#subway-doze');
    await page.waitForFunction(() => window.__garden.subway.tRide / window.__garden.subway.rideTime >= 0.93, null, { timeout: 60000 });
    check(!(await hud()).doze, 'a doze wakes you near the far end');
    // leaving half way, by the map
    await page.evaluate(() => window.__garden.throughDoor(false, 'hut'));
    await page.waitForFunction(() => !window.__garden.below, null, { timeout: 60000 });
    check((await sub()).state === 'idle' && !(await hud()).doze, 'leaving in mid ride puts everything away');
} finally {
    await browser.close();
}
if (errors.length) {
    console.log(errors.join('\n'));
    process.exit(1);
}
console.log('subway test passed');
