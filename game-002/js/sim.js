// sim.js — the rules of Gemcore, with no DOM, no timers and no Math.random.
//
// A board is a seeded state object. A move (a swap, a booster, Jewel's wish) mutates the state straight
// to its final resting position and returns a list of STEPS describing what happened, in order. The
// view (board.js) only has to animate those steps; it never decides anything. That keeps every rule
// testable in Node (dev/simtest.mjs) and keeps a replay of a move identical on every device.
//
// Gems carry a stable `id`, so the view can follow each one through swaps, falls and transformations.

export const W = 8;
export const H = 8;
export const NONE = 0, LINE_H = 1, LINE_V = 2, BOMB = 3, RAINBOW = 4;
export const RAINBOW_T = 6;               // a rainbow gem has no colour of its own
export const POWER_MAX = 60;              // gems to clear to charge Jewel's wish

export function makeRng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.state = () => a;
  return f;
}

/** A small string hash, for seeding from a date ("2026-11-29") or a level id. */
export function hashSeed(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const inb = (st, x, y) => x >= 0 && y >= 0 && x < st.w && y < st.h;
const isRock = (st, x, y) => st.rock[y][x] > 0;
const solid = (st, x, y) => st.hole[y][x] || st.rock[y][x] > 0;   // no gem can sit here or pass through

function newGem(st, t, s = NONE) { return { id: st.nextId++, t, s }; }
function randomColor(st) { return st.colors[st.rng.int(st.colors.length)]; }

/** Build a fresh board for a level. `seed` makes it repeatable. */
export function createState(level, seed = 1) {
  const w = W, h = H;
  const st = {
    w, h, level, seed, rng: makeRng(seed), nextId: 1,
    colors: level.colors.slice(),
    hole: [], ice: [], rock: [], grid: [],
    moves: level.moves, movesStart: level.moves, score: 0, power: 0, status: 'play', lucky: level.lucky ?? 0.3,
    stats: { moves: 0, cleared: [0, 0, 0, 0, 0, 0], created: { h: 0, v: 0, bomb: 0, rainbow: 0 }, triggered: 0, maxCascade: 0, combos: 0, iceBroken: 0, rocksBroken: 0, shuffles: 0, boosters: 0 },
  };
  for (let y = 0; y < h; y++) {
    st.hole[y] = []; st.ice[y] = []; st.rock[y] = []; st.grid[y] = [];
    const row = level.map?.[y] || '........';
    for (let x = 0; x < w; x++) {
      const ch = row[x] || '.';
      st.hole[y][x] = ch === '#';
      st.ice[y][x] = ch === 'i' ? 1 : ch === 'I' ? 2 : 0;
      st.rock[y][x] = ch === 'r' ? 1 : ch === 'R' ? 2 : 0;
      st.grid[y][x] = null;
    }
  }
  st.iceTotal = st.ice.flat().filter((v) => v > 0).length;
  st.rockTotal = st.rock.flat().filter((v) => v > 0).length;
  st.goals = level.goals.map((g) => ({
    kind: g.kind, t: g.t, need: g.kind === 'ice' ? st.iceTotal : g.kind === 'rock' ? st.rockTotal : g.n, have: 0,
  }));
  fillBoard(st);
  for (const sp of level.start || []) {
    const g = st.grid[sp.y]?.[sp.x];
    if (g) { g.s = sp.s; if (sp.s === RAINBOW) g.t = RAINBOW_T; }
  }
  return st;
}

function fillBoard(st) {
  const { w, h, grid } = st;
  for (let attempt = 0; attempt < 80; attempt++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (solid(st, x, y)) { grid[y][x] = null; continue; }
        const c = (xx, yy) => (inb(st, xx, yy) ? grid[yy][xx]?.t : undefined);
        const opts = st.colors.filter((t) => !(c(x - 1, y) === t && c(x - 2, y) === t) && !(c(x, y - 1) === t && c(x, y - 2) === t));
        grid[y][x] = newGem(st, opts[st.rng.int(opts.length)]);
      }
    }
    if (!findMatches(st).length && hasMove(st)) return;
  }
}

