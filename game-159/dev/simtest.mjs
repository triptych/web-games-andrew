/**
 * simtest.mjs — headless tests of the simulation in Node. No browser, no build step.
 *
 *   node game-159/dev/simtest.mjs             # everything
 *   ONLY=purity,rules node game-159/dev/simtest.mjs     SEEDS=6  VERBOSE=1
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { newGame, step, serialize, deserialize, segPos } = await imp('js/sim/game.js');
const { makeBot, botInput } = await imp('js/sim/bot.js');
const C = await imp('js/config.js');
const { TOWERS, TOWER_KINDS, towerStats, buildCost, upgradeCost } = await imp('js/sim/data/towers.js');
const { PERKS } = await imp('js/sim/data/perks.js');
const { waveSpec, isBoss } = await imp('js/sim/data/waves.js');
const { W, H, STEP, SLOT_Y, PZ_TOP, MUSH_HP } = C;

const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 4);
const VERBOSE = !!process.env.VERBOSE;
const want = (n) => !ONLY.length || ONLY.includes(n);
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  FAIL', msg); } }
const eq = (a, b, msg) => ok(Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b), `${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
function section(n) { if (VERBOSE || true) console.log(`\n== ${n}`); }
const idle = () => ({ x: 0, y: 0, a: false, cmds: [] });
const run = (G, secs, inp = idle) => { for (let i = 0; i < secs / STEP; i++) { step(G, inp(), STEP); G.events.length = 0; } };
/** a clean wave: no centipede, no queue, no pests, so a test can place exactly what it wants */
function empty(seed = 1) { const G = newGame(seed); G.chains.length = 0; G.queue.length = 0; G.mush.fill(0); G.spawn = { flea: 1e9, spider: 1e9, scorpion: 1e9 }; G.ship.inv = 99; G.queue.push({ t: 1e9, x: 5, dir: 1, hp: 1, speed: 5 }); return G; }
function chainAt(G, cells, dir = 1, hp = 1, speed = 6) {
    const segs = cells.map(([x, y], i) => ({ id: G.nid++, x, y, px: x, py: y, hp, mhp: hp, flash: 0 }));
    const ch = { id: G.nid++, segs, dir, vdir: 1, acc: 0, speed, boss: false, dive: false, slow: 0, poisoned: 0 };
    G.chains.push(ch); return ch;
}

// ------------------------------------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    const bad = [/\bdocument\b/, /\bwindow\b/, /\blocalStorage\b/, /Math\.random/, /Date\.now/, /performance\.now/, /from ['"]three/, /requestAnimationFrame/, /setTimeout/, /new Date/, /from ['"]\.\.\/(view|ui)/, /from ['"]\.\.?\/(audio|save|input|main)/];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const re of bad) ok(!re.test(src), `${f} must not match ${re}`);
    }
}

// ------------------------------------------------------------------------------------------------ data
if (want('data')) {
    section('data');
    for (const k of TOWER_KINDS) {
        const d = TOWERS[k];
        ok(d.cost > 0 && d.up.length === 2 && d.cd > 0 && d.range > 0 && d.dmg > 0, `${k} tower has stats`);
        for (let l = 0; l < 3; l++) { const s = towerStats(k, l); ok(s.dmg >= d.dmg && s.range >= d.range, `${k} lvl ${l} is not weaker`); }
        for (const f of [`assets/models/t-${k}.glb`]) ok(fs.existsSync(path.join(ROOT, f)), `${f} exists`);
    }
    for (const m of ['ship', 'head', 'body', 'mushroom', 'flea', 'spider', 'scorpion']) ok(fs.existsSync(path.join(ROOT, `assets/models/${m}.glb`)), `model ${m}`);
    for (const a of ['title', 'bg', 'teaser-towers', 'teaser-boss', 'teaser-bugs', 'avatar']) ok(fs.existsSync(path.join(ROOT, `assets/art/${a}.webp`)), `art ${a}`);
    for (const a of ['music-title', 'music-battle', 'music-boss', 'music-hiscore', 'sfx-laser', 'sfx-pop', 'sfx-boom', 'sfx-ui', 'sfx-wave', 'voice-insertcoin', 'voice-gameover', 'voice-boss']) ok(fs.existsSync(path.join(ROOT, `assets/audio/${a}.mp3`)), `audio ${a}`);
    for (let n = 1; n <= 40; n++) { const s = waveSpec(n); ok(s.chains[0].len >= 4 && s.speed > 0 && s.hp >= 1, `wave ${n} spec`); eq(s.boss, n % 5 === 0, `wave ${n} boss flag`); }
    ok(Object.keys(PERKS).length >= 8, 'perks');
}

