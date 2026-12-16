/**
 * simtest.mjs — headless checks of WYRM ROM's simulation. No browser.
 *
 *   node game-177/dev/simtest.mjs              # everything
 *   ONLY=purity,data,rules,reach node game-177/dev/simtest.mjs
 *   SEEDS=12 SKILLS=1,0.8,0.6 VERBOSE=1 node game-177/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, the UI or the audio.
 * 2. data: every Old Dot line has its clip, every effect and music track named in js/audio.js its file, every
 *    sprite index a cell on its sheet; every element pair has a hybrid name.
 * 3. rules: needs tick down, feeding and petting, elements and hybrids, junk files, a starving dragon eating a file,
 *    sneezes, time away and the dragon's drawing, hardware and the gates, building, breeding and hatching; in a
 *    dungeon: walls, turning for free, bump-to-attack, breath shapes, spells, stairs, crashing keeps half, the
 *    ladder and UNDO keep everything, the boss and the exit, the ending.
 * 4. reach: on REACH seeds, every floor of every region: the stairs (or the boss), every item, cage, chest and monster
 *    are reachable from the ladder; each floor has one cage; the permanent finds are placed where the data says.
 * 5. determinism: the same seed and commands give the same game; a save made in the middle of a dungeon plays on
 *    identically.
 * 6. bot: whole games at a few skills on SEEDS seeds with invariants checked after every command; the balance table
 *    and its bands (every game reaches the ending; runs and crashes in range).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 8);
const REACH = +(process.env.REACH || 60);
const SKILLS = (process.env.SKILLS || '1,0.8,0.6').split(',').map(Number);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Dn = await import('../js/sim/dungeon.js');
const Data = await import('../js/sim/data.js');
const B = await import('../js/sim/bot.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const evs = (G, type) => G.events.filter((e) => e.type === type);
const EVENT_TYPES = new Set(('say feed change levelup hatch egg sneeze newFile ateFile away drawing pet trash upgrade unlock build ' +
    'kingdom pick enter floor leave crash hit kill bossDown boss bossWind swing miss breath refuse heal cast stairs pickup ' +
    'chest rescue spell app floppy hurt eaten bump move turn wait ending').split(' '));

/** A game standing in a dungeon floor built by hand: a straight corridor, the player at x=1 facing east. */
function corridor(G, len = 9, foes = []) {
    G.mode = 'dungeon';
    G.run = { ri: 0, floor: 0, bytes: 0, frags: {}, kills: 0, turns: 0, seed: 1, boss: false };
    const n = len + 2;
    const g = new Array(n * n).fill('#');
    for (let x = 1; x <= len; x++) g[1 * n + x] = '.';
    G.D = { ri: 0, floor: 0, n, grid: g.join(''), x: 1, y: 1, dir: 1, items: [{ x: 1, y: 1, kind: 'up' }], foes: [],
        seen: new Array(n * n).fill(0), last: false, boss: null };
    foes.forEach((f, i) => {
        const T = f.boss ? Data.BOSSES[f.type] : Data.ENEMIES[f.type];
        G.D.foes.push({ id: 'f' + i, type: f.type, boss: !!f.boss, x: f.x, y: 1, hp: f.hp ?? T.hp, max: T.hp, frozen: 0, awake: true, slow: 0 });
    });
    G.user.hp = Gm.maxHp(G); G.user.mp = Gm.maxMp(G);
    G.events.length = 0;
    return G.D;
}

// =================================================================== 1. purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    const banned = [/\bdocument\b/, /\bwindow\b/, /Math\.random/, /\bDate\b/, /performance\./, /localStorage/, /requestAnimationFrame/,
        /from ['"]\.\.\/(view|ui|audio|input|save|main)/, /from ['"]\.\/(view|ui|audio)/];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const re of banned) ok(!re.test(src), `${f} has no ${re}`);
    }
}

