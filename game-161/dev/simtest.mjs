/**
 * simtest.mjs — headless checks of Little Caldera's simulation. No browser.
 *
 *   node game-161/dev/simtest.mjs            # everything
 *   ONLY=purity,rules node game-161/dev/simtest.mjs
 *   SEEDS=20 VERBOSE=1 node game-161/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage,
 *    Math.random or the clock, and never import the view, the UI or the audio.
 * 2. data: every god has a hint, lines, two wishes and deals whose upkeep and unlocks are real.
 * 3. rules: shaping land, building, rivers, the economy loops, gods and deals, the rival's bombs
 *    and every defence, strikes, the two endings, the sandbox and what unlocks carry over.
 * 4. determinism: the same seed and commands give the same island; a save round trip plays on identically.
 * 5. bot: the bot plays whole 30-day games with per-step invariants and the balance table is printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 6);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const D = await import('../js/sim/data.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const { T, GODS, GOD_IDS, TOOLS, BUILDINGS, GOD_UNLOCKS } = D;

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const secs = (G, s) => Gm.step(G, {}, s);
const idx = (G, x, y) => y * G.n + x;
const cx = (G) => G.crater.x, cy = (G) => G.crater.y;
/** A sand tile one step inland of the shore, by scanning out from the crater along +x. */
const sandAt = (G, dx, dy = 0) => ({ x: cx(G) + dx, y: cy(G) + dy });
const all = (G) => { G.tools = Object.keys(TOOLS); };
const own = (G, i) => !Gm.nearRival(G, i % G.n, (i - (i % G.n)) / G.n);
const rich = (G) => { for (const k of C.RES) G.res[k] = 60; };

if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('data')) {
    section('data');
    ok(GOD_IDS.length === 4, 'four gods');
    for (const id of GOD_IDS) {
        const g = GODS[id];
        ok(g.name && g.title && g.emoji && g.color && g.hint, `${id} has a name, title, emoji, colour and hint`);
        ok(g.lines.meet.length >= 2 && g.lines.wish && g.lines.deal && g.lines.lapse, `${id} has its lines`);
        ok(g.wishes.length === 2 && g.wishes.every((w) => w.text && typeof w.test === 'function'), `${id} has two wishes`);
        ok(C.RES.includes(g.likes), `${id} likes a real resource`);
        ok(g.deals.length >= 2 && g.deals.every((d) => d.name && d.desc && Object.keys(d.upkeep).every((k) => C.RES.includes(k))), `${id} deals have real upkeep`);
        ok(g.deals[0].need === 0, `${id}'s first deal needs no friendship`);
        ok(GOD_UNLOCKS[id].every((k) => TOOLS[k]), `${id} unlocks real tools`);
    }
    ok(BUILDINGS.every((k) => TOOLS[k] && TOOLS[k].kind === 'build'), 'every building is a build tool');
    ok(Object.values(TOOLS).every((t) => Object.keys(t.cost).every((k) => C.RES.includes(k))), 'every cost is in real resources');
    const unlocked = new Set([...D.BASE_TOOLS, ...Object.values(GOD_UNLOCKS).flat(), 'totem', 'strike']);
    ok(Object.keys(TOOLS).every((k) => unlocked.has(k)), 'every tool can be unlocked somehow');
    const ids = GOD_IDS.flatMap((g) => GODS[g].deals.map((d) => d.id));
    ok(new Set(ids).size === ids.length, 'deal ids are unique');
}

