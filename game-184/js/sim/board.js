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

export function collapse(board, matchedSet, rng) {
  for (let c = 0; c < BOARD_SIZE; c++) {
    let dest = BOARD_SIZE - 1;
    for (let r = dest; r >= 0; r--) {
      if (!matchedSet.has(`${r},${c}`)) board[dest--][c] = board[r][c];
    }
    while (dest >= 0) board[dest--][c] = randomGem(rng);
  }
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
          groups.push({ type: board[r][c - 1], cells });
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
          groups.push({ type: board[r - 1][c], cells });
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
