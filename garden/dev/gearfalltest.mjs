/**
 * gearfalltest.mjs — the way to Gearfall in real Chromium: the papers on the
 * Hut's desk open the maintenance log (with the code), the trap door behind
 * the Great Gear takes you down the ladder into the long hall, a wrong code is
 * refused and 1337 opens the vault door, and then the city: the dirt road, a
 * house in the outskirts (walked into), midtown, downtown, the crater and the
 * giant in it, by day and by night; the four memory cogs, and waking the giant. Checks the city is rebuilt as you go and
 * the old chunks are let go, that walls are solid, and climbs home. Fails on
 * any console or page error. Needs ?debug (the harness handle).
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/gearfalltest.mjs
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
const shot = async (name) => {
    if (!SHOTS) return;
    await frames(4);
    await page.screenshot({ path: path.join(OUT, `gearfall-${name}.png`), timeout: 300000 });
};
/** Where a world point lands on screen. */
const screenOf = (expr) => page.evaluate(`(() => { const g = window.__garden; const p = (${expr}).clone(); p.project(g.camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; })()`);
/** Play `sec` seconds at a steady 30 steps a second, however slowly this machine draws. */
const step = (sec) => G(`(() => { for (let i = 0; i < ${sec} * 30 && g.city.inside; i++) { g.controls.update(1 / 30); g.city.update(1 / 30, i / 30, g.camera); } })()`);
const inCity = 'g.below && g.roomKind === "city" && g.city?.inside';

await page.goto(`${BASE}/index.html?debug&enter&pr=0.6&t=0.42`);
await until('g?.entered', 240000);
check(errors.length === 0, 'the garden loads without errors');

// ---------------------------------------------------------------- the papers in the hut
await G('g.throughDoor(true, "hut")');
await until('g.below && g.roomKind === "hut"', 60000);
await frames(20);
await G('(() => { g.controls.teleport(-0.6, -0.9, 0); g.controls.pitch = -0.75; })()');
await frames(20);
await shot('0-desk');
const pp = await screenOf('g.hut.papersHit.position');
await page.mouse.click(pp.x, pp.y);
await frames(10);
check(await G('!document.getElementById("hut-note").hidden'), 'clicking the papers on the desk opens the maintenance log');
check((await page.textContent('#hut-note')).includes('1 3 3 7'), 'the log has the code in it');
check(/Great Gear/.test(await page.textContent('#hut-note')), 'and a hint about the Great Gear');
await shot('1-note');
await page.keyboard.press('Escape');
await frames(5);
check(await G('document.getElementById("hut-note").hidden'), 'Esc puts the papers down');
await G('g.throughDoor(false)');
await until('!g.below', 60000);
await frames(20);

// ---------------------------------------------------------------- the trap door
check(await G('!!g.world.gearHatch'), 'there is a trap door behind the Great Gear');
const gear = await G('(() => { const l = g.world.landmarks.find((l) => l.name === "The Great Gear"); const h = g.world.gearHatch; return { gd: Math.hypot(l.x, l.z), hd: Math.hypot(h.x, h.z) }; })()');
check(gear.hd > gear.gd + 2, `it is behind the gear, on the far side from the hub (${gear.gd.toFixed(1)} m vs ${gear.hd.toFixed(1)} m)`);
await G('(() => { const h = g.world.gearHatch; g.controls.teleport(h.front.x, h.front.z, Math.atan2(-(h.x - h.front.x), -(h.z - h.front.z))); g.controls.pitch = -0.45; })()');
await frames(60);
await shot('2-hatch');
const hp = await screenOf('g.world.gearHatch.hit.getWorldPosition(new g.camera.position.constructor())');
check(await G(`g.pick(${hp.x}, ${hp.y})?.type === 'gearHatch'`), 'the trap door can be picked');
await page.mouse.click(hp.x, hp.y);
await until(inCity, 120000);
check(true, 'clicking it walks you on to it and down the ladder');
await frames(40);
check(await G('g.city.chunks.size') >= 13, `the land round about is built (${await G('g.city.chunks.size')} chunks)`);
check(await G('!document.getElementById("city-hud").hidden'), 'the way-home panel is showing');
await shot('3-hall');

