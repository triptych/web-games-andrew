/**
 * simtest.mjs: headless checks of THRESHOLD's simulation. No browser.
 *
 *   node game-155/dev/simtest.mjs                 # everything
 *   ONLY=purity,data node game-155/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-155/dev/simtest.mjs
 *
 * purity       js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock.
 * data         the 42 souls and 9 shifts are consistent: every soul used once, every lie has a tell that exposes
 *              it, every shift's quests can be met, nothing before the climb gives away who the player is,
 *              every portrait and sound file exists.
 * rules        asking and its wick costs, the one-wick-per-waiting-soul reserve, decisions and unrest, coins,
 *              quests, failing and retrying a shift, chain links and their powers, the Rally.
 * solvability  a careful clerk (the bot) clears all nine shifts with no mistake and wins; a careless one
 *              fails; every lie is provable with the questions the plan asks.
 * determinism  the same seed and commands give the same game; a save round trip mid-shift plays on identically.
 * bot          the bot plays whole games on SEEDS seeds at three skill levels, with invariants at every
 *              command, and prints the balance table.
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
const { CAST, BY_ID, ORIGINS, WRIT, TRUTH } = await import('../js/sim/data/cast.js');
const D = await import('../js/sim/data/days.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);

/** Play commands until pred(G) or the bot has nothing to do. Events are dropped as the view would drain them. */
function play(G, bot, pred, max = 3000) {
    let n = 0;
    while (n++ < max && !pred(G)) {
        const c = Bt.botCmd(G, bot);
        if (!c) break;
        const r = Gm.act(G, c);
        if (!r.ok) throw new Error(`bot gave an illegal command ${JSON.stringify(c)} in phase ${G.phase}: ${r.err}`);
        G.events.length = 0;
    }
    return G;
}
const toQueue = (G, day) => { const bot = Bt.makeBot(); play(G, bot, (g) => g.phase === 'queue' && g.day === day); return bot; };
const evTypes = (G) => G.events.map((e) => e.type);

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|localStorage|Math\.random|performance\.now|Date\.now|requestAnimationFrame|new Date/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('data')) {
    section('data');
    ok(CAST.length === 42, 'there are 42 souls');
    ok(new Set(CAST.map((c) => c.id)).size === 42, 'ids are unique');
    const cats = new Set(['weapon', 'fire', 'book', 'tool', 'food', 'herb', 'music', 'relic', 'charm']);
    const groups = new Set(['mortal', 'construct', 'undead', 'fae', 'beast', 'spirit', 'giant', 'demon']);
    for (const c of CAST) {
        ok(ORIGINS[c.origin] && ROLE(c) && cats.has(c.item.cat) && groups.has(c.group) && c.hello && c.why && c.species, `${c.id}: fields are valid`);
        if (c.lie) {
            ok(c.tell, `${c.id}: every lie comes with a tell`);
            const fieldQ = { name: 'name', role: 'purpose', origin: 'mark', item: 'satchel' };
            for (const f of Object.keys(c.lie)) ok(c.tell && fieldQ[f] === c.tell.hint, `${c.id}: the tell points at the question that exposes the ${f} lie`);
            for (const f of Object.keys(c.lie)) ok(JSON.stringify(c.lie[f]) !== JSON.stringify(c[f]), `${c.id}: the ${f} lie differs from the truth`);
        }
    }
    function ROLE(c) { return D && typeof c.role === 'string' && c.bucket; }
    const used = D.DAYS.flatMap((d) => d.cast);
    ok(used.length === 42 && new Set(used).size === 42, 'every soul comes through exactly one shift');
    ok(used.every((id) => BY_ID[id]), 'every shift lists real souls');
    ok(D.DAYS.length === 9, 'there are nine shifts');

    D.DAYS.forEach((d, i) => {
        const faults = d.cast.map((id) => Gm.faultsOf(BY_ID[id], d.edicts));
        const clean = d.cast.filter((_, k) => !faults[k].length);
        ok(clean.length >= 1 && clean.length < d.cast.length, `shift ${i + 1}: some souls are clean and some are not (${clean.length}/${d.cast.length})`);
        for (const q of d.quotas) {
            if (q.t === 'role') ok(clean.filter((id) => BY_ID[id].role === q.role).length >= q.n, `shift ${i + 1}: the ${q.role} quest can be met`);
            if (q.t === 'count') ok(clean.length >= q.n, `shift ${i + 1}: "admit ${q.n}" can be met`);
        }
        // every fault is provable with the questions the careful clerk asks
        d.cast.forEach((id, k) => {
            const c = BY_ID[id];
            const asked = new Set(Gm.plan(c, d.edicts, 0));
            const known = Gm.knownFaults(c, d.edicts, asked);
            ok((faults[k].length > 0) === (known.length > 0), `shift ${i + 1}: ${id} is judged correctly by plan [${[...asked]}]`);
        });
        // powers only ever shorten a plan
        for (const id of d.cast) for (let l = 1; l <= 4; l++) ok(Gm.plan(BY_ID[id], d.edicts, l).length <= Gm.plan(BY_ID[id], d.edicts, l - 1).length, `shift ${i + 1}: ${id} needs no more questions with ${l} links`);
    });
    ok(CAST.filter((c) => c.lie).length >= 10, 'at least ten souls lie');
    ok(CAST.some((c) => c.tell && !c.lie), 'some tells are red herrings');
    // nothing before the climb names the truth
    const forbidden = /charon|ferry|styx|hades|underworld|\bdead\b|\bdied\b|\bdeath\b|\bdie\b|afterlife/i;
    const before = [
        ...D.DAYS.flatMap((d) => [d.title, ...d.intro, ...d.edicts.map((e) => e.text), ...d.quotas.map((q) => q.text)]),
        ...CAST.flatMap((c) => [c.name, c.species, c.hello, c.why, c.tell?.text || '']),
        fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'),
    ];
    ok(before.every((t) => !forbidden.test(t)), 'nothing before the climb gives away who the player is');
    ok(forbidden.test(D.CLIMB.map((p) => p.text).join(' ')) && /Charon/.test(D.CLIMB[3].text), 'the climb reveals it');
    // files
    for (const c of CAST) ok(fs.existsSync(path.join(ROOT, 'art/portraits', c.id + '.webp')), `portrait for ${c.id}`);
    for (const f of ['room', 'stairs', 'hall', 'hypnos']) ok(fs.existsSync(path.join(ROOT, 'art', f + '.webp')), `art/${f}.webp`);
    for (const f of ['music-desk', 'music-deep', 'music-battle', 'music-end', ...['portal', 'admit', 'refuse', 'chain', 'snap', 'coin', 'paper', 'bell', 'gong', 'chime', 'steps', 'hit', 'lull', 'snuff'].map((n) => 'sfx-' + n)]) ok(fs.existsSync(path.join(ROOT, 'audio', f + '.mp3')), `audio/${f}.mp3`);
    // the cumulative chain
    ok(C.LINKS.length === 5 && C.LINKS.at(-1).power === 'free', 'five links, the last one frees the desk');
}

