// Trinket Trove: the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// Every player action is a command for act(G, cmd); the view reads G and drains G.events.
//
// Commands
//   { t: 'open' }                 open the chest (a pending find is first kept if new, sold if not)
//   { t: 'keep' } / { t: 'sell' } decide the pending find
//   { t: 'sellHoard', uid }       sell one duplicate from the satchel ({ all: true } sells every one)
//   { t: 'tradeup', kind }        give TRADEUP.cost duplicates of a kind for a new find of that kind
//   { t: 'upgrade', id }          buy the next level of an upgrade
//   { t: 'chest' }                buy the next chest tier
//   { t: 'focus', kind }          set (or with kind null, clear) the chest's focus
//   { t: 'buy', slot }            buy an item from the store
//   { t: 'restock' }              pay to restock the store now
//   { t: 'scene' }                the player has watched the next story scene

import {
    CHESTS, colorWeights, UPGRADES, upgradeCost, SEEKER_PER_LEVEL, APPRAISER_PER_LEVEL, HOARD,
    LUCKY, FOCUS, tradeupCost, NEW_FIND_BONUS, STORE, RANKS,
} from '../config.js';
import { makeRng } from '../../../lib/core/rng.js';
import { STORY, LAST } from './data/story.js';
import {
    ITEMS, NB, NC, NU, uidOf, baseOf, colorOf, uidValue, GROUPS, GROUPS_OF_UID, BASES_BY_RARITY,
    BASES_BY_KIND, KINDS, GROUP_BY_ID,
} from './data/catalog.js';

export const SAVE_V = 1;
const BROAD = new Set(['kind', 'size', 'use', 'from']);

export function newGame(seed = 1) {
    const G = {
        v: SAVE_V,
        seed,
        rng: makeRng(seed, { hashSeed: true }),
        coins: 0,
        opens: 0,
        tier: 0,
        up: { luck: 0, seeker: 0, satchel: 0, appraiser: 0 },
        focus: null,
        found: new Array(NU).fill(0),       // 1 once a uid has been kept (pasted into the scrapbook)
        hoard: {},                          // uid -> duplicates in the satchel
        pending: null,                      // { uid, isNew, lucky } the find waiting for Keep or Sell
        done: new Array(GROUPS.length).fill(0),
        lucky: 0,                           // opens since the last lucky open
        store: { stock: [], wanted: [], next: 0 },
        rank: 0,
        ended: 0,
        chapter: 0,                         // Bixie's story: the chapter whose goal is active
        scene: 0,                           // story scenes watched (scene k plays when chapter k begins)
        stats: { kept: 0, sold: 0, earned: 0, fromSets: 0, legendary: 0, prismatic: 0, tradeups: 0, bought: 0 },
        events: [],
    };
    restock(G);
    return G;
}

// ------------------------------------------------------------------ queries
export const hoardCount = (G) => Object.values(G.hoard).reduce((a, n) => a + n, 0);
export const hoardCap = (G) => HOARD.base + HOARD.perLevel * G.up.satchel;
export const foundCount = (G) => G.found.reduce((a, f) => a + f, 0);
export const baseFound = (G, b) => { for (let c = 0; c < NC; c++) if (G.found[uidOf(b, c)]) return true; return false; };
export const isWanted = (G, uid) => G.store.wanted.includes(baseOf(uid));

export function sellValue(G, uid) {
    const w = isWanted(G, uid) ? STORE.wantedMult : 1;
    return Math.max(1, Math.round(uidValue(uid) * (1 + APPRAISER_PER_LEVEL * G.up.appraiser) * w));
}

export function groupProgress(G, gi) {
    const g = GROUPS[gi];
    let have = 0;
    for (const slot of g.slots) if (slot.some((u) => G.found[u])) have++;
    return { have, total: g.slots.length };
}

/** Odds of each rarity from the current chest, as fractions. */
export function rarityOdds(tier) {
    const w = CHESTS[tier].rarity, s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
}
export function colorOdds(G) {
    const w = colorWeights(G.tier, G.up.luck), s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
}

export function undiscoveredInKind(G, kind) {
    const out = [];
    for (const b of BASES_BY_KIND[kind]) for (let c = 0; c < NC; c++) if (!G.found[uidOf(b, c)]) out.push(uidOf(b, c));
    return out;
}
/** Duplicates of a kind a trade-up costs right now. */
export function tradeupPrice(G, kind) {
    const total = BASES_BY_KIND[kind].length * NC;
    return tradeupCost((total - undiscoveredInKind(G, kind).length) / total);
}
export function hoardOfKind(G, kind) {
    let n = 0;
    for (const k in G.hoard) if (ITEMS[baseOf(+k)].kind === kind) n += G.hoard[k];
    return n;
}

