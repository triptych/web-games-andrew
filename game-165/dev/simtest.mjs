/**
 * simtest.mjs — the game in Node, no browser: purity, the board rules, the parser, determinism,
 * the save round trip, and the bot finishing every seed inside the balance bands.
 *
 *   node game-165/dev/simtest.mjs            # SEEDS=60 by default
 *   SEEDS=200 node game-165/dev/simtest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newGame, act, serialize, deserialize, nextStep, hintText } from '../js/sim/game.js';
import { evaluate } from '../js/sim/board.js';
import { botTurn, botGame } from '../js/sim/bot.js';
import { makeRng } from '../js/rng.js';
import { isWord } from '../js/sim/dict.js';
import { STEPS, VERBS, ITEMS } from '../js/sim/data/world.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SIM = path.join(HERE, '../js/sim');
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('FAIL', msg); } };
const section = (s) => console.log('\n## ' + s);

// ------------------------------------------------------------------ purity
section('purity');
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } })(SIM);
for (const f of files) {
    if (f.endsWith('words.js')) continue;
    const src = fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const bad of ['Math.random', 'Date.now', 'performance.now', 'document.', 'window.', 'localStorage', 'setTimeout', 'requestAnimationFrame']) {
        ok(!src.includes(bad), `${path.basename(f)} uses ${bad}`);
    }
    for (const m of src.matchAll(/from '([^']+)'/g)) ok(!/(ui|audio|save|main|input)\.js$/.test(m[1]), `${path.basename(f)} imports ${m[1]}`);
}
console.log(`${files.length} files checked`);

// ------------------------------------------------------------------ dictionary and data
section('dictionary and data');
for (const w of ['wake', 'look', 'take', 'west', 'map', 'dawn', 'lantern', 'telescope', 'feed', 'gaze', 'pull', 'put', 'wind', 'open', 'say', 'climb']) ok(isWord(w), `dictionary lacks ${w}`);
for (const [v, ws] of Object.entries(VERBS)) for (const w of ws) ok(isWord(w), `verb word ${w} (${v}) is not in the dictionary`);
for (const s of STEPS) for (const opts of s.words) ok(opts.some(isWord), `step ${s.id} has no spellable option`);
ok(!isWord('qzx'), 'nonsense accepted');

// ------------------------------------------------------------------ the board
section('board rules');
{
    const G = newGame(1);
    const rack = (l, used = []) => G.rack.find((t) => t.l === l && !used.includes(t));
    const tryPlay = (cells) => { const used = []; G.pending = cells.map(([r, c, l]) => { const t = rack(l, used); used.push(t); return { r, c, t }; }); return evaluate(G, G.pending); };
    let ev = tryPlay([[2, 5, 'L'], [3, 5, 'O'], [4, 5, 'O']]);
    ok(ev.ok && ev.main === 'LOOK', 'LOOK down through the K of WAKE: ' + JSON.stringify(ev));
    ok(ev.score === 8, 'LOOK scores 8 (L1 on DL + O1 + O1 + K5): ' + ev.score);
    ev = tryPlay([[2, 5, 'L'], [4, 5, 'O']]);
    ok(!ev.ok && /gap/.test(ev.reason), 'gap rejected');
    ev = tryPlay([[0, 0, 'L'], [0, 1, 'O']]);
    ok(!ev.ok, 'floating word rejected');
    ev = tryPlay([[2, 5, 'L'], [3, 6, 'O']]);
    ok(!ev.ok && /straight/.test(ev.reason), 'diagonal rejected');
    ev = tryPlay([[3, 5, 'T'], [4, 5, 'S']]);
    ok(!ev.ok && ev.bad && ev.bad.includes('TSK'), 'not-a-word rejected: ' + ev.reason);
    G.pending = [];
    // a real play through act()
    for (const [r, c, l] of [[2, 5, 'L'], [3, 5, 'O'], [4, 5, 'O']]) act(G, { t: 'place', id: rack(l).id, r, c });
    const res = act(G, { t: 'play' });
    ok(res.ok && G.lexicon.includes('look'), 'LOOK learned');
    ok(G.rack.length === 7, 'rack refilled to 7');
    ok(G.turns === 1, 'a play is a turn');
    const n = G.lexicon.length;
    act(G, { t: 'sweep' });
    ok(G.board.every((x) => !x) && G.lexicon.length === n, 'sweep clears the board, keeps the words');
    const before = G.rack.map((t) => t.id);
    act(G, { t: 'swap', ids: before.slice(0, 3) });
    ok(G.rack.length === 7 && G.rack.filter((t) => before.includes(t.id)).length === 4, 'swap trades exactly the chosen tiles');
}

// ------------------------------------------------------------------ the parser
section('parser');
{
    const G = newGame(2);
    const learnAll = (...ws) => { for (const w of ws) if (!G.lexicon.includes(w)) G.lexicon.push(w); };
    const say = (...ws) => { G.events.length = 0; const r = act(G, { t: 'say', words: ws }); return r; };
    const last = () => G.log[G.log.length - 1].s;
    ok(!say('look').ok, 'unknown word refused');
    learnAll('look', 'west', 'take', 'down', 'light', 'east', 'north', 'lantern', 'dance', 'zebra', 'say', 'dawn', 'map');
    say('look');
    ok(G.flags.looked, 'LOOK in the rotunda');
    say('down');
    ok(G.room === 'rotunda' && /black/.test(last()), 'dark stair blocks without a light');
    say('west'); ok(G.room === 'security', 'WEST to security');
    say('take', 'lantern'); ok(G.loc.lantern === 'inv' && G.loc.matches === 'security', 'TAKE LANTERN takes just that');
    say('take'); ok(G.loc.matches === 'inv' && G.loc.logbook === 'inv', 'bare TAKE takes the rest');
    say('light'); ok(G.flags.lit, 'LIGHT works with lantern and matches');
    say('zebra'); ok(/ZEBRA/i.test(last()), 'flavour reply for an off-script word');
    say('take', 'dance'); ok(G.log.length > 0, 'verb + verb does not throw');
    say('east'); say('down'); ok(G.room === 'basement', 'lit lantern opens the stair');
    say('say', 'dawn'); ok(!G.flags.won, 'DAWN does nothing in the basement');
    say('east'); ok(G.room === 'basement' && /can't go/.test(last()), 'no exit east');
    say('north');
    ok(hintText(G).length > 20, 'hint text');
    // DAWN at the doors is refused until the four golden pieces are found
    const H = newGame(3);
    H.lexicon.push('say', 'dawn');
    act(H, { t: 'say', words: ['say', 'dawn'] });
    ok(!H.flags.won && /golden/.test(H.log[H.log.length - 1].s), 'DAWN needs all four golden tiles');
}

// ------------------------------------------------------------------ determinism and saves
section('determinism and save round trip');
{
    const run = (seed, splitAt = -1) => {
        let G = newGame(seed);
        const R = makeRng(seed * 31 + 7);
        for (let i = 0; i < 400 && !G.over; i++) {
            if (i === splitAt) {
                const s = serialize(G);
                G = deserialize(s);
                ok(G && serialize(G) === s, 'serialize is stable');
            }
            botTurn(G, R, 0.9);
            G.events.length = 0;
        }
        return serialize(G);
    };
    for (const seed of [5, 17, 99]) {
        const a = run(seed), b = run(seed), c = run(seed, 13);
        ok(a === b, `seed ${seed} replays exactly`);
        ok(a === c, `seed ${seed} survives a save/load mid-game`);
    }
    ok(deserialize('{"v":99}') === null, 'unknown save version refused');
    ok(deserialize('not json') === null, 'garbage refused');
}

// ------------------------------------------------------------------ the bot and the balance
section('bot playthroughs');
const SEEDS = +(process.env.SEEDS || 60);
const stats = (skill) => {
    const rows = [];
    for (let seed = 1; seed <= SEEDS; seed++) {
        const G = newGame(seed);
        botGame(G, makeRng(seed * 13 + 1), skill, 900);
        rows.push({ seed, won: G.over, turns: G.turns, plays: G.plays, swaps: G.swaps, sweeps: G.sweeps, score: G.score, words: G.lexicon.length });
    }
    const won = rows.filter((r) => r.won);
    const avg = (k) => (won.reduce((s, r) => s + r[k], 0) / Math.max(1, won.length)).toFixed(1);
    const turns = won.map((r) => r.turns).sort((a, b) => a - b);
    return { rows, won: won.length, avgTurns: +avg('turns'), p90: turns[Math.floor(turns.length * 0.9)] || 0, max: turns[turns.length - 1] || 0, avgPlays: +avg('plays'), avgSwaps: +avg('swaps'), avgSweeps: +avg('sweeps'), avgScore: +avg('score'), avgWords: +avg('words') };
};
for (const [skill, band] of [[1, [30, 55]], [0.6, [40, 90]], [0.35, [50, 140]]]) {
    const s = stats(skill);
    console.log(`skill ${skill}: won ${s.won}/${SEEDS}, turns avg ${s.avgTurns} p90 ${s.p90} max ${s.max}; plays ${s.avgPlays}, swaps ${s.avgSwaps}, sweeps ${s.avgSweeps}, score ${s.avgScore}, words ${s.avgWords}`);
    ok(s.won === SEEDS, `skill ${skill}: every seed escapes (${s.won}/${SEEDS}); losers ${s.rows.filter((r) => !r.won).map((r) => r.seed).join(',')}`);
    ok(s.avgTurns >= band[0] && s.avgTurns <= band[1], `skill ${skill}: average turns ${s.avgTurns} outside ${band}`);
}
{
    // every step of the walkthrough gets reached, and the muse always has a target until the end
    const G = newGame(7);
    const R = makeRng(1);
    const seenSteps = new Set();
    for (let i = 0; i < 400 && !G.over; i++) {
        const st = nextStep(G);
        if (st) seenSteps.add(st.id);
        botTurn(G, R, 1);
        G.events.length = 0;
    }
    ok(G.over && STEPS.every((s) => s.done(G)), 'every walkthrough step is done at the end');
    ok(seenSteps.size >= 12, `the planner led through most steps one by one (${seenSteps.size})`);
    ok(Object.keys(ITEMS).every((id) => id in G.loc), 'every item has a place');
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