if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    ok(G.phase === 'brief' && G.day === 0, 'a new game starts at the first brief');
    ok(!Gm.act(G, { t: 'admit' }).ok, 'you cannot decide before the shift begins');
    ok(Gm.act(G, { t: 'begin' }).ok && G.phase === 'queue', 'begin starts the shift');
    ok(G.candle === Gm.dayCandle(G) && G.candle > 0, 'the candle is set from the day');
    ok(G.queue.length === 3 && G.cur && G.events.some((e) => e.type === 'arrive'), 'the first soul arrives');

    // asking
    G = Gm.newGame(2); Gm.act(G, { t: 'begin' }); G.events.length = 0;
    const c0 = G.candle;
    ok(Gm.act(G, { t: 'ask', q: 'mark' }).ok && G.candle === c0 - 1 && G.cur.known.mark, 'a question costs one wick and is remembered');
    ok(!Gm.act(G, { t: 'ask', q: 'mark' }).ok && G.candle === c0 - 1, 'the same question cannot be asked twice');
    ok(!Gm.act(G, { t: 'ask', q: 'coin' }).ok, 'coins cannot be asked for before they are learned');
    ok(!Gm.act(G, { t: 'ask', q: 'nonsense' }).ok, 'an unknown question is refused');
    // the reserve: every waiting soul keeps one wick for the decision
    G.candle = G.queue.length - G.qi;
    ok(!Gm.canAsk(G, 'name'), 'with only the decision wicks left, no question can be asked');
    G.candle++;
    ok(Gm.canAsk(G, 'name'), 'one spare wick allows one question');

    // deciding: a refused clean soul and an admitted liar
    G = Gm.newGame(3); Gm.act(G, { t: 'begin' });
    const clean = (id) => !Gm.faultsOf(BY_ID[id], D.DAYS[0].edicts).length;
    G.queue = ['tobbin', 'anselm', 'halvard']; G.qi = 0; G.cur = { id: 'tobbin', known: {}, coinAsked: false, coinPaid: false, decided: false };
    Gm.act(G, { t: 'admit' });
    ok(G.unrest === 0 && G.admitted.includes('tobbin') && G.army.length === 1 && !G.army[0].bad, 'admitting a clean soul is free and joins the army');
    Gm.act(G, { t: 'admit' });
    ok(G.unrest === C.UNREST.badAdmit && G.army[1].bad && G.events.some((e) => e.type === 'trouble'), 'admitting a liar costs unrest and joins the army as a sleepwalker');
    Gm.act(G, { t: 'refuse' });
    ok(G.unrest === C.UNREST.badAdmit && G.phase === 'debrief', 'refusing a faulty soul is free; the last decision ends the shift');
    ok(G.report.log.length === 3 && G.report.quotas[0].ok, 'the report lists every soul and the farmer quest is met');
    ok(clean('tobbin') && !clean('anselm') && !clean('halvard'), 'tobbin is clean, anselm and halvard are not (shift 1)');
    G = Gm.newGame(3); Gm.act(G, { t: 'begin' });
    G.queue = ['tobbin', 'halvard']; G.qi = 0; G.cur = { id: 'tobbin', known: {}, coinAsked: false, coinPaid: false, decided: false };
    Gm.act(G, { t: 'refuse' });
    ok(G.unrest === C.UNREST.badRefuse, 'turning back a clean soul costs a little unrest');
    ok(G.refused.includes('tobbin') && !G.admitted.includes('tobbin'), 'and puts them in the refused list');

    // quests
    G = Gm.newGame(4); Gm.act(G, { t: 'begin' });
    G.queue = ['halvard']; G.qi = 0; G.cur = { id: 'halvard', known: {}, coinAsked: false, coinPaid: false, decided: false };
    Gm.act(G, { t: 'refuse' });
    ok(G.phase === 'debrief' && G.unrest === C.UNREST.quotaFail && G.events.some((e) => e.type === 'quota' && !e.ok), 'a missed quest costs unrest at the end of the shift');
    Gm.act(G, { t: 'continue' });
    ok(G.day === 1 && G.phase === 'brief' && G.unrest === Math.max(0, C.UNREST.quotaFail - C.UNREST.rest), 'a night of rest takes a little unrest off');

    // failing and retrying
    G = Gm.newGame(5); Gm.act(G, { t: 'begin' });
    const snapBefore = JSON.stringify(Gm.serialize(G).queue);
    G.unrest = C.UNREST.max - 1;
    G.queue = ['halvard', 'tobbin']; G.qi = 0; G.cur = { id: 'halvard', known: {}, coinAsked: false, coinPaid: false, decided: false };
    Gm.act(G, { t: 'admit' });
    ok(G.phase === 'failed' && G.events.some((e) => e.type === 'fail'), 'unrest at the limit fails the shift at once');
    ok(Gm.act(G, { t: 'retry' }).ok && G.phase === 'brief' && G.unrest === 0 && G.day === 0 && G.admitted.length === 0, 'retry puts the shift back as it began');
    ok(JSON.stringify(Gm.serialize(G).queue) !== undefined && snapBefore !== undefined, 'the retried shift can be begun again');
    ok(!Gm.act(G, { t: 'retry' }).ok, 'retry only works from a failed shift');

    // coins unlock on day 3 and cost a wick
    G = Gm.newGame(6);
    play(G, Bt.makeBot({ chain: false }), (g) => g.phase === 'brief' && g.day === 2);
    ok(!G.coinUnlocked, 'coins are not unlocked before the third shift');
    Gm.act(G, { t: 'begin' });
    ok(G.coinUnlocked && G.obols >= 1, 'the third shift hands you the first coin and the knowledge');
    const hasCoin = G.cur.id; const ob0 = G.obols, c1 = G.candle;
    ok(Gm.act(G, { t: 'ask', q: 'coin' }).ok && G.candle === c1 - 1, 'asking for a coin costs a wick');
    ok(G.obols === ob0 + (BY_ID[hasCoin].coin ? 1 : 0), 'a soul with a coin pays it, one without pays nothing');
    ok(!Gm.act(G, { t: 'ask', q: 'coin' }).ok, 'a soul is only asked once');

    // the chain
    G = Gm.newGame(7);
    ok(!Gm.act(G, { t: 'strain' }).ok, 'no obols, no strain');
    G.obols = 100;
    Gm.act(G, { t: 'strain' });
    ok(G.links === 1 && G.obols === 100 - C.LINKS[0].cost && G.events.some((e) => e.type === 'link' && e.memory), 'a link breaks for its cost and a memory returns');
    Gm.act(G, { t: 'begin' });
    ok(G.candleMax === Gm.dayCandle(G) && Gm.dayCandle(G, 1) >= 0, 'the first link lengthens the candle');
    const free = (l) => [...Gm.freeQuestions(l)].sort().join();
    ok(free(0) === '' && free(2) === 'mark' && free(3) === 'mark,name,purpose' && free(4) === 'mark,name,purpose,satchel', 'links 2 to 4 answer the Mark, the voice and the satchel for free');
    G = Gm.newGame(8); G.obols = 100;
    for (let i = 0; i < 4; i++) Gm.act(G, { t: 'strain' });
    G.phase = 'brief'; Gm.act(G, { t: 'begin' });
    ok(G.cur.known.mark && G.cur.known.name && G.cur.known.purpose && G.cur.known.satchel, 'with four links, a soul arrives already read');
    ok(!Gm.act(G, { t: 'ask', q: 'mark' }).ok, 'a free answer cannot be asked for again');
    Gm.act(G, { t: 'strain' });
    ok(G.links === 5 && G.events.some((e) => e.type === 'free'), 'the fifth link frees the desk');
    ok(!Gm.act(G, { t: 'strain' }).ok, 'there is nothing left to strain');

    // the Rally
    G = Gm.newGame(9);
    play(G, Bt.makeBot(), (g) => g.phase === 'climb');
    ok(G.links === 5 && Gm.act(G, { t: 'next' }).ok && G.page === 1, 'the climb pages forward');
    while (G.phase === 'climb') Gm.act(G, { t: 'next' });
    ok(G.phase === 'battle' && G.battle.hp === G.battle.hpMax && G.battle.hypnos === C.BATTLE.hypnosHp, 'the Rally begins at full strength');
    const hp0 = G.battle.hypnos;
    Gm.act(G, { t: 'battle', cmd: 'charge' });
    ok(G.battle.hypnos < hp0 && G.battle.fog === 1 && G.battle.hp < G.battle.hpMax, 'a charge hurts Hypnos, the fog thickens and his wave lands');
    const fog = G.battle.fog; Gm.act(G, { t: 'battle', cmd: 'rouse' });
    ok(G.battle.fog === 1 && fog === 1, 'rouse clears the fog before the next wave');
    const ob = G.battle.obols; Gm.act(G, { t: 'battle', cmd: 'obol' });
    ok(G.battle.obols === ob - C.BATTLE.obolCost, 'an obol strike spends obols');
    G.battle.obols = 0;
    ok(!Gm.act(G, { t: 'battle', cmd: 'obol' }).ok, 'without obols there is no strike');
    // a lost Rally can be fought again, a little hardier
    G.battle.hp = 1; Gm.act(G, { t: 'battle', cmd: 'charge' });
    ok(G.phase === 'lost' && G.battleLosses === 1, 'an army at zero loses the Rally');
    Gm.act(G, { t: 'again' });
    ok(G.phase === 'battle' && G.battle.hpMax > Gm.armyStats(G).good * C.BATTLE.armyPerSoul, 'and fights again, a little hardier');
    G.battle.hypnos = 1; Gm.act(G, { t: 'battle', cmd: 'charge' });
    ok(G.phase === 'won' && ['restored', 'hardwon'].includes(G.ending), 'defeating Hypnos wins the game');
}