// ------------------------------------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    // a new game
    let G = newGame(7);
    eq(G.wave, 1, 'starts on wave 1'); eq(G.lives, 3, '3 lives'); ok(G.chains.length === 1 && G.chains[0].segs.length >= 8, 'a centipede walks in');
    ok(G.mush.some((m) => m > 0), 'some mushrooms to start'); ok(G.mush.slice(SLOT_Y * W, (SLOT_Y + 1) * W).every((m) => !m), 'the tower line is clear');

    // the centipede turns at a mushroom and drops a row
    G = empty(); const ch = chainAt(G, [[5, 3]], 1, 1, 10); G.mush[3 * W + 6] = MUSH_HP; ch.acc = 0.99;
    G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP);
    eq([ch.segs[0].x, ch.segs[0].y, ch.dir], [5, 4, -1], 'head turns at a mushroom, drops a row and reverses');

    // body follows the head's path
    G = empty(); const c2 = chainAt(G, [[5, 3], [4, 3], [3, 3]], 1, 1, 10); c2.acc = 0.99; G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP); eq(c2.segs.map((s) => [s.x, s.y]), [[6, 3], [5, 3], [4, 3]], 'body segments follow');

    // the wall turns it too, and it can't leave the field
    G = empty(); const c3 = chainAt(G, [[W - 1, 3]], 1, 1, 10); c3.acc = 0.99; G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP); eq([c3.segs[0].x, c3.segs[0].y, c3.dir], [W - 1, 4, -1], 'head turns at the wall');

    // in the player zone it bounces back up, then down again
    G = empty(); const c4 = chainAt(G, [[W - 1, H - 1]], 1, 1, 10); c4.acc = 0.99; c4.vdir = 1; G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP); eq([c4.segs[0].y, c4.vdir], [H - 2, -1], 'bottom row sends it back up');
    G = empty(); const c5 = chainAt(G, [[W - 1, PZ_TOP]], 1, 1, 10); c5.acc = 0.99; c5.vdir = -1; G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP); eq([c5.segs[0].y, c5.vdir], [PZ_TOP + 1, 1], 'top of the player zone turns it down');

    // poison: a head that walks into a poisoned mushroom dives to the bottom
    G = empty(); const c6 = chainAt(G, [[5, 3]], 1, 1, 10); G.mush[3 * W + 6] = MUSH_HP; G.poison[3 * W + 6] = 1; c6.acc = 0.99; G.ship.alive = false; G.ship.respawn = 99;
    step(G, idle(), STEP); ok(c6.dive, 'poisoned mushroom sends it diving');
    for (let i = 0; i < 40; i++) { c6.acc = 0.99; step(G, idle(), STEP); }
    ok(c6.segs[0].y >= PZ_TOP, 'the dive reaches the player zone'); ok(!c6.dive || c6.segs[0].y < H - 1, 'the dive ends at the bottom');

    // shooting the middle splits the chain and leaves a mushroom
    G = empty(); const c7 = chainAt(G, [[6, 12], [5, 12], [4, 12], [3, 12], [2, 12]], 1, 1, 0.01);
    G.ship.x = 4.5; G.ship.y = 22.5; G.ship.inv = 99; G.ship.cd = 0;
    const score0 = G.score;
    for (let i = 0; i < 360 && G.chains.length < 2; i++) step(G, idle(), STEP);
    ok(G.chains.length >= 2 || G.chains.reduce((n, c) => n + c.segs.length, 0) < 5, 'a ship bullet splits the centipede');
    ok(G.mush.some((m) => m > 0), 'a dead segment leaves a mushroom'); ok(G.score > score0, 'killing scores');

    // mushrooms take 4 hits and score 1
    G = empty(); G.mush[10 * W + 4] = MUSH_HP; G.ship.x = 4.5; G.ship.y = 22.5; G.ship.cd = 0;
    const s1 = G.score; run(G, 3);
    eq(G.mush[10 * W + 4], 0, 'a mushroom dies after 4 bullets'); ok(G.score - s1 >= 1, 'a mushroom is worth a point');

    // towers
    G = empty(); G.gold = 1000;
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'blaster' }] }, STEP);
    ok(G.slots[4].tower?.kind === 'blaster', 'a tower can be built'); eq(G.gold, 1000 - buildCost('blaster'), 'building costs gold');
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'rail' }] }, STEP); eq(G.slots[4].tower.kind, 'blaster', 'a slot holds one tower');
    step(G, { ...idle(), cmds: [{ t: 'upgrade', slot: 4 }] }, STEP); eq(G.slots[4].tower.lvl, 1, 'upgrade');
    step(G, { ...idle(), cmds: [{ t: 'upgrade', slot: 4 }, { t: 'upgrade', slot: 4 }] }, STEP); eq(G.slots[4].tower.lvl, 2, 'upgrade twice, no more');
    const g1 = G.gold; step(G, { ...idle(), cmds: [{ t: 'sell', slot: 4 }] }, STEP); ok(G.slots[4].tower === null && G.gold > g1, 'sell refunds');
    G = empty(); G.gold = 5; step(G, { ...idle(), cmds: [{ t: 'build', slot: 0, kind: 'mortar' }] }, STEP); ok(!G.slots[0].tower, 'cannot build without gold');

    for (const kind of TOWER_KINDS) {
        G = empty(); G.gold = 9999; G.ship.alive = false; G.ship.respawn = 999;
        step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind }] }, STEP);
        const c = chainAt(G, [[9, 14], [8, 14], [7, 14]], 1, 5, 0.001);
        const hp0 = c.segs.reduce((n, s) => n + s.hp, 0);
        run(G, 4);
        const hp1 = G.chains.reduce((n, cc) => n + cc.segs.reduce((m, s) => m + s.hp, 0), 0);
        ok(hp1 < hp0, `${kind} tower damages a centipede in range (${hp0} -> ${hp1})`);
    }
    // out of range is out of range
    G = empty(); G.gold = 999; G.ship.alive = false; G.ship.respawn = 999;
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'blaster' }] }, STEP);
    const far = chainAt(G, [[9, 0]], 1, 5, 0.001); run(G, 2); eq(far.segs[0].hp, 5, 'the blaster ignores a target beyond its range');
    // cryo slows
    G = empty(); G.gold = 999; G.ship.alive = false; G.ship.respawn = 999;
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'cryo' }] }, STEP);
    const cs = chainAt(G, [[9, 14]], 1, 50, 6); run(G, 1.2); ok(cs.slow > 0, 'cryo slows the centipede');
    // arc and rail hit more than one
    G = empty(); G.gold = 999; G.ship.alive = false; G.ship.respawn = 999;
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'arc' }] }, STEP);
    const ca = chainAt(G, [[9, 13], [8, 13], [7, 13], [6, 13]], 1, 9, 0.001); run(G, 1.3);
    ok(ca.segs.filter((s) => s.hp < 9).length >= 3, 'the arc jumps between segments');

    // a centipede that walks over a tower wrecks it; repair costs half
    G = empty(); G.gold = 999; G.ship.alive = false; G.ship.respawn = 999;
    step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'blaster' }] }, STEP);
    const cw = chainAt(G, [[8, SLOT_Y]], 1, 1, 10); cw.acc = 0.99; step(G, idle(), STEP);
    ok(G.slots[4].tower.wrecked, 'a centipede wrecks the tower it walks over');
    const gold = G.gold; step(G, { ...idle(), cmds: [{ t: 'build', slot: 4, kind: 'blaster' }] }, STEP);
    ok(!G.slots[4].tower.wrecked && gold - G.gold === Math.ceil(buildCost('blaster') / 2), 'repair is half price');

    // the ship dies, respawns, and the game ends at zero lives
    G = newGame(3); G.chains.length = 0; G.queue.length = 0; const sh = G.ship; sh.inv = 0;
    chainAt(G, [[Math.floor(sh.x), Math.floor(sh.y)]], 1, 5, 0.001);
    step(G, idle(), STEP); eq(G.lives, 2, 'touching a centipede costs a life'); ok(!sh.alive, 'the ship is down');
    G.chains.length = 0; run(G, 2.5); ok(sh.alive && sh.inv > 0, 'the ship respawns with a moment of safety');
    G = newGame(3); G.chains.length = 0; G.queue.length = 0; G.lives = 1; G.ship.inv = 0; chainAt(G, [[Math.floor(G.ship.x), Math.floor(G.ship.y)]], 1, 5, 0.001);
    step(G, idle(), STEP); G.chains.length = 0; run(G, 2.5); eq(G.mode, 'over', 'no lives left: game over');
    // a shield absorbs one hit
    G = newGame(3); G.chains.length = 0; G.queue.length = 0; G.ship.inv = 0; G.ship.shield = 1; chainAt(G, [[Math.floor(G.ship.x), Math.floor(G.ship.y)]], 1, 5, 0.001);
    step(G, idle(), STEP); eq(G.lives, 3, 'a shield absorbs the hit'); eq(G.ship.shield, 0, 'and is used up');

    // smart bomb
    G = newGame(5); G.ship.inv = 99; const b0 = G.bombs; const n0 = G.chains.reduce((n, c) => n + c.segs.length, 0);
    for (const c of G.chains) for (const s of c.segs) { s.y = 6; s.py = 6; s.hp = 1; }
    step(G, { ...idle(), a: true }, STEP); eq(G.bombs, b0 - 1, 'a bomb is spent'); ok(G.chains.reduce((n, c) => n + c.segs.length, 0) < n0, 'and damages the whole screen');

    // clearing the wave: bonus, mushrooms mended, a perk draft, then the next wave
    G = empty(); G.queue.length = 0; G.mush[5 * W + 5] = 1; G.score = 0; step(G, idle(), STEP);
    eq(G.mode, 'between', 'wave clear → between'); eq(G.mush[5 * W + 5], MUSH_HP, 'mushrooms are mended'); ok(G.score > 0, 'wave bonus');
    eq(G.offer.length, 3, 'a three-perk draft'); step(G, { ...idle(), cmds: [{ t: 'nextwave' }] }, STEP); eq(G.mode, 'between', 'cannot skip the draft');
    const pick = G.offer[0]; step(G, { ...idle(), cmds: [{ t: 'perk', id: pick }] }, STEP); ok(G.perks[pick] === 1 && !G.offer, 'a perk is taken');
    step(G, { ...idle(), cmds: [{ t: 'nextwave' }] }, STEP); eq([G.mode, G.wave], ['play', 2], 'next wave starts');
    // bosses
    G = empty(); G.wave = 4; G.queue.length = 0; G.perks = {}; G.offer = null; G.mode = 'between';
    step(G, { ...idle(), cmds: [{ t: 'nextwave' }] }, STEP); eq(G.wave, 5, 'wave 5'); ok(G.bossWave && G.chains[0].boss && G.chains[0].segs[0].hp > 20, 'wave 5 is a boss with a tough head');
    // extra life
    G = empty(); G.score = 11990; const l0 = G.lives; chainAt(G, [[5, 13]], 1, 1, 0.001); G.ship.x = 5.5; G.ship.y = 22.5; G.ship.cd = 0; run(G, 2);
    ok(G.lives > l0 || G.score < 12000, 'an extra life at 12,000');
    // combo
    G = empty(); chainAt(G, [[4, 11], [4, 12], [4, 13], [4, 14]], 1, 1, 0.001); G.ship.x = 4.5; G.ship.y = 22.5; G.ship.cd = 0; run(G, 3);
    ok(G.stats.maxCombo >= 2, 'kills build a combo');
}

