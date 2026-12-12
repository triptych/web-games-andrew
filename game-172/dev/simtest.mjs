/**
 * simtest.mjs — headless checks of Chrome Dragon Dice's simulation. No browser.
 *
 *   node game-172/dev/simtest.mjs                 # everything but the long balance run
 *   ONLY=purity,dice,physics node game-172/dev/simtest.mjs
 *   SEEDS=6 VERBOSE=1 node game-172/dev/simtest.mjs
 *   SLOW=1 ONLY=balance node game-172/dev/simtest.mjs     # the bot plays 3 hours: the progression bands
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage, Math.random or the clock.
 * 2. dice: the five solids are closed, wound outwards, and numbered like real dice.
 * 3. physics: dropped dice settle and are read right; walls hold; bumpers kick; wells swallow; runes multiply; portals warp.
 * 4. rules: combos, the streak, buying, upgrades, trade-ins, trays, the dragon, offering the hoard, offline gold.
 * 5. determinism: same seed and inputs give the same game; a save round trip mid-roll plays on identically.
 * 6. bot: the bot plays on SEEDS seeds with per-step invariants; a better bot earns more.
 * 7. balance (SLOW=1): the perfect bot's timeline through the trays and the first offering, asserted in bands.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 3);
const want = (name) => (!ONLY.length && name !== 'balance') || ONLY.includes(name) || (name === 'balance' && process.env.SLOW && !ONLY.length);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const D = await import('../js/sim/data.js');
const { SHAPES, DIE_ORDER } = await import('../js/sim/dice.js');
const P = await import('../js/sim/physics.js');
const { evaluate } = await import('../js/sim/score.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { a: false };
const run = (G, inp, secs) => { for (let t = 0; t < secs; t += DT) Gm.step(G, typeof inp === 'function' ? inp(G) : inp, DT); };
const settleAll = (G, secs = 6) => { for (let t = 0; t < secs && G.dice.some((b) => !b.asleep && !b.captured); t += DT) Gm.step(G, NONE, DT); };
/** A game with every tray open and plenty of gold, for testing features. */
function rich(seed = 1, tray = 'velvet') {
    const G = Gm.newGame(seed);
    G.trays = D.TRAYS.map((t) => t.id);
    for (const t of G.trays) G.ench[t] = 0;
    G.gold = 1e30;
    if (tray !== G.tray) Gm.act(G, { t: 'tray', id: tray });
    return G;
}
/** Throw as soon as the dice allow it. */
function throwNow(G) {
    for (let t = 0; t < 20 && !Gm.canThrow(G); t += DT) Gm.step(G, NONE, DT);
    Gm.step(G, { a: true }, DT);
}
/** Throw, then put die 0 exactly where a test wants it. */
function throwAndPlace(G, pos, v = [0, 0, 0], q = [1, 0, 0, 0]) {
    throwNow(G);
    const b = G.dice[0];
    b.pos = [...pos]; b.v = [...v]; b.w = [0, 0, 0]; b.q = [...q];
    return b;
}
function finishRoll(G, secs = 12) {
    for (let t = 0; t < secs && G.phase === 'rolling'; t += DT) Gm.step(G, NONE, DT);
    return G.events.filter((e) => e.type === 'roll').pop();
}

// ======================================================================
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ======================================================================
if (want('dice')) {
    section('dice');
    const want = { d4: [4, 4, 3], d6: [8, 6, 4], d8: [6, 8, 3], d12: [20, 12, 5], d20: [12, 20, 3] };
    for (const t of DIE_ORDER) {
        const S = SHAPES[t];
        const [nv, nf, per] = want[t];
        ok(S.verts.length === nv && S.faces.length === nf && S.faces.every((f) => f.v.length === per), `${t}: ${nv} corners, ${nf} faces of ${per}`);
        let wound = true;
        for (const f of S.faces) {
            const [a, b, c] = f.v.map((i) => S.verts[i]);
            const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            if (n[0] * f.n[0] + n[1] * f.n[1] + n[2] * f.n[2] <= 0) wound = false;
        }
        ok(wound, `${t}: every face wound counter-clockwise from outside`);
        if (S.mode === 'face') {
            const vals = S.faces.map((f) => f.value).sort((a, b) => a - b);
            ok(vals.every((v, i) => v === i + 1), `${t}: faces numbered 1..${S.sides}`);
            ok(S.faces.every((f) => { const o = S.faces.find((g) => g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] < -0.999); return o && o.value + f.value === S.sides + 1; }),
                `${t}: opposite faces add up to ${S.sides + 1}`);
        } else ok(S.vertValues.slice().sort().join() === '1,2,3,4', 'd4: corners numbered 1..4');
    }
}

