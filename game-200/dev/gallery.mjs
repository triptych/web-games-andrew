/**
 * gallery.mjs: every curio's three views on one sheet, for judging the drawings. LAYER=clean|dust|glow|fine (default dust).
 *   node game-200/dev/gallery.mjs     then open game-200/dev/shots/gallery-1..3.png (one per night) and portraits.png
 */
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots'), L = process.env.LAYER || 'dust';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox'] }), page = await b.newPage({ viewport: { width: 1500, height: 1720 } });
await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:8200'}/game-200/index.html?debug=1`);
await page.waitForFunction(() => window.__poc);
await page.evaluate(() => { for (const e of [...document.body.children]) if (e.id !== 'defs') e.style.display = 'none'; const d = document.createElement('div'); d.id = 'g'; d.style.cssText = 'position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#000'; document.body.append(d); });
for (const n of [1, 2, 3]) {
    await page.evaluate(([n, L]) => { g.innerHTML = __poc.CURIOS_DATA.filter((c) => c.night === n).flatMap((c) => ['front', 'base', 'open'].map((v) => { const w = c.views[v]; return `<svg viewBox="0 0 420 360" style="background:#12493a;width:100%">${w.art}${L === 'fine' ? w.fine || '' : ''}${L === 'glow' ? '<rect width="420" height="360" opacity=".5"/>' + (w.glow || '') : ''}${L === 'dust' && w.dust ? `<path d="${w.dust.d}" fill="url(#${w.dust.type})"/>${w.dust.art || ''}` : ''}${c.spots.filter((s) => s.view === v).map((s) => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="#fff" stroke-dasharray="3 5"/>`).join('')}</svg>`; })).join(''); }, [n, L]);
    await page.screenshot({ path: path.join(OUT, `gallery-${n}.png`) });
}
await page.evaluate(() => { g.style.gridTemplateColumns = 'repeat(6,1fr)'; g.innerHTML = __poc.CURIOS_DATA.flatMap((c) => [-2, 0, 2].map((m) => { const d = document.createElement('div'); d.innerHTML = __poc.portraitSVG(c.patron, m); return `<div style="background:#1b2836">${d.innerHTML}</div>`; })).join(''); });
await page.screenshot({ path: path.join(OUT, 'portraits.png') });
await b.close();
