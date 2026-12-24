// One screenshot after a snippet, for looking at things:
//   node game-190/dev/play.mjs out.png "__sf.start(1); skip()" 1280x720 [touch]
// Several: give more groups separated by "--". `g` is __sf.G; skip() leaves the scene; ff(seconds) lets the bot play.
import { launch, openPage, OUT, HERE } from './harness.mjs';
import path from 'node:path';
const args = process.argv.slice(2), groups = [[]]; for (const a of args) if (a === '--') groups.push([]); else groups.at(-1).push(a);
const b = await launch();
await Promise.all(groups.map(async ([name, code, size = '1280x720', touch]) => {
    const [width, height] = size.split('x').map(Number), p = await openPage(b, { width, height }, { touch: !!touch });
    await p.addScriptTag({ path: path.join(HERE, 'state.js') }); await p.evaluate(() => { window.skip = () => { for (let k = 0; k < 400 && __sf.G.scene; k++) { __sf.act({ type: 'next' }); __sf.act({ type: 'choose', k: 0 }); } }; window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); });
    await p.evaluate(`(async () => { ${code} })()`); await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(OUT, name) }); console.log(name, p.errors.slice(0, 5));
}));
await b.close();
