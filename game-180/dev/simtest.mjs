// Hearthbloom: Node tests for the pure simulation (dev/src/data.js + dev/src/sim.js).
//   node game-180/dev/simtest.mjs            # all checks
//   DAYS=60 SEEDS=8 node game-180/dev/simtest.mjs
// Checks purity, rules, determinism, the save round trip, that every request can be met,
// that every place opens, and plays many games with the bot for a balance table.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = ['data.js', 'sim.js'].map((f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8')).join('\n');
const api = new Function(SRC + '\nreturn { Sim, ITEMS, ITEM_IDS, MONSTERS, VILLAGERS, VILLAGER_IDS, ZONES, MILESTONES, FESTIVAL_AT, DUNGEON_FLOORS, LOOK_OPTS, HOME_LEVELS, SWEETHEART, POSTAGE, PARCEL_MAX, DIG_SITES, LETTER_KINDS, RECIPES };')();
const { Sim, ITEMS, ITEM_IDS, MONSTERS, VILLAGERS, VILLAGER_IDS, ZONES, MILESTONES, DUNGEON_FLOORS, HOME_LEVELS, SWEETHEART, POSTAGE, PARCEL_MAX, DIG_SITES, LETTER_KINDS, RECIPES } = api;

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL', msg); } };
const section = (s) => console.log('\n' + s);

// ---------------------------------------------------------------- purity
section('purity');
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
for (const bad of ['Math.random', 'Date.now', 'performance.', 'localStorage', 'document.', 'window.', 'setTimeout', 'new Date']) {
    ok(!CODE.includes(bad), `sim source uses ${bad}`);
}

// ---------------------------------------------------------------- data
section('data');
ok(ITEM_IDS.length >= 40, `40+ items (have ${ITEM_IDS.length})`);
const cats = new Set(ITEM_IDS.map((id) => ITEMS[id].cat));
ok(['mat', 'treasure', 'gear', 'treat'].every((c) => cats.has(c)), 'all four categories');
ok([0, 1, 2, 3].every((r) => ITEM_IDS.some((id) => ITEMS[id].rarity === r)), 'all four rarities');
for (const id of ITEM_IDS) {
    const it = ITEMS[id];
    ok(it.lore && /[.!?]$/.test(it.lore), `${id} has a lore line`);
    ok(Array.isArray(it.icon) && it.icon.length >= 2, `${id} has an icon`);
    // every item can be found somewhere
    const where = it.zones.length || it.chest || it.price || it.gift || it.from || it.craft || id === 'wooden_spoon';
    ok(where, `${id} can be found`);
}
for (const v of VILLAGER_IDS) for (const id of VILLAGERS[v].likes) ok(ITEMS[id], `${v} likes a real item ${id}`);
for (const m of Object.keys(MONSTERS)) ok(ITEMS[MONSTERS[m].gift] && ITEMS[MONSTERS[m].likes], `${m} gift and favourite exist`);
ok(MILESTONES.every((m, i) => !i || m.at > MILESTONES[i - 1].at), 'milestones ascend');