// ---------------------------------------------------------------- matching

function colorAt(st, x, y) {
  const g = st.grid[y][x];
  return g && g.s !== RAINBOW ? g.t : -1;
}

/** Every match on the board, grouped (an L, T or + is one group), with the special gem it earns. */
export function findMatches(st, prefer = []) {
  const { w, h } = st;
  const hr = [], vr = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const c = colorAt(st, x, y);
      if (c < 0) { x++; continue; }
      let e = x + 1;
      while (e < w && colorAt(st, e, y) === c) e++;
      if (e - x >= 3) hr.push({ t: c, y, a: x, b: e - 1 });
      x = e;
    }
  }
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      const c = colorAt(st, x, y);
      if (c < 0) { y++; continue; }
      let e = y + 1;
      while (e < h && colorAt(st, x, e) === c) e++;
      if (e - y >= 3) vr.push({ t: c, x, a: y, b: e - 1 });
      y = e;
    }
  }
  const runs = [...hr.map((r) => ({ ...r, dir: 'h', cells: range(r.a, r.b).map((x) => [x, r.y]) })), ...vr.map((r) => ({ ...r, dir: 'v', cells: range(r.a, r.b).map((y) => [r.x, y]) }))];
  if (!runs.length) return [];
  // union runs that share a cell
  const parent = runs.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map();
  runs.forEach((r, i) => r.cells.forEach(([x, y]) => {
    const k = y * w + x;
    if (owner.has(k)) parent[find(i)] = find(owner.get(k)); else owner.set(k, i);
  }));
  const buckets = new Map();
  runs.forEach((r, i) => { const k = find(i); (buckets.get(k) || buckets.set(k, []).get(k)).push(r); });
  const groups = [];
  const pref = (x, y) => prefer.some((p) => p.x === x && p.y === y);
  for (const rs of buckets.values()) {
    const seen = new Map();
    rs.forEach((r) => r.cells.forEach(([x, y]) => seen.set(y * w + x, [x, y])));
    const cells = [...seen.values()];
    const longest = rs.reduce((m, r) => (r.cells.length > m.cells.length ? r : m), rs[0]);
    const plain = (c) => st.grid[c[1]][c[0]].s === NONE;
    let spawn = null;
    const choose = (cs) => {
      const ok = cs.filter(plain);
      if (!ok.length) return null;
      return ok.find((c) => pref(c[0], c[1])) || ok[Math.floor((ok.length - 1) / 2)];
    };
    if (longest.cells.length >= 5) {
      const c = choose(longest.cells);
      if (c) spawn = { x: c[0], y: c[1], s: RAINBOW };
    } else if (rs.some((r) => r.dir === 'h') && rs.some((r) => r.dir === 'v')) {
      const shared = [];
      const hk = new Set(rs.filter((r) => r.dir === 'h').flatMap((r) => r.cells.map(([x, y]) => y * w + x)));
      rs.filter((r) => r.dir === 'v').forEach((r) => r.cells.forEach(([x, y]) => { if (hk.has(y * w + x)) shared.push([x, y]); }));
      const c = choose(shared);
      if (c) spawn = { x: c[0], y: c[1], s: BOMB };
    } else if (longest.cells.length === 4) {
      const c = choose(longest.cells);
      if (c) spawn = { x: c[0], y: c[1], s: longest.dir === 'h' ? LINE_H : LINE_V };
    }
    groups.push({ t: rs[0].t, cells: cells.map(([x, y]) => ({ x, y })), spawn });
  }
  return groups;
}

function range(a, b) { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; }

// ---------------------------------------------------------------- moves available

export function canSwap(st, a, b) {
  if (!inb(st, a.x, a.y) || !inb(st, b.x, b.y)) return false;
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return false;
  return !!st.grid[a.y][a.x] && !!st.grid[b.y][b.x];
}

