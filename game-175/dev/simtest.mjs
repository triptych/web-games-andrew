/**
 * simtest.mjs — headless checks of MIDWAY MORTIS's simulation. No browser.
 *
 *   node game-175/dev/simtest.mjs              # everything
 *   ONLY=purity,data,rules node game-175/dev/simtest.mjs
 *   SEEDS=6 SKILLS=1,0.6,0.3 VERBOSE=1 node game-175/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js, js/story.js and js/config.js never touch the DOM, storage, Math.random or the clock,
 *    and never import the view, the UI or the audio.
 * 2. data: every spoken line has its clip, every effect and music track its file, every speaker a portrait; the
 *    skill tree is connected and every skill changes something; the souls add up to 300.
 * 3. rules: the pusher shoves the pile over the lip; a creep that falls sprouts legs and walks; tickets spill as
 *    pickups; the glass shields the back of the tray; weapons, the dodge, hurting, dying, the revive; prizes;
 *    the jackpot; the shop.
 * 4. flow: a show starts, clears, opens the shop and the next begins; a lost show is retried from its checkpoint;
 *    the teddy and Ringmaster Bleak arrive, change phases and fall; the last show wins and frees every soul.
 * 5. determinism: the same seed and inputs give the same game; a save made mid-show plays on identically.
 * 6. bot: whole games at a few skills on SEEDS seeds, with invariants checked every step; the balance table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 2);
const SKILLS = (process.env.SKILLS || '1,0.6,0.3').split(',').map(Number);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const { makeBot, botInput, botShop, BOT_PLAN } = await import('../js/sim/bot.js');
const SK = await import('../js/sim/skills.js');
const story = await import('../js/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const IDLE = { x: 0, y: 0, a: false };
const run = (G, secs, input = IDLE) => { for (let t = 0; t < secs && G.phase === 'wave'; t += DT) Gm.step(G, typeof input === 'function' ? input(G) : input, DT); };
const evs = (G, type) => G.events.filter((e) => e.type === type);
const finite = (...v) => v.every(Number.isFinite);

/** A show in progress with the machine switched off, an empty tray and an empty arena. */
function sandbox(seed = 3, wave = 0) {
    const G = Gm.newGame(seed);
    G.wave = wave;
    Gm.startWave(G);
    // a boss that never arrives holds the show open
    G.spawn.left = 0; G.spawn.boss = 'hold'; G.spawn.bossT = 1e9; G.spawn.prizeT = 1e9; G.spawn.t = 1e9;
    G.tray.length = 0;
    G.player.inv = 0;
    G.tauntT = 1e9;
    G.events.length = 0;
    return G;
}
const foe = (G, type, x, y, extra = {}) => {
    const d = C.FOES[type];
    const f = { id: G.nextId++, type, x, y, r: d.r, hp: d.hp, max: d.hp, kx: 0, ky: 0, vx: 0, vy: 0, slow: 0, sprout: 0, pinT: 0, ct: 1, st: 'walk', st_t: 0, dir: 0, flash: 0, boss: !!d.boss, ph: 0, ...extra };
    G.foes.push(f);
    return f;
};
const trayThing = (G, kind, x, y, extra = {}) => {
    const r = kind === 'ticket' ? C.TRAY_OBJ.ticketR : kind === 'prize' ? C.TRAY_OBJ.prizeR : C.FOES[extra.type].r;
    const o = { id: G.nextId++, kind, x, y, r, ...extra };
    G.tray.push(o);
    return o;
};

// ------------------------------------------------------------------ 1. purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', 'js/story.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    const banned = [
        [/\bMath\.random\b/, 'Math.random'], [/\bDate\.now\b|\bnew Date\b/, 'the clock'], [/\bperformance\./, 'performance'],
        [/\bdocument\b/, 'document'], [/\bwindow\b/, 'window'], [/\blocalStorage\b/, 'localStorage'],
        [/\brequestAnimationFrame\b/, 'requestAnimationFrame'], [/from\s+['"][^'"]*(view|ui|audio|input|save|main)[./]/, 'a view/UI/audio import'],
    ];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        for (const [re, what] of banned) ok(!re.test(src), `${f} uses no ${what}`);
    }
}

