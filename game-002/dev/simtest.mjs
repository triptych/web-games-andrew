// Gemcore rules tests + a greedy bot that plays every level.
//   node game-002/dev/simtest.mjs            rules tests and a short bot run
//   BOT=40 node game-002/dev/simtest.mjs     40 bot games per level (prints win rate and score spread)
//   LEVEL=12 BOT=100 ...                     just one level
import assert from 'node:assert/strict';
import { createState, resolveMove, findHint, swapValue, allSwaps, findMatches, hasMove, goalsDone, starsFor, makeRng, useHammer, useShuffle, usePlus5, usePrism, useWish, POWER_MAX, NONE, LINE_H, LINE_V, BOMB, RAINBOW } from '../js/sim.js';
import { LEVELS, dailyLevel } from '../js/levels.js';
import { play as botPlay } from './bot.mjs';
import * as Q from '../js/quests.js';
import * as Save from '../js/save.js';
import { viewOf, replaySteps, boardProblems, fingerprint } from './invariants.mjs';
import { continueLevel } from '../js/sim.js';

let pass = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

// a blank level for hand-built boards
const plain = (colors = [0, 1, 2, 3, 4, 5], map = null) => ({ id: 99, world: 0, name: 't', moves: 10, colors, goals: [{ kind: 'score', n: 999999 }], stars: [1, 2, 3], map: map || Array(8).fill('........') });
// paint a board from rows of digits (. = leave), colours chosen so no accidental matches
function paint(st, rows) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const g = st.grid[y][x];
    if (!g) return;
    if (ch === '.') return;
    if (ch >= '0' && ch <= '5') { g.t = +ch; g.s = NONE; }
  }));
}
function checker(st) { // fill with a no-match pattern of colours 0..3
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
    const g = st.grid[y][x]; if (g) { g.t = ((x % 2) * 2 + (y % 2) + (((x >> 1) + (y >> 1)) % 2) * 1) % 4; g.s = NONE; }
  }
}

t('board starts with no matches and a move', () => {
  for (let s = 1; s < 60; s++) {
    for (const lv of LEVELS) {
      const st = createState(lv, s);
      assert.equal(findMatches(st).length, 0, `${lv.name} seed ${s} starts with a match`);
      assert.ok(hasMove(st), `${lv.name} seed ${s} has no move`);
    }
  }
});

t('same seed, same board and same moves', () => {
  const a = createState(LEVELS[0], 42), b = createState(LEVELS[0], 42);
  assert.deepEqual(a.grid.map((r) => r.map((g) => g.t)), b.grid.map((r) => r.map((g) => g.t)));
  const ha = findHint(a), hb = findHint(b);
  const ra = resolveMove(a, ha.a, ha.b), rb = resolveMove(b, hb.a, hb.b);
  assert.equal(a.score, b.score); assert.equal(ra.steps.length, rb.steps.length);
});

t('an invalid swap costs nothing', () => {
  const st = createState(plain(), 5);
  checker(st);
  const before = st.moves;
  const r = resolveMove(st, { x: 0, y: 0 }, { x: 1, y: 0 });
  assert.equal(r.valid, false); assert.equal(st.moves, before);
});

t('three in a row clears and scores', () => {
  const st = createState(plain([0, 1, 2, 3]), 3); checker(st);
  paint(st, ['........', '........', '........', '........', '........', '........', '........', '........']);
  st.grid[3][0].t = 5; st.grid[3][1].t = 5; st.grid[3][3].t = 5; st.grid[2][2].t = 5;   // 5 5 _ 5 with a 5 above the gap
  const r = resolveMove(st, { x: 2, y: 2 }, { x: 2, y: 3 });
  assert.ok(r.valid); assert.ok(st.score >= 150); assert.equal(st.moves, 9);
  assert.ok(r.steps.some((s) => s.k === 'clear'));
});

