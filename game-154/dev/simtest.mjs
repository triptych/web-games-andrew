/**
 * simtest.mjs — headless checks of Trinket Trove's simulation. No browser.
 *
 *   node game-154/dev/simtest.mjs            # everything
 *   ONLY=purity,catalog,rules node game-154/dev/simtest.mjs
 *   SEEDS=6 VERBOSE=1 node game-154/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/config.js never touch the DOM, storage, Math.random or the clock, and never
 *    import the view, UI, audio, input or storage.
 * 2. catalog: every item has a picture, ids and names are unique, every group can be filled, every
 *    find belongs to the groups it should.
 * 3. rules: opening, keep and sell, an open chest refusing another open, the satchel, group rewards paid once, ranks,
 *    upgrades and their effects, chest tiers and odds, focus, the lens, lucky opens, trade-ups and
 *    their climbing price, the store (buy, wanted, restock).
 * 4. story: Bixie's twelve chapters: data, goals of every kind, rewards, scenes watched, catching up
 *    an old save, and when the bot reaches each chapter.
 * 5. determinism: same seed and commands → same game; a save round trip mid-game plays on the same;
 *    unknown versions are rejected.
 * 6. bot: the bot plays long games on SEEDS seeds with invariants every command, the balance table
 *    is printed, and the pacing is asserted in bands.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 4);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const K = await import('../js/sim/data/catalog.js');
const S = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const types = (G) => G.events.map((e) => e.type);
const fresh = (seed = 1) => { const G = Gm.newGame(seed); G.events.length = 0; return G; };
/** Open until the pending find satisfies pred (new / duplicate / ...). */
function openUntil(G, pred, max = 5000) {
    for (let i = 0; i < max; i++) {
        if (G.pending) Gm.act(G, { t: 'sell' });
        Gm.act(G, { t: 'open' });
        if (pred(G.pending)) return true;
    }
    return false;
}

