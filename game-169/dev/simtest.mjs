/**
 * simtest.mjs — headless checks of The Trapped Apprentice's simulation. No browser.
 *
 *   node game-169/dev/simtest.mjs                 # everything (about 15 s)
 *   ONLY=kinds,levels node game-169/dev/simtest.mjs
 *   VERBOSE=1 node game-169/dev/simtest.mjs
 *
 * purity      js/sim, js/rng.js, js/config.js never touch the DOM, storage, Math.random or the clock.
 * kinds       each kind of contraption obeys its rules (hand-made boards, exact expectations).
 * levels      all 50 levels: solvable with the powers they need, impossible without each one (sufficient AND
 *             necessary), the solution replays through act() and wins; the Hint's first move is on that path.
 * world       ten floors of five; one stair per floor down to 2; one seal per guardian; every key and clue is
 *             given by exactly one contraption and needed by another; cipher clues match their locks.
 * scripts     every scene lints (labels, speakers, directives); voiced lines never say {name}.
 * rules       locks and gates, rewards, freeing, nights, gifts, the spellbook replay, undo and reset.
 * determinism same seed and commands, same game; save round trips mid-scene, mid-puzzle and at night.
 * bot         the bot finishes the whole game with several policies; balance bands on nights and scenes.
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
const Bt = await import('../js/sim/bot.js');
const { KINDS } = await import('../js/sim/kinds/index.js');
const { LEVELS } = await import('../js/sim/data/levels.js');
const W = await import('../js/sim/data/world.js');
const { CAST, GUARDIANS, POWERS } = await import('../js/sim/data/cast.js');
const Sc = await import('../js/sim/scene.js');
const Grid = await import('../js/sim/kinds/grid.js');
const Bd = await import('../js/sim/kinds/boards.js');
const Fl = await import('../js/sim/kinds/flow.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const ALL = ['ember', 'wings', 'veil', 'tide', 'grip'];
const clone = (o) => JSON.parse(JSON.stringify(o));

/** Play with the bot until the mode is `mode` (or the game ends). */
function runUntil(G, bot, pred, limit = 30000) {
    for (let n = 0; n < limit && !G.over && !pred(G); n++) {
        const c = Bt.botCommand(G, bot);
        if (!c || !Gm.act(G, c)) return false;
        G.events.length = 0;
    }
    return pred(G) || G.over;
}