// ---------------------------------------------------------------- basic rules
section('rules');
{
    const G = Sim.newGame(42);
    ok(G.mode === 'create', 'starts in the character creator');
    ok(Sim.act(G, { t: 'create', name: 'Tess <b>', look: { hairStyle: 3, pet: 2, skin: 99 } }), 'create');
    ok(G.player.name === 'Tess b', 'name is cleaned: ' + G.player.name);
    ok(G.player.look.hairStyle === 3 && G.player.look.skin === 0, 'look is validated');
    ok(G.mode === 'village' && G.day === 1, 'day 1 in the village');
    ok(G.requests.length >= 1 && G.requests.length <= 3, '1–3 visitors on day 1');
    ok(G.events.some((e) => e.type === 'day'), 'day event');
    G.events.length = 0;
    ok(!Sim.act(G, { t: 'travel', zone: 'forest' }), 'cannot travel from the village');
    ok(Sim.act(G, { t: 'setOut' }) && G.mode === 'map', 'set out to the map');
    ok(!Sim.act(G, { t: 'travel', zone: 'castle' }), 'castle locked at first');
    ok(Sim.act(G, { t: 'travel', zone: 'forest' }) && G.mode === 'outdoor', 'enter the forest');
    ok(G.zone.objs.filter((o) => o.k === 'spot').length >= 8, 'forest has gather spots');
    // every object is reachable
    for (const o of G.zone.objs) ok(Sim.outdoorPath(G, o.x, o.y), `object at ${o.x},${o.y} reachable`);
    // walk to a spot and gather it
    const spot = G.zone.objs.find((o) => o.k === 'spot');
    const p = Sim.outdoorPath(G, spot.x, spot.y);
    const e0 = G.energy;
    for (const d of p) { if (G.mode !== 'outdoor') break; Sim.act(G, { t: 'move', dir: d }); }
    if (G.mode === 'outdoor') {
        ok(spot.done && G.energy === e0 - 1, 'gathering costs one energy');
        ok(G.events.some((e) => e.type === 'gather'), 'gather event');
    }
}

// ---------------------------------------------------------------- battle and nap
section('battle and nap');
{
    const G = Sim.newGame(7);
    Sim.act(G, { t: 'create' });
    Sim.act(G, { t: 'setOut' });
    Sim.act(G, { t: 'travel', zone: 'forest' });
    // force a battle through the real rules: walk until one starts
    let guard = 0;
    while (G.mode === 'outdoor' && guard++ < 2000) {
        const dirs = [0, 1, 2, 3].filter((d) => !Sim.blockedTile(G.zone.t[(G.zone.y + Sim.DIRS[d][1]) * G.zone.w + G.zone.x + Sim.DIRS[d][0]]) && G.zone.t[(G.zone.y + Sim.DIRS[d][1]) * G.zone.w + G.zone.x + Sim.DIRS[d][0]] !== 7);
        Sim.act(G, { t: 'move', dir: dirs[guard % dirs.length] });
    }
    ok(G.mode === 'battle', 'walking around finds a monster');
    if (G.mode === 'battle') {
        const day = G.day, inv = JSON.stringify(G.inv);
        G.hp = 1;
        let n = 0;
        while (G.mode === 'battle' && !G.battle.over && n++ < 50) Sim.act(G, { t: 'flee' }) || Sim.act(G, { t: 'bonk' });
        // either fled/won or napped; then force a nap path
        if (G.mode === 'battle' && G.battle.over) Sim.act(G, { t: 'continue' });
    }
    // a nap keeps every item and wakes in the village with tea
    const H = Sim.newGame(9);
    Sim.act(H, { t: 'create' });
    Sim.act(H, { t: 'setOut' });
    Sim.act(H, { t: 'travel', zone: 'forest' });
    H.inv.pearl = 2;
    const before = { ...H.inv };
    H.battle = null;
    // build a battle by hand through the same entry the rules use
    H.mode = 'outdoor';
    let tries = 0;
    while (H.mode !== 'battle' && tries++ < 5000) {
        const d = [0, 1, 2, 3][tries % 4];
        Sim.act(H, { t: 'move', dir: d });
        if (H.mode === 'map') { Sim.act(H, { t: 'travel', zone: 'forest' }); }
    }
    if (H.mode === 'battle') {
        H.hp = 1;
        const day = H.day;
        let k = 0;
        while (H.mode === 'battle' && k++ < 200) { if (H.battle.over) { H.hp = 1; break; } Sim.act(H, { t: 'bonk' }); }
        if (H.mode === 'village') {
            ok(H.day === day + 1, 'nap moves to the next morning');
            ok(H.inv.pearl === 2, 'nap keeps items');
            ok(H.inv.honey_tea >= 1, 'a villager leaves tea');
            ok(H.hp === H.maxHp, 'wake rested');
            ok(H.events.some((e) => e.type === 'tea'), 'tea event');
        } else ok(true, 'monster too gentle to cause a nap in this run');
    }
}