function swapCells(st, a, b) {
  const t = st.grid[a.y][a.x];
  st.grid[a.y][a.x] = st.grid[b.y][b.x];
  st.grid[b.y][b.x] = t;
}

/** How good a swap is (0 = does nothing). Used by hints and by the test bot. */
export function swapValue(st, a, b) {
  if (!canSwap(st, a, b)) return 0;
  const ga = st.grid[a.y][a.x], gb = st.grid[b.y][b.x];
  if (ga.s || gb.s) {
    if (ga.s === RAINBOW || gb.s === RAINBOW) return 40;
    return ga.s && gb.s ? 30 : 12;
  }
  swapCells(st, a, b);
  const groups = findMatches(st, [a, b]);
  swapCells(st, a, b);
  let v = 0;
  for (const g of groups) v += g.cells.length + (g.spawn ? { 1: 6, 2: 6, 3: 9, 4: 14 }[g.spawn.s] : 0);
  return v;
}

export function allSwaps(st) {
  const out = [];
  for (let y = 0; y < st.h; y++) {
    for (let x = 0; x < st.w; x++) {
      if (x + 1 < st.w) out.push([{ x, y }, { x: x + 1, y }]);
      if (y + 1 < st.h) out.push([{ x, y }, { x, y: y + 1 }]);
    }
  }
  return out;
}

export function hasMove(st) {
  for (const [a, b] of allSwaps(st)) if (swapValue(st, a, b) > 0) return true;
  return false;
}

/** The best swap on the board, or null. `rng` (optional) breaks ties so hints are not always top-left. */
export function findHint(st, rng) {
  let best = null, bv = 0;
  for (const [a, b] of allSwaps(st)) {
    const v = swapValue(st, a, b) + (rng ? rng() * 0.5 : 0);
    if (v > bv) { bv = v; best = { a, b, value: v }; }
  }
  return best;
}

// ---------------------------------------------------------------- clearing

export function goalsSnapshot(st) {
  return st.goals.map((g) => ({
    kind: g.kind, t: g.t, need: g.need,
    have: g.kind === 'score' ? Math.min(st.score, g.need) : Math.min(g.have, g.need),
  }));
}

export function goalsDone(st) {
  return st.goals.every((g) => (g.kind === 'score' ? st.score >= g.need : g.have >= g.need));
}

/**
 * Clear a set of cells and everything their special gems drag along.
 *  groups  — matches (their special gem survives instead of clearing)
 *  forced  — cells cleared outright (a swapped special, a hammer, a rainbow's colour)
 *  acts    — specials that fire from a spot with no gem (the crosses made by two specials)
 */
