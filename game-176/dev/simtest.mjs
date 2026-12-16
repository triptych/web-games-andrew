/**
 * simtest.mjs — headless checks of DEAD AIR '89's simulation. No browser.
 *
 *   node game-176/dev/simtest.mjs            # everything
 *   ONLY=purity,rules node game-176/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-176/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, the UI or the audio. The bot never reads what a player can't see.
 * 2. rules: the receiver (lock, filters, the beam, clarity, legibility), the tape (recording, coverage, backward and
 *    half-speed decoding, compare), bearings and the pin, talking, the phone, waiting, dawn and sleep, the ending,
 *    strange signals.
 * 3. world: over 60 seeds the two bearings make a good fix, everything is on the map, the band has no accidental
 *    neighbours, the night-2 and night-4 interference can be nulled, and every story broadcast airs long enough to
 *    record twice.
 * 4. determinism: same seed and commands, same game; a save round trip mid-night plays on identically.
 * 5. bot: the bot plays all five nights at three skills on SEEDS seeds; per-step invariants; the balance table.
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
const R = await import('../js/sim/radio.js');
const W = await import('../js/sim/world.js');
const S = await import('../js/sim/data/story.js');
const X = await import('../js/sim/data/crossovers.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const run = (G, secs) => { for (let t = 0; t < secs && !G.over; t += DT) Gm.step(G, DT); };
const st = (G, id) => G.stations.find((s) => s.id === id);
/** Put the dial exactly on a station: on its carrier, beam on it, narrow filter. Optionally jump to a clock minute. */
function onto(G, id, minute) {
    const s = st(G, id);
    if (minute != null) { G.t = minute * C.CLOCK.secPerMin; G.clock = minute; G.heard = {}; }
    Gm.act(G, { t: 'filter', w: 'narrow' });
    Gm.act(G, { t: 'ant', b: s.bearing });
    Gm.act(G, { t: 'tune', f: R.stationFreq(s, G.t) });
    return s;
}
/** Step while keeping the dial on a drifting station, as a steady hand would. */
function follow(G, id, secs) {
    const s = st(G, id);
    for (let t = 0; t < secs && !G.over; t += DT) { G.dial.f = R.stationFreq(s, G.t); Gm.step(G, DT); }
}
const night = (n, seed = 3) => { const G = Gm.newGame(seed); Gm.startNight(G, n); G.events.length = 0; return G; };
const has = (G, type, pred = () => true) => G.events.some((e) => e.type === type && pred(e));