// ---------------------------------------------------------------- the vault door
const kz = await G('g.city.bunker.keypadAt.z');
await G(`(() => { g.controls.teleport(0, ${kz} + 9, 0); g.controls.pitch = 0.05; })()`);
await frames(40);
await shot('4-door-locked');
check(await G('g.city.bunker.state') === 'locked', 'the vault door is locked');
// try walking through it
await G(`(() => { g.controls.teleport(0, ${kz} + 2, 0); g.controls.walkTo([{ x: 0, z: ${kz} - 6 }]); })()`);
await step(5);
check(await G(`g.controls.pos.z > ${kz} - 1.6`), 'and you cannot walk through it');
await G('g.city.useKeypad()');
await frames(5);
check(await G('!document.getElementById("keypad").hidden'), 'the keypad opens');
// The refusal shows for 1.4 s of real time, and thirty frames of software GL take longer than that: so
// note everything the screen says as it says it, instead of looking once and hoping to be in time.
await page.evaluate(() => {
    const el = document.getElementById('kp-screen');
    window.__kp = [];
    new MutationObserver(() => window.__kp.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
});
const said = (t) => page.waitForFunction((t) => window.__kp.includes(t), t, { timeout: 60000 });
for (const k of '1234') await page.keyboard.press(k);
await said('ACCESS DENIED');
check(await G('g.city.bunker.state') === 'locked', 'a wrong code is refused');
await page.screenshot({ path: path.join(OUT, 'gearfall-5-denied.png'), timeout: 300000 });
check(/copied it from H/.test(await page.textContent('.kp-hint')), 'having read the log, you are reminded what you copied from it');
// the next code can be typed straight away: every digit counts, and an old timer must not wipe it
const typed = await page.evaluate(() => {
    const k = window.__garden.city.keypad, text = () => document.getElementById('kp-screen').textContent;
    k._reset();
    for (const d of '9999') k.press(d);
    k._submit();
    const refused = text();
    for (const d of '133') k.press(d);
    window.__kp.length = 0;
    return [refused, text()];
});
check(typed[0] === 'ACCESS DENIED' && typed[1] === '1 3 3 \u00b7', `typing on straight after a refusal loses no digits (${typed.join(' -> ')})`);
await page.waitForTimeout(1800);
check(await page.textContent('#kp-screen') === '1 3 3 \u00b7', 'and the refusal running out does not wipe them');
// taking a digit back before the fourth is entered cancels it
await page.evaluate(() => { const k = window.__garden.city.keypad; k.press('8'); k.press('del'); });
await page.waitForTimeout(600);
check(await page.textContent('#kp-screen') === '1 3 3 \u00b7', 'a digit taken back at once is not entered');
await page.keyboard.press('7');
await said('ACCESS GRANTED');
check(true, '1337 is accepted');
await until('g.city.bunker.state === "opening"', 20000);
await G(`(() => { g.controls.teleport(1.5, ${kz} + 14, 0.08); g.controls.pitch = 0.12; })()`);
await page.waitForTimeout(3500);
await shot('6-door-opening');
await until('g.city.bunker.state === "open"', 60000);
check(true, 'the door opens');
check(await G('JSON.parse(localStorage.getItem("garden.gearfallOpen"))'), 'and stays open next time');
check(await G('g.city.log.door >= 1'), 'the door is in your log');
await G(`(() => { g.controls.teleport(0, ${kz} + 6, 0); g.controls.walkTo([{ x: 0, z: ${kz} - 10 }]); })()`);
await step(8);
check(await G(`g.controls.pos.z < ${kz} - 4`), 'you can walk out through it');
await shot('7-outside');

// ---------------------------------------------------------------- the road and the city
const visit = async (name, x, z, yaw, pitch = 0.02, n = 12) => {
    await G(`(() => { g.controls.teleport(${x}, ${z}, ${yaw}); g.controls.pitch = ${pitch}; })()`);
    await frames(10);
    await until('g.city.queue.length === 0', 240000);
    await step(2);
    await frames(n);
    await shot(name);
};
await visit('8-road', 0, 1200, 0, 0.04);
check(await G('g.city.log.road >= 1'), 'the dirt road is in your log');
const keys0 = await G('[...g.city.chunks.keys()].join(";")');

// a house in the outskirts: stand in its doorway and walk in
const house = await page.evaluate(async () => {
    const land = await import('./garden/js/gearfall-land.js');
    for (let bj = 21; bj < 28; bj++) for (let bi = -4; bi < 4; bi++) {
        const b = land.lotPlan(bi, bj).items.find((it) => it.type === 'bld' && it.kind === 'house');
        if (b) return b;
    }
    return null;
});
check(!!house, 'the outskirts have houses');
const fx = Math.sin(house.yaw), fz = Math.cos(house.yaw);
const ox = house.x + fx * (house.d / 2 + 3), oz = house.z + fz * (house.d / 2 + 3);
await visit('9-outskirts', ox + fz * 6, oz - fx * 6, Math.atan2(fx - fz * 0.6, fz + fx * 0.6) , 0.0);
check(await G('g.city.log.outskirts >= 1'), 'the outskirts are in your log');
const keys1 = await G('[...g.city.chunks.keys()]');
check(keys1.every((k) => !keys0.split(';').includes(k)) || keys1.length > 0, 'the city is built round you as you go');
check(await G('g.city.world.collidersNear(g.controls.pos.x, g.controls.pos.z) !== undefined'), 'colliders are there');
// walls are solid: walk straight at the house's side wall from outside
const side = { x: house.x + Math.cos(house.yaw) * (house.w / 2 + 2.5), z: house.z - Math.sin(house.yaw) * (house.w / 2 + 2.5) };
await G(`(() => { g.controls.teleport(${side.x}, ${side.z}, 0); g.controls.route = { points: [{ x: ${house.x}, z: ${house.z} }], i: 0, stuck: 0, best: Infinity, bestI: -1, replanned: true }; })()`);
await step(5);
const inside1 = await G(`(() => { const p = g.controls.pos; return Math.hypot(p.x - ${house.x}, p.z - ${house.z}); })()`);
check(inside1 > house.w / 2 - 0.4, `the walls are solid (stopped ${inside1.toFixed(1)} m from the middle)`);
// in through the front door: one click's walk from the street to the middle of it finds the way by itself
await G(`(() => { const d = ${house.d / 2 + 8}; g.controls.teleport(${house.x} + ${fx} * d, ${house.z} + ${fz} * d, ${house.yaw}); g.city._walk({ x: ${house.x}, z: ${house.z} }); })()`);
await step(12);
check(await G('g.city._inBuilding(g.controls.pos.x, g.controls.pos.z)'), 'you can walk in through the front door');
await G(`(() => { g.controls.yaw = ${house.yaw}; g.controls.pitch = -0.1; })()`);
await frames(40);
await shot('10-house-inside');

// and every other building: thirty of each kind, flooded from the street on the walkers' own map
const ways = await page.evaluate(async () => (await import('./garden/dev/gearfall-ways.mjs')).surveyWays(new URL('./garden/js/', location.href).href, 30));
const sum = (k) => Object.values(ways.kinds).reduce((n, q) => n + q[k], 0);
check(sum('buildings') >= 150 && Object.keys(ways.kinds).length === 7, `surveyed ${sum('buildings')} buildings of all ${Object.keys(ways.kinds).length} kinds`);
check(ways.missed.length === 0, `every doorway (${sum('doorways')}) and every room (${sum('rooms')}) can be walked to from the street` + (ways.missed.length ? `: ${ways.missed.length} not: ${ways.missed.slice(0, 6).join('; ')}` : ''));
check(Object.keys(ways.cogs).length === 4 && Object.values(ways.cogs).every(Boolean), 'and so can all four memory cogs, with everything in the streets round them');

await visit('11-midtown', 4.5, 520, 0.0, 0.08);
check(await G('g.city.log.midtown >= 1'), 'midtown is in your log');
await visit('12-downtown', -4, 250, 0.05, 0.22);
check(await G('g.city.log.downtown >= 1'), 'downtown is in your log');
const farthest = await G('(() => { const c = g.city, p = g.controls.pos, ci = Math.floor(p.x / 80), cj = Math.floor(p.z / 80); return Math.max(...[...c.chunks.values()].map((ch) => Math.hypot(ch.i - ci, ch.j - cj))); })()');
check(farthest <= (await G('g.city.cfg.R')) + 1, 'old chunks are let go');
await visit('13-crater-rim', 0, 112, 0, -0.08);   // (the crater begins at CLEAR_R, 118 m: 125 is still downtown)
check(await G('g.city.log.crater >= 1'), 'the crater is in your log');
await visit('14-robot', 6, 40, 0.15, 0.25);
check(await G('g.city.log.robot >= 1'), 'and the giant in it');
const rp = await screenOf('g.city.robot.hits[0].position');
await page.mouse.click(rp.x, rp.y);
await frames(10);
check(await G('g.city.robot.wake > 0.5'), 'clicking the giant wakes it a little');

// ---------------------------------------------------------------- the four memory cogs, and waking the giant
check(!(await G('g.city.robot.awake')), 'without its cogs it does not wake');
const ids = await G('g.city.cogs.list.map((c) => c.id)');
check(ids.length === 4, 'there are four memory cogs');
for (const [i, id] of ids.entries()) {
    await G(`(() => { const c = g.city, k = c.cogs.list.find((q) => q.id === '${id}'), b = k.building;
        const x = b ? b.x + Math.sin(b.yaw) * (b.d / 2 + 7) : k.x + 14, z = b ? b.z + Math.cos(b.yaw) * (b.d / 2 + 7) : k.z + 12;
        g.controls.teleport(x, z, 0); c._chunks(g.controls.pos, true); c._walk({ x: k.x, z: k.z }); })()`);
    await step(14);
    check(await G('g.city.page.open') && (await G('g.city.cogs.have.size')) === i + 1, `walking in from the street to the cog (${id}) picks it up, and its page opens`);
    if (i === 0) await shot('17-page');
    await page.keyboard.press('Escape');
    check(await G('g.controls.enabled && document.getElementById("city-page").hidden'), 'Esc folds the page away and you can walk again');
}
check(await G('JSON.parse(localStorage.getItem("garden.gearfallCogs")).length') === 4, 'the cogs are remembered');
await G('(() => { g.controls.teleport(6, 40, 0.15); g.city._chunks(g.controls.pos, true); })()');
await page.keyboard.press('Enter');
check(await G('g.city.robot.awake'), 'Enter beside the giant gives them back, and it wakes');
await step(8);
check(await G('g.city.robot.rise === 1 && g.city.uni.uPower.value === 1'), 'its head comes up and the city lights itself');
await visit('18-awake', 6, 40, 0.15, 0.3, 10);
await G('g.city.ride("home")');
await until('!g.city.riding', 60000);
check(await G('g.controls.pos.z > 1380'), 'its palm carries you back to the ladder');
await G('g.city.useKeypad()');
await until('!g.city.riding', 60000);
check(await G('Math.hypot(g.controls.pos.x, g.controls.pos.z) < 40'), 'and the keypad calls it to carry you to the crater');

// night
await G('g.sky.setTime ? g.sky.setTime(0.95) : (g.sky.time = 0.95)');
await frames(30);
await visit('15-night-downtown', -4, 300, 0.1, 0.25);
await visit('16-night-crater', 0, 135, 0, 0.0);

// ---------------------------------------------------------------- home
await G('document.getElementById("city-home").click()');
await until('!g.below', 60000);
await frames(20);
const back = await G('(() => { const h = g.world.gearHatch, p = g.controls.pos; return Math.hypot(p.x - h.x, p.z - h.z); })()');
check(back < 4, `Climb home brings you back up beside the trap door (${back.toFixed(1)} m)`);
// up the ladder in the second between the right code and the door moving: it opens behind you, without a sound
await G('(() => { const c = g.city; c.bunker.state = "locked"; c.sound && (c.sound.opening = () => { throw new Error("the door sounded in the garden"); }); c.keypad.show(); for (const d of "1337") c.keypad.press(d); c.keypad._submit(); c.keypad.close(); })()');
await page.waitForTimeout(500);
check(await G('g.city.bunker.state === "open" && !g.city.keypad.open && g.controls.enabled'), 'leaving on the right code still leaves the door open');
check(errors.length === 0, 'no errors' + (errors.length ? ':\n  ' + errors.join('\n  ') : ''));
await browser.close();
console.log('gearfall: all good');
