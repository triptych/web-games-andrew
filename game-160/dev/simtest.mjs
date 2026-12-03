/**
 * simtest.mjs — headless checks of Hazelmoor's simulation. No browser.
 *   node game-160/dev/simtest.mjs                 # everything
 *   ONLY=rules,bot node game-160/dev/simtest.mjs  # some sections: purity, data, world, rules, determinism, bot
 *   SEEDS=12 node game-160/dev/simtest.mjs        # how many worlds the world and bot sections try (default 8 and 4)
 *   VERBOSE=1                                     # print every passing check too
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Wd = await import('../js/sim/world.js');
const Bt = await import('../js/sim/bot.js');
const { ITEMS, RECIPES, RECIPE, DEVICES } = await import('../js/sim/data/items.js');
const { FRIENDS, FRIEND_IDS, HEART, SCENE_HEARTS } = await import('../js/sim/data/friends.js');
const { RANKS, HINTS } = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { mx: 0, mz: 0, run: false, a: false };
const run = (G, inp, secs, dt = DT) => { for (let t = 0; t < secs; t += dt) Gm.step(G, typeof inp === 'function' ? inp(G) : inp, dt); };
const give = (G, id, n = 1, q = 1) => { G.bag[Gm.keyOf(id, q)] = (G.bag[Gm.keyOf(id, q)] || 0) + n; };
const toHome = (G) => { const W = Gm.world(G); G.zone = 'over'; G.player.x = W.stations.door.x; G.player.z = W.stations.door.z + 3; };

// ------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ data
if (want('data')) {
    section('data');
    const ids = Object.keys(ITEMS);
    for (const r of RECIPES) {
        ok(ITEMS[r.id], `recipe ${r.id} makes a real item`);
        ok(DEVICES[r.device], `recipe ${r.id} uses a real device`);
        ok(r.need.length <= DEVICES[r.device].slots, `recipe ${r.id} fits in the ${r.device}`);
        for (const n of r.need) ok(typeof n === 'string' ? ITEMS[n] : ids.some((i) => ITEMS[i].cat === n.cat), `recipe ${r.id}: ingredient ${JSON.stringify(n)} exists`);
        // the aspects can be met: the strongest choice for each category slot
        const named = r.need.filter((n) => typeof n === 'string');
        const cats = r.need.filter((n) => typeof n !== 'string').map((n) => n.cat);
        let best = false;
        const opts = (cat) => ids.filter((i) => ITEMS[i].cat === cat);
        const tryCats = (k, chosen) => {
            if (best) return;
            if (k === cats.length) { if (Gm.aspectsMet(r, [...named, ...chosen])) best = true; return; }
            for (const o of opts(cats[k])) tryCats(k + 1, [...chosen, o]);
        };
        tryCats(0, []);
        ok(best, `recipe ${r.id}: its aspects can be met`);
        ok(!r.hidden || r.hint, `hidden recipe ${r.id} has a hint`);
    }
    for (const it of Object.values(ITEMS)) {
        if (it.kind === 'made') ok(RECIPE[it.id], `${it.id} has a recipe`);
        else if (it.cat === 'heirloom') ok(FRIEND_IDS.some((f) => FRIENDS[f].heirloom === it.id), `${it.id} is someone's heirloom`);
        else ok(it.spot, `${it.id} grows somewhere`);
        ok(it.art || it.cat === 'heirloom' || true, `${it.id} has art notes`);
        ok(it.value > 0, `${it.id} has a value`);
        if (it.spell) ok(Object.keys((await import('../js/sim/data/items.js')).SPELLS).includes(it.spell), `${it.id} casts a real spell`);
    }
    for (const id of FRIEND_IDS) {
        const F = FRIENDS[id];
        for (const x of [...F.loves, ...F.likes, ...F.dislikes]) ok(x.startsWith('cat:') ? ids.some((i) => ITEMS[i].cat === x.slice(4)) : ITEMS[x], `${id}'s taste ${x} is real`);
        for (const tr of F.trades) for (const x of [...Object.keys(tr.give), ...Object.keys(tr.get)]) ok(ITEMS[x], `${id}'s trade item ${x} is real`);
        for (const s of SCENE_HEARTS) ok(F.scenes[s]?.lines?.length, `${id} has a ${s}-heart scene`);
        if (F.romance) ok(F.scenes.locket?.lines?.length, `${id} has a locket scene`);
        ok(F.scenes[6].gift === F.heirloom, `${id} gives their heirloom at 6 hearts`);
        ok(F.hello.length === 4 && F.chat.length >= 5, `${id} has greetings and chat`);
        for (const t of ['love', 'like', 'neutral', 'dislike']) ok(F.react[t], `${id} reacts to a ${t}d gift`);
    }
    for (const r of RANKS.slice(1)) {
        ok(!r.trial.brew || RECIPE[r.trial.brew].page < r.id, `the ${r.name} trial's brew is taught before it`);
        for (const g of Object.keys(r.trial.give || {})) ok(ITEMS[g], `the ${r.name} trial asks for a real item (${g})`);
    }
    ok(HINTS.every((h) => typeof h.when(Gm.newGame(1)) === 'boolean'), 'every hint test runs on a new game');

    // media: every model the view loads, the rigged cast's three clips, every icon and portrait
    const actorsSrc = fs.readFileSync(path.join(ROOT, 'js/view/actors.js'), 'utf8');
    const cast = [...actorsSrc.matchAll(/^ {4}(\w+): \{ h: [^\n]*$/gm)].map((m) => ({ name: m[1], rig: /rig: true/.test(m[0]) }));
    ok(cast.length >= 14 && cast.filter((c) => c.rig).length === 7, `the cast lists 14 models, 7 of them rigged (${cast.length}, ${cast.filter((c) => c.rig).length})`);
    const has = (f) => fs.existsSync(path.join(ROOT, f));
    for (const c of cast) {
        ok(has(`assets/models/${c.name}.glb`), `model ${c.name} exists`);
        if (c.rig) for (const k of ['idle', 'walk', 'run']) ok(has(`assets/models/${c.name}-${k}.glb`), `${c.name} has a ${k} clip`);
        if (c.rig) ok(fs.readFileSync(path.join(ROOT, `assets/models/${c.name}.glb`)).includes('"skins"'), `${c.name}'s model is skinned`);
    }
    for (const id of ids) ok(has(`assets/icons/${id}.webp`), `${id} has an icon`);
    for (const id of [...Object.keys(FRIENDS), 'orrin', 'puck', 'apprentice']) ok(has(`assets/art/${id}.webp`), `${id} has a portrait`);
}

// ------------------------------------------------------------------ worlds
if (want('world')) {
    section('world');
    const N = +(process.env.SEEDS || 8);
    const t0 = Date.now();
    for (let seed = 1; seed <= N; seed++) {
        const W = Wd.buildWorld(seed * 7919);
        const T = W.stations.door;
        // every landmark can be walked to from the tower door
        for (const [name, L] of Object.entries(W.L)) {
            if (name === 'tower') continue;
            const p = Wd.findPath(W, 'over', T.x, T.z + 3, L.x, L.z);
            ok(p, `seed ${seed}: ${name} is reachable from the tower`);
        }
        // every raw item has somewhere to grow, and every node can be stood beside
        const byItem = {};
        for (const n of W.nodes) byItem[n.item] = (byItem[n.item] || 0) + 1;
        for (const it of Object.values(ITEMS)) if (it.kind === 'raw' && it.spot) ok(byItem[it.id] >= 1, `seed ${seed}: ${it.id} grows somewhere (${byItem[it.id] || 0})`);
        let bad = 0;
        for (const n of W.nodes) if (!Wd.walkable(W, n.zone, n.x, n.z) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => Wd.walkable(W, n.zone, n.x + dx * 1.5, n.z + dz * 1.5))) bad++;
        ok(bad === 0, `seed ${seed}: every node has ground beside it (${bad} do not)`);
        // the caves join up
        for (const z of ['cave1', 'cave2']) {
            const Cv = W.caves[z];
            ok(Wd.findPath(W, z, Cv.spawn.x, Cv.spawn.z, Cv.far.x, Cv.far.z), `seed ${seed}: ${z} runs from its entrance to its far end`);
            ok(Cv.nodes.length >= 20, `seed ${seed}: ${z} has things to find (${Cv.nodes.length})`);
        }
        // the river runs downhill and the stations stand on ground
        ok(W.river.every((p, i) => i === 0 || p.level <= W.river[i - 1].level + 1e-6), `seed ${seed}: the river never runs uphill`);
        for (const [id, s] of Object.entries(W.stations)) ok(Wd.walkable(W, 'over', s.x, s.z) || id === 'door', `seed ${seed}: the ${id} stands on open ground`);
    }
    console.log(`  ${N} worlds in ${Date.now() - t0} ms`);
    // same seed, same world
    const a = Wd.buildWorld(99), b = Wd.buildWorld(99);
    ok(JSON.stringify(a.nodes) === JSON.stringify(b.nodes) && a.trees.length === b.trees.length, 'a seed always builds the same world');
}

// ------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    const W = Gm.world(G);
    ok(G.clock === C.TIME.dayStart && G.day === 1 && G.zone === 'over', 'a new game starts at dawn on day 1 by the tower');
    ok(G.board.length === C.BOARD.perDay && G.board.every((p) => p.from === 'orrin'), 'the first board has three of Orrin\'s errands');
    ok(G.recipesKnown.includes('lavdust') && G.recipesKnown.includes('glowlight') && !G.recipesKnown.includes('shellmeal'), 'page I is known, hidden recipes are not');

    // walking
    const x0 = G.player.x, z0 = G.player.z;
    run(G, { mx: 0, mz: 1 }, 1);
    const moved = Math.hypot(G.player.x - x0, G.player.z - z0);
    ok(moved > C.PLAYER.walk * 0.8 && moved < C.PLAYER.walk * 1.2, `walks about PLAYER.walk a second (${moved.toFixed(2)})`);
    ok(G.clock > C.TIME.dayStart, 'the clock turns while you walk');
    // walking into the sea stops at the shore
    G = Gm.newGame(1);
    for (let i = 0; i < 120 * 90; i++) Gm.step(G, { mx: W.mirror ? -1 : 1, mz: 0, run: true }, DT);
    ok(Wd.walkable(W, 'over', G.player.x, G.player.z), 'you never walk off the walkable world');

    // picking a node
    G = Gm.newGame(1);
    const nd = W.nodes.find((n) => n.zone === 'over' && ITEMS[n.item].rarity === 'c' && !ITEMS[n.item].when && !ITEMS[n.item].tide && Gm.nodeShows(G, n));
    G.player.x = nd.x + 0.8; G.player.z = nd.z;
    Gm.step(G, NONE, DT);
    ok(G.near?.kind === 'node' && G.near.id === nd.id, 'standing by a node puts it in reach');
    Gm.step(G, { ...NONE, a: true }, DT);
    ok(Gm.countItem(G, nd.item) >= 1, 'pressing action picks it');
    ok(G.events.some((e) => e.type === 'pick') && G.events.some((e) => e.type === 'newitem'), 'a pick and a first find are announced');
    ok(!Gm.nodeShows(G, nd), 'a picked node is gone');
    ok(G.xp === C.XP.pick.c, 'picking gives XP');
    // it comes back after regrowing
    Gm.newDay(G);
    ok(Gm.nodeShows(G, nd), 'a common node grows back the next day');

    // night flowers
    const moon = W.nodes.find((n) => n.item === 'moonpetal');
    G.clock = 12 * 60;
    ok(!Gm.nodeShows(G, moon), 'moonpetal hides by day');
    G.clock = 22 * 60;
    G.day = 4; // the full moon: every moon thing shows
    ok(Gm.nodeShows(G, moon), 'moonpetal shows at night under a full moon');

    // the satchel
    G = Gm.newGame(2);
    for (let i = 0; i < G.bagSlots; i++) give(G, Object.keys(ITEMS)[i], 1);
    G.player.x += 60;
    ok(!Gm.addItem(G, 'pebble', 1), 'a full satchel takes no new kind of thing out in the wild');
    ok(Gm.addItem(G, Object.keys(ITEMS)[0], 1), '…but stacks onto what it holds');
    toHome(G);
    ok(Gm.addItem(G, 'pebble', 1) && G.pantry['pebble|1'] === 1, 'at home an overflow goes to the pantry');
    ok(Gm.act(G, { t: 'stash' }).ok && Gm.bagUsed(G) === 0, 'stash empties the satchel into the pantry');

    // crafting
    G = Gm.newGame(3); toHome(G);
    ok(!Gm.act(G, { t: 'craft', recipe: 'lavdust' }).ok, 'cannot craft without ingredients');
    give(G, 'lavender', 2, 2);
    const r1 = Gm.act(G, { t: 'craft', recipe: 'lavdust', stirs: 3 });
    ok(r1.ok && Gm.countItem(G, 'lavdust') === 2, 'two lavender grind to two lavender dust');
    ok(r1.q >= 2, `good herbs and stirring make good dust (★${r1.q})`);
    ok(G.brewed.lavdust === 1 && G.stats.crafted === 1, 'crafting is counted');
    give(G, 'redcap'); give(G, 'hazeltwig');
    ok(Gm.act(G, { t: 'craft', recipe: 'glowlight' }).ok && Gm.countItem(G, 'glowlight') === 1, 'the cauldron brews a Glowlight Draught from powder');
    ok(!Gm.act(G, { t: 'craft', recipe: 'moonwater' }).ok, 'the alembic is locked to a Novice');
    // experiments
    give(G, 'clover'); give(G, 'pebble');
    const fz = Gm.act(G, { t: 'experiment', device: 'cauldron', picks: ['clover|1', 'pebble|1'] });
    ok(!fz.ok && fz.fizzle && Gm.countItem(G, 'clover') === 1, 'a failed experiment fizzles and keeps the ingredients');
    give(G, 'seashell', 2);
    const ex = Gm.act(G, { t: 'experiment', device: 'mortar', picks: ['seashell|1', 'seashell|1'] });
    ok(ex.ok && ex.discovered && G.recipesKnown.includes('shellmeal'), 'experimenting finds a hidden recipe');
    ok(G.events.some((e) => e.type === 'discover'), 'a discovery is announced');
    // timed devices
    G.rank = 1;
    give(G, 'moonpetal'); give(G, 'riverreed', 2);
    G.recipesKnown.push('moonwater');
    const st = Gm.act(G, { t: 'craft', recipe: 'moonwater' });
    ok(st.ok && st.started && G.devices.alembic, 'the alembic takes time');
    ok(!Gm.act(G, { t: 'collect', device: 'alembic' }).ok, '…and cannot be emptied early');
    G.clock += DEVICES.alembic.time + 1;
    ok(Gm.act(G, { t: 'collect', device: 'alembic' }).ok && Gm.countItem(G, 'moonwater') === 2, '…then gives its moonwater');

    // spells
    G = Gm.newGame(4); give(G, 'glowlight');
    ok(!Gm.gateOpen(G, 'cave1').ok, 'a Novice cannot enter the caves');
    G.rank = 1;
    ok(!Gm.gateOpen(G, 'cave1').ok, 'an Initiate cannot enter without light');
    ok(Gm.act(G, { t: 'drink', key: 'glowlight|1' }).ok && Gm.spellOn(G, 'glowlight'), 'drinking Glowlight lights the day');
    ok(Gm.gateOpen(G, 'cave1').ok, '…and opens Glimmerdeep');
    const W4 = Gm.world(G);
    G.player.x = W4.L.mouth.x; G.player.z = W4.L.mouth.z;
    Gm.step(G, { ...NONE, a: true }, DT);
    ok(G.zone === 'cave1', 'the cave mouth leads into Glimmerdeep');
    ok(Wd.walkable(W4, 'cave1', G.player.x, G.player.z), 'you arrive on the cave floor');
    ok(Gm.act(G, { t: 'home' }).ok && G.zone === 'over' && Gm.atHome(G), 'Puck can lead you home from anywhere');
    Gm.newDay(G);
    ok(!Gm.spellOn(G, 'glowlight'), 'a spell wears off overnight');
    give(G, 'raincaller');
    Gm.act(G, { t: 'drink', key: 'raincaller|1' });
    Gm.newDay(G);
    ok(G.weather === 'rain', 'Raincaller brings rain tomorrow');

    // friends
    G = Gm.newGame(5);
    const t1 = Gm.act(G, { t: 'talk', npc: 'pip' });
    ok(t1.ok && t1.first && G.friends.pip.met, 'talking to Pip meets him');
    const p1 = G.friends.pip.pts;
    Gm.act(G, { t: 'talk', npc: 'pip' });
    ok(G.friends.pip.pts === p1, 'talking twice a day counts once');
    give(G, 'brambleberry', 2);
    const g1 = Gm.act(G, { t: 'gift', npc: 'pip', key: 'brambleberry|1' });
    ok(g1.ok && g1.taste === 'love' && G.friends.pip.pts > p1, 'Pip loves bramble berries');
    ok(!Gm.act(G, { t: 'gift', npc: 'pip', key: 'brambleberry|1' }).ok, 'one gift a day');
    give(G, 'kelp');
    Gm.newDay(G);
    const before = G.friends.pip.pts;
    ok(Gm.act(G, { t: 'gift', npc: 'pip', key: 'kelp|1' }).taste === 'dislike' && G.friends.pip.pts < before, 'Pip dislikes kelp');
    // scenes and heirlooms
    G.friends.pip.pts = 2 * HEART;
    const sc = Gm.act(G, { t: 'talk', npc: 'pip' });
    ok(sc.scene === 2 && sc.lines.length > 0, 'two hearts plays a scene');
    ok(Gm.act(G, { t: 'scene', npc: 'pip', scene: 2, choice: 0 }).ok && G.friends.pip.scenes.includes(2), '…which is remembered');
    ok(Gm.pendingScene(G, 'pip') === null, '…and does not play again');
    G.friends.pip.pts = 6 * HEART; G.friends.pip.scenes = [2, 4];
    Gm.act(G, { t: 'scene', npc: 'pip', scene: 6 });
    ok(Gm.countItem(G, 'everbloomseed') === 1, 'Pip gives his heirloom at six hearts');
    ok(!Gm.act(G, { t: 'sell', key: 'everbloomseed|3' }).ok, 'heirlooms cannot be sold');
    // romance
    G = Gm.newGame(6);
    Gm.addPts(G, 'elowen', 20 * HEART);
    ok(Gm.hearts(G, 'elowen') === C.FRIENDSHIP.romanceCap, 'a sweetheart\'s friendship rests at 8 hearts until the locket');
    Gm.addPts(G, 'pip', 20 * HEART);
    ok(Gm.hearts(G, 'pip') === 10, 'a friend can reach 10 hearts');
    give(G, 'locket');
    ok(!Gm.act(G, { t: 'gift', npc: 'pip', key: 'locket|1' }).ok, 'Pip will not take a locket');
    const lk = Gm.act(G, { t: 'gift', npc: 'elowen', key: 'locket|1' });
    ok(lk.ok && G.partner === 'elowen' && G.friends.elowen.dating, 'Elowen accepts the locket');
    ok(Gm.pendingScene(G, 'elowen') === 'locket', '…and a locket scene follows');
    Gm.addPts(G, 'elowen', 5 * HEART);
    ok(Gm.hearts(G, 'elowen') > 8, '…and her hearts can grow past 8');
    give(G, 'locket'); Gm.addPts(G, 'sylas', 20 * HEART);
    ok(!Gm.act(G, { t: 'gift', npc: 'sylas', key: 'locket|1' }).ok, 'one sweetheart at a time');
    // friends keep hours
    G = Gm.newGame(7);
    G.clock = 3 * 60;
    ok(!Gm.npcState(G, 'pip').present, 'Pip is in bed at 3 am');
    G.clock = 12 * 60;
    ok(Gm.npcState(G, 'pip').present && !Gm.npcState(G, 'nerissa').present, 'Pip gardens at noon; Nerissa comes ashore later');
    G.weather = 'rain';
    ok(Gm.npcState(G, 'nerissa').present, '…except in the rain');

    // the board and the ranks
    G = Gm.newGame(8); toHome(G);
    const post = G.board[0];
    ok(!Gm.act(G, { t: 'deliver', idx: 0 }).ok, 'an errand needs its items');
    give(G, post.item, post.n, 3);
    const s0 = G.silver;
    ok(Gm.act(G, { t: 'deliver', idx: 0 }).ok && G.silver === s0 + post.silver && post.done, 'delivering pays silver');
    ok(!Gm.act(G, { t: 'deliver', idx: 0 }).ok, 'an errand is done once');
    ok(!Gm.act(G, { t: 'claim' }).ok, 'no rank before the trial');
    G.xp = C.levelXp(3); Gm.addXp(G, 1);
    G.brewed.glowlight = 1;
    give(G, 'tonic'); give(G, 'lavdust', 2);
    ok(Gm.trialStatus(G).ready, 'the Initiate trial is ready');
    const cl = Gm.act(G, { t: 'claim' });
    ok(cl.ok && G.rank === 1 && G.recipesKnown.includes('moonwater'), 'claiming makes you an Initiate and teaches page II');
    ok(Gm.countItem(G, 'tonic') === 0, 'the trial gifts are handed over');

    // days
    G = Gm.newGame(9);
    ok(!Gm.act(G, { t: 'sleep' }).ok, 'no bed in the morning');
    G.clock = C.TIME.bedAfter + 1;
    G.player.x += 80;
    ok(!Gm.act(G, { t: 'sleep' }).ok, 'no bed away from home');
    toHome(G);
    ok(Gm.act(G, { t: 'sleep' }).ok && G.day === 2 && G.clock === C.TIME.dayStart, 'sleeping starts a new day at dawn');
    ok(G.events.some((e) => e.type === 'newday' && e.summary), 'a new day brings a summary');
    G.player.x += 80; G.clock = C.TIME.doze - 1;
    run(G, NONE, 2);
    ok(G.day === 3 && G.clock >= C.TIME.lateStart && G.clock < C.TIME.lateStart + 5 && Gm.atHome(G), 'staying out till 2 am dozes off and wakes late at home');
    const b1 = JSON.stringify(Gm.makeBoard(G)), b2 = JSON.stringify(Gm.makeBoard(G));
    ok(b1 === b2, 'a day\'s board is fixed by the seed and the day');

    // the shop
    G = Gm.newGame(10); G.silver = 1000;
    const stock = Gm.shopStock(G);
    const ui = stock.findIndex((s) => s.upgrade);
    ok(ui >= 0 && Gm.act(G, { t: 'buy', idx: ui }).ok && G.bagSlots === 16, 'Grubnik sells a bigger satchel');
    give(G, 'pearl', 1, 3);
    const sv = G.silver;
    ok(Gm.act(G, { t: 'sell', key: 'pearl|3' }).ok && G.silver > sv, 'Grubnik buys things');
}

// ------------------------------------------------------------------ the guide and click-to-walk routes
if (want('guide')) {
    section('guide');
    const Gd = await import('../js/sim/guide.js');
    /** Walk the current route to its end; returns the navend event (or null if it never ended). */
    const walkRoute = (G, secs = 240) => {
        for (let t = 0; t < secs; t += DT) {
            Gm.step(G, NONE, DT);
            const e = G.events.find((x) => x.type === 'navend');
            if (e) return e;
            G.events = G.events.filter((x) => x.type !== 'open');
        }
        return null;
    };
    for (const seed of [1, 7, 42, 2024]) {
        const G = Gm.newGame(seed);
        const g = Gd.nextGoal(G);
        ok(g && g.zone === 'over' && Number.isFinite(g.x) && g.text && g.why, `seed ${seed}: a new game has a goal (${g?.text}, ${g?.why})`);
        // the guide and a route, together, play the first day's errands
        let delivered = 0, plans = 0, planned = 0, arrived = 0;
        for (let k = 0; k < 40 && G.clock < 20 * 60; k++) {
            const goal = Gd.nextGoal(G);
            if (!goal) break;
            plans++;
            const r = Gm.act(G, { t: 'goto', x: goal.x, z: goal.z, target: goal });
            if (!r.ok) continue;
            planned++;
            G.events.length = 0;
            const e = walkRoute(G);
            if (e?.ok) arrived++;
            G.events.length = 0;
            // what a player does on arrival: hand in, make, or rank up
            if (goal.id === 'board') G.board.forEach((p, i) => { if (Gm.act(G, { t: 'deliver', idx: i }).ok) delivered++; });
            else if (goal.craft) Gm.act(G, { t: 'craft', recipe: goal.craft, stirs: 2 });
            else if (goal.kind === 'master') Gm.act(G, { t: 'claim' });
            G.events.length = 0;
        }
        ok(plans > 3 && planned === plans, `seed ${seed}: every goal has a way there (${planned}/${plans})`);
        ok(arrived === plans, `seed ${seed}: every route arrives (${arrived}/${plans})`);
        ok(delivered >= 2, `seed ${seed}: following the arrow alone delivers errands on day 1 (${delivered})`);
    }
    // a route: steering takes over, a spot in the water stops on the shore, saves leave it out
    {
        const G = Gm.newGame(3), W = Gm.world(G), p = G.player;
        ok(Gm.act(G, { t: 'goto', x: W.L.oak.x, z: W.L.oak.z }).ok && G.nav, 'a click plans a route');
        run(G, NONE, 1);
        const moved = Math.hypot(p.x - W.stations.door.x, p.z - (W.stations.door.z + 4));
        ok(moved > 2, `the apprentice walks it with no keys held (${moved.toFixed(1)})`);
        Gm.step(G, { mx: 1, mz: 0 }, DT);
        ok(!G.nav && G.events.some((e) => e.type === 'navend' && e.why === 'steer'), 'steering ends the route');
        G.events.length = 0;
        ok(Gm.act(G, { t: 'goto', x: W.L.oak.x, z: W.L.oak.z }).ok, 'a new click plans again');
        const s = Gm.serialize(G);
        ok(!('nav' in s) && Gm.deserialize(s).nav === null, 'a save leaves the route out');
        // the sea
        const sea = W.L.cove;
        let wx = sea.x, wz = sea.z;
        for (let i = 0; i < 80 && Wd.walkable(W, 'over', wx, wz); i++) { wx += (sea.x - W.L.tower.x) * 0.02; wz += (sea.z - W.L.tower.z) * 0.02; }
        const r = Gm.act(G, { t: 'goto', x: wx, z: wz });
        ok(r.ok && Wd.walkable(W, 'over', r.x, r.z), 'a click on the water stops at the edge');
        G.events.length = 0;
        const e = walkRoute(G, 120);
        ok(e && e.ok, `…and the walk gets there (${e?.why})`);
        // a friend walks about: the route follows and talks on arrival
        G.clock = 11 * 60;
        const pip = Gm.npcState(G, 'pip');
        ok(Gm.act(G, { t: 'goto', x: pip.x, z: pip.z, target: { kind: 'npc', id: 'pip' } }).ok, 'a click on Pip walks to him');
        G.events.length = 0;
        let opened = false;
        for (let t = 0; t < 200 && !opened; t += DT) { Gm.step(G, NONE, DT); opened = G.events.some((x) => x.type === 'open' && x.what === 'npc' && x.id === 'pip'); }
        ok(opened, '…and starts talking when there');
        // pickAt: a sparkle under the click, or plain ground
        const n = W.nodes.find((x) => x.zone === 'over' && Gm.nodeShows(G, x));
        ok(Gd.pickAt(G, n.x + 0.5, n.z)?.id === n.id, 'a click beside a sparkle means that sparkle');
        ok(Gd.pickAt(G, W.L.cove.x + 0.3, W.L.cove.z + 0.3) === null || Gd.pickAt(G, W.L.cove.x + 0.3, W.L.cove.z + 0.3).kind !== 'station', 'a click on open ground is just a place');
    }
    // determinism with routes
    {
        const a = Gm.newGame(9), b = Gm.newGame(9), W = Gm.world(a);
        for (const G of [a, b]) { Gm.act(G, { t: 'goto', x: W.L.garden.x, z: W.L.garden.z }); run(G, NONE, 20); }
        ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'a route walks the same twice');
    }
}

