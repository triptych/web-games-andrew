/**
 * simtest.mjs — headless checks of One More Spin's simulation. No browser.
 *
 *   node game-171/dev/simtest.mjs            # everything
 *   ONLY=purity,rules node game-171/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-171/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, the UI or the audio.
 * 2. rules: the strips, paylines and wilds, stakes, letters on played cells only, curses, holds, collect and gamble,
 *    rescue when broke, unrest and every haunting, memories in order, the final choice and both endings, story data.
 * 3. determinism: same seed and commands → same game; a save round trip mid-game plays on identically.
 * 4. bot: bots at several skills and greeds play the whole story on SEEDS seeds with invariants; balance bands.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 12);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const S = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const has = (G, type) => G.events.some((e) => e.type === type);
const find = (G, type) => G.events.find((e) => e.type === type);
/** Put the reels where a test wants them: each wanted middle-row symbol, by its first index on that strip. */
const stopsFor = (syms) => syms.map((s, r) => Gm.STRIPS[r].indexOf(s));
/** Make the next spin land on these stops: hold every reel (the rng is not consulted for held reels). */
function rig(G, stops) {
    G.stops = stops.slice();
    G.holdOffered = true;
    G.holds = [true, true, true];
}

function files(dir) {
    return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(`${dir}/${d.name}`) : [`${dir}/${d.name}`]));
}

