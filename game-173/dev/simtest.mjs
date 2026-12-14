/**
 * simtest.mjs — headless checks of Moss & Marigold's simulation. No browser.
 *
 *   node game-173/dev/simtest.mjs                 # everything (a few seconds)
 *   ONLY=rules,bot node game-173/dev/simtest.mjs
 *   VERBOSE=1 node game-173/dev/simtest.mjs
 *
 * purity      js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock.
 * data        every quest, scene, bank line and item points at things that exist; scene speakers are real people.
 * rules       sowing, watering, growth at night, feeds, harvest yields, orders, shipping, upgrades, bouquets,
 *             every counter answer, favours and their rewards, evening scenes, the festival on day 28.
 * determinism the same seed and moves give the same game; a save round trip in every mode changes nothing.
 * bot         the bot plays to the festival at three skills on many seeds and never gets stuck; balance bands.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const { CAST, CUSTOMERS } = await import('../js/sim/data/cast.js');
const { FLOWERS, FERTS, itemInfo } = await import('../js/sim/data/items.js');
const { BANKS, QUESTS, SCENES, TIPS } = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const ser = (G) => JSON.stringify(Gm.serialize(G));

/** A fresh game past the intro, in the garden on day 1. */
function fresh(seed = 1) {
    const G = Gm.newGame(seed, 'Tester');
    while (G.mode === 'scene') Gm.act(G, { t: 'line' });
    G.events.length = 0;
    return G;
}
/** Play the bot until pred(G) (or a limit). Returns false if the bot got stuck. */
function runUntil(G, bot, pred, limit = 60000) {
    for (let n = 0; n < limit; n++) {
        if (pred(G)) return true;
        if (!Bt.botStep(G, bot)) return false;
        G.events.length = 0;
    }
    return pred(G);
}

// ====================================================================== purity
if (want('purity')) {
    section('purity');
    const files = ['js/rng.js', 'js/config.js'];
    const walk = (d) => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = path.join(d, f); if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } };
    walk('js/sim');
    const BAD = [/\bdocument\./, /\bwindow\./, /localStorage/, /Math\.random/, /Date\.now/, /new Date\b/, /performance\.now/, /requestAnimationFrame/,
        /from ['"]\.\.\/(view|ui|audio|save|main)/, /from ['"]\.\.\/\.\.\/(view|ui|audio|save|main)/];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, "''");   // dialogue mentions windows; code is what counts
        for (const re of BAD) ok(!re.test(src), `${f} has no ${re}`);
    }
}

