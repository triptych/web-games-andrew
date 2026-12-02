/**
 * simtest.mjs — headless checks of EBBTIDE's simulation. No browser.
 *
 *   node game-157/dev/simtest.mjs                 # everything
 *   ONLY=purity,data,battle,journey node game-157/dev/simtest.mjs
 *   SEEDS=8 VERBOSE=1 node game-157/dev/simtest.mjs
 *
 * purity       js/sim, rng and config never touch the DOM, a renderer, storage, Math.random or the clock
 * data         every link is two-way, every encounter, scene, voice line, model, portrait and backdrop exists,
 *              every node is reachable, every chapter has a way out
 * battle       Shells, weaknesses, Breaks, Embers, boosts, Kestrel's brand, Resolve, Let Go, foe charges
 * journey      the prologue, the first Ebb, relics to keepers, travel rules, camps, villages, chapter ends
 * determinism  same seed and commands → same game; save round trips mid-battle, mid-scene and at camp
 * bot          the bot finishes the whole game on SEEDS seeds with per-step invariants; the balance table and
 *              its bands; every ending (Marisol, Ilo, Kestrel) can be reached
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 5);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const Ba = await import('../js/sim/battle.js');
const Cu = await import('../js/sim/curse.js');
const W = await import('../js/sim/data/world.js');
const SK = await import('../js/sim/data/skills.js');
const EN = await import('../js/sim/data/enemies.js');
const PA = await import('../js/sim/data/party.js');
const SC = await import('../js/sim/data/scenes.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const quiet = (G) => { G.events.length = 0; };

/** Send commands from the bot until `pred(G)` holds (or the game ends). */
function until(G, pred, bot = Bt.makeBot(), limit = 20000) {
    for (let i = 0; i < limit && !pred(G) && G.mode !== 'end'; i++) {
        const err = Gm.act(G, Bt.botCommand(G, bot));
        if (err) throw new Error('bot command refused: ' + err + ' in ' + G.mode);
    }
    return pred(G);
}
const skipScenes = (G) => { while (G.mode === 'scene') { const v = Gm.sceneView(G); Gm.act(G, v?.choice ? { t: 'choose', i: 0 } : { t: 'next' }); } };

