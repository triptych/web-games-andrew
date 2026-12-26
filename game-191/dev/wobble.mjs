// How steady is Dolly at each walking speed and screen rate? Drives the page's own frames with a clock of our choosing and
// reads the mech back: rocking and bobbing (radians, metres), and how unevenly she moves across the floor.
//   node game-191/dev/wobble.mjs
import { launch, openPage } from './harness.mjs';
const b = await launch(), p = await openPage(b, { width: 640, height: 360 }, { query: '?debug=1&q=low' });
await p.evaluate(() => { const q = []; window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; }; window.__tick = (t) => { for (const cb of q.splice(0)) cb(t); }; });
await p.waitForTimeout(300);
for (const hz of [60, 144]) for (const k of [0.15, 0.25, 0.4, 0.6, 1]) {
    const r = await p.evaluate(([hz, k]) => {
        __bh.start(5); const G = __bh.G, V = __bh.view; __bh.goto(3); G.foes.length = 0; G.bossFoe = 0; G.god = true; V.stage.render = () => {}; const st = __bh.input; let t = (window.__t ||= performance.now() + 1000); const L = [], F = [[], []];
        const N = Math.round(hz * 3.2); { const r = G.L.rooms[G.L.exit]; G.m.x = r.x + 2; G.m.y = r.y + r.h - 3; for (const o of G.L.objs) if (o.room === r.id) o.dead = true; }
        for (let i = 0; i < N; i++) { st.state = () => ({ x: k, y: 0 }); t += 1000 / hz; __tick(t); const M = V.mech, T = M.torso.rotation; M.legs.forEach((l, n) => { if (i > hz * 0.8 && l.t >= 1) { const f = F[n], q = f[f.length - 1]; if (!q || Math.hypot(q[0] - l.x, q[1] - l.z) > 0.05) f.push([l.x, l.z, i / hz]); } }); if (i > hz * 0.8) L.push([M.root.position.x, M.y, T.x, T.z, M.sway, G.m.vx]); }
        window.__t = t; const col = (j) => L.map((q) => q[j]), dd = (a) => { let m = 0; for (let i = 1; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - a[i - 1]) * hz); return m; }, sp = (a) => Math.max(...a) - Math.min(...a); const x = col(0), dx = x.slice(1).map((v, i) => (v - x[i]) * hz), mean = dx.reduce((a, v) => a + v, 0) / dx.length;
        const steps = F.flatMap((f) => f.slice(1).map((q, i) => [Math.hypot(q[0] - f[i][0], q[1] - f[i][1]), q[2] - f[i][2]])), av = (j) => steps.length ? (steps.reduce((a, q) => a + q[j], 0) / steps.length).toFixed(2) : '-';
        return { stride: av(0), every: av(1), v: +mean.toFixed(2), uneven: +(Math.sqrt(dx.reduce((a, v) => a + (v - mean) ** 2, 0) / dx.length) / Math.max(0.01, mean) * 100).toFixed(0), rock: +sp(col(4)).toFixed(3), rockSpeed: +dd(col(4)).toFixed(2), bob: +sp(col(1)).toFixed(3), bobSpeed: +dd(col(1)).toFixed(2) };
    }, [hz, k]);
    console.log(`${hz} Hz, stick ${k}: ${r.v} m/s, stride ${r.stride} m every ${r.every} s, uneven ${r.uneven}%, rock ${r.rock} rad (${r.rockSpeed}/s), bob ${r.bob} m (${r.bobSpeed}/s)`);
}
console.log(p.errors.slice(0, 3)); await b.close();