// ------------------------------------------------------------------------------------------------ determinism + save
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs, mid) => {
        const G = newGame(seed), bot = makeBot(seed, 0.9); let saved = null;
        for (let i = 0; i < secs / STEP; i++) {
            step(G, botInput(bot, G, STEP), STEP); G.events.length = 0;
            if (mid && i === Math.floor(mid / STEP)) saved = serialize(G);
        }
        return { G, saved };
    };
    const a = play(11, 40), b = play(11, 40), c = play(12, 40);
    eq(serialize(a.G), serialize(b.G), 'same seed, same game'); ok(serialize(a.G) !== serialize(c.G), 'different seed, different game');
    // a save taken mid-run resumes to exactly the same place
    const full = play(21, 40, 15);
    const R = deserialize(full.saved); const bot = makeBot(21, 0.9);
    // the bot is stateful, so replay it up to the save point to line it up
    const G2 = newGame(21); for (let i = 0; i <= Math.floor(15 / STEP); i++) { step(G2, botInput(bot, G2, STEP), STEP); G2.events.length = 0; }
    eq(serialize(R), serialize(G2), 'serialize → deserialize is lossless');
    for (let i = Math.floor(15 / STEP) + 1; i < 40 / STEP; i++) { step(R, botInput(bot, R, STEP), STEP); R.events.length = 0; }
    eq(serialize(R), serialize(full.G), 'a resumed game plays on identically');
    let threw = false; try { deserialize(JSON.stringify({ v: 99 })); } catch { threw = true; } ok(threw, 'an unknown save version is rejected');
    threw = false; try { deserialize('not json'); } catch { threw = true; } ok(threw, 'garbage is rejected');
}