// ------------------------------------------------------------------ 2. data
if (want('data')) {
    section('data');
    const lines = story.allLines();
    const ids = new Set();
    for (const l of lines) {
        ok(!ids.has(l.vo), `line id ${l.vo} is unique`);
        ids.add(l.vo);
        ok(fs.existsSync(path.join(ROOT, 'audio/vo', l.vo + '.mp3')), `voice clip for ${l.vo}`);
        ok(story.SPEAKER[l.who], `${l.vo} has a known speaker`);
        ok(l.text.length > 3 && l.text.length < 240, `${l.vo} has a sensible length`);
    }
    ok(story.WAVE_INTRO.length === C.WAVES.length, 'one intro line per show');
    for (const s of Object.values(story.SPEAKER)) ok(fs.existsSync(path.join(ROOT, s.portrait)), `portrait ${s.portrait}`);
    for (const a of ['title', 'bg', 'ending']) ok(fs.existsSync(path.join(ROOT, 'art', a + '.webp')), `art/${a}.webp`);
    const prompts = JSON.parse(fs.readFileSync(path.join(ROOT, 'dev/audio/prompts.json'), 'utf8'));
    for (const m of Object.keys(prompts.music)) ok(fs.existsSync(path.join(ROOT, 'audio/music', m + '.mp3')), `music ${m}`);
    for (const s of Object.keys(prompts.sfx)) ok(fs.existsSync(path.join(ROOT, 'audio/sfx', s + '.mp3')), `effect ${s}`);
    const audioSrc = fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8');
    for (const s of Object.keys(prompts.sfx)) ok(audioSrc.includes(`'${s}'`), `js/audio.js uses effect ${s}`);
    ok(C.SOULS_PER_WAVE.reduce((a, b) => a + b, 0) === C.SOULS_TOTAL, `souls per show add up to ${C.SOULS_TOTAL}`);
    ok(C.SOULS_PER_WAVE.length === C.WAVES.length, 'a soul count for every show');
    for (const w of C.WAVES) for (const k of Object.keys(w.mix)) ok(C.FOES[k], `${w.name}: creep ${k} exists`);
    // the skill tree
    const base = JSON.stringify(SK.baseStats());
    for (const s of SK.SKILLS) {
        ok(s.req.every((r) => r === SK.ROOT || SK.SKILL[r]), `${s.id}: its requirements exist`);
        ok(s.req.every((r) => r === SK.ROOT || SK.SKILL[r].tier < s.tier), `${s.id}: requires only lower tiers`);
        ok(JSON.stringify(SK.stats([s.id])) !== base, `${s.id} changes the player's numbers`);
        ok(s.cost > 0 && s.desc.length > 8 && s.icon, `${s.id} has a cost, a description and an icon`);
    }
    ok(BOT_PLAN.length === SK.SKILLS.length && SK.SKILLS.every((s) => BOT_PLAN.includes(s.id)), 'the bot plans every skill');
    // every skill is reachable by learning in BOT_PLAN order with unlimited tickets
    const owned = [];
    for (let i = 0; i < 40; i++) for (const id of BOT_PLAN) if (SK.canLearn(owned, 1e9, id) === '') owned.push(id);
    ok(owned.length === SK.SKILLS.length, 'the whole tree can be learned');
    const total = SK.SKILLS.reduce((a, s) => a + s.cost, 0);
    console.log(`  the whole tree costs ${total} tickets`);
}