if (want('rules')) {
    section('rules: the island');
    let G = Gm.newGame(1);
    ok(G.t[idx(G, cx(G), cy(G))] === T.LAVA, 'the crater is lava');
    ok(G.pop === C.POP0 && G.heart === C.HEART && G.rival.hp === C.RIVAL.hp, 'a new game has castaways, a full heart and a rival');
    ok(G.rivalAt && Math.hypot(G.rivalAt.x - cx(G), G.rivalAt.y - cy(G)) > 8, 'the rival crater is far away across the sea');
    const c0 = Gm.census(G);
    ok(c0.land > 20 && c0.land < 60, `the starting island is small (${c0.land} tiles)`);
    ok(c0.grass === 0 && c0.forest === 0, 'there is no meadow yet');

    // raise
    let far = { x: 1, y: 1 };
    ok(Gm.check(G, { t: 'terra', k: 'raise', ...far }), 'far sea cannot be raised');
    const shore = (() => { for (let i = 0; i < G.t.length; i++) { const x = i % G.n, y = (i - x) / G.n; if (!Gm.check(G, { t: 'terra', k: 'raise', x, y }) && Math.hypot(x - cx(G), y - cy(G)) < 6) return { x, y }; } })();
    ok(!!shore, 'there is a shore tile that can be raised');
    const lava0 = G.res.lava;
    ok(Gm.act(G, { t: 'terra', k: 'raise', ...shore }).ok, 'raise works');
    ok(G.t[idx(G, shore.x, shore.y)] === T.SAND && G.res.lava === lava0 - 3, 'it becomes beach and costs 3 lava');
    ok(G.events.some((e) => e.type === 'terra') && G.ver > 0, 'and emits an event and bumps the version');
    G.res.lava = 0;
    ok(Gm.check(G, { t: 'terra', k: 'raise', ...shore }) !== null, 'no lava, no raise');

    // sow / sand
    G = Gm.newGame(2); rich(G);
    const coastalSand = (() => { for (let i = 0; i < G.t.length; i++) { const x = i % G.n, y = (i - x) / G.n; if (G.t[i] === T.SAND && Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA)) return { x, y }; } })();
    ok(Gm.check(G, { t: 'terra', k: 'sow', ...coastalSand }) !== null, 'sand by the sea is too salty to sow');
    const inlandSand = (() => { for (let i = 0; i < G.t.length; i++) { const x = i % G.n, y = (i - x) / G.n; if (G.t[i] === T.SAND && !Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA)) return { x, y }; } })();
    const lowRock = (() => { for (let i = 0; i < G.t.length; i++) if (own(G, i) && G.t[i] === T.ROCK && G.h[i] <= 2) return { x: i % G.n, y: (i - (i % G.n)) / G.n }; })();
    const sowAt = inlandSand || lowRock;
    ok(!!sowAt && Gm.act(G, { t: 'terra', k: 'sow', ...sowAt }).ok && G.t[idx(G, sowAt.x, sowAt.y)] === T.GRASS, 'inland sand or low rock can be sown');
    const steep = (() => { for (let i = 0; i < G.t.length; i++) if (own(G, i) && G.t[i] === T.ROCK && G.h[i] > 2) return { x: i % G.n, y: (i - (i % G.n)) / G.n }; })();
    ok(Gm.check(G, { t: 'terra', k: 'sow', ...steep }) !== null, 'steep rock is too steep for meadow');
    ok(Gm.check(G, { t: 'terra', k: 'forest', ...sowAt }) !== null, 'groves are locked until the Land god');

    // lift
    ok(Gm.act(G, { t: 'terra', k: 'lift', ...sowAt }).ok && G.h[idx(G, sowAt.x, sowAt.y)] === 2, 'lift raises the land by one');
    for (let i = 0; i < 4; i++) Gm.act(G, { t: 'terra', k: 'lift', ...sowAt });
    ok(G.h[idx(G, sowAt.x, sowAt.y)] === 4 && Gm.check(G, { t: 'terra', k: 'lift', ...sowAt }) !== null, 'hills stop at height 4');

    section('rules: buildings');
    G = Gm.newGame(3); rich(G); all(G);
    const grassTile = { ...sowAt };
    G = Gm.newGame(3); rich(G); all(G);
    const spot = (pred) => { for (let i = 0; i < G.t.length; i++) { const x = i % G.n, y = (i - x) / G.n; if (own(G, i) && pred(i, x, y)) return { x, y }; } };
    const sandIn = spot((i, x, y) => G.t[i] === T.SAND && !Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA));
    const sandOut = spot((i, x, y) => G.t[i] === T.SAND && Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA));
    ok(Gm.check(G, { t: 'build', k: 'farm', ...sandIn }) !== null, 'farms need meadow');
    ok(Gm.check(G, { t: 'build', k: 'dock', ...sandIn }) !== null && Gm.check(G, { t: 'build', k: 'dock', ...sandOut }) === null, 'docks need a beach on the sea');
    const w0 = G.res.wood;
    ok(Gm.act(G, { t: 'build', k: 'hut', ...sandIn }).ok && G.res.wood === w0 - 4, 'a hut costs 4 wood');
    ok(Gm.capacity(G) === C.CAMP_CAP + C.HUT_CAP, 'and houses 3 more');
    ok(Gm.check(G, { t: 'build', k: 'hut', ...sandIn }) !== null, 'one building per tile');
    ok(Gm.check(G, { t: 'build', k: 'hut', x: G.rivalAt.x, y: G.rivalAt.y }) !== null, 'nothing is built on the rival\'s rock');
    ok(Gm.act(G, { t: 'clear', ...sandIn }).ok && G.b.length === 0 && G.bt[idx(G, sandIn.x, sandIn.y)] === 0 && G.res.wood === w0 - 2, 'clearing gives half the wood back');
    G.res.wood = 1;
    ok(Gm.check(G, { t: 'build', k: 'hut', ...sandIn }) !== null, 'no wood, no hut');
    G = Gm.newGame(3);
    ok(Gm.check(G, { t: 'build', k: 'shrine', ...sandIn }) !== null, 'shrines are locked until Cirra');

    section('rules: rivers');
    G = Gm.newGame(4); rich(G); all(G);
    const spring = spot((i, x, y) => G.h[i] === 2 && G.t[i] === T.ROCK && Gm.riverPath(G, x, y));
    ok(!!spring, 'a spring can start on the ring of rock');
    const path_ = Gm.riverPath(G, spring.x, spring.y);
    ok(path_.every((j, k) => k === 0 || G.h[j] <= G.h[path_[k - 1]]), 'the river never runs uphill');
    const last = path_[path_.length - 1];
    ok(Gm.nb4(G, last % G.n, (last - (last % G.n)) / G.n).some((j) => G.t[j] === T.SEA), 'and ends at the sea');
    const lv = G.res.lava;
    ok(Gm.act(G, { t: 'terra', k: 'river', ...spring }).ok && path_.every((j) => G.t[j] === T.RIVER) && G.res.lava === lv - 5, 'a spring floods its path for 5 lava');
    ok(Gm.check(G, { t: 'terra', k: 'river', x: sandOut.x, y: sandOut.y }) !== null, 'a beach is too low for a spring');

    section('rules: the economy feeds itself');
    G = Gm.newGame(5); rich(G); all(G);
    G.res.food = 0; G.res.wood = 0;
    const meadow = spot((i, x, y) => G.t[i] === T.ROCK && G.h[i] <= 2);
    Gm.act(G, { t: 'terra', k: 'sow', ...meadow });
    G.res.wood = 20;
    Gm.act(G, { t: 'build', k: 'farm', ...meadow });
    const f0 = G.res.food;
    secs(G, 10);
    ok(G.res.food > f0 || G.res.food > 0, 'a staffed farm makes food');
    G = Gm.newGame(5); G.res.food = 0; G.pop = 2;
    secs(G, 7);
    ok(G.pop === 2, 'villagers go hungry before they leave');
    secs(G, 30);
    ok(G.pop < 2, 'and starving villagers leave');
    G = Gm.newGame(5); G.res.food = 50; rich(G); G.res.wood = 50; all(G);
    Gm.act(G, { t: 'build', k: 'hut', ...spot((i) => G.t[i] === T.SAND) });
    secs(G, 80);
    ok(G.pop > C.POP0 && G.pop <= Gm.capacity(G), `fed villagers move in, up to the housing (${G.pop}/${Gm.capacity(G)})`);
    // lodge: driftwood and groves
    G = Gm.newGame(6); all(G); rich(G); G.res.wood = 20;
    const ls = spot((i, x, y) => G.t[i] === T.SAND && !Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA));
    Gm.act(G, { t: 'build', k: 'lodge', ...ls });
    const wd = G.res.wood;
    secs(G, 20);
    ok(G.res.wood > wd, 'a lodge gathers driftwood even with no groves');
    // animals follow groves
    G = Gm.newGame(6, { sandbox: true }); all(G);
    const cells = []; for (let i = 0; i < G.t.length && cells.length < 16; i++) if (own(G, i) && G.t[i] === T.ROCK && G.h[i] <= 2) cells.push(i);
    for (const i of cells) G.t[i] = T.FOREST;
    secs(G, 500);
    ok(G.fauna.birds > 0 && G.fauna.deer > 0, `animals move into groves (${JSON.stringify(G.fauna)})`);
    ok(G.stats.produced.faith > 0, 'and wonder gives faith');
    G = Gm.newGame(6, { sandbox: true });
    secs(G, 100);
    ok(G.fauna.deer === 0 && G.fauna.birds === 0, 'no groves, no animals');

    section('rules: the gods');
    G = Gm.newGame(7); rich(G); all(G);
    secs(G, 24 * 3);
    ok(!G.gods.sky.met, 'Cirra waits for a hut');
    Gm.act(G, { t: 'build', k: 'hut', ...spot((i) => G.t[i] === T.SAND) });
    secs(G, 2);
    ok(G.gods.sky.met && G.pending.some((p) => p.kind === 'meet' && p.god === 'sky') && G.events.some((e) => e.type === 'meet'), 'Cirra arrives once there is a hut');
    ok(G.gods.sky.rel >= 10, 'and starts as a friend');
    G = Gm.newGame(7); G.day = 1; G.tools = [...D.BASE_TOOLS];
    G.gods.sky.met = true;
    for (let k = 0; k < 6; k++) { const i = spot((q) => G.t[q] === T.ROCK && G.h[q] <= 2 && !G.bt[q]); G.t[idx(G, i.x, i.y)] = T.GRASS; }
    G.day = 5; G.ticks = 24 * 4;
    secs(G, 2);
    ok(G.gods.land.met && G.tools.includes('forest') && G.tools.includes('river'), 'Burr arrives with meadows and teaches groves and rivers');
    // gifts
    G = Gm.newGame(8); G.gods.land.met = true; G.gods.land.rel = 10; rich(G);
    Gm.act(G, { t: 'gift', god: 'land', res: 'lava' });
    ok(G.gods.land.rel === 10 + C.GIFT.liked && G.res.lava === 55, 'a liked gift is worth more');
    Gm.act(G, { t: 'gift', god: 'land', res: 'food' });
    ok(G.gods.land.rel === 10 + C.GIFT.liked + C.GIFT.other, 'any other gift is worth a little');
    Gm.act(G, { t: 'gift', god: 'land', res: 'pearls' });
    ok(G.gods.land.rel === 10 + C.GIFT.liked + C.GIFT.other + C.GIFT.pearls, 'a pearl is worth the most');
    ok(Gm.check(G, { t: 'gift', god: 'land', res: 'wood' }) !== null, 'three gifts a day is plenty');
    ok(Gm.check(G, { t: 'gift', god: 'sky', res: 'wood' }) !== null, 'you cannot gift someone you have not met');
    // deals
    G = Gm.newGame(8); rich(G); G.gods.sky.met = true; G.gods.sky.rel = 10;
    ok(Gm.check(G, { t: 'deal', god: 'sky', deal: 'shield' }) !== null, 'the Storm Shield needs friendship 35');
    const fa0 = G.res.faith;
    ok(Gm.act(G, { t: 'deal', god: 'sky', deal: 'rain' }).ok && G.res.faith === fa0 - 3 && Gm.has(G, 'rain'), 'a deal is paid for on the spot');
    G.day = 1; G.ticks = 24 * 1; G.res.faith = 10;
    secs(G, 1);
    ok(G.res.faith < 10.5 && G.gods.sky.deal === 'rain', 'and paid again every dawn');
    ok(G.gods.sky.rel > 10, 'friends who keep a deal grow closer');
    G.res.faith = 0; G.ticks = 24 * 2;
    secs(G, 1);
    ok(G.gods.sky.deal === null && G.events.some((e) => e.type === 'lapse') && G.pending.some((p) => p.kind === 'lapse'), 'an unpaid deal lapses');
    // wishes
    G = Gm.newGame(8); rich(G); all(G); G.gods.sky.met = true; G.gods.sky.rel = 10;
    G.res.wood = 60;
    const s1 = spot((i, x, y) => G.t[i] === T.ROCK && G.h[i] === 2), s2 = spot((i, x, y) => G.t[i] === T.SAND && !Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA));
    Gm.act(G, { t: 'build', k: 'shrine', ...s1 }); Gm.act(G, { t: 'build', k: 'shrine', ...s2 });
    G.ticks = 24; G.day = 1;
    secs(G, 1);
    ok(G.gods.sky.wish === 1 && G.gods.sky.rel === 10 + C.WISH_REL && G.events.some((e) => e.type === 'wish'), 'a wish granted at dawn warms the friendship');
    // boons
    G = Gm.newGame(9); rich(G); all(G); G.res.wood = 80;
    const fm = spot((i, x, y) => G.t[i] === T.ROCK && G.h[i] <= 2 && Gm.nb4(G, x, y).filter((j) => G.t[j] !== T.SEA).length >= 3);
    G.t[idx(G, fm.x, fm.y)] = T.GRASS;
    Gm.act(G, { t: 'build', k: 'farm', ...fm });
    const prod = (g, s) => { g.res.food = 0; g.stats.produced.food = 0; secs(g, s); return g.stats.produced.food; };
    const base = prod(G, 20);
    G.gods.sky.met = true; G.gods.sky.deal = 'rain'; G.res.faith = 60;
    ok(prod(G, 20) > base * 1.4, 'Gentle Rains: farms make half as much again');

    section('rules: the rival');
    G = Gm.newGame(10); rich(G); all(G);
    ok(Gm.bombsForDay(4) === 0 && Gm.bombsForDay(5) === 1 && Gm.bombsForDay(8) === Gm.bombsForDay(7) + 2 && Gm.bombsForDay(30) <= 8, 'bombs start on day 5, big days add two');
    G.day = 4; G.ticks = 24 * 4;
    secs(G, 1);
    ok(G.day === 5 && G.bombs.length === 1 && G.events.some((e) => e.type === 'warn'), 'day 5 dawns with a warning and one bomb queued');
    const hutAt = spot((i, x, y) => G.t[i] === T.SAND && !Gm.nb4(G, x, y).some((j) => G.t[j] === T.SEA) && Math.hypot(x - cx(G), y - cy(G)) > 2.2);
    G = Gm.newGame(10); rich(G); all(G);
    Gm.act(G, { t: 'build', k: 'hut', ...hutAt }); G.pop = 3;
    G.events.length = 0;
    Gm.dropBomb(G, idx(G, hutAt.x, hutAt.y));
    ok(G.b.length === 0 && G.pop === 2 && G.events.some((e) => e.type === 'bomb' && e.result === 'hit' && e.destroyed === 'hut'), 'a bomb on a hut destroys it and a villager is lost');
    G = Gm.newGame(10); rich(G); all(G);
    Gm.act(G, { t: 'build', k: 'hut', ...hutAt }); G.pop = 3; G.gods.animals.met = true; G.gods.animals.deal = 'guard';
    Gm.dropBomb(G, idx(G, hutAt.x, hutAt.y));
    ok(G.pop === 3, 'Guardian Herd leads the villagers away');
    // grass burns
    G = Gm.newGame(10);
    const gt = spot((i, x, y) => G.t[i] === T.ROCK && G.h[i] <= 2); G.t[idx(G, gt.x, gt.y)] = T.FOREST;
    Gm.dropBomb(G, idx(G, gt.x, gt.y));
    ok(G.t[idx(G, gt.x, gt.y)] === T.ASH, 'a bomb on a grove leaves ash');
    G.gods.sky.met = true; G.gods.sky.deal = 'rain'; G.ticks = 5;
    let healed = false; for (let k = 0; k < 40 && !healed; k++) { secs(G, 30); healed = G.t[idx(G, gt.x, gt.y)] === T.GRASS; }
    ok(healed, 'and ash turns back to meadow in time');
    // heart
    G = Gm.newGame(10);
    const nearCrater = spot((i, x, y) => G.t[i] === T.ROCK && Math.hypot(x - cx(G), y - cy(G)) < 2);
    for (let k = 0; k < C.HEART; k++) Gm.dropBomb(G, idx(G, nearCrater.x, nearCrater.y));
    ok(G.over && !G.over.won && G.over.kind === 'heart', 'bombs on the crater wear down the heart until the game is lost');
    // totem
    G = Gm.newGame(10); rich(G); all(G);
    const tt = spot((i, x, y) => G.t[i] === T.SAND && Math.hypot(x - cx(G), y - cy(G)) > 2);
    Gm.act(G, { t: 'build', k: 'totem', ...tt });
    let stopped = 0, hits = 0;
    for (let k = 0; k < 40; k++) {
        G.events.length = 0; const hp = G.b[0]?.hp;
        if (!G.b.length) { G.res.wood = 20; G.res.faith = 20; Gm.act(G, { t: 'build', k: 'totem', ...tt }); }
        Gm.dropBomb(G, idx(G, tt.x, tt.y));
        const e = G.events.find((q) => q.type === 'bomb');
        if (e.result === 'totem') stopped++; else hits++;
    }
    ok(stopped > 12 && hits > 0, `a totem catches most bombs but not all (${stopped} of 40 caught)`);
    G = Gm.newGame(10); rich(G); all(G);
    Gm.act(G, { t: 'build', k: 'totem', ...tt });
    const far2 = spot((i, x, y) => G.t[i] === T.SAND && Math.hypot(x - tt.x, y - tt.y) > 5);
    let farStopped = 0; for (let k = 0; k < 20; k++) { G.events.length = 0; Gm.dropBomb(G, idx(G, far2.x, far2.y)); if (G.events.find((q) => q.type === 'bomb').result === 'totem') farStopped++; }
    ok(farStopped === 0, 'a totem covers only 3 tiles around it');
    G = Gm.newGame(10); rich(G); all(G); G.gods.land.met = true; G.gods.land.deal = 'ward';
    Gm.act(G, { t: 'build', k: 'totem', ...tt });
    const edge = spot((i, x, y) => G.t[i] === T.SAND && Math.hypot(x - tt.x, y - tt.y) > 3.2 && Math.hypot(x - tt.x, y - tt.y) <= 4);
    let wardStopped = 0; if (edge) for (let k = 0; k < 20; k++) { G.events.length = 0; Gm.dropBomb(G, idx(G, edge.x, edge.y)); if (G.events.find((q) => q.type === 'bomb').result === 'totem') wardStopped++; }
    ok(!edge || wardStopped > 0, 'Stoneward stretches a totem one tile further');
    // shield / tide
    G = Gm.newGame(10); G.gods.sky.met = true; G.gods.sky.deal = 'shield';
    let put = 0; for (let k = 0; k < 40; k++) { G.events.length = 0; Gm.dropBomb(G, idx(G, nearCrater.x, nearCrater.y)); if (G.events.find((q) => q.type === 'bomb').result === 'shield') put++; if (G.over) { G = Gm.newGame(10); G.gods.sky.met = true; G.gods.sky.deal = 'shield'; } }
    ok(put > 8 && put < 32, `the Storm Shield puts out about half (${put} of 40)`);
    G = Gm.newGame(10); G.gods.ocean.met = true; G.gods.ocean.deal = 'tide';
    G.events.length = 0; Gm.dropBomb(G, idx(G, sandOut.x, sandOut.y));
    ok(G.events.find((q) => q.type === 'bomb').result === 'tide', 'the Tidal Wall swallows a bomb that lands on the shore');

    section('rules: strikes and endings');
    G = Gm.newGame(11); rich(G);
    ok(Gm.check(G, { t: 'strike' }) !== null, 'the rival is out of reach before day 6');
    G.day = 5; G.ticks = 24 * 5;
    secs(G, 1);
    ok(G.tools.includes('strike'), 'day 6 unlocks the strike');
    const dmg0 = Gm.strikeDamage(G);
    ok(dmg0 === C.RIVAL.strikeBase, 'with no friends a strike does the base damage');
    for (const id of ['sky', 'ocean']) { G.gods[id].met = true; G.gods[id].rel = 60; }
    ok(Gm.strikeDamage(G) === C.RIVAL.strikeBase + 2 * C.RIVAL.strikeAlly, 'each friend of 50+ adds to it');
    const hp0 = G.rival.hp; G.res.lava = 40;
    ok(Gm.act(G, { t: 'strike' }).ok && G.rival.hp === hp0 - Gm.strikeDamage(G) && G.res.lava === 25, 'a strike costs 15 lava and wounds the rival');
    G.rival.hp = 3; Gm.act(G, { t: 'strike' });
    ok(G.over && G.over.won && G.over.kind === 'rival', 'wounding the rival to zero wins the game');
    ok(Gm.check(G, { t: 'strike' }) !== null && !Gm.act(G, { t: 'terra', k: 'raise', x: 1, y: 1 }).ok, 'nothing more can be done after the end');
    G = Gm.newGame(11);
    G.day = C.DAYS; G.ticks = C.DAYS * C.DAY_LEN;
    secs(G, 1);
    ok(G.over && G.over.won && G.over.kind === 'peace', `surviving ${C.DAYS} days is a peaceful ending`);
    G = Gm.newGame(11, { sandbox: true });
    ok(!G.rivalAt && !G.rivalOn, 'a sandbox has no rival by default');
    G.day = C.DAYS; G.ticks = C.DAYS * C.DAY_LEN;
    secs(G, 100);
    ok(!G.over && G.bombs.length === 0, 'and never ends or bombs');

    section('rules: sandbox and what carries over');
    G = Gm.newGame(12, { size: 32 });
    ok(G.n === 32 && G.t.length === 32 * 32, 'islands come in other sizes');
    let meta = Gm.updateMeta(null, Gm.newGame(1));
    ok(meta.tools.length === 0 && meta.known.length === 0, 'a game that unlocked nothing adds nothing');
    G = Gm.newGame(13); G.tools.push('shrine', 'river'); G.gods.sky.met = true; G.stats.produced.lava = 400; G.stats.produced.wood = 100;
    meta = Gm.updateMeta(meta, G);
    ok(meta.tools.includes('shrine') && meta.tools.includes('river') && meta.known.includes('sky') && meta.life.lava === 400, 'tools, friends and totals carry over');
    meta = Gm.updateMeta(meta, G);
    ok(meta.tools.filter((k) => k === 'shrine').length === 1 && meta.life.lava === 800, 'tools are not listed twice, totals add up');
    const stock = Gm.sandboxStock(meta);
    ok(stock.lava > C.START.lava && stock.wood >= C.START.wood && stock.pearls === 0, 'lifetime lava buys a bigger sandbox stock');
    ok(Gm.sandboxStock(null).lava === C.START.lava, 'a new player gets the normal stock');
    G = Gm.newGame(14, { sandbox: true, tools: meta.tools, known: meta.known, stock });
    ok(G.tools.includes('shrine') && G.gods.sky.met && G.gods.sky.rel === 40 && G.res.lava === stock.lava, 'a sandbox starts with the unlocked tools, known gods and stock');
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, size) => { const G = Gm.newGame(seed, { size }); const b = Bt.makeBot({ seed }); for (let t = 0; t < 24 * 8; t++) { Bt.botAct(G, b); Gm.step(G, {}, 1); G.events.length = 0; } return G; };
    const a = play(42, 40), b = play(42, 40);
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same island');
    ok(JSON.stringify(Gm.serialize(play(43, 40))) !== JSON.stringify(Gm.serialize(a)), 'a different seed is a different island');
    const G = Gm.newGame(7);
    const bot = Bt.makeBot({ seed: 7 });
    for (let t = 0; t < 24 * 6; t++) { Bt.botAct(G, bot); Gm.step(G, {}, 1); G.events.length = 0; }
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const b1 = Bt.makeBot({ seed: 9 }), b2 = Bt.makeBot({ seed: 9 });
    for (let t = 0; t < 24 * 6; t++) { Bt.botAct(G, b1); Gm.step(G, {}, 1); G.events.length = 0; Bt.botAct(copy, b2); Gm.step(copy, {}, 1); copy.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    ok(!Gm.serialize(G).events && !Gm.serialize(G).rng, 'saves carry no events or rng closure');
    const e = Gm.newGame(5); Gm.step(e, {}, 0.25); Gm.step(e, {}, 0.25); Gm.step(e, {}, 0.5);
    const f = Gm.newGame(5); Gm.step(f, {}, 1);
    ok(e.ticks === 1 && f.ticks === 1, 'time accumulates whatever the frame size');
}