t('four in a row forges a line blaster that survives', () => {
  const st = createState(plain([0, 1, 2, 3]), 3); checker(st);
  for (let x = 0; x < 3; x++) st.grid[4][x].t = 5;
  st.grid[3][3].t = 5; st.grid[4][3].t = 0; // swap (3,3)->(3,4) makes 5 5 5 5
  const r = resolveMove(st, { x: 3, y: 3 }, { x: 3, y: 4 });
  assert.ok(r.valid);
  const c = r.steps.find((s) => s.k === 'clear');
  assert.equal(c.created.length, 1); assert.equal(c.created[0].s, LINE_H);
  assert.ok(st.grid.flat().some((g) => g.s === LINE_H));
});

t('five in a row makes a rainbow; L makes a bomb', () => {
  let st = createState(plain([0, 1, 2, 3]), 4); checker(st);
  for (let x = 0; x < 4; x++) st.grid[4][x].t = 5;
  st.grid[4][4].t = 0; st.grid[3][4].t = 5;
  let r = resolveMove(st, { x: 4, y: 3 }, { x: 4, y: 4 });
  assert.equal(r.steps.find((s) => s.k === 'clear').created[0].s, RAINBOW);
  st = createState(plain([0, 1, 2, 3]), 4); checker(st);
  st.grid[4][0].t = 5; st.grid[4][1].t = 5; st.grid[3][2].t = 5; st.grid[2][2].t = 5; st.grid[1][2].t = 5; st.grid[4][2].t = 0;
  // (2,4) <- (2,3) makes 5 5 5 on row 4 plus a vertical 5 5 above? vertical run (2,1),(2,2) only 2 -> use direct group test
  const g = (() => { st.grid[4][2].t = 5; st.grid[3][2].t = 5; return findMatches(st); })();
  assert.equal(g.length, 1); assert.equal(g[0].spawn?.s, BOMB);
});

t('a special swapped with a neighbour goes off', () => {
  const st = createState(plain([0, 1, 2, 3]), 9); checker(st);
  st.grid[3][3].s = LINE_H;
  const r = resolveMove(st, { x: 3, y: 3 }, { x: 4, y: 3 });
  assert.ok(r.valid);
  const c = r.steps.find((s) => s.k === 'clear');
  assert.ok(c.cells.length >= 8); assert.ok(c.fx.some((f) => f.type === 'row'));
});

t('rainbow + gem clears that colour; rainbow + rainbow clears all', () => {
  let st = createState(plain([0, 1, 2, 3]), 11); checker(st);
  st.grid[2][2].s = RAINBOW; st.grid[2][2].t = 6;
  const target = st.grid[2][3].t;
  const n = st.grid.flat().filter((g) => g.t === target).length;
  const r = resolveMove(st, { x: 2, y: 2 }, { x: 3, y: 2 });
  assert.ok(r.valid); assert.ok(r.steps.find((s) => s.k === 'clear').cells.length >= n);
  st = createState(plain([0, 1, 2, 3]), 12); checker(st);
  st.grid[2][2].s = RAINBOW; st.grid[2][3].s = RAINBOW; st.grid[2][2].t = 6; st.grid[2][3].t = 6;
  resolveMove(st, { x: 2, y: 2 }, { x: 3, y: 2 });
  assert.equal(st.stats.combos, 1);
  assert.ok(st.stats.cleared.reduce((a, b) => a + b, 0) >= 60);
});

t('two line blasters make a cross; two bombs a 7x7', () => {
  let st = createState(plain([0, 1, 2, 3]), 13); checker(st);
  st.grid[3][3].s = LINE_H; st.grid[3][4].s = LINE_V;
  let r = resolveMove(st, { x: 3, y: 3 }, { x: 4, y: 3 });
  assert.ok(r.steps[1].cells.length >= 15);
  st = createState(plain([0, 1, 2, 3]), 14); checker(st);
  st.grid[3][3].s = BOMB; st.grid[3][4].s = BOMB;
  r = resolveMove(st, { x: 3, y: 3 }, { x: 4, y: 3 });
  assert.ok(r.steps[1].cells.length >= 40, `bomb+bomb cleared ${r.steps[1].cells.length}`);
});

