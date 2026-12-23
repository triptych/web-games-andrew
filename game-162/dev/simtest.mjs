/**
 * simtest.mjs — headless checks of SAGEBOUND's simulation. No browser.
 *
 *   node game-162/dev/simtest.mjs            # everything except the long playthrough
 *   ONLY=purity,data node game-162/dev/simtest.mjs
 *   LONG=1 node game-162/dev/simtest.mjs     # also play a whole game to the ending (about a minute)
 *   VERBOSE=1 node game-162/dev/simtest.mjs
 *
 * 1. purity: js/sim (and its data), js/rng.js and js/config.js never touch the DOM, storage, Math.random or the
 *    clock, and never import the view, the UI or the audio.
 * 2. data: every id a table names exists: monster sprites and moves, drops, class tree abilities, recipe
 *    ingredients, shop stock, scene speakers, world roads, dungeon pools.
 * 3. dungeons: hundreds of generated floors are walkable from the stairs up to the stairs down and back, the
 *    Sokoban rooms are solvable, no wall-locked chests.
 * 4. rules: battle damage, elements and reactions, statuses, fleeing, levelling and classes; town life: the inn,
 *    shops, forge, crafting, cooking, farming, fishing, trading, quests; story gates and the wipe.
 *    walk (1.1.0): a tap on the picture leads to every door, villager and stair, and never over a known trap.
 * 5. determinism: the same seed and commands give the same game; a save round trip plays on identically.
 * 6. bot: the bot plays from a new game until the first sage is free on several seeds, with invariants
 *    after every command. LONG=1 plays one seed to the ending and prints the balance table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);

const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const core = await import('../js/sim/core.js');
const party = await import('../js/sim/party.js');
const battle = await import('../js/sim/battle.js');
const dun = await import('../js/sim/dungeon.js');
const life = await import('../js/sim/life.js');
const Q = await import('../js/sim/quest.js');
const { ITEMS, EQUIP, CROPS } = await import('../js/sim/data/items.js');
const { MONSTERS } = await import('../js/sim/data/monsters.js');
const { CLASSES } = await import('../js/sim/data/classes.js');
const { ABILITIES, GLYPHS, STATUS } = await import('../js/sim/data/skills.js');
const R = await import('../js/sim/data/regions.js');
const { MEALS, CRAFTS } = await import('../js/sim/data/recipes.js');
const S = await import('../js/sim/data/story.js');
const { ATLAS } = await import('../js/view/atlas.js');
const { FIELD, DOOR_AT } = await import('../js/view/field-atlas.js');
const Walk = await import('../js/ui/walk.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const known = (id) => !!(ITEMS[id] || EQUIP[id]);

/** A game with a created party of four, standing in Hearthmere. */
function ready(seed = 1) {
    const G = Gm.newGame(seed);
    Gm.act(G, { t: 'scene' });
    Gm.act(G, { t: 'create', name: 'Ash', cls: 'fighter' });
    while (G.sceneQ.length) Gm.act(G, { t: 'scene' });
    for (const [n, c] of [['Brigid', 'knight'], ['Oren', 'cleric'], ['Lark', 'mage']]) Gm.act(G, { t: 'recruit', name: n, cls: c });
    G.events.length = 0;
    return G;
}

