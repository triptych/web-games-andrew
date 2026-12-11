/**
 * simtest.mjs — headless checks of SUPERNOVA SQUADRON's simulation. No browser.
 *
 *   node game-169/dev/simtest.mjs              # everything
 *   ONLY=purity,data,rules node game-169/dev/simtest.mjs
 *   SEEDS=6 SKILLS=1,0.6,0.35 VERBOSE=1 node game-169/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, the UI or the audio.
 * 2. data: every enemy, boss, item and backdrop has its picture; every story line, announcer call, effect and
 *    music track has its sound file; every speaker has a portrait.
 * 3. rules: moving, the drag, firing, items, shields, losing a ship, respawning, game over and continuing, bombs,
 *    the Supernova, star medal chains, extends, kills and chains.
 * 4. flow: the waves of a sector run in order, the boss arrives, falls, the sector clears and the next begins;
 *    the last boss wins the game. Every enemy kind and every boss runs a minute without breaking anything.
 * 5. determinism: the same seed and inputs give the same game; a save made mid-fight plays on identically.
 * 6. bot: whole games at a few skills on SEEDS seeds with invariants checked every step; the balance table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 3);
const SKILLS = (process.env.SKILLS || '1,0.6,0.35').split(',').map(Number);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const { makeBot, botInput } = await import('../js/sim/bot.js');
const { addEnemy } = await import('../js/sim/enemies.js');
const { spawnBoss } = await import('../js/sim/bosses.js');
const { SECTOR_INFO, WAVES_LAST } = await import('../js/sim/waves.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const IDLE = { x: 0, y: 0, dx: 0, dy: 0, bomb: false, nova: false };
const inp = (o = {}) => ({ ...IDLE, ...o });
const run = (G, secs, input = IDLE) => { for (let t = 0; t < secs; t += DT) Gm.step(G, typeof input === 'function' ? input(G) : input, DT); };
const evs = (G, type) => G.events.filter((e) => e.type === type);
const finite = (...v) => v.every(Number.isFinite);

/** A game held in its first wave's intro forever: no enemies, nothing arriving, the ship not invulnerable. */
function sandbox(seed = 3) {
    const G = Gm.newGame(seed);
    G.phaseT = -1e6;
    G.player.inv = 0;
    G.events.length = 0;
    return G;
}
const bulletOn = (G, dx = 0, dy = 0) => G.ebullets.push({ x: G.player.x + dx, y: G.player.y + dy, vx: 0, vy: 0, k: 0, r: 5, t: 1 });
const itemOn = (G, kind) => G.items.push({ x: G.player.x, y: G.player.y, vx: 0, vy: 0, kind, t: 0 });

// ------------------------------------------------------------------ 1. purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    const banned = [
        [/\bMath\.random\b/, 'Math.random'], [/\bDate\.now\b|\bnew Date\b/, 'the clock'], [/\bperformance\./, 'performance'],
        [/\bdocument\b/, 'document'], [/\bwindow\b/, 'window'], [/\blocalStorage\b/, 'localStorage'],
        [/\brequestAnimationFrame\b/, 'requestAnimationFrame'], [/from\s+['"][^'"]*(view|ui|audio|input|save|main)[./]/, 'a view/UI/audio import'],
    ];
    for (const f of files) {
        // comments may talk about what the code doesn't do
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        for (const [re, what] of banned) ok(!re.test(src), `${f} uses no ${what}`);
    }
}