// ======================================================================
if (want('physics')) {
    section('physics');
    // every face of every die, laid flat face-up, is read as that face
    for (const t of DIE_ORDER) {
        const S = SHAPES[t];
        let right = 0, total = 0;
        const dirs = S.mode === 'vertex' ? S.verts.map((v, i) => ({ n: v.map((c) => c / S.R), value: S.vertValues[i] })) : S.faces.map((f) => ({ n: f.n, value: f.value }));
        for (const d of dirs) {
            // the rotation taking d.n to +y
            const ax = [-d.n[2], 0, d.n[0]], s = Math.hypot(...ax), c = d.n[1];
            const ang = Math.atan2(s, c);
            const q = s < 1e-9 ? (c > 0 ? [1, 0, 0, 0] : [0, 1, 0, 0]) : [Math.cos(ang / 2), ...ax.map((x) => (x / s) * Math.sin(ang / 2))];
            const G = Gm.newGame(5);
            const b = G.dice[0];
            b.type = t; b.q = q; b.pos = [0, S.R + 0.3, 0]; b.v = [0, 0, 0]; b.w = [0, 0, 0];
            settleAll(G);
            total++;
            if (b.asleep && P.readDie(b).value === d.value && P.readDie(b).dot > C.PHYS.settleDot) right++;
        }
        ok(right === total, `${t}: dropped flat on each of ${total} faces, settles and reads that face (${right}/${total})`);
    }

    // a thrown die settles inside the tray within a couple of seconds, on every type
    for (const t of DIE_ORDER) {
        let inside = true, slow = 0;
        for (let s = 1; s <= 12; s++) {
            const G = rich(s);
            G.dice[0].type = t;
            settleAll(G);
            throwNow(G);
            const t0 = G.t;
            const R = finishRoll(G);
            if (!R || G.t - t0 > 5) slow++;
            const b = G.dice[0];
            if (Math.abs(b.pos[0]) > C.TRAY.w / 2 || Math.abs(b.pos[2]) > C.TRAY.d / 2 || b.pos[1] < 0) inside = false;
        }
        ok(inside, `${t}: 12 throws all end inside the tray`);
        ok(slow === 0, `${t}: 12 throws all settle within 5 s (${slow} slow)`);
    }

    // ten dice of mixed kinds: rolls end by themselves, rarely by the timeout
    {
        const G = rich(9);
        G.glob.cap = 6;
        for (let i = 1; i < 10; i++) Gm.act(G, { t: 'buyDie', die: DIE_ORDER[i % 5] });
        settleAll(G, 8);
        let timeouts = 0, rolls = 0, overlap = 0;
        while (rolls < 25) {
            Gm.step(G, { a: true }, DT);
            if (G.phase === 'rolling' && G.rollT > C.PHYS.rollTimeout) timeouts++;
            for (const e of G.events) if (e.type === 'roll') {
                rolls++;
                for (let i = 0; i < G.dice.length; i++) for (let j = i + 1; j < G.dice.length; j++) {
                    const a = G.dice[i], b = G.dice[j];
                    if (a.captured || b.captured) continue;
                    if (Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) < (SHAPES[a.type].ri + SHAPES[b.type].ri) * 0.85) overlap++;
                }
            }
            G.events.length = 0;
        }
        ok(G.dice.length === 10, 'ten dice in the tray');
        ok(timeouts <= 2, `25 rolls of ten dice: at most 2 cut off by the timeout (${timeouts})`);
        ok(overlap === 0, 'no two dice ever end a roll inside each other');
    }

    // bumpers kick and add pips
    {
        const G = rich(2, 'arcade');
        settleAll(G);
        const f = D.TRAY.arcade.feats[0];
        throwAndPlace(G, [f.x - 2.2, 0.6, f.z], [9, 0, 0]);
        const R = finishRoll(G);
        ok(G.events.some((e) => e.type === 'bump'), 'a die run into a bumper is kicked (bump event)');
        ok(R && R.dice[0].pips >= f.pips, `and scores ${f.pips}+ bonus pips (${R && R.dice[0].pips})`);
    }
    // wells swallow a die, which pays its best face times the well
    {
        const G = rich(3, 'grove');
        settleAll(G);
        const f = D.TRAY.grove.feats[0];
        throwAndPlace(G, [f.x, 1.2, f.z]);
        const R = finishRoll(G);
        ok(G.events.some((e) => e.type === 'well'), 'a die dropped over a well falls in (well event)');
        ok(R && R.dice[0].face === 6 && R.dice[0].well === f.mult, `and pays its best face (6) × ${f.mult} (${R && R.dice[0].face} × ${R && R.dice[0].well})`);
        ok(R && R.dice[0].inWell, 'it is marked as down the well');
        throwNow(G);
        ok(!G.dice[0].captured && G.dice[0].pos[1] > 1, 'the next throw brings it back out');
    }
    // a die down a well has left the hand: the combo is read from the dice still on the felt
    {
        const G = rich(5, 'grove');
        G.gold = 1e9;
        Gm.act(G, { t: 'buyDie', die: 'd6' }); Gm.act(G, { t: 'buyDie', die: 'd6' });
        settleAll(G);
        const f = D.TRAY.grove.feats[0];
        throwAndPlace(G, [f.x, 1.2, f.z]);
        const R = finishRoll(G);
        const felt = R ? R.dice.filter((d) => !d.inWell).map((d) => d.face) : [];
        ok(R && R.dice.length === 3 && R.dice[0].inWell && felt.length === 2 && R.combo.id === evaluate(felt).id && !R.allSame,
            `three dice, one down the well: the hand is read from the other two (${felt.join(',')} → ${R && (R.combo.id)})`);
    }
    // a die at rest on a rune is multiplied
    {
        const G = rich(4, 'forge');
        settleAll(G);
        const f = D.TRAY.forge.feats[0];
        throwAndPlace(G, [f.x, 0.9, f.z]);
        const R = finishRoll(G);
        ok(R && R.dice[0].zone === f.mult, `a die resting on an ember rune is worth ×${f.mult} (${R && R.dice[0].zone})`);
    }
    // portals warp a die to their twin and star it
    {
        const G = rich(5, 'void');
        settleAll(G);
        const f = D.TRAY.void.feats[0];
        throwAndPlace(G, [f.x, 0.9, f.z], [0, -1, 0]);
        Gm.step(G, NONE, DT);
        const b = G.dice[0];
        ok(G.events.some((e) => e.type === 'warp'), 'a die over a portal warps (warp event)');
        ok(Math.hypot(b.pos[0] - f.tx, b.pos[2] - f.tz) < 1, 'and comes out at its twin');
        const R = finishRoll(G);
        ok(R && R.dice[0].warp >= f.mult, `and is starred ×${f.mult} (${R && R.dice[0].warp})`);
    }
    // the void's low gravity: a die falls more slowly there
    {
        const fall = (tray) => { const G = rich(6, tray); settleAll(G); const b = throwAndPlace(G, [0, 6, -3]); let t = 0; while (b.pos[1] > 1.5 && t < 5) { Gm.step(G, NONE, DT); t += DT; } return t; };
        ok(fall('void') > fall('velvet') * 1.2, 'dice fall more slowly in the Starfall Void');
    }
    // lucky nudge: a lucky die on a low face tips itself towards a higher one
    {
        let nudges = 0, better = 0;
        for (let s = 1; s <= 30; s++) {
            const G = rich(s);
            G.up.d6.luck = 10;
            settleAll(G);
            throwNow(G);
            const R = finishRoll(G);
            const e = G.events.find((x) => x.type === 'lucky');
            if (e) { nudges++; if (R.dice[0].face > e.from) better++; }
        }
        ok(nudges >= 4, `luck 10 nudges low rolls (${nudges} of 30 throws)`);
        ok(better >= nudges * 0.6, `a nudge usually lands on a better face (${better}/${nudges})`);
    }
}

