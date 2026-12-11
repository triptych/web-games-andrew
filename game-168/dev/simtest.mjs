/**
 * simtest.mjs — headless checks of Broadside Bay's simulation. No browser.
 *
 *   node game-168/dev/simtest.mjs            # everything
 *   ONLY=purity,maps,rules node game-168/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-168/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage, Math.random or the
 *    clock, and never import the view, the UI or the audio.
 * 2. data: every table is complete and every sprite, icon and picture it names exists in art/.
 * 3. maps: every lane starts on the field's edge, stays on its own terrain, steps one tile at a time and ends on the
 *    hoard; every map has open water and open sand next to its lanes for crew to stand on.
 * 4. rules: placing and moving crew, waves and the early-call bonus, leaks, kills, gold, armor, splash, slows,
 *    experience, level-ups and perks, charm and the shanty singer, KO and revival, the specials of every foe and boss.
 * 5. voyage: the chart, rewards, ports, events, treasure, the act change and the end of the voyage.
 * 5b. opening: the voyage opens on Half Moon Beach with gentle waves and one new foe at a time; the two starting
 *    sailors, never hiring, clear it without losing any hoard.
 * 6. determinism: the same seed and commands give the same voyage; a save made mid-battle plays on identically.
 * 7. bot: whole voyages on SEEDS seeds with invariants checked every step; the balance table is printed.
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
const Bt = await import('../js/sim/bot.js');
const Bat = await import('../js/sim/battle.js');
const Grid = await import('../js/sim/grid.js');
const Run = await import('../js/sim/run.js');
const { crewStats } = await import('../js/sim/stats.js');
const { CREW, CREW_IDS } = await import('../js/sim/data/crew.js');
const { ENEMIES, BOSS_BY_ACT } = await import('../js/sim/data/enemies.js');
const { MAPS, MAP_IDS, MAPS_BY_ACT, BOSS_MAP } = await import('../js/sim/data/maps.js');
const { PERKS, PERK_IDS, TRINKETS, TRINKET_IDS } = await import('../js/sim/data/items.js');
const { EVENTS, EVENT_IDS } = await import('../js/sim/data/events.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const run = (G, secs) => { for (let t = 0; t < secs && G.screen === 'battle'; t += DT) Gm.step(G, DT); };
const has = (G, type) => G.events.some((e) => e.type === type);

/** A voyage dropped straight into a battle on `map`, with nothing on the field and an empty wave list. */
function arena(map = 'half_moon', seed = 5) {
    const G = Gm.newGame(seed);
    G.chart[0] = [{ type: 'battle', map }];
    Gm.act(G, { type: 'go', i: 0 });
    G.battle.waves = [[], [], [], []];
    G.events.length = 0;
    return G;
}
/** The first legal tile for a kind, scanning from (x0, y0). */
function tileFor(G, kind, near) {
    const grid = Grid.gridFor(G.battle.map);
    let best = null, bd = Infinity;
    for (let y = 0; y < C.ROWS; y++) for (let x = 0; x < C.COLS; x++) {
        if (!Grid.placeable(grid, kind, x, y) || Bat.occupied(G.battle, x, y)) continue;
        const d = near ? Math.hypot(x - near[0], y - near[1]) : 0;
        if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
}
function spawnAt(G, id, d = 3, lane = null) {
    const grid = Grid.gridFor(G.battle.map);
    const li = lane ?? grid.lanes.findIndex((l) => l.kind === ENEMIES[id].move);
    G.battle.waves = [[{ id, at: 0 }], [], [], []];
    G.battle.wave = 0;
    Gm.act(G, { type: 'wave' });
    Gm.step(G, DT);
    const f = G.battle.foes[G.battle.foes.length - 1];
    f.lane = li; f.d = d;
    return f;
}

// ====================================================================================================== purity
if (want('purity')) {
    section('purity');
    const dir = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => d + '/' + f);
    const files = ['js/rng.js', 'js/config.js', ...dir('js/sim'), ...dir('js/sim/data')];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame|new Image/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ====================================================================================================== data
if (want('data')) {
    section('data');
    const art = (p) => fs.existsSync(path.join(ROOT, 'art', p));
    for (const id of CREW_IDS) {
        const T = CREW[id];
        ok(['ship', 'land'].includes(T.kind) && T.cost > 0 && T.hp > 0 && T.dmg > 0 && T.rate > 0 && T.range > 0 && T.move > 0, `crew ${id} has its numbers`);
        ok(art(`crew/${id}.webp`), `crew ${id} has a sprite`);
    }
    for (const id of Object.keys(ENEMIES)) {
        const E = ENEMIES[id];
        ok(['sea', 'land'].includes(E.move) && E.hp > 0 && E.speed > 0 && E.leak > 0 && Array.isArray(E.tags), `foe ${id} has its numbers`);
        ok(art(`foe/${E.sprite || id}.webp`), `foe ${id} has a sprite`);
        if (E.splits) ok(!!ENEMIES[E.splits], `foe ${id} splits into a real foe`);
        if (E.summon) ok(!!ENEMIES[E.summon.id], `foe ${id} summons a real foe`);
    }
    for (const a of [1, 2, 3]) ok(ENEMIES[BOSS_BY_ACT[a]]?.boss, `act ${a} has a boss`);
    for (const p of ['palm', 'rock', 'reef', 'wreck', 'hoard']) ok(art(`prop/${p}.webp`), `prop ${p} has a sprite`);
    ok(art('ui/icons.webp'), 'the icon atlas exists');
    const icons = TRINKET_IDS.map((t) => TRINKETS[t].icon);
    ok(new Set(icons).size === icons.length && icons.every((i) => i >= 0 && i < 12), 'every trinket has its own atlas cell');
    ok(PERK_IDS.every((p) => PERKS[p].stack >= 1 && PERKS[p].name && PERKS[p].text), 'every perk has a name, text and stack');
    for (const e of EVENT_IDS) {
        ok(EVENTS[e].choices.length === 2 && art(`ev/${e}.webp`), `event ${e} has two choices and a picture`);
        for (const ch of EVENTS[e].choices) for (const [k] of ch.fx) ok(['gold', 'hoard', 'trinket', 'recruit', 'xp', 'level', 'gamble'].includes(k), `event ${e} effect ${k} is known`);
    }
    for (const b of ['title', 'port', 'chart']) ok(art(`bg/${b}.webp`), `background ${b} exists`);
    for (const t of ['water', 'sand']) ok(art(`tex/${t}.webp`), `texture ${t} exists`);
}

// ====================================================================================================== maps
if (want('maps')) {
    section('maps');
    for (const id of MAP_IDS) {
        const M = MAPS[id];
        ok(M.rows.length === C.ROWS && M.rows.every((r) => r.length === C.COLS), `${id} is ${C.COLS}x${C.ROWS}`);
        ok(M.rows.join('').split('H').length === 2, `${id} has exactly one hoard`);
        const grid = Grid.gridFor(id);
        const [hx, hy] = grid.hoard;
        grid.lanes.forEach((L, i) => {
            const [sx, sy] = L.path[0];
            ok(sx === 0 || sy === 0 || sx === C.COLS - 1 || sy === C.ROWS - 1, `${id} lane ${i} starts on the edge`);
            const last = L.path[L.path.length - 1];
            ok(last[0] === hx && last[1] === hy, `${id} lane ${i} ends on the hoard`);
            let steps = true, terrain = true;
            for (let k = 1; k < L.path.length; k++) {
                const [ax, ay] = L.path[k - 1], [bx, by] = L.path[k];
                if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) steps = false;
                const ch = Grid.tileAt(grid, bx, by);
                if (k < L.path.length - 1 && ch !== (L.kind === 'sea' ? Grid.WATER : Grid.SAND)) terrain = false;
            }
            ok(steps, `${id} lane ${i} moves one tile at a time`);
            ok(terrain && Grid.tileAt(grid, sx, sy) === (L.kind === 'sea' ? Grid.WATER : Grid.SAND), `${id} lane ${i} stays on ${L.kind === 'sea' ? 'water' : 'sand'}`);
        });
        ok(grid.lanes.some((l) => l.kind === 'sea') && grid.lanes.some((l) => l.kind === 'land'), `${id} has sea and land lanes`);
        // enough useful standing room for each kind: tiles within 2.5 of a lane of either kind
        for (const kind of ['ship', 'land']) {
            let n = 0;
            for (let y = 0; y < C.ROWS; y++) for (let x = 0; x < C.COLS; x++) {
                if (!Grid.placeable(grid, kind, x, y)) continue;
                if (grid.lanes.some((l) => l.path.some(([lx, ly]) => Math.hypot(lx - x, ly - y) <= 2.5))) n++;
            }
            ok(n >= 6, `${id} has ${n} good ${kind} tiles`);
        }
    }
    for (const a of [1, 2, 3]) ok(MAPS_BY_ACT[a].length >= 2 && MAPS[BOSS_MAP[a]], `act ${a} has maps and a boss map`);
}