if (want('purity')) {
    section('purity');
    const files = ['js/config.js', ...fs.readdirSync(path.join(ROOT, 'js/sim')).filter((f) => f.endsWith('.js')).map((f) => 'js/sim/' + f),
        ...fs.readdirSync(path.join(ROOT, 'js/sim/data')).map((f) => 'js/sim/data/' + f)];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

if (want('catalog')) {
    section('catalog');
    ok(K.NB >= 300, `at least 300 items (${K.NB})`);
    ok(K.NU === K.NB * 6, 'every item comes in six finishes');
    const missing = K.ITEMS.filter((it) => !fs.existsSync(path.join(ROOT, 'art/items', it.id + '.webp')));
    ok(!missing.length, `every item has its picture (${missing.map((m) => m.id).join(', ') || 'all there'})`);
    ok(new Set(K.ITEMS.map((i) => i.name)).size === K.NB, 'item names are unique');
    ok(K.ITEMS.every((it) => K.KINDS[it.kind] && K.SIZES[it.size] && K.USES[it.use] && it.rarity >= 0 && it.rarity <= 4 && K.ORIGINS[it.game]), 'every item has a real kind, size, use, rarity and origin');
    for (let r = 0; r <= 4; r++) ok(K.BASES_BY_RARITY[r].length >= 10, `rarity ${K.RARITIES[r].name} has at least 10 items (${K.BASES_BY_RARITY[r].length})`);
    const games = new Set(K.ITEMS.map((i) => i.game));
    ok(games.size >= 16, `items come from ${games.size} games`);
    const counts = {};
    for (const g of K.GROUPS) counts[g.type] = (counts[g.type] || 0) + 1;
    ok(counts.kind === 12 && counts.size === 4 && counts.use === 9 && counts.spec === K.NB && counts.pal === 72 && counts.from === games.size,
        `group counts: ${JSON.stringify(counts)}`);
    ok(new Set(K.GROUPS.map((g) => g.id)).size === K.GROUPS.length, 'group ids are unique');
    ok(K.GROUPS.every((g) => g.slots.length > 0 && g.reward >= 10), 'every group has members and a reward');
    // a find belongs to exactly: its spectrum, its palette, its kind, size, use and origin
    let wrong = 0;
    for (let u = 0; u < K.NU; u += 7) if (K.GROUPS_OF_UID[u].length !== 6) wrong++;
    ok(!wrong, 'every find helps exactly six groups');
    const G = fresh();
    G.found.fill(1);
    ok(K.GROUPS.every((g, gi) => { const p = Gm.groupProgress(G, gi); return p.have === p.total; }), 'with everything found, every group is full');
    for (const t of Object.keys(K.GROUP_TYPES)) ok(counts[t] > 0, `group type ${t} exists`);
}

if (want('rules')) {
    section('rules');
    // opening
    let G = fresh(3);
    ok(G.coins === 0 && G.opens === 0 && !G.pending, 'a new game: no coins, no opens, nothing pending');
    ok(G.store.stock.length === C.STORE.slots && G.store.wanted.length === C.STORE.wanted, 'the store starts stocked with wanted items');
    Gm.act(G, { t: 'open' });
    ok(G.opens === 1 && G.pending && G.pending.isNew, 'opening gives a pending new find');
    ok(types(G).includes('open'), 'and emits open');
    const u0 = G.pending.uid;
    G.events.length = 0;
    Gm.act(G, { t: 'keep' });
    ok(G.found[u0] === 1 && !G.pending && Gm.hoardCount(G) === 0, 'keeping a new find pastes it into the book, not the satchel');
    ok(G.coins === Math.round(K.uidValue(u0) * C.NEW_FIND_BONUS), 'a new find pays its finder\'s bonus');
    ok(types(G).includes('keep'), 'and emits keep');

    // duplicates
    G = fresh(4);
    Gm.act(G, { t: 'open' });
    const first = G.pending.uid;
    Gm.act(G, { t: 'keep' });
    G.pending = { uid: first, isNew: false, lucky: false };
    Gm.act(G, { t: 'keep' });
    ok(G.hoard[first] === 1, 'keeping a duplicate puts it in the satchel');
    const coins0 = G.coins;
    G.pending = { uid: first, isNew: false, lucky: false };
    G.events.length = 0;
    Gm.act(G, { t: 'sell' });
    const sold = G.events.find((e) => e.type === 'sell');
    ok(sold && G.coins === coins0 + Gm.sellValue(G, first) && !G.pending, 'selling pays the sell value');
    // the satchel fills
    G = fresh(5);
    G.found[0] = 1;
    for (let i = 0; i < Gm.hoardCap(G); i++) { G.pending = { uid: 0, isNew: false }; Gm.act(G, { t: 'keep' }); }
    ok(Gm.hoardCount(G) === Gm.hoardCap(G), 'the satchel fills to its cap');
    G.pending = { uid: 0, isNew: false };
    G.events.length = 0;
    ok(!Gm.act(G, { t: 'keep' }) && G.pending && types(G).includes('full'), 'a full satchel refuses another duplicate and says so');
    Gm.act(G, { t: 'sellHoard', uid: 0 });
    ok(G.hoard[0] === Gm.hoardCap(G) - 1, 'selling one from the satchel makes room');
    const before = G.coins;
    Gm.act(G, { t: 'sellHoard', all: true });
    ok(Gm.hoardCount(G) === 0 && G.coins > before, 'Sell All empties the satchel for coins');
    // a new find is always kept even with a full satchel
    G = fresh(6);
    G.found[0] = 1; G.hoard = { 0: Gm.hoardCap(G) };
    G.pending = { uid: 6, isNew: true };
    ok(Gm.act(G, { t: 'keep' }) && G.found[6], 'a new find is kept even when the satchel is full');

    // an open chest can't be opened again: the find waiting in it must be kept or sold first
    G = fresh(7);
    Gm.act(G, { t: 'open' });
    const waiting = G.pending.uid, opens1 = G.opens, rng1 = G.rng.state();
    G.events.length = 0;
    ok(!Gm.act(G, { t: 'open' }), 'opening a chest that is already open is refused');
    ok(G.pending.uid === waiting && G.opens === opens1 && !G.found[waiting] && G.coins === 0 && G.rng.state() === rng1, 'and changes nothing: same find waiting, nothing kept, sold or drawn');
    ok(G.events.some((e) => e.type === 'deny' && e.why === 'pending'), 'it says why (a deny event)');
    Gm.act(G, { t: 'keep' });
    ok(Gm.act(G, { t: 'open' }) && G.opens === opens1 + 1, 'once the find is kept, the chest opens again');
    Gm.act(G, { t: 'sell' });
    ok(Gm.act(G, { t: 'open' }) && G.opens === opens1 + 2, 'and once one is sold');
    ok(!Gm.act(fresh(1), { t: 'keep' }) && !Gm.act(fresh(1), { t: 'sell' }), 'keep and sell do nothing without a find');

    // groups: a spectrum pays once
    G = fresh(8);
    const b = K.BY_ID['potion'].i;
    const gi = K.GROUP_BY_ID['spec:potion'];
    for (let c = 0; c < 5; c++) G.found[K.uidOf(b, c)] = 1;
    G.pending = { uid: K.uidOf(b, 5), isNew: true };
    const c1 = G.coins;
    Gm.act(G, { t: 'keep' });
    const setEv = G.events.filter((e) => e.type === 'set' && e.gi === gi);
    ok(G.done[gi] === 1 && setEv.length === 1, 'the sixth finish completes the spectrum');
    ok(G.coins === c1 + K.uidValue(K.uidOf(b, 5)) * 0 + Math.round(K.uidValue(K.uidOf(b, 5)) * C.NEW_FIND_BONUS) + setEv[0].reward +
        G.events.filter((e) => e.type === 'set' && e.gi !== gi).reduce((a, e) => a + e.reward, 0), 'and pays its reward');
    G.events.length = 0;
    G.pending = { uid: K.uidOf(b, 5), isNew: false };
    Gm.act(G, { t: 'keep' });
    ok(!G.events.some((e) => e.type === 'set'), 'a completed group never pays twice');
    // a kind group fills from any finish
    G = fresh(9);
    const gems = K.BASES_BY_KIND.gem;
    gems.forEach((bb, j) => { G.found[K.uidOf(bb, j % 6)] = 1; });
    G.found[K.uidOf(gems[0], 0)] = 0; G.found[K.uidOf(gems[0], 1)] = 0; G.found[K.uidOf(gems[0], 2)] = 0;
    G.found[K.uidOf(gems[0], 3)] = 0; G.found[K.uidOf(gems[0], 4)] = 0; G.found[K.uidOf(gems[0], 5)] = 0;
    G.pending = { uid: K.uidOf(gems[0], 3), isNew: true };
    Gm.act(G, { t: 'keep' });
    ok(G.done[K.GROUP_BY_ID['kind:gem']] === 1, 'a kind group fills with each item in any finish');
    // the ending
    // a state where everything but uid 0 was found, and every group without uid 0 is done
    G = fresh(10);
    G.found.fill(1);
    G.found[0] = 0;
    K.GROUPS.forEach((g, i) => { if (!K.GROUPS_OF_UID[0].includes(i)) G.done[i] = 1; });
    G.pending = { uid: 0, isNew: true };
    Gm.act(G, { t: 'keep' });
    ok(G.events.filter((e) => e.type === 'set').length === 6, 'the last find completes its six groups');
    ok(G.events.some((e) => e.type === 'rank') && G.rank === C.RANKS.length - 1, 'completing groups raises the curator rank, here to the top');
    ok(G.ended === 1 && G.events.some((e) => e.type === 'curator'), 'filling every kind, size, use and souvenir set is the ending');
    G = fresh(10);
    K.GROUPS.forEach((g, i) => { if (g.type !== 'spec') G.done[i] = 1; });
    G.found.fill(1); G.found[0] = 0;
    G.pending = { uid: 0, isNew: true };
    Gm.act(G, { t: 'keep' });
    ok(G.ended === 1, 'the ending needs only the broad sets, not every spectrum');

    // upgrades
    G = fresh(11);
    ok(!Gm.act(G, { t: 'upgrade', id: 'luck' }) && G.events.some((e) => e.type === 'deny' && e.why === 'coins'), 'an upgrade you can\'t afford is refused');
    G.coins = 1e9;
    for (let i = 0; i < 5; i++) Gm.act(G, { t: 'upgrade', id: 'satchel' });
    ok(G.up.satchel === 5 && Gm.hoardCap(G) === C.HOARD.base + 5 * C.HOARD.perLevel, 'the satchel grows per level');
    ok(!Gm.act(G, { t: 'upgrade', id: 'satchel' }), 'an upgrade stops at its max');
    Gm.act(G, { t: 'upgrade', id: 'appraiser' });
    ok(Gm.sellValue(G, 0) === Math.max(1, Math.round(K.uidValue(0) * 1.1 * (Gm.isWanted(G, 0) ? 3 : 1))), "the Appraiser's Eye raises sell prices");
    ok(C.upgradeCost('luck', 1) > C.upgradeCost('luck', 0), 'each level costs more');
    // chest tiers
    G = fresh(12);
    ok(!Gm.act(G, { t: 'chest' }), 'the next chest costs coins');
    G.coins = C.CHESTS[1].cost;
    ok(Gm.act(G, { t: 'chest' }) && G.tier === 1 && G.coins === 0, 'buying the Iron chest');
    ok(Gm.rarityOdds(5)[4] > Gm.rarityOdds(0)[4] * 10, 'a better chest makes legendaries far likelier');
    const tally = (G, n) => { const r = [0, 0, 0, 0, 0], c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const u = Gm.draw(G); r[K.ITEMS[K.baseOf(u)].rarity]++; c[K.colorOf(u)]++; } return { r, c }; };
    const lo = tally(fresh(13), 20000);
    const hiG = fresh(13); hiG.tier = 5; hiG.up.luck = 5;
    const hi = tally(hiG, 20000);
    ok(hi.r[4] > lo.r[4] * 10, `measured: legendaries ${lo.r[4]} → ${hi.r[4]} in 20000 draws`);
    ok(hi.c[5] > lo.c[5] * 4 && hi.c[4] > lo.c[4] * 2, `measured: prismatic ${lo.c[5]} → ${hi.c[5]}, gilded ${lo.c[4]} → ${hi.c[4]}`);
    // focus
    G = fresh(14);
    ok(!Gm.act(G, { t: 'focus', kind: 'toy' }), 'focus is locked on the first chest');
    G.tier = 1;
    ok(Gm.act(G, { t: 'focus', kind: 'toy' }) && G.focus === 'toy', 'focus can be set from the Iron chest');
    const toys = (G) => { let n = 0; for (let i = 0; i < 6000; i++) if (K.ITEMS[K.baseOf(Gm.draw(G))].kind === 'toy') n++; return n; };
    const plain = fresh(14); plain.tier = 1;
    const nf = toys(plain), wf = toys(G);
    ok(wf > nf * 2, `focus on toys: ${nf} → ${wf} toys in 6000 draws`);
    Gm.act(G, { t: 'focus', kind: null });
    ok(G.focus === null, 'focus can be cleared');
    // the Seeker's Lens
    const dupRate = (lens) => { const G = fresh(15); G.up.seeker = lens; for (let i = 0; i < 1500; i++) G.found[K.uidOf(K.BASES_BY_RARITY[0][i % K.BASES_BY_RARITY[0].length], 0)] = 1; let d = 0; for (let i = 0; i < 5000; i++) if (G.found[Gm.draw(G)]) d++; return d; };
    const d0 = dupRate(0), d5 = dupRate(5);
    ok(d5 < d0 * 0.75, `the Seeker's Lens cuts duplicates: ${d0} → ${d5} in 5000 draws`);
    // lucky opens
    G = fresh(16);
    let lucky = 0, luckyLow = 0;
    for (let i = 0; i < C.LUCKY.every * 8; i++) {
        if (G.pending) Gm.act(G, { t: 'sell' });
        Gm.act(G, { t: 'open' });
        if (G.pending.lucky) { lucky++; if (K.ITEMS[K.baseOf(G.pending.uid)].rarity < C.LUCKY.minRarity) luckyLow++; }
    }
    ok(lucky === 8 && !luckyLow, `every ${C.LUCKY.every}th open is lucky and at least rare (${lucky} lucky)`);
    // trade-ups
    G = fresh(17);
    const potions = K.BASES_BY_KIND.potion;
    G.found[K.uidOf(potions[0], 0)] = 1;
    G.hoard = { [K.uidOf(potions[0], 0)]: 3 };
    ok(!Gm.act(G, { t: 'tradeup', kind: 'potion' }), `a trade-up needs ${Gm.tradeupPrice(G, 'potion')} duplicates of the kind`);
    G.hoard[K.uidOf(potions[0], 0)] = 5;
    const foundBefore = Gm.foundCount(G);
    G.events.length = 0;
    ok(Gm.act(G, { t: 'tradeup', kind: 'potion' }), 'a trade-up with enough duplicates works');
    const tu = G.events.find((e) => e.type === 'tradeup');
    ok(tu && K.ITEMS[K.baseOf(tu.uid)].kind === 'potion' && Gm.foundCount(G) === foundBefore + 1 && G.hoard[K.uidOf(potions[0], 0)] === 1,
        'it uses the duplicates and pastes a new find of that kind');
    ok(C.tradeupCost(0.9) > C.tradeupCost(0.1) + 8, 'the trade-up price climbs as the kind fills');
    G.found.fill(1);
    for (const bb of potions) for (let c = 0; c < 6; c++) G.found[K.uidOf(bb, c)] = 1;
    G.hoard = { [K.uidOf(potions[0], 0)]: 40 };
    ok(!Gm.act(G, { t: 'tradeup', kind: 'potion' }), 'a finished kind cannot be traded up');
    // the store
    G = fresh(18);
    G.coins = 1e6;
    const s0 = G.store.stock[0];
    const newAtStore = !G.found[s0.uid];
    ok(Gm.act(G, { t: 'buy', slot: 0 }) && G.store.stock[0].sold === 1 && G.coins === 1e6 - s0.price, 'buying from the store');
    ok(!newAtStore || G.found[s0.uid] === 1, 'a new store item is pasted into the book');
    ok(!Gm.act(G, { t: 'buy', slot: 0 }), 'a sold slot cannot be bought twice');
    ok(G.store.stock.every((s) => s.price >= K.uidValue(s.uid) * 2), 'the store sells above the sell price');
    const wb = G.store.wanted[0];
    G.found[K.uidOf(wb, 0)] = 1;
    G.pending = { uid: K.uidOf(wb, 0), isNew: false };
    const cw = G.coins;
    G.events.length = 0;
    Gm.act(G, { t: 'sell' });
    ok(G.coins - cw === Math.round(K.uidValue(K.uidOf(wb, 0)) * C.STORE.wantedMult) && !G.store.wanted.includes(wb), 'a wanted item sells for triple and comes off the list');
    const next = G.store.next;
    const stockIds = G.store.stock.map((s) => s.uid).join();
    ok(Gm.act(G, { t: 'restock' }) && G.store.stock.map((s) => s.uid).join() !== stockIds, 'paying restocks the store');
    G = fresh(19);
    for (let i = 0; i < C.STORE.every; i++) { if (G.pending) Gm.act(G, { t: 'sell' }); Gm.act(G, { t: 'open' }); }
    ok(G.events.some((e) => e.type === 'restock' && !e.paid) && G.store.next === C.STORE.every * 2, `the store restocks itself every ${C.STORE.every} opens`);
    ok(!Gm.act(fresh(1), { t: 'nonsense' }), 'an unknown command does nothing');
    void next;
}

