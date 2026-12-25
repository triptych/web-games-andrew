// How often a bot wins, over many runs at once.
//   node game-191/dev/winrate.mjs skill alert upgrades(0..1) seeds       e.g. 0.6 0 0 20. FROM=1000 other seeds, BY=1 what killed it, JOBS=1 which jobs did
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { newGame, step, act } from '../js/sim/game.js'; import { makeBot, botInput, botShop } from '../js/sim/bot.js'; import { UPGRADES } from '../js/sim/data/upgrades.js';
const [skill = 0.6, alert = 0, up = 0, n = 20] = process.argv.slice(2).map(Number), DT = 1 / 60, W = 4;
function run(s) {
    const G = newGame(s); for (const k in UPGRADES) if (k !== 'lift') G.P.up[k] = Math.floor(UPGRADES[k].max * up); G.P.alertMax = 10; G.P.ride = 'loader'; G.R.alert = -1; act(G, { t: 'alert', lvl: alert }); let t = 0; const decks = [];
    for (let g = 0; g < 60 && G.phase !== 'dead'; g++) {
        while (G.R.owed) botShop(G); if (G.phase === 'topside') botShop(G); if (G.phase === 'won') break;
        if (G.phase === 'deck' && (G.m.hull < G.S.hull * 0.6 || G.R.hold.length >= G.S.hold || G.R.streak >= 3)) { act(G, { t: 'topside' }); botShop(G); }
        act(G, { t: 'descend' }); const b = makeBot({ skill, thorough: 0.7 }); let q = 0; const D = { k: G.L.objective.kind, d: G.L.deck, picks: 0, waves: 0, foes: 0, hurt: 0, max: 0, hull0: G.m.hull / G.S.hull, s }; decks.push(D);
        for (; q < 900 && !G.left && G.phase === 'deck'; q += DT) { step(G, botInput(G, b), DT); if (G.events.some((e) => e.type === 'open' && e.screen === 'cleared')) act(G, { t: 'leave' }); for (const e of G.events) { if (e.type === 'fuel' && e.on) D.picks++; if (e.type === 'wave') { D.waves++; D.foes += e.n; } if (e.type === 'hurt') { D.hurt += e.n; D.max = Math.max(D.max, G.foes.filter((f) => f.st !== 'sleep').length); } if (e.type === 'dead') { D.dead = 1; D.at = Math.round(G.deckT); D.by = e.by; D.carry = !!G.m.carry; D.done = G.L.objective.done; } } G.events.length = 0; }
        D.t = q; t += q; if (q >= 900) return { s, end: 'slow', d: G.L.deck, t, decks };
    }
    return { s, end: G.phase === 'won' ? 'won' : 'dead', d: G.R.over?.deck || G.L.deck, by: G.R.over?.by, t, decks };
}
if (process.env.PART) { for (let s = 1 + +process.env.PART; s <= n; s += W) console.log(JSON.stringify(run(s * 13 + (+process.env.FROM || 0)))); }
else {
    const out = []; await Promise.all(Array.from({ length: W }, (_, i) => new Promise((r) => { let b = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { env: { ...process.env, PART: String(i) } }); c.stdout.on('data', (d) => { b += d; }); c.stderr.pipe(process.stderr); c.on('close', () => { out.push(...b.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))); r(); }); })));
    const won = out.filter((x) => x.end === 'won'), lost = out.filter((x) => x.end !== 'won').sort((a, b) => a.d - b.d);
    console.log(`skill ${skill} alert ${alert} upgrades ${up}: won ${won.length}/${out.length} (${won.length ? Math.round(won.reduce((a, x) => a + x.t, 0) / won.length / 60) : 0} min), ended on ${lost.map((x) => x.d + (x.end === 'slow' ? 's' : '')).join(' ')}`);
    const by = {}; for (const x of lost) if (x.by) by[x.by] = (by[x.by] || 0) + 1; if (process.env.BY) console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join(', '), '| slow:', lost.filter((x) => x.end === 'slow').map((x) => `seed ${x.s} deck ${x.d}`).join(', '));
    if (process.env.JOBS) {      // which jobs kill
        const all = out.flatMap((x) => x.decks), K = {}, avg = (l, k) => (l.reduce((a, x) => a + x[k], 0) / l.length).toFixed(k === 'waves' || k === 'picks' ? 1 : 0); for (const x of all) (K[x.k] ||= []).push(x);
        for (const k in K) { const l = K[k], q = l.filter((x) => x.dead); console.log(`${k.padEnd(7)} lost ${q.length}/${l.length} (${Math.round(q.length / l.length * 100)}%), hurt ${avg(l, 'hurt')}, ${avg(l, 't')} s, packs ${avg(l, 'waves')} (${avg(l, 'foes')} xenos), awake at worst ${avg(l, 'max')}`); }
        if (process.env.JOBS !== '1') for (const x of all.filter((q) => q.k === process.env.JOBS && q.dead)) console.log(JSON.stringify(x));
    }
}
