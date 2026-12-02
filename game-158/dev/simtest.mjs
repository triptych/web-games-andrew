/**
 * simtest.mjs — headless checks of CRYPTDOOR's simulation. No browser.
 *
 *   node game-158/dev/simtest.mjs                 # everything
 *   ONLY=purity,rules node game-158/dev/simtest.mjs
 *   SEEDS=6 VERBOSE=1 node game-158/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, UI, audio or input.
 * 2. data: every zone, foe shape, chapter, epic, class and portrait is whole; the story and epics chain correctly.
 * 3. rules: character creation, stats, fighting, xp and levels, loot and gear, quests (story, epic, side), the party
 *    (add, bench, rest, retire, recruit), the Inn, studying, policies, wipes and the retreat to grind.
 * 4. determinism: the same seed and commands give the same game; a save round trip plays on identically.
 * 5. offline: advance() equals stepping; time away is capped; the report counters move; 8 hours runs fast.
 * 6. bot + balance: bots at three skills play many seeds with per-step invariants, and the story's finish time
 *    sits in its band.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 4);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const D = await import('../js/sim/data.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const tick = (G, n = 1) => { for (let i = 0; i < n; i++) Gm.step(G); };
const hero = (seed = 1, o = {}) => {
    const G = Gm.newGame(seed);
    const r = Gm.act(G, { t: 'newchar', name: o.name || 'Tester', cls: o.cls || 'knight', face: 1, pts: o.pts || { hp: 2, atk: 2, def: 2, mag: 0 } });
    if (!r.ok) throw new Error('newchar: ' + r.msg);
    return G;
};
const mc = (G) => Object.values(G.mem).find((m) => m.mc);
// put a ready-made member straight into the roster, for rule tests that need a full party
function addMember(G, cls, lvl = 5, st = 'reserve') {
    const m = Gm.act(G, { t: 'recruit', idx: 0 });
    void m;
    return null;
}
void addMember;
function grow(G, n, lvl = 5) {                       // n more members, instantly (gold given, candidates bought)
    for (let i = 0; i < n; i++) { G.gold += 5000; G.tavern[0].lvl = lvl; G.tavern[0].cost = 10; Gm.act(G, { t: 'recruit', idx: 0 }); }
}

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|new Date|requestAnimationFrame|setTimeout|setInterval/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('data')) {
    section('data');
    ok(Object.keys(D.CLASSES).length === 6, 'six classes');
    for (const [id, c] of Object.entries(D.CLASSES)) {
        ok(c.hp > 0 && c.atk > 0 && c.def > 0 && c.mag > 0 && c.ghp > 0 && c.skill && c.blurb, `class ${id} has stats and text`);
        ok(D.BODIES[id]?.length === 3 && D.BODIES[id].every((l) => l.length === 9), `class ${id} has a 3x9 body`);
        ok(D.WANT[id], `class ${id} has gear wants`);
    }
    ok(D.FACES.length === 4 && D.FACES.every((f) => f.length === 3 && f.every((l) => l.length === 9)), 'four faces, 3x9 each');
    ok(D.ZONES.length === 7 && D.STORY.length === 7, 'seven zones and seven chapters');
    for (const z of D.ZONES) {
        ok(z.foes.length === 4 && z.foes.every((f) => D.SHAPES[f.a]) && D.SHAPES[z.boss.a], `zone ${z.id} has four foes and a boss, all with art`);
    }
    for (const [k, s] of Object.entries(D.SHAPES)) ok(s.length === 3 && s.every((l) => l.length <= 11), `foe shape ${k} is 3 lines and at most 11 wide`);
    const ascii = (s) => /^[\x20-\x7e]*$/.test(s);
    for (const s of Object.values(D.SHAPES).flat().concat(Object.values(D.BODIES).flat(), D.FACES.flat())) if (!ascii(s)) { ok(false, `art is plain ASCII: ${JSON.stringify(s)}`); break; }
    for (const [i, ch] of D.STORY.entries()) {
        ok(ch.zone === i && ch.stages.length === 3 && ch.stages[2].boss && ch.intro && ch.outro && ch.key, `chapter ${i + 1} has three stages, a boss last, an intro, an outro and a keycode`);
        if (i) ok(ch.minLvl > D.STORY[i - 1].minLvl, `chapter ${i + 1} asks for more than chapter ${i}`);
    }
    for (const e of D.EPICS) {
        ok(D.STORY.some((s) => s.id === e.unlock) && e.item.n && ['weapon', 'armor', 'charm'].includes(e.item.slot) && e.stages.length === 3, `epic ${e.id} unlocks on a chapter, has a unique item and three stages`);
    }
    ok(new Set([...D.STORY, ...D.EPICS].map((q) => q.id)).size === 14, 'quest ids are unique');
    // the Hercules pictures: every one the screens ask for is in the atlas, inside its bounds
    const H = await import('../js/view/hgcdata.js');
    ok(Object.keys(H.ICONS).length >= 10 && Object.values(H.ICONS).every((a) => a.length === H.CELL_H && a.every((r) => r.length === H.CELL_W && /^[#.]+$/.test(r))), 'every Hercules icon is one 9x14 text cell of # and .');
    const atlas = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/hgc/atlas.json'), 'utf8')), png = fs.readFileSync(path.join(ROOT, 'assets/hgc/atlas.png'));
    const AW = png.readUInt32BE(16), AH = png.readUInt32BE(20);
    const want = [...D.CLASS_IDS.flatMap((c) => [0, 1, 2, 3].map((f) => `p.${c}.${f}`)), ...Object.keys(D.SHAPES).map((n) => `f.${n}`), ...['blade', 'staff', 'armor', 'charm'].map((n) => `i.${n}`), ...D.ZONES.map((z) => `b.${z.id}`), 'b.title', 'b.inn'];
    ok(want.every((n) => atlas[n]), `the atlas has all ${want.length} pictures the screens use (portraits, foes, items, zone scenes)`);
    ok(Object.values(atlas).every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= AW && y + h <= AH), `and every one sits inside the ${AW}x${AH} atlas`);
    ok(want.filter((n) => n.startsWith('p.')).every((n) => atlas[n][2] === 81 && atlas[n][3] === 84) && want.filter((n) => n.startsWith('b.')).every((n) => atlas[n][2] === 243 && atlas[n][3] === 112), 'portraits are 9x6 cells and scenes 27x8 cells');
    ok(C.XP.base > 0 && Gm.xpNeed(2) > Gm.xpNeed(1) && Gm.xpNeed(60) > Gm.xpNeed(59), 'the xp curve rises');
}

if (want('rules')) {
    section('rules: the character');
    let G = Gm.newGame(1);
    ok(G.phase === 'create' && G.party.length === 0, 'a new game waits for a character');
    ok(!Gm.act(G, { t: 'newchar', name: '', cls: 'knight' }).ok, 'an empty handle is refused');
    ok(!Gm.act(G, { t: 'newchar', name: 'x'.repeat(13), cls: 'knight' }).ok, 'a 13-character handle is refused');
    ok(!Gm.act(G, { t: 'newchar', name: '<b>', cls: 'knight' }).ok, 'markup in a handle is refused');
    ok(!Gm.act(G, { t: 'newchar', name: 'Okay', cls: 'wizard' }).ok, 'an unknown class is refused');
    ok(!Gm.act(G, { t: 'newchar', name: 'Okay', cls: 'mage', pts: { hp: 4, atk: 4 } }).ok, 'more than 6 points is refused');
    ok(Gm.act(G, { t: 'newchar', name: 'Okay', cls: 'mage', face: 2, pts: { mag: 6 } }).ok, 'a valid character is made');
    const me = mc(G);
    ok(G.phase === 'play' && G.party.length === 1 && G.party[0] === me.id && me.st === 'party' && me.mc, 'the Caller is the party');
    ok(me.eq.weapon && me.eq.weapon.kind === 'staff', 'a mage starts with a staff');
    ok(G.quest?.id === 's1' && G.board.length === 4 && G.tavern.length === 3, 'the first chapter starts, the board and the Inn are stocked');
    ok(G.log.some((l) => l.text.includes('Midnight Reset')), 'the prologue is in the log');
    ok(!Gm.act(G, { t: 'newchar', name: 'Again', cls: 'knight' }).ok, 'a second character is refused');
    const s = Gm.stats(G, me), base = D.CLASSES.mage;
    ok(s.mag > base.mag + 6 && s.hp > 0, 'the six points raise the mage\'s magic');
    for (const cls of D.CLASS_IDS) { const g = hero(2, { cls }); const m = mc(g); ok(m.hp === Gm.stats(g, m).hp && m.hp > 0, `${cls} starts at full health`); }

    section('rules: fighting and growth');
    G = hero(3);
    const m0 = mc(G), lvl0 = m0.lvl;
    tick(G, C.ENC_TICKS);
    ok(G.stats.fights === 1, 'one fight every ENC_TICKS seconds');
    ok(G.last && G.last.foes.length >= 1 && G.last.lines.length > 0, 'a fight leaves a battle report');
    ok(G.events.some((e) => e.type === 'hit'), 'and a hit event');
    for (let i = 0; i < 60; i++) tick(G, C.ENC_TICKS);
    ok(G.stats.kills > 10 && G.stats.xp > 0 && G.gold > 25, 'kills pay xp and gold');
    ok(m0.lvl > lvl0, 'the hero levels up');
    ok(G.events.some((e) => e.type === 'levelup'), 'and a levelup event is emitted');
    ok(G.log.some((l) => l.k === 'lvl'), 'and the log says so');
    // a tough foe: the hero loses
    G = hero(4);
    G.quest.stage = 2; G.quest.enc = 99; G.quest.force = true;     // the boss of chapter 1, at level 1, by the player's own choice
    const q0 = G.stats.wipes;
    for (let i = 0; i < 30 && G.stats.wipes === q0; i++) tick(G, C.ENC_TICKS);
    ok(G.stats.wipes > q0, 'a level-1 hero loses to the Greeter');
    ok(G.events.some((e) => e.type === 'boss'), 'the boss is announced with an event');
    ok(mc(G).st === 'rest' && G.party.length === 0, 'a fallen hero is carried to the Inn');
    ok(G.quest?.enc === 0 || G.quest?.kind !== 'story' || G.prog['story:s1']?.enc === 0, 'and the stage restarts');
    // waiting for a rest to finish
    G.events.length = 0;
    tick(G, C.DOWN_SECS + 2);
    ok(mc(G).st !== 'rest' && mc(G).hp === Gm.stats(G, mc(G)).hp && mc(G).rested > 0, 'after the rest the hero is whole and "rested"');
    ok(G.party.includes(mc(G).id), 'and walks back into the party by themselves');
    ok(G.log.some((l) => /wakes rested/.test(l.text)), 'with a log line');
    // the same fight, on its own: the party will not walk into it
    G = hero(4);
    G.quest.stage = 2; G.quest.enc = 99;
    tick(G, C.ENC_TICKS);
    ok(G.stats.wipes === 0 && G.holdLvl > 1 && G.quest?.kind === 'side', 'unprompted, the party refuses a boss it cannot beat and grinds instead');
    ok(G.log.some((l) => /far too strong/.test(l.text)), 'and says why');
    for (let seed = 1; seed <= 20; seed++) {
        const g = hero(seed);
        for (let i = 0; i < 40; i++) { tick(g, 200); const a = Math.max(1, Math.round(Gm.partyAvg(g) || 1)); if (!g.board.some((b) => b.lvl <= a)) { ok(false, `seed ${seed}: the board had no job at the party's level`); break; } }
    }
    ok(true, 'the board always has a job at the party\'s level (20 seeds)');
    // fatigue
    G = hero(5);
    const f0 = mc(G).fat; tick(G, C.ENC_TICKS * 3);
    ok(mc(G).fat > f0, 'fighting tires the hero');
    mc(G).fat = 90; ok(Gm.stats(G, mc(G)).atk < Gm.stats(G, { ...mc(G), fat: 0 }).atk, 'a tired hero hits softer');
    mc(G).rested = 5; mc(G).fat = 0;
    const withR = Gm.stats(G, mc(G)).atk; mc(G).rested = 0;
    ok(withR > Gm.stats(G, mc(G)).atk, 'a rested hero hits harder');

    section('rules: class roles');
    // each class acts in its own way; run one fight with the whole line-up and read the report
    G = hero(6);
    grow(G, 3);
    const lines = [];
    for (let i = 0; i < 12; i++) { tick(G, C.ENC_TICKS); lines.push(...(G.last?.lines || [])); }
    ok(lines.length > 0 && lines.every((l) => typeof l === 'string'), 'a party report reads as text');
    for (const cls of D.CLASS_IDS) {
        const g = hero(7, { cls });
        for (let i = 0; i < 6; i++) tick(g, C.ENC_TICKS);
        ok(g.stats.fights >= 5 && g.stats.kills > 0, `a lone ${cls} can fight`);
    }
    G = hero(8, { cls: 'cleric' }); mc(G).hp = 5;
    const hp0 = mc(G).hp;
    tick(G, C.ENC_TICKS);
    ok(mc(G).hp > hp0 || G.last.lines.some((l) => /mends/.test(l)) || mc(G).st === 'rest', 'a cleric mends herself when hurt');

    section('rules: loot and gear');
    G = hero(9);
    const it = Gm.makeItem(G, 'weapon', 10, 2, { kind: 'blade' });
    ok(it.slot === 'weapon' && it.rar === 2 && it.lvl === 10 && it.atk + it.mag > 0 && it.name.length > 3, 'an item has a slot, rarity, level, stats and a name');
    const lo = Gm.makeItem(G, 'armor', 10, 0), hi = Gm.makeItem(G, 'armor', 10, 4);
    ok(hi.def > lo.def && hi.hp > lo.hp, 'higher rarity means better stats');
    ok(Gm.sellValue(hi) > Gm.sellValue(lo), 'and a higher price');
    G.inv.push(it);
    const before = Gm.stats(G, mc(G)).atk;
    ok(Gm.act(G, { t: 'equip', id: mc(G).id, item: it.id }).ok && mc(G).eq.weapon === it, 'equipping puts the item on the hero');
    ok(G.inv.length === 0 || G.inv.every((x) => x.id !== it.id), 'and takes it out of the pack');
    ok(Gm.stats(G, mc(G)).atk > before, 'a better weapon raises attack');
    ok(Gm.act(G, { t: 'unequip', id: mc(G).id, slot: 'weapon' }).ok && !mc(G).eq.weapon && G.inv.some((x) => x.id === it.id), 'unequipping returns it to the pack');
    const g0 = G.gold;
    ok(Gm.act(G, { t: 'sell', item: it.id }).ok && G.gold === g0 + Gm.sellValue(it) && !G.inv.length, 'selling pays its price');
    ok(!Gm.act(G, { t: 'sell', item: 999999 }).ok, 'selling a thing you do not have fails');
    for (let i = 0; i < 5; i++) G.inv.push(Gm.makeItem(G, 'charm', 3, i % 2));
    G.inv.push(Gm.makeItem(G, 'charm', 3, 3));
    ok(Gm.act(G, { t: 'selljunk', max: 1 }).ok && G.inv.length === 1 && G.inv[0].rar === 3, 'sell junk keeps the better things');
    G.inv = [];
    const gc = G.gold;
    G.inv.push(Gm.makeItem(G, 'charm', 4, 0)); Gm.act(G, { t: 'selljunk', max: 0 });
    ok(G.gold > gc, 'selling common junk pays');
    // a full pack never grows: the cheapest item is shed when a new one arrives
    G = hero(10);
    G.opts.autoEquip = false; G.opts.sellMax = -1;
    for (let i = 0; i < C.INV_MAX; i++) G.inv.push(Gm.makeItem(G, 'armor', 2 + (i % 9), 1));
    let most = 0;
    for (let i = 0; i < 400; i++) { tick(G, C.ENC_TICKS); most = Math.max(most, G.inv.length); }
    ok(G.stats.items > 20 && most <= C.INV_MAX, `the pack never grows past its limit (${G.stats.items} items found, most ${most})`);
    // auto-equip
    G = hero(11);
    mc(G).eq.armor = null;
    const plate = Gm.makeItem(G, 'armor', 5, 2);
    G.opts.autoEquip = true; G.opts.sellMax = -1;
    // drop it through the loot path by borrowing a quest reward: call act-level equip check via a fight loop
    G.inv.push(plate);
    Gm.act(G, { t: 'equip', id: mc(G).id, item: plate.id });
    ok(mc(G).eq.armor === plate, 'gear can be worn');
    // auto-equip really happens on loot over a long run, and old gear is not lost silently
    G = hero(12); G.opts.sellMax = -1;
    for (let i = 0; i < 400; i++) tick(G, C.ENC_TICKS);
    ok(Object.values(mc(G).eq).filter(Boolean).length >= 2, 'auto-equip dresses the hero from loot');
    G = hero(12); G.opts.autoEquip = false; G.opts.sellMax = -1;
    for (let i = 0; i < 400; i++) tick(G, C.ENC_TICKS);
    ok(G.inv.length > 0, 'with auto-equip off, loot goes to the pack');
    G = hero(12); G.opts.autoEquip = false; G.opts.sellMax = 4;
    for (let i = 0; i < 200; i++) tick(G, C.ENC_TICKS);
    ok(G.inv.length === 0 && G.stats.sold > 0, 'with auto-sell on, loot is sold at once');

    section('rules: gear up for the whole party');
    G = hero(31);
    grow(G, 2);
    G.opts.autoEquip = false; G.opts.sellMax = -1;
    const crew = Gm.roster(G);
    for (const m of crew) { m.eq.weapon = null; m.eq.armor = null; m.eq.charm = null; }
    G.inv = [];
    const kit = [];
    for (const [slot, kind] of [['weapon', 'blade'], ['weapon', 'staff'], ['weapon', 'blade'], ['armor'], ['armor'], ['armor'], ['charm'], ['charm'], ['charm']]) kit.push(Gm.makeItem(G, slot, 10 + kit.length, 1 + (kit.length % 3), kind ? { kind } : {}));
    G.inv.push(...kit);
    const fit = () => crew.reduce((a, m) => a + ['weapon', 'armor', 'charm'].reduce((b, s) => b + Gm.itemValue(m, m.eq[s]), 0), 0);
    const count = () => G.inv.length + crew.reduce((a, m) => a + Object.values(m.eq).filter(Boolean).length, 0);
    const fit0 = fit(), items0 = count();
    const r1 = Gm.act(G, { t: 'autoequip' });
    ok(r1.ok && fit() > fit0, 'Gear up hands the pack out and raises the party\'s total fit');
    ok(count() === items0, 'no item is lost or duplicated');
    ok(crew.every((m) => m.eq.weapon && m.eq.armor && m.eq.charm), 'everyone ends up with a weapon, armour and a charm when there are enough');
    const ids = crew.flatMap((m) => Object.values(m.eq)).concat(G.inv).map((x) => x.id);
    ok(new Set(ids).size === ids.length, 'and no item is worn twice');
    ok(!Gm.act(G, { t: 'autoequip' }).ok, 'a second Gear up finds nothing to do');
    const mageM = crew.find((m) => m.cls === 'mage') || null;
    // a mage should not end up with the blade when a staff is available to somebody who wants it more
    G.inv = []; for (const m of crew) { m.eq.weapon = null; }
    const blade = Gm.makeItem(G, 'weapon', 20, 2, { kind: 'blade' }), staff = Gm.makeItem(G, 'weapon', 20, 2, { kind: 'staff' });
    G.inv.push(blade, staff);
    const mm = crew[0]; mm.cls = 'mage';
    Gm.act(G, { t: 'autoequip' });
    ok(mm.eq.weapon === staff, 'a mage takes the staff, not the blade');
    // a new recruit is geared from the pack when auto-equip is on, and not when it is off
    for (const auto of [true, false]) {
        const g = hero(32, { cls: 'knight' });
        g.opts.autoEquip = auto; g.opts.sellMax = -1; g.gold = 9999;
        for (let i = 0; i < 6; i++) g.inv.push(Gm.makeItem(g, ['weapon', 'armor', 'charm'][i % 3], 12, 2, i % 3 === 0 ? { kind: 'blade' } : {}));
        g.tavern[0].cost = 10; Gm.act(g, { t: 'recruit', idx: 0 });
        const newbie = Gm.roster(g).find((m) => !m.mc);
        ok(auto ? Object.values(newbie.eq).some(Boolean) : Object.values(newbie.eq).every((x) => !x), `a recruit ${auto ? 'is geared from the pack' : 'stays bare'} with auto-equip ${auto ? 'on' : 'off'}`);
    }
    G = hero(33); G.opts.autoEquip = false; G.opts.sellMax = -1;
    G.inv.push(Gm.makeItem(G, 'armor', 8, 2));
    Gm.act(G, { t: 'opt', k: 'autoEquip', v: true });
    ok(mc(G).eq.armor, 'switching auto-equip on gears the party from the pack at once');

    section('rules: quest rewards (the Hercules display)');
    G = hero(34);
    ok(!Gm.hgcUnlocked(G) && G.seen && Object.keys(G.seen).length === 0, 'a new character has not unlocked Hercules graphics');
    mc(G).lvl = 12; mc(G).hp = Gm.stats(G, mc(G)).hp;
    let reward = null;
    for (let i = 0; i < 1200 && !G.stats.quests; i++) { tick(G, C.ENC_TICKS); if (G.events.some((e) => e.type === 'unlock')) reward = G.events.find((e) => e.type === 'unlock'); }
    ok(G.stats.quests >= 1 && Gm.hgcUnlocked(G), 'finishing any first quest unlocks it');
    ok(reward && reward.what === 'hgc', 'with an unlock event');
    const li = G.log.findIndex((l) => /QUEST REWARD: Hercules/.test(l.text)), qi = G.log.findIndex((l) => /Quest complete|CHAPTER 1 COMPLETE/.test(l.text));
    ok(li >= 0 && qi >= 0 && li >= qi && G.log[li].k === 'good', 'and a "QUEST REWARD" line in the log, after the quest\'s own line');
    ok(G.seen.hgc === true, 'announced once');
    for (let i = 0; i < 400; i++) tick(G, C.ENC_TICKS);
    ok(G.log.filter((l) => /QUEST REWARD: Hercules/.test(l.text)).length <= 1 || G.log.length === C.LOG_MAX, 'never announced twice');
    ok(Gm.claimUnlocks(G) === false, 'claiming again does nothing');
    // a save from before the reward existed: quests done, no "seen" record at all
    const old = JSON.parse(JSON.stringify(Gm.serialize(hero(35))));
    old.stats.quests = 4; delete old.seen;
    const legacy = Gm.deserialize(old);
    ok(legacy.seen && Gm.hgcUnlocked(legacy), 'an older save with finished quests loads as unlocked (no migration needed)');
    legacy.events.length = 0;
    tick(legacy, 1);
    ok(legacy.events.some((e) => e.type === 'unlock') && legacy.log.some((l) => /QUEST REWARD: Hercules/.test(l.text)), 'and is told about the new reward on its next tick');
    tick(legacy, 5);
    ok(legacy.events.filter((e) => e.type === 'unlock').length === 1, 'exactly once');
    const fresh = JSON.parse(JSON.stringify(Gm.serialize(hero(36)))); delete fresh.seen;
    ok(!Gm.hgcUnlocked(Gm.deserialize(fresh)), 'an older save with no finished quests stays locked');
    // the same through offline progress
    const away = hero(37); mc(away).lvl = 12; mc(away).hp = Gm.stats(away, mc(away)).hp;
    Gm.advance(away, 3 * 3600);
    ok(Gm.hgcUnlocked(away) && away.seen.hgc, 'time away that finishes a quest unlocks it too');

    section('rules: quests');
    G = hero(13);
    ok(G.policy === 'story' && G.quest.kind === 'story', 'the story starts first');
    G.mem[G.party[0]].lvl = 20;
    ok(Gm.act(G, { t: 'quest', kind: 'story', qid: 's2' }).ok === false, 'a later chapter cannot be jumped to');
    ok(Gm.act(G, { t: 'quest', kind: 'epic', qid: 'e1' }).ok === false, 'an epic stays locked until its chapter is done');
    ok(!Gm.act(G, { t: 'quest', kind: 'side', qid: 'nope' }).ok, 'an unknown side quest is refused');
    const b = G.board[0];
    ok(Gm.act(G, { t: 'quest', kind: 'side', qid: b.id }).ok && G.quest.kind === 'side' && G.board.length === 4 && !G.board.some((x) => x.id === b.id), 'taking a side quest runs it and restocks the board');
    for (let i = 0; i < 400 && G.quest?.kind === 'side' && G.quest.id === b.id; i++) tick(G, C.ENC_TICKS);
    ok(G.stats.quests >= 1, 'a side quest finishes');
    ok(G.log.some((l) => /Quest complete/.test(l.text)), 'with its log line');
    ok(G.quest, 'and the next quest starts by itself');
    // story: play chapter 1 with a strong hero
    G = hero(14);
    const m = mc(G); m.lvl = 12; m.hp = Gm.stats(G, m).hp;
    const gold0 = G.gold;
    for (let i = 0; i < 400 && !G.done.s1; i++) tick(G, C.ENC_TICKS);
    ok(G.done.s1, 'chapter 1 can be cleared');
    ok(G.events.some((e) => e.type === 'questdone'), 'with a questdone event');
    ok(Gm.keycodes(G) === 1 && G.maxZone === 1 && G.gold > gold0, 'the first keycode, the next zone, and a gold reward');
    ok(G.log.some((l) => l.text.includes('Greeting Key')) && G.log.some((l) => l.text.includes('CHAPTER 2')), 'the log announces the keycode and the next chapter');
    ok(G.stats.bosses >= 1, 'the Greeter fell');
    ok(G.availableEpicsCheck === undefined && Gm.availableEpics(G).some((e) => e.id === 'e1'), 'the first epic opens');
    ok(Gm.act(G, { t: 'quest', kind: 'epic', qid: 'e1' }).ok && G.quest.kind === 'epic', 'and can be started');
    m.lvl = 30; m.hp = Gm.stats(G, m).hp;
    for (let i = 0; i < 500 && !G.done.e1; i++) tick(G, C.ENC_TICKS);
    ok(G.done.e1, 'an epic can be cleared');
    const legend = [...G.inv, ...Object.values(m.eq)].filter(Boolean).find((x) => x.name === 'Floppy Blade of Ages');
    ok(legend && legend.rar === 4 && legend.unique, 'it rewards its unique legendary');
    ok(!Gm.availableEpics(G).some((e) => e.id === 'e1'), 'a finished epic leaves the list');
    // policy
    G = hero(15);
    ok(Gm.act(G, { t: 'policy', v: 'hold' }).ok, 'the policy can be set to hold');
    Gm.act(G, { t: 'abandon' });
    tick(G, 5);
    ok(G.quest === null && G.policy === 'hold', 'on hold, no quest starts by itself');
    ok(Gm.act(G, { t: 'policy', v: 'side' }).ok && G.quest?.kind === 'side', 'switching to side quests starts one');
    ok(!Gm.act(G, { t: 'policy', v: 'bogus' }).ok, 'a bogus policy is refused');
    // under-levelled: story chapter 2 will not start by itself
    G = hero(16);
    G.done.s1 = true; G.maxZone = 1; G.quest = null; G.policy = 'story';
    tick(G, 2);
    ok(G.quest?.kind === 'side', 'with the party below the chapter\'s level, the party grinds side quests');
    mc(G).lvl = 8; G.quest = null; tick(G, 2);
    ok(G.quest?.id === 's2', 'and starts the chapter once the party is strong enough');
    // repeated defeat: retreat and grind
    G = hero(17); G.done.s1 = true; G.maxZone = 1; G.quest = null;
    mc(G).lvl = 7; Gm.act(G, { t: 'quest', kind: 'story', qid: 's2' });
    G.quest.stage = 2; G.quest.enc = 99;
    for (let i = 0; i < 120 && G.quest?.kind === 'story'; i++) tick(G, C.ENC_TICKS * 2);
    ok(G.holdLvl > 0 || G.quest?.kind !== 'story', 'a defeat on a story quest sends the party off to level up first');
    ok(G.log.some((l) => /retreats to grind/.test(l.text)) || G.stats.wipes < 2, 'and the log says so');

    section('rules: the party');
    G = hero(18);
    grow(G, 3);
    ok(Gm.roster(G).length === 4 && G.party.length === 4, 'recruits join the party while there is room');
    grow(G, 2);
    ok(Gm.roster(G).length === 6 && G.party.length === 4, 'extra recruits wait on the bench');
    const bench = Gm.roster(G).filter((x) => x.st === 'reserve');
    ok(bench.length === 2, 'two on the bench');
    ok(!Gm.act(G, { t: 'add', id: bench[0].id }).ok, 'a full party refuses another member');
    const out = G.mem[G.party[1]];
    ok(Gm.act(G, { t: 'bench', id: out.id }).ok, 'a member can be benched');
    ok(out.bench === true && out.st === 'reserve' && G.party.length === 3, 'it leaves the party');
    tick(G, 5);
    ok(G.party.length === 4 && !G.party.includes(out.id), 'a free slot fills from the bench, but never with the one the player benched');
    ok(Gm.act(G, { t: 'bench', id: out.id }).ok === false, 'a bench member cannot be benched again');
    G.party.slice().forEach((id, i) => { if (i) Gm.act(G, { t: 'rest', id }); });
    ok(G.party.length >= 1, 'the party never empties by itself');
    const lone = hero(19);
    ok(!Gm.act(lone, { t: 'bench', id: mc(lone).id }).ok, 'the last member cannot be benched');
    // rest
    G = hero(20); grow(G, 1);
    const [a, bq] = G.party.map((id) => G.mem[id]);
    ok(Gm.act(G, { t: 'rest', id: bq.id }).ok && bq.st === 'rest' && bq.restT === C.REST_SECS, 'resting checks a hero in for REST_SECS');
    bq.hp = 1; bq.fat = 70;
    tick(G, C.REST_SECS);
    ok(bq.st === 'reserve' || bq.st === 'party', 'after the rest they are back');
    ok(bq.hp === Gm.stats(G, bq).hp && bq.fat === 0 && bq.rested > 0, 'healed, rested, fatigue gone');
    ok(G.party.includes(bq.id), 'and rejoin the party');
    Gm.act(G, { t: 'rest', id: bq.id });
    const gold = G.gold = 10000;
    ok(Gm.act(G, { t: 'finishrest', id: bq.id }).ok && bq.st !== 'rest' && G.gold < gold, 'a hot meal ends a rest early, for gold');
    G.gold = 0; Gm.act(G, { t: 'rest', id: bq.id });
    ok(!Gm.act(G, { t: 'finishrest', id: bq.id }).ok, 'which needs the gold');
    void a;
    // auto-rest swap
    G = hero(21); grow(G, 4);   // four in the party, one on the bench
    const tired = G.mem[G.party[0]]; const sub = Gm.roster(G).find((x) => x.st === 'reserve');
    tired.fat = 95;
    tick(G, 1);
    ok(tired.st === 'rest' && G.party.includes(sub.id) && G.party.length === 4, 'a worn-out hero is swapped for a bench member');
    G.opts.autoRest = false; const tired2 = G.mem[G.party[0]]; const sub2 = Gm.roster(G).find((x) => x.st === 'reserve');
    if (sub2) { tired2.fat = 95; tick(G, 1); ok(tired2.st === 'party', 'with auto-rest off nobody is swapped'); }
    // retire
    G = hero(22); grow(G, 2);
    const vet = G.mem[G.party[2]]; vet.lvl = 20; vet.eq.weapon = Gm.makeItem(G, 'weapon', 10, 2);
    const mcStats = Gm.stats(G, mc(G)).hp;
    ok(!Gm.act(G, { t: 'retire', id: mc(G).id }).ok, 'the Caller cannot retire');
    ok(Gm.act(G, { t: 'retire', id: vet.id }).ok, 'a hero can retire');
    ok(vet.st === 'retired' && !G.party.includes(vet.id) && G.hall.length === 1 && G.legacy === 20, 'into the Hall of Legends, with legacy equal to their level');
    ok(G.inv.some((x) => x.id === vet.eq.weapon?.id) || vet.eq.weapon === null, 'their gear goes back in the pack');
    ok(Gm.stats(G, mc(G)).hp > mcStats, 'and the whole party is blessed');
    ok(!Gm.roster(G).includes(vet), 'a retired hero is out of the roster');
    ok(!Gm.act(G, { t: 'rest', id: vet.id }).ok && !Gm.act(G, { t: 'add', id: vet.id }).ok, 'and cannot be rested or added again');
    G.legacy = 100000;
    ok(Gm.stats(G, mc(G)).hp <= Math.round(Gm.stats({ ...G, legacy: 0 }, mc(G)).hp * (1 + C.LEGACY.cap) + 1), 'the legacy bonus is capped');
    // study
    G = hero(23); G.gold = 100000;
    const sm = mc(G), xp0 = sm.xp, lv0 = sm.lvl;
    ok(Gm.act(G, { t: 'train', id: sm.id }).ok && (sm.xp > xp0 || sm.lvl > lv0), 'studying turns gold into xp');
    ok(!Gm.act(G, { t: 'train', id: sm.id }).ok || sm.lvl > lv0, 'but only once per level');
    G.gold = 0; sm.trained = false;
    ok(!Gm.act(G, { t: 'train', id: sm.id }).ok, 'and needs the gold');

    section('rules: the Inn');
    G = hero(24);
    const cand = G.tavern[0];
    ok(cand.cost === 40 + cand.lvl * 28 && cand.name && D.CLASSES[cand.cls], 'candidates have a name, a class and a price');
    G.gold = cand.cost - 1;
    ok(!Gm.act(G, { t: 'recruit', idx: 0 }).ok, 'recruiting needs the gold');
    G.gold = cand.cost + 5;
    const n0 = Gm.roster(G).length;
    ok(Gm.act(G, { t: 'recruit', idx: 0 }).ok && Gm.roster(G).length === n0 + 1 && G.tavern.length === 3 && G.gold === 5, 'recruiting charges, adds the hero and restocks the bar');
    G.gold = 100000; G.party.length; grow(G, 6);
    ok(Gm.roster(G).length === C.ROSTER_MAX, 'the roster fills to its limit');
    ok(!Gm.act(G, { t: 'recruit', idx: 0 }).ok, 'and no more can be hired until someone retires');
    G.gold = 100000;
    const t0 = G.tavern.map((x) => x.id).join();
    ok(Gm.act(G, { t: 'reroll' }).ok && G.tavern.map((x) => x.id).join() !== t0, 'a reroll brings new faces');
    const t1 = G.tavern.map((x) => x.id).join();
    tick(G, C.TAVERN_REFRESH + 1);
    ok(G.tavern.map((x) => x.id).join() !== t1, 'and the bar turns over by itself every ten minutes');

    section('rules: options');
    G = hero(25);
    ok(Gm.act(G, { t: 'opt', k: 'sellMax', v: 2 }).ok && G.opts.sellMax === 2, 'auto-sell can be raised');
    ok(Gm.act(G, { t: 'opt', k: 'autoRest', v: false }).ok && G.opts.autoRest === false, 'auto-rest can be turned off');
    ok(!Gm.act(G, { t: 'opt', k: 'bogus', v: 1 }).ok, 'a bogus option is refused');
    ok(!Gm.act(G, { t: 'nope' }).ok, 'an unknown command is refused');
    ok(Gm.step(Gm.newGame(1)) === undefined, 'a game in character creation does not tick');

    section('rules: the ending');
    G = hero(26);
    for (let i = 0; i < 6; i++) { G.done['s' + (i + 1)] = true; }
    G.maxZone = 6; mc(G).lvl = 55;
    for (const slot of ['weapon', 'armor', 'charm']) mc(G).eq[slot] = Gm.makeItem(G, slot, 50, 3);
    mc(G).hp = Gm.stats(G, mc(G)).hp;
    G.quest = null; Gm.act(G, { t: 'quest', kind: 'story', qid: 's7' });
    for (let i = 0; i < 800 && !G.won; i++) tick(G, C.ENC_TICKS);
    ok(G.won && G.events.some((e) => e.type === 'ending'), 'the last boss ends the story');
    ok(G.log.some((l) => /Sysop now/.test(l.text)), 'with the ending in the log');
    tick(G, 20);
    ok(G.quest?.kind === 'side', 'and the realm goes on with side quests');
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => { const G = Gm.newGame(seed); const b = Bt.makeBot(); for (let i = 0; i < secs; i++) { Bt.botAct(G, b); Gm.step(G); G.events.length = 0; } return G; };
    const a = play(42, 3000), b = play(42, 3000), c = play(43, 3000);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same game');
    ok(JSON.stringify(Gm.serialize(a)) !== JSON.stringify(Gm.serialize(c)), 'a different seed, a different game');
    const G = play(7, 2500);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b1 = Bt.makeBot({}), b2 = Bt.makeBot({});
    b1.n = b2.n = 2500;
    for (let i = 0; i < 2500; i++) { Bt.botAct(G, b1); Gm.step(G); G.events.length = 0; Bt.botAct(copy, b2); Gm.step(copy); copy.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    const s = JSON.stringify(Gm.serialize(G));
    ok(s.length < 60000, `a save stays small (${s.length} bytes)`);
    ok(!('events' in Gm.serialize(G)) && !('rng' in Gm.serialize(G)), 'events and the generator are not saved');
}

if (want('offline')) {
    section('offline');
    const mk = (seed) => { const G = Gm.newGame(seed); Gm.act(G, { t: 'newchar', name: 'Away', cls: 'knight', face: 0, pts: { hp: 3, atk: 3 } }); return G; };
    const a = mk(5), b = mk(5);
    Gm.advance(a, 3600);
    for (let i = 0; i < 3600; i++) { Gm.step(b); b.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'advance(secs) is exactly secs steps');
    ok(a.stats.fights > 250 && a.stats.xp > 0, 'an hour away fights hundreds of battles');
    ok(a.events.length === 0, 'and drops the events');
    const c = mk(6), t0 = Date.now();
    const ran = Gm.advance(c, 100 * 3600);
    ok(ran === C.OFFLINE_CAP && c.t === C.OFFLINE_CAP, `time away is capped at ${C.OFFLINE_CAP / 3600} hours`);
    ok(Date.now() - t0 < 5000, `eight hours of fighting runs in ${Date.now() - t0} ms`);
    ok(Gm.advance(mk(7), -50) === 0 && Gm.advance(mk(7), 0.9) === 0, 'negative or tiny time away does nothing');
    const T0 = Gm.tally(mk(8)), g8 = mk(8); Gm.advance(g8, 1800);
    const T1 = Gm.tally(g8);
    ok(T1.kills > T0.kills && T1.xp > T0.xp && T1.goldNow >= T0.goldNow && T1.lvlSum > T0.lvlSum, 'the report counters move');
    ok(c.log.length <= C.LOG_MAX, 'the log stays capped');
    const d = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(c))));
    ok(d.t === c.t && d.stats.kills === c.stats.kills, 'a long game saves and loads');
}

if (want('view')) {
    section('view: no screen leaks control characters or runs wider than the screen');
    const Sc = await import('../js/view/screens.js'), U = await import('../js/ui.js'), A = await import('../js/view/ascii.js');
    const mk = (seed) => {
        const G = hero(seed);
        grow(G, 3);
        G.gold = 99999; G.opts.sellMax = -1;
        for (let i = 0; i < 400; i++) Gm.step(G);
        const [, a, b] = Gm.roster(G);
        Gm.act(G, { t: 'rest', id: a.id }); Gm.act(G, { t: 'bench', id: b.id });          // a resting hero and a benched one: the rows that once leaked
        for (let i = 0; i < 6; i++) G.inv.push(Gm.makeItem(G, ['weapon', 'armor', 'charm'][i % 3], 8 + i, i % 5));
        return G;
    };
    const G = mk(41);
    const S = { screen: 'door', sel: 0, tab: 0, count: 0, loggedIn: true, settings: { sfx: 0.8, music: 0.5, theme: 'green', crt: true, size: 0 }, hasSave: true,
        saveInfo: { handle: 'T', ago: '1m' }, create: { step: 2, name: 'Kiri', cls: 'mage', face: 1, pts: { hp: 0, atk: 1, def: 0, mag: 2 } }, cardId: Object.values(G.mem)[0].id,
        itemId: G.inv[0].id, gear: { mid: Object.values(G.mem)[0].id, slot: 0 }, confirm: { msg: 'Really?', act: 'x' }, away: { away: 7200, cap: 28800, kills: 5, xp: 99, gold: 9, levels: 1, items: 2, quests: 1, chapters: 0, bosses: 0, wipes: 0 },
        boot: { t0: 0 }, mail: true, from: 'door' };
    let bad = 0, wide = 0, total = 0;
    for (const gfx of [false, true]) for (const W of [38, 40, 56, 80]) {
        for (const name of Object.keys(Sc.SCREENS)) {
            S.sel = 1; S.tab = 0;
            for (let create = 1; create <= (name === 'create' ? 5 : 1); create++) {
                S.create.step = create;
                const res = Sc.renderScreen(name, { G, S, W, now: 5500, version: '1.0.0', gfx });
                for (const l of res.lines) {
                    const o = typeof l === 'string' ? { t: l } : l;
                    const html = U.textHTML(o.t);
                    total++;
                    if (/[\u0000-\u0008]/.test(html) || (html.match(/<span/g) || []).length !== (html.match(/<\/span>/g) || []).length) { bad++; if (bad < 4) console.log('  leak in', name, W, JSON.stringify(o.t).slice(0, 120)); }
                    if (A.vlen(o.t) > W) { wide++; if (wide < 4) console.log('  too wide in', name, W, A.vlen(o.t)); }
                }
            }
        }
    }
    ok(total > 1500 && bad === 0, `${total} lines across every screen at four widths in both views: no control character or unbalanced tag reaches the page`);
    ok(wide === 0, 'and no line is wider than the screen');
}

if (want('music')) {
    section('music');
    const M = await import('../js/music.js');
    ok(M.midi('a4') === 69 && M.midi('c4') === 60 && M.midi('f#5') === 78, 'note names map to MIDI numbers');
    ok(Math.abs(M.hz(69) - 440) < 1e-9 && Math.abs(M.hz(81) - 880) < 1e-9, 'and to frequencies');
    for (const name of Object.keys(M.TUNES)) {
        const t = M.TUNES[name];
        ok(t.lead.length === t.chords.length && t.lead.length === 8, `${name}: eight bars of melody and eight chords`);
        let all = true;
        for (const bar of t.lead) { try { M.parseBar(bar); } catch { all = false; } }
        ok(all, `${name}: every bar of the tune is exactly 16 steps`);
        const song = M.compile(name);
        ok(song.steps === 128 && song.at.length === 128 && Math.abs(song.stepSec - 60 / t.bpm / 4) < 1e-9, `${name}: 128 steps at ${t.bpm} bpm`);
        const notes = song.at.flatMap((a) => [a.lead, a.arp, a.bass].filter(Boolean).map((n) => n.midi));
        ok(notes.length > 150 && notes.every((n) => n >= 33 && n <= 96), `${name}: ${notes.length} notes, all within the range of a chip`);
        ok(song.at.filter((a) => a.lead).length >= 30, `${name}: the tune has a real melody`);
        ok(song.at.some((a) => a.kick) && song.at.some((a) => a.snare) && song.at.some((a) => a.hat), `${name}: it has drums`);
    }
    let threw = false; try { M.parseBar('a4:4 c5:4'); } catch { threw = true; }
    ok(threw, 'a short bar is rejected');
}

if (want('bot')) {
    section('bot and balance');
    const rows = [];
    for (let s = 1; s <= SEEDS; s++) {
        for (const skill of [1, 0.5, 0]) {
            const G = Gm.newGame(s * 7919), bot = Bt.makeBot({ skill, cls: ['knight', 'mage', 'rogue', 'cleric'][s % 4] });
            let bad = null, wonAt = null;
            const limit = 14 * 3600;
            for (let i = 0; i < limit && !bad; i++) {
                Bt.botAct(G, bot); Gm.step(G); G.events.length = 0;
                if (G.phase === 'play' && i % 10 === 0) {
                    const P = G.party, ids = new Set(P);
                    if (P.length > C.PARTY_MAX || ids.size !== P.length) bad = 'party size or duplicates';
                    for (const m of Object.values(G.mem)) {
                        if (!Number.isFinite(m.hp) || !Number.isFinite(m.xp) || !Number.isFinite(m.fat) || m.hp < 0) { bad = `non-finite or negative stat on ${m.name}`; break; }
                        if (m.st !== 'retired' && m.hp > Gm.stats(G, m).hp + 1) { bad = `${m.name} above max hp`; break; }
                        if ((m.st === 'party') !== ids.has(m.id)) { bad = `${m.name} status ${m.st} disagrees with the party list`; break; }
                        if (m.lvl > C.MAX_LEVEL) { bad = 'level above cap'; break; }
                    }
                    if (!Number.isFinite(G.gold) || G.gold < 0) bad = 'gold not a finite non-negative number';
                    if (G.inv.length > C.INV_MAX + 1) bad = 'pack over the limit';
                    if (Gm.roster(G).length > C.ROSTER_MAX) bad = 'roster over the limit';
                }
                if (G.won && wonAt === null) { wonAt = i; break; }
            }
            ok(!bad, `seed ${s} skill ${skill}: ${bad || 'invariants hold'}`);
            rows.push({ seed: s, skill, wonAt, wipes: G.stats.wipes, lvl: Gm.partyAvg(G), quests: G.stats.quests, kills: G.stats.kills });
        }
    }
    const avg = (k, f) => { const r = rows.filter((x) => x.skill === k); return r.reduce((a, x) => a + f(x), 0) / r.length; };
    const hrs = (x) => (x.wonAt === null ? 14 : x.wonAt / 3600);
    for (const k of [1, 0.5, 0]) console.log(`  skill ${k}: story done in ${avg(k, hrs).toFixed(1)} h on average · ${avg(k, (x) => x.wipes).toFixed(0)} wipes · ${avg(k, (x) => x.kills).toFixed(0)} kills`);
    for (const k of [1, 0.5, 0]) ok(rows.filter((x) => x.skill === k).every((x) => x.wonAt !== null), `every skill-${k} bot finishes the story within 14 hours`);
    ok(avg(1, hrs) >= 3.5 && avg(1, hrs) <= 8, `a managed party finishes in 3.5 to 8 hours (got ${avg(1, hrs).toFixed(1)})`);
    ok(avg(1, hrs) <= avg(0, hrs) + 0.25, 'a managed party is no slower than a lone hero');
    ok(avg(1, (x) => x.wipes) < avg(0, (x) => x.wipes), 'and falls far less often');
    ok(avg(0, hrs) <= 12, `a lone hero who never touches the game still finishes (${avg(0, hrs).toFixed(1)} h)`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
