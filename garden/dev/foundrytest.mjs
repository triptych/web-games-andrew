/**
 * foundrytest.mjs — the Robot Foundry in real Chromium: down the stair into the
 * Works, walk into the lift at the far end, ride it down into the Foundry, and
 * walk the main line from the head shop past the body shop, the arm line and
 * the leg line to the test rig, the paint booth and the release plate, out on
 * to the catwalk over the pit to watch a unit set off for the exit and walk
 * into the gap where the gangway broke away; then back into the lift and up
 * to the Works. Checks the lines are really building robots (parts appear
 * station by station), that finished units stand up, walk into the gap and
 * burn, that the walls and the fences
 * hold, and fails on any console or page error. Needs ?debug.
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/foundrytest.mjs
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => localStorage.clear());
if (fs.existsSync(PKG)) {
    await ctx.route('https://unpkg.com/**', (route) => {
        const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
        const file = path.join(PKG, rel);
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
const G = (expr) => page.evaluate(`(() => { const g = window.__garden; return ${expr}; })()`);
const until = (expr, timeout = 600000) => page.waitForFunction(`(() => { const g = window.__garden; return ${expr}; })()`, null, { timeout });
const frames = (n) => page.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
/** Stand somewhere until the HUD says you have been there long enough to have found the place. */
const place = async (id) => {
    await until(`g.foundry.zone === ${JSON.stringify(id)}`, 60000);
    check(await G(`g.foundry.log.${id} === true`), `the place is found: ${await G('document.getElementById("fd-where").textContent')} (next along: ${await G('document.getElementById("fd-next").textContent')})`);
};
/**
 * Click, and see that `expr` comes true. The controls take a press longer than 1.2 s for a hold, not a
 * click, and one slow software-rendered frame can stretch it that far: such a lost click is made again.
 */
const clickFor = async (p, expr) => {
    for (let i = 0; i < 4; i++) {
        await page.mouse.click(p.x, p.y);
        if (await until(expr, 15000).then(() => true, () => false)) return true;
        console.log('     (click again)');
    }
    return false;
};
const shot = async (name) => {
    if (!SHOTS) return;
    await frames(4);
    await page.screenshot({ path: path.join(OUT, `foundry-${name}.png`), timeout: 300000 });
};
const stand = async (x, z, yaw, pitch = 0, n = 12) => {
    await G(`(() => { g.controls.teleport(${x}, ${z}, ${yaw}); g.controls.pitch = ${pitch}; })()`);
    await frames(n);
};

await page.goto(`${BASE}/index.html?debug&enter&pr=0.6&t=0.42`);
await until('g?.entered', 900000);
check(errors.length === 0, 'the garden loads without errors');

// ---------------------------------------------------------------- the Works and its lift
await G('g.throughDoor(true)');
await until('g.below && g.roomKind === "works"', 300000);
await frames(20);
check(await G('!!g.works.lift && !!g.works.liftHit'), 'the Works has a lift');
const lift = await G('g.works.lift');
check(Math.abs(lift.x) < 0.01 && lift.z < -24, `at the far end of the hall from the stair (${lift.z.toFixed(1)})`);
await stand(0, -12, 0, 0.12, 15);
await shot('0-works-lift');
// walk in
await G(`(() => { g.controls.teleport(0, ${lift.z} + 5, 0); g.controls.walkTo([{ x: 0, z: ${lift.z} }]); })()`);
await until('g.roomKind === "foundry"', 300000);
check(true, 'walking into the lift takes you down');
check(await G('g.foundry.busy'), 'and you ride the car down the shaft');
await frames(30);
await shot('1-ride-top');
check(await G('!document.getElementById("foundry-hud").hidden'), 'the Foundry panel is showing');