// ------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const files = [];
    const walk = (dir) => { for (const f of fs.readdirSync(path.join(ROOT, dir))) { const p = `${dir}/${f}`; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } };
    walk('js/sim');
    files.push('js/rng.js', 'js/config.js');
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|new Date|requestAnimationFrame|setTimeout/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src) && !/from '\.\.\/\.\.\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ data
if (want('data')) {
    section('data');
    const missing = (label, list) => ok(!list.length, `${label}${list.length ? ': ' + [...new Set(list)].slice(0, 8).join(', ') : ''}`);
    const mons = Object.values(MONSTERS);
    missing('every monster has a sprite', mons.filter((m) => !ATLAS.sprites[m.id]).map((m) => m.id));
    missing('every Hearthmere villager is painted', R.NPCS.filter((n) => !ATLAS.sprites['v_' + n.id]).map((n) => n.id));
    missing('every sprite frame holds at least its game size', Object.entries(ATLAS.sprites).filter(([, r]) => r.length !== 6 || r[2] < r[4] || r[3] < r[5]).map(([k]) => k));
    missing('every monster move exists', mons.flatMap((m) => (m.moves || []).map(([a]) => a)).filter((a) => !ABILITIES[a]));
    missing('every monster drop exists', mons.flatMap((m) => (m.drops || []).map(([i]) => i)).filter((i) => i !== 'gold_pouch' && !known(i)));
    missing('every steal exists', mons.map((m) => m.steal).filter((i) => i && !known(i)));
    missing('every class tree ability exists', Object.values(CLASSES).flatMap((c) => c.tree.filter((n) => n.kind === 'act').map((n) => n.ab)).filter((a) => !ABILITIES[a]));
    missing('every class has hero sprites', Object.keys(CLASSES).flatMap((c) => [`${c}_m`, `${c}_f`]).filter((k) => !ATLAS.sprites[k]));
    missing('every ability status exists', Object.values(ABILITIES).flatMap((a) => (a.st ? [a.st[0]] : [])).filter((s) => !STATUS[s]));
    missing('every sage art exists', Object.values(R.SAGES).map((s) => s.art).filter((a) => !ABILITIES[a]));
    missing('every sage weapon exists', Object.values(R.SAGES).map((s) => s.weapon).filter((w) => !EQUIP[w]?.legend));
    missing('every sage portrait exists', Object.values(R.SAGES).map((s) => s.portrait).filter((p) => !ATLAS.icons[p]));
    missing('every recipe ingredient exists', CRAFTS.flatMap((c) => Object.keys(c.needs)).filter((i) => !known(i)));
    missing('every recipe output exists', CRAFTS.filter((c) => !c.special).map((c) => c.out).filter((i) => !known(i)));
    missing('every meal ingredient exists', MEALS.flatMap((m) => (m.needs || []).filter((n) => !n.startsWith('#'))).filter((i) => !known(i)));
    const tags = new Set(Object.values(ITEMS).flatMap((i) => i.tags || []));
    missing('every meal tag is carried by some item', MEALS.flatMap((m) => (m.needs || []).filter((n) => n.startsWith('#')).map((n) => n.slice(1))).filter((t) => !tags.has(t)));
    missing('every shop sells real things', [...R.APOTHECARY.flat(), ...R.ARCANUM_GLYPHS, ...R.SHARD_SHOP.map((r) => r[0]), ...R.SEED_SHOP.map((r) => r[0]), ...R.PANTRY, ...R.DOCK_SHOP.map((r) => r[0]), ...Object.values(R.TOWNS).flatMap((t) => t.stock || [])].filter((i) => !known(i)));
    missing('every market good exists', Object.values(R.MARKET_GOODS).flat().filter((i) => ITEMS[i]?.cat !== 'trade'));
    missing('every fish exists', Object.values(R.FISH_SPOTS).flatMap((s) => s.fish.map(([f]) => f)).filter((f) => !ITEMS[f]));
    missing('every seed grows a crop', Object.values(ITEMS).filter((i) => i.crop).map((i) => i.crop).filter((c) => !CROPS[c] || !ITEMS[c]));
    missing('every glyph item names a glyph', Object.values(ITEMS).filter((i) => i.id.startsWith('glyph_')).map((i) => i.id.slice(6)).filter((g) => !GLYPHS[g]));
    missing('every dungeon pool monster exists', Object.values(R.DUNGEONS).flatMap((d) => [...d.pool.map(([m]) => m), d.elite, d.boss, d.echo, ...(d.final ? [d.final] : [])]).filter((m) => !MONSTERS[m]));
    missing('every dungeon material exists', Object.values(R.DUNGEONS).flatMap((d) => d.mats).filter((i) => !known(i)));
    missing('every dungeon backdrop exists', Object.values(R.DUNGEONS).map((d) => d.bg).filter((b) => !ATLAS.scenes.includes(b)));
    missing('every road joins two places', R.EDGES.flatMap(([a, b]) => [a, b]).filter((n) => !R.NODES[n]));
    missing('every town scene exists', Object.values(R.TOWNS).map((t) => t.scene).filter((s) => !ATLAS.scenes.includes(s)));
    missing('every shop scene exists', Object.values(R.SHOP_SCENE).filter((s) => !ATLAS.scenes.includes(s)));
    missing('every scene speaker exists', Object.values(S.SCENES).flat().map((l) => l.who).filter((w) => !S.SPEAKERS[w]));
    const vos = Object.values(S.SCENES).flat().concat(Object.values(S.GREETINGS)).map((l) => l.vo).filter(Boolean);
    ok(new Set(vos).size === vos.length, `every voice line key is unique (${vos.length})`);
    // every place is reachable once every gate is open
    const all = new Set(['hearthmere']);
    for (let k = 0; k < 20; k++) for (const [a, b] of R.EDGES) { if (all.has(a)) all.add(b); if (all.has(b)) all.add(a); }
    missing('every world node can be reached', Object.keys(R.NODES).filter((n) => !all.has(n)));
    ok(R.HEARTHMERE.length === R.HEARTH_H && R.HEARTHMERE.every((r) => r.length === R.HEARTH_W), 'Hearthmere is a full rectangle');
    missing('every Hearthmere door is on the map', Object.keys(R.DOORS).filter((d) => !R.HEARTHMERE.some((r) => r.includes(d))));
    missing('every villager stands on open ground', R.NPCS.filter((n) => R.TOWN_BLOCK.has(R.HEARTHMERE[n.y][n.x])).map((n) => n.id));
}

