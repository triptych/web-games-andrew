// Balance table: the bot plays every machine at several skills. SEEDS=40 ONLY=sunny,camp node game-197/dev/bal.mjs
import { STEP } from '../js/config.js';
import { MACHINES } from '../js/sim/machines.js';
import { newGame, act, step } from '../js/sim/game.js';
import { think, flips } from '../js/sim/bot.js';
export function play(id, seed, skill, mod = process.env.MOD || null) {
    const G = newGame(id, seed, { mod }), log = { launches: 0, hits: 0, runT: 0, chains: 0, best: 0, end: [], calls: {} };
    for (let k = 0; k < 400 && G.phase !== 'won' && G.phase !== 'lost'; k++) {
        const c = think(G, skill); if (!c) throw new Error(`${id} ${seed}: nothing to do, swaps ${G.swaps} charge ${G.charge}`); const r = act(G, c); if (!r.ok) throw new Error(`${id} ${seed}: refused ${JSON.stringify(c)} ${r.why}`);
        if (G.phase === 'ball') { log.launches++; let n = 0; while (G.phase === 'ball') { step(G, Math.sin(Math.floor(n / 60) * 78.2 + seed) > 0.75 - skill * 0.8 ? flips(G) : { l: 0, r: 0 }, STEP); if (++n > 240 * 240) throw new Error('ball never drained'); } log.runT += n * STEP; }
        for (const e of G.events) { if (e.type === 'drain') log.hits += e.hits; if (e.type === 'call') { const k = (e.run ? 'run ' : '') + e.name; log.calls[k] = (log.calls[k] || 0) + 1; } if (e.type === 'mission') log.end.push(G.turns); } G.events.length = 0;
    }
    return { G, log };
}
/** Median swaps a careful player should need, machine by machine: [least, most]. Checked by simtest. */
export const TURNS = { sunny: [12, 20], camp: [13, 22], koi: [15, 25], rink: [13, 24], snow: [18, 32], deep: [16, 28], tea: [18, 32], moon: [13, 28], dragon: [15, 30], lucky: [17, 34] };
if (process.argv[1].endsWith('bal.mjs')) {
    const S = +(process.env.SEEDS || 40), CALLS = { 1: {}, 0.5: {}, 0: {} }, only = (process.env.ONLY || '').split(',').filter(Boolean);
    for (const m of MACHINES) if (!only.length || only.includes(m.id)) for (const sk of [1, 0.5, 0]) {
        const R = []; for (let s = 1; s <= S; s++) R.push(play(m.id, s * 77, sk)); const q = (f, p) => { const a = R.map(f).sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; }, av = (f) => R.reduce((t, r) => t + f(r), 0) / S;
        console.log(m.id.padEnd(7), 'skill', sk, 'won', (av((r) => r.G.phase === 'won') * 100).toFixed(0).padStart(3) + '%', 'mi', av((r) => r.G.mi).toFixed(1), 'turns', av((r) => r.G.turns).toFixed(0), 'miss@', [0, 1, 2].map((k) => { const v = R.map((r) => r.log.end[k]).filter((x) => x); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; }).join('/'),
            'score', [0.1, 0.5, 0.9].map((p) => (q((r) => r.G.score, p) / 1e6).toFixed(1) + 'M').join(' '), 'runs', av((r) => r.log.launches).toFixed(1), 'hits', (av((r) => r.log.hits) / Math.max(1, av((r) => r.log.launches))).toFixed(1), 's', (av((r) => r.log.runT) / Math.max(1, av((r) => r.log.launches))).toFixed(1), 'toys', av((r) => r.G.toy.modes).toFixed(1), 'best', av((r) => r.G.best).toFixed(0));
        for (const r of R) for (const k in r.log.calls) CALLS[sk][k] = (CALLS[sk][k] || 0) + r.log.calls[k] / S; }
    if (process.env.CALLS) console.log(CALLS);
}
