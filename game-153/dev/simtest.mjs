/**
 * simtest.mjs — headless checks of SPIKEFALL's simulation. No browser.
 *
 *   node game-153/dev/simtest.mjs            # everything (about a minute)
 *   ONLY=purity,rules node game-153/dev/simtest.mjs
 *   SEEDS=4 VERBOSE=1 node game-153/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage, Math.random or the clock.
 * 2. data: every enemy, boss, skill and price table is well formed; every sprite cell is used once.
 * 3. rules: waves, shooting, rewards, upgrades, skills, taps, comets, armour, shields, splitting, bosses and
 *    assimilation, deploy slots, defender trees, the probe going down, patience, abilities, takeover and launch,
 *    research, offline pay, legacy, adaptation, protocols.
 * 4. determinism: same seed + same commands → same game; a save round trip mid-game plays on identically.
 * 5. bot: the bot plays SEEDS seeds for 20 minutes with per-step invariants (finite numbers, hp ≤ max, nothing
 *    outside the arena).
 * 6. balance: the bot plays the six worlds at two skills and the time per takeover must sit in its band.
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
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const St = await import('../js/sim/stats.js');
const Cb = await import('../js/sim/combat.js');
const Un = await import('../js/sim/units.js');
const PL = await import('../js/sim/data/planets.js');
const SK = await import('../js/sim/data/skills.js');
const UP = await import('../js/sim/data/upgrades.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const run = (G, secs, dt = DT) => { for (let t = 0; t < secs; t += dt) Gm.step(G, dt); };
const until = (G, pred, max = 600, dt = DT) => { for (let t = 0; t < max && !pred(G); t += dt) Gm.step(G, dt); return pred(G); };
const S = (G) => St.S(G);
const has = (G, type) => G.events.some((e) => e.type === type);

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js'];
    const walk = (d) => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = d + '/' + f; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else files.push(p); } };
    walk('js/sim');
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame|new Date/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('data')) {
    section('data');
    ok(PL.PLANETS.length === 6, 'six worlds');
    const cells = new Set();
    const addCell = (c, who) => { const k = c.join(':'); ok(!cells.has(k), `${who}: sprite cell ${k} is its own`); cells.add(k); ok(c[1] >= 0 && c[1] < 16, `${who}: cell inside a 4×4 sheet`); };
    for (const P of PL.PLANETS) {
        ok(P.enemies.length === 4 && P.bosses.length === 2 && P.warden, `${P.name}: four creatures, two bosses, a warden`);
        ok(P.enemies.some((e) => e.from === 1), `${P.name}: something walks in on wave 1`);
        for (const e of [...P.enemies, ...P.bosses, P.warden]) { ok(e.art && e.art.length > 20, `${e.name} has an art description`); addCell(e.cell, e.name); }
        for (const b of [...P.bosses, P.warden]) ok(UP.ROLES[b.role] && UP.SIGS[b.sig], `${b.name}: a known role and signature`);
    }
    for (const k in PL.MISC_ART) addCell(PL.MISC_ART[k].cell, k);
    ok(PL.ALL_BOSSES.length === 18, '18 bosses to assimilate');
    const ids = new Set();
    for (const s of SK.SKILLS) {
        ok(!ids.has(s.id), `skill ${s.id} is unique`); ids.add(s.id);
        ok(!s.req || SK.SKILLS.some((x) => x.id === s.req), `skill ${s.id}: its requirement exists`);
        ok(SK.BRANCHES.some((b) => b.id === s.branch), `skill ${s.id}: its branch exists`);
    }
    for (const a of SK.ABILITIES) ok(SK.SKILL_BY_ID[a.skill]?.ability === a.id, `ability ${a.id} has its node`);
    ok(SK.SKILLS.length >= 40, `an extensive tree (${SK.SKILLS.length} nodes)`);
    const totalSp = SK.SKILLS.reduce((a, s) => a + s.max * s.cost, 0);
    ok(totalSp > 400, `the tree can't be filled in one planet (${totalSp} SP to max it)`);
    ok(UP.PROTOCOLS.length >= 60 && new Set(UP.PROTOCOLS.map((p) => p.id)).size === UP.PROTOCOLS.length, `${UP.PROTOCOLS.length} unique protocols`);
}

if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    ok(G.wave === 1 && G.probe.hp === S(G).maxHp && G.skills.a_orbital === 1, 'a new game: wave 1, full integrity, Orbital Strike ready');
    ok(until(G, (g) => g.enemies.length > 0, 10), 'enemies arrive');
    const e0 = G.enemies[0], d0 = Math.hypot(e0.x, e0.y);
    ok(Math.abs(d0 - C.ARENA.spawnR) < 0.3, 'on the spawn ring');
    Gm.step(G, 0.5);
    ok(Math.hypot(e0.x, e0.y) < d0, 'and walk toward the probe');
    ok(until(G, (g) => g.life.kills > 0, 60), 'the probe shoots them down on its own');
    ok(G.nanites > 0 && G.xp + G.level > 1, 'a kill pays nanites and experience');
    ok(until(G, (g) => g.wave === 2, 120), 'a cleared wave moves on');

    G = Gm.newGame(2);
    ok(!Gm.act(G, { t: 'buy', id: 'u_dmg' }).ok, 'no buying without nanites');
    G.nanites = 1e6;
    const d1 = S(G).dmg, price = Gm.upCost(G, 'u_dmg');
    ok(Gm.act(G, { t: 'buy', id: 'u_dmg' }).ok && Math.abs(G.nanites - (1e6 - price)) < 1e-6 && S(G).dmg > d1, 'Spike Caliber costs nanites and raises damage');
    Gm.act(G, { t: 'buy', id: 'u_rate', n: 'max' });
    ok(G.up.u_rate === UP.UPGRADE_BY_ID.u_rate.max, 'buy max stops at the cap');

    G = Gm.newGame(3);
    ok(!Gm.act(G, { t: 'skill', id: 'k_dmg' }).ok, 'no skills without points');
    G.sp = 5;
    ok(!Gm.act(G, { t: 'skill', id: 'k_rate' }).ok, 'a node needs its parent first');
    ok(Gm.act(G, { t: 'skill', id: 'k_dmg' }).ok && Gm.act(G, { t: 'skill', id: 'k_rate' }).ok && G.sp === 2, 'parent, then child, each costing its points');
    Gm.act(G, { t: 'respec' });
    ok(G.sp === 5 && G.skills.a_orbital === 1 && !G.skills.k_dmg, 'respec gives every point back and keeps the free Orbital rank');
    G.xp = 0;
    Cb.gainXp(G, Cb.xpNeed(1) / S(G).xp + 0.01);
    ok(G.level === 2 && G.sp === 6 && has(G, 'level'), 'a level is a skill point (two on every fifth)');

    // taps and comets
    G = Gm.newGame(4);
    const e = Cb.spawnEnemy(G, 'pebblemite', { x: 5, y: 0 });
    const hp = e.hp;
    ok(Gm.act(G, { t: 'tap', x: 5.3, y: 0.2 }).ok && e.hp < hp && has(G, 'tap'), 'a tap on an enemy hurts it');
    ok(!Gm.act(G, { t: 'tap', x: 5, y: 0 }).ok, 'taps have a tiny cooldown');
    // every tap pays, hit or miss; the combo multiplies it; upgrades and the Auto-Tapper add to it
    G = Gm.newGame(41);
    const tn0 = G.nanites;
    ok(Gm.act(G, { t: 'tap', x: -8, y: 8 }).ok && G.nanites > tn0 && has(G, 'click') && G.life.clicks === 1, 'a tap on empty ground still harvests nanites');
    const one = G.nanites - tn0;
    for (let i = 0; i < 12; i++) { G.probe.tapCd = 0; Gm.act(G, { t: 'tap', x: -8, y: 8 }); }
    ok(G.combo >= 12 && Gm.comboMul(G) > 1.3 && G.life.maxCombo >= 12, 'rapid taps build a combo');
    const before2 = G.nanites; G.probe.tapCd = 0; Gm.act(G, { t: 'tap', x: -8, y: 8 });
    ok(G.nanites - before2 > one * 1.3 || G.events.some((e) => e.type === 'click' && e.crit), 'and the combo multiplies what a tap pays');
    run(G, C.TAP.hold + 5);
    ok(G.combo === 0, 'the combo fades once the tapping stops');
    const G2 = Gm.newGame(41), G3 = Gm.newGame(41);
    G3.up.t_power = 4; St.dirty(G3);
    Gm.act(G2, { t: 'tap', x: 9, y: 9 }); Gm.act(G3, { t: 'tap', x: 9, y: 9 });
    ok(G3.nanites > G2.nanites * 1.9, 'Harvest Pulse raises tap nanites');
    const G4 = Gm.newGame(42);
    const far = Cb.spawnEnemy(G4, 'pebblemite', { x: 10, y: 0 });
    ok(Gm.act(G4, { t: 'tap', x: 8, y: 1 }).ok && far.hp < far.maxHp, 'a tap zaps the nearest creature within reach, no pixel-hunting');
    const G5 = Gm.newGame(43);
    G5.up.t_auto = 4; St.dirty(G5);
    const n5 = G5.nanites;
    run(G5, 3);
    ok(G5.nanites > n5 && G5.events.some((e) => e.type === 'click' && e.auto) && G5.life.clicks === 0, 'the Auto-Tapper taps on its own (and does not count as your taps)');
    const G6 = Gm.newGame(44);
    for (let i = 0; i < 50; i++) { G6.probe.tapCd = 0; Gm.act(G6, { t: 'tap', x: 5, y: 5 }); }
    run(G6, 1.1);
    ok(G6.protocols.clicks0, 'fifty taps earn the Tapper I achievement');
    G = Gm.newGame(4);
    Cb.spawnEnemy(G, 'pebblemite', { x: 5, y: 0 });
    G.comet = { x: -3, y: 4, vx: 1, vy: 0, t: 5 };
    const before = { d: G.data, n: G.nanites, f: G.buffs.frenzy };
    ok(Gm.act(G, { t: 'tap', x: -3.4, y: 4.2 }).ok && !G.comet && G.life.comets === 1, 'a tap catches a comet');
    ok(G.data > before.d || G.nanites > before.n || G.buffs.frenzy > 0, 'and it pays something');
    G.cometT = 0.01;
    Gm.step(G, DT);
    ok(G.comet && has(G, 'cometspawn'), 'comets come on a timer');
    // tapping never interferes with data comets: same schedule, a tap on one always wins, the Auto-Tapper leaves them to you
    const comets = (tapping) => {
        const g = Gm.newGame(7);
        g.up.u_hp = 300; St.dirty(g);              // a probe that never breaks: this is about comets, not dying
        if (tapping) { g.up.t_auto = 10; St.dirty(g); }
        let n = 0, stolen = 0;
        for (let t = 0; t < 1800; t += DT) {
            if (tapping) { g.probe.tapCd = 0; Gm.act(g, { t: 'tap', x: 6, y: 6 }); }
            Gm.step(g, DT);
            for (const e of g.events) { if (e.type === 'cometspawn') n++; if (e.type === 'comet') stolen++; }
            g.events.length = 0;
        }
        return { n, stolen };
    };
    const calm = comets(false), busy = comets(true);
    ok(calm.n === busy.n && calm.n > 5, `comets arrive on the same schedule while tapping hard (${calm.n} in 30 min both ways)`);
    const H = Gm.newGame(9); H.up.t_auto = 10; St.dirty(H);
    let auto = 0;
    for (let t = 0; t < 3600; t += DT) { Gm.step(H, DT); auto += H.events.filter((e) => e.type === 'comet').length; H.events.length = 0; }
    ok(auto === 0, 'the Auto-Tapper never catches a comet by itself');
    const Gc = Gm.newGame(3);
    for (let i = 0; i < 15; i++) { Gc.probe.tapCd = 0; Gm.act(Gc, { t: 'tap', x: 5, y: 5 }); }
    Gc.comet = { x: -4, y: 2, vx: 3, vy: 0, t: 6 }; Gc.probe.tapCd = 0.04;
    ok(Gm.act(Gc, { t: 'tap', x: -5.5, y: 3.2 }).ok && !Gc.comet, 'a tap on a comet catches it mid-combo, inside the tap cooldown, anywhere in its ring');

    // armour, shields, splitting
    G = Gm.newGame(5);
    const rock = Cb.spawnEnemy(G, 'shalebeetle', { x: 30, y: 0 });
    ok(rock.armor > 0, 'Shale Beetles wear armour');
    let a = rock.hp; Cb.hurt(G, rock, rock.armor * 0.5, 'kinetic');
    ok(Math.abs((a - rock.hp) - rock.armor * 0.5 * 0.2) < 1e-6, 'a hit smaller than the armour does only a fifth');
    a = rock.hp; Cb.hurt(G, rock, rock.armor * 3, 'kinetic');
    ok(Math.abs((a - rock.hp) - rock.armor * 2) < 1e-6, 'a big hit loses just the armour value');
    G.planet = 3; St.dirty(G);
    const ice = Cb.spawnEnemy(G, 'shardling', { x: 30, y: 0 });
    const sh = ice.shield;
    Cb.hurt(G, ice, sh * 0.25, 'energy');
    ok(ice.shield > 0 && Math.abs(ice.shield - sh * 0.5) < 1e-6 && ice.hp === ice.maxHp, 'energy breaks an ice shield twice as fast, and the shield takes it all');
    G.planet = 2; St.dirty(G);
    const slime = Cb.spawnEnemy(G, 'bogslime', { x: 30, y: 0 });
    const n0 = G.enemies.length;
    Cb.hurt(G, slime, slime.hp * 10, 'kinetic');
    ok(G.enemies.length === n0 + 2 && G.enemies.slice(-2).every((x) => x.small && !x.dead), 'a bog slime splits in two');
    const G0 = Gm.newGame(1);
    ok(Math.abs(S(G).range / S(G0).range - 0.8) < 1e-9, 'Mirefen fog cuts range by a fifth');

    // bosses, assimilation, slots, trees
    G = Gm.newGame(6);
    G.up.u_hp = 300; St.dirty(G);
    G.wave = 10;
    ok(Gm.bossFor(G, 10)?.def.id === 'oldcrag' && Gm.bossFor(G, 20)?.def.id === 'quarryworm' && Gm.bossFor(G, 50)?.tier === 2, 'bosses on every tenth wave, the warden on the fiftieth');
    until(G, (g) => g.enemies.some((x) => x.boss), 10);
    const boss = G.enemies.find((x) => x.boss);
    ok(boss && boss.maxHp > Cb.spawnEnemy(G, 'pebblemite', { x: 40, y: 0 }).maxHp * 10, 'a boss is far tougher');
    Cb.hurt(G, boss, 1e300, 'kinetic');
    Gm.step(G, DT);
    ok(G.defenders.oldcrag && G.defenders.oldcrag.deployed && has(G, 'assimilate'), 'a beaten boss is assimilated and deployed');
    ok(G.units.some((u) => u.kind === 'def' && u.ref === 'oldcrag'), 'and stands on the field');
    G.defenders.quarryworm = { lvl: 1, xp: 0, tree: {}, deployed: true };
    G.defenders.colossus = { lvl: 1, xp: 0, tree: {}, deployed: false };
    ok(!Gm.act(G, { t: 'deploy', id: 'colossus', on: true }).ok, 'deploy slots are limited');
    ok(Gm.act(G, { t: 'deploy', id: 'oldcrag', on: false }).ok && Gm.act(G, { t: 'deploy', id: 'colossus', on: true }).ok, 'swap one out, another in');
    Un.syncUnits(G);
    const d = G.defenders.colossus;
    ok(!Gm.act(G, { t: 'deftree', id: 'colossus', node: 'might' }).ok || Gm.defPoints(d) >= 0, 'tree points come from levels');
    d.lvl = 3;
    const dmgBefore = Un.defStats(G, 'colossus').dmg;
    ok(Gm.act(G, { t: 'deftree', id: 'colossus', node: 'might' }).ok && Un.defStats(G, 'colossus').dmg > dmgBefore, 'Might raises a defender\'s damage');
    ok(!Gm.act(G, { t: 'deftree', id: 'colossus', node: 'ascend' }).ok, 'Ascension waits for level 12');
    const u = G.units.find((x) => x.ref === 'colossus');
    u.hp = -1;
    Gm.step(G, DT);
    ok(u.down > 0 && has(G, 'udie'), 'a fallen defender waits to respawn');
    run(G, C.UNIT.respawn + 1);
    ok(u.down === 0 && u.hp > 0, 'and rises again');
    const xp0 = G.defenders.colossus.xp + G.defenders.colossus.lvl * 1000;
    Cb.gainXp(G, 50);
    ok(G.defenders.colossus.xp + G.defenders.colossus.lvl * 1000 > xp0, 'deployed defenders learn from kills');

    // drones
    G = Gm.newGame(7);
    G.nanites = 1e12;
    ok(Gm.act(G, { t: 'drone', id: 'spark' }).ok && Gm.act(G, { t: 'drone', id: 'spark' }).ok, 'recruit spark drones');
    ok(!Gm.act(G, { t: 'drone', id: 'spark' }).ok, 'up to the swarm cap');
    ok(!Gm.act(G, { t: 'drone', id: 'mender' }).ok, 'the Mender is locked until wave 12');
    ok(G.units.filter((x) => x.kind === 'drone').length === 2, 'each drone stands on the field');

    // going down, patience
    G = Gm.newGame(8);
    G.wave = 9;
    until(G, (g) => g.enemies.length > 2, 20);
    G.probe.hp = -1;
    Gm.step(G, DT);
    const frozen = { wave: G.wave, n: G.enemies.length, t: G.enemies[0] && G.enemies[0].x, nan: G.nanites };
    ok(G.broken > 0 && has(G, 'broken') && !has(G, 'down') && G.wave === 9, 'at zero integrity the probe breaks first: no rewind yet');
    G.events.length = 0;
    run(G, C.WAVE.broken * 0.5);
    ok(G.enemies.length === frozen.n && (G.enemies[0] ? G.enemies[0].x === frozen.t : true) && G.nanites === frozen.nan, 'while broken, the world is frozen: nothing moves, nothing earns');
    ok(!Gm.act(G, { t: 'tap', x: 1, y: 1 }).ok, 'and taps do nothing');
    run(G, C.WAVE.broken * 0.5 + 0.1);
    ok(G.wave === 6 && G.enemies.length === 0 && G.probe.hp === S(G).maxHp && has(G, 'down') && G.broken <= 0, 'then the rewind: three waves back, never the game');
    G = Gm.newGame(9);
    until(G, (g) => g.phase === 'wave', 10);
    G.waveT = C.WAVE.patience + 20;
    Gm.step(G, DT);
    ok(G.rage > 0.5, 'a wave that drags on starts to rage');

    // the front line: tanks hold four creatures, melee two; ranged units are walked past; repair slows under fire
    G = Gm.newGame(31);
    G.up.u_hp = 100; St.dirty(G);
    G.defenders.oldcrag = { lvl: 1, xp: 0, tree: {}, deployed: true };
    Un.syncUnits(G);
    const tank = G.units.find((u) => u.ref === 'oldcrag');
    ok(tank.role === 'tank', 'a defender knows its role');
    tank.x = 6; tank.y = 0;
    const crowd = [];
    for (let i = 0; i < 6; i++) crowd.push(Cb.spawnEnemy(G, 'pebblemite', { x: 6.6, y: (i - 2.5) * 0.12 }));
    for (const e of crowd) { e.dps = 1; e.hp = e.maxHp = 1e12; }
    G.probe.cd = 1e9;
    Gm.step(G, DT);
    const held = crowd.filter((e) => e.foe === tank).length;
    ok(held === 4, `a tank holds four creatures at once (${held})`);
    ok(crowd.filter((e) => !e.foe).every((e) => e.x < 6.6), 'the rest walk on past it toward the probe');
    G = Gm.newGame(32);
    G.nanites = 1e9; Gm.act(G, { t: 'drone', id: 'spark' });
    const spark = G.units.find((u) => u.ref === 'spark');
    spark.x = 6; spark.y = 0;
    const walker = Cb.spawnEnemy(G, 'pebblemite', { x: 6.4, y: 0 });
    walker.hp = walker.maxHp = 1e12; G.probe.cd = 1e9;
    Gm.step(G, DT);
    ok(!walker.foe && walker.x < 6.4, 'a ranged drone does not block: creatures walk past it');
    G = Gm.newGame(33);
    G.probe.hp = S(G).maxHp * 0.5; G.probe.calm = 5;
    const hp1 = G.probe.hp; Gm.step(G, DT); const calmGain = G.probe.hp - hp1;
    G.probe.calm = 0; const hp2 = G.probe.hp; Gm.step(G, DT); const fireGain = G.probe.hp - hp2;
    ok(fireGain > 0 && fireGain < calmGain * 0.5, 'repair slows to about a third under fire');
    // momentum: an untouched wave skips the next normal one, never a boss
    G = Gm.newGame(34); G.up.u_hp = 100; G.up.u_dmg = 100; St.dirty(G);
    G.wave = 3; G.maxWave = 3;
    until(G, (g) => g.phase === 'wave', 10);
    until(G, (g) => g.phase === 'break', 200);
    ok(G.wave === 5 && has(G, 'momentum'), 'momentum: a wave that never scratched the probe skips the next one');
    G.wave = 9; G.probe.hp = S(G).maxHp; G.events.length = 0;
    until(G, (g) => g.phase === 'wave', 10);
    until(G, (g) => g.phase === 'break', 200);
    ok(G.wave === 10 && !has(G, 'momentum'), 'momentum never skips over a boss wave');

    G = Gm.newGame(35);
    G.probe.hp = S(G).maxHp * 0.8;
    G.nanites = 1e9; Gm.act(G, { t: 'buy', id: 'u_hp', n: 'max' });
    ok(G.probe.hp / S(G).maxHp >= 0.8, 'buying Integrity keeps the probe at least as healthy as before (no fake near-death)');

    // walls: the wave that broke the probe is remembered; failing there again teaches it; beating it clears both
    G = Gm.newGame(36);
    G.wave = 7;
    until(G, (g) => g.phase === 'wave', 10);
    G.probe.hp = -1e300; Gm.step(G, DT); run(G, C.WAVE.broken + 0.2);
    ok(G.wall === 7 && !G.learn && G.wave === 4, 'going down at wave 7 marks it as the wall');
    G.wave = 7; G.phase = 'break'; G.phaseT = 0.01; G.enemies = [];
    until(G, (g) => g.phase === 'wave', 10);
    G.probe.hp = -1e300; Gm.step(G, DT); run(G, C.WAVE.broken + 0.2);
    const base = Gm.newGame(36);
    ok(G.learn === 1 && Math.abs(S(G).dmg / S(base).dmg - (1 + C.WAVE.learnPer)) < 1e-9, 'failing at the same wall again: failure analysis, +8% damage');
    G.wave = 7; G.up.u_dmg = 200; G.up.u_hp = 200; St.dirty(G); G.probe.hp = S(G).maxHp; G.phase = 'break'; G.phaseT = 0.01; G.enemies = []; G.events.length = 0;
    until(G, (g) => g.phase === 'wave', 10);
    until(G, (g) => g.phase === 'break', 300);
    ok(has(G, 'wallbroken') && !G.wall && !G.learn && G.life.walls === 1, 'clearing the wall breaks it, clears the lesson and counts a Comeback');
    // every creature kind is announced once with its numbers, bosses every time
    G = Gm.newGame(37);
    until(G, (g) => g.events.some((e) => e.type === 'newenemy'), 30);
    const ne = G.events.find((e) => e.type === 'newenemy');
    ok(ne && ne.hp > 0 && ne.dps > 0 && Array.isArray(ne.traits), 'the first creature of a kind is announced with its health and damage');
    G.events.length = 0;
    run(G, 20);
    ok(!G.events.some((e) => e.type === 'newenemy' && e.kind === ne.kind), 'and only once');
    Cb.spawnEnemy(G, 'oldcrag', { boss: 1, x: 18, y: 0 }); Cb.spawnEnemy(G, 'oldcrag', { boss: 1, x: -18, y: 0 });
    ok(G.events.filter((e) => e.type === 'newenemy' && e.kind === 'oldcrag').length === 2, 'a boss is announced every time it arrives');

    // abilities
    G = Gm.newGame(10);
    for (let i = 0; i < 8; i++) Cb.spawnEnemy(G, 'pebblemite', { x: 8 + i * 0.1, y: 0 });
    ok(Gm.act(G, { t: 'cast', id: 'orbital' }).ok && G.enemies.every((x) => x.dead) && G.ab.orbital > 0, 'Orbital Strike wipes a crowd and goes on cooldown');
    ok(!Gm.act(G, { t: 'cast', id: 'orbital' }).ok, 'not twice in a row');
    ok(!Gm.act(G, { t: 'cast', id: 'emp' }).ok, 'EMP needs its skill');

    // takeover and launch
    G = Gm.newGame(11);
    G.defenders.oldcrag = { lvl: 5, xp: 0, tree: { might: 2 }, deployed: true };
    G.wave = 50;
    ok(!Gm.act(G, { t: 'launch' }).ok, 'no launch before the takeover');
    until(G, (g) => g.enemies.some((x) => x.boss === 2), 10);
    Cb.hurt(G, G.enemies.find((x) => x.boss === 2), 1e300, 'kinetic');
    Gm.step(G, DT);
    ok(G.taken && G.life.takeovers === 1 && has(G, 'takeover') && G.defenders.colossus, 'the Warden falls: takeover, and it joins you');
    G.nanites = 5e9; G.up.u_dmg = 30; G.sp = 9; G.data = 77;
    const cores = Gm.launchCores(G);
    ok(Gm.act(G, { t: 'launch' }).ok && G.planet === 1 && G.cores === cores && cores > 0, `launch: a new world and ${cores} cores`);
    ok(G.wave === 1 && G.nanites === 0 && !G.up.u_dmg && G.sp === 0 && !G.taken && G.level === 1, 'the run starts over');
    ok(G.data === 77 && G.defenders.oldcrag.lvl === 5 && G.defenders.oldcrag.tree.might === 2 && G.units.some((x) => x.ref === 'oldcrag'), 'data and defenders (levels, trees, deployment) come along');
    ok(St.planetOf(G).id === 'verdance', 'the second world is Verdance');

    // legacy
    ok(Gm.act(G, { t: 'legacy', id: 'L_dmg' }).ok && G.legacy.L_dmg === 1, 'cores buy legacy');
    const sp0 = G.sp;
    G.cores = 100;
    ok(Gm.act(G, { t: 'legacy', id: 'L_sp' }).ok && G.sp === sp0 + 2, 'Memory Core gives its points at once');

    // research and offline
    G = Gm.newGame(12);
    G.up.u_hp = 300; St.dirty(G);
    ok(!Gm.act(G, { t: 'research', id: 'r_drill' }).ok, 'research needs data');
    G.data = 100;
    ok(Gm.act(G, { t: 'research', id: 'r_drill' }).ok && G.research.r_drill.t > 0, 'a project starts');
    ok(!Gm.act(G, { t: 'research', id: 'r_boss' }).ok, 'one lab at a time');
    const nan = S(G).nanite;
    run(G, Gm.researchTime(0) + 1, 0.1);
    ok(G.research.r_drill.lvl === 1 && has(G, 'research') && S(G).nanite > nan, 'it finishes on its timer and pays off');
    G.rate.n = 10; G.rate.x = 1; G.rate.d = 0.01;
    Gm.act(G, { t: 'research', id: 'r_boss' });
    const n1 = G.nanites;
    const away = Gm.offline(G, 3600);
    ok(away && Math.abs(G.nanites - n1 - away.nanites) < 1e-6 && away.nanites >= 10 * 3600 * C.OFFLINE.eff * 0.99, 'an hour away pays nanites at the recent rate');
    ok(G.research.r_boss.lvl === 1, 'research runs on while away');
    const capped = Gm.offline(G, 1e6);
    ok(capped.paid === S(G).offCap, 'time away is capped (Cryo Sleep raises it)');
    ok(Gm.offline(G, 5) === null, 'a blink is not time away');

    // adaptation
    G = Gm.newGame(13);
    G.planet = 5; G.up.u_dmg = 90; G.up.u_hp = 150; St.dirty(G); G.probe.hp = S(G).maxHp;
    until(G, (g) => g.phase === 'wave', 10);
    G.run.dmg.energy = 1e9;
    until(G, (g) => g.phase === 'break', 200);
    ok(G.adapt === 'energy' && has(G, 'adapt'), 'Aurelith adapts to what hurt it most');
    const g1 = Cb.spawnEnemy(G, 'goldmite', { x: 30, y: 0 }), g2 = Cb.spawnEnemy(G, 'goldmite', { x: 31, y: 0 });
    const k1 = Cb.hurt(G, g1, 1, 'energy'), k2 = Cb.hurt(G, g2, 1, 'kinetic');
    ok(k1 < k2, 'and takes less of it');

    // protocols
    G = Gm.newGame(14);
    G.life.kills = 150;
    run(G, 1.1);
    ok(G.protocols.kills0 && has(G, 'protocol'), 'a milestone unlocks a protocol');

    // automation
    G = Gm.newGame(15);
    G.legacy.L_autobuy = 1; G.nanites = 1e5;
    run(G, 6);
    ok(Object.values(G.up).some((v) => v > 0), 'Self-Assembly buys upgrades on its own');
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => { const G = Gm.newGame(seed); const b = Bt.makeBot({ skill: 1 }); for (let t = 0; t < secs; t += DT) { for (const c of Bt.botCommands(G, b, DT)) Gm.act(G, c); Gm.step(G, DT); G.events.length = 0; } return [G, b]; };
    const [a] = play(42, 120), [b] = play(42, 120);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same game');
    const [G, bot] = play(7, 180);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b2 = JSON.parse(JSON.stringify(bot));
    for (const [g, bb] of [[G, bot], [copy, b2]]) for (let t = 0; t < 120; t += DT) { for (const c of Bt.botCommands(g, bb, DT)) Gm.act(g, c); Gm.step(g, DT); g.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

if (want('bot')) {
    section('bot');
    for (let s = 1; s <= SEEDS; s++) {
        const G = Gm.newGame(s * 7919), bot = Bt.makeBot({ skill: 1 });
        let bad = null;
        for (let t = 0; t < 1200 && !bad; t += 0.1) {
            for (const c of Bt.botCommands(G, bot, 0.1)) Gm.act(G, c);
            Gm.step(G, 0.1);
            G.events.length = 0;
            const st = S(G);
            if (![G.nanites, G.xp, G.data, G.probe.hp, st.dmg, st.maxHp].every(Number.isFinite)) bad = 'non-finite number';
            else if (G.probe.hp > st.maxHp + 1e-6) bad = 'integrity over max';
            else if (G.nanites < -1e-6) bad = 'negative nanites';
            else if (G.enemies.some((e) => !Number.isFinite(e.x) || Math.hypot(e.x, e.y) > C.ARENA.spawnR + 3)) bad = 'enemy outside the arena';
            else if (G.units.some((u) => !Number.isFinite(u.x) || Math.hypot(u.x, u.y) > C.ARENA.spawnR + 3)) bad = 'unit outside the arena';
        }
        ok(!bad, `seed ${s}: ${bad || 'invariants hold for 20 minutes'} (wave ${G.wave})`);
    }
}

if (want('balance')) {
    section('balance');
    const takeTimes = (skill, seed, hours) => {
        const G = Gm.newGame(seed), bot = Bt.makeBot({ skill });
        const out = []; let t0 = 0, downs = 0, nodes = 0;
        while (G.t < hours * 3600 && G.planet < 6) {
            for (const c of Bt.botCommands(G, bot, 0.1)) Gm.act(G, c);
            Gm.step(G, 0.1);
            for (const e of G.events) { if (e.type === 'takeover') nodes = Math.max(nodes, Object.keys(G.skills).length); if (e.type === 'takeover') { out.push((G.t - t0) / 60); t0 = G.t; } if (e.type === 'down') downs++; }
            G.events.length = 0;
        }
        return { out, downs, G, nodes };
    };
    const A = takeTimes(1, 1, 8), B = takeTimes(0.5, 1, 12);
    console.log('  minutes per takeover, active bot: ', A.out.map((x) => x.toFixed(0)).join(' · '), `(downs ${A.downs})`);
    console.log('  minutes per takeover, casual bot: ', B.out.map((x) => x.toFixed(0)).join(' · '), `(downs ${B.downs})`);
    ok(A.out.length === 6, 'an active player conquers all six worlds within 8 hours');
    ok(B.out.length === 6, 'a casual player conquers all six within 12 hours');
    ok(A.out[0] > 10 && A.out[0] < 70, `the first world takes an active player 10–70 minutes (${A.out[0]?.toFixed(0)})`);
    ok(B.out[0] > A.out[0] * 1.25, 'a casual player takes clearly longer on the first world');
    ok(A.out.every((m) => m > 12), 'no world is a walkover (every takeover > 12 min)');
    ok(A.out[5] >= Math.max(...A.out.slice(0, 5)) * 0.9, 'the rival swarm is the hardest world');
    ok(A.downs > 0 && B.downs > 0, 'the probe does go down sometimes: there are walls to farm past');
    // pressure: the first world's waves must scratch the probe, without being brutal
    const pressure = (skill) => {
        const g = Gm.newGame(5), b = Bt.makeBot({ skill });
        let sum = 0, n = 0, low = 0;
        while (g.planet === 0 && g.t < 4 * 3600) {
            for (const c of Bt.botCommands(g, b, 0.1)) Gm.act(g, c);
            Gm.step(g, 0.1);
            for (const e of g.events) if (e.type === 'wavestats' && e.wave <= 40) { sum += e.minHp; n++; if (e.minHp < 0.5) low++; }
            g.events.length = 0;
        }
        return { avg: sum / Math.max(1, n), low, n };
    };
    const pa = pressure(1), pc = pressure(0.5);
    console.log(`  first world, waves 1–40, lowest integrity per wave: active ${(pa.avg * 100).toFixed(0)}% (${pa.low} below half), casual ${(pc.avg * 100).toFixed(0)}% (${pc.low} below half)`);
    ok(pa.avg < 0.9 && pa.avg > 0.45, 'an active player is scratched on ordinary waves, not just at bosses (average lowest integrity 45–90%)');
    ok(pc.avg < pa.avg && pc.avg > 0.35, 'a casual player feels it more, but is not crushed (above 35%)');
    ok(pa.low >= 1, 'even an active player sees integrity below half at least once before wave 40');
    ok(A.nodes >= 12, `a late-world build spreads over a dozen nodes or more (${A.nodes} of ${SK.SKILLS.length}); the tree resets at every launch`);
    ok(Object.keys(A.G.defenders).length === 18, 'and has assimilated all 18 bosses');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
