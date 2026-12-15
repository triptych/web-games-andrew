// Moss & Marigold: the simulation. Pure: no DOM, no rendering, no Math.random, no clock. Turn-based: every
// player action is a command for act(G, cmd), which changes G and pushes G.events for the view, the sound and the
// UI. The bot (bot.js) and the tests drive the same act().
//
// A day: the morning in the back garden (mode 'garden': sow, water, feed, harvest, each costing energy), the
// afternoon in the shop (mode 'shop': customers come in one at a time, visual-novel style), the evening (mode
// 'evening': the day's takings, the ledger, sometimes a friend drops by, and an evening out with a friend if you
// like) and sleep, when the beds grow. Story scenes (mode 'scene') play over any of them and return to `scene.after`.

import { START, COLS, FESTIVAL_DAY, PERFECT_BONUS, SHIP_RATE, BARGE_RATE, DISCOUNT, HEART_PTS, MAX_HEARTS, SCENE_HEARTS,
    VISITS, TIERS, UPGRADES, CHEER_PTS, CHEER_MAX, CHAPTER_GAP, HANGOUT_PTS, REST_ENERGY, HELPER_DAY } from '../config.js';
import { makeRng, hash3 } from '../rng.js';
import { CAST, CUSTOMERS } from './data/cast.js';
import { FLOWERS, FERTS, KITS, BOUQUET, itemInfo, qty } from './data/items.js';
import { BANKS, QUESTS, SCENES, HANGOUTS, STAY_IN, MORE_CHEER } from './data/story.js';

export { FLOWERS, FERTS, KITS, CAST, QUESTS, SCENES, UPGRADES };

const SAVE_V = 2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ev = (G, type, o = {}) => G.events.push({ type, ...o });

// ------------------------------------------------------------------ new game, save format

export function newGame(seed = 1, name = 'Fern') {
    const G = {
        v: SAVE_V, seed, name,
        rng: makeRng(Math.floor(hash3(seed, 173, 7) * 4294967296)),
        day: 1, mode: 'garden',
        coins: START.coins, rep: START.rep, energy: START.energy,
        beds: [], inv: { daisy: 6, tulip: 4, lavender: 4, ...START.inv }, bouquets: [],
        flowers: [...START.flowers], upgrades: {}, pts: {}, quests: {}, flags: {},
        seen: {},                   // scene id -> the day it played
        met: {},                    // customers who have come into the shop
        hangouts: {},               // customer -> evenings out so far (picks the next HANGOUTS scene)
        rested: false,              // an evening in: extra energy tomorrow
        queue: [], visit: null, scene: null,
        today: blankDay(), stats: { earned: 0, sold: 0, served: 0, harvested: 0, quests: 0 },
        festival: null,
        events: [],
    };
    for (let i = 0; i < START.beds; i++) G.beds.push(newBed());
    for (const id of CUSTOMERS) G.pts[id] = 0;
    startScene(G, 'intro', 'garden');
    return G;
}

// `kind` is a bed improvement from KITS (raised, cloche, frame), or null. It stays through harvests and clearing.
const newBed = (kind = null) => ({ f: null, g: 0, wet: false, fert: null, dry: 0, kind });
const resetBed = (b) => Object.assign(b, newBed(b.kind || null));
const blankDay = () => ({ earned: 0, spent: 0, sold: 0, served: 0, declined: 0, harvested: 0 });

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || (d.v !== 1 && d.v !== SAVE_V)) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    if (G.v === 1) migrate1(G);
    return G;
}

/** A 1.0/1.1 save: the newcomers start as strangers, scenes seen before count as long ago, beds gain a kind. */
function migrate1(G) {
    for (const id of CUSTOMERS) if (!(id in G.pts)) G.pts[id] = 0;
    for (const id of Object.keys(G.seen)) if (G.seen[id] === true) G.seen[id] = 0;
    G.met = {};
    for (const id of CUSTOMERS) if (G.pts[id] > 0) G.met[id] = true;
    G.hangouts = {};
    G.rested = false;
    for (const b of G.beds) if (!('kind' in b)) b.kind = null;
    G.v = SAVE_V;
}

// ------------------------------------------------------------------ queries (the UI and the bot read these)

export const energyMax = (G) => START.energy + (G.upgrades.boots ? 3 : 0) + (G.upgrades.tea ? 3 : 0);
export const hearts = (G, who) => Math.min(MAX_HEARTS, Math.floor((G.pts[who] || 0) / HEART_PTS));
export const count = (G, id) => (id === 'bouquet' ? G.bouquets.length : G.inv[id] || 0);
export const ready = (b) => !!b.f && b.g >= FLOWERS[b.f].days;
export const canGrow = (b) => !!b.f && (!FLOWERS[b.f].needs || b.fert === FLOWERS[b.f].needs);
export const visitsToday = (G) => Math.min(VISITS.max, VISITS.base + Math.floor(G.rep / VISITS.perRep) + (G.upgrades.sign ? 1 : 0));
export const priceMul = (G) => (G.upgrades.window ? 1.1 : 1);
/** What the city (or Sorrel's barge) pays for a shipped stem, as a share of its shop price. */
export const shipRate = (G) => (G.flags.barge ? BARGE_RATE : SHIP_RATE);
export const flowersInStock = (G) => Object.keys(FLOWERS).filter((f) => count(G, f) > 0);