if (want('bot')) {
    section('bot');
    const rows = [];
    const inv = (G) => {
        for (const k of C.RES) if (!Number.isFinite(G.res[k]) || G.res[k] < -1e-6) return `${k} is ${G.res[k]}`;
        if (!Number.isFinite(G.pop) || G.pop < 0) return 'pop ' + G.pop;
        if (G.heart < 0 || G.heart > C.HEART) return 'heart ' + G.heart;
        for (let i = 0; i < G.t.length; i++) if (G.bt[i] && !G.b.some((b) => b.id === G.bt[i] && b.y * G.n + b.x === i)) return 'building map out of step at ' + i;
        for (const b of G.b) if (G.bt[b.y * G.n + b.x] !== b.id || G.t[b.y * G.n + b.x] === T.SEA) return 'building in the sea or unmapped';
        for (const k in G.fauna) if (G.fauna[k] < 0) return 'fauna ' + k;
        return null;
    };
    for (let s = 1; s <= SEEDS; s++) {
        for (const skill of [1, 0.35]) {
            const G = Gm.newGame(s * 7919);
            const bot = Bt.makeBot({ skill, seed: s });
            let bad = null, t = 0;
            while (!G.over && t < 24 * 32) {
                if (t % 2 === 0) Bt.botAct(G, bot);
                Gm.step(G, {}, 1); t++;
                G.events.length = 0;
                bad = inv(G); if (bad) break;
            }
            ok(!bad, `seed ${s} skill ${skill}: ${bad || 'invariants hold'}`);
            ok(!!G.over, `seed ${s} skill ${skill}: the game ends`);
            const c = Gm.census(G);
            rows.push({ s, skill, kind: G.over?.kind, day: G.day, pop: G.pop, land: c.land, forest: c.forest, heart: G.heart, rival: G.rival.hp, rel: Math.round(GOD_IDS.reduce((a, id) => a + G.gods[id].rel, 0) / 4), met: GOD_IDS.filter((id) => G.gods[id].met).length, score: G.over?.score });
        }
    }
    const avg = (sk, f) => Math.round(rows.filter((r) => r.skill === sk).reduce((a, r) => a + f(r), 0) / SEEDS);
    const wins = (sk) => rows.filter((r) => r.skill === sk && (r.kind === 'rival' || r.kind === 'peace')).length;
    if (process.env.VERBOSE) console.table(rows);
    ok(wins(1) === SEEDS, `the perfect bot always finishes the campaign (${wins(1)} of ${SEEDS})`);
    ok(rows.filter((r) => r.skill === 1).every((r) => r.met === 4), 'and meets all four gods');
    ok(rows.filter((r) => r.skill === 1 && r.kind === 'rival').length >= SEEDS / 2, 'the perfect bot beats Ashmaw outright in most games');
    ok(rows.filter((r) => r.skill === 1).every((r) => r.heart >= 5), 'and keeps the heart healthy');
    ok(avg(1, (r) => r.score) > avg(0.35, (r) => r.score), 'a better bot scores more');
    ok(rows.filter((r) => r.skill === 1).every((r) => r.pop >= 8), 'the perfect bot raises a village of 8 or more');
    console.log(`  ${rows.length} games · perfect: ${wins(1)} wins, avg pop ${avg(1, (r) => r.pop)}, land ${avg(1, (r) => r.land)}, heart ${avg(1, (r) => r.heart)}, rival hp ${avg(1, (r) => r.rival)}, score ${avg(1, (r) => r.score)}`);
    console.log(`           skill 0.35: ${wins(0.35)} wins, avg pop ${avg(0.35, (r) => r.pop)}, land ${avg(0.35, (r) => r.land)}, heart ${avg(0.35, (r) => r.heart)}, rival hp ${avg(0.35, (r) => r.rival)}, score ${avg(0.35, (r) => r.score)}`);
    console.log('  endings (perfect):', rows.filter((r) => r.skill === 1).map((r) => r.kind + '@' + r.day).join(' '));
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