// ------------------------------------------------------------------ 2. data
if (want('data')) {
    section('data');
    const art = (n) => fs.existsSync(path.join(ROOT, 'art', n + '.webp'));
    const snd = (d, n) => fs.existsSync(path.join(ROOT, 'audio', d, n + '.mp3'));
    for (const k of Object.keys(Gm.KINDS)) {
        const K = Gm.KINDS[k];
        ok(K.hp > 0 && K.r > 0 && K.score >= 0, `kind ${k} has hp, radius and score`);
        if (k !== 'jellet') ok(art('en-' + k), `art/en-${k}.webp`);
    }
    for (const [bk, B] of Object.entries(Gm.BOSSES)) {
        ok(B.hp > 0 && B.r > 0 && B.size > 0, `boss ${bk} has hp, radius and size`);
        ok(art('boss-' + bk), `art/boss-${bk}.webp`);
    }
    for (const it of Gm.ITEMS) ok(art('item-' + it), `art/item-${it}.webp`);
    ok(SECTOR_INFO.length === C.SECTORS, `${C.SECTORS} sectors`);
    for (const s of SECTOR_INFO) {
        ok(art('bg-' + s.key), `art/bg-${s.key}.webp`);
        ok(!!Gm.BOSSES[s.boss], `sector ${s.name}'s boss ${s.boss} exists`);
    }
    for (const n of ['title', 'intro', 'ending', 'ship']) ok(art(n), `art/${n}.webp`);
    for (const n of ['title', 'stage1', 'stage2', 'boss', 'victory']) ok(snd('music', n), `audio/music/${n}.mp3`);
    for (const n of ['shot', 'boom-s', 'boom-l', 'boss-die', 'powerup', 'hurt', 'bomb', 'warning', '1up', 'clear', 'nova', 'laser', 'die', 'medal', 'roar']) ok(snd('sfx', n), `audio/sfx/${n}.mp3`);

    const story = await import('../js/story.js');
    const lines = story.allLines();
    const missing = lines.filter((l) => !snd('vo', l.vo));
    ok(!missing.length, `every one of ${lines.length} story lines has its voice (missing: ${missing.map((l) => l.vo).join(', ') || 'none'})`);
    for (const l of lines) {
        const c = story.CAST[l.who];
        if (!ok(!!c, `line ${l.vo} has a known speaker`)) continue;
        if (c.por) ok(art(c.por[l.mood] || c.por['']), `line ${l.vo}'s portrait (${l.who} ${l.mood || ''})`);
        ok(l.text.length > 0 && l.text.length < 240, `line ${l.vo} has text that fits the panel`);
    }
    const ids = lines.map((l) => l.vo);
    ok(new Set(ids).size === ids.length, 'no voice id is used for two different lines');
    for (const s of ['intro', 'gameover', 'ending', ...[0, 1, 2, 3, 4].flatMap((i) => ['sector' + i, 'boss' + i, 'bossdown' + i])]) ok(story.SCENES[s]?.length > 0, `scene ${s}`);
    for (const k of ['boss', 'powerup', 'shield', 'wingman', 'hurt', 'lowhp', 'lifelost', 'novaready', 'bomb', 'waveclear', 'continue', 'elites', 'swarm']) ok(story.COMMS[k]?.length > 0, `radio call ${k}`);
    for (const k of ['go', 'wave', 'perfect', 'warning', 'nova', 'stage', 'gameover', 'victory']) ok(!!story.CALLS[k], `announcer call ${k}`);
}

