/**
 * simtest.mjs — headless checks of Lanterns of the Deepwood's simulation. No browser.
 *
 *   node game-166/dev/simtest.mjs            # everything (about a minute)
 *   ONLY=purity,rules node game-166/dev/simtest.mjs
 *   SEEDS=60 VERBOSE=1 node game-166/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the
 *    clock, and never import the view, the UI or the audio.
 * 2. rules: walking, the three-hit combo, the dash and its i-frames, the charged leap and the chasm
 *    fall, telegraphed foe attacks, death and what it costs, loot rarities and affixes, and the
 *    village actions (potions, stalls, beacons, skills, gear).
 *    A sleeping guardian can't be hurt, and a floor without its guardian always opens its stairs.
 * 3. determinism: the same seed and inputs give the same game; a save round trip mid-run plays on
 *    identically; an unknown save version is refused.
 * 4. generation: SEEDS seeds × six floors: every floor connected, every relic island leap-reachable
 *    and its chest clear, boss arenas gated, spawns and chests on open floor.
 * 5. bot: the bot ladder plays whole campaigns (village and Deepwood) with per-step invariants and
 *    prints the balance table; the asserted ranges are the design targets in game-plan.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 30);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const D = await import('../js/sim/dungeon.js');
const Cb = await import('../js/sim/combat.js');
const L = await import('../js/sim/loot.js');
const Dt = await import('../js/sim/data.js');
const Qs = await import('../js/sim/quests.js');
const Pa = await import('../js/sim/path.js');
const { makeRng } = await import('../js/rng.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { x: 0, y: 0 };
/** Run `secs` of game time; inp may be a function of (G, t). Returns every event seen. */
const run = (G, inp, secs) => {
    const ev = [];
    for (let t = 0; t < secs; t += DT) {
        Gm.step(G, typeof inp === 'function' ? inp(G, t) : inp, DT);
        ev.push(...G.events); G.events.length = 0;
    }
    return ev;
};
const count = (ev, type) => ev.filter((e) => e.type === type).length;

/** A fresh run with no foes, the hero standing in the most open spot of the start room. */
function arena(seed = 1) {
    const G = Gm.newGame(seed);
    Gm.startRun(G, 1);
    G.events.length = 0;
    const R = G.run, m = R.map;
    R.foes = [];
    // the floor tile with the most open floor around it (a 7×7 box)
    let best = null, bs = -1;
    for (let y = 2; y < D.H - 2; y++) for (let x = 2; x < D.W - 2; x++) {
        if (D.tileAt(m, x, y) !== D.T.FLOOR) continue;
        let n = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) n += D.tileAt(m, x + dx, y + dy) === D.T.FLOOR ? 1 : 0;
        if (n > bs) { bs = n; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    // clear a 13×9 field around it so the tests have room
    for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) {
        const tx = (best.x | 0) + x, ty = (best.y | 0) + y;
        if (tx > 0 && ty > 0 && tx < D.W - 1 && ty < D.H - 1) m.tiles[D.idx(tx, ty)] = D.T.FLOOR;
    }
    m.props = m.props.filter((p) => Math.abs(p.x - best.x) > 7 || Math.abs(p.y - best.y) > 5);
    m.chests = []; m.posts = []; m.stairs = null; m.waystone = null; m.homestone = null;
    Object.assign(G.p, { x: best.x, y: best.y, face: 0, safe: { x: best.x, y: best.y } });
    return G;
}
function dummy(G, kind, dx, dy, hp = 9999) {
    const f = Cb.makeFoe(G, kind, G.p.x + dx, G.p.y + dy, 0);
    f.hp = f.maxHp = hp;
    f.st = 'stun'; f.stT = 999; f.aware = true;   // stands still and takes hits
    G.run.foes.push(f);
    return f;
}