// ====================================================================== data
if (want('data')) {
    section('data');
    const SPEAK = /^(\w+)(\.happy)?: /;
    const lineOk = (l, where) => {
        if (typeof l !== 'string') return ok(Array.isArray(l.choice) && l.choice.length >= 2, `${where}: a choice has answers`)
            && l.choice.every((c, i) => ok(typeof c.text === 'string' && lineOk(c.reply, `${where} answer ${i}`), `${where}: answer ${i} is whole`));
        const body = l.replace(/^\?!?\w+ /, '');
        if (body.startsWith('> ')) return true;
        const m = SPEAK.exec(body);
        return ok(m && CAST[m[1]], `${where}: "${body.slice(0, 40)}" has a real speaker`);
    };
    for (const [id, S] of Object.entries(SCENES)) {
        const lines = Array.isArray(S) ? S : S.lines;
        ok(lines.length > 0, `scene ${id} has lines`);
        if (!Array.isArray(S)) ok(CAST[S.with] && C.SCENE_HEARTS.includes(S.hearts), `scene ${id} is with a real person at a real threshold`);
        lines.forEach((l, i) => lineOk(l, `scene ${id}:${i}`));
    }
    for (const who of CUSTOMERS) {
        ok(CAST[who].customer, `${who} is a customer`);
        for (const k of ['greet', 'ask', 'thanks', 'discount', 'sorry', 'chat']) ok(BANKS[who]?.[k]?.length > 0, `${who} has ${k} lines`);
        if (CAST[who].sells.length) for (const k of ['offerAsk', 'offerYes', 'offerNo']) ok(BANKS[who][k]?.length > 0, `${who} sells, so has ${k} lines`);
        for (const l of [...CAST[who].likes, ...CAST[who].sells]) ok(!!itemInfo(l), `${who} likes/sells a real item (${l})`);
        for (let k = 1; k <= 2; k++) ok(!!SCENES[`${who}-${k}`], `${who} has friendship scene ${k}`);
    }
    for (const [id, Q] of Object.entries(QUESTS)) {
        ok(CAST[Q.who]?.customer, `quest ${id} is from a customer`);
        ok(Q.item === null || !!itemInfo(Q.item), `quest ${id} asks for a real item`);
        ok(!Q.needs || FLOWERS[Q.needs], `quest ${id} waits for a real flower`);
        ok(!Q.reward.unlock || FLOWERS[Q.reward.unlock], `quest ${id} unlocks a real flower`);
        ok(!Q.reward.upgrade || C.UPGRADES[Q.reward.upgrade], `quest ${id} gives a real upgrade`);
        for (const k of Object.keys(Q.reward.give || {})) ok(!!itemInfo(k), `quest ${id} gives a real item (${k})`);
        Q.offer.forEach((l, i) => lineOk(l, `quest ${id} offer ${i}`));
        Q.done.forEach((l, i) => lineOk(l, `quest ${id} done ${i}`));
    }
    // every flower can be reached: a starting flower or a quest's unlock, and its needs can be bought or given
    const reach = new Set(C.START.flowers);
    for (const Q of Object.values(QUESTS)) if (Q.reward.unlock) reach.add(Q.reward.unlock);
    for (const [f, F] of Object.entries(FLOWERS)) {
        ok(reach.has(f), `${f} can be unlocked`);
        if (F.needs) ok(FERTS[F.needs] && (CUSTOMERS.some((w) => CAST[w].sells.includes(F.needs)) || Object.values(QUESTS).some((Q) => Q.reward.give?.[F.needs])), `${f}'s ${F.needs} can be had`);
        ok(F.icon >= 0 && F.icon < 16, `${f} has an icon on the sheet`);
    }
    ok(TIPS.length >= 7, 'Biscuit has a week of tips');
}