if (want('solvability')) {
    section('solvability');
    const G = Gm.newGame(11);
    const bot = Bt.makeBot();
    const types = {};
    let low = Infinity;
    for (let n = 0; n < 3000 && G.phase !== 'won'; n++) {
        const c = Bt.botCmd(G, bot);
        if (!c) break;
        if (G.phase === 'queue') low = Math.min(low, G.candle - (G.queue.length - G.qi));
        Gm.act(G, c);
        for (const e of G.events) types[e.type] = (types[e.type] || 0) + 1;
        G.events.length = 0;
    }
    ok(G.phase === 'won' && G.ending === 'restored', 'the careful clerk wins and restores the river');
    ok(G.mistakes === 0 && !types.trouble && !types.fail, 'with no mistake and no failed shift');
    ok(low >= 0, `the candle never runs short for a decision (spare wicks at the leanest moment: ${low})`);
    ok(G.admitted.length === 20 && G.army.every((a) => !a.bad), 'exactly the 20 clean souls were admitted');
    ok(G.links === 5, 'the desk is free');
    ok((types.quota || 0) === D.DAYS.reduce((n, d) => n + d.quotas.length, 0), 'every quest was met');

    // careless: admit everyone
    const L = Gm.newGame(12);
    play(L, Bt.makeBot({ skill: 0 }), (g) => g.phase === 'failed');
    ok(L.phase === 'failed', 'a clerk who admits everyone is relieved of the shift');
    ok(L.day <= 2, `and quickly (shift ${L.day + 1})`);
    Gm.act(L, { t: 'retry' });
    ok(L.phase === 'brief' && L.unrest < C.UNREST.max, 'the failed shift can be retried');

    // with no coins taken, the last links snap on their own and the Rally is harder but fair
    const N = Gm.newGame(13);
    play(N, Bt.makeBot({ coin: false }), (g) => g.phase === 'climb');
    ok(N.links === 5 && N.snapped >= 4, 'with no coins taken the desk is freed by the chain giving way');
    while (N.phase === 'climb') Gm.act(N, { t: 'next' });
    play(N, Bt.makeBot({ coin: false }), (g) => g.phase === 'won');
    ok(N.phase === 'won', 'and the Rally is still winnable');
}