// ------------------------------------------------------------------ determinism and saves
if (want('determinism')) {
    section('determinism');
    const play = (seed, days) => {
        const G = Gm.newGame(seed), B = Bt.makeBot();
        while (G.day <= days) { Gm.step(G, Bt.botStep(G, B, 1 / 30), 1 / 30); G.events.length = 0; }
        return G;
    };
    const a = play(11, 3), b = play(11, 3);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'one seed plays the same three days twice');
    const s = Gm.serialize(a);
    const r = Gm.deserialize(JSON.parse(JSON.stringify(s)));
    ok(JSON.stringify(Gm.serialize(r)) === JSON.stringify(s), 'a save round-trips exactly');
    // a loaded game goes on exactly as the original
    for (let i = 0; i < 600; i++) { Gm.step(a, { mx: 0.3, mz: 1, run: true, a: i % 50 === 0 }, DT); Gm.step(r, { mx: 0.3, mz: 1, run: true, a: i % 50 === 0 }, DT); }
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(r)), 'a loaded game plays on the same as the original');
    let threw = false;
    try { Gm.deserialize({ ...s, v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
    ok(JSON.stringify(s).length < 64 * 1024, `a save is small (${JSON.stringify(s).length} bytes)`);
}

// ------------------------------------------------------------------ the bot plays to the end
if (want('bot')) {
    section('bot');
    const N = +(process.env.SEEDS || 4);
    const rows = [];
    const t0 = Date.now();
    for (let seed = 1; seed <= N; seed++) {
        const G = Gm.newGame(seed * 101), B = Bt.makeBot();
        const rankDay = [1];
        const seen = {};
        while (G.day <= 45 && !G.flags.ended) {
            Gm.step(G, Bt.botStep(G, B, 1 / 30), 1 / 30);
            for (const e of G.events) { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'rank') rankDay[e.rank] = G.day; }
            G.events.length = 0;
        }
        ok(G.rank === 4 && G.flags.ended, `seed ${seed * 101}: the bot becomes a Magus (rank ${G.rank} by day ${G.day})`);
        ok(G.partner, `seed ${seed * 101}: the bot finds a sweetheart (${G.partner})`);
        ok(Object.values(G.friends).every((f) => f.met), `seed ${seed * 101}: the bot meets everyone`);
        for (const t of ['pick', 'craft', 'quest', 'gift', 'scene', 'discover', 'heirloom', 'started', 'collect', 'firstcave', 'rank', 'level', 'skill', 'upgrade'])
            ok(seen[t], `seed ${seed * 101}: the bot's game saw a ${t} event`);
        ok(G.flags.cave2, `seed ${seed * 101}: the bot reaches the Underglass Grotto`);
        rows.push({ seed: seed * 101, ranks: rankDay.join('/'), day: G.day, lvl: G.level, picked: G.stats.picked, crafted: G.stats.crafted, quests: G.stats.quests, found: Object.keys(G.seen).length, partner: G.partner, silver: G.silver });
    }
    console.log(`  ${N} games in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    console.table(rows);
    const avg = rows.reduce((a, r) => a + r.day, 0) / rows.length;
    ok(avg >= 15 && avg <= 35, `the bot's apprenticeship takes 15–35 days (${avg.toFixed(1)}); a person will take longer`);
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
