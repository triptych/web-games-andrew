/**
 * simtest.mjs: headless checks of CLAIM ALL's rules. No browser, a few seconds.
 *   node game-189/dev/simtest.mjs        ONLY=purity,data,rules,time,claims,odds,save,bot   VERBOSE=1 prints the balance table
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../js/sim/data.js';
import * as S from '../js/sim/game.js';
import { makeBot, botSecond, crack } from '../js/sim/bot.js';
import { fmt, left } from '../js/fmt.js';
import { MIN, HOUR, DAY } from '../js/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('  FAIL', m); } };
const T0 = Date.UTC(2026, 11, 23, 12), clk = (now = T0, tz = 0) => ({ now, tz });     // a Wednesday
/** A game with everything open and plenty of everything. */
const rich = (seed = 1, c = clk()) => {
    const G = S.newGame(seed, c); G.xp = 0; G.level = 1;
    for (let guard = 0; G.level < 20 && guard < 50; guard++) { G.xp = D.xpNeed(G.level); S.act(G, { t: 'tap' }, c); }
    Object.assign(G, { gems: 1e5, tickets: 1e5, caps: 1e4, coins: 1e9 }); G.events.length = 0; return G;
};
const PARTS = {
    purity() {
        for (const f of ['js/rng.js', 'js/fmt.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((x) => 'js/sim/' + x)]) {
            const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
            for (const bad of ['Math.random', 'Date.now', 'new Date()', 'document.', 'window.', 'localStorage', 'performance.', 'view/', 'setTimeout']) ok(!src.includes(bad), `${f} uses ${bad}`);
        }
    },
    data() {
        const art = (p) => ok(fs.existsSync(path.join(ROOT, 'art', p + '.webp')), 'missing picture ' + p);
        for (const f of D.FEATURES) { art((f.icon === 'm8' ? 'fair/' : 'icon/') + f.icon); ok(f.how.length > 40 && f.wild.length > 10, 'hook card ' + f.id); }
        D.MACHINES.forEach((m) => art('fair/' + m.id)); D.STICKERS.forEach((s) => art('sticker/' + s.id)); D.MONTHS.forEach((_, i) => art('sticker/month' + (i + 1)));
        D.CHESTS.forEach((c) => { art(`icon/${c.id}a`); art(`icon/${c.id}b`); }); D.ROBOTS.forEach((_, i) => art('robot/r' + i)); D.ADVERTS.forEach((_, i) => art('ad' + i));
        for (const s of [...D.SCRATCH, ...D.REEL].map((x) => x.sym).filter((x) => x !== 'dot')) art('icon/' + s);
        const sum = (a) => a.reduce((x, y) => x + y, 0), hundred = (a, m) => ok(Math.abs(sum(a) - 100) < 1e-9, `${m} adds up to ${sum(a)}`);
        hundred(D.WHEEL.map((x) => x[0]), 'wheel'); hundred(D.SCRATCH.map((x) => x.w), 'scratch'); hundred(D.REEL.map((x) => x.w), 'slots'); hundred(D.RARITY.map((x) => x.p), 'capsules'); hundred(D.GIFTS.map((x) => x[0]), 'gifts'); hundred(D.CHESTS.map((x) => x.w), 'chests'); hundred(D.BALLOONS.map((x) => x[0]), 'balloons');
        ok(D.PLINKO.length === D.PLINKO_ROWS + 1 && D.STICKERS.length === 48 && new Set(D.STICKERS.map((s) => s.id)).size === 48, 'tables have the right sizes');
        for (let i = 1; i < D.MACHINES.length; i++) ok(D.MACHINES[i].cost > D.MACHINES[i - 1].cost && D.MACHINES[i].rate > D.MACHINES[i - 1].rate, 'machines get bigger');
        ok(fmt(9999) === '9,999' && fmt(12345) === '12.3K' && fmt(1e15) === '1.00aa' && fmt(999999) === '1.00M' && fmt(1e6) === '1.00M', `fmt ${fmt(999999)}`); ok(left(75) === '1:15' && left(3700) === '1h 01m' && left(200000) === '2d 7h', 'left');
    },
    rules() {
        const c = clk(), G = S.newGame(1, c), a = (cmd) => S.act(G, cmd, c);
        ok(a({ t: 'tap' }).n >= 1 && G.coins >= 1, 'a tap pays'); ok(!a({ t: 'nope' }).ok && !a({ t: 'toString' }).ok && !a({ t: 'wheel' }).ok, 'unknown and locked commands do nothing');
        ok(a({ t: 'login' }).ok && !a({ t: 'login' }).ok, 'one login a day');
        G.energy = 0.5; const e = a({ t: 'tap' }); ok(e.tired && e.n > 0, 'an empty thumb still earns a little');
        const R = rich(), r = (cmd) => S.act(R, cmd, c);
        for (const f of D.FEATURES) ok(S.has(R, f.id), f.id + ' is open at 20');
        // never go below zero, never spend for nothing
        const spend = [['tickets', { t: 'wheel', paid: true }], ['tickets', { t: 'scratch' }], ['tickets', { t: 'slots', bet: 1 }], ['tickets', { t: 'plinko', bet: 1 }], ['tickets', { t: 'pick', i: 1 }], ['caps', { t: 'capsule', n: 1 }], ['gems', { t: 'capsule', n: 1, gems: true }], ['gems', { t: 'goldPass' }], ['coins', { t: 'buy', i: 3 }], ['coins', { t: 'buyTap' }]];
        for (const [k, cmd] of spend) { const was = R[k]; R[k] = 0; ok(!r(cmd).ok && R[k] === 0, `${cmd.t} needs ${k}`); R[k] = was; if (cmd.t !== 'scratch') ok(r(cmd).ok, `${cmd.t} works`); }
        ok(r({ t: 'scratch' }).ok && !r({ t: 'scratch' }).ok, 'one card at a time'); { const n = R.card.cells; ok(n.length === 9 && n.filter((x) => x === R.card.win).length === 3 && D.SCRATCH.every((_, i) => i === R.card.win || n.filter((x) => x === i).length < 3), 'a card holds exactly one triple'); } ok(r({ t: 'scratchDone' }).ok && !R.card, 'card paid');
        const s = r({ t: 'plinko', bet: 3 }); ok(s.path.reduce((x, y) => x + y, 0) === s.slot, 'the coin lands where its path says');
        for (const bad of [{ t: 'buy', i: 99 }, { t: 'pick', i: 7 }, { t: 'pop', i: -1 }, { t: 'pop', i: 1.5 }, { t: 'set', i: 9 }, { t: 'quest', i: 9 }, { t: 'chestOpen', i: 9 }, { t: 'stamp', i: 9 }, { t: 'trophy', id: 'x' }, { t: 'code', guess: [1, 1, 2] }, { t: 'code', guess: [1, 2, 99] }, { t: 'code' }, { t: 'buy', i: 0, n: -5 }, { t: 'buy', i: 0, n: 0 }]) { const before = JSON.stringify(S.serialize(R)); ok(!r(bad).ok && JSON.stringify(S.serialize(R)) === before, 'refused cleanly: ' + JSON.stringify(bad)); }
        ok(r({ t: 'slots', bet: 7 }).ok, 'a made-up bet counts as one');
        const m0 = R.machines[0], coins = R.coins; ok(r({ t: 'buy', i: 0, n: 'max' }).ok && R.machines[0] > m0 && R.coins >= 0 && R.coins < coins, 'buy max never overspends');
        { let k = 0; while (R.wrap.popped.length < 29) r({ t: 'pop', i: k++ }); const w = r({ t: 'pop', i: 29 }); ok(w.all && R.wrap.popped.length === 0 && !r({ t: 'pop', i: 0 }).ok, 'a finished sheet pays, then a new one takes a minute'); }
        R.chests = [{ k: 0, at: 0 }, { k: 1, at: 0 }]; ok(r({ t: 'chestStart', i: 0 }).ok && !r({ t: 'chestStart', i: 1 }).ok && !r({ t: 'chestOpen', i: 0 }).ok, 'one chest opens at a time'); const g = R.gems; ok(r({ t: 'chestSkip', i: 0 }).ok && R.gems >= g - 1 && R.chests.length === 1, 'gems open it now');
        R.piggy = S.piggyCap(R) * 2; ok(r({ t: 'piggy' }).ok && R.piggy < S.piggyCap(R), 'the piggy bank opens');
        R.run = 1e12; const lv = R.level, st = Object.keys(R.stickers).length, re = r({ t: 'reinstall' }); ok(re.ok && re.n > 0 && R.loyalty === re.n && R.machines.every((x) => !x) && R.level === lv && Object.keys(R.stickers).length === st, 'reinstall keeps the album and the level'); ok(!r({ t: 'reinstall' }).ok, 'not twice in a row');
        const card = r({ t: 'hook', id: 'wheel' }); ok(card.ok && !r({ t: 'hook', id: 'wheel' }).ok, 'a hook card pays once');
        for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) if (x !== y && y !== z && x !== z) { const sec = [x, y, z], tries = []; let won = 0; while (!won && tries.length < 6) { const q = crack(tries); tries.push({ guess: q, marks: q.map((v, i) => (sec[i] === v ? 2 : sec.includes(v) ? 1 : 0)) }); won = q.every((v, i) => v === sec[i]); } ok(won, 'code ' + sec + ' can be cracked in six'); }
    },
    time() {
        const c = clk(), G = rich(1, c), at = (ms, cmd) => { c.now += ms; return S.act(G, cmd, c); };
        ok(at(0, { t: 'login' }).ok, 'day 1'); ok(at(DAY, { t: 'login' }).ok && G.login.streak === 2, 'day 2 keeps the streak');
        ok(at(3 * DAY, { t: 'login' }).frozen === 2 && G.login.streak === 3 && G.login.freezes === 0, 'two missed days are frozen'); 
        ok(at(4 * DAY, { t: 'login' }).broken === 3 && G.login.streak === 1, 'then a gap breaks it'); ok(at(0, { t: 'repair' }).ok && G.login.streak === 4, 'gems mend it');
        G.punch = { n: 0, at: 0 }; let sum = 0; for (let i = 0; i < 10; i++) { ok(S.act(G, { t: 'punch' }, c).ok, 'punch ' + i); if (i < 9) { ok(!S.act(G, { t: 'punch' }, c).ok, 'too soon'); c.now += D.PUNCH_WAIT[i] * MIN; sum += D.PUNCH_WAIT[i]; } } ok(!S.act(G, { t: 'punch' }, c).ok && sum < 100, 'ten check-ins fit in ' + sum + ' minutes');
        const wk = G.week; S.act(G, { t: 'week' }, c); ok(!S.act(G, { t: 'week' }, c).ok, 'gems once a week'); at(7 * DAY, { t: 'tap' }); ok(G.week === wk + 1 && S.act(G, { t: 'week' }, c).ok, 'and again next week');
        const mo = G.month; ok(S.act(G, { t: 'month' }, c).ok || G.mo.claimed, 'monthly sticker'); at(31 * DAY, { t: 'tap' }); ok(G.month === mo + 1 && !G.mo.claimed && G.pass.free === 0, 'a new month: new sticker, new pass');
        ok(Math.abs(S.untilReset(G, 'day') - 12 * HOUR) < 2 * HOUR && S.untilReset(G, 'week') <= 7 * DAY && S.untilReset(G, 'month') <= 31 * DAY, 'the reset clocks');
        // midnight is the player's own
        const L = S.newGame(1, clk(Date.UTC(2026, 0, 5, 7), 480)); ok(S.dateOf(L.day).d === 4 && S.dateOf(L.day).wd === 6, 'a Sunday in California while it is Monday in London'); S.act(L, { t: 'tap' }, clk(Date.UTC(2026, 0, 5, 8, 1), 480)); ok(S.dateOf(L.day).d === 5 && L.week === S.weekOf(L.day), 'and then it is Monday there too');
        // the clock goes back: nothing is stuck for longer than a normal wait
        const B = rich(2, clk(T0 + 400 * DAY)), b = clk(T0 + 400 * DAY); for (const t of ['login', 'gift', 'punch', 'wheel', 'week', 'month']) S.act(B, { t }, b); B.chests = [{ k: 3, at: b.now + HOUR }];
        b.now = T0; S.tick(B, 0.1, b); ok(B.events.some((e) => e.type === 'timetravel'), 'a clock set back is noticed'); b.now += HOUR; for (const cmd of [{ t: 'gift' }, { t: 'punch' }, { t: 'wheel' }, { t: 'chestOpen', i: 0 }]) ok(S.act(B, cmd, b).ok, cmd.t + ' works an hour after the clock went back'); b.now = T0 + DAY; ok(S.act(B, { t: 'login' }, b).ok, 'and so does tomorrow\'s login');
        // away
        const o = clk(), O = rich(3, o); S.act(O, { t: 'buy', i: 2, n: 10 }, o); const ps = S.perSec(O); o.now += 100 * HOUR; S.resume(O, o); ok(Math.abs(O.offline.coins - ps * 8 * 3600 * 0.5) / O.offline.coins < 0.01, 'away for days pays eight hours at half speed'); const cc = O.coins; S.act(O, { t: 'ad', what: 'offline' }, o); ok(O.coins >= cc + ps * 8 * 3600 * 0.99 && !O.offline, 'an advert doubles it');
        ok(S.standings(O).length === 12 && S.standings(O).filter((r) => r.you).length === 1, 'twelve in the league'); O.league.pts = 1e6; O.last = null; o.now += 7 * DAY; S.tick(O, 0.1, o); ok(O.last?.place === 0 && O.league.tier === 1, 'winning the week moves up a league'); ok(S.act(O, { t: 'league' }, o).ok && !O.last, 'and pays');
        let away = 0; const Q = S.newGame(1, clk()), q = clk(); for (let i = 0; i < 1900 * 10; i++) { q.now += 100; S.tick(Q, 0.1, q); } away = Q.events.filter((e) => e.type === 'breather').length; ok(away === 1, 'half an hour in, one breather');
    },
    claims() {
        for (let seed = 1; seed <= 12; seed++) {
            const c = clk(), G = rich(seed, c), b = makeBot({ taps: 3, reinstall: false }); for (let s = 0; s < 400; s++) { c.now += 1000; S.tick(G, 1, c); botSecond(G, b, c); } c.now += 2 * HOUR; S.resume(G, c); G.piggy = S.piggyCap(G);
            for (const x of S.claims(G)) { const K = S.deserialize(S.serialize(G)); ok(S.act(K, x.cmd, c).ok, `red dot ${x.id}/${x.cmd.t} can be claimed`); ok(D.FEATURE[x.id] || ['offline', 'trophies'].includes(x.id), 'the page knows ' + x.id); }
            const r = S.act(G, { t: 'claimAll' }, c); ok(r.ok && r.n > 3 && !r.ids.includes('caps') && !S.claims(G).filter((x) => !['chestStart', 'capsule'].includes(x.cmd.t)).length, `Claim All leaves nothing (seed ${seed}): ${S.claims(G).map((x) => x.cmd.t)}`);
        }
    },
    odds() {
        const c = clk(), G = rich(5, c), N = 20000, W = Array(10).fill(0), P = Array(9).fill(0), R = [0, 0, 0, 0]; let gap = 0, worst = 0;
        for (let i = 0; i < N; i++) { G.tickets = 1e5; G.caps = 9; const w = S.act(G, { t: 'wheel', paid: true }, c); W[w.i]++; gap = w.jackpot ? 0 : gap + 1; worst = Math.max(worst, gap); P[S.act(G, { t: 'plinko' }, c).slot]++; const k = S.act(G, { t: 'capsule', n: 1 }, c).got[0]; R[k.rank]++; G.events.length = 0; }
        ok(worst < D.WHEEL_PITY, `the jackpot comes within ${D.WHEEL_PITY} spins (${worst + 1})`); D.WHEEL.forEach((s, i) => i !== 9 && ok(Math.abs(W[i] / N * 100 - s[0]) < 1.6, `wheel slice ${i}: ${W[i] / N * 100}% not ${s[0]}%`));
        const choose = [1, 8, 28, 56, 70, 56, 28, 8, 1]; choose.forEach((k, i) => ok(Math.abs(P[i] / N - k / 256) < 0.015, 'coin drop slot ' + i)); ok(R[3] / N >= 0.014 && R[2] / N > 0.06, `rarities ${R}`);
        G.pity = { epic: D.PITY_EPIC - 1, legend: D.PITY_LEGEND - 1 }; ok(S.act(G, { t: 'capsule', n: 1 }, c).got[0].rank === 3 && G.pity.legend === 0, 'pity pays');
    },
    save() {
        const run = (cut) => { const c = clk(); let G = S.newGame(9, c); const b = makeBot({ taps: 4, care: 0.7 }); for (let s = 0; s < 900; s++) { c.now += 1000; S.tick(G, 1, c); botSecond(G, b, c); G.events.length = 0; if (s === cut) G = S.deserialize(JSON.parse(JSON.stringify(S.serialize(G)))); } return JSON.stringify(S.serialize(G)); };
        const a = run(-1); ok(a === run(-1), 'the same seed plays the same game'); ok(a === run(450), 'a save in the middle changes nothing'); ok(a.length < 20000, 'a save is small: ' + a.length); ok(!/null,"now|NaN|Infinity/.test(a), 'no bad numbers');
        for (const bad of [null, {}, { v: 2 }, 'x']) { let t = false; try { S.deserialize(bad); } catch { t = true; } ok(t, 'a strange save is refused'); }
        const old = S.serialize(S.newGame(1, clk())); delete old.stats.pops; old.machines.length = 5; ok(S.deserialize(old).machines.length === 11, 'an older save gets the new machines');
    },
    bot() {
        const rows = []; for (const [name, taps, care] of [['keen', 5, 1], ['casual', 3, 0.4], ['idle', 0.3, 0.15]]) for (let seed = 1; seed <= 4; seed++) {
            const c = clk(), G = S.newGame(seed, c), b = makeBot({ taps, care }), at = {}; for (let s = 1; s <= 3600; s++) { c.now += 1000; S.tick(G, 1, c); botSecond(G, b, c); G.events.length = 0; at[G.level] ??= s / 60; ok(G.coins >= 0 && G.gems >= 0 && G.tickets >= 0 && G.caps >= 0 && Number.isFinite(G.coins), 'nothing goes below zero'); }
            rows.push({ name, seed, L5: at[5], L10: at[10], L13: at[13], L15: at[15], level: G.level, own: G.machines.filter(Boolean).length, stickers: Object.keys(G.stickers).length, life: G.life, reinstalls: G.stats.reinstalls || 0 });
        }
        const best = (k, name) => rows.filter((r) => r.name === name).map((r) => r[k] ?? 99), between = (k, name, lo, hi) => ok(best(k, name).every((v) => v >= lo && v <= hi), `${name} ${k}: ${best(k, name).map((v) => v.toFixed(1))} outside ${lo}–${hi}`);
        between('L10', 'keen', 4, 13); between('L13', 'keen', 11, 26); between('L15', 'keen', 18, 38); between('L10', 'casual', 6, 20); between('L15', 'casual', 28, 60); between('stickers', 'keen', 15, 45);
        if (process.env.VERBOSE) console.table(rows.map((r) => ({ ...r, life: fmt(r.life), ...Object.fromEntries(['L5', 'L10', 'L13', 'L15'].map((k) => [k, r[k]?.toFixed(1)])) })));
    },
};
for (const k in PARTS) if (!ONLY.length || ONLY.includes(k)) { const f = fails, m = n, t = Date.now(); PARTS[k](); console.log(`${fails === f ? 'ok  ' : 'FAIL'} ${k}: ${n - m} checks, ${Date.now() - t} ms`); }
console.log(fails ? `${fails} FAILED` : 'all good'); process.exit(fails ? 1 : 0);
