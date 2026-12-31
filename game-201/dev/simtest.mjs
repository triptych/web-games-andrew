/**
 * simtest.mjs: headless checks of Twilight Midway's simulation. No browser.
 *
 *   node game-201/dev/simtest.mjs            ONLY=purity,data,rules,skills,night,determinism,bot   SEEDS=6   VERBOSE=1
 *
 * purity       js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock
 * data         every girl, booth, monster and land is complete, and has its painted sheet with every pose it needs
 * rules        squad, phases, rewards, drafts, stars, upgrades, treats, morale; nothing can be bought twice or for free
 * skills       each of the seven ultimates does what its card says, and an Encore is worth 20% more
 * night        guests come, pay and leave; matching doubles the takings; the stage lifts its neighbours
 * determinism  same seed, same game; a save in the middle of a battle or a carnival plays on identically
 * bot          whole campaigns with per-step invariants; the balance table; playing well beats playing badly
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), SEEDS = +(process.env.SEEDS || 6);
const want = (n) => !ONLY.length || ONLY.includes(n);
const C = await import('../js/config.js');
const D = await import('../js/sim/data.js');
const Gm = await import('../js/sim/game.js');
const Ba = await import('../js/sim/battle.js');
const Ca = await import('../js/sim/carnival.js');
const Bt = await import('../js/sim/bot.js');
const { ATLAS } = await import('../js/view/atlas.js');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const section = (n) => console.log(`\n== ${n}`);
const DT = C.STEP, act = Gm.act;
const run = (G, secs, until = () => false) => { for (let t = 0; t < secs && !until(); t += DT) Gm.step(G, DT); };
const all = (G, star = 1, lv = 1) => { for (const g of D.GIRL_IDS) G.girls[g] = { lv, xp: 0, star, dup: 0 }; return G; };
const toNight = (G) => { G.phase = 'night'; G.opened = false; return G; };

if (want('purity')) {
    section('purity');
    for (const f of ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)]) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} imports nothing from the view`);
    }
}

if (want('data')) {
    section('data');
    const has = (f) => fs.existsSync(path.join(ROOT, 'art', f + '.webp'));
    for (const g of D.GIRL_IDS) {
        const d = D.GIRLS[g];
        ok(['name', 'job', 'role', 'weapon', 'skill', 'skillText', 'line', 'morale'].every((k) => d[k]), `${g}: card is complete`);
        ok(D.BOOTHS[d.booth]?.girl === g, `${g}: her booth knows her`);
        ok(['idle', 'walk', 'wind', 'hit', 'ult', 'joy'].every((p) => ATLAS[g]?.[p]) && has(g) && has('por-' + g), `${g}: six painted poses and a portrait`);
    }
    for (const m of Object.keys(D.MONS)) ok(ATLAS[m]?.idle && ATLAS[m]?.hit && has(m), `${m}: painted, idle and attacking`);
    for (const b of D.BOOTH_IDS) ok(ATLAS['booth-' + b]?.v1 && ATLAS['booth-' + b]?.v2 && has('booth-' + b), `${b}: painted, simple and grand`);
    for (const a of D.AREAS) ok(has('bg-' + a.id), `${a.id}: painted land`);
    const met = new Set();
    for (let s = 1; s <= C.STAGES; s++) {
        const w = D.waves(s);
        ok(w.length === 3 && w.every((x) => x.length && x.length <= 6 && x.every(([k]) => D.MONS[k])), `stage ${s}: three waves`);
        ok(w[2].some(([k, e]) => e || D.MONS[k].boss), `stage ${s}: ends in a mini-boss`);
        w.flat().forEach(([k]) => met.add(k));
    }
    ok(met.size === Object.keys(D.MONS).length, 'every painted monster turns up somewhere');
}

if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    ok(act(G, { t: 'slot', slot: 2, girl: 'bella' }) && G.squad[2] === 'bella' && G.squad[0] === 'sylvie', 'a girl swaps places');
    ok(!act(G, { t: 'slot', slot: 1, girl: 'roxy' }), 'nobody you have not met');
    G.squad = ['bella', null, null, null];
    ok(!act(G, { t: 'slot', slot: 0, girl: null }), 'the squad is never empty');
    G = Gm.newGame(1);
    ok(!act(G, { t: 'open' }) && !act(G, { t: 'dawn' }) && !act(G, { t: 'dusk' }), 'night things wait for the night');
    ok(act(G, { t: 'fight' }) && !act(G, { t: 'fight' }) && !act(G, { t: 'slot', slot: 1, girl: 'bella' }), 'a battle starts once and locks the squad');
    run(G, 300, () => G.phase === 'result');
    ok(G.phase === 'result' && G.result.won && G.stage === 2, 'two girls clear the first stage on their own');
    ok(G.star >= C.COST.star, 'and bring home enough Starlight for a first draft');
    ok(act(G, { t: 'dusk' }) && G.phase === 'night', 'then night falls');
    ok(!act(G, { t: 'open' }), 'an empty midway cannot open');
    ok(act(G, { t: 'draft', star: true }) && G.draft.cards.length === 3 && new Set(G.draft.cards).size === 3, 'a draft of three different girls');
    ok(G.draft.cards.some((g) => !G.girls[g]), 'a Starlight draft has someone new');
    ok(!act(G, { t: 'dawn' }) && !act(G, { t: 'draft' }), 'the choice has to be made first');
    ok(!G.draft.cards.includes('choco'), 'Choco waits until King Jelly is beaten');
    const i = G.draft.cards.findIndex((g) => !G.girls[g]), who = G.draft.cards[i];
    ok(act(G, { t: 'pick', i }) && G.girls[who] && G.squad.includes(who) && !G.draft, 'she joins, and takes an empty place in the squad');
    const n = toNight(all(Gm.newGame(5)));
    for (const [d, want] of [[1, 1], [1, 2], [1, 2], [1, 2], [1, 3]]) { n.draft = { cards: ['mimi', 'pip', 'luna'], star: false }; act(n, { t: 'pick', i: 0 }); ok(n.girls.mimi.star === want, `after another Mimi she has ${want} stars`); }
    n.draft = { cards: ['mimi', 'pip', 'luna'], star: false }; const g0 = n.gold; act(n, { t: 'pick', i: 0 });
    ok(n.gold === g0 + 120 && n.girls.mimi.star === 3, 'a copy past three stars is worth gold');
    n.gold = 0; ok(!act(n, { t: 'upgrade', booth: 'dart' }), 'no gold, no upgrade');
    n.gold = 9999; n.cloth = 99; n.tickets = 99;
    let ups = 0; while (act(n, { t: 'upgrade', booth: 'dart' })) ups++;
    ok(ups === C.MAX_BOOTH - 1 && n.booths.dart === C.MAX_BOOTH && n.gold < 9999, 'a booth goes up to its last level and stops');
    ok(act(n, { t: 'treat', id: 'apple' }) && !act(n, { t: 'treat', id: 'apple' }), 'one of each treat');
    n.gold = 1e6; let lv = 0; while (act(n, { t: 'train', girl: 'pip' })) lv++;
    ok(n.girls.pip.lv === Gm.trainCap(n) && lv > 0, 'rehearsals stop at what the road has taught her');
    n.draft = null; const c1 = Gm.draftCost(n); act(n, { t: 'draft' }); act(n, { t: 'pick', i: 0 });
    ok(Gm.draftCost(n) > c1, 'a second gold draft in one night costs more');
    act(n, { t: 'assign', booth: 'dart', girl: 'sylvie' }); act(n, { t: 'assign', booth: 'ring', girl: 'sylvie' });
    ok(n.assign.dart === null && n.assign.ring === 'sylvie', 'nobody works two booths');
    const a = girl(n, 0), b = girl(n, 1);
    ok(Math.abs(b.crit - a.crit - .1) < 1e-9, 'a full night at the darts gives Sylvie +10% crit');
    function girl(G, m) { G.morale = { sylvie: m }; return Ba.girlStats(G, 'sylvie', 2); }
    const L = all(Gm.newGame(3)); L.stage = 20; L.girls = { bella: { lv: 1, xp: 0, star: 1, dup: 0 } }; L.squad = ['bella', null, null, null]; L.morale = { bella: 1 }; L.treats = { apple: true };
    act(L, { t: 'fight' }); run(L, 300, () => L.phase === 'result');
    ok(!L.result.won && L.stage === 20 && L.result.gold > 0, 'a lost battle still pays a little, and the stage waits');
    ok(!Object.keys(L.morale).length && !Object.keys(L.treats).length, 'morale and treats last one battle');
    const E = all(Gm.newGame(4), 3, 45); E.stage = 20; E.best = 19; E.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(E, { t: 'fight' }); run(E, 300, () => E.phase === 'result');
    ok(E.result.won && E.gala && E.result.gala && E.stage === 21, 'beating the Duke brings the Grand Gala, and the road goes on');
}

if (want('skills')) {
    section('skills');
    const arena = (kind, extra = {}) => {
        const G = all(Gm.newGame(9)); Object.assign(G, extra); G.squad = ['bella', kind === 'bella' ? 'mimi' : kind, null, null];
        act(G, { t: 'fight' }); run(G, 20, () => G.battle.mode === 'fight');
        G.battle.units.forEach((u) => { if (u.side) { u.x = 620 + u.id * 30; u.hp = u.max = 5000; u.cd = 99; } u.stun = 0; if (!u.side && u.kind !== kind) u.cd = 99; });
        const u = G.battle.units.find((q) => q.kind === kind); u.cd = 99; G.events = [];
        return [G, u];
    };
    const cast = (kind, setup = () => {}, secs = 2.5) => { const [G, u] = arena(kind); setup(G, u); u.mana = 100; ok(act(G, { t: 'encore', girl: kind }), `${kind}: casts on a tap`); ok(!act(G, { t: 'encore', girl: kind }), `${kind}: not twice`); run(G, secs); return [G, u]; };
    const foes = (G) => G.battle.units.filter((u) => u.side), lost = (G) => foes(G).reduce((a, f) => a + 5000 - f.hp, 0);
    let [G, u] = cast('bella', () => {}, .1);
    ok(G.battle.units.filter((q) => !q.side).every((q) => q.haste > 5 && q.shield > 0), 'bella: the squad is faster and shielded');
    [G] = cast('sylvie', (G) => { foes(G)[1].hp = 900; });
    const hits = G.events.filter((e) => e.type === 'hit' && e.by === 'sylvie');
    ok(hits.length === 6 && hits.every((h) => h.crit && h.id === foes(G)[1].id), 'sylvie: six crits on the weakest');
    [G] = cast('mimi', () => {}, .5);
    ok(G.battle.units.some((q) => q.kind === 'cub' && q.pet > 11) && lost(G) > 0, 'mimi: the cub lands and bites');
    [G, u] = cast('pip', () => {}, .1);
    ok(u.x > Math.max(...foes(G).map((f) => f.x)) && foes(G).some((f) => f.conf > 0), 'pip: lands behind them, and they are confused');
    { const [G, u] = arena('sylvie'); G.battle.mode = 'march'; G.battle.timer = 5; u.mana = 100; ok(act(G, { t: 'encore', girl: 'sylvie' }) && G.encores === 0 && !act(G, { t: 'encore', girl: 'sylvie' }), 'a tap between waves is kept, once'); G.battle.mode = 'fight'; run(G, .1); ok(G.encores === 1, 'and goes off when the fight is on'); }
    { const [G] = arena('pip'); const S = G.battle.units.filter((q) => !q.side); S.forEach((q) => { q.x = 300; }); run(G, 1.5); ok(Math.abs(S[0].x - S[1].x) > 70, 'friends make room for each other'); }
    let sun = 0, star = 0, moon = 0;
    for (let i = 0; i < 12; i++) { const [G] = arena('luna'); const u = G.battle.units.find((q) => q.kind === 'luna'); G.rs = i * 7777; u.mana = 100; G.battle.units[0].hp = 50; act(G, { t: 'encore', girl: 'luna' }); run(G, 2); const c = G.events.filter((e) => e.type === 'card'); ok(c.length === 3, 'luna: three cards'); for (const e of c) { if (e.card === 'sun') sun++; if (e.card === 'star') star++; if (e.card === 'moon') moon++; } if (c.some((e) => e.card === 'sun')) ok(G.events.some((e) => e.type === 'heal'), 'luna: Sun heals'); }
    ok(sun && star && moon, 'luna: all three cards come up');
    let jack = 0, low = 0, jd = 0, ld = 0;
    for (let i = 0; i < 24; i++) { const [G] = arena('roxy'); const u = G.battle.units.find((q) => q.kind === 'roxy'); G.rs = i * 99991; u.mana = 100; act(G, { t: 'encore', girl: 'roxy' }); run(G, 1.5); const e = G.events.find((q) => q.type === 'die'); const g = G.events.find((q) => q.type === 'jackpot'); ok(!!g === e.roll > 3, 'roxy: 4 to 6 is the jackpot'); if (g) { jack++; jd += lost(G); ok(G.battle.gold >= g.n && g.n > 0, 'roxy: with gold'); } else { low++; ld += lost(G); } }
    ok(jack && low && jd / jack > ld / low * 1.5, 'roxy: and it hits far harder');
    [G] = cast('choco', (G) => { G.battle.units[0].hp = 10; });
    ok(foes(G).some((f) => f.slow > 0) && lost(G) > 0 && G.battle.units[0].hp > 10, 'choco: slows, fizzes and heals');
    const dmg = (tap) => { let d = 0; for (let i = 0; i < 10; i++) { const [G, u] = arena('sylvie'); G.rs = i; u.mana = 100; if (tap) act(G, { t: 'encore', girl: 'sylvie' }); run(G, tap ? 1.4 : 4); d += G.events.filter((e) => e.type === 'hit' && e.fx === 'gold-arrow').reduce((a, e) => a + e.n, 0); } return d; };
    const r = dmg(true) / dmg(false);
    ok(r > 1.14 && r < 1.26, `an Encore is worth 20% more (${r.toFixed(2)}x), and an untouched bar goes off by itself`);
}

if (want('night')) {
    section('night');
    const night = (setup) => { let sum = 0, tk = 0, st = 0, tips = 0, v = 0; for (let s = 1; s <= 8; s++) { const G = toNight(all(Gm.newGame(s * 31))); G.stage = 5; setup(G); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); ok(G.phase === 'night' && G.opened && !G.night.guests.length, 'the carnival closes and everyone goes home'); sum += G.night.gold; tk += G.night.tickets; st += G.night.star; v += G.night.served; } return { gold: sum / 8, tk: tk / 8, st: st / 8, v: v / 8 }; };
    const full = night((G) => act(G, { t: 'auto' }));
    const wrong = night((G) => D.BOOTH_IDS.forEach((b, i) => act(G, { t: 'assign', booth: b, girl: D.BOOTHS[D.BOOTH_IDS[(i + 1) % 7]].girl })));
    const one = night((G) => act(G, { t: 'assign', booth: 'dart', girl: 'sylvie' }));
    const pair = night((G) => { act(G, { t: 'assign', booth: 'dart', girl: 'sylvie' }); act(G, { t: 'assign', booth: 'stage', girl: 'bella' }); });
    console.log(`  a night at stage 5: all seven matched ${full.gold | 0} gold, ${full.tk} tickets, ${full.st} starlight, ${full.v | 0} guests · all mismatched ${wrong.gold | 0} · darts alone ${one.gold | 0} · darts and stage ${pair.gold | 0}`);
    ok(full.gold > wrong.gold * 1.7, 'matching girls to booths about doubles the takings');
    ok(pair.v > one.v * 1.2, 'the Main Stage draws a bigger crowd');
    for (const [n, lv] of [[2, 1], [4, 3], [7, 1], [7, 5]]) {
        let said = 0, came = 0;
        for (let s = 1; s <= 12; s++) { const G = toNight(all(Gm.newGame(s * 17))); G.booths.stage = lv; for (const g of ['bella', 'sylvie', 'mimi', 'luna', 'pip', 'roxy', 'choco'].slice(0, n)) act(G, { t: 'assign', booth: D.GIRLS[g].booth, girl: g }); said += Ca.expected(G); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); came += G.night.served; }
        ok(Math.abs(came / said - 1) < .1, `${n} booths, stage level ${lv}: ${(said / 12) | 0} guests promised, ${(came / 12) | 0} came`);
    }
    ok(full.st > 0 && full.tk > 3, 'tarot brings Starlight, the ring brings tickets');
    const G = toNight(all(Gm.newGame(2))); act(G, { t: 'auto' });
    ok(Math.abs(Ca.rate(G, 'dart').mul / Ca.rate(G, 'candy').mul - 1.2) < 1e-9, 'next door to the stage earns 20% more');
    act(G, { t: 'open' }); run(G, 60, () => G.night.tips.length > 0);
    const t = G.night.tips[0]; ok(t && act(G, { t: 'tip', id: t.id }) && !act(G, { t: 'tip', id: t.id }), 'a floating star can be caught once');
    run(G, 90, () => G.phase !== 'open');
    ok(D.GIRL_IDS.every((g) => G.morale[g] === 1), 'a full night fills every matched girl\'s morale');
}

if (want('determinism')) {
    section('determinism');
    const play = (G, days) => { const b = Bt.makeBot(), d = G.day + days; for (let i = 0; i < 2e6 && G.day < d; i++) { if (i % 6 === 0) Bt.botAct(G, b); Gm.step(G, DT); G.events.length = 0; } return JSON.stringify(Gm.serialize(G)); };
    ok(play(Gm.newGame(42), 4) === play(Gm.newGame(42), 4), 'same seed, same game');
    for (const phase of ['battle', 'open']) {
        const G = Gm.newGame(7), b = Bt.makeBot();
        let secs = 0;
        for (let i = 0; i < 2e6; i++) { if (i % 6 === 0) Bt.botAct(G, b); Gm.step(G, DT); G.events.length = 0; if (G.day >= 2 && G.phase === phase && (secs += DT) > 9) break; }
        const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        ok(G.phase === phase && play(G, 2) === play(copy, 2), `a save in the middle of a ${phase === 'open' ? 'carnival' : 'battle'} plays on identically`);
    }
    for (const bad of [{ v: 99 }, null, { v: 1 }]) { let threw = false; try { Gm.deserialize(bad); } catch { threw = true; } ok(threw, 'a strange save is refused'); }
}

if (want('bot')) {
    section('bot');
    const styles = { good: {}, 'no taps': { tap: false }, mismatched: { match: false, tap: false }, 'no carnival': { carnival: false, tap: false } };
    const DAYS = 45, avg = {}, T0 = {};
    for (const [name, o] of Object.entries(styles)) {
        const seeds = name === 'good' ? SEEDS : Math.max(3, SEEDS >> 1);
        let reach = 0, gala = [], loss = 0, len = [], fifth = [];
        for (let s = 1; s <= seeds; s++) {
            const G = Gm.newGame(s * 7919), bot = Bt.makeBot(o);
            let bad = null, start = 0;
            for (let i = 0; i < 4e6 && G.day <= DAYS && !G.gala; i++) {
                const was = G.phase;
                if (i % 6 === 0) Bt.botAct(G, bot);
                if (was !== 'battle' && G.phase === 'battle') start = G.t;
                Gm.step(G, DT);
                for (const e of G.events) if (e.type === 'result') { len.push(G.t - start); if (!e.won) loss++; if (e.won && G.best === 5 && G.result.first) fifth.push(G.day); }
                G.events.length = 0;
                if (i % 30 === 0) {
                    if ([G.gold, G.tickets, G.star, G.cloth].some((v) => !Number.isInteger(v) || v < 0)) bad = 'a purse is broken ' + [G.gold, G.tickets, G.star, G.cloth];
                    if (G.battle?.units.some((u) => !Number.isFinite(u.x) || !Number.isFinite(u.hp) || u.x < -400 || u.hp > u.max)) bad = 'a unit is broken';
                    if (G.battle?.units.length > 24) bad = 'too many units';
                }
                if (bad) break;
            }
            ok(!bad, `${name} seed ${s}: ${bad || 'invariants hold'}`);
            reach += G.best; if (G.gala) gala.push(G.day); loss += 0;
        }
        const mean = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-');
        avg[name] = reach / seeds; T0[name] = { gala, seeds };
        console.log(`  ${name.padEnd(12)} best stage ${avg[name].toFixed(1).padStart(5)} · gala ${gala.length}/${seeds} on day ${mean(gala)} · first boss day ${mean(fifth)} · lost ${(loss / seeds).toFixed(1)} · battle ${mean(len)} s`);
    }
    ok(T0.good.gala.length === T0.good.seeds, `good play always reaches the Gala within ${DAYS} days`);
    ok(avg.good >= avg['no taps'] && avg['no taps'] > avg['no carnival'], 'the carnival is what makes the squad strong');
    ok(avg['no taps'] >= avg.mismatched, 'matching booths beats not matching');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