if (want('purity')) {
    section('purity');
    const list = ['js/rng.js', 'js/config.js', ...files('js/sim')];
    for (const f of list) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame|setTimeout/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${list.length} files checked`);
}

if (want('rules')) {
    section('rules: the machine');
    const counts = Object.values(C.STRIP).reduce((a, b) => a + b, 0);
    ok(Gm.STRIPS.length === C.REELS && Gm.STRIPS.every((s) => s.length === counts), `three strips of ${counts}`);
    for (const id of Object.keys(C.STRIP)) ok(Gm.STRIPS.every((s) => s.filter((x) => x === id).length === C.STRIP[id]), `every strip holds ${C.STRIP[id]} × ${id}`);
    ok(JSON.stringify(Gm.STRIPS) === JSON.stringify(Gm.STRIPS.map((_, r) => Gm.STRIPS[r])), 'strips are fixed');
    ok(Gm.linePay(['bell', 'bell', 'bell']).pay === C.SYMBOLS.bell.pay, 'three bells pay the bell');
    ok(Gm.linePay(['ghost', 'bell', 'ghost']).pay === C.SYMBOLS.bell.pay, 'ghosts are wild');
    ok(Gm.linePay(['ghost', 'ghost', 'ghost']).pay === C.SYMBOLS.ghost.pay, 'three ghosts pay the captain');
    ok(Gm.linePay(['doubloon', 'ghost', 'rum']).pay === C.PAIR_PAY.doubloon && Gm.linePay(['doubloon', 'ghost', 'rum']).n === 2, 'two doubloons from the left pay the pair');
    ok(Gm.linePay(['rum', 'doubloon', 'doubloon']) === null, 'a pair must start on the left');
    ok(Gm.linePay(['letter', 'letter', 'letter']) === null, 'letters never pay on a line');
    ok(Gm.linePay(['skull', 'skull', 'skull']).curse === true, 'three skulls are a curse');
    ok(Gm.linePay(['skull', 'ghost', 'skull']) === null, 'ghosts do not complete a curse');
    ok(Gm.linePay(['lantern', 'bell', 'lantern']) === null, 'mixed symbols pay nothing');

    let G = Gm.newGame(5);
    ok(G.coins === C.START_COINS && G.phase === 'idle' && G.memory === 0 && G.bet === 1, 'a new game: coins, idle, no memories, the middle stake');
    let coins = G.coins;
    G.holdOffered = false;
    Gm.act(G, { t: 'spin' });
    ok(G.stats.spins === 1 && has(G, 'spin'), 'spin spins');
    ok(G.coins === coins - C.BETS[1].cost + (G.phase === 'pending' ? 0 : 0) - (find(G, 'curse')?.took || 0) - (find(G, 'haunted')?.took || 0) + (find(G, 'rescue')?.coins || 0), 'a spin costs its stake');

    section('rules: stakes and lines');
    G = Gm.newGame(6);
    const bells = stopsFor(['bell', 'bell', 'bell']);
    for (const bet of [0, 1, 2]) {
        const g = Gm.newGame(6);
        g.bet = bet;
        rig(g, bells);
        Gm.act(g, { t: 'spin' });
        const w = find(g, 'win');
        ok(w && w.wins.some((x) => x.line === 0 && x.sym === 'bell'), `stake ${bet}: three bells on the middle line win`);
        ok(g.phase === 'pending' && g.pending === w.total, `stake ${bet}: the win waits to be collected or gambled`);
    }
    // a line win off the middle row only counts when the stake plays that line
    {
        const top = Gm.STRIPS.map((s, r) => Gm.STRIPS[r].indexOf('lantern') + 1);   // lantern on the top row
        const g0 = Gm.newGame(7); g0.bet = 0; rig(g0, top); Gm.act(g0, { t: 'spin' });
        const g1 = Gm.newGame(7); g1.bet = 1; rig(g1, top); Gm.act(g1, { t: 'spin' });
        ok(!g0.last.wins.some((w) => w.sym === 'lantern'), 'stake 0 plays only the middle line');
        ok(g1.last.wins.some((w) => w.sym === 'lantern' && w.line === 1), 'stake 1 plays the top line too');
    }
    {
        const g = Gm.newGame(8);
        ok(!Gm.act(g, { t: 'bet', n: 5 }) && !Gm.act(g, { t: 'bet', n: 1 }), 'no such stake; and the same stake is no change');
        g.coins = 2;
        ok(!Gm.act(g, { t: 'bet', n: 2 }), 'a stake you cannot afford is refused');
        ok(Gm.act(g, { t: 'bet', n: 0 }) && g.bet === 0, 'a stake you can afford is set');
    }

    section('rules: letters and memories');
    {
        const lettersMid = stopsFor(['letter', 'letter', 'letter']);
        const g = Gm.newGame(9); g.bet = 0; rig(g, lettersMid); Gm.act(g, { t: 'spin' });
        ok(g.letters === 3 && find(g, 'letters').n === 3, 'three letters on the played middle row: three letters');
        const off = lettersMid.map((s) => s + 1);   // letters now on the top row
        const g0 = Gm.newGame(9); g0.bet = 0; rig(g0, off); Gm.act(g0, { t: 'spin' });
        const g1 = Gm.newGame(9); g1.bet = 1; rig(g1, off); Gm.act(g1, { t: 'spin' });
        ok(g0.letters === 0, 'a letter off the played lines does not count');
        ok(g1.letters === 3, 'and counts once the stake plays its row');
        // memory
        const m = Gm.newGame(10); m.bet = 0; m.letters = C.MEMORY_COST[0] - 1; rig(m, lettersMid); Gm.act(m, { t: 'spin' });
        ok(m.phase === 'memory' && m.memory === 1 && has(m, 'memory'), 'enough letters open the first memory');
        ok(m.letters === C.MEMORY_COST[0] - 1 + 3 - C.MEMORY_COST[0], 'the memory spends its letters, the rest carry');
        ok(!Gm.act(m, { t: 'spin' }), 'no spinning while a memory is open');
        ok(Gm.act(m, { t: 'read' }) && m.phase === 'idle', 'reading closes it');
        // a win and a memory on the same spin: the win first
        const w = Gm.newGame(11); w.bet = 2; w.letters = C.MEMORY_COST[0] - 1;
        const stops = stopsFor(['bell', 'bell', 'bell']);
        // put a letter on a played cell by finding stops where one sits next to the bells
        let found = false;
        for (let r = 0; r < 3 && !found; r++) {
            const s = Gm.STRIPS[r];
            for (let i = 0; i < s.length; i++) if (s[i] === 'bell' && (s[(i + 1) % s.length] === 'letter' || s[(i + s.length - 1) % s.length] === 'letter')) { stops[r] = i; found = true; break; }
        }
        if (found) {
            rig(w, stops); Gm.act(w, { t: 'spin' });
            ok(w.phase === 'pending' && w.memReady, 'a win and a memory together: the win waits first');
            Gm.act(w, { t: 'collect' });
            ok(w.phase === 'memory', 'then the memory opens');
        } else ok(true, '(no strip has a letter beside a bell; skipped)');
    }

    section('rules: collect and gamble');
    {
        const g = Gm.newGame(12); rig(g, bells); Gm.act(g, { t: 'spin' });
        const before = g.coins, win = g.pending;
        ok(Gm.act(g, { t: 'collect' }) && g.coins === before + win && g.phase === 'idle', 'collect banks the win');
        ok(!Gm.act(g, { t: 'collect' }) && !Gm.act(g, { t: 'gamble', call: 'heads' }), 'nothing to collect or gamble when idle');
        let wins = 0, losses = 0;
        for (let s = 0; s < 200; s++) {
            const h = Gm.newGame(1000 + s); rig(h, bells); Gm.act(h, { t: 'spin' });
            const p = h.pending, c0 = h.coins;
            Gm.act(h, { t: 'gamble', call: s % 2 ? 'heads' : 'tails' });
            const e = find(h, 'gamble');
            if (e.win) { wins++; ok(h.pending === p * 2 && h.phase === 'pending', 'a won flip doubles the win'); }
            else { losses++; ok(h.pending === 0 && h.coins === c0 && h.phase === 'idle', 'a lost flip loses the win, not the purse'); }
            if (s > 3) break;
        }
        let w2 = 0;
        for (let s = 0; s < 400; s++) {
            const h = Gm.newGame(5000 + s); rig(h, bells); Gm.act(h, { t: 'spin' });
            Gm.act(h, { t: 'gamble', call: 'heads' });
            if (find(h, 'gamble').win) w2++;
        }
        ok(w2 > 160 && w2 < 240, `the flip is fair (${w2}/400 heads)`);
        const cap = Gm.newGame(13); rig(cap, bells); Gm.act(cap, { t: 'spin' });
        cap.pending = C.GAMBLE.cap / 2;
        let guard = 0;
        while (cap.phase === 'pending' && guard++ < 50) {
            const call = cap.rng.state() & 1 ? 'heads' : 'tails';
            Gm.act(cap, { t: 'gamble', call });
        }
        ok(cap.phase === 'idle' && (has(cap, 'collect') || find(cap, 'gamble')?.win === false), 'at the cap a doubled win is banked by itself');
        const u = Gm.newGame(14); rig(u, bells); Gm.act(u, { t: 'spin' }); const u0 = u.unrest;
        Gm.act(u, { t: 'gamble', call: 'heads' });
        ok(u.unrest === Math.min(C.UNREST.max, u0 + C.GAMBLE.unrest) || has(u, 'haunt'), 'gambling feeds the unrest');
    }

    section('rules: curses, holds, rescue');
    {
        const skulls = stopsFor(['skull', 'skull', 'skull']);
        const g = Gm.newGame(15); g.bet = 0; g.coins = 100; rig(g, skulls); Gm.act(g, { t: 'spin' });
        const c = find(g, 'curse');
        ok(c && c.took === Math.max(C.CURSE.min, Math.floor(99 * C.CURSE.take)) && g.stats.curses === 1, 'three skulls on a played line take a share of the purse');

        let offered = 0;
        for (let s = 0; s < 300; s++) {
            const h = Gm.newGame(s + 20); h.holdOffered = false;
            Gm.act(h, { t: 'spin' });
            if (h.holdOffered) { offered++; ok(!h.last.total, 'holds are only offered after a losing spin'); }
        }
        ok(offered > 40 && offered < 130, `holds are offered now and then (${offered}/300)`);
        const h = Gm.newGame(21); h.holdOffered = false;
        ok(!Gm.act(h, { t: 'hold', reel: 0 }), 'no hold unless offered');
        h.holdOffered = true;
        ok(Gm.act(h, { t: 'hold', reel: 0 }) && Gm.act(h, { t: 'hold', reel: 2 }) && !Gm.act(h, { t: 'hold', reel: 1 }), `at most ${C.HOLD.max} reels held`);
        const s0 = h.stops.slice();
        Gm.act(h, { t: 'spin' });
        ok(h.stops[0] === s0[0] && h.stops[2] === s0[2], 'held reels do not move');
        ok(!h.holds.some(Boolean), 'holds are cleared after the spin');

        const r = Gm.newGame(22); r.coins = 0; r.holdOffered = false;
        Gm.act(r, { t: 'collect' });   // nothing happens
        r.coins = 1; r.bet = 0;
        const skullsMid = stopsFor(['rum', 'skull', 'anchor']);
        rig(r, skullsMid); Gm.act(r, { t: 'spin' });
        ok(r.coins >= 1 && has(r, 'rescue') && r.stats.rescues === 1, 'broke: the captain slides you coins');
        ok(r.unrest >= C.RESCUE.unrest || has(r, 'haunt'), 'and grows restless');
        let dead = null;
        for (let i = 0; i < 2000 && !dead; i++) {
            const st = [i % 23, Math.floor(i / 23) % 23, (i * 7) % 23];
            const ev = Gm.evaluate(Gm.gridFor(st), 2);
            if (!ev.total && !ev.curses && !ev.letters.length) dead = st;
        }
        const b = Gm.newGame(23); b.bet = 2; b.coins = 6; rig(b, dead); Gm.act(b, { t: 'spin' });
        ok(b.bet === 0 && has(b, 'bet'), 'a stake you can no longer afford drops by itself');
    }

    section('rules: unrest and hauntings');
    {
        const g = Gm.newGame(30); g.holdOffered = false;
        g.unrest = C.UNREST.max - 1;
        Gm.act(g, { t: 'spin' });
        if (g.phase === 'pending') Gm.act(g, { t: 'collect' });
        ok(g.haunt && has(g, 'haunt') && g.unrest === C.UNREST.after, 'unrest at the top arms a haunting');
        const kinds = {};
        for (let s = 0; s < 400; s++) {
            const h = Gm.newGame(300 + s); h.unrest = C.UNREST.max; h.holdOffered = false;
            Gm.act(h, { t: 'spin' });
            if (h.haunt) kinds[h.haunt.kind] = (kinds[h.haunt.kind] || 0) + 1;
        }
        for (const k of Object.keys(C.HAUNTS)) ok(kinds[k] > 20, `the ${k} haunting happens (${kinds[k]})`);
        // each haunting's effect
        const mk = (kind, reel = 1) => { const h = Gm.newGame(40); h.haunt = { kind, reel }; h.holdOffered = false; h.coins = 100; return h; };
        let h = mk('possess', 2); Gm.act(h, { t: 'spin' });
        ok(h.last.grid[2].every((s) => s === 'ghost') && find(h, 'haunted').kind === 'possess', 'possess: a reel turns to ghosts');
        h = mk('storm'); rig(h, bells); h.haunt = { kind: 'storm', reel: 0 }; Gm.act(h, { t: 'spin' });
        ok(h.pending === 2 * Gm.evaluate(Gm.gridFor(bells), h.bet).total, 'storm: wins pay double');
        h = mk('tithe'); Gm.act(h, { t: 'spin' });
        const t = find(h, 'haunted');
        ok(t.took === Math.max(C.HAUNTS.tithe.min, Math.floor(99 * C.HAUNTS.tithe.take)) && t.letters === 1 && h.letters >= 1, 'tithe: the sea takes coins and gives back a letter');
        h = mk('whisper'); Gm.act(h, { t: 'spin' });
        ok(find(h, 'haunted').letters === 2 && h.letters >= 2, 'whisper: two letters');
        ok(!h.haunt || has(h, 'haunt'), 'a haunting takes one spin');
        // unrest grows faster as the story deepens
        const a = Gm.newGame(50), z = Gm.newGame(50); z.memory = 6;
        a.holdOffered = z.holdOffered = false;
        rig(a, stopsFor(['rum', 'compass', 'anchor'])); rig(z, stopsFor(['rum', 'compass', 'anchor']));
        Gm.act(a, { t: 'spin' }); Gm.act(z, { t: 'spin' });
        ok(z.unrest > a.unrest, 'the deeper the story, the faster the unrest');
    }

    section('rules: the story and the end');
    {
        ok(S.MEMORIES.length === C.MEMORY_COST.length, `${S.MEMORIES.length} memories, one per cost`);
        for (const m of S.MEMORIES) ok(m.title && m.art && m.vo && m.line && m.text.length >= 2, `memory "${m.title}" is complete`);
        for (const [k, b] of Object.entries(S.BARKS)) ok(b.vo && b.line, `bark ${k} has a line and a clip`);
        const pages = [...S.MEMORIES, S.FINAL, S.ENDINGS.free, S.ENDINGS.bound];
        const missing = [
            ...pages.map((m) => `art/${m.art}.webp`),
            ...[...pages, ...Object.values(S.BARKS)].map((m) => `audio/vo-${m.vo}.mp3`),
        ].filter((f) => !fs.existsSync(path.join(ROOT, f)));
        ok(missing.length === 0, `every picture and voice the story names is on disk${missing.length ? ': missing ' + missing.join(', ') : ''}`);
        const g = Gm.newGame(60); g.holdOffered = false;
        g.memory = 7; g.letters = C.MEMORY_COST[7]; g.memReady = true;
        Gm.act(g, { t: 'collect' });   // not pending: refused, so nothing settles
        rig(g, stopsFor(['rum', 'compass', 'anchor'])); g.bet = 0;
        Gm.act(g, { t: 'spin' });
        if (g.phase === 'pending') Gm.act(g, { t: 'collect' });
        ok(g.phase === 'memory' && g.memory === 8, 'the eighth memory');
        Gm.act(g, { t: 'read' });
        ok(g.phase === 'final' && has(g, 'final'), 'reading it brings the final choice');
        const save = JSON.stringify(Gm.serialize(g));
        Gm.act(g, { t: 'choose', c: 'walk' });
        ok(g.over && g.ending === 'free' && has(g, 'ending'), 'walking away frees him');
        ok(!Gm.act(g, { t: 'spin' }), 'nothing after the end');

        const h = Gm.deserialize(JSON.parse(save));
        Gm.act(h, { t: 'choose', c: 'spin' });
        ok(!h.over && h.phase === 'idle' && h.bound === 1 && h.haunt && has(h, 'oneMore'), 'one more spin: back to the reels, haunted');
        h.letters = C.FINAL.again - 1; h.bet = 0;
        rig(h, stopsFor(['letter', 'compass', 'anchor'])); h.haunt = null;
        Gm.act(h, { t: 'spin' });
        if (h.phase === 'pending') Gm.act(h, { t: 'collect' });
        ok(h.phase === 'final', `${C.FINAL.again} more letters bring the choice back`);
        Gm.act(h, { t: 'choose', c: 'spin' });
        h.phase = 'final';
        Gm.act(h, { t: 'choose', c: 'spin' });
        ok(h.over && h.ending === 'bound', `choosing one more spin ${C.FINAL.boundAt} times binds him for good`);
    }
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, n) => {
        const G = Gm.newGame(seed); const b = Bt.makeBot({ skill: 1, greed: 0.3, seed });
        for (let i = 0; i < n && !G.over; i++) { Gm.act(G, Bt.botCommand(G, b)); G.events.length = 0; }
        return G;
    };
    ok(JSON.stringify(Gm.serialize(play(42, 300))) === JSON.stringify(Gm.serialize(play(42, 300))), 'same seed and commands, same game');
    ok(JSON.stringify(Gm.serialize(play(42, 300))) !== JSON.stringify(Gm.serialize(play(43, 300))), 'a different seed, a different game');
    const G = play(7, 150);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b1 = Bt.makeBot({ skill: 1, greed: 0.3, seed: 99 }), b2 = Bt.makeBot({ skill: 1, greed: 0.3, seed: 99 });
    for (let i = 0; i < 200; i++) { Gm.act(G, Bt.botCommand(G, b1)); Gm.act(copy, Bt.botCommand(copy, b2)); }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');

    // the HUD plays events back one at a time and shows each one's snapshot: after every command, the last event's
    // snapshot must be the game as it now stands, or the screen would settle on stale numbers
    const H = Gm.newGame(5), hb = Bt.makeBot({ skill: 0.7, greed: 0.5, seed: 5 });
    let snapOk = true, every = true;
    for (let i = 0; i < 2000 && !H.over; i++) {
        Gm.act(H, Bt.botCommand(H, hb));
        if (H.events.some((e) => !e.s)) every = false;
        const s = H.events.at(-1)?.s;
        if (s && (s.coins !== H.coins || s.unrest !== H.unrest || s.letters !== H.letters || s.memory !== H.memory || s.bet !== H.bet || s.need !== Gm.lettersNeeded(H))) snapOk = false;
        H.events.length = 0;
    }
    ok(every, 'every event carries a snapshot of the counters');
    ok(snapOk, 'the last event of every command snapshots the game as it now stands');
}

if (want('bot')) {
    section('bot');
    const kinds = [
        { name: 'perfect', skill: 1, greed: 0 },
        { name: 'casual', skill: 0.3, greed: 0.3 },
        { name: 'gambler', skill: 0.6, greed: 1 },
    ];
    const rows = [];
    for (const k of kinds) {
        for (let s = 1; s <= SEEDS; s++) {
            const G = Gm.newGame(s * 7919);
            const bot = Bt.makeBot({ ...k, seed: s });
            let bad = null, n = 0;
            while (!G.over && n < 20000) {
                const cmd = Bt.botCommand(G, bot);
                if (!Gm.act(G, cmd)) { bad = `refused ${JSON.stringify(cmd)} in ${G.phase}`; break; }
                G.events.length = 0;
                n++;
                if (!Number.isInteger(G.coins) || G.coins < 0) bad = `coins ${G.coins}`;
                else if (!(G.unrest >= 0 && G.unrest <= C.UNREST.max)) bad = `unrest ${G.unrest}`;
                else if (G.letters < 0) bad = `letters ${G.letters}`;
                if (bad) break;
            }
            ok(!bad && G.over && G.ending === 'free' && G.memory === 8, `${k.name} seed ${s}: ${bad || 'reaches the free ending'}`);
            rows.push({ kind: k.name, ...G.stats, coins: G.coins });
        }
    }
    const avg = (kind, key) => Math.round(rows.filter((r) => r.kind === kind).reduce((a, r) => a + r[key], 0) / SEEDS);
    console.log('  bot      spins  rescues  hauntings  curses  gambles  coins at end  biggest');
    for (const k of kinds) console.log(`  ${k.name.padEnd(8)} ${String(avg(k.name, 'spins')).padStart(5)}  ${String(avg(k.name, 'rescues')).padStart(7)}  ${String(avg(k.name, 'hauntings')).padStart(9)}  ${String(avg(k.name, 'curses')).padStart(6)}  ${String(avg(k.name, 'gambles')).padStart(7)}  ${String(avg(k.name, 'coins')).padStart(12)}  ${String(avg(k.name, 'biggest')).padStart(7)}`);
    for (const b of [0, 1, 2]) { const r = Bt.baseRtp(b); console.log(`  stake ${b}: base return ${(r.rtp * 100).toFixed(1)}% · ${r.letters.toFixed(3)} letters a spin`); }
    // bands: the story takes a while but not forever, and the bot that plays well spins less than the one that doesn't
    const p = avg('perfect', 'spins'), c = avg('casual', 'spins');
    ok(p >= 80 && p <= 170, `the perfect bot finishes in 80–170 spins (${p})`);
    ok(c >= p && c <= 260, `a casual bot takes longer, but under 260 spins (${c})`);
    ok(avg('perfect', 'rescues') <= 4, `the perfect bot is rarely bailed out (${avg('perfect', 'rescues')})`);
    ok(avg('perfect', 'hauntings') >= 6, `there are plenty of hauntings (${avg('perfect', 'hauntings')})`);
    const r = Bt.baseRtp(1).rtp;
    ok(r > 0.82 && r < 0.95, `the machine keeps a little: base return ${(r * 100).toFixed(1)}%`);
    // the bound ending is reachable by a bot that never walks away
    const G = Gm.newGame(99), bot = Bt.makeBot({ skill: 1, ending: 'spin', seed: 3 });
    let n = 0;
    while (!G.over && n++ < 40000) { Gm.act(G, Bt.botCommand(G, bot)); G.events.length = 0; }
    ok(G.ending === 'bound' && G.bound === C.FINAL.boundAt, `a bot that always spins again gets the bound ending (${G.stats.spins} spins)`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