/** What a bed will yield when harvested now (or when it is ready). */
export function yieldOf(b) {
    if (!b.f) return 0;
    const F = FLOWERS[b.f];
    return F.yield + (b.fert ? FERTS[b.fert].bonus : 0) + (b.dry === 0 ? PERFECT_BONUS : 0) + (b.kind === 'raised' ? 1 : 0);
}

/** The days the newcomers have arrived by. */
export const arrived = (G, who) => (CAST[who].from || 1) <= G.day;
/** Juniper's Saturdays: the beds are watered at dawn on these days, once she helps out. */
export const helperDay = (day) => day % 7 === HELPER_DAY;

/** A bouquet's value from its three flowers. */
export const bouquetValue = (fl) => Math.round(fl.reduce((s, f) => s + FLOWERS[f].price, 0) * BOUQUET.markup);

/** Which items are wholesale: seeds of every unlocked flower, compost, and the bed kits (cold frames once Pebble
 *  has shown you how). */
export function catalog(G) {
    return [...G.flowers.map((f) => 'seed:' + f), 'compost', 'raised', 'cloche', ...(G.flags.frames ? ['frame'] : [])];
}
export function wholesale(id) {
    const i = itemInfo(id);
    return i?.cost ?? null;
}

/** A liked item in stock to offer instead of the one a customer asked for. */
export function altFor(G, V) {
    const likes = CAST[V.who].likes;
    return likes.find((id) => id !== V.item && count(G, id) > 0 && itemInfo(id)) || null;
}

/** The answers the player can give right now, for the UI and the bot. */
export function choices(G) {
    const V = G.visit;
    if (G.mode !== 'shop' || !V) return [];
    if (V.i < V.lines.length - 1) return [];
    if (V.done) return [{ opt: 'next', label: G.queue.length ? 'Next customer' : 'Close up for the day' }];
    const out = [];
    if (V.kind === 'buy') {
        const have = Math.min(count(G, V.item), V.n);
        const p = salePrice(G, V.item, have);
        if (have > 0) {
            out.push({ opt: 'sell', label: `Sell ${qty(V.item, have)} · ${p}c` });
            out.push({ opt: 'discount', label: `Give a friendly discount · ${Math.round(p * DISCOUNT)}c` });
        }
        const alt = have > 0 ? null : altFor(G, V);
        if (alt) out.push({ opt: 'alt', label: `Offer ${qty(alt, Math.min(count(G, alt), V.n))} instead` });
        out.push({ opt: 'decline', label: have > 0 ? 'Not today, sorry' : 'Sorry, I\'m out of those' });
    } else if (V.kind === 'offer') {
        const total = V.price * V.n;
        out.push({ opt: 'buy', label: `Buy ${qty(V.item, V.n)} · ${total}c`, off: G.coins < total });
        out.push({ opt: 'pass', label: 'No, thank you' });
    } else if (V.kind === 'quest') {
        out.push({ opt: 'accept', label: QUESTS[V.quest].item ? 'Of course! Leave it with me.' : 'I\'ll be there!' });
    } else if (V.kind === 'deliver') {
        const Q = QUESTS[V.quest];
        out.push({ opt: 'give', label: `Hand over ${qty(Q.item, Q.n)}`, off: count(G, Q.item) < Q.n });
        out.push({ opt: 'later', label: 'Not quite yet' });
    } else {
        out.push({ opt: 'ok', label: 'Chat a while' });
    }
    return out;
}

function salePrice(G, id, n) {
    if (n <= 0) return 0;
    if (id === 'bouquet') {
        const vals = G.bouquets.map((b) => b.value).sort((a, b) => a - b).slice(0, n);
        return Math.round(vals.reduce((s, v) => s + v, 0) * priceMul(G));
    }
    return Math.round(itemInfo(id).price * n * priceMul(G));
}

// ------------------------------------------------------------------ friendship, coins, stock

function addPts(G, who, n) {
    if (!(who in G.pts) || !n) return;
    const before = hearts(G, who);
    G.pts[who] = Math.max(0, G.pts[who] + n);
    const after = hearts(G, who);
    if (after > before) ev(G, 'heart', { who, hearts: after });
}
function addRep(G, n) { G.rep = clamp(G.rep + n, 0, 100); }
function earn(G, c) { G.coins += c; G.today.earned += c; G.stats.earned += c; }
function spend(G, c) { G.coins -= c; G.today.spent += c; }
function give(G, id, n) {
    if (id === 'bouquet') return;
    G.inv[id] = (G.inv[id] || 0) + n;
}
function take(G, id, n) {
    if (id === 'bouquet') {
        G.bouquets.sort((a, b) => a.value - b.value);
        G.bouquets.splice(0, n);
        return;
    }
    G.inv[id] -= n;
    if (G.inv[id] <= 0) delete G.inv[id];
}

