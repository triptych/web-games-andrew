/**
 * simtest.mjs — headless checks of Mad Lab Mash-Up's simulation. No browser.
 *
 *   node game-183/dev/simtest.mjs            # everything
 *   ONLY=purity,rules node game-183/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-183/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage,
 *    Math.random or the clock, and never import the view, the UI or the audio.
 * 2. rules: stitching, slots, levelling, scrapping, readiness, expeditions, the ZAP!, harvesting,
 *    family traits, unlocking areas, quests (and that no quest points at a locked area).
 * 3. determinism: the same seed and commands give the same game; a save round trip plays on identically.
 * 4. bot: the bot plays the whole game, from the starter crate to Count Cuddlefang, on SEEDS seeds at
 *    two skill levels, with per-step invariants; the balance table is printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 6);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const D = await import('../js/sim/data.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { x: 0, y: 0, a: false };
const partOf = (G, fam, type) => Object.values(G.parts).find((p) => p.fam === fam && p.type === type);
const runBattle = (G, inp = NONE, max = 600) => { let t = 0; while (G.mode === 'battle' && t < max) { Gm.step(G, typeof inp === 'function' ? inp(G) : inp, DT); t += DT; } return t; };

/** Play the whole game with a bot. Returns a summary, or { bad } on the first broken invariant. */
function playThrough(seed, skill, { maxExpeditions = 400 } = {}) {
    const G = Gm.newGame(seed);
    const bot = Bt.makeBot({ skill });
    let bad = null, guard = 0, endingAt = null, stuck = 0;
    while (!bad && !G.ended && (G.mode !== 'lab' || G.talk.length || G.stats.expeditions < maxExpeditions)) {
        if (++guard > 200000) { bad = 'command loop never settles'; break; }
        if (G.mode === 'battle') {
            let t = 0;
            while (G.mode === 'battle') {
                Gm.step(G, Bt.botInput(G, bot), DT);
                G.events.length = 0;
                t += DT;
                for (const u of G.battle ? G.battle.units.concat(G.battle.foes) : []) {
                    if (!Number.isFinite(u.hp) || u.hp < 0 || u.hp > u.maxHp + 1e-6) { bad = `unit hp out of range (${u.hp}/${u.maxHp})`; break; }
                    if (u.x < 0 || u.x > C.FIELD.w || u.y < 0 || u.y > C.FIELD.h) { bad = 'unit outside the field'; break; }
                }
                if (bad) break;
                if (t > 600) { bad = 'an expedition ran 10 minutes'; break; }
            }
            if (G.result) Bt.botLearn(G, bot, G.result);
            continue;
        }
        const cmd = Bt.botCommand(G, bot);
        if (!cmd) { bad = 'the bot has nothing it can do in the lab'; break; }
        const did = Gm.act(G, cmd);
        G.events.length = 0;
        if (!did) { if (++stuck > 50) { bad = `command refused over and over: ${JSON.stringify(cmd)}`; } }
        else stuck = 0;
        if (!Number.isFinite(G.goo) || G.goo < 0) bad = 'goo went negative or NaN';
        if (G.ended && endingAt == null) endingAt = G.stats.expeditions;
    }
    return { G, bad, endingAt: G.ended ? G.stats.expeditions : null };
}

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    ok(Object.keys(G.parts).length === 6, 'the starter crate holds six parts');
    ok(G.talk.length === D.TALK.intro.length, 'the intro talk is queued');
    ok(Gm.readyCount(G) === 0, 'no monster is ready before stitching');
    while (G.talk.length) Gm.act(G, { t: 'talk' });
    ok(!Gm.act(G, { t: 'talk' }), 'talk with nothing queued does nothing');

    const head = partOf(G, 'pumpkin', 'head'), torso = partOf(G, 'slime', 'torso'), arms = partOf(G, 'fuzz', 'arms');
    ok(!Gm.act(G, { t: 'equip', m: 0, slot: 'torso', uid: head.uid }), 'a head will not go in the torso slot');
    ok(Gm.act(G, { t: 'equip', m: 0, slot: 'head', uid: head.uid }), 'a head stitches into the head slot');
    ok(!Gm.isReady(G, G.mons[0]), 'a head alone is not battle-ready');
    Gm.act(G, { t: 'equip', m: 0, slot: 'torso', uid: torso.uid });
    ok(Gm.isReady(G, G.mons[0]), 'head + torso is battle-ready');
    ok(G.quest === 1 && G.goo === C.LAB.startGoo + D.QUESTS[0].goo, 'the first quest completes and pays out');
    ok(G.talk.length === 1, 'and Ivy says something about it');
    const before = Gm.monStats(G, G.mons[0]);
    Gm.act(G, { t: 'equip', m: 0, slot: 'arms', uid: arms.uid });
    const after = Gm.monStats(G, G.mons[0]);
    ok(after.atk > before.atk + 5, 'arms add attack');
    ok(/\S+ \S+/.test(Gm.monName(G, G.mons[0])), `the monster has a goofy name (${Gm.monName(G, G.mons[0])})`);

    // moving a part between monsters
    Gm.act(G, { t: 'equip', m: 1, slot: 'arms', uid: arms.uid });
    ok(G.mons[0].slots.arms == null && G.mons[1].slots.arms === arms.uid, 'stitching a worn part moves it');
    ok(Gm.act(G, { t: 'unequip', m: 1, slot: 'arms' }) && G.mons[1].slots.arms == null, 'unstitching empties the slot');

    // levelling and scrapping
    const goo0 = G.goo, cost = C.levelCost(1);
    ok(Gm.act(G, { t: 'level', uid: head.uid }) && head.lvl === 2 && G.goo === goo0 - cost, 'goo raises a part a level');
    const st1 = Gm.partStats({ ...head, lvl: 1 }), st2 = Gm.partStats(head);
    ok(st2.hp > st1.hp, 'a higher level has more HP');
    G.goo = 0;
    ok(!Gm.act(G, { t: 'level', uid: head.uid }), 'no goo, no level');
    ok(!Gm.act(G, { t: 'scrap', uid: head.uid }), 'a worn part cannot be scrapped');
    const spare = partOf(G, 'slime', 'head');
    ok(Gm.act(G, { t: 'scrap', uid: spare.uid }) && !G.parts[spare.uid] && G.goo === C.LAB.scrapGoo, 'a spare scraps into goo');

    // family traits
    const s2 = Gm.statsFor([{ uid: 1, fam: 'bat', type: 'head', lvl: 1 }, { uid: 2, fam: 'bat', type: 'torso', lvl: 1 }]);
    ok(s2.traits.lifesteal === 1, 'two bat parts wake Snack Bite');
    const s4 = Gm.statsFor(['head', 'torso', 'arms', 'legs'].map((type, i) => ({ uid: i, fam: 'ghost', type, lvl: 1 })));
    ok(s4.traits.dodge === 2 && s4.dodge > 0.2, 'four ghost parts give tier 2 Boo-Phase');

    // an expedition (seed 6: a starter that wins; about 3 in 5 starters do)
    G = Gm.newGame(6);
    while (G.talk.length) Gm.act(G, { t: 'talk' });
    ok(Gm.act(G, { t: 'send', area: 0 }) && G.mode === 'lab' && G.talk.length, 'sending with no ready monster gets a hint instead');
    G.talk.length = 0;
    ok(!Gm.act(G, { t: 'send', area: 1 }), 'a locked area cannot be chosen');
    for (const [fam, type] of [['pumpkin', 'head'], ['slime', 'torso'], ['fuzz', 'arms'], ['bone', 'legs']]) Gm.act(G, { t: 'equip', m: 0, slot: type, uid: partOf(G, fam, type).uid });
    G.talk.length = 0;
    ok(Gm.act(G, { t: 'send', area: 0 }) && G.mode === 'battle', 'a ready monster goes on an expedition');
    ok(G.battle.units.length === 1 && G.battle.foes.length === D.AREAS[0].pack[0], 'one of ours against the first pack');
    ok(!Gm.act(G, { t: 'equip', m: 0, slot: 'head', uid: partOf(G, 'slime', 'head').uid }), 'no stitching mid-battle');
    Gm.step(G, { a: true }, DT);
    ok(G.events.some((e) => e.type === 'zap') && G.battle.zapT > 0 && G.stats.zaps === 1, 'ZAP! charges the squad');
    Gm.step(G, { a: true }, DT);
    ok(G.stats.zaps === 1, 'and needs to recharge');
    const evs = [];
    let t = 0;
    while (G.mode === 'battle' && t < 600) { Gm.step(G, { a: true }, DT); evs.push(...G.events.splice(0)); t += DT; }
    ok(G.mode === 'result' && G.result, 'the expedition ends with a result');
    ok(evs.some((e) => e.type === 'hit') && evs.some((e) => e.type === 'pop'), 'monsters hit and pop');
    ok(G.result.outcome === 'won' && G.result.fightsWon === 3, `a starter monster with ZAP! can clear the Pumpkin Patch (${G.result.outcome})`);
    ok(G.cleared.patch === 1 && G.unlocked === 2 && evs.some((e) => e.type === 'unlock'), 'beating the champion unlocks the Woods');
    ok(G.result.goo > 0, 'popped monsters pay goo');
    ok(G.result.harvested.every((uid) => G.parts[uid]) && G.result.harvested.length >= 1, `harvested parts reach the lab (${G.result.harvested.length})`);
    ok(Gm.act(G, { t: 'done' }) && G.mode === 'lab' && !G.battle, 'Done returns to the lab');

    // losing
    G = Gm.newGame(6);
    G.talk.length = 0;
    Gm.act(G, { t: 'equip', m: 0, slot: 'head', uid: partOf(G, 'slime', 'head').uid });
    Gm.act(G, { t: 'equip', m: 0, slot: 'torso', uid: partOf(G, 'pumpkin', 'torso').uid });
    G.unlocked = D.AREAS.length;
    Gm.act(G, { t: 'send', area: 5 });
    runBattle(G);
    ok(G.result?.outcome === 'lost' && G.stats.losses === 1, 'a starter monster loses at the castle');
    G.talk.length = 0;
    Gm.act(G, { t: 'done' });
    ok(G.talk.some((l) => l.text === D.TALK.hint.lost.text), 'and Ivy cheers it up');

    // retreat
    G = Gm.newGame(7); G.talk.length = 0;
    Gm.act(G, { t: 'equip', m: 0, slot: 'head', uid: partOf(G, 'slime', 'head').uid });
    Gm.act(G, { t: 'equip', m: 0, slot: 'torso', uid: partOf(G, 'pumpkin', 'torso').uid });
    Gm.act(G, { t: 'send', area: 0 });
    ok(Gm.act(G, { t: 'retreat' }) && G.mode === 'result' && G.result.outcome === 'retreat', 'retreat ends the expedition');

    // quests never point at a locked area: walk the quest list in order, unlocking as clears happen
    let open = 1;
    for (const q of D.QUESTS) {
        if (q.need.startsWith('clear_')) {
            const i = D.AREAS.findIndex((a) => a.id === q.need.slice(6));
            ok(i >= 0 && i < open, `quest "${q.name}" asks for an area that is open by then`);
            open = Math.max(open, i + 2);
        }
    }
    ok(D.QUESTS.at(-1).need === 'clear_castle', 'the last quest is the castle');
    ok(D.QUESTS.every((q) => D.TALK.quest[q.id]), 'every quest has a line for when it completes');
    for (const f of D.FAMILY_IDS) ok(D.TRAIT[D.FAMILIES[f].trait], `${f} has a trait table`);
}