// ======================================================================
if (want('purity')) {
    section('purity');
    const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    const files = ['js/rng.js', 'js/config.js', ...walk('js/sim')];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    // the bot plays fair: it may read the chart, the meters, the scope's beat, the tapes, the map's two houses and
    // the logged bearings, never the stations themselves or where Hollow Pine is
    const bot = fs.readFileSync(path.join(ROOT, 'js/sim/bot.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    ok(!/\.stations|map\.hp|\.drift|\.windows|stationFreq|\.bearing\b(?!s)|\.power/.test(bot), 'the bot never reads station data or the source');
    console.log(`  ${files.length} files checked`);
}

// ======================================================================
if (want('rules')) {
    section('rules: the receiver');
    let G = night(1);
    Gm.act(G, { t: 'tune', f: 99999 });
    ok(G.dial.f === C.BAND.hi, 'the dial stops at the top of the band');
    Gm.act(G, { t: 'tune', f: 1 });
    ok(G.dial.f === C.BAND.lo, 'and at the bottom');
    Gm.act(G, { t: 'tune', f: 6500 }); Gm.act(G, { t: 'nudge', df: 0.1 }); Gm.act(G, { t: 'nudge', df: 0.1 });
    ok(G.dial.f === 6500.2, 'the fine knob moves a tenth of a kHz');
    Gm.act(G, { t: 'ant', b: -10 });
    ok(G.dial.ant === 350, 'the beam wraps round the compass');

    G = night(1);
    onto(G, 'dale');
    run(G, 0.2);
    ok(G.lock.id === 'dale' && G.lock.clarity > 0.8, 'on Dale\'s carrier with the beam on him: locked and clear');
    onto(G, 'khpw', 10);
    run(G, 0.2);
    ok(G.lock.id !== 'khpw', 'Hollow Pine is not there before its window');
    onto(G, 'khpw', 81);
    run(G, 0.2);
    ok(G.lock.id === 'khpw', 'and is there in it');

    const s = st(G, 'khpw');
    ok(R.filterGain(2, 'narrow') < 0.01 && R.filterGain(2, 'wide') > 0.7, 'a narrow filter rejects 2 kHz off; a wide one does not');
    ok(R.antennaGain(s.bearing, s.bearing) > 0.99 && R.antennaGain(s.bearing + 180, s.bearing) > 0.99, 'the beam hears front and back');
    ok(R.antennaGain(s.bearing + 90, s.bearing) <= C.RADIO.nullFloor + 1e-9, 'and nulls across');
    ok(R.antennaGain(s.bearing + 15, s.bearing) < 0.8, 'it is sharp enough to take a bearing (15° off loses a fifth)');

    // legibility is a fixed property of each word at each clarity
    let all = 0, none = 0;
    for (let i = 0; i < 200; i++) { all += R.legible(s, i % 50, i / 50 | 0, 0.81) ? 1 : 0; none += R.legible(s, i % 50, i / 50 | 0, 0.3) ? 1 : 0; }
    ok(all === 200 && none === 0, 'clarity 0.8 makes every word legible; 0.3 none');
    let half = 0;
    for (let i = 0; i < 400; i++) half += R.legible(s, i % 50, i / 50 | 0, 0.55) ? 1 : 0;
    ok(half > 140 && half < 260, `clarity 0.55 makes about half the words legible (${half}/400)`);

    G = night(2);
    const q = st(G, 'qrm');
    ok(q && Math.abs(q.f - st(G, 'khpw').f - 2.2) < 1e-9, 'night 2: the gospel hour sits 2.2 kHz above Hollow Pine');
    onto(G, 'khpw', 81); Gm.act(G, { t: 'filter', w: 'wide' });
    run(G, 0.1);
    const wide = G.lock.clarity;
    Gm.act(G, { t: 'filter', w: 'narrow' });
    run(G, 0.1);
    ok(wide < 0.7 && G.lock.clarity > wide + 0.1, `the preacher bleeds through WIDE (${wide.toFixed(2)}) and NARROW clears it (${G.lock.clarity.toFixed(2)})`);

    section('rules: the tape');
    G = night(1);
    onto(G, 'khpw', 80);
    Gm.act(G, { t: 'rec' });
    ok(G.deck.rec && G.tapes.A.length === 0, 'REC erases the cassette and records');
    follow(G, 'khpw', (1.1 * Gm.SCRIPT_LEN.khpw) / C.RADIO.wordRate);
    ok(Gm.coverage(G.tapes.A, 'khpw') >= C.TAPE.clean, `a steady hand records the whole forecast cleanly (${Gm.coverage(G.tapes.A, 'khpw').toFixed(2)})`);
    ok(Gm.nightGoals(G).find((g) => g.id === 'recKhpw').done, 'and the case file ticks it off');
    Gm.act(G, { t: 'stop' });
    Gm.act(G, { t: 'rec' }); Gm.act(G, { t: 'stop' });
    ok(G.tapes.A.length === 0, 'recording again erases it');

    G = night(1);
    onto(G, 'khpw', 80);
    Gm.act(G, { t: 'rec' });
    follow(G, 'khpw', 70);
    ok(!G.deck.rec && G.tapes.A.length === C.TAPE.max && has(G, 'rec', (e) => e.full), 'the tape stops when it is full');

    G = night(1);
    onto(G, 'khpw', 80);
    Gm.act(G, { t: 'ant', b: st(G, 'khpw').bearing + 90 });
    Gm.act(G, { t: 'rec' });
    follow(G, 'khpw', 30);
    ok(Gm.coverage(G.tapes.A, 'khpw') < 0.2, 'with the beam across it, the tape is mostly hiss');

    // June: backward and half speed
    G = night(3);
    const june = onto(G, 'june', 108);
    Gm.act(G, { t: 'rec' });
    follow(G, 'june', june.script.length / C.RADIO.wordRate + 2);
    Gm.act(G, { t: 'stop' });
    ok(Gm.cleanOn(G, 'june'), 'June\'s message recorded cleanly');
    Gm.act(G, { t: 'rewind' }); Gm.act(G, { t: 'play', speed: 1, dir: 1 });
    run(G, G.tapes.A.length / C.RADIO.wordRate + 1);
    ok(!G.clues.notsnow && !G.clues.f6440, 'played forward at 1×, neither clue comes through');
    ok(G.events.some((e) => e.type === 'tapeword' && e.text === '≋≋≋≋'), 'the burst is a squeal at 1×');
    Gm.act(G, { t: 'play', speed: 1, dir: -1 });
    run(G, G.tapes.A.length / C.RADIO.wordRate + 1);
    ok(G.clues.notsnow && has(G, 'clue', (e) => e.id === 'notsnow'), 'played backward, the hidden words come through');
    ok(!G.clues.f6440, 'but the burst does not');
    Gm.act(G, { t: 'rewind' }); Gm.act(G, { t: 'play', speed: 0.5, dir: 1 });
    run(G, (2 * G.tapes.A.length) / C.RADIO.wordRate + 1);
    ok(G.clues.f6440, 'at half speed the burst opens into words');
    ok(Gm.nightGoals(G).every((g) => g.done) && G.nightDone && has(G, 'nightDone'), 'night 3 is done');
    ok(Gm.tapeText({ w: 'snow', k: 'w', ok: true }, 1, -1).text === 'wons', 'ordinary words come out backward when the tape runs backward');
    ok(Gm.tapeText({ w: 'x', k: 'w', ok: false }, 1, 1).text === '~~~', 'a word lost to noise stays lost on tape');

    // compare
    G = night(4);
    Gm.act(G, { t: 'compare' });
    ok(has(G, 'compare', (e) => !e.ok) && !G.clues.lookout, 'compare refuses blank tapes');
    onto(G, 'khpwA', 80); Gm.act(G, { t: 'rec' }); follow(G, 'khpwA', 15); Gm.act(G, { t: 'stop' });
    Gm.act(G, { t: 'slot', s: 'B' });
    onto(G, 'khpwA', 140); Gm.act(G, { t: 'rec' }); follow(G, 'khpwA', 15); Gm.act(G, { t: 'stop' });
    G.events.length = 0;
    Gm.act(G, { t: 'compare' });
    ok(has(G, 'compare', (e) => !e.ok && /same/.test(e.msg)) && !G.clues.lookout, 'two tapes of the same forecast: nothing to compare');
    onto(G, 'khpwB', 108); Gm.act(G, { t: 'rec' }); follow(G, 'khpwB', 15); Gm.act(G, { t: 'stop' });
    Gm.act(G, { t: 'compare' });
    ok(G.clues.lookout && G.compare.diff.length >= 5, 'the snow forecast against the other one: the differing words are the clue');
    ok(Gm.diffAB().map((i) => R.parseScript(S.SCRIPTS.khpwB)[i].w).join(' ').includes('Lookout'), 'and they say where to go');
    ok(R.parseScript(S.SCRIPTS.khpwA).length === R.parseScript(S.SCRIPTS.khpwB).length, 'the two forecasts are the same length, word for word');

    section('rules: bearings and the map');
    G = night(2);
    Gm.act(G, { t: 'bearing' });
    ok(G.bearings.length === 0 && has(G, 'refuse'), 'no bearing on static');
    const k2 = onto(G, 'khpw', 81);
    run(G, 0.2);
    Gm.act(G, { t: 'bearing' });
    ok(G.bearings.some((b) => b.by === 'you' && b.s === 'khpw' && Math.abs(b.b - Math.round(k2.bearing)) <= 1), 'a clear bearing is logged at the beam\'s heading');
    Gm.act(G, { t: 'pin', x: G.map.hp.x + 10, y: G.map.hp.y });
    ok(!G.flags.pinned && has(G, 'pin', (e) => !e.ok), 'a pin 10 km off is not it');
    Gm.act(G, { t: 'pin', x: G.map.hp.x + 2, y: G.map.hp.y - 1 });
    ok(G.flags.pinned, 'a pin within 3 km of the source is');
    const fix = Bt.intersect(G.map.home, R.bearingTo(G.map.home, G.map.hp), G.map.dale, R.bearingTo(G.map.dale, G.map.hp));
    ok(fix && Math.hypot(fix.x - G.map.hp.x, fix.y - G.map.hp.y) < 0.01, 'two true bearings cross exactly on the source');

    section('rules: talking and the phone');
    G = night(2);
    Gm.act(G, { t: 'key' });
    ok(!G.talk && has(G, 'key', (e) => !e.ok), 'keying the mike on static: nobody answers');
    onto(G, 'dale');
    run(G, 0.2);
    Gm.act(G, { t: 'key' });
    ok(G.talk && G.talk.tree === 'dale2', 'keying on Dale\'s net starts a conversation');
    const t0 = G.t;
    run(G, 3);
    ok(G.t === t0, 'the clock stops while you talk');
    ok(/Can you swing/.test(Gm.talkView(G).choices[0]), 'you can ask for his bearing');
    Gm.act(G, { t: 'say', i: 0 });
    ok(/\d{3} degrees/.test(Gm.talkView(G).text), 'Dale gives a three-figure bearing');
    Gm.act(G, { t: 'say', i: 0 });
    ok(!G.talk && G.flags.daleBear && G.bearings.some((b) => b.by === 'dale' && b.b === Math.round(R.bearingTo(G.map.dale, G.map.hp))), 'and it goes on the map from his house');

    G = night(3);
    onto(G, 'june', 109); run(G, 0.2);
    Gm.act(G, { t: 'key' });
    ok(!G.talk && has(G, 'key', (e) => /Not yet/.test(e.msg)), 'June cannot hear you before the last night');

    G = night(1);
    run(G, 169 * C.CLOCK.secPerMin);
    ok(!G.phone, 'no ring before Rosa\'s time');
    run(G, 2 * C.CLOCK.secPerMin);
    ok(G.phone && G.phone.call === 'rosa1' && has(G, 'ring'), 'the phone rings at 01:50');
    run(G, C.RULES.ringFor + 1);
    ok(!G.phone && has(G, 'ringStop'), 'it gives up after a minute');
    run(G, (C.RULES.ringAgain + 1) * C.CLOCK.secPerMin);
    ok(G.phone, 'and rings again ten minutes later');
    Gm.act(G, { t: 'answer' });
    ok(G.talk && G.talk.tree === 'rosa1' && !G.phone, 'answering puts Rosa on');
    Gm.act(G, { t: 'say', i: 0 });
    ok(!G.talk && G.calls.rosa1, 'and she only calls once');

    section('rules: time');
    G = night(1);
    Gm.act(G, { t: 'wait' });
    ok(Math.abs(G.clock - C.CLOCK.wait) < 1e-9, 'WAIT skips ten minutes');
    onto(G, 'dale'); run(G, 0.2); Gm.act(G, { t: 'rec' }); G.events.length = 0;
    Gm.act(G, { t: 'wait' });
    ok(Math.abs(G.clock - C.CLOCK.wait) < 0.2 && has(G, 'refuse'), 'but not while recording');
    Gm.act(G, { t: 'stop' });
    Gm.act(G, { t: 'sleep' });
    ok(G.night === 1, 'you cannot sleep with the case open');
    G.flags.chart = true;
    run(G, (C.CLOCK.minutes - G.clock) * C.CLOCK.secPerMin + 0.1);
    ok(has(G, 'dawn') && G.night === 1 && G.clock < 1 && G.stats.dawns === 1, 'at 05:00 you wake at the desk and the night begins again');
    ok(Gm.nightGoals(G).find((g) => g.id === 'chart').done, 'with what you did kept');
    for (const id of ['dale1', 'playback']) G.flags[id] = true;
    onto(G, 'khpw', 80); Gm.act(G, { t: 'rec' }); follow(G, 'khpw', 30); Gm.act(G, { t: 'stop' });
    ok(G.nightDone && has(G, 'nightDone'), 'every goal done: the night is done');
    Gm.act(G, { t: 'sleep' });
    ok(G.night === 2 && has(G, 'night', (e) => e.n === 2), 'and you can sleep into the next');

    section('rules: the last night');
    G = night(5);
    const j5 = onto(G, 'june5', 241);
    run(G, 0.2);
    Gm.act(G, { t: 'key' });
    ok(G.talk && G.talk.tree === 'june5', 'at three, June answers');
    Gm.act(G, { t: 'say', i: 0 });
    ok(!Gm.talkView(G).choices.some((c) => /Lookout/.test(c)), 'without the clue you do not know to send her to the lookout');
    Gm.act(G, { t: 'say', i: 0 });
    Gm.act(G, { t: 'say', i: 0 });
    ok(!G.talk && G.flags.wrongAdvice && !G.won, 'telling her to stay inside does not save anyone');
    G.clues.lookout = true;
    onto(G, 'june5'); run(G, 0.2);
    Gm.act(G, { t: 'key' }); Gm.act(G, { t: 'say', i: 0 });
    const li = Gm.talkView(G).choices.findIndex((c) => /Lookout/.test(c));
    ok(li >= 0, 'with it, you can');
    Gm.act(G, { t: 'say', i: li });
    ok(/Walt\?/.test(Gm.talkView(G).text), 'and she asks if you are Walt');
    Gm.act(G, { t: 'say', i: 0 });
    G.goals['5:recFuture'] = G.goals['5:clue:future'] = true;
    run(G, 0.1);
    ok(G.won && G.over && has(G, 'over', (e) => e.won), 'the warning reaches her: the game is won');
    void j5;

    section('rules: strange signals');
    G = night(1);
    const xo = G.stations.find((s) => s.xo);
    onto(G, xo.id, xo.windows[0][0] + 0.5);
    follow(G, xo.id, (C.RULES.catchRun + 2) / C.RADIO.wordRate);
    ok(G.caught[xo.xo] === 1 && has(G, 'catch', (e) => e.id === xo.xo), `a strange signal is caught after ${C.RULES.catchRun} clear words (${xo.xo})`);
    ok(X.CROSSOVERS.length === 12 && new Set(X.CROSSOVERS.map((c) => c.game)).size === 12, 'twelve signals from twelve other games');
    for (const c of X.CROSSOVERS) ok(fs.existsSync(path.join(ROOT, '..', c.game, 'index.html')), `${c.who} comes from a game that exists (${c.game})`);

    section('rules: events');
    G = night(1);
    for (let i = 0; i < 2000; i++) Gm.act(G, { t: 'filter', w: 'wide' });
    ok(G.events.length <= 400, 'the event queue is capped when nobody drains it');
}

// ======================================================================
if (want('world')) {
    section('world');
    let bad = 0, minC = 180, maxC = 0;
    const fills = [];
    for (let s = 1; s <= 60; s++) {
        const map = W.makeMap(s * 101);
        const c = W.crossAngle(map);
        minC = Math.min(minC, c); maxC = Math.max(maxC, c);
        if (!W.mapOk(map)) bad++;
        for (let n = 1; n <= 5; n++) {
            const sts = W.buildStations(s * 101, n, map);
            for (const a of sts) {
                if (a.f < C.BAND.lo || a.f > C.BAND.hi) { bad++; fills.push(`seed ${s} n${n}: ${a.id} off the band`); }
                for (const b of sts) {
                    if (a === b || a.id === 'qrm' || b.id === 'qrm') continue;
                    // story stations may share a frequency only if they never share a window
                    const near = Math.abs(a.f - b.f) < 6;
                    const overlap = (a.windows || [[0, 999]]).some((wa) => (b.windows || [[0, 999]]).some((wb) => wa[0] < wb[1] && wb[0] < wa[1]));
                    if (near && overlap) { bad++; fills.push(`seed ${s} n${n}: ${a.id} on top of ${b.id}`); }
                }
            }
            const q = sts.find((x) => x.id === 'qrm');
            if (q) {
                const hpb = R.bearingTo(map.home, map.hp);
                if (W.axialDiff(q.bearing, hpb) > 20) { bad++; fills.push(`seed ${s} n${n}: interference can be dodged with the beam alone`); }
            }
            const xo = sts.filter((x) => x.xo).length;
            if (xo !== [3, 3, 2, 2, 2][n - 1]) { bad++; fills.push(`seed ${s} n${n}: ${xo} strange signals`); }
        }
        const all = new Set();
        for (let n = 1; n <= 5; n++) for (const x of W.buildStations(s * 101, n, map)) if (x.xo) all.add(x.xo);
        if (all.size !== 12) { bad++; fills.push(`seed ${s}: ${all.size} distinct strange signals over five nights`); }
    }
    for (const f of fills.slice(0, 6)) console.log('   ', f);
    ok(bad === 0, `60 seeds: good fixes (cross ${minC.toFixed(0)}°–${maxC.toFixed(0)}°), all on the map and the band, no accidental neighbours, interference only a narrow filter can clear, all twelve signals`);
    // every story broadcast airs long enough to record twice in a window
    for (const N of S.NIGHTS) for (const d of N.stations) {
        if (d.id === 'dale') continue;
        const len = R.parseScript(S.SCRIPTS[d.id]).length / C.RADIO.wordRate / C.CLOCK.secPerMin;
        ok(d.windows.every((w) => w[1] - w[0] >= 2 * len), `night ${N.n} ${d.id}: each window holds two full readings (${len.toFixed(1)} min)`);
        ok(R.parseScript(S.SCRIPTS[d.id]).length <= C.TAPE.max * 0.6, `night ${N.n} ${d.id}: fits on a tape with room to spare`);
    }
    // the chart agrees with the stations it describes
    for (const c of S.CHART) {
        const N = S.NIGHTS[c.night - 1];
        if (!c.win) continue;
        const match = N.stations.find((d) => Math.abs(d.f - c.f) <= c.tol + 1 && JSON.stringify(d.windows) === JSON.stringify(c.win));
        ok(!!match, `the chart's "${c.label.slice(0, 32)}…" matches a station's frequency and hours`);
    }
}

// ======================================================================
if (want('determinism')) {
    section('determinism');
    const play = (seed, secs) => {
        const G = Gm.newGame(seed), b = Bt.makeBot({ seed });
        for (let t = 0; t < secs; t += DT) { for (const c of Bt.botCmds(G, b, DT)) Gm.act(G, c); Gm.step(G, DT); G.events.length = 0; }
        return G;
    };
    const a = play(42, 200), b = play(42, 200);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same game');

    const G = play(7, 300);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const cmds = [{ t: 'tune', f: 7185 }, { t: 'ant', b: 70 }, { t: 'rec' }];
    for (const c of cmds) { Gm.act(G, c); Gm.act(copy, c); }
    for (let t = 0; t < 60; t += DT) { Gm.step(G, DT); Gm.step(copy, DT); }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip mid-night plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    ok(JSON.stringify(Gm.serialize(Gm.newGame(1))).length < 200000, 'a save is small enough for localStorage');
}

// ======================================================================
if (want('bot')) {
    section('bot');
    const rows = [];
    for (let s = 1; s <= SEEDS; s++) {
        for (const skill of [1, 0.6, 0.3]) {
            const G = Gm.newGame(s * 7919);
            const bot = Bt.makeBot({ skill, seed: s });
            let bad = null;
            const perNight = {};
            let nightStart = 0;
            while (!G.over && G.total < 8000) {
                for (const c of Bt.botCmds(G, bot, DT)) Gm.act(G, c);
                Gm.step(G, DT);
                for (const e of G.events) if (e.type === 'night' && !e.again) { perNight[e.n - 1] = G.total - nightStart; nightStart = G.total; }
                G.events.length = 0;
                if (!Number.isFinite(G.dial.f) || !Number.isFinite(G.lock.clarity) || G.lock.clarity < 0 || G.lock.clarity > 1) bad = 'non-finite or out-of-range reading';
                else if (G.dial.f < C.BAND.lo || G.dial.f > C.BAND.hi) bad = 'dial off the band';
                else if (G.tapes.A.length > C.TAPE.max || G.tapes.B.length > C.TAPE.max) bad = 'tape overfull';
                if (bad) break;
            }
            perNight[5] = G.total - nightStart;
            ok(!bad, `seed ${s} skill ${skill}: ${bad || 'invariants hold'}`);
            rows.push({ seed: s, skill, won: G.won, minutes: Math.round(G.total / 60), dawns: G.stats.dawns, recs: G.stats.recs, n: Object.values(perNight).slice(1).map((x) => Math.round(x / 60)) });
        }
    }
    const by = (k) => rows.filter((r) => r.skill === k);
    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
    console.log('\n  skill | won | median min | median dawns | median recordings | median min per night');
    for (const k of [1, 0.6, 0.3]) {
        const r = by(k);
        const per = [0, 1, 2, 3, 4].map((i) => med(r.map((x) => x.n[i] ?? 0)));
        console.log(`  ${String(k).padEnd(5)} | ${r.filter((x) => x.won).length}/${r.length} | ${String(med(r.map((x) => x.minutes))).padEnd(10)} | ${String(med(r.map((x) => x.dawns))).padEnd(12)} | ${String(med(r.map((x) => x.recs))).padEnd(17)} | ${per.join(' ')}`);
    }
    ok(by(1).every((r) => r.won && r.dawns === 0), 'the perfect bot wins every seed without a dawn');
    ok(by(0.6).every((r) => r.won), 'a 0.6 bot wins every seed');
    ok(by(0.3).filter((r) => r.won).length >= Math.ceil(SEEDS * 0.75), 'a 0.3 bot wins most seeds');
    ok(med(by(0.3).map((r) => r.minutes)) > med(by(1).map((r) => r.minutes)), 'a sloppier hand takes longer');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
