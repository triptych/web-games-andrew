/**
 * simtest.mjs — headless checks of Aetherial Genesis's simulation. No browser.
 *
 *   node game-187/dev/simtest.mjs
 *   ONLY=purity,genesis,night,morning,battle,lord,save,bot node game-187/dev/simtest.mjs
 *   SEEDS=12 VERBOSE=1 node game-187/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock.
 * 2. data: every enemy, hero, creature, quest and artifact is consistent and has its art on disk.
 * 3. genesis: painting rules, thresholds, features on the right biomes, village spacing, Inspire, the shrine.
 * 4. night: motes rise from villages and trees and reach the shrine; a click is worth double; skipping the night;
 *    rifts devour motes.
 * 5. morning: grant and decline each petition kind, recruit, boons, the settle placement, quests and dispatch.
 * 6. battle: commands, guard, items, magic, divine intervention, illegal commands, win and lose.
 * 7. lord: the endgame awakens, the Lord marches, the siege, three phases, Oblivion and guard, victory and defeat.
 * 8. save + determinism: a mid-battle save plays on identically; one seed and one bot give one game.
 * 9. bot: the whole game at three skills on SEEDS seeds, with invariants each dawn, and balance bands.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 8);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Ba = await import('../js/sim/battle.js');
const Wd = await import('../js/sim/world.js');
const Gd = await import('../js/sim/goddess.js');
const Bt = await import('../js/sim/bot.js');
const D = await import('../js/sim/data.js');
const { BIOME } = D;

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const drain = (G) => G.events.splice(0);
const types = (ev) => ev.map((e) => e.type);

/** A finished genesis on this seed, by the same Inspire the player can press. */
function created(seed = 5) {
    const G = Gm.newGame(seed);
    for (let s = 0; s < 3; s++) { Gm.act(G, { type: 'inspire' }); Gm.act(G, { type: 'next' }); }
    drain(G);
    return G;
}
/** Run the night to dawn without clicking. */
function sleep(G) {
    for (let n = 0; G.phase === 'night' && n < 120 * 60; n++) Gm.step(G, C.STEP);
}
/** A morning with a full party at the given level and some faith. */
function morning(seed = 5, lv = 3, faith = 200) {
    const G = created(seed);
    sleep(G);
    G.party = D.CLASS_ORDER.map((c) => Ba.newHero(c, lv));
    G.faith = faith;
    drain(G);
    return G;
}

// ---------------------------------------------------------------- purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, "''");
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame|new Date\(|setTimeout|setInterval/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main|assets)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ---------------------------------------------------------------- data
if (want('data')) {
    section('data');
    const has = (p) => fs.existsSync(path.join(ROOT, p));
    for (const k of Object.keys(D.ENEMIES)) ok(has(`art/mon/${k}.webp`), `enemy ${k} has a sprite`);
    for (const k of D.CLASS_ORDER) {
        ok(has(`art/hero/${k}.webp`) && has(`art/por/${k}.webp`), `hero ${k} has a sprite and a portrait`);
        for (const [sp] of D.CLASSES[k].spells) ok(!!D.SPELLS[sp], `${k} spell ${sp} exists`);
    }
    for (const k of D.CREATURE_ORDER) {
        const c = D.CREATURES[k];
        ok(has(`art/cre/${k}.webp`), `creature ${k} has art`);
        ok(!!D.QUESTS[c.quest] && D.QUESTS[c.quest].creature === k, `creature ${k} gives its own quest`);
    }
    for (const [q, Q] of Object.entries(D.QUESTS)) {
        ok(!!D.ENEMIES[Q.boss] && Q.escort.every((e) => D.ENEMIES[e]), `quest ${q}'s foes exist`);
        ok(!!D.ARTIFACTS[Q.artifact], `quest ${q}'s artifact exists`);
        ok(has(`art/bg/${D.BIOME_KEYS[Q.biome]}.webp`), `quest ${q} has a battle backdrop`);
    }
    for (const t of Object.values(D.ROAMERS)) for (const e of t) ok(!!D.ENEMIES[e], `roamer ${e} exists`);
    for (const k of Object.keys(D.PETITIONERS)) ok(has(`art/por/${k}.webp`), `petitioner ${k} has a portrait`);
    for (const p of Object.values(D.PLEAS)) ok(!!D.PETITIONERS[p.who], `plea ${p.name} has a petitioner`);
    for (const f of D.FORMS) ok(has(`art/god/${f.key}.webp`) && has(`art/god/${f.key}-s.webp`), `form ${f.key} has art`);
    ok(D.LEVELS.every((v, i) => !i || v > D.LEVELS[i - 1]), 'levels rise');
    for (const lv of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) ok(Gd.levelFor(D.LEVELS[lv - 1]) === lv, `devotion ${D.LEVELS[lv - 1]} is level ${lv}`);
    ok(Gd.formFor(1).key === 'wisp' && Gd.formFor(3).key === 'winged' && Gd.formFor(5).key === 'deity', 'the forms grow wisp, winged, deity');
}

