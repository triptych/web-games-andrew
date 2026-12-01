/**
 * simtest.mjs: headless checks of HOTSLICE HIGHWAY's simulation. No browser.
 *
 *   node game-156/dev/simtest.mjs            # everything
 *   ONLY=purity,rules node game-156/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-156/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage,
 *    Math.random or the clock, and never import the view, the UI or the audio.
 * 2. rules: steering and walls, ollie, throwing and delivery, perfects and combos, heat, crashes,
 *    ramps, oil, pickups, the boss and the district ending.
 * 3. determinism: the same seed and inputs give the same game; a save round trip mid-run (and
 *    mid-boss) plays on identically.
 * 4. levels: every district's road is fair over many seeds (no row blocks all three lanes with
 *    something tall, a pizza stack comes often enough, houses on both sides).
 * 5. bot: the bot plays every district on SEEDS seeds with per-step invariants and a balance table:
 *    a good bot clears, a reckless bot mostly doesn't.
 * 6. story: every district has its intro, taunt and clear line.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 10);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const { DISTRICTS } = await import('../js/sim/data/districts.js');
const Story = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { x: 0, a: false, b: false };
const run = (G, inp, secs) => { for (let t = 0; t < secs; t += DT) Gm.step(G, typeof inp === 'function' ? inp(G) : inp, DT); };
const ev = (G, type) => G.events.filter((e) => e.type === type);
const clean = (G) => { G.hazards = []; G.pickups = []; G.houses = []; G.nextRow = 1e9; G.nextHouse = [1e9, 1e9]; G.events.length = 0; };
const fresh = (seed = 1, d = 0) => { const G = Gm.newGame(seed, d); clean(G); return G; };

if (want('purity')) {
    section('purity');
    const dirs = ['js/sim', 'js/sim/data'];
    const files = ['js/rng.js', 'js/config.js', ...dirs.flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`))];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('rules')) {
    section('rules');
    let G = fresh(1);
    const x0 = G.p.x;
    run(G, { x: 1, a: false, b: false }, 0.6);
    ok(G.p.x > x0 + 2, 'steering right moves the courier right');
    run(G, { x: 1, a: false, b: false }, 3);
    ok(G.p.x <= C.ROAD.half - 0.34, 'the road edge stops the courier');
    run(G, { x: -1, a: false, b: false }, 6);
    ok(G.p.x >= -C.ROAD.half + 0.34, 'and so does the other edge');
    ok(G.dist > 30, 'the road scrolls forward');

    // ollie: leaves the ground, lands, and a second press in the air is a trick
    G = fresh(2);
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    ok(G.p.vy > 0 && ev(G, 'ollie').length === 1, 'B ollies');
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    ok(ev(G, 'trick').length === 0, 'a second press right away is not a trick (the courier is still low)');
    run(G, NONE, 0.25);
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    ok(ev(G, 'trick').length === 1 && G.score > 0, 'a second press once airborne is a trick and scores');
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    ok(ev(G, 'trick').length === 1, 'only one trick per jump');
    run(G, NONE, 1.2);
    ok(G.p.h === 0 && ev(G, 'land').length >= 1, 'the courier lands again');

    // a cone: crashing costs a heart and the combo; hopping it does not
    G = fresh(3);
    G.hazards.push({ id: 1, kind: 'cone', x: 0, z: G.dist + 6, vz: 0 });
    G.combo = 5;
    run(G, NONE, 0.6);
    ok(G.hearts === C.PLAYER.hearts - 1 && G.combo === 0 && ev(G, 'crash').length === 1, 'a cone costs a heart and the streak');
    G = fresh(3);
    G.hazards.push({ id: 1, kind: 'cone', x: 0, z: G.dist + 6, vz: 0 });
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    run(G, NONE, 0.6);
    ok(G.hearts === C.PLAYER.hearts && ev(G, 'hop').length === 1, 'an ollie hops it, and scores a hop');
    // a car is too tall to hop
    G = fresh(3);
    G.hazards.push({ id: 1, kind: 'car', x: 0, z: G.dist + 8, vz: 0 });
    Gm.step(G, { x: 0, a: false, b: true }, DT);
    run(G, NONE, 0.8);
    ok(G.hearts === C.PLAYER.hearts - 1, 'a car cannot be hopped (it is tall)');
    // invulnerable straight after a crash
    G = fresh(3);
    G.hazards.push({ id: 1, kind: 'cone', x: 0, z: G.dist + 6, vz: 0 }, { id: 2, kind: 'cone', x: 0, z: G.dist + 9, vz: 0 });
    run(G, NONE, 0.8);
    ok(G.hearts === C.PLAYER.hearts - 1, 'a second hit during the grace period is ignored');

    // running out of hearts ends the run
    G = fresh(3);
    G.hearts = 1;
    G.hazards.push({ id: 1, kind: 'car', x: 0, z: G.dist + 6, vz: 0 });
    run(G, NONE, 0.6);
    ok(G.mode === 'dead' && ev(G, 'over').length === 1, 'the last heart ends the run');
    const t = G.t; Gm.step(G, NONE, DT);
    ok(G.t === t, 'and the sim stops');
    Gm.retryDistrict(G);
    ok(G.mode === 'run' && G.hearts === C.PLAYER.hearts && G.dist === 0, 'a retry starts the district over with full hearts');

    // throwing at an order
    G = fresh(4);
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 10, want: true, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(ev(G, 'throw').length === 1 && G.ammo === C.PLAYER.ammoStart - 1 && G.shots.length === 1, 'A throws at the nearest ordered doorstep and spends a pizza');
    run(G, NONE, 0.6);
    ok(G.delivered === 1 && G.combo === 1 && G.score >= C.SCORE.deliver, 'the pizza lands: delivered, streak 1, scored');
    ok(ev(G, 'deliver').some((e) => e.perfect), 'a throw from 10 u away is PERFECT');
    G = fresh(4);
    G.houses.push({ id: 1, side: -1, x: -C.SIDE_X, z: G.dist + 4, want: true, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    run(G, NONE, 0.6);
    ok(G.delivered === 1 && !ev(G, 'deliver').some((e) => e.perfect), 'a close throw is good but not perfect');
    // nothing to hit: no pizza wasted
    G = fresh(4);
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.ammo === C.PLAYER.ammoStart && ev(G, 'nothrow').length === 1, 'with no doorstep in range nothing is thrown');
    // a house that did not order is not a target
    G = fresh(4);
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 10, want: false, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.shots.length === 0, 'a house that did not order is not a target');
    // out of pizzas
    G = fresh(4);
    G.ammo = 0;
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 10, want: true, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.shots.length === 0 && ev(G, 'dry').length === 1, 'an empty bag throws nothing');
    // a missed order breaks the streak
    G = fresh(4);
    G.combo = 3;
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 6, want: true, done: false, claimed: false, missed: false });
    run(G, NONE, 1);
    ok(G.missed === 1 && G.combo === 0, 'driving past an order breaks the streak');
    // the throw latch survives the cooldown
    G = fresh(4);
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 8, want: true, done: false, claimed: false, missed: false },
        { id: 2, side: -1, x: -C.SIDE_X, z: G.dist + 9, want: true, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.shots.length === 1, 'the first throw goes');
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.shots.length === 1, 'a second press during the cooldown does not throw (the caller keeps it latched)');
    run(G, NONE, C.THROW.cooldown);
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    ok(G.shots.length >= 2, 'after the cooldown it does');

    // heat: four in a row sets the board on fire, and fire smashes what would crash you
    G = fresh(5);
    G.combo = C.COMBO.heatEvery - 1;
    G.houses.push({ id: 1, side: 1, x: C.SIDE_X, z: G.dist + 10, want: true, done: false, claimed: false, missed: false });
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    run(G, NONE, 0.6);
    ok(G.heat > 0 && ev(G, 'heat').length === 1, 'the 4th delivery in a row starts the heat');
    G.hazards.push({ id: 9, kind: 'car', x: G.p.x, z: G.dist + 5, vz: 0 });
    run(G, NONE, 0.5);
    ok(G.hearts === C.PLAYER.hearts && G.hazards.every((h) => h.dead || h.kind !== 'car'), 'on fire, a car is smashed instead of crashing');
    ok(Gm.multOf(0) === 1 && Gm.multOf(3) === 2 && Gm.multOf(99) === C.COMBO.maxMult, 'the multiplier grows with the streak and caps');

    // ramps, oil, pickups
    G = fresh(6);
    G.hazards.push({ id: 1, kind: 'ramp', x: 0, z: G.dist + 5, vz: 0 });
    run(G, NONE, 0.5);
    ok(ev(G, 'ramp').length === 1 && G.p.h > 1, 'a ramp launches the courier');
    G = fresh(6);
    G.hazards.push({ id: 1, kind: 'oil', x: 0, z: G.dist + 5, vz: 0 });
    run(G, NONE, 0.5);
    ok(ev(G, 'slip').length === 1 && G.p.oil > 0, 'oil makes the courier slip');
    G = fresh(6);
    G.ammo = 2;
    G.pickups.push({ id: 1, kind: 'box', x: 0, z: G.dist + 4, y: 0.8 }, { id: 2, kind: 'coin', x: 0, z: G.dist + 6, y: 0.9 });
    G.hearts = 2; G.pickups.push({ id: 3, kind: 'heart', x: 0, z: G.dist + 8, y: 0.9 });
    run(G, NONE, 0.8);
    ok(G.ammo === 5 && G.coins === 1 && G.hearts === 3, 'a pizza stack, a coin and a heart are picked up');
    G = fresh(6); G.ammo = C.PLAYER.ammoMax;
    G.pickups.push({ id: 1, kind: 'box', x: 0, z: G.dist + 4, y: 0.8 });
    run(G, NONE, 0.5);
    ok(G.ammo === C.PLAYER.ammoMax, 'the bag has a cap');

    // the boss
    G = Gm.newGame(8, 1);
    G.dist = DISTRICTS[1].length - 0.2;
    run(G, NONE, 0.3);
    ok(G.mode === 'boss' && G.boss && ev(G, 'bossstart').length === 1, 'reaching the end of the district brings the boss');
    run(G, { x: 0, a: false, b: false }, C.BOSS.enterTime + 0.5);
    ok(G.boss.state === 'fight', 'the boss rolls in, then the fight starts');
    const hp0 = G.boss.hp;
    G.p.x = G.boss.x; G.p.cd = 0;
    Gm.step(G, { x: 0, a: true, b: false }, DT);
    for (let i = 0; i < 400 && G.boss.hp === hp0; i++) Gm.step(G, { x: Math.max(-1, Math.min(1, (G.boss.x - G.p.x) * 3)), a: false, b: false }, DT);
    ok(G.boss.hp === hp0 - 1 && ev(G, 'bosshit').length >= 1, 'a pizza that meets the boss hurts it');
    // torpedoes arrive on a telegraph
    G = Gm.newGame(8, 1);
    G.dist = DISTRICTS[1].length - 0.2; run(G, NONE, C.BOSS.enterTime + 0.4);
    G.boss.cd = 0; G.boss.hp = G.boss.max;
    run(G, NONE, 0.1);
    ok(G.boss.warns.length > 0 || G.hazards.some((h) => h.kind === 'torp'), 'a volley is announced before it flies');
    G.hearts = 99;
    const seenTorp = (() => { for (let i = 0; i < 600; i++) { Gm.step(G, NONE, DT); if (G.hazards.some((h) => h.kind === 'torp')) return true; } return false; })();
    ok(seenTorp, 'and then torpedoes fly');
    // winning a district
    const beat = (d) => {
        const g = Gm.newGame(10 + d, d);
        g.dist = DISTRICTS[d].length - 0.2;
        const b = Bt.makeBot({ skill: 1 });
        let t = 0;
        while (g.mode !== 'clear' && g.mode !== 'won' && g.mode !== 'dead' && t < 120) { g.hearts = Math.max(g.hearts, 2); Gm.step(g, Bt.botInput(g, b), DT); t += DT; if (g.boss) g.boss.hp = Math.min(g.boss.hp, 2); }
        return g;
    };
    G = beat(0);
    ok(G.mode === 'clear' && G.stars >= 1 && ev(G, 'clear').length === 1, 'beating the boss clears the district with stars');
    const score = G.score;
    ok(Gm.nextDistrict(G) && G.district === 1 && G.mode === 'run' && G.score === score && G.dist === 0, 'the next district starts, keeping the score');
    G = beat(4);
    ok(G.mode === 'won' && ev(G, 'win').length === 1, 'beating the last boss wins the game');
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, d, secs) => { const G = Gm.newGame(seed, d); const b = Bt.makeBot({ seed }); run(G, (g) => { g.events.length = 0; return Bt.botInput(g, b); }, secs); return G; };
    const a = play(42, 1, 25), b = play(42, 1, 25);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and inputs, same game');
    ok(JSON.stringify(Gm.serialize(a)) !== JSON.stringify(Gm.serialize(play(43, 1, 25))), 'another seed, another road');
    for (const [label, d, warp] of [['mid-run', 2, 0], ['mid-boss', 0, DISTRICTS[0].length - 0.2]]) {
        const G = Gm.newGame(7, d);
        G.dist = warp;
        const bot = Bt.makeBot({ seed: 7 });
        run(G, (g) => { g.events.length = 0; return Bt.botInput(g, bot); }, warp ? 8 : 12);
        const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        const b1 = Bt.makeBot({ seed: 7 }), b2 = Bt.makeBot({ seed: 7 });
        b1.s = b2.s = bot.s; b1.lane = b2.lane = bot.lane;
        run(G, (g) => { g.events.length = 0; return Bt.botInput(g, b1); }, 10);
        run(copy, (g) => { g.events.length = 0; return Bt.botInput(g, b2); }, 10);
        ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), `a save round trip ${label} plays on identically`);
    }
    let threw = 0;
    for (const bad of [{ v: 999 }, null, { v: 1 }]) { try { Gm.deserialize(bad); } catch { threw++; } }
    ok(threw === 3, 'an unknown or broken save is rejected, not half-loaded');
}

if (want('levels')) {
    section('levels');
    for (let d = 0; d < DISTRICTS.length; d++) {
        let bad = 0, rows = 0, boxes = 0, housesL = 0, housesR = 0, orders = 0;
        for (let s = 1; s <= 12; s++) {
            const G = Gm.newGame(s * 13, d);
            run(G, NONE, 0.05);
            // generate the whole district by moving the camera along without playing
            for (let z = 0; z < DISTRICTS[d].length; z += 100) { G.dist = z; G.hearts = 99; Gm.step(G, NONE, DT); }
            const rowsByZ = new Map();
            for (const h of G.hazards) { const k = Math.round(h.z); if (!rowsByZ.has(k)) rowsByZ.set(k, []); rowsByZ.get(k).push(h); }
            for (const [, hs] of rowsByZ) {
                rows++;
                const tall = hs.filter((h) => !C.KINDS[h.kind].low).map((h) => h.x);
                if (new Set(tall).size >= 3) bad++;
            }
            boxes += G.pickups.filter((q) => q.kind === 'box').length;
            housesL += G.houses.filter((h) => h.side < 0).length;
            housesR += G.houses.filter((h) => h.side > 0).length;
            orders += G.houses.filter((h) => h.want).length;
        }
        ok(bad === 0, `${DISTRICTS[d].short}: no row is walled off with tall obstacles (${rows} rows)`);
        ok(boxes > 12 && housesL > 12 && housesR > 12, `${DISTRICTS[d].short}: pizza stacks and houses on both sides appear (${boxes} stacks, ${housesL}/${housesR} houses)`);
    }
}

if (want('bot')) {
    section('bot');
    const table = [];
    for (let d = 0; d < DISTRICTS.length; d++) {
        for (const skill of [1, 0.3]) {
            let clear = 0, deliv = 0, crash = 0, secs = 0, stars = 0, bad = null;
            for (let s = 1; s <= SEEDS; s++) {
                const G = Gm.newGame(s * 31 + d, d);
                const bot = Bt.makeBot({ skill, seed: s });
                let t = 0;
                while (G.mode !== 'clear' && G.mode !== 'dead' && G.mode !== 'won' && t < 240) {
                    Gm.step(G, Bt.botInput(G, bot), DT);
                    G.events.length = 0;
                    t += DT;
                    const p = G.p;
                    if (!Number.isFinite(p.x) || !Number.isFinite(p.h) || !Number.isFinite(G.dist) || !Number.isFinite(G.score)) bad = 'non-finite number';
                    else if (Math.abs(p.x) > C.ROAD.half + 1e-6) bad = 'off the road';
                    else if (p.h < 0) bad = 'below the road';
                    else if (G.ammo < 0 || G.ammo > C.PLAYER.ammoMax) bad = 'ammo out of range';
                    if (bad) break;
                }
                ok(!bad, `district ${d} seed ${s} skill ${skill}: ${bad || 'invariants hold'}`);
                if (G.mode === 'clear' || G.mode === 'won') clear++;
                ok(t < 240, `district ${d} seed ${s} skill ${skill}: the run ends (${t.toFixed(0)}s)`);
                deliv += G.delivered; crash += G.crashes; secs += t; stars += G.stars;
            }
            table.push({ d, skill, clear: clear / SEEDS, deliv: deliv / SEEDS, crash: crash / SEEDS, secs: secs / SEEDS, stars: stars / SEEDS });
        }
    }
    for (const r of table) console.log(`  ${DISTRICTS[r.d].short.padEnd(10)} skill ${String(r.skill).padEnd(3)}  clear ${(r.clear * 100).toFixed(0).padStart(3)}%  delivered ${r.deliv.toFixed(1).padStart(5)}/${DISTRICTS[r.d].quota}  crashes ${r.crash.toFixed(1)}  ${r.secs.toFixed(0)}s  stars ${r.stars.toFixed(1)}`);
    const avg = (skill, k) => table.filter((r) => r.skill === skill).reduce((a, r) => a + r[k], 0) / DISTRICTS.length;
    ok(avg(1, 'clear') >= 0.8, `a good bot clears most districts (${(avg(1, 'clear') * 100).toFixed(0)}%)`);
    ok(avg(0.3, 'clear') < avg(1, 'clear') - 0.25, 'a reckless bot clears far fewer: the game can be lost');
    ok(table.filter((r) => r.skill === 1).every((r) => r.deliv >= DISTRICTS[r.d].quota), 'a good bot meets every district\'s order quota');
    ok(table.filter((r) => r.skill === 1).every((r) => r.secs >= 45), 'a district takes at least 45 seconds to clear');
}

if (want('story')) {
    section('story');
    ok(Story.DISTRICT_INTRO.length === DISTRICTS.length, 'every district has an intro');
    ok(Story.BOSS_TAUNT.length === DISTRICTS.length && Story.CLEAR_LINE.length === DISTRICTS.length, 'every boss has a taunt and a clear line');
    ok(Story.INTRO.length >= 2 && Story.ENDING.length >= 2, 'the story has a beginning and an end');
    const who = new Set([...Story.INTRO, ...Story.DISTRICT_INTRO, ...Story.CLEAR_LINE, ...Story.ENDING].map((l) => l.who));
    ok([...who].every((w) => Story.CAST[w]), 'every speaker is in the cast');
    for (const d of DISTRICTS) ok(d.boss.name && d.boss.hp > 0 && d.quota > 0 && d.look.sun, `${d.short} has all its fields`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
