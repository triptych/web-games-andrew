/**
 * browsertest.mjs — the real game in real Chromium (SwiftShader WebGL).
 *   python3 -m http.server 8160          # from the REPO ROOT
 *   node game-160/dev/browsertest.mjs
 * Env: BASE, ONLY=desktop,phones,nostorage
 */
import path from 'node:path';
import { launch, openPage, OUT } from './harness.mjs';

const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
let fails = 0;
const browser = await launch();
const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `bt-${name}.png`) });
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const reportErrors = (page, label) => { check(page.errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of page.errors.slice(0, 8)) console.log('    ', e); };

async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await openPage(browser, { width: 1280, height: 760 });
    await shot(page, 'desktop-title');
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __hz.mode === 'play', 'New Game starts play');
    const x0 = await Q(page, () => __hz.G.player.x);
    await page.keyboard.down('ArrowRight');
    await until(page, (x) => __hz.G.player.x > x + 2, 'holding → moves the player right', 30000, x0);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    await shot(page, 'desktop-play');
    reportErrors(page, 'desktop');
    await page.context().close();
}

try {
    if (want('desktop')) await desktop();
} catch (err) { fails++; console.log('  FAIL threw:', err.message); }
await browser.close();
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`);
process.exit(fails ? 1 : 0);