// ------------------------------------------------------------------ draws
function weighted(rng, w) {
    let s = 0;
    for (const x of w) s += x;
    let r = rng() * s;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
    return w.length - 1;
}

function drawOnce(G, lucky) {
    const rw = CHESTS[G.tier].rarity.slice();
    if (lucky) for (let r = 0; r < LUCKY.minRarity; r++) rw[r] = 0;
    let rar = weighted(G.rng, rw);
    while (!BASES_BY_RARITY[rar].length) rar--;
    const pool = BASES_BY_RARITY[rar];
    const fw = G.focus && G.tier >= FOCUS.fromTier ? pool.map((b) => (ITEMS[b].kind === G.focus ? FOCUS.weight : 1)) : null;
    const b = fw ? pool[weighted(G.rng, fw)] : pool[Math.floor(G.rng() * pool.length)];
    const c = weighted(G.rng, colorWeights(G.tier, G.up.luck, lucky));
    return uidOf(b, c);
}

/** One chest draw: the Seeker's Lens may redraw a duplicate once. */
export function draw(G, lucky = false) {
    let uid = drawOnce(G, lucky);
    if (G.found[uid] && G.up.seeker && G.rng() < SEEKER_PER_LEVEL * G.up.seeker) uid = drawOnce(G, lucky);
    return uid;
}

function restock(G) {
    const stock = [];
    const seen = new Set();
    for (let i = 0; i < STORE.slots; i++) {
        // the store looks hard for things you have not got yet
        let uid = draw(G);
        for (let k = 0; k < STORE.seek && (G.found[uid] || seen.has(uid)); k++) uid = draw(G);
        seen.add(uid);
        stock.push({ uid, price: Math.round(uidValue(uid) * STORE.markup / 5) * 5 || 5, sold: 0 });
    }
    const wanted = [];
    for (let k = 0; wanted.length < STORE.wanted && k < 50; k++) {
        const pool = BASES_BY_RARITY[weighted(G.rng, [60, 30, 10, 0, 0])];
        const pick = pool[Math.floor(G.rng() * pool.length)];
        if (!wanted.includes(pick)) wanted.push(pick);
    }
    G.store.stock = stock;
    G.store.wanted = wanted;
    G.store.next = G.opens + STORE.every;
}

// ------------------------------------------------------------------ collection
function paste(G, uid, bonus = true) {
    G.found[uid] = 1;
    if (bonus) earn(G, Math.round(uidValue(uid) * NEW_FIND_BONUS));
    G.stats.kept++;
    if (ITEMS[baseOf(uid)].rarity === 4) G.stats.legendary++;
    if (colorOf(uid) === 5) G.stats.prismatic++;
    for (const gi of GROUPS_OF_UID[uid]) {
        if (G.done[gi]) continue;
        if (GROUPS[gi].slots.every((slot) => slot.some((u) => G.found[u]))) {
            G.done[gi] = 1;
            const reward = GROUPS[gi].reward;
            G.coins += reward;
            G.stats.earned += reward;
            G.stats.fromSets += reward;
            G.events.push({ type: 'set', gi, reward });
        }
    }
    const n = G.done.reduce((a, d) => a + d, 0);
    let rank = 0;
    for (let r = 0; r < RANKS.length; r++) if (n >= RANKS[r][0]) rank = r;
    if (rank > G.rank) { G.rank = rank; G.events.push({ type: 'rank', rank }); }
    if (!G.ended && GROUPS.every((g, gi) => !BROAD.has(g.type) || G.done[gi])) {
        G.ended = 1;
        G.events.push({ type: 'curator' });
    }
}

function deny(G, why) { G.events.push({ type: 'deny', why }); return false; }

function keep(G) {
    const p = G.pending;
    if (!p) return false;
    if (!G.found[p.uid]) {
        G.pending = null;
        G.events.push({ type: 'keep', uid: p.uid, isNew: true });
        paste(G, p.uid);
        return true;
    }
    if (hoardCount(G) >= hoardCap(G)) { G.events.push({ type: 'full' }); return false; }
    G.hoard[p.uid] = (G.hoard[p.uid] || 0) + 1;
    G.pending = null;
    G.events.push({ type: 'keep', uid: p.uid, isNew: false });
    return true;
}