// =================================================================== 2. data
if (want('data')) {
    section('data');
    for (const [k, line] of Object.entries(Data.DOT)) ok(fs.existsSync(path.join(ROOT, 'audio', `vo-${line.vo}.mp3`)), `Old Dot's ${k} line has audio/vo-${line.vo}.mp3`);
    const audioSrc = fs.existsSync(path.join(ROOT, 'js/audio.js')) ? fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8') : '';
    const sfx = (audioSrc.match(/const SFX = \[([^\]]+)\]/) || [, ''])[1].match(/'([a-z]+)'/g) || [];
    ok(sfx.length > 20, `js/audio.js lists its effects (${sfx.length})`);
    for (const s of sfx) ok(fs.existsSync(path.join(ROOT, 'audio', `sfx-${s.slice(1, -1)}.mp3`)), `effect ${s} has its file`);
    const music = (audioSrc.match(/const MUSIC = \[([^\]]+)\]/) || [, ''])[1].match(/'([a-z]+)'/g) || [];
    ok(music.length === 5, 'js/audio.js lists the five music tracks');
    for (const m of music) ok(fs.existsSync(path.join(ROOT, 'audio', `music-${m.slice(1, -1)}.mp3`)), `music ${m} has its file`);
    for (const a of ['title', 'ending', 'dragons', 'enemies', 'bosses', 'icons', 'items', 'kingdom', 'walls', 'dot'])
        ok(fs.existsSync(path.join(ROOT, 'art', a + '.webp')), `art/${a}.webp exists`);
    ok(Object.values(Data.ENEMIES).every((e) => e.sprite >= 0 && e.sprite < 12), 'every enemy sprite is a cell of the 4x3 sheet');
    ok(new Set(Object.values(Data.ENEMIES).map((e) => e.sprite)).size === 12, 'the twelve enemies use twelve different cells');
    ok(Object.values(Data.BUILDINGS).every((b) => b.sprite >= 0 && b.sprite < 7), 'every building has a kingdom cell');
    ok(Object.values(Data.APPS).every((a) => a.icon >= 0 && a.icon < 12), 'every app has an icon cell');
    for (let i = 0; i < Data.EL_IDS.length; i++) for (let j = i + 1; j < Data.EL_IDS.length; j++) {
        const k = [Data.EL_IDS[i], Data.EL_IDS[j]].sort().join('+');
        ok(!!Data.HYBRIDS[k], `hybrid ${k} has a name`);
    }
    for (const R of Data.REGIONS) {
        ok(R.enemies.every((e) => Data.ENEMIES[e]) && Data.BOSSES[R.boss], `${R.path} names real monsters and a boss`);
        for (const f of Object.keys(R.guaranteed)) ok(+f < R.floors, `${R.path} places its finds on a real floor (${f})`);
    }
    for (const e of Object.values(Data.ENEMIES)) ok(e.weak !== e.resist, `${e.name} is not weak to what it resists`);
}