// ------------------------------------------------------------------ 3. rules
if (want('rules')) {
    section('rules');
    // the pusher: a pile in front of the shelf is shoved over the lip
    {
        const G = sandbox();
        for (let i = 0; i < 70; i++) trayThing(G, 'ticket', C.TRAY.x0 + 0.5 + (i % 16), C.SHELF.max + 0.5 + Math.floor(i / 16) * 0.85, { val: 1 });
        const n0 = G.tray.length;
        run(G, 8);
        ok(G.tray.length < n0, `the pusher shoved tickets off the tray (${n0} → ${G.tray.length})`);
        ok(G.items.some((i) => i.kind === 'ticket') || G.tickets > 0, 'spilled tickets land in the arena as pickups');
        ok(G.tray.every((o) => o.y - o.r >= G.shelf.s - 1e-6 && o.x >= C.TRAY.x0 - 1e-6 && o.x <= C.TRAY.x1 + 1e-6), 'everything stays on the tray, in front of the shelf');
        ok(G.tray.every((o) => o.y < C.LIP), 'nothing on the tray is past the lip');
    }
    // a creep crawls over the lip, sprouts legs and walks at the player
    {
        const G = sandbox();
        const c = trayThing(G, 'creep', 10, C.LIP - 0.6, { type: 'plush', hp: 1e6, max: 1e6 });
        run(G, 3);
        ok(!G.tray.includes(c), 'the creep left the tray');
        const f = G.foes.find((f) => f.id === c.id);
        ok(f && f.hp === 1e6, 'it became a creep in the arena, hp kept');
        ok(G.events.length >= 0 && G.foes.length === 1, 'one creep in the arena');
        G.events.length = 0;
        const y0 = f.y;
        G.player.x = 10; G.player.y = C.FIELD.h - 2;
        run(G, 1);
        ok(f.y > y0, 'it walks toward the player');
    }
    // the glass: a creep at the back of the tray can't be shot; one at the front can
    {
        const G = sandbox();
        G.player.x = 10; G.player.y = C.ARENA.top;
        const back = trayThing(G, 'creep', 10, C.TRAY.open - 2, { type: 'clown', hp: 30, max: 30 });
        G.st.pop.range = 30;
        run(G, 1.5);
        ok(back.hp === 30, 'the glass shields a creep at the back of the tray');
        ok(G.events.some((e) => e.type === 'glass') || G.bul.length === 0, 'corks stop at the glass');
        ok(!Gm.exposed(back), 'exposed() says the back creep is under glass');
        const G2 = sandbox();
        G2.player.x = 10; G2.player.y = C.ARENA.top;
        const front = trayThing(G2, 'creep', 10, C.LIP - 0.5, { type: 'clown', hp: 30, max: 30 });
        front.kick = 0;
        G2.st.pop.dmg = 100;
        run(G2, 0.8);
        ok(!G2.tray.includes(front) && G2.tray.some((o) => o.kind === 'ticket'), 'a creep shot at the front of the tray bursts into a ticket on the tray');
        const G3 = sandbox();
        const ted = trayThing(G3, 'creep', 10, C.LIP - 1, { type: 'teddy', hp: 100, max: 100 });
        ok(!Gm.exposed(ted), 'the teddy can not be hurt until it lands');
    }
    // the popgun targets walking creeps first, then kills; tickets drop
    {
        const G = sandbox();
        G.player.x = 10; G.player.y = 26;
        const f = foe(G, 'plush', 10, 22);
        run(G, 3, (g) => ({ x: 0, y: 0, a: false }));
        ok(!G.foes.includes(f), 'the popgun kills a plush bear');
        ok(G.kills === 1, 'the kill is counted');
        ok(evs(G, 'kill').length === 1 && evs(G, 'shoot').length > 0, 'shoot and kill events');
    }
    // contact hurts, i-frames, death and the revive
    {
        const G = sandbox();
        G.player.x = 10; G.player.y = 26;
        G.st.pop.dmg = 0;
        foe(G, 'clown', 10, 26, { hp: 1e6, max: 1e6 });
        run(G, 0.05);
        ok(G.player.hp < G.st.maxHp, 'a creep touching the player hurts');
        const hp = G.player.hp;
        run(G, 0.3);
        ok(G.player.hp === hp, 'no more hurt during the i-frames');
        G.player.hp = 1;
        G.player.inv = 0;
        run(G, 0.1);
        ok(G.phase === 'dead' && evs(G, 'dead').length === 1, 'losing all health ends the show');
        const R = sandbox();
        R.owned = ['magnet', 'golden', 'second'];
        Gm.startWave(R);
        R.spawn.left = 0; R.spawn.t = 1e9; R.spawn.boss = 'hold'; R.spawn.bossT = 1e9; R.tray.length = 0; R.st.pop.dmg = 0;
        ok(R.player.revives === 1, 'Second Chance gives a revive');
        foe(R, 'clown', R.player.x, R.player.y, { hp: 1e6, max: 1e6 });
        R.player.hp = 1; R.player.inv = 0;
        run(R, 0.1);
        ok(R.phase === 'wave' && R.player.hp === Math.round(R.st.maxHp / 2) && evs(R, 'revive').length === 1, 'the revive relights the lantern at half health');
    }
    // the dodge
    {
        const G = sandbox();
        G.player.x = 10; G.player.y = 25;
        Gm.step(G, { x: 1, y: 0, a: true }, DT);
        ok(G.player.dash > 0 && G.player.inv > 0, 'the dodge dashes with i-frames');
        run(G, 0.3, { x: 1, y: 0, a: false });
        ok(G.player.x > 10 + C.PLAYER.dash.time * G.st.speed * 1.5, 'the dodge is faster than walking');
        Gm.step(G, { x: 1, y: 0, a: true }, DT);
        ok(evs(G, 'dash').length === 1, 'the dodge has a cooldown');
    }
    // every weapon hurts something
    {
        const all = SK.SKILLS.map((s) => s.id);
        const G = sandbox(5, 3);
        G.owned = all.slice();
        G.st = SK.stats(all);
        G.player.x = 10; G.player.y = 22; G.player.hp = 1e6; G.st.maxHp = 1e6;
        for (let i = 0; i < 20; i++) foe(G, ['plush', 'clown', 'horse', 'bumper'][i % 4], 4 + (i % 5) * 3, 15 + Math.floor(i / 5) * 3, { hp: 1e5, max: 1e5 });
        for (let i = 0; i < 6; i++) trayThing(G, 'creep', 3 + i * 2.5, C.LIP - 0.4, { type: 'plush', hp: 1e5, max: 1e5 });
        G.player.cd.bolt = 0;
        run(G, 8, (g) => ({ x: Math.sin(g.t), y: Math.cos(g.t * 0.7), a: false }));
        const srcs = new Set(evs(G, 'hit').map((e) => e.src));
        for (const s of ['cork', 'ring', 'pin', 'cloud', 'fire', 'hammer', 'zap']) ok(srcs.has(s), `weapon ${s} hits`);
        ok(evs(G, 'hit').some((e) => e.crit), 'Sharpshooter crits');
        ok(G.foes.every((f) => finite(f.x, f.y, f.hp)), 'creeps stay finite');
    }
    // every creep kind runs a while without breaking
    for (const type of Object.keys(C.FOES)) {
        const G = sandbox(9, 6);
        G.player.hp = 1e6; G.st.maxHp = 1e6; G.st.pop.dmg = 0;
        for (let i = 0; i < 4; i++) foe(G, type, 3 + i * 4, C.LIP + 2);
        run(G, 20, (g) => ({ x: Math.sin(g.t * 0.9), y: Math.cos(g.t * 0.6), a: false }));
        ok(G.foes.every((f) => finite(f.x, f.y) && f.x >= 0 && f.x <= C.FIELD.w && f.y >= C.LIP && f.y <= C.FIELD.h), `${type}: stays in the arena`);
        ok(G.player.hp < 1e6 || type === 'jack', `${type}: can hurt the player`);
    }
    // prizes
    {
        const G = sandbox();
        G.player.hp = 20;
        G.items.push({ id: 1, kind: 'candy', x: G.player.x, y: G.player.y, vx: 0, vy: 0, h: 0, vh: 0, val: 1, age: 1, pull: 0 });
        run(G, 0.05);
        ok(G.player.hp === 20 + C.PRIZES.candy.heal, 'cotton candy heals');
        G.items.push({ id: 2, kind: 'magnet', x: G.player.x, y: G.player.y, vx: 0, vy: 0, h: 0, vh: 0, val: 1, age: 1, pull: 0 });
        for (let i = 0; i < 5; i++) G.items.push({ id: 10 + i, kind: 'ticket', x: 1 + i * 4, y: C.LIP + 1, vx: 0, vy: 0, h: 0, vh: 0, val: 1, age: 1, pull: 0 });
        run(G, 2.5);
        ok(G.items.length === 0 && G.tickets >= 5, 'the magnet pulls every ticket in');
        const f = foe(G, 'clown', G.player.x + 2, G.player.y, { hp: 50, max: 50 });
        G.st.pop.dmg = 0;
        G.items.push({ id: 3, kind: 'rocket', x: G.player.x, y: G.player.y, vx: 0, vy: 0, h: 0, vh: 0, val: 1, age: 1, pull: 0 });
        run(G, 0.05);
        ok(!G.foes.includes(f), 'the firework blasts creeps');
    }
    // the jackpot
    {
        const G = sandbox();
        for (let i = 0; i < 10; i++) trayThing(G, 'ticket', 2 + i * 1.6, C.LIP, { val: 1 });  // right on the edge
        run(G, 1);
        ok(evs(G, 'jackpot').length === 1, 'a burst of tickets over the lip is a jackpot');
        ok(G.items.filter((i) => i.kind === 'ticket').length + G.tickets >= 10 + C.TRAY_OBJ.jackpot.bonus, 'the jackpot showers extra tickets');
    }
    // the shop
    {
        const G = Gm.newGame(4);
        G.phase = 'shop';
        G.tickets = 18;
        ok(Gm.learn(G, 'double') === 'locked', 'a skill needs its parent');
        ok(Gm.learn(G, 'quick') === 'tickets', 'a skill needs the tickets');
        ok(Gm.learn(G, 'magnet') === '' && G.tickets === 18 - SK.SKILL.magnet.cost, 'learning spends tickets');
        ok(Gm.learn(G, 'magnet') === 'owned', 'a skill is learned once');
        ok(G.st.magnet > SK.baseStats().magnet, 'the stats follow the skill');
        G.phase = 'wave';
        G.tickets = 1e3;
        ok(Gm.learn(G, 'belly') === 'not now', 'no shopping mid-show');
    }
}