// ------------------------------------------------------------------ 1. purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame|new Audio/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ 2. rules
if (want('rules')) {
    section('rules');
    {   // a new game, and setting out
        const G = Gm.newGame(1);
        ok(G.scene === 'village' && G.meta.gold > 0 && G.meta.equip.blade && G.meta.equip.focus, 'a new game starts in Oakhaven with a blade, a focus and some gold');
        ok(Gm.startRun(G, 3).ok && G.run.depth === 1, 'you cannot start deeper than you have earned');
        ok(D.tileAt(G.run.map, G.p.x, G.p.y) === D.T.FLOOR, 'the hero arrives on open floor');
        ok(!Gm.startRun(G, 1).ok, 'a run cannot start while one is going');
    }
    {   // walking
        const G = arena(2), x0 = G.p.x;
        run(G, { x: 1, y: 0 }, 0.3);
        const want = C.PLAYER.speed * G.st.speedMul * 0.3;
        ok(Math.abs(G.p.x - x0 - want) < 0.08, `walks right at PLAYER.speed (${(G.p.x - x0).toFixed(2)} vs ${want.toFixed(2)})`);
        run(G, { x: 1, y: 0 }, 6);
        ok(D.tileAt(G.run.map, G.p.x + C.PLAYER.radius - 0.01, G.p.y) !== D.T.WALL, 'stops at a wall instead of entering it');
    }
    {   // the combo: three swings, the third a 360° spin; then a rest; an idle window resets it
        const G = arena(3);
        const f = dummy(G, 'goblin', 1.0, 0);
        const ev = [];
        for (let k = 0; k < 3; k++) { ev.push(...run(G, { x: 0, y: 0, atk: true }, DT)); ev.push(...run(G, NONE, COMBOWAIT(k))); }
        const sw = ev.filter((e) => e.type === 'swing').map((e) => e.i);
        ok(sw.join() === '0,1,2', `three presses in rhythm make the 0-1-2 combo (${sw.join()})`);
        ok(count(ev, 'spin') === 1, 'the finisher is a spin');
        ok(f.hp < 9999, 'the swings hurt the foe in front');
        const behind = dummy(G, 'goblin', -1.0, 0);
        G.p.combo = 1; G.p.window = 0.3; G.p.face = 0;
        G.p.rest = 0;
        const ev2 = run(G, { x: 0, y: 0, atk: true }, DT);
        ok(ev2.some((e) => e.type === 'spin') && behind.hp < 9999, 'the spin hits a foe behind you too');
        run(G, NONE, 1.5);
        const ev3 = run(G, { x: 0, y: 0, atk: true }, DT);
        ok(ev3.find((e) => e.type === 'swing')?.i === 0, 'after a pause the combo starts again from the first swing');
        // the hit is assisted toward a foe slightly off the stick's direction
        const H = arena(4);
        const g = dummy(H, 'slime', 0.9, 0.9);
        H.p.face = 0;
        run(H, { x: 0, y: 0, atk: true }, 0.25);
        ok(g.hp < 9999, 'a swing turns to meet a foe within the aim assist');
    }
    {   // dash: fast, brief i-frames, a cooldown
        const G = arena(5), x0 = G.p.x;
        const ev = run(G, (g, t) => ({ x: 1, y: 0, dash: t < DT / 2, dashHeld: t < DT / 2 }), 0.05);
        ok(count(ev, 'dash') === 1 && G.p.inv > 0, 'a tap dashes, with invulnerability');
        run(G, { x: 0, y: 0 }, C.DASH.time);
        const moved = G.p.x - x0;
        ok(moved > C.DASH.speed * C.DASH.time * 0.8, `the dash covers ground (${moved.toFixed(2)})`);
        const hp = G.p.hp;
        G.p.inv = 0.2;
        Cb.hurtPlayer(G, 30, { x: G.p.x + 1, y: G.p.y });
        ok(G.p.hp === hp, 'no damage during i-frames');
        const ev2 = run(G, { x: 1, y: 0, dash: true, dashHeld: false }, DT);
        ok(count(ev2, 'dash') === 0, 'no second dash while cooling down');
    }
    {   // the charged leap: hold, release, fly, land with a shockwave
        const G = arena(6), x0 = G.p.x;
        const f = dummy(G, 'slime', 4.6, 0);
        G.p.dashCd = 0.1;   // (a press off cooldown dashes first, then the hold charges)
        const hold = C.DASH.leapMin + C.DASH.chargeMax + 0.05;
        // a slight tilt aims the leap without walking while charging
        const ev = run(G, (g, t) => ({ x: 0.01, y: 0, dash: t < DT / 2, dashHeld: t < hold }), hold + 0.8);
        ok(count(ev, 'charge') === 1 && count(ev, 'leap') === 1 && count(ev, 'land') === 1, 'holding charges a leap; releasing jumps and lands');
        const leapt = G.p.x - x0;
        ok(leapt > C.DASH.leapMaxDist * 0.9, `a full charge leaps the full distance (${leapt.toFixed(2)})`);
        ok(f.hp < 9999, 'the landing shockwave hurts what is under it');
    }
    {   // a chasm is a wall to walkers and a fall to bad leapers
        const G = arena(7), m = G.run.map;
        const cx = (G.p.x | 0) + 2;
        for (let y = -4; y <= 4; y++) for (const x of [cx, cx + 1, cx + 2, cx + 3]) m.tiles[D.idx(x, (G.p.y | 0) + y)] = D.T.CHASM;
        run(G, { x: 1, y: 0 }, 1.5);
        ok(G.p.x < cx, 'walking stops at the chasm edge');
        const hp = G.p.hp;
        const ev = run(G, (g, t) => ({ x: 1, y: 0, dash: t < DT / 2, dashHeld: t < C.DASH.leapMin + 0.05 }), 1.2);
        ok(count(ev, 'fall') === 1 && G.p.x < cx && G.p.hp < hp, 'a short leap into the chasm drops you back on the edge, bruised');
        G.p.dashCd = 0; G.p.inv = 0;
        const ev2 = run(G, (g, t) => ({ x: 1, y: 0, dash: t < DT / 2, dashHeld: t < C.DASH.leapMin + C.DASH.chargeMax }), 1.6);
        ok(count(ev2, 'land') === 1 && G.p.x > cx + 4, 'a full leap clears it');
    }
    {   // spells: mana, auto-aim, elements
        const G = arena(8);
        const f = dummy(G, 'goblin', 5, 1.5);
        const m0 = G.p.mana;
        const ev = run(G, { x: 0, y: 0, cast: true }, DT);
        ok(count(ev, 'cast') === 1 && G.p.mana < m0, 'a cast spends mana');
        run(G, NONE, 1);
        ok(f.hp < 9999, 'a bolt auto-aims at a foe off to the side');
        G.p.mana = 0;
        const ev2 = run(G, { x: 0, y: 0, cast: true }, DT);
        ok(count(ev2, 'cast') === 0 && count(ev2, 'nomana') === 1, 'no mana, no spell');
    }
    {   // spells break pots and crates: the one they hit, and a fireball's blast those around it
        const broke = (el, place) => {
            const G = arena(10);
            const p = G.p, m = G.run.map;
            G.st.elements = ['fire', 'frost', 'spark']; p.el = ['fire', 'frost', 'spark'].indexOf(el);
            for (const [dx, dy] of place) {
                const x = (p.x | 0) + dx + 0.5, y = (p.y | 0) + dy + 0.5;
                m.tiles[D.idx(x | 0, y | 0)] = D.T.BLOCK;
                m.props.push({ kind: dx % 2 ? 'pot' : 'crate', x, y, solid: true, hp: 1 });
            }
            const ev = run(G, (g, t) => ({ x: 0, y: 0, cast: t < DT, aim: 0 }), 1.5);
            return count(ev, 'break');
        };
        ok(broke('fire', [[3, 0]]) === 1 && broke('frost', [[3, 0]]) === 1 && broke('spark', [[3, 0]]) === 1, 'a fire, frost or spark bolt smashes the pot or crate it hits');
        ok(broke('fire', [[3, 0], [3, 1], [3, -1]]) === 3 && broke('frost', [[3, 0], [3, 1], [3, -1]]) === 1, "a fireball's blast smashes the pots and crates beside it too; frost only the one it hits");
    }
    {   // a fireball: one impact, then a 3 s burn of six small ticks that don't flash the foe, then nothing
        const G = arena(9);
        const f = dummy(G, 'beetle', 3, 0);
        const ev = run(G, (g, t) => ({ x: 0, y: 0, cast: t < DT, aim: 0 }), 8);
        const hits = ev.filter((e) => e.type === 'hit');
        const ticks = hits.filter((e) => e.el === 'burn');
        ok(hits.length === 7 && hits[0].el === 'fire' && ticks.length === 6 && ticks.every((e) => e.n < hits[0].n) && f.burn <= 0,
            `a fireball hits once, then burns for six small ticks and stops (${hits.map((e) => e.n).join(' ')})`);
        f.flash = 0; f.burn = 1;
        run(G, NONE, 0.6);
        ok(f.flash <= 0, 'a burn tick does not flash the foe as a fresh hit would');
    }
    {   // foes telegraph every attack
        let fair = 0, hits = 0;
        for (const kind of ['slime', 'goblin', 'slinger', 'beetle', 'hexer']) {
            const G = arena(10);
            G.p.inv = 0;
            const f = Cb.makeFoe(G, kind, G.p.x + 3, G.p.y, 0);
            G.run.foes.push(f);
            f.aware = true; f.st = 'chase';
            let lastTel = -9;
            for (let t = 0; t < 8; t += DT) {
                Gm.step(G, NONE, DT);
                if (G.run.foes.some((o) => o.tels?.some((x) => x.t < x.T || x.t > 0))) lastTel = t;
                if (G.run.shots.some((s) => s.from === 'e')) lastTel = Math.max(lastTel, t - 0.01);
                if (G.events.some((e) => e.type === 'hurt')) { hits++; if (t - lastTel < 1.6) fair++; }
                G.events.length = 0;
                if (G.scene !== 'dungeon') break;
            }
        }
        ok(hits > 0 && fair === hits, `every hit taken was telegraphed first (${fair}/${hits})`);
        const G = arena(11);
        const f = Cb.makeFoe(G, 'goblin', G.p.x - 4, G.p.y, 0);
        f.face = Math.PI; f.st = 'idle'; f.stT = 99;
        G.run.foes.push(f);
        run(G, NONE, 1);
        ok(!f.aware, 'a foe looking away does not see you');
        f.face = 0;
        run(G, NONE, 1);
        ok(f.aware, 'a foe facing you inside its vision cone does');
    }
    {   // death sends you home with half of what you carried
        const G = arena(12);
        G.run.carried.gold = 101; G.run.carried.moss = 7;
        const gold0 = G.meta.gold;
        G.p.hp = 1; G.p.inv = 0;
        Cb.hurtPlayer(G, 999, { x: G.p.x + 1, y: G.p.y });
        const ev = run(G, NONE, 0.2);
        ok(G.scene === 'village' && count(ev, 'death') === 1 && G.meta.deaths === 1, 'falling in battle returns you to Oakhaven');
        ok(G.meta.gold === gold0 + 50 && G.meta.mats.moss === 3, 'and you keep half of what you carried');
    }
    {   // loot
        const G = Gm.newGame(13), rng = makeRng(99);
        const tally = { common: 0, enchanted: 0, relic: 0 };
        let badAffix = 0, relicPower = 0, finite = true;
        for (let k = 0; k < 3000; k++) {
            const rarity = L.rollRarity(rng, 0, 1, 3);
            tally[rarity]++;
            const it = L.rollItem(G, rng, { ilvl: 1 + (k % 12), rarity });
            const n = Object.keys(it.affixes).length;
            if (rarity === 'common' && n > 1) badAffix++;
            if (rarity === 'relic' && Object.keys(it.affixes).some((a) => Dt.AFFIXES[a].relic)) relicPower++;
            for (const a in it.affixes) if (!Dt.AFFIX_SLOTS[it.slot].includes(a) && !Dt.AFFIXES[a].relic) badAffix++;
            if (!Number.isFinite(L.itemScore(it))) finite = false;
        }
        ok(tally.common > tally.enchanted && tally.enchanted > tally.relic && tally.relic > 0, `rarities are graded (${JSON.stringify(tally)})`);
        ok(relicPower === tally.relic, 'every Relic carries a relic power');
        ok(badAffix === 0, 'affixes only roll where they belong');
        ok(finite, 'every item has a finite score');
        const st = L.heroStats(G.meta);
        ok(['maxHp', 'maxMana', 'wdmg', 'sdmg', 'speedMul', 'light'].every((k) => Number.isFinite(st[k]) && st[k] > 0), 'derived hero stats are finite');
    }
    {   // click-to-move paths (js/sim/path.js) and the aim angle the mouse sends
        const G = Gm.newGame(21);
        Gm.startRun(G, 1);
        const R = G.run, m = R.map, p = G.p;
        // reveal the whole floor, then ask for the way to the stairs
        R.seen.fill(1);
        const P = Pa.findPath(G, m.stairs.x, m.stairs.y);
        let steps = true, walk = true, prev = { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 };
        for (const q of P.pts.slice(0, -1)) {
            const dx = Math.abs(Math.floor(q.x) - Math.floor(prev.x)), dy = Math.abs(Math.floor(q.y) - Math.floor(prev.y));
            if (dx > 1 || dy > 1) steps = false;
            if (D.tileAt(m, q.x, q.y) !== D.T.FLOOR) walk = false;
            prev = q;
        }
        ok(P.pts.length > 5 && steps && walk, 'a path to the stairs steps tile to tile over floor');
        const end = P.pts[P.pts.length - 1];
        ok(Math.hypot(end.x - m.stairs.x, end.y - m.stairs.y) < 1.2, 'and ends at the stairs');
        // only what has been seen: in the dark the path stops at the nearest known tile
        R.seen.fill(0);
        for (let y = Math.floor(p.y) - 2; y <= Math.floor(p.y) + 2; y++) for (let x = Math.floor(p.x) - 2; x <= Math.floor(p.x) + 2; x++) R.seen[D.idx(x, y)] = 1;
        const Q = Pa.findPath(G, m.stairs.x, m.stairs.y);
        ok(!Q.exact && Q.pts.every((q) => Math.abs(q.x - p.x) < 3 && Math.abs(q.y - p.y) < 3), 'a path never goes through tiles the player has not seen');
        ok(Pa.clearWalk(m, p.x, p.y, p.x, p.y) && !Pa.clearWalk(m, 0.5, 0.5, 5.5, 0.5), 'clearWalk is clear on the spot and blocked through walls');
        // aim: an attack or a spell with an angle turns Wick to it first
        const A = arena(22);
        A.p.face = 0;
        Gm.step(A, { x: 0, y: 0, atk: true, aim: Math.PI / 2 }, C.STEP);
        ok(Math.abs(A.p.face - Math.PI / 2) < 0.01 || A.events.some((e) => e.type === 'swing' && Math.abs(e.ang - Math.PI / 2) < 1.2), 'an aimed swing faces the aim');
        const B = arena(23);
        B.p.face = 0;
        Gm.step(B, { x: 0, y: 0, cast: true, aim: Math.PI }, C.STEP);
        const cast = B.events.find((e) => e.type === 'cast');
        ok(cast && Math.abs(Math.cos(cast.ang) + 1) < 0.05, 'an aimed spell flies toward the aim');
        const Dd = arena(24);
        Dd.p.face = 0;
        Gm.step(Dd, { x: 0, y: 0, dash: true, aim: -Math.PI / 2 }, C.STEP);
        ok(Math.abs(Dd.p.dashAng + Math.PI / 2) < 0.01, 'an aimed dash goes toward the aim');
    }
    {   // drinking: R picks what suits the moment; a click on a belt slot drinks that one
        const G = arena(43), M = G.meta, p = G.p;
        M.belt = ['red', 'blue', 'red'];
        p.hp = G.st.maxHp * 0.3; p.mana = 0;
        let ev = run(G, (g, t) => ({ ...NONE, drink: t < DT ? 1 : null }), 0.05);
        ok(ev.some((e) => e.type === 'potion' && e.kind === 'blue') && M.belt.join() === 'red,red' && p.mana > G.st.maxMana * 0.9, 'a chosen belt slot is the potion drunk');
        const hp0 = p.hp;
        ev = run(G, (g, t) => ({ ...NONE, potion: t < DT }), 0.05);
        ok(ev.some((e) => e.type === 'potion' && e.kind === 'red') && p.hp > hp0 && M.belt.length === 1, 'R still drinks whichever suits the moment');
        ev = run(G, (g, t) => ({ ...NONE, drink: t < DT ? 5 : null }), 0.05);
        ok(ev.some((e) => e.type === 'potion') && M.belt.length === 0, 'an empty slot number falls back to the best potion');
    }
    {   // leaving a floor asks first: use alone only asks; use + sure (the player's yes) leaves
        const G = arena(41), p = G.p, m = G.run.map;
        m.waystone = { x: p.x + 0.8, y: p.y };
        let ev = run(G, (g, t) => ({ ...NONE, use: t < DT }), 0.1);
        ok(count(ev, 'askLeave') === 1 && ev.find((e) => e.type === 'askLeave').what === 'home' && G.scene === 'dungeon', 'a waystone asks before it takes Wick home');
        ev = run(G, (g, t) => ({ ...NONE, use: t < DT, sure: t < DT }), 0.1);
        ok(G.scene === 'village' && count(ev, 'home') === 1, 'and a yes takes him home');
        const S = arena(42), f0 = S.run.floor, sm = S.run.map;
        sm.waystone = null; sm.homestone = null;
        sm.stairs = { x: S.p.x + 0.8, y: S.p.y };
        ev = run(S, (g, t) => ({ ...NONE, use: t < DT }), 0.1);
        ok(count(ev, 'askLeave') === 1 && S.run.floor === f0, 'the stairs ask too, and stay put without a yes');
        run(S, (g, t) => ({ ...NONE, use: t < DT, sure: t < DT }), 0.1);
        ok(S.run.floor === f0 + 1, 'a yes takes the stairs down');
    }
    {   // the village
        const G = Gm.newGame(14), M = G.meta;
        M.belt = ['red', 'red', 'red'].slice(0, G.st.belt);
        ok(!Gm.act(G, { type: 'buyPotion', kind: 'red' }).ok, 'cannot buy with a full belt');
        {   // giving one back makes room, for half its gold
            const g0 = M.gold, n0 = M.belt.length;
            M.belt[1] = 'blue';
            const back = Gm.act(G, { type: 'returnPotion', i: 1 });
            ok(back.ok && M.belt.length === n0 - 1 && !M.belt.includes('blue') && M.gold === g0 + Math.floor(Dt.POTIONS.blue.cost.gold / 2), 'a potion given back leaves the belt and pays half its gold');
            ok(!Gm.act(G, { type: 'returnPotion', i: 9 }).ok, 'an empty slot cannot be given back');
            ok(Gm.act(G, { type: 'buyPotion', kind: 'red' }).ok === (M.gold >= Dt.POTIONS.red.cost.gold), 'and then there is room to buy');
        }
        M.belt = [];
        M.gold = 0;
        const r = Gm.act(G, { type: 'buyPotion', kind: 'red' });
        ok(!r.ok && M.belt.length === 0, 'cannot buy without the gold');
        M.gold = 5000; Object.assign(M.mats, { moss: 99, cogs: 99, dust: 99, amber: 99 });
        ok(Gm.act(G, { type: 'buyPotion', kind: 'red' }).ok && M.belt.length === 1 && M.gold < 5000, 'buying a potion costs gold and fills the belt');
        ok(!Gm.act(G, { type: 'buyPotion', kind: 'orange' }).ok, 'some brews need an improved apothecary');
        ok(Gm.act(G, { type: 'beacon' }).ok && M.beacons === 1, 'the first beacon needs gold and moss only');
        ok(Gm.act(G, { type: 'beacon' }).ok && !Gm.act(G, { type: 'beacon' }).ok && M.beacons === 2, 'the third beacon needs a Lantern Heart');
        const hp0 = G.st.maxHp;
        ok(Gm.act(G, { type: 'stall', stall: 'apothecary' }).ok && Gm.act(G, { type: 'buyPotion', kind: 'blue' }).ok, 'improving a stall unlocks its wares');
        ok(!Gm.act(G, { type: 'learn', key: 'v1' }).ok, 'no skill points, no skills');
        M.points = 2;
        ok(!Gm.act(G, { type: 'learn', key: 'v2' }).ok, 'a skill needs the one before it');
        ok(Gm.act(G, { type: 'learn', key: 'v1' }).ok && M.points === 1, 'learning spends a point');
        ok(Gm.act(G, { type: 'bless', key: 'vigor' }).ok && G.st.maxHp > hp0, 'a blessing raises a stat for good');
        const it = L.rollItem(G, makeRng(5), { ilvl: 20, rarity: 'relic', slot: 'blade' });
        M.bag.push(it);
        const old = M.equip.blade;
        ok(Gm.act(G, { type: 'equip', id: it.id }).ok && M.equip.blade === it && M.bag.includes(old), 'equipping swaps with what you wore');
        ok(!Gm.act(G, { type: 'unequip', slot: 'blade' }).ok, 'you always keep a blade');
        const g0 = M.gold;
        ok(Gm.act(G, { type: 'salvage', id: old.id }).ok && !M.bag.includes(old) && M.gold >= g0, 'salvaging turns gear into gold and materials');
        ok(Gm.act(G, { type: 'upgrade', id: it.id }).ok && it.up === 1, 'Brun upgrades gear');
        M.hearts = [true, true, true]; M.beacons = 4;
        const ev = []; Gm.act(G, { type: 'beacon' }); ev.push(...G.events);
        ok(M.ended && count(ev, 'ending') === 1, 'the fifth beacon ends the tale');
    }
}