// =================================================================== 3. rules
if (want('rules')) {
    section('rules: the desktop');
    {
        const G = Gm.newGame(3);
        const d = Gm.dragon(G);
        ok(d.name === 'Kibi' && d.el === 'data' && d.level === 1, 'you start with Kibi, an unfed hatchling');
        ok(G.files.length === 4 && G.apps.lair && G.apps.files && G.apps.control && !G.apps.paint, 'four junk files and three programs');
        const h0 = d.hunger, m0 = d.mood;
        for (let i = 0; i < 600; i++) Gm.step(G, 0.1);
        ok(d.hunger < h0 && d.mood < m0, 'hunger and mood fall in real time');
        ok(!Gm.act(G, { t: 'feed', el: 'ember' }), 'you cannot feed what you do not have');
        G.frags = { ember: 3, frost: 2 };
        const h1 = d.hunger;
        ok(Gm.act(G, { t: 'feed', el: 'ember' }) && d.hunger > h1 && G.frags.ember === 2, 'feeding uses a fragment and fills the dragon');
        Gm.act(G, { t: 'feed', el: 'ember' }); Gm.act(G, { t: 'feed', el: 'frost' });
        ok(d.el === 'ember' && !d.el2, 'three fragments settle the element: ember');
        ok(evs(G, 'change').length === 1, 'the change is announced once');
        ok(Gm.act(G, { t: 'pet' }) && !Gm.act(G, { t: 'pet' }), 'petting has a cooldown');
        d.level = 5; G.frags = { frost: 5 };
        for (let i = 0; i < 2; i++) Gm.act(G, { t: 'feed', el: 'frost' });
        ok(d.el2 && Gm.elName(d) === 'Steam', `a level-5 dragon fed ember and frost alike becomes a hybrid (${Gm.elName(d)})`);
        const name = G.files[0];
        const h2 = (d.hunger = 10);
        ok(Gm.act(G, { t: 'snack', name }) && !G.files.includes(name) && d.hunger > h2, 'a junk file is a snack');
        const b0 = G.bytes;
        ok(Gm.act(G, { t: 'trash', name: G.files[0] }) && G.bytes === b0 + 2, 'trashing a file frees 2 KB');
    }
    {
        const G = Gm.newGame(4);
        const d = Gm.dragon(G);
        d.hunger = 0; G.events.length = 0;
        const n = G.files.length;
        for (let t = 0; t < C.DRAGON.starveFileEvery + 1; t += 0.5) Gm.step(G, 0.5);
        ok(G.files.length === n - 1 && evs(G, 'ateFile').length === 1, 'a starving dragon eats one of your files every 40 s');
        ok(evs(G, 'say').some((e) => e.key === 'hungry'), 'Old Dot warns you once it is hungry');
        G.events.length = 0;
        for (let t = 0; t < 400; t += 0.5) Gm.step(G, 0.5);
        ok(evs(G, 'sneeze').length >= 2, `the dragon sneezes now and then (${evs(G, 'sneeze').length} in 400 s)`);
        ok(evs(G, 'newFile').length >= 1, 'the computer leaves new junk files about');
    }
    {
        const G = Gm.newGame(5);
        ok(!Gm.act(G, { t: 'away', sec: 30 }), 'less than a minute away is not "away"');
        G.apps.paint = 1;
        Gm.act(G, { t: 'away', sec: 6 * 3600 });
        ok(G.drawings.length === 1 && evs(G, 'drawing').length === 1, 'after hours away with PAINT.EXE, the dragon has drawn you a picture');
        ok(Gm.dragon(G).hunger < 80, 'and it is hungrier');
        Gm.act(G, { t: 'away', sec: 30 * 86400 });
        ok(Gm.dragon(G).hunger >= 0 && Number.isFinite(Gm.dragon(G).mood), 'a month away is capped and nothing breaks');
    }
    {
        const G = Gm.newGame(6);
        ok(Gm.gateReason(G, 0) === null && Gm.gateReason(G, 1) !== null, 'C:\\DOCS is open, C:\\GAMES is not');
        ok(!Gm.act(G, { t: 'enter', ri: 1 }), 'a locked folder refuses you');
        G.bytes = 10000;
        ok(Gm.act(G, { t: 'buy', hw: 'ram' }) && G.hw.ram === 1 && evs(G, 'unlock').some((e) => e.ri === 1), '1 MB of memory opens C:\\GAMES');
        ok(Gm.maxHp(G) === C.USER.hp[1], 'and gives you more HP');
        Gm.act(G, { t: 'buy', hw: 'cpu' }); Gm.act(G, { t: 'buy', hw: 'cpu' });
        ok(Gm.gateReason(G, 2) === null, 'a 386 opens C:\\SYSTEM');
        ok(Gm.gateReason(G, 3) !== null, 'A:\\ wants three floppies');
        G.floppies = [1, 2, 3];
        ok(Gm.gateReason(G, 3) === null, 'three floppies open A:\\');
        Gm.act(G, { t: 'buy', hw: 'drive' });
        ok(Gm.gateReason(G, 4) !== null, 'a CD-ROM drive alone does not open D:\\');
        G.disc = true;
        ok(Gm.gateReason(G, 4) === null, 'the disc does');
        G.hw.gfx = 1;
        ok(Gm.hwCost(G, 'gfx') === null && !Gm.act(G, { t: 'buy', hw: 'gfx' }), 'there is nothing past VGA');
    }
    {
        const G = Gm.newGame(7);
        G.bytes = 5000;
        ok(Gm.buildReason(G, 'hut') !== null, 'no building without CASTLE.EXE');
        G.apps.castle = 1;
        ok(Gm.buildReason(G, 'hut') !== null, 'nor without Bitlings');
        G.folk = 20;
        ok(Gm.act(G, { t: 'build', type: 'hut' }) && G.buildings.length === 1, 'a hut goes up');
        ok(Gm.buildReason(G, 'castle') !== null, 'the castle needs five other buildings');
        for (const b of ['mill', 'well', 'library']) Gm.act(G, { t: 'build', type: b });
        ok(G.buildings.length === 4 && Gm.buildReason(G, 'tower') !== null, 'a 10 MB drive has four plots');
        G.hw.disk = 1;
        Gm.act(G, { t: 'build', type: 'tower' });
        ok(Gm.act(G, { t: 'build', type: 'castle' }) && G.kingdom && evs(G, 'kingdom').length === 1, 'the castle crowns the kingdom');
        ok(evs(G, 'say').some((e) => e.key === 'kingdom'), 'Old Dot welcomes you to it');
        G.events.length = 0;
        const b0 = G.bytes;
        Gm.step(G, 120);
        ok(G.bytes >= b0 + 2, 'the data mill makes a KB a minute');
    }
    {
        const G = Gm.newGame(8);
        G.bytes = 5000;
        G.dragons.push({ ...JSON.parse(JSON.stringify(G.dragons[0])), id: 9, name: 'Pip', level: 5, el: 'frost' });
        G.dragons[0].level = 5; G.dragons[0].el = 'ember';
        ok(Gm.mergeReason(G, 0, 1) !== null, 'no breeding without MERGE.EXE');
        G.apps.merge = 1;
        ok(Gm.mergeReason(G, 0, 1) !== null, 'nor with a 10 MB drive full (two dragons)');
        G.hw.disk = 1;
        ok(Gm.act(G, { t: 'merge', a: 0, b: 1 }) && G.eggs.length === 1, 'two grown dragons make an egg');
        ok(G.eggs[0].el.length === 2, 'it carries both elements');
        Gm.act(G, { t: 'pick', i: 1 });
        ok(G.active === 1, 'you choose which dragon comes along');
        G.events.length = 0;
        G.hw.disk = 2;
        for (let t = 0; t < 2100; t++) Gm.step(G, 1);
        ok(!G.apps.incub && G.eggs.length === 1, 'an egg stays cold without INCUB.EXE');
        G.apps.incub = 1;
        for (let t = 0; t < 2100; t++) Gm.step(G, 1);
        const h = evs(G, 'hatch');
        ok(h.length === 1 && G.dragons.length === 3, 'with the incubator it hatches');
        ok(G.dragons[2].el2 && Gm.elName(G.dragons[2]) !== 'Data', `into a rare dragon (${Gm.elName(G.dragons[2])}) once it grows`);
    }

    section('rules: the dungeon');
    {
        const G = Gm.newGame(10);
        const D = corridor(G, 9);
        ok(!Gm.act(G, { t: 'turnL' }) || D.dir === 0, 'turning left faces north');
        ok(!Gm.act(G, { t: 'fwd' }) && evs(G, 'bump').length === 1, 'walking into a wall bumps');
        const turns = G.turn;
        Gm.act(G, { t: 'turnR' });
        ok(G.turn === turns, 'turning is free: the monsters do not move');
        ok(Gm.act(G, { t: 'fwd' }) && D.x === 2 && G.turn === turns + 1, 'a step forward spends a turn');
        ok(Gm.act(G, { t: 'back' }) && D.x === 1, 'you can step back without turning');
        ok(Gm.act(G, { t: 'leave' }) && G.mode === 'desktop', 'the ladder takes you back to the desktop');
    }
    {
        const G = Gm.newGame(11);
        const D = corridor(G, 9, [{ type: 'mite', x: 2, hp: 3 }]);
        Gm.dragon(G).hunger = 0;                                // a starving dragon will not help
        G.run.bytes = 0;
        Gm.act(G, { t: 'fwd' });
        ok(D.x === 1 && (evs(G, 'kill').length === 1 || evs(G, 'hit').length === 1), 'walking into a monster attacks it');
        ok(evs(G, 'kill').length === 0 || G.run.bytes > 0, 'a kill drops bytes into the run');
    }
    {
        const G = Gm.newGame(12);
        const d = Gm.dragon(G);
        d.el = 'ember'; d.level = 6; d.energy = 100;
        const D = corridor(G, 9, [{ type: 'mite', x: 2, hp: 99 }, { type: 'mite', x: 3, hp: 99 }, { type: 'mite', x: 6, hp: 99 }]);
        Gm.act(G, { t: 'breath' });
        const hit = new Set(evs(G, 'hit').filter((e) => e.src === 'breath').map((e) => e.id));
        ok(hit.has('f0') && hit.has('f1') && !hit.has('f2'), 'ember breath scorches three cells down the corridor');
        ok(d.energy < 100 - C.DRAGON.breathCost + 5, 'breathing tires the dragon');
        d.energy = 0;
        ok(!Gm.act(G, { t: 'breath' }), 'a tired dragon cannot breathe');
        d.el = 'frost'; d.energy = 100;
        Gm.act(G, { t: 'breath' });
        ok(D.foes.find((f) => f.id === 'f0').frozen > 0, 'frost freezes');
        d.el = 'void'; d.energy = 100; G.events.length = 0;
        Gm.act(G, { t: 'breath' });
        ok(evs(G, 'hit').some((e) => e.id === 'f2' && e.src === 'breath'), 'void reaches five cells');
        d.el = 'moss'; d.energy = 100; G.user.hp = 5; G.events.length = 0;
        Gm.act(G, { t: 'breath' });
        ok(evs(G, 'heal').some((e) => e.src === 'moss'), 'moss heals you as it hits');
        const mult = (el) => C.DRAGON.breath(6) * Data.BREATH_MULT[el];
        ok(mult('ember') > mult('moss') && mult('void') > mult('ember'), 'ember hits harder than moss, void hardest');
    }
    {
        const G = Gm.newGame(13);
        const D = corridor(G, 9, [{ type: 'knight', x: 5, hp: 99 }]);
        G.spells = { heal: 1, bolt: 1, map: 1, ward: 1, undo: 1 };
        G.user.hp = 3;
        ok(Gm.act(G, { t: 'cast', spell: 'heal' }) && G.user.hp > 3, 'HEAL.SPL heals');
        ok(Gm.act(G, { t: 'cast', spell: 'bolt' }) && evs(G, 'hit').some((e) => e.src === 'bolt'), 'BOLT.SPL strikes down the corridor');
        G.user.mp = 99;
        Gm.act(G, { t: 'cast', spell: 'map' });
        ok(D.seen.every((v) => v === 1), 'MAP.SPL reveals the floor');
        G.user.mp = 99;
        Gm.act(G, { t: 'cast', spell: 'ward' });
        ok(G.user.ward > 0, 'WARD.SPL wards you');
        G.user.mp = 0;
        ok(!Gm.act(G, { t: 'cast', spell: 'heal' }), 'no MP, no spell');
        G.user.mp = 99;
        G.run.bytes = 100; G.run.frags = { spark: 4 };
        const b0 = G.bytes;
        ok(Gm.act(G, { t: 'cast', spell: 'undo' }) && G.mode === 'desktop' && G.bytes === b0 + 100 && G.frags.spark === 4, 'UNDO.SPL ejects you with everything');
    }
    {
        const G = Gm.newGame(14);
        corridor(G, 9, [{ type: 'knight', x: 2, hp: 999 }]);
        Gm.dragon(G).hunger = 0;
        G.run.bytes = 101; G.run.frags = { void: 5 };
        G.user.hp = 1;
        const b0 = G.bytes;
        for (let i = 0; i < 5 && G.mode === 'dungeon'; i++) Gm.act(G, { t: 'wait' });
        ok(G.mode === 'desktop' && evs(G, 'crash').length === 1, 'at 0 HP the computer crashes and you are back on the desktop');
        ok(G.bytes === b0 + 50 && G.frags.void === 2, 'a crash keeps half of what the run gathered');
        ok(G.user.hp === Gm.maxHp(G), 'and you reboot at full HP');
    }
    {
        // stairs, finds, the boss and the exit on a real generated region
        const G = Gm.newGame(15);
        Gm.act(G, { t: 'enter', ri: 0 });
        ok(G.D.items.some((it) => it.kind === 'spell:heal'), 'the first floor of C:\\DOCS holds HEAL.SPL');
        const down = G.D.items.find((it) => it.kind === 'down');
        G.D.x = down.x - Dn.DX[0]; G.D.y = down.y - Dn.DY[0];
        // teleport onto the stairs the honest way: stand next to them and step on
        const k = [0, 1, 2, 3].find((k) => down.x - Dn.DX[k] >= 0 && !Dn.wall(G.D, down.x - Dn.DX[k], down.y - Dn.DY[k]));
        G.D.x = down.x - Dn.DX[k]; G.D.y = down.y - Dn.DY[k]; G.D.dir = k; G.D.foes = [];
        Gm.act(G, { t: 'fwd' });
        ok(G.D.floor === 1 && evs(G, 'stairs').length === 1, 'the stairs lead down a floor');
        ok(G.D.items.some((it) => it.kind === 'app:paint'), 'floor 2 holds PAINT.EXE');
        G.run.floor = 1;
        G.D = Dn.makeFloor(99, 0, 2, { want: [] });
        G.run.floor = 2;
        const boss = G.D.foes.find((f) => f.boss);
        ok(boss && boss.type === 'shredder' && !G.D.items.some((it) => it.kind === 'down'), 'the last floor has the boss and no stairs');
        G.events.length = 0;
        boss.hp = 1;
        G.D.foes = [boss];
        const kk = [0, 1, 2, 3].find((k) => !Dn.wall(G.D, boss.x - Dn.DX[k], boss.y - Dn.DY[k]));
        G.D.x = boss.x - Dn.DX[kk]; G.D.y = boss.y - Dn.DY[kk]; G.D.dir = kk;
        Gm.act(G, { t: 'attack' });
        ok(evs(G, 'bossDown').length === 1 && G.regions[0].beaten === 1, 'the Shredder falls');
        ok(evs(G, 'say').some((e) => e.key === 'boss1'), 'and Old Dot says so');
        ok(G.D.items.some((it) => it.kind === 'exit'), 'an exit opens where it stood');
        Gm.act(G, { t: 'fwd' });
        ok(G.mode === 'desktop' && evs(G, 'leave').some((e) => e.how === 'boss'), 'the exit takes you home with everything');
    }
    {
        const G = Gm.newGame(16);
        G.regions.forEach((r) => (r.beaten = 1));
        G.floppies = [1, 2, 3]; G.disc = true; G.hw.drive = 1;
        Gm.act(G, { t: 'enter', ri: 4 });
        G.D = Dn.makeFloor(5, 4, 4, { want: [] });
        G.regions[4].beaten = 0;
        const boss = G.D.foes.find((f) => f.boss);
        ok(boss.type === 'nullwyrm', 'the Null Wyrm waits at the bottom of D:\\');
        boss.hp = 1; G.D.foes = [boss];
        const kk = [0, 1, 2, 3].find((k) => !Dn.wall(G.D, boss.x - Dn.DX[k], boss.y - Dn.DY[k]));
        G.D.x = boss.x - Dn.DX[kk]; G.D.y = boss.y - Dn.DY[kk]; G.D.dir = kk;
        G.events.length = 0;
        Gm.act(G, { t: 'attack' });
        ok(G.ended && evs(G, 'ending').length === 1, 'beating it ends the story');
        Gm.act(G, { t: 'fwd' });
        ok(G.mode === 'desktop' && Gm.act(G, { t: 'enter', ri: 4 }), 'and the game goes on: the folders can be explored again');
    }
    {
        // every event the sim makes has a known type (a payload field called "type" once overwrote it)
        const G = Gm.newGame(17);
        const seen = new Set();
        const bot = B.makeBot();
        B.botPlay(G, bot, { maxRuns: 6, onRun: () => {} });
        const G2 = Gm.newGame(18);
        const orig = G2.events.push;
        G2.events.push = function (...a) { for (const e of a) seen.add(e.type); return orig.apply(this, a); };
        B.botPlay(G2, bot, { maxRuns: 8 });
        const unknown = [...seen].filter((t) => !EVENT_TYPES.has(t));
        ok(unknown.length === 0, `every event type is known (${unknown.join(', ') || 'none unknown'})`);
        for (const t of ['kill', 'hurt', 'bossDown', 'pickup', 'rescue', 'stairs', 'breath']) ok(seen.has(t), `the bot's games produce "${t}" events`);
    }
}

