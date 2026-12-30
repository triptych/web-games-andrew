/**
 * simtest.mjs: headless checks of the simulation and the story. No browser; a few seconds.
 *
 *   node game-198/dev/simtest.mjs            ONLY=purity,story,rules,minigames,saves,routes   SEEDS=n   VERBOSE=1
 *
 * purity: js/sim, rng and config never touch the DOM, storage, Math.random or the clock.
 * story: every script lints; every speaker, look, backdrop, picture, tune, sound and voice exists; every lecture teaches the
 *   answer its exam question asks for; all of it is reachable.
 * rules: seats, evenings, energy, rent, presents, dates, the exam's marks and grades, the resit, choosing, jobs.
 * minigames: glyphs, pours, notes and wards are fair, over many seeds; wards are always solvable.
 * saves: same seed and inputs, same game; a save round trip at every phase plays on identically.
 * routes: the bot plays whole terms and reaches every ending; prints the balance table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (n) => !ONLY.length || ONLY.includes(n);
const SEEDS = +(process.env.SEEDS || 6), DT = 1 / 60;
const C = await import('../js/config.js'), Gm = await import('../js/sim/game.js'), Bt = await import('../js/sim/bot.js');
const Mg = await import('../js/sim/minigames.js'), Sc = await import('../js/sim/scene.js'), Ru = await import('../js/sim/rules.js');
const { CAST, GIRLS, EXPRS, GIFTS } = await import('../js/sim/data/cast.js'), { THEORY } = await import('../js/sim/data/weeks.js');
const { ENDING_LIST, JOB_LINES } = await import('../js/sim/data/endings.js'), { makeRng } = await import('../js/rng.js');

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const section = (n) => console.log(`\n== ${n}`);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** Drive G with a bot until stop(G), the end, or something is refused. onStep sees every state. */
function drive(G, bot, stop = () => false, onStep = null) {
    for (let n = 0; n < 3e6 && !G.over && !stop(G); n++) {
        const c = Bt.botCommand(G, bot);
        if (c) { if (!Gm.act(G, c)) throw new Error(`refused ${JSON.stringify(c)} in ${G.phase}`); }
        else { const m = Bt.botPlay(G, bot, DT); if (m) Gm.act(G, m); Gm.step(G, DT); }
        onStep?.(G);
        G.events.length = 0;
    }
    return G;
}
const at = (phase, seed = 1, o = {}, more = () => true) => drive(Gm.newGame(seed), Bt.makeBot({ seed, ...o }), (g) => !g.scene && g.phase === phase && more(g));

