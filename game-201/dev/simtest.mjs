/**
 * simtest.mjs: headless checks of Twilight Midway's simulation. No browser.
 *
 *   node game-201/dev/simtest.mjs            ONLY=purity,data,rules,skills,troupe,night,determinism,bot   SEEDS=6   VERBOSE=1
 *
 * purity       js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock
 * data         every girl, booth, monster and land is complete, and has its painted sheet with every pose it needs
 * rules        squad, phases, rewards, drafts, stars, upgrades, treats, morale; nothing can be bought twice or for free
 * skills       each of the seven ultimates does what its card says, and an Encore is worth 20% more
 * troupe       tags, talents, props, friendship, tiredness, jobs, relics, scenes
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
const { VOICES } = await import('../js/voices.js');
const Tr = await import('../js/sim/troupe.js'), St = await import('../js/story.js');
const { ATLAS } = await import('../js/view/atlas.js');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const section = (n) => console.log(`\n== ${n}`);
const DT = C.STEP, act = Gm.act;
const run = (G, secs, until = () => false) => { for (let t = 0; t < secs && !until(); t += DT) Gm.step(G, DT); };
const all = (G, star = 1, lv = 1) => { G.best = Math.max(G.best, 15); for (const g of D.GIRL_IDS) G.girls[g] = { lv, xp: 0, star, dup: 0 }; return G; };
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
        ok((ATLAS[g].hurt ? ATLAS[g].down : ATLAS[g + '-2']?.hurt && ATLAS[g + '-2']?.down && has(g + '-2')) && has('face-' + g) && fs.existsSync(path.join(ROOT, 'audio', `v-${g}.mp3`)) && VOICES[g]?.length === 5, `${g}: hurt, dizzy, four faces and five lines`);
    }
    for (const m of Object.keys(D.MONS)) ok(ATLAS[m]?.idle && ATLAS[m]?.hit && has(m), `${m}: painted, idle and attacking`);
    for (const m of ['slime', 'goblin', 'bee', 'grump', 'acorn', 'owl', 'golem', 'pup', 'wisp', 'gummy', 'ginger', 'bat']) ok(ATLAS[m + '-2']?.walk && ATLAS[m + '-2']?.hurt && has(m + '-2'), `${m}: walking and hurt`);
    for (const a of D.AREAS) ok(ATLAS[a.boss + '-2']?.rage && ATLAS[a.boss + '-2']?.down && has(a.boss + '-2') && has('tall-' + a.id), `${a.boss}: winding up and beaten; ${a.id}: a tall backdrop`);
    for (const b of D.BOOTH_IDS) ok(ATLAS['booth-' + b]?.v1 && ATLAS['booth-' + b]?.v2 && has('booth-' + b), `${b}: painted, simple and grand`);
    for (const [k, t] of [...Object.entries(D.RULES), ...Object.entries(D.EVENTS), ...Object.entries(D.TREATS), ...Object.entries(Tr.PROPS), ...Object.entries(Tr.RELICS)]) ok(has('ic/' + t.icon), `${k}: its icon ${t.icon} is painted`);
    for (const a of D.AREAS) ok(has('bg-' + a.id), `${a.id}: painted land`);
    const met = new Set();
    for (let s = 1; s <= C.STAGES; s++) {
        const w = D.waves(s);
        ok(w.length === (D.rulesOf(s).includes('rush') ? 5 : 3) && w.every((x) => x.length && x.length <= 7 && x.every(([k]) => D.MONS[k])), `stage ${s}: its waves`);
        ok(w.at(-1).some(([k, e]) => e || D.MONS[k].boss), `stage ${s}: ends in a mini-boss`);
        w.flat().forEach(([k]) => met.add(k));
    }
    for (let a = 0; a < 4; a++) { const r = [1, 2, 3, 4].flatMap((i) => D.rulesOf(a * 5 + i)); ok(r.length >= 3 && new Set(r).size === r.length, `land ${a + 1}: no rule comes twice`); }
    for (let s = 21; s < 60; s++) { const r = D.rulesOf(s); ok(new Set(r).size === r.length && r.every((k) => D.RULES[k]) && (s % 5 === 0 || r.length === 2), `stage ${s}: two rules on the endless road`); }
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
    ok([[4, 6], [5, 7], [10, 8], [15, 9]].every(([best, n]) => Gm.pool({ ...G, best }).length === n) && [[9, 7], [10, 8], [15, 9]].every(([best, n]) => D.plots({ best }).length === n), 'Mei comes after the forest, Anaya after the ruins, and each brings her booth');
    const i = G.draft.cards.findIndex((g) => !G.girls[g]), who = G.draft.cards[i];
    ok(act(G, { t: 'pick', i }) && G.girls[who] && G.squad.includes(who) && !G.draft, 'she joins, and takes an empty place in the squad');
    const n = toNight(all(Gm.newGame(5)));
    for (const [d, want] of [[1, 1], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 3]]) { n.draft = { cards: ['mimi', 'pip', 'luna'], star: false }; act(n, { t: 'pick', i: 0 }); ok(n.girls.mimi.star === want, `after another Mimi she has ${want} stars`); }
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
    const E = all(Gm.newGame(4), 3, 150); E.stage = 20; E.best = 19; E.auto = true; E.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(E, { t: 'fight' }); run(E, 300, () => E.phase === 'result');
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
    [G, u] = cast('mei', (G) => foes(G).forEach((f) => { f.hp = f.max = 50000; }), 2.5);
    ok(G.events.filter((e) => e.type === 'lantern').length === 5 && foes(G).some((f) => f.burn > 0) && foes(G).every((f) => f.hp < f.max), 'mei: five lanterns burst over the line, and it burns');
    [G, u] = cast('anaya', (G) => { foes(G)[0].x = 1000; G.battle.units[0].hp = 60; }, .1);
    ok(foes(G).filter((f) => f.bound > 2).length >= 2 && foes(G)[0].x < 900 && G.battle.units[0].shield > 20, 'anaya: foes on strings, the furthest dragged in, the weakest shielded');
    let sun = 0, star = 0, moon = 0;
    for (let i = 0; i < 12; i++) { const [G] = arena('luna'); const u = G.battle.units.find((q) => q.kind === 'luna'); G.rs = i * 7777; u.mana = 100; G.battle.units[0].hp = 50; act(G, { t: 'encore', girl: 'luna' }); run(G, 2); const c = G.events.filter((e) => e.type === 'card'); ok(c.length === 3, 'luna: three cards'); for (const e of c) { if (e.card === 'sun') sun++; if (e.card === 'star') star++; if (e.card === 'moon') moon++; } if (c.some((e) => e.card === 'sun')) ok(G.events.some((e) => e.type === 'heal'), 'luna: Sun heals'); }
    ok(sun && star && moon, 'luna: all three cards come up');
    let jack = 0, low = 0, jd = 0, ld = 0;
    for (let i = 0; i < 24; i++) { const [G] = arena('roxy'); const u = G.battle.units.find((q) => q.kind === 'roxy'); G.rs = i * 99991; u.mana = 100; act(G, { t: 'encore', girl: 'roxy' }); run(G, 1.5); const e = G.events.find((q) => q.type === 'die'); const g = G.events.find((q) => q.type === 'jackpot'); ok(!!g === e.roll > 3, 'roxy: 4 to 6 is the jackpot'); if (g) { jack++; jd += lost(G); ok(G.battle.gold >= g.n && g.n > 0, 'roxy: with gold'); } else { low++; ld += lost(G); } }
    ok(jack && low && jd / jack > ld / low * 1.5, 'roxy: and it hits far harder');
    [G] = cast('choco', (G) => { G.battle.units[0].hp = 10; });
    ok(foes(G).some((f) => f.slow > 0) && lost(G) > 0 && G.battle.units[0].hp > 10, 'choco: slows, fizzes and heals');
    const dmg = (tap) => { let d = 0; for (let i = 0; i < 10; i++) { const [G, u] = arena('sylvie'); G.rs = i; G.auto = !tap; u.mana = 100; if (tap) act(G, { t: 'encore', girl: 'sylvie' }); run(G, tap ? 1.4 : 3); d += G.events.filter((e) => e.type === 'hit' && e.fx === 'gold-arrow').reduce((a, e) => a + e.n, 0); } return d; };
    const r = dmg(true) / dmg(false);
    ok(r > 1.14 && r < 1.26, `an Encore is worth 20% more than Auto (${r.toFixed(2)}x)`);
    encores(arena, foes, lost);
    habits(arena, foes);
}

/** The choices in an Encore: waiting, doubling, chaining, pairs, and a boss to break. */
function troupe() {
    const T = Tr;
    ok(D.GIRL_IDS.every((g) => T.tagsOf(g).length >= 1 && [2, 3].every((k) => T.TALENTS[g][k].length === 2)), 'every girl has a tag and four talents');
    { const G = all(Gm.newGame(1), 3, 5); G.squad = ['bella', 'mimi', 'luna', 'sylvie']; const a = Ba.girlStats(G, 'bella', 0).max; G.squad = ['bella', null, null, 'sylvie']; ok(a / Ba.girlStats(G, 'bella', 0).max > 1.19, 'three Headliners are 20% healthier'); }
    { const G = all(Gm.newGame(1), 2, 5); ok(act(G, { t: 'talent', girl: 'pip', tier: 2, id: 'pie' }) && G.tickets === 4, 'the first choice of an act is free'); ok(!act(G, { t: 'talent', girl: 'pip', tier: 3, id: 'blur' }), 'the second needs three stars'); ok(!act(G, { t: 'talent', girl: 'pip', tier: 2, id: 'glue' }), 'a change of mind costs tickets'); G.tickets = 10; ok(act(G, { t: 'talent', girl: 'pip', tier: 2, id: 'glue' }) && G.tickets === 0, 'ten of them'); }
    { const G = all(Gm.newGame(1)); G.props = { feather: null, tophat: null, stick: null }; const c = Ba.girlStats(G, 'roxy', 2).crit; ok(act(G, { t: 'equip', prop: 'feather', girl: 'roxy' }) && Math.abs(Ba.girlStats(G, 'roxy', 2).crit - c - .07) < 1e-9, 'a feather helps'); act(G, { t: 'equip', prop: 'tophat', girl: 'roxy' }); ok(G.props.feather === null && G.props.tophat === 'roxy', 'one hat at a time'); ok(!act(G, { t: 'equip', prop: 'comet', girl: 'roxy' }), 'nothing you do not have'); G.tickets = 99; const s = T.onSale(G); ok(s.length === 2 && act(G, { t: 'buy', prop: s[0] }) && !act(G, { t: 'buy', prop: s[1] }), 'one prop a day'); }
    { const G = all(Gm.newGame(1)); G.tickets = 99; const c0 = D.treatCost(G); act(G, { t: 'treat', id: 'apple' }); ok(D.treatCost(G) > c0, 'a second treat costs more'); }
    { const G = all(Gm.newGame(2), 1, 1); for (const g of ['bella', 'mimi', 'sylvie', 'luna']) G.girls[g].lv = 20; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); G.auto = true; run(G, 300, () => G.phase === 'result'); ok(G.girls.pip.lv >= 17, 'nobody on the bench falls far behind'); ok(G.girls.bella.bond === 1 && !G.girls.pip.bond, 'friendship grows by fighting'); ok(G.tasks.find((q) => q.id === 'win').n === 1, 'and today\'s job is done'); }
    { const G = toNight(all(Gm.newGame(3))); G.squad = ['bella', 'mimi', null, null]; for (let i = 0; i < 2; i++) { act(G, { t: 'auto' }); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); G.opened = false; } ok(G.girls.bella.tired && !G.girls.pip.tired, 'fighting and working two nights running is tiring'); G.morale = { bella: 1 }; const m = Ba.girlStats(G, 'bella', 0).max; G.girls.bella.tired = false; ok(Ba.girlStats(G, 'bella', 0).max > m, 'which halves her morale'); act(G, { t: 'assign', booth: 'stage', girl: null }); act(G, { t: 'open' }); G.girls.bella.tired = true; run(G, 90, () => G.phase !== 'open'); ok(!G.girls.bella.tired, 'a night off helps'); }
    { const G = all(Gm.newGame(5), 3, 60); G.stage = 25; G.best = 24; G.gala = true; G.auto = true; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); run(G, 400, () => G.phase === 'result'); ok(G.result.won && G.offer?.length === 3 && new Set(G.offer).size === 3 && !act(G, { t: 'dusk' }), 'past the Gala a boss brings a choice of three relics'); const a = Ba.girlStats(G, 'bella', 0); act(G, { t: 'relic', id: G.offer[0] }); const b = Ba.girlStats(G, 'bella', 0); ok(!G.offer && (b.max > a.max || b.atk > a.atk || b.crit > a.crit || b.int < a.int || b.manaGain > a.manaGain || b.guard < a.guard) && act(G, { t: 'dusk' }), 'which stays'); }
    { const S = St.allScenes(); ok(new Set(S.map((s) => s.id)).size === S.length && S.every((s) => s.lines.length && s.lines.every(([g, m, x]) => D.GIRLS[g] && m >= 0 && m < 4 && x.length > 5 && x.length < 170)), `${S.length} scenes, each line fits its box`); ok(D.GIRL_IDS.every((g) => St.BARKS[g] && St.BOWS[g] && St.TITLES[g] && (g === 'bella' || g === 'sylvie' || S.some((s) => s.id === 'join-' + g))), 'everybody has something to say'); }
}
/** The special nights, the act and the wishes. */
function events() {
    for (const k in D.EVENTS) { const G = toNight(all(Gm.newGame(6), 2, 8)); G.show = k; const E = D.EVENTS[k]; act(G, { t: 'auto' }); ok(!(E.shut || []).some((b) => G.assign[b]) && D.BOOTH_IDS.filter((b) => G.assign[b]).length <= (E.limit || 9), `${E.name}: staffing keeps to it`); if (E.shut) ok(!act(G, { t: 'assign', booth: E.shut[0], girl: 'bella' }), `${E.name}: a shut booth stays shut`); const said = Ca.expected(G); ok(act(G, { t: 'open' }), `${E.name}: opens`); run(G, 90, () => G.phase !== 'open'); ok(Math.abs(G.night.served / said - 1) < .22 && G.night.gold > 0, `${E.name}: ${said} promised, ${G.night.served} came`); }
    ok([1, 2].every((d) => !D.eventFor(d)) && Array.from({ length: 40 }, (_, i) => D.eventFor(i + 3, i ? D.eventFor(i + 2) : null)).every((k, i, a) => k && k !== a[i - 1]), 'two plain nights, then never the same twice running');
    // each girl's act: good when it is done as the panel says, and not when it isn't
    const stage1 = (g, seed = 7) => { const G = toNight(all(Gm.newGame(seed))); act(G, { t: 'assign', booth: D.GIRLS[g].booth, girl: g }); act(G, { t: 'open' }); run(G, 20, () => G.night.act); G.events = []; return G; };
    for (const g of D.GIRL_IDS) {
        const kind = D.ACTS[g].kind, K = Ca.ACT[kind], done = (G) => G.events.find((e) => e.type === 'acted');
        let G = stage1(g); ok(G.night.act?.kind === kind, `${g}: her own act (${kind})`);
        if (kind === 'cards') { ok(!act(G, { t: 'act', i: 0 }), 'the cards are still moving'); run(G, 2.6); act(G, { t: 'act', i: Ca.starAt(G.night.act) }); }
        else if (kind === 'copy') { ok(!act(G, { t: 'act', i: 0 }), 'the Prince is still showing it'); run(G, 2.2); for (const i of [...G.night.act.seq]) act(G, { t: 'act', i }); }
        else if (K.hold) { act(G, { t: 'act' }); run(G, 4, () => K.judge(G.night.act) === 3); act(G, { t: 'act', up: true }); }
        else { run(G, .3); run(G, 5, () => !G.night.act || K.judge(G.night.act) === 3); act(G, { t: 'act' }); }
        ok(done(G)?.q === 3, `${g}: done well it is Perfect`);
        G = stage1(g); run(G, .3);
        if (kind === 'cards') { run(G, 2.6); act(G, { t: 'act', i: (Ca.starAt(G.night.act) + 1) % 3 }); } else if (kind === 'copy') { run(G, 2.2); act(G, { t: 'act', i: (G.night.act.seq[0] + 1) % 3 }); } else if (kind === 'fill') { act(G, { t: 'act' }); run(G, 4); } else if (K.hold) { act(G, { t: 'act' }); act(G, { t: 'act', up: true }); } else act(G, { t: 'act' });
        ok(done(G) && done(G).q === 0, `${g}: done badly it is not`);
        G = stage1(g); run(G, 6); ok(done(G)?.missed, `${g}: or not at all`);
    }
    { const G = toNight(all(Gm.newGame(3))); act(G, { t: 'auto' }); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); ok(G.events.filter((e) => e.type === 'act').length === Ca.SHOW.acts, 'three acts a night'); }
    { const G = toNight(all(Gm.newGame(3))); G.squad = ['bella', 'mimi', 'sylvie', 'luna']; for (const g of G.squad) G.girls[g].run = 1; act(G, { t: 'auto', rest: true }); ok(G.squad.filter((g) => !Object.values(G.assign).includes(g)).length === 2 && Object.values(G.assign).filter(Boolean).length === 7, 'a night off for the two weariest, and the street stays lit'); act(G, { t: 'auto' }); ok(D.GIRL_IDS.every((g) => G.assign[D.GIRLS[g].booth] === g), 'her own booth means her own booth'); for (const b of D.BOOTH_IDS) act(G, { t: 'assign', booth: b, girl: null }); act(G, { t: 'assign', booth: 'dart', girl: 'sylvie' }); const own = Ca.rate(G, 'dart').gold; act(G, { t: 'assign', booth: 'dart', girl: 'roxy' }); ok(Math.abs(Ca.rate(G, 'dart').gold / own - .75) < 1e-9, 'an understudy earns three quarters of it'); G.show = 'spies'; G.who = 'roxy'; ok(Ca.rate(G, 'dart').gold === 0, 'watched by spies, she earns nothing'); G.show = 'fans'; ok(Ca.rate(G, 'dart').gold > own * 2, 'with her fan club, a great deal'); ok(D.eventText(G).includes('Roxy'), 'and the card has her name on it'); }
    { const G = all(Gm.newGame(3)); G.girls.bella.tired = true; G.squad = ['bella', 'mimi', null, null]; act(G, { t: 'fight' }); const [a, b] = G.battle.units; ok(Math.abs(a.hp / a.max - .85) < .01 && b.hp === b.max, 'a tired girl starts with 15% less health'); }
    for (const rest of [false, true]) { let said = 0, got = 0; for (let s = 1; s <= 14; s++) { const G = toNight(all(Gm.newGame(s * 53), 2)); G.day = 6; G.stage = 8; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; for (const g of G.squad) G.girls[g].run = 1; for (const b of D.BOOTH_IDS) G.booths[b] = 1 + s % 4; const p = Gm.preview(G, rest); ok(p.tired === (rest ? 2 : 4), 'the button knows who will be tired'); act(G, { t: 'auto', rest }); ok(Ca.takings(G) === p.gold, 'and promises what it does'); said += p.gold; act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); got += G.night.gold - G.night.tipGold; } ok(Math.abs(said / got - 1) < .15, `${rest ? 'two at rest' : 'everybody'}: ${said / 14 | 0} gold promised, ${got / 14 | 0} came`); }
    { const G = toNight(all(Gm.newGame(3))); G.gold = 9999; let n = 0; while (act(G, { t: 'haggle' })) n++; ok(n === C.HAGGLE.times && G.cloth === 2 + n * C.HAGGLE.cloth && G.gold < 9999 - n * C.HAGGLE.cost, 'materials can be had for gold, a few times a day'); }
    { ok(!D.guestFor(4, 4) && D.guestFor(7, 5) === 'boss-jelly' && new Set(Array.from({ length: 30 }, (_, d) => D.guestFor(d, 20)).filter(Boolean)).size === 4, 'beaten bosses come back as guests, all four in turn');
        for (const b in D.GUESTS) for (const job in D.GUEST_JOBS) { const G = toNight(all(Gm.newGame(5))); G.day = 9; G.best = 20; G.guest = b; const calm = Ca.expected(G), c0 = G.cloth; act(G, { t: 'auto' }); const e0 = Ca.expected(G); ok(act(G, { t: 'job', id: job }), `${b}: ${job}`); if (job === 'greet') ok(Ca.expected(G) > e0 * 1.2, 'brings a crowd'); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); const acts = G.events.filter((e) => e.type === 'act'); ok(acts.length === (job === 'show' ? 4 : 3) && acts.filter((e) => e.girl === b).length === (job === 'show' ? 1 : 0), 'the acts are right'); if (job === 'lift') ok(G.cloth >= c0 + 8, 'and carries things'); } }
    { const G = all(Gm.newGame(3), 1, 9); G.stage = 4; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; ok(Ba.keen(G) > 1.3 && Ba.keen({ ...G, story: true }) === 1 && Ba.keen({ ...G, stage: 9 }) === 1, 'stage 4 notices a squad that is ahead of it'); }
    for (const b of D.BOOTH_IDS) { const G = toNight(all(Gm.newGame(4))); Object.assign(G, { gold: 9999, cloth: 99, tickets: 99 }); ok(!act(G, { t: 'master', booth: b }), `${b}: no mastery before the top level`); G.booths[b] = C.MAX_BOOTH; ok(act(G, { t: 'master', booth: b }) && !act(G, { t: 'master', booth: b }) && G.gold === 9999 - D.MASTER_COST.gold && D.MASTERY[b].text, `${b}: mastered once`); }
    for (const g of D.GIRL_IDS) { const G = all(Gm.newGame(4), 2); G.gold = 20000; ok(!act(G, { t: 'gown', girl: g }), `${g}: no costume before three stars`); G.girls[g].star = 3; const a = JSON.stringify(Ba.girlStats(G, g)); ok(act(G, { t: 'gown', girl: g }) && G.gold === 17000 && G.girls[g].gown === 1 && JSON.stringify(Ba.girlStats(G, g)) !== a && ['idle', 'walk', 'wind', 'hit', 'ult', 'joy', 'hurt', 'down'].every((p) => ATLAS[g + '-g']?.[p]), `${g}: her costume, in every pose, makes her stronger`); act(G, { t: 'gown', girl: g }); ok(G.girls[g].gown === 2 && G.gold === 17000, `${g}: and she can change back`); }
    const G = toNight(all(Gm.newGame(8))); act(G, { t: 'auto' }); act(G, { t: 'open' }); run(G, 40, () => G.night.guests.some((g) => g.wish)); const g = G.night.guests.find((q) => q.wish), b = g?.wish; ok(g && act(G, { t: 'wish', id: g.id }) && g.go === b && !act(G, { t: 'wish', id: g.id }), 'a wish is granted once, and she goes there');
}
/** Habits the bosses spoil, a Big one's slam, and who may stand where. */
function habits(arena, foes) {
    { const [G] = arena('sylvie'); G.battle.song = true; const f = foes(G)[0], hp = f.hp; Ba.hurt(G, { ...G.battle.units[0], crit: 0, atk: 100 }, f, 1); const sung = hp - f.hp; f.hp = hp; const u = G.battle.units.find((q) => q.kind === 'sylvie'); u.mana = 100; act(G, { t: 'encore', girl: 'sylvie' }); Ba.hurt(G, { ...G.battle.units[0], crit: 0, atk: 100 }, f, 1); ok(sung < 65 && hp - f.hp > 85 && G.battle.hush === 8 && D.rulesOf(6)[0] === 'choir', 'the choir shields them until an Encore hushes it'); }

    const start = (stage, kind) => { const G = all(Gm.newGame(stage), 3, 20); G.stage = stage; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); G.battle.wave = G.battle.list.length - 1; G.battle.timer = 0; run(G, .1); act(G, { t: 'hurry' }); run(G, .1); const b = G.battle.units.find((u) => (kind ? u.kind === kind : u.boss)); b.hp = b.max = 1e6; G.events = []; return [G, b]; };
    const tap = (G, k) => { const u = G.battle.units.find((q) => q.kind === k); u.mana = 100; act(G, { t: 'encore', girl: k }); };
    { const [G] = arena('sylvie'); const f = foes(G)[0]; Object.assign(f, { elite: true, big: true, tell: 2 }); G.battle.queue.push({ t: 2, act: 'slam', by: f.id }); tap(G, 'sylvie'); ok(!f.tell && f.stun > 2 && !G.battle.queue.some((q) => q.act === 'slam'), 'an Encore stops a Big one winding up'); }
    { const [G, b] = start(10); b.sp = .01; run(G, 3); b.sp = .01; run(G, .1); ok(b.feint && Ba.window4(b) === 0, 'Toadstool\'s second wind-up is a bluff'); b.hp = b.max * .7; const hp = b.hp; tap(G, 'bella'); ok(G.events.some((e) => e.type === 'laughed') && b.fooled, 'falling for it makes him laugh, and better'); G.events = []; run(G, 2.6); ok(G.events.some((e) => e.type === 'bluff') && !G.events.some((e) => e.type === 'slam'), 'and nothing comes of it'); }
    { const [G, b] = start(15); b.sp = .01; run(G, .3); const shut = Ba.window4(b); run(G, .8); ok(shut === 0 && Ba.window4(b) === C.BREAK.window, 'Clockwork\'s guard only opens as the hand passes twelve'); }
    { const [G, b] = start(20); const u = G.battle.units.find((q) => q.kind === 'luna'); u.mana = 190; b.sp = .01; run(G, .1); ok(b.mark === u.id, 'the Duke looks at the fullest bar'); const other = G.battle.units.find((q) => q.kind === 'bella'); ok(Ba.window4(b) === 0, 'while he does, his guard is shut'); tap(G, 'bella'); ok(G.events.some((e) => e.type === 'clang') && b.tell <= .2 && other.mana < 0, 'anyone else\'s Encore bounces off'); run(G, .6); ok(u.mana < 40, 'and he empties the bar'); b.stun = b.broken = 0; b.sp = .01; b.seal = 0; u.mana = 190; run(G, .2); tap(G, D.GIRL_IDS.find((g) => G.battle.units.find((q) => q.id === b.mark)?.kind === g) || 'luna'); ok(!b.mark && Ba.window4(b) > 1, 'hers first, and he stands open'); }
    { const G = all(Gm.newGame(20), 3, 20); G.stage = 20; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); G.battle.wave = 2; G.battle.timer = 0; run(G, .1); act(G, { t: 'hurry' }); run(G, .1); const b = G.battle.units.find((u) => u.boss); b.hp = b.max = 1e6; for (const u of G.battle.units) if (!u.side) u.mana = u.kind === 'mimi' ? 60 : 30; b.sp = .01; run(G, .05); const m = G.battle.units.find((u) => u.id === b.mark); ok(m?.kind === 'mimi', 'he wants the fullest bar, full or not'); const h = b.hp = b.max * .8; run(G, 2.4); ok(m.mana < 40 && b.hp > h && G.battle.fool.emptied === 1, 'and drinks it'); }
    // a player who does what the plate says, word for word, is never laughed at and never hits a shut guard
    for (const stage of [10, 15, 20, 25, 30, 35, 40, 45, 50]) { let bad = 0, asked = 0; for (let s = 1; s < 4; s++) { const [G] = start(stage); G.seed += s; const B = G.battle; for (const u of B.units) { u.max = u.hp = 1e7; }
        for (let t = 0; t < 1500 && G.battle === B; t++) { for (const u of B.units) if (!u.side && u.slot >= 0 && t % 90 === 0) u.mana = [60, 100, 130, 40][(u.slot + t / 90) % 4 | 0];
            const [k] = Ba.orderOf(B), b = B.units.find((u) => u.boss && u.tell > 0), ready = B.units.filter((u) => !u.side && u.slot >= 0 && u.hp > 0 && !u.stun && u.mana >= 100), go = !b ? null : k === 'ask' ? (b.feint ? null : Ba.atTwelve(b) && ready[0]) : b.mark ? (Ba.orderOf(B)[1].includes('now') || Ba.orderOf(B)[1].includes('first') ? ready.find((u) => u.id === b.mark) : null) : k === 'now' ? ready[0] : null;
            if (go) { asked++; if (!Ba.safe4(b, go) && k !== 'ask') bad++; act(G, { t: 'encore', girl: go.kind }); } G.events = []; run(G, 1 / 30); bad += G.events.filter((e) => e.type === 'laughed' || e.type === 'clang').length; } }
        ok(!bad && asked > 5, `stage ${stage}: doing what the plate says is never punished (${asked} Encores, ${bad} punished)`); }
    { const G = all(Gm.newGame(3), 3, 30); G.phase = 'night'; G.cloth = 100; G.tickets = 200; G.best = 19; const no = act(G, { t: 'garland' }); G.best = 20; G.day = 9; for (const b of Object.keys(G.assign)) G.assign[b] = null; act(G, { t: 'auto' }); const yes = act(G, { t: 'garland' }); ok(!no && yes && G.lights === 1 && G.cloth === 80 && G.tickets === 170 && D.garland(G).cloth === 28 && Gm.deserialize(Gm.serialize(G)).lights === 1, 'lantern strings: after the Gala, dearer each time, and saved'); }
    { const G = all(Gm.newGame(13), 3, 20); G.stage = 13; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); const B = G.battle; for (const u of B.units) if (!u.side) { u.hp = u.max = 1e6; u.mana = u.kind === 'luna' ? 0 : 50; } B.wave = 1; B.timer = 0; run(G, .05);
        ok(B.charm?.does === 'heal' && Ba.orderOf(B)[1].includes('Luna'), 'the bubble asks for the girl who is furthest from ready, and the plate names her');
        for (const u of B.units) if (u.side) { u.max = u.hp = 1e6; u.hp = 5e5; } const syl = B.units.find((u) => u.kind === 'sylvie'), luna = B.units.find((u) => u.kind === 'luna'); syl.mana = luna.mana = 100;
        ok(Ba.cue(B, syl) === 'hold' && Ba.cue(B, luna) === 'now', 'and so do the portraits'); const h0 = B.units.filter((u) => u.side).reduce((a, u) => a + u.hp, 0); B.charm.t = 10; act(G, { t: 'encore', girl: 'sylvie' }); ok(B.charm.foul && B.units.filter((u) => u.side).reduce((a, u) => a + u.hp, 0) > h0, 'anyone else feeds it');
        B.charm.foul = false; B.charm.t = 13.8; syl.mana = 100; ok(!act(G, { t: 'encore', girl: 'sylvie' }) && syl.mana === 100 && !B.charm.foul, 'a tap already on its way when the bubble appears does not count'); act(G, { t: 'encore', girl: 'luna' }); ok(!B.charm && B.pops === 1 && B.units.filter((u) => u.side).every((u) => u.stun > 2), 'the right one pops it and stuns the wave'); }
    { const G = all(Gm.newGame(5), 3, 20), hp = () => { G.stage = 13; G.phase = 'day'; act(G, { t: 'fight' }); G.battle.wave = 2; G.battle.timer = 0; run(G, .05); return G.battle.units.find((u) => u.elite).max; }; const a = hp(); G.lost = 1; const b = hp(); G.lost = 4; const c = hp(); ok(a === b && Math.abs(c / a - .85) < .01, 'foes who keep winning get tired'); }
    { let fed = 0, kept = 0; for (let s = 1; s < 9; s++) { const G = all(Gm.newGame(s), 3, 20); G.stage = 13; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); const B = G.battle; for (const u of B.units) { u.hp = u.max = 1e6; u.mana = 110; } B.wave = 1; B.timer = .1; G.events = []; for (const u of B.units) act(G, { t: 'encore', girl: u.kind }); run(G, .4); fed += G.events.filter((e) => e.type === 'sheltered').length; kept += B.units.filter((u) => !u.side && u.mana >= 100).length; } ok(!fed && kept >= 16, `Encores asked for between waves are never fed to a bubble (${fed} fed, ${kept} kept)`); }
    { const G = all(Gm.newGame(11), 3, 20); G.stage = 11; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); const B = G.battle; B.wave = 2; B.timer = 0; run(G, .05); const f = B.units.find((u) => u.elite), b = B.units.find((u) => u.kind === 'bella'), m = B.units.find((u) => u.kind === 'mimi'); for (const u of B.units) u.mana = 0; b.mana = 100; f.sp = 3;
        ok(Ba.cue(B, b) === 'hold' && Ba.orderOf(B)[1].includes('keep one'), 'the last full bar is kept back for the Big one'); m.mana = 100; ok(Ba.cue(B, b) === '', 'with two, one is free to go'); b.mana = m.mana = 0; f.tell = .5; ok(Ba.orderOf(B)[1].startsWith('Nobody'), 'and the plate never shouts at a squad with nothing left'); }
    { const G = all(Gm.newGame(11), 3, 20); G.stage = 11; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); const B = G.battle; for (const u of B.units) if (!u.side) u.hp = u.max = 1e6; B.wave = 2; B.timer = 0; run(G, .05); const f = B.units.find((u) => u.elite); f.hp = f.max = 1e7; for (let i = 0; i < 900 && !(f.tell > 0); i++) run(G, 1 / 30); const go = (k) => { B.units.find((u) => u.kind === k).mana = 100; act(G, { t: 'encore', girl: k }); };
        go('sylvie'); ok(f.tell > 0 && B.fool.soon === 1 && Ba.orderOf(B)[0] === 'wait', 'too soon: the Big one shrugs it off'); for (let i = 0; i < 200 && f.tell > .5; i++) run(G, 1 / 60); B.units.find((u) => u.kind === 'luna').mana = 100; ok(Ba.orderOf(B)[1].startsWith('NOW'), 'the plate says when'); go('luna'); ok(!(f.tell > 0) && f.broken > 4 && B.perfect === 1, 'and at the last moment he falls over'); }
    { const G = all(Gm.newGame(7), 3, 30); G.stage = 7; act(G, { t: 'fight' }); let far = 0; for (let i = 0; i < 1200 && G.battle; i++) { run(G, 1 / 30); const c = G.battle?.units.find((u) => u.cart), S = G.battle?.units.filter((u) => u.slot >= 0 && u.hp > 0 && !(u.dove > 0)) || []; if (c && S.length && G.battle.mode === 'fight') far = Math.max(far, Math.min(...S.map((u) => u.x)) - c.x); } ok(far < 420, `the cart keeps up with the squad (${Math.round(far)} behind at most)`); }
    { const [G, b] = start(10); for (const u of G.battle.units) if (!u.side) u.x = u.kind === 'bella' ? b.x - 200 : 200; b.face = 1; b.sp = .01; run(G, .05); ok(b.tell > 0 && b.face === -1, 'a boss faces the squad when he winds up'); b.x += 0; const p = b.face; run(G, 1); ok(b.face === p, 'and keeps facing it'); }
    { const [G, b] = start(5); let inside = 0; for (let i = 0; i < 900; i++) { Gm.step(G, DT); if (i > 200 && G.battle?.units.some((u) => !u.side && u.slot >= 0 && u.hp > 0 && u.x > b.x)) inside++; } ok(inside < 20, `nobody hides the King (${inside})`); }
    ok(Gm.newGame(1) && (() => { const G = Gm.newGame(1); act(G, { t: 'fight' }); let t = 0; while (t < 20 && !G.battle.units.some((u) => u.mana >= 100)) { Gm.step(G, DT); t += DT; } return t < 9; })(), 'the first Encore glows within nine seconds');
}
function encores(arena, foes, lost) {
    const mana = (G, k, n = 100) => { const u = G.battle.units.find((q) => q.kind === k); u.mana = n; return u; };
    { const [G, u] = arena('sylvie'); u.mana = 100; run(G, 5); ok(G.ults === 0 && u.mana > 100, 'a full bar waits for the player, and keeps filling'); run(G, 60); ok(u.mana === C.ENCORE.max, 'up to a double'); act(G, { t: 'encore', girl: 'sylvie' }); ok(u.mana === 0 && G.events.some((e) => e.type === 'ult' && e.dbl), 'which takes it all'); }
    { const [G, u] = arena('sylvie'); u.mana = 160; act(G, { t: 'encore', girl: 'sylvie' }); ok(u.mana === 60, 'a tap in between wastes nothing'); }
    { const [G] = arena('mimi'); mana(G, 'mimi'); mana(G, 'bella'); act(G, { t: 'encore', girl: 'mimi' }); run(G, 1); act(G, { t: 'encore', girl: 'bella' }); const n = G.events.filter((e) => e.type === 'ult').map((e) => e.n); ok(n.join() === '1,2' && G.pairs.pride === 1, 'two close together are a combo, and Mimi then Bella is a pair move'); const cub = G.battle.units.find((q) => q.kind === 'cub'); ok(cub.shield > cub.max * .5, 'which shields the cub'); }
    { const [G] = arena('mimi'); mana(G, 'mimi'); mana(G, 'bella'); act(G, { t: 'encore', girl: 'bella' }); run(G, 1); act(G, { t: 'encore', girl: 'mimi' }); ok(!G.pairs.pride, 'the other way round it is not'); run(G, 4); mana(G, 'bella'); act(G, { t: 'encore', girl: 'bella' }); ok(G.battle.combo.n === 1, 'and a combo goes cold'); }
    { const G = all(Gm.newGame(8)); G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); run(G, 20, () => G.battle.mode === 'fight'); foes(G).forEach((f) => { f.hp = f.max = 1e6; }); for (const k of G.squad) { mana(G, k); act(G, { t: 'encore', girl: k }); run(G, .4); } ok(G.finales === 1 && G.battle.combo.n === 4, 'four in a row are a Grand Finale'); mana(G, 'bella'); act(G, { t: 'encore', girl: 'bella' }); ok(G.battle.combo.n === 1, 'and the next one starts over'); }
    const hit = (link) => { let d = 0; for (let i = 0; i < 12; i++) { const [G] = arena('sylvie'); G.rs = i * 31; mana(G, 'bella'); mana(G, 'sylvie'); act(G, { t: 'encore', girl: 'bella' }); run(G, link ? .5 : 3.2); act(G, { t: 'encore', girl: 'sylvie' }); run(G, 1.4); d += G.events.filter((e) => e.type === 'hit' && e.fx === 'gold-arrow').reduce((a, e) => a + e.n, 0); } return d; };
    ok(Math.abs(hit(true) / hit(false) - C.ENCORE.combo[1]) < .07, 'a linked Encore is stronger');
    // bosses
    const boss = (stage, hp = 1e6) => { const G = all(Gm.newGame(stage), 3, 20); G.stage = stage; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); G.battle.wave = 2; G.battle.timer = 0; run(G, .1); ok(G.battle.mode === 'enter' && act(G, { t: 'hurry' }), `stage ${stage}: he makes an entrance, and can be hurried`); run(G, .1); ok(G.battle.mode === 'fight', 'then it starts'); const b = G.battle.units.find((u) => u.boss); if (hp) b.hp = b.max = hp; G.battle.units.forEach((u) => { if (!u.side) u.hp = u.max = 1e6; }); return [G, b]; };
    { const [G, b] = boss(5); b.sp = .01; run(G, .1); ok(b.tell > 2, 'he winds up'); const brk = b.brk; mana(G, 'bella'); act(G, { t: 'encore', girl: 'bella' }); ok(b.brk - brk >= C.BREAK.encore * C.BREAK.window, 'an Encore in that moment breaks five times as much'); mana(G, 'mimi', 200); act(G, { t: 'encore', girl: 'mimi' }); ok(b.broken > 4.9 && b.stun > 4.9 && !G.battle.queue.some((q) => q.act === 'slam') && G.battle.breaks === 1, 'and two of them break him: stunned, his move cancelled'); G.events = []; run(G, 3); ok(!G.events.some((e) => e.type === 'slam'), 'it never comes'); }
    { const [G, b] = boss(5); b.sp = .01; run(G, 3); ok(G.events.some((e) => e.type === 'slam'), 'left alone, it does'); }
    const half = (stage) => { const [G, b] = boss(stage); b.hp = b.max / 2 + 1; run(G, 4); return [G, b]; };
    { const [G] = half(5); const k = G.battle.units.filter((u) => u.boss); ok(k.length === 2 && k[0].max === k[1].max, 'King Jelly becomes two kings'); }
    { const [G, b] = half(10); const m = G.battle.units.filter((u) => u.heals); ok(m.length === 3 && G.events.some((e) => e.type === 'mend') && b.phase === 2, 'Old Man Toadstool plants three healers'); }
    { const [G, b] = half(15); ok(b.clock > 0 && b.clock < 10, 'Grandfather Clockwork winds his clock'); b.brk = 59; mana(G, 'bella'); act(G, { t: 'encore', girl: 'bella' }); ok(b.clock === 0 && b.broken > 0, 'which breaking him stops'); const [H, c] = half(15); c.stun = c.broken = 0; run(H, 12, () => H.events.some((e) => e.type === 'strike12')); ok(H.events.some((e) => e.type === 'strike12') || H.battle.breaks > 0, 'or it strikes'); }
    { const [G, b] = half(20); const a = G.battle.units.find((u) => u.sealed); ok(a && a.mana === 0 && b.seal === a.id && !act(G, { t: 'encore', girl: a.kind }), 'Duke Gobstopper steals a mana bar'); b.brk = 59.9; mana(G, G.battle.units.find((u) => !u.side && !u.pet && !u.sealed).kind); act(G, { t: 'encore', girl: G.battle.units.find((u) => !u.side && !u.pet && !u.sealed).kind }); ok(!a.sealed, 'and has to give it back'); }
    // rules of the road
    const on = (stage) => { const G = all(Gm.newGame(stage * 3), 3, 12); G.stage = stage; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; act(G, { t: 'fight' }); return G; };
    { const G = on(2); G.battle.wave = 1; G.battle.timer = 0; run(G, .1); const t = G.battle.units.find((u) => u.thief); ok(!!t, 'a treasure goblin comes'); const g = G.battle.gold; t.hp = 1; t.x = 400; run(G, 3, () => G.events.some((e) => e.type === 'caught')); ok(G.events.some((e) => e.type === 'caught') && G.battle.gold > g + 40, 'catching him pays'); const H = on(2); H.battle.wave = 1; H.battle.timer = 0; run(H, .1); H.battle.units.forEach((u) => { if (u.side) u.hp = u.max = 1e6; }); run(H, 13); ok(H.events.some((e) => e.type === 'fled'), 'or he gets away'); }
    { const G = on(3); G.battle.wave = 1; G.battle.timer = 0; run(G, .1); ok(G.battle.units.filter((u) => u.side && u.x < 100).length === 2, 'an ambush comes from behind'); }
    { const G = on(4); ok(G.battle.list.length === 5, 'a rush is five waves'); }
    { const G = on(9); ok(G.battle.units.find((u) => u.kind === 'sylvie').range < 400, 'fog shortens every shot'); }
    { const G = on(7); for (const u of G.battle.units) if (!u.side) u.hp = u.max *= 2; run(G, 300, () => G.phase === 'result'); ok(G.result.won && G.result.cart && G.result.tickets > 6, 'a cart brought through pays'); }
    { const G = on(4); ok(act(G, { t: 'retreat' }) && G.phase === 'result' && !G.result.won, 'a retreat ends the battle as a loss'); }
}