if (want('story')) {
    section('story');
    const MOODS = { bixie: ['happy', 'excited', 'determined', 'worried', 'proud', 'crowned'], queen: ['kind', 'stern'], vex: ['smug', 'sulky'], opaline: [''], narrator: [''] };
    ok(S.STORY.length === 12 && S.LAST === 11, 'twelve chapters');
    ok(S.STORY.every((c) => c.lines.length >= 3 && c.lines.every(([who, mood, text]) => S.CAST[who] && MOODS[who].includes(mood) && text.length > 5 && text.length < 160)),
        'every line has a known speaker, a mood that has a picture, and fits the box');
    ok(S.STORY.slice(0, -1).every((c) => c.goal && c.goalText && c.reward > 0) && !S.STORY[S.LAST].goal, 'every chapter but the last has a goal and a reward');
    ok(S.STORY.filter((c) => c.cg).length === 1 && S.STORY[S.LAST].cg === 'coronation', 'the coronation is the last scene');
    ok(new Set(S.STORY.map((c) => c.id)).size === S.STORY.length, 'chapter ids are unique');
    const goalTypes = new Set(S.STORY.filter((c) => c.goal).map((c) => c.goal.t));
    ok(['found', 'tier', 'bases', 'finishes', 'sets', 'kindSet', 'fromSets', 'broad'].every((t) => goalTypes.has(t)), 'every goal type is used');

    let G = fresh(30);
    ok(G.chapter === 0 && G.scene === 0, 'a new game starts at the prologue, unwatched');
    ok(Gm.act(G, { t: 'scene' }) && G.scene === 1, 'watching the prologue');
    ok(!Gm.act(G, { t: 'scene' }) && G.scene === 1, 'no scene can be watched before its chapter begins');
    for (let u = 0; u < 9; u++) G.found[u * 6] = 1;
    Gm.act(G, { t: 'sellHoard', all: true });
    ok(G.chapter === 0, 'nine finds is not yet ten');
    G.pending = { uid: 9 * 6, isNew: true };
    const c0 = G.coins;
    G.events.length = 0;
    Gm.act(G, { t: 'keep' });
    const chEv = G.events.find((e) => e.type === 'chapter');
    ok(G.chapter === 1 && chEv && chEv.ch === 1 && G.coins === c0 + S.STORY[0].reward + Math.round(K.uidValue(9 * 6)), 'the tenth find begins chapter 2 and pays the prologue reward');
    ok(Gm.act(G, { t: 'scene' }) && G.scene === 2, "chapter 2's scene can be watched");
    // goals of each kind
    G = fresh(31);
    const goal = (t, n) => Gm.storyGoal(G, { t, n });
    G.tier = 2;
    ok(goal('tier', 3).have === 2 && goal('tier', 3).need === 3, 'tier goal');
    G.found[K.uidOf(5, 0)] = 1; G.found[K.uidOf(5, 3)] = 1; G.found[K.uidOf(6, 1)] = 1;
    ok(goal('bases', 60).have === 2 && goal('found', 10).have === 3, 'bases count items in any finish; found counts finds');
    ok(goal('finishes').have === 0, 'no Gilded or Prismatic yet');
    G.found[K.uidOf(7, 4)] = 1;
    ok(goal('finishes').have === 1, 'a Gilded find is half of it');
    G.found[K.uidOf(8, 5)] = 1;
    ok(goal('finishes').have === 2, 'and a Prismatic the other half');
    G.done[K.GROUP_BY_ID['spec:potion']] = 1;
    ok(goal('sets', 1).have === 1 && goal('kindSet').have === 0 && goal('broad', 42).have === 0, 'a spectrum is a set but not a kind or a big set');
    G.done[K.GROUP_BY_ID['kind:toy']] = 1; G.done[K.GROUP_BY_ID['from:game-002']] = 1; G.done[K.GROUP_BY_ID['size:t']] = 1;
    ok(goal('kindSet').have === 1 && goal('fromSets', 8).have === 1 && goal('broad', 42).have === 3, 'kind, souvenir and big-set goals');
    // chapters cascade, in order, when several goals are already met
    G = fresh(32);
    G.found.fill(1);
    K.GROUPS.forEach((g, i) => { G.done[i] = 1; });
    G.tier = 5;
    G.events.length = 0;
    Gm.act(G, { t: 'sellHoard', all: true });
    const chs = G.events.filter((e) => e.type === 'chapter').map((e) => e.ch);
    ok(G.chapter === S.LAST && chs.join() === '1,2,3,4,5,6,7,8,9,10,11', 'met goals cascade through every chapter in order');
    ok(!Gm.act(G, { t: 'nonsense' }) && G.chapter === S.LAST, 'the last chapter has no goal and stays');
    // an old save (from before the story) loads and catches up
    const old = Gm.serialize(G);
    delete old.chapter; delete old.scene;
    const g2 = Gm.deserialize(JSON.parse(JSON.stringify(old)));
    ok(g2.chapter === 0 && g2.scene === 0, 'a save without the story starts it at the prologue');
    Gm.act(g2, { t: 'sellHoard', all: true });
    ok(g2.chapter === S.LAST, 'and catches up on the next command');

    // when the bot reaches each chapter
    const at = { 1: [], 0.5: [] };
    for (const skill of [1, 0.5]) {
        for (let s = 1; s <= SEEDS; s++) {
            const G = Gm.newGame(s * 31), bot = Bt.makeBot({ skill, seed: s });
            const reached = [];
            let order = true;
            for (let i = 0; i < 40000 && G.opens < 9000 && G.chapter < S.LAST; i++) {
                const ch = G.chapter;
                Gm.act(G, Bt.botCommand(G, bot));
                G.events.length = 0;
                if (G.chapter !== ch) { for (let c = ch + 1; c <= G.chapter; c++) reached[c] = G.opens; if (G.chapter < ch) order = false; }
            }
            ok(order && G.chapter === S.LAST, `skill ${skill} seed ${s}: the bot finishes the story (crowned at ${reached[S.LAST] ?? 'never'} opens)`);
            at[skill].push(reached);
        }
    }
    const avg = (skill, c) => Math.round(at[skill].reduce((a, r) => a + (r[c] ?? 99999), 0) / SEEDS);
    console.log('  chapter                         skill 1   skill 0.5   (opens when it begins)');
    for (let c = 1; c <= S.LAST; c++) console.log(`  ${String(c + 1).padStart(2)} ${S.STORY[c].title.padEnd(28)} ${String(avg(1, c)).padStart(7)} ${String(avg(0.5, c)).padStart(11)}`);
    ok(avg(1, 1) <= 30, 'chapter 2 begins within the first minute or two of tapping');
    ok(avg(1, 2) < 120, 'Vex turns up early');
    for (let c = 2; c <= S.LAST; c++) ok(avg(1, c) > avg(1, c - 1), `chapter ${c + 1} comes after chapter ${c}`);
    ok(avg(1, S.LAST) > 1200 && avg(1, S.LAST) < 5000, `the coronation is a long goal (≈${avg(1, S.LAST)} opens)`);
    ok(avg(0.5, S.LAST) > avg(1, S.LAST), 'a casual player is crowned later');
}