// ------------------------------------------------------------------------------------------------ bot: whole games + invariants
function invariants(G, tag) {
    const bad = [];
    for (const k of ['score', 'gold', 'lives', 'bombs', 't']) if (!Number.isFinite(G[k])) bad.push(`${k} not finite`);
    if (G.lives < 0) bad.push('lives < 0'); if (G.gold < 0) bad.push('gold < 0');
    for (let i = 0; i < G.mush.length; i++) if (!(G.mush[i] >= 0 && G.mush[i] <= MUSH_HP)) { bad.push(`mush[${i}]=${G.mush[i]}`); break; }
    for (let x = 0; x < W; x++) if (G.mush[SLOT_Y * W + x]) { bad.push('mushroom on the tower line'); break; }
    for (const ch of G.chains) {
        if (!ch.segs.length) bad.push('empty chain');
        for (const s of ch.segs) {
            if (!Number.isFinite(s.x + s.y + s.hp)) bad.push('seg not finite');
            if (s.y < 0 || s.y >= H) bad.push(`seg row ${s.y}`);
            if (s.x < -40 || s.x >= W) bad.push(`seg col ${s.x}`);
        }
    }
    const sh = G.ship;
    if (!(sh.x >= C.SHIP.x0 - 1e-6 && sh.x <= C.SHIP.x1 + 1e-6 && sh.y >= C.SHIP.y0 - 1e-6 && sh.y <= C.SHIP.y1 + 1e-6)) bad.push(`ship out of bounds ${sh.x},${sh.y}`);
    for (const s of G.slots) if (s.tower && !TOWERS[s.tower.kind]) bad.push('bad tower');
    return bad.length ? `${tag}: ${bad[0]}` : null;
}