if (want('troupe')) { section('troupe'); troupe(); }

if (want('night')) {
    section('night');
    events();
    const night = (setup) => { let sum = 0, tk = 0, st = 0, tips = 0, v = 0; for (let s = 1; s <= 8; s++) { const G = toNight(all(Gm.newGame(s * 31))); G.stage = 5; setup(G); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); ok(G.phase === 'night' && G.opened && !G.night.guests.length, 'the carnival closes and everyone goes home'); sum += G.night.gold; tk += G.night.tickets; st += G.night.star; v += G.night.served; } return { gold: sum / 8, tk: tk / 8, st: st / 8, v: v / 8 }; };
    const full = night((G) => act(G, { t: 'auto' }));
    const wrong = night((G) => D.BOOTH_IDS.forEach((b, i) => act(G, { t: 'assign', booth: b, girl: D.BOOTHS[D.BOOTH_IDS[(i + 1) % 7]].girl })));
    const one = night((G) => act(G, { t: 'assign', booth: 'dart', girl: 'sylvie' }));
    const pair = night((G) => { act(G, { t: 'assign', booth: 'dart', girl: 'sylvie' }); act(G, { t: 'assign', booth: 'stage', girl: 'bella' }); });
    console.log(`  a night at stage 5: all seven matched ${full.gold | 0} gold, ${full.tk} tickets, ${full.st} starlight, ${full.v | 0} guests · all mismatched ${wrong.gold | 0} · darts alone ${one.gold | 0} · darts and stage ${pair.gold | 0}`);
    ok(full.gold > wrong.gold * 1.7, 'matching girls to booths about doubles the takings');
    ok(pair.v > one.v * 1.2, 'the Main Stage draws a bigger crowd');
    for (const [n, lv] of [[2, 1], [4, 3], [7, 1], [7, 5], [9, 3]]) {
        let said = 0, came = 0;
        for (let s = 1; s <= 12; s++) { const G = toNight(all(Gm.newGame(s * 17))); G.booths.stage = lv; for (const g of ['bella', 'sylvie', 'mimi', 'luna', 'pip', 'roxy', 'choco', 'mei', 'anaya'].slice(0, n)) act(G, { t: 'assign', booth: D.GIRLS[g].booth, girl: g }); said += Ca.expected(G); act(G, { t: 'open' }); run(G, 90, () => G.phase !== 'open'); came += G.night.served; }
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
    const styles = { good: {}, 'no taps': { tap: false }, masher: { mash: true }, mismatched: { match: false, tap: false }, 'no carnival': { carnival: false, tap: false } };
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
                    if (G.battle?.units.length > 50) bad = 'too many units';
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
    { let lost = 0, days = 0; for (let s = 1; s <= 4; s++) { const G = Gm.newGame(s * 101), b = Bt.makeBot(); act(G, { t: 'story', on: true }); for (let i = 0; i < 4e6 && G.day <= DAYS && !G.gala; i++) { if (i % 6 === 0) Bt.botAct(G, b); Gm.step(G, DT); for (const e of G.events) if (e.type === 'result' && !e.won) lost++; G.events.length = 0; } days += G.gala ? G.day : 99; } ok(lost === 0 && days / 4 < 24, `Story Mode reaches the Gala without losing a battle (day ${days / 4}, lost ${lost})`); }
    // between bosses: the same ordinary fights, by somebody who times the Big one and pops the bubble with the right girl, and by somebody who taps whatever glows
    { let read = 0, mash = 0, n = 0; const at = new Set([8, 13, 16, 17, 18, 19]); for (let s = 1; s <= 6; s++) { const G = Gm.newGame(s * 911), b = Bt.makeBot(), saves = {}; for (let i = 0; i < 4e6 && G.stage < 20; i++) { if (G.phase === 'day' && at.has(G.stage)) saves[G.stage] ??= JSON.stringify(Gm.serialize(G)); if (i % 6 === 0) Bt.botAct(G, b); Gm.step(G, DT); G.events.length = 0; }
        for (const k in saves) for (let r = 0; r < 3; r++) { n++; for (const how of [{}, { mash: true }]) { const H = Gm.deserialize(JSON.parse(saves[k])), q = Bt.makeBot(how); H.rs = (H.rs + r * 7919) | 0; for (const g in H.girls) H.girls[g].lv = Math.round(H.girls[g].lv * [1, .94, .88][r]); for (let i = 0; i < 4e5 && H.phase !== 'result'; i++) { if (i % 6 === 0) Bt.botAct(H, q); Gm.step(H, DT); H.events.length = 0; } if (H.result?.won) how.mash ? mash++ : read++; } } }
        console.log(`  ordinary stages: doing what the portraits say wins ${Math.round(100 * read / n)}%, tapping at once ${Math.round(100 * mash / n)}%`); ok(read / n > mash / n + .07 && read / n > .8, 'an ordinary fight rewards thinking too'); }
    // the critic's policy test: the same fights, by somebody who reads the boss and by somebody who fires at every wind-up
    { let read = 0, blind = 0, n = 0; for (const stage of [10, 15, 20]) for (let s = 1; s <= 9; s++) { const G = Gm.newGame(s * 911), b = Bt.makeBot(); for (let i = 0; i < 4e6 && !(G.stage === stage && G.phase === 'day'); i++) { if (i % 6 === 0) Bt.botAct(G, b); Gm.step(G, DT); G.events.length = 0; }
        const save = JSON.stringify(Gm.serialize(G)); for (let r = 0; r < 2; r++) { n++; for (const how of [{}, { blind: true }]) { const H = Gm.deserialize(JSON.parse(save)), q = Bt.makeBot(how); H.rs = (H.rs + r * 7919) | 0; for (let i = 0; i < 4e5 && H.phase !== 'result'; i++) { if (i % 6 === 0) Bt.botAct(H, q); Gm.step(H, DT); H.events.length = 0; } if (how.blind) blind += H.result.won; else read += H.result.won; } } }
        console.log(`  bosses 10, 15, 20: reading the trick wins ${Math.round(100 * read / n)}%, firing at every wind-up ${Math.round(100 * blind / n)}%`); ok(read / n > blind / n + .12 && read / n > .7, 'reading a boss decides the fight'); }
    ok(T0.good.gala.length === T0.good.seeds, `good play always reaches the Gala within ${DAYS} days`);
    ok(avg.good >= avg['no taps'] && avg['no taps'] > avg['no carnival'], 'the carnival is what makes the squad strong');
    ok(avg['no taps'] >= avg.mismatched, 'matching booths beats not matching');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