// ------------------------------------------------------------------ the painted village and tap to walk (1.1.0)
if (want('walk')) {
    section('walk');
    const M = R.HEARTHMERE, at = (x, y) => M[y][x];
    const bad = (label, list) => ok(!list.length, `${label}${list.length ? ': ' + list.slice(0, 8).join(', ') : ''}`);
    bad('every prop in the village is painted', R.DECOR.filter(([id]) => !FIELD[id]).map(([id]) => id));
    bad('every house is painted, with its door found', Object.keys(R.ROOFS).filter((d) => !FIELD['b_' + d] || !(DOOR_AT[d] > 0 && DOOR_AT[d] < 1)));
    bad('every crop is painted', Object.keys(CROPS).filter((c) => !FIELD[c] && c !== 'sunfruit' && !FIELD.sunfruit));
    bad('every prop stands on its own tiles', R.DECOR.filter(([, x, y, w]) => Array.from({ length: w }, (_, i) => at(x + i, y)).some((c) => c !== 'x')).map(([id, x, y]) => `${id}@${x},${y}`));
    bad('no villager is walled in', R.NPCS.filter((n) => R.TOWN_BLOCK.has(at(n.x, n.y))).map((n) => n.id));
    for (const d of Object.keys(R.DUNGEONS)) ok(fs.existsSync(path.join(ROOT, `art/dun-${d}.webp`)), `${d} has its painted floor and walls`);
    for (const m of new Set([...Object.values(R.TOWNS), ...Object.values(R.DUNGEONS)].map((x) => x.music).filter(Boolean))) ok(fs.existsSync(path.join(ROOT, `audio/music-${m}.mp3`)), `music-${m}.mp3 exists`);
    // follow a tap until it ends; returns the last result
    const go = (G, goal, onStep = () => {}) => {
        let r = 'none';
        for (let i = 0; i < 400; i++) {
            const s = Walk.next(G, goal);
            if (!s) return r;
            onStep(s);
            r = Gm.act(G, { t: G.dun ? 'dmove' : 'tmove', dx: s.dx, dy: s.dy });
            if (r !== 'move' || s.last) return r;
        }
        return 'lost';
    };
    for (const d of Object.keys(R.DOORS)) {
        const G = ready(3);
        let hit = null;
        M.forEach((row, y) => { const x = row.indexOf(d); if (x >= 0 && !hit) hit = { x, y, px: x * 16 + 8, py: y * 16 + 8 }; });
        const r = go(G, Walk.target(G, hit));
        ok(r === (d === 'E' ? 'gate' : 'door'), `a tap on ${R.DOORS[d].name} walks there and opens it (${r})`);
    }
    for (const n of R.NPCS) {
        const G = ready(4), q = G.npcs.find((v) => v.id === n.id);
        const goal = Walk.target(G, { x: q.x, y: q.y, px: q.x * 16 + 8, py: q.y * 16 + 4 });
        const r = goal && go(G, goal);
        ok(goal?.npc === n.id && r === 'talk' && G.talk?.id === n.id, `a tap on ${n.name} walks up and talks, wander as they may (${r})`);
    }
    let floors = 0, down = 0, over = 0;
    for (const d of Object.keys(R.DUNGEONS)) for (let seed = 1; seed <= 6; seed++) {
        const G = ready(seed);
        dun.enterFloor(G, d, 1 + (seed % 3));
        const D = G.dun; D.mons = []; D.seen.fill(1); for (const t of D.traps) t.seen = true;
        const s = D.t.indexOf(dun.T.DOWN);
        if (s < 0) continue;
        floors++;
        const goal = { x: s % D.w, y: (s / D.w) | 0 }, floor = D.floor;
        go(G, goal, (q) => { const x = D.px + q.dx, y = D.py + q.dy, t = D.t[y * D.w + x]; if (D.traps.some((k) => !k.done && k.x === x && k.y === y) || [dun.T.LAVA, dun.T.THORN, dun.T.SAND].includes(t)) over++; });
        if (G.dun !== D || G.dun?.floor !== floor || G.prompt || G.sceneQ.length) down++;
    }
    ok(over === 0, `a walk never steps on a known trap, lava, thorns or quicksand (${over} times on ${floors} floors)`);
    ok(down >= floors * 0.5, `a tap on the stairs leads down where a safe way exists (${down} of ${floors} floors)`);
}

// ------------------------------------------------------------------ dungeons
if (want('dungeons')) {
    section('dungeons');
    const G = ready(5);
    let floors = 0, bad = [], soko = 0, sokoBad = 0;
    for (const d of R.DUNGEON_ORDER) {
        for (let floor = 1; floor <= dun.BOSS_FLOOR; floor++) {
            for (let visit = 0; visit < (floor === dun.BOSS_FLOOR ? 2 : 6); visit++) {
                const D = dun.genFloor(G, d, floor, false, visit);
                floors++;
                // walk it as a party with no gifts: up stairs → down stairs (or boss) → back
                const walk = (sx, sy) => dun.bfs(D.w, D.h, (x, y) => dun.walkable({ gifts: {} }, D, x, y) && !D.boulders.some((b) => b[0] === x && b[1] === y), sx, sy);
                const from = walk(D.px, D.py);
                const goal = floor === dun.BOSS_FLOOR ? [D.boss.x, D.boss.y + 1] : (() => { const i = D.t.indexOf(dun.T.DOWN); return [i % D.w, (i / D.w) | 0]; })();
                if (from[goal[1] * D.w + goal[0]] < 0) bad.push(`${d} ${floor}/${visit} stairs`);
                if (D.puzzle?.kind === 'boulders') {
                    soko++;
                    const [x, y, w, h] = D.sokoRoom;
                    const sol = dun.solveSokoban({ x, y, w, h }, D.boulders.map((b) => [...b]), D.plates, D.sokoEntry);
                    if (!sol) sokoBad++;
                }
                for (const c of D.chests) if (!c.vault && D.t[c.y * D.w + c.x] === dun.T.WALL) bad.push(`${d} ${floor} chest in wall`);
            }
        }
        // endless floors too
        for (const f of [1, 5, 20]) { const D = dun.genFloor(G, d, f, true, 0); floors++; if (!D.t.includes(dun.T.DOWN)) bad.push(`${d} endless ${f} has no stairs`); }
    }
    ok(!bad.length, `${floors} floors walkable from the stairs ${bad.length ? bad.slice(0, 6).join('; ') : ''}`);
    ok(!sokoBad, `${soko} boulder rooms are solvable`);
}