// ------------------------------------------------------------------ 4. flow
if (want('flow')) {
    section('flow');
    {
        const G = Gm.newGame(11);
        ok(G.phase === 'intro', 'a new game opens on the intro');
        Gm.startWave(G);
        ok(G.phase === 'wave' && evs(G, 'wavestart').length === 1 && evs(G, 'say')[0]?.vo === story.WAVE_INTRO[0].vo, 'the first show starts with its line');
        G.events.length = 0;
        const bot = makeBot({ seed: 2 });
        run(G, 200, (g) => botInput(g, bot, DT));
        ok(G.phase === 'shop' && G.wave === 1, 'the bot clears show 1 and the shop opens');
        const c = evs(G, 'clear')[0];
        ok(c && c.souls === C.SOULS_PER_WAVE[0] && G.souls === c.souls, 'clearing a show frees its souls');
        ok(G.items.length === 0 && G.foes.length === 0, 'the arena is swept');
        const tix = G.tickets;
        botShop(G, Gm.learn);
        ok(G.owned.length > 0 && G.tickets < tix, 'the bot spends tickets in the shop');
        Gm.startWave(G);
        ok(G.phase === 'wave' && G.wave === 1, 'the next show starts');
        // die, then retry from the checkpoint
        const owned = G.owned.slice(), t0 = G.tickets;
        G.tickets += 40;
        G.player.inv = 0;
        G.events.length = 0;
        while (G.phase === 'wave') { G.player.inv = 0; Gm.hurtPlayer(G, 1000); }
        ok(G.phase === 'dead', 'the lantern goes out');
        Gm.retryWave(G);
        ok(G.phase === 'wave' && G.wave === 1 && G.retries === 1, 'retry restarts the same show');
        ok(G.tickets === t0 + 20 && JSON.stringify(G.owned) === JSON.stringify(owned), 'the retry keeps the skills and half the new tickets');
        ok(G.player.hp === G.st.maxHp && G.foes.length === 0, 'a fresh lantern and an empty arena');
        ok(evs(G, 'say').some((e) => e.vo === story.ZOLA.retry.vo), 'Zola encourages the retry');
    }
    // the teddy
    {
        const G = Gm.newGame(12);
        G.wave = 4;
        G.owned = BOT_PLAN.slice(0, 8);
        Gm.startWave(G);
        const bot = makeBot({ seed: 3 });
        let landed = false;
        for (let t = 0; t < 240 && G.phase === 'wave'; t += DT) {
            Gm.step(G, botInput(G, bot, DT), DT);
            if (G.foes.some((f) => f.type === 'teddy')) landed = true;
            if (G.phase === 'dead') Gm.retryWave(G);
        }
        ok(landed, 'the teddy falls off the tray into the arena');
        ok(G.events.some((e) => e.type === 'bossdown' && e.boss === 'teddy'), 'the teddy falls');
        ok(G.events.some((e) => e.type === 'tslam'), 'the teddy slams');
        ok(G.phase === 'shop', 'the show ends');
    }
    // Ringmaster Bleak
    {
        const G = Gm.newGame(13);
        G.wave = 9;
        G.owned = BOT_PLAN.slice();
        G.souls = C.SOULS_TOTAL - C.SOULS_PER_WAVE[9];
        Gm.startWave(G);
        const bot = makeBot({ seed: 4 });
        let seenBoss = false, maxPh = 0;
        const all = [];
        for (let t = 0; t < 400 && G.phase === 'wave'; t += DT) {
            Gm.step(G, botInput(G, bot, DT), DT);
            if (G.boss) { seenBoss = true; maxPh = Math.max(maxPh, G.boss.ph); }
            if (G.phase === 'dead') Gm.retryWave(G);
            all.push(...G.events.splice(0));
        }
        ok(seenBoss, 'Bleak enters');
        ok(maxPh === 2 && all.filter((e) => e.type === 'bossphase').length >= 2, 'Bleak goes through both phase changes');
        for (const t of ['hats', 'sweepwarn', 'sweep', 'dive', 'bossdie', 'won']) ok(all.some((e) => e.type === t), `Bleak: ${t}`);
        ok(G.phase === 'won' && G.souls === C.SOULS_TOTAL, 'the last show wins and frees every soul');
        ok(all.some((e) => e.type === 'say' && e.vo === story.BARBS.defeat.vo), 'Bleak has his last word');
    }
}