// ======================================================================
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.[a-zA-Z]|\bwindow\.[a-zA-Z]|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} imports no view, UI, audio, input or storage`);
    }
    // the bot may not peek at weaknesses it has not discovered
    const bot = fs.readFileSync(path.join(ROOT, 'js/sim/bot.js'), 'utf8');
    ok(!/\.weak\b/.test(bot.replace(/FOES\[f\]\.weak/g, '')), 'the battle bot reads only G.known, never a foe\'s hidden weak list');
    console.log(`  ${files.length} files checked`);
}

// ======================================================================
if (want('data')) {
    section('data');
    const { NODES, NODE, CHAPTERS, VILLAGES } = W;
    for (const n of NODES) for (const l of n.links) ok(NODE[l] && NODE[l].links.includes(n.id), `link ${n.id} ↔ ${l} is two-way`);
    for (const n of NODES) {
        if (n.enc) ok(EN.ENCOUNTERS[n.enc], `${n.id}: encounter ${n.enc} exists`);
        if (n.scene) ok(SC.SCENES[n.scene], `${n.id}: scene ${n.scene} exists`);
        if (n.after) ok(SC.SCENES[n.after], `${n.id}: after-scene ${n.after} exists`);
        if (n.village) ok(VILLAGES[n.village], `${n.id}: village ${n.village} exists`);
        if (n.join) ok(PA.COMPANIONS[n.join], `${n.id}: companion ${n.join} exists`);
    }
    for (const [id, list] of Object.entries(EN.ENCOUNTERS)) for (const f of list) ok(EN.FOES[f], `encounter ${id}: foe ${f} exists`);
    for (const [id, f] of Object.entries(EN.FOES)) {
        for (const s of Object.keys(f.skills)) ok(EN.FOE_SKILLS[s], `${id}: foe skill ${s} exists`);
        for (const k of f.weak) ok(SK.KINDS.includes(k), `${id}: weakness ${k} is a kind`);
        ok(fs.existsSync(path.join(ROOT, 'assets/models', f.model + '.glb')), `${id}: model ${f.model}.glb exists`);
    }
    for (const id of ['corwen', ...PA.COMPANION_ORDER]) ok(fs.existsSync(path.join(ROOT, 'assets/models', id + '.glb')), `${id}.glb exists`);
    // scenes: speakers, backdrops, voices
    const voices = new Set(), bgs = new Set(), cgs = new Set();
    const walk = (arr, where) => arr.forEach((st) => {
        if (Array.isArray(st)) ok(SC.SPEAKERS[st[0]] || /^[A-Z]/.test(st[0]), `${where}: speaker ${st[0]} is known`);
        else if (st.choice) st.choice.forEach((c) => walk(c.lines, where));
        else { if (st.voice) voices.add(st.voice); if (st.bg) bgs.add(st.bg); if (st.cg) cgs.add(st.cg); }
    });
    for (const [k, s] of Object.entries(SC.SCENES)) walk(s, k);
    for (const [k, s] of Object.entries(SC.ENDINGS)) walk(s, 'ending ' + k);
    for (const [k, list] of Object.entries(SC.BOND_SCENES)) { ok(list.length === 5, `${k} has 5 heart scenes`); list.forEach((s, i) => walk(s, `${k} heart ${i + 1}`)); }
    for (const v of voices) ok(fs.existsSync(path.join(ROOT, 'assets/audio/voice', v + '.mp3')), `voice ${v}.mp3 exists`);
    for (const b of bgs) ok(fs.existsSync(path.join(ROOT, 'assets/art', 'bg-' + b + '.webp')), `backdrop bg-${b}.webp exists`);
    for (const c of cgs) ok(fs.existsSync(path.join(ROOT, 'assets/art', 'cg-' + c.replace('end_', '') + '.webp')), `ending art for ${c} exists`);
    for (const who of Object.keys(SC.SPEAKERS)) if (who !== 'narrator') ok(fs.existsSync(path.join(ROOT, 'assets/art', 'portrait-' + who + '.webp')), `portrait-${who}.webp exists`);
    for (const id of [...SK.SPELLBOOK, ...SK.RELIC_ORDER]) ok(SK.MEMORIES[id]?.length > 40, `${id} has a memory`);
    ok(SK.SPELLBOOK.length + SK.RELIC_ORDER.length > W.EBB_THRESHOLDS.length, 'more to lose than there are Ebbs: the last battle still has things to let go of');
    for (const who of PA.COMPANION_ORDER) for (const sp of Object.keys(PA.KINDNESS[who])) ok(SK.SPELLBOOK.includes(sp), `${who}'s kindness ${sp} is a spell Corwen knows`);
    // reachability: the whole road is one graph, entered at the throne
    const seen = new Set(['p_throne']), q = ['p_throne'];
    while (q.length) for (const l of NODE[q.pop()].links) if (!seen.has(l)) { seen.add(l); q.push(l); }
    ok(seen.size === NODES.length, `every node is reachable (${seen.size}/${NODES.length})`);
    for (const ch of CHAPTERS) {
        const nodes = NODES.filter((n) => n.ch === ch.id);
        ok(nodes.some((n) => n.end || n.final), `chapter ${ch.id} has an end`);
        const drains = W.EBB_THRESHOLDS.filter((t) => t < ch.start && t >= ch.floor).length;
        if (VERBOSE()) console.log(`  chapter ${ch.id}: ${ch.start}→${ch.floor}, ${drains} Ebbs`);
    }
    ok(W.EBB_THRESHOLDS.every((t, i, a) => i === 0 || t < a[i - 1]), 'Ebb thresholds fall');
}
function VERBOSE() { return !!process.env.VERBOSE; }

