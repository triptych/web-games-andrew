/**
 * simtest.mjs: Dead Still's rules in Node, no browser. ONLY=purity,map,rules,cat,menu,forecast,save,words,story,long  VERBOSE=1
 * Sections are independent, so slow ones (story, long) can run beside the others.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../js/sim/data/ship.js';
import * as R from '../js/sim/data/rules.js';
import * as W from '../js/sim/data/story.js';
import { newGame, act, legal, serialize, deserialize, nightSpec } from '../js/sim/game.js';
import { forecast, spawn, endTurn } from '../js/sim/turn.js';
import { barrier, visible, nextStep, catReach, held, holdMax, threatsIn } from '../js/sim/core.js';
import { menu, placeOf } from '../js/sim/menu.js';
import { botDay, botNight, think } from '../js/sim/bot.js';
import { makeRng } from '../../lib/core/rng.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else if (process.env.VERBOSE) console.log('  ok', m); return c; };
const section = (n, f) => { if (ONLY.length && !ONLY.includes(n)) return; console.log('== ' + n); f(); };
/** A night with nothing in it and everything unlocked: put in exactly what a test needs. */
function lab({ power = 9, night = 9 } = {}) { const G = newGame(1, { mode: 'long' }); G.night = night; act(G, { t: 'begin' }); G.th = []; G.queue = [[99, 'skit', 'cargo', {}]]; G.power = power; G.events = []; G.len = 50; return G; }
const put = (G, kind, room, o = {}) => spawn(G, kind, room, o);
const evs = (G, type) => G.events.filter((e) => e.type === type);
const does = (G, c) => { G.events = []; const r = act(G, c); if (!r.ok) throw new Error(JSON.stringify(c) + ' ' + r.why); return G; };