function clearStep(st, groups, forced, acts, casc, opt = {}) {
  const { w, h, grid } = st;
  const cleared = new Map();
  const surv = new Map();
  const fx = [];
  const queue = [];
  const activated = new Set();
  const rockHit = new Set();
  const rockOut = [];
  const iceOut = [];
  const dmg = opt.rockDamage || 1;

  const hit = (x, y, amount = 1) => {
    const k = y * w + x;
    if (rockHit.has(k)) return;
    rockHit.add(k);
    st.rock[y][x] = Math.max(0, st.rock[y][x] - amount);
    const gone = st.rock[y][x] === 0;
    if (gone) { st.stats.rocksBroken++; for (const g of st.goals) if (g.kind === 'rock') g.have++; }
    rockOut.push({ x, y, hp: st.rock[y][x], gone });
  };
  const add = (x, y, delay, depth, amount = 1) => {
    if (!inb(st, x, y) || st.hole[y][x]) return;
    if (st.rock[y][x] > 0) { hit(x, y, amount > 1 ? amount : 1); return; }
    const g = grid[y][x];
    if (!g) return;
    const k = y * w + x;
    if (cleared.has(k)) return;
    surv.delete(k);
    cleared.set(k, { x, y, delay });
    if (g.s !== NONE && !activated.has(g.id)) { activated.add(g.id); queue.push({ x, y, s: g.s, depth, r: 1 }); }
  };

  let bonus = 0;
  for (const g of groups) {
    if (g.spawn) surv.set(g.spawn.y * w + g.spawn.x, g.spawn);
    bonus += Math.max(0, g.cells.length - 3) * 40;
  }
  for (const g of groups) for (const c of g.cells) if (!surv.has(c.y * w + c.x)) add(c.x, c.y, 0, 0);
  for (const f of forced || []) add(f.x, f.y, f.delay || 0, 0, f.amount || 1);
  for (const a of acts || []) queue.push({ x: a.x, y: a.y, s: a.s, depth: 0, r: a.r || 1, virtual: true });
  if (opt.rainbow) fx.push({ type: 'rainbow', x: opt.rainbow.x, y: opt.rainbow.y, targets: (forced || []).map((f) => ({ x: f.x, y: f.y })), delay: 0 });

  let triggered = 0;
  while (queue.length) {
    const q = queue.shift();
    triggered++;
    const base = q.depth * 150;
    if (q.s === LINE_H) {
      fx.push({ type: 'row', x: q.x, y: q.y, delay: base });
      for (let x = 0; x < w; x++) add(x, q.y, base + Math.abs(x - q.x) * 24, q.depth + 1);
    } else if (q.s === LINE_V) {
      fx.push({ type: 'col', x: q.x, y: q.y, delay: base });
      for (let y = 0; y < h; y++) add(q.x, y, base + Math.abs(y - q.y) * 24, q.depth + 1);
    } else if (q.s === BOMB) {
      fx.push({ type: 'blast', x: q.x, y: q.y, r: q.r, delay: base });
      for (let yy = q.y - q.r; yy <= q.y + q.r; yy++) for (let xx = q.x - q.r; xx <= q.x + q.r; xx++) {
        add(xx, yy, base + (Math.abs(xx - q.x) + Math.abs(yy - q.y)) * 30, q.depth + 1);
      }
    } else if (q.s === RAINBOW) {
      const counts = new Array(6).fill(0);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const g = grid[y][x];
        if (g && g.s !== RAINBOW && !cleared.has(y * w + x)) counts[g.t]++;
      }
      const top = Math.max(...counts);
      if (top > 0) {
        const pick = st.rng.pick(counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0));
        const targets = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const g = grid[y][x];
          if (g && g.s !== RAINBOW && g.t === pick && !cleared.has(y * w + x)) { targets.push({ x, y }); add(x, y, base + 120 + targets.length * 30, q.depth + 1); }
        }
        fx.push({ type: 'rainbow', x: q.x, y: q.y, targets, delay: base });
      }
    }
  }
  // blocks next to anything that cleared take a knock
  for (const c of [...cleared.values()]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c.x + dx, y = c.y + dy;
      if (inb(st, x, y) && st.rock[y][x] > 0) hit(x, y, 1);
    }
  }
  if (opt.rockHits) for (const r of opt.rockHits) if (st.rock[r.y][r.x] > 0) hit(r.x, r.y, dmg);

  // special gems earned by the matches
  const created = [];
  for (const [k, sp] of surv) {
    const x = k % w, y = (k / w) | 0;
    const g = grid[y][x];
    if (!g) continue;
    g.s = sp.s;
    if (sp.s === RAINBOW) g.t = RAINBOW_T;
    created.push({ id: g.id, x, y, s: sp.s, t: g.t });
    st.stats.created[{ 1: 'h', 2: 'v', 3: 'bomb', 4: 'rainbow' }[sp.s]]++;
  }

  const list = [];
  const iceGoal = st.goals.find((g) => g.kind === 'ice');
  for (const c of cleared.values()) {
    const g = grid[c.y][c.x];
    if (!g) continue;
    list.push({ id: g.id, x: c.x, y: c.y, t: g.t, s: g.s, delay: c.delay });
    grid[c.y][c.x] = null;
    if (g.t < 6) st.stats.cleared[g.t]++;
    for (const goal of st.goals) if (goal.kind === 'color' && goal.t === g.t && g.s !== RAINBOW) goal.have++;
    if (st.ice[c.y][c.x] > 0) {
      st.ice[c.y][c.x]--;
      iceOut.push({ x: c.x, y: c.y, left: st.ice[c.y][c.x] });
      if (st.ice[c.y][c.x] === 0) { st.stats.iceBroken++; if (iceGoal) iceGoal.have++; }
    }
  }
  st.stats.triggered += triggered;
  st.power = Math.min(POWER_MAX, st.power + list.length);

  const mult = 1 + 0.5 * Math.min(casc - 1, 6);
  const gained = Math.round((list.length * 50 + triggered * 100 + bonus + iceOut.length * 20) * mult * (opt.scoreMult || 1));
  st.score += gained;
  const anchor = groups[0]?.cells[Math.floor(groups[0].cells.length / 2)] || list[0] || { x: 0, y: 0 };
  return {
    k: 'clear', casc, cells: list, created, fx, ice: iceOut, rocks: rockOut,
    score: gained, total: st.score, at: { x: anchor.x, y: anchor.y },
    power: st.power, goals: goalsSnapshot(st), triggered, starsNow: st.level.stars.filter((v) => st.score >= v).length,
    big: list.length >= 8 || triggered > 0,
  };
}

