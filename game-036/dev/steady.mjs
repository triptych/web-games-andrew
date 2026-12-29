// Does the resolution settle? Follows a trail for 35 s and counts changes: node game-036/dev/steady.mjs [seed]
// Run it alone. More than about four changes means it is hunting.
import { launch, openPage, goTo } from './harness.mjs';
const b = await launch(), p = await openPage(b, { seed: process.argv[2] || '555' });
const r = await p.evaluate(() => new Promise((ok) => {
    const w = __debugWorld, R = __debugRenderer, t = [...w.trails].sort((a, c) => c.length - a.length)[0], log = [], t0 = performance.now(), f0 = R.stats.frames; let i = 1, H = 0;
    __debugTeleport(t[0].x, t[0].z); __debugPlayer.keys.add('KeyW');
    const id = setInterval(() => { const c = __debugCamera.pos; while (i < t.length - 1 && Math.hypot(t[i].x - c[0], t[i].z - c[2]) < 2) i++; __debugCamera.yaw = Math.atan2(t[i].x - c[0], -(t[i].z - c[2])); __debugPlayer.keys.add('KeyW'); if (R.stats.H !== H) { H = R.stats.H; log.push(`${((performance.now() - t0) / 1000).toFixed(0)}s:${H}`); }
        if (performance.now() - t0 > 35000) { clearInterval(id); ok({ log, fps: (R.stats.frames - f0) / 35 }); } }, 50);
}));
console.log(`${r.log.length - 1} changes, ${r.fps.toFixed(1)} pictures a second  `, r.log.join('  ')); await b.close();
