import { BOARD_SIZE } from '../config.js';
import { GEM_TYPES } from '../data.js';

export function randomGem(rng) {
  return GEM_TYPES[Math.floor(rng() * GEM_TYPES.length)];
}

export function createPlayableBoard(rng) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const board = Array.from({ length: BOARD_SIZE }, () => []);
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const horizontal = c >= 2 && board[r][c - 1] === board[r][c - 2] ? board[r][c - 1] : null;
        const vertical = r >= 2 && board[r - 1][c] === board[r - 2][c] ? board[r - 1][c] : null;
        const choices = GEM_TYPES.filter(type => type !== horizontal && type !== vertical);
        board[r].push(choices[Math.floor(rng() * choices.length)]);
      }
    }
    if (findValidMove(board)) return board;
  }
  throw new Error('Could not generate a playable rune board.');
}

export function swap(board, r1, c1, r2, c2) {
  [board[r1][c1], board[r2][c2]] = [board[r2][c2], board[r1][c1]];
}

export const emptySpecials = () => Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));

/** Drops the survivors of each column to the bottom and fills the gap with new runes. Special runes travel with
 *  their rune when a `specials` grid is given. Returns how many rows each cell's rune fell (new runes count from
 *  just above the board), for the view's fall animation. */
export function collapse(board, matchedSet, rng, specials = null) {
  const drops = emptySpecials().map(row => row.fill(0));
  for (let c = 0; c < BOARD_SIZE; c++) {
    let dest = BOARD_SIZE - 1;
    for (let r = dest; r >= 0; r--) {
      if (matchedSet.has(`${r},${c}`)) continue;
      board[dest][c] = board[r][c];
      if (specials) specials[dest][c] = specials[r][c];
      drops[dest][c] = dest - r;
      dest--;
    }
    const fresh = dest + 1;
    while (dest >= 0) {
      board[dest][c] = randomGem(rng);
      if (specials) specials[dest][c] = null;
      drops[dest][c] = fresh;
      dest--;
    }
  }
  return drops;
}

/** The special runes this step's matches make. Five or more in a line, or a line of three crossing another of the
 *  same rune (an L or T), makes a Nova; four in a line makes a Surge that clears the same line it was matched in.
 *  A special appears on the rune the player moved when it is part of the match, else at the crossing or the
 *  middle of the line, avoiding cells that already hold a special (those are about to go off). */
export function planSpecials(groups, specials, moved = []) {
  const out = [];
  const taken = new Set();
  const used = new Set();
  const key = ([r, c]) => `${r},${c}`;
  const pick = (cells, prefer) => {
    const free = cells.filter(cell => !taken.has(key(cell)) && !specials?.[cell[0]][cell[1]]);
    const pool = free.length ? free : cells.filter(cell => !taken.has(key(cell)));
    return pool.find(cell => moved.some(m => key(m) === key(cell)))
      ?? pool.find(cell => prefer && key(cell) === key(prefer))
      ?? pool[Math.floor(pool.length / 2)];
  };
  // Crossings first: a row and a column of the same rune that share a cell.
  groups.forEach((a, i) => groups.forEach((b, j) => {
    if (j <= i || used.has(i) || used.has(j) || a.type !== b.type || a.dir === b.dir) return;
    const cross = a.cells.find(cell => b.cells.some(o => key(o) === key(cell)));
    if (!cross) return;
    used.add(i); used.add(j);
    const at = pick([...a.cells, ...b.cells], cross);
    if (at) { taken.add(key(at)); out.push({ r: at[0], c: at[1], kind: 'nova', type: a.type }); }
  }));
  groups.forEach((g, i) => {
    if (used.has(i) || g.cells.length < 4) return;
    const at = pick(g.cells);
    if (!at) return;
    taken.add(key(at));
    out.push({ r: at[0], c: at[1], kind: g.cells.length >= 5 ? 'nova' : g.dir, type: g.type });
  });
  return out;
}

/** Every cell a step clears: the matched runes, plus whatever their specials blast, plus whatever specials caught
 *  in a blast blast in turn. Cells in `keep` (new specials being made this step) survive. Returns the cleared set
 *  and each blast in the order it went off, with its depth in the chain. */
export function expandBlasts(matchedSet, specials, keep = new Set()) {
  const cleared = new Set(matchedSet);
  const blasts = [];
  const queue = [...matchedSet].filter(k => !keep.has(k)).map(k => [...k.split(',').map(Number), 0]);
  const fired = new Set();
  while (queue.length) {
    const [r, c, depth] = queue.shift();
    const kind = specials?.[r][c];
    if (!kind || fired.has(`${r},${c}`)) continue;
    fired.add(`${r},${c}`);
    const hit = [];
    if (kind === 'row') for (let k = 0; k < BOARD_SIZE; k++) hit.push([r, k]);
    else if (kind === 'col') for (let k = 0; k < BOARD_SIZE; k++) hit.push([k, c]);
    else for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nc >= 0 && nr < BOARD_SIZE && nc < BOARD_SIZE) hit.push([nr, nc]);
    }
    blasts.push({ r, c, kind, depth, cells: hit });
    for (const [hr, hc] of hit) {
      const k = `${hr},${hc}`;
      if (keep.has(k)) continue;
      if (!cleared.has(k)) cleared.add(k);
      if (specials[hr][hc] && !fired.has(k)) queue.push([hr, hc, depth + 1]);
    }
  }
  for (const k of keep) cleared.delete(k);
  return { cleared, blasts };
}

export function findMatches(board) {
  const matchedSet = new Set();
  const groups = [];
  // Horizontal
  for (let r = 0; r < BOARD_SIZE; r++) {
    let len = 1;
    for (let c = 1; c <= BOARD_SIZE; c++) {
      if (c < BOARD_SIZE && board[r][c] === board[r][c - 1]) len++;
      else {
        if (len >= 3) {
          const cells = [];
          for (let k = c - len; k < c; k++) { cells.push([r, k]); matchedSet.add(`${r},${k}`); }
          groups.push({ type: board[r][c - 1], cells, dir: 'row' });
        }
        len = 1;
      }
    }
  }
  // Vertical
  for (let c = 0; c < BOARD_SIZE; c++) {
    let len = 1;
    for (let r = 1; r <= BOARD_SIZE; r++) {
      if (r < BOARD_SIZE && board[r][c] === board[r - 1][c]) len++;
      else {
        if (len >= 3) {
          const cells = [];
          for (let k = r - len; k < r; k++) { cells.push([k, c]); matchedSet.add(`${k},${c}`); }
          groups.push({ type: board[r - 1][c], cells, dir: 'col' });
        }
        len = 1;
      }
    }
  }
  return { matchedSet, groups };
}

export function findValidMove(board) {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const dirs = [[0, 1], [1, 0]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= BOARD_SIZE || nc >= BOARD_SIZE) continue;
        if (board[r][c] === board[nr][nc]) continue;
        swap(board, r, c, nr, nc);
        const ok = findMatches(board).groups.length > 0;
        swap(board, r, c, nr, nc);
        if (ok) return { r1: r, c1: c, r2: nr, c2: nc };
      }
    }
  }
  return null;
}
