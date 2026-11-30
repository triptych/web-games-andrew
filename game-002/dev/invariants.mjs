// invariants.mjs — checks that hold for every Gemcore board after every move, and a replay of a move's steps
// the way js/board.js plays them. Used by dev/simtest.mjs's fuzz games.
//
// The view never decides anything: it follows each gem by id through the steps the sim returns. If a step
// names a gem in the wrong cell, drops a gem into a cell that is still full, or changes a gem without a step,
// the board shows something the rules don't have (until board.js's reconcile snaps it back). replaySteps()
// catches those by keeping the same id grid board.js keeps and comparing it with the sim at the end.

import { NONE, RAINBOW, RAINBOW_T, POWER_MAX, findMatches, hasMove } from '../js/sim.js';

const solid = (st, x, y) => st.hole[y][x] || st.rock[y][x] > 0;

/** A copy of the board as the view sees it: an id grid plus each gem's colour and special. */
export function viewOf(st) {
  const grid = st.grid.map((r) => r.map((g) => (g ? g.id : null)));
  const gems = new Map();
  for (const row of st.grid) for (const g of row) if (g) gems.set(g.id, { t: g.t, s: g.s });
  return { grid, gems };
}

/**
 * Play `steps` on a view (from viewOf before the move) with board.js's bookkeeping, and return a list of
 * problems (empty when the steps describe the move exactly).
 */
export function replaySteps(view, steps, st) {
  const errs = [];
  const { grid, gems } = view;
  const at = (x, y) => grid[y]?.[x];
  for (const [i, step] of steps.entries()) {
    const where = `step ${i} (${step.k})`;
    switch (step.k) {
      case 'swap': {
        if (at(step.a.x, step.a.y) == null || at(step.b.x, step.b.y) == null) errs.push(`${where}: swap of an empty cell`);
        if (step.ok) { const t = grid[step.a.y][step.a.x]; grid[step.a.y][step.a.x] = grid[step.b.y][step.b.x]; grid[step.b.y][step.b.x] = t; }
        break;
      }
      case 'clear': {
        const seen = new Set();
        for (const c of step.cells) {
          if (seen.has(c.id)) errs.push(`${where}: gem ${c.id} cleared twice`);
          seen.add(c.id);
          if (at(c.x, c.y) !== c.id) errs.push(`${where}: clears gem ${c.id} at ${c.x},${c.y} but the view has ${at(c.x, c.y)} there`);
          grid[c.y][c.x] = null;
          gems.delete(c.id);
        }
        for (const c of step.created) {
          if (at(c.x, c.y) !== c.id) errs.push(`${where}: forges gem ${c.id} at ${c.x},${c.y} but the view has ${at(c.x, c.y)} there`);
          const g = gems.get(c.id);
          if (g) { g.s = c.s; g.t = c.t; } else errs.push(`${where}: forges a gem that is gone (${c.id})`);
        }
        if (typeof step.total !== 'number' || typeof step.score !== 'number' || step.score < 0) errs.push(`${where}: bad score ${step.score}/${step.total}`);
        break;
      }
      case 'fall': {
        for (const m of step.moves) if (at(m.x, m.y0) !== m.id) errs.push(`${where}: moves gem ${m.id} from ${m.x},${m.y0} but the view has ${at(m.x, m.y0)} there`);
        for (const m of step.moves) if (grid[m.y0][m.x] === m.id) grid[m.y0][m.x] = null;
        for (const m of step.moves) {
          if (m.y1 <= m.y0) errs.push(`${where}: gem ${m.id} falls up (${m.y0} -> ${m.y1})`);
          if (grid[m.y1][m.x] != null) errs.push(`${where}: gem ${m.id} lands on ${grid[m.y1][m.x]} at ${m.x},${m.y1}`);
          grid[m.y1][m.x] = m.id;
        }
        for (const sp of step.spawns) {
          if (grid[sp.y1][sp.x] != null) errs.push(`${where}: new gem ${sp.id} lands on ${grid[sp.y1][sp.x]} at ${sp.x},${sp.y1}`);
          if (gems.has(sp.id)) errs.push(`${where}: new gem reuses id ${sp.id}`);
          if (!sp.fade && sp.y0 >= sp.y1) errs.push(`${where}: new gem ${sp.id} starts below where it lands`);
          grid[sp.y1][sp.x] = sp.id;
          gems.set(sp.id, { t: sp.t, s: sp.s });
        }
        break;
      }
      case 'shuffle': {
        for (const r of step.recolor || []) { const g = gems.get(r.id); if (g) g.t = r.t; else errs.push(`${where}: recolours a gem that is gone`); }
        const before = grid.map((r) => r.slice());
        for (const row of grid) row.fill(null);
        const moved = new Set();
        for (const m of step.moves) {
          if (before[m.y0][m.x0] !== m.id) errs.push(`${where}: moves gem ${m.id} from ${m.x0},${m.y0} but the view had ${before[m.y0][m.x0]} there`);
          if (grid[m.y1][m.x1] != null) errs.push(`${where}: two gems shuffled into ${m.x1},${m.y1}`);
          grid[m.y1][m.x1] = m.id;
          moved.add(m.id);
        }
        for (const row of before) for (const id of row) if (id != null && !moved.has(id)) errs.push(`${where}: gem ${id} vanished in the shuffle`);
        break;
      }
      case 'transform':
      case 'bonus': {
        for (const c of step.list) {
          if (at(c.x, c.y) !== c.id) errs.push(`${where}: changes gem ${c.id} at ${c.x},${c.y} but the view has ${at(c.x, c.y)} there`);
          const g = gems.get(c.id);
          if (!g) { errs.push(`${where}: changes a gem that is gone`); continue; }
          g.s = c.s; if (c.t !== undefined) g.t = c.t;
        }
        break;
      }
      case 'hammer': case 'moves': case 'won': case 'lost': break;
      default: errs.push(`${where}: unknown step kind`);
    }
  }
  // the view must now be the sim's board, gem for gem
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
    const g = st.grid[y][x];
    const id = grid[y][x];
    if ((g ? g.id : null) !== id) { errs.push(`end: view has ${id} at ${x},${y}, the sim has ${g ? g.id : null}`); continue; }
    if (!g) continue;
    const v = gems.get(id);
    if (!v) errs.push(`end: gem ${id} at ${x},${y} is unknown to the view`);
    else if (v.t !== g.t || v.s !== g.s) errs.push(`end: gem ${id} at ${x},${y} looks like t${v.t}/s${v.s} but is t${g.t}/s${g.s} (changed without a step)`);
  }
  return errs;
}

