// Shared Playwright plumbing for Lucky Tilt’s browser scripts: pages are served from the repo on disk (no server).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BASE = process.env.BASE ?? 'http://luckytilt.local';
const ROOT = path.join(HERE, '../..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const PKG = [path.join(HERE, 'package'), path.join(ROOT, 'dev/package')].find((p) => fs.existsSync(p));
async function serveFromDisk(ctx) {
    await ctx.route('https://unpkg.com/**', (route) => { const f = PKG && path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@[\d.]+\//, '')); return f && fs.existsSync(f) ? route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) }) : route.continue(); });
    if (process.env.BASE) return;
    await ctx.route(`${BASE}/**`, (route) => {
        let rel = decodeURIComponent(new URL(route.request().url()).pathname); if (rel.endsWith('/')) rel += 'index.html';
        const file = path.join(ROOT, rel);
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
        route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
}
export const OUT = path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });
export const launch = () => chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

export async function openPage(browser, viewport, { touch = false, nostorage = false, query = '?debug=1', keep = false, file = '', ready = () => window.__lt && __lt.mode === 'title' } = {}) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript(([ns, k]) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (!k) try { if (!sessionStorage.kept) { localStorage.clear(); sessionStorage.kept = 1; } } catch { /* */ }
    }, [nostorage, keep]);
    await serveFromDisk(ctx);
    const page = await ctx.newPage(), errors = page.errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message} ${e.stack?.split('\n')[1] || ''}`));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-197/${file}${query}`);
    await page.waitForFunction(ready, null, { timeout: 60000 });
    return page;
}