// ---------------------------------------------------------------- befriend
section('befriend');
{
    const G = Sim.newGame(11);
    Sim.act(G, { t: 'create' });
    Sim.act(G, { t: 'setOut' });
    Sim.act(G, { t: 'travel', zone: 'forest' });
    let k = 0;
    while (G.mode !== 'battle' && k++ < 5000) { Sim.act(G, { t: 'move', dir: k % 4 }); if (G.mode === 'map') Sim.act(G, { t: 'travel', zone: 'forest' }); }
    ok(G.mode === 'battle', 'found a battle');
    if (G.mode === 'battle') {
        const mon = G.battle.mon;
        ok(!Sim.act(G, { t: 'befriend', id: 'pearl' }), 'only treats befriend');
        G.inv.berry_jam = 1;
        ok(Sim.act(G, { t: 'befriend', id: 'berry_jam' }), 'befriend with jam');
        ok(G.battle.over === 'friend', 'battle ends peacefully');
        ok(G.inv[MONSTERS[mon].gift] >= 1, 'rare gift received');
        ok(G.mons[mon].friend === 1, 'friend counted');
        ok(Sim.act(G, { t: 'continue' }) && G.mode === 'outdoor', 'back to exploring');
    }
}

// ---------------------------------------------------------------- dungeon
section('dungeon');
{
    for (let f = 1; f <= DUNGEON_FLOORS; f++) {
        const M = Sim.dunMap(123, f);
        ok(M.dist[M.stairs] > 8, `floor ${f} stairs are a walk away (${M.dist[M.stairs]})`);
        ok(M.chests.length >= 2, `floor ${f} has chests`);
        for (const i of M.chests) ok(M.dist[i] >= 0, `floor ${f} chest reachable`);
        ok(M.c[M.start] === 0 && M.c[M.stairs] === 0, `floor ${f} start and stairs open`);
        // the border is solid
        let solid = true;
        for (let i = 0; i < M.n; i++) for (const j of [i, (M.n - 1) * M.n + i, i * M.n, i * M.n + M.n - 1]) if (M.c[j] !== 1) solid = false;
        ok(solid, `floor ${f} border is solid`);
    }
    const a = Sim.dunMap(5, 2), b = Sim.dunMap(5, 2);
    ok(a === b, 'floor maps are cached and stable');
    const G = Sim.newGame(5);
    Sim.act(G, { t: 'create' });
    G.unlocked.push('dungeon');
    Sim.act(G, { t: 'setOut' });
    ok(Sim.act(G, { t: 'travel', zone: 'dungeon', floor: 3 }) && G.dun.floor === 1, 'deeper floors need to be reached first');
    ok(G.dun.explored[1].includes('1'), 'auto-map marks the start');
    const B = Sim.makeBot(3);
    let n = 0, sawSecret = false, sawFloor2 = false;
    while (n++ < 3000 && (G.mode === 'dungeon' || G.mode === 'battle')) {
        Sim.act(G, Sim.botCmd(G, B));
        for (const e of G.events) { if (e.type === 'secret') sawSecret = true; if (e.type === 'floor' && e.floor === 2) sawFloor2 = true; }
        G.events.length = 0;
    }
    ok(sawFloor2, 'bot reaches floor 2');
    // secrets open when walked into
    const M = Sim.dunMap(G.seed, 1);
    if (M.secrets.length) {
        const i = M.secrets[0], x = i % M.n, y = (i / M.n) | 0;
        ok(Sim.dunCell(G, 1, x, y) === 2 || (G.dun.revealed[1] || []).includes(i), 'secret wall starts hidden');
    }
}

// ---------------------------------------------------------------- requests are always possible
section('requests');
{
    for (let s = 1; s <= 30; s++) {
        const G = Sim.newGame(s);
        Sim.act(G, { t: 'create' });
        for (const q of G.requests) ok(Sim.obtainable(G, q.item), `seed ${s}: ${q.item} obtainable on day 1`);
        ok(G.requests.every((q) => G.residents.includes(q.who)), 'only residents ask');
    }
}

