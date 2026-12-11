// node beamgen.mjs W H seed tries mirrors cols(e.g. w or r,g,b) minFlips splitters
import { beam, trace } from '../../js/sim/kinds/flow.js';
import { makeRng } from '../../js/rng.js';
const [W, H, seed, tries, nm, colsS, minF, nsp] = process.argv.slice(2).map((v, i) => (i === 5 ? v : +v));
const cols = colsS.split(',');
const rng = makeRng(seed); const ri = (n) => Math.floor(rng() * n);
let best = null;
for (let t = 0; t < tries; t++) {
  const g = []; for (let y = 0; y < H; y++) { const r = []; for (let x = 0; x < W; x++) r.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.'); g.push(r); }
  const free = () => { for (;;) { const x = 1 + ri(W - 2), y = 1 + ri(H - 2); if (g[y][x] === '.') return [x, y]; } };
  for (let i = 0; i < Math.floor((W - 2) * (H - 2) * 0.08); i++) { const [x, y] = free(); g[y][x] = '#'; }
  for (let i = 0; i < nm; i++) { const [x, y] = free(); g[y][x] = rng() < 0.5 ? '/' : '\\'; }
  for (let i = 0; i < nsp; i++) { const [x, y] = free(); g[y][x] = 'S'; }
  const src = [];
  for (const col of cols) {
    // a source on the border, facing in
    for (let a = 0; a < 50; a++) {
      const side = ri(4); let x, y, dir;
      if (side === 0) { x = 0; y = 1 + ri(H - 2); dir = 'r'; } else if (side === 1) { x = W - 1; y = 1 + ri(H - 2); dir = 'l'; }
      else if (side === 2) { y = 0; x = 1 + ri(W - 2); dir = 'd'; } else { y = H - 1; x = 1 + ri(W - 2); dir = 'u'; }
      if (src.some((s) => s.x === x && s.y === y)) continue;
      const nx = x + ({ r: 1, l: -1 }[dir] || 0), ny = y + ({ d: 1, u: -1 }[dir] || 0);
      if (g[ny][nx] === '#') continue;
      g[y][x] = '.'; src.push({ x, y, dir, col }); break;
    }
  }
  if (src.length < cols.length) continue;
  const S = { w: W, h: H, cells: g.flat(), src, gems: [] };
  // for each source alone, find the end of its beam and put a gem there
  const gems = []; let bad = false; const used = new Set();
  for (const s of src) {
    const T = { ...S, src: [s], gems: [] };
    const { segs } = trace(T);
    // the visited cells along segments, in order; take the last segment's end
    const last = segs[segs.length - 1];
    if (!last) { bad = true; break; }
    let ex = Math.round(last[2]), ey = Math.round(last[3]);
    // step back to the last empty cell inside the room
    const dx = Math.sign(last[2] - last[0]), dy = Math.sign(last[3] - last[1]);
    if (!Number.isInteger(last[2]) || !Number.isInteger(last[3]) || S.cells[ey * W + ex] === '#') { ex = Math.round(last[2] - dx * 0.5); ey = Math.round(last[3] - dy * 0.5); }
    const i = ey * W + ex;
    if (ex <= 0 || ey <= 0 || ex >= W - 1 || ey >= H - 1 || S.cells[i] !== '.' || used.has(i)) { bad = true; break; }
    used.add(i); gems.push({ x: ex, y: ey, col: s.col });
    // how many rotatable mirrors this beam used
  }
  if (bad) continue;
  S.gems = gems;
  if (!beam.won(S)) continue;
  // mirrors on any beam path count; enumerate winning configs
  const mir = []; S.cells.forEach((m, i) => { if (m === '/' || m === '\\') mir.push(i); });
  if (mir.length > 13) continue;
  let wins = 0; const T = { ...S, cells: S.cells.slice() };
  for (let mask = 0; mask < 1 << mir.length; mask++) { mir.forEach((i, k) => { T.cells[i] = (mask >> k) & 1 ? '\\' : '/'; }); if (beam.won(T)) wins++; }
  const usedM = new Set(); for (const sg of trace(S).segs) { const i = sg[2] + sg[3] * W; if (mir.includes(i)) usedM.add(i); }
  if (usedM.size < 2) continue;
  // scramble: flip each used mirror; plus random others
  const start = S.cells.slice(); for (const i of mir) if (usedM.has(i) || rng() < 0.5) start[i] = start[i] === '/' ? '\\' : '/';
  const P = { ...S, cells: start };
  if (beam.won(P)) continue;
  const sol = beam.solve(P); if (!sol || sol.length < minF) continue;
  const score = usedM.size * 10 - wins * 3 + sol.length;
  if (!best || score > best.score) {
    const rows = []; for (let y = 0; y < H; y++) rows.push(start.slice(y * W, y * W + W).join(''));
    best = { score, used: usedM.size, wins, flips: sol.length, rows, src, gems };
  }
}
console.log(JSON.stringify(best));