section('purity', () => {
    const files = ['js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f), ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(s), f + ' is pure'); ok(!/from '[^']*\/(view|ui)\/|from '[^']*(audio|main|save)\.js/.test(s), f + ' imports nothing from the page'); }
});

section('map', () => {
    for (const e of S.EDGES) { const A = S.ROOMS[e.a], B = S.ROOMS[e.b], span = (r) => Array.from({ length: r.w }, (_, i) => r.c + i); if (e.kind === 'door') ok(A.r === B.r && A.c + A.w === B.c, e.id + ' joins neighbours'); else ok(Math.abs(A.r - B.r) === 1 && span(A).includes(e.c) && span(B).includes(e.c), e.id + ' goes straight up'); }
    for (const id of S.ROOM_IDS) ok(S.hops(id, 'med') < 99, id + ' is joined to the rest');
    ok(S.LINKS.med.length === 3, 'three ways into the Infirmary');
    for (const n of R.NIGHTS.slice(1)) for (const q of n.spawn) ok(S.ROOMS[q[2]] && R.KINDS[q[1]] && q[0] <= n.len && S.hops(q[2], 'med') >= (R.KINDS[q[1]].small ? 2 : 4), `${q} arrives somewhere fair`);
    const seenSys = new Set(S.ROOM_IDS.flatMap((id) => S.ROOMS[id].sys)); for (const s in R.SYS) if (!['door', 'lure', 'bot', 'lift', 'defib'].includes(s)) ok(seenSys.has(s), s + ' is fitted somewhere'); for (const s of seenSys) ok(R.SYS[s], s + ' exists');
});

section('rules', () => {
    let G = lab(), t = put(G, 'stow', 'atrium');
    ok(nextStep(G, t, 'med').to === 'ward', 'heads for the Infirmary');
    does(G, { t: 'door', e: 'atrium-ward' }); ok(barrier(G, S.EDGE['atrium-ward']) === 2 && G.power === 8, 'shutting a door costs 1');
    ok(nextStep(G, t, 'med').cost === 4 + 0, 'and it counts the clawing: ' + nextStep(G, t, 'med').cost);
    does(G, { t: 'end' }); ok(t.room === 'atrium' && G.doors['atrium-ward'].hp === 0, 'two actions claw through two points'); ok(!legal(G).some((c) => c.e === 'atrium-ward'), 'a broken door cannot be shut');
    G = lab(); does(G, { t: 'door', e: 'port-shop' }); does(G, { t: 'door', e: 'cargo-reactor' }); ok(held(G) === holdMax(G) && !legal(G).some((c) => c.t === 'door' && c.e === 'hydro-mess'), 'the motors hold two'); does(G, { t: 'door', e: 'port-shop' }); ok(G.power === 7 && legal(G).some((c) => c.e === 'hydro-mess'), 'opening is free and lets one go');

    G = lab(); t = put(G, 'stow', 'mess', { hp: 9 }); t.prev = 'hydro'; does(G, { t: 'sys', room: 'mess', s: 'steam' }); ok(t.hp === 8 && t.room === 'hydro', 'steam hurts and drives back the way it came');
    G = lab(); t = put(G, 'stow', 'mess', { hp: 9 }); t.prev = 'hydro'; does(G, { t: 'door', e: 'hydro-mess' }); does(G, { t: 'sys', room: 'mess', s: 'steam' }); ok(t.hp === 7 && t.room === 'mess', 'with the way shut, the wall does one more'); ok(!legal(G).some((c) => c.s === 'steam' && c.room === 'mess'), 'and steam needs time');
    G = lab(); t = put(G, 'ram', 'mess'); t.prev = 'hydro'; does(G, { t: 'sys', room: 'mess', s: 'steam' }); ok(t.room === 'mess' && t.hp === 7, 'a Ram does not budge');
    G = lab(); t = put(G, 'stow', 'atrium', { hp: 9 }); does(G, { t: 'turret', room: 'ward', id: t.id }); ok(t.hp === 7 && G.ammo.ward === 2, 'a turret shoots next door'); does(G, { t: 'door', e: 'atrium-ward' }); G.cd = {}; ok(!legal(G).some((c) => c.t === 'turret' && c.room === 'ward'), 'not through a shut door');
    G = lab(); t = put(G, 'stow', 'water', { hp: 9 }); does(G, { t: 'sys', room: 'water', s: 'arc' }); ok(t.hp === 8 && !t.stun, 'arc, dry'); G.cd = {}; does(G, { t: 'sys', room: 'water', s: 'water' }); does(G, { t: 'sys', room: 'water', s: 'arc' }); ok(t.hp === 5 && t.stun === 1, 'arc, soaked');
    G = lab(); t = put(G, 'stow', 'lab', { hp: 9 }); does(G, { t: 'sys', room: 'lab', s: 'water' }); does(G, { t: 'sys', room: 'lab', s: 'cryo' }); ok(t.stun === 2 && t.brittle, 'cryo, soaked, freezes and makes brittle'); does(G, { t: 'end' }); ok(t.room === 'lab' && t.stun === 1, 'a frozen thing stays put'); G.cd = {}; const h = t.hp; does(G, { t: 'turret', room: 'atrium', id: t.id }); ok(h - t.hp === 4, 'the next hit does 2 more');
    G = lab(); t = put(G, 'skit', 'galley'); const t2 = put(G, 'stow', 'boiler', { hp: 9 }); does(G, { t: 'sys', room: 'boiler', s: 'flame' }); ok(t2.hp === 6 && G.rooms.boiler.fire === 2, 'burn-off'); does(G, { t: 'end' }); ok(G.rooms.boiler.fire === 1, 'and it burns down');
    G = lab(); put(G, 'skit', 'star').stun = 2; t = put(G, 'ram', 'star'); t.stun = 2; does(G, { t: 'sys', room: 'star', s: 'airlock' }); ok(G.th.length === 2, 'the airlock waits'); does(G, { t: 'end' }); ok(G.th.length === 1 && t.hp === 5, 'small things go out, big ones cling on for 3');
    G = lab(); t = put(G, 'stow', 'mess', { hp: 9 }); does(G, { t: 'grav', room: 'mess', to: 'hydro' }); ok(t.room === 'hydro', 'grav plates throw where you say');
    G = lab(); G.bots = []; t = put(G, 'stow', 'shop', { hp: 9 }); does(G, { t: 'lure', room: 'cargo' }); does(G, { t: 'end' }); ok(t.room === 'cargo', 'a voice turns it round'); G.cd = {}; t.room = 'shop'; ok(!legal(G).some((c) => c.t === 'lure' && c.room === 'cargo'), 'the Stowaway does not believe a room twice'); const sk = put(G, 'skit', 'reactor'); void sk; ok(legal(G).some((c) => c.t === 'lure' && c.room === 'cargo'), 'a skitter does');
    G = lab(); t = put(G, 'skit', 'star'); does(G, { t: 'end' }); ok(G.vit === G.vitMax - 1, 'skitters slip through the grille and bite'); ok(legal(G).some((c) => c.t === 'defib'), 'the crash cart is ready'); does(G, { t: 'defib' }); ok(t.room === 'star' && t.stun === 1 && t.hp === 1, 'and throws it out');
    G = lab(); t = put(G, 'skit', 'ward'); does(G, { t: 'door', e: 'ward-med' }); for (const e of ['atrium-ward', 'ward-water']) if (legal(G).some((c) => c.e === e)) act(G, { t: 'door', e }); does(G, { t: 'end' }); ok(t.room === 'water' || t.room === 'ward' || t.room === 'med', 'a shut-in skitter copes'); ok(G.doors['ward-med'].hp === 2, 'and never claws a door');
    G = lab(); t = put(G, 'stow', 'atrium', { hp: 9 }); does(G, { t: 'lift', shaft: 'B', at: 1 }); ok(t.hp === 7 && barrier(G, S.EDGE['atrium-lab']) === 4 && barrier(G, S.EDGE['galley-atrium']) === 4, 'a lift car crushes and plugs its deck');
    G = lab(); t = put(G, 'drool', 'atrium'); t.stun = 1; does(G, { t: 'end' }); ok(G.rooms.atrium.off === 1, 'spit knocks a room out'); t.room = 'cargo'; does(G, { t: 'bot', i: 0, room: 'armoury' }); does(G, { t: 'end' }); t.room = 'cargo'; does(G, { t: 'bot', i: 0, room: 'atrium' }); ok(!G.rooms.atrium.off, 'and Six mends it');
    G = lab(); t = put(G, 'stow', 'shop', { hp: 9 }); does(G, { t: 'end' }); ok(G.bots[0].out > 0, 'creatures stop to tear up the bot');
    G = lab(); t = put(G, 'shade', 'cargo'); ok(!visible(G, t), 'a Shade is not seen'); G.rooms.cargo.wet = 1; ok(visible(G, t), 'unless it is wet');
    G = lab(); t = put(G, 'queen', 'cargo'); t.stun = 9; for (let i = 0; i < 3; i++) act(G, { t: 'end' }); ok(G.th.some((x) => x.kind === 'skit'), 'the Matriarch drops skitters');
    G = lab(); G.resist = ['shock']; t = put(G, 'stow', 'water', { hp: 9 }); does(G, { t: 'sys', room: 'water', s: 'arc' }); ok(t.hp === 9, 'what it has learned hurts 1 less');
    G = lab(); act(G, { t: 'sys', room: 'hydro', s: 'water' }); t = put(G, 'stow', 'mess', { hp: 9 }); G.lure = null; t.lure = 'hydro'; t.lureT = 1; does(G, { t: 'end' }); ok(t.stun > 0 && !G.rooms.hydro.vine, 'vines snare the first thing in');
    G = lab(); ok(G.power === 9, 'power'); does(G, { t: 'end' }); ok(G.power === G.maxPower + 2, 'two power carries over');
    // dawn and death
    G = newGame(1); act(G, { t: 'begin' }); let n = 0; while (G.phase === 'night' && n++ < 40) act(G, { t: 'end' }); ok(G.phase === 'dead', 'doing nothing on night 1 kills you'); ok(act(G, { t: 'retry' }).ok && G.phase === 'night' && G.turn === 1 && G.vit >= 2 && G.stats.retries === 1, 'and you can begin the night again'); n = 0; while (G.phase === 'night' && n++ < 40) act(G, { t: 'end' }); act(G, { t: 'retry' }); ok(G.maxPower === R.NIGHTS[1].power + 1, 'the second time with more power');
    G = lab(); G.queue = []; t = put(G, 'skit', 'atrium'); does(G, { t: 'turret', room: 'atrium', id: t.id }); ok(G.phase === 'day' && G.report.lines.some((l) => /quiet/.test(l[0])), 'killing the last of them ends the night');
    G = newGame(1); G.night = 9; G.cat.state = 'home'; act(G, { t: 'begin' }); G.queue = []; G.th = []; t = put(G, 'ram', 'star'); t.stun = 99; G.turn = 12; act(G, { t: 'end' }); ok(G.phase === 'night', 'the tug cannot dock with something in the airlock'); t.room = 'pods'; act(G, { t: 'end' }); ok(G.phase === 'won', 'and can when it is clear');
});

section('cat', () => {
    let G = lab(), t; ok(catReach(G).stores && catReach(G).star && catReach(G).atrium, 'Bosun goes through shut hatches and grilles');
    does(G, { t: 'cat', room: 'stores' }); ok(G.cat.room === 'stores' && G.cat.paws === R.PAWS - 1, 'moving is one thing'); does(G, { t: 'push', to: 'chapel' }); ok(barrier(G, S.EDGE['chapel-stores']) === R.CRATE_HP && !G.rooms.stores.crates, 'a crate blocks an open door'); ok(!legal(G).some((c) => c.t === 'cat'), 'two things a turn');
    G = lab(); G.cat.room = 'galley'; G.cars.B.at = 3; t = put(G, 'stow', 'lab', { hp: 9 }); does(G, { t: 'drop' }); ok(t.hp === 6 && G.rooms.lab.crates === 1, 'a crate down the shaft does 3 where it lands');
    G = lab(); G.cat.room = 'mess'; t = put(G, 'stow', 'atrium', { hp: 9 }); ok(!catReach(G).atrium && !catReach(G).ward, 'he will not pass one'); does(G, { t: 'yowl' }); ok(t.lure === 'mess', 'he draws it'); does(G, { t: 'end' }); ok(G.cat.lives === 8 && G.cat.room !== 'mess', 'caught, he loses a life and gets away');
    G = lab(); G.cat.room = 'atrium'; t = put(G, 'skit', 'ward'); does(G, { t: 'hiss' }); ok(t.stun === 1, 'he hisses');
    G = lab(); G.vit = 1; does(G, { t: 'nap' }); ok(G.vit === 2 && !legal(G).some((c) => c.t === 'nap'), 'he naps on you once a night'); ok(legal(lab()).every((c) => c.t !== 'nap'), 'and not when you are well');
    G = lab(); G.cat.room = 'mess'; ok(!legal(G).some((c) => c.t === 'sys' && c.room === 'mess' && c.s === 'steam'), 'nothing that would hurt him runs in his room');
    G = lab(); G.cat.trust = 1; G.cat.room = 'shop'; ok(!legal(G).some((c) => ['push', 'drop', 'ride', 'hiss'].includes(c.t)), 'trust comes first');
    G = lab(); G.cat.lives = 1; G.cat.room = 'mess'; put(G, 'ram', 'mess'); does(G, { t: 'end' }); ok(G.cat.state === 'spent' && G.cat.lives === 0, 'after nine he stays with you, alive');
    // the rescue
    G = newGame(2); G.night = 3; act(G, { t: 'begin' }); ok(G.cat.state === 'lost' && G.cat.room === 'quarters', 'night 3: he is shut in'); act(G, { t: 'end' }); ok(G.cat.room === 'quarters', 'and stays while the doors are shut'); G.th = []; act(G, { t: 'door', e: 'quarters-mess' }); let n = 0; while (G.phase === 'night' && G.cat.state === 'lost' && n++ < 6) { G.th = []; act(G, { t: 'end' }); } ok(G.cat.state === 'home' && G.tally.found, 'open the way and he walks to you');
    G = newGame(2); G.night = 3; act(G, { t: 'begin' }); put(G, 'stow', 'quarters'); act(G, { t: 'end' }); ok(G.cat.state === 'vents' && G.cat.lives === 8, 'caught before that, he bolts into the vents'); G.th = []; G.turn = 40; act(G, { t: 'end' }); ok(G.cat.state === 'home', 'and comes out at dawn');
});

section('menu', () => {
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) { const G = newGame(seed, { mode: seed % 2 ? 'long' : 'story' }); if (seed % 2 === 0) { G.night = 4 + seed / 2; G.cat.state = 'home'; G.cat.trust = 4; } const rng = makeRng(seed); act(G, { t: 'begin' });
        for (let k = 0; k < 60 && G.phase === 'night'; k++) { const L = legal(G), rows = S.ROOM_IDS.flatMap((r) => menu(G, r)), have = new Set(rows.filter((r) => r.c && !r.off).map((r) => JSON.stringify(Object.entries(r.c).sort()))); for (const c of L) if (c.t !== 'end') { n++; if (!have.has(JSON.stringify(Object.entries(c).sort()))) ok(false, 'no button for ' + JSON.stringify(c)); if (!placeOf(G, c).every((p) => S.ROOMS[p])) ok(false, 'no place for ' + JSON.stringify(c)); } for (const r of rows) if (!r.c && !r.off) ok(false, 'a button that does nothing: ' + r.label); if (rows.some((r) => /undefined|NaN/.test(r.label + r.sub))) ok(false, 'bad words in a button'); act(G, rng.pick(L)); } }
    ok(n > 2000, `every legal command has a button (${n} looked at)`);
});

section('forecast', () => {
    let n = 0; for (let seed = 1; seed <= 12; seed++) { const G = newGame(seed, { mode: 'long' }); G.night = 1 + seed % 8; const rng = makeRng(seed + 50); act(G, { t: 'begin' }); for (let k = 0; k < 80 && G.phase === 'night'; k++) { const c = rng() < 0.35 ? { t: 'end' } : rng.pick(legal(G)); G.events = []; if (c.t === 'end') { const f = forecast(G, true).events; act(G, c); const real = G.events.slice(0, f.length); n++; if (JSON.stringify(f) !== JSON.stringify(real)) { ok(false, `seed ${seed} turn ${G.turn}: the dotted line lied`); break; } } else act(G, c); for (const t of G.th) if (!(t.hp > 0) || !S.ROOMS[t.room]) ok(false, 'bad creature'); if (!Number.isFinite(G.power) || G.power < 0 || G.vit < 0 || G.vit > G.vitMax) ok(false, 'bad numbers'); } }
    ok(n > 60, `the forecast is what happens, ${n} turns of random play`);
    const G = lab(); const t = put(G, 'shade', 'cargo'); ok(!forecast(G).events.some((e) => e.id === t.id), 'but it says nothing about what cannot be seen');
});

section('save', () => {
    const play = (G, n, rng) => { for (let k = 0; k < n; k++) { if (G.phase !== 'night') return; act(G, rng.pick(legal(G))); } };
    for (let s = 1; s <= 5; s++) { const mk = () => { const G = newGame(s, { mode: 'long' }); G.night = 5; act(G, { t: 'begin' }); return G; }, a = mk(), b = mk(); play(a, 40, makeRng(s)); play(b, 40, makeRng(s)); ok(JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)), 'same seed, same game'); const c = deserialize(JSON.parse(JSON.stringify(serialize(a)))); play(a, 40, makeRng(9)); play(c, 40, makeRng(9)); ok(JSON.stringify(serialize(a)) === JSON.stringify(serialize(c)), 'a save plays on the same'); }
    const G = lab(); put(G, 'stow', 'ward', { hp: 9 }); const before = JSON.stringify(serialize(G)); let n = 0; for (const c of legal(G)) { if (c.t === 'end') continue; act(G, c); act(G, { t: 'undo' }); n++; if (JSON.stringify(serialize(G)) !== before) { ok(false, 'undo of ' + JSON.stringify(c)); break; } } ok(n > 20, `undo puts everything back (${n} commands)`);
    does(G, { t: 'end' }); ok(!act(G, { t: 'undo' }).ok, 'not across turns'); let threw = 0; try { deserialize({ v: 99 }); } catch { threw = 1; } ok(threw, 'an unknown save is refused');
});