function earn(G, coins) { G.coins += coins; G.stats.earned += coins; }

function sell(G, uid) {
    const coins = sellValue(G, uid);
    const wanted = isWanted(G, uid);
    if (wanted) G.store.wanted = G.store.wanted.filter((b) => b !== baseOf(uid));
    earn(G, coins);
    G.stats.sold++;
    G.events.push({ type: 'sell', uid, coins, wanted });
    return coins;
}

/** What tapping the chest again does with a pending find: keep it if new, sell it if not. */
export const quickChoice = (G) => (G.pending ? (G.found[G.pending.uid] ? 'sell' : 'keep') : null);

function resolveQuick(G) {
    if (!G.pending) return;
    if (quickChoice(G) === 'keep') keep(G);
    else { const uid = G.pending.uid; G.pending = null; sell(G, uid); }
}

// ------------------------------------------------------------------ the story
/** Progress on a story goal: { have, need }. */
export function storyGoal(G, goal) {
    if (!goal) return { have: 0, need: 0 };
    const doneOf = (type) => GROUPS.reduce((a, g, gi) => a + (G.done[gi] && (type === 'broad' ? BROAD.has(g.type) : g.type === type) ? 1 : 0), 0);
    switch (goal.t) {
        case 'found': return { have: Math.min(goal.n, foundCount(G)), need: goal.n };
        case 'bases': { let n = 0; for (let b = 0; b < NB; b++) if (baseFound(G, b)) n++; return { have: Math.min(goal.n, n), need: goal.n }; }
        case 'tier': return { have: Math.min(goal.n, G.tier), need: goal.n };
        case 'finishes': {
            let gild = 0, prism = 0;
            for (let u = 0; u < NU; u++) if (G.found[u]) { if (colorOf(u) === 4) gild = 1; else if (colorOf(u) === 5) prism = 1; }
            return { have: gild + prism, need: 2 };
        }
        case 'sets': return { have: Math.min(goal.n, G.done.reduce((a, d) => a + d, 0)), need: goal.n };
        case 'kindSet': return { have: Math.min(1, doneOf('kind')), need: 1 };
        case 'fromSets': return { have: Math.min(goal.n, doneOf('from')), need: goal.n };
        case 'broad': return { have: Math.min(goal.n, doneOf('broad')), need: goal.n };
    }
    return { have: 0, need: 1 };
}

function checkStory(G) {
    while (G.chapter < LAST) {
        const ch = STORY[G.chapter];
        const p = storyGoal(G, ch.goal);
        if (p.have < p.need) break;
        G.coins += ch.reward;
        G.stats.earned += ch.reward;
        G.chapter++;
        G.events.push({ type: 'chapter', ch: G.chapter, reward: ch.reward });
    }
}

// ------------------------------------------------------------------ the one entry point
export function act(G, cmd) {
    if (cmd.t === 'scene') {
        if (G.scene > G.chapter) return false;
        G.scene++;
        return true;
    }
    const r = actInner(G, cmd);
    checkStory(G);
    return r;
}