/**
 * A colour for a gem dropping into (x, y). Most of the time it avoids completing a match on arrival, so a
 * board does not cascade itself for free; `st.lucky` is the chance it does not bother (and cascades happen).
 */
function refillColor(st, x, y) {
  if (st.rng() < st.lucky) return randomColor(st);
  const c = (xx, yy) => (inb(st, xx, yy) ? st.grid[yy][xx]?.t : undefined);
  const bad = new Set();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = c(x + dx, y + dy), b = c(x + dx * 2, y + dy * 2);
    if (a !== undefined && a === b) bad.add(a);
  }
  const l = c(x - 1, y), r = c(x + 1, y), u = c(x, y - 1), d = c(x, y + 1);
  if (l !== undefined && l === r) bad.add(l);
  if (u !== undefined && u === d) bad.add(u);
  const opts = st.colors.filter((t) => !bad.has(t));
  return opts.length ? opts[st.rng.int(opts.length)] : randomColor(st);
}

/** Let everything fall and refill. Returns the step for the view. */
function settle(st) {
  const { w, h, grid } = st;
  const moves = [], spawns = [];
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y >= 0) {
      if (solid(st, x, y)) { y--; continue; }
      let top = y;
      while (top - 1 >= 0 && !solid(st, x, top - 1)) top--;
      let wr = y;
      for (let r = y; r >= top; r--) {
        const g = grid[r][x];
        if (g) {
          if (wr !== r) { grid[wr][x] = g; grid[r][x] = null; moves.push({ id: g.id, x, y0: r, y1: wr }); }
          wr--;
        }
      }
      for (let r = wr, i = 0; r >= top; r--, i++) {
        const g = newGem(st, refillColor(st, x, r));
        grid[r][x] = g;
        spawns.push({ id: g.id, x, t: g.t, s: NONE, y1: r, y0: top - 1 - i, fade: top > 0 });
      }
      y = top - 1;
    }
  }
  return { k: 'fall', moves, spawns };
}

function runLoop(st, steps, init) {
  let casc = 0;
  let first = true;
  let pref = init.pref || [];
  for (;;) {
    const groups = first && init.groups ? init.groups : findMatches(st, pref);
    const forced = first ? init.forced : null;
    const acts = first ? init.acts : null;
    if (!groups.length && !(forced && forced.length) && !(acts && acts.length)) break;
    casc++;
    steps.push(clearStep(st, groups, forced, acts, casc, first ? init.opt || {} : {}));
    steps.push(settle(st));
    first = false;
    pref = [];
    if (casc > 40) break;
  }
  st.stats.maxCascade = Math.max(st.stats.maxCascade, casc);
  return casc;
}

// ---------------------------------------------------------------- the player's swap