if (want('bot')) {
    section('bot (whole games)');
    const rows = [];
    for (const skill of [1, 0.6, 0.25]) {
        for (let s = 1; s <= SEEDS; s++) {
            const G = newGame(100 + s), bot = makeBot(s, skill);
            let steps = 0, err = null;
            const cap = 60 * 60 / STEP;                       // an hour of play at most
            while (G.mode !== 'over' && steps < cap) {
                step(G, botInput(bot, G, STEP), STEP); G.events.length = 0; steps++;
                if (steps % 240 === 0) { err = invariants(G, `skill ${skill} seed ${s} t=${G.t.toFixed(0)}`); if (err) break; }
            }
            ok(!err, err || 'invariants');
            rows.push({ skill, seed: s, wave: G.wave, score: G.score, mins: +(G.t / 60).toFixed(1), over: G.mode === 'over', kills: G.stats.kills, built: G.stats.built, deaths: G.stats.deaths });
        }
    }
    console.table(rows);
    const mean = (sk, f) => { const r = rows.filter((x) => x.skill === sk); return r.reduce((n, x) => n + x[f], 0) / r.length; };
    console.log(`  mean wave reached: skill 1 → ${mean(1, 'wave').toFixed(1)}, 0.6 → ${mean(0.6, 'wave').toFixed(1)}, 0.25 → ${mean(0.25, 'wave').toFixed(1)}`);
    ok(mean(1, 'wave') >= mean(0.25, 'wave'), 'a better player gets further');
    ok(mean(0.25, 'wave') >= 2, 'even a poor bot clears wave 1'); ok(rows.every((r) => r.over || r.wave >= 10), 'the game ends (or the bot survives to wave 10+)');
    ok(mean(1, 'wave') <= 40, 'the endless game does get hard');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