if (want('purity')) {
    section('purity');
    const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    for (const f of ['js/rng.js', 'js/config.js', ...walk('js/sim')]) {
        const src = read(f).replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');
        ok(!/\bdocument\.\w|\bwindow\.\w|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '[./]*\/(view|ui|audio|save|main|assets)/.test(src), `${f} imports nothing from the view`);
    }
}

if (want('story')) {
    section('story');
    const cast = new Set(Object.keys(CAST)), synth = read('js/synth.js');
    const tunes = new Set([...synth.matchAll(/^ {4}(\w+): \{ bpm/gm)].map((m) => m[1])), sounds = new Set([...synth.matchAll(/case '(\w+)'/g)].map((m) => m[1]));
    const bgs = new Set(), cgs = new Set(); let lines = 0, words = 0;
    for (const [id, S] of Object.entries(Gm.STORY)) {
        const L = S.lines, labels = L.filter((l) => typeof l === 'string' && l.startsWith('@label '));
        for (const e of Sc.lintScript(L, cast)) ok(false, `${id}: ${e}`);
        ok(new Set(labels).size === labels.length, `${id}: labels are unique`);
        for (const raw of L) {
            const l = Sc.parseLine(raw);
            if (l.kind === 'say') {
                lines++; words += l.text.split(/\s+/).length;
                if (EXPRS[l.who]) ok(EXPRS[l.who].includes(l.expr), `${id}: ${l.who} has a ${l.expr} look`);
                ok(l.text.length <= 330, `${id}: a line fits the box (${l.text.length}): ${l.text.slice(0, 40)}`);
                ok((l.text.match(/\*/g) || []).length % 2 === 0, `${id}: stress marks pair up`);
            } else if (l.kind === 'choice') for (const o of l.opts) { if (o.fx) Ru.applyFx(Gm.newGame(1), o.fx); }
            else if (l.cmd === 'bg') bgs.add(l.arg); else if (l.cmd === 'cg' && l.arg) cgs.add(l.arg);
            else if (l.cmd === 'music') ok(tunes.has(l.arg), `${id}: tune ${l.arg}`); else if (l.cmd === 'sfx') ok(sounds.has(l.arg), `${id}: sound ${l.arg}`);
        }
        ok(L.some((l) => typeof l === 'string' && l.startsWith('@bg ')), `${id}: says where it is`);
    }
    for (const w of [1280, 2560]) { for (const b of bgs) ok(fs.existsSync(path.join(ROOT, `art/bg/${b}-${w}.webp`)), `backdrop ${b} ${w}`); for (const c of [...cgs, ...ENDING_LIST.map((e) => e.cg).filter(Boolean)]) ok(fs.existsSync(path.join(ROOT, `art/cg/${c}-${w}.webp`)), `picture ${c} ${w}`); }
    for (const [who, list] of Object.entries(EXPRS)) for (const e of list) ok(fs.existsSync(path.join(ROOT, `art/por/${who}-${e}.webp`)), `portrait ${who} ${e}`);
    for (const g of GIRLS) for (const e of ['neutral', 'happy', 'shy']) ok(fs.existsSync(path.join(ROOT, `art/por/face-${g}-${e}.webp`)), `face ${g} ${e}`);
    // every tune and effect has a recording and a code-made stand-in; everything anybody says out loud has a clip
    const { MUSIC, SFX } = await import('../js/audio.js'), { VOICED } = await import('../js/voices.js'), { voiceKey } = await import('../js/voice-key.js');
    for (const m of MUSIC) { ok(fs.existsSync(path.join(ROOT, `audio/music/${m}.mp3`)), `music ${m} is recorded`); ok(tunes.has(m), `music ${m} has a stand-in`); }
    for (const s of SFX) ok(fs.existsSync(path.join(ROOT, `audio/sfx/${s}.mp3`)), `effect ${s} is recorded`);
    ok([...tunes].every((t) => MUSIC.includes(t)), 'no tune is missing from the recordings');
    const spoken = new Set();
    for (const [id, S] of Object.entries(Gm.STORY)) for (const raw of S.lines) { const l = Sc.parseLine(raw); if (l.kind !== 'say' || l.who === 'n' || l.who === 'you') continue; if (!/[a-z]/i.test(l.text)) continue; const k = voiceKey(l.who, l.text); spoken.add(k); ok(VOICED.has(k), `${id}: ${l.who} has a recording of "${l.text.slice(0, 50)}"`); }
    const files = fs.readdirSync(path.join(ROOT, 'audio/vo')).map((f) => f.replace('.mp3', ''));
    ok(files.length === VOICED.size && files.every((f) => VOICED.has(f) && spoken.has(f)), `no clip is missing or left over (${files.length} files, ${VOICED.size} listed, ${spoken.size} spoken)`);
    ok(files.every((f) => fs.statSync(path.join(ROOT, `audio/vo/${f}.mp3`)).size > 2500), 'no clip is empty');
    // the exam only asks what was taught
    const key = { 1: /\*ask\*.*\*pay\*.*\*thank\*/i, 2: /never stir against the clock after midnight/i, 3: /without consent is a crime/i, 4: /always leave a door/i, 5: /one clean line\* through it, and you beg its pardon/i, 6: /paid for in \*warmth\*/i, 7: /three in the morning/i, 8: /never enchant is a \*heart\*/i };
    for (const T of THEORY) ok(key[T.week].test(Gm.STORY['wk' + T.week].lines.filter((l) => typeof l === 'string').join('\n')), `week ${T.week} teaches "${T.a[0]}"`);
    for (const g of GIRLS) ok(CAST[g].loved.concat(CAST[g].liked).every((i) => GIFTS[i]), `${g}'s presents exist`);
    console.log(`  ${Object.keys(Gm.STORY).length} scenes · ${lines} lines · ${words} words · ${bgs.size} backdrops · ${cgs.size} pictures`);
}

if (want('rules')) {
    section('rules');
    let G = at('seat');
    ok(G.week === 1 && G.bond.isolde === 0, 'the first class asks for a seat');
    ok(!Gm.act(G, { t: 'study', skill: 'runes' }) && !Gm.act(G, { t: 'seat', who: 'oddlot' }), 'commands from other phases, or nonsense, are refused');
    Gm.act(G, { t: 'seat', who: 'isolde' });
    ok(G.bond.isolde === C.BOND.seat && G.scene?.id === 'seat:isolde:1', 'sitting beside somebody is a small kindness');
    while (G.scene) Gm.act(G, { t: 'next' });
    ok(G.phase === 'task' && G.task.kind === 'class' && G.task.skill === 'runes', 'then the practical');
    ok(Gm.gainFor(G, G.task, 0.5) > Gm.gainFor(G, { ...G.task, who: 'mari' }, 0.5), 'you learn more beside whoever is best at it');
    ok(Gm.gainFor(G, G.task, 1) > Gm.gainFor(G, G.task, 0), 'and more for playing well');
    const s0 = G.skill.runes; Gm.act(G, { t: 'story' });
    ok(G.result.score === C.AUTO_SCORE && G.skill.runes > s0, 'a mini-game can be read as a story');
    ok(!Gm.act(G, { t: 'story' }), 'but only once'); Gm.act(G, { t: 'done' });
    ok(G.phase === 'evening' && G.evening === 0, 'three evenings follow');

    const e = G.energy; Gm.act(G, { t: 'overtime' });
    ok(G.energy === e - C.COST.overtime && G.coins === C.START.coins + C.OVERTIME && G.evening === 1, 'a late shift costs energy and pays');
    ok(!Gm.act(G, { t: 'overtime' }), 'no second shift without the energy');
    ok(Gm.act(G, { t: 'buy', gift: 'saffron' }) && !Gm.act(G, { t: 'give', who: 'mari', gift: 'wool' }), 'you can only give what you have');
    const b0 = G.bond.mari; Gm.act(G, { t: 'give', who: 'mari', gift: 'saffron' });
    ok(G.bond.mari === b0 + C.BOND.loved && G.known.mari.saffron === 'loved' && G.evening === 1, 'a loved present is remembered, and takes no time');
    Gm.act(G, { t: 'buy', gift: 'sweets' }); ok(!Gm.act(G, { t: 'give', who: 'mari', gift: 'sweets' }), 'one present each a week');
    Gm.act(G, { t: 'hang', who: 'tam' }); while (G.scene) Gm.act(G, G.scene.cur.choice ? { t: 'choose', i: 0 } : { t: 'next' });
    ok(G.bond.tam > C.BOND.hang && G.evening === 2, 'an evening with somebody'); ok(!Gm.act(G, { t: 'hang', who: 'tam' }), 'she is busy for the rest of the week');
    G.energy = 0; Gm.act(G, { t: 'study', skill: 'ward' });
    ok(G.task.tired && Gm.gainFor(G, G.task, 1) < Gm.gainFor(G, { ...G.task, tired: false }, 1), 'tired studying is worth less');
    Gm.act(G, { t: 'story' }); Gm.act(G, { t: 'done' });
    ok(G.phase === 'date', 'Friday is a date');
    Gm.act(G, { t: 'date', who: 'odette' });
    ok(G.scene.id === 'date:odette:1' && Gm.dateId(G, 'odette') === 'date:odette:2', 'dates come in order');
    drive(G, Bt.makeBot(), (g) => g.phase === 'task'); ok(G.task.skill === 'ward' && G.task.kind === 'date', 'and she teaches her own subject');
    drive(G, Bt.makeBot(), (g) => g.phase === 'sunday');
    ok(G.report.after === G.report.before + C.WAGE - C.RENT[0], 'wages in, rent out');
    G = at('date', 2, {}, (g) => g.week === 1); G.coins = 0; const RENT0 = C.RENT[0]; C.RENT[0] = 70;
    drive(G, Bt.makeBot(), (g) => g.phase === 'sunday'); C.RENT[0] = RENT0;
    ok(G.report.short === 30 && G.coins === 0, 'short of rent is noticed'); Gm.act(G, { t: 'ok' }); ok(G.scene?.id === 'rentshort', 'and Mrs Grubb has gutters');

    // the exam
    G = at('theory', 3); const qs = G.exam.qs;
    ok(new Set(qs.map((q) => q.i)).size === 5, 'five different questions'); qs.forEach((q) => Gm.act(G, { t: 'answer', i: q.order.indexOf(0) }));
    ok(G.exam.right === 5 && G.phase === 'task' && G.task.kind === 'paper', 'right answers count, then the papers');
    const markOf = (skill, bond, score) => { const g = at('theory', 3); g.skill.runes = skill; g.bond.isolde = bond; for (let i = 0; i < 5; i++) Gm.act(g, { t: 'answer', i: 0 }); Gm.act(g, { t: 'start' }); g.mg.done = false; g.assist = 0; if (score === 'story') Gm.act(g, { t: 'story' }); return g.exam.marks.runes; };
    ok(markOf(80, 0, 'story') > markOf(40, 0, 'story'), 'skill raises a mark'); ok(markOf(50, C.BOON_BOND, 'story') === markOf(50, 0, 'story') + C.EXAM.boon, 'a close friend sends luck');
    ok(['fail', 'pass', 'merit', 'distinction'].every((g, i) => Gm.gradeOf([C.EXAM.pass - 1, C.EXAM.pass, C.EXAM.merit, C.EXAM.distinction][i]) === g), 'grades at their thresholds');
    // failing: one resit, then next term
    const weak = (g) => { for (const s of C.SKILLS) g.skill[s] = 1; };
    G = at('marks', 4, { hand: 0 }); weak(G); G.grade = 'fail'; Gm.act(G, { t: 'ok' });
    ok(G.scene.id === 'fail' && G.resit, 'a fail earns a resit'); drive(G, Bt.makeBot(), (g) => !g.scene && g.phase === 'evening'); ok(G.week === 9, 'and one more week');
    drive(G, Bt.makeBot({ hand: 0.9 }), (g) => g.phase === 'marks'); G.grade = 'fail'; drive(G, Bt.makeBot());
    ok(G.ending.partner === 'held' && G.ending.job === 'held', 'a second fail ends in next term');
    // choosing
    G = at('choose', 5); G.bond = { mari: 49, isolde: 50, tam: 0, odette: 100 };
    ok(!Gm.act(G, { t: 'partner', who: 'mari' }) && Gm.canChoose(G, 'isolde') && Gm.canChoose(G, 'friends'), 'only somebody you are close to');
    Gm.act(G, { t: 'partner', who: 'isolde' }); drive(G, Bt.makeBot(), (g) => !g.scene && g.phase === 'job'); ok(!Gm.act(G, { t: 'job', job: 'guild' }), 'no guild of five without all four');
    for (const g of GIRLS) G.bond[g] = C.GUILD_BOND; G.grade = 'merit'; ok(Gm.act(G, { t: 'job', job: 'guild' }) && G.over && Gm.albumIds(G.ending).join() === 'isolde,guild', 'with them, yes');
    ok(Object.keys(C.GRADES).filter((k) => k !== 'fail').every((k) => JOB_LINES[k]), 'every grade has an offer');
}

if (want('minigames')) {
    section('minigames');
    const deal = (game, level, seed, assist = 0) => { const G = { rng: makeRng(seed), assist, events: [], mg: null }; Mg.startMg(G, game, level); return G; };
    let bad = 0, n = 0;
    for (let level = 1; level <= 4; level++) for (let s = 0; s < 150; s++) {
        n++;
        const r = deal('runes', level, s).mg;
        for (const p of r.glyphs) { if (new Set(p).size !== C.MG.runes.len[level]) bad++; for (let i = 1; i < p.length; i++) { const d = (k) => [p[k] % r.size, Math.floor(p[k] / r.size)], [a, b] = [d(i - 1), d(i)]; if (Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) !== 1) bad++; } }
        const w = deal('ward', level, s).mg;
        if (w.lit.length >= w.candles.length || w.candles.length < 2) bad++;
        w.cells = w.solution.slice(); Mg.light(w); if (w.lit.length !== w.candles.length) bad++;
        const c = deal('charm', level, s).mg;
        if (c.notes.length < 14) bad++; for (let i = 1; i < c.notes.length; i++) if (c.notes[i].t - c.notes[i - 1].t < 0.24) bad++;
        const b = deal('brew', level, s).mg; if (b.pours.some((p) => p.target + b.band / 2 > 1 || p.target < 0.3)) bad++;
    }
    ok(bad === 0, `${n} deals of each are fair and solvable (${bad} bad)`);
    ok(Mg.pourMark(0.6, 0.6, 0.12) === 1 && Mg.pourMark(0.66, 0.6, 0.12) >= 0.59 && Mg.pourMark(0.9, 0.6, 0.12) === 0, 'a pour is marked by how near the line it stops');
    ok(deal('brew', 3, 1, 1).mg.band > deal('brew', 3, 1).mg.band * 1.5, 'Gentle widens the windows');
    // a fast tap is a pour, not a hang; walking away ends every game
    for (const g of C.SKILLS) { const G = deal(g, 2, 9); let t = 0; while (!G.mg.done && t < 200) { if (g === 'runes' && G.mg.phase === 'draw') for (let i = 0; i < 9 && G.mg.phase === 'draw'; i++) Mg.mgAct(G, { a: (G.mg.glyphs[G.mg.i][G.mg.pos] + 1 + i) % 9 }); Mg.mgStep(G, DT); t += DT; } ok(G.mg.done && G.mg.score < 0.5, `${g}: doing it badly still ends (${t.toFixed(0)} s, ${G.mg.score.toFixed(2)})`); }
    // and the hands matter
    const rows = [];
    for (const skill of C.SKILLS) { const mean = (hand) => { let s = 0, T = 0; for (let k = 0; k < 12; k++) { const G = deal(skill, 3, 100 + k), b = Bt.makeBot({ hand, seed: k }); while (!G.mg.done) { const m = Bt.botPlay(G, b, DT); if (m) Mg.mgAct(G, m); Mg.mgStep(G, DT); T += DT; } s += G.mg.score; } return [s / 12, T / 12]; }; const [a, b, c] = [1, 0.6, 0.2].map(mean); rows.push(`  ${skill.padEnd(6)} ${a[0].toFixed(2)} ${b[0].toFixed(2)} ${c[0].toFixed(2)}   ${a[1].toFixed(0)} s`); ok(a[0] > 0.9 && a[0] > b[0] && b[0] > c[0], `${skill}: good hands score more (${a[0].toFixed(2)} ${b[0].toFixed(2)} ${c[0].toFixed(2)})`); ok(a[1] < 60, `${skill} is over inside a minute`); }
    console.log('  game   perfect fair clumsy  length\n' + rows.join('\n'));
}

if (want('saves')) {
    section('saves');
    const run = (seed, o) => Gm.serialize(drive(Gm.newGame(seed), Bt.makeBot({ seed, ...o })));
    ok(JSON.stringify(run(42)) === JSON.stringify(run(42)), 'same seed and inputs, same term');
    // at each phase, and in the middle of a scene and a mini-game: save, load, and play both on with the same bot
    const stops = { scene: (g) => g.week === 3 && g.scene?.pc > 4, seat: (g) => g.week === 2 && g.phase === 'seat' && !g.scene, mg: (g) => g.week === 4 && g.mg?.t > 3, evening: (g) => g.week === 5 && g.phase === 'evening' && !g.scene, date: (g) => g.week === 2 && g.phase === 'date', sunday: (g) => g.week === 7 && g.phase === 'sunday', theory: (g) => g.phase === 'theory' && g.exam.q === 2, paper: (g) => g.exam?.paper === 2 && g.mg?.t > 1, choose: (g) => g.phase === 'choose', job: (g) => g.phase === 'job' };
    for (const [name, stop] of Object.entries(stops)) {
        const G = drive(Gm.newGame(11), Bt.makeBot({ seed: 11 }), stop), copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
        const a = Gm.serialize(drive(G, Bt.makeBot({ seed: 5 }))), b = Gm.serialize(drive(copy, Bt.makeBot({ seed: 5 })));
        ok(JSON.stringify(a) === JSON.stringify(b) && a.over, `saved at ${name}, plays on the same`);
    }
    let threw = 0; for (const d of [null, { v: 999 }, { ...Gm.serialize(Gm.newGame(1)), scene: { id: 'gone' } }]) try { Gm.deserialize(d); } catch { threw++; }
    ok(threw === 3, 'an unreadable save is refused, not half loaded');
}

if (want('routes')) {
    section('routes');
    const found = new Set(), used = new Set(), table = [];
    const play = (seed, o) => { const G = drive(Gm.newGame(seed), Bt.makeBot({ seed, ...o }), undefined, (g) => { if (g.scene) used.add(g.scene.id); if (!(g.energy >= 0 && g.energy <= C.ENERGY_MAX && g.coins >= 0) || Object.values(g.bond).some((b) => b < 0 || b > 100) || Object.values(g.skill).some((b) => !(b >= 0 && b <= 100))) throw new Error('out of range'); }); Gm.albumIds(G.ending).forEach((i) => found.add(i)); return G; };
    const mean = (a) => Math.round(a.reduce((s, x) => s + x, 0) / a.length), marks = {};
    for (const route of ['all', ...GIRLS, 'none']) for (const hand of [0.9, 0.6, 0.25]) {
        const gs = Array.from({ length: SEEDS }, (_, s) => play(s * 101 + 7, { route, hand }));
        marks[route + hand] = mean(gs.map((g) => g.ending.total));
        table.push(`  ${route.padEnd(7)} ${hand.toFixed(2)}  ${String(marks[route + hand]).padStart(3)}  ${gs.map((g) => g.ending.grade[0] + (g.resit ? '*' : '')).join(' ').padEnd(SEEDS * 3)} ${Object.values(gs[0].bond).map((b) => String(b).padStart(3)).join(' ')}   ${gs[0].ending.partner}${gs[0].ending.job === 'guild' ? ' + guild' : ''}`);
        if (GIRLS.includes(route)) ok(gs.filter((g) => g.ending.partner === route).length >= (hand >= 0.6 ? SEEDS : SEEDS - 1), `courting ${route} (${hand}) ends with ${route}`);
        if (hand >= 0.6) ok(gs.every((g) => !g.resit), `${route} (${hand}) passes first time`);
    }
    const idle = Array.from({ length: SEEDS }, (_, s) => play(s + 1, { hand: 0.2, idle: true }));
    ok(idle.every((g) => g.resit), `resting every evening does not pass first time (${mean(idle.map((g) => g.ending.total))} at the end)`);
    ok(marks['all0.9'] > marks['all0.25'] + 8, 'good hands are worth having');
    ok(marks['none0.9'] < 100 && marks['all0.9'] < 97, 'nobody gets everything');
    // the guild of five: a term spent on everybody, with an eye on whoever is furthest behind
    const fond = Array.from({ length: SEEDS }, (_, s) => play(s + 50, { route: 'all', hand: 0.8, fond: true }));
    ok(fond.filter((g) => g.ending.job === 'guild').length >= SEEDS - 1, `the guild of five can be founded (${fond.map((g) => g.ending.total + ':' + Math.min(...Object.values(g.bond))).join(' ')})`);
    // next term: fail twice on purpose
    { const G = Gm.newGame(3), b = Bt.makeBot({ hand: 0, idle: true }); drive(G, b, undefined, (g) => { if (g.exam) for (const s of C.SKILLS) g.skill[s] = 0; if (g.scene) used.add(g.scene.id); }); Gm.albumIds(G.ending).forEach((i) => found.add(i)); }
    ok(ENDING_LIST.every((e) => found.has(e.id)), `every ending is reached (${[...found].join(', ')})`);
    const unseen = Object.keys(Gm.STORY).filter((id) => !used.has(id)); ok(unseen.length === 0 || unseen.every((u) => u === 'rentshort'), `every scene is reached (${unseen.join(', ') || 'all'})`);
    console.log('  route   hand  mark grades' + ' '.repeat(Math.max(1, SEEDS * 3 - 5)) + 'mari iso tam ode   ending   (* after a resit)\n' + table.join('\n'));
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