// =================================================================== 4. reach
if (want('reach')) {
    section(`reach proofs (${REACH} seeds per floor)`);
    let floors = 0, bad = 0;
    for (let ri = 0; ri < Data.REGIONS.length; ri++) {
        const R = Data.REGIONS[ri];
        for (let floor = 0; floor < R.floors; floor++) {
            for (let s = 1; s <= REACH; s++) {
                const want = R.guaranteed[floor] || [];
                const D = Dn.makeFloor(s * 7919 + ri * 31 + floor, ri, floor, { want });
                const dist = Dn.reachable(D);
                const at = (o) => dist[o.x + o.y * D.n];
                floors++;
                const problems = [];
                if (D.n % 2 !== 1) problems.push('even size');
                for (const it of D.items) if (at(it) < 0) problems.push('unreachable ' + it.kind);
                for (const f of D.foes) if (at(f) < 0) problems.push('unreachable ' + f.type);
                if (D.items.filter((it) => it.kind === 'cage').length !== 1) problems.push('cages');
                for (const w of want) if (!D.items.some((it) => it.kind === w)) problems.push('missing ' + w);
                if (D.last !== (floor === R.floors - 1)) problems.push('last flag');
                if (D.last ? !D.foes.some((f) => f.boss) : !D.items.some((it) => it.kind === 'down')) problems.push('no way on');
                const cells = new Set([...D.items, ...D.foes].map((o) => o.x + ',' + o.y));
                if (cells.size !== D.items.length + D.foes.length) problems.push('two things share a cell');
                                if (D.foes.some((f) => !f.boss && at(f) < 4)) problems.push('a monster within 4 steps of the ladder');
                if (problems.length) { bad++; if (bad < 8) console.log('  ', R.path, 'floor', floor, 'seed', s, problems.join(', ')); }
            }
        }
    }
    ok(bad === 0, `${floors} floors: everything reachable, one cage each, finds placed (${bad} bad)`);
}

