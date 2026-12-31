/**
 * simtest.mjs: headless checks of Strikebreak's simulation. No browser.
 *
 *   node game-199/dev/simtest.mjs                    # everything (about half a minute)
 *   ONLY=purity,walls,rules,lane,save,bot,endless node game-199/dev/simtest.mjs
 *   SEEDS=10 VERBOSE=1 ONLY=bot node game-199/dev/simtest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../js/config.js';
import * as Gm from '../js/sim/game.js';
import * as L from '../js/sim/lane.js';
import { botThrow } from '../js/sim/bot.js';
import { makeRng } from '../js/rng.js';
import { endlessWall } from '../js/sim/walls.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), SEEDS = +(process.env.SEEDS || 4);
const want = (n) => { const w = !ONLY.length || ONLY.includes(n); if (w) console.log(`\n== ${n}`); return w; };
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const idle = (G) => { let n = 0; while ((G.phase === 'roll' || G.phase === 'crash') && n++ < 3000) Gm.step(G); return n; };
const toss = (G, x, { power = 0.95, hook = 0, ball = 'classic' } = {}) => { Gm.setBall(G, ball); Gm.setHook(G, hook); Gm.setAim(G, x); const r = Gm.bowl(G, power); idle(G); return r; };
const drain = (G) => G.events.splice(0);

if (want('purity')) {
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
}

if (want('walls')) {
    ok(Gm.WALLS.length === Gm.ALLEYS.length * Gm.PER_ALLEY, 'six walls for every alley');
    ok(new Set(Gm.WALLS.map((w) => w.name)).size === Gm.WALLS.length, 'every wall has its own name');
    Gm.WALLS.forEach((w, i) => {
        for (const rows of w.w) for (const r of rows) ok(r.length === C.COLS && /^[abstp=.]+$/.test(r), `${w.name}: "${r}" is eight known cells`);
        ok(w.tip && w.par >= 1 && w.par < C.SHOTS, `${w.name} has a tip and a par`);
        // left alone, every wall stands: a hair of a push far away wakes it and nothing may fall
        const G = Gm.newGame({ wall: i }), n = G.bricks.length;
        ok(n <= 60, `${w.name} has ${n} bricks`);
        Gm.setAim(G, 0); Gm.bowl(G, 1); G.phase = 'roll'; G.balls[0].z = L.HANDOFF + 0.01; G.balls[0].x = 0; G.balls[0].vz = -0.7; G.balls[0].vx = 0;
        idle(G);
        ok(G.bricks.length === n, `${w.name} stands by itself (${G.bricks.length}/${n})`);
        // every brick on the floor can be reached with some aim and hook
        const g = Gm.newGame({ wall: i }), env = Gm.laneEnv(g);
        for (const x of new Set(g.bricks.filter((b) => b.y < 1).map((b) => b.x))) {
            let hit = false;
            for (let c = 0; c < 6 && !hit; c += w.lane ? 0.5 : 9) for (let dx = -0.6; dx <= 0.6 && !hit; dx += 0.3) for (let h = -1; h <= 1 && !hit; h += 0.25) { const t = L.track(L.solveAngle(x + dx, h, 'classic', env), h, 0.94, 'classic', env, c); hit = t.ok && Math.abs(t.x - x) < 1.2; }
            ok(hit, `${w.name}: the brick at x ${x.toFixed(1)} can be hit`);
        }
    });
    for (let l = 0; l < 40; l++) { const w = endlessWall(l, makeRng(l * 31 + 5)); for (const rows of w.w) { ok(rows.every((r) => r.length === 8), `endless ${l} is eight wide`); for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < 8; c++) ok(rows[r][c] === '.' || rows[r + 1][c] !== '.', `endless ${l}: nothing hangs in the air`); } }
}

if (want('rules')) {
    let G = Gm.newGame({ wall: 0 });
    ok(G.bricks.length === 12 && G.shots === 5 && G.phase === 'aim', 'First Frame: twelve bricks, five balls');
    ok(!Gm.setBall(G, 'heavy'), 'a ball you do not have cannot be picked');
    toss(G, 0); let ev = drain(G);
    ok(G.shots === 4 && G.bricks.length < 12 && G.score > 0, `a throw breaks bricks and scores (${12 - G.bricks.length}, ${G.score})`);
    ok(ev.some((e) => e.why === 'fall'), 'bricks that lose their footing break too');
    ok(ev.some((e) => e.combo > 1), 'the combo climbs within a throw');
    ok(G.phase === 'aim' && ev.some((e) => e.type === 'ready'), 'and the next ball is ready');
    ok(!Gm.bowl({ ...G, shots: 0 }, 1), 'no balls, no throw');
    G = Gm.newGame({ wall: 0 }); for (let i = 0; i < 5; i++) toss(G, 5.2);
    ok(G.phase === 'lost' && G.over && G.used === 5, 'five balls past the wall lose it');
    G = Gm.newGame({ wall: 0 }); while (!G.over) botThrow(G) && idle(G);
    ev = drain(G);
    const won = ev.find((e) => e.type === 'won');
    ok(won && G.stars === (G.used <= 2 ? 3 : G.used <= 3 ? 2 : 1), 'clearing the wall gives stars by balls used');
    ok(won && won.bonus === G.shots * C.BONUS.ball + (G.used === 1 ? C.BONUS.strike : G.used === 2 ? C.BONUS.spare : 0), 'and pays for the balls left over');

    const steel = (ball) => { const g = Gm.newGame({ wall: 3 }); g.bricks = g.bricks.filter((b) => b.k === 's').slice(0, 1).map((b) => ({ ...b, x: 0, hx: 0, y: 0.49, hy: 0.49 })); g.bricks.push({ ...g.bricks[0], id: 99, k: 'a', hp: 1, x: -5, hx: -5 }); g.stock.heavy = 1; toss(g, 0, { ball }); return drain(g); };
    ok(steel('classic').some((e) => e.type === 'crack'), 'a house ball only cracks steel');
    ok(steel('heavy').some((e) => e.type === 'break' && e.k === 's' && e.why === 'ball'), 'the Crusher breaks it');
    const special = (ball) => { const g = Gm.newGame({ wall: 4 }); g.stock[ball] = 1; toss(g, 0, { ball }); return [g, drain(g)]; };
    let [g, e] = special('split'); ok(e.some((x) => x.type === 'split') && g.stock.split === 0, 'the Splitter splits once and is used up');
    [g, e] = special('blast'); ok(e.filter((x) => x.type === 'boom').length === 1 && g.stock.blast === 0, 'the Blast goes off once and is used up');
    G = Gm.newGame({ wall: 28 }); toss(G, -4.8); e = drain(G); ok(e.length > 0 && G.shots === 4, 'dynamite walls play');
    G = Gm.newGame({ wall: 6 }); toss(G, 2.76); toss(G, 2.76); e = drain(G); ok(e.some((x) => x.type === 'boom' && x.src === 'tnt'), 'dynamite explodes when it is knocked down');
    const force = (p) => { let n = 0; for (const wall of [0, 4, 5, 8, 16]) for (const x of [-1.4, 0, 1.4]) { const g = Gm.newGame({ wall }), b = g.bricks.length; toss(g, x, { power: p }); n += b - g.bricks.length; } return n; };
    const [weak, mid, full] = [0.2, 0.7, 0.97].map(force);
    ok(weak < mid && mid < full && full > weak * 1.2, `a harder throw breaks more (${weak}, ${mid}, ${full})`);
}

if (want('lane')) {
    for (const type of C.BALL_IDS) for (const al of Gm.ALLEYS) for (const hook of [-1, 0, 0.6]) for (const x of [-4.5, 0, 3]) {
        const env = { hook: al.hook, lane: [] }, t = L.track(L.solveAngle(x, hook, type, env), hook, 0.94, type, env, 0);
        ok(t.ok && Math.abs(t.x - x) < 0.25, `${type} in ${al.id}, hook ${hook}: aimed at ${x}, arrives at ${t.x.toFixed(2)}`);
    }
    // the line on screen is the throw: same place at the handoff
    for (const wall of [0, 15, 25]) {
        const G = Gm.newGame({ wall }); Gm.setAim(G, 2); Gm.setHook(G, 0.7); G.clock = 1.3;
        const a = L.solveAngle(G.aim, G.hook, 'classic', Gm.laneEnv(G)), t = L.track(a, G.hook, 0.8, 'classic', Gm.laneEnv(G), G.clock);
        Gm.bowl(G, 0.8); while (G.phase === 'roll') Gm.step(G);
        ok(!t.ok || Math.abs(G.balls[0].x + G.balls[0].vx * ((L.HANDOFF - C.LANE.wall - 1) / -G.balls[0].vz) - t.x) < 0.02, `wall ${wall}: the ball follows its line`);
    }
    ok(L.chargeAt(0) === C.CHARGE.lo && L.chargeAt(C.CHARGE.period) === 1, 'the meter runs from low to full in one period');
    const env = { hook: 1, lane: [{ k: 'pillar', x: 0, z: -8, r: 0.8 }] }; ok(L.track(0, 0, 0.9, 'classic', env, 0).hit === 'pillar', 'a pillar stops a straight ball');
}

if (want('save')) {
    const copy = (G) => Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const same = (a, b) => JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b));
    for (const o of [{ wall: 11 }, { wall: 26 }, { mode: 'endless', seed: 9 }]) {
        const A = Gm.newGame(o); toss(A, 1.4, { hook: 0.5 }); const B = copy(A);
        toss(A, -2); toss(B, -2); ok(same(A, B), `${JSON.stringify(o)}: a loaded game plays on identically`);
        const m = Gm.newGame(o); Gm.setAim(m, 1); const before = JSON.stringify(Gm.serialize(m)); Gm.bowl(m, 0.9); for (let i = 0; i < 200; i++) Gm.step(m);
        ok(JSON.stringify(Gm.serialize(m)) === before, 'leaving in mid-throw comes back to the moment before it');
    }
    for (const bad of [null, {}, { v: 9 }, { v: 1, mode: 'tour', wall: 999, bricks: [] }, { v: 1, mode: 'x', wall: 0, bricks: [] }]) { let threw = false; try { Gm.deserialize(bad); } catch { threw = true; } ok(threw, `${JSON.stringify(bad)} is refused`); }
}

if (want('bot')) {
    let ms = 0, steps = 0;
    Gm.WALLS.forEach((w, i) => {
        const out = []; let bad = '';
        for (let s = 0; s < SEEDS; s++) {
            const G = Gm.newGame({ wall: i }), rng = makeRng(s * 77 + i); let wait = 0;
            const t0 = performance.now();
            while (!G.over && wait < 6000) {
                if (G.phase === 'aim' && !botThrow(G, s ? { skill: 0.85, rng } : {})) wait++;
                Gm.step(G); steps++; G.events.length = 0;
                if (G.bricks.some((b) => !Number.isFinite(b.x + b.y + b.z)) || G.balls.some((b) => !Number.isFinite(b.x + b.y + b.z))) { bad = 'a number is not finite'; break; }
            }
            ms += performance.now() - t0;
            out.push(G.phase === 'won' ? G.used : 9);
        }
        ok(!bad, `${w.name}: ${bad}`);
        ok(Math.min(...out) <= w.par + 1, `${w.name} can be cleared near par (${out})`);
        console.log(`  ${String(i + 1).padStart(2)} ${w.name.padEnd(16)} par ${w.par}  balls ${out.map((n) => (n === 9 ? '-' : n)).join(' ')}`);
    });
    console.log(`  ${(ms / steps * 1000).toFixed(0)} µs a step on average, planning included`);
}

if (want('endless')) {
    for (let s = 1; s <= 3; s++) {
        const G = Gm.newGame({ mode: 'endless', seed: s }), rng = makeRng(s); let wait = 0;
        while (!G.over && G.wall < 7 && wait < 4000) { if (G.phase === 'won') Gm.nextWall(G); if (G.phase === 'aim' && !botThrow(G, { skill: 0.85, rng })) wait++; Gm.step(G); G.events.length = 0; }
        ok(G.wall >= 1 && G.stock.heavy <= 3 && G.stock.blast <= 3 && G.stock.split <= 3, `seed ${s} got to wall ${G.wall + 1} with ${G.score}`);
        console.log(`  seed ${s}: wall ${G.wall + 1}, ${G.score} points`);
    }
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