/** Rules that hold for any board at rest. Returns a list of problems. */
export function boardProblems(st) {
  const errs = [];
  const ids = new Set();
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
    const g = st.grid[y][x];
    if (solid(st, x, y)) { if (g) errs.push(`gem in a ${st.hole[y][x] ? 'hole' : 'crate'} at ${x},${y}`); continue; }
    if (!g) { errs.push(`empty cell at ${x},${y}`); continue; }
    if (ids.has(g.id)) errs.push(`gem id ${g.id} twice`);
    ids.add(g.id);
    if (g.id >= st.nextId) errs.push(`gem id ${g.id} not below nextId ${st.nextId}`);
    if (![0, 1, 2, 3, 4].includes(g.s)) errs.push(`bad special ${g.s} at ${x},${y}`);
    if (g.s === RAINBOW && g.t !== RAINBOW_T) errs.push(`prism with a colour at ${x},${y}`);
    if (g.s !== RAINBOW && !st.colors.includes(g.t)) errs.push(`gem colour ${g.t} at ${x},${y} is not in the level (${st.colors})`);
  }
  if (st.moves < 0) errs.push(`moves went negative (${st.moves})`);
  if (!(st.power >= 0 && st.power <= POWER_MAX)) errs.push(`power ${st.power}`);
  if (!['play', 'won', 'lost'].includes(st.status)) errs.push(`status ${st.status}`);
  const iceLeft = st.ice.flat().filter((v) => v > 0).length, rocksLeft = st.rock.flat().filter((v) => v > 0).length;
  for (const g of st.goals) {
    if (g.kind === 'ice' && g.have !== st.iceTotal - iceLeft) errs.push(`ice goal says ${g.have}, the board has melted ${st.iceTotal - iceLeft}`);
    if (g.kind === 'rock' && g.have !== st.rockTotal - rocksLeft) errs.push(`crate goal says ${g.have}, the board has broken ${st.rockTotal - rocksLeft}`);
  }
  if (st.stats.iceBroken !== st.iceTotal - iceLeft) errs.push(`stats.iceBroken ${st.stats.iceBroken} vs ${st.iceTotal - iceLeft}`);
  if (st.stats.rocksBroken !== st.rockTotal - rocksLeft) errs.push(`stats.rocksBroken ${st.stats.rocksBroken} vs ${st.rockTotal - rocksLeft}`);
  if (st.status === 'play') {
    if (findMatches(st).length) errs.push('a match is left on a board at rest');
    if (!hasMove(st)) errs.push('a board in play has no move');
  }
  return errs;
}

/** Everything a move may not change when it says it was invalid. */
export function fingerprint(st) {
  return JSON.stringify({
    g: st.grid.map((r) => r.map((g) => (g ? [g.id, g.t, g.s] : 0))), ice: st.ice, rock: st.rock, moves: st.moves, score: st.score,
    power: st.power, status: st.status, rng: st.rng.state(), nextId: st.nextId, goals: st.goals, stats: st.stats,
  });
}

export { NONE };