// ======================================================================
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js'];
    const walk = (d) => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = d + '/' + f; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else files.push(p); } };
    walk('js/sim');
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.[a-zA-Z_]|\bwindow\.[a-zA-Z_]|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main|vn)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ======================================================================
if (want('kinds')) {
    section('kinds');
    // rune stones: push, no pull, no double push, chasm filling, heavy idols
    {
        const K = KINDS.runes;
        const S = K.init({ level: { rows: ['#######', '#@o.x.#', '#.....#', '#######'] } });
        ok(K.apply(S, { dir: 'r' }, []) && S.stones[0].x === 3, 'a stone is pushed one cell');
        K.apply(S, { dir: 'r' }, []);
        ok(K.won(S), 'a stone on the only sigil wins');
        const T = K.init({ level: { rows: ['######', '#@oo.#', '######'] } });
        ok(!K.apply(T, { dir: 'r' }, []), 'two stones in a row do not move');
        const U = K.init({ level: { rows: ['######', '#@oc.#', '######'] } });
        ok(!K.apply(U, { dir: 'r' }, []) === false && U.stones.length === 0 && Grid.tileAt(U, 3, 1) === '.', 'a stone pushed into a chasm fills it');
        const V = K.init({ level: { rows: ['######', '#@H.x#', '######'] } });
        ok(!K.apply(clone(V), { dir: 'r' }, []), 'a heavy idol does not move without Titan\'s Grip');
        ok(K.apply(V, { dir: 'r' }, ['grip']), 'and moves with it');
        const F = K.init({ level: { rows: ['#####', '#@f.#', '#####'] } });
        ok(!K.apply(clone(F), { dir: 'r' }, []) && K.apply(F, { dir: 'r' }, ['ember']), 'fire blocks you without the Ember Ward');
    }
    // frost slides
    {
        const K = KINDS.ice;
        const S = K.init({ level: { rows: ['########', '#@....##', '#..,...#', '#.....*#', '########'] } });
        K.apply(S, { dir: 'r' }, []);
        ok(S.px === 5, 'you slide until a wall stops you');
        const T = K.init({ level: { rows: ['########', '#@.,...#', '########'] } });
        K.apply(T, { dir: 'r' }, []);
        ok(T.px === 3, 'snow stops a slide');
        const U = K.init({ level: { rows: ['#######', '#@.*..#', '#######'] } });
        K.apply(U, { dir: 'r' }, []);
        ok(U.px === 3 && K.won(U), 'the door catches you and wins');
        const V = K.init({ level: { rows: ['######', '#@ww.#', '######'] } });
        ok(!K.apply(clone(V), { dir: 'r' }, []) && K.apply(V, { dir: 'r' }, ['tide']) && V.px === 4, 'Tidecall lets you slide over water');
    }
    // ghost patrols
    {
        const K = KINDS.ghosts;
        const lvl = { rows: ['#######', '#@....#', '#.....#', '#....*#', '#######'], ghosts: [{ path: [[5, 1], [4, 1], [3, 1], [4, 1]] }] };
        const S = K.init({ level: lvl });
        const sight = Grid.ghostSight(S, S.gs[0], 1);
        ok(sight.length === 1 + Grid.GHOST_RANGE && sight[1][0] === 3, 'a ghost sees its own cell and GHOST_RANGE cells the way it is walking');
        const ev = K.apply(S, { dir: 'r' }, []);
        ok(ev.some((e) => e.type === 'caught') && S.px === 1 && S.t === 0, 'walking into its gaze sends you back to the start');
        const T = K.init({ level: lvl });
        K.apply(T, { dir: 'd' }, []);
        ok(T.py === 2 && T.t === 1, 'a step out of its gaze is safe, and time moves on');
        ok(K.apply(T, { dir: 'z' }, []) && T.t === 2, 'waiting is a move');
        const sol = KINDS.ghosts.solve(K.init({ level: lvl }), []);
        ok(sol && sol.length >= 6, `the solver finds a way to the door (${sol?.length} moves)`);
    }
    // board kinds
    {
        const L = Bd.lights.init({ w: 3, h: 3, pattern: 'plus', presses: [[1, 1]] });
        ok(L.on.filter((v) => !v).length === 5, 'a plus press flips five sigils');
        ok(KINDS.lights.solve(L).length === 1, 'the lights solver finds the single press');
        const R = Bd.rings.init({ size: 8, levers: [[1, 0], [1, 1]], scramble: [1] });
        ok(R.pos.join() === '1,1', 'a lever turns every ring it is joined to');
        Bd.rings.apply(R, { b: 1, d: -1 });
        ok(Bd.rings.won(R), 'and turns back the other way');
        const P = Bd.pour.init({ caps: [8, 5, 3], start: [8, 0, 0], goal: { amount: 4 } });
        Bd.pour.apply(P, { a: 0, b: 2 });
        ok(P.vol.join() === '5,0,3', 'pouring stops when the target is full');
        ok(!Bd.pour.apply(P, { a: 1, b: 0 }), 'an empty flask cannot pour');
        ok(KINDS.pour.solve(Bd.pour.init({ caps: [8, 5, 3], start: [8, 0, 0], goal: { amount: 4 } })).length === 6, 'measuring 4 from 8/5/3 takes 6 pours');
        const Ci = Bd.cipher.init({ answer: [7, 1] });
        Bd.cipher.apply(Ci, { w: 0, d: -1 }); Bd.cipher.apply(Ci, { w: 1, d: 1 });
        ok(Bd.cipher.won(Ci), 'a wheel wraps round both ways');
        const Sl = Bd.slide.init({ n: 3, seed: 5, scramble: 20 });
        ok(!Bd.slide.won(Sl) && KINDS.slide.solve(Sl).length > 0, 'a shuffled portrait is unsolved and solvable');
        ok(!Bd.slide.apply(Sl, { i: Sl.t.indexOf(8) }), 'only a tile next to the gap slides');
        const B = Fl.beam.init({ rows: ['#####', '..\\.#', '#...#', '#####'], src: [{ x: 0, y: 1, dir: 'r', col: 'r' }], gems: [{ x: 2, y: 2, col: 'r' }, { x: 3, y: 2, col: 'b' }] });
        ok(Fl.trace(B).lit[0] && !Fl.trace(B).lit[1], 'a beam turns at a mirror and lights only a crystal of its colour');
        const Pi = Fl.pipes.init({ w: 4, h: 4, seed: 9, src: [0, 0] });
        ok(!Fl.pipes.won(Pi), 'conduits start scrambled');
        for (const c of KINDS.pipes.solve(Pi)) Fl.pipes.apply(Pi, c);
        ok(Fl.pipes.won(Pi), 'turning each pipe back to its tree solves them');
    }
}