// ====================================================================================================== rules
if (want('rules')) {
    section('rules');
    // placement
    let G = arena('half_moon');
    const [sloop, gunner] = G.roster;
    ok(Gm.act(G, { type: 'place', uid: sloop.id, x: 5, y: 5 }) !== null, 'a ship cannot be placed on sand');
    ok(Gm.act(G, { type: 'place', uid: sloop.id, x: 5, y: 1 }) !== null, 'nor on a lane');
    ok(Gm.act(G, { type: 'place', uid: sloop.id, x: 11, y: 2 }) !== null, 'nor on a reef');
    ok(Gm.act(G, { type: 'place', uid: sloop.id, x: 6, y: 2 }) === null, 'but on open water it can');
    ok(Gm.act(G, { type: 'place', uid: gunner.id, x: 6, y: 2 }) !== null, 'land crew cannot stand in the sea');
    ok(Gm.act(G, { type: 'place', uid: gunner.id, x: 6, y: 6 }) === null, 'land crew stand on sand');
    ok(Gm.act(G, { type: 'place', uid: gunner.id, x: 7, y: 6 }) !== null, 'nobody is placed twice');
    // moving: across a lane, at the crew's own speed, no shooting on the way
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 6, y: 3 }) !== null, 'land crew cannot walk into the sea');
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 6, y: 7 }) === null, 'land crew walk to free sand');
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 6, y: 2 }) !== null, 'and not onto a ship');
    const u = G.battle.units.find((v) => v.uid === gunner.id);
    ok(u.path.length === 1 && u.tx === 6 && u.ty === 7, 'the path is one tile');
    G.battle.timer = 999;               // hold the waves back
    run(G, 1 / CREW.gunner.move + 0.05);
    ok(Math.abs(u.y - 7.5) < 1e-6 && !u.path.length && has(G, 'arrive'), 'they get there in 1 / move seconds');
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 3, y: 4 }) !== null, 'a lane tile is not a destination');
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 6, y: 5 }) !== null, 'but row 5 here is a lane too');
    ok(Gm.act(G, { type: 'move', uid: gunner.id, x: 2, y: 7 }) === null, 'a long walk is fine');
    ok(u.path.length === 4, 'four tiles west');

    // waves: the first waits for the captain, later ones come on a timer; calling early pays
    G = arena('half_moon');
    G.battle.waves = [[{ id: 'shark', at: 0 }], [{ id: 'shark', at: 0 }], [], []];
    run(G, 3);
    ok(G.battle.wave === 0 && !G.battle.foes.length, 'nothing sails in until the captain calls the first wave');
    ok(Gm.act(G, { type: 'wave' }) === null && G.battle.wave === 1, 'calling it starts wave 1');
    Gm.step(G, DT);
    ok(G.battle.foes.length === 1 && has(G, 'spawn'), 'the first foe appears at once');
    ok(Gm.act(G, { type: 'wave' }) !== null, 'the next wave cannot be called while one is still coming');
    G.battle.foes.length = 0;
    Gm.step(G, DT);
    ok(G.battle.timer === C.BATTLE.between && has(G, 'waveClear'), 'clearing a wave starts the countdown');
    run(G, 4);
    const g0 = G.gold;
    ok(Gm.act(G, { type: 'wave' }) === null && G.gold - g0 === Math.round((C.BATTLE.between - 4) * C.BATTLE.earlyGold), 'calling early pays for the time saved');
    Gm.step(G, DT);
    G.battle.foes.length = 0;
    G.battle.waves[2] = [{ id: 'shark', at: 0 }];
    run(G, C.BATTLE.between + 0.1);
    ok(G.battle.wave === 3, 'an uncalled wave comes on its own when the countdown runs out');

    // leaks
    G = arena('half_moon');
    let f = spawnAt(G, 'rowboat', 0);
    const lane = Grid.gridFor('half_moon').lanes[f.lane];
    f.d = lane.len - 0.001;
    const h0 = G.hoard;
    Gm.step(G, DT);
    ok(G.hoard === h0 - ENEMIES.rowboat.leak && has(G, 'leak') && !G.battle.foes.includes(f), 'a foe that reaches the hoard takes a bite and is gone');
    G.hoard = 1;
    f = spawnAt(G, 'rowboat', lane.len - 0.001);
    Gm.step(G, DT);
    ok(G.screen === 'over' && G.over && has(G, 'battleLost') && has(G, 'over'), 'an empty hoard ends the voyage');

    // bosses circle back
    G = arena('half_moon');
    f = spawnAt(G, 'blackgill', 0);
    f.d = Grid.gridFor('half_moon').lanes[f.lane].len - 0.001;
    Gm.step(G, DT);
    ok(G.hoard === 30 - ENEMIES.blackgill.leak && G.battle.foes.includes(f) && f.d < 1 && has(G, 'regroup'), 'a boss bites the hoard and sails round again');

    // shooting, kills, gold, experience
    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    f = spawnAt(G, 'rowboat', 6);      // three tiles east of the sloop on the sea lane: it sails right past
    const gold0 = G.gold, xp0 = G.roster[0].xp;
    run(G, 8);
    ok(has(G, 'shot') && has(G, 'hit'), 'crew in range shoot');
    ok(!G.battle.foes.includes(f) && has(G, 'kill'), 'and sink what they hit');
    ok(G.gold - gold0 === Math.round(ENEMIES.rowboat.gold * C.DIFF.goldMul), 'a kill pays its doubloons');
    ok(G.roster[0].xp > xp0 || G.roster[0].lv > 1, 'and the shooter learns from it');

    // out of range: nothing
    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 14, y: 3 });
    f = spawnAt(G, 'rowboat', 3);      // far to the west of the sloop
    G.events.length = 0;
    run(G, 0.5);
    ok(!has(G, 'shot'), 'crew never shoot past their range');

    // armor: a sloop does dmg - armor to a crab-like target
    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[1].id, x: 6, y: 6 });
    f = spawnAt(G, 'crab', 0);
    f.lane = Grid.gridFor('half_moon').lanes.findIndex((l) => l.kind === 'land');
    f.d = 9;
    const hp0 = f.hp;
    G.events.length = 0;
    for (let t = 0; t < 3 && !has(G, 'hit'); t += DT) Gm.step(G, DT);
    const hit = G.events.find((e) => e.type === 'hit');
    ok(hit && (hit.dmg === Math.max(1, Math.round(CREW.gunner.dmg * (hit.crit ? 2 : 1) - ENEMIES.crab.armor))), `armor comes off every hit (${hit && hit.dmg})`);
    ok(f.hp < hp0, 'and the rest goes through');

    // splash hits a crowd; slows slow; harpoons do double to beasts
    G = arena('half_moon');
    const cannon = Run.newCrew(G, 'cannon');
    Gm.act(G, { type: 'place', uid: cannon.id, x: 6, y: 6 });
    G.battle.waves = [[{ id: 'cutlass', at: 0 }, { id: 'cutlass', at: 0 }, { id: 'cutlass', at: 0 }], [], [], []];
    Gm.act(G, { type: 'wave' });
    Gm.step(G, DT);
    const landLane = Grid.gridFor('half_moon').lanes.findIndex((l) => l.kind === 'land');
    for (const o of G.battle.foes) { o.lane = landLane; o.d = 9; o.off = 0; }
    G.events.length = 0;
    for (let t = 0; t < 4 && !has(G, 'boom'); t += DT) Gm.step(G, DT);
    const boom = G.events.find((e) => e.type === 'boom');
    ok(boom && boom.n === 3, `a cannonball's blast hits the whole bunch (${boom && boom.n})`);

    G = arena('half_moon');
    const harp = Run.newCrew(G, 'harpoon');
    Gm.act(G, { type: 'place', uid: harp.id, x: 6, y: 3 });
    ok(G.battle.units.length === 0, 'a harpooner (land) cannot stand on water');
    Gm.act(G, { type: 'place', uid: harp.id, x: 6, y: 6 });
    f = spawnAt(G, 'cutlass', 9, landLane);
    for (let t = 0; t < 3 && !has(G, 'hit'); t += DT) Gm.step(G, DT);
    ok(f.slow >= CREW.harpoon.slow && f.slowT > 0, 'a harpoon slows what it hits');
    const st = crewStats(G, harp);
    ok(st.beast === 2, 'and does double to beasts');

    // experience, level-ups, perks
    G = arena('half_moon');
    const c0 = G.roster[0];
    Bat.addXp(G, c0, C.LEVEL.need(1) + 1);
    ok(c0.lv === 2 && c0.pend === 1 && c0.offer && c0.offer.length === 2 && has(G, 'levelup'), 'enough experience is a level and a choice of two perks');
    const dmg1 = crewStats(G, c0).dmg;
    const pk = c0.offer.includes('heavy') ? 'heavy' : c0.offer[0];
    ok(Gm.act(G, { type: 'perk', uid: c0.id, perk: 'nonsense' }) !== null, 'a perk not on offer is refused');
    ok(Gm.act(G, { type: 'perk', uid: c0.id, perk: pk }) === null && c0.perks[pk] === 1 && !c0.offer && c0.pend === 0, 'choosing one takes it');
    if (pk === 'heavy') ok(Math.abs(crewStats(G, c0).dmg / dmg1 - 1.3) < 1e-9, 'Heavy Shot is +30% damage');
    c0.perks.heavy = PERKS.heavy.stack;
    Bat.addXp(G, c0, C.LEVEL.need(2) + 1);
    ok(!c0.offer.includes('heavy'), 'a maxed perk is never offered again');
    c0.lv = C.LEVEL.max - 1; c0.xp = 0; c0.offer = null; c0.pend = 0;
    Bat.addXp(G, c0, 1e9);
    ok(c0.lv === C.LEVEL.max && c0.xp === 0, `levels stop at ${C.LEVEL.max}`);

    // charm and the shanty singer
    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    f = spawnAt(G, 'siren', 9);
    f.cds.charm = 0;
    G.events.length = 0;
    Gm.step(G, DT);
    const sl = G.battle.units[0];
    ok(sl.charm > 0 && has(G, 'charm'), 'a siren charms the nearest crew');
    G = arena('half_moon');
    const bard = Run.newCrew(G, 'bard');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    Gm.act(G, { type: 'place', uid: bard.id, x: 6, y: 6 });
    G.battle.units[1].y = 3.4; G.battle.units[1].x = 6.5;   // stand the singer within earshot (test only)
    f = spawnAt(G, 'siren', 9);
    f.cds.charm = 0;
    Gm.step(G, DT);
    ok(G.battle.units.every((v) => v.charm <= 0), 'nobody near a shanty singer can be charmed');
    G = arena('half_moon');
    G.roster[0].perks.stalwart = 1;
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    f = spawnAt(G, 'siren', 9);
    f.cds.charm = 0;
    Gm.step(G, DT);
    ok(G.battle.units[0].charm <= 0, 'a Stalwart sailor can\'t be charmed');

    // KO and revival
    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    const su = G.battle.units[0];
    f = spawnAt(G, 'mermaid', 9);
    su.hp = 1;
    f.cds.attack = 0;
    Gm.step(G, DT);
    ok(su.ko && has(G, 'ko'), 'a crew member at 0 health is knocked out');
    G.battle.foes.length = 0;
    G.battle.timer = 999;
    run(G, C.BATTLE.reviveAfter + 0.1);
    ok(!su.ko && su.hp > 0 && has(G, 'revive'), `and climbs back aboard ${C.BATTLE.reviveAfter} s later`);

    // foe specials
    G = arena('half_moon');
    f = spawnAt(G, 'jelly', 5);
    Bat.addXp; // (keep the import used)
    f.hp = 1;
    G.battle.units.push({ uid: G.roster[0].id, x: 6.5, y: 2.5, tx: 6, ty: 2, path: [], hp: 50, cd: 0, charm: 0, stun: 0, ko: false, koT: 0, face: 1 });
    for (let t = 0; t < 3 && G.battle.foes.includes(f); t += DT) Gm.step(G, DT);
    ok(G.battle.foes.filter((o) => o.id === 'jellet').length === 2, 'a jellyfish bloom splits in two');

    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[1].id, x: 6, y: 6 });
    f = spawnAt(G, 'monkey', 9, landLane);
    run(G, 1.5);
    ok(has(G, 'blast') && !G.battle.foes.includes(f) && G.battle.units[0].hp < crewStats(G, G.roster[1]).hp, 'a powder monkey blows up next to crew');

    G = arena('half_moon');
    f = spawnAt(G, 'ghost', 3);
    let phased = 0, solid = 0;
    for (let t = 0; t < 8; t += DT) { Gm.step(G, DT); if (f.phased) phased++; else solid++; f.d = 3; }
    ok(phased > 0 && solid > phased, 'a ghost ship fades in and out');

    G = arena('half_moon');
    f = spawnAt(G, 'blackgill', 2);
    f.cds.summon = 0;
    Gm.step(G, DT);
    ok(G.battle.foes.some((o) => o.id === 'rowboat') && has(G, 'summon'), 'Blackgill calls up rowboats');

    G = arena('half_moon');
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    f = spawnAt(G, 'kraken', 9);
    f.cds.slam = 0;
    Gm.step(G, DT);
    ok(G.battle.units[0].stun > 0 && has(G, 'slam'), 'the kraken slams and stuns');
    G = arena('half_moon');
    G.roster[0].perks.stalwart = 1;
    Gm.act(G, { type: 'place', uid: G.roster[0].id, x: 6, y: 2 });
    f = spawnAt(G, 'kraken', 9);
    f.cds.slam = 0;
    Gm.step(G, DT);
    ok(G.battle.units[0].stun <= 0 && has(G, 'slam'), 'but a Stalwart one is never stunned');

    G = arena('half_moon');
    G.rng.setState(1);
    let rose = false;
    for (let k = 0; k < 40 && !rose; k++) {
        G.battle.foes = [];
        const sk = spawnAt(G, 'skeleton', 9, landLane);   // (8, 5): in the musketeer's range
        G.events.length = 0;
        sk.hp = 1;
        G.battle.units = [{ uid: G.roster[1].id, x: 6.5, y: 6.5, tx: 6, ty: 6, path: [], hp: 50, cd: 0, charm: 0, stun: 0, ko: false, koT: 0, face: 1 }];
        for (let t = 0; t < 3; t += DT) Gm.step(G, DT);
        if (has(G, 'crumble')) rose = has(G, 'rise');
    }
    ok(rose, 'a skeleton can pull itself back together');

    // hiring mid-battle
    G = arena('half_moon');
    G.gold = 1000;
    ok(Gm.act(G, { type: 'hire', crew: 'galleon', x: 6, y: 2 }) === null && G.roster.length === 3 && G.battle.units.length === 1, 'hiring mid-battle puts the new sailor straight on the field');
    ok(G.gold === 1000 - CREW.galleon.cost, 'at its price');
    G.gold = 10;
    ok(Gm.act(G, { type: 'hire', crew: 'galleon' }) !== null, 'no doubloons, no hire');
    G.gold = 5000;
    while (G.roster.length < Run.berths(G)) Gm.act(G, { type: 'hire', crew: 'sloop' });
    ok(Gm.act(G, { type: 'hire', crew: 'sloop' }) === 'no berth free', `berths are capped at ${C.RUN.berths}`);
}