// the lines are building robots
const census = await G(`(() => {
    const f = g.foundry, L = f.lines;
    L.update(f.clock, null);   // the whole hall, not only what the camera sees
    const main = L.robots.filter((r) => r.line.id === 0);
    const counts = {}; for (const [k, i] of Object.entries(L.inst)) counts[k] = i.mesh.count;
    return { robots: L.robots.length, post: L.robots.filter((r) => r.post).length, onLine: main.filter((r) => !r.post).length, walking: main.filter((r) => r.post).length, counts, arms: L.arms.length };
})()`);
console.log('    ', JSON.stringify(census));
check(census.onLine >= 26, `the main line has a unit at every station (${census.onLine})`);
check(census.walking >= 4, `and finished units walking off (${census.walking})`);
// on the lines (finished units have everything), most units have a head but only the last few have feet
const headsOnLines = census.counts.cranium - census.post, feetOnLines = (census.counts.foot - 2 * census.post) / 2;
check(headsOnLines > 2 * feetOnLines, `heads come first: on the lines, ${headsOnLines} units have heads and about ${Math.round(feetOnLines)} have feet`);
check(census.arms > 150, `${census.arms} arms are at work`);

await G('(g.foundry.ride.t = 4.5)');
await frames(10);
await shot('1b-ride-mid');
// (software rendering is slow: run the rest of the ride on)
await G('(g.foundry.ride.t = 9.9)');
await until('!g.foundry.busy', 300000);
check(await G('g.controls.seated === false && g.controls.enabled'), 'the gate opens and you can walk out');
// a click on the floor from inside the car walks you out of it (it used to send you straight back up)
check(await clickFor({ x: 560, y: 560 }, '!!g.controls.route || !!g.foundry.ride') && await G('!g.foundry.ride'), 'clicking the floor walks you out of the lift');
await until('!g.controls.route', 120000);
check(await G('g.controls.pos.z < 19 && !g.foundry.ride'), 'and out you go');
// the loudspeakers: an announcement, and the worn-out end of the loop
await G('(() => { const pa = g.foundry.pa; pa.jump(0); for (let i = 0; i < 40; i++) pa.update(0.1); })()');
check(await G('!document.getElementById("fd-pa").hidden && /invasion/i.test(document.getElementById("fd-pa-text").textContent)'), `the public address announces the invasion (${await G('document.getElementById("fd-pa-text").textContent')})`);
await G('(() => { const pa = g.foundry.pa; pa.jump(8); for (let i = 0; i < 70; i++) pa.update(0.1); })()');
check(await G('document.getElementById("fd-pa").classList.contains("glitch")'), `at the end of the loop it glitches (${await G('document.getElementById("fd-pa-text").textContent')})`);
await G('(() => { const pa = g.foundry.pa; for (let i = 0; i < 220; i++) pa.update(0.1); })()');
check(await G('g.foundry.pa.loops === 1 && g.foundry.pa.item === -1'), 'and the loop restarts');
await frames(20);
await shot('2-arrive');

// ---------------------------------------------------------------- along the main line
const PI = Math.PI;
// looking across at the line (yaw π/2 faces -x)
await stand(7, 0, PI / 2 - 0.25, 0.08, 15);
await shot('3-head-shop');
await place('heads');
// the place is found after a time spent there, not a number of frames: three slow ones will do
check(await G(`(() => { const f = g.foundry, p = { x: 7, z: -45 }; f.zone = f.zoneNext = null; for (let i = 0; i < 3; i++) f._where(p, 0.35); const ok = f.zone === 'bodies'; f.zone = null; return ok; })()`), 'and at three frames a second it is found just as soon');
// the heads at each station are given parts in order: compare a unit at station 1 with one at station 4
const parts = await G(`(() => {
    const L = g.foundry.lines;
    const at = (k) => L.robots.find((r) => r.line.id === 0 && !r.post && r.k === k);
    return { s1: !!at(1), s4: !!at(4), s20: !!at(20) };
})()`);
check(parts.s1 && parts.s4 && parts.s20, 'units hang at stations 1, 4 and 20');
await stand(7, -45, PI / 2 - 0.2, 0.08, 15);
await shot('4-body-shop');
await place('bodies');
await stand(7, -88, PI / 2 - 0.2, 0.05, 15);
await shot('5-arm-line');
await place('arms');
await stand(7, -130, PI / 2 - 0.2, 0.0, 15);
await shot('6-leg-line');
await place('legs');
await stand(8, -165, PI / 2 - 0.35, 0.02, 15);
await shot('7-test-paint');
await place('finish');
await stand(6.5, -170, PI / 2 + 0.6, 0.02, 15);
await shot('8-release');
check(await G('g.foundry.log.finish && g.foundry.log.legs && g.foundry.log.arms && g.foundry.log.bodies'), 'every shop is found on the way');
await stand(18, -186, 0.6, 0, 6);
await place('apron');
// the units cross the apron in single file per line: none of them overlap
const tight = await G(`(() => { const L = g.foundry.lines; let min = 99; for (let s = 0; s < 12; s += 0.25) { L.update(g.foundry.clock + s, null); const w = L.robots.filter((r) => r.post && r.feetY > -0.5); for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) min = Math.min(min, Math.hypot(w[i].x - w[j].x, w[i].z - w[j].z)); } return min; })()`);
check(tight > 1.3, `finished units never overlap (closest pair ${tight.toFixed(2)} m apart)`);