// ======================================================================
if (want('rules')) {
    section('rules');
    // combos
    const e = (v, l = 0) => evaluate(v, l);
    ok(e([3]).id === 'none' && e([3]).mult === 1, 'one die: no combo');
    ok(e([2, 2]).id === 'pair', 'pair');
    ok(e([2, 2, 5, 5]).id === 'twopair', 'two pair');
    ok(e([4, 4, 4, 1]).id === 'three', 'three of a kind');
    ok(e([1, 2, 3, 4, 6]).id === 'straight4', 'small straight');
    ok(e([3, 3, 3, 5, 5]).id === 'full', 'full house');
    ok(e([2, 3, 4, 5, 6]).id === 'straight5', 'large straight');
    ok(e([6, 6, 6, 6, 1]).id === 'four', 'four of a kind');
    ok(e([1, 2, 3, 4, 5, 6, 7]).id === 'straightN' && e([1, 2, 3, 4, 5, 6, 7]).name === 'Dragon Spine of 7', 'a run of 7 is a Dragon Spine of 7');
    ok(e([5, 5, 5, 5, 5, 1]).id === 'five', 'five of a kind');
    ok(e([2, 2, 2, 2, 2, 2, 2]).id === 'many' && e([2, 2, 2, 2, 2, 2, 2]).name === '7 of a Kind', 'seven alike: 7 of a Kind');
    ok(e([4, 4, 4]).allSame && e([4, 4, 4]).allMult === D.ALL_SAME.per * 3, 'three alike: Chrome Hoard on top');
    ok(!e([4, 4]).allSame, 'two alike is just a pair');
    ok(e([3, 3, 3, 5, 5]).mult > e([1, 2, 3, 4, 6]).mult, 'a full house outranks a small straight');
    ok(e([2, 2], 4).mult > e([2, 2], 0).mult && Math.abs(e([2, 2], 4).mult - (1 + 0.5 * 1.6)) < 1e-9, 'Card Sharp scales the bonus part of a combo');

    // a roll's gold: faces × die value × combo × streak × the global multiplier
    {
        const G = rich(11);
        G.gold = 0;
        settleAll(G);
        throwNow(G);
        const R = finishRoll(G);
        const d = R.dice[0];
        ok(Math.abs(R.gain - d.face * R.streakMult * R.gm) < 1e-6, 'one d6 on velvet pays its face × streak × global');
        ok(G.gold === R.gain && G.lifetime === R.gain && G.rolls === 1, 'gold, lifetime and rolls go up');
        ok(G.trophies.first, 'the First Throw trophy');
    }
    // the hot streak: rolls above par in a row
    {
        const G = rich(12);
        settleAll(G);
        let hot = 0, okStreak = true;
        for (let i = 0; i < 20; i++) {
            throwNow(G);
            const R = finishRoll(G);
            hot = R.hot ? hot + 1 : 0;
            if (R.streak !== hot) okStreak = false;
            G.events.length = 0;
        }
        ok(okStreak, 'the streak counts rolls above par in a row and resets on a cold one');
    }
    // buying dice and upgrades
    {
        const G = Gm.newGame(13);
        G.gold = D.dieCost('d6', 1);
        ok(Gm.costOf(G, { t: 'buyDie', die: 'd6' }) === D.dieCost('d6', 1), 'a second d6 costs dieCost(d6, 1)');
        ok(Gm.act(G, { t: 'buyDie', die: 'd6' }) && G.dice.length === 2 && G.owned.d6 === 2 && G.gold === 0, 'buying a die adds it to the tray');
        ok(!Gm.act(G, { t: 'buyDie', die: 'd6' }), 'not without the gold');
        ok(!Number.isFinite(Gm.costOf(G, { t: 'buyDie', die: 'd8' })), 'a d8 is not for sale before the Wishing Well Grove');
        G.gold = 1e9;
        ok(Gm.act(G, { t: 'val', die: 'd6' }) && G.up.d6.val === 1, 'a value level');
        ok(D.valMult(G.up.d6.val) === 2, 'level 1 doubles a die’s worth');
        G.up.d6.val = D.MAX_LVL.val;
        ok(!Gm.act(G, { t: 'val', die: 'd6' }), 'value stops at the cap');
        while (G.dice.length < Gm.capacity(G)) Gm.act(G, { t: 'buyDie', die: 'd6' });
        ok(!Number.isFinite(Gm.costOf(G, { t: 'buyDie', die: 'd6' })), 'a full tray takes no more of the same die');
        G.trays.push('arcade', 'grove'); G.ench.arcade = 0; G.ench.grove = 0;
        G.gold = 1e12;
        const n = G.dice.length;
        ok(Gm.act(G, { t: 'buyDie', die: 'd8' }) && G.dice.length === n && G.owned.d8 === 1 && G.owned.d6 === n - 1, 'a full tray trades in a d6 for a d8');
        ok(Gm.act(G, { t: 'glob', id: 'cap' }) && Gm.capacity(G) === C.BASE_CAPACITY + 1, 'Bigger Tray adds room');
        ok(Gm.act(G, { t: 'glob', id: 'auto' }) && G.glob.auto === 1, 'the Dragonling Thrower');
        ok(Gm.act(G, { t: 'buySkin', skin: 'candy' }) && Gm.act(G, { t: 'skin', die: 'd6', skin: 'candy' }) && G.up.d6.skin === 'candy', 'buy a finish and paint the d6s with it');
        ok(!Gm.act(G, { t: 'skin', die: 'd6', skin: 'holo' }), 'not a finish you don’t own');
        ok(Gm.unlockedDice(G).includes('d8') && !Gm.unlockedDice(G).includes('d20'), 'die types open with the trays');
    }
    // the auto-thrower throws by itself
    {
        const G = rich(14);
        G.glob.auto = 1;
        settleAll(G);
        run(G, NONE, D.autoDelay(1) + 0.2);
        ok(G.events.some((x) => x.type === 'throw'), `the Dragonling Thrower throws after ${D.autoDelay(1).toFixed(1)} s`);
        ok(D.autoDelay(15) < D.autoDelay(2) && D.autoDelay(30) >= C.ROLL.autoMin, 'it gets faster with levels, down to a floor');
    }
    // trays
    {
        const G = Gm.newGame(15);
        G.gold = 1e30;
        ok(!Gm.act(G, { t: 'buyTray', id: 'grove' }), 'trays open in order');
        ok(Gm.act(G, { t: 'buyTray', id: 'arcade' }) && G.tray === 'arcade', 'buying a tray moves the dice into it');
        const m = Gm.globalMult(G);
        ok(Gm.act(G, { t: 'enchant', id: 'arcade' }) && Gm.globalMult(G) > m, 'enchanting a tray raises its multiplier');
        ok(Gm.featsOf(G)[0].pips > D.TRAY.arcade.feats[0].pips, 'and its features');
        ok(Gm.act(G, { t: 'tray', id: 'velvet' }) && G.tray === 'velvet', 'you can go back to an open tray');
    }
    // the dragon
    {
        const G = rich(16);
        G.trophies.fire = G.trophies.trays = 1;   // so the trophies a tap checks don't move the multiplier
        run(G, NONE, C.DRAGON.first + 0.1);
        ok(G.dragon.state === 'awake' && G.events.some((x) => x.type === 'dragonWake'), `the dragon wakes after ${C.DRAGON.first} s`);
        const m = Gm.globalMult(G);
        ok(Gm.act(G, { t: 'dragon' }) && Math.abs(Gm.globalMult(G) / m - C.DRAGON.fireMult) < 1e-9, 'tapping him brings dragonfire: gold × 3');
        run(G, NONE, C.DRAGON.fire + 0.1);
        ok(G.dragon.fire === 0 && Math.abs(Gm.globalMult(G) / m - 1) < 1e-9, 'for 30 s');
        const H = rich(17);
        run(H, NONE, C.DRAGON.first + C.DRAGON.awake + 0.2);
        ok(H.dragon.state === 'sleep' && H.events.some((x) => x.type === 'dragonSleep'), 'left alone, he goes back to sleep');
        ok(!Gm.act(H, { t: 'dragon' }), 'and a sleeping dragon cannot be tapped');
    }
    // offering the hoard
    {
        const G = rich(18);
        settleAll(G);
        G.lifetime = 1e11;
        ok(D.scalesFor(G.lifetime) === 0 && !Gm.act(G, { t: 'prestige' }), 'nothing to offer below 10^12');
        G.lifetime = 1e14;
        G.trophies.first = 1;
        ok(Gm.act(G, { t: 'prestige' }) && G.scales === 9 && G.gold === 5000 && G.dice.length === 1, '10^14 gives 9 scales and a fresh hoard (with the 5-scale blessing of 5000 gold)');
        ok(G.trophies.first && G.trophies.scales, 'trophies are kept, and one is won');
        ok(G.glob.auto === 1, 'blessing: a Dragonling Thrower to start with');
        ok(Math.abs(Gm.globalMult(G) / (1 + 0.02 * Gm.trophyCount(G)) - (1 + D.PRESTIGE.each * 9)) < 1e-9, 'each scale adds 20% to all gold');
        ok(D.scalesFor(1e12) === 1 && D.scalesFor(1e13) === 4 && D.scalesFor(1e19) === 64, 'scales: 1 at 10^12, 4 at 10^13, 64 at 10^19');
    }
    // offline gold
    {
        const G = rich(19);
        G.gold = 0; G.rate = 100;
        ok(Gm.offline(G, 3600) === 0, 'no offline gold without the Dragonling Thrower');
        G.glob.auto = 1;
        ok(Math.abs(Gm.offline(G, 3600) - 100 * 3600 * C.OFFLINE.rate) < 1e-6, 'half the recent rate while away');
        ok(Math.abs(Gm.offline(G, 1e6) - 100 * C.OFFLINE.cap * C.OFFLINE.rate) < 1e-6, 'capped at 8 hours');
        ok(Gm.offline(G, 10) === 0, 'nothing for a minute or less');
    }
    // retire and the unknown
    {
        const G = rich(20);
        Gm.act(G, { t: 'buyDie', die: 'd6' });
        settleAll(G);
        ok(Gm.act(G, { t: 'retire', die: 'd6' }) && G.dice.length === 1, 'a die can be retired');
        ok(!Gm.act(G, { t: 'retire', die: 'd6' }), 'but never the last one');
        ok(!Gm.act(G, { t: 'nonsense' }) && !Gm.act(G, null), 'unknown commands do nothing');
    }
}

