/**
 * Lucky Tilt's rules, in Node. ONLY=purity,rules,gadgets,toys,ball,ends,modes,determinism,bot SEEDS=6 VERBOSE=1 node game-197/dev/simtest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (n) => !ONLY.length || ONLY.includes(n), SEEDS = +(process.env.SEEDS || 5);
const C = await import('../js/config.js'), { MACHINES, GOALS, MODS, FEATS, machine, rule, feats } = await import('../js/sim/machines.js'), B = await import('../js/sim/board.js'), Gm = await import('../js/sim/game.js'), Ball = await import('../js/sim/ball.js'), Bot = await import('../js/sim/bot.js'), { play } = await import('./bal.mjs');
let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; }, section = (n) => console.log(`== ${n}`);
const { W, H, N, ix } = B, has = (G, t) => G.events.some((e) => e.type === t), find = (G, t) => G.events.find((e) => e.type === t);
/** A quiet board: no gadgets fire by accident, no match anywhere. Then rows are painted onto it. */
function quiet(id = 'sunny', seed = 1) { const G = Gm.newGame(id, seed); for (let i = 0; i < N; i++) if (G.cells[i]) Object.assign(G.cells[i], { c: [0, 1, 2, 3][(i % W + 2 * Math.floor(i / W)) % 4], sp: null, ice: 0, k: undefined }); G.events.length = 0; return G; }
const set = (G, list) => { for (const [c, r, col, sp] of list) Object.assign(G.cells[ix(c, r)], { c: col, sp: sp || null }); };
const legal = (G) => { for (let i = 0; i < N; i++) { const t = G.cells[i]; if ('.'.includes(G.map[i]) !== !!t) return `cell ${i} ${G.map[i]} ${t ? 'filled' : 'empty'}`; if (t && !t.k && !machine(G.m).colors.includes(t.c)) return `colour ${t.c}`; } const ids = G.cells.filter(Boolean).map((t) => t.id); if (new Set(ids).size !== ids.length) return 'two tokens share an id'; if (!Number.isFinite(G.score) || G.swaps < 0 || G.pfx < 1 || G.charge < 0 || G.charge > 200) return `counters ${G.score} ${G.swaps} ${G.pfx} ${G.charge}`; return B.matches(G).length ? 'a match was left on the board' : null; };