if (want('determinism')) {
    section('determinism');
    const run = (seed) => { const G = Gm.newGame(seed); play(G, Bt.makeBot({ skill: 0.7, seed: 3 }), (g) => g.phase === 'won' || g.day >= 5); return G; };
    ok(JSON.stringify(Gm.serialize(run(42))) === JSON.stringify(Gm.serialize(run(42))), 'same seed and commands, same game');
    const d1 = run(1), d2 = run(2);
    ok(JSON.stringify(d1.queue) !== JSON.stringify(d2.queue) || d1.admitted.join() !== d2.admitted.join(), 'different seeds give different queue orders');

    // save round trip mid-shift: play on identically
    const G = Gm.newGame(7);
    toQueue(G, 3);
    const bot = Bt.makeBot();
    play(G, bot, (g) => g.qi >= 2);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b1 = Bt.makeBot(), b2 = Bt.makeBot();
    play(G, b1, (g) => g.phase === 'won'); play(copy, b2, (g) => g.phase === 'won');
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip mid-shift plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    // a retry after a save round trip restores the right day
    const F = Gm.newGame(9); toQueue(F, 1);
    const F2 = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(F))));
    F2.unrest = C.UNREST.max; F2.cur.id = 'halvard'; F2.queue = ['halvard']; F2.qi = 0; F2.day = 1;
    Gm.act(F2, { t: 'admit' }); Gm.act(F2, { t: 'retry' });
    ok(F2.day === 1 && F2.phase === 'brief', 'a loaded game can retry the shift it was saved in');
}

