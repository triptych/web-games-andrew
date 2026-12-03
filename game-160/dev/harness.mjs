// Shared Playwright plumbing for the Hazelmoor browser scripts: launch SwiftShader Chromium, serve three.js
// from the local package when unpkg is unreachable, collect errors, and a few page helpers.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
export const BASE = process.env.BASE ?? 'http://127.0.0.1:8160';
export const OUT = path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

export async function launch() {
    return chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
}

export async function openPage(browser, viewport, { touch = false, nostorage = false, query = '?debug=1&fast=4', keepStorage = false } = {}) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript(([ns, keep]) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (!keep) try { localStorage.clear(); } catch { /* */ }
    }, [nostorage, keepStorage]);
    const page = await ctx.newPage();
    if (PKG) {
        await page.route('https://unpkg.com/**', (route) => {
            const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
            const file = path.join(PKG, rel);
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    page.errors = errors;
    await page.goto(`${BASE}/game-160/index.html${query}`);
    await page.waitForFunction(() => window.__hz && __hz.mode === 'title', null, { timeout: 90000 });
    return page;
}