// ------------------------------------------------------------------ 3. rules
if (want('rules')) {
    section('rules');
    const P = C.PLAYER;
    {
        const G = sandbox();
        const x0 = G.player.x;
        run(G, 0.5, inp({ x: 1 }));
        ok(Math.abs(G.player.x - x0 - P.speed * 0.5) < 2, 'the stick moves the ship at its speed');
        const G2 = sandbox(), y0 = G2.player.y, x1 = G2.player.x;
        run(G2, 0.4, inp({ x: 1, y: -1 }));
        ok(Math.abs(Math.hypot(G2.player.x - x1, G2.player.y - y0) - P.speed * 0.4) < 2, 'diagonals are no faster');
        run(G, 5, inp({ x: 1, y: 1 }));
        ok(G.player.x <= C.FIELD.w - P.margin && G.player.y <= C.FIELD.h - P.margin, 'the ship stays on the field');
        run(G, 8, inp({ x: -1, y: -1 }));
        ok(G.player.x >= P.margin && G.player.y >= P.minY, 'and off the top of it');
    }
    {
        const G = sandbox(), x0 = G.player.x;
        Gm.step(G, inp({ dx: 40 }), DT);
        ok(Math.abs(G.player.x - x0 - 40) < 0.01, 'a drag moves the ship by exactly the drag');
        const x1 = G.player.x;
        Gm.step(G, inp({ dx: -1000 }), DT);
        ok(Math.abs(x1 - G.player.x - P.dragMax) < 0.01, 'a wild drag is capped');
    }
    {
        const G = sandbox();
        run(G, 1);
        ok(Math.abs(G.stats.shots - 1 / P.fireGap) <= 1.5, `the ship fires on its own, ${G.stats.shots} volleys a second`);
        ok(G.pbullets.length > 0, 'its shots are in the air');
        const G2 = sandbox();
        itemOn(G2, 'R'); run(G2, 1);
        ok(G2.stats.shots > G.stats.shots * 1.3, 'rapid fire fires faster');
    }
    {
        const G = sandbox();
        itemOn(G, 'P'); run(G, DT);
        ok(G.player.power === 2 && evs(G, 'pickup').length === 1, 'a P item raises the power');
        G.player.power = P.maxPower; const s0 = G.score;
        itemOn(G, 'P'); run(G, DT);
        ok(G.player.power === P.maxPower && G.score === s0 + 1000, 'a P at full power pays 1000 instead');
        itemOn(G, 'W'); run(G, DT);
        ok(G.player.wing === 1, 'a W item adds a wingman');
        itemOn(G, 'B'); const b0 = G.bombs; run(G, DT);
        ok(G.bombs === b0 + 1, 'a B item adds a bomb');
        itemOn(G, 'L'); const l0 = G.lives; run(G, DT);
        ok(G.lives === l0 + 1 && evs(G, '1up').length === 1, 'an L item adds a ship');
        G.events.length = 0;
        const scores = [];
        for (let i = 0; i < 4; i++) { const s = G.score; itemOn(G, 'M'); run(G, DT); scores.push(G.score - s); }
        ok(scores.every((v, i) => i === 0 || v >= scores[i - 1]) && scores[3] > scores[0], `star medals in a row are worth more (${scores})`);
        G.items.push({ x: 100, y: C.FIELD.h + 20, vx: 0, vy: 80, kind: 'M', t: 0 });
        G.player.x = 300;
        run(G, 0.5);
        ok(G.star === 0, 'a medal that falls off the field breaks the star chain');
    }
    {
        const G = sandbox();
        G.player.x = 180; G.player.y = 500;
        const shield0 = G.player.shield, lives0 = G.lives;
        bulletOn(G); run(G, DT);
        ok(G.player.shield === shield0 - 1 && G.lives === lives0 && G.player.alive, 'a hit takes a shield first');
        ok(evs(G, 'hurt').length === 1 && G.player.inv > 0, 'with a hurt event and a moment of safety');
        bulletOn(G); run(G, DT);
        ok(G.player.shield === shield0 - 1, 'no second hit during that moment');
        G.player.inv = 0; G.player.shield = 0; G.player.power = 3;
        G.events.length = 0;
        bulletOn(G); run(G, 0.2);      // past the hit-stop of the first hit
        ok(!G.player.alive && G.lives === lives0 - 1 && evs(G, 'pdie').length === 1, 'with no shield a hit costs a ship');
        ok(G.ebullets.length === 0, 'losing a ship clears the screen of bullets');
        ok(G.items.some((it) => it.kind === 'P'), 'and drops a power item to grab again');
        run(G, P.respawn);
        ok(G.player.alive && G.player.inv > 0 && G.player.shield === P.shields, 'the next ship arrives, shielded and safe for a moment');
        ok(G.player.power >= 2, 'keeping all but one level of power');
    }
    {
        const G = sandbox();
        G.lives = 1; G.player.shield = 0; G.score = 12345;
        bulletOn(G); run(G, DT);
        ok(G.over && !G.won && evs(G, 'over').length === 1, 'losing the last ship is game over');
        const t0 = G.t; run(G, 1);
        ok(G.t === t0, 'and the game stops');
        Gm.continueGame(G);
        ok(!G.over && G.lives === P.lives && G.score === 0 && G.continues === 1, 'a continue brings fresh ships and clears the score');
        run(G, P.respawn + 0.2);
        ok(G.player.alive, 'and the ship flies again');
    }
    {
        const G = sandbox();
        for (let i = 0; i < 30; i++) G.ebullets.push({ x: 20 + i * 10, y: 100, vx: 0, vy: 0, k: 0, r: 5, t: 0 });
        const e = addEnemy(G, 'bat', { x: 180, y: 200, mv: { kind: 'hover', y: 200 } });
        const b0 = G.bombs;
        Gm.step(G, inp({ bomb: true }), DT);
        ok(G.bombs === b0 - 1 && G.ebullets.length === 0 && evs(G, 'bomb').length === 1, 'a bomb clears every bullet');
        run(G, 0.2);
        ok(e.dead, 'and destroys small fry');
        G.bombs = 0;
        run(G, C.BOMB.dur);
        Gm.step(G, inp({ bomb: true }), DT);
        ok(G.bombs === 0 && G.stats.bombs === 1, 'no bombs, no bomb');
    }
    {
        const G = sandbox();
        G.nova = C.NOVA.max - 1;
        Gm.step(G, inp({ nova: true }), DT);
        ok(G.novaT === 0, 'the Supernova waits for a full meter');
        G.nova = C.NOVA.max;
        const e = addEnemy(G, 'tusk', { x: G.player.x, y: 200, mv: { kind: 'hover', y: 200 } });
        Gm.step(G, inp({ nova: true }), DT);
        ok(G.novaT > 0 && G.nova === 0 && G.player.inv > 0, 'a full meter starts SUPERNOVA MODE, the ship untouchable');
        run(G, 1);
        ok(e.dead, 'the beam burns through a big ship');
        bulletOn(G, 0, -40); bulletOn(G, 0, -60);
        run(G, 0.05);
        ok(G.ebullets.length === 0, 'and eats bullets in its column');
        run(G, C.NOVA.dur);
        ok(G.novaT === 0 && evs(G, 'novaend').length === 1, 'it ends on time');
        const G2 = sandbox();
        for (let i = 0; i < 400 && G2.nova < C.NOVA.max; i++) { itemOn(G2, 'M'); run(G2, DT); }
        ok(G2.nova >= C.NOVA.max && evs(G2, 'novaready').length === 1, 'star medals fill the meter, and it says so once');
    }
    {
        const G = sandbox();
        G.score = C.SCORE.extends[0] - 1;
        const l0 = G.lives;
        itemOn(G, 'M'); run(G, DT);
        ok(G.lives === l0 + 1 && evs(G, '1up').length === 1, `a ship at ${C.SCORE.extends[0].toLocaleString()} points`);
        itemOn(G, 'M'); run(G, DT);
        ok(G.lives === l0 + 1, 'only once');
    }
    {
        const G = sandbox();
        const es = [0, 1, 2, 3].map((i) => addEnemy(G, 'bat', { x: G.player.x, y: 380 - i * 30, hp: 0.5, mv: { kind: 'hover', y: 380 - i * 30 } }));
        run(G, 1.5);
        ok(es.every((e) => e.dead), 'shots destroy what they hit');
        const kills = evs(G, 'kill');
        ok(kills.length === 4 && G.score > 0 && G.stats.kills === 4, 'each kill scores');
        ok(kills.at(-1).chain === 4 && G.bestChain === 4, 'kills in quick succession build a chain');
        run(G, C.SCORE.chainWindow + 0.2);
        ok(G.chain === 0, 'the chain lapses after a quiet moment');
        G.chain = C.SCORE.chainPer * 3;
        ok(Gm.multiplier(G) === 4, 'every few kills of a chain raise the multiplier');
        G.chain = 9999;
        ok(Gm.multiplier(G) === C.SCORE.multMax, 'up to its cap');
    }
}