// ------------------------------------------------------------------ scenes

function fill(G, s) { return s.replace(/\{name\}/g, G.name); }

function startScene(G, id, after, lines = null, opts = {}) {
    const def = SCENES[id];
    const raw = lines || (Array.isArray(def) ? def : def.lines);
    const obj = def && !Array.isArray(def) ? def : null;
    const out = [];
    for (const l of raw) {
        if (typeof l !== 'string') { out.push(l); continue; }
        const m = /^\?(!?)(\w+) (.*)$/.exec(l);
        if (m) { if (!!G.flags[m[2]] !== (m[1] === '!')) out.push(fill(G, m[3])); continue; }
        out.push(fill(G, l));
    }
    // an array scene (the intro) has no guest; careful: [].with is Array.prototype.with
    G.scene = { id, lines: out, i: 0, with: opts.with || obj?.with || null, bg: opts.bg || obj?.bg || null, after };
    if (def) G.seen[id] = G.day;
    G.mode = 'scene';
    ev(G, 'scene', { id });
}

function endScene(G) {
    const { after, id } = G.scene;
    G.scene = null;
    G.mode = after;
    const R = SCENES[id]?.reward;
    if (R) for (const r of Array.isArray(R) ? R : [R]) if (!r.if || flagOk(G, r.if)) grant(G, r);
    if (after === 'evening') nextEveningScene(G);
}

const flagOk = (G, f) => (f[0] === '!' ? !G.flags[f.slice(1)] : !!G.flags[f]);
const reqOk = (G, req) => !req || (req.startsWith('quest:') ? G.quests[req.slice(6)]?.state === 'done' : flagOk(G, req));

/** Give a reward: { unlock, give: { item: n }, coins, rep, flag, upgrade }. Each part tells the UI with an event. */
function grant(G, R) {
    if (R.unlock && !G.flowers.includes(R.unlock)) { G.flowers.push(R.unlock); ev(G, 'unlock', { flower: R.unlock }); }
    for (const [k, n] of Object.entries(R.give || {})) { give(G, k, n); ev(G, 'gift', { item: k, n }); }
    if (R.coins) { earn(G, R.coins); ev(G, 'gift', { coins: R.coins }); }
    if (R.upgrade) G.upgrades[R.upgrade] = true;
    if (R.flag) G.flags[R.flag] = true;
    if (R.rep) addRep(G, R.rep);
}

/**
 * A friend's storyline: their chapters <who>-1, -2, -3 in order. Returns { id, k, of, ready, need } for the next
 * chapter (null once all have played): `ready` when it can play tonight, else `need` says what it waits for.
 */
export function chapter(G, who) {
    let k = 1;
    while (SCENES[`${who}-${k}`] && G.seen[`${who}-${k}`] != null) k++;
    const id = `${who}-${k}`, def = SCENES[id];
    let of = k - 1;
    while (SCENES[`${who}-${of + 1}`]) of++;
    if (!def) return null;
    const prev = G.seen[`${who}-${k - 1}`];
    let need = null;
    if (hearts(G, who) < def.hearts) need = { hearts: def.hearts };
    else if (!reqOk(G, def.req)) need = { hint: def.hint || 'something else to happen first' };
    else if (k > 1 && prev > G.day - CHAPTER_GAP) need = { wait: prev + CHAPTER_GAP - G.day };
    return { id, k, of, ready: !need && arrived(G, who), need };
}

/** The storyline chapter that drops by tonight, if any: the first friend whose next chapter is ready. */
function dueScene(G) {
    for (const who of CUSTOMERS) {
        const c = chapter(G, who);
        if (c?.ready) return c.id;
    }
    return null;
}
function nextEveningScene(G) {
    if (G.today.sceneDone) return;
    const id = dueScene(G);
    if (!id) return;
    G.today.sceneDone = true;
    startScene(G, id, 'evening');
}

/** The friends you can spend an evening with: everyone who has come into the shop. */
export const friends = (G) => CUSTOMERS.filter((id) => G.met[id]);

/**
 * Spend the evening with someone: their next chapter if it is ready, otherwise one of their HANGOUTS (in turn).
 * 'biscuit' is an evening in: a quiet scene and REST_ENERGY more energy tomorrow. One a night.
 */
function outing(G, who) {
    if (G.today.outing) return false;
    if (who === 'biscuit') {
        G.today.outing = who;
        G.rested = true;
        const n = G.hangouts.biscuit || 0;
        G.hangouts.biscuit = n + 1;
        ev(G, 'outing', { who });
        startScene(G, 'stay', 'evening', STAY_IN[n % STAY_IN.length].lines, { with: 'biscuit' });
        return true;
    }
    if (!G.met[who] || !HANGOUTS[who]) return false;
    G.today.outing = who;
    const c = chapter(G, who);
    ev(G, 'outing', { who, chapter: c?.ready ? c.id : null });
    if (c?.ready) { startScene(G, c.id, 'evening'); return true; }
    const n = G.hangouts[who] || 0;
    const H = HANGOUTS[who][n % HANGOUTS[who].length];
    G.hangouts[who] = n + 1;
    addPts(G, who, HANGOUT_PTS);
    startScene(G, `hang-${who}`, 'evening', H.lines, { with: who, bg: H.bg || null });
    return true;
}