// the fence holds: try to walk across the line
await G('(() => { g.controls.teleport(7, -60, PI); g.controls.walkTo([{ x: -3, z: -60 }]); })()'.replace('PI', String(PI / 2)));
await frames(120);
check(await G('g.controls.pos.x > 5'), 'the fence keeps you off the line');
// and the edge of the pit
await G('(() => { g.controls.teleport(20, -195, 0); g.controls.walkTo([{ x: 20, z: -210 }]); })()');
await frames(150);
check(await G('g.controls.pos.z > -200'), 'the railing at the ledge holds');

// auto-walks go round the columns and machines (run the controls on by hand: rendering is slow here)
const walk = (x0, z0, x1, z1) => G(`(() => { const c = g.controls; c.teleport(${x0}, ${z0}, 0); c.walkTo([{ x: ${x1}, z: ${z1} }]); let s = 0; while (c.route && s < 90) { c.update(0.05); s += 0.05; } return { off: Math.hypot(c.pos.x - ${x1}, c.pos.z - ${z1}), s }; })()`);
for (const [n, ...w] of [['a column', 19, 8, 19, -10], ['the furnace', 28, -42, 28, -66], ['the length of the hall', 12, 14, 6.5, -240]]) {
    const r = await walk(...w);
    check(r.off < 0.5, `a click past ${n} walks you there (${r.s.toFixed(0)} s, ${r.off.toFixed(2)} m off)`);
}
// what is behind the camera is not drawn
const drawn = await G(`(() => { const f = g.foundry, L = f.lines, n = () => Object.values(L.inst).reduce((a, i) => a + i.mesh.count, 0); L.update(f.clock, null); const all = n(); const c = g.camera; c.position.set(7, 1.65, -60); c.rotation.set(0, Math.PI / 2, 0, 'YXZ'); f.update(0, 0, c); return { all, seen: n() }; })()`);
check(drawn.seen > 50 && drawn.seen < drawn.all * 0.5, `only the units in view are drawn (${drawn.seen} of ${drawn.all} parts)`);
// the furnaces' fires show in front of their doors, and the EXIT sign stands clear of its board
const seenAt = (from, dir) => page.evaluate(async ([from, dir]) => {
    const T = await import('three'), g = window.__garden;
    const hits = new T.Raycaster(new T.Vector3(...from), new T.Vector3(...dir), 0, 60).intersectObject(g.foundry.scene, true).filter((h) => h.object.isMesh && !h.object.isInstancedMesh && !h.object.material.transparent);
    return hits.slice(0, 2).map((h) => ({ d: h.distance, glow: h.object.material === g.foundry.hall.mats.furnace }));
}, [from, dir]);
check((await seenAt([-65, 3.2, -13.5], [-1, 0, 0]))[0].glow, 'the furnaces glow');
const sg = await seenAt([4, 12.5, -240], [0, 0, -1]);
check(sg[1].d - sg[0].d > 0.04, `the EXIT sign stands off its board (${(sg[1].d - sg[0].d).toFixed(2)} m)`);