function comboPlan(st, a, b, ga, gb) {
  // ga now sits at b, gb at a (the swap has been made on the grid)
  const forced = [], acts = [];
  let rainbow = null;
  const allOf = (t, mark) => {
    const out = [];
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const g = st.grid[y][x];
      if (g && g.s !== RAINBOW && g.t === t) { if (mark) g.s = mark; out.push({ x, y }); }
    }
    return out;
  };
  const posOf = (g) => (g === ga ? b : a);
  if (ga.s === RAINBOW && gb.s === RAINBOW) {
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (st.grid[y][x]) { st.grid[y][x].s = NONE; forced.push({ x, y, delay: (x + y) * 28 }); }
    rainbow = { x: b.x, y: b.y };
    st.stats.combos++;
    return { forced, acts, opt: { rainbow, scoreMult: 1.5 } };
  }
  if (ga.s === RAINBOW || gb.s === RAINBOW) {
    const r = ga.s === RAINBOW ? ga : gb;
    const o = r === ga ? gb : ga;
    const rp = posOf(r), op = posOf(o);
    r.s = NONE;
    const tc = o.t;
    const mark = o.s !== NONE ? o.s : 0;
    if (mark) st.stats.combos++;
    const cells = allOf(tc, mark);
    forced.push({ x: rp.x, y: rp.y }, ...cells.map((c, i) => ({ ...c, delay: 60 + i * 30 })));
    if (!cells.some((c) => c.x === op.x && c.y === op.y)) forced.push({ x: op.x, y: op.y });
    return { forced, acts, opt: { rainbow: { x: rp.x, y: rp.y } } };
  }
  if (ga.s && gb.s) {
    st.stats.combos++;
    const sa = ga.s, sb = gb.s;
    ga.s = NONE; gb.s = NONE;
    forced.push({ x: a.x, y: a.y }, { x: b.x, y: b.y });
    const isLine = (s) => s === LINE_H || s === LINE_V;
    if (isLine(sa) && isLine(sb)) {
      acts.push({ s: LINE_H, x: b.x, y: b.y }, { s: LINE_V, x: b.x, y: b.y });
    } else if (sa === BOMB && sb === BOMB) {
      acts.push({ s: BOMB, x: b.x, y: b.y, r: 3 });
    } else { // a bomb and a line: a fat cross, three lines wide
      for (let d = -1; d <= 1; d++) {
        if (inb(st, b.x, b.y + d)) acts.push({ s: LINE_H, x: b.x, y: b.y + d });
        if (inb(st, b.x + d, b.y)) acts.push({ s: LINE_V, x: b.x + d, y: b.y });
      }
    }
    return { forced, acts, opt: { scoreMult: 1.25 } };
  }
  // one special and one plain gem: the special simply goes off where it landed
  const sp = ga.s ? ga : gb;
  const p = posOf(sp);
  forced.push({ x: p.x, y: p.y });
  return { forced, acts, opt: {} };
}

/** Try a swap. valid:false means nothing changed (the view bounces the gems back). */
export function resolveMove(st, a, b) {
  if (st.status !== 'play') return { valid: false, steps: [], reason: 'over' };
  if (!canSwap(st, a, b)) return { valid: false, steps: [], reason: 'illegal' };
  const steps = [];
  const ga = st.grid[a.y][a.x], gb = st.grid[b.y][b.x];
  swapCells(st, a, b);
  let plan = null;
  if (ga.s || gb.s) plan = comboPlan(st, a, b, ga, gb);
  const groups = findMatches(st, [a, b]);
  if (!plan && !groups.length) {
    swapCells(st, a, b);
    return { valid: false, steps: [{ k: 'swap', a, b, ok: false }], reason: 'nomatch' };
  }
  st.moves--;
  st.stats.moves++;
  steps.push({ k: 'swap', a, b, ok: true, moves: st.moves });
  runLoop(st, steps, { groups, forced: plan?.forced, acts: plan?.acts, opt: plan?.opt, pref: [a, b] });
  finalize(st, steps);
  return { valid: true, steps, status: st.status };
}