// ====================================================================================================== voyage
if (want('voyage')) {
    section('voyage');
    const G = Gm.newGame(11);
    ok(G.roster.length === 2 && G.gold === C.RUN.gold && G.hoard === C.RUN.hoard && G.screen === 'chart', 'a voyage starts with two crew, 150 doubloons and a full hoard');
    ok(G.chart.length === C.RUN.steps && G.chart[0].every((n) => n.type === 'battle') && G.chart[4][0].type === 'boss' && G.chart[3].some((n) => n.type === 'port'), 'the chart: battles first, a port at step 4, the boss at 5');
    for (let s = 0; s < 40; s++) {
        const H = Gm.newGame(s + 100);
        const evs = H.chart.flat().filter((n) => n.type === 'event').map((n) => n.ev);
        if (new Set(evs).size !== evs.length) { ok(false, `seed ${s + 100}: an event repeats in one act`); break; }
    }
    ok(Gm.act(G, { type: 'take', i: 0 }) !== null, 'commands for other screens are refused');

    // a won battle -> reward screen
    let H = arena('twin_coves', 3);
    H.battle.waves = [[]];
    Gm.act(H, { type: 'wave' });
    Gm.step(H, DT);
    ok(H.screen === 'reward' && H.offer.list.length === 3 && has(H, 'battleWon'), 'a won battle offers three rewards');
    const before = H.trinkets.length;
    const ti = H.offer.list.findIndex((o) => o.kind === 'trinket');
    ok(Gm.act(H, { type: 'take', i: ti }) === null && H.trinkets.length === before + 1 && H.screen === 'chart' && H.step === 1, 'taking a trinket keeps it and sails on');

    // elite and boss rewards
    H = Gm.newGame(4);
    H.chart[0] = [{ type: 'elite', map: 'half_moon' }];
    Gm.act(H, { type: 'go', i: 0 });
    ok(H.battle.waves.length === 5 && H.battle.waves[4].some((s) => ENEMIES[s.id].elite), 'an elite battle has five waves and an elite at the end');
    H.battle.waves = [[]];
    Gm.act(H, { type: 'wave' }); Gm.step(H, DT);
    ok(H.trinkets.length === 1 && H.offer.got.trinket, 'an elite always leaves a trinket');

    H = Gm.newGame(4);
    H.step = 4;
    Gm.act(H, { type: 'go', i: 0 });
    ok(H.battle.kind === 'boss' && H.battle.waves[H.battle.waves.length - 1].some((s) => s.id === 'blackgill'), 'step 5 of act 1 is Captain Blackgill');
    H.hoard = 20;
    H.battle.waves = [[]];
    Gm.act(H, { type: 'wave' }); Gm.step(H, DT);
    ok(H.hoard === 30 && H.offer.got.gold > 0 && H.stats.bosses === 1, 'a boss pays out and mends the hoard');
    Gm.act(H, { type: 'take', i: 2 });
    ok(H.act === 2 && H.step === 0 && H.screen === 'chart' && has(H, 'act'), 'and the voyage moves on to act 2');
    H.act = 3; H.step = 4; H.chart = Run.makeChart(H); H.step = 4;
    Gm.act(H, { type: 'go', i: 0 });
    ok(H.battle.waves.flat().some((s) => s.id === 'kraken'), 'act 3 ends with the kraken');
    H.battle.waves = [[]];
    Gm.act(H, { type: 'wave' }); Gm.step(H, DT);
    Gm.act(H, { type: 'take', i: 0 });
    ok(H.won && H.over && H.screen === 'won' && has(H, 'won'), 'beating it wins the voyage');
    ok(Gm.act(H, { type: 'go', i: 0 }) !== null, 'and nothing more can be done');

    // port
    H = Gm.newGame(6);
    H.chart[0] = [{ type: 'port' }];
    Gm.act(H, { type: 'go', i: 0 });
    ok(H.screen === 'port' && H.port.recruits.length === 3 && H.port.trinkets.length === 2, 'a port has three sailors and two trinkets for sale');
    H.gold = 1000; H.hoard = 20;
    ok(Gm.act(H, { type: 'repair' }) === null && H.hoard === 25 && H.gold === 1000 - C.PRICES.repair, 'repairs mend the hoard');
    H.hoard = H.hoardMax;
    ok(Gm.act(H, { type: 'repair' }) !== null, 'but not past full');
    const g1 = H.gold;
    ok(Gm.act(H, { type: 'buy', what: 'r', i: 0 }) === null && H.roster.length === 3 && H.gold === g1 - CREW[H.port.recruits[0]].cost, 'a sailor can be hired');
    ok(Gm.act(H, { type: 'buy', what: 'r', i: 0 }) === 'sold out', 'once');
    ok(Gm.act(H, { type: 'buy', what: 't', i: 1 }) === null && H.trinkets.includes(H.port.trinkets[1]), 'a trinket can be bought');
    const lv = H.roster[0].lv;
    ok(Gm.act(H, { type: 'train', uid: H.roster[0].id }) === null && H.roster[0].lv === lv + 1 && H.roster[0].offer, 'training is a level and a perk');
    ok(Gm.act(H, { type: 'leave' }) === null && H.screen === 'chart', 'and then you sail on');

    // the bell and the chest change the voyage's limits
    H = Gm.newGame(6);
    Run.giveTrinket(H, 'bell'); Run.giveTrinket(H, 'chest');
    ok(Run.berths(H) === C.RUN.berths + 2 && H.hoardMax === C.RUN.hoard + 10 && H.hoard === C.RUN.hoard + 10, "the ship's bell adds berths, the chest adds hoard");

    // events
    for (const id of EVENT_IDS) {
        for (const i of [0, 1]) {
            H = Gm.newGame(9 + i);
            H.chart[0] = [{ type: 'event', ev: id }];
            H.gold = 500;
            Gm.act(H, { type: 'go', i: 0 });
            const err = Gm.act(H, { type: 'choose', i });
            ok(err === null && H.ev.done && typeof H.ev.done.text === 'string', `event ${id}, choice ${i} resolves`);
            ok(H.hoard >= 1 && H.gold >= 0, `event ${id}, choice ${i} leaves a hoard and no debt`);
            ok(Gm.act(H, { type: 'ok' }) === null && H.screen === 'chart' && H.step === 1, `event ${id}, choice ${i} sails on`);
        }
    }
    H = Gm.newGame(9);
    H.chart[0] = [{ type: 'event', ev: 'brawl' }];
    H.gold = 10;
    Gm.act(H, { type: 'go', i: 0 });
    ok(Gm.act(H, { type: 'choose', i: 1 }) !== null, 'a choice you cannot pay for is refused');

    // treasure
    H = Gm.newGame(12);
    H.chart[0] = [{ type: 'treasure' }];
    const gt = H.gold;
    Gm.act(H, { type: 'go', i: 0 });
    ok(H.screen === 'treasure' && H.gold > gt && has(H, 'gold'), 'a treasure island pays');
    ok(Gm.act(H, { type: 'ok' }) === null && H.screen === 'chart', 'and sails on');

    // dismissing
    H = Gm.newGame(12);
    ok(Gm.act(H, { type: 'dismiss', uid: H.roster[0].id }) === null && H.roster.length === 1, 'a sailor can be let go between battles');
    ok(Gm.act(H, { type: 'dismiss', uid: H.roster[0].id }) !== null, 'but never the last one');
}