// ------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    // creation and recruiting
    let G = ready(11);
    ok(G.heroes.length === 4 && G.party.length === 4, 'a hero and three free companions');
    ok(G.heroes.every((h) => h.eq.weapon != null && h.eq.armor != null), 'every hero starts armed and armoured');
    ok(Gm.act(G, { t: 'recruit', name: 'X', cls: 'monk' }) === 'poor' || G.recruits > 3, 'the fourth companion costs gold');

    // equip best and sell junk
    {
        const J = ready(12);
        const ash = J.heroes[0], lark = J.heroes.find((x) => x.main === 'mage');
        const w0 = core.gearBy(J, ash.eq.weapon);
        const big = core.addGear(J, 'sword5', 0), old = core.addGear(J, 'sword1', 0), shiny = core.addGear(J, 'sword1', 2);
        core.addItem(J, 'old_boot', 2);
        let jk = life.junk(J);
        ok(!jk.gear.includes(big.uid) && !jk.gear.includes(shiny.uid), 'junk keeps an upgrade and rare gear');
        ok(jk.gear.includes(old.uid) || party.gearScore(old) > party.gearScore(w0), 'junk takes a plain sword nobody wants');
        ok(jk.items.some(([id, n]) => id === 'old_boot' && n === 2), 'junk takes the old boots');
        const r1 = Gm.act(J, { t: 'autoequip', hid: ash.id });
        ok(r1.changed >= 1 && ash.eq.weapon === big.uid, `equip best gives ${ash.name} the best sword (${r1.changed} changed)`);
        ok(Gm.act(J, { t: 'autoequip', hid: ash.id }).changed === 0, 'equip best again changes nothing');
        ok(lark.eq.weapon == null || !core.gearBy(J, lark.eq.weapon).id.startsWith('sword'), 'a mage is not handed a sword');
        const all = Gm.act(J, { t: 'autoequip', all: true });
        ok(typeof all.changed === 'number' && J.heroes.every((x) => ['weapon', 'armor', 'acc'].every((sl) => x.eq[sl] == null || party.canWear(x, core.gearBy(J, x.eq[sl])))), `equip best for all keeps every piece wearable (${all.changed} changed)`);
        const worn = J.heroes.flatMap((x) => ['weapon', 'armor', 'acc'].map((sl) => x.eq[sl]).filter((u) => u != null));
        ok(new Set(worn).size === worn.length, 'no piece is worn twice');
        jk = life.junk(J);
        const g0 = J.gold, n0 = J.gear.length;
        const r2 = Gm.act(J, { t: 'sellJunk' });
        ok(r2 !== 'none' && J.gold === g0 + jk.gold && J.gear.length === n0 - jk.gear.length && core.count(J, 'old_boot') === 0, `sell junk sells it all for ${jk.gold} G`);
        ok(J.gear.includes(big) && J.gear.includes(shiny) && worn.every((u) => core.gearBy(J, u)), 'and keeps worn, better and rare gear');
        ok(Gm.act(J, { t: 'sellJunk' }) === 'none', 'with no junk left it sells nothing');
        J.battle = { phase: 'cmd' };
        ok(Gm.act(J, { t: 'autoequip', all: true }) === 'busy', 'no equipping mid-battle');
    }

    // battle: a weak foe falls, xp and gold arrive
    const gold0 = G.gold, xp0 = G.heroes[0].xp;
    battle.startBattle(G, [{ mid: 'mosslet', lv: 1 }], { kind: 'normal' });
    for (let r = 0; r < 20 && G.battle.phase === 'cmd'; r++) Gm.act(G, { t: 'round', cmds: Bt.autoBattle(G) });
    ok(G.battle.result?.how === 'win', 'the party beats a level-1 mosslet');
    Gm.act(G, { t: 'battleEnd' });
    ok(G.gold > gold0 && G.heroes[0].xp > xp0, 'a win pays gold and experience');
    ok(!G.battle, 'battleEnd clears the battle');

    // elements: weakness doubles, absorb heals
    const hit = (mid, el) => {
        const g = ready(12);
        battle.startBattle(g, [{ mid, lv: 10 }], { kind: 'normal' });
        const B = g.battle, e = B.units.find((u) => u.side === 'e'), p = B.units.find((u) => u.side === 'p');
        const hp0 = e.hp;
        battle._test.strike(g, B, p, e, { kind: 'mag', pow: 1, el });
        return hp0 - e.hp;
    };
    const weakMon = Object.values(MONSTERS).find((m) => m.weak?.includes('fire') && !m.boss);
    if (weakMon) {
        let w = 0, n = 0;
        for (let i = 0; i < 12; i++) { w += hit(weakMon.id, 'fire'); n += hit(weakMon.id, 'arcane'); }
        ok(w > n * 1.3, `a fire weakness takes more fire damage (${w} vs ${n})`);
    }
    const absMon = Object.values(MONSTERS).find((m) => m.absorb?.includes('fire'));
    if (absMon) ok(hit(absMon.id, 'fire') <= 0, `${absMon.name} absorbs fire`);

    // fleeing from a normal fight works eventually; never from a boss
    G = ready(13);
    battle.startBattle(G, [{ mid: 'goblin', lv: 3 }], { kind: 'normal' });
    let fled = false;
    for (let r = 0; r < 12 && G.battle.phase === 'cmd'; r++) Gm.act(G, { t: 'round', cmds: G.party.map((_, i) => ({ u: `p${i}`, kind: 'flee' })) });
    fled = G.battle.result?.how === 'fled' || G.battle.result?.how === 'win';
    ok(fled, 'the party can run from a goblin');
    G.battle = null;
    battle.startBattle(G, [{ mid: 'matriarch', lv: 13 }], { kind: 'boss' });
    ok(!G.battle.canFlee, 'there is no running from a boss');
    G.battle = null;

    // levelling and classes
    G = ready(14);
    const h = G.heroes[0];
    party.gainXp(G, h, 5000);
    ok(h.lv > 5, `5000 xp is several levels (lv ${h.lv})`);
    party.gainCp(G, h, 'fighter', 5000);
    ok(h.cls.fighter.lv >= 10 && party.subUnlocked(h), 'class points level the class and open the sub-class slot');
    ok(Gm.act(G, { t: 'setClass', hid: h.id, main: 'fighter', sub: 'mage' }) === 'ok' && h.sub === 'mage', 'a sub-class can be set in Hearthmere');
    const node = CLASSES.fighter.tree.find((n) => party.nodeState(h, 'fighter', n) === 'open');
    ok(node && Gm.act(G, { t: 'learn', hid: h.id, c: 'fighter', node: node.id }) === 'ok', 'a skill node can be learned');
    ok(party.passives(h) && typeof party.heroStats(G, h).atk === 'number', 'stats come out as numbers');
    ok(!party.classUnlocked(G, h, 'sagecaller'), 'the Sagecaller is locked before the sages are free');

    // the inn and the wipe
    G = ready(15);
    for (const x of G.heroes) x.hp = 1;
    const d0 = G.day;
    ok(Gm.act(G, { t: 'rest' }) === 'ok' && G.heroes.every((x) => x.hp === party.heroStats(G, x).hp), 'the inn heals everyone');
    ok(G.day === d0 + 1, 'a night at the inn is a day');
    G.gold = 1000;
    battle.startBattle(G, [{ mid: 'vesper', lv: 99 }], { kind: 'boss' });
    for (let r = 0; r < 60 && G.battle.phase === 'cmd'; r++) Gm.act(G, { t: 'round', cmds: [] });
    ok(G.battle.result?.how === 'lose', 'a level-99 Vesper wipes a new party');
    Gm.act(G, { t: 'battleEnd' });
    ok(G.gold === 1000 && G.heroes.every((x) => x.hp > 0) && G.loc.town === 'hearthmere' && G.sceneQ.includes('wiped'), 'a wipe is not the end: home, healed, and no gold lost before the first sage is free');
    while (G.sceneQ.length) Gm.act(G, { t: 'scene' });
    G.sages.forest = 1;
    battle.startBattle(G, [{ mid: 'vesper', lv: 99 }], { kind: 'boss' });
    for (let r = 0; r < 60 && G.battle.phase === 'cmd'; r++) Gm.act(G, { t: 'round', cmds: [] });
    Gm.act(G, { t: 'battleEnd' });
    ok(G.gold === 800, 'after that, a wipe costs a fifth of the gold');
    delete G.sages.forest;

    // shops, forge, crafting
    G = ready(16);
    G.gold = 50000;
    ok(Gm.act(G, { t: 'buy', id: 'potion', n: 3, shop: 'apothecary' }) === 'ok' && core.count(G, 'potion') === 8, 'the apothecary sells potions');
    ok(Gm.act(G, { t: 'buy', id: 'elixir', n: 1, shop: 'apothecary' }) === 'notsold', 'but not elixirs before the sages are free');
    const w = core.gearBy(G, G.heroes[0].eq.weapon);
    core.addItem(G, 'iron_ore', 20);
    for (let i = 0; i < 6; i++) Gm.act(G, { t: 'forge', uid: w.uid });
    ok(w.plus >= 5, `the smith forges +${w.plus}`);
    ok(life.canForge(G, w) === 'needgift' || w.plus < 6, 'past +6 needs the forge-sage\'s flame');
    const craft = CRAFTS.find((c) => c.at === 'apothecary' && !c.sages);
    for (const [id, n] of Object.entries(craft.needs)) core.addItem(G, id, n);
    ok(Gm.act(G, { t: 'craft', id: craft.id }) === 'ok', `the apothecary brews ${craft.out}`);
    ok(Gm.act(G, { t: 'craft', id: 'workshop:up_skylark' }) === 'locked', 'the Skylark needs the tide and ember sages first');

    // cooking
    core.addItem(G, 'turnip', 2); core.addItem(G, 'egg', 2);
    const meal = Gm.act(G, { t: 'cook', ings: ['turnip', 'egg'] });
    ok(ITEMS[meal]?.cat === 'meal', `turnip and egg cook into ${ITEMS[meal]?.name}`);
    ok(Gm.act(G, { t: 'use', id: meal }) === 'ok', 'a meal can be eaten');

    // farming
    G = ready(17);
    ok(Gm.act(G, { t: 'plant', plot: 0, seed: 'turnip_seed' }) === 'ok', 'a turnip is planted');
    for (let k = 0; k < CROPS.turnip.days; k++) { Gm.act(G, { t: 'water' }); life.advanceDay(G); }
    ok(life.cropReady(G.farm.plots[0]), 'watered every day, it ripens');
    ok(Gm.act(G, { t: 'harvest', plot: 0 }) === 'ok' && core.count(G, 'turnip') >= CROPS.turnip.yield, 'and is harvested');
    Gm.act(G, { t: 'plant', plot: 1, seed: 'turnip_seed' });
    life.advanceDay(G, 10);
    ok(!life.cropReady(G.farm.plots[1]), 'an unwatered crop does not grow');

    // fishing
    G = ready(18);
    let caught = 0, lost = 0;
    for (let k = 0; k < 40; k++) { if (Gm.act(G, { t: 'cast', spot: 'pond' }) !== 'ok') break; const r = Gm.act(G, { t: 'reel', q: k % 2 ? 1 : 0 }); if (r === 'catch') caught++; else lost++; }
    ok(caught >= 15 && lost >= 15, `a good reel lands the fish and a bad one loses it (${caught}/${lost})`);
    ok(Gm.act(G, { t: 'cast', spot: 'sea' }) === 'bad', 'you fish the waters you are at');

    // trading
    G = ready(19);
    G.gold = 5000;
    const before = life.tradeBuy(G, 'hearthmere', 'grain_sack');
    ok(Gm.act(G, { t: 'trade', good: 'grain_sack', n: 10 }) === 'ok', 'grain can be bought in Hearthmere');
    ok(life.tradeBuy(G, 'hearthmere', 'grain_sack') > before, 'buying pushes the price up');
    ok(Gm.act(G, { t: 'trade', good: 'grain_sack', n: 30 }) === 'full', 'the cart only holds so much');
    ok(life.marketPrice(G, 'emberfall', 'grain_sack') > life.marketPrice(G, 'hearthmere', 'grain_sack'), 'grain is dearer in Emberfall');

    // quests
    G = ready(20);
    ok(G.quests.length === 3, 'the board has three jobs');
    const q = G.quests.find((x) => x.kind === 'bring');
    if (q) {
        Gm.act(G, { t: 'takeQuest', id: q.id });
        core.addItem(G, q.target, q.n);
        const g0 = G.gold;
        ok(Gm.act(G, { t: 'turnIn', id: q.id }) === 'ok' && G.gold > g0, 'a delivery pays');
    }

    // the world: gates and travel
    G = ready(21);
    Gm.act(G, { t: 'leave' });
    ok(G.loc.at === 'world' && G.loc.node === 'hearthmere', 'the World Gate leads out');
    ok(Gm.act(G, { t: 'travel', to: 'saltreach' }) === 'closed', 'the coast road is closed until the forest sage is free');
    const r = Gm.act(G, { t: 'travel', to: 'thornwood' });
    if (r === 'battle') { for (let k = 0; k < 40 && G.battle.phase === 'cmd'; k++) Gm.act(G, { t: 'round', cmds: Bt.autoBattle(G) }); Gm.act(G, { t: 'battleEnd' }); }
    ok(G.loc.node === 'thornwood' || G.loc.town === 'hearthmere', 'the road leads to the Thornwood');
    if (G.loc.node === 'thornwood') {
        ok(Gm.act(G, { t: 'enter', d: 'forest', floor: 1 }) === 'ok' && G.dun?.floor === 1, 'the party enters the Thornwood');
        ok(Gm.act(G, { t: 'enter', d: 'forest', floor: 4 }) === 'busy' || G.dun.floor === 1, 'not twice');
    }

    // the sanctum: freeing a sage gives the art, the gift and the weapon, and opens the Echo Depths
    G = ready(22);
    G.dun = dun.genFloor(G, 'forest', dun.BOSS_FLOOR, false, 0);
    G.loc = { at: 'dungeon', d: 'forest' };
    G.prompt = { kind: 'sage', d: 'forest' };
    Gm.act(G, { t: 'answer', i: 0 });
    ok(G.sages.forest && G.gifts.thornpath && G.gear.some((g) => g.id === 'rootheart_bow'), 'Sylvara is free: art, gift and bow');
    ok(G.flags.sage_forest && Gm.canEndless(G, 'forest'), 'the roads east and the Echo Depths open');
    ok(G.sceneQ.includes('sage_forest') && G.sceneQ.includes('after_forest'), 'and the story moves on');
    ok(party.heroAbilities(G, G.heroes[0]).includes('verdant_bloom'), 'every hero knows Verdant Bloom');
    ok(G.prompt?.kind === 'sanctum' && G.prompt.opts.includes('Descend into the Echo Depths'), 'the sanctum offers the Echo Depths');
    while (G.sceneQ.length) Gm.act(G, { t: 'scene' });
    Gm.act(G, { t: 'answer', i: 1 });
    ok(G.dun?.endless && G.dun.floor === 1, 'the Echo Depths begin at floor 1');

    // the current quest follows the story, and each new one is announced once
    {
        const G = Gm.newGame(5);
        ok(Q.quest(G) === null, 'no quest before the hero exists');
        Gm.act(G, { t: 'scene' });
        Gm.act(G, { t: 'create', name: 'Ash', cls: 'fighter' });
        const news = () => G.events.filter((e) => e.type === 'newquest').map((e) => e.id);
        ok(Q.quest(G).id === 'forest' && news().join() === 'forest', 'creating the hero starts "The Green Sage", announced');
        G.events.length = 0;
        Gm.act(G, { t: 'scene' });
        ok(news().length === 0, 'and only once');
        const hireStep = () => Q.quest(G).steps[0];
        ok(!hireStep().done && /0\/3/.test(hireStep().text), 'the first step is to hire companions (0/3)');
        while (G.sceneQ.length) Gm.act(G, { t: 'scene' });
        for (const [n, c] of [['Brigid', 'knight'], ['Oren', 'cleric'], ['Lark', 'mage']]) Gm.act(G, { t: 'recruit', name: n, cls: c });
        ok(hireStep().done, 'hiring three ticks it off');
        const stages = [];
        const step = (fn) => { G.events.length = 0; fn(); Gm.act(G, { t: 'noop' }); stages.push(Q.quest(G).id + (news().length === 1 ? '' : '(not announced)')); };
        step(() => { G.sages.forest = 1; G.flags.sage_forest = G.flags.clear_forest = true; });
        step(() => { G.sages.tide = 1; });
        step(() => { G.sages.ember = 1; });
        ok(Q.quest(G).steps.filter((x) => x.done).length === 0 && core.count(G, 'spider_silk') === 0, 'the skiff starts with no parts');
        step(() => { G.flags.skylark = true; });
        step(() => { G.sages.sky = 1; });
        step(() => { G.sages.academy = 1; G.sages.desert = 1; G.flags.six_sages = true; });
        step(() => { G.flags.ending = true; });
        step(() => { G.flags.starwell_clear = true; });
        ok(stages.join() === 'east,east(not announced),skylark,sky,west,hush,starwell,free', `the quests follow the story: ${stages.join()}`);
        // a save keeps the quest it has announced: loading does not announce it again
        const copy = Gm.deserialize(Gm.serialize(G));
        Gm.act(copy, { t: 'noop' });
        ok(!copy.events.some((e) => e.type === 'newquest'), 'a loaded game does not announce its quest again');
    }
}