// ------------------------------------------------------------------ 2b. the opening talk and the quests
if (want('rules') || want('quests')) {
    section('quests');
    const ids = Qs.QUESTS.map((q) => q.id);
    ok(new Set(ids).size === ids.length && Qs.QUESTS.every((q) => ['fennick', 'brun', 'pip'].includes(q.who) && q.goal >= 1 && (q.on || q.have) && q.task && q.offer && q.thanks && q.reward),
        `${ids.length} quests, each with a giver, a goal, words and a reward`);
    {
        const G = Gm.newGame(31), M = G.meta;
        ok(!M.intro && M.quest.i === 0 && Qs.currentQuest(G).id === 'firstlight', 'a new game starts before the opening talk, on the first quest');
        ok(Gm.act(G, { type: 'intro' }).ok && M.intro && !Gm.act(G, { type: 'intro' }).ok, 'the opening talk is heard once');
        ok(!Gm.act(G, { type: 'quest' }).ok, 'an unfinished quest cannot be handed in');
    }
    {   // an event quest: light a post in the Deepwood, hand it in at home
        const G = arena(32), M = G.meta, p = G.p;
        G.run.map.posts.push({ x: p.x + 0.8, y: p.y, lit: false });
        const ev = run(G, (g, t) => ({ ...NONE, use: t < DT }), 0.1);
        ok(count(ev, 'post') === 1 && M.quest.ready && count(ev, 'questReady') === 1, 'lighting a lantern post finishes First Light');
        ok(!Gm.act(G, { type: 'quest' }).ok, 'quests are handed in in Oakhaven, not in the Deepwood');
        G.run.pending = 'home'; run(G, NONE, DT * 2);
        ok(!Gm.act(G, { type: 'quest', who: 'brun' }).ok, 'only the quest giver takes it');
        const g0 = M.gold;
        ok(Gm.act(G, { type: 'quest', who: 'pip' }).ok && M.gold === g0 + Qs.QUESTS[0].reward.gold && Qs.currentQuest(G).id === 'practice' && M.quest.n === 0 && !M.quest.ready,
            'handing it in pays the reward and starts the next quest');
    }
    {   // counting kills
        const G = arena(33), M = G.meta;
        M.quest.i = ids.indexOf('practice');
        for (let k = 0; k < 7; k++) dummy(G, 'slime', 1.2, 0, 1);
        run(G, (g, t) => ({ ...NONE, atk: Math.floor(t / 0.3) !== Math.floor((t - DT) / 0.3) }), 6);
        ok(M.quest.n === 7 && !M.quest.ready, `kills count toward Blade Practice (${M.quest.n}/8)`);
        dummy(G, 'slime', 1.2, 0, 1);
        run(G, (g, t) => ({ ...NONE, atk: Math.floor(t / 0.3) !== Math.floor((t - DT) / 0.3) }), 2);
        ok(M.quest.ready && M.quest.n === 8, 'the eighth kill finishes it');
    }
    {   // state quests: met at once, even when the next one is already done
        const G = Gm.newGame(34), M = G.meta;
        M.quest.i = ids.indexOf('hearth');
        M.gold = 5000; Object.assign(M.mats, { moss: 99, cogs: 99, dust: 99, amber: 99 });
        ok(Gm.act(G, { type: 'beacon' }).ok && M.quest.ready, 'lighting the Hearth Beacon finishes its quest');
        Gm.act(G, { type: 'bless', key: 'vigor' });
        ok(Gm.act(G, { type: 'quest' }).ok && Qs.currentQuest(G).id === 'blessing' && M.quest.ready, 'a quest already met by the time it starts is ready at once');
        M.quest.i = ids.indexOf('mist'); M.quest.ready = false; M.quest.n = 0;
        M.hearts = [true, true, true];
        for (let k = 0; k < 4; k++) Gm.act(G, { type: 'beacon' });
        ok(M.ended && M.quest.ready, 'the last beacon finishes the last quest');
        Gm.act(G, { type: 'quest' });
        const b = Qs.currentQuest(G);
        ok(b && b.id === 'bounty-0' && b.who === 'pip' && b.reward.star > 0 && !M.quest.ready, `after the last quest the bounties begin (${b?.name}: ${b?.task})`);
        // bounties never run out: force each one done and hand it in
        const seen = new Set(), givers = [];
        let gold = 0, okAll = true;
        for (let k = 0; k < 60; k++) {
            const q = Qs.currentQuest(G);
            if (!q || !(q.goal >= 1) || !q.task || !q.offer || !q.thanks || !(q.on || q.have) || q.id !== `bounty-${k}`) { okAll = false; break; }
            seen.add(M.quest.b.kind); givers.push(q.who);
            if (q.reward.gold < gold) okAll = false;
            gold = q.reward.gold;
            M.quest.ready = true;
            if (!Gm.act(G, { type: 'quest', who: q.who }).ok) { okAll = false; break; }
        }
        ok(okAll && seen.size === 6 && new Set(givers).size === 3, `sixty bounties in a row, all six kinds from all three villagers, rewards never shrinking (${[...seen].join(', ')})`);
        const before = JSON.stringify(M.quest.b);
        const H = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        ok(JSON.stringify(H.meta.quest.b) === before && Qs.currentQuest(H).task === Qs.currentQuest(G).task, 'a bounty reloads with the same numbers');
    }
    {   // a bounty that counts amounts: Starlight picked up
        const G = Gm.newGame(36), M = G.meta;
        M.ended = true; M.quest.i = Qs.QUESTS.length;
        let k = 0;
        Qs.updateQuests(G, 0);
        while (M.quest.b.kind !== 'starlight' && k++ < 40) { M.quest.ready = true; Gm.act(G, { type: 'quest' }); }
        const q = Qs.currentQuest(G), from = G.events.length;
        G.events.push({ type: 'pickup', what: 'star', n: 3 }, { type: 'pickup', what: 'moss', n: 5 });
        Qs.updateQuests(G, from);
        ok(q.id.startsWith('bounty') && M.quest.b.kind === 'starlight' && M.quest.n === 3, `a Starlight bounty counts each shard (${M.quest.n}/${q.goal})`);
    }
    {   // a save that finished the story before bounties existed gets its first one on load
        const G = Gm.newGame(37), M = G.meta;
        M.ended = true; M.quest.i = Qs.QUESTS.length; delete M.quest.b;
        const d = JSON.parse(JSON.stringify(Gm.serialize(G)));
        delete d.meta.stars; delete d.meta.champs; delete d.meta.mats.star;
        const H = Gm.deserialize(d);
        ok(Qs.currentQuest(H)?.id === 'bounty-0' && H.meta.mats.star === 0 && H.meta.champs === 0, 'a finished 1.4 save loads with its first bounty and no Starlight yet');
    }
    {   // an old save, from before quests, skips what is behind it
        const G = Gm.newGame(35), M = G.meta;
        Object.assign(M, { beacons: 3, deepest: 3, bossBeat: { 1: 1 } });
        const d = JSON.parse(JSON.stringify(Gm.serialize(G)));
        delete d.meta.quest; delete d.meta.intro;
        const H = Gm.deserialize(d);
        ok(H.meta.intro && Qs.currentQuest(H).id === 'heart', `an old save skips the opening talk and the quests behind it (now on ${Qs.currentQuest(H).id})`);
    }
}