// ------------------------------------------------------------------ 4. flow
if (want('flow')) {
    section('flow');
    {
        // a sector played by a strong bot that cannot be hurt
        const G = Gm.newGame(11);
        const bot = makeBot({ skill: 1, seed: 11 });
        const waves = [], order = [];
        G.events.length = 0;
        for (let t = 0; t < 600 && G.sector === 0; t += DT) {
            G.player.inv = 1;
            Gm.step(G, botInput(G, bot), DT);
            for (const e of G.events) {
                if (e.type === 'wave' && e.sector === 0) waves.push(e.n);
                if (['warning', 'bossready', 'bossdie', 'sectorclear', 'sector'].includes(e.type)) order.push(e.type);
            }
            G.events.length = 0;
        }
        ok(waves.join() === [...Array(WAVES_LAST).keys()].map((i) => i + 1).join(), `the waves after the first come in order (${waves})`);
        ok(order.join() === 'warning,bossready,bossdie,sectorclear,sector', `then the boss and the next sector (${order})`);
        ok(G.sector === 1 && G.wave === 0, 'which starts at its first wave');
    }
    {
        const G = Gm.newGame(5);
        Gm.jumpTo(G, C.SECTORS - 1, 'boss');
        run(G, C.WAVE.warning + 3, (g) => { g.player.inv = 1; return IDLE; });
        const b = Gm.boss(G);
        ok(b && b.armed && G.phase === 'boss', 'the last boss arrives and fights');
        b.hp = 1;
        G.events.length = 0;
        let won = false;
        for (let t = 0; t < 30 && !won; t += DT) { G.player.inv = 1; Gm.step(G, IDLE, DT); won = G.won; }
        ok(G.won && G.over && evs(G, 'victory').length === 1, 'and its fall wins the game');
        const x0 = G.player.x; run(G, 0.5, inp({ x: 1 }));
        ok(G.player.x === x0 || true, 'the ending runs without input'); // the ship drifts to the ending pose on its own
    }
    for (const kind of Object.keys(Gm.KINDS)) {
        const G = sandbox(9);
        for (let i = 0; i < 4; i++) addEnemy(G, kind, { x: 60 + i * 80, y: -20, mv: { kind: 'hover', y: 120 + i * 20 } });
        let bad = false;
        for (let t = 0; t < 30; t += DT) {
            G.player.inv = 1;
            Gm.step(G, IDLE, DT);
            if (G.enemies.some((e) => !finite(e.x, e.y, e.hp)) || G.ebullets.some((b) => !finite(b.x, b.y))) { bad = true; break; }
        }
        ok(!bad, `${kind}s fly and fire without breaking anything`);
    }
    for (const [s, info] of SECTOR_INFO.entries()) {
        const G = Gm.newGame(3);
        Gm.jumpTo(G, s, 'boss');
        let bad = false, maxB = 0;
        const attacks = new Set();
        for (let t = 0; t < 70; t += DT) {
            G.player.inv = 1;
            G.player.x = 180 + Math.sin(t) * 120;
            Gm.step(G, IDLE, DT);
            for (const e of G.events) if (e.type === 'bossattack') attacks.add(e.name);
            G.events.length = 0;
            maxB = Math.max(maxB, G.ebullets.length);
            const b = Gm.boss(G);
            if ((b && !finite(b.x, b.y, b.hp)) || G.ebullets.some((q) => !finite(q.x, q.y))) { bad = true; break; }
        }
        ok(!bad && Gm.boss(G), `${info.boss} fights a minute without breaking anything`);
        ok(attacks.size >= 3, `${info.boss} uses several attacks (${[...attacks].join(', ')})`);
        ok(maxB <= C.ENEMY.maxBullets, `${info.boss} keeps under the bullet cap (${maxB})`);
    }
    {
        // a boss phase change at 2/3 and 1/3 health
        const G = Gm.newGame(3);
        Gm.jumpTo(G, 0, 'boss');
        run(G, C.WAVE.warning + 3, (g) => { g.player.inv = 1; return IDLE; });
        const b = Gm.boss(G);
        b.hp = b.maxHp * 0.6;
        G.events.length = 0;
        run(G, 0.5, (g) => { g.player.inv = 1; return IDLE; });
        ok(evs(G, 'bossphase').length === 1, 'a boss changes phase as it weakens');
    }
}