// ====================================================================================================== determinism
if (want('opening')) {
    section('opening');
    // The owner: "on the second wave there's no way to avoid getting damaged. The waves should be possible to be
    // fully defeated". The voyage opens on Half Moon Beach (two lanes, one per starting sailor), with gentler waves
    // and one new kind of foe at a time, so the two starting sailors can clear it without losing any of the hoard.
    const G0 = Gm.newGame(77);
    ok(G0.chart[0].length === 1 && G0.chart[0][0].type === 'battle' && G0.chart[0][0].map === 'half_moon', 'the voyage opens with one battle, on Half Moon Beach');
    let early = true, later = new Set();
    for (let s = 1; s <= 30; s++) {
        const G = Gm.newGame(s);
        Gm.act(G, { type: 'go', i: 0 });
        for (const w of G.battle.waves) for (const f of w) if ((ENEMIES[f.id].from || 0) > 0) early = false;
        G.step = 2;
        for (const w of Bat.makeWaves(G, 'battle')) for (const f of w) later.add(f.id);
    }
    ok(early, 'the opening battle has only foes that come from the start (rowboats and cutlass pirates)');
    ok(['shark', 'monkey', 'jelly', 'mermaid'].every((id) => later.has(id)), `by the third step the new foes have joined in (${[...later].join(', ')})`);
    for (const id of Object.keys(ENEMIES)) {
        const E = ENEMIES[id];
        if (E.boss || E.elite || !E.cost) continue;
        for (let s = 1; s <= 10; s++) {
            const G = Gm.newGame(s);
            G.act = E.act; G.step = 0;
            const d = Bat.depth(G);
            if ((E.from || 0) > d && Bat.makeWaves(G, 'battle').some((w) => w.some((f) => f.id === id))) { ok(false, `${id} appears before step ${E.from}`); break; }
        }
    }
    // the two starting sailors, placed by hand on a good tile or a middling one, never hiring, clear every wave
    const useful = (G, c) => {
        const B = G.battle, g = Grid.gridFor(B.map), st = crewStats(G, c), L = [];
        for (let y = 0; y < C.ROWS; y++) for (let x = 0; x < C.COLS; x++) {
            if (!Grid.placeable(g, st.kind, x, y) || Bat.occupied(B, x, y)) continue;
            const sc = Bt.tileScore(g, st, x, y);
            if (sc > 0) L.push({ x, y, sc });
        }
        L.sort((a, b) => b.sc - a.sc);
        // a tile a player might pick: one that covers at least half as much lane as the best one
        return L.filter((t) => t.sc >= L[0].sc * 0.5);
    };
    for (const rank of (process.env.RANKS || '0,0.5,0.99').split(',').map(Number)) {
        let leaks = 0, bad = [];
        for (let s = 1; s <= 30; s++) {
            const G = Gm.newGame(s * 389);
            Gm.act(G, { type: 'go', i: 0 });
            for (const c of G.roster) { const t = useful(G, c)[Math.floor(useful(G, c).length * rank)]; Gm.act(G, { type: 'place', uid: c.id, x: t.x, y: t.y }); }
            const B = G.battle;
            for (let guard = 0; guard < 20 && G.screen === 'battle'; guard++) {
                if (B.timer === null && B.wave < B.waves.length && !B.spawnQ.length && !B.foes.length) Gm.act(G, { type: 'wave' });
                run(G, 30);
            }
            leaks += B.leaks;
            if (B.leaks) bad.push(s * 389);
        }
        ok(leaks === 0, `the two starting sailors (on the ${rank === 0 ? 'best tile' : rank < 0.9 ? 'median good tile' : 'worst good tile'}, no hires, waiting for each wave) clear the opening battle without losing any hoard${bad.length ? ` (leaked on seeds ${bad.join(', ')})` : ''}`);
    }
}