// ---------------------------------------------------------------- genesis
if (want('genesis')) {
    section('genesis');
    const G = Gm.newGame(3);
    ok(G.phase === 'genesis' && G.gstep === 1, 'a new world starts in genesis step 1');
    ok(Wd.counts(G)[BIOME.VOID] === C.MAP.w * C.MAP.h - 1, 'all mist but the shrine');
    ok(!Gm.act(G, { type: 'paint', tool: 'ocean', x: C.SHRINE.x, y: C.SHRINE.y }), 'the shrine cannot be painted');
    ok(!Gm.act(G, { type: 'paint', tool: 'herb', x: 0, y: 0 }), 'step 2 tools are locked in step 1');
    ok(!Gm.act(G, { type: 'paint', tool: 'plains', x: -1, y: 0 }), 'off the map does nothing');
    ok(Gm.act(G, { type: 'paint', tool: 'plains', x: 0, y: 0 }) && Wd.biomeAt(G, 0, 0) === BIOME.PLAINS, 'painting plains');
    ok(!Gm.act(G, { type: 'paint', tool: 'plains', x: 0, y: 0 }), 'painting the same biome again does nothing');
    ok(!Gm.act(G, { type: 'next' }), 'step 2 stays locked below the threshold');
    // paint exactly the threshold by hand: 4 of each, the rest plains
    const order = ['ocean', 'forest', 'mountain'];
    let n = 1, k = 0;
    for (let y = 0; y < C.MAP.h && n < C.GENESIS.tiles; y++) for (let x = 0; x < C.MAP.w && n < C.GENESIS.tiles; x++) {
        if (Wd.isShrine(x, y) || (x === 0 && y === 0)) continue;
        const tool = k < 12 ? order[Math.floor(k / 4)] : 'plains';
        Gm.act(G, { type: 'paint', tool, x, y }); k++; n++;
    }
    const st = Gm.genesisStatus(G);
    ok(st.painted === C.GENESIS.tiles && st.ok, `${C.GENESIS.tiles} painted tiles with every biome opens step 2`);
    ok(Gm.act(G, { type: 'next' }) && G.gstep === 2, 'next goes to step 2');
    ok(Wd.counts(G)[BIOME.VOID] === 0, 'the rest of the mist settles into the sea');
    const oceanTile = G.map.tiles.findIndex((t) => t === BIOME.OCEAN);
    ok(!Gm.act(G, { type: 'paint', tool: 'herb', x: oceanTile % C.MAP.w, y: Math.floor(oceanTile / C.MAP.w) }), 'no herb on the sea');
    ok(!Gm.act(G, { type: 'paint', tool: 'ocean', x: 1, y: 1 }), 'biome tools are locked after step 1');
    const plain = G.map.tiles.findIndex((t, i) => t === BIOME.PLAINS && i !== Wd.idx(C.SHRINE.x, C.SHRINE.y));
    const px = plain % C.MAP.w, py = Math.floor(plain / C.MAP.w);
    ok(Gm.act(G, { type: 'paint', tool: 'herb', x: px, y: py }) && Wd.featAt(G, px, py) === 'herb', 'a herb on plains');
    ok(!Gm.act(G, { type: 'paint', tool: 'tree', x: px, y: py }), 'one feature a tile');
    ok(Gm.act(G, { type: 'paint', tool: 'herb', x: px, y: py }) && !Wd.featAt(G, px, py), 'painting a herb on a herb removes it');
    ok(!Gm.act(G, { type: 'next' }), 'step 3 needs one of each feature');
    ok(Gm.act(G, { type: 'inspire' }), 'Inspire places flora and fauna');
    const fc = Wd.featCounts(G);
    ok(fc.herb >= 1 && fc.tree >= 1 && fc.beast >= 1, 'every feature placed');
    ok(G.map.feat.every((f, i) => !f || D.TOOLS[f].on.includes(G.map.tiles[i])), 'every feature stands on a biome it allows');
    ok(Gm.act(G, { type: 'next' }) && G.gstep === 3, 'next goes to step 3');
    ok(!Gm.act(G, { type: 'next' }), 'the loop needs villages');
    const spot = Wd.bestVillageSpot(G);
    ok(Gm.act(G, { type: 'paint', tool: 'village', x: spot.x, y: spot.y }) && G.villages.length === 1, 'a village');
    ok(!Gm.act(G, { type: 'paint', tool: 'village', x: spot.x + 1, y: spot.y }), 'villages keep their distance');
    ok(Gm.act(G, { type: 'paint', tool: 'village', x: spot.x, y: spot.y }) && G.villages.length === 0, 'tapping a village again removes it');
    ok(Gm.act(G, { type: 'inspire' }) && G.villages.length === C.GENESIS.villages, 'Inspire places the first villages');
    ok(G.villages.every((v) => [BIOME.PLAINS, BIOME.FOREST].includes(Wd.biomeAt(G, v.x, v.y))), 'villages on plains or forest');
    drain(G);
    ok(Gm.act(G, { type: 'next' }) && G.phase === 'night' && G.day === 1, 'the loop begins on night 1');
    // Inspire alone, from scratch, on many seeds always reaches the loop
    let all = true;
    for (let s = 1; s <= 30; s++) {
        const g = created(s * 101);
        all = all && g.phase === 'night' && Wd.counts(g)[BIOME.VOID] === 0;
        const c = Wd.counts(g);
        all = all && [1, 2, 3, 4].every((b) => c[b] >= C.GENESIS.each);
    }
    ok(all, 'Inspire builds a full world on 30 seeds');
}