// ---------------------------------------------------------------- after a move

function shuffleStep(st, reason) {
  const cells = [];
  const gems = [];
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (st.grid[y][x]) { cells.push({ x, y }); gems.push(st.grid[y][x]); }
  const from = new Map(gems.map((g) => [g.id, cells[gems.indexOf(g)]]));
  const recolor = new Map();
  // Would gem g at (x, y) finish a line of three with the gems already placed to its left or above?
  // (cells are filled in reading order, so those are the only neighbours placed so far)
  const col = (x, y) => { const g = inb(st, x, y) ? st.grid[y][x] : null; return g && g.s !== RAINBOW ? g.t : -1; };
  const makesLine = (g, x, y) => g.s !== RAINBOW && ((col(x - 1, y) === g.t && col(x - 2, y) === g.t) || (col(x, y - 1) === g.t && col(x, y - 2) === g.t));
  for (let attempt = 0; attempt < 120; attempt++) {
    const pool = gems.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = st.rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    for (const c of cells) st.grid[c.y][c.x] = null;
    // place gems one cell at a time, picking from the shuffled pool one that makes no line
    for (const c of cells) {
      let i = pool.findIndex((g) => !makesLine(g, c.x, c.y));
      if (i < 0) {
        i = 0;
        // no gem fits here: after a few tries, give a plain one a colour that does (fillBoard does the same)
        const p = pool.findIndex((g) => g.s === NONE);
        if (attempt >= 20 && p >= 0) {
          i = p;
          const g = pool[p];
          const opts = st.colors.filter((t) => !makesLine({ t, s: NONE }, c.x, c.y));
          if (opts.length) { g.t = opts[st.rng.int(opts.length)]; recolor.set(g.id, g.t); }
        }
      }
      st.grid[c.y][c.x] = pool.splice(i, 1)[0];
    }
    if (!findMatches(st).length && hasMove(st)) break;
  }
  const moves = [];
  for (const c of cells) {
    const g = st.grid[c.y][c.x];
    const f = from.get(g.id);
    moves.push({ id: g.id, x0: f.x, y0: f.y, x1: c.x, y1: c.y });
  }
  st.stats.shuffles++;
  return { k: 'shuffle', moves, recolor: [...recolor].map(([id, t]) => ({ id, t })), reason };
}

/** A level whose only goal is a score plays every move; one with an objective ends the moment it is met. */
export function isScoreOnly(st) { return st.goals.length === 1 && st.goals[0].kind === 'score'; }

function finalize(st, steps) {
  const done = goalsDone(st);
  if (isScoreOnly(st)) {
    if (st.moves <= 0) {
      st.status = done ? 'won' : 'lost';
      steps.push({ k: st.status });
      return;
    }
  } else if (done) {
    st.status = 'won';
    steps.push({ k: 'won' });
    const left = st.moves;
    if (left > 0) {
      const spots = [];
      for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
        const g = st.grid[y][x];
        if (g && g.s === NONE) spots.push({ x, y, g });
      }
      const n = Math.min(left, 10, spots.length);
      const picks = [];
      for (let i = 0; i < n; i++) {
        const j = st.rng.int(spots.length);
        const [p] = spots.splice(j, 1);
        p.g.s = st.rng.pick([LINE_H, LINE_V, BOMB]);
        picks.push({ id: p.g.id, x: p.x, y: p.y, s: p.g.s });
      }
      steps.push({ k: 'bonus', left, list: picks });
      st.moves = 0;
      runLoop(st, steps, { groups: [], forced: picks.map((p, i) => ({ x: p.x, y: p.y, delay: i * 120 })), opt: { scoreMult: 1.5 } });
    }
    return;
  }
  if (st.moves <= 0) { st.status = 'lost'; steps.push({ k: 'lost' }); return; }
  if (!hasMove(st)) steps.push(shuffleStep(st, 'nomoves'));
}