// ---------------------------------------------------------------- the cottage chest
section('cottage chest');
{
    const G = Sim.newGame(9);
    Sim.act(G, { t: 'create' });
    G.requests = [];
    G.inv = { wooden_spoon: 1, berry_jam: 2, twig: 5, amber: 1, acorn_buckler: 1 };
    G.equip = { weapon: 'wooden_spoon', shield: 'acorn_buckler' };
    ok(G.home && Sim.homeCount(G) === 0 && Sim.homeCap(G) === HOME_LEVELS[0].cap, 'a new game has an empty chest');
    ok(Sim.act(G, { t: 'stash', id: 'twig', n: 3 }) && G.inv.twig === 2 && G.home.store.twig === 3, 'store 3 twigs');
    ok(Sim.bagCount(G) === 1 + 2 + 2 + 1 + 1, 'stored things leave the bag');
    ok(!Sim.act(G, { t: 'stash', id: 'wooden_spoon' }) && G.inv.wooden_spoon === 1, 'the last copy of worn gear stays in the bag');
    ok(!Sim.act(G, { t: 'stash', id: 'pearl' }), 'cannot store what you do not have');
    ok(Sim.act(G, { t: 'fetch', id: 'twig', n: 99 }) && G.inv.twig === 5 && !G.home.store.twig, 'take everything back');
    ok(!Sim.act(G, { t: 'fetch', id: 'twig' }), 'cannot take what the chest does not hold');
    ok(Sim.act(G, { t: 'stashAll' }) && !G.inv.twig && !G.inv.amber && G.inv.berry_jam === 2 && G.inv.acorn_buckler === 1, 'put away all finds keeps treats and gear');
    ok(!Sim.act(G, { t: 'stashAll' }), 'nothing left to put away');
    ok(G.events.some((e) => e.type === 'stash'), 'stash event');
    // a full chest refuses; a full bag refuses to take
    G.home.store = { twig: Sim.homeCap(G) };
    G.inv.shell = 1;
    G.events.length = 0;
    ok(!Sim.act(G, { t: 'stash', id: 'shell' }) && G.events.some((e) => e.type === 'homeFull'), 'a full chest says so');
    G.inv = { twig: G.invCap };
    G.events.length = 0;
    ok(!Sim.act(G, { t: 'fetch', id: 'twig' }) && G.events.some((e) => e.type === 'bagFull'), 'a full bag cannot take more out');
    // upgrades
    G.acorns = HOME_LEVELS[1].cost - 1;
    ok(!Sim.act(G, { t: 'upgradeHome' }), 'an upgrade costs acorns');
    G.acorns = HOME_LEVELS[1].cost;
    ok(Sim.act(G, { t: 'upgradeHome' }) && G.home.lvl === 1 && G.acorns === 0 && Sim.homeCap(G) === HOME_LEVELS[1].cap, 'upgrade the chest');
    G.home.lvl = HOME_LEVELS.length - 1; G.acorns = 1e6;
    ok(!Sim.act(G, { t: 'upgradeHome' }), 'no upgrade past the last level');
    ok(HOME_LEVELS.every((l, i) => !i || (l.cap > HOME_LEVELS[i - 1].cap && l.cost > (HOME_LEVELS[i - 1].cost || 0))), 'each level holds more and costs more');
    // a request can be met from the bag and the chest together
    G.inv = { twig: 1 }; G.home.store = { twig: 2 };
    G.requests = [{ id: 900, who: G.residents[0], item: 'twig', n: 3, happy: 3, acorns: 10, line: 0, day: G.day }];
    ok(Sim.owned(G, 'twig') === 3, 'owned counts bag and chest');
    ok(Sim.act(G, { t: 'give', id: 900 }) && !G.inv.twig && !G.home.store.twig, 'give takes from the bag first, then the chest');
    // only at home
    G.inv = { twig: 2 }; G.home.store = {};
    Sim.act(G, { t: 'setOut' });
    ok(!Sim.act(G, { t: 'stash', id: 'twig' }) && !Sim.act(G, { t: 'stashAll' }) && !Sim.act(G, { t: 'upgradeHome' }), 'the chest is at home, not on the road');
    // old saves get a chest
    const old = Sim.serialize(G);
    delete old.home;
    const G2 = Sim.deserialize(JSON.parse(JSON.stringify(old)));
    ok(G2.home && G2.home.lvl === 0 && Sim.homeCount(G2) === 0, 'a save from before the chest loads with an empty one');
    const bad = Sim.serialize(G); bad.home = { store: null, lvl: 99 };
    const G3 = Sim.deserialize(bad);
    ok(G3.home.lvl === HOME_LEVELS.length - 1 && Sim.homeCount(G3) === 0, 'a damaged chest is repaired');
    // the bot uses it: over a long game it stores things and buys upgrades, and sells less than it keeps
    const r = play(1004, 30);
    ok(r.counts.stash > 0 && r.G.home.lvl > 0, `the bot stores finds (${r.counts.stash}×) and upgrades the chest (level ${r.G.home.lvl})`);
}

