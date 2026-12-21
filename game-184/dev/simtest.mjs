import assert from 'node:assert/strict';
import { makeRng } from '../../lib/core/rng.js';
import { collapse, createPlayableBoard, emptySpecials, expandBlasts, findMatches, findValidMove, planSpecials, swap } from '../js/sim/board.js';

for (let seed = 1; seed <= 100; seed++) {
  const rng = makeRng(seed);
  const board = createPlayableBoard(rng);
  assert.deepEqual(board, createPlayableBoard(makeRng(seed)), `seed ${seed}: repeatable`);
  assert.equal(findMatches(board).groups.length, 0, `seed ${seed}: starts without matches`);
  const original = structuredClone(board);
  const move = findValidMove(board);
  assert.ok(move, `seed ${seed}: has a valid swap`);
  assert.deepEqual(board, original, 'looking for a move does not change the board');
  swap(board, move.r1, move.c1, move.r2, move.c2);
  const { matchedSet } = findMatches(board);
  assert.ok(matchedSet.size >= 3, 'the suggested swap creates a match');
  const survivors = board.map((_, c) => board.map(row => row[c]).filter((_, r) => !matchedSet.has(`${r},${c}`)));
  const before = structuredClone(board);
  const drops = collapse(board, matchedSet, rng);
  for (const [c, column] of survivors.entries()) {
    assert.deepEqual(board.map(row => row[c]).slice(board.length - column.length), column);
    const fresh = board.length - column.length;
    for (let r = 0; r < board.length; r++) {
      if (r < fresh) assert.equal(drops[r][c], fresh, 'new runes fall in from above the board');
      else assert.equal(before[r - drops[r][c]][c], board[r][c], 'each survivor fell the distance it reports');
    }
  }
}

// Special runes: hand-built boards (letters stand for rune types).
const grid = rows => rows.map(row => [...row]);
{
  // Four in a row makes a row Surge on the moved rune.
  const b = grid(['aaaaxyz', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc']);
  const plan = planSpecials(findMatches(b).groups, emptySpecials(), [[0, 1]]);
  assert.deepEqual(plan, [{ r: 0, c: 1, kind: 'row', type: 'a' }]);
  // Five in a column makes a Nova in the middle when nothing was moved (a cascade).
  const v = grid(['abcbcbc', 'acbcbcb', 'abcbcbc', 'acbcbcb', 'abcbcbc', 'cbcbcba', 'bcbcbcb']);
  assert.deepEqual(planSpecials(findMatches(v).groups, emptySpecials()), [{ r: 2, c: 0, kind: 'nova', type: 'a' }]);
  // An L of the same rune makes one Nova at the corner, not a Surge.
  const l = grid(['aaabcbc', 'acbcbcb', 'abcbcbc', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb']);
  assert.deepEqual(planSpecials(findMatches(l).groups, emptySpecials()), [{ r: 0, c: 0, kind: 'nova', type: 'a' }]);
  // Three in a row makes nothing.
  const t = grid(['aaabcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc']);
  assert.deepEqual(planSpecials(findMatches(t).groups, emptySpecials()), []);
}
{
  // A row Surge caught in a match clears its row, and the column Surge it hits clears that column in turn.
  const sp = emptySpecials();
  sp[3][2] = 'row';
  sp[3][5] = 'col';
  const { cleared, blasts } = expandBlasts(new Set(['3,1', '3,2', '3,3']), sp);
  assert.deepEqual(blasts.map(({ r, c, kind, depth }) => ({ r, c, kind, depth })),
    [{ r: 3, c: 2, kind: 'row', depth: 0 }, { r: 3, c: 5, kind: 'col', depth: 1 }]);
  assert.equal(cleared.size, 7 + 6);
  for (let k = 0; k < 7; k++) assert.ok(cleared.has(`3,${k}`) && cleared.has(`${k},5`));
  // A Nova clears the 3 × 3 around it, clipped at the edge, and a new special being made survives the blast.
  const nv = emptySpecials();
  nv[0][0] = 'nova';
  const keep = new Set(['1,1']);
  const res = expandBlasts(new Set(['0,0', '0,1', '0,2']), nv, keep);
  assert.deepEqual([...res.cleared].sort(), ['0,0', '0,1', '0,2', '1,0'].sort());
  // Specials travel with their rune when the board collapses.
  const b = grid(['abcbcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc', 'bcbcbcb', 'cbcbcbc']);
  const mv = emptySpecials();
  mv[0][0] = 'row';
  const drops = collapse(b, new Set(['4,0', '5,0']), () => 0, mv);
  assert.equal(mv[2][0], 'row');
  assert.equal(mv[0][0], null);
  assert.equal(drops[2][0], 2);
  assert.equal(drops[0][0], 2);
}
console.log('100 seeded boards passed generation, swap and collapse checks; special runes plan, chain and fall.');