function actInner(G, cmd) {
    switch (cmd.t) {
        case 'open': {
            resolveQuick(G);
            G.lucky++;
            const lucky = G.lucky >= LUCKY.every;
            if (lucky) G.lucky = 0;
            const uid = draw(G, lucky);
            G.opens++;
            G.pending = { uid, isNew: !G.found[uid], lucky };
            G.events.push({ type: 'open', uid, isNew: !G.found[uid], lucky, rarity: ITEMS[baseOf(uid)].rarity, color: colorOf(uid) });
            if (G.opens >= G.store.next) { restock(G); G.events.push({ type: 'restock', paid: false }); }
            return true;
        }
        case 'keep': return keep(G);
        case 'sell': {
            if (!G.pending) return false;
            const uid = G.pending.uid;
            G.pending = null;
            sell(G, uid);
            return true;
        }
        case 'sellHoard': {
            if (cmd.all) {
                const keys = Object.keys(G.hoard).map(Number).sort((a, b) => a - b);
                if (!keys.length) return false;
                for (const u of keys) while (G.hoard[u]) { G.hoard[u]--; sell(G, u); }
                G.hoard = {};
                return true;
            }
            const u = cmd.uid;
            if (!G.hoard[u]) return false;
            G.hoard[u]--;
            if (!G.hoard[u]) delete G.hoard[u];
            sell(G, u);
            return true;
        }
        case 'tradeup': {
            const kind = cmd.kind;
            if (!KINDS[kind]) return false;
            const open = undiscoveredInKind(G, kind);
            if (!open.length) return deny(G, 'tradeup-done');
            const price = tradeupPrice(G, kind);
            if (hoardOfKind(G, kind) < price) return deny(G, 'tradeup-few');
            // give up the cheapest duplicates of the kind first
            const mine = Object.keys(G.hoard).map(Number).filter((u) => ITEMS[baseOf(u)].kind === kind)
                .sort((a, b) => uidValue(a) - uidValue(b) || a - b);
            let left = price;
            for (const u of mine) {
                while (left && G.hoard[u]) { G.hoard[u]--; left--; }
                if (!G.hoard[u]) delete G.hoard[u];
                if (!left) break;
            }
            const rw = CHESTS[G.tier].rarity, cw = colorWeights(G.tier, G.up.luck);
            const uid = open[weighted(G.rng, open.map((u) => rw[ITEMS[baseOf(u)].rarity] * cw[colorOf(u)]))];
            G.stats.tradeups++;
            G.events.push({ type: 'tradeup', uid, kind });
            paste(G, uid, false);
            return true;
        }
        case 'upgrade': {
            const u = UPGRADES[cmd.id];
            if (!u) return false;
            const lv = G.up[cmd.id];
            if (lv >= u.max) return deny(G, 'max');
            const cost = upgradeCost(cmd.id, lv);
            if (G.coins < cost) return deny(G, 'coins');
            G.coins -= cost;
            G.up[cmd.id]++;
            G.events.push({ type: 'upgrade', id: cmd.id, level: G.up[cmd.id] });
            return true;
        }
        case 'chest': {
            if (G.tier >= CHESTS.length - 1) return deny(G, 'max');
            const cost = CHESTS[G.tier + 1].cost;
            if (G.coins < cost) return deny(G, 'coins');
            G.coins -= cost;
            G.tier++;
            G.events.push({ type: 'tier', tier: G.tier });
            return true;
        }
        case 'focus': {
            if (cmd.kind !== null && !KINDS[cmd.kind]) return false;
            if (G.tier < FOCUS.fromTier) return deny(G, 'locked');
            G.focus = cmd.kind;
            G.events.push({ type: 'focus', kind: cmd.kind });
            return true;
        }
        case 'buy': {
            const s = G.store.stock[cmd.slot];
            if (!s || s.sold) return false;
            if (G.coins < s.price) return deny(G, 'coins');
            const isNew = !G.found[s.uid];
            if (!isNew && hoardCount(G) >= hoardCap(G)) { G.events.push({ type: 'full' }); return false; }
            G.coins -= s.price;
            s.sold = 1;
            G.stats.bought++;
            G.events.push({ type: 'buy', uid: s.uid, isNew });
            if (isNew) paste(G, s.uid, false);
            else G.hoard[s.uid] = (G.hoard[s.uid] || 0) + 1;
            return true;
        }
        case 'restock': {
            const cost = restockCost(G);
            if (G.coins < cost) return deny(G, 'coins');
            G.coins -= cost;
            restock(G);
            G.events.push({ type: 'restock', paid: true });
            return true;
        }
    }
    return false;
}

export const restockCost = (G) => STORE.rerollBase * (G.tier + 1);

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, found, done, ...rest } = G;
    // completed groups are saved by id, so a later catalogue that adds groups keeps them
    const doneIds = GROUPS.filter((g, gi) => done[gi]).map((g) => g.id);
    return JSON.parse(JSON.stringify({ ...rest, found: found.join(''), done: doneIds, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const { rngState, found, done, ...rest } = d;
    if (typeof found !== 'string' || !Array.isArray(done)) throw new Error('bad save');
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    // the catalogue can grow in a later version: pad, never truncate what the player found
    G.found = new Array(NU).fill(0);
    for (let i = 0; i < Math.min(NU, found.length); i++) G.found[i] = found[i] === '1' ? 1 : 0;
    G.done = new Array(GROUPS.length).fill(0);
    for (const id of done) if (GROUP_BY_ID[id] !== undefined) G.done[GROUP_BY_ID[id]] = 1;
    G.rng.setState(rngState);
    if (!Number.isInteger(G.chapter)) G.chapter = 0;   // a save from before the story: it catches up on the next command
    if (!Number.isInteger(G.scene)) G.scene = 0;
    return G;
}

export { NB, NU };
