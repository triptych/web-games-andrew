/**
 * shot.mjs — screenshot a dev page once it sets window.__ready.
 *   node game-160/dev/shot.mjs [models.html] [name]      → dev/shots/<name>.png
 * models.html is every Meshy model at its in-game height under the game's morning light.
 */
import path from 'node:path';
import { launch, openPage, OUT } from './harness.mjs';

const [file = 'models.html', name = 'models'] = process.argv.slice(2);
const browser = await launch();
const page = await openPage(browser, { width: +(process.env.W || 1280), height: +(process.env.H || 800) }, { file: `dev/${file}`, ready: () => window.__ready });
await page.screenshot({ path: path.join(OUT, `${name}.png`) });
for (const e of page.errors) console.log(e);
console.log(`dev/shots/${name}.png`);
await browser.close();