// ---------------------------------------------------------------- night
if (want('night')) {
    section('night');
    const G = created(9);
    const f0 = G.faith;
    let motes = 0, collected = 0;
    for (let n = 0; n < 120 * 5; n++) {
        Gm.step(G, C.STEP);
        for (const e of drain(G)) { if (e.type === 'mote') motes++; if (e.type === 'collect') collected++; }
    }
    ok(motes > 0, `villages and trees send motes (${motes} in 5 s)`);
    const m = G.motes[0];
    ok(!!m, 'motes are in the air');
    const before = G.faith;
    ok(Gm.act(G, { type: 'collect', id: m.id }) && G.faith - before === m.val * C.NIGHT.clickMul, 'a mote caught by hand is worth double');
    ok(!Gm.act(G, { type: 'collect', id: m.id }), 'a mote can only be caught once');
    ok(!Gm.act(G, { type: 'grant', pid: 1 }), 'no petitions at night');
    sleep(G);
    ok(G.phase === 'morning', 'dawn comes');
    ok(G.faith > f0, `faith gathered overnight (${G.faith})`);
    ok(G.motes.length === 0, 'no mote is left in the air at dawn');
    // every mote reaches the shrine on its own: no faith is lost without rifts
    const H = created(9);
    let spawned = 0, val = 0;
    while (H.phase === 'night') { Gm.step(H, C.STEP); for (const e of drain(H)) { if (e.type === 'mote') spawned++; if (e.type === 'collect') val += e.val; } }
    ok(val === spawned && H.faith === spawned, `every mote arrives (${spawned})`);
    // skipping the night pays roughly what waiting would have
    const S = created(9);
    Gm.act(S, { type: 'dawn' });
    ok(S.phase === 'morning' && Math.abs(S.faith - H.faith) <= 3, `skipping the night pays about the same (${S.faith} vs ${H.faith})`);
    // rifts devour motes
    const R = created(9);
    R.chaos.rifts = [{ x: C.SHRINE.x, y: C.SHRINE.y - 1 }];
    let dev = 0;
    while (R.phase === 'night') { Gm.step(R, C.STEP); for (const e of drain(R)) if (e.type === 'devour') dev++; }
    ok(dev > 0 && R.faith < H.faith, `a rift in front of the shrine devours motes (${dev})`);
    const R2 = created(9);
    R2.chaos.rifts = [{ x: 1, y: 1 }, { x: 3, y: 3 }];
    Gm.act(R2, { type: 'dawn' });
    ok(R2.faith < S.faith, 'a skipped night loses a share to open rifts');
    // dawn grows the villages and fills the bag
    const p0 = Gm.population(created(9));
    ok(Gm.population(H) > p0, 'villages grow at dawn');
    ok(H.bag.herb >= 1, 'glowherbs ripen into healing herbs');
}