// ====================================================================== rules
if (want('rules')) {
    section('rules');
    let G = fresh(5);
    ok(G.mode === 'garden' && G.day === 1, 'the intro ends in the garden on day 1');
    const e0 = G.energy;
    ok(!Gm.act(G, { t: 'plant', bed: 0, flower: 'rose' }), 'cannot sow seeds you do not have');
    ok(Gm.act(G, { t: 'plant', bed: 0, flower: 'daisy' }), 'sow a daisy');
    ok(G.beds[0].f === 'daisy' && G.beds[0].wet && G.energy === e0 - 1, 'sowing waters the bed and costs 1 energy');
    ok(!Gm.act(G, { t: 'plant', bed: 0, flower: 'daisy' }), 'cannot sow a full bed');
    ok(!Gm.act(G, { t: 'water', bed: 0 }), 'cannot water a wet bed');
    ok(Gm.act(G, { t: 'plant', bed: 1, flower: 'daisy' }), 'sow a second daisy');
    ok(Gm.act(G, { t: 'fert', bed: 1, item: 'compost' }) && G.beds[1].fert === 'compost', 'compost a bed (free)');
    ok(!Gm.act(G, { t: 'fert', bed: 1, item: 'compost' }), 'one feed a bed');
    // to the evening and sleep
    ok(Gm.act(G, { t: 'open' }) && G.mode === 'shop' && G.visit, 'open the shop: a customer comes in');
    ok(Gm.act(G, { t: 'close' }) && (G.mode === 'evening' || G.mode === 'scene'), 'close up early');
    while (G.mode === 'scene') Gm.act(G, { t: 'line' });
    ok(Gm.act(G, { t: 'sleep' }) && G.day === 2 && G.mode === 'garden', 'sleep: day 2 in the garden');
    ok(G.beds[0].g === 1 && !G.beds[0].wet, 'a watered bed grows a day and dries by morning');
    ok(G.energy === Gm.energyMax(G), 'energy is back');
    // skip watering bed 1 today: it does not grow and loses the perfect bonus
    Gm.act(G, { t: 'water', bed: 0 });
    Gm.act(G, { t: 'open' }); Gm.act(G, { t: 'close' }); while (G.mode === 'scene') Gm.act(G, { t: 'line' }); Gm.act(G, { t: 'sleep' });
    ok(Gm.ready(G.beds[0]) && G.beds[1].g === 1 && G.beds[1].dry === 1, 'watered bed is ready on day 3; the dry one waits');
    const y0 = Gm.yieldOf(G.beds[0]);
    ok(y0 === FLOWERS.daisy.yield + C.PERFECT_BONUS, 'a never-dry bed yields the perfect bonus');
    const d0 = Gm.count(G, 'daisy');
    ok(Gm.act(G, { t: 'harvest', bed: 0 }) && Gm.count(G, 'daisy') === d0 + y0 && !G.beds[0].f, 'harvest puts the stems on the shelf');
    ok(!Gm.act(G, { t: 'harvest', bed: 1 }), 'cannot harvest a growing bed');
    ok(Gm.act(G, { t: 'clear', bed: 1 }) && !G.beds[1].f && !G.beds[1].fert, 'clear a bed');

    // feeds that a flower needs
    G = fresh(6);
    G.flowers.push('firelily'); G.inv['seed:firelily'] = 1; G.inv.ember = 1;
    Gm.act(G, { t: 'plant', bed: 0, flower: 'firelily' });
    ok(!Gm.canGrow(G.beds[0]), 'a fire lily will not grow without ember ash');
    Gm.act(G, { t: 'fert', bed: 0, item: 'ember' });
    ok(Gm.canGrow(G.beds[0]), 'with ash it will');
    Gm.act(G, { t: 'open' }); Gm.act(G, { t: 'close' }); while (G.mode === 'scene') Gm.act(G, { t: 'line' }); Gm.act(G, { t: 'sleep' });
    ok(G.beds[0].g === 2, 'ember ash grows a watered bed two days a night');
    G.inv.moonwater = 1; G.inv['seed:tulip'] = 1;
    Gm.act(G, { t: 'plant', bed: 1, flower: 'tulip' }); Gm.act(G, { t: 'fert', bed: 1, item: 'moonwater' });
    Gm.act(G, { t: 'open' }); Gm.act(G, { t: 'close' }); while (G.mode === 'scene') Gm.act(G, { t: 'line' }); Gm.act(G, { t: 'sleep' });
    ok(G.beds[1].wet, 'moonwater keeps a bed watered at dawn');

    // the ledger
    G = fresh(7);
    const c0 = G.coins;
    ok(Gm.act(G, { t: 'order', item: 'seed:tulip', n: 2 }) && G.coins === c0 - 2 * FLOWERS.tulip.seed, 'order seeds at wholesale');
    ok(!Gm.act(G, { t: 'order', item: 'seed:starbloom', n: 1 }), 'cannot order a locked flower');
    ok(!Gm.act(G, { t: 'order', item: 'seed:tulip', n: 999 }), 'cannot order more than you can pay for');
    const dz = Gm.count(G, 'daisy'), c1 = G.coins;
    ok(Gm.act(G, { t: 'ship', item: 'daisy', n: 2 }) && G.coins === c1 + Math.round(FLOWERS.daisy.price * C.SHIP_RATE * 2) && Gm.count(G, 'daisy') === dz - 2, 'ship two daisies at half price');
    G.coins += 100;
    ok(Gm.act(G, { t: 'upgrade', id: 'boots' }) && G.energy === Gm.energyMax(G) && Gm.energyMax(G) === C.START.energy + 3, 'boots: +3 energy now and every morning');
    ok(!Gm.act(G, { t: 'upgrade', id: 'beds2' }), 'beds2 needs beds1 first');
    G.coins = 1000;
    ok(Gm.act(G, { t: 'upgrade', id: 'beds1' }) && G.beds.length === 9, 'beds1 digs a third row');
    ok(!Gm.act(G, { t: 'arrange', flowers: ['daisy', 'daisy', 'tulip'] }), 'a bouquet needs three different flowers');
    ok(Gm.act(G, { t: 'arrange', flowers: ['daisy', 'tulip', 'lavender'] }) && G.bouquets[0].value === Gm.bouquetValue(['daisy', 'tulip', 'lavender']), 'arrange a bouquet');
    Gm.act(G, { t: 'upgrade', id: 'can' });
    G.inv['seed:daisy'] = 9;
    for (const i of [0, 1, 2]) G.beds[i] = { f: 'daisy', g: 0, wet: false, fert: null, dry: 0 };
    const ev0 = G.energy;
    ok(Gm.act(G, { t: 'water', bed: 1 }) && [0, 1, 2].every((i) => G.beds[i].wet) && G.energy === ev0 - 1, 'the copper can waters a whole row for 1 energy');

    // every counter answer
    const shop = (seed, kindWanted, prep) => {
        for (let s = seed; s < seed + 400; s++) {
            const H = fresh(s);
            prep?.(H);
            Gm.act(H, { t: 'open' });
            while (H.mode === 'shop') {
                const V = H.visit;
                while (V.i < V.lines.length - 1) Gm.act(H, { t: 'line' });
                if (V.kind === kindWanted && !V.done) return H;
                const ch = Gm.choices(H);
                Gm.act(H, { t: 'serve', opt: ch[ch.length - 1].opt });
                while (H.visit && H.visit.i < H.visit.lines.length - 1) Gm.act(H, { t: 'line' });
                if (H.mode === 'shop') Gm.act(H, { t: 'serve', opt: 'next' });
            }
        }
        return null;
    };
    const stock = (H) => { for (const f of Object.keys(FLOWERS)) H.inv[f] = 9; H.flowers = Object.keys(FLOWERS); H.inv.compost = 9; H.day = 6; };
    let H = shop(1, 'buy', stock);
    if (ok(H, 'a customer comes in to buy')) {
        const V = H.visit, c = H.coins, n = Gm.count(H, V.item), r = H.rep;
        ok(Gm.act(H, { t: 'serve', opt: 'sell' }) && H.coins > c && Gm.count(H, V.item) < n && H.rep === r + 1, 'sell: coins up, stock down, rep up');
        ok(H.visit.done && Gm.choices(H)[0].opt === 'next', 'then "next customer"');
        ok(!Gm.act(H, { t: 'serve', opt: 'sell' }), 'cannot sell twice');
    }
    H = shop(1, 'buy', stock);
    if (H) { const r = H.rep, p = H.pts[H.visit.who]; Gm.act(H, { t: 'serve', opt: 'discount' }); ok(H.rep === r + 2 && H.pts[H.visit.who] === p + 2, 'a discount wins more rep and friendship'); }
    H = shop(1, 'buy', stock);
    if (H) { const r = H.rep; Gm.act(H, { t: 'serve', opt: 'decline' }); ok(H.rep === r - 1, 'declining costs a little rep'); }
    H = shop(1, 'buy', (X) => { X.inv = {}; X.inv.lavender = 5; X.inv.rose = 5; X.inv.tulip = 5; X.inv.compost = 5; X.day = 6; });
    if (H) {
        const alt = Gm.altFor(H, H.visit), opts = Gm.choices(H).map((c) => c.opt);
        ok(Gm.count(H, H.visit.item) > 0 ? opts.includes('sell') : (alt ? opts.includes('alt') : opts.includes('decline')), 'out of stock: offer something they like instead, or say sorry');
    }
    H = shop(1, 'offer', (X) => { X.day = 6; X.coins = 500; });
    if (ok(H, 'a customer comes in with something to sell')) {
        const V = H.visit, n = Gm.count(H, V.item), c = H.coins;
        ok(Gm.act(H, { t: 'serve', opt: 'buy' }) && Gm.count(H, V.item) === n + V.n && H.coins === c - V.price * V.n, 'buy from a customer');
    }

    // a favour from offer to reward
    G = fresh(11);
    G.day = 2;
    Gm.act(G, { t: 'open' });
    ok(G.visit.kind === 'quest' && G.visit.quest === 'post', 'on day 2 Bramble asks a favour first thing');
    while (G.visit.i < G.visit.lines.length - 1) Gm.act(G, { t: 'line' });
    ok(Gm.act(G, { t: 'serve', opt: 'accept' }) && G.quests.post.state === 'active' && G.quests.post.due === 2 + QUESTS.post.days, 'accept it, with a due day');
    Gm.act(G, { t: 'close' }); while (G.mode === 'scene') Gm.act(G, { t: 'line' }); Gm.act(G, { t: 'sleep' });
    G.inv.daisy = 10;
    Gm.act(G, { t: 'open' });
    const order = [];
    while (G.mode === 'shop') {
        const V = G.visit; order.push(V.kind);
        while (V.i < V.lines.length - 1) Gm.act(G, { t: 'line' });
        if (V.kind === 'deliver') {
            const c = G.coins;
            ok(Gm.act(G, { t: 'serve', opt: 'give' }) && G.quests.post.state === 'done' && G.coins === c + QUESTS.post.reward.coins, 'deliver: the reward is paid');
            ok(G.flowers.includes('sunflower'), 'and sunflower seeds are unlocked');
        } else { const ch = Gm.choices(G); Gm.act(G, { t: 'serve', opt: ch[ch.length - 1].opt }); }
        while (G.visit && G.visit.i < G.visit.lines.length - 1) Gm.act(G, { t: 'line' });
        if (G.mode === 'shop') Gm.act(G, { t: 'serve', opt: 'next' });
    }
    ok(order.includes('deliver'), 'Bramble comes back for the daisies once you have them');

    // friendship scenes in the evening
    G = fresh(12);
    G.pts.pip = C.HEART_PTS * C.SCENE_HEARTS[0];
    Gm.act(G, { t: 'open' }); Gm.act(G, { t: 'close' });
    ok(G.mode === 'scene' && G.scene.id === 'pip-1' && G.scene.after === 'evening', 'at 2 hearts Pip drops by in the evening');
    let answered = false;
    while (G.mode === 'scene') {
        const cur = G.scene.lines[G.scene.i];
        if (typeof cur !== 'string') { ok(!Gm.act(G, { t: 'line' }), 'a choice must be answered'); Gm.act(G, { t: 'choose', i: 0 }); answered = true; } else Gm.act(G, { t: 'line' });
    }
    ok(answered && G.mode === 'evening' && G.seen['pip-1'], 'the scene plays once, with a choice, and returns to the evening');
    Gm.act(G, { t: 'sleep' }); Gm.act(G, { t: 'open' }); Gm.act(G, { t: 'close' });
    ok(G.mode === 'evening', 'it does not play again');

    // the festival
    G = fresh(13);
    G.day = C.FESTIVAL_DAY;
    G.inv = { sunflower: 1, rose: 1, tulip: 1 };
    Gm.act(G, { t: 'arrange', flowers: ['sunflower', 'rose', 'tulip'] });
    ok(Gm.act(G, { t: 'open' }) && G.mode === 'scene' && G.scene.id === 'festival' && G.festival, 'on day 28 opening up goes to the festival');
    ok(G.festival.value === Gm.bouquetValue(['sunflower', 'rose', 'tulip']) && !G.bouquets.length, 'the best bouquet is judged (and given away)');
    while (G.mode === 'scene') Gm.act(G, { t: 'line' });
    ok(G.mode === 'evening', 'after the festival it is evening, and the game goes on');
    Gm.act(G, { t: 'sleep' });
    ok(G.day === C.FESTIVAL_DAY + 1 && G.mode === 'garden', 'day 29 in the garden');
    // a friend due a visit drops by straight after the festival: the client must still see the festival end
    G = fresh(14);
    G.day = C.FESTIVAL_DAY;
    G.pts.juniper = C.HEART_PTS * C.SCENE_HEARTS[0];
    Gm.act(G, { t: 'open' });
    while (G.scene?.id === 'festival') Gm.act(G, { t: 'line' });
    ok(G.mode === 'scene' && G.scene.id === 'juniper-1' && G.festival, 'a friendship scene can follow the festival scene directly (main.js shows the card on the festival scene ending, not on leaving scene mode)');
}

