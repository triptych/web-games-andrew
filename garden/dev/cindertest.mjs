/**
 * cindertest.mjs — drives Cinderpeak in real Chromium: link to the cove, board the
 * cart, jump the ride along (setting mine.s) through the cut into the mine, to the
 * cliff, step out, board again, ride out to the station, and take the dais home;
 * then leaves by the map in the middle of the ride.
 * Fails on any console error or page error. Needs ?debug (the harness handle).
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/cindertest.mjs
 *
 * Env: BASE, THREE_PKG (see browsertest.mjs).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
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
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const G = (expr) => page.evaluate(`(() => { const g = window.__garden; return ${expr}; })()`);
const until = (expr, timeout = 600000) => page.waitForFunction(`(() => { const g = window.__garden; return ${expr}; })()`, null, { timeout });

await page.goto(`${BASE}/index.html?debug&enter&bigdt&pr=0.4&q=low&t=0.4`);
await until('g?.entered', 180000);
check(await G('g.place') === 'garden', 'starts in the garden');
await G('g.travelToCove()');
await until("g.place === 'cove'");
check(await G('!!g.mine'), 'the mine is built on arrival');
// on foot the tunnel and the cliffs are shut
const walkInto = (x, z, yaw) => page.evaluate(([x, z, yaw]) => {
    const { controls: c, volcano: v } = window.__garden;
    c.teleport(v.dais.x + x, v.dais.z + z, yaw);
    c.keys.add('w');
    for (let i = 0; i < 400; i++) c.update(0.05);
    c.keys.clear();
    return { x: c.pos.x - v.dais.x, y: c.pos.y, z: c.pos.z - v.dais.z };
}, [x, z, yaw]);
const inTunnel = await walkInto(15.5, 54, Math.PI);
check(inTunnel.z < 60, `the tunnel is for the cart, not for walking (${inTunnel.z.toFixed(1)})`);
const upCliff = await walkInto(30, 20, -Math.PI / 2);
check(upCliff.y < 8, `the cliffs can't be walked up (${upCliff.y.toFixed(1)} m)`);
// a click on the cart from the dais finds its own way and climbs in
await page.evaluate(() => {
    const { controls: c, volcano: v } = window.__garden;
    c.teleport(v.spawn.x, v.spawn.z, v.spawn.yaw);
    c.walkTo([{ x: v.cartPos.x, z: v.cartPos.z }]);
    let d = 99;
    for (let i = 0; i < 600 && c.route && d > 1.95; i++) {
        c.update(0.05);
        d = Math.hypot(c.pos.x - v.cartPos.x, c.pos.z - v.cartPos.z);
    }
    if (d > 1.95) throw new Error('the walk to the cart stopped ' + d.toFixed(1) + ' m short');
});
await until("g.mine.state === 'riding'");
check(true, 'the walk from the dais ends in the cart');
// no crystal reaches across the line
const inTheWay = await page.evaluate(async () => {
    const { pointAt } = await import('./garden/js/minepath.js');
    const { mine } = window.__garden;
    const V = mine.at(0).constructor, base = new V(), tip = new V(), p = new V(), m = mine.cart.group.matrix.clone();
    let bad = 0;
    for (const mesh of mine.crystals.meshes) {
        const line = [];
        for (let s = mesh.userData.s - 44; s < mesh.userData.s + 44; s += 1) line.push(pointAt(s, {}));
        for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m);
            base.set(0, 0, 0).applyMatrix4(m);
            tip.set(0, 1, 0).applyMatrix4(m);
            hit: for (let k = 0; k <= 12; k++) {
                p.lerpVectors(base, tip, k / 12);
                for (const q of line) if (Math.hypot(p.x - q.x, p.y - q.y - 1, p.z - q.z) < 1.8) { bad++; break hit; }
            }
        }
    }
    return bad;
});
check(inTheWay === 0, `no crystal grows across the line (${inTheWay})`);
await G('g.mine.s = 30');
await until("g.place === 'mine' && g.below");
check(true, 'the cart carries you into the mountain');
await page.keyboard.down('s');
await until('g.mine.v < 0.05');
await page.keyboard.up('s');
check(true, 'S brakes the cart to a stand');
await until('g.mine.v > 0.8');
check(true, 'and let go, it rolls on by itself');
// the same by the buttons on the screen, with a held press; and they keep out of the way
const hold = async (id, expr) => {
    const b = await page.locator(id).boundingBox();
    check(b.width >= 44 && b.height >= 44, `${id} is big enough to press (${Math.round(b.width)}x${Math.round(b.height)})`);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await until(expr);
    await page.mouse.up();
    check(await G('g.mine.held.size') === 0, `${id} works while it is held`);
};
await G('(g.mine.s = 900, g.mine.v = 0)');
await hold('#cart-hurry', 'g.mine.v > 6.5');
await hold('#cart-brake', 'g.mine.v < 0.05');
await page.keyboard.press(' ');
check(await G('g.mine.crystals.chime > 0'), 'the bell sets the gems ringing');
const drawn = await G('g.mine.stretches.map((p) => +p.on).join("")');
await page.keyboard.press('Escape');
await until("g.mine.state === 'riding' ? g.mine.s > 1230 : true");
check(true, 'Esc skips to the Heartfire');
await until("g.mine.state === 'free'");
check(await G('!g.controls.seated'), 'you can walk on the cliff');
check(drawn.includes('0'), `stretches out of sight are left out (${drawn})`);
// a click on the cart straight after stepping out of it (it used to do nothing until you had walked 4.5 m off)
const at = await page.evaluate(() => {
    const { mine, controls: c, camera } = window.__garden;
    const p = mine.cart.group.position;
    c.yaw = Math.atan2(-(p.x - c.pos.x), -(p.z - c.pos.z));
    c.pitch = -0.4;
    c.update(0.016);
    camera.updateMatrixWorld();
    const v = p.clone();
    v.y += 0.5;
    v.project(camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
});
await page.mouse.click(at.x, at.y);
await until("g.mine.state === 'riding'");
check(await G('g.mine.dir') === -1, 'a click on the cart takes you home');
check((await page.textContent('#cart-skip')).includes('station'), 'the skip button knows which way you are going');
await page.click('#cart-skip');
await until("g.place === 'cove' && !g.below");
// (this waited for the state 'free', which the station never shows: the cart is parked, 'idle', in the same call)
await until("g.mine.state === 'idle'");
check(await page.locator('#cart-ride').isHidden(), 'the ride buttons are put away');
check(await G('g.place') === 'cove' && await G('!g.controls.seated'), 'back at the station');
check(await page.evaluate(() => /Station/i.test(document.getElementById('hud').textContent)), 'and the sign says so');
await G('g.travelToGarden()');
await until("g.place === 'garden'");
check(true, 'the dais leads home');
check(await G('g.volcano.trimmed.length') === 0, 'the garden is drawn whole again');
// leaving by the map just as the cart crosses into the mountain
await page.waitForTimeout(1500);
await G('g.travelToCove()');
await until("g.place === 'cove'");
check(await G('g.volcano.trimmed.length') > 50, 'far things in the garden are left out at the cove');
await page.waitForTimeout(1500);
await G('g.boardCart(1)');
await until("g.mine.state === 'riding'");
await G('g.mine.s = 39.9');
await until('g.mine.inside');
await G('g.travelToGarden(true)');
await until("g.place === 'garden'");
await page.waitForTimeout(1500);
check(await G('!g.mine && !g.below && !g.controls.seated'), 'you can leave from the cart at any moment');
check(await page.locator('#cart-ride').count() === 0, 'and its buttons go with it');
// the mine is built afresh for every visit: nothing of the last one may stay on the GPU
const before = await G('g.renderer.info.memory.geometries');
await G('g.travelToCove()');
await until("g.place === 'cove'");
await page.waitForTimeout(1500);
await G('g.travelToGarden()');
await until("g.place === 'garden'");
await page.waitForTimeout(1500);
const after = await G('g.renderer.info.memory.geometries');
check(after - before < 4, `another visit leaves nothing behind (${before} → ${after} geometries)`);
check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