// ---------------------------------------------------------------- morning
if (want('morning')) {
    section('morning');
    const G = created(11);
    sleep(G);
    drain(G);
    ok(G.phase === 'morning' && G.petitions.length > 0, `petitions at dawn (${G.petitions.map((p) => p.kind).join(', ')})`);
    const rec = G.petitions.find((p) => p.kind === 'recruit');
    ok(rec && rec.cls === 'warrior' && rec.cost === 0, 'the first hero joins for free');
    ok(Gm.act(G, { type: 'grant', pid: rec.pid }) && G.party.length === 1, 'Brannoc joins');
    ok(!Gm.act(G, { type: 'grant', pid: rec.pid }), 'a petition is answered once');
    ok(!Gm.act(G, { type: 'dispatch', quest: 'staff' }), 'no quest to dispatch yet');

    // a plea that costs more than the goddess has
    const M = morning(11, 3, 5);
    const plea = { pid: 999, kind: 'plea', id: 'ward', vid: M.villages[0].id, cost: D.PLEAS.ward.cost, who: 'guard' };
    M.petitions.push(plea);
    ok(!Gm.act(M, { type: 'grant', pid: 999 }) && M.faith === 5, 'too little faith grants nothing');
    M.faith = 100;
    ok(Gm.act(M, { type: 'grant', pid: 999 }) && M.villages[0].ward === 5 && M.faith === 100 - D.PLEAS.ward.cost, 'a ward');
    // healing declined costs people
    const v = M.villages[0];
    const pop = v.pop;
    M.petitions.push({ pid: 1000, kind: 'plea', id: 'healing', vid: v.id, cost: 12, who: 'healer' });
    ok(Gm.act(M, { type: 'decline', pid: 1000 }) && v.pop === pop - Math.ceil(pop * 0.2), 'refused healing costs a fifth of the village');
    // rain doubles that village's worship tonight
    M.petitions.push({ pid: 1001, kind: 'plea', id: 'rain', vid: v.id, cost: 15, who: 'farmer' });
    const r0 = Gm.moteRate(M);
    ok(Gm.act(M, { type: 'grant', pid: 1001 }) && v.fervor && Gm.moteRate(M) > r0, 'rain: fervent worship tonight');
    // settle: choose a place for the new village
    M.petitions.push({ pid: 1002, kind: 'plea', id: 'settle', vid: v.id, cost: 25, who: 'elder' });
    const nv = M.villages.length;
    ok(Gm.act(M, { type: 'grant', pid: 1002 }) && M.placing, 'settlers wait for a place');
    ok(!Gm.act(M, { type: 'night' }), 'the night waits while settlers choose');
    ok(!Gm.act(M, { type: 'place', x: C.SHRINE.x, y: C.SHRINE.y }), 'not on the shrine');
    const s = Wd.bestVillageSpot(M);
    ok(Gm.act(M, { type: 'place', x: s.x, y: s.y }) && M.villages.length === nv + 1 && !M.placing, 'a new village');
    M.petitions.push({ pid: 1003, kind: 'plea', id: 'settle', vid: v.id, cost: 25, who: 'elder' });
    const f1 = M.faith;
    Gm.act(M, { type: 'grant', pid: 1003 });
    ok(Gm.act(M, { type: 'cancelPlace' }) && M.faith === f1, 'cancelling a settlement refunds it');
    // boons
    const h = M.party[1], atk = h.base.atk;
    M.petitions.push({ pid: 1004, kind: 'boon', hero: 1, id: 'might', cost: 30 });
    ok(Gm.act(M, { type: 'grant', pid: 1004 }) && h.base.atk === atk + D.BOONS.might.atk && h.boons.includes('might'), 'a blessing of might');
    // a creature brings a quest; dispatch marches the party there
    M.petitions.push({ pid: 1005, kind: 'creature', id: 'stag', who: 'stag' });
    ok(Gm.act(M, { type: 'grant', pid: 1005 }) && M.quests.open.includes('staff') && M.quests.sites.staff, 'the Stag gives the Starlight Staff quest');
    const site = M.quests.sites.staff;
    ok(Wd.biomeAt(M, site.x, site.y) === BIOME.FOREST, 'its guardian waits in the forest');
    ok(Gm.act(M, { type: 'dispatch', quest: 'staff' }) && M.phase === 'march', 'the party marches');
    const path = M.march.path;
    ok(path[0][0] === C.SHRINE.x && path[0][1] === C.SHRINE.y && path.at(-1)[0] === site.x && path.at(-1)[1] === site.y, 'from the shrine to the site');
    ok(path.every((p, i) => !i || Math.abs(p[0] - path[i - 1][0]) + Math.abs(p[1] - path[i - 1][1]) === 1), 'one tile at a time');
    let n = 0;
    while (M.phase === 'march' && n++ < 120 * 30) Gm.step(M, C.STEP);
    ok(M.phase === 'battle' && M.battle.kind === 'quest' && M.battle.foes.some((f) => f.key === 'elder_blight'), 'the party arrives and the Blighted Elder attacks');
    // raids: refusing loses people; the night auto-refuses
    const N = morning(13, 3, 50);
    const rv = N.villages[0];
    N.petitions = [];
    N.petitions.push({ pid: 2000, kind: 'raid', vid: rv.id, foes: ['shade_wolf', 'shade_wolf'], bg: 'plains' });
    const rp = rv.pop;
    ok(Gm.act(N, { type: 'night' }) && rv.pop === rp - Math.ceil(rp * 0.3) && N.phase === 'night', 'an unanswered raid costs a third of the village');
}