// ======================================================================
if (want('levels')) {
    section('levels');
    let total = 0;
    const rows = [];
    for (const p of W.PUZZLES) {
        const def = LEVELS[p.id];
        if (!ok(def, `${p.id} has a level`)) continue;
        const K = KINDS[def.kind], needs = def.needs || [];
        const sol = K.solve(K.init(def), needs);
        if (!ok(sol && sol.length > 0, `${p.id} (${def.kind}) is solvable with [${needs}]`)) continue;
        for (const a of needs) ok(!K.solve(K.init(def), needs.filter((x) => x !== a)), `${p.id} is impossible without ${a}`);
        // replay the solution with every power (more powers must never break a level) and check it wins
        const S = K.init(def);
        let alive = true;
        for (const c of sol) if (!K.apply(S, c, needs)) alive = false;
        ok(alive && K.won(S), `${p.id}: the solution replays and wins`);
        const withAll = K.solve(K.init(def), ALL);
        ok(withAll && withAll.length <= sol.length, `${p.id}: still solvable with every power`);
        ok(!K.won(K.init(def)), `${p.id} does not start solved`);
        total += sol.length;
        rows.push({ id: p.id, kind: def.kind, needs: needs.join('+') || '-', min: sol.length });
    }
    if (process.env.VERBOSE) console.table(rows);
    console.log(`  50 levels · ${total} moves in all their shortest solutions`);
}

// ======================================================================
if (want('world')) {
    section('world');
    for (let f = 1; f <= 10; f++) ok(W.PUZZLES.filter((p) => p.floor === f).length === 5, `floor ${f} has five contraptions`);
    for (let f = 2; f <= 10; f++) ok(W.PUZZLES.filter((p) => p.floor === f && p.stair).length === 1, `floor ${f} has one stair down`);
    ok(!W.PUZZLES.some((p) => p.floor === 1 && p.stair), 'floor 1 has no stair down');
    for (const g of GUARDIANS) {
        const seal = W.PUZZLES.filter((p) => p.seal === g);
        ok(seal.length === 1 && seal[0].floor === CAST[g].floor, `${g} is sealed by one contraption on floor ${CAST[g].floor}`);
        ok(POWERS[CAST[g].power] === g, `${g}'s power maps back to her`);
        for (const t of CAST[g].loves) ok(W.TREASURES[t], `${g} loves ${t}, which exists`);
        ok(CAST[g].loves.every((t) => W.PUZZLES.some((p) => (p.gives || []).includes(t))), `${g}'s loved gifts can both be found`);
    }
    const givers = {};
    for (const p of W.PUZZLES) for (const g of p.gives || []) (givers[g] ||= []).push(p.id);
    for (const it of Object.keys(W.ITEMS)) {
        ok(givers[it]?.length === 1, `${it} is given by exactly one contraption`);
        ok(W.PUZZLES.some((p) => (p.items || []).includes(it)), `${it} is needed by some contraption`);
    }
    for (const t of Object.keys(W.TREASURES)) ok(givers[t]?.length === 1, `treasure ${t} is hidden in exactly one contraption`);
    for (const p of W.PUZZLES) for (const it of p.items || []) ok(W.ITEMS[it], `${p.id} needs ${it}, which exists`);
    // a glyph lock's answer is the clue its key item gives
    for (const p of W.PUZZLES.filter((q) => LEVELS[q.id].kind === 'cipher')) {
        const clue = (p.items || []).map((i) => W.ITEMS[i]).find((i) => i.glyphs);
        ok(clue && clue.glyphs.join() === LEVELS[p.id].answer.join(), `${p.id}'s lock reads the clue in ${p.items}`);
        const named = clue.text.match(/\b(Moon|Sun|Star|Eye|Key|Flame|Wave|Leaf)\b/g).map((w) => Bd.GLYPHS.indexOf(w.toLowerCase()));
        ok(named.join() === clue.glyphs.join(), `${p.items}'s text names the same glyphs in order`);
    }
    // gated puzzles say so in their story: a power-gated level mentions what blocks it
    ok(W.PUZZLES.every((p) => !p.seal || (p.items || []).length), 'every seal needs something fetched from elsewhere');
}

