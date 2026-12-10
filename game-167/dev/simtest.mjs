/**
 * simtest.mjs — headless checks of WORLDBREAK's fight simulation. No browser.
 *
 *   node game-167/dev/simtest.mjs            # everything (about twenty seconds)
 *   ONLY=rules,tag node game-167/dev/simtest.mjs
 *   GAMES=60 VERBOSE=1 node game-167/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock.
 * 2. roster: every one of the 168 fighters builds a kit with valid frame data, has a sprite, a head
 *    and unique move names, and every story line names a real fighter.
 * 3. rules: chains and cancels, guarding high and low, throws and throw breaks, the buffer surviving
 *    hitstop, supers and meter, the time-out, the training dummy.
 * 4. tag: tagging in and out, assists, tag cancels and crossover supers, red health recovering on
 *    the bench, the next teammate jumping in after a KO.
 * 5. determinism: same seed and inputs → same fight; a save round trip mid-fight plays on identically.
 * 6. bot: GAMES bot-vs-bot matches finish, with per-step invariants; a level 8 bot beats a level 1.
 * 7. trainer: for every playable fighter, pressing what each Trainer lesson says passes that lesson, the
 *    signature combo included, and nothing else passes it.
 * 8. controls: a double tap back is a backdash that outruns walking (and forward a dash), holding back walks
 *    away from a CPU instead of freezing, L+H throws, and two buttons a frame or two apart still count as
 *    pressed together (throw, super, ultimate) while ones further apart don't.
 * 9. pace: the CPU leaves a passive player gaps (it attacks less than half the time at Normal), and gets
 *    busier level by level.
 * 10. tutorial: doing what each tutorial lesson says passes it, all fifteen in order, and the player can't
 *    be knocked out meanwhile.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const GAMES = +(process.env.GAMES || 30);
const want = (name) => !ONLY.length || ONLY.includes(name);

const M = await import('../js/sim/match.js');
const Bt = await import('../js/sim/bot.js');
const Fi = await import('../js/sim/fighters.js');
const St = await import('../js/sim/story.js');
const Sp = await import('../js/view/spritemeta.js');
const C = await import('../js/config.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);

/** A match already past the intro, the two point fighters placed at x0 and x1. */
function ready(teams, o = {}) {
    const G = M.newMatch({ seed: 5, teams, ...o });
    while (G.phase !== 'fight') M.step(G, []);
    G.events.length = 0;
    const [A, B] = [M.pointOf(G.teams[0]), M.pointOf(G.teams[1])];
    A.x = o.x0 ?? -60; B.x = o.x1 ?? 30;
    A.face = 1; B.face = -1;
    return G;
}
/** Run frames; script maps frame index → [input0, input1] or a function. Returns the events. */
function run(G, frames, script = {}) {
    const ev = [];
    for (let i = 0; i < frames; i++) {
        const s = typeof script === 'function' ? script(i, G) : script[i];
        M.step(G, s || []);
        ev.push(...G.events); G.events.length = 0;
    }
    return ev;
}
const count = (ev, type, f = () => true) => ev.filter((e) => e.type === type && f(e)).length;
const P0 = (G) => M.pointOf(G.teams[0]), P1 = (G) => M.pointOf(G.teams[1]);