// ------------------------------------------------------------------ the afternoon queue

function questOffers(G) {
    const out = [];
    for (const [id, Q] of Object.entries(QUESTS)) {
        if (G.quests[id] || G.day < Q.day || !arrived(G, Q.who)) continue;
        if (Q.needs && !G.flowers.includes(Q.needs)) continue;
        out.push(id);
    }
    return out.sort((a, b) => QUESTS[a].day - QUESTS[b].day);
}

function canDeliver(G, id) {
    const Q = QUESTS[id];
    if (!Q.item) return false;
    return count(G, Q.item) >= Q.n;
}

const BOUQUET_KINDS = 3;   // a bouquet is three different flowers (arrange)

/** The morning when a bed's flowers are ready to pick, if it is watered every day from today. */
export function readyOn(G, b) {
    const F = FLOWERS[b.f];
    return G.day + Math.ceil(Math.max(0, F.days - b.g) / (b.fert === 'ember' ? 2 : 1));
}

/** Stems of a flower the beds will give by the morning of day `by` (watered every day). */
export function growingBy(G, f, by) {
    return G.beds.filter((b) => b.f === f && canGrow(b) && readyOn(G, b) <= by).reduce((s, b) => s + yieldOf(b), 0);
}

/**
 * What the villagers are waiting for, with what the shop and the garden have toward each: the morning hint that
 * says what to plant. One entry per open favour (soonest first) and one for the Bloom Festival once it is announced.
 *   status 'ready'   it's in stock now (keep it back for them)
 *          'growing' enough is in the beds to be ready in time
 *          'sow'     sow `beds` more beds (`kinds` more flowers for a bouquet); `inTime` false if even that is late
 */
export function requests(G) {
    const out = [];
    const kindsBy = (by) => Object.keys(FLOWERS).filter((f) => count(G, f) > 0 || growingBy(G, f, by) > 0).length;
    const bouquet = (r) => {
        r.have = G.bouquets.length;
        r.kinds = kindsBy(r.due);
        r.status = r.have >= 1 ? 'ready' : r.kinds >= BOUQUET_KINDS ? 'growing' : 'sow';
        r.beds = r.status === 'sow' ? BOUQUET_KINDS - r.kinds : 0;
        r.inTime = G.day + FLOWERS.daisy.days <= r.due;
    };
    for (const [id, st] of Object.entries(G.quests)) {
        const Q = QUESTS[id];
        if (st.state !== 'active' || !Q.item) continue;
        const r = { id, who: Q.who, item: Q.item, n: Q.n, due: st.due, late: G.day > st.due };
        if (Q.item === 'bouquet') bouquet(r);
        else {
            const F = FLOWERS[Q.item], by = r.late ? Infinity : st.due;   // late: anything still counts (half pay)
            r.have = count(G, Q.item);
            r.growing = growingBy(G, Q.item, by);
            const short = Math.max(0, Q.n - r.have - r.growing);
            r.status = r.have >= Q.n ? 'ready' : short ? 'sow' : 'growing';
            r.beds = Math.ceil(short / F.yield);
            r.seeds = count(G, 'seed:' + Q.item);
            r.needs = F.needs || null;
            r.inTime = G.day + Math.ceil(F.days / (F.needs === 'ember' ? 2 : 1)) <= st.due;
        }
        out.push(r);
    }
    out.sort((a, b) => a.due - b.due);
    if (G.quests.festival && !G.festival && G.day <= FESTIVAL_DAY) {
        const r = { id: 'festival', who: QUESTS.festival.who, item: 'bouquet', n: 1, due: FESTIVAL_DAY, late: false };
        bouquet(r);
        out.push(r);
    }
    return out;
}

function pickWant(G, who) {
    const likes = CAST[who].likes.filter((id) => {
        const i = itemInfo(id);
        if (!i) return false;
        if (i.kind === 'flower' || i.kind === 'seed') return G.flowers.includes(i.flower);
        if (i.kind === 'bouquet') return G.day >= 4;
        return true;
    });
    if (!likes.length) return null;
    const inStock = likes.filter((id) => count(G, id) > 0);
    const item = inStock.length && G.rng() < 0.65 ? G.rng.pick(inStock) : G.rng.pick(likes);
    const kind = itemInfo(item).kind;
    const n = kind === 'bouquet' ? 1 : kind === 'flower' ? G.rng.int(1, 3) : G.rng.int(1, 2);
    return { item, n };
}