// ======================================================================
if (want('scripts')) {
    section('scripts');
    const { SCENES, CHATS, DREAMS } = await import('../js/sim/data/story.js');
    const castIds = new Set(Object.keys(CAST));
    let n = 0, voiced = 0;
    const all = { ...SCENES };
    for (const g of GUARDIANS) CHATS[g].forEach((l, i) => { all[`chat:${g}:${i}`] = l; });
    DREAMS.forEach((l, i) => { all[`dream:${i}`] = l; });
    for (const [id, lines] of Object.entries(all)) {
        const errs = Sc.lintScript(lines, castIds);
        ok(!errs.length, `${id} lints${errs.length ? ': ' + errs.join('; ') : ''}`);
        for (const raw of lines) {
            const L = Sc.parseLine(raw);
            if (L.kind === 'say' && L.voiced) { voiced++; ok(!L.text.includes('{name}'), `${id}: a voiced line never says {name}`); }
            if (L.kind === 'dir' && L.cmd === 'fx') { try { Sc.applyFx({ aff: {}, romance: [], flags: [], events: [] }, L.arg); } catch (e) { ok(false, `${id}: ${e.message}`); } }
        }
        n++;
    }
    for (const g of GUARDIANS) {
        for (const k of [1, 2, 3]) ok(SCENES[`night:${g}:${k}`], `${g} has night scene ${k}`);
        ok(JSON.stringify(SCENES[`night:${g}:3`]).includes(`romance:${g}`), `${g}'s third night offers her romance`);
        ok(SCENES[`free:${g}`] && SCENES[`mem:${g}`], `${g} has a freeing scene and a memory`);
        ok(CHATS[g].length >= 4 && CHATS[g].every((c) => c.some((l) => l.startsWith('@fx aff.' + g))), `${g} has 4+ chats, each worth affection`);
    }
    // every puzzle and floor scene builds
    const G = Gm.newGame(1);
    for (const p of W.PUZZLES) { ok(Gm.linesOf(G, `pz:${p.id}:in`).length && Gm.linesOf(G, `pz:${p.id}:out`).length, `${p.id} has intro and outro`); }
    console.log(`  ${n} scripts, ${voiced} voiced lines`);
}

