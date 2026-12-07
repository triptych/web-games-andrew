/**
 * serve.mjs — let Playwright load the repo straight from disk, with no web server: every request to BASE is answered
 * from the repo root through page.route(). Set BASE to a real server (e.g. http://127.0.0.1:8164 after
 * `python3 -m http.server 8164` in the repo root) to use that instead.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BASE = process.env.BASE ?? 'http://storycrafter.test';
const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json',
};

/** Route BASE to the files on disk for a browser context (no-op when BASE is a real server). */
export async function serveFromDisk(ctx) {
    if (process.env.BASE) return;
    await ctx.route(`${BASE}/**`, async (route) => {
        const url = new URL(route.request().url());
        let file = path.join(ROOT, decodeURIComponent(url.pathname));
        if (!file.startsWith(ROOT)) return route.fulfill({ status: 403, body: '' });
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
        const body = fs.readFileSync(file);
        const headers = { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' };
        // audio elements ask for byte ranges
        const range = route.request().headers().range;
        const m = range && /bytes=(\d*)-(\d*)/.exec(range);
        if (m) {
            const start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : body.length - 1;
            return route.fulfill({ status: 206, body: body.subarray(start, end + 1), headers: { ...headers, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${body.length}` } });
        }
        return route.fulfill({ status: 200, body, headers });
    });
}