t('ice melts, crates break, holes stay empty, gems fall past nothing', () => {
  const lv = plain([0, 1, 2, 3], ['#.......', '........', '..r.....', '........', '........', '........', 'ii......', '........']);
  lv.goals = [{ kind: 'ice' }, { kind: 'rock' }];
  const st = createState(lv, 21);
  assert.equal(st.grid[0][0], null); assert.equal(st.grid[2][2], null);
  assert.equal(st.iceTotal, 2); assert.equal(st.rockTotal, 1);
  for (let k = 0; k < 40 && st.status === 'play'; k++) { const h = findHint(st); if (!h) break; resolveMove(st, h.a, h.b); }
  assert.equal(st.grid[0][0], null, 'hole stays empty');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (!st.hole[y][x] && !st.rock[y][x]) assert.ok(st.grid[y][x], `gap at ${x},${y}`);
});

t('boosters and Jewel’s wish', () => {
  const st = createState(plain([0, 1, 2, 3]), 31); checker(st);
  const g = st.grid[2][2].id;
  const r = useHammer(st, 2, 2);
  assert.ok(r.valid); assert.ok(r.steps.some((s) => s.k === 'clear' && s.cells.some((c) => c.id === g)));
  assert.equal(st.moves, 10);
  assert.equal(usePlus5(st).valid, true); assert.equal(st.moves, 15);
  assert.equal(usePrism(st).valid, true); assert.equal(st.grid.flat().filter((x) => x && x.s === RAINBOW).length, 1);
  assert.equal(useShuffle(st).valid, true); assert.equal(findMatches(st).length, 0); assert.ok(hasMove(st));
  assert.equal(useWish(st).valid, false);
  st.power = POWER_MAX;
  assert.equal(useWish(st).valid, true); assert.equal(st.power, 0);
});

t('winning with moves left fires a bonus round', () => {
  const lv = plain([0, 1, 2, 3]); lv.goals = [{ kind: 'color', t: 5, n: 3 }];
  const st = createState(lv, 41); checker(st);
  const h = findHint(st); // checker has no move; make one
  st.grid[3][0].t = 5; st.grid[3][1].t = 5; st.grid[3][3].t = 5; st.grid[2][2].t = 5;
  const r = resolveMove(st, { x: 2, y: 2 }, { x: 2, y: 3 });
  assert.equal(st.status, 'won'); assert.ok(r.steps.some((s) => s.k === 'bonus')); assert.equal(st.moves, 0);
  assert.ok(starsFor(st) >= 1);
});

t('daily level is stable for a date', () => {
  const a = createState(dailyLevel('2026-11-29'), 7), b = createState(dailyLevel('2026-11-29'), 7);
  assert.deepEqual(a.grid.map((r) => r.map((g) => g.t)), b.grid.map((r) => r.map((g) => g.t)));
});

t('quests roll over by day and week, record, claim, and the chest', () => {
  const sv = Save.load();
  Q.ensureQuests(sv);
  assert.equal(sv.quests.daily.length, 3); assert.equal(sv.quests.weekly.length, 3);
  assert.equal(new Set(sv.quests.daily.map((q) => q.id)).size, 3);
  const before = JSON.stringify(sv.quests);
  assert.equal(Q.ensureQuests(sv), false); assert.equal(JSON.stringify(sv.quests), before, 'same day: unchanged');
  // everything a big game could report
  const done = Q.record(sv, { cleared: 9999, colors: [999, 999, 999, 999, 999, 999], created: 99, cascade: 9, wins: 99, score: 99999, combos: 99, ice: 99, rocks: 99, dailyRun: 1, starsEarned: 99, daysPlayed: 99, bosses: 99, created: 99 });
  assert.equal(done.length, 6, 'all six complete');
  const gems = sv.gems;
  for (const q of sv.quests.daily) assert.ok(Q.claim(sv, q));
  assert.ok(sv.gems > gems); assert.equal(Q.claim(sv, sv.quests.daily[0]), null, 'no double claim');
  assert.ok(Q.chestReady(sv)); assert.ok(Q.claimChest(sv)); assert.equal(Q.chestReady(sv), false);
  // same seed, same quests for everyone on a day
  const a = Save.reset(); a.quests.dayKey = ''; Q.ensureQuests(a);
  const b = JSON.stringify(a.quests.daily);
  const c = Save.reset(); Q.ensureQuests(c);
  assert.equal(JSON.stringify(c.quests.daily), b);
  assert.equal(Q.weekKeyOf(new Date(2026, 10, 29)), '2026-11-23', 'a Sunday belongs to the week that began Monday the 23rd');
  assert.equal(Q.weekKeyOf(new Date(2026, 10, 30)), '2026-11-30');
});

