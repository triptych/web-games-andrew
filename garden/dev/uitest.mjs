/**
 * uitest.mjs — small things about the garden's interface that belong to no one place: what the pointer's
 * card, the hints, the banners and the map show, and when. Real Chromium, one boot, about a minute.
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/uitest.mjs
 *
 * Env: BASE, THREE_PKG, PW_CHROMIUM_PATH (see browsertest.mjs).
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
    if (!cond) throw new Error('FAILED: ' + msg + (errors.length ? '\n  ' + errors.slice(0, 5).join('\n  ') : ''));
    console.log('  ok  ' + msg);
};
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
if (fs.existsSync(PKG)) {
    await ctx.route('https://unpkg.com/**', (route) => {
        const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const G = (expr) => page.evaluate(`(() => { const g = window.__garden; return ${expr}; })()`);
const until = (expr, timeout = 180000) => page.waitForFunction(`(() => { const g = window.__garden; return ${expr}; })()`, null, { timeout, polling: 50 });

try {
    await page.goto(`${BASE}/index.html?debug&enter&bigdt&pr=0.25&t=0.4&w=clear&fox=0&dragonfly=0`);
    await until('g?.entered');

    console.log('the pointer\'s card');
    const card = await page.evaluate(() => {
        const ui = window.__garden.ui, text = () => document.getElementById('tooltip').textContent.replace(/\s+/g, ' ');
        ui.note({ title: 'A bed', desc: 'Growing' }, 50, 50);
        const a = text();
        ui.note({ title: 'A bed', desc: 'Ready to pick' }, 50, 50);
        const b = text();
        ui.tooltip(null);
        return [a, b];
    });
    check(/Growing/.test(card[0]) && /Ready to pick/.test(card[1]), 'it keeps up with a thing whose title stays the same');

    console.log('hints');
    await G("g.throughDoor(true, 'tower')");
    await until("g.roomKind === 'tower' && g.controls.enabled");
    await G("g.ui.hint('About the tower', 60000)");
    await G('g.throughDoor(false)');
    await until('!g.below');
    check(await G("document.getElementById('hint').classList.contains('faded') || !/About the tower/.test(document.getElementById('hint').textContent)"), 'a hint about a room goes when you leave it');
    await page.waitForTimeout(2200);
    check(await G("!/Five floors/.test(document.getElementById('hint').textContent) || document.getElementById('hint').classList.contains('faded')"), 'and one still to come is not said after you have gone');

    console.log('banners');
    const gap = await page.evaluate(() => {
        const ui = window.__garden.ui, panel = document.getElementById('rocket-hud'), was = panel.hidden;
        panel.hidden = false;
        ui.zone('The Delvers\u2019 Wharf and Beyond', 'A long line under it, to be sure that it fills its width');
        const b = document.getElementById('banner').getBoundingClientRect(), p = panel.getBoundingClientRect();
        panel.hidden = was;
        return { across: p.left - b.right, w: b.width, pw: p.width };
    });
    check(gap.pw > 0 && gap.w > 250 && gap.across >= 0, `at 1000 px a place's name keeps clear of the panel in the corner (${gap.across.toFixed(0)} px between them)`);

    console.log('the map');
    const ink = await page.evaluate(() => {
        const g = window.__garden, m = g.map, berth = { ...g.ship.pos };
        const at = (p) => {
            const [x, y] = m.toPx(p.x, p.z);
            return [...m.canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)].join();
        };
        const you = { x: 0, z: 0 }, sea = { x: berth.x + 30, z: berth.z + 10 };
        m.draw(you, 0);
        const moored = at(berth);
        Object.assign(g.ship.pos, sea);
        m.draw(you, 0);
        const out = { berth: at(berth), ship: at(sea) };
        Object.assign(g.ship.pos, berth);
        return { moored, ...out };
    });
    check(ink.moored === ink.ship && ink.berth !== ink.ship, 'the galleon is drawn where she is, not always at her berth');
    // (more above this line)
    check(errors.length === 0, 'no console or page errors');
} finally {
    await browser.close();
}