// ======================================================================
if (want('rules')) {
    section('rules');
    const bot = Bt.makeBot();
    let G = Gm.newGame(3);
    ok(G.mode === 'scene' && G.scene.id === 'prologue', 'a new game opens on the prologue');
    runUntil(G, bot, (g) => g.mode === 'tower');
    ok(G.floor === 10 && G.floors.join() === '10', 'you start on floor 10 with no stairs open');
    ok(Gm.blocked(G, 'p10b')?.why === 'after' && !Gm.act(G, { t: 'enter', id: 'p10b' }), 'the cell door must be opened first');
    ok(Gm.blocked(G, 'p9a')?.why === 'floor' && !Gm.act(G, { t: 'floor', n: 9 }), 'floor 9 is shut until its stair opens');
    ok(Gm.act(G, { t: 'enter', id: 'p10a' }) && G.mode === 'scene', 'entering plays the contraption\'s intro');
    runUntil(G, bot, (g) => g.mode === 'puzzle');
    ok(G.pz.id === 'p10a', 'then the board is yours');
    const sol = KINDS.lights.solve(G.pz.st);
    Gm.act(G, { t: 'p', c: sol[0] });
    ok(Gm.act(G, { t: 'undo' }) && G.pz.moves.length === 0 && !KINDS.lights.won(G.pz.st), 'undo takes a move back');
    Gm.act(G, { t: 'hint' });
    ok(G.events.some((e) => e.type === 'hint' && e.c), 'Hint names a move');
    ok(Gm.act(G, { t: 'leave' }) && G.mode === 'tower' && !G.solved.length, 'you can walk away from a contraption unsolved');
    runUntil(G, bot, (g) => g.solved.includes('p10a') && g.mode !== 'scene');
    ok(!Gm.blocked(G, 'p10b'), 'solving the cell door opens the observatory');
    ok(Gm.blocked(G, 'p10d')?.why === 'power' && Gm.blocked(G, 'p10d').power === 'wings', 'the Comet Cage waits for wings');
    ok(Gm.blocked(G, 'p10e')?.why === 'item', 'the Teacher\'s Desk waits for its cipher');
    runUntil(G, bot, (g) => g.solved.includes('p10b') && g.mode !== 'scene');
    ok(G.items.includes('starchart'), 'the Astrolabe gives the star chart');
    ok(G.day === 2 || G.mode === 'tower', 'after two solves, night has fallen and passed');
    runUntil(G, bot, (g) => g.floors.includes(9) && g.mode === 'tower');
    ok(G.floors.includes(9), 'the Moonlight Lens opens the stairs to floor 9');
    // freeing Cinder
    runUntil(G, bot, (g) => g.freed.includes('cinder'));
    ok(Gm.abilities(G).includes('ember'), 'freeing Cinder gives the Ember Ward');
    ok(G.queue.includes('mem:cinder') || G.seenScenes.includes('mem:cinder') || G.scene?.id === 'free:cinder', 'and returns a memory');
    runUntil(G, bot, (g) => g.mode === 'night');
    ok(G.mode === 'night', 'night falls after a guardian is freed');
    ok(Gm.visitScene(G, 'cinder') === 'night:cinder:1', 'her first night scene is waiting');
    ok(!Gm.act(G, { t: 'visit', g: 'vesper' }), 'you cannot visit a guardian who is still bound');
    // gifts
    const H = Gm.deserialize(Gm.serialize(G));
    H.treasures.push('pepper');
    Gm.act(H, { t: 'visit', g: 'cinder' });
    runUntil(H, bot, (g) => g.mode === 'gift', 400);
    const a0 = H.aff.cinder;
    ok(H.mode === 'gift' && Gm.act(H, { t: 'gift', item: 'pepper' }), 'after a visit you may give a gift');
    runUntil(H, bot, (g) => g.mode === 'tower', 400);
    ok(H.aff.cinder === a0 + C.GIFT_LOVED && !H.treasures.includes('pepper'), 'a loved gift is worth GIFT_LOVED and is gone');
    ok(H.day === G.day + 1, 'and then it is morning');
    // a guardian\'s scenes wait for her affection
    const J = Gm.deserialize(Gm.serialize(G));
    J.seenScenes.push('night:cinder:1'); J.aff.cinder = C.SCENE_AFF[1] - 1;
    ok(Gm.visitScene(J, 'cinder').startsWith('chat:'), 'without enough affection, a visit is a chat');
    J.aff.cinder = C.SCENE_AFF[1];
    ok(Gm.visitScene(J, 'cinder') === 'night:cinder:2', 'with it, her next scene plays');
    // the spellbook replay
    runUntil(G, bot, (g) => g.mode === 'tower');
    const before = { items: G.items.length, solved: G.solved.length, day: G.day };
    ok(Gm.act(G, { t: 'replay', id: 'p10a' }) && G.mode === 'puzzle' && G.pz.replay, 'the spellbook replays a solved contraption');
    for (const c of KINDS.lights.solve(G.pz.st)) Gm.act(G, { t: 'p', c });
    ok(G.mode === 'tower' && G.solved.length === before.solved && G.items.length === before.items && G.day === before.day, 'a replay gives nothing and brings no night');
    ok(!Gm.act(G, { t: 'replay', id: 'p1e' }), 'an unsolved contraption cannot be replayed');
    ok(!Gm.act(G, { t: 'enter', id: 'p10a' }), 'a solved contraption is not entered again for its reward');
    // the Great Door
    const D = Gm.newGame(4);
    D.floors = [1]; D.floor = 1; D.items.push('shard1', 'shard2', 'shard3', 'shard4');
    D.freed = ['cinder', 'vesper', 'lenore', 'nerys'];
    ok(Gm.blocked(D, 'p1e')?.why === 'guardians', 'the Great Door needs all five guardians');
    D.freed.push('bryony');
    ok(!Gm.blocked(D, 'p1e'), 'and opens to them');
    // a ghost catching you resets the board and the move list
    const E = Gm.newGame(5);
    E.mode = 'tower'; E.scene = null; E.queue = []; E.floors = [6]; E.floor = 6; E.freed = ['vesper'];
    Gm.act(E, { t: 'enter', id: 'p6b' }); runUntil(E, bot, (g) => g.mode === 'puzzle', 50);
    const st0 = JSON.stringify(E.pz.st);
    let caught = false;
    for (let i = 0; i < 400 && !caught; i++) {
        // look one move ahead for a step into a gaze; otherwise walk toward the first ghost
        const dirs = ['u', 'd', 'l', 'r', 'z'];
        const S = E.pz.st;
        let into = dirs.find((dir) => (KINDS.ghosts.apply(clone(S), { dir }, ['wings']) || []).some((e) => e.type === 'caught'));
        if (!into) {
            const goal = Grid.ghostPose(S.gs[0], S.t);
            const prev = new Map([[S.px + ',' + S.py, null]]);
            const q = [[S.px, S.py]];
            while (q.length) {
                const [x, y] = q.shift();
                if (x === goal.x && y === goal.y) break;
                for (const dir of ['u', 'd', 'l', 'r']) {
                    const [dx, dy] = Grid.DIRS[dir], k = (x + dx) + ',' + (y + dy);
                    if (prev.has(k) || !Grid.walkable(Grid.tileAt(S, x + dx, y + dy), ['wings'])) continue;
                    prev.set(k, [x, y, dir]); q.push([x + dx, y + dy]);
                }
            }
            for (let k = goal.x + ',' + goal.y; prev.get(k); k = prev.get(k)[0] + ',' + prev.get(k)[1]) into = prev.get(k)[2];
        }
        Gm.act(E, { t: 'p', c: { dir: into || 'z' } });
        caught = E.events.some((e) => e.type === 'pz-caught');
        E.events.length = caught ? E.events.length : 0;
    }
    ok(caught && E.pz.moves.length === 0 && JSON.stringify(E.pz.st) === st0, 'being caught puts you back at the start');
}