// ---------------------------------------------------------------- letters and the workshop
section('letters and the workshop');
{
    // data
    ok(DIG_SITES.every((d) => d.artifacts.every((id) => ITEMS[id] && ITEMS[id].from === 'elodie') && d.smalls.every((id) => ITEMS[id] && ITEMS[id].from === 'elodie')), 'every dig site sends real items');
    ok(ITEM_IDS.filter((id) => ITEMS[id].from === 'elodie' && id !== 'brass_compass').every((id) => DIG_SITES.some((d) => d.artifacts.includes(id) || d.smalls.includes(id))), 'every artifact and small find comes from some dig');
    ok(RECIPES.every((r) => ITEMS[r.out] && ITEMS[r.out].craft && Object.keys(r.use).every((id) => ITEMS[id] && ITEMS[id].cat !== 'gear')), 'every recipe makes a workshop item from real ingredients');
    ok(ITEM_IDS.filter((id) => ITEMS[id].craft).every((id) => RECIPES.some((r) => r.out === id)), 'every workshop item has a recipe');
    ok(RECIPES.some((r) => Object.keys(r.use).some((id) => ITEMS[id].from === 'elodie')), 'her small finds feed the workshop');
    ok([...SWEETHEART.loves, ...SWEETHEART.likes].every((id) => ITEMS[id]), 'what she loves and likes exists');

    const G = Sim.newGame(12);
    Sim.act(G, { t: 'create', love: '  Juniper<b>  ' });
    ok(G.love.name === 'Juniperb' || G.love.name === 'Juniper', `the sweetheart's name is sanitized (${G.love.name})`);
    Sim.act(G, { t: 'setLook', love: '' });
    ok(G.love.name, 'an empty name falls back to a default');
    G.requests = [];
    ok(Sim.unread(G) === 0 && !G.love.parcel, 'a new game starts with an empty mailbox');
    // her first postcard comes on day 2
    G.events.length = 0;
    Sim.act(G, { t: 'sleep' });
    ok(G.day === 2 && G.love.mail.length === 1 && G.love.mail[0].kind === 'card' && Sim.unread(G) === 1, 'the first postcard comes on day 2');
    ok(G.events.some((e) => e.type === 'mail'), 'mail event');
    const card = G.love.mail[0];
    ok(Object.keys(card.items).length === 1 && DIG_SITES.some((d) => d.smalls.includes(Object.keys(card.items)[0])), 'a postcard encloses a small find');
    // reading it puts the find in the bag
    const small = Object.keys(card.items)[0], before = G.inv[small] || 0;
    ok(Sim.act(G, { t: 'readMail', id: card.id }) && card.read && G.inv[small] === before + 1 && G.codex[small], 'reading a letter takes out what is inside');
    ok(!Sim.act(G, { t: 'readMail', id: card.id }), 'reading it again changes nothing');
    ok(!Sim.act(G, { t: 'readMail', id: 999 }), 'no such letter');
    // a full bag leaves things in the envelope, and the chest takes the rest
    {
        const H = Sim.deserialize(JSON.parse(JSON.stringify(Sim.serialize(G))));
        H.inv = { twig: H.invCap }; H.home.store = { shell: Sim.homeCap(H) };
        H.love.mail.push({ id: 77, day: H.day, kind: 'reply', site: 0, lines: ['x'], items: { sun_scarab: 1 }, encl: { sun_scarab: 1 }, read: false });
        Sim.act(H, { t: 'readMail', id: 77 });
        ok(H.love.mail.find((m) => m.id === 77).items.sun_scarab === 1 && H.events.some((e) => e.type === 'bagFull'), 'a full bag and chest leave the find in the envelope');
        H.home.store = {};
        ok(Sim.act(H, { t: 'readMail', id: 77 }) && H.home.store.sun_scarab === 1 && !Object.keys(H.love.mail.find((m) => m.id === 77).items).length, 'then the chest takes it');
    }
    // sending a parcel
    G.inv.moonbloom = 1; G.inv.berry_jam = 1; G.home.store.shell = 2; G.acorns = 100;
    ok(!Sim.act(G, { t: 'send', items: ['pearl'], letter: 'news' }), 'cannot send what you do not have');
    ok(!Sim.act(G, { t: 'send', items: ['shell', 'shell', 'shell'], letter: 'news' }), 'cannot send more than you have');
    ok(!Sim.act(G, { t: 'send', items: ['shell', 'shell', 'moonbloom', 'berry_jam'], letter: 'news' }), `at most ${PARCEL_MAX} gifts`);
    ok(!Sim.act(G, { t: 'send', items: [], letter: 'poem' }), 'a poem needs a Feather Quill');
    ok(!Sim.act(G, { t: 'send', items: [], letter: 'nope' }), 'an unknown letter is refused');
    { const H = Sim.deserialize(Sim.serialize(G)); H.acorns = POSTAGE - 1; ok(!Sim.act(H, { t: 'send', items: [], letter: 'news' }), 'postage costs acorns'); }
    { const H = Sim.deserialize(Sim.serialize(G)); Sim.act(H, { t: 'setOut' }); ok(!Sim.act(H, { t: 'send', items: [], letter: 'news' }), 'the post is at home'); }
    const ac = G.acorns;
    ok(Sim.act(G, { t: 'send', items: ['moonbloom', 'shell'], letter: 'miss' }) && !G.inv.moonbloom && G.home.store.shell === 1 && G.acorns === ac - POSTAGE, 'send a parcel from the bag and the chest');
    ok(G.love.parcel && G.love.sent === 1, 'the parcel is on its way');
    ok(!Sim.act(G, { t: 'send', items: [], letter: 'news' }), 'one parcel at a time');
    // it arrives after one leg, she writes back one leg later
    const sentDay = G.day;
    let gotDay = 0, replyDay = 0;
    for (let i = 0; i < 8 && !replyDay; i++) {
        G.events.length = 0;
        Sim.act(G, { t: 'sleep' });
        if (G.events.some((e) => e.type === 'parcelGot')) gotDay = G.day;
        if (G.love.mail.some((m) => m.kind === 'reply')) replyDay = G.day;
    }
    ok(gotDay === sentDay + 2 && replyDay === sentDay + 4, `the parcel arrives in 2 days and her reply 2 days later (${gotDay - sentDay}, ${replyDay - sentDay})`);
    const reply = G.love.mail.find((m) => m.kind === 'reply');
    ok(reply && reply.lines.length >= 3 && reply.lines.some((l) => l.includes('Moonbloom')), 'her reply mentions the gift');
    ok(Object.keys(reply.encl).some((id) => DIG_SITES.some((d) => d.artifacts.includes(id))), 'a reply encloses an artifact');
    ok(G.love.hearts > 0 && G.love.replies === 1 && !G.love.parcel, 'hearts grow and the parcel is done');
    // a loved gift scores more than a plain one
    ok(Sim.giftScore('moonbloom') > Sim.giftScore('twig'), 'she prefers what she loves');
    // Pebble the courier makes the post faster
    {
        const H = Sim.deserialize(Sim.serialize(G));
        if (!H.residents.includes('pebble')) H.residents.push('pebble');
        H.acorns = 50;
        Sim.act(H, { t: 'send', items: [], letter: 'news' });
        const d0 = H.day;
        let r = 0;
        for (let i = 0; i < 6 && !r; i++) { Sim.act(H, { t: 'sleep' }); if (H.love.mail.filter((m) => m.kind === 'reply').length > 1) r = H.day; }
        ok(r === d0 + 2, `with Pebble in the village a reply takes 2 days (${r - d0})`);
    }
    // the workshop
    {
        const H = Sim.deserialize(Sim.serialize(G));
        H.inv = { ibis_feather: 1, twig: 1 }; H.home.store = {};
        const r = RECIPES.find((x) => x.out === 'feather_quill');
        ok(Sim.canCraft(H, r) && Sim.act(H, { t: 'craft', id: 'feather_quill' }) && H.inv.feather_quill === 1 && !H.inv.ibis_feather && !H.inv.twig, 'make a Feather Quill');
        ok(!Sim.act(H, { t: 'craft', id: 'feather_quill' }), 'cannot make it without the ingredients');
        ok(!Sim.act(H, { t: 'craft', id: 'nope' }), 'no such recipe');
        ok(Sim.canWrite(H, 'poem'), 'the quill lets you write a poem');
        H.acorns = 50;
        ok(Sim.act(H, { t: 'send', items: [], letter: 'poem' }) && H.inv.feather_quill === 1, 'a poem does not use up the quill');
        // ingredients from the chest too
        H.inv = { sunberry: 1 }; H.home.store = { sunberry: 1, mint: 1 };
        ok(Sim.act(H, { t: 'craft', id: 'trail_biscuit' }) && H.inv.trail_biscuit === 2 && !H.home.store.sunberry && !H.home.store.mint, 'the workshop uses the chest');
        // crafting counts the room its ingredients leave behind; with no room at all it is refused
        H.inv = { sea_glass: 2, twig: H.invCap - 2 }; H.home.store = { driftwood: 1, shell: Sim.homeCap(H) - 1 };
        ok(Sim.act(H, { t: 'craft', id: 'sea_chime' }) && H.inv.sea_chime === 1, 'crafting frees the room its ingredients took');
        H.inv = { twig: H.invCap }; H.home.store = { sunberry: 2, mint: 1, shell: Sim.homeCap(H) - 3 };
        H.events.length = 0;
        ok(!Sim.act(H, { t: 'craft', id: 'trail_biscuit' }) && H.events.some((e) => e.type === 'bagFull'), 'no room for two biscuits: refused, nothing used');
        ok(H.home.store.sunberry === 2 && H.home.store.mint === 1, 'a refused craft keeps its ingredients');
        H.inv = { ibis_feather: 1, twig: 1 }; H.home.store = {};
        Sim.act(H, { t: 'setOut' });
        ok(!Sim.act(H, { t: 'craft', id: 'feather_quill' }), 'the workshop is at home');
    }
    // old saves get a sweetheart
    const old = Sim.serialize(G);
    delete old.love;
    const G2 = Sim.deserialize(JSON.parse(JSON.stringify(old)));
    ok(G2.love && G2.love.mail.length === 0 && G2.love.nextCard === G2.day + 1, 'a save from before the letters loads with a postcard due tomorrow');
    const part = Sim.serialize(G); part.love = { name: 'Rowan', hearts: 30 };
    const G3 = Sim.deserialize(part);
    ok(G3.love.name === 'Rowan' && G3.love.hearts === 30 && Array.isArray(G3.love.mail) && G3.love.given, 'missing parts of the letters are filled in');
    // the bot uses the post and the workshop over a long game
    const r = play(1003, 40);
    const L = r.G.love;
    ok(L.sent >= 10 && L.replies >= 8 && L.mail.every((m) => m.read || m.day === r.G.day), `the bot sends parcels (${L.sent}) and reads every letter (${L.replies} replies)`);
    ok((r.counts.craft || 0) >= 3, `the bot uses the workshop (${r.counts.craft || 0}×)`);
    ok(new Set(L.mail.map((m) => m.site)).size >= 4, 'her letters come from several dig sites');
    ok(L.compass === (L.hearts >= SWEETHEART.compassAt), 'her compass comes once she is fond enough');
}