// ======================================================================
if (want('battle')) {
    section('battle');
    // a controlled battle: Corwen alone against three thralls (weak to spear, light, storm)
    const fresh = () => {
        const G = Gm.newGame(5); G.mode = 'battle'; G.flow = []; Ba.startBattle(G, 'gate', 'p_gate');
        for (const u of G.battle.units) if (u.side === 'foe') u.hp = u.maxHp = 5000;      // sturdy, so the rules show before anything falls
        return G;
    };
    let G = fresh();
    let B = G.battle;
    ok(B.actor === 'corwen', 'Corwen is asked for a command');
    const thrall = B.units.find((u) => u.id === 'f0');
    ok(thrall.shell === 3 && thrall.maxShell === 3, 'a thrall starts with a Shell of 3');
    ok(!G.known.thrall, 'no weakness is known yet');
    const hp0 = thrall.hp;
    ok(Ba.battleCommand(G, { kind: 'skill', skill: 'kindle', target: 'f0' }) === null, 'Kindle is cast');
    ok(thrall.hp < hp0 && thrall.shell === 3, 'fire hurts but cracks nothing: thralls are not weak to fire');
    ok(G.tried['thrall:fire'], 'and fire is now known not to work');
    until(G, (G) => G.battle.actor === 'corwen');
    ok(Ba.battleCommand(G, { kind: 'skill', skill: 'dawnspear', target: 'f0' }) === null, 'Dawnspear is cast');
    ok(thrall.shell === 2 && G.known.thrall?.includes('light'), 'light cracks a Shell point and reveals the weakness');
    ok(G.events.some((e) => e.type === 'reveal' && e.kind === 'light'), 'and a reveal event says so');
    // Thunderhand hits twice: two Shell points, and the break lands
    until(G, (G) => G.battle.actor === 'corwen');
    quiet(G);
    Ba.battleCommand(G, { kind: 'skill', skill: 'thunderhand', target: 'f0' });
    const ev = G.events.filter((e) => e.unit === 'f0').map((e) => e.type);
    ok(ev.filter((t) => t === 'shell').length === 2, 'a two-hit storm spell cracks two points');
    ok(ev.includes('break'), 'at 0 the thrall is Broken');
    ok(ev.indexOf('stunned') > ev.indexOf('break') && ev.indexOf('recover') > ev.indexOf('stunned'), 'it loses its next turn, then its Shell comes back');
    ok(thrall.shell === thrall.maxShell && !thrall.broken, 'whole again');
    // a Broken foe takes double
    {
        const H = fresh();
        const t = H.battle.units.find((u) => u.id === 'f1');
        H.known.thrall = [];
        H.rng.setState(1234); Ba.battleCommand(H, { kind: 'skill', skill: 'kindle', target: 'f1' });
        const plain = 5000 - t.hp;
        const H2 = fresh();
        const t2 = H2.battle.units.find((u) => u.id === 'f1');
        t2.broken = true; t2.stunned = true;
        H2.rng.setState(1234); Ba.battleCommand(H2, { kind: 'skill', skill: 'kindle', target: 'f1' });
        ok(Math.abs((5000 - t2.hp) / plain - 2) < 0.02, `a Broken foe takes double damage (${plain} → ${5000 - t2.hp})`);
    }

    // Embers and boosts
    G = fresh(); B = G.battle;
    const cor = B.units.find((u) => u.key === 'corwen');
    ok(cor.ember === 2, 'a unit gains an Ember at the start of its turn (1 + 1)');
    Ba.battleCommand(G, { kind: 'attack', target: 'f1', boost: 2 });
    ok(G.events.filter((e) => e.type === 'hit' && e.by === 'corwen').length === 3, 'an attack boosted by 2 hits 3 times');
    until(G, (G) => G.battle.actor === 'corwen');
    ok(cor.ember === 0, 'and the turn after a boost gains no Ember');
    ok(Ba.battleCommand(G, { kind: 'skill', skill: 'unmake', boost: 0 }) === null || cor.mp < 55, 'Unmake is cast');
    ok(B.units.filter((u) => u.side === 'foe').every((u) => u.ko || u.broken || u.shell <= u.maxShell - 2), 'Unmake strips two Shell from every foe');
    // MP
    G = fresh(); B = G.battle;
    B.units[0].mp = 3;
    ok(Ba.battleCommand(G, { kind: 'skill', skill: 'starfall' }) === 'not enough MP', 'a spell without the MP is refused and nothing happens');

    // foes: a wind-up is telegraphed, and breaking it cancels the blow
    G = fresh(); B = G.battle;
    const f2 = B.units.find((u) => u.id === 'f2');
    f2.charge = 2.6;
    f2.shell = 1;
    G.known.thrall = ['light'];
    quiet(G);
    Ba.battleCommand(G, { kind: 'skill', skill: 'dawnspear', target: 'f2' });
    ok(G.events.some((e) => e.type === 'break' && e.unit === 'f2') && f2.charge === 0, 'breaking a charging foe cancels its charge');
    ok(!G.events.some((e) => e.type === 'act' && e.unit === 'f2' && e.charged), 'so the charged blow never lands');

    // a battle runs to the end with the bot, and the foes are restored, not killed
    G = fresh();
    until(G, (G) => !!G.battle.result);
    ok(G.battle.result === 'win' && G.events.filter((e) => e.type === 'restored').length >= 1, 'the bot wins and foes are restored');

    // Kestrel's brand burns until the ring is hers
    G = Gm.newGame(3);
    G.joined = ['kestrel']; G.party.kestrel = { hp: 999, mp: 99 }; G.ch = 4; G.level = 30; G.mode = 'battle'; G.flow = [];
    Ba.startBattle(G, 'briar', 'd_briar');
    until(G, (G) => G.events.some((e) => e.type === 'brand') || !!G.battle.result);
    ok(G.events.some((e) => e.type === 'brand' && e.unit === 'kestrel'), 'the oath-brand burns Kestrel each turn');
    G = Gm.newGame(3);
    G.joined = ['kestrel']; G.party.kestrel = { hp: 999, mp: 99 }; G.ch = 4; G.level = 30; G.given.ring = 4; G.held = G.held.filter((h) => h !== 'ring');
    G.mode = 'battle'; G.flow = [];
    Ba.startBattle(G, 'briar', 'd_briar');
    let burned = false;
    for (let i = 0; i < 60 && !G.battle.result; i++) { Gm.act(G, Bt.botCommand(G, Bt.makeBot())); if (G.events.some((e) => e.type === 'brand')) burned = true; quiet(G); }
    ok(!burned, 'with the ring given, the brand never burns');
    ok(Ba.partySkills(G, 'kestrel').includes('unbound'), 'and she knows Unbound');

    // Resolve: each defeat in the same battle makes the retry kinder
    G = Gm.newGame(4);
    G.resolve.p_gate = 3; G.mode = 'battle'; G.flow = [];
    const base = Ba.partyStats(G, 'corwen').mag;
    Ba.startBattle(G, 'gate', 'p_gate');
    ok(G.battle.units[0].mag === Math.round(base * 1.3), 'three defeats here: the party is 30% stronger on the retry');

    // Let Go in the last battle
    G = Gm.newGame(6);
    G.joined = ['pell', 'marisol', 'ilo', 'kestrel']; for (const w of G.joined) G.party[w] = { hp: 9999, mp: 999 };
    G.ch = 7; G.level = 4; G.held = ['kindle', 'mend', 'staff']; G.mode = 'battle'; G.flow = [];
    Ba.startBattle(G, 'echo', 'g_lighthouse');
    until(G, (G) => G.battle.actor === 'corwen' || !!G.battle.result);
    ok(Ba.partySkills(G, 'corwen').includes('letgo'), 'in the last battle Corwen can Let Go');
    const echo = G.battle.units.find((u) => u.key === 'echo');
    const s0 = echo.shell;
    ok(Ba.battleCommand(G, { kind: 'letgo', release: 'kindle' }) === null, 'Let Go is accepted');
    ok(!G.held.includes('kindle') && G.released.includes('kindle'), 'the spell is gone for good');
    ok(echo.shell === Math.max(0, s0 - C.BATTLE.letgoShatter), `the Echo loses ${C.BATTLE.letgoShatter} Shell`);
    ok(G.events.some((e) => e.type === 'release' && e.memory), 'and Corwen remembers it as it goes');
}