// ====================================================================== requests (the morning hint)
if (want('requests')) {
    section('requests');
    let G = fresh(21);
    ok(Gm.requests(G).length === 0, 'no favours yet: no requests');
    // Bramble's daisies: 4 by day 5, none in stock
    G.inv.daisy = 0;
    G.quests.post = { state: 'active', day: 1, due: 5 };
    let r = Gm.requests(G)[0];
    ok(r && r.who === 'bramble' && r.item === 'daisy' && r.n === 4 && r.status === 'sow' && r.beds === 2 && r.inTime,
        'nothing in stock or growing: sow two beds of daisies (3 stems a bed), still in time');
    Gm.act(G, { t: 'plant', bed: 0, flower: 'daisy' });
    r = Gm.requests(G)[0];
    ok(r.growing === 4 && r.beds === 0, 'one bed sown and never dry counts its bonus stem: 3 + 1 growing, no more beds needed');
    ok(r.growing === Gm.yieldOf(G.beds[0]) && r.status === 'growing', 'a bed that will be ready by the due day counts as growing');
    G.inv.daisy = 4;
    ok(Gm.requests(G)[0].status === 'ready', 'enough in stock: ready (keep them back)');
    G.inv.daisy = 0;
    // a bed ready too late does not count
    G.day = 4;
    G.beds[0].g = 0;
    r = Gm.requests(G)[0];
    ok(r.growing === 0 && r.status === 'sow' && !r.inTime, 'a bed that will bloom after the due day does not count, and sowing now is too late');
    G.day = 6;
    r = Gm.requests(G)[0];
    ok(r.late && r.growing > 0, 'once late, anything still growing counts (half pay)');
    // seeds and feeds: a fire lily request with no seeds and no ember ash
    G = fresh(22);
    G.quests.pyre = { state: 'active', day: 1, due: 8 };
    r = Gm.requests(G)[0];
    ok(r.item === 'firelily' && r.seeds === 0 && r.needs === 'ember' && r.inTime, 'a fire lily favour knows it needs seeds and ember ash (which doubles growth, so 5 days take 3)');
    // a bouquet favour counts kinds of flower, in stock or growing in time
    G = fresh(23);
    G.inv = {};
    G.quests.secret = { state: 'active', day: 1, due: 6 };
    r = Gm.requests(G)[0];
    ok(r.item === 'bouquet' && r.kinds === 0 && r.status === 'sow' && r.beds === 3, 'a bouquet favour with nothing: grow three kinds');
    G.inv = { daisy: 1, tulip: 2, 'seed:rose': 1 };
    G.beds[0] = { f: 'rose', g: 0, wet: true, fert: null, dry: 0 };
    ok(Gm.requests(G)[0].status === 'growing', 'two kinds in stock and roses ready by the due day: enough');
    G.bouquets.push({ flowers: ['daisy', 'tulip', 'rose'], value: 50 });
    ok(Gm.requests(G)[0].status === 'ready', 'a bouquet arranged: ready');
    // the festival appears once announced, and goes after it
    G = fresh(24);
    ok(!Gm.requests(G).some((x) => x.id === 'festival'), 'no festival row before it is announced');
    G.quests.festival = { state: 'done', day: 20, due: 20 };
    ok(Gm.requests(G).some((x) => x.id === 'festival' && x.due === C.FESTIVAL_DAY), 'the festival row once Mayor Oakhart announces it');
    G.festival = { score: 1 };
    ok(!Gm.requests(G).some((x) => x.id === 'festival'), 'and none after the festival');
    // done favours drop off; soonest first
    G = fresh(25);
    G.quests.post = { state: 'active', day: 1, due: 9 };
    G.quests.mum = { state: 'active', day: 1, due: 6 };
    G.quests.nap = { state: 'done', day: 1, due: 4, done: 3 };
    ok(Gm.requests(G).map((x) => x.id).join() === 'mum,post', 'finished favours drop off, and the soonest comes first');
    // a whole bot game: the hint never throws, and every favour the bot accepts shows up while it is open
    G = fresh(26);
    const bot = Bt.makeBot({ skill: 1 });
    let shown = true;
    runUntil(G, bot, (H) => {
        if (H.mode === 'garden') {
            const ids = Gm.requests(H).map((x) => x.id);
            for (const [id, st] of Object.entries(H.quests)) if (st.state === 'active' && QUESTS[id].item && !ids.includes(id)) shown = false;
        }
        return H.day > C.FESTIVAL_DAY;
    });
    ok(shown && G.day > C.FESTIVAL_DAY, 'over a whole bot game, every open favour is listed each morning');
}