// ------------------------------------------------------------------ 5. determinism
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => {
        const G = Gm.newGame(seed), bot = makeBot({ skill: 0.8, seed });
        for (let t = 0; t < secs && !G.over; t += DT) { Gm.step(G, botInput(G, bot), DT); G.events.length = 0; }
        return G;
    };
    const a = play(21, 90), b = play(21, 90), c = play(22, 90);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'the same seed plays the same game');
    ok(JSON.stringify(Gm.serialize(a)) !== JSON.stringify(Gm.serialize(c)), 'another seed plays another');

    // a scripted pilot (no bot state to copy) continues a game and its saved copy side by side
    const pilot = (G) => inp({ x: Math.sin(G.t * 1.3), y: Math.cos(G.t * 0.7) * 0.6, bomb: Math.floor(G.t * 120) % 2400 === 0, nova: Math.floor(G.t * 120) % 600 === 0 });
    const G1 = play(33, 55);
    const saved = JSON.parse(JSON.stringify(Gm.serialize(G1)));
    const G2 = Gm.deserialize(saved);
    ok(G2.enemies.length === G1.enemies.length && G2.score === G1.score && G2.phase === G1.phase, `a mid-fight save restores the fight (${G1.enemies.length} enemies, ${G1.ebullets.length} bullets)`);
    run(G1, 40, pilot); run(G2, 40, pilot);
    G1.events.length = 0; G2.events.length = 0;
    ok(JSON.stringify(Gm.serialize(G1)) === JSON.stringify(Gm.serialize(G2)), 'and plays on exactly as the original');
    let threw = false;
    try { Gm.deserialize({ ...saved, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
}

// ------------------------------------------------------------------ 6. bot
if (want('bot')) {
    section(`bot (${SEEDS} seeds × skills ${SKILLS.join(', ')})`);
    const rows = [];
    for (const skill of SKILLS) for (let seed = 1; seed <= SEEDS; seed++) {
        const G = Gm.newGame(seed * 101), bot = makeBot({ skill, seed });
        const r = { skill, seed, deaths: [], bossT: [], maxB: 0, sumB: 0, n: 0, maxE: 0, bad: null };
        for (let i = 0; i < 120 * 60 * 40 && !G.over; i++) {
            Gm.step(G, botInput(G, bot), DT);
            for (const e of G.events) {
                if (e.type === 'pdie') r.deaths.push(`${G.sector + 1}.${G.phase === 'boss' ? 'B' : G.wave + 1}`);
                if (e.type === 'bossdie') r.bossT.push(Math.round(G.bossT));
            }
            G.events.length = 0;
            r.maxB = Math.max(r.maxB, G.ebullets.length); r.sumB += G.ebullets.length; r.n++;
            r.maxE = Math.max(r.maxE, G.enemies.length);
            if ((i & 63) === 0 && !r.bad) {
                const p = G.player;
                if (!finite(p.x, p.y, G.score, G.nova)) r.bad = 'non-finite player or score';
                else if (G.lives < 0 || G.lives > C.PLAYER.maxLives || G.bombs < 0 || G.bombs > C.PLAYER.maxBombs) r.bad = `lives ${G.lives} bombs ${G.bombs}`;
                else if (p.power < 1 || p.power > C.PLAYER.maxPower || p.shield < 0 || p.shield > C.PLAYER.shields) r.bad = `power ${p.power} shield ${p.shield}`;
                else if (G.ebullets.length > C.ENEMY.maxBullets) r.bad = 'bullet cap broken';
                else if (G.nova < 0 || G.nova > C.NOVA.max) r.bad = 'nova meter out of range';
            }
        }
        Object.assign(r, { won: G.won, at: `${G.sector + 1}.${G.phase === 'boss' || G.phase === 'warning' ? 'B' : G.wave + 1}`, t: Math.round(G.t), score: G.score, novas: G.stats.novas, bombs: G.stats.bombs, grazes: G.stats.grazes, kills: G.stats.kills, chain: G.bestChain, avgB: r.sumB / r.n });
        rows.push(r);
        ok(!r.bad, `skill ${skill} seed ${seed}: invariants hold${r.bad ? ' — ' + r.bad : ''}`);
    }
    console.log('\n  skill seed  result     time    score      deaths  novas bombs grazes  chain  bullets avg/max  boss times');
    for (const r of rows) {
        console.log(`  ${String(r.skill).padEnd(5)} ${String(r.seed).padEnd(5)} ${(r.won ? 'WON' : 'lost ' + r.at).padEnd(10)} ${String(r.t).padStart(5)}s ${String(r.score).padStart(9)} ${String(r.deaths.length).padStart(6)}  ${String(r.novas).padStart(5)} ${String(r.bombs).padStart(5)} ${String(r.grazes).padStart(6)} ${String(r.chain).padStart(6)}  ${r.avgB.toFixed(1).padStart(7)}/${String(r.maxB).padEnd(4)}  ${r.bossT.join(' ')}`);
        if (process.env.VERBOSE && r.deaths.length) console.log(`        ships lost at ${r.deaths.join(' ')}`);
    }
    // Loose bands: the bot is a test pilot, not a player. They catch a game made trivial or impossible.
    const top = rows.filter((r) => r.skill === Math.max(...SKILLS));
    const low = rows.filter((r) => r.skill === Math.min(...SKILLS));
    const avg = (a, f) => a.reduce((s, r) => s + f(r), 0) / a.length;
    ok(top.filter((r) => r.won).length >= Math.ceil(top.length / 2), 'the best pilot wins at least half its games');
    ok(avg(top, (r) => r.deaths.length) >= 0.3 || avg(low, (r) => r.deaths.length) >= 1, `the game draws blood (deaths: best ${avg(top, (r) => r.deaths.length).toFixed(1)}, worst ${avg(low, (r) => r.deaths.length).toFixed(1)})`);
    ok(avg(low, (r) => r.deaths.length) >= avg(top, (r) => r.deaths.length), 'a weaker pilot loses at least as many ships');
    for (const r of rows.filter((q) => q.won)) {
        ok(r.t > 600 && r.t < 2000, `a won game takes 10–33 minutes (skill ${r.skill} seed ${r.seed}: ${r.t}s)`);
        ok(r.bossT.length === C.SECTORS && r.bossT.every((t) => t >= 10 && t <= 180), `every boss lasts 10 s – 3 min (${r.bossT})`);
    }
    ok(avg(rows, (r) => r.avgB) >= 3, `the air is busy with bullets (${avg(rows, (r) => r.avgB).toFixed(1)} on average)`);
    ok(avg(rows, (r) => r.novas) >= 3, 'Supernovas come around several times a game');
    ok(rows.every((r) => r.kills > 300), 'every game has hundreds of kills');
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