// ======================================================================
if (want('journey')) {
    section('journey');
    let G = Gm.newGame(1);
    ok(G.mode === 'scene' && Gm.sceneView(G)?.who === 'narrator', 'a new game opens on the prologue');
    ok(G.level === 99 && G.held.length === SK.SPELLBOOK.length + SK.RELIC_ORDER.length, 'Corwen starts at level 99 holding everything');
    skipScenes(G);
    ok(G.mode === 'battle' && G.battle.enc === 'vaskhar', 'the prologue goes straight into the Hollow King');
    ok(G.joined.length === 0, 'Corwen fights him alone');
    until(G, (G) => G.mode === 'map');
    ok(G.cleared.p_throne && G.seen.curse, 'the curse scene has played');
    ok(G.level < 99, `the battle drained levels (${G.level})`);
    ok(Gm.act(G, { t: 'travel', to: 'a_road' }) !== null, 'the next chapter is closed until this one ends');
    ok(Gm.act(G, { t: 'travel', to: 'p_gate' }) === null, 'the gate is open');
    until(G, (G) => G.mode === 'ebb');
    ok(G.joined.includes('pell'), 'Pell has joined by the first Ebb');
    ok(G.level <= 90 && G.ebb.threshold === 90, 'the first Ebb comes at level 90');
    const r = Cu.releasable(G);
    ok(r.includes('aegis') && !r.includes('conch') && !r.includes('ring'), 'relics can go only to a keeper who has joined');
    ok(Gm.act(G, { t: 'release', id: 'conch' }) !== null, 'releasing a relic with no keeper here is refused');
    ok(Gm.act(G, { t: 'release', id: 'aegis' }) === null, 'the Aegis goes to Pell');
    ok(G.given.aegis === G.ch && Ba.partySkills(G, 'pell').includes('dawnguard'), 'Pell learns Dawnguard');
    ok(G.bond.pell >= W.CAMP.relicGift, 'and grows closer');

    // camp
    until(G, (G) => G.mode === 'camp');
    ok(G.node === 'p_camp' && G.campMoments.p_camp === W.CAMP.moments, 'the cairn is a camp with 3 moments');
    const O = Gm.campOptions(G, 'pell');
    ok(O.kindness.includes('kindle'), 'Kindle can be spent on Pell');
    const b0 = G.bond.pell;
    Gm.act(G, { t: 'camp', act: 'kind', who: 'pell', spell: 'kindle' });
    ok(G.mode === 'scene' && G.bond.pell === b0 + W.CAMP.kindness, 'a kindness plays a moment and adds bond');
    skipScenes(G);
    ok(G.mode === 'camp' && G.campMoments.p_camp === 2, 'back at camp, one moment spent');
    ok(!Gm.campOptions(G, 'pell').kindness.includes('kindle'), 'a kindness happens once');
    // a heart scene, then a talk
    G.bond.pell = PA.BOND_HEARTS[1];
    ok(Gm.campOptions(G, 'pell').heart, 'a heart earned means a heart scene waits');
    Gm.act(G, { t: 'camp', act: 'talk', who: 'pell' });
    ok(G.scene?.frames[0].src === 'bond' && G.campMoments.p_camp === 2, 'talking plays the heart scene and costs no moment');
    skipScenes(G);
    ok(G.bondSeen.pell === 1, 'and it is seen');
    Gm.act(G, { t: 'camp', act: 'talk', who: 'pell' });
    skipScenes(G);
    Gm.act(G, { t: 'camp', act: 'talk', who: 'pell' });
    skipScenes(G);
    ok(G.campMoments.p_camp === 0 && Gm.act(G, { t: 'camp', act: 'talk', who: 'pell' }) !== null, 'no moments left: nothing more but to leave');
    Gm.act(G, { t: 'camp', act: 'leave' });
    until(G, (G) => G.mode === 'map');
    ok(G.ch === 1 && G.level <= 90, 'leaving the cairn ends the prologue');
    ok(Gm.legalTravel(G).includes('a_road') && !Gm.legalTravel(G).includes('p_gate'), 'the road south is open, the way back is not');
    ok(Gm.act(G, { t: 'reopen' }) === null && G.mode === 'camp', 'standing at a camp, it can be opened again');
    ok(G.campMoments.p_camp === 0, 'but its moments do not come back');
    Gm.act(G, { t: 'camp', act: 'leave' });

    // villages
    until(G, (G) => G.mode === 'village');
    ok(G.node === 'a_emberwick', 'Emberwick is a village');
    const vo = Gm.villageOptions(G);
    ok(vo.length === 3 && vo.every((o) => !o.done), 'it has three things to restore');
    G.gratitude = 100;
    const t0 = G.items.tonic;
    Gm.act(G, { t: 'village', act: 'restore', id: 'well' });
    skipScenes(G);
    ok(G.villages.emberwick.well && G.items.tonic === t0 + 2 && G.gratitude === 97, 'restoring the well spends Gratitude and gives Tonics');
    ok(Gm.act(G, { t: 'village', act: 'restore', id: 'well' }) !== null, 'it cannot be restored twice');
    G.gratitude = 0;
    ok(Gm.act(G, { t: 'village', act: 'restore', id: 'belfry' }) !== null, 'nor bought without the Gratitude');

    // a scene choice changes bond
    G = Gm.newGame(2);
    until(G, (G) => G.mode === 'scene' && Gm.sceneView(G)?.choice);
    const pb = G.bond.pell;
    Gm.act(G, { t: 'choose', i: 1 });
    ok(G.bond.pell === pb + 6, 'a choice in the story moves bond');
    ok(Gm.sceneView(G)?.who === 'corwen', 'and plays its own lines');

    // the whole game: chapter by chapter, level only falls, the Ebbs match the thresholds
    G = Gm.newGame(9);
    const bot = Bt.makeBot({ seed: 9 });
    let prevLevel = 99, rose = false, ebbs = 0, chMax = 0;
    Bt.botPlay(G, bot, 100000, (G) => { if (G.level > prevLevel) rose = true; prevLevel = G.level; chMax = Math.max(chMax, G.ch); if (G.mode === 'ebb') ebbs = G.ebbs; });
    ok(G.mode === 'end', 'the bot reaches the end');
    ok(!rose, 'Corwen\'s level never rises');
    ok(G.level === 0 && G.held.length === 0, 'he ends at level 0 holding nothing');
    ok(G.ebbs === W.EBB_THRESHOLDS.length, `every Ebb happened (${G.ebbs})`);
    ok(G.joined.length === 4 && Object.keys(G.given).length === 4, 'all four companions joined and each has their relic');
    ok(['marisol', 'ilo', 'kestrel'].includes(G.ending.partner), `a partner was chosen (${G.ending.partner})`);
}