if (want('determinism')) {
    section('determinism');
    const api = { newGame: Gm.newGame, act: Gm.act, step: Gm.step };
    const a = Bt.playVoyage(api, 42), b = Bt.playVoyage(api, 42);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'the same seed and commands give the same voyage');
    const c = Bt.playVoyage(api, 43);
    ok(JSON.stringify(Gm.serialize(a)) !== JSON.stringify(Gm.serialize(c)), 'another seed gives another voyage');

    // a save in the middle of a battle plays on identically
    const G = Gm.newGame(7);
    const bot = Bt.makeBot({ seed: 3 });
    const drive = (g, b, secs) => {
        for (let t = 0; t < secs && !g.over; t += 1 / 30) {
            if (g.screen === 'battle') {
                b.think -= 1 / 30;
                if (b.think <= 0) { let cmd, n = 0; while ((cmd = Bt.botAct(g, b)) && n++ < 12) if (Gm.act(g, cmd)) break; b.think = 0.5; }
                Gm.step(g, 1 / 30);
            } else { const cmd = Bt.botAct(g, b); if (cmd) Gm.act(g, cmd); }
            g.events.length = 0;
        }
    };
    for (let k = 0; k < 200 && !(G.screen === 'battle' && G.battle.foes.length > 3); k++) drive(G, bot, 0.5);
    ok(G.screen === 'battle' && G.battle.foes.length > 0, 'mid-battle with foes on the field');
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b2 = JSON.parse(JSON.stringify(bot));
    drive(G, bot, 120);
    drive(copy, b2, 120);
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