t('gift streak: day 1, consecutive days climb, a gap resets', () => {
  const sv = Save.reset();
  assert.equal(Q.touchStreak(sv), true); assert.equal(sv.streak.day, 1);
  assert.ok(Q.claimGift(sv)); assert.equal(Q.claimGift(sv), null);
  assert.equal(Q.touchStreak(sv), false, 'same day: nothing new');
  sv.streak.last = Q.yesterdayKey(); sv.streak.claimed = true;
  assert.equal(Q.touchStreak(sv), true); assert.equal(sv.streak.day, 2);
  sv.streak.last = '2020-01-01'; sv.streak.claimed = true;
  Q.touchStreak(sv); assert.equal(sv.streak.day, 1);
  sv.streak.day = 7; sv.streak.last = Q.yesterdayKey();
  Q.touchStreak(sv); assert.equal(sv.streak.day, 1, 'after day 7 the calendar starts again');
});

t('a lost board continues with a move (a stuck one is shuffled)', () => {
  let stuck = 0;
  for (let s = 1; s <= 400 && stuck < 3; s++) {
    const st = createState(LEVELS[s % LEVELS.length], s); st.moves = 3;
    botPlay(st, s, 'casual');
    if (st.status !== 'lost') continue;
    const had = hasMove(st), view = viewOf(st);
    const r = continueLevel(st, 5);
    assert.ok(r.valid); assert.equal(st.status, 'play'); assert.equal(st.moves, 5);
    assert.ok(hasMove(st), `seed ${s}: no move after continuing`);
    assert.deepEqual(replaySteps(view, r.steps, st), []);
    if (!had) { stuck++; assert.ok(r.steps.some((x) => x.k === 'shuffle')); }
  }
  assert.equal(continueLevel(createState(plain(), 1)).valid, false, 'only a lost level continues');
});

t('a shuffle never leaves a match and always leaves a move', () => {
  for (const lv of [LEVELS[0], LEVELS[3], LEVELS[23], LEVELS[29]]) for (let s = 1; s <= 150; s++) {
    const st = createState(lv, s), view = viewOf(st);
    const r = useShuffle(st);
    assert.equal(findMatches(st).length, 0, `${lv.name} seed ${s}: a match after shuffling`);
    assert.ok(hasMove(st), `${lv.name} seed ${s}: no move after shuffling`);
    assert.deepEqual(replaySteps(view, r.steps, st), []);
  }
});