function makeVisit(G, who, kind, extra = {}) {
    const B = BANKS[who];
    const V = { who, kind, item: null, n: 0, price: 0, quest: null, lines: [], i: 0, done: false, ...extra };
    const greet = `${who}: ${G.rng.pick(B.greet)}`;
    if (kind === 'quest') V.lines = QUESTS[V.quest].offer.map((l) => fill(G, l));
    else if (kind === 'deliver') {
        const Q = QUESTS[V.quest];
        V.lines = [greet, `${who}: About my favour... have you got ${qty(Q.item, Q.n)} for me?`];
    } else if (kind === 'offer') {
        V.lines = [greet, `${who}: ${G.rng.pick(B.offerAsk).replace('{item}', qty(V.item, V.n)).replace('{each}', V.price)}`];
    } else if (kind === 'chat') V.lines = [greet, `${who}: ${G.rng.pick(B.chat)}`];
    else V.lines = [greet, `${who}: ${G.rng.pick(B.ask).replace('{item}', qty(V.item, V.n))}`];
    return V;
}

function buildQueue(G) {
    const Q = [];
    const offers = questOffers(G);
    const used = new Set();
    if (offers.length) {
        const id = offers[0];
        Q.push(makeVisit(G, QUESTS[id].who, 'quest', { quest: id }));
        used.add(QUESTS[id].who);
    }
    const deliver = [];
    for (const [id, st] of Object.entries(G.quests)) {
        const who = QUESTS[id].who;
        if (st.state !== 'active' || used.has(who) || !canDeliver(G, id)) continue;
        deliver.push(makeVisit(G, who, 'deliver', { quest: id }));
        used.add(who);
    }
    const n = Math.max(1, visitsToday(G) - Q.length);
    for (let k = 0; k < n; k++) {
        const pool = CUSTOMERS.filter((id) => !used.has(id) && arrived(G, id));
        if (!pool.length) break;
        const w = pool.map((id) => 1 + hearts(G, id) * 0.15);
        let r = G.rng() * w.reduce((a, b) => a + b, 0), who = pool[0];
        for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { who = pool[i]; break; } }
        used.add(who);
        const sells = CAST[who].sells;
        const useful = sells.find((s) => s === 'compost' || Object.values(FLOWERS).some((F, i) => F.needs === s && G.flowers.includes(Object.keys(FLOWERS)[i])));
        const roll = G.rng();
        const seeds = sells.includes('seeds') ? cartSeeds(G) : null;
        if (useful && roll < 0.4) {
            Q.push(makeVisit(G, who, 'offer', { item: useful, n: G.rng.int(2, 3), price: FERTS[useful].cost }));
        } else if (seeds && roll < 0.5) {
            Q.push(makeVisit(G, who, 'offer', seeds));
        } else if (roll > 0.9) {
            Q.push(makeVisit(G, who, 'chat'));
        } else {
            const want = pickWant(G, who);
            Q.push(want ? makeVisit(G, who, 'buy', want) : makeVisit(G, who, 'chat'));
        }
    }
    return Q.concat(deliver);
}

/** Corvin's cart: Sweet Pea seeds until you grow them (buying a packet of a new flower lets you order more), then
 *  a few packets of something you already grow, a little under the wholesaler's price. */
export const CART_RARE = ['sweetpea'];
function cartSeeds(G) {
    const rare = CART_RARE.find((f) => !G.flowers.includes(f));
    const f = rare || G.rng.pick(G.flowers.filter((x) => !FLOWERS[x].needs));
    return { item: 'seed:' + f, n: rare ? 3 : G.rng.int(2, 3), price: Math.max(1, Math.round(FLOWERS[f].seed * 0.8)) };
}

function nextVisitor(G) {
    G.visit = G.queue.shift() || null;
    if (!G.visit) { closeShop(G); return; }
    G.met[G.visit.who] = true;
    ev(G, 'bell', { who: G.visit.who });
}

function closeShop(G) {
    G.visit = null;
    G.queue = [];
    G.mode = 'evening';
    ev(G, 'evening');
    nextEveningScene(G);
}

function reply(G, V, lines) {
    V.lines = lines.map((l) => fill(G, l));
    V.i = 0;
    V.done = true;
}