// ====================================================================== determinism
if (want('determinism')) {
    section('determinism');
    const play = (seed, days, roundTrip) => {
        let G = Gm.newGame(seed, 'Det');
        const bot = Bt.makeBot({ skill: 1, seed });
        const seenModes = new Set();
        for (let n = 0; n < 40000 && G.day <= days; n++) {
            if (roundTrip && n % 7 === 0) {
                seenModes.add(G.mode);
                const rngBefore = bot.rng.state();
                G = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
                bot.rng.setState(rngBefore);
            }
            if (!Bt.botStep(G, bot)) break;
            G.events.length = 0;
        }
        return { s: ser(G), modes: seenModes };
    };
    const a = play(42, 10, false), b = play(42, 10, false), c = play(42, 10, true), d = play(43, 10, false);
    ok(a.s === b.s, 'same seed, same game');
    ok(a.s === c.s, 'saving and loading every few moves changes nothing');
    ok(['scene', 'garden', 'shop', 'evening'].every((m) => c.modes.has(m)), 'round trips happened in every mode');
    ok(a.s !== d.s, 'a different seed is a different game');
    let threw = false;
    try { Gm.deserialize({ v: 2 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is refused');
}

// ====================================================================== bot
if (want('bot')) {
    section('bot');
    const N = +(process.env.SEEDS || 12);
    const rows = [];
    const avg = {};
    for (const skill of [1, 0.6, 0.3]) {
        const tiers = {}; let sc = 0, coins = 0, fr = 0, rep = 0, val = 0, q = 0, stuck = 0, scenes = 0, empty = 0;
        for (let seed = 1; seed <= N; seed++) {
            const G = Gm.newGame(seed, 'Bot');
            const bot = Bt.makeBot({ skill, seed });
            if (!runUntil(G, bot, (X) => X.festival && X.mode !== 'scene')) { stuck++; console.log(`  stuck: skill ${skill} seed ${seed} day ${G.day} mode ${G.mode}`); continue; }
            const F = G.festival;
            tiers[F.tier] = (tiers[F.tier] || 0) + 1;
            if (!F.value) empty++;
            sc += F.score; coins += G.coins; fr += F.friends; rep += G.rep; val += F.value; q += G.stats.quests;
            scenes += Object.keys(G.seen).filter((k) => /-\d$/.test(k)).length;
        }
        ok(stuck === 0, `skill ${skill}: the bot reaches the festival on all ${N} seeds`);
        avg[skill] = sc / N;
        rows.push({ skill, gold: tiers.gold || 0, silver: tiers.silver || 0, bronze: tiers.bronze || 0, rosette: tiers.rosette || 0,
            score: Math.round(sc / N), bouquet: Math.round(val / N), friends: +(fr / N).toFixed(1), rep: Math.round(rep / N), coins: Math.round(coins / N), quests: +(q / N).toFixed(1), scenes: +(scenes / N).toFixed(1), empty });
    }
    console.table(rows);
    const [r1, , r3] = rows;
    ok(r1.score >= 180, 'a careful player averages at least a silver ribbon');
    ok(r1.gold >= 1, 'a careful player can win gold');
    ok(r1.empty === 0, 'a careful player always brings a bouquet to the festival');
    ok(r1.gold < N, 'but gold is not automatic');
    ok(avg[1] > avg[0.3] + 20, 'skill matters: a careless player scores well below a careful one');
    ok(r3.rosette + r3.bronze >= 1, 'a careless player can finish low');
    ok(r1.quests >= 6, 'a careful player does most of the favours');
    ok(r1.scenes >= 4, 'a careful player sees several friendship scenes');
}

console.log(`\n${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