section('words', () => {
    for (let n = 1; n <= R.LAST_NIGHT; n++) { ok(W.BEFORE[n]?.length, 'something is said before night ' + n); ok(W.AFTER[n], 'and after it'); }
    const all = [W.INTRO, W.ENDING, ...Object.values(W.BEFORE), ...Object.values(W.AFTER)].flat(); for (const [who, t] of all) { ok(['ward', 'you', 'finch', 'log', 'note'].includes(who), 'who says: ' + t); ok(t.length < 260 && (t.match(/\*/g) || []).length % 2 === 0, 'fits: ' + t.slice(0, 40)); }
    for (const k in R.SYS) ok(R.SYS[k].text && R.SYS[k].icon, k + ' is explained'); for (const k in R.UPGRADES) ok(!R.UPGRADES[k].needs || R.UPGRADES[k].needs === 'cat' || R.SYS[R.UPGRADES[k].needs], k + ' needs something real');
    ok(new RegExp(`hold ${R.HOLD} shut`).test(R.SYS.door.text), 'the words agree with the number of held doors');
});

section('story', () => {
    const run = (skill, seed, level = 'steady') => { const G = newGame(seed, { level }); let tries = 0; while (G.phase !== 'won' && tries < 12) { if (G.phase === 'dead') { tries++; act(G, { t: 'retry' }); } else botDay(G); botNight(G, { skill, seed: seed * 50 + G.night * 9 + tries }); } return { won: G.phase === 'won', tries, wounds: G.stats.wounds, lives: G.cat.lives, night: G.night }; };
    const good = run(1, 1), mid = [run(0.4, 2), run(0.4, 3)], poor = run(0.12, 4); console.log('  careful', good, '\n  middling', mid, '\n  careless', poor);
    ok(good.won && good.tries === 0, 'a careful player gets home without dying'); ok(mid.every((m) => m.won), 'a middling one gets home'); ok(poor.tries >= 3, 'a careless one dies a good deal');
    const G = newGame(1); act(G, { t: 'begin' }); const b = think(G); ok(legal(G).some((c) => JSON.stringify(c) === JSON.stringify(b.c)), 'WARD’s advice can be followed');
});

section('long', () => {
    for (let n = 1; n <= 30; n++) for (let s = 1; s <= 5; s++) { const N = nightSpec({ mode: 'long', seed: s }, n); ok(N.spawn.length && N.spawn[0][0] === 1 && N.spawn.every((q) => q[0] >= 1 && q[0] <= N.len && S.hops(q[2], 'med') >= 2 && Number.isFinite(q[3].hp)), `long night ${n}/${s} is fair`); }
    const cost = (n) => nightSpec({ mode: 'long', seed: 1 }, n).spawn.reduce((a, q) => a + q[3].hp, 0); ok(cost(12) > cost(3) * 2, 'and each is worse');
    const G = newGame(3, { mode: 'long' }); while (G.phase !== 'dead' && G.night < 14) { botDay(G); botNight(G, { skill: 0.4, seed: G.night }); } console.log('  a middling player lasts', G.night - 1, 'nights'); ok(G.phase === 'dead' && G.night > 2, 'it ends, but not at once');
});
void endTurn; void threatsIn; void evs;
console.log(`${fails ? fails + ' FAILED' : 'all passed'} (${checks} checks)`); process.exit(fails ? 1 : 0);