// ====================================================================================================== bot
if (want('bot')) {
    section('bot');
    const rows = [];
    const t0 = Date.now();
    const tally = {};
    const waveTally = (skill, G, leaked, B = G.battle) => {
        if (skill !== 1) return;
        const k = `act${G.act} ${B.kind === 'boss' ? 'boss' : 'battle'}`;
        const t = (tally[k] ||= { n: 0, clean: 0 });
        t.n++; if (!leaked) t.clean++;
    };
    for (const skill of [1, 0]) {
        for (let s = 1; s <= SEEDS; s++) {
            const seed = s * 1013;
            const G = Gm.newGame(seed);
            const bot = Bt.makeBot({ skill, seed: seed * 31 + 7 });
            const dt = 1 / 30;
            let bad = null, guard = 0, curB = null, lw = 0, lastLeaks = 0;
            while (!G.over && guard++ < 400000 && !bad) {
                if (G.screen === 'battle') {
                    // clean waves: how often the captain lets nothing through (the owner wants waves that can be beaten)
                    if (G.battle !== curB) { curB = G.battle; lw = 0; lastLeaks = 0; }
                    if (curB.wave !== lw) { if (lw) waveTally(skill, G, curB.leaks - lastLeaks); lw = curB.wave; lastLeaks = curB.leaks; }
                    bot.think -= dt;
                    if (bot.think <= 0) { let cmd, n = 0; while ((cmd = Bt.botAct(G, bot)) && n++ < 12) if (Gm.act(G, cmd)) break; bot.think = 0.5; }
                    Gm.step(G, dt);
                    const B = G.battle;
                    if (B) {
                        const grid = Grid.gridFor(B.map);
                        for (const f of B.foes) if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || !Number.isFinite(f.hp)) bad = `foe ${f.id} has a non-finite number`;
                        for (const u of B.units) {
                            if (!Number.isFinite(u.x) || !Number.isFinite(u.hp)) bad = 'a crew member has a non-finite number';
                            const kind = crewStats(G, Bat.crewById(G, u.uid)).kind;
                            if (!Grid.placeable(grid, kind, u.tx, u.ty)) bad = `crew on an illegal tile ${u.tx},${u.ty}`;
                        }
                        if (B.foes.length > 400) bad = 'foes pile up';
                    }
                } else {
                    if (curB) { waveTally(skill, G, curB.leaks - lastLeaks, curB); curB = null; }
                    const cmd = Bt.botAct(G, bot);
                    if (!cmd || Gm.act(G, cmd)) bad = `stuck on ${G.screen}`;
                }
                if (G.gold < 0 || G.hoard < 0 || G.hoard > G.hoardMax || G.roster.length > Run.berths(G)) bad = 'a voyage limit broke';
                G.events.length = 0;
            }
            ok(!bad && G.over, `seed ${seed} skill ${skill}: ${bad || (G.won ? 'won' : `lost at act ${G.act} step ${G.step + 1}`)}`);
            rows.push({ seed, skill, won: G.won, act: G.act, step: G.step, score: Run.score(G), crew: G.roster.map((c) => c.type[0] + c.lv).join(' ') });
        }
    }
    const of = (k) => rows.filter((r) => r.skill === k);
    const wins = (k) => of(k).filter((r) => r.won).length;
    const avg = (k) => Math.round(of(k).reduce((a, r) => a + r.score, 0) / SEEDS);
    ok(avg(1) > avg(0), 'a careful captain scores more than a careless one');
    ok(wins(1) >= SEEDS * 0.4, `a careful captain wins at least 40% of voyages (${wins(1)}/${SEEDS})`);
    ok(wins(1) < SEEDS || SEEDS < 8, `but not every one (${wins(1)}/${SEEDS})`);
    ok(wins(0) === 0, 'a careless captain never wins');
    const pct = (k) => (tally[k] ? tally[k].clean / tally[k].n : 1);
    ok(pct('act1 battle') >= 0.9, `a careful captain clears at least 90% of act 1's waves without losing hoard (${Math.round(pct('act1 battle') * 100)}%)`);
    for (const k of Object.keys(tally)) ok(pct(k) >= 0.65, `and at least 65% of every act's waves, bosses included: ${k} ${Math.round(pct(k) * 100)}%`);
    if (process.env.VERBOSE || process.env.TABLE) for (const r of rows) console.log(`  ${r.skill} ${r.seed} ${r.won ? 'WON ' : 'lost'} a${r.act}s${r.step + 1} score ${r.score} | ${r.crew}`);
    console.log(`  clean waves (careful): ${Object.keys(tally).sort().map((k) => `${k} ${Math.round(pct(k) * 100)}%`).join(' · ')}`);
    console.log(`  ${rows.length} voyages in ${((Date.now() - t0) / 1000).toFixed(1)} s · careful ${wins(1)}/${SEEDS} won, score ${avg(1)} · careless ${wins(0)}/${SEEDS}, score ${avg(0)}`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
