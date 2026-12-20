import assert from 'node:assert/strict';
import { makeRng } from '../../lib/core/rng.js';
import { collapse, createPlayableBoard, findMatches, findValidMove, swap } from '../js/sim/board.js';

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
  collapse(board, matchedSet, rng);
  for (const [c, column] of survivors.entries()) {
    assert.deepEqual(board.map(row => row[c]).slice(board.length - column.length), column);
  }
}
console.log('100 seeded boards passed generation, swap and collapse checks.');
