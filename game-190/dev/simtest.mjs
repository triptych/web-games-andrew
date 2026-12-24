/**
 * simtest.mjs: headless checks of Starfallow's simulation. No browser.
 *   node game-190/dev/simtest.mjs                 everything (about 40 s)
 *   ONLY=purity,rules,story node game-190/dev/simtest.mjs
 *   ONLY=bot SEEDS=1,2 DAYS=60 VERBOSE=1 node game-190/dev/simtest.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newGame, step, act, focus, serialize, deserialize, canPlant, ripe, shopList, absDay, goals } from '../js/sim/game.js';
import { ITEMS, CROPS, PLACE, PROJECTS, RECIPES, PROCESS, GOALS, FISH, COLLECT, PROJECT_ORDER } from '../js/sim/data.js';
import { BUILDINGS, SPOTS, at, xy, door, route, solid, GR, ground, START } from '../js/sim/world.js';
import { PEOPLE, ROMANCE } from '../js/sim/story/cast.js';
import { SCENES, festScene } from '../js/sim/story/scenes.js';
import { sceneLine, waiting } from '../js/sim/people.js';
import { makeBot, botInput } from '../js/sim/bot.js';
import { SPR } from '../js/view/sprites.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), JS = path.join(HERE, '../js'), ONLY = process.env.ONLY?.split(','), DAYS = +(process.env.DAYS || 60), SEEDS = (process.env.SEEDS || '1,2,3').split(',').map(Number);
let bad = 0, good = 0; const ok = (c, m) => { if (c) { good++; if (process.env.VERBOSE) console.log('  ok', m); } else { bad++; console.log('  ✗', m); } };
const idle = { x: 0, y: 0 }, T = 1 / 60;
const through = (G) => { for (let q = 0; q < 500 && G.scene; q++) act(G, sceneLine(G)?.c ? { type: 'choose', k: q % sceneLine(G).c.length } : { type: 'next' }); };
const run = (G, s, inp = idle) => { for (let t = 0; t < s; t += T) step(G, inp, T); };
const fresh = (seed = 1) => { const G = newGame(seed, { scenes: false }); G.events.length = 0; return G; };
const G0 = (f) => { const G = fresh(); f?.(G); return G; };

const suites = {
    purity() {
        const files = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) if (f.isDirectory()) walk(path.join(d, f.name)); else files.push(path.join(d, f.name)); };
        walk(path.join(JS, 'sim')); files.push(path.join(JS, 'rng.js'), path.join(JS, 'config.js'));
        for (const f of files) { const s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''"); for (const w of ['document', 'window', 'localStorage', 'Math.random', 'Date.now', 'performance', 'setTimeout', 'fetch(']) ok(!s.includes(w), `${path.basename(f)} has no ${w}`); ok(!/from '\.\.\/(view|ui|audio|input)/.test(fs.readFileSync(f, 'utf8')), `${path.basename(f)} imports nothing from the view`); }
    },
    data() {
        for (const [id, it] of Object.entries(ITEMS)) { ok(it.name && it.about, `${id} is described`); const k = id.startsWith('seed_') ? 'item/seed' : 'item/' + id; ok(k in SPR || 'place/' + id in SPR, `${id} has a picture`); }
        for (const [id, c] of Object.entries(CROPS)) { ok((c.yield || 1) * c.sell * (c.regrow ? 2 : 1) > c.seed, `${id} earns its seed back`); ok(`crop/${id}0` in SPR && `crop/${id}1` in SPR, `${id} is painted`); }
        const known = (o, n) => { for (const k in o) ok(k === 'fish' || ITEMS[k], `${n} uses a real item: ${k}`); };
        for (const k in PLACE) { known(PLACE[k].cost, k); ok('place/' + k in SPR, `${k} is painted`); } for (const k in PROJECTS) known(PROJECTS[k].cost, k); for (const k in RECIPES) { known(RECIPES[k], k); ok(ITEMS[k].food, `${k} is food`); } for (const k in PROCESS) for (const r of PROCESS[k]) ok(ITEMS[r.out], `${k} makes a real thing`);
        for (let s = 0; s < 4; s++) { ok(Object.values(CROPS).filter((c) => c.seasons.includes(s)).length >= 3, `season ${s} has crops`); for (let h = 6; h < 24; h++) ok(Object.values(FISH).some((f) => f.seasons.includes(s) && h >= f.from && h < f.to), `season ${s}, hour ${h}: something bites`); }
        for (const f of ['title', 'day', 'night', 'winter', 'festival', 'romance', 'amb_day', 'amb_night', 'amb_rain']) ok(fs.existsSync(path.join(HERE, `../audio/music/${f}.mp3`)), `music ${f}`);
        const au = fs.readFileSync(path.join(JS, 'audio.js'), 'utf8'), named = new Set([...au.matchAll(/play\('(\w+)'/g)].map((m) => m[1])); for (const n of named) ok(fs.existsSync(path.join(HERE, `../audio/sfx/${n}.mp3`)), `sound ${n}`);
    },
    world() {
        for (const seed of [1, 2, 3, 77, 9001, 123456]) {
            const G = fresh(seed);
            for (const id in BUILDINGS) { const d = door(BUILDINGS[id]); ok(route(G, Math.floor(START.x), Math.floor(START.y), d.x, d.y), `seed ${seed}: the way to ${id} is open`); }
            for (const s in SPOTS) { const [x, y] = SPOTS[s]; ok(!solid(G, x, y) && !G.murk[at(x, y)] && route(G, 41, 21, x, y), `seed ${seed}: ${s} can be stood on`); }
            let plots = 0; for (let y = 24; y < 40; y++) for (let x = 18; x < 40; x++) if (canPlant(G, at(x, y))) plots++; ok(plots > 90, `seed ${seed}: ${plots} plots near home`);
            const kinds = new Set(Object.values(G.obj).map((o) => o.k)); for (const k of ['tree', 'stone', 'copper', 'scrap', 'bush']) ok(kinds.has(k), `seed ${seed}: has ${k}`);
            // every place that could ever matter is reachable once the obstacles are gone
            const H = fresh(seed); H.obj = {}; H.murk.fill(0); const g = ground(seed); let cut = 0; for (let y = 3; y < 57; y += 3) for (let x = 3; x < 77; x += 3) if (g[at(x, y)] === GR.grass && !solid(H, x, y) && !route(H, 41, 21, x, y)) cut++; ok(cut < 6, `seed ${seed}: ${cut} grass samples cut off`);
        }
    },
    rules() {
        // a crop from seed to pocket
        let G = G0((g) => { g.held = 'seed_skyradish'; g.player.x = 30.5; g.player.y = 30.5; for (let y = 28; y < 34; y++) for (let x = 27; x < 34; x++) { delete g.obj[at(x, y)]; g.murk[at(x, y)] = 0; } });
        run(G, 0.02, { ...idle, a: true }); const i = +Object.keys(G.soil)[0]; ok(i, 'a seed goes in the ground in front'); run(G, 0.5); G.held = 'tool'; ok(focus(G)?.kind === 'water', 'then it wants water'); run(G, 0.02, { ...idle, a: true }); ok(G.soil[i].w === 1, 'and gets it');
        act(G, { type: 'sleep' }); ok(G.report && G.day === 2 && G.soil[i].d === 1, 'it grows overnight'); act(G, { type: 'report' }); G.soil[i].w = 0; act(G, { type: 'sleep' }); ok(G.soil[i].d === 1, 'and does not without water'); G.soil[i].d = 9; act(G, { type: 'report' }); ok(ripe(G, G.soil[i]), 'ripe'); act(G, { type: 'goto', x: xy(i)[0] + 0.5, y: xy(i)[1] + 0.5 }); run(G, 6); ok(G.stats.harvested === 1, 'a tap walks there and picks it');
        // money
        G = G0(); const c0 = G.credits; ok(act(G, { type: 'buy', item: 'seed_moonpea', n: 99 }), 'no credit at Pip’s'); ok(!act(G, { type: 'buy', item: 'seed_moonpea' }) && G.credits === c0 - 30, 'buying'); G.inv.milk = 3; act(G, { type: 'sell', item: 'milk', n: 99 }); ok(!G.inv.milk && G.credits === c0 - 30 + 96, 'selling only what you have'); ok(act(G, { type: 'sell', item: 'milk', n: 1 }), 'nothing left to sell'); ok(shopList(G).length > 5, 'the shop has things');
        for (const s of ['craft', 'cook', 'build', 'upgrade', 'animal']) { const H = G0((g) => { g.credits = 0; g.inv = {}; }); const before = JSON.stringify(serialize(H)); const why = act(H, { type: s, id: { craft: 'smelter', cook: 'pie', build: 'galley' }[s], k: 'cow' }); ok(why && JSON.stringify(serialize(H)) === before, `${s} with empty pockets changes nothing: ${why}`); }
        // a project takes a night
        G = G0((g) => { g.inv = { wood: 99, stone: 99 }; }); ok(!act(G, { type: 'build', id: 'galley' }) && !G.built.galley, 'a project starts'); ok(act(G, { type: 'build', id: 'barn' }), 'one at a time'); act(G, { type: 'sleep' }); ok(G.built.galley && G.queue.includes('built_galley'), 'and is there in the morning');
        // machines
        G = G0((g) => { g.inv = { copper: 2 }; g.placed[at(30, 30)] = { k: 'smelter' }; }); ok(!act(G, { type: 'fill', i: at(30, 30), k: 0 }) && !G.inv.copper, 'the smelter takes ore'); for (let q = 0; q < 61; q++) { G.sec = 1; step(G, { ...idle, clock: 1 }, T); } ok(G.placed[at(30, 30)].done === 'plate', 'and gives a plate');
        G = G0((g) => { g.inv = { scrubber: 0 }; let j = -1; for (let q = 0; q < 4800; q++) if (g.murk[q] === 1 && !g.murk[q + 1] && !solid(g, ...xy(q + 1)) && xy(q + 1)[0] < 77) { j = q + 1; break; } delete g.obj[j]; g.placed[j] = { k: 'scrubber' }; g.placed[at(30, 30)] = { k: 'panel' }; }); const b0 = G.bloom; act(G, { type: 'sleep' }); ok(G.bloom > b0 && G.stats.scrubbed > 5, `a scrubber works all night (${G.stats.scrubbed} patches)`);
        G = G0((g) => { g.soil[at(30, 30)] = { c: 'moonpea', d: 0, w: 0 }; g.placed[at(31, 30)] = { k: 'sprinkler' }; g.placed[at(35, 30)] = { k: 'panel' }; g.tomorrow = 'clear'; }); act(G, { type: 'sleep' }); ok(G.soil[at(30, 30)].w === 1, 'a sprinkler waters at dawn');
        // staying up
        G = G0((g) => { g.t = 1439; }); run(G, 2); ok(G.day === 2 && G.energy === 75, 'midnight sends you to bed, a little tired');
        // seasons roll over
        G = G0(); for (let d = 0; d < 41; d++) { act(G, { type: 'sleep' }); act(G, { type: 'report' }); G.queue.length = 0; } ok(G.year === 1 && G.season === 0 && G.day === 2, 'a year is forty days');
        // goals never stack up behind each other
        G = G0((g) => { g.tool = 2; }); goals(G); ok(G.goals.tool, 'goals count in any order');
        ok(COLLECT.length >= 40 && GOALS.length >= 25, 'there is plenty to do');
    },
    story() {
        for (const [id, s] of Object.entries(SCENES)) { ok(s.lines.length, `${id} has lines`); if (s.bg) ok(fs.existsSync(path.join(HERE, `../art/bg/${s.bg}.webp`)), `${id}: ${s.bg} is painted`); const look = (l, who) => { if (typeof l === 'string') { const cut = l.indexOf('|'), t = l.slice(0, cut); ok(cut >= 0, `${id}: "${l.slice(0, 30)}" has a speaker`); if (t && t !== 'me') { const [a, b] = t.split('.'), w = b ? a : who, f = b || a; ok(`face/${w}_${f}` in SPR, `${id}: ${w} has the face ${f}`); } } else { if (l.bg) ok(fs.existsSync(path.join(HERE, `../art/bg/${l.bg}.webp`)), `${id}: ${l.bg}`); if (l.cg) ok(fs.existsSync(path.join(HERE, `../art/cg/${l.cg}.webp`)), `${id}: cg ${l.cg}`); for (const c of l.c || []) for (const m of c.slice(2)) look(m, who); } }; let who = s.who; for (const l of s.lines) { if (l.who) who = l.who; look(l, who); } }
        for (const w in PEOPLE) { const c = PEOPLE[w]; for (const k of [...c.loves, ...c.likes, ...c.hates]) ok(k[0] === '*' || ITEMS[k], `${w} has an opinion about a real thing: ${k}`); ok(c.say.any.length >= 3 && c.say.warm.length >= 3 && c.say.season.length === 4, `${w} has plenty to say`); if (ROMANCE.includes(w)) ok(c.say.dating.length && c.say.married.length && SCENES['wed_' + w] && [2, 4, 6, 8, 10].every((h) => SCENES[`${w}_${h}`]), `${w} has a whole story`); }
        // the whole road, with each of them
        for (const w of ROMANCE) for (const pick of [0, 1]) {
            const G = fresh(5); for (const id of PROJECT_ORDER) G.built[id] = 1; const p = G.people[w], seen = []; const go = () => { for (let q = 0; q < 400 && G.scene; q++) { const l = sceneLine(G); act(G, l.c ? { type: 'choose', k: Math.min(pick, l.c.length - 1) } : { type: 'next' }); } ok(!G.scene, `${w}: the scene ends`); };
            act(G, { type: 'talk', who: w }); go(); ok(p.met, `${w}: met`);
            for (const h of [2, 4]) { p.pts = h * 100; ok(waiting(G, w) === `${w}_${h}`, `${w}: ${h} hearts wait`); act(G, { type: 'talk', who: w }); seen.push(G.scene.id); go(); }
            G.inv.bouquet = 1; p.pts = 590; act(G, { type: 'gift', who: w, item: 'bouquet' }); go(); ok(!G.partner && G.inv.bouquet === 1, `${w}: too soon, and you keep the bouquet`);
            p.pts = 600; ok(act(G, { type: 'gift', who: w, item: 'bouquet' }) === null, `${w}: asked out`); go(); ok(G.partner === w, `${w}: together`);
            p.pts = 800; act(G, { type: 'talk', who: w }); ok(G.scene.id === `${w}_8`, `${w}: eight hearts`); go();
            G.inv.twinring = 1; p.pts = 1000; ok(act(G, { type: 'gift', who: w, item: 'twinring' }) === null, `${w}: proposes`); go(); ok(G.weddingDay > absDay(G), `${w}: a date is set`);
            for (let d = 0; d < 3 && !G.married; d++) { act(G, { type: 'sleep' }); act(G, { type: 'report' }); for (let q = 0; q < 9; q++) { step(G, idle, T); go(); } } ok(G.married === w, `${w}: married`); act(G, { type: 'talk', who: w }); ok(G.scene.id === 'say', `${w}: still talks to you`); go();
        }
        const G = fresh(); for (const id of ['thawfair', 'lakelights', 'emberfeast', 'longnight']) for (const who of [[], ['nao'], ROMANCE]) ok(festScene(G, 'fest_' + id, who).lines.length > 2, `${id} with ${who.length} friends`);
    },
    saves() {
        const G = newGame(4), b = makeBot(); for (let t = 0; t < 400; t += T) step(G, botInput(G, b), T); through(G);
        const s = JSON.stringify(serialize(G)), H = deserialize(JSON.parse(s)); ok(JSON.stringify(serialize(H)) === s, `a save comes back the same (${s.length >> 10} KB)`);
        G.events.length = 0; const inp = (n) => ({ x: Math.sin(n / 90), y: Math.cos(n / 70), a: n % 50 === 0, clock: 1 }); for (let n = 0; n < 6000; n++) { step(G, inp(n), T); step(H, inp(n), T); through(G); through(H); } ok(JSON.stringify(serialize(G)) === JSON.stringify(serialize(H)), 'and plays on the same way'); ok(s.length < 90000, 'and it is small');
        let threw = 0; for (const x of [null, {}, { v: 9 }, { ...serialize(G), murk: '01' }]) try { deserialize(x); } catch { threw++; } ok(threw === 4, 'a broken save is refused');
    },
    bot() {
        SEEDS.forEach((seed) => {
            const love = ROMANCE[(seed - 1) % 6], G = newGame(seed), b = makeBot({ love }), first = {}, t0 = Date.now(); let last = '';
            for (let q = 0; q < 6e7 && G.stats.days < DAYS; q++) { step(G, botInput(G, b), T); for (const e of G.events) if (['built', 'date', 'wed', 'goal'].includes(e.type)) first[e.type + (e.id ? ' ' + e.id : '')] ??= G.stats.days; G.events.length = 0; if (process.env.VERBOSE && G.stats.days % 10 === 0 && last !== G.stats.days) { last = G.stats.days; console.log(`  seed ${seed} day ${last}: ${G.credits} credits, ${Object.keys(G.built).length} built, bloom ${(G.bloom * 100) | 0}%, ${love} ${G.people[love].pts}`); } }
            console.log(`  seed ${seed} with ${love}, ${DAYS} days in ${((Date.now() - t0) / 1000).toFixed(1)} s:`, JSON.stringify(first));
            ok(G.stats.days === DAYS, `seed ${seed}: the days go by`); ok(first['built galley'] <= 5, `seed ${seed}: a kitchen in the first days`); ok(first['goal bloom40'] > 6 && first['goal bloom100'] > 14 && first['goal bloom100'] < 45, `seed ${seed}: the murk takes a season or two`); ok(Object.keys(G.built).length >= 8, `seed ${seed}: ${Object.keys(G.built).length} projects`); ok(first.wed > first.date, `seed ${seed}: married on day ${first.wed}`); ok(first.date > 6, `seed ${seed}: love takes its time (${first.date})`);
            for (const k in G.inv) ok(G.inv[k] > 0 && Number.isInteger(G.inv[k]), `seed ${seed}: ${k} is a whole number`); ok(G.credits >= 0 && Number.isInteger(G.credits), 'credits too');
        });
    },
};
for (const [n, f] of Object.entries(suites)) { if (ONLY && !ONLY.includes(n)) continue; const b = bad, g = good; console.log(n); f(); console.log(`  ${good - g} fine${bad > b ? `, ${bad - b} WRONG` : ''}`); }
console.log(bad ? `\n${bad} FAILED` : `\nall ${good} checks passed`); process.exit(bad ? 1 : 0);
