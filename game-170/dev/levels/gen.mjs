// node gen.mjs kind W H seed tries needs(comma) stones minMoves extra(JSON)
import { KINDS } from '../../js/sim/kinds/index.js';
import { makeRng } from '../../js/rng.js';
const [kind, W, H, seed, tries, needsS, kS, minS, extraS] = process.argv.slice(2);
const needs = needsS ? needsS.split(',').filter(Boolean) : [];
const extra = extraS ? JSON.parse(extraS) : {};
const HZ = { ember: 'f', wings: 'c', veil: 'v', tide: 'w', grip: 'H' };
const rng = makeRng(+seed);
const K = KINDS[kind];
let best = null;
const ri = (n) => Math.floor(rng() * n);
for (let t = 0; t < +tries; t++) {
  const g = [];
  for (let y = 0; y < +H; y++) { const r = []; for (let x = 0; x < +W; x++) r.push(x === 0 || y === 0 || x === +W - 1 || y === +H - 1 ? '#' : '.'); g.push(r); }
  const free = () => { for (;;) { const x = 1 + ri(+W - 2), y = 1 + ri(+H - 2); if (g[y][x] === '.') return [x, y]; } };
  const nw = Math.floor((+W - 2) * (+H - 2) * (extra.walls ?? 0.15));
  for (let i = 0; i < nw; i++) { const [x, y] = free(); g[y][x] = '#'; }
  for (const n of needs) { const c = n === 'grip' ? 0 : (extra.hz ?? 4); for (let i = 0; i < c; i++) { const [x, y] = free(); g[y][x] = HZ[n]; } }
  if (kind === 'ice') { for (let i = 0; i < (extra.snow ?? 1); i++) { const [x, y] = free(); g[y][x] = ','; } }
  let [px, py] = free(); g[py][px] = '@';
  let ghostsArr;
  if (kind === 'runes') {
    for (let i = 0; i < +kS; i++) { const [x, y] = free(); g[y][x] = 'x'; }
    for (let i = 0; i < +kS; i++) { const [x, y] = free(); g[y][x] = (needs.includes('grip') && i === 0) ? 'H' : 'o'; }
  } else { const [x, y] = free(); g[y][x] = '*'; }
  if (kind === 'ghosts') {
    ghostsArr = [];
    for (let i = 0; i < +kS; i++) {
      // a back-and-forth beat along a straight open run
      for (let a = 0; a < 40; a++) {
        const [x, y] = free(); const hor = rng() < 0.5; const len = 2 + ri(4);
        const cells = [];
        for (let k = 0; k <= len; k++) { const cx = hor ? x + k : x, cy = hor ? y : y + k; if (!g[cy] || g[cy][cx] !== '.') break; cells.push([cx, cy]); }
        if (cells.length < 3) continue;
        ghostsArr.push({ path: cells.concat(cells.slice(1, -1).reverse()) }); break;
      }
    }
  }
  const rows = g.map((r) => r.join(''));
  const def = { kind, level: { rows, ghosts: ghostsArr } };
  let S; try { S = K.init(def); } catch { continue; }
  if (kind === 'ghosts' && KINDS.ghosts && (S.gs.some(() => false))) continue;
  if (kind === 'ghosts') { const G0 = K.init(def); if (G0.gs.length < +kS) continue; }
  const sol = K.solve(S, needs);
  if (!sol || sol.length < +minS) continue;
  let necessary = true;
  for (const a of needs) if (K.solve(K.init(def), needs.filter((x) => x !== a))) { necessary = false; break; }
  if (!necessary) continue;
  // without ANY power the level must be unsolvable too if needs given (already implied); prefer long solutions
  const score = sol.length;
  if (!best || score > best.score) { best = { score, rows, ghosts: ghostsArr }; }
}
if (!best) { console.log('none'); process.exit(1); }
console.log(JSON.stringify({ min: best.score, rows: best.rows, ghosts: best.ghosts }));
