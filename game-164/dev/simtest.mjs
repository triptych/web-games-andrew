/**
 * simtest.mjs — headless checks of StoryCrafter's simulation and content. No browser.
 *
 *   node game-164/dev/simtest.mjs
 *   ONLY=purity,content,rules node game-164/dev/simtest.mjs
 *   VERBOSE=1 node game-164/dev/simtest.mjs
 *
 * purity       js/sim, js/rng.js and js/config.js never touch the DOM, storage, Math.random or the clock.
 * content      every tag is in the vocabulary and used, every id a tale names exists, every condition parses,
 *              every slot can be filled, every tale's text has no stray {tokens}.
 * rules        placing (kinds, moving, unfound stickers), playing (crafts, quests, rewards, sparks, villages,
 *              pages), travel gates, the first tale's endings (the princess really can marry the horse).
 * determinism  a save round trip mid-game plays on identically; an unknown save version is rejected.
 * path         the bot finishes the whole game on MAIN quests only, from the starting stickers: every main quest
 *              is solvable when its village opens, and the last tale wins. Prints the order and the sparks curve.
 * reach        with everything a player can do, every Element in the kingdom can be got, and every quest done.
 * endings      every tale has at least 4 reachable endings, and every story variant (each line of text) can be told.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);

const EL = await import('../js/sim/data/elements.js');
const TL = await import('../js/sim/data/tales.js');
const ST = await import('../js/sim/story.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const BK = await import('../js/sim/data/books.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const drain = (G) => G.events.splice(0);

// ------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const dir = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => d + '/' + f);
    const files = ['js/rng.js', 'js/config.js', ...dir('js/sim'), ...dir('js/sim/data')];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|Math\.random|localStorage|performance\.now|Date\.now|requestAnimationFrame/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ content
if (want('content')) {
    section('content');
    const tags = new Set(EL.TAGS);
    const usedTags = new Set();
    const ids = new Set();
    for (const e of EL.ELEMENTS) {
        ok(!ids.has(e.id), `element id ${e.id} is unique`);
        ids.add(e.id);
        ok(['person', 'beast', 'thing', 'place', 'magic'].includes(e.tags[0]), `${e.id} starts with a kind`);
        for (const t of e.tags) { ok(tags.has(t), `${e.id}: tag "${t}" is in TAGS`); usedTags.add(t); }
        ok(e.art && e.art.length > 15, `${e.id} has an art description`);
    }
    usedTags.add('being');
    const condTags = new Set();
    const known = (id, where) => ok(EL.BY_ID[id], `${where}: "${id}" is an element`);
    for (const id of TL.START.found) known(id, 'START');
    for (const v of TL.VILLAGES) { v.gifts.forEach((g) => known(g, `village ${v.id}`)); v.tales.forEach((t) => ok(TL.TALE_BY_ID[t], `village ${v.id}: tale ${t} exists`)); }
    const qids = new Set();
    for (const T of TL.TALES) {
        ok(TL.VILLAGE_BY_ID[T.village], `${T.id}: village exists`);
        ok(T.slots.length >= 2, `${T.id} has at least two slots`);
        const keys = new Set(T.slots.map((s) => s.k));
        const check = (src, where) => {
            if (!src) return;
            let as;
            try { as = ST.atoms(src); } catch (err) { ok(false, `${T.id} ${where}: ${err.message}`); return; }
            for (const a of as) {
                if (a.s) ok(keys.has(a.s), `${T.id} ${where}: slot ${a.s} exists in "${src}"`);
                if (a.k === 'tag') { ok(tags.has(a.v), `${T.id} ${where}: tag ${a.v} exists`); condTags.add(a.v); }
                if (a.k === 'id' || a.k === 'made') known(a.v, `${T.id} ${where}`);
            }
        };
        T.beats.forEach((beat, bi) => beat.forEach((v, vi) => {
            check(v.if, `beat ${bi}.${vi}`);
            const tok = (v.say || '').match(/\{([^}]*)\}/g) || [];
            for (const t of tok) ok(/^\{([A-Z](\.(says|name))?|made)\}$/.test(t) && (t === '{made}' || keys.has(t[1])), `${T.id} beat ${bi}.${vi}: token ${t} is valid`);
            if (v.morph) ok(keys.has(v.morph), `${T.id} beat ${bi}.${vi}: morph slot exists`);
            if (v.make && typeof v.make === 'string') v.make.split(' ').forEach((m) => known(m, `${T.id} make`));
            if (v.make && typeof v.make === 'object') { ok(keys.has(v.make.of), `${T.id}: make.of slot`); Object.values(v.make.map).filter(Boolean).forEach((m) => known(m, `${T.id} make map`)); Object.keys(v.make.map).forEach((k) => { if (k[0] === '.') ok(tags.has(k.slice(1)), `${T.id}: map tag ${k}`); else if (k !== '*') known(k, `${T.id} map key`); }); }
        }));
        for (const q of T.quests) {
            ok(!qids.has(q.id), `quest id ${q.id} is unique`); qids.add(q.id);
            check(q.need, `quest ${q.id}`);
            q.give.forEach((g) => known(g, `quest ${q.id}`));
            q.pages.forEach((p) => ok(TL.TALE_BY_ID[p], `quest ${q.id}: page ${p} exists`));
        }
        ok(T.quests.some((q) => q.main) || T.free, `${T.id} has a main quest`);
        // each slot can be filled by something in the kingdom
        for (const s of T.slots) ok(EL.ELEMENTS.some((e) => ST.fits(s, e)), `${T.id} slot ${s.k} can be filled`);
    }
    const unusedTags = EL.TAGS.filter((t) => !usedTags.has(t));
    ok(!unusedTags.length, `every tag is on some element (unused: ${unusedTags.join(' ') || 'none'})`);
    for (const B of BK.BOOKS) {
        const wins = TL.QUESTS.filter((q) => q.win && q.book === B.id);
        ok(wins.length === 1 && wins[0].id === B.win, `${B.id}: its win quest ${B.win} is the one winning quest in the book`);
        ok(B.needs.every((n) => BK.BOOK_BY_ID[n]), `${B.id}: the books it needs exist`);
        ok(TL.VILLAGES.some((v) => v.book === B.id && v.need === 0), `${B.id}: has a place open from the start`);
    }
    const per = BK.BOOKS.map((B) => `${B.short} ${TL.TALES.filter((t) => t.book === B.id).length}/${EL.ELEMENTS.filter((e) => e.book === B.id).length}`).join(', ');
    console.log(`  ${EL.ELEMENTS.length} elements · ${TL.TALES.length} tales · ${TL.QUESTS.length} quests (${TL.QUESTS.filter((q) => q.main).length} main) · ${condTags.size} tags tested by tales`);
    console.log(`  tales/stickers per book: ${per}`);
}

// ------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    let G = Gm.newGame(1);
    ok(G.pages.length === 1 && G.pages[0] === 'wedding', 'the book starts with one page: The Wedding');
    ok(Gm.foundList(G).length === TL.START.found.length, 'and the starting stickers');
    ok(!Gm.act(G, { t: 'place', tale: 'wedding', slot: 'A', el: 'dragon' }), 'an unfound sticker cannot be placed');
    ok(!Gm.act(G, { t: 'place', tale: 'spell', slot: 'A', el: 'prince' }), 'a page not in the book cannot be used');
    ok(!Gm.act(G, { t: 'place', tale: 'wedding', slot: 'A', el: 'transformation' }), 'magic does not fit a "being" slot');
    ok(drain(G).filter((e) => e.type === 'nope').length === 3, 'each refusal says why');
    ok(!Gm.act(G, { t: 'play', tale: 'wedding' }), 'an unfilled page cannot be played');
    Gm.act(G, { t: 'place', tale: 'wedding', slot: 'A', el: 'princess' });
    Gm.act(G, { t: 'place', tale: 'wedding', slot: 'B', el: 'horse' });
    Gm.act(G, { t: 'play', tale: 'wedding' });
    ok(G.last.end === 'odd' && /horse/.test(G.last.scenes.map((s) => s.say).join(' ')), 'the princess marries the horse');
    ok(G.done['wed-horse'] && !G.done['wed-royal'], 'which is a secret ending, not the main quest');
    ok(Gm.has(G, 'cake'), 'and a wedding crafts the wedding cake');
    ok(Gm.has(G, 'donkey') && Gm.has(G, 'ring'), 'the secret ending gives its stickers');
    ok(G.sparks === 0, 'secret endings give no spark');
    Gm.act(G, { t: 'place', tale: 'wedding', slot: 'B', el: 'princess' });
    ok(!G.placed.wedding.A && G.placed.wedding.B === 'princess', 'placing a sticker already on the page moves it');
    Gm.act(G, { t: 'place', tale: 'wedding', slot: 'A', el: 'prince' });
    drain(G);
    Gm.act(G, { t: 'play', tale: 'wedding' });
    const ev = drain(G);
    ok(G.done['wed-royal'] && G.sparks === 1, 'the prince marries the princess: main quest done, one spark');
    ok(ev.some((e) => e.type === 'page' && e.tale === 'spell') && G.pages.includes('woods'), 'and two new pages appear');
    ok(Gm.has(G, 'heir') && ev.some((e) => e.type === 'crafted' && e.el === 'heir'), 'a royal wedding crafts a little heir');
    ok(ev.some((e) => e.type === 'told') && ev.findIndex((e) => e.type === 'told') < ev.findIndex((e) => e.type === 'quest'), 'told comes before quest');
    Gm.act(G, { t: 'play', tale: 'wedding' });
    ok(G.sparks === 1 && !drain(G).some((e) => e.type === 'quest'), 'a quest is only done once');
    ok(!Gm.act(G, { t: 'travel', to: 'moss' }), 'Mossbrook is lost in the grey at 1 spark');
    G.done['spell-frog'] = G.done['woods-wolf'] = G.done['pigs-firm'] = true;
    ok(Gm.bookSparks(G, 'kingdom') === 4, 'sparks are counted per book, from the main quests done');
    ok(Gm.act(G, { t: 'travel', to: 'moss' }) && G.pages.includes('sleeping') && Gm.has(G, 'fairy'), 'at 3 sparks Mossbrook opens: its tales and gifts');
    const n = G.pages.length;
    Gm.act(G, { t: 'travel', to: 'thimble' }); Gm.act(G, { t: 'travel', to: 'moss' });
    ok(G.pages.length === n, 'a second visit gives nothing more');
    ok(!Gm.act(G, { t: 'openbox' }), 'the whole sticker box is free play only');
    ok(!Gm.act(G, { t: 'travel', to: 'dock' }), 'the other books stay shut until the kingdom\'s last tale is told');

    // books: finishing the kingdom opens the three genre books; finishing those opens the Multiverse
    G = Gm.newGame(3);
    for (const q of TL.QUESTS) if (q.book === 'kingdom' && q.main && !q.win) G.done[q.id] = true;
    G.pages.push('finale');
    for (const id of ['prince', 'pegasus', 'magicsword', 'wish']) G.found[id] ||= 99;
    drain(G);
    for (const [k, el] of Object.entries({ H: 'prince', S: 'pegasus', T: 'magicsword', M: 'wish' })) Gm.act(G, { t: 'place', tale: 'finale', slot: k, el });
    Gm.act(G, { t: 'play', tale: 'finale' });
    let evs = drain(G);
    ok(G.done.finale && G.free && !G.won, 'the kingdom\'s last tale is free play, not the end of the library');
    ok(evs.some((e) => e.type === 'bookdone' && e.book === 'kingdom'), 'and says the book is finished');
    ok(['stars', 'monsters', 'pirates'].every((b) => evs.some((e) => e.type === 'book' && e.book === b)) && !evs.some((e) => e.type === 'book' && e.book === 'multiverse'), 'the three genre books open, the Multiverse does not');
    ok(evs.some((e) => e.type === 'village' && e.village === 'dock'), 'and each new book\'s first place opens');
    ok(Gm.act(G, { t: 'travel', to: 'dock' }) && Gm.has(G, 'robot') && G.pages.includes('st-launch'), 'Moonbase Dock gives its stickers and tales');
    ok(!Gm.act(G, { t: 'travel', to: 'rusty' }), 'the Rusty Planet waits for 3 of the Starlight Voyages\' own sparks');
    Gm.act(G, { t: 'openbox' });
    ok(Gm.has(G, 'snowqueen') && !Gm.has(G, 'newstar'), 'the sticker box gives every sticker of finished books only');
    for (const b of ['stars', 'monsters', 'pirates']) G.done[BK.BOOK_BY_ID[b].win] = true;
    ok(Gm.bookOpen(G, 'multiverse') && Gm.villageOpen(G, 'crossroads') && !Gm.villageOpen(G, 'nexus'), 'with all three finished, the Multiverse opens at its first place');
    // an old one-book save loads: its win is free play now
    const v1 = { ...Gm.serialize(Gm.newGame(4)), v: 1, won: true, free: true };
    v1.done = { finale: true };
    const L = Gm.deserialize(v1);
    ok(L.v === 2 && L.free && !L.won && Gm.bookOpen(L, 'stars'), 'a version 1 save loads as free play with the new books open');

    // transformation crafts and morphs
    G = Gm.newGame(2);
    G.pages.push('spell'); G.found.witch = 99;
    Gm.act(G, { t: 'place', tale: 'spell', slot: 'A', el: 'witch' });
    Gm.act(G, { t: 'place', tale: 'spell', slot: 'M', el: 'transformation' });
    Gm.act(G, { t: 'place', tale: 'spell', slot: 'B', el: 'prince' });
    Gm.act(G, { t: 'play', tale: 'spell' });
    ok(Gm.has(G, 'frogprince') && G.done['spell-frog'], 'a witch transforms the prince: the Frog Prince is crafted');
    ok(G.last.scenes.some((s) => s.morph === 'B' && s.made[0] === 'frogprince'), 'and the scene morphs slot B on stage');
    Gm.act(G, { t: 'place', tale: 'spell', slot: 'A', el: 'villager' });
    Gm.act(G, { t: 'play', tale: 'spell' });
    ok(G.last.end === 'backfire' && Gm.has(G, 'toad'), 'a spell cast by someone with no magic backfires into a toad');
    const text = G.last.scenes.map((s) => s.say);
    ok(text.every((s) => /^[A-Z"]/.test(s)), `every line starts with a capital (${text[0]})`);
}

// ------------------------------------------------------------------ determinism
if (want('determinism')) {
    section('determinism');
    const G = Gm.newGame(7);
    let k = 0;
    while (k < 8) { const p = Bt.plan(G); if (!p) break; p.forEach((c) => Gm.act(G, c)); G.events.length = 0; k++; }
    const copy = Gm.deserialize(JSON.parse(JSON.stringify(Gm.serialize(G))));
    Bt.playThrough(G);
    Bt.playThrough(copy);
    ok(JSON.stringify(Gm.serialize(G)) === JSON.stringify(Gm.serialize(copy)), 'a save round trip mid-game plays on identically');
    let threw = false;
    try { Gm.deserialize({ v: 999 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected, not half-loaded');
}

// ------------------------------------------------------------------ path
if (want('path')) {
    section('path (main quests only)');
    const G = Gm.newGame(1);
    const t0 = process.hrtime.bigint();
    const log = Bt.playThrough(G, { bonus: false });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    ok(G.won, `the bot wins on main quests alone (${log.filter((l) => l.quest).length} tellings, ${ms.toFixed(0)} ms)`);
    const mains = TL.QUESTS.filter((q) => q.main);
    const missed = mains.filter((q) => !G.done[q.id]).map((q) => q.id);
    console.log(`  main quests done: ${mains.length - missed.length}/${mains.length}${missed.length ? ' · not needed to win: ' + missed.join(', ') : ''}`);
    console.log('  order: ' + log.map((l) => l.travel ? `→${l.travel}` : l.quest).join(' '));
    console.log(`  stickers at the end: ${Gm.foundList(G).length}/${EL.ELEMENTS.length}`);
    if (!G.won) {
        const stuck = mains.filter((q) => !G.done[q.id] && G.pages.includes(q.tale));
        console.log('  stuck on: ' + stuck.map((q) => q.id).join(', '));
    }
    // the full bot, with secret endings
    const H = Gm.newGame(1);
    Bt.playThrough(H, { bonus: true });
    ok(H.won, 'the bot also wins when it chases secret endings');
}

// ------------------------------------------------------------------ reach
if (want('reach')) {
    section('reach');
    const G = Gm.newGame(1);
    Bt.playThrough(G, { bonus: true });
    // after the win every page is open; now close over everything any telling can craft or reward
    let have = new Set(Gm.foundList(G));
    const doneQ = new Set(Object.keys(G.done));
    for (let round = 0; round < 12; round++) {
        let grew = false;
        for (const T of TL.TALES) {
            const ids = [...have];
            Bt.explore(T, ids, (slots, out) => {
                for (const m of out.made) if (!have.has(m)) { have.add(m); grew = true; }
                for (const q of T.quests) {
                    if (doneQ.has(q.id) || !ST.meets(T, slots, out, q.need)) continue;
                    doneQ.add(q.id); grew = true;
                    for (const g of q.give) have.add(g);
                }
                return false;
            });
        }
        if (!grew) break;
    }
    const missing = EL.ELEMENTS.filter((e) => !have.has(e.id)).map((e) => e.id);
    ok(!missing.length, `every Element can be got (${have.size}/${EL.ELEMENTS.length})${missing.length ? ': missing ' + missing.join(' ') : ''}`);
    const undone = TL.QUESTS.filter((q) => !doneQ.has(q.id)).map((q) => q.id);
    ok(!undone.length, `every quest can be done (${doneQ.size}/${TL.QUESTS.length})${undone.length ? ': not ' + undone.join(' ') : ''}`);
    // which elements only a tale can make
    const crafted = new Set();
    for (const T of TL.TALES) for (const beat of T.beats) for (const v of beat) for (const id of (typeof v.make === 'string' ? v.make.split(' ') : v.make ? Object.values(v.make.map) : [])) if (id) crafted.add(id);
    const given = new Set([...TL.START.found, ...TL.VILLAGES.flatMap((v) => v.gifts), ...TL.QUESTS.flatMap((q) => q.give)]);
    const craftOnly = [...crafted].filter((id) => !given.has(id));
    console.log(`  ${craftOnly.length} Elements exist only by crafting them in a tale`);
}

// ------------------------------------------------------------------ endings
if (want('endings')) {
    section('endings');
    const all = EL.ELEMENTS.map((e) => e.id);
    const rows = [];
    for (const T of TL.TALES) {
        const ends = new Set();
        const seen = T.beats.map((b) => new Set());
        const n = Bt.explore(T, all, (slots, out) => {
            if (out.end) ends.add(out.end);
            out.trace.forEach((i, b) => { if (i >= 0) seen[b].add(i); });
            return false;
        });
        const dead = [];
        T.beats.forEach((beat, b) => beat.forEach((v, i) => { if (!seen[b].has(i)) dead.push(`${b}.${i}`); }));
        ok(ends.size >= 4, `${T.id}: ${ends.size} endings`);
        ok(!dead.length, `${T.id}: every variant can be told${dead.length ? ' (never: ' + dead.join(' ') + ')' : ''}`);
        rows.push(`${T.id}:${ends.size}`);
    }
    console.log('  endings per tale: ' + rows.join(' '));
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