function serve(G, opt) {
    const V = G.visit;
    const B = BANKS[V.who];
    const ok = choices(G).find((c) => c.opt === opt && !c.off);
    if (!ok) return false;
    const say = (k) => `${V.who}: ${G.rng.pick(B[k])}`;
    const happy = (k) => `${V.who}.happy: ${G.rng.pick(B[k])}`;
    switch (opt) {
        case 'sell': case 'discount': {
            const n = Math.min(count(G, V.item), V.n);
            let p = salePrice(G, V.item, n);
            if (opt === 'discount') p = Math.round(p * DISCOUNT);
            take(G, V.item, n);
            earn(G, p);
            G.today.sold += n; G.stats.sold += n; G.today.served++; G.stats.served++;
            addRep(G, opt === 'discount' ? 2 : 1);
            addPts(G, V.who, opt === 'discount' ? 2 : 1);
            ev(G, 'sale', { who: V.who, item: V.item, n, coins: p });
            reply(G, V, [opt === 'discount' ? happy('discount') : happy('thanks')]);
            break;
        }
        case 'alt': {
            const alt = altFor(G, V);
            const n = Math.min(count(G, alt), V.n);
            const p = salePrice(G, alt, n);
            take(G, alt, n);
            earn(G, p);
            G.today.sold += n; G.stats.sold += n; G.today.served++; G.stats.served++;
            addRep(G, 1);
            addPts(G, V.who, 1);
            ev(G, 'sale', { who: V.who, item: alt, n, coins: p });
            reply(G, V, [`${V.who}: Oh! ${qty(alt, n)}? Even better, really.`, happy('thanks')]);
            break;
        }
        case 'decline':
            addRep(G, -1);
            G.today.declined++;
            ev(G, 'decline', { who: V.who });
            reply(G, V, [say('sorry')]);
            break;
        case 'buy': {
            const total = V.price * V.n;
            spend(G, total);
            give(G, V.item, V.n);
            addPts(G, V.who, 1);
            ev(G, 'bought', { who: V.who, item: V.item, n: V.n, coins: total });
            const f = itemInfo(V.item).flower;
            if (f && !G.flowers.includes(f)) { G.flowers.push(f); ev(G, 'unlock', { flower: f }); }
            reply(G, V, [happy('offerYes')]);
            break;
        }
        case 'pass':
            reply(G, V, [say('offerNo')]);
            break;
        case 'accept': {
            const Q = QUESTS[V.quest];
            G.quests[V.quest] = { state: Q.item ? 'active' : 'done', day: G.day, due: Q.item ? G.day + Q.days : G.day };
            addPts(G, V.who, Q.item ? 1 : Q.reward.pts || 0);
            ev(G, 'quest', { id: V.quest, who: V.who });
            reply(G, V, [Q.item ? `${V.who}.happy: Thank you! I knew I could count on you.` : `${V.who}.happy: Splendid... splendid.`]);
            break;
        }
        case 'give': {
            const id = V.quest, Q = QUESTS[id], R = Q.reward;
            take(G, Q.item, Q.n);
            const st = G.quests[id];
            st.state = 'done';
            st.done = G.day;
            const onTime = G.day <= st.due;
            if (R.coins) earn(G, onTime ? R.coins : Math.round(R.coins / 2));
            grant(G, { unlock: R.unlock, give: R.give, upgrade: R.upgrade, flag: R.flag, rep: R.rep });
            addPts(G, V.who, (R.pts || 0) + (onTime ? 2 : 0));
            G.stats.quests++;
            ev(G, 'questDone', { id, who: V.who, onTime });
            reply(G, V, Q.done);
            break;
        }
        case 'later':
            reply(G, V, [`${V.who}: No rush at all. I'll pop back.`]);
            break;
        case 'ok':
            addPts(G, V.who, 1);
            reply(G, V, [`${V.who}.happy: It's nice to just talk sometimes. Thank you, {name}.`]);
            break;
        default: return false;
    }
    return true;
}

// ------------------------------------------------------------------ night and dawn

function sleep(G) {
    for (const b of G.beds) {
        if (!b.f || ready(b)) continue;
        if (b.wet && canGrow(b)) b.g = Math.min(FLOWERS[b.f].days, b.g + 1 + (b.fert === 'ember' ? 1 : 0));
        else if (!b.wet) b.dry++;
    }
    G.day++;
    G.energy = energyMax(G) + (G.rested ? REST_ENERGY : 0);
    const rested = G.rested;
    G.rested = false;
    G.today = blankDay();
    const helper = !!G.flags.juniperHelps && helperDay(G.day);
    for (const b of G.beds) {
        b.wet = !!b.f && !ready(b) && (!!G.upgrades.sprinkler || b.fert === 'moonwater' || b.kind === 'cloche' || helper);
    }
    G.mode = 'garden';
    ev(G, 'dawn', { day: G.day, rested, helper });
}

// ------------------------------------------------------------------ the festival

export function festivalScore(G) {
    const best = [...G.bouquets].sort((a, b) => b.value - a.value)[0] || null;
    const friends = CUSTOMERS.filter((id) => hearts(G, id) >= SCENE_HEARTS[1]);
    // the bouquet counts most; each close friend cheering adds CHEER_PTS (the judges count CHEER_MAX of them); the
    // village's good opinion adds half the rep
    const score = (best?.value || 0) + Math.min(friends.length, CHEER_MAX) * CHEER_PTS + Math.floor(G.rep / 2);
    const tier = TIERS.find((t) => score >= t.min);
    return { best, friends, score, tier: tier.id, tierName: tier.name };
}