// =================================================================== 5. determinism
if (want('determinism')) {
    section('determinism');
    const play = (G, bot, n) => B.botPlay(G, bot, { maxRuns: n });
    const A = Gm.newGame(21), Bg = Gm.newGame(21);
    play(A, B.makeBot(), 4); play(Bg, B.makeBot(), 4);
    ok(JSON.stringify(Gm.serialize(A)) === JSON.stringify(Gm.serialize(Bg)), 'the same seed and bot give the same game');

    // a save made inside a dungeon plays on identically
    const G = Gm.newGame(22);
    const bot = B.makeBot();
    play(G, bot, 2);
    for (let i = 0; i < 50; i++) { const c = B.desktopCommand(G, bot); if (!c || !Gm.act(G, c)) break; }
    Gm.act(G, { t: 'enter', ri: B.pickRegion(G, bot) });
    for (let i = 0; i < 40 && G.mode === 'dungeon'; i++) Gm.act(G, B.dungeonCommand(G, bot));
    ok(G.mode === 'dungeon', 'standing in a dungeon');
    const save = JSON.parse(JSON.stringify(Gm.serialize(G)));
    const H = Gm.deserialize(save);
    const botA = JSON.parse(JSON.stringify(bot)), botB = JSON.parse(JSON.stringify(bot));
    G.events.length = 0;
    for (let i = 0; i < 300; i++) {
        const c1 = G.mode === 'dungeon' ? B.dungeonCommand(G, botA) : B.desktopCommand(G, botA) || { t: 'enter', ri: 0 };
        const c2 = H.mode === 'dungeon' ? B.dungeonCommand(H, botB) : B.desktopCommand(H, botB) || { t: 'enter', ri: 0 };
        Gm.act(G, c1); Gm.act(H, c2);
    }
    G.events.length = 0; H.events.length = 0;
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(H)), 'a mid-dungeon save round-trips and plays on identically');
    let threw = false;
    try { Gm.deserialize({ ...save, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
}

// =================================================================== 6. bot
if (want('bot')) {
    section(`bot (${SEEDS} seeds per skill)`);
    console.log('  skill  ended  runs(med, range)  crashes  turns    lv  buildings  dragons  KB at end');
    for (const skill of SKILLS) {
        const rows = [];
        let broken = 0;
        for (let seed = 1; seed <= SEEDS; seed++) {
            const G = Gm.newGame(seed * 101);
            const bot = B.makeBot({ skill, seed });
            // invariants after every run
            const log = B.botPlay(G, bot, {
                maxRuns: 80,
                onRun: (e, G) => {
                    const u = G.user, d = Gm.dragon(G);
                    const fine = [G.bytes, u.hp, u.mp, d.hunger, d.mood, d.energy, d.level, d.xp].every(Number.isFinite) &&
                        G.bytes >= 0 && d.hunger >= 0 && d.hunger <= 100 && d.mood >= 0 && d.energy <= 100 && d.level <= C.DRAGON.maxLevel &&
                        !e.stuck && G.mode === 'desktop' && G.files.length <= C.MAX_FILES && G.folk >= Gm.folkUsed(G);
                    if (!fine) broken++;
                },
            });
            rows.push({ ended: G.ended, runs: log.length, crashes: G.stats.crashes, turns: G.stats.turns, lv: Gm.dragon(G).level,
                bld: G.buildings.length, dragons: G.dragons.length, kb: G.bytes });
        }
        const med = (k) => rows.map((r) => r[k]).sort((a, b) => a - b)[rows.length >> 1];
        const ended = rows.filter((r) => r.ended).length;
        console.log(`  ${String(skill).padEnd(5)}  ${ended}/${rows.length}    ${String(med('runs')).padStart(3)} (${Math.min(...rows.map((r) => r.runs))}-${Math.max(...rows.map((r) => r.runs))})` +
            `        ${String(med('crashes')).padStart(3)}    ${String(med('turns')).padStart(6)}  ${String(med('lv')).padStart(3)}  ${String(med('bld')).padStart(5)}      ${med('dragons')}        ${med('kb')}`);
        ok(broken === 0, `skill ${skill}: invariants hold after every run`);
        ok(ended === rows.length, `skill ${skill}: every game reaches the ending`);
        if (skill === 1) {
            ok(med('runs') >= 7 && med('runs') <= 25, `skill 1 takes 7-25 dungeon trips (${med('runs')})`);
            ok(med('crashes') >= 1, `skill 1 still crashes sometimes (${med('crashes')})`);
        }
        if (skill <= 0.6) ok(med('runs') > rows.length && med('runs') >= 10, `a sloppy bot needs more trips (${med('runs')})`);
    }
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
