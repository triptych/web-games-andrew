// Shared Playwright plumbing for Island Walker's dev scripts. Serves the repo from disk through
// request routing, so no HTTP server is needed. Plain Node, no build step.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const BASE = 'http://island.local';
export const OUT = process.env.OUT || path.join(HERE, 'shots');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

export const launch = () => chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

export async function openPage(browser, { seed = 'tour', width = 1280, height = 720, touch = false, query = '', start = true, dpr = 1, init = null } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
    await ctx.route(`${BASE}/**`, (route) => {
        let rel = decodeURIComponent(new URL(route.request().url()).pathname);
        if (rel.endsWith('/')) rel += 'index.html';
        const file = path.join(ROOT, rel);
        if (!file.startsWith(ROOT) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
        route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.errors = [];
    page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
    page.on('pageerror', (e) => page.errors.push(e.message));
    // A page that has thrown will never be ready: say so now instead of timing out. Listen before it loads.
    const died = new Promise((_, no) => page.on('pageerror', (e) => no(new Error(`page crashed: ${e.message}`)))); died.catch(() => {});
    await page.goto(`${BASE}/game-036/?debug=1&seed=${encodeURIComponent(seed)}${query}`);
    await Promise.race([died, page.waitForFunction(() => window.__debugRenderer?.stats.frames > 2 && !document.getElementById('start-btn').disabled, null, { timeout: 30000 })]);
    if (start) {
        await page.click('#start-btn');
        await page.waitForTimeout(300);
    }
    return page;
}

/**
 * Stand somewhere and look. `at` names a site (library, cave…), `lx, lz` are metres in its own frame
 * (+z is out of the door); without `look` you face the site. Or give x, z. `y` sets the eye height.
 */
export const goTo = (page, v) => page.evaluate((v) => {
    const w = window.__debugWorld, cam = window.__debugCamera, s = v.at && w.sites[v.at];
    let x = v.x ?? 0, z = v.z ?? 0, y = v.y;
    if (v.bench !== undefined) { const b = w.benches[v.bench]; x = b.x; z = b.z; cam.yaw = Math.PI - b.rot; }
    else if (v.cave !== undefined) { const p = w.cavePath[v.cave], q = w.cavePath[v.cave + (v.back ? -3 : 3)]; x = p.x; z = p.z; y = p.y + 1.7; cam.yaw = Math.atan2(q.x - x, -(q.z - z)); }
    else if (v.trail !== undefined) { const t = w.trails[v.trail], i = Math.floor(t.length * (v.f ?? 0.5)); x = t[i].x; z = t[i].z; cam.yaw = Math.atan2(t[i + 1].x - x, -(t[i + 1].z - z)); }
    else if (v.sign !== undefined) { const q = w.signs[v.sign]; x = q.x + 1.6; z = q.z + 1.9; cam.yaw = Math.atan2(q.x - x, -(q.z - z)); }
    else if (s?.at) { [x, z] = s.at(v.lx ?? 0, v.lz ?? 12); if (v.in) y = s.y + 1.7; cam.yaw = Math.atan2(s.x - x, -(s.z - z)); }
    else if (s) { x = s.door[0]; z = s.door[1]; cam.yaw = Math.atan2(s.x - x, -(s.z - z)); }
    else if (v.stream !== undefined) { const s = w.streams[v.stream % w.streams.length], i = Math.floor(s.length * 0.6), p = s[i], q = s[i - 6]; x = p.x + 2.2; z = p.z + 2.2; cam.yaw = Math.atan2(q.x - x, -(q.z - z)); }
    else if (v.curio !== undefined) { const c = w.curios[v.curio]; x = c.x + Math.sin(c.rot + 0.3) * 3.4; z = c.z + Math.cos(c.rot + 0.3) * 3.4; cam.yaw = Math.atan2(c.x - x, -(c.z - z)); }
    else if (v.ford) { const c = w.steps[Math.floor(w.steps.length / 2)]; x = c.x + 3; z = c.z + 3; cam.yaw = Math.atan2(c.x - x, -(c.z - z)); }
    else if (v.hands) { const q = w.hands; x = q.x; z = q.z; y = q.y + 1.7; cam.yaw = Math.atan2(q.look[0] - x, -(q.look[1] - z)); }
    else if (v.glare) { const a = (v.glare - 6) / 12 * Math.PI, sx = Math.cos(a), sz = 0.42 * Math.max(0.2, Math.sin(a)) + 0.12, l = Math.hypot(sx, sz); let d = 60; while (w.h(sx / l * d, sz / l * d) > 0.35) d += 0.5; x = sx / l * d; z = sz / l * d; cam.yaw = Math.atan2(sx, -sz); v.pitch = -0.14; v.hour = v.glare; }
    else if (v.tree) {
        // The nearest open side of the first such tree on level ground.
        const P = w.land.props, L = w.land.canopy; for (let i = 0; i < L.length; i += 5) { const h = L[i + 1] - w.h(L[i], L[i + 2]), r = L[i + 3] / h, kind = Math.abs(r - 1.9 / 5.2) < 0.01 ? 'palm' : Math.abs(r - 2.7 / 5) < 0.01 ? 'oak' : ''; if (kind !== v.tree || w.land._slope(L[i], L[i + 2]) > 0.25) continue; x = L[i] + v.d * 0.7; z = L[i + 2] + v.d * 0.7; if (w._near(x + 1, z + 1) && v.tree === 'palm') continue; cam.yaw = Math.atan2(L[i] - x, -(L[i + 2] - z)); break; }
    } else if (v.region) { const p = w.regionMap.points.find((q) => q.type === v.region); x = p.x; z = p.z; cam.yaw = 0; }
    window.__debugTeleport(x, z, y);
    cam.yaw += v.turn ?? 0; cam.pitch = v.pitch ?? 0;
    if (v.hour !== undefined) window.__debugClock.hour = v.hour;
}, v);

/** Run jobs with a fixed number of workers. */
export async function pool(jobs, n) {
    const q = [...jobs];
    await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()(); }));
}