function festival(G) {
    const F = festivalScore(G);
    G.festival = { score: F.score, tier: F.tier, value: F.best?.value || 0, friends: F.friends.length, flowers: F.best?.flowers || [] };
    if (F.best) G.bouquets.splice(G.bouquets.indexOf(F.best), 1);
    const names = F.best ? F.best.flowers.map((f) => FLOWERS[f].name) : [];
    const L = [
        '> The village square is full of garlands, lanterns and every creature in Thimbledown.',
        'oakhart: Hmmm... welcome... to the Bloom Festival. The judging... will now begin. Slowly.',
    ];
    if (F.best) L.push(`> You set down your bouquet: ${names[0]}, ${names[1]} and ${names[2]}, tied with twine.`, 'oakhart: Hmmm... hmmm. Yes. ...Hmmm.');
    else L.push('> You arrive with no bouquet at all, only a single daisy in your buttonhole.', 'oakhart: Hmmm... minimalist. Bold.');
    for (const who of F.friends.slice(0, 4)) L.push(`${who}.happy: ${CHEER[who]}`);
    if (!F.friends.length) L.push('biscuit: (I\'m cheering. Internally. Very loudly.)');
    L.push(`oakhart.happy: The council has decided. To the keeper of Moss & Marigold... the ${F.tierName}!`);
    L.push(...ENDING[F.tier]);
    L.push('biscuit.happy: Well. Marigold would have been insufferable about this. In a good way. Same time next spring?');
    startScene(G, 'festival', 'evening', L);
    ev(G, 'festival', { tier: F.tier, score: F.score });
}

const CHEER = {
    bramble: 'WOOOO! That\'s my florist! I deliver for them!',
    cinnabar: 'Hmph. Best stems in the square. I\'d say so to anyone.',
    thessaly: 'I\'ve already written it down. For the archive. For posterity.',
    pip: 'YAAAAY! SPARKLES FOR EVERYONE!',
    hollis: 'Go on, {name}! Er, that was loud. Sorry. GO ON!',
    puffcap: 'Mmm... I stayed awake for this. That\'s how much it matters.',
    juniper: 'That\'s our florist! Gerald says hooray too!',
    oakhart: '',
    ...MORE_CHEER,
};
const ENDING = {
    gold: ['> The square erupts. Pip sets off a cloud of sparkles. Somebody lifts you onto their shoulders; it might be Hollis.', '> That night the gold ribbon hangs beside Marigold\'s nine, behind the counter where everyone can see it.'],
    silver: ['> Warm applause rolls across the square. Cinnabar thumps you on the back hard enough to rattle your teeth.', '> The silver ribbon goes up behind the counter. Biscuit pretends not to look at it every morning.'],
    bronze: ['> Friendly cheers. Juniper gives you a carrot as a second prize, which is more than the rules require.', '> The bronze ribbon goes up behind the counter, next to Juniper\'s drawing. It\'s a start, and a good one.'],
    rosette: ['> Mayor Oakhart pins a handmade rosette on you himself. "For a shop... that came back to life," he says.', '> It goes up behind the counter. Somehow it feels like the most important one there.'],
};

// ------------------------------------------------------------------ the commands

/**
 * Do one command. Returns true if it changed anything. Commands:
 *   line, choose {i}                                  (scenes)
 *   plant {bed, flower}, water {bed}, fert {bed, item}, build {bed, kit}, harvest {bed}, clear {bed}, open   (garden)
 *   line, serve {opt}, close                          (shop; serve opts from choices())
 *   visit {who}, sleep                                (evening; who: a friend, or 'biscuit' to stay in)
 *   order {item, n}, ship {item, n}, upgrade {id}, arrange {flowers: [a, b, c]}   (any time but a scene)
 */
export function act(G, cmd) {
    if (!cmd || !cmd.t) return false;
    if (G.mode === 'scene') return sceneCmd(G, cmd);
    switch (cmd.t) {
        case 'order': return order(G, cmd.item, cmd.n | 0);
        case 'ship': return ship(G, cmd.item, cmd.n | 0);
        case 'upgrade': return upgrade(G, cmd.id);
        case 'arrange': return arrange(G, cmd.flowers);
        default: break;
    }
    if (G.mode === 'garden') return gardenCmd(G, cmd);
    if (G.mode === 'shop') return shopCmd(G, cmd);
    if (G.mode === 'evening' && cmd.t === 'sleep') { sleep(G); return true; }
    if (G.mode === 'evening' && cmd.t === 'visit') return outing(G, cmd.who);
    return false;
}

function sceneCmd(G, cmd) {
    const S = G.scene;
    const cur = S.lines[S.i];
    if (cmd.t === 'choose') {
        if (!cur || typeof cur === 'string') return false;
        const c = cur.choice[cmd.i | 0];
        if (!c) return false;
        S.lines.splice(S.i, 1, ...[].concat(c.reply).map((l) => fill(G, l)));
        if (S.with) addPts(G, S.with, c.pts || 0);
        if (c.flag) G.flags[c.flag] = true;
        ev(G, 'choice', { i: cmd.i | 0 });
        return true;
    }
    if (cmd.t !== 'line') return false;
    if (cur && typeof cur !== 'string') return false;      // a choice must be answered
    if (S.i < S.lines.length - 1) { S.i++; return true; }
    endScene(G);
    return true;
}