if (want('determinism')) {
    section('determinism');
    const play = (seed, n) => { const G = Gm.newGame(seed); const b = Bt.makeBot({ seed }); for (let i = 0; i < n; i++) { Gm.act(G, Bt.botCommand(G, b)); G.events.length = 0; } return { G, b }; };
    const a = play(42, 3000).G, b = play(42, 3000).G;
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'same seed and commands, same game');
    ok(JSON.stringify(Gm.serialize(play(43, 500).G)) !== JSON.stringify(Gm.serialize(play(42, 500).G)), 'different seeds differ');
    const { G, b: bot } = play(7, 1500);
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    const bot2 = JSON.parse(JSON.stringify({ skill: bot.skill, lastFocus: bot.lastFocus }));
    const b1 = { ...bot }, b2 = { ...bot2, rng: bot.rng };
    for (let i = 0; i < 1500; i++) { Gm.act(G, Bt.botCommand(G, b1)); Gm.act(copy, Bt.botCommand(copy, b2)); G.events.length = 0; copy.events.length = 0; }
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip plays on identically');
    const s = JSON.stringify(Gm.serialize(G));
    ok(s.length < 12000, `a save is small (${s.length} bytes)`);
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
    threw = false;
    try { Gm.deserialize({ v: 1, found: 5 }); } catch { threw = true; }
    ok(threw, 'a malformed save is rejected');
    // a save from a smaller catalogue still loads
    const small = Gm.serialize(Gm.newGame(1));
    small.found = '1'.repeat(30);
    small.done = ['kind:gem', 'no-such-group'];
    const g2 = Gm.deserialize(small);
    ok(g2.found.length === K.NU && g2.found[29] === 1 && g2.found[30] === 0 && g2.done[K.GROUP_BY_ID['kind:gem']] === 1, 'a save from a smaller catalogue loads and keeps what it had');
}

