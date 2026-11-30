// Calibrates each level's moves, score goal and star thresholds against two bots, and prints the TUNE table
// that js/levels.js merges over the hand-drawn levels.
//   node game-002/dev/calibrate.mjs > /tmp/tune.json     (N=24 games per bot per try)
import { createState } from '../js/sim.js';
import { play as botPlay } from './bot.mjs';
import { LEVELS } from '../js/levels.js';

const N = Number(process.env.N || 24);
function play(lv, seed, casual) { return botPlay(createState(lv, seed), seed, casual ? 'casual' : 'smart'); }
const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const r100 = (n) => Math.round(n / 100) * 100;
const out = {};
const base0 = (b, moves) => ({ ...b, moves, goals: [{ kind: 'score', n: 1e9 }] });
for (const base of LEVELS) {
  const objective = base.goals.some((g) => g.kind !== 'score');
  const bigBoss = base.boss;
  let moves = base.moves;
  let lv;
  const wantCasual = objective ? 0.3 : 0.6, wantGreedy = bigBoss ? 0.7 : 0.85;
  for (let tries = 0; tries < 9; tries++) {
    lv = { ...base, moves, goals: base.goals.filter((g) => g.kind !== 'score') };
    if (!lv.goals.length) break;      // pure score level: moves stay, the goal is set from scores below
    let cw = 0, gw = 0;
    for (let s = 1; s <= N; s++) {
      if (play(lv, s * 131 + base.id, true).status === 'won') cw++;
      if (play(lv, s * 977 + base.id, false).status === 'won') gw++;
    }
    if (gw / N >= wantGreedy) break;
    moves += 2;
  }
  const goalP = [0.12, 0.18, 0.25, 0.3, 0.35][base.world];
  let s1, s2, s3;
  if (!objective) {
    // pure score: every move is played, so full-play scores set the thresholds
    const cs = [], gs = [];
    for (let s = 1; s <= N; s++) { cs.push(play(base0(base, moves), s * 131 + base.id, true).score); gs.push(play(base0(base, moves), s * 977 + base.id, false).score); }
    s1 = r100(pct(cs, goalP));
    s2 = Math.max(r100(pct(gs, 0.5) * 0.95), s1 + 600);
    s3 = Math.max(r100(pct(gs, 0.78) * 1.1), s2 + 800);
  } else {
    // objective levels end when the goals are met: the star scores are the score at that moment (bonus round included)
    const gs = [];
    for (let s = 1; s <= N * 2; s++) { const st = play({ ...base, moves, goals: base.goals.filter((g) => g.kind !== 'score') }, s * 977 + base.id, false); if (st.status === 'won') gs.push(st.score); }
    if (!gs.length) gs.push(10000);
    s1 = r100(pct(gs, 0.2) * 0.9);
    s2 = Math.max(r100(pct(gs, 0.5)), s1 + 600);
    s3 = Math.max(r100(pct(gs, 0.85) * 1.05), s2 + 800);
  }
  out[base.id] = { moves, stars: [s1, s2, s3] };
  console.error(`${base.id} ${base.name}: moves ${base.moves}->${moves} stars ${s1}/${s2}/${s3}`);
}
console.log(JSON.stringify(out));
