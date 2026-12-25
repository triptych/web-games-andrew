/** gentest.mjs: print a deck as text, or time the generator.  node game-191/dev/gentest.mjs [deck] [seed]  ·  ALL=100 for a sweep */
import { makeDeck } from '../js/sim/gen.js';
if (process.env.ALL) {
    for (let d = 1; d <= 14; d++) {
        let t = performance.now(), tries = 0, rooms = 0, foes = 0, bad = 0, why = '', roles = {};
        for (let s = 1; s <= +process.env.ALL; s++) try { const L = makeDeck(s, d); tries += L.tries; rooms += L.rooms.length; foes += L.foes.length; for (const r of L.rooms) roles[r.role] = (roles[r.role] || 0) + 1; } catch (e) { bad++; why = e.message; }
        const n = +process.env.ALL;
        console.log(`deck ${d}: ${((performance.now() - t) / n).toFixed(0)} ms, ${(tries / n).toFixed(1)} tries, ${(rooms / n).toFixed(1)} rooms, ${(foes / n).toFixed(0)} xenos, ${bad} failed ${why}`);
        if (process.env.ROLES) console.log('   ', Object.entries(roles).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', '));
    }
} else {
    const L = makeDeck(+(process.argv[3] || 1), +(process.argv[2] || 1));
    const g = L.tile.map((t, i) => ' .#+%'[t] === '.' ? (L.haz[i] ? '~' : '.') : ' .#+%'[t]);
    for (const o of L.objs) g[Math.floor(o.y) * L.W + Math.floor(o.x)] = { crate: 'c', barrel: 'b', locker: 'l', chest: '$', key: String(o.key), lift: 'L', liftup: 'S', gen: 'G', pod: 'P', archive: 'A', med: 'M', fab: 'F', gun: 'W', tank: 't', log: '?', footlocker: 'f' }[o.k] || 'o';
    for (const f of L.foes) { const i = Math.floor(f.y) * L.W + Math.floor(f.x); if (g[i] === '.') g[i] = f.k === 'nest' ? 'N' : f.k[0].toUpperCase() === 'S' ? 's' : f.k[0]; }
    for (const d of L.doors) if (d.lock) for (let k = 0; k < 3; k++) g[d.v ? (d.y + k) * L.W + d.x : d.y * L.W + d.x + k] = d.lock === 9 ? 'x' : 'BYRO'[d.lock - 1];
    for (let y = 0; y < L.H; y++) console.log(g.slice(y * L.W, (y + 1) * L.W).join(''));
    console.log(L.rooms.map((r) => `${r.id}:${r.role}(z${r.zone})`).join(' '), L.objective);
}
