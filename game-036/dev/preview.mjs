// The 1200×630 picture used by the launcher and link previews: node game-036/dev/preview.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, openPage, goTo } from './harness.mjs';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../garden/img/games/game-036.jpg');
const b = await launch(), p = await openPage(b, { seed: process.env.SEED || 'otter', width: 1200, height: 630, query: '&sharp=1' });
await p.addStyleTag({ content: '.fade,#debug{display:none!important}' });
await p.evaluate(() => { const s = __debugWorld.spawn; __debugTeleport(s.x, s.z); __debugCamera.yaw = s.yaw + 0.12; __debugCamera.pitch = 0.02; __debugClock.hour = 16; }); await p.waitForTimeout(1500); await p.screenshot({ path: process.env.OUT || out, type: 'jpeg', quality: 86 }); await b.close(); console.log(out);