if (want('purity')) {
    section('purity');
    for (const f of ['js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)]) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(s), `${f} is pure`); ok(!/from '\.\.?\/(view|ui|audio|save|main)/.test(s), `${f} imports no view, UI, audio or storage`); }
    for (const m of MACHINES) { ok(m.map.length === H && m.map.every((r) => r.length === W), `${m.id}: the map is ${W}x${H}`); ok(m.missions.length === 3 && m.missions.every((M) => M.goals.every((g) => GOALS[g.k] && g.n > 0 && (g.k !== 'color' || m.colors.includes(g.c)))), `${m.id}: three missions with real goals`); ok(m.colors.includes(m.feed), `${m.id}: the toy's food is on the board`); ok(!m.missions.some((M) => M.goals.some((g) => g.k === 'lamps' && g.n > m.lamps.join('').split('o').length - 1)), `${m.id}: enough lamps`); ok(!m.letters || m.letters.length === m.word.length, `${m.id}: a cell for every letter`); for (const [c, r] of m.letters || []) ok(m.map[r][c] === '.', `${m.id}: letters sit on open cells`); for (const [c, r] of m.turns || []) ok([m.map[r][c], m.map[r][c + 1], m.map[r + 1][c], m.map[r + 1][c + 1]].every((x) => x === '.'), `${m.id}: turntables sit on open cells`); }
}
if (want('rules')) {
    section('rules');
    for (const m of MACHINES) for (let s = 1; s <= 12; s++) { const G = Gm.newGame(m.id, s); ok(!legal(G) && B.moves(G).length > 0, `${m.id} seed ${s}: a new board is full, unmatched and has a move (${legal(G)})`); }
    let G = quiet(); ok(!B.matches(G).length, 'the quiet board has no match');
    set(G, [[0, 0, 4], [1, 0, 4], [2, 1, 4]]); let r = Gm.act(G, { t: 'swap', a: ix(2, 0), b: ix(2, 1) }); ok(r.ok && G.swaps === machine('sunny').swaps - 1 && G.score > 0, 'three in a line clears, scores and uses a swap'); ok(!legal(G), `and leaves a legal board (${legal(G)})`);
    G = quiet(); const before = JSON.stringify(G.cells); r = Gm.act(G, { t: 'swap', a: ix(3, 6), b: ix(4, 6) }); ok(!r.ok && G.swaps === 11 && JSON.stringify(G.cells) === before, 'a swap that matches nothing is undone and free'); ok(!Gm.act(G, { t: 'swap', a: 0, b: 2 }).ok, 'only neighbours swap');
    const made = (paint, a, b, sp, name) => { const Q = quiet(); set(Q, paint); Gm.act(Q, { t: 'swap', a: ix(...a), b: ix(...b) }); const e = Q.events.find((x) => x.type === 'clear'); ok(e?.made[0]?.sp === sp, `${name} makes ${sp} (got ${e?.made[0]?.sp})`); return Q; };
    made([[0, 7 - 1, 4], [1, 6, 4], [2, 7, 4], [3, 6, 4]], [2, 6], [2, 7], 'v', 'four in a row'); made([[0, 6, 4], [1, 6, 4], [2, 7, 4], [3, 6, 4], [4, 6, 4]], [2, 6], [2, 7], 'silver', 'five in a row'); made([[1, 3, 4], [1, 4, 4], [2, 5, 4], [0, 5, 4], [1, 6, 4]], [1, 5], [1, 6], 'bump', 'an L');
    G = quiet(); set(G, [[3, 6, 2, 'h']]); const row = G.cells.slice(ix(0, 6), ix(0, 6) + W).map((t) => t.id); Gm.act(G, { t: 'fire', a: ix(3, 6) }); const cl = find(G, 'clear'); ok(row.every((id) => cl.gone.some((g) => g.id === id)), 'a lane clears its whole row'); ok(G.swaps === 10, 'setting one off by hand costs a swap');
    G = quiet(); set(G, [[3, 3, 0, 'silver'], [3, 4, 1, 'silver']]); Gm.act(G, { t: 'swap', a: ix(3, 3), b: ix(3, 4) }); ok(find(G, 'clear').gone.length === G.map.split('.').length - 1, 'two silverballs clear the board');
    G = quiet(); set(G, [[3, 3, 0, 'silver']]); const n1 = G.cells.filter((t, i) => t && t.c === G.cells[ix(3, 4)].c && i !== ix(3, 3)).length; Gm.act(G, { t: 'swap', a: ix(3, 3), b: ix(3, 4) }); ok(find(G, 'clear').gone.length === n1 + 1, 'a silverball clears one colour');
    G = quiet(); G.swaps = 0; G.charge = 100; ok(!Gm.act(G, { t: 'swap', a: 0, b: 1 }).ok, 'no swaps left: only the plunger');
    G = quiet(); Gm.act(G, { t: 'nudge' }); Gm.act(G, { t: 'nudge' }); ok(G.tilt === 2 && G.swaps === 11, 'two nudges warn'); Gm.act(G, { t: 'nudge' }); ok(has(G, 'tilt') && G.swaps === 8, 'the third tilts and costs three swaps');
    G = quiet(); G.combo = 12; B.calls(G); ok(G.events.filter((e) => e.type === 'call').length === 1 && find(G, 'call').combo === 12, 'a long combo makes one call, the biggest it earned');
    G = quiet(); G.chain = 3; G.pfx = 2; G.streak = 4; ok(B.mult(G) === 10, 'chain, streak and playfield multiply together');
}
if (want('gadgets')) {
    section('gadgets');
    let G = quiet('sunny'), g = B.gadget(G, ix(2, 2)); for (let k = 0; k < 3; k++) B.strike(G, g); ok(G.events.filter((e) => e.type === 'bumper' && e.pop).length === 1, 'every third hit pops the bumper');
    G = quiet('camp'); for (const r of [3, 4, 5]) B.strike(G, B.gadget(G, ix(0, r))); ok(has(G, 'bank') && G.bonusX === 2, 'three targets make a bank and raise bonus X'); ok(!B.strike(G, B.gadget(G, ix(0, 3))).length && G.events.filter((e) => e.type === 'bank').length === 1, 'a target that is down stays down');
    G = quiet('snow'); g = B.gadget(G, ix(3, 3)); B.strike(G, g); ok(g.n === 1 && has(G, 'sink'), 'the first match sinks the ball'); B.strike(G, g); ok(g.n === 0 && has(G, 'kickout'), 'the second kicks it out with an award');
    G = quiet('snow'); G.cells[ix(1, 6)].ice = 1; ok(!Gm.act(G, { t: 'swap', a: ix(1, 6), b: ix(2, 6) }).ok, 'a frozen token can’t be swapped'); G.chain = 1; B.wave(G, [[ix(1, 6), 0]]); ok(G.cells[ix(1, 6)] && !G.cells[ix(1, 6)].ice, 'clearing it cracks the ice first');
    G = quiet('moon'); g = B.gadget(G, ix(1, 3)); ok(!Gm.act(G, { t: 'magnet', i: g.i }).ok, 'an uncharged magnet refuses'); g.n = 4; ok(Gm.act(G, { t: 'magnet', i: g.i }).ok && find(G, 'morph')?.by === 'magnet' && new Set(find(G, 'morph').list.map((l) => l.c)).size === 1, 'a charged one fires, and its neighbours all turn one colour'); 
    G = quiet('moon'); const top = G.cells[ix(3, 1)].id; G.cells[ix(3, 0)] = null; B.fall(G); ok(G.cells[ix(3, 0)].id === top, 'on Moon Mice tokens fall up');
    G = quiet('rink'); const T = [ix(1, 3), ix(2, 3), ix(2, 4), ix(1, 4)].map((i) => G.cells[i].id); Gm.act(G, { t: 'turn', n: 0 }); const e = find(G, 'turn'); ok(e.list.map((l) => l.id).join() === [T[3], T[0], T[1], T[2]].join(), 'a turntable turns its four tokens clockwise'); ok(!Gm.act(G, { t: 'turn', n: 0 }).ok, 'and then has to rest');
    G = quiet('deep'); set(G, [[0, 6, 4], [1, 6, 4], [2, 7, 4]]); Gm.act(G, { t: 'swap', a: ix(2, 6), b: ix(2, 7) }); ok(has(G, 'belt'), 'the current runs after a swap');
    G = quiet('tea'); Object.assign(G.cells[ix(3, 6)], { k: 'boo', c: -1 }); set(G, [[0, 6, 4], [1, 6, 4], [2, 7, 4]]); Gm.act(G, { t: 'swap', a: ix(2, 6), b: ix(2, 7) }); ok(find(G, 'clear').gone.some((x) => x.k === 'boo'), 'a match beside a ghost shoos it');
    G = quiet('dragon'); Object.assign(G.cells[ix(1, 7)], { k: 'egg', c: -1 }); ok(B.deliver(G) && has(G, 'egg'), 'an egg at the bottom is home');
    G = quiet('koi'); G.chain = 1; for (const l of G.letters) B.wave(G, [[l.i, 0]]); ok(has(G, 'letters') && G.pfx === 2 && G.letters.every((l) => !l.on), 'the last letter pays, and the word goes dark again'); ok(Object.values(G.lamps).every((v) => v === 0 || v === 1), 'lamps are on or off');
}
if (want('toys')) {
    section('toys');
    for (const m of MACHINES) { const G = Gm.newGame(m.id, 5); G.pending.push(m.mode); Gm.resolve(G); ok(has(G, 'toy') && G.toy.modes === 1 && !G.pending.length, `${m.id}: ${m.toy.name} performs once`); ok(!legal(G), `${m.id}: and leaves a legal board (${legal(G)})`); if (m.mode === 'launch') ok(G.free === 3, 'moon: three free balls are waiting'); }
    const G = quiet(); G.auto = true; const fed = G.toy.fed; B.wave(G, [[ix(0, 1), 0]], { by: 'toy' }); ok(G.toy.fed === fed && G.charge === 0, 'a toy can’t feed itself or charge the plunger');
}
if (want('ball')) {
    section('ball');
    const run = (G, f = () => ({})) => { let n = 0; while (G.phase === 'ball' && n++ < 240 * 75) Gm.step(G, f(G), C.STEP); return n / 240; };
    let G = quiet(); ok(!Gm.act(G, { t: 'plunge', power: 0.5 }).ok, 'the plunger needs a charge'); G.charge = 200; Gm.act(G, { t: 'plunge', power: 0.5 }); ok(G.phase === 'ball' && G.balls.length === 2 && G.charge === 0, 'at 200 it launches two');
    let bad = null, hits = 0, longest = 0; for (const m of MACHINES) for (let s = 1; s <= 6; s++) { const Q = Gm.newGame(m.id, s); Q.charge = 100; Gm.act(Q, { t: 'plunge', power: s / 6 }); let n = 0; while (Q.phase === 'ball' && n++ < 240 * 75) { Gm.step(Q, Bot.flips(Q), C.STEP); for (const b of Q.balls) if (!Number.isFinite(b.x + b.y + b.vx + b.vy) || b.x < -0.2 || b.x > W + 0.6 || b.y < C.BALL.top || b.y > H + C.DRAIN + 1) bad = `${m.id} ${s}: ball at ${b.x},${b.y}`; } if (Q.phase === 'ball') bad = `${m.id} ${s}: never drained`; longest = Math.max(longest, n / 240); hits += find(Q, 'drain')?.hits || 0; if (Q.phase === 'idle' && legal(Q)) bad = `${m.id} ${s}: ${legal(Q)}`; }
    ok(!bad, bad || 'balls stay on the table, drain, and leave a legal board'); ok(hits > 60 * 5, `the ball clears tokens (${(hits / 60).toFixed(1)} a run)`); console.log(`  ${(hits / 60).toFixed(1)} tokens a run, longest run ${longest.toFixed(1)} s`);
    G = quiet(); G.charge = 100; G.skill = 3; let p = 0; for (let k = 0; k <= 100; k++) if (Math.abs(Ball.entryX(k / 100) - 3.5) < 0.1) p = k / 100; Gm.act(G, { t: 'plunge', power: p }); for (let k = 0; k < 480; k++) Gm.step(G, {}, C.STEP); ok(has(G, 'skill'), 'landing in the marked lane is a skill shot');
    // a flipper sends a falling ball back up
    G = quiet(); for (let i = 0; i < N; i++) if (G.cells[i]) G.cells[i].k = 'egg'; G.charge = 100; Gm.act(G, { t: 'plunge', power: 0.5 }); const q = Ball.pivot(-1); Object.assign(G.balls[0], { x: q.x + 0.95, y: q.y - 0.35, vx: 0, vy: 3, wait: 0, ride: null, in: -1 }); let up = 0; for (let n = 0; n < 240 && G.balls.length; n++) { Gm.step(G, { l: n > 6 }, C.STEP); up = Math.min(up, G.balls[0]?.vy ?? 0); } ok(up < -5, `the flipper throws the ball up (${up.toFixed(1)})`);
    G = quiet(); G.charge = 100; Gm.act(G, { t: 'plunge', power: 0.5 }); for (let k = 0; k < 4; k++) Gm.step(G, { nudge: 1 }, C.STEP); ok(G.run.dead && has(G, 'tilt'), 'too much nudging kills the flippers'); run(G);
}
if (want('ends')) {
    section('ends');
    let G = quiet(); G.swaps = 1; set(G, [[0, 0, 4], [1, 0, 4], [2, 1, 4]]); G.prog = [0]; Gm.act(G, { t: 'swap', a: ix(2, 0), b: ix(2, 1) }); ok(G.ball === 2 && G.swaps === 11 && has(G, 'ballend'), 'out of swaps: the ball ends, the bonus is paid, the next one is up');
    G = quiet(); G.ball = 3; G.swaps = 1; set(G, [[0, 0, 4], [1, 0, 4], [2, 1, 4]]); Gm.act(G, { t: 'swap', a: ix(2, 0), b: ix(2, 1) }); ok(G.phase === 'lost', 'the third ball is the last'); ok(!Gm.act(G, { t: 'swap', a: 0, b: 1 }).ok, 'nothing moves after that');
    let won = 0; for (let s = 0; s < 300; s++) { const Q = Gm.newGame('sunny', s); Q.phase = 'lost'; Q.ball = 4; Q.swaps = 0; Q.score = 1230 + s * 10; Gm.act(Q, { t: 'match' }); const e = find(Q, 'match'); if (e.won !== (e.mine === e.draw)) ok(false, 'the number drawn agrees with the result'); if (e.won) { won++; ok(Q.phase === 'idle' && Q.ball === 3 && Q.swaps === 11, 'a match gives the ball back'); } ok(!Gm.act(Q, { t: 'match' }).ok, 'the match runs once a game'); } ok(won > 75 && won < 135, `about a third match (${won} of 300)`);
    G = quiet(); G.mi = 2; G.prog = [30, 2]; set(G, [[0, 0, 4], [1, 0, 4], [2, 1, 4]]); Gm.act(G, { t: 'swap', a: ix(2, 0), b: ix(2, 1) }); ok(G.phase === 'won' && has(G, 'lastcall') && has(G, 'won'), 'the last mission starts last call and wins');
}
if (want('modes')) {
    section('modes');
    for (const m of MACHINES) { ok(m.feats.length === 3 && m.feats.every((k) => FEATS[k]), `${m.id}: three feats`); for (const mod of Object.keys(MODS)) { const G = Gm.newGame(m.id, 3, { mod }); ok(!legal(G) && rule(G).swaps > 0 && rule(G).need > 0, `${m.id} ${mod}: deals a legal board`); G.charge = 100; let bad = null; for (let k = 0; k < 10 && G.phase !== 'won' && G.phase !== 'lost'; k++) { const c = Bot.think(G, 0.8); if (!c) break; Gm.act(G, c); while (G.phase === 'ball') Gm.step(G, Bot.flips(G), C.STEP); bad ||= G.phase === 'idle' && legal(G); } ok(!bad, `${m.id} ${mod}: ten turns stay legal (${bad})`); ok(feats(G).every((f) => m.feats.includes(f)), `${m.id} ${mod}: only its own feats`); const Z = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G)))); ok(Z.mod === mod, `${m.id}: a save keeps the mode`); } }
    // aimed shots: the lit one moves on, three make a jackpot, and the count lasts between runs
    const G = quiet(); G.charge = 100; Gm.act(G, { t: 'plunge', power: 0.5 }); const seen = []; let calls = 0; for (let n = 0; n < 240 * 90 && G.phase === 'ball'; n++) { Gm.step(G, Bot.flips(G), C.STEP); for (const e of G.events) { if (e.type === 'shot' && e.lit) seen.push([e.k, e.next]); if (e.type === 'call' && e.shot) calls++; } G.events.length = 0; if (G.phase === 'ball' && G.balls.length && n % 480 === 479) { const k = G.run.lit.replace('T', '')[0]; if (k) { Object.assign(G.balls[0], { ride: null, x: Ball.ramps(G).find((r) => r[1] === k)[0], y: H + 0.25, vx: 0, vy: -13, hold: 0 }); } } }
    ok(seen.length >= 1 && seen.every(([k, n]) => !n.includes(k) && n.length === 2), `a made shot lights another (${seen.map((x) => x[0]).join('')})`); ok(calls === Math.floor(seen.length / 3), 'a jackpot for every third');
    // combos load the ball, aiming beats mashing, specials jump a gap, and the big ones pay after the show
    ok([0, 5, 10, 17, 26, 40].map(C.loadX).join() === '1,2,3,4,5,6', 'each call a combo earns loads the next ball once more'); { const Q = quiet(); Q.peak = 17; Q.charge = 100; Gm.act(Q, { t: 'plunge', power: 0.5 }); ok(Q.run.x === 4 && Q.peak === 0 && find(Q, 'launch').load === 4, 'the launch uses the load up'); }
    { const lit = { mash: 0, aim: 0 }; for (const id of ['sunny', 'camp', 'tea', 'dragon', 'lucky']) for (let s = 1; s <= 12; s++) for (const k of ['mash', 'aim']) { const Q = Gm.newGame(id, s * 31); Q.charge = 100; Gm.act(Q, { t: 'plunge', power: (s % 5) / 4 }); for (let n = 0; n < 240 * 80 && Q.phase === 'ball'; n++) { const d = Math.floor(n / 48) % 2 === 1; Gm.step(Q, k === 'aim' ? Bot.flips(Q, 0, true) : { l: d, r: d }, C.STEP); lit[k] += Q.events.splice(0).filter((e) => e.type === 'shot' && e.lit).length; } } ok(lit.aim > lit.mash * 1.2, `aimed flips make more lit shots than mashing (${lit.aim} against ${lit.mash})`); }
    { const Q = quiet(); set(Q, [[2, 4, 4, 'h'], [4, 4, 4, 'bump']]); ok(B.pairs(Q).has(ix(2, 4)) && B.pairs(Q).has(ix(4, 4)), 'two specials with a token between them are a pair'); ok(Gm.act(Q, { t: 'swap', a: ix(2, 4), b: ix(3, 4) }).ok && find(Q, 'swap').b === ix(4, 4) && has(Q, 'combo'), 'and one jumps to the other'); }
    for (const [x, y] of [['silver', 'silver'], ['silver', 'h']]) { const Q = quiet(); set(Q, [[2, 3, 4, x], [2, 4, 4, y]]); Gm.act(Q, { t: 'swap', a: ix(2, 3), b: ix(2, 4) }); const T = Q.events.map((e) => e.type), at = (t) => T.indexOf(t); ok(at('combo') < at('clear') && (at('morph') < 0 || at('combo') < at('morph')) && (y === 'h' || at('call') > at('clear')), `${x} and ${y}: announced, then shown, then paid`); }
    for (const m of MACHINES) { const Q = Gm.newGame(m.id, 2), R = Ball.ramps(Q); ok(m.low === 'bridge' ? R.length === 1 : R.length === 2, `${m.id}: its ramps`); ok(!!Ball.third(Q) === (m.low === 'flip3') && Ball.slings(Q).length === (m.low === 'flip3' ? 1 : 2), `${m.id}: its flippers and slingshots`); }
    // a save made while the ball rolls goes back to before the launch, charge and all
    const A = quiet('camp', 4); A.charge = 100; const s0 = A.score, c0 = JSON.stringify(A.cells); Gm.act(A, { t: 'plunge', power: 0.4 }); for (let n = 0; n < 900; n++) Gm.step(A, {}, C.STEP); const Z = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(A)))); ok(Z.phase === 'idle' && Z.charge === 100 && Z.score === s0 && JSON.stringify(Z.cells) === c0, 'saving mid-run gives the launch back');
}
if (want('determinism')) {
    section('determinism');
    const go = (G, n) => { for (let k = 0; k < n && G.phase === 'idle'; k++) { const c = Bot.think(G, 0.8); if (!c) break; Gm.act(G, c); while (G.phase === 'ball') Gm.step(G, Bot.flips(G), C.STEP); G.events.length = 0; } return JSON.stringify(Gm.serialize(G)); };
    for (const m of MACHINES) { ok(go(Gm.newGame(m.id, 9), 14) === go(Gm.newGame(m.id, 9), 14), `${m.id}: same seed, same game`); const A = Gm.newGame(m.id, 11); go(A, 6); const Z = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(A)))); ok(go(A, 8) === go(Z, 8), `${m.id}: a saved game plays on the same`); }
    let threw = false; try { Gm.deserialize({ v: 99 }); } catch { threw = true; } ok(threw, 'an unknown save is refused');
}
if (want('bot')) {
    section('bot');
    for (const m of MACHINES) { const score = {}; for (const sk of [1, 0.5]) { let w = 0, t = 0; for (let s = 1; s <= SEEDS; s++) { const { G } = play(m.id, s * 101, sk); w += G.phase === 'won'; t += G.score / SEEDS; const l = legal(G); ok(!l, `${m.id} ${s}: legal at the end (${l})`); } score[sk] = t; if (sk === 1) ok(w === SEEDS, `${m.id}: a careful player always clears it (${w} of ${SEEDS})`); else ok(w >= SEEDS * 0.3, `${m.id}: a careless one often does (${w} of ${SEEDS})`); } ok(score[1] > score[0.5], `${m.id}: care pays (${(score[1] / 1e6).toFixed(1)}M against ${(score[0.5] / 1e6).toFixed(1)}M)`); }
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`); process.exit(fails ? 1 : 0);