function gardenCmd(G, cmd) {
    if (cmd.t === 'open') {
        if (G.day === FESTIVAL_DAY && !G.festival) { festival(G); return true; }
        G.mode = 'shop';
        G.queue = buildQueue(G);
        ev(G, 'open');
        nextVisitor(G);
        return true;
    }
    const b = G.beds[cmd.bed];
    if (!b) return false;
    switch (cmd.t) {
        case 'plant': {
            const seed = 'seed:' + cmd.flower;
            if (b.f || G.energy < 1 || !FLOWERS[cmd.flower] || count(G, seed) < 1) return false;
            take(G, seed, 1);
            Object.assign(b, { f: cmd.flower, g: b.kind === 'frame' ? 1 : 0, wet: true, dry: 0 });
            G.energy--;
            ev(G, 'plant', { bed: cmd.bed, flower: cmd.flower });
            return true;
        }
        case 'water': {
            if (!b.f || b.wet || ready(b) || G.energy < 1) return false;
            const row = Math.floor(cmd.bed / COLS);
            const list = G.upgrades.can ? G.beds.map((x, i) => i).filter((i) => Math.floor(i / COLS) === row) : [cmd.bed];
            const done = [];
            for (const i of list) { const x = G.beds[i]; if (x.f && !x.wet && !ready(x)) { x.wet = true; done.push(i); } }
            G.energy--;
            ev(G, 'water', { beds: done });
            return true;
        }
        case 'fert': {
            if (b.fert || !FERTS[cmd.item] || count(G, cmd.item) < 1 || ready(b)) return false;
            take(G, cmd.item, 1);
            b.fert = cmd.item;
            if (FERTS[cmd.item].keepsWet && b.f) b.wet = true;
            ev(G, 'fert', { bed: cmd.bed, item: cmd.item });
            return true;
        }
        case 'harvest': {
            if (!ready(b) || G.energy < 1) return false;
            const n = yieldOf(b), f = b.f;
            give(G, f, n);
            G.today.harvested += n; G.stats.harvested += n;
            resetBed(b);
            G.energy--;
            ev(G, 'harvest', { bed: cmd.bed, flower: f, n });
            return true;
        }
        case 'clear': {
            if (!b.f && !b.fert) return false;
            resetBed(b);
            ev(G, 'clear', { bed: cmd.bed });
            return true;
        }
        case 'build': {
            if (b.kind || !KITS[cmd.kit] || count(G, cmd.kit) < 1) return false;
            take(G, cmd.kit, 1);
            b.kind = cmd.kit;
            if (cmd.kit === 'cloche' && b.f && !ready(b)) b.wet = true;
            ev(G, 'build', { bed: cmd.bed, kit: cmd.kit });
            return true;
        }
        default: return false;
    }
}

function shopCmd(G, cmd) {
    const V = G.visit;
    if (cmd.t === 'close') { closeShop(G); return true; }
    if (!V) return false;
    if (cmd.t === 'line') {
        if (V.i < V.lines.length - 1) { V.i++; return true; }
        return false;
    }
    if (cmd.t === 'serve') {
        if (cmd.opt === 'next') {
            if (!V.done || V.i < V.lines.length - 1) return false;
            nextVisitor(G);
            return true;
        }
        if (V.done || V.i < V.lines.length - 1) return false;
        return serve(G, cmd.opt);
    }
    return false;
}

function order(G, id, n) {
    if (n < 1 || !catalog(G).includes(id)) return false;
    const cost = wholesale(id) * n;
    if (G.coins < cost) return false;
    spend(G, cost);
    give(G, id, n);
    ev(G, 'order', { item: id, n, coins: cost });
    return true;
}

function ship(G, id, n) {
    if (n < 1 || !FLOWERS[id] || count(G, id) < n) return false;
    const c = Math.round(FLOWERS[id].price * shipRate(G) * n);
    take(G, id, n);
    earn(G, c);
    ev(G, 'ship', { item: id, n, coins: c });
    return true;
}

function upgrade(G, id) {
    const U = UPGRADES[id];
    if (!U || G.upgrades[id] || G.coins < U.cost || (U.needs && !G.upgrades[U.needs])) return false;
    spend(G, U.cost);
    G.upgrades[id] = true;
    if (id === 'beds1' || id === 'beds2' || id === 'beds3') for (let i = 0; i < COLS; i++) G.beds.push(newBed());
    if (id === 'boots' || id === 'tea') G.energy += 3;
    if (id === 'sprinkler') for (const b of G.beds) if (b.f && !ready(b)) b.wet = true;
    ev(G, 'upgrade', { id });
    return true;
}

function arrange(G, fl) {
    if (!Array.isArray(fl) || fl.length !== 3 || new Set(fl).size !== 3) return false;
    if (!fl.every((f) => FLOWERS[f] && count(G, f) > 0)) return false;
    for (const f of fl) take(G, f, 1);
    const value = bouquetValue(fl);
    G.bouquets.push({ flowers: [...fl], value });
    ev(G, 'arrange', { flowers: fl, value });
    return true;
}
