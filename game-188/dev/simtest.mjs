/**
 * simtest.mjs — headless checks of Butterbog's rules. No browser; a few seconds.
 *   node game-188/dev/simtest.mjs            ONLY=purity,data,rules,village,raid,save,bot   SEEDS=1,5
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newGame, step, act, away, serialize, deserialize, season } from '../js/sim/game.js';
import { MAPS, road, posAt, toRoad } from '../js/sim/maps.js';
import { FOES, TOWERS, BUILDINGS, JOBS, BOSSES, RES, LEGENDS } from '../js/sim/data.js';
import { raidDef, startRaid, spawn, hurt, towerStats, upgradeCost, maxHearts } from '../js/sim/raid.js';
import { popCap, cap, slots, recruitCost } from '../js/sim/village.js';
import { makeBot, botPlay, botEvents } from '../js/sim/bot.js';
import { SPR } from '../js/view/sprites.js';
import { LINES, INTRO, ENDING, friendTalk } from '../js/script.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
let fails = 0;
const check = (c, m) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m); };
const part = (n, f) => { if (!ONLY.length || ONLY.includes(n)) { console.log(n); f(); } };
const rich = (seed = 3) => { const G = newGame(seed); for (const r in G.res) G.res[r] = 1e6; return G; };
const run = (G, s) => { for (let t = 0; t < s; t += 1 / 60) step(G, 1 / 60); };

part('purity', () => {
    const files = ['js/config.js', 'js/rng.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const s = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        const bad = s.match(/\b(document|window|localStorage|performance|Math\.random|Date\b|fetch|requestAnimationFrame)|from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/);
        check(!bad, `${f} is pure${bad ? ': ' + bad[0] : ''}`);
    }
});
part('data', () => {
    MAPS.forEach((m, s) => {
        check(m.pads.length === 12 && road(s).len > 3500, `road ${s}: 12 stumps, ${Math.round(road(s).len)} long`);
        const near = m.pads.map((p) => toRoad(s, p[0], p[1]));
        check(Math.min(...near) > 70 && Math.max(...near) < 240, `road ${s}: stumps are beside the road, not on it (${Math.round(Math.min(...near))} to ${Math.round(Math.max(...near))})`);
        let gap = 1e9; m.pads.forEach((a, i) => m.pads.forEach((b, j) => { if (j > i) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1])); }));
        check(gap > 105, `road ${s}: stumps at least ${Math.round(gap)} apart`);
    });
    const need = [...Object.keys(TOWERS).flatMap((k) => [`tower/${k}0`, `tower/${k}1`]), ...Object.entries(FOES).map(([k, F]) => 'foe/' + (F.art || k)), ...Object.keys(JOBS).flatMap((k) => [`worker/${k}0`, `worker/${k}1`]), ...Object.keys(BUILDINGS).flatMap((k) => [`build/${k}1`, `build/${k}2`]), ...Object.keys(RES).map((k) => 'icon/' + k)];
    check(need.every((n) => SPR[n] && fs.existsSync(path.join(ROOT, 'art', n + '.webp'))), `${need.length} pictures are there`);
    const lines = Object.entries(LINES).flatMap(([w, L]) => Object.keys(L).map((l) => `${w}_${l}`));
    check(lines.every((l) => fs.existsSync(path.join(ROOT, 'audio/voice', l + '.mp3'))), `${lines.length} voice lines are there`);
    check([...INTRO, ...ENDING, ...BOSSES.flatMap(friendTalk)].every((q) => LINES[q.who]?.[q.line]) && LEGENDS.every((l) => LINES[l.line].hello), 'every story moment has its words');
});
part('rules', () => {
    const G = newGame(1);
    check(act(G, { t: 'place', kind: 'mud', pad: 0 }) !== true, 'a defender that is not open yet is refused');
    check(act(G, { t: 'place', kind: 'turnip', pad: 0 }) === true && G.res.shiny === 30, 'placing costs shinies');
    check(act(G, { t: 'place', kind: 'turnip', pad: 0 }) !== true, 'one goblin a stump');
    check(act(G, { t: 'place', kind: 'turnip', pad: 1 }) !== true && G.res.shiny === 30, 'no shinies, no goblin, nothing taken');
    check(act(G, { t: 'goal' }) === true && G.res.shiny === 60, 'a finished goal pays');
    const H = rich(); H.cleared = 20; H.b.workshop = 12;
    act(H, { t: 'place', kind: 'zap', pad: 3 }); const t = H.towers[0], d1 = towerStats(H, t).dmg;
    act(H, { t: 'train', id: t.id }); act(H, { t: 'train', id: t.id });
    check(towerStats(H, t).dmg > d1 * 2.5, 'training makes a defender stronger');
    check(act(H, { t: 'train', id: t.id }) === 'Choose a mastery' && act(H, { t: 'train', id: t.id, mastery: 'thunder' }) === true, 'level 4 is a choice of mastery');
    while (upgradeCost(t)) if (act(H, { t: 'train', id: t.id }) !== true) break;
    check(t.lvl > 8, `practice goes on to level ${t.lvl}`);
    act(H, { t: 'place', kind: 'turnip', pad: 5 }); act(H, { t: 'move', id: t.id, pad: 5 });
    check(t.pad === 5 && H.towers[1].pad === 3, 'moving onto somebody swaps them');
    const n = H.res.shiny; act(H, { t: 'sell', id: H.towers[1].id }); check(H.res.shiny === n + 60 && H.towers.length === 1, 'sent home between raids for the full price');
});
part('village', () => {
    const G = newGame(2); run(G, 60);
    check(G.res.shroom > 25 && G.res.wood > 35, 'the first two goblins fill the shelves');
    const H = rich(); check(act(H, { t: 'build', b: 'dock' }) !== true, 'the dock opens after raid 1');
    H.cleared = 9; for (const b of ['dock', 'bakery', 'mine', 'workshop', 'market', 'circle']) act(H, { t: 'build', b });
    check(Object.values(H.b).every((l) => l >= 1), 'everything can be built');
    check(H.offers.filter(Boolean).length === 3, 'three at the gate');
    while (H.gob.length < popCap(H)) act(H, { t: 'recruit', i: H.offers.findIndex(Boolean) });
    check(act(H, { t: 'recruit', i: H.offers.findIndex(Boolean) }) !== true, 'no beds, no more goblins');
    H.res.shroom = 0; H.res.pie = 3; const p = 3; H.gob = H.gob.slice(0, 1); H.gob[0].kind = 'baker'; H.gob[0].trait = 'plain'; H.gob[0].busy = false; run(H, 30);
    check(H.res.pie === p && H.gob[0].state === 'wait', 'no mushrooms, no pies');
    const A = newGame(4), r = away(A, 3600); check(r.got.shroom > 0 && A.res.shroom <= cap(A, 'shroom'), `an hour away: ${JSON.stringify(r.got)}, never above the shelves`);
    check(slots(A, 'patch') === 1 && recruitCost(A).pie === undefined, 'no pies asked for before there is a baker');
});
part('raid', () => {
    for (let n = 0; n < 64; n++) { const d = raidDef(n), c = d.flat().reduce((a, g) => a + g.n, 0); if (!(d.length > 1 && c > 5 && c < 220 && d.flat().every((g) => FOES[g.kind]))) check(false, `raid ${n} is odd: ${c}`); }
    check(BOSSES.every((b, s) => raidDef(s * 8 + 7).flat().some((g) => g.kind === b)), 'each season ends with its boss');
    const G = newGame(1); act(G, { t: 'raid' }); run(G, 200);
    check(!G.R && G.cleared === 0 && G.stats.lost === 1 && G.res.shiny >= 90, 'nobody on the road: the raid gets through and nothing earned is lost');
    const W = newGame(1); act(W, { t: 'place', kind: 'turnip', pad: 4 }); act(W, { t: 'goal' }); act(W, { t: 'place', kind: 'turnip', pad: 2 }); act(W, { t: 'raid' }); run(W, 200);
    check(W.cleared === 1, 'two Turnip Flingers see off the first raid');
    const F = rich(); startRaid(F, 10); const f = (k) => spawn(F, k, 500), sq = f('squire'), wz = f('wizard'), hp = sq.hp;
    hurt(F, sq, 10, 'splat'); hurt(F, wz, 10, 'magic'); check(Math.abs(hp - sq.hp - 4.5) < 1e-6 && Math.abs(wz.max - wz.hp - 4) < 1e-6, 'armour and wards work');
    const sl = f('slime'); hurt(F, sl, 1e9, 'sting'); check(F.R.foes.filter((o) => o.kind === 'slimelet').length === 2, 'a slime splits in two');
    const sc = f('scarecrow'); hurt(F, sc, 1e9, 'sting'); check(sc.hp > 0 && sc.rose, 'a scarecrow gets up once');
    check(maxHearts(F) === 10 && posAt(0, 0).x < 0, 'ten hearts to begin with');
});
part('save', () => {
    const play = (G, s) => { const b = makeBot(); for (let t = 0, k = 0; t < s; t += 1 / 30) { step(G, 1 / 30); if (++k % 8 === 0) botPlay(G, b, 8 / 30); G.events.length = 0; } return JSON.stringify(serialize(G)); };
    check(play(newGame(7), 300) === play(newGame(7), 300), 'the same seed plays out the same');
    const G = newGame(7); play(G, 120); while (G.R) step(G, 1 / 30); const H = deserialize(JSON.parse(JSON.stringify(serialize(G)))); G.events.length = 0;
    check(play(G, 200) === play(H, 200), 'a saved game carries on identically');
    let threw = false; try { deserialize({ v: 99 }); } catch { threw = true; } check(threw, 'a save from another version is refused');
});
part('bot', () => {
    for (const seed of (process.env.SEEDS || '5').split(',').map(Number)) for (const skill of [1, 0.5]) {
        const G = newGame(seed), b = makeBot({ skill }), ends = []; let k = 0, bad = null;
        while (G.cleared < 34 && G.t < 4 * 3600) {
            step(G, 1 / 30); if (++k % 8 === 0) botPlay(G, b, 8 / 30); botEvents(b, G.events);
            for (const e of G.events) if (['friend', 'legend', 'ending'].includes(e.type)) ends.push(e.type);
            G.events.length = 0;
            if (k % 900 === 0) for (const r in G.res) if (!(G.res[r] >= 0)) bad = r;
        }
        const m = G.t / 60;
        check(G.cleared === 34 && m > 60 && m < 200, `seed ${seed}, skill ${skill}: the whole year and two raids more in ${Math.round(m)} minutes, ${G.stats.lost} raids lost`);
        check(!bad && ends.filter((e) => e === 'friend').length === 4 && ends.filter((e) => e === 'legend').length === 4 && ends.includes('ending') && season(G) === 0, 'four friends, four legends, one ending, and spring again');
    }
});
console.log(fails ? `\n${fails} FAILED` : '\nall good'); process.exit(fails ? 1 : 0);