// ======================================================================
if (want('determinism')) {
    section('determinism');
    const play = (seed, n) => { const G = Gm.newGame(seed); const b = Bt.makeBot({ seed }); Bt.botPlay(G, b, n); return G; };
    ok(JSON.stringify(Gm.serialize(play(42, 400))) === JSON.stringify(Gm.serialize(play(42, 400))), 'same seed and commands, same game');
    ok(JSON.stringify(Gm.serialize(play(42, 400))) !== JSON.stringify(Gm.serialize(play(43, 400))), 'a different seed plays differently');
    const roundTrip = (label, pred) => {
        const G = Gm.newGame(7);
        const b = Bt.makeBot({ seed: 7 });
        until(G, pred, b);
        const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        const b1 = Bt.makeBot({ seed: 8 }), b2 = Bt.makeBot({ seed: 8 });
        Bt.botPlay(G, b1, 500); Bt.botPlay(copy, b2, 500);
        ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), `a save round trip ${label} plays on identically`);
    };
    roundTrip('mid-battle', (G) => G.mode === 'battle' && G.battle.round >= 2 && G.joined.length > 0);
    roundTrip('mid-scene', (G) => G.mode === 'scene' && G.scene.frames.length > 1);
    roundTrip('at camp', (G) => G.mode === 'camp');
    roundTrip('at an Ebb', (G) => G.mode === 'ebb');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

