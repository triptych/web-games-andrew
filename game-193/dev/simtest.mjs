/**
 * simtest.mjs: Ink Against the Void, headless. No browser.
 *   node game-193/dev/simtest.mjs           ONLY=purity,rules,data,home,journey,save,bot,balance   SEEDS=6  VERBOSE=1
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), SEEDS = +(process.env.SEEDS || 6);
const want = (n) => !ONLY.length || ONLY.includes(n);
const Gm = await import('../js/sim/game.js'), Bt = await import('../js/sim/battle.js'), Bot = await import('../js/sim/bot.js'), St = await import('../js/sim/stats.js');
const H = await import('../js/sim/home.js'), Jn = await import('../js/sim/journey.js');
const { SKILLS, HERO_SKILLS } = await import('../js/sim/data/skills.js'), { FOES, TRAITS, PLEAS } = await import('../js/sim/data/foes.js'), { COMPANIONS, BOND_AT } = await import('../js/sim/data/companions.js');
const { STATIONS, INSIGHTS, PATHS, CHARMS } = await import('../js/sim/data/base.js'), { MARKS, BOONS, KEEPSAKES } = await import('../js/sim/data/marks.js'), { REGIONS, FAR, RULES, ECHO_RULES } = await import('../js/sim/data/regions.js'), { EVENTS } = await import('../js/sim/data/events.js');
const { GOALS, CINE, LESSON } = await import('../js/sim/data/story.js'), { WHEEL, feeds, overcomes } = await import('../js/sim/data/elements.js'), { makeRng } = await import('../js/rng.js'), C = await import('../js/config.js');
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const section = (n) => console.log('== ' + n);
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
/** A battle set up by hand: levels, party, foes. */
function arena(list, { party = [], level = 10, el = 'metal', lvl = 5, seed = 5, skills = [] } = {}) {
    const G = Gm.newGame(seed); G.hero.level = level; G.hero.el = el; G.party = party;
    for (const p of party) G.comp[p].joined = true;
    for (const s of skills) G.hero.skills[s] = { rank: 1, tech: null };
    if (skills.length) G.hero.loadout = skills;
    Bt.startBattle(G, { list, lvl }); G.events.length = 0;
    return G;
}
const foe = (G, i = 0) => G.B.units.filter((u) => u.side === 'e')[i], me = (G, i = 0) => G.B.units[i];

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), f + ' is pure');
        ok(!/from '.*(view|ui|audio|save|main|media)/.test(src), f + ' imports nothing from the outside');
    }
}
if (want('data')) {
    section('data');
    const art = (d) => new Set(fs.readdirSync(path.join(ROOT, 'art', d)).map((f) => f.replace('.webp', '')));
    const pup = art('pup'), icon = art('icon'), por = art('por');
    for (const f of Object.values(FOES)) { ok(pup.has(f.id), 'puppet for ' + f.id); ok(!f.trait || TRAITS[f.trait], 'trait text ' + f.trait); ok(f.moves.some((m) => m.k === 'hit'), f.id + ' can always strike'); ok(f.lore.length > 40, 'lore ' + f.id); ok(f.boss ? BOONS[f.id] || f.voidling : f.ask, 'what it says ' + f.id); }
    for (const s of Object.values(SKILLS)) { ok(icon.has(s.icon), `icon ${s.icon} for ${s.id}`); ok(s.kind === 'special' || s.kind === 'buff' || s.pow > 0, s.id + ' has power'); }
    for (const h of HERO_SKILLS) ok(SKILLS[h.id], 'hero skill ' + h.id);
    for (const c of Object.values(COMPANIONS)) { ok(pup.has(c.id) && por.has(c.id) && por.has(c.id + '-warm'), 'art for ' + c.id); ok(c.chapters.length === 5 && c.chapters.every((x) => x.a.length === 2 && x.a.some((a) => a[2])), c.id + ': five chapters, each with an answer that listens'); ok(typeof c.age === 'string' || c.age >= 21, c.id + ' is an adult'); ok(c.skills.every((s) => SKILLS[s]), c.id + ' skills'); ok(c.vow && c.proposal, c.id + ' vow'); }
    const { QUESTS } = await import('../js/sim/data/quests.js');
    for (const c of Object.keys(COMPANIONS)) ok(QUESTS[c]?.a.length === 2 && KEEPSAKES[c]?.length === 2, c + ' has an errand and two keepsakes');
    for (const f of Object.values(FOES)) ok(f.boss || f.id === 'shadow' || PLEAS[f.id], 'what it wants before it listens: ' + f.id);
    for (const id of [...Object.values(FAR).map((x) => x.rule), ...ECHO_RULES]) ok(RULES[id] && icon.has(RULES[id].icon) && ['battle', 'journey', 'game'].some((f) => fs.readFileSync(path.join(ROOT, `js/sim/${f}.js`), 'utf8').includes(`'${id}'`)) || id === 'nocurtain', 'road rule ' + id);
    ok(Object.values(MARKS).filter((m) => m.pair).length >= 6, 'marks that need two families');
    for (const m of Object.values(MARKS)) ok(icon.has(m.icon), 'mark icon ' + m.icon);
    for (const r of REGIONS) { ok([...r.foes, r.elite, r.boss].every((f) => FOES[f]), 'region ' + r.id); ok(r.foes.every((f) => !FOES[f].boss && !FOES[f].elite), 'commons ' + r.id); }
    for (const [i, p] of INSIGHTS.entries()) if (i) ok(p.length === 2, 'insight pair ' + i);
    // no modifier may be promised in the data and read nowhere
    const code = ['stats', 'battle', 'journey', 'home'].map((f) => fs.readFileSync(path.join(ROOT, `js/sim/${f}.js`), 'utf8')).join('\n'), keys = new Set();
    const add = (o) => Object.keys(o || {}).forEach((k) => keys.add(k));
    for (const m of Object.values(MARKS)) add(m.mods); for (const k of Object.values(KEEPSAKES).flat()) add(k.mods); for (const b of Object.values(BOONS)) { add(b.slay.mods); add(b.free.mods); } for (const p of INSIGHTS.flat()) add(p?.mods); for (const p of Object.values(PATHS)) for (const n of p.nodes) add(n.mods); for (const c of Object.values(CHARMS)) add(c.mods);
    for (const s of Object.values(STATIONS)) for (const p of Object.values(s.perks).flat()) add(p.mods);
    for (const k of keys) ok(new RegExp(`\\bm\\??\\.${k}\\b|\\(G\\)\\.${k}\\b|\\}\\)\\.${k}\\b`).test(code), `modifier "${k}" is read by a rule`);
    for (const e of WHEEL) ok(overcomes(e) === feeds(feeds(e)), e + ' overcomes the phase two along');
    ok(EVENTS.every((e) => icon.has(e.icon) && e.choices.length === 2), 'events');
    ok(CINE.length === 9 && CINE.every((c) => fs.existsSync(path.join(ROOT, 'art', c.img + '.webp'))), 'nine cinematic stills');
}
if (want('rules')) {
    section('rules');
    let G = arena(['kasa', 'kasa'], { party: ['mei', 'oye'], skills: ['ember', 'stonefall', 'crescent', 'rain'] }), B = G.B;
    ok(B.qi === C.QI.start, 'a battle starts with Qi ' + C.QI.start);
    const q = B.qi; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' });
    ok(B.qi === q + 1, 'a plain strike gives 1 Qi'); ok(!Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }), 'nobody acts twice in a round');
    ok(B.flow.last === 'metal' && B.flow.n === 1, 'the first stroke starts the Flow');
    ok(Bt.nextFlow(B, 'water').n === 2 && Bt.nextFlow(B, 'water').move === 'grow', 'Metal feeds Water: the Flow grows');
    ok(Bt.nextFlow(B, 'metal').move === 'hold', 'the same phase holds it'); ok(Bt.nextFlow(B, 'wood').n === 1, 'any other phase starts again');
    ok(Bt.matchup('metal', 'wood') === C.WEAK && Bt.matchup('water', 'wood') === C.FED && Bt.matchup('ink', 'wood') === 1, 'Metal overcomes Wood, Water feeds it, Ink is neither');
    // expectation is what happens
    G = arena(['kelpie'], { skills: ['tide', 'ember'], lvl: 20 }); B = G.B; me(G).crit = 0;
    const e = Bt.expect(G, B, me(G), SKILLS.ember, foe(G)), hp = foe(G).hp; Gm.act(G, { t: 'act', u: 'p0', s: 'ember', to: 'e0' });
    ok(near(hp - G.events.concat([]).filter((x) => x.type === 'hit' && !x.dot).reduce((a, x) => a + x.v, 0), hp - e), 'the preview is what the stroke does');
    // strings: weakness + cut
    G = arena(['cusith'], { skills: ['crescent'], lvl: 20, party: ['oye'] }); B = G.B;
    Gm.act(G, { t: 'act', u: 'p0', s: 'crescent', to: 'e0' });
    ok(foe(G).collapsed && foe(G).strings === 0, 'Crescent Cut on Wood takes two strings: it Collapses'); ok(foe(G).intents.length === 0, 'and loses what it was going to do');
    const hp0 = me(G).hp + me(G, 1).hp; Gm.act(G, { t: 'end' });
    ok(me(G).hp + me(G, 1).hp === hp0 && G.B.round === 2, 'a Collapsed foe does nothing on its turn'); ok(foe(G).collapsed === 2, 'and is still down for the party\'s next turn');
    Gm.act(G, { t: 'end' }); ok(!foe(G).collapsed && foe(G).strings === 2, 'then it gets up with its strings tied again');
    // Great Character
    G = arena(['yeti', 'yeti'], { skills: ['willow'], lvl: 30, party: ['oye'] }); B = G.B; B.flow = { last: 'water', n: 4 }; me(G).hp = 40;
    Gm.act(G, { t: 'act', u: 'p0', s: 'willow', to: 'e0' });
    ok(G.events.some((x) => x.type === 'character' && x.el === 'wood') && me(G).hp > 60, 'the fifth step in Wood writes Life and heals'); ok(B.flow.n === 0, 'and the Flow is spent');
    for (const el of WHEEL) { const G2 = arena(['yeti', 'krampus'], { party: ['shiori'], lvl: 30, skills: ['ember'] }); G2.comp.shiori.bond = 99; G2.B.units[1].used = {}; G2.B.qi = 9; G2.B.flow = { last: el, n: 2 }; const r = Gm.act(G2, { t: 'act', u: 'p1', s: 'shiori4' }); ok(r && G2.events.some((x) => x.type === 'character' && x.el === el), 'Our Own Ending writes ' + el); }
    // Release
    G = arena(['kasa', 'wisp'], { skills: ['rain'], lvl: 5, party: ['oye'] }); B = G.B; ok(!Bt.canRelease(B, foe(G)), 'a fresh foe will not listen');
    foe(G).hp = foe(G).maxhp * 0.3; foe(G).st.burn = { n: 2, v: 1 }; ok(!Bt.canRelease(B, foe(G)), 'nor a paper umbrella while it is Burning'); foe(G).st = {}; const q2 = B.qi; ok(Gm.act(G, { t: 'act', u: 'p0', s: 'release', to: 'e0' }), 'under 35% it will'); ok(B.freed[0] === 'kasa' && B.qi <= q2, 'and it leaves the stage');
    // traits
    G = arena(['kappa'], { skills: ['stonefall'], lvl: 25 }); Gm.act(G, { t: 'act', u: 'p0', s: 'stonefall', to: 'e0' }); ok(foe(G).collapsed, 'Earth spills the Kappa\'s dish');
    G = arena(['draugr'], { skills: ['tide'], lvl: 1, level: 30, party: ['oye'] }); foe(G).hp = 1; Gm.act(G, { t: 'act', u: 'p0', s: 'tide', to: 'e0' }); ok(foe(G).risen && foe(G).alive, 'the Draugr gets up once');
    G = arena(['domovoi'], { lvl: 5 }); foe(G).hp = foe(G).maxhp * 0.6; ok(!Bt.canRelease(G.B, foe(G)), 'the Domovoi wants its supper'); G.B.poured = true; ok(Bt.canRelease(G.B, foe(G)), 'and then listens at 65%');
    G = arena(['orochi'], { skills: ['crescent'], lvl: 30 }); ok(foe(G).acts === 3 && foe(G).intents.length >= 3, 'the Orochi acts three times'); Bt.cut(G, G.B, foe(G), 9); ok(foe(G).acts === 2, 'each Collapse takes a head');
    G = arena(['tsuchigumo'], { lvl: 5 }); foe(G).intents = [{ k: 'charge', name: 'x', pow: 2, target: 'p0' }]; Gm.act(G, { t: 'end' }); ok(foe(G).intents[0].k === 'unleash', 'a charge is shown for a whole round before it lands'); Bt.cut(G, G.B, foe(G), 9); ok(!foe(G).intents.length && !foe(G).charging, 'and Collapse interrupts it'); Gm.act(G, { t: 'end' }); ok(foe(G).collapsed === 2 && foe(G).intents[0]?.getup, 'a foe on the ground already shows what it will do when it gets up');
    // taunt, brace, shields
    G = arena(['jackalope', 'krampus'], { party: ['killa'], lvl: 5 }); G.events.length = 0; Gm.act(G, { t: 'act', u: 'p1', s: 'killa1' }); ok([0, 1].every((f) => foe(G, f).intents.every((i) => !i.target || i.target === 'p1')), 'standing out turns every tag at once'); for (const f of [0, 1]) foe(G, f).intents = [{ k: 'hit', name: 'x', pow: 1, target: 'p1' }]; const h0 = me(G).hp; Gm.act(G, { t: 'end' }); ok(me(G).hp === h0, 'a taunt draws every blow');
    // statuses end, tea is once a round and costs no turn
    G = arena(['yeti'], { lvl: 5 }); G.teas = { ginger: 2 }; me(G).hp = 50; ok(Gm.act(G, { t: 'tea', id: 'ginger', to: 'p0' }) && !me(G).acted && me(G).hp > 50, 'tea heals without using a turn'); ok(!Gm.act(G, { t: 'tea', id: 'ginger', to: 'p0' }), 'one tea a round');
    G = arena(['umibozu'], { lvl: 5 }); foe(G).hp = 1; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }); ok(foe(G).kneel && G.B.phase === 'won', 'a lord kneels instead of falling');
    // the edge of a killing blow, and the first lesson
    G = arena(['kasa', 'yeti'], { lvl: 5, party: ['oye'] }); foe(G).hp = 1; const s1 = foe(G, 1).strings; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }); ok(foe(G, 1).strings === s1 - 1 && me(G).st.might, 'striking one down cuts a string from the others and leaves you Bold');
    G = Gm.newGame(3); Gm.act(G, { t: 'prologue' }); let taught = 0; for (const l of LESSON) { const u = G.B.units.find((x) => x.uid === l.u), sk = l.s === 'basic' ? null : SKILLS[l.s]; if (Gm.act(G, { t: 'act', u: l.u, s: l.s, ...(l.s === 'brace' || sk?.target === 'allies' ? {} : { to: 'e0' }) })) taught++; else console.log('   lesson stuck at', l.s, u); } ok(taught === LESSON.length && G.B.phase === 'won' && G.B.chars === 1 && G.B.freed[0] === 'kappa' && G.B.units.at(-1).spilt, 'the lesson: bow, Collapse, a Great Character and a kappa let go, exactly as Shou calls it');
    for (let s = 1; s <= 30; s++) { const g = Gm.newGame(s); Gm.act(g, { t: 'prologue' }); let k = 0; for (const l of LESSON) if (Gm.act(g, { t: 'act', u: l.u, s: l.s, ...(['brace', 'mei2'].includes(l.s) ? {} : { to: 'e0' }) })) k++; if (k !== LESSON.length || g.B.phase !== 'won') { ok(false, 'lesson fails on seed ' + s); break; } }
    // the tags are the truth: what the foes do is what their tags said when the party had finished
    let lies = 0, told = 0;
    for (let s = 1; s <= 120; s++) {
        const all = Object.values(FOES).filter((f) => f.id !== 'shadow'), rng = makeRng(s), g = arena([all[s % all.length].id, all[(s * 7 + 3) % all.length].id], { party: ['killa', 'mei'], level: 24, lvl: 16, seed: s });
        for (let n = 0; n < 9 && g.B.phase === 'party'; n++) {
            for (let k = 0; k < 2 && g.B.phase === 'party'; k++) { const m = Bot.battleMove(g, { skill: 0.7, rng }); if (m.t !== 'end') Gm.act(g, m); } if (g.B.phase !== 'party') break;
            const tags = g.B.units.filter((u) => u.side === 'e' && u.alive && u.collapsed !== 1).flatMap((u) => u.intents.map((i) => `${u.uid} ${i.k} ${i.name} ${i.target || 'all'}`)), start = g.events.length; Gm.act(g, { t: 'end' });
            const ev = g.events.slice(start), cutoff = ev.findIndex((e) => e.type === 'round'), did = ev.slice(0, cutoff < 0 ? undefined : cutoff), gone = did.some((e) => ['down', 'fall', 'kneel'].includes(e.type)); if (gone) continue;
            for (const e of did.filter((x) => x.type === 'foeact')) { told++; if (!tags.some((t) => t.startsWith(`${e.uid} ${e.k} ${e.name}`) && (e.all || t.endsWith(e.to) || t.endsWith('all')))) { lies++; if (process.env.VERBOSE) console.log(e, tags); } } if (did.filter((x) => x.type === 'foeact').length !== tags.length) lies++;
        }
    }
    ok(told > 400 && lies === 0, `no foe ever does what its tag did not say (${told} actions, ${lies} lies)`);
}
if (want('home')) {
    section('home');
    let G = Gm.newGame(1);
    ok(!Gm.act(G, { t: 'cultivate' }), 'no level without karma'); G.res.karma = 1e6; while (Gm.act(G, { t: 'cultivate' })); ok(G.hero.level === 5, 'cultivation stops at the gate of a realm'); ok(Gm.act(G, { t: 'trial' }) && G.B.units.length === 2, 'a tribulation is you against your shadow');
    G.B.units[1].hp = 1; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }); Gm.act(G, { t: 'curtain' }); ok(G.hero.level === 6 && G.pendingInsight === 1, 'winning opens the realm and offers an insight'); ok(!Gm.act(G, { t: 'setout', region: 1 }), 'which must be chosen first'); ok(Gm.act(G, { t: 'insight', id: 'i1a' }), 'and is'); ok(St.gather(G).qiMax === 2, 'and counts');
    for (const k in G.res) G.res[k] = 1e6;
    ok(Gm.act(G, { t: 'build', id: 'shrine' }) && G.stations.shrine.lvl === 1, 'the Shrine is built'); while (Gm.act(G, { t: 'build', id: 'shrine' })); ok(G.stations.shrine.lvl === H.stationCap(G), 'and grows only as far as your realm');
    G.bank.h = 0; Gm.act(G, { t: 'tick', hours: 10 }); const a = H.banked(G).karma; Gm.act(G, { t: 'tick', hours: 100 }); ok(G.bank.h === 25, 'the incense clock holds 25 hours'); ok(near(H.banked(G).karma, a * 2.5), 'and banks evenly');
    const k0 = G.res.karma; ok(Gm.act(G, { t: 'collect' }) && G.res.karma > k0 && G.bank.h === 0, 'collecting empties it');
    G.regions[1] = { done: 1, echo: 0 }; G.regions[2] = { done: 1, echo: 0 }; for (const id of Object.keys(STATIONS)) ok(Gm.act(G, { t: 'build', id }) || id === 'shrine', 'build ' + id);
    G.spirits.kappa = 1; const r0 = H.rates(G).herb; ok(Gm.act(G, { t: 'helper', id: 'garden', foe: 'kappa' }) && H.rates(G).herb > r0 * 1.15, 'a released spirit helps in the Garden'); ok(!Gm.act(G, { t: 'helper', id: 'forge', foe: 'kappa' }), 'but not in two places');
    ok(Gm.act(G, { t: 'temper' }) && !Gm.act(G, { t: 'temper' }), 'tempering is capped by the Forge'); ok(Gm.act(G, { t: 'learn', id: 'willow' }) && Gm.act(G, { t: 'brew', id: 'ginger' }) && Gm.act(G, { t: 'cook', id: 'congee' }) && Gm.act(G, { t: 'carve', id: 'tigerclaw' }), 'learn, brew, cook, carve'); ok(St.gather(G).dmg >= 0.07, 'the charm is worn');
    G.hero.level = 40; G.stations.shrine.lvl = 6; ok(H.openPerk(G, 'shrine') === 3 && Gm.act(G, { t: 'perk', id: 'shrine', perk: 'sh4a' }) && H.openPerk(G, 'shrine') === 6, 'power-ups to choose at levels 3 and 6');
    ok(Gm.act(G, { t: 'plant', id: 'cloud' }) && !Gm.act(G, { t: 'plant', id: 'ginger' }), 'two beds crossed'); G.bank.h = 6; Gm.act(G, { t: 'collect' }); ok(G.teas.cloud === 1, 'give a Cloud Tea'); ok(Gm.act(G, { t: 'whet', el: 'fire' }) && G.whet === 'fire', 'the Forge whets one phase'); G.known = { echo: 1, gravity: 1 }; ok(!Gm.act(G, { t: 'copy', id: 'gravity' }) && Gm.act(G, { t: 'copy', id: 'echo' }), 'a rare mark can be copied, a legendary cannot'); const even = H.rates(G).karma; ok(Gm.act(G, { t: 'burn', k: 'sandal' }) && H.rates(G).karma > even * 1.4, 'sandalwood leans the clock to karma'); G.spirits.kappa = 1; ok(Gm.act(G, { t: 'walker', id: 'kappa' }), 'a spirit walks along');
    G.hero.resolve = 20; ok(Gm.act(G, { t: 'node', id: 'm1' }) && !Gm.act(G, { t: 'node', id: 'm4' }), 'path tiers open in order');
}
if (want('journey')) {
    section('journey');
    let n = 0; for (let s = 1; s <= 300; s++) for (const [r, road] of [[1, 'near'], [4, 'far']]) {
        const p = Jn.makePath(makeRng(s * 31 + r, { hashSeed: true }), r, road); const seen = new Set(p[0].map((_, i) => '0,' + i));
        for (let y = 0; y < p.length - 1; y++) p[y].forEach((x, i) => { if (seen.has(y + ',' + i)) x.to.forEach((t) => seen.add((y + 1) + ',' + t)); });
        const all = p.flat().length, good = seen.size === all && p.at(-1)[0].k === (road === 'near' ? 'gate' : 'boss') && p[0].every((x) => x.k === 'fight') && p.flat().some((x) => x.k === 'elite') && p.slice(0, -1).flat().every((x) => x.to.length); if (!good) n++;
    }
    ok(n === 0, '600 paths: every stop reachable, every stop leads on, an elite, a lord at the end');
    let G = Gm.newGame(2); Gm.act(G, { t: 'prologue' }); G.B.units.at(-1).hp = 1; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }); Gm.act(G, { t: 'curtain' });
    ok(!Gm.act(G, { t: 'setout', region: 2 }), 'the second land is closed'); ok(Gm.act(G, { t: 'setout', region: 1 }), 'the first is open'); ok(G.J.road === 'near' && G.J.pick?.length === 3 && Gm.act(G, { t: 'mark', id: G.J.pick[0] }), 'by the near road, with a mark on your sleeve'); ok(!Gm.act(G, { t: 'build', id: 'shrine' }), 'you cannot build at home from the road'); Gm.act(G, { t: 'go', i: 0 }); ok(G.B, 'the first stop is a battle'); foe(G).hp = 0.2 * foe(G).maxhp; foe(G).spilt = true; foe(G).collapsed = 2; G.B.flow = { last: 'fire', n: 3 }; Gm.act(G, { t: 'act', u: 'p0', s: 'release', to: 'e0' }); ok(G.B.phase === 'won' && Gm.act(G, { t: 'curtain' }) && G.J.pick?.length === 3, 'winning offers three brushmarks'); ok(G.hero.compassion === 1 && Object.keys(G.spirits).length === 1, 'a release gives Compassion and a spirit');
    const id = G.J.pick[0]; Gm.act(G, { t: 'mark', id }); ok(G.J.marks.at(-1) === id && Object.keys(MARKS[id].mods).every((k) => St.gather(G)[k]), 'the mark counts');
    // the lord, the campfire, a new friend
    G.J.at = { y: G.J.path.length - 2, i: 0 }; G.J.pick = null; Gm.act(G, { t: 'go', i: 0 }); ok(G.B.kind === 'elite' && foe(G).ref === 'domovoi', 'the near road ends at the gate'); for (const u of G.B.units) if (u.side === 'e') u.hp = 1; for (let k = 0; k < 9 && G.B.phase === 'party'; k++) Gm.act(G, { t: 'act', u: G.B.units.find((u) => u.side === 'p' && u.alive && !u.acted).uid, s: 'basic', to: Bt.foes(G.B)[0].uid }); Gm.act(G, { t: 'curtain' }); Gm.act(G, { t: 'mark', id: null }); ok(G.camp && G.regions[1].near && !G.regions[1].done && G.comp.oye.joined, 'past it, Oye joins, and the far road opens');
    ok(Gm.act(G, { t: 'sit', id: 'mei' }) && G.camp.scene.ch === 0, 'at the very first campfire Mei tells her first story'); ok(!Gm.act(G, { t: 'sit', id: 'oye' }), 'one at a time'); Gm.act(G, { t: 'answer', i: 0 }); ok(Gm.act(G, { t: 'sit', id: 'oye' }) && G.camp.scene.ch === 0, 'and Oye, the night he joins, his'); Gm.act(G, { t: 'answer', i: 0 }); ok(!Gm.act(G, { t: 'sit', id: 'mei' }), 'two conversations a night'); Gm.act(G, { t: 'breakcamp' });
    ok(Gm.act(G, { t: 'setout', region: 1 }) && G.J.road === 'far' && G.J.rules[0] === 'festival', 'which has a rule of its own'); G.J.pick = null; G.J.at = { y: G.J.path.length - 2, i: 0 }; Gm.act(G, { t: 'go', i: G.J.path.at(-2)[0].to[0] }); foe(G).hp = 1; Gm.act(G, { t: 'act', u: 'p0', s: 'basic', to: 'e0' }); Gm.act(G, { t: 'curtain' }); ok(G.J.fate === 'nian', 'the Nian kneels and waits for you to choose'); Gm.act(G, { t: 'fate', how: 'free' }); ok(G.boons.nian === 'free' && G.camp && G.comp.oye.joined && G.party.includes('oye'), 'a boon, a campfire, and Oye');
    Gm.act(G, { t: 'breakcamp' }); ok(!G.camp, 'home');
    // a friend's errand
    G = Gm.newGame(8); G.flags.prologue = true; G.comp.mei.ch = 3; Gm.act(G, { t: 'setout', region: 1 }); const qi = G.J.path.findIndex((row) => row.some((n) => n.k === 'quest')); ok(qi === 2 && G.J.path[2].every((n) => n.to.length), 'three stories told, and Mei has an errand on the road'); G.J.pick = null; G.J.at = { y: 1, i: 0 }; G.J.path[1][0].to = [G.J.path[2].findIndex((n) => n.k === 'quest')]; Gm.act(G, { t: 'go', i: G.J.path[1][0].to[0] }); ok(G.J.quest && Gm.act(G, { t: 'quest' }) && G.B, 'which ends in a battle'); for (const u of G.B.units) if (u.side === 'e') { u.hp = 0; u.alive = false; } G.B.phase = 'won'; Gm.act(G, { t: 'curtain' }); ok(G.J.quest.step === 2 && Gm.act(G, { t: 'quest', i: 1 }) && G.keepsakes.mei === 1 && St.gather(G).afterHeal > 0, 'and a keepsake that counts');
    // goals run side by side, and can be claimed on the road
    G = Gm.newGame(9); G.flags.prologue = true; ok(Gm.openGoals(G).length === 3, 'three goals at a time'); G.stats.battles = 1; G.stats.collapses = 3; ok(Gm.openGoals(G).length === 4 && Gm.act(G, { t: 'setout', region: 1 }) && Gm.act(G, { t: 'goal' }) && G.goals.length === 2, 'what is already done can be claimed anywhere, all at once');
    // the next scroll
    G = Gm.newGame(9); G.ending = 'middle'; G.boons = { nian: 'free', leshy: 'slay' }; G.keepsakes = { mei: 0 }; const N2 = Gm.newScroll(G, 'nian'); ok(N2.scroll === 2 && N2.boons.nian === 'free' && !N2.boons.leshy && N2.keepsakes.mei === 0, 'a new scroll keeps one boon and the keepsakes'); ok(St.makeFoe(N2, 'kappa', 5, 'e0').maxhp > St.makeFoe(G, 'kappa', 5, 'e0').maxhp, 'and its foes are stronger');
    for (const ev of EVENTS) for (const i of [0, 1]) { const g = Gm.newGame(4); g.flags.prologue = true; g.res.coin = 9e5; g.res.grain = 9e5; Gm.act(g, { t: 'setout', region: 1 }); g.J.pick = null; g.J.at = { y: 0, i: 0 }; g.J.event = ev.id; ok(Gm.act(g, { t: 'event', i }) && !g.J.event, `event ${ev.id} choice ${i}`); }
}
if (want('save')) {
    section('save');
    for (let s = 1; s <= 4; s++) {
        const G = Gm.newGame(s * 9), ra = makeRng(s); let steps = 0, copy = null, rb = null;
        try { Bot.playLife(G, { rng: ra, maxJourneys: 8, onStep: () => { if (++steps === 60 + s * 90) { copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G)))); rb = ra.state(); throw new Error('stop'); } } }); } catch (e) { if (e.message !== 'stop') throw e; }
        if (!ok(copy, 'reached the save point')) continue;
        const r1 = makeRng(1), r2 = makeRng(1); r1.setState(rb); r2.setState(rb);
        const run = (g, r) => { for (let i = 0; i < 400; i++) { g.events.length = 0; if (g.B) { if (g.B.phase !== 'party') Gm.act(g, { t: 'curtain' }); else Gm.act(g, Bot.battleMove(g, { rng: r })); } else { const m = Bot.lifeMove(g, { rng: r, mercy: 0.5, fails: 0 }); if (m && m.t !== 'done') Gm.act(g, m); } } return JSON.stringify(Gm.serialize(g)); };
        ok(run(G, r1) === run(copy, r2), `seed ${s}: a save in the middle plays on identically`);
    }
    let threw = 0; for (const d of [null, { v: 99 }]) try { Gm.deserialize(d); } catch { threw++; } ok(threw === 2, 'an unknown save is refused');
}
if (want('bot') || want('balance')) {
    section('bot and balance');
    const invariants = (G) => { const B = G.B; if (!B) return; for (const u of B.units) { if (!Number.isFinite(u.hp) || u.hp > u.maxhp + 1 || u.hp < 0 || !Number.isFinite(u.shield)) throw new Error('bad unit ' + JSON.stringify(u)); if (u.alive && u.hp <= 0) throw new Error('alive at 0'); } if (B.qi < 0 || B.qi > B.qiMax || B.flow.n < 0 || B.flow.n > 7) throw new Error('bad qi/flow'); for (const k in G.res) if (!(G.res[k] >= 0)) throw new Error('bad ' + k); };
    const lives = (o) => { const out = { j: [], done: 0, stall: 0, w: {}, n: {}, trial: [0, 0], ends: {} }; for (let s = 1; s <= SEEDS; s++) { const G = Gm.newGame(s * 101 + 7, { diff: o.diff || 'balanced' }); const r = Bot.playLife(G, { ...o, rng: makeRng(s * 7), onStep: invariants, love: Object.keys(COMPANIONS)[s % 6] }); out.done += !!r.done; out.stall += !!r.stalled; out.j.push(G.stats.journeys); out.ends[G.ending] = (out.ends[G.ending] || 0) + 1; out.wed = (out.wed || 0) + !!G.wed; for (const b of r.log) { if (b.kind === 'trial') out.trial[b.won ? 0 : 1]++; const k = b.kind === 'boss' ? 'boss' + b.region : b.kind; out.n[k] = (out.n[k] || 0) + 1; out.w[k] = (out.w[k] || 0) + b.won; } } out.mean = out.j.reduce((a, b) => a + b, 0) / SEEDS; out.rate = (k) => (out.w[k] || 0) / (out.n[k] || 1); return out; };
    const A = lives({ skill: 1 }), Bz = lives({ skill: 0.6 }), W = lives({ skill: 1, mercy: 0.05 }), K = lives({ skill: 1, mercy: 0.95 }), I = lives({ skill: 1, hoursAway: 12 }), X = lives({ skill: 1, diff: 'strict' });
    for (const [n, L] of Object.entries({ planner: A, casual: Bz, warrior: W, healer: K, idler: I, strict: X })) { console.log(`  ${n.padEnd(8)} finished ${L.done}/${SEEDS} in ${L.mean.toFixed(1)} journeys · fights ${(L.rate('fight') * 100).toFixed(0)}% elites ${(L.rate('elite') * 100).toFixed(0)}% lords ${[1, 2, 3, 4, 5, 6, 7].map((r) => (L.rate('boss' + r) * 100).toFixed(0)).join('/')}% · tribulations ${L.trial.join('-')} · ${JSON.stringify(L.ends)} weddings ${L.wed}`); ok(L.stall === 0, n + ': no fight lasts for ever'); }
    ok(A.done === SEEDS && Bz.done === SEEDS && W.done === SEEDS && K.done === SEEDS && I.done === SEEDS, 'every kind of player can finish');
    ok(A.mean >= 13 && A.mean <= 25, 'a planner needs 13 to 25 journeys'); ok(Bz.mean > A.mean - 1, 'a casual player needs no fewer'); ok(I.mean < A.mean && I.mean >= 11, 'time away helps, and does not play the game for you');
    ok(W.ends.warrior === SEEDS && K.ends.healer === SEEDS, 'the ending follows how you played'); ok(A.wed >= SEEDS - 2, 'whoever you were close to says yes');
    ok(A.rate('fight') > 0.82 && A.rate('fight') <= 1, 'ordinary fights are usually won'); for (let r = 1; r <= 7; r++) ok(A.rate('boss' + r) >= 0.3, `lord ${r} is beatable (${(A.rate('boss' + r) * 100).toFixed(0)}%)`);
    ok(X.mean >= A.mean, 'Bone brush is harder');
}
console.log(`\n${fails ? fails + ' FAILED' : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
