// PAGEFORGE sim test: node dev/simtest.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newGame, act, tickOnce, step, runToEnd, serialize, deserialize, unlockedParts, pageAvailable, inkUsed } from '../js/sim/game.js';
import { solvePage, playAll, buildSolution } from '../js/sim/bot.js';
import { PAGES, PARTS, brew, unbrew, RECIPES, ELEMENTS } from '../js/sim/data.js';
import { COST } from '../js/config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// purity: no DOM, Math.random, clocks or storage in js/sim or js/rng.js
for (const f of [...fs.readdirSync(path.join(here, '../js/sim')).map(x => '../js/sim/' + x), '../js/rng.js']) {
    const src = fs.readFileSync(path.join(here, f), 'utf8').replace(/\/\/.*$/gm, '');
    for (const bad of ['Math.random', 'Date.now', 'performance.now', 'localStorage', 'document.', 'window.', 'requestAnimationFrame'])
        ok(!src.includes(bad), `${f} must not use ${bad}`);
    ok(!/from ['"]\.\.\/(view|ui|audio|input|save|main)/.test(src), `${f} imports a view module`);
}

// data sanity
for (const k of Object.keys(RECIPES)) { const [a, b] = k.split('|'); ok(unbrew(RECIPES[k]).join() === [a, b].join(), 'unbrew ' + k); ok(ELEMENTS[RECIPES[k]], 'element ' + RECIPES[k]); }
ok(brew('tide', 'ember') === 'steam', 'brew is order independent');
for (const p of PAGES) {
    for (const [t, x, y] of p.solution) ok(PARTS[t] && x >= 0 && y >= 0 && x < p.w && y < p.h, `${p.id} solution part ${t} ${x},${y}`);
    for (const e of p.sources.flatMap(s => s.seq)) ok(ELEMENTS[e], 'source element ' + e);
}

// every page's solution wins, meets par, and the unlock chain works in order
{
    const G = newGame(1);
    ok(!pageAvailable(G, 1), 'page 2 locked at start');
    ok(!act(G, { cmd: 'open', id: PAGES[1].id }), 'cannot open a locked page');
    ok(unlockedParts(G).join() === 'belt,crucible', 'start parts');
    const seen = [];
    for (const p of PAGES) {
        const st = solvePage(G, p.id);
        ok(st === 'won', `${p.id} solution wins (got ${st}: ${G.run && G.run.reason})`);
        if (st !== 'won') break;
        ok(G.run.tick <= p.par.ticks, `${p.id} ticks ${G.run.tick} <= par ${p.par.ticks}`);
        ok(G.run.ink <= p.par.ink, `${p.id} ink ${G.run.ink} <= par ${p.par.ink}`);
        ok(G.run.stars === 3, `${p.id} three stars`);
        if (p.unlocks) ok(unlockedParts(G).includes(p.unlocks), `${p.id} unlocks ${p.unlocks}`);
        seen.push(...G.events.filter(e => e.type === 'unlock').map(e => e.part)); G.events.length = 0;
    }
    ok(seen.join() === 'fork,sieve,bridge,condenser,prism', 'unlock order ' + seen.join());
    ok(G.freed, 'Mira is freed by the final page');
    // a page's own solution only uses parts unlocked before it
    const G2 = newGame(1);
    for (const p of PAGES) {
        const have = unlockedParts(G2);
        for (const [t] of p.solution) ok(have.includes(t), `${p.id} solution uses ${t} before it is unlocked`);
        solvePage(G2, p.id);
    }
}

// rules, one by one
function one(pageId, parts, ticks, setup) {
    const G = newGame(1);
    for (const p of PAGES) { if (p.id === pageId) break; solvePage(G, p.id); }
    act(G, { cmd: 'open', id: pageId }); act(G, { cmd: 'clear' });
    for (const [part, x, y, d, f] of parts) act(G, { cmd: 'place', x, y, part, d, f });
    act(G, { cmd: 'run' });
    for (let i = 0; i < ticks && G.run.status === 'run'; i++) tickOnce(G);
    return G;
}
{
    // an empty board jams
    const G = one('kindling', [], 50);
    ok(G.run.status === 'jam', 'empty board jams, got ' + G.run.status);
    // belts that dead-end jam rather than loop forever
    const H = one('kindling', [['belt', 1, 1, 0], ['belt', 2, 1, 0]], 50);
    ok(H.run.status === 'jam', 'dead-end belt jams');
    // a crucible refuses two of the same element, so one source alone jams
    const J = one('kindling', [['belt', 1, 1, 0], ['belt', 2, 1, 0], ['belt', 3, 1, 1], ['crucible', 3, 2, 0]], 60);
    ok(J.run.status === 'jam', 'crucible with one ingredient jams');
    // wrong spout: crucible pours into a wall of nothing and jams
    // build is refused while running, and stop returns to the editor
    const K = one('kindling', PAGES[0].solution, 1);
    ok(!act(K, { cmd: 'place', x: 6, y: 4, part: 'belt', d: 0 }), 'no building while running');
    ok(act(K, { cmd: 'stop' }) && K.run === null, 'stop returns to the editor');
    // cannot build on a source, sink or with a locked part
    const L = newGame(1); act(L, { cmd: 'open', id: 'kindling' });
    ok(!act(L, { cmd: 'place', x: 0, y: 1, part: 'belt', d: 0 }), 'cannot build on a source');
    ok(!act(L, { cmd: 'place', x: 6, y: 2, part: 'belt', d: 0 }), 'cannot build on a sink');
    ok(!act(L, { cmd: 'place', x: 3, y: 3, part: 'fork', d: 0 }), 'cannot place a locked part');
    ok(act(L, { cmd: 'place', x: 3, y: 3, part: 'belt', d: 0 }), 'place a belt');
    ok(act(L, { cmd: 'rotate', x: 3, y: 3 }) && L.board[3 * 7 + 3].d === 1, 'rotate turns clockwise');
    ok(act(L, { cmd: 'erase', x: 3, y: 3 }) && !L.board[3 * 7 + 3], 'erase');
    ok(!act(L, { cmd: 'place', x: 99, y: 3, part: 'belt', d: 0 }), 'out of range');
    ok(inkUsed(L) === 0, 'ink counts parts');
    act(L, { cmd: 'place', x: 3, y: 3, part: 'crucible', d: 0 }); ok(inkUsed(L) === COST.crucible, 'crucible ink');
}
{
    // a belt moves one cell a tick; a sieve sends the rest to its right; a fork alternates
    const G = one('kindling', [['belt', 1, 1, 0], ['belt', 2, 1, 0], ['belt', 3, 1, 0]], 3);
    ok(G.run.cs[1 * 7 + 1].item && G.run.cs[1 * 7 + 3].item && !G.run.cs[1 * 7 + 2].item, 'items advance one belt per tick');
    const T = newGame(1); for (const p of PAGES.slice(0, 2)) solvePage(T, p.id);
    solvePage(T, 'sorting'); ok(T.run.got[0].ember === 4 && T.run.got[1].tide === 4, 'sieve splits');
    const F = newGame(1); solvePage(F, 'kindling'); solvePage(F, 'twin-hearths'); ok(F.run.got[0].steam === 2 && F.run.got[1].steam === 2, 'fork deals evenly');
    const B = newGame(1); for (const p of PAGES.slice(0, 3)) solvePage(B, p.id); solvePage(B, 'crossroads');
    ok(B.run.got[0].ember === 3 && B.run.got[1].tide === 3, 'bridge crosses two lines');
    const P = newGame(1); for (const p of PAGES.slice(0, 5)) solvePage(P, p.id); solvePage(P, 'unmaking');
    ok(P.run.got[0].ember === 3 && P.run.got[1].tide === 3, 'prism splits left and right');
}

// determinism, ticks vs step pacing, and the full-game bot
{
    const a = newGame(7), b = newGame(7);
    playAll(a); playAll(b);
    ok(serialize(a) === serialize(b), 'same seed, same game');
    const c = newGame(1); solvePage(c, 'kindling'); const t1 = c.run.tick;
    const d = newGame(1); buildSolution(d, 'kindling'); act(d, { cmd: 'run' });
    for (let i = 0; i < 400; i++) step(d, {}, 0.1);
    ok(d.run.status === 'won' && d.run.tick === t1, 'real-time pacing matches raw ticks');
    const e = newGame(1); buildSolution(e, 'kindling'); act(e, { cmd: 'speed', value: 4 }); act(e, { cmd: 'run' });
    for (let i = 0; i < 40; i++) step(e, {}, 0.1);
    ok(e.run.status === 'won', 'speed 4 finishes');
}

// save round trip, bad saves
{
    const G = newGame(3); playAll(G);
    const text = serialize(G); const H = deserialize(text);
    ok(H && serialize(H) === text, 'save round trip');
    ok(H.freed && Object.keys(H.progress).length === 10, 'progress survives');
    act(H, { cmd: 'open', id: 'kindling' }); ok(H.board.some(Boolean), 'layout survives');
    ok(deserialize('nonsense') === null, 'garbage rejected');
    ok(deserialize(JSON.stringify({ v: 99, progress: {}, layouts: {} })) === null, 'unknown version rejected');
    const bad = deserialize(JSON.stringify({ v: 1, progress: { nope: { ticks: 1, ink: 1 } }, layouts: { kindling: [['fork', 1, 1, 0]] } }));
    ok(bad && Object.keys(bad.progress).length === 0, 'unknown pages dropped');
    act(bad, { cmd: 'open', id: 'kindling' }); ok(!bad.board.some(Boolean), 'locked parts in a layout are ignored');
}

console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);