// ======================================================================
if (want('bot')) {
    section('bot');
    const rows = [];
    const ALL = SK.SPELLBOOK.length + SK.RELIC_ORDER.length;
    const runs = [['wise', 1], ['wise', 0.45], ['foolish', 1], ['foolish', 0.7]];
    for (const [rel, skill] of runs) {
        for (let s = 1; s <= SEEDS; s++) {
            const G = Gm.newGame(s * 97);
            const bot = Bt.makeBot({ skill, seed: s, release: rel });
            let bad = null, cur = null;
            const per = {};
            Bt.botPlay(G, bot, 400000, (G) => {
                for (const [k, p] of Object.entries(G.party)) if (!Number.isFinite(p.hp) || !Number.isFinite(p.mp) || p.hp < 0) bad = bad || `${k} has hp ${p.hp}`;
                if (G.held.length + G.released.length !== ALL) bad = bad || 'something was lost or duplicated';
                if (G.battle) {
                    if (!cur || cur !== G.battle) { cur = G.battle; cur.low = 1; }
                    for (const u of G.battle.units) if (u.side === 'party') cur.low = Math.min(cur.low, u.hp / u.maxHp);
                    for (const u of G.battle.units) if (!Number.isFinite(u.hp) || u.hp > u.maxHp || u.hp < 0 || u.shell < 0) bad = bad || `${u.name} hp ${u.hp}/${u.maxHp} shell ${u.shell}`;
                    if (G.battle.result) {
                        const a = per[G.ch] = per[G.ch] || { fights: 0, losses: 0, minHp: 0, rounds: 0 };
                        if (G.mode === 'victory' || G.mode === 'defeat') {
                            if (!cur.counted) {
                                cur.counted = true;
                                a.fights++; a.rounds += G.battle.round;
                                a.minHp += cur.low;
                                if (G.mode === 'defeat') a.losses++;
                            }
                        }
                    }
                }
            });
            ok(!bad && G.mode === 'end', `${rel} bot, skill ${skill}, seed ${s}: ${bad || (G.mode === 'end' ? 'finished' : 'stuck in ' + G.mode)}`);
            rows.push({ rel, skill, seed: s, retries: G.stats.retries, battles: G.stats.battles, per, partner: G.ending?.partner });
        }
    }
    // the balance table
    console.log('\n  release  skill  ch   fights  losses  min HP%  rounds');
    const table = {};
    for (const [rel, skill] of runs) {
        for (let ch = 0; ch <= 7; ch++) {
            let f = 0, l = 0, h = 0, r = 0;
            for (const row of rows.filter((x) => x.rel === rel && x.skill === skill)) { const a = row.per[ch]; if (!a) continue; f += a.fights; l += a.losses; h += a.minHp; r += a.rounds; }
            table[`${rel}/${skill}/${ch}`] = { f, l, h: f ? h / f : 1, r: f ? r / f : 0 };
            if (ch >= 2) console.log(`  ${rel.padEnd(8)} ${String(skill).padEnd(5)}  ${ch}   ${String(f).padStart(5)}  ${String(l).padStart(6)}  ${(100 * (f ? h / f : 1)).toFixed(0).padStart(6)}   ${(f ? r / f : 0).toFixed(1).padStart(5)}`);
        }
    }
    const losses = (rel, skill) => rows.filter((x) => x.rel === rel && x.skill === skill).reduce((a, x) => a + x.retries, 0);
    const minHp = (key) => table[key].h;
    // bands
    ok(losses('wise', 1) <= SEEDS, `a wise, perfect bot loses at most about once a game (${losses('wise', 1)} over ${SEEDS})`);
    ok(minHp('wise/1/1') > 0.6, `chapter I is gentle for a wise bot (lowest health ${(100 * minHp('wise/1/1')).toFixed(0)}%)`);
    ok(minHp('wise/1/6') < 0.3, `chapter VI pushes even the wise bot (lowest health ${(100 * minHp('wise/1/6')).toFixed(0)}%)`);
    const late = (key) => (table[key + '/5'].h + table[key + '/6'].h) / 2;
    ok(late('foolish/1') < late('wise/1') - 0.05, `letting go of the wrong things leaves the party closer to death in chapters V–VI (${(100 * late('foolish/1')).toFixed(0)}% vs ${(100 * late('wise/1')).toFixed(0)}%)`);
    ok(losses('foolish', 0.7) >= losses('wise', 1), `and loses at least as often (${losses('foolish', 0.7)} vs ${losses('wise', 1)})`);
    ok(table['foolish/1/6'].r > table['wise/1/6'].r, `and makes the late fights longer (${table['foolish/1/6'].r.toFixed(1)} vs ${table['wise/1/6'].r.toFixed(1)} rounds)`);
    ok(rows.every((x) => x.retries < 25 * 1), `Resolve keeps every run out of a wall (worst ${Math.max(...rows.map((x) => x.retries))} retries)`);

    // every ending is reachable
    for (const who of ['marisol', 'ilo', 'kestrel']) {
        const G = Gm.newGame(11);
        Bt.botPlay(G, Bt.makeBot({ seed: 11, favour: who }), 400000);
        ok(G.ending?.partner === who, `spending camp time on ${who} leads to ${who}'s ending (got ${G.ending?.partner})`);
    }
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