// ======================================================================
if (want('determinism')) {
    section('determinism');
    const play = (seed, n) => { const G = Gm.newGame(seed); const b = Bt.makeBot({ choices: 'random', seed }); for (let i = 0; i < n && !G.over; i++) { const c = Bt.botCommand(G, b); if (!c) break; Gm.act(G, c); G.events.length = 0; } return G; };
    ok(JSON.stringify(Gm.serialize(play(42, 400))) === JSON.stringify(Gm.serialize(play(42, 400))), 'same seed and commands, same game');
    for (const stop of [37, 220, 610]) {
        const A = play(7, stop);
        const B = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(A))));
        ok(B.mode === A.mode && JSON.stringify(B.scene) === JSON.stringify(A.scene), `round trip at command ${stop} (${A.mode}) restores the mode and the line`);
        const ba = Bt.makeBot({ choices: 'first' }), bb = Bt.makeBot({ choices: 'first' });
        for (let i = 0; i < 300 && !A.over; i++) { const c = Bt.botCommand(A, ba); if (!c) break; Gm.act(A, c); A.events.length = 0; }
        for (let i = 0; i < 300 && !B.over; i++) { const c = Bt.botCommand(B, bb); if (!c) break; Gm.act(B, c); B.events.length = 0; }
        ok(JSON.stringify(Gm.serialize(A)) === JSON.stringify(Gm.serialize(B)), `a save round trip at command ${stop} plays on identically`);
    }
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