// ------------------------------------------------------------------ 5. determinism
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs, G0) => {
        const G = G0 || Gm.newGame(seed);
        if (!G0) Gm.startWave(G);
        const bot = makeBot({ seed });
        for (let t = 0; t < secs && G.phase === 'wave'; t += DT) Gm.step(G, botInput(G, bot, DT), DT);
        return G;
    };
    const a = play(21, 30), b = play(21, 30);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'the same seed plays the same game');
    const c = play(22, 30);
    ok(JSON.stringify(Gm.serialize(a)) !== JSON.stringify(Gm.serialize(c)), 'another seed plays another game');
    // a save mid-show plays on identically (the bot's own state is re-made too)
    const s1 = Gm.newGame(23); Gm.startWave(s1);
    const bot1 = makeBot({ seed: 5 });
    for (let t = 0; t < 12; t += DT) Gm.step(s1, botInput(s1, bot1, DT), DT);
    const saved = JSON.parse(JSON.stringify(Gm.serialize(s1)));
    const s2 = Gm.deserialize(saved);
    const bot2 = JSON.parse(JSON.stringify({ ...bot1, rng: undefined }));
    bot2.rng = makeBot({ seed: 5 }).rng; bot2.rng.setState(bot1.rng.state());
    for (let t = 0; t < 12; t += DT) { Gm.step(s1, botInput(s1, bot1, DT), DT); Gm.step(s2, botInput(s2, bot2, DT), DT); }
    s1.events.length = 0; s2.events.length = 0;
    ok(JSON.stringify(Gm.serialize(s1)) === JSON.stringify(Gm.serialize(s2)), 'a mid-show save plays on identically');
    let threw = false;
    try { Gm.deserialize({ ...saved, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected');
}

// ------------------------------------------------------------------ 6. bot
if (want('bot')) {
    section('bot');
    const rows = [];
    for (const skill of SKILLS) {
        for (let seed = 1; seed <= SEEDS; seed++) {
            const G = Gm.newGame(seed * 101);
            const bot = makeBot({ skill, seed });
            Gm.startWave(G);
            let bad = '', time = 0, steps = 0;
            const perWave = [];
            let wt = 0, wd = 0;
            while (G.phase !== 'won' && steps < 120 * 60 * 40) {
                Gm.step(G, botInput(G, bot, DT), DT);
                steps++; time += DT; wt += DT;
                if (steps % 60 === 0) {
                    const p = G.player;
                    if (!finite(p.x, p.y, p.hp, G.tickets)) bad = 'non-finite player';
                    if (G.foes.some((f) => !finite(f.x, f.y, f.hp))) bad = 'non-finite creep';
                    if (G.tray.some((o) => !finite(o.x, o.y) || o.y >= C.LIP + 1e-6)) bad = 'tray object past the lip';
                    if (G.tickets < 0) bad = 'negative tickets';
                    if (G.foes.length > 120) bad = 'too many creeps';
                }
                G.events.length = 0;
                if (G.phase === 'dead') { wd++; Gm.retryWave(G); if (G.retries > 40) { bad = 'stuck'; break; } }
                if (G.phase === 'shop') {
                    perWave.push({ t: wt, d: wd });
                    wt = 0; wd = 0;
                    botShop(G, Gm.learn);
                    Gm.startWave(G);
                }
                if (bad) break;
            }
            perWave.push({ t: wt, d: wd });
            ok(!bad, `skill ${skill} seed ${seed}: ${bad || 'invariants hold'}`);
            ok(G.phase === 'won', `skill ${skill} seed ${seed}: wins (${G.retries} retries, ${(time / 60).toFixed(1)} min)`);
            if (skill >= 0.6) ok(G.retries <= 4, `skill ${skill} seed ${seed}: at most 4 retries`);
            ok(G.owned.length >= SK.SKILLS.length - 3, `skill ${skill} seed ${seed}: learns most of the tree (${G.owned.length})`);
            rows.push({ skill, seed, retries: G.retries, min: (time / 60).toFixed(1), kills: G.kills, waves: perWave.map((w) => `${Math.round(w.t)}${w.d ? '†' + w.d : ''}`).join(' ') });
        }
    }
    console.log('\n  skill seed retries  min  kills  seconds per show (†deaths)');
    for (const r of rows) console.log(`  ${String(r.skill).padEnd(5)} ${String(r.seed).padEnd(4)} ${String(r.retries).padEnd(8)} ${r.min.padEnd(4)} ${String(r.kills).padEnd(6)} ${r.waves}`);
}

console.log(`\n${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