// ------------------------------------------------------------------ determinism
const playN = (G, bot, n) => {
    const a = (c) => Gm.act(G, c);
    for (let i = 0; i < n; i++) { const c = Bt.botCommand(G, bot, a); if (!c) break; Gm.act(G, c); G.events.length = 0; }
    return G;
};
if (want('determinism')) {
    section('first hours and last fight (1.2.0)');
    // the gate asks before a new player walks out alone
    const N = Gm.newGame(5);
    Gm.act(N, { t: 'scene' }); Gm.act(N, { t: 'create', name: 'Ash', cls: 'fighter' });
    while (N.sceneQ.length) Gm.act(N, { t: 'scene' });
    ok(Q.guide(N)?.door === 'G', 'a new player is shown the way to the Guild');
    const atGate = () => { N.loc = { at: 'town', town: 'hearthmere', node: 'hearthmere' }; N.shop = null; N.pos = { x: 23, y: R.HEARTH_H - 2, face: 2 }; for (let k = 0; k < 4 && Gm.mode(N) === 'town'; k++) Gm.act(N, { t: 'tmove', dx: 0, dy: 1 }); return Gm.mode(N); };
    ok(atGate() === 'prompt' && N.prompt.kind === 'alone', 'the gate asks a lone hero first');
    Gm.act(N, { t: 'answer', i: 1 });
    ok(Gm.mode(N) === 'world', 'and they may still go');
    ok(atGate() === 'prompt', 'it asks a lone hero every time');
    Gm.act(N, { t: 'answer', i: 0 });
    ok(N.shop === 'guild' && !R.TOWN_BLOCK.has(R.HEARTHMERE[N.pos.y][N.pos.x]), 'or takes them to the Guild, standing at its door');
    for (const c of party.BASE || ['fighter', 'knight', 'thief', 'ranger', 'monk', 'mage', 'cleric', 'druid']) {
        const X = { heroes: [{ main: c }], party: [1], recruits: 0 }, s = life.suggestParty(X), all = [c, ...s];
        ok(s.length === 3 && new Set(all).size === 4 && all.some((q) => q === 'cleric' || q === 'druid') && all.includes('mage') && all.some((q) => ['knight', 'fighter', 'monk'].includes(q)), `a ${c} is offered a party that heals, casts and holds the front (${s.join(', ')})`);
    }
    for (const c of life.suggestParty(N)) Gm.act(N, { t: 'recruit', name: c, cls: c, look: `${c}_f` });
    ok(N.party.length === 4 && N.gold === 300 && !life.suggestParty(N).length && Q.guide(N)?.door === 'E', 'three hired for nothing; then the way is the World Gate');
    ok(atGate() === 'world', 'a full party is not asked');
    N.runs.forest = 1;
    ok(!Q.guide(N), 'and once the first dungeon has been entered there is no arrow');
    // the six sages sing between the two halves of the last fight
    const V = ready(9);
    battle.startBattle(V, [{ mid: 'vesper', lv: 56 }], { kind: 'final' });
    const ves = V.battle.units.find((u) => u.mid === 'vesper'), ours = V.battle.units.filter((u) => u.side === 'p');
    ves.hp = 1; ves.st = {}; ves.base.agi = 0; ves.base.def = 0; ves.base.atk = ves.base.mag = 0;
    ours[1].alive = false; ours[1].hp = 0; ours[2].hp = 5; ours[2].mp = 0;
    for (let r = 0; r < 20 && !V.battle.phase2; r++) Gm.act(V, { t: 'round', cmds: ours.filter((u) => u.alive).map((u) => ({ u: u.key, kind: 'attack', tgt: ves.key })) });
    ok(V.battle.phase2 && ours.every((u) => u.alive && u.hp === u.mhp && u.mp >= Math.floor(u.mmp * 0.8)) && V.events.filter((e) => e.type === 'song').length === 4, 'when Vesper is unsung the fallen stand and the party is whole again');
    // nobody can be shut in (1.2.0): a teleport rune, a current behind a door, and floors from older saves
    let runes = 0, lost = 0;
    for (let s = 1; s <= 60; s++) {
        const T2 = ready(s); T2.dun = dun.genFloor(T2, 'forest', 2 + (s % 6)); T2.loc = { at: 'dungeon', d: 'forest' };
        const D = T2.dun, up = D.t.indexOf(dun.T.UP), W = D.w, free = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, y]) => D.t[up + x + y * W] === dun.T.FLOOR);
        if (!free) continue;
        D.mons = []; D.chests = []; D.px = up % W; D.py = (up / W) | 0;
        D.traps = [{ x: D.px + free[0], y: D.py + free[1], k: 'teleport', seen: false, done: false }];
        Gm.act(T2, { t: 'dmove', dx: free[0], dy: free[1] });
        runes++;
        if (dun.bfs(W, D.h, (x, y) => dun.walkable(T2, D, x, y), D.px, D.py)[up] < 0) lost++;
    }
    ok(runes > 40 && !lost, `a teleport rune never lands you in a sealed vault (${runes} runes, ${lost} shut in)`);
    let held = 0;
    for (let s = 1; s <= 60; s++) for (let f = 2; f <= 8; f++) {
        const D = dun.genFloor(Gm.newGame(s), 'tide', f), W = D.w, B = new Set(['GATE', 'RIDDLE', 'SEALED', 'LOCK', 'WATER', 'CHASM', 'BRAMBLE', 'MAGMA', 'DEEPSAND'].map((k) => dun.T[k]));
        const may = (x, y) => dun.walkable(Gm.newGame(1), D, x, y) || B.has(D.t[y * W + x]), four = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const from = new Map(), up = D.t.indexOf(dun.T.UP), q = [up], seen = new Set(q);
        while (q.length) {
            const c = q.pop();
            for (const [dx, dy] of four) {
                let x = c % W + dx, y = ((c / W) | 0) + dy;
                if (!may(x, y)) continue;
                for (let g = 0; D.t[y * W + x] === dun.T.CURRENT && g < 20; g++) { const [ux, uy] = four[D.cur[y * W + x] ?? 2]; if (!may(x + ux, y + uy)) break; x += ux; y += uy; }
                const m = y * W + x;
                if (!from.has(m)) from.set(m, []);
                from.get(m).push(c);
                if (!seen.has(m)) { seen.add(m); q.push(m); }
            }
        }
        const back = new Set([up]), b = [up];
        while (b.length) for (const p of from.get(b.pop()) || []) if (!back.has(p)) { back.add(p); b.push(p); }
        if ([...seen].some((c) => !back.has(c))) held++;
    }
    ok(!held, `no current holds you behind a door that opens later (${held} of 420 floors)`);
    // a save already shut in: a three-tile cell with a gate, and a one-tile current pushing you back
    const cell = (tiles, cur) => { const O = ready(3); const D = dun.genFloor(O, 'tide', 2); O.loc = { at: 'dungeon', d: 'tide' }; O.dun = D; D.mons = []; D.traps = []; D.chests = []; D.t = D.t.map(() => 0); D.cur = {}; const y = 5 * D.w; D.t[y + 2] = dun.T.FLOOR; D.t[y + 3] = tiles[0]; D.t[y + 4] = tiles[1]; D.t[y + 5] = dun.T.UP; Object.assign(D.cur, cur ? { [y + 3]: 3, [y + 4]: 3 } : {}); D.px = 2; D.py = 5; D.puzzle = { kind: 'levers', gate: [3, 5], done: false }; return O; };
    for (const [name, O] of [['a gate', cell([dun.T.GATE, dun.T.FLOOR])], ['a current', cell([dun.T.CURRENT, dun.T.CURRENT], true)]]) {
        for (let k = 0; k < 6 && Gm.mode(O) === 'dungeon'; k++) Gm.act(O, { t: 'dmove', dx: 1, dy: 0 });
        ok(O.prompt?.kind === 'leave', `an old save shut in by ${name} gets out`);
    }
    // the walk cycles
    const { WALK } = await import('../js/view/walk-atlas.js');
    bad2(Object.keys(CLASSES).flatMap((c) => [`${c}_m`, `${c}_f`]).filter((id) => ATLAS.sprites[id] && !(WALK[id] && fs.existsSync(path.join(ROOT, 'art', `walk-${id}.webp`)))));
    function bad2(list) { ok(!list.length, `every hero has a walk cycle${list.length ? ': ' + list.join(', ') : ''}`); }

    section('determinism');
    const a = playN(Gm.newGame(42), Bt.makeBot(), 4000), b = playN(Gm.newGame(42), Bt.makeBot(), 4000);
    ok(Gm.serialize(a) === Gm.serialize(b), 'same seed and commands, same game');
    const c = playN(Gm.newGame(43), Bt.makeBot(), 4000);
    ok(Gm.serialize(a) !== Gm.serialize(c), 'another seed, another game');

    const G = playN(Gm.newGame(7), Bt.makeBot(), 3000);
    const copy = Gm.deserialize(Gm.serialize(G));
    ok(copy && copy.heroes.length === G.heroes.length, 'a save loads');
    const b1 = Bt.makeBot(), b2 = Bt.makeBot();
    playN(G, b1, 3000); playN(copy, b2, 3000);
    ok(Gm.serialize(G) === Gm.serialize(copy), 'a save round trip plays on identically');
    ok(Gm.deserialize(JSON.stringify({ v: 999 })) === null, 'an unknown save version is rejected, not half-loaded');
    ok(Gm.deserialize('{not json') === null, 'a broken save is rejected');
}