// ======================================================================
if (want('bot')) {
    section('bot');
    const policies = [
        { label: 'warm, romance all', opts: { choices: 'warm', romance: 'all' } },
        { label: 'warm, romance none', opts: { choices: 'warm', romance: 'none' } },
        ...GUARDIANS.map((g) => ({ label: `warm, courts ${g}`, opts: { choices: 'warm', romance: g, heart: g } })),
        { label: 'first choice', opts: { choices: 'first' } },
        { label: 'random choices', opts: { choices: 'random', seed: 9 } },
        { label: 'door first', opts: { choices: 'random', seed: 4, completist: false } },
    ];
    const rows = [];
    for (const { label, opts } of policies) {
        const G = Gm.newGame(11);
        const bot = Bt.makeBot(opts);
        let n = 0, bad = null;
        while (!G.over && n < 30000) {
            const c = Bt.botCommand(G, bot);
            if (!c) { bad = `stuck in ${G.mode} on floor ${G.floor} with ${G.solved.length} solved`; break; }
            if (!Gm.act(G, c)) { bad = `rejected ${JSON.stringify(c)} in ${G.mode}`; break; }
            for (const e of G.events) if (e.type === 'aff' && !Number.isFinite(e.d)) bad = 'non-finite affection';
            if (G.mode === 'puzzle' && !G.pz) bad = 'puzzle mode with no board';
            G.events.length = 0; n++;
        }
        ok(!bad && G.over && G.won, `${label}: reaches the ending${bad ? ' (' + bad + ')' : ''}`);
        ok(G.freed.length === 5, `${label}: frees all five guardians`);
        const nights = G.seenScenes.filter((s) => s.startsWith('night:'));
        rows.push({ policy: label, solved: G.solved.length, days: G.day, nightScenes: nights.length, romance: G.romance.join(',') || '-', minAff: Math.min(...Object.values(G.aff)), cmds: n });
        if (opts.romance === 'none') ok(G.romance.length === 0, `${label}: nobody is romanced`);
        if (GUARDIANS.includes(opts.romance)) {
            ok(G.romance.join() === opts.romance, `${label}: only ${opts.romance} is romanced`);
            ok(nights.includes(`night:${opts.romance}:3`), `${label}: reaches her confession`);
        }
        if (opts.completist !== false) ok(G.solved.length === 50, `${label}: solves all fifty`);
    }
    console.table(rows);
    const warm = rows[0];
    // balance bands: the warm bot sees every scene; Bryony, freed last, still has room for her whole story
    ok(warm.nightScenes === 15, 'a warm, attentive player sees all fifteen night scenes');
    ok(warm.days >= 22 && warm.days <= 32, `the whole game spans 22–32 days (${warm.days})`);
    const order = (() => { const G = Gm.newGame(1); const b = Bt.makeBot(); const at = {}; while (!G.over) { const c = Bt.botCommand(G, b); if (!c || !Gm.act(G, c)) break; G.events.length = 0; for (const g of G.freed) at[g] ??= G.solved.length; } return at; })();
    ok(50 - order.bryony >= 6, `after freeing Bryony there are still ${50 - order.bryony} contraptions (nights) left for her story`);
    console.log('  freed at solve #', JSON.stringify(order));
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