// ---------------------------------------------------------------- battle
/** Answer every hero turn with the given command until the fight ends. */
function fight(G, pick, max = 400) {
    for (let n = 0; n < max && G.battle && !G.battle.result; n++) if (!Gm.act(G, { type: 'battle', ...pick(G) })) return false;
    return !!G.battle?.result;
}
if (want('battle')) {
    section('battle');
    const G = morning(17, 4, 300);
    Ba.startBattle(G, 'raid', ['shade_wolf', 'shade_wolf'], 'plains', G.villages[0].id);
    const B = G.battle;
    ok(G.phase === 'battle' && B.foes.length === 2, 'a raid fight');
    ok(B.foes[0].name === 'Shade Wolf A' && B.foes[1].name === 'Shade Wolf B', 'twin foes are told apart');
    ok(B.await !== null, 'a hero waits for a command');
    const hi = B.await;
    ok(!Gm.act(G, { type: 'battle', act: 'magic', spell: 'raise' }), 'a spell the hero does not know is refused');
    ok(!Gm.act(G, { type: 'battle', act: 'dance' }), 'an unknown command is refused');
    ok(B.await === hi, 'a refused command keeps the turn');
    const o = Ba.options(G);
    ok(o && o.hero === hi && o.divine.cost === C.BATTLE.divine, 'options list spells, items and divine');
    const fhp = B.foes[0].hp + B.foes[1].hp;
    ok(Gm.act(G, { type: 'battle', act: 'attack', target: 0 }), 'attack');
    ok(B.foes[0].hp + B.foes[1].hp < fhp || G.battle.result, 'attack hurts');
    // divine: a free action once a round
    if (!B.result) {
        const f0 = G.faith, r = B.round;
        for (const f of B.foes) if (f.hp > 0) f.hp = f.max = 400;   // survive the blast, so no win pays faith back
        ok(Gm.act(G, { type: 'battle', act: 'divine' }) && G.faith === f0 - C.BATTLE.divine, 'divine intervention spends faith');
        if (!B.result && B.round === r) ok(!Gm.act(G, { type: 'battle', act: 'divine' }), 'divine once a round');
        ok(B.result || B.await !== null, 'divine does not cost the hero their turn');
    }
    // guard halves the damage
    const T = morning(17, 4, 300);
    Ba.startBattle(T, 'raid', ['rotwood'], 'forest', 0);
    let guardHits = 0, plainHits = 0, gn = 0, pn = 0;
    for (let n = 0; n < 200 && !T.battle.result; n++) {
        const pre = T.events.length;
        Gm.act(T, { type: 'battle', act: 'guard' });
        for (const e of T.events.slice(pre)) if (e.type === 'foeAct' && !e.name) for (const h of e.hits) { if (h.guarded) { guardHits += h.dmg; gn++; } else { plainHits += h.dmg; pn++; } }
        for (const h of T.party) h.hp = Ba.stats(T, h).hp;   // keep everyone standing
    }
    ok(gn > 3 && (pn === 0 || guardHits / gn < plainHits / pn), `guarding takes less (${gn ? (guardHits / gn).toFixed(1) : '-'} vs ${pn ? (plainHits / pn).toFixed(1) : '-'})`);
    // items
    const I = morning(17, 4, 300);
    I.bag.herb = 1;
    Ba.startBattle(I, 'raid', ['thornling'], 'forest', 0);
    I.party[I.battle.await].hp = 5;
    const me = I.battle.await;
    ok(Gm.act(I, { type: 'battle', act: 'item', item: 'herb', target: me }) && I.bag.herb === 0, 'a healing herb is used');
    ok(I.party[me].hp > 5 || I.battle.result, 'and heals');
    if (I.battle.await !== null && !I.battle.result) ok(!Gm.act(I, { type: 'battle', act: 'item', item: 'herb' }), 'no herb left');
    // a whole raid, attacking only, against a level-4 party: a win with XP
    const Wn = morning(19, 4, 0);
    Ba.startBattle(Wn, 'raid', ['shade_wolf', 'chaos_imp'], 'plains', Wn.villages[0].id);
    ok(fight(Wn, () => ({ act: 'attack' })) && Wn.battle.result === 'win', 'a level-4 party beats a raid');
    const we = Wn.events.find((e) => e.type === 'win');
    ok(we && we.xp === D.ENEMIES.shade_wolf.xp + D.ENEMIES.chaos_imp.xp, 'the win pays the foes\' XP');
    ok(Gm.act(Wn, { type: 'continue' }) && Wn.phase === 'morning' && !Wn.battle, 'continue returns to the morning');
    // a lone level-1 warrior loses to the Blighted Elder
    const L = morning(21, 1, 0);
    L.party = [Ba.newHero('warrior', 1)];
    Ba.startBattle(L, 'quest', ['elder_blight'], 'forest', 'staff');
    ok(fight(L, () => ({ act: 'attack' })) && L.battle.result === 'lose', 'a lone recruit falls to a guardian');
    ok(L.party[0].hp >= 1, 'the fallen are carried home alive');
    L.quests.open.push('staff');
    Gm.act(L, { type: 'continue' });
    ok(L.quests.open.includes('staff') && !L.quests.done.length, 'a lost quest stays open');
    // a quest won gives its artifact
    const Q = morning(23, 9, 0);
    Q.quests.open.push('sunblade');
    Ba.startBattle(Q, 'quest', ['magma_wyrm'], 'mountain', 'sunblade');
    ok(fight(Q, (g) => ({ act: 'attack' })) && Q.battle.result === 'win', 'a level-9 party beats the Magma Wyrm');
    ok(Q.artifacts.includes('sunblade'), 'the Sunblade is won');
    const atk = Ba.stats(Q, Q.party[0]).atk;
    ok(atk === Q.party[0].base.atk + 6, 'the Sunblade adds +6 ATK to every hero');
    Gm.act(Q, { type: 'continue' });
    ok(Q.quests.done.includes('sunblade') && !Q.quests.open.includes('sunblade'), 'the quest is done');
    // level ups
    const U = morning(25, 1, 0);
    U.party = [Ba.newHero('cleric', 2)];
    U.party[0].xp = C.XP_NEED(2) - 1;
    Ba.startBattle(U, 'raid', ['thornling'], 'forest', 0);
    U.battle.foes[0].hp = 1;
    fight(U, () => ({ act: 'attack' }));
    const up = U.events.find((e) => e.type === 'win')?.ups?.[0];
    ok(up && up.lv === 3 && up.learned.includes('holy'), 'Sorel reaches level 3 and learns Holy Light');
}