// ---------------------------------------------------------------------------- purity
if (want('purity')) {
    section('purity');
    const files = [...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f), 'js/rng.js', 'js/config.js'];
    for (const f of files) {
        // comments and string literals (the fighters' bios mention windows and documents) are not code
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/`[^`]*`/g, '``').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
        ok(!/\b(document|window|localStorage|Math\.random|Date\.now|performance\.now|requestAnimationFrame)\b/.test(src), `${f} is pure`);
        ok(!/from '\.\.\/(view|ui|audio|input|main)/.test(src) && !/from '\.\/(view|ui|audio|input|main)/.test(src), `${f} imports no front end`);
    }
}

// ---------------------------------------------------------------------------- roster
if (want('roster')) {
    section('roster');
    ok(Fi.FIGHTERS.length === 168 && Fi.PLAYABLE.length === 166, `166 playable fighters and 2 bosses (${Fi.FIGHTERS.length})`);
    let bad = 0;
    for (const F of Fi.FIGHTERS) {
        const K = M.kitOf(F.key);
        if (!Sp.SPRITES[F.key]) { bad++; console.log('  no sprite', F.key); }
        if (!fs.existsSync(path.join(ROOT, 'art/fighters', F.key + '.webp'))) { bad++; console.log('  no sprite file', F.key); }
        const moves = [...Object.values(K.normals), ...Object.values(K.sp), K.sup, K.ult, K.assist, K.tagin];
        for (const m of moves) {
            if (!(m.startup >= 1 && m.active >= 1 && m.recovery >= 0)) { bad++; console.log('  bad frames', F.key, m.id); }
            if (!m.box && !m.proj && !m.spawn && !m.warp && !m.buff && m.guard !== 'throw' && !m.counterMove) { bad++; console.log('  move does nothing', F.key, m.id); }
        }
        const names = K.list.map((x) => x.name);
        if (new Set(names).size !== names.length) { bad++; console.log('  repeated move name', F.key, names); }
        if (!(K.stats.hp > 0 && K.stats.walk > 0)) bad++;
    }
    ok(bad === 0, 'every kit is valid, every fighter has art');
    const sigs = new Set(Fi.PLAYABLE.map((k) => Object.values(M.kitOf(k).sp).map((m) => m.kind).join(',') + M.kitOf(k).sup.kind));
    ok(sigs.size >= 60, `movesets vary: ${sigs.size} different special sets across 166 fighters`);
    const lines = [...St.PROLOGUE, ...St.EPILOGUE, ...St.CHAPTERS.flatMap((c) => [...c.pre, ...c.post])];
    ok(lines.every((l) => l.who === '' || Fi.BY_KEY[l.who]), 'every story line names a real fighter');
    ok(St.CHAPTERS.every((c) => c.foes.every((k) => Fi.BY_KEY[k]) && fs.existsSync(path.join(ROOT, 'art/stages', c.stage + '.webp'))), 'every chapter has real foes and a stage');
    ok(St.CHAPTERS.length === 12 && St.CHAPTERS.at(-1).foes[0] === 'untitled2', 'twelve chapters ending with the Final Build');
}

// ---------------------------------------------------------------------------- rules
if (want('rules')) {
    section('rules');
    // the signature chain: ↓L, L, H, special, super, each pressed after the last connects
    {
        const G = ready([['c001'], ['c022']], { meter: [100, 0] });
        const ev = run(G, 240, { 0: [{ y: 1, L: true }], 9: [{ L: true }], 19: [{ H: true }], 34: [{ x: 1, S: true }], 56: [{ S: true, H: true }] });
        const hits = count(ev, 'hit', (e) => e.side === 0);
        ok(hits >= 8, `↓L L H →S super chains (${hits} hits)`);
        ok(count(ev, 'super') === 1, 'the combo ends in a super');
        const G2 = ready([['c001'], ['c022']], { meter: [100, 0] });
        run(G2, 2, { 0: [{ S: true, H: true }] });
        ok(G2.teams[0].meter === 0, 'the super spends its bar');
        ok(P1(G).hp < P1(G).maxHp * 0.8, `a full combo does real damage (${Math.round(P1(G).maxHp - P1(G).hp)})`);
    }
    // a press made during hitstop still comes out once the hitstop ends
    {
        const G = ready([['c089'], ['c022']]);
        const ev = run(G, 80, { 0: [{ H: true }], 13: [{ S: true }] });
        const h = ev.findIndex((e) => e.type === 'hit');
        ok(h >= 0 && count(ev, 'special') === 1, 'a special pressed in hitstop cancels the heavy');
    }
    // guarding: back blocks a mid; standing doesn't block a low; crouching doesn't block an overhead
    {
        const G = ready([['c001'], ['c022']]);
        let ev = run(G, 40, (i) => [i === 0 ? { H: true } : {}, { x: 1 }]);
        ok(count(ev, 'block') === 1 && count(ev, 'hit') === 0, 'holding back blocks a heavy');
        const G2 = ready([['c001'], ['c022']]);
        ev = run(G2, 40, (i) => [i === 0 ? { y: 1, H: true } : {}, { x: 1 }]);
        ok(count(ev, 'hit') === 1, 'a sweep hits a standing guard');
        const G3 = ready([['c001'], ['c022']]);
        ev = run(G3, 40, (i) => [i === 0 ? { y: 1, H: true } : {}, { x: 1, y: 1 }]);
        ok(count(ev, 'block') === 1, 'crouching back blocks the sweep');
        const G4 = ready([['c001'], ['c022']], { x0: -220, x1: 0 });
        ev = run(G4, 70, (i) => [i < 3 ? { x: 1, y: -1 } : i === 30 ? { H: true } : {}, { x: 1, y: 1 }]);
        ok(count(ev, 'hit') === 1, 'a jumping heavy hits a crouching guard (it is an overhead)');
    }
    // throws, and breaking one
    {
        const G = ready([['c001'], ['c022']]);
        let ev = run(G, 60, { 0: [{ x: 1, H: true }] });
        ok(count(ev, 'throw') === 1 && P1(G).hp < P1(G).maxHp, '→H up close throws');
        const G2 = ready([['c001'], ['c022']]);
        ev = run(G2, 60, { 0: [{ x: 1, H: true }], 6: [{}, { L: true }] });
        ok(count(ev, 'tech') === 1 && P1(G2).hp === P1(G2).maxHp, 'L pressed as the throw lands breaks it');
    }
    // time-out: the side with more health wins
    {
        const G = ready([['c001'], ['c022']], { timer: 2 });
        P1(G).hp -= 100;
        const ev = run(G, 400);
        ok(count(ev, 'timeup') === 1 && G.teams[0].wins === 1, 'time out goes to the healthier side');
    }
    // solo matches are best of three rounds
    {
        const G = M.newMatch({ seed: 2, teams: [['c001'], ['c022']] });
        ok(G.rounds === 2, 'a solo match needs two round wins');
        const G3 = M.newMatch({ seed: 2, teams: [['c001', 'c002', 'c003'], ['c022', 'c023', 'c024']] });
        ok(G3.rounds === 1, 'a team match is one elimination round');
    }
    // the training dummy is never knocked out
    {
        const G = ready([['c001'], ['c022']], { training: { dummy: 'stand', meter: 'inf', dummySide: 1 } });
        P1(G).hp = 5;
        run(G, 100, { 0: [{ H: true }] });
        ok(P1(G).hp >= 1 && !P1(G).dead && G.phase === 'fight', 'the training dummy survives at 1 HP');
    }
}

// ---------------------------------------------------------------------------- tag
if (want('tag')) {
    section('tag');
    const team = ['c001', 'c028', 'c137'];
    {
        const G = ready([team, ['c022', 'c064', 'c014']], { x0: -300, x1: 100 });
        const ev = run(G, 90, { 0: [{ T: true }] });
        ok(count(ev, 'tag') === 1 && P0(G).key === 'c028', 'T tags Lyra in');
        ok(G.teams[0].f[0].field === 'bench', 'Nova is on the bench once she has left');
        const again = run(G, 10, { 0: [{ T: true }] });
        ok(count(again, 'tag') === 0, 'tags have a cooldown');
    }
    {
        const G = ready([team, ['c022', 'c064', 'c014']], { x0: -200, x1: 60 });
        const ev = run(G, 120, { 0: [{ y: 1, T: true }] });
        ok(count(ev, 'assist') === 1 && P0(G).key === 'c001', '↓T calls an assist and the point fighter stays');
        ok(count(ev, 'hit', (e) => e.side === 0) + count(ev, 'block', (e) => e.side === 0) >= 1 || count(ev, 'proj') >= 1, 'the assist attacks');
        ok(G.teams[0].f[1].field === 'bench', 'the assist goes back to the bench');
    }
    {
        const G = ready([team, ['c022', 'c064', 'c014']], { meter: [100, 0] });
        const ev = run(G, 90, { 0: [{ H: true }], 12: [{ T: true }] });
        ok(count(ev, 'tag', (e) => e.cancel) === 1 && G.teams[0].meter < 100, 'T after a hit is a tag cancel and costs a bar');
    }
    {
        const G = ready([team, ['c022', 'c064', 'c014']], { meter: [300, 0] });
        const ev = run(G, 70, { 0: [{ S: true, H: true }], 62: [{ T: true }] });
        const dhc = run(G, 90);
        ok(count([...ev, ...dhc], 'tag', (e) => e.dhc) === 1 && count([...ev, ...dhc], 'super') === 2, 'T during a super brings the partner in with their super');
    }
    {
        const G = ready([team, ['c022', 'c064', 'c014']], { x0: -300, x1: 100 });
        const nova = P0(G);
        nova.hp = 600; nova.rec = 800;
        run(G, 400, { 0: [{ T: true }] });
        ok(nova.field === 'bench' && nova.hp > 600 && nova.hp <= 800, `red health recovers on the bench (${Math.round(nova.hp)})`);
    }
    {
        // a crossover out of a grab super used to leave its victim held (frozen and flashing) for good
        const G = ready([['c016', 'c001', 'c028'], ['c014', 'c019', 'c045']]);
        G.teams[0].meter = 300;
        const victim = P1(G);
        const ev = run(G, 200, { 0: [{ S: true, H: true }], 48: [{ T: true }] });
        ok(count(ev, 'grab') === 1 && count(ev, 'tag', (e) => e.dhc) === 1, 'a grab super can cross over');
        ok(victim.st !== 'held' && victim.st !== 'thrown' && victim.held === -1, `the grabbed fighter is let go when the grabber leaves (${victim.st})`);
        const grabber = G.teams[0].f[0];
        ok(!grabber.lock && !grabber.grab, 'leaving a move drops its hold');
    }
    {
        const G = ready([team, ['c022', 'c064', 'c014']]);
        P0(G).hp = 1;
        const ev = run(G, 400, { 0: [{}, { H: true }] });
        ok(count(ev, 'ko') === 1 && count(ev, 'enter') === 1 && P0(G).key === 'c028' && G.phase === 'fight', 'a KO brings in the next teammate');
    }
    {
        const G = ready([['c001'], ['c022', 'c064']]);
        G.teams[1].f[0].hp = 1; G.teams[1].f[1].dead = true; G.teams[1].f[1].hp = 0; G.teams[1].f[1].field = 'ko';
        const ev = run(G, 400, { 0: [{ H: true }] });
        ok(count(ev, 'roundWin', (e) => e.side === 0) === 1, 'knocking out the last fighter wins the round');
    }
}

// ---------------------------------------------------------------------------- determinism
if (want('determinism')) {
    section('determinism');
    const play = (G, n, b0, b1) => { for (let i = 0; i < n; i++) M.step(G, [Bt.botInput(G, 0, b0), Bt.botInput(G, 1, b1)]); G.events.length = 0; };
    const teams = [['c001', 'c028', 'c137'], ['c022', 'c064', 'c014']];
    const A = M.newMatch({ seed: 9, teams }), B = M.newMatch({ seed: 9, teams });
    play(A, 3000, Bt.makeBot(6, 1), Bt.makeBot(5, 2));
    play(B, 3000, Bt.makeBot(6, 1), Bt.makeBot(5, 2));
    ok(JSON.stringify(M.serialize(A)) === JSON.stringify(M.serialize(B)), 'same seed and inputs give the same fight');
    // save mid-fight, load, and both copies play on identically
    const C1 = M.deserialize(JSON.parse(JSON.stringify(M.serialize(A))));
    const inputs = [];
    for (let i = 0; i < 1200; i++) inputs.push([{ x: Math.sin(i / 30), y: i % 90 < 6 ? -1 : 0, L: i % 17 === 0, H: i % 29 === 0, S: i % 53 === 0, T: i % 401 === 0 }, { x: -1, H: i % 23 === 0 }]);
    for (const inp of inputs) { M.step(A, inp); M.step(C1, inp); }
    A.events.length = 0; C1.events.length = 0;
    ok(JSON.stringify(M.serialize(A)) === JSON.stringify(M.serialize(C1)), 'a save round trip plays on identically');
    let refused = false;
    try { M.deserialize({ v: 99 }); } catch { refused = true; }
    ok(refused, 'an unknown save version is refused');
}

// ---------------------------------------------------------------------------- bot
if (want('bot')) {
    section('bot');
    let ended = 0, bad = 0, frames = 0, hitsTotal = 0;
    for (let g = 0; g < GAMES; g++) {
        const pick = (k) => Fi.PLAYABLE[(g * 37 + k * 53) % Fi.PLAYABLE.length];
        const size = 1 + (g % 3);
        const teams = [[0, 1, 2].slice(0, size).map(pick), [3, 4, 5].slice(0, size).map(pick)];
        const G = M.newMatch({ seed: g + 1, teams });
        const b = [Bt.makeBot(3 + (g % 6), g * 2 + 1), Bt.makeBot(3 + ((g + 3) % 6), g * 2 + 2)];
        let n = 0;
        while (G.phase !== 'end' && n < 60 * 60 * 10) {
            M.step(G, [Bt.botInput(G, 0, b[0]), Bt.botInput(G, 1, b[1])]);
            for (const e of G.events) if (e.type === 'hit') hitsTotal++;
            G.events.length = 0;
            n++;
            for (const T of G.teams) {
                const P = M.pointOf(T);
                if (!Number.isFinite(P.x) || !Number.isFinite(P.y) || P.y < -0.01 || Math.abs(P.x) > C.STAGE_HALF + 1) { bad++; break; }
                if (T.meter < 0 || T.meter > C.METER_MAX) bad++;
                if (T.f.filter((f) => f.field === 'point').length > 1) bad++;
            }
        }
        frames += n;
        if (G.phase === 'end') ended++;
    }
    ok(bad === 0, 'invariants hold every step (positions, meter, one point fighter per side)');
    ok(ended === GAMES, `${ended}/${GAMES} bot matches finish`);
    console.log(`  average match ${(frames / GAMES / 60).toFixed(0)} s, ${Math.round(hitsTotal / GAMES)} hits`);
    let strong = 0;
    for (let g = 0; g < 8; g++) {
        const G = M.newMatch({ seed: 100 + g, teams: [['c001', 'c137'], ['c018', 'c126']] });
        const b = g % 2 ? [Bt.makeBot(1, g), Bt.makeBot(8, g + 50)] : [Bt.makeBot(8, g), Bt.makeBot(1, g + 50)];
        let n = 0;
        while (G.phase !== 'end' && n < 60 * 60 * 10) { M.step(G, [Bt.botInput(G, 0, b[0]), Bt.botInput(G, 1, b[1])]); G.events.length = 0; n++; }
        if (G.winner === (g % 2 ? 1 : 0)) strong++;
    }
    ok(strong >= 6, `a level 8 bot beats a level 1 bot (${strong}/8)`);
}

if (want('trainer')) {
    section('trainer');
    const Tr = await import('../js/trainer.js');
    // what a player presses for each lesson: steps of { x, y, b (buttons, pressed on the step's first frame), n frames }
    const DIR = { N: {}, F: { x: 1 }, D: { y: 1 }, U: { x: -1 } };
    const press = (K, id) => {
        if (id === 'L5') return [{ b: ['L'], n: 2 }];
        if (id === 'H5') return [{ b: ['H'], n: 2 }];
        if (id === 'L2') return [{ y: 1, b: ['L'], n: 2 }];
        if (id === 'H2') return [{ y: 1, b: ['H'], n: 2 }];
        if (id === 'air') return [{ y: -1, n: 6 }, { n: 4 }, { b: ['L'], n: 2 }];
        if (id === 'A') return [{ y: -1, n: 6 }, { n: 4 }, { b: ['S'], n: 2 }];
        if (id === 'throw') return [{ b: ['L', 'H'], n: 2 }];
        if (id === 'sup') return [{ b: ['S', 'H'], n: 2 }];
        if (id === 'ult') return [{ y: 1, b: ['S', 'H'], n: 2 }];
        return [{ ...DIR[id], b: ['S'], n: 2 }];
    };
    // the signature combo, as the lesson says: each part pressed the moment the one before connects
    const playCombo = (G, tr, K, parts = K.combo) => {
        const D = M.pointOf(G.teams[1]);
        let i = 0, wait = 0, seen = 0, idle = 0;
        for (let f = 0; f < 600; f++) {
            let inp = {};
            if (D.combo > 0 && D.combo !== seen) wait = 1;
            seen = D.combo;
            if (i < parts.length && (i === 0 || wait > 0) && (wait === 0 || --wait === 0)) {
                const p = press(K, parts[i] === 'sup' ? 'sup' : parts[i])[0];
                inp = { x: p.x || 0, y: p.y || 0, ...Object.fromEntries(p.b.map((b) => [b, true])) };
                i++; wait = -1;
            }
            M.step(G, [inp, {}]); G.events.length = 0;
            const l = tr.watch(G);
            if (l) return l;
            if (i >= parts.length && ++idle > 120) break;
        }
        return null;
    };
    const play = (G, tr, steps, extra = 90) => {
        const list = steps.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ x: s.x || 0, y: s.y || 0, L: false, H: false, S: false, T: false, ...(i === 0 ? Object.fromEntries((s.b || []).map((b) => [b, true])) : {}) })));
        for (let i = 0; i < list.length + extra; i++) {
            M.step(G, [list[i] || {}, {}]); G.events.length = 0;
            const l = tr.watch(G);
            if (l) return l;
        }
        return null;
    };
    const tr0 = { dummy: 'stand', meter: 'inf', dummySide: 1 };
    let passed = 0, total = 0;
    const miss = [];
    for (const key of Fi.PLAYABLE) {
        const lessons = Tr.lessonsFor(key);
        const K = M.kitOf(key);
        for (const [i, l] of lessons.entries()) {
            const G = ready([[key], ['c001']], { training: tr0, meter: [300, 0], x0: -40, x1: l.id === 'throw' || l.id === 'combo' ? 20 : 60 });
            const tr = new Tr.Trainer(key);
            tr.go(i);
            total++;
            const got = l.id === 'combo' ? playCombo(G, tr, K) : play(G, tr, press(K, l.id));
            if (got && got.id === l.id) passed++; else miss.push(`${key}:${l.id}`);
        }
    }
    ok(miss.length === 0, `every lesson passes when played as written (${passed}/${total})${miss.length ? ': ' + miss.slice(0, 12).join(' ') : ''}`);
    // the wrong move passes nothing: a jab during the sweep lesson, or a combo cut short
    {
        const G = ready([['c001'], ['c021']], { training: tr0 });
        const tr = new Tr.Trainer('c001'); tr.go(3);
        ok(play(G, tr, [{ b: ['L'], n: 2 }], 40) === null, 'a jab does not pass the sweep lesson');
        const G2 = ready([['c001'], ['c021']], { training: tr0, meter: [300, 0] });
        const t2 = new Tr.Trainer('c001'); t2.go(t2.lessons.length - 1);
        ok(playCombo(G2, t2, M.kitOf('c001'), M.kitOf('c001').combo.slice(0, 3)) === null, 'half the combo does not pass the combo lesson');
    }
}

// ---------------------------------------------------------------------------- controls
if (want('controls')) {
    section('controls');
    const seqRun = (G, xs, n = 40) => { for (let i = 0; i < n; i++) M.step(G, [{ x: xs[i] ?? 0 }, {}]); G.events.length = 0; };
    const dist = (key, xs, n) => { const G = ready([[key], ['c021']], { x0: -100, x1: 200 }); const x0 = P0(G).x; seqRun(G, xs, n); return P0(G).x - x0; };
    for (const key of ['c001', 'c014', 'c096']) {
        const bd = dist(key, [-1, -1, 0, 0, -1, -1], 24), walk = dist(key, [-1, -1, -1, -1, -1, -1, ...Array(18).fill(-1)], 24);
        ok(bd < -110 && bd < walk * 1.6, `${key}: a double tap back is a backdash (${Math.round(bd)} px in 0.4 s, walking ${Math.round(walk)})`);
        const fd = dist(key, [1, 1, 0, 0, 1, 1], 24);
        ok(fd > 100, `${key}: a double tap forward dashes in (${Math.round(fd)} px)`);
    }
    {   // two taps too far apart are two walks, not a dash
        const G = ready([['c001'], ['c021']], { x0: -100, x1: 200 });
        let dashed = false;
        for (let i = 0; i < 60; i++) { M.step(G, [{ x: [0, 1].includes(i) || [30, 31].includes(i) ? -1 : 0 }, {}]); if (P0(G).st === 'backdash') dashed = true; }
        ok(!dashed, 'taps half a second apart are not a backdash');
    }
    {   // holding back against a CPU walks away instead of standing frozen in guard
        const G = ready([['c001'], ['c021']], { x0: -100, x1: 100 });
        const b = Bt.makeBot(4, 9), x0 = P0(G).x;
        let hits = 0;
        for (let i = 0; i < 180; i++) { M.step(G, [{ x: -1 }, Bt.botInput(G, 1, b)]); hits += count(G.events, 'hit', (e) => e.side === 1); G.events.length = 0; }
        ok(P0(G).x - x0 < -250, `holding back walks away from a CPU (${Math.round(P0(G).x - x0)} px in 3 s, ${hits} hits taken)`);
    }
    const first = (seq, meter = 0) => {
        const G = ready([['c001'], ['c021']], { x0: -40, x1: 30, meter: [meter, 0] });
        const seen = [];
        for (let i = 0; i < 30; i++) { M.step(G, [seq[i] || {}, {}]); const P = P0(G); if (P.st === 'attack' && seen[seen.length - 1] !== P.mid) seen.push(P.mid); G.events.length = 0; }
        return seen;
    };
    ok(first({ 2: { L: true, H: true } }).includes('throw'), 'L+H up close throws');
    ok(first({ 2: { L: true }, 3: { H: true } }).includes('throw'), 'L then H a frame later still throws');
    ok(first({ 2: { H: true }, 4: { L: true } }).includes('throw'), 'H then L two frames later still throws');
    ok(!first({ 2: { L: true }, 7: { H: true } }).includes('throw'), 'L then H five frames later is a light then a heavy, not a throw');
    ok(first({ 2: { S: true }, 3: { H: true } }, 100).includes('sup'), 'S then H a frame later is the super, with a bar');
    ok(!first({ 2: { S: true }, 3: { H: true } }, 0).includes('sup'), '… and not without one');
    ok(first({ 2: { S: true, y: 1 }, 3: { H: true, y: 1 } }, 300).includes('ult'), '↓S then ↓H a frame later is the ultimate, with three bars');
    {   // a throw from L+H with nobody in reach whiffs; back + L+H throws them behind
        const G = ready([['c001'], ['c021']], { x0: -300, x1: 200 });
        const ev = run(G, 40, { 2: [{ L: true, H: true }] });
        ok(count(ev, 'throw') === 0 && P1(G).hp === P1(G).maxHp, 'L+H out of reach whiffs');
    }
}

// ---------------------------------------------------------------------------- response
if (want('response')) {
    section('response');
    // how many sim frames pass between a press and the thing it asks for
    const after = (G, inp, done, n = 40) => {
        for (let i = 0; i < n; i++) { M.step(G, [i === 0 ? inp : (inp.hold ? inp : {}), {}]); const ev = [...G.events]; G.events.length = 0; if (done(G, ev)) return i; }
        return Infinity;
    };
    const near = () => ready([['c001'], ['c021']], { x0: -40, x1: 30 });
    ok(after(near(), { L: true }, (G) => P0(G).st === 'attack') === 0, 'a press starts its move on the same frame');
    {
        const G = near();
        const hitAt = after(G, { L: true }, (g, ev) => ev.some((e) => e.type === 'hit' || e.type === 'block'));
        ok(hitAt <= 4, `the light connects within 4 frames of the press (${hitAt})`);
    }
    {
        const G = near();
        const at = after(G, { H: true }, (g, ev) => ev.some((e) => e.type === 'hit' || e.type === 'block'));
        ok(at <= 7, `the heavy connects within 7 frames (${at})`);
        // and the hit's freeze is short
        let stop = 0; while (G.hitstop > 0 || stop === 0) { M.step(G, []); G.events.length = 0; stop++; if (stop > 30) break; }
        ok(stop <= 9, `a heavy's hitstop is short (${stop} frames)`);
    }
    {
        const G = ready([['c001'], ['c021']], { x0: -300, x1: 200 });
        const at = after(G, { y: -1, hold: true }, (g) => P0(g).y > 0);
        ok(at <= 2, `up leaves the ground within 2 frames (${at})`);
    }
    {
        const G = ready([['c001'], ['c021']], { x0: -300, x1: 200 });
        const x0 = P0(G).x;
        M.step(G, [{ x: 1 }, {}]);
        ok(P0(G).x > x0, 'holding forward moves on the first frame');
    }
    {   // a press made late in a whiffed heavy's recovery comes out on its first free frame
        const G = ready([['c001'], ['c021']], { x0: -400, x1: 200 });
        M.step(G, [{ H: true }, {}]); G.events.length = 0;
        let i = 0; while (P0(G).st === 'attack' && P0(G).mid === 'H5') { M.step(G, []); i++; }
        const total = i;
        const G2 = ready([['c001'], ['c021']], { x0: -400, x1: 200 });
        M.step(G2, [{ H: true }, {}]); G2.events.length = 0;
        let j = 0, next = -1;
        for (; j < total + 12; j++) {
            M.step(G2, [j === total - 9 ? { L: true } : {}, {}]); G2.events.length = 0;
            if (P0(G2).st === 'attack' && P0(G2).mid === 'L5') { next = j; break; }
        }
        ok(next >= 0 && next <= total, `a light pressed 9 frames before a heavy ends is buffered and comes out at once (frame ${next} of ${total})`);
    }
    {   // the second tap of a dash dashes on that frame
        const G = ready([['c001'], ['c021']], { x0: -100, x1: 200 });
        const xs = [-1, -1, 0, 0, -1];
        let st = '';
        for (let i = 0; i < xs.length; i++) { M.step(G, [{ x: xs[i] }, {}]); st = P0(G).st; }
        ok(st === 'backdash', `the second tap back starts the backdash at once (${st})`);
    }
}