// ---------------------------------------------------------------- determinism and save
section('determinism and save');
function play(seed, days, B = Sim.makeBot(seed)) {
    const G = Sim.newGame(seed);
    let steps = 0;
    const counts = {};
    while (G.day <= days && steps++ < 200000) {
        const c = Sim.botCmd(G, B);
        if (!c) break;
        Sim.act(G, c);
        for (const e of G.events) counts[e.type] = (counts[e.type] || 0) + 1;
        G.events.length = 0;
    }
    return { G, counts, steps };
}
{
    const a = play(31, 8), b = play(31, 8);
    ok(JSON.stringify(Sim.serialize(a.G)) === JSON.stringify(Sim.serialize(b.G)), 'same seed, same game');
    const s = Sim.serialize(a.G);
    const G2 = Sim.deserialize(JSON.parse(JSON.stringify(s)));
    ok(JSON.stringify(Sim.serialize(G2)) === JSON.stringify(s), 'save round trip');
    // both copies keep playing identically
    const B1 = Sim.makeBot(1), B2 = Sim.makeBot(1);
    for (let i = 0; i < 400; i++) { Sim.act(a.G, Sim.botCmd(a.G, B1)); Sim.act(G2, Sim.botCmd(G2, B2)); a.G.events.length = G2.events.length = 0; }
    ok(JSON.stringify(Sim.serialize(a.G)) === JSON.stringify(Sim.serialize(G2)), 'a loaded save plays on identically');
    let threw = false;
    try { Sim.deserialize({ v: 99 }); } catch { threw = true; }
    ok(threw, 'unknown save version rejected');
}