// ------------------------------------------------------------------ bot
function invariants(G) {
    for (const h of G.heroes) {
        const s = party.heroStats(G, h);
        if (!Number.isFinite(h.hp) || h.hp < 0 || h.hp > s.hp) return `${h.name} hp ${h.hp}/${s.hp}`;
        if (!Number.isFinite(h.mp) || h.mp < 0 || h.mp > s.mp) return `${h.name} mp ${h.mp}/${s.mp}`;
        for (const k of party.STATS) if (!Number.isFinite(s[k])) return `${h.name} ${k} not finite`;
    }
    if (!Number.isFinite(G.gold) || G.gold < 0) return `gold ${G.gold}`;
    for (const [id, n] of Object.entries(G.inv)) if (!(n > 0) || !known(id)) return `inventory ${id} ×${n}`;
    if (G.dun) {
        const D = G.dun;
        if (D.px < 0 || D.py < 0 || D.px >= D.w || D.py >= D.h) return 'outside the floor';
        if (!G.battle && D.mons.some((m) => m.x === D.px && m.y === D.py)) return 'standing on a monster';
    }
    if (G.battle) for (const u of G.battle.units) if (!Number.isFinite(u.hp) || u.hp < 0 || u.hp > u.mhp + 1e-6) return `unit ${u.name} hp ${u.hp}/${u.mhp}`;
    return null;
}
if (want('bot')) {
    section('bot');
    for (const seed of [1, 2, 3]) {
        const G = Gm.newGame(seed), bot = Bt.makeBot(), a = (c) => Gm.act(G, c);
        let bad = null, n = 0;
        for (; n < 30000 && !G.sages.forest; n++) {
            const c = Bt.botCommand(G, bot, a);
            if (!c) { bad = `no command in ${Gm.mode(G)}`; break; }
            Gm.act(G, c);
            G.events.length = 0;
            if (n % 7 === 0 && (bad = invariants(G))) break;
        }
        ok(!bad && G.sages.forest, `seed ${seed}: Sylvara freed on day ${G.day} at level ${G.heroes[0]?.lv} after ${n} commands ${bad || ''}`);
    }
}
if (process.env.LONG) {
    section('playthrough');
    const G = Gm.newGame(+process.env.LONG > 1 ? +process.env.LONG : 7), bot = Bt.makeBot(), a = (c) => Gm.act(G, c);
    const marks = [];
    const seen = new Set();
    let n = 0, bad = null;
    const t0 = process.hrtime.bigint();
    for (; n < 600000 && !G.flags.ending; n++) {
        const c = Bt.botCommand(G, bot, a);
        if (!c) { bad = `no command in ${Gm.mode(G)}`; break; }
        Gm.act(G, c);
        G.events.length = 0;
        for (const s of Object.keys(G.sages)) if (!seen.has(s)) { seen.add(s); marks.push({ sage: s, day: G.day, lv: Math.round(G.heroes.slice(0, 4).reduce((x, h) => x + h.lv, 0) / 4), wipes: G.stats.wipes, n }); }
        if (n % 50 === 0 && (bad = invariants(G))) break;
    }
    if (G.flags.ending) marks.push({ sage: 'VESPER', day: G.day, lv: Math.round(G.heroes.slice(0, 4).reduce((x, h) => x + h.lv, 0) / 4), wipes: G.stats.wipes, n });
    ok(!bad && G.flags.ending, `the bot reaches the ending ${bad || ''}`);
    console.log('  sage       day   lv  wipes  commands');
    for (const m of marks) console.log(`  ${m.sage.padEnd(9)} ${String(m.day).padStart(4)} ${String(m.lv).padStart(4)} ${String(m.wipes).padStart(6)} ${String(m.n).padStart(9)}`);
    console.log(`  ${Number((process.hrtime.bigint() - t0) / 1000000n)} ms · stats ${JSON.stringify(G.stats)}`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