// Fuzz: every level, many seeds, a mix of hinted and random swaps, hammers and every booster. After each
// action the board must be whole and still, an invalid action must change nothing, and the steps replayed
// the way board.js plays them must land on the sim's board gem for gem. FUZZ=120 for a long run.
const FUZZ = Number(process.env.FUZZ || 12);
t(`fuzz: ${FUZZ} games a level, every action checked`, () => {
  const problems = [];
  for (const lv of [...LEVELS, dailyLevel('2026-11-30')]) for (let seed = 1; seed <= FUZZ && problems.length < 5; seed++) {
    const st = createState(lv, seed * 101 + lv.id);
    const rng = makeRng(seed * 7 + 3);
    const p0 = boardProblems(st); if (p0.length) problems.push(`${lv.name}/${seed} start: ${p0[0]}`);
    for (let k = 0; k < 120 && st.status === 'play'; k++) {
      const view = viewOf(st), fp = fingerprint(st), score0 = st.score;
      const roll = rng();
      let r, kind;
      if (roll < 0.6) { kind = 'hint'; const h = findHint(st, rng); r = resolveMove(st, h.a, h.b); }
      else if (roll < 0.8) { kind = 'swap'; const x = rng.int(8), y = rng.int(8); r = resolveMove(st, { x, y }, rng() < 0.5 ? { x: x + 1, y } : { x, y: y + 1 }); }
      else if (roll < 0.87) { kind = 'hammer'; r = useHammer(st, rng.int(8), rng.int(8)); }
      else if (roll < 0.9) { kind = 'shuffle'; r = useShuffle(st); }
      else if (roll < 0.93) { kind = 'plus5'; r = usePlus5(st); }
      else if (roll < 0.96) { kind = 'prism'; r = usePrism(st); }
      else { kind = 'wish'; st.power = POWER_MAX; r = useWish(st); }
      const at = `${lv.name}/${seed} action ${k} (${kind})`;
      if (!r.valid) { if (fingerprint(st) !== fp) problems.push(`${at}: invalid but the board changed`); continue; }
      for (const e of replaySteps(view, r.steps, st).slice(0, 2)) problems.push(`${at}: ${e}`);
      for (const e of boardProblems(st).slice(0, 2)) problems.push(`${at}: ${e}`);
      if (st.score < score0) problems.push(`${at}: score went down`);
      const clears = r.steps.filter((x) => x.k === 'clear');
      if (clears.length && clears.at(-1).total !== st.score) problems.push(`${at}: last clear says ${clears.at(-1).total}, score is ${st.score}`);
      if (st.status !== 'play' && !r.steps.some((x) => x.k === st.status)) problems.push(`${at}: ${st.status} with no ${st.status} step`);
    }
  }
  assert.deepEqual(problems, []);
});

t('stats since an earlier commit count only what is new', () => {
  const a = { cleared: 10, colors: [5, 5, 0, 0, 0, 0], created: 2, cascade: 3, combos: 1, ice: 4, rocks: 1, score: 900 };
  const b = { cleared: 25, colors: [9, 10, 6, 0, 0, 0], created: 3, cascade: 2, combos: 1, ice: 6, rocks: 1, score: 1500 };
  assert.deepEqual(Q.statsSince(b, a), { cleared: 15, colors: [4, 5, 6, 0, 0, 0], created: 1, cascade: 2, combos: 0, ice: 2, rocks: 0, score: 1500 });
});

// ---------------------------------------------------------------- the bot

const N = Number(process.env.BOT || 6);
const only = process.env.LEVEL ? [LEVELS[Number(process.env.LEVEL) - 1]] : LEVELS;
const rows = [];
for (const lv of only) {
  let wins = 0; const sc = []; let st3 = 0;
  for (let s = 1; s <= N; s++) {
    const st = botPlay(createState(lv, s * 7919 + lv.id), s * 7919 + lv.id, process.env.MODE === 'casual' ? 'casual' : 'smart');
    if (st.status === 'won') { wins++; if (starsFor(st) === 3) st3++; }
    sc.push(st.score);
  }
  sc.sort((a, b) => a - b);
  rows.push({ lv: lv.id, name: lv.name, moves: lv.moves, win: `${Math.round((wins / N) * 100)}%`, '3★': `${Math.round((st3 / N) * 100)}%`, p25: sc[Math.floor(N * 0.25)], med: sc[Math.floor(N * 0.5)], p75: sc[Math.floor(N * 0.75)], stars: lv.stars.join('/') });
}
console.table(rows);
console.log(`${pass} rule tests passed${process.exitCode ? ' (with failures)' : ''}`);