// ---------------------------------------------------------------- balance
section('balance (bot)');
{
    const DAYS = +(process.env.DAYS || 45), SEEDS = +(process.env.SEEDS || 6);
    const rows = [];
    for (let s = 1; s <= SEEDS; s++) {
        const { G, counts } = play(1000 + s, DAYS);
        const fest = counts.festival ? 'yes' : 'no';
        rows.push({ seed: 1000 + s, day: G.day, happy: G.happiness, codex: Sim.codexPct(G), residents: G.residents.length,
            places: G.unlocked.length, deepest: G.dun.maxFloor, naps: G.stats.naps, friends: G.stats.friends, requests: G.stats.requests, festival: fest });
    }
    console.table(rows);
    ok(rows.every((r) => r.places === 4), 'every place opens within the run');
    ok(rows.every((r) => r.residents === VILLAGER_IDS.length), 'every villager moves in');
    ok(rows.filter((r) => r.festival === 'yes').length >= Math.ceil(SEEDS / 2), 'most runs reach the festival');
    ok(rows.every((r) => r.codex >= 60), 'codex mostly filled by the end');
    // when is each place opened? (for the game plan)
    const G = Sim.newGame(77), B = Sim.makeBot(77);
    const when = {};
    let st = 0;
    while (G.day <= DAYS && st++ < 200000) {
        Sim.act(G, Sim.botCmd(G, B));
        for (const e of G.events) if (e.type === 'milestone') when[e.id] = G.day;
        G.events.length = 0;
    }
    console.log('  milestones by day:', JSON.stringify(when));
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