if (want('determinism')) {
    section('determinism');
    const play = (seed) => playThrough(seed, 1, { maxExpeditions: 8 }).G;
    const a = play(42), b = play(42);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same game');

    const G = playThrough(7, 1, { maxExpeditions: 4 }).G;
    ok(G.mode === 'lab' || G.mode === 'result', 'the copy is taken in the lab');
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const go = (g) => {
        const bot = Bt.makeBot();
        for (let n = 0; n < 3000 && g.stats.expeditions < 8; n++) {
            if (g.mode === 'battle') { runBattle(g, (x) => Bt.botInput(x, bot)); g.events.length = 0; continue; }
            const c = Bt.botCommand(g, bot); if (!c) break; Gm.act(g, c); g.events.length = 0;
        }
    };
    go(G); go(copy);
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    const mid = Gm.newGame(3); mid.talk.length = 0;
    Gm.act(mid, { t: 'equip', m: 0, slot: 'head', uid: partOf(mid, 'slime', 'head').uid });
    Gm.act(mid, { t: 'equip', m: 0, slot: 'torso', uid: partOf(mid, 'pumpkin', 'torso').uid });
    Gm.act(mid, { t: 'send', area: 0 });
    const back = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(mid))));
    ok(back.mode === 'lab' && !back.battle, 'a save made mid-battle loads into the lab');
}