// ---------------------------------------------------------------- the Chaos Lord
if (want('lord')) {
    section('lord');
    const G = morning(31, 5, 100);
    G.devotion = D.LEVELS[C.ENDGAME.level - 1] - 1;
    G.level = 4;
    Gm.act(G, { type: 'night' });
    drain(G);
    G.faith += 0;
    sleep(G);
    const ev = drain(G);
    ok(G.level >= 5 && G.chaos.awake, 'reaching level 5 awakens the Chaos Lord');
    ok(types(ev).includes('rifts') && G.chaos.rifts.length === C.ENDGAME.rifts, `${C.ENDGAME.rifts} rifts tear open`);
    const F = G.chaos.fortress;
    ok(F && Wd.biomeAt(G, F.x, F.y) === BIOME.OBSIDIAN && Wd.dist(F.x, F.y, C.SHRINE.x, C.SHRINE.y) >= 5, 'the obsidian fortress rises away from the shrine');
    ok(G.chaos.rifts.every((r) => !Wd.isShrine(r.x, r.y) && !Wd.featAt(G, r.x, r.y)), 'rifts open on empty land');
    // the march: each dawn the Lord steps closer until the siege
    let days = 0;
    while (!G.chaos.siege && days < 20) { Gm.act(G, { type: 'night' }); Gm.act(G, { type: 'dawn' }); days++; }
    ok(G.chaos.siege && days <= C.ENDGAME.lordDays + 1, `the Lord reaches the shrine in ${days} days`);
    ok(G.petitions[0]?.kind === 'siege', 'the siege is the first petition');
    ok(!Gm.act(G, { type: 'night' }), 'no night while the Lord is at the gate');
    ok(!Gm.act(G, { type: 'decline', pid: G.petitions[0].pid }), 'the siege cannot be refused');
    // three phases, Oblivion and guard
    const P = morning(33, 9, 5000);
    P.artifacts = ['sunblade', 'aegis', 'staff', 'heart'];
    Ba.startBattle(P, 'lord', ['lord1'], 'chaos', 'assault');
    let phases = [], marks = 0, erased = 0, guardedErase = 0;
    const pick = (g) => {
        const B = g.battle;
        if (B.mark && B.mark.i === B.await) return { act: 'guard' };
        if (B.divineRound !== B.round && g.faith >= Gd.divineCost(g)) return { act: 'divine' };
        return { act: 'attack' };
    };
    for (let n = 0; n < 600 && !P.battle.result; n++) {
        Gm.act(P, { type: 'battle', ...pick(P) });
        for (const e of drain(P)) {
            if (e.type === 'phase') phases.push(e.phase);
            if (e.type === 'oblivion') marks++;
            if (e.type === 'erase') { erased++; if (e.guarded) guardedErase++; }
        }
    }
    ok(phases.join() === '2,3', 'the Lord fights in three phases');
    ok(marks > 0, `the Avatar marks a hero for Oblivion (${marks})`);
    ok(erased === 0 || guardedErase === erased, 'a hero who guards survives Oblivion');
    ok(P.battle.result === 'win', 'a level-9 party with every artifact and divine help wins');
    Gm.act(P, { type: 'continue' });
    ok(P.result === 'victory' && P.phase === 'victory', 'victory');
    // armour: halves damage until holy light or divine breaks it
    const A = morning(35, 6, 0);
    Ba.startBattle(A, 'lord', ['lord1'], 'chaos', 'assault');
    const pre = A.events.length;
    if (A.battle.await !== null) Gm.act(A, { type: 'battle', act: 'attack' });
    const hit = A.events.slice(pre).find((e) => e.type === 'heroAct')?.hits[0];
    ok(hit && hit.armored, 'the Lord\'s obsidian armour turns blows');
    // an unguarded Oblivion erases the hero
    const O = morning(37, 6, 0);
    Ba.startBattle(O, 'lord', ['lord3'], 'chaos', 'assault');
    let er = null;
    for (let n = 0; n < 200 && !O.battle.result && !er; n++) {
        Gm.act(O, { type: 'battle', act: 'attack' });
        for (const h of O.party) if (h.hp > 0) h.hp = Ba.stats(O, h).hp;
        er = O.events.find((e) => e.type === 'erase');
    }
    ok(er && !er.guarded && er.dmg > 0, 'an unguarded mark is erased');
    // losing the siege is the end
    const S = morning(39, 1, 0);
    S.party = [Ba.newHero('rogue', 1)];
    S.chaos.siege = true;
    S.chaos.awake = true;
    S.petitions = [{ pid: 1, kind: 'siege', who: 'lord' }];
    ok(Gm.act(S, { type: 'grant', pid: 1 }) && S.battle.kind === 'lord', 'the party meets the siege');
    fight(S, () => ({ act: 'attack' }));
    Gm.act(S, { type: 'continue' });
    ok(S.result === 'over' && S.phase === 'over', 'a lost siege ends the world');
    ok(!Gm.act(S, { type: 'night' }), 'nothing more after the end');
}

