// What is each layer worth? Takes the game as a planner has it on first setting out down each far road, changes one thing, and
// plays the lord and a three-foe fight many times. N=40 LIVES=4 ONLY=marks,level,home,mercy,pairs node game-193/dev/ablate.mjs
import { newGame, serialize, deserialize } from '../js/sim/game.js'; import { playLife, battleMove } from '../js/sim/bot.js'; import { startBattle } from '../js/sim/battle.js'; import { act } from '../js/sim/game.js';
import { makeRng } from '../js/rng.js'; import { MARKS } from '../js/sim/data/marks.js'; import { REGIONS } from '../js/sim/data/regions.js'; import { endLvl, rulesFor } from '../js/sim/journey.js'; import { shuffle } from '../js/rng.js';
const N = +(process.env.N || 16), LIVES = +(process.env.LIVES || 5), ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (k) => !ONLY.length || ONLY.includes(k);
const snaps = {}; for (let s = 1; s <= LIVES; s++) { const G = newGame(s * 311), seen = {}; let prev = null; playLife(G, { rng: makeRng(s * 5), love: ['mei', 'oye', 'killa', 'sunniva', 'idris'][s % 5], onStep: (g) => { if (g.J && g.J !== prev && g.J.region && g.J.road === 'far' && !g.B) { prev = g.J; if (!seen[g.J.region]) { seen[g.J.region] = 1; (snaps[g.J.region] ||= []).push(JSON.stringify(serialize(g))); } } } }); }
export function trial(change = () => {}, { mercy = 0.5, regions = [3, 4, 5, 6], pick = null } = {}) {
    const out = { boss: [0, 0], three: [0, 0], rounds: 0, per: {} };
    for (const r of regions) for (const sn of snaps[r] || []) for (let i = 0; i < N; i++) for (const k of ['boss', 'three']) {
        const G = deserialize(JSON.parse(sn)), R = REGIONS[r - 1], rng = makeRng(i * 97 + r); G.rng.setState(i * 7919 + r * 13); G.J.marks = []; G.J.hp = {}; G.J.pick = null; if (pick) G.J.marks = pick(rng, i); change(G);
        startBattle(G, { kind: k === 'boss' ? 'boss' : 'fight', list: k === 'boss' ? [R.boss] : shuffle(R.foes, rng).slice(0, 3), lvl: endLvl(r, 'far') - (k === 'boss' ? 0 : -1), bg: R.bg, rules: rulesFor(r, 'far', 0) });
        let g = 0; while (G.B.phase === 'party' && g++ < 400) { G.events.length = 0; act(G, battleMove(G, { skill: 1, mercy, rng })); }
        const w = G.B.phase === 'won'; out[k][0] += w; out[k][1]++; const p = out.per[r] ||= { boss: [0, 0], three: [0, 0], n: 0 }; p[k][0] += w; p[k][1]++; p.n += G.B.round; out.rounds += G.B.round;
    }
    return out;
}
const pc = (a) => (a[0] / a[1] * 100).toFixed(0).padStart(4), row = (n, o) => console.log(n.padEnd(34), pc(o.boss), pc(o.three), ' ', Object.values(o.per).map((p) => pc(p.boss) + '/' + pc(p.three).trim()).join(' '));
const tag = (t, k = 5) => (rng) => shuffle(Object.values(MARKS).filter((m) => (m.tag === t || m.pair?.includes(t)) && (!m.pair || m.tag === t)), rng).slice(0, k).map((m) => m.id);
const plain = Object.values(MARKS).filter((m) => !m.pair);
console.log('change'.padEnd(34), 'lord three   by land'); row('base (no marks)', trial());
if (want('level')) for (const l of [1, 2, 3, 4]) row(`+${l} level`, trial((G) => { G.hero.level += l; }));
if (want('marks')) { row('5 random marks', trial(undefined, { pick: (rng) => shuffle(plain, rng).slice(0, 5).map((m) => m.id) })); for (const t of ['flow', 'strings', 'burn', 'mend', 'mercy', 'blade', 'tempo']) row('5 ' + t, trial(undefined, { pick: tag(t) })); }
if (want('each')) for (const m of Object.values(MARKS)) row(`${m.r} ${m.id}`, trial(undefined, { pick: () => [m.id] }));
if (want('home')) { row('no home', trial((G) => { G.stations = {}; G.hero.charms = []; G.J.meal = null; G.hero.temper = 0; G.teas = {}; })); row('no temper', trial((G) => { G.hero.temper = 0; })); row('no power-ups', trial((G) => { for (const s of Object.values(G.stations)) s.perks = []; })); row('no arts', trial((G) => { for (const a of Object.values(G.hero.arts)) a.lv = 0; })); row('no ranks', trial((G) => { for (const k of Object.values(G.hero.skills)) { k.rank = 1; k.tech = null; } })); row('no path', trial((G) => { G.hero.nodes = []; })); row('no charms', trial((G) => { G.hero.charms = []; })); }
if (want('mercy')) { row('never Release', trial(undefined, { mercy: 0, regions: [1, 2, 3, 4, 5, 6, 7] })); row('always Release', trial(undefined, { mercy: 1, regions: [1, 2, 3, 4, 5, 6, 7] })); }
if (want('pairs')) { const c = ['mei', 'oye', 'killa', 'sunniva', 'idris', 'shiori']; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) row(c[i] + ' + ' + c[j], trial((G) => { for (const x of c) { G.comp[x].joined = true; G.comp[x].bond = 18; } G.party = [c[i], c[j]]; })); }
