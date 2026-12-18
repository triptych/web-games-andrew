/**
 * simtest.mjs — headless checks of Tideline's simulation. No browser.
 *   node game-181/dev/simtest.mjs                    # everything
 *   ONLY=rules,bot node game-181/dev/simtest.mjs     # some sections: purity, data, shore, rules, evening, determinism, save, bot
 *   SEEDS=12 node game-181/dev/simtest.mjs           # how many seeds the bot section plays (default 6)
 *   VERBOSE=1                                        # print every passing check too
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
const Sh = await import('../js/sim/shore.js');
const Bt = await import('../js/sim/bot.js');
const D = await import('../js/sim/data/finds.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { x: 0, y: 0, a: false };
const run = (G, inp, secs) => { for (let t = 0; t < secs; t += DT) Gm.step(G, typeof inp === 'function' ? inp(G) : inp, DT); };
const drain = (G) => G.events.splice(0);
const finite = (G) => [G.player.x, G.player.y, G.t, G.clock, G.sea].every(Number.isFinite);

// ------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js',
        ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.\w|\bwindow\.\w|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main|art|bench)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ data
if (want('data')) {
    section('data');
    const ids = new Set();
    for (const f of D.FINDS) {
        ok(!ids.has(f.id), `find ${f.id} is unique`); ids.add(f.id);
        ok(D.KINDS.includes(f.kind), `find ${f.id} has a real kind (${f.kind})`);
        ok(f.name && f.note, `find ${f.id} has a name and a note`);
        ok(['dry', 'wet', 'edge', 'wash', 'pool', 'rocks'].includes(f.zone), `find ${f.id} turns up somewhere (${f.zone})`);
        ok(fs.existsSync(path.join(ROOT, 'assets/icons', f.id + '.webp')), `find ${f.id} has an icon`);
    }
    for (const c of D.CREATURES) {
        ok(!ids.has(c.id), `creature ${c.id} is unique`); ids.add(c.id);
        ok(c.range > 0 && Number.isFinite(Gm.FLEE[c.id]), `creature ${c.id} has a range and a flee distance`);
        ok(fs.existsSync(path.join(ROOT, 'assets/icons', c.id + '.webp')), `creature ${c.id} has an icon`);
    }
    ok(D.JOURNAL.length === D.FINDS.length + D.CREATURES.length, `the journal holds every find and creature (${D.JOURNAL.length})`);
    ok(D.LETTERS.length === 5, 'five letters in the bottle');
    for (const [b, def] of Object.entries(C.BASES)) for (const id of Object.keys(def.needs)) ok(D.FIND_BY_ID[id], `base ${b} needs a real find (${id})`);
    ok(D.TREASURES.length >= 4, `there are treasures to find (${D.TREASURES.length})`);
}

// ------------------------------------------------------------------ shore
if (want('shore')) {
    section('shore');
    for (const tp of [0, 0.25, 0.5, 0.75]) for (const clock of [0, 0.5, 1]) {
        const sea = Sh.seaLevel(tp, clock);
        ok(Math.abs(sea) <= C.TIDE.amp + 1e-9, `sea level within the tide (${sea.toFixed(2)})`);
        const wl = Sh.waterline(sea);
        ok(Math.abs(Sh.ground(50, wl) - sea) < 0.02, `the still waterline is where the sand meets the sea (tide ${tp}, clock ${clock})`);
    }
    let minE = Infinity, maxE = -Infinity;
    for (let t = 0; t < 120; t += 0.05) {
        const e = Sh.edgeY(80, t, 0);
        minE = Math.min(minE, e); maxE = Math.max(maxE, e);
        ok(Number.isFinite(e), 'the swash edge is finite') || t;
    }
    const wl = Sh.waterline(0);
    ok(minE < wl - 1.5, `the swash runs up the sand (${(wl - minE).toFixed(2)} m)`);
    ok(minE > wl - Sh.MAX_RUN - 0.01, 'and never past its longest run');
    ok(maxE <= wl + 1.2, `and falls back to about the waterline (${(maxE - wl).toFixed(2)} m out)`);
    ok(Sh.ground(100, C.BEACH.duneToe - 5) > Sh.ground(100, 0), 'the dunes stand above the beach');
    ok(!Sh.clearOfRocks(C.BEACH.hut.x, C.BEACH.blocks[0].y), 'the hut blocks the way');
}

// ------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    const G = Gm.newGame(3);
    ok(G.phase === 'walk' && G.day === 1, 'a new game starts walking on day 1');
    ok(drain(G).some((e) => e.type === 'morning'), 'and says good morning');
    const x0 = G.player.x;
    run(G, { x: 1, y: 0 }, 2);
    ok(G.player.x > x0 + 3, `walking moves you along the shore (${(G.player.x - x0).toFixed(2)} m)`);
    ok(drain(G).some((e) => e.type === 'step'), 'with footsteps');
    // you can't walk out to sea
    run(G, { x: 0, y: 1 }, 30);
    const lim = Sh.wadeLimit(G.sea);
    ok(G.player.y <= lim + 0.05, `wading stops at the wade limit (${G.player.y.toFixed(2)} <= ${lim.toFixed(2)})`);
    ok(G.player.wet > 0 || G.player.depth > 0, 'and you get your feet wet');
    // nor up into the dunes
    run(G, { x: 0, y: -1 }, 40);
    ok(G.player.y >= C.BEACH.minY - 0.05, 'the dunes stop you');
    // nor through the hut
    G.player.x = C.BEACH.hut.x; G.player.y = C.BEACH.door.y + 1;
    run(G, { x: 0, y: -1 }, 5);
    ok(G.player.y > C.BEACH.blocks[0].y, `the hut is solid (${G.player.y.toFixed(2)})`);
    ok(finite(G), 'the state stays finite');

    // pick something up
    const H = Gm.newGame(5); drain(H);
    const it = H.items.find((i) => Gm.visible(H, i));
    ok(it, 'there is something to find on the first morning');
    if (it) {
        H.player.x = it.x - 0.5; H.player.y = it.y;
        ok(Gm.target(H).type === 'item', 'kneeling targets the nearest find');
        Gm.step(H, { x: 0, y: 0, a: true }, DT);
        run(H, NONE, C.PLAYER.kneel + 0.1);
        const ev = drain(H);
        const pick = ev.find((e) => e.type === 'pick');
        ok(pick && pick.id === it.id, 'and picks it up');
        ok(H.bag[it.id] === 1 && H.journal[it.id], 'into the bag and the journal');
        ok(!H.items.includes(it), 'and off the sand');
    }
    // a creature: sketch it
    const K = Gm.newGame(9); drain(K);
    const a = K.animals.find((x) => x.id === 'starfish' || x.id === 'anemone' || x.id === 'hermit');
    if (a) {
        const r = K.rng.state();
        for (let i = 0; i < 2000 && !Gm.sketchable(K, a); i++) Gm.step(K, NONE, DT);
        K.player.x = a.x - 0.6; K.player.y = a.y;
        if (Gm.target(K).type === 'creature') {
            Gm.step(K, { x: 0, y: 0, a: true }, DT);
            run(K, NONE, C.PLAYER.kneel + 0.1);
            ok(drain(K).some((e) => e.type === 'sketch'), 'kneeling by a creature sketches it');
            ok(K.journal[a.id], 'into the journal');
        } else ok(true, 'creature not reachable right now (skipped)');
        void r;
    }
    // the day ends
    const E = Gm.newGame(2); drain(E);
    run(E, NONE, C.DAY.seconds + 1);
    const ev = drain(E);
    ok(ev.some((e) => e.type === 'golden'), 'the golden hour comes');
    ok(ev.some((e) => e.type === 'home' && e.why === 'dusk') && E.phase === 'evening', 'and at dusk you walk home');
    ok(ev.filter((e) => e.type === 'wave').length > C.DAY.seconds / C.SWASH.period * 0.8, 'the waves keep coming all day');
    ok(ev.some((e) => e.type === 'washup'), 'and wash things up');
    // the door
    const R = Gm.newGame(4); drain(R);
    R.player.x = C.BEACH.door.x; R.player.y = C.BEACH.door.y + 0.5;
    ok(Gm.target(R).type === 'door', 'by the door the button means the door');
    Gm.step(R, { x: 0, y: 0, a: true }, DT);
    ok(drain(R).some((e) => e.type === 'door'), 'which asks to go in');
    ok(Gm.act(R, { type: 'home' }).ok && R.phase === 'evening', 'and home takes you in');
    ok(!Gm.act(R, { type: 'home' }).ok, 'twice is refused');
}

// ------------------------------------------------------------------ evening
if (want('evening')) {
    section('evening');
    const G = Gm.newGame(6); drain(G);
    ok(!Gm.act(G, { type: 'sleep' }).ok, 'you cannot sleep on the beach');
    Gm.act(G, { type: 'home' }); drain(G);
    const glass = D.FINDS.find((f) => f.kind === 'glass').id, shell = D.FINDS.find((f) => f.kind === 'shell').id;
    const treasure = D.TREASURES[0].id;
    G.bag = { [glass]: 3, [shell]: 2, [treasure]: 1 };
    const part = (pid) => ({ id: pid, x: 0.5, y: 0.5, r: 0, s: 1 });
    ok(!Gm.act(G, { type: 'craft', base: 'plank', parts: [] }).ok, 'a piece needs something on it');
    ok(!Gm.act(G, { type: 'craft', base: 'plank', parts: [part(treasure)] }).ok, 'treasures stay on the shelf');
    ok(!Gm.act(G, { type: 'craft', base: 'plank', parts: [part(glass), part(glass), part(glass), part(glass)] }).ok, 'you cannot use more than you have');
    ok(!Gm.act(G, { type: 'craft', base: 'slate', parts: [part(glass)] }).ok, 'a slate base needs a slate');
    ok(!Gm.act(G, { type: 'craft', base: 'nope', parts: [part(glass)] }).ok, 'no made-up bases');
    const big = Array.from({ length: C.ART.maxParts + 1 }, () => part(glass));
    G.bag[glass] = 99;
    ok(!Gm.act(G, { type: 'craft', base: 'plank', parts: big }).ok, 'nor too many parts');
    G.bag[glass] = 3;
    const r = Gm.act(G, { type: 'craft', base: 'plank', parts: [part(glass), part(glass), { id: shell, x: 7, y: -2, r: 99, s: 9 }] });
    ok(r.ok, 'a plank with two glass and a shell is fine');
    ok(G.bag[glass] === 1 && G.bag[shell] === 1 && G.bag[treasure] === 1, 'and uses them up');
    const pc = G.pieces[0];
    ok(pc && pc.title && pc.parts.length === 3, `it has a title (${pc && pc.title})`);
    ok(pc.parts[2].x === 1 && pc.parts[2].y === 0 && pc.parts[2].s <= 1.8 && Math.abs(pc.parts[2].r) < 6.3, 'parts are clamped to the board');
    ok(drain(G).some((e) => e.type === 'craft'), 'crafting says so');
    ok(Gm.act(G, { type: 'rename', i: 0, title: '  For Ada\n ' }).ok && pc.title === 'For Ada', 'you can rename a piece');
    ok(!Gm.act(G, { type: 'rename', i: 0, title: '   ' }).ok, 'but not to nothing');
    ok(Gm.act(G, { type: 'sleep' }).ok && G.day === 2 && G.phase === 'walk' && G.clock === 0, 'sleep brings the next morning');
    ok(drain(G).some((e) => e.type === 'morning'), 'with a morning card');
    ok(G.items.some((i) => Gm.visible(G, i)), 'and new things on the sand');
}

// ------------------------------------------------------------------ determinism
if (want('determinism')) {
    section('determinism');
    const play = (seed) => {
        const G = Gm.newGame(seed), bot = Bt.makeBot();
        const evs = [];
        while (G.day <= 2) {
            const inp = Bt.botInput(G, bot, DT);
            if (inp.cmd) Gm.act(G, inp.cmd);
            if (G.phase === 'walk') Gm.step(G, inp, DT);
            for (const e of G.events.splice(0)) if (e.type !== 'step') evs.push(e.type);
        }
        return JSON.stringify([Gm.serialize(G), evs]);
    };
    ok(play(11) === play(11), 'the same seed plays the same two days');
    ok(play(11) !== play(12), 'a different seed plays differently');
}

// ------------------------------------------------------------------ save
if (want('save')) {
    section('save');
    const G = Gm.newGame(8), bot = Bt.makeBot();
    for (let i = 0; i < 60 * 120; i++) { const inp = Bt.botInput(G, bot, DT); if (inp.cmd) Gm.act(G, inp.cmd); Gm.step(G, inp, DT); }
    drain(G);
    const json = JSON.stringify(Gm.serialize(G));
    const H = Gm.deserialize(JSON.parse(json));
    ok(JSON.stringify(Gm.serialize(H)) === json, 'a save round-trips');
    for (let i = 0; i < 20 * 120; i++) { Gm.step(G, { x: 1, y: 0.2 }, DT); Gm.step(H, { x: 1, y: 0.2 }, DT); }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(H)), 'and plays on the same afterwards');
    let threw = false;
    try { Gm.deserialize({ v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
}

// ------------------------------------------------------------------ bot
if (want('bot')) {
    section('bot');
    const SEEDS = +(process.env.SEEDS || 6);
    for (let seed = 1; seed <= SEEDS; seed++) {
        const G = Gm.newGame(seed), bot = Bt.makeBot();
        let doneDay = null, bad = false, picks = 0;
        while (G.day <= 30 && !doneDay) {
            const inp = Bt.botInput(G, bot, DT);
            if (inp.cmd) Gm.act(G, inp.cmd);
            if (G.phase === 'walk') Gm.step(G, inp, DT);
            for (const e of G.events.splice(0)) {
                if (e.type === 'complete') doneDay = G.day;
                if (e.type === 'pick') picks++;
            }
            if (!finite(G)) { bad = true; break; }
            if (G.player.y > Sh.wadeLimit(G.sea) + 0.1 || G.player.y < C.BEACH.minY - 0.1) { bad = true; break; }
        }
        ok(!bad, `seed ${seed}: the walker stays on the beach and finite`);
        ok(doneDay && doneDay <= 30, `seed ${seed}: the bot fills the journal and reads every letter (day ${doneDay})`);
        ok(G.pieces.length > 0, `seed ${seed}: and makes art (${G.pieces.length} pieces, ${picks} finds)`);
    }
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