// ======================================================================
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => { const G = Gm.newGame(seed); const b = Bt.makeBot(); for (let t = 0; t < secs; t += DT) { const i = Bt.botInput(G, b, DT); for (const c of i.cmds) Gm.act(G, c); Gm.step(G, i, DT); G.events.length = 0; } return G; };
    const a = play(42, 60), b = play(42, 60);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and inputs, same game');
    ok(JSON.stringify(Gm.serialize(play(43, 60))) !== JSON.stringify(Gm.serialize(a)), 'another seed, another game');

    const G = play(7, 40);
    // stop in the middle of a roll
    const b0 = Bt.makeBot();
    while (G.phase !== 'rolling' || G.rollT < 0.4) { const i = Bt.botInput(G, b0, DT); for (const c of i.cmds) Gm.act(G, c); Gm.step(G, i, DT); }
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b1 = Bt.makeBot(), b2 = Bt.makeBot();
    for (const [g, bot] of [[G, b1], [copy, b2]]) for (let t = 0; t < 30; t += DT) { const i = Bt.botInput(g, bot, DT); for (const c of i.cmds) Gm.act(g, c); Gm.step(g, i, DT); g.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip in mid-roll plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

// ======================================================================
function botRun(seed, skill, secs, check) {
    const G = Gm.newGame(seed), bot = Bt.makeBot({ skill });
    let bad = null;
    for (let t = 0; t < secs; t += DT) {
        const i = Bt.botInput(G, bot, DT);
        for (const c of i.cmds) Gm.act(G, c);
        Gm.step(G, i, DT);
        G.events.length = 0;
        if (check && !bad) {
            if (!(G.gold >= 0) || !Number.isFinite(G.gold)) bad = `gold ${G.gold}`;
            for (const b of G.dice) {
                if (!b.pos.every(Number.isFinite) || !b.q.every(Number.isFinite)) bad = 'non-finite die';
                else if (!b.captured && (Math.abs(b.pos[0]) > C.TRAY.w / 2 + 0.5 || Math.abs(b.pos[2]) > C.TRAY.d / 2 + 0.5 || b.pos[1] > C.TRAY.ceil + 1)) bad = `die outside the tray at ${b.pos.map((x) => x.toFixed(1))}`;
            }
            if (G.dice.length > Gm.capacity(G)) bad = 'more dice than room';
        }
    }
    return { G, bad };
}

if (want('bot')) {
    section('bot');
    const rows = [];
    for (let s = 1; s <= SEEDS; s++) {
        for (const skill of [1, 0.4]) {
            const { G, bad } = botRun(s * 7919, skill, 8 * 60, true);
            ok(!bad, `seed ${s} skill ${skill}: ${bad || 'invariants hold for 8 minutes'}`);
            rows.push({ seed: s, skill, life: G.lifetime, tray: G.tray, dice: G.dice.length, rolls: G.rolls });
        }
    }
    const med = (k) => rows.filter((r) => r.skill === k).map((r) => r.life).sort((a, b) => a - b)[Math.floor(SEEDS / 2)];
    ok(med(1) > med(0.4) * 5, `the perfect bot earns far more than a casual one (${med(1).toExponential(1)} vs ${med(0.4).toExponential(1)})`);
    ok(rows.filter((r) => r.skill === 1).every((r) => r.tray !== 'velvet'), 'the perfect bot leaves the Velvet Hoard within 8 minutes');
    ok(rows.filter((r) => r.skill === 0.4).every((r) => r.rolls >= 40), 'a casual player still rolls (40+ times in 8 minutes)');
    console.log('  8 min:', rows.map((r) => `s${r.seed}/${r.skill}: ${r.life.toExponential(1)} ${r.tray} ${r.dice}d ${r.rolls}r`).join(' · '));
}

// ======================================================================
if (want('balance')) {
    section('balance (the perfect bot, 3 hours)');
    const G = Gm.newGame(1), bot = Bt.makeBot({ skill: 1 });
    const when = {};
    for (let t = 0; t < 3 * 3600; t += DT) {
        const i = Bt.botInput(G, bot, DT);
        for (const c of i.cmds) {
            if (!Gm.act(G, c)) continue;
            const key = c.t === 'buyTray' ? c.id : c.t === 'prestige' ? 'P' + G.prestiges : null;
            if (key && !(key in when)) when[key] = G.t / 60;
        }
        Gm.step(G, i, DT);
        G.events.length = 0;
    }
    console.log('  minutes:', Object.entries(when).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · '));
    const band = (k, lo, hi) => ok(when[k] >= lo && when[k] <= hi, `${k} at ${when[k] ? when[k].toFixed(1) : 'never'} min (band ${lo}–${hi})`);
    band('arcade', 0.5, 4);
    band('grove', 3, 15);
    band('forge', 8, 35);
    band('cavern', 20, 90);
    band('P1', 40, 130);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