if (want('bot')) {
    section('bot');
    const rows = [];
    for (let s = 1; s <= SEEDS; s++) {
        for (const skill of [1, 0.6]) {
            const r = playThrough(s * 7919, skill);
            ok(!r.bad, `seed ${s} skill ${skill}: ${r.bad || 'invariants hold'}`);
            if (skill === 1) ok(r.endingAt != null, `seed ${s}: the good bot beats Count Cuddlefang (${r.endingAt ?? 'never'} expeditions)`);
            rows.push({ seed: s, skill, end: r.endingAt, exp: r.G.stats.expeditions, wins: r.G.stats.wins, losses: r.G.stats.losses, quests: r.G.quest, power: Bt.squadPower(r.G), parts: Object.keys(r.G.parts).length });
        }
    }
    const avg = (k, f) => { const rs = rows.filter((r) => r.skill === k); return Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length); };
    console.log('  skill  expeditions-to-ending  losses  quests  power  parts');
    for (const k of [1, 0.6]) {
        const ends = rows.filter((r) => r.skill === k).map((r) => r.end ?? '—').join(',');
        console.log(`  ${k.toFixed(1)}    ${ends.padEnd(22)} ${String(avg(k, (r) => r.losses)).padEnd(7)} ${String(avg(k, (r) => r.quests)).padEnd(7)} ${String(avg(k, (r) => r.power)).padEnd(6)} ${avg(k, (r) => r.parts)}`);
    }
    const good = rows.filter((r) => r.skill === 1 && r.end), sloppy = rows.filter((r) => r.skill !== 1);
    const mean = (a) => a.reduce((x, r) => x + (r.end ?? 400), 0) / Math.max(1, a.length);
    ok(mean(good) >= 25, `the game is not over too fast (good bot: ${mean(good).toFixed(0)} expeditions)`);
    ok(mean(good) <= 160, `nor a slog (good bot: ${mean(good).toFixed(0)} expeditions)`);
    ok(mean(sloppy) >= mean(good), 'a sloppy bot takes at least as long');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
