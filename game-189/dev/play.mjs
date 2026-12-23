/**
 * play.mjs: one screenshot after a snippet, for looking at things.
 *   python3 -m http.server 8189     # from the repo root
 *   W=390 H=844 LV=20 node game-189/dev/play.mjs out.png "__ca.openSheet('wheel')"
 */
import { chromium } from 'playwright';
const [out, ...js] = process.argv.slice(2), b = await chromium.launch({ args: ['--no-sandbox'] }), W = +(process.env.W || 390), H = +(process.env.H || 844);
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(8000); p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await p.goto((process.env.BASE || 'http://127.0.0.1:8189') + '/game-189/index.html?debug=1'); await p.waitForFunction(() => window.__ca);
if (process.env.LV !== '0') { await p.click('#btn-start'); await p.evaluate((n) => { __ca.level(n); if (n > 5) __ca.give({ gems: 340, tickets: 42, caps: 12, coins: 4.2e6, energy: 88 }); }, +(process.env.LV || 1)); }
const n = js.length; for (let i = 0; i < Math.max(1, n); i++) { if (js[i]) await p.evaluate(js[i]); await p.waitForTimeout(+(process.env.MS || 700)); await p.screenshot({ path: n > 1 ? out.replace('.png', `-${i}.png`) : out }); }
await b.close();
