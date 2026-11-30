// Two bots for dev/simtest.mjs and dev/calibrate.mjs.
//   casual: any legal swap that does something (a player who is not planning)
//   smart:  prefers big matches, specials, and whatever hits the level's goals (ice under the match, crates beside it, target colours)
import { findHint, findMatches, swapValue, allSwaps, canSwap, makeRng, useShuffle, useWish, resolveMove, POWER_MAX, RAINBOW } from '../js/sim.js';

function swapCells(st, a, b) { const t = st.grid[a.y][a.x]; st.grid[a.y][a.x] = st.grid[b.y][b.x]; st.grid[b.y][b.x] = t; }

function smartValue(st, a, b) {
  const base = swapValue(st, a, b);
  if (base <= 0) return 0;
  swapCells(st, a, b);
  const groups = findMatches(st, [a, b]);
  swapCells(st, a, b);
  let bonus = 0;
  const wantColors = new Set(st.goals.filter((g) => g.kind === 'color' && g.have < g.need).map((g) => g.t));
  const wantIce = st.goals.some((g) => g.kind === 'ice' && g.have < g.need);
  const wantRock = st.goals.some((g) => g.kind === 'rock' && g.have < g.need);
  for (const g of groups) {
    for (const c of g.cells) {
      if (wantIce && st.ice[c.y][c.x] > 0) bonus += 3 * st.ice[c.y][c.x];
      if (wantColors.has(g.t)) bonus += 2;
      if (wantRock) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c.x + dx, y = c.y + dy; if (st.rock[y]?.[x] > 0) bonus += 4; }
    }
  }
  // specials: aim them at obstacles
  const ga = st.grid[a.y][a.x], gb = st.grid[b.y][b.x];
  if ((ga.s || gb.s) && (wantIce || wantRock)) bonus += 6;
  return base + bonus;
}

export function pick(st, rng, mode) {
  const swaps = allSwaps(st);
  if (mode === 'casual') {
    const ok = swaps.filter(([a, b]) => swapValue(st, a, b) > 0);
    return ok.length ? (([a, b]) => ({ a, b }))(ok[rng.int(ok.length)]) : null;
  }
  let best = null, bv = 0;
  for (const [a, b] of swaps) {
    const v = smartValue(st, a, b) + rng() * 0.5;
    if (v > bv) { bv = v; best = { a, b }; }
  }
  return best;
}

export function play(st, seed, mode) {
  const rng = makeRng(seed ^ 0x9e37);
  let guard = 0;
  while (st.status === 'play' && guard++ < 200) {
    if (st.power >= POWER_MAX) useWish(st);
    const h = pick(st, rng, mode);
    if (!h) { useShuffle(st); continue; }
    resolveMove(st, h.a, h.b);
  }
  return st;
}