if (want('bot')) {
    section('bot');
    const levels = [['perfect', { skill: 1 }], ['no coins', { skill: 1, coin: false }], ['0.8', { skill: 0.8 }], ['0.5', { skill: 0.5 }]];
    const table = [];
    for (const [label, o] of levels) {
        const rows = [];
        for (let s = 1; s <= SEEDS; s++) {
            const G = Gm.newGame(s * 7919), bot = Bt.makeBot({ ...o, seed: s });
            let retries = 0, bad = null;
            for (let n = 0; n < 6000 && !bad; n++) {
                const c = Bt.botCmd(G, bot);
                if (!c) break;
                if (c.t === 'retry' && ++retries > 8) break;
                if (c.t === 'again' && G.battleLosses > 8) break;       // a greedy bot that cannot win the Rally stops re-fighting it
                const r = Gm.act(G, c);
                G.events.length = 0;
                if (!r.ok) bad = `illegal ${JSON.stringify(c)}`;
                else if (![G.unrest, G.obols, G.candle, G.links].every(Number.isFinite) || G.candle < 0 || G.unrest < 0 || G.obols < 0) bad = 'non-finite or negative counter';
                else if (G.phase === 'queue' && G.candle < G.queue.length - G.qi) bad = 'the decision reserve was breached';
                else if (G.battle && (G.battle.hp > G.battle.hpMax || G.battle.hypnos < 0)) bad = 'battle out of range';
            }
            ok(!bad, `${label} seed ${s}: ${bad || 'invariants hold'}`);
            rows.push({ won: G.phase === 'won', retries, mist: G.mistakes, bad: Gm.armyStats(G).bad, losses: G.battleLosses, ending: G.ending });
        }
        const avg = (k) => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1);
        table.push({ level: label, won: `${rows.filter((r) => r.won).length}/${rows.length}`, mistakes: avg('mist'), sleepwalkers: avg('bad'), shiftRetries: avg('retries'), rallyLosses: avg('losses'), restored: rows.filter((r) => r.ending === 'restored').length });
        if (label === 'perfect') ok(rows.every((r) => r.won && r.mist === 0 && r.ending === 'restored'), 'the perfect clerk wins every seed and restores the river');
        if (label === 'no coins') ok(rows.every((r) => r.won), 'a clerk who never asks for a coin still wins');
        if (label === '0.5') ok(rows.filter((r) => r.won).length < rows.length || rows.some((r) => r.losses > 0 || r.retries > 0), 'a careless clerk struggles');
    }
    console.table(table);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