// ------------------------------------------------------------------ 2c. the Mistdeep (the post-game)
if (want('rules') || want('mistdeep')) {
    section('mistdeep');
    /** A run started at `depth` (the guardians above it beaten), its floor's foes kept. */
    const deepRun = (seed, depth, floorOff = 0) => {
        const G = Gm.newGame(seed);
        for (let d = 1; d < depth; d++) G.meta.bossBeat[d] = 1;
        G.meta.stalls.cartographer = 1;
        Gm.startRun(G, depth);
        for (let k = 0; k < floorOff; k++) { G.run.pending = 'descend'; Gm.step(G, NONE, DT); }
        return G;
    };
    {
        const shallow = [1, 2, 3].map((d) => deepRun(40 + d, d));
        ok(shallow.every((G) => !G.run.omens.length && !G.run.foes.some((f) => f.champ)), 'depths 1 to 3 have no omens and no champions');
        const G4 = deepRun(44, 4);
        ok(G4.run.omens.length === 1 && G4.run.foes.some((f) => f.champ) && Gm.floorName(G4.run.floor).startsWith('Mistdeep 4'),
            `depth 4 is the Mistdeep: an omen (${G4.run.omens}) and ${G4.run.foes.filter((f) => f.champ).length} champions`);
        const G10 = deepRun(45, 10);
        ok(G10.run.omens.length === 3 && new Set(G10.run.omens).size === 3, `depth 10 has three different omens (${G10.run.omens})`);
        // no bottom: a floor far down still builds, connects and scales
        const G60 = deepRun(46, 60);
        const m60 = C.depthMul(60), m59 = C.depthMul(59);
        ok(D.connected(G60.run.map) && G60.run.foes.length > 5 && m60.hp > m59.hp && m60.dmg > m59.dmg && Number.isFinite(G60.run.foes[0].hp),
            `depth 60 still builds a floor, and foes keep growing (hp ×${m60.hp.toFixed(1)})`);
        const sw = [];
        for (let s = 0; s < 12; s++) { const G = deepRun(500 + s, 4); sw.push([G.run.omens.includes('swarm'), G.run.foes.length]); }
        const avg = (on) => { const l = sw.filter(([w]) => w === on).map(([, n]) => n); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
        ok(!sw.some(([w]) => w) || avg(true) > avg(false), `Swarming floors hold more foes (${avg(true).toFixed(1)} vs ${avg(false).toFixed(1)})`);
    }
    {   // champions
        const G = arena(47), M = G.meta;
        G.run.depth = 4;
        const plain = dummy(G, 'goblin', 1.2, 0), tough = dummy(G, 'goblin', 1.2, 0.01);
        Cb.makeChampion(tough, 'stoneskin');
        G.p.critNext = false; G.st.crit = 0;
        const a = Cb.hitFoe(G, plain, 100), b = Cb.hitFoe(G, tough, 100);
        ok(b < a && tough.r > plain.r, `a Stoneskin champion takes less from the same hit (${b} vs ${a}) and is bigger`);
        G.run.foes = [];
        const f = Cb.makeChampion(Cb.makeFoe(G, 'slime', G.p.x + 1, G.p.y, 0), 'mighty');
        ok(f.maxHp > Cb.makeFoe(G, 'slime', 0, 0, 0).maxHp * 2, 'a champion has more than twice the health');
        G.run.foes.push(f);
        const k0 = M.champs;
        Cb.killFoe(G, f);
        const ev = G.events.splice(0);
        ok(ev.some((e) => e.type === 'kill' && e.champ === 'mighty') && M.champs === k0 + 1
            && G.run.drops.some((d) => d.kind === 'mat' && d.mat === 'star') && G.run.drops.some((d) => d.kind === 'item' && d.item.rarity !== 'common'),
            'a champion drops Starlight and fine gear, and is counted');
        // Mighty hits harder, Vampiric heals on a hit
        const hit = (trait) => {
            const H = arena(48); H.run.depth = 4;
            const g = Cb.makeFoe(H, 'goblin', H.p.x + 1, H.p.y, 0);
            if (trait) Cb.makeChampion(g, trait);
            g.hp = Math.round(g.maxHp / 2);
            const hp0 = H.p.hp, f0 = g.hp;
            Cb.hurtPlayer(H, 10, g, g);
            return { took: hp0 - H.p.hp, healed: g.hp - f0 };
        };
        const base = hit(null), mighty = hit('mighty'), vamp = hit('vampiric');
        ok(mighty.took > base.took && vamp.healed > 0 && base.healed === 0, `Mighty hits harder (${mighty.took} vs ${base.took}); Vampiric heals itself (+${vamp.healed})`);
    }
    {   // omens' effects
        const G = arena(49);
        const r0 = Cb.lightRadius(G);
        G.run.omens = ['thick']; const r1 = Cb.lightRadius(G);
        G.run.omens = ['starlit']; const r2 = Cb.lightRadius(G);
        ok(r1 < r0 && r2 > r0, `Thick Mist shrinks the lantern, Starlit widens it (${r1.toFixed(1)} < ${r0.toFixed(1)} < ${r2.toFixed(1)})`);
        G.st.crit = 0;
        const f = dummy(G, 'slime', 1.2, 0);
        G.run.omens = []; const a = Cb.hitFoe(G, f, 100);
        G.run.omens = ['iron']; const b = Cb.hitFoe(G, f, 100);
        ok(b < a, `Ironbark foes shrug off part of a hit (${b} vs ${a})`);
        const posts = () => { const H = arena(50); H.run.omens = ['hoard']; H.run.map.chests.push({ x: H.p.x + 0.8, y: H.p.y, open: false, kind: 'chest' }); run(H, (g, t) => ({ ...NONE, use: t < DT }), 0.1); return H.run.drops.filter((d) => d.kind === 'item').length; };
        ok(posts() >= 2, 'a Glittering chest holds an extra find');
    }
    {   // the Starwell
        const G = Gm.newGame(51), M = G.meta;
        M.gold = 1e6; M.mats.star = 1e4;
        ok(!Gm.act(G, { type: 'star', key: 'fox' }).ok, 'the Starwell is asleep until the mist lifts');
        M.ended = true;
        const d0 = G.st.dmgMul, hp0 = G.st.maxHp;
        ok(Gm.act(G, { type: 'star', key: 'fox' }).ok && Math.abs(G.st.dmgMul - d0 - 0.04) < 1e-9, 'The Fox adds 4% damage a rank');
        let n = 0;
        while (n < 60 && Gm.act(G, { type: 'star', key: 'bear' }).ok) n++;
        ok(n === 60 && G.st.maxHp === hp0 + 8 * 60, `constellations have no top rank (60 ranks of the Bear: ${hp0} → ${G.st.maxHp} health)`);
        const c1 = Dt.constellationCost(1), c9 = Dt.constellationCost(9);
        ok(c9.star > c1.star && c9.gold > c1.gold, 'each rank costs more than the last');
        M.mats.star = 0;
        const r = Gm.act(G, { type: 'star', key: 'owl' });
        ok(!r.ok, 'without Starlight the Starwell asks for more');
    }
    {   // a Mistdeep guardian leaves Starlight
        const G = deepRun(52, 4, 1);
        const boss = G.run.foes.find((f) => f.boss);
        const m = G.run.map, arenaR = m.rooms[m.exit];
        Object.assign(G.p, { x: arenaR.x + arenaR.w / 2, y: arenaR.y + arenaR.h / 2 + 2 });
        Gm.step(G, NONE, DT);
        boss.hp = 0; G.run.foes = G.run.foes.filter((f) => !f.boss);
        const ev = run(G, NONE, DT * 2);
        ok(count(ev, 'bossDead') === 1 && G.run.carried.star >= 3, `the guardian of Mistdeep 4 leaves ${G.run.carried.star} Starlight`);
    }
}

// ------------------------------------------------------------------ 2c. a guardian can't be won against asleep (1.7)
if (want('rules') || want('guardian')) {
    section('the sleeping guardian');
    const lair = (seed) => {
        const G = Gm.newGame(seed);
        Gm.startRun(G, 1);
        G.run.pending = 'descend'; Gm.step(G, NONE, DT); G.events.length = 0;
        const boss = G.run.foes.find((f) => f.boss);
        G.run.foes = [boss];
        return { G, boss, room: G.run.map.rooms[G.run.map.exit] };
    };
    {   // spells thrown at it from outside its doors
        const { G, boss } = lair(3);
        const hp0 = boss.hp;
        const n = Cb.hitFoe(G, boss, 50, {});
        ok(n === 0 && boss.hp === hp0 && count(G.events, 'asleep') === 1, 'a sleeping guardian takes no harm, and the game says why');
    }
    {   // awake, it fights and falls as before
        const { G, boss, room } = lair(3);
        Object.assign(G.p, { x: room.x + room.w / 2, y: room.y + room.h - 2.5 });
        run(G, NONE, 0.1);
        const hp0 = boss.hp;
        ok(G.run.sealed && boss.st !== 'sleep', 'walking into the arena seals it and wakes the guardian');
        ok(Cb.hitFoe(G, boss, 10, {}) > 0 && boss.hp < hp0, 'and now it can be hurt');
    }
    {   // a save from before 1.7: the guardian shot dead in its sleep, the arena never sealed, no way down
        const { G } = lair(4);
        G.run.foes = [];
        const ev = run(G, NONE, 0.2);
        ok(count(ev, 'bossDead') === 1 && G.run.bossDone && !!G.run.map.stairs, 'a floor whose guardian is gone opens its stairs even if the arena was never sealed');
    }
    {   // a drop says which item it was, so the message can compare it with what is worn
        const G = arena(6);
        G.p.hp = G.st.maxHp;
        const item = { ...G.meta.equip.blade, id: 9001, name: 'Test Sword' };
        G.run.drops = [{ kind: 'item', item, x: G.p.x, y: G.p.y, z: 0, vx: 0, vy: 0, vz: 0, t: 5 }];
        const ev = run(G, NONE, 0.5).filter((e) => e.type === 'loot');
        ok(ev.length === 1 && ev[0].id === 9001 && ev[0].slot === 'blade', 'the loot event names the item and its slot');
    }
}

// ------------------------------------------------------------------ 2d. checkpoints: clear every fifth floor, start below it
if (want('rules') || want('checkpoints')) {
    section('checkpoints');
    ok([0, 1, 2, 3, 4, 9, 14].map(Dt.isCheckpoint).join() === 'false,false,false,false,true,true,true', 'floors 5, 10, 15 (indexes 4, 9, 14) are checkpoints');
    /** A run on floor index `floor`, as if its start were allowed. */
    const onFloor = (seed, floor) => {
        const G = Gm.newGame(seed);
        G.meta.checkpoints = floor > 0 ? [floor - 1] : [];
        Gm.startRun(G, 1, floor);
        G.events.length = 0;
        return G;
    };
    /** Clear everything on the floor but `keep` foes, chests and posts. */
    const clearAll = (G, keep = {}) => {
        const R = G.run;
        R.foes.slice(keep.foes || 0).forEach((f) => { f.hp = 0; });
        R.foes = R.foes.filter((f) => f.hp > 0);
        R.map.chests.slice(keep.chests || 0).forEach((c) => { c.open = true; });
        R.map.posts.slice(keep.posts || 0).forEach((q) => { q.lit = true; });
        G.p.inv = 99;
    };
    {
        const G = Gm.newGame(60);
        ok(Gm.startFloors(G).join() === '0' && !Gm.act(G, { type: 'start', floor: 5 }).ok, 'a new game can only start at the top');
    }
    {
        const G = onFloor(61, 4), M = G.meta;
        ok(G.run.floor === 4 && Gm.clearLeft(G.run).foes > 0, `a run can start on an allowed floor (floor ${G.run.floor + 1}, ${Gm.clearLeft(G.run).foes} foes)`);
        M.checkpoints = [];
        ok(G.run.map.chests.length + G.run.map.posts.length > 0, 'the checkpoint floor has chests or posts to see to');
        clearAll(G, { chests: G.run.map.chests.length ? 1 : 0, posts: G.run.map.chests.length ? 0 : 1 });
        let ev = run(G, NONE, DT * 3);
        ok(count(ev, 'floorClear') === 0 && !M.checkpoints.length, 'one chest shut (or post dark) and the floor is not cleared');
        clearAll(G);
        ev = run(G, NONE, DT * 3);
        const e = ev.find((x) => x.type === 'floorClear');
        ok(e && e.first && e.next === 5 && M.checkpoints.join() === '4' && count(ev, 'floorClear') === 1, 'every foe, chest and post done: the checkpoint is cleared once');
        G.run.pending = 'home'; run(G, NONE, DT * 2);
        ok(Gm.startFloors(G).includes(5) && Gm.act(G, { type: 'start', floor: 5 }).ok && G.run.floor === 5, 'next time, Pip can start Wick on floor 6, the one below');
        const H = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        ok(H.meta.checkpoints.join() === '4', 'a cleared checkpoint is saved');
    }
    {   // a floor that is not a checkpoint gives nothing for clearing it
        const G = onFloor(62, 3);
        clearAll(G);
        const ev = run(G, NONE, DT * 3);
        ok(count(ev, 'floorClear') === 0 && G.meta.checkpoints.join() === '2', 'clearing floor 4 (not a checkpoint) unlocks nothing new');
    }
    {   // no soft lock: an uncleared checkpoint still has its stairs, and the floors between need nothing
        const G = onFloor(64, 4);
        G.run.pending = 'descend';
        run(G, NONE, DT * 2);
        ok(G.run.floor === 5 && !G.meta.checkpoints.includes(4), 'the stairs on an uncleared checkpoint still lead down');
    }
    {   // a 1.5 save without checkpoints loads with none
        const G = Gm.newGame(63);
        const d = JSON.parse(JSON.stringify(Gm.serialize(G)));
        delete d.meta.checkpoints;
        ok(Gm.deserialize(d).meta.checkpoints.length === 0, 'an older save loads with no checkpoints cleared');
    }
}

// ------------------------------------------------------------------ 3. determinism
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => {
        const G = Gm.newGame(seed), bot = Bt.makeBot({ skill: 1 });
        Bt.playCampaign(G, bot, Gm.step, secs);
        return { G, bot };
    };
    const a = play(21, 200), b = play(21, 200);
    ok(JSON.stringify(Gm.serialize(a.G)) === JSON.stringify(Gm.serialize(b.G)), 'the same seed plays out identically');
    const c = play(22, 200);
    ok(JSON.stringify(Gm.serialize(a.G)) !== JSON.stringify(Gm.serialize(c.G)), 'another seed plays out differently');
    // a save mid-run, restored, plays on exactly as the original does
    const { G, bot } = play(23, 150);
    const saved = JSON.parse(JSON.stringify(Gm.serialize(G)));
    const H = Gm.deserialize(saved), bot2 = structuredClone(bot);
    ok(JSON.stringify(Gm.serialize(H)) === JSON.stringify(saved), 'serialize ∘ deserialize is the identity');
    Bt.playCampaign(G, bot, Gm.step, 150);
    Bt.playCampaign(H, bot2, Gm.step, 150);
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(H)), 'a restored save plays on identically');
    let threw = false;
    try { Gm.deserialize({ ...saved, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
}

// ------------------------------------------------------------------ 4. generation
if (want('generation')) {
    section('generation');
    let floors = 0, islands = 0, bad = [];
    for (let s = 1; s <= SEEDS; s++) {
        for (let fl = 0; fl < 6; fl++) {
            const boss = Gm.isBossFloor(fl);
            const m = D.generateFloor(makeRng(s * 1000 + fl), fl, { boss });
            floors++;
            const where = `seed ${s} floor ${fl}`;
            if (!D.connected(m)) bad.push(`${where}: not connected`);
            const onFloor = (o) => D.tileAt(m, o.x, o.y) === D.T.FLOOR;
            if (!onFloor(m.entry)) bad.push(`${where}: entry not on floor`);
            for (const sp of m.spawns) if (!onFloor(sp)) { bad.push(`${where}: a ${sp.kind} spawns in rock`); break; }
            for (const c of m.chests) if (!onFloor(c)) { bad.push(`${where}: a chest in rock`); break; }
            for (const isl of m.islands) {
                islands++;
                if (!D.leapReachable(m, isl)) bad.push(`${where}: island at ${isl.x},${isl.y} unreachable`);
                const r = m.rooms[isl.room];
                for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
                    if (D.tileAt(m, x, y) === D.T.BLOCK) { bad.push(`${where}: a crate blocks the island chest`); y = 1e9; break; }
                }
            }
            if (boss) {
                if (!m.gates.length) bad.push(`${where}: boss arena has no gates`);
                if (!m.spawns.some((sp) => sp.boss)) bad.push(`${where}: no boss`);
            } else if (!m.stairs || !onFloor(m.stairs)) bad.push(`${where}: no stairs`);
        }
    }
    ok(bad.length === 0, `${floors} floors (${islands} relic islands) are sound${bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''}`);
    // a checkpoint must always be clearable: every foe and post on foot, every chest on foot or a leap away
    const cbad = [];
    let cps = 0;
    for (let s = 1; s <= SEEDS; s++) for (const fl of [4, 9, 14, 19, 24]) {
        const m = D.generateFloor(makeRng(s * 7919 + fl), fl, { boss: Gm.isBossFloor(fl) });
        cps++;
        const reach = D.floodWalk(m, m.rooms[m.start]);
        const walk = (o) => reach[D.idx(Math.floor(o.x), Math.floor(o.y))];
        const onIsland = (o) => m.islands.find((isl) => { const r = m.rooms[isl.room]; return o.x >= r.x && o.y >= r.y && o.x < r.x + r.w && o.y < r.y + r.h; });
        const where = `seed ${s} floor ${fl + 1}`;
        for (const sp of m.spawns) if (!walk(sp) && !onIsland(sp)) cbad.push(`${where}: a ${sp.kind} out of reach`);
        for (const q of m.posts) if (!walk(q) && !onIsland(q)) cbad.push(`${where}: a post out of reach`);
        for (const c of m.chests) if (!walk(c) && !onIsland(c)) cbad.push(`${where}: a chest out of reach`);
    }
    ok(cbad.length === 0, `${cps} checkpoint floors can be cleared: every foe, post and chest is in reach${cbad.length ? ': ' + cbad.slice(0, 6).join('; ') : ''}`);
}

// ------------------------------------------------------------------ 5. bot and balance
if (want('bot')) {
    section('bot (whole campaigns; a few seconds each)');
    const LADDER = [[1, 1], [2, 1], [3, 0.6], [4, 0.6], [5, 0]];
    const rows = [];
    for (const [seed, skill] of LADDER) {
        const G = Gm.newGame(seed), bot = Bt.makeBot({ skill });
        const limit = skill < 0.5 ? 1500 : 4800;
        let broken = null, bossStart = 0;
        const bossT = [];
        const t0 = Date.now();
        const t = Bt.playCampaign(G, bot, (g, i, dt) => {
            Gm.step(g, i, dt);
            for (const e of g.events) {
                if (e.type === 'boss' && e.phase === 0) bossStart = g.t;
                if (e.type === 'bossDead') bossT.push(Math.round(g.t - bossStart));
            }
            if (!broken && g.scene === 'dungeon') {
                const p = g.p;
                if (![p.x, p.y, p.hp, p.mana].every(Number.isFinite)) broken = 'non-finite hero';
                else if (D.tileAt(g.run.map, p.x, p.y) === D.T.WALL && !p.air) broken = `hero in a wall at ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                else if (g.run.foes.some((f) => !Number.isFinite(f.x + f.y + f.hp))) broken = 'non-finite foe';
            }
        }, limit);
        const M = G.meta;
        rows.push({ seed, skill, quest: G.meta.quest.i, min: +(t / 60).toFixed(1), ended: M.ended, beacons: M.beacons, lvl: M.level, deaths: M.deaths, runs: M.runs, bosses: bossT.join('/'), ms: Date.now() - t0 });
        ok(!broken, `seed ${seed} skill ${skill}: per-step invariants hold${broken ? ` (${broken})` : ''}`);
        if (skill >= 1) {
            ok(M.ended && t < 3600, `seed ${seed}: a skilled bot lights every beacon within an hour (${(t / 60).toFixed(1)} min)`);
            ok(M.deaths <= 3, `seed ${seed}: and dies at most 3 times (${M.deaths})`);
            ok(t > 1200, `seed ${seed}: but it takes more than 20 minutes`);
        } else if (skill >= 0.5) {
            ok(M.ended, `seed ${seed}: a middling bot gets there too (${(t / 60).toFixed(1)} min, ${M.deaths} deaths)`);
        } else {
            // until 1.7 this said "a weak bot is nowhere near done after 25 minutes". That was the bot stranding itself on
            // islands, not the game: over eight seeds a bot that never dodges finishes as fast as one that always does
            // (playtest-1.7.md, the first open finding). What still holds is that it can't rush the game.
            ok(t > 900, `seed ${seed}: even a bot that never dodges needs more than 15 minutes (${(t / 60).toFixed(1)} min, ${M.deaths} deaths)`);
        }
        if (M.ended) ok(M.quest.i >= Qs.QUESTS.length - 1, `seed ${seed}: every quest was handed in along the way (${M.quest.i}/${Qs.QUESTS.length})`);
        if (bossT.length) ok(Math.min(...bossT) >= 12, `seed ${seed}: no boss falls in under 12 s (${bossT.join('/')})`);
    }
    // the post-game: a skilled bot finishes the story, then plays on into the Mistdeep
    {
        const G = Gm.newGame(1), bot = Bt.makeBot({ skill: 1 });
        Bt.playCampaign(G, bot, Gm.step, 4800);
        const M = G.meta, start = { q: M.quest.i, deep: M.deepest, champs: M.champs };
        let broken = null, bounties = 0;
        const t = Bt.playCampaign(G, bot, (g, i, dt) => {
            Gm.step(g, i, dt);
            for (const e of g.events) if (e.type === 'questDone' && e.bounty) bounties++;
            if (!broken && g.scene === 'dungeon' && ![g.p.x, g.p.y, g.p.hp].every(Number.isFinite)) broken = 'non-finite hero';
        }, 1800, { post: true });
        const depth = Math.floor(M.deepest / 2) + 1, stars = Object.values(M.stars).reduce((a, b) => a + b, 0);
        console.log(`  post-game, 30 min: ${bounties} bounties, depth ${Math.floor(start.deep / 2) + 1} → ${depth}, ${M.champs - start.champs} champions, ${stars} constellation ranks, level ${M.level}, ${M.deaths} deaths`);
        ok(M.ended && !broken, 'the post-game plays without breaking');
        ok(bounties >= 3 && depth >= 5 && M.champs - start.champs >= 5 && stars >= 2,
            `a skilled bot keeps finding things to do: bounties ${bounties} ≥ 3, depth ${depth} ≥ 5, champions ${M.champs - start.champs} ≥ 5, constellation ranks ${stars} ≥ 2`);
    }
    console.table(rows);
}

console.log(`\n${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);

function COMBOWAIT(k) { return k < 2 ? C.COMBO.hits[k].dur + 0.05 : 0.5; }