// ---------------------------------------------------------------- the overtime lever
await stand(23.5, -165, -PI / 2, 0, 10);
const aim = (x, y, z) => page.evaluate(([x, y, z]) => {
    const g = window.__garden;
    const p = new g.camera.position.constructor(x, y, z).project(g.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
}, [x, y, z]);
const lv = await aim(26.7, 0.7, -164.8);
await page.mouse.move(lv.x, lv.y);
await frames(6);
check(/overtime/i.test(await page.evaluate(() => document.querySelector('#tooltip')?.textContent ?? '')), 'the control desk has an overtime lever');
await shot('8b-desk');
check(await clickFor(lv, 'g.foundry.overtime > 0'), 'clicking it pulls it');
const ot = await G(`(() => { const f = g.foundry, c = g.camera; for (let i = 0; i < 40; i++) f.update(0.05, 0, c); const a = f.clock; for (let i = 0; i < 20; i++) f.update(0.05, 0, c); const fast = f.clock - a; for (let i = 0; i < 600; i++) f.update(0.05, 0, c); const b = f.clock; for (let i = 0; i < 20; i++) f.update(0.05, 0, c); return { fast, slow: f.clock - b }; })()`);
check(ot.fast > 1.9 && ot.slow < 1.01, `pulling it hurries the lines (${ot.fast.toFixed(2)}x), and they settle again (${ot.slow.toFixed(2)}x)`);

// ---------------------------------------------------------------- the pit
// wait for a main-line unit to be near the gap, then watch from the catwalk
const fallAt = await G(`(() => {
    const f = g.foundry;
    for (let s = 0; s < 6.5; s += 0.05) {
        f.skip(0.05);
        f.lines.update(f.clock, g.camera.position);
        const r = f.lines.robots.find((r) => r.post && r.feetY > -0.5 && r.z < -240);
        if (r) return { tp: r.tp, z: r.z };
    }
    return null;
})()`);
check(!!fallAt, 'a finished unit walks out along the gangway towards the exit, as far as the gap');
check(await G('g.foundry.lines.lines.length === 3 && !!g.foundry.lines.sarge'), 'three lines feed one walkway, and the quartermaster stands beside it');
// (again the whole hall, not the camera's view)
const rifles = await G('(g.foundry.lines.update(g.foundry.clock, null), g.foundry.lines.rifleBody.mesh.count)');
check(rifles >= 5, `units past the quartermaster carry laser rifles (${rifles})`);
const lanes = await G(`(() => { const ids = new Set(g.foundry.lines.robots.filter((r) => r.post && r.z < -200 && r.feetY > -0.5).map((r) => r.line.id)); return ids.size; })()`);
check(lanes === 3, 'units from all three lines share the walkway');
await stand(6.5, -206, 0.12, -0.08, 10);
await shot('9-gangway');
await page.waitForTimeout(1500);
await frames(40);
await shot('10-falling');
await page.waitForTimeout(2500);
await frames(30);
await stand(4.0, -242, 0.67, -0.75, 10);
await frames(10);
await shot('11-lava');
await place('pit');
const burned = await G(`(() => g.foundry.lines.robots.some((r) => r.post && r.y < -10))()`);
check(burned, 'and units are burning in the lava below');
const count = await G('Number(document.getElementById("fd-count").textContent.replace(/[^0-9]/g, ""))');
check(count > 30000, `the counter counts the units completed (${count})`);

// hover a robot for its card
await stand(7, -10, PI / 2, 0.05, 20);
const sp = await page.evaluate(() => {
    const g = window.__garden;
    const r = g.foundry.lines.robots.find((r) => r.line.id === 0 && r.k === 3);
    const p = new g.camera.position.constructor(r.x, r.y, r.z).project(g.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
});
await page.mouse.move(sp.x, sp.y);
await frames(10);
const note = await page.evaluate(() => document.querySelector('#tooltip')?.textContent ?? '');
check(/Unit RX-/.test(note), `hovering a unit shows its card (${note.slice(0, 60)}…)`);

// a performance snapshot
const perf = await G('(() => ({ calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, progs: g.renderer.info.programs.length }))()');
console.log('     render:', JSON.stringify(perf));

// ---------------------------------------------------------------- back up
await G('(() => { const f = g.foundry; g.controls.teleport(12, 14, 0); g.controls.walkTo([{ x: 12, z: 19.3 }]); })()');
await until('g.roomKind === "works"', 300000);
check(true, 'walking back into the lift takes you up to the Works');
// the car rises into the Works, opens its gate and walks you out (works-lift.js)
await until('!g.works.riding && !g.controls.route', 300000);
check(await G('Math.hypot(g.controls.pos.x - g.works.liftOut.x, g.controls.pos.z - g.works.liftOut.z) < 0.5'), 'and you step out in front of it');
check(await G('document.getElementById("foundry-hud").hidden'), 'the Foundry panel is put away');
await shot('12-back');
// and down again with the button the other way: the HUD's button
// (having left in a rush: overtime on, and the loudspeakers in the middle of a glitch)
await G('g.rideLift(true)');
await until('g.roomKind === "foundry"', 300000);
check(await G('g.foundry.ride.dur < 8'), 'the ride down is shorter once you have seen it');
await G('(g.foundry.ride.t = 9.9)');
await until('!g.foundry.busy', 300000);
await G('(() => { const f = g.foundry; f._pullLever(); f.pa.jump(8); for (let i = 0; i < 48; i++) f.pa.update(0.1); f.pa.cutAt = 5; f.leave(); f.enter(g.controls, g.camera); })()');
check(await G('g.foundry.overtime === 0 && g.foundry.pa.cutAt === 0 && g.foundry.pa.item === -1'), 'coming back finds the hall as it should be');
await G('(g.foundry.ride.t = 9.9)');
await until('!g.foundry.busy', 300000);
await G('document.getElementById("fd-up").click()');
await frames(5);
await until('g.roomKind === "works"', 300000);
check(true, 'the Ride up button takes you up');
// and the one way out the units never find: the exit, into the Springwood
await G('g.rideLift(true)');
await until('g.roomKind === "foundry"', 300000);
await G('(g.foundry.ride.t = 9.9)');
await until('!g.foundry.busy', 300000);
// from the ledge, a click on the exit walks you out there: it is not a way to skip the hall
await stand(6.5, -203, 0.1, 0.1, 8);
const far = await aim(2, 12, -251.5);
check(await clickFor(far, 'g.roomKind !== "foundry" || !!g.controls.route') && await G('g.roomKind === "foundry" && !g.foundry.ride'), 'clicking the exit from the ledge sets off along the catwalk');
await stand(3.0, -242, 0, 0.18, 12);
// by keyboard: Space at the rail, facing the door, is the same jump (stepped here in one go, then called off)
check(await G(`(() => { const f = g.foundry, c = g.controls; dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); c.update(0.016); f.update(0.016, 0, g.camera); const dir = f.ride?.dir; f.ride = null; c.seated = false; c.teleport(3, -242, 0); c.pitch = 0.18; return dir; })()`) === 'leap', 'Space at the rail jumps it too');
const ep = await page.evaluate(() => {
    const g = window.__garden;
    const p = new g.camera.position.constructor(0, 10, -251.5).project(g.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
});
await page.mouse.move(ep.x, ep.y);
await frames(6);
check(/exit/i.test(await page.evaluate(() => document.querySelector('#tooltip')?.textContent ?? '')), 'hovering the exit shows its card');
await shot('13-exit');
check(await clickFor(ep, 'g.foundry.ride?.dir === "leap"'), 'clicking it from the end of the deck takes a running jump over the gap');
await until('g.roomKind === "forest" && g.forest?.inside !== false', 300000);
check(await G('!g.foundry.inside && !g.foundry.ride && g.foundry.log.out === true'), 'and the Foundry is put away behind you');
check(true, 'clicking the exit takes you out into the Springwood');
check(errors.length === 0, 'no errors' + (errors.length ? ': ' + errors.join('\n') : ''));
await browser.close();
console.log('foundry: all ok');