// ---------------------------------------------------------------------------- pace
if (want('pace')) {
    section('pace');
    // the CPU against a player who stands there: share of time attacking, per level
    const busy = (lvl) => {
        let att = 0, n = 0;
        for (let g = 0; g < 12; g++) {
            const G = ready([[Fi.PLAYABLE[(g * 7) % Fi.PLAYABLE.length]], [Fi.PLAYABLE[(g * 13 + 5) % Fi.PLAYABLE.length]]], { x0: -150, x1: 150 });
            const b = Bt.makeBot(lvl, g + 3);
            for (let i = 0; i < 900 && G.phase === 'fight'; i++) { M.step(G, [{}, Bt.botInput(G, 1, b)]); G.events.length = 0; if (P1(G).st === 'attack') att++; n++; }
        }
        return att / n;
    };
    const b2 = busy(2), b4 = busy(4), b8 = busy(8);
    console.log(`  attacking: easy ${(b2 * 100).toFixed(0)}%, normal ${(b4 * 100).toFixed(0)}%, champion ${(b8 * 100).toFixed(0)}% of the time`);
    ok(b4 < 0.45, 'at Normal the CPU attacks less than half the time');
    ok(b2 < b4 && b4 < b8, 'each difficulty is busier than the one below');
}

// ---------------------------------------------------------------------------- tutorial
if (want('tutorial')) {
    section('tutorial');
    const Tu = await import('../js/tutorial.js');
    const St2 = await import('../js/sim/story.js');
    const tr = { dummy: 'stand', meter: 'inf', dummySide: 1, safe: true };
    const G = ready([St2.HEROES.slice(0, 2), ['c021']], { training: tr, x0: -200, x1: 100 });
    const t = new Tu.Tutorial(St2.HEROES[0]);
    // what each lesson says to do, as input frames; the sparring partner's mode follows the lesson
    const B = (b, extra = {}) => [{ [b]: true, ...extra }];
    const DO = {
        fwd: Array(40).fill({ x: 1 }), back: Array(40).fill({ x: -1 }), jump: [{ y: -1 }, { y: -1 }, ...Array(40).fill({})], crouch: Array(30).fill({ y: 1 }),
        dash: [{ x: 1 }, { x: 1 }, {}, {}, { x: 1 }, ...Array(30).fill({})], backdash: [{ x: -1 }, { x: -1 }, {}, {}, { x: -1 }, ...Array(30).fill({})],
        block: Array(400).fill({ x: -1 }), low: Array(400).fill({ x: -1, y: 1 }),
        L: B('L'), H: B('H'), S: B('S'), throw: [{ L: true, H: true }], super: [{ S: true, H: true }], tag: B('T'), assist: B('T', { y: 1 }),
    };
    const order = [];
    let lowest = Infinity, dummyMode = null, bot = null;
    for (let k = 0; k < Tu.TUTORIAL.length && !t.complete; k++) {
        const l = t.lesson;
        if ((l.dummy || 'stand') !== dummyMode) { dummyMode = l.dummy || 'stand'; bot = Bt.makeBot(4, 7, dummyMode); }
        // as a player would: wait for both fighters to settle, then (for the throw) walk up close
        for (let i = 0; i < 240 && !(P0(G).st === 'idle' && P1(G).st === 'idle' && P0(G).y === 0 && i > 20); i++) { M.step(G, [{}, {}]); G.events.length = 0; t.watch(G); }
        const prep = l.id === 'throw' ? Array(Math.max(0, Math.round((Math.abs(P1(G).x - P0(G).x) - 70) / 4))).fill({ x: Math.sign(P1(G).x - P0(G).x) * P0(G).face }) : [];
        const list = [...prep, ...DO[l.id], ...Array(60).fill({})];
        let got = null;
        for (const inp of list) {
            const P = P0(G), face = P.face;
            // lesson directions are written for a fighter facing right: turn them with the fighter
            M.step(G, [{ ...inp, x: (inp.x || 0) * face }, Bt.botInput(G, 1, bot)]); G.events.length = 0;
            lowest = Math.min(lowest, P0(G).hp);
            got = t.watch(G);
            if (got) break;
        }
        order.push(got ? got.id : `(${l.id} not passed)`);
        if (got) t.advance();
    }
    ok(t.complete, `every tutorial lesson passes when done as written: ${order.join(' ')}`);
    ok(lowest > 0, 'the player is never knocked out in the tutorial');
    {   // standing still passes nothing
        const G2 = ready([St2.HEROES.slice(0, 2), ['c021']], { training: tr });
        const t2 = new Tu.Tutorial(St2.HEROES[0]);
        let any = null;
        for (let i = 0; i < 300 && !any; i++) { M.step(G2, [{}, {}]); any = t2.watch(G2); }
        ok(!any, 'standing still passes no lesson');
    }
}

console.log(`\n${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