if (want('bot')) {
    section('bot');
    const MARKS = [50, 250, 1000, 2500, 5000, 10000];
    const OPENS = 10000;
    const table = {};
    const tierAt = { 1: [], 0.5: [] };
    for (const skill of [1, 0.5]) {
        for (let s = 1; s <= SEEDS; s++) {
            const G = Gm.newGame(s * 977), bot = Bt.makeBot({ skill, seed: s });
            let bad = null, cmds = 0, stuck = 0;
            const tiers = [];
            while (G.opens < OPENS && cmds < OPENS * 5) {
                const cmd = Bt.botCommand(G, bot);
                const o = G.opens, t0 = G.tier;
                Gm.act(G, cmd); cmds++;
                G.events.length = 0;
                if (G.opens === o) { if (++stuck > 200) { bad = `stuck on ${JSON.stringify(cmd)}`; break; } } else stuck = 0;
                if (G.tier > t0) tiers[G.tier] = G.opens;
                if (!Number.isFinite(G.coins) || G.coins < 0) bad = `coins ${G.coins}`;
                else if (Gm.hoardCount(G) > Gm.hoardCap(G)) bad = 'satchel over its cap';
                else if (G.found.some((f) => f !== 0 && f !== 1)) bad = 'found has a bad value';
                if (bad) break;
                if (cmd.t === 'open' && MARKS.includes(G.opens)) {
                    const row = (table[`${skill}:${G.opens}`] ||= { finds: 0, items: 0, groups: 0, broad: 0, tier: 0 });
                    let bf = 0; for (let x = 0; x < K.NB; x++) if (Gm.baseFound(G, x)) bf++;
                    row.finds += Gm.foundCount(G) / K.NU / SEEDS;
                    row.items += bf / K.NB / SEEDS;
                    row.groups += G.done.reduce((a, d) => a + d, 0) / SEEDS;
                    row.broad += K.GROUPS.filter((g, i) => G.done[i] && ['kind', 'size', 'use', 'from'].includes(g.type)).length / SEEDS;
                    row.tier += G.tier / SEEDS;
                }
            }
            ok(!bad, `skill ${skill} seed ${s}: ${bad || 'invariants hold over ' + cmds + ' commands'}`);
            tierAt[skill].push(tiers);
        }
    }
    console.log('  skill  opens   finds%  items%  groups  broad/42  tier');
    for (const skill of [1, 0.5]) for (const m of MARKS) {
        const r = table[`${skill}:${m}`];
        if (r) console.log(`  ${String(skill).padEnd(6)} ${String(m).padEnd(7)} ${(r.finds * 100).toFixed(1).padStart(5)}  ${(r.items * 100).toFixed(1).padStart(6)}  ${r.groups.toFixed(1).padStart(6)}  ${r.broad.toFixed(1).padStart(7)}  ${r.tier.toFixed(1).padStart(4)}`);
    }
    const avgTier = (skill, t) => tierAt[skill].reduce((a, x) => a + (x[t] ?? 99999), 0) / SEEDS;
    for (let t = 1; t < C.CHESTS.length; t++) console.log(`  ${C.CHESTS[t].name.padEnd(22)} at opens: skill 1 ≈ ${Math.round(avgTier(1, t))}, skill 0.5 ≈ ${Math.round(avgTier(0.5, t))}`);
    const r = (k) => table[k];
    // pacing bands: the design in game-plan.md § Balance
    ok(avgTier(1, 1) >= 10 && avgTier(1, 1) <= 80, `the first chest upgrade comes early (≈${Math.round(avgTier(1, 1))} opens)`);
    ok(avgTier(1, 5) >= 2500 && avgTier(1, 5) <= 8000, `the Starfall chest is a long goal (≈${Math.round(avgTier(1, 5))} opens)`);
    ok(avgTier(0.5, 5) > avgTier(1, 5), 'the casual player reaches the top chest later');
    ok(r('1:250').items > 0.35 && r('1:250').items < 0.7, 'after 250 opens a good player has seen about half the items');
    ok(r('1:1000').broad >= 3 && r('1:1000').broad < 42, 'big sets start falling around 1000 opens, but not all of them');
    ok(r('1:5000').broad === 42, 'by 5000 opens a good player has every kind, size, use and souvenir set');
    ok(r('1:10000').finds > 0.85 && r('1:10000').finds < 0.995, 'at 10000 opens a few rare finishes are still missing: a long tail');
    ok(r('1:2500').finds > r('0.5:2500').finds, 'a good player collects faster than a casual one');
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