/** 1, 2 or 3 stars for a finished (won) board. */
export function starsFor(st) {
  if (st.status !== 'won') return 0;
  const [, s2, s3] = st.level.stars;
  return 1 + (st.score >= s2 ? 1 : 0) + (st.score >= s3 ? 1 : 0);
}

// ---------------------------------------------------------------- boosters and Jewel's wish

export const BOOSTERS = ['hammer', 'shuffle', 'plus5', 'prism'];

export function useHammer(st, x, y) {
  if (st.status !== 'play' || !inb(st, x, y) || st.hole[y][x]) return { valid: false, steps: [] };
  if (!st.grid[y][x] && st.rock[y][x] === 0) return { valid: false, steps: [] };
  const steps = [{ k: 'hammer', x, y }];
  st.stats.boosters++;
  runLoop(st, steps, { groups: [], forced: [{ x, y, amount: 2 }], opt: { scoreMult: 1 } });
  finalize(st, steps);
  return { valid: true, steps, status: st.status };
}

export function useShuffle(st) {
  if (st.status !== 'play') return { valid: false, steps: [] };
  st.stats.boosters++;
  const steps = [shuffleStep(st, 'booster')];
  return { valid: true, steps, status: st.status };
}

export function usePlus5(st) {
  if (st.status !== 'play') return { valid: false, steps: [] };
  st.moves += 5;
  st.stats.boosters++;
  return { valid: true, steps: [{ k: 'moves', add: 5, total: st.moves }], status: st.status };
}

/**
 * Continue a lost level with `n` more moves. A lost board was never checked for a move (the level ended first),
 * so it gets the same shuffle a stuck board gets during play.
 */
export function continueLevel(st, n = 5) {
  if (st.status !== 'lost') return { valid: false, steps: [] };
  st.status = 'play';
  st.moves += n;
  const steps = [{ k: 'moves', add: n, total: st.moves }];
  if (!hasMove(st)) steps.push(shuffleStep(st, 'nomoves'));
  return { valid: true, steps, status: st.status };
}

function transform(st, picks) {
  return { k: 'transform', list: picks.map((p) => ({ id: p.g.id, x: p.x, y: p.y, s: p.g.s, t: p.g.t })) };
}

function plainSpots(st) {
  const spots = [];
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
    const g = st.grid[y][x];
    if (g && g.s === NONE) spots.push({ x, y, g });
  }
  return spots;
}

export function usePrism(st) {
  if (st.status !== 'play') return { valid: false, steps: [] };
  const spots = plainSpots(st);
  if (!spots.length) return { valid: false, steps: [] };
  const p = spots[st.rng.int(spots.length)];
  p.g.s = RAINBOW; p.g.t = RAINBOW_T;
  st.stats.boosters++;
  return { valid: true, steps: [transform(st, [p])], status: st.status };
}

export function wishReady(st) { return st.power >= POWER_MAX && st.status === 'play'; }

/** Jewel's wish: three plain gems become line blasters or a bomb. */
export function useWish(st) {
  if (!wishReady(st)) return { valid: false, steps: [] };
  const spots = plainSpots(st);
  const picks = [];
  for (let i = 0; i < 3 && spots.length; i++) {
    const [p] = spots.splice(st.rng.int(spots.length), 1);
    p.g.s = i === 2 ? BOMB : st.rng.pick([LINE_H, LINE_V]);
    picks.push(p);
  }
  st.power = 0;
  return { valid: true, steps: [{ ...transform(st, picks), wish: true }], status: st.status };
}

/** Quick snapshot of the board for tests and the debug hook. */
export function describe(st) {
  const L = ['.', 'h', 'v', 'B', 'R'];
  return st.grid.map((row, y) => row.map((g, x) => (g ? `${g.s ? L[g.s] : ''}${g.s === RAINBOW ? '' : g.t}` : st.rock[y][x] ? 'r' : st.hole[y][x] ? '#' : '_').padEnd(2, ' ')).join(' ')).join('\n');
}
