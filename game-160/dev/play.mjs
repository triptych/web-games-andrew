/**
 * play.mjs — one screenshot after a snippet, for iterating on visuals.
 *   python3 -m http.server 8160     # from the REPO ROOT
 *   node game-160/dev/play.mjs [name] ["js run in the page after New Game"] [wait ms]
 * Env: W, H (viewport), Q (graphics: high|low), TITLE=1 (shoot the title instead), TOUCH=1, SEED
 */
import path from 'node:path';
import { launch, openPage, OUT } from './harness.mjs';

const [name = 'play', snippet = '', wait = '1500'] = process.argv.slice(2);
const browser = await launch();
const page = await openPage(browser, { width: +(process.env.W || 1280), height: +(process.env.H || 760) }, { query: `?debug=1&fast=4&q=${process.env.Q || 'high'}`, touch: !!process.env.TOUCH });
if (!process.env.TITLE) {
    await page.evaluate((s) => __hz.start(s), +(process.env.SEED || 7));
    await page.waitForFunction(() => __hz.mode === 'play');
    if (snippet) await page.evaluate(snippet);
}
await page.waitForTimeout(+wait);
const file = path.join(OUT, `${name}.png`);
await page.screenshot({ path: file });
console.log(file);
if (page.errors.length) console.log(page.errors.slice(0, 10).join('\n'));
await browser.close();