// ---------------------------------------------------------------- save and determinism
/** Play a seed with a bot for a fixed number of steps and return a fingerprint. */
function play(seed, skill, steps, G = Gm.newGame(seed), bot = Bt.makeBot({ skill, seed })) {
    for (let n = 0; n < steps && !G.result; n++) { Bt.botStep(G, bot, C.STEP); Gm.step(G, C.STEP); G.events.length = 0; }
    return { G, bot };
}
const finger = (G) => JSON.stringify(Gm.serialize(G));
if (want('save')) {
    section('save + determinism');
    const a = play(41, 1, 120 * 400).G, b = play(41, 1, 120 * 400).G;
    ok(finger(a) === finger(b), 'one seed and one bot play the same game');
    ok(finger(a) !== finger(play(42, 1, 120 * 400).G), 'another seed plays another game');
    // a save mid-battle plays on identically
    let { G, bot } = play(43, 1, 1);
    let n = 0;
    while (G.phase !== 'battle' && !G.result && n++ < 120 * 2000) { Bt.botStep(G, bot, C.STEP); Gm.step(G, C.STEP); G.events.length = 0; }
    ok(G.phase === 'battle', `a battle reached on day ${G.day}`);
    const snap = Gm.serialize(G), botSnap = bot.rng.state();
    const json = JSON.stringify(snap);
    ok(json.length < 60000, `the save is small (${json.length} bytes)`);
    const H = Gm.deserialize(JSON.parse(json));
    const bot2 = Bt.makeBot({ skill: 1, seed: 43 });
    bot2.rng.setState(botSnap); bot2.cool = bot.cool;
    play(0, 1, 120 * 300, G, bot);
    play(0, 1, 120 * 300, H, bot2);
    ok(finger(G) === finger(H), 'a game loaded mid-battle plays on identically');
    let threw = false;
    try { Gm.deserialize({ ...snap, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
    threw = false;
    try { Gm.deserialize(null); } catch { threw = true; }
    ok(threw, 'an empty save is refused');
}

// ---------------------------------------------------------------- bot: the whole game, and balance
if (want('bot')) {
    section('bot + balance');
    const rows = {};
    for (const skill of [1, 0.6, 0.3]) {
        const res = [];
        for (let seed = 1; seed <= SEEDS; seed++) {
            const G = Gm.newGame(seed * 7919), bot = Bt.makeBot({ skill, seed });
            let n = 0, bad = '', lastDay = 0;
            while (!G.result && n++ < 120 * 60 * 60 && G.day < 40) {
                Bt.botStep(G, bot, C.STEP);
                Gm.step(G, C.STEP);
                G.events.length = 0;
                if (G.day !== lastDay && G.phase === 'morning') {
                    lastDay = G.day;
                    // invariants each morning
                    if (G.faith < 0) bad = `faith ${G.faith}`;
                    if (G.villages.some((v) => v.pop < 0 || !Number.isFinite(v.pop))) bad = 'population';
                    if (G.party.some((h) => h.hp <= 0 || h.hp > Ba.stats(G, h).hp || h.mp > Ba.stats(G, h).mp)) bad = 'party hp/mp';
                    if (G.party.length > 4) bad = 'party size';
                    if (G.map.tiles.some((t) => t === BIOME.VOID)) bad = 'mist after genesis';
                    if (G.motes.length) bad = 'motes in the morning';
                }
            }
            if (!ok(!bad, `skill ${skill} seed ${seed}: invariants hold`)) console.log('   ', bad);
            res.push({ r: G.result || 'none', day: G.day, lv: G.level, q: G.quests.done.length, party: G.party.map((h) => h.lv).join('/') });
        }
        rows[skill] = res;
        const wins = res.filter((r) => r.r === 'victory');
        const mean = wins.reduce((a, r) => a + r.day, 0) / Math.max(1, wins.length);
        console.log(`  skill ${skill}: ${wins.length}/${SEEDS} victories, mean day ${mean.toFixed(1)}  ` + res.map((r) => `${r.r[0]}${r.day}`).join(' '));
        ok(res.every((r) => r.r !== 'none'), `skill ${skill}: every game reaches an ending`);
    }
    const winRate = (s) => rows[s].filter((r) => r.r === 'victory').length / SEEDS;
    const meanDay = (s) => { const w = rows[s].filter((r) => r.r === 'victory'); return w.reduce((a, r) => a + r.day, 0) / Math.max(1, w.length); };
    ok(winRate(1) >= 0.85, 'a careful goddess nearly always wins');
    ok(winRate(0.3) < winRate(1), 'a careless one loses more often');
    ok(meanDay(1) >= 8 && meanDay(1) <= 18, `the game lasts 8-18 days (${meanDay(1).toFixed(1)})`);
    ok(rows[1].every((r) => r.party.split('/').length === 4), 'a careful goddess gathers all four heroes');
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
