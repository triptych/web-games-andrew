// An auto-player: walks the valley, picks what it needs, crafts, befriends, delivers and climbs the ranks.
// Pure, like the sim. Used by the sim test (to prove the game can be finished and to tune it), by ?debug=1
// autoplay, and as the title screen's attract mode.
//
// botStep(G, B, dt) returns an input for step(); it also runs commands (act) directly when it is home or
// standing by a friend, the way a player would through the menus.

import { act, autoPick, countItem, countCat, nodeShows, npcState, hearts, pendingScene, giftTaste, trialStatus, shopStock,
    spellOn, atHome, bagUsed, parseKey, world, deviceOpen, aspectsMet, isNight, gateOpen } from './game.js';
import { findPath } from './world.js';
import { ITEMS, RECIPE, RECIPES, DEVICES } from './data/items.js';
import { FRIENDS, FRIEND_IDS, HEART } from './data/friends.js';
import { RANKS } from './data/story.js';
import { TIME, FRIENDSHIP } from '../config.js';

export function makeBot() {
    return { goal: null, path: null, pi: 0, stuckT: 0, bestD: Infinity, ban: {}, banDay: 0, homeDone: -1, visited: {}, wants: null, wantsAt: -1, wait: 0, log: [] };
}

// ------------------------------------------------------------------ what do we need?
const CAVE_OF = (it) => (it.spot === 'cave1' ? 'cave1' : it.spot === 'cave2' ? 'cave2' : 'over');

function reachable(G, it) {
    if (!it.spot) return false;
    if (it.spot === 'cave1') return G.rank >= 1;
    if (it.spot === 'cave2') return G.rank >= 3;
    return true;
}

/** Pick an item to fill a { cat } slot so that the recipe's aspects are met. */
function catChoice(G, recipe, cat) {
    const named = recipe.need.filter((n) => typeof n === 'string');
    const opts = Object.values(ITEMS).filter((it) => it.cat === cat && it.kind === 'raw' && reachable(G, it));
    const ok = opts.filter((it) => aspectsMet(recipe, [...named, it.id]));
    const pool = ok.length ? ok : opts;
    pool.sort((a, b) => countItem(G, b.id) - countItem(G, a.id) || (a.rarity > b.rarity ? 1 : -1));
    return pool[0]?.id;
}

/** Add what it takes to have n of id to need (raw items) and made (crafts), using have as a pool to draw from. */
function expand(G, id, n, need, made, have, depth = 0) {
    const h = Math.min(have[id] || 0, n);
    have[id] = (have[id] || 0) - h;
    n -= h;
    if (n <= 0 || depth > 6) return;
    const it = ITEMS[id];
    if (it.kind === 'raw') { need[id] = (need[id] || 0) + n; return; }
    const r = RECIPE[id];
    if (!r) return;
    const crafts = Math.ceil(n / r.out);
    made[id] = (made[id] || 0) + crafts * r.out;
    for (let c = 0; c < crafts; c++) {
        for (const nd of r.need) {
            if (typeof nd === 'string') expand(G, nd, 1, need, made, have, depth + 1);
            else if (nd.cat !== 'heirloom') { const pick = catChoice(G, r, nd.cat); if (pick) expand(G, pick, 1, need, made, have, depth + 1); }
        }
    }
}

export function computeWants(G) {
    const have = {};
    for (const box of [G.bag, G.pantry]) for (const k in box) { const { id } = parseKey(k); have[id] = (have[id] || 0) + box[k]; }
    const need = {}, made = {};
    const goal = (id, n) => expand(G, id, n, need, made, have);
    // 1. the rank trial
    const st = trialStatus(G);
    if (st) {
        const t = st.rank.trial;
        for (const [id, n] of Object.entries(t.give || {})) goal(id, n);
        if (t.brew && !G.brewed[t.brew] && !(t.give && t.give[t.brew])) goal(t.brew, 1);
    }
    // 2. the board
    for (const p of G.board) if (!p.done) { const it = ITEMS[p.item]; if (it.kind === 'made' ? RECIPE[p.item] && G.recipesKnown.includes(p.item) && deviceOpen(G, RECIPE[p.item].device) : reachable(G, it)) goal(p.item, p.n); }
    // 3. something each friend loves
    for (const id of FRIEND_IDS) {
        const lv = FRIENDS[id].loves.filter((x) => ITEMS[x].kind === 'raw' && reachable(G, ITEMS[x]) && ITEMS[x].rarity !== 'r');
        if (lv.length && !lv.some((x) => (have[x] || 0) > 0)) need[lv[0]] = (need[lv[0]] || 0) + 1;
    }
    // 4. the locket, once a sweetheart is close
    if (!G.partner && G.rank >= 2 && G.recipesKnown.includes('locket') && FRIEND_IDS.some((id) => FRIENDS[id].romance && hearts(G, id) >= 7)) goal('locket', 1);
    // 5. light for the caves
    const caveNeed = Object.keys(need).some((id) => ITEMS[id].spot === 'cave1' || ITEMS[id].spot === 'cave2');
    if (caveNeed && G.recipesKnown.includes('glowlight')) goal('glowlight', 1);
    if (Object.keys(need).some((id) => ITEMS[id].spot === 'cave2') && G.recipesKnown.includes('starlamp')) goal('starlamp', 1);
    // what is still short: subtract the satchel/pantry already counted in expand
    return { need, made };
}

// ------------------------------------------------------------------ the home routine
function homeRoutine(G, B) {
    const log = (m) => B.log.push(`d${G.day} ${m}`);
    for (const dev of ['alembic', 'kiln']) if (G.devices[dev]) act(G, { t: 'collect', device: dev });
    act(G, { t: 'stash' });
    for (let pass = 0; pass < 3; pass++) {
        G.board.forEach((p, i) => { if (!p.done && act(G, { t: 'deliver', idx: i }).ok) log(`deliver ${p.item}`); });
        const c = act(G, { t: 'claim' });
        if (c.ok) log(`RANK ${RANKS[c.rank].name}`);
        // try the hidden recipes when we hold their ingredients
        for (const r of RECIPES) {
            if (!r.hidden || G.recipesKnown.includes(r.id) || !deviceOpen(G, r.device)) continue;
            const picks = autoPick(G, r);
            if (picks && act(G, { t: 'experiment', device: r.device, picks, stirs: 2 }).ok) log(`discover ${r.id}`);
        }
        const { made } = computeWants(G);
        let crafted = true, guard = 0;
        while (crafted && guard++ < 40) {
            crafted = false;
            // shallowest first: a powder before the potion that needs it
            const order = RECIPES.filter((r) => made[r.id] && G.recipesKnown.includes(r.id) && deviceOpen(G, r.device));
            for (const r of order) {
                if (DEVICES[r.device].time && G.devices[r.device]) continue;
                if (countItem(G, r.id) >= (made[r.id] || 0) + (G.board.some((p) => !p.done && p.item === r.id) ? 0 : 0)) continue;
                if (!autoPick(G, r)) continue;
                const res = act(G, { t: 'craft', recipe: r.id, stirs: 2 });
                if (res.ok) { crafted = true; log(`craft ${r.id}`); break; }
            }
            if (crafted) { const w = computeWants(G); Object.assign(made, w.made); for (const k in made) if (!w.made[k]) delete made[k]; }
        }
    }
    // pack for the day: gifts, light, and room to forage
    act(G, { t: 'stash' });
    const takeOne = (id) => { const k = Object.keys(G.pantry).find((x) => parseKey(x).id === id); if (k) act(G, { t: 'take', key: k, n: 1 }); };
    for (const id of FRIEND_IDS) {
        const love = Object.keys(G.pantry).map((k) => parseKey(k).id).find((x) => giftTaste(id, x) === 'love' && ITEMS[x].cat !== 'heirloom' && !keepFor(G, x));
        if (love) takeOne(love);
    }
    if (G.partner === null) { const lk = Object.keys(G.pantry).find((k) => parseKey(k).id === 'locket'); if (lk) act(G, { t: 'take', key: lk, n: 1 }); }
    for (const sp of ['glowlight', 'starlamp', 'featherstep']) takeOne(sp);
    B.wantsAt = -1;
}
/** Items the plan still has a use for: don't give them away. */
function keepFor(G, id) {
    const st = trialStatus(G);
    if (st && st.rank.trial.give && st.rank.trial.give[id]) return true;
    if (G.board.some((p) => !p.done && p.item === id)) return true;
    return ['moonmilk', 'amberglow', 'starlamp', 'starmetal', 'glowlight', 'moonwater', 'moonsalt', 'locket', 'lavdust'].includes(id);
}

// ------------------------------------------------------------------ friends
function visitFriend(G, B, id) {
    const log = (m) => B.log.push(`d${G.day} ${m}`);
    B.visited[id] = G.day;
    for (let i = 0; i < 4; i++) {
        const r = act(G, { t: 'talk', npc: id });
        if (r.scene === undefined || r.scene === null) break;
        const opts = r.choice ? r.choice.options : [];
        let best = 0;
        opts.forEach((o, j) => { if (o.pts > opts[best].pts) best = j; });
        const s = act(G, { t: 'scene', npc: id, scene: r.scene, choice: best });
        if (s.ok) log(`scene ${id} ${r.scene}`);
    }
    // the locket
    const lk = Object.keys(G.bag).find((k) => parseKey(k).id === 'locket');
    if (lk && FRIENDS[id].romance && !G.partner && hearts(G, id) >= FRIENDSHIP.romanceCap) {
        if (act(G, { t: 'gift', npc: id, key: lk }).ok) log(`LOCKET ${id}`);
        act(G, { t: 'talk', npc: id });
        const sc = pendingScene(G, id);
        if (sc === 'locket') act(G, { t: 'scene', npc: id, scene: 'locket' });
    }
    // a gift: the best thing in the satchel they'll like, that we don't need
    if (G.friends[id].gifted !== G.day) {
        let best = null, bs = 0;
        for (const k of Object.keys(G.bag)) {
            const { id: it, q } = parseKey(k);
            if (ITEMS[it].cat === 'heirloom' || it === 'locket' || keepFor(G, it)) continue;
            const t = giftTaste(id, it);
            const s = { love: 3, like: 2, neutral: 0, dislike: -1 }[t] + q * 0.1;
            if (s > bs) { bs = s; best = k; }
        }
        if (best) act(G, { t: 'gift', npc: id, key: best });
    }
    // Grubnik's wagon: a bigger satchel when we can afford it
    if (id === 'grubnik') {
        const stock = shopStock(G);
        const i = stock.findIndex((s) => s.upgrade);
        if (i >= 0 && G.silver >= stock[i].price + 20) { const r = act(G, { t: 'buy', idx: i }); if (r.ok) log(`satchel ${G.bagSlots}`); }
    }
}

// ------------------------------------------------------------------ choosing where to go
function chooseGoal(G, B) {
    const W = world(G), p = G.player;
    if (B.banDay !== G.day) { B.ban = {}; B.banDay = G.day; }
    if (B.wantsAt !== G.day * 10000 + Math.floor(G.clock / 30)) { B.wants = computeWants(G); B.wantsAt = G.day * 10000 + Math.floor(G.clock / 30); }
    const need = B.wants.need;
    const needNight = Object.keys(need).some((id) => ITEMS[id].when === 'night');
    const homeBy = needNight && G.rank >= 1 ? 24 * 60 + 30 : 21 * 60;
    const full = bagUsed(G) >= G.bagSlots - 1;

    // time to go home?
    if (G.clock >= homeBy || full) {
        if (G.zone !== 'over') return { kind: 'warp' };
        return { kind: 'home', x: W.stations.door.x, z: W.stations.door.z + 2.5 };
    }
    // a home visit each morning or when crafting is waiting
    if (G.zone === 'over' && atHome(G) && B.homeDone !== G.day * 100 + Math.floor(G.clock / 120)) return { kind: 'home', x: W.stations.door.x, z: W.stations.door.z + 2.5 };

    const cands = [];
    // nodes we need, in this zone; nodes in a cave we can enter
    for (const n of W.nodes) {
        if (B.ban['n' + n.id]) continue;
        const it = ITEMS[n.item];
        const wanted = (need[n.item] || 0) > countItem(G, n.item, 1, true);
        if (!wanted && (it.rarity === 'c' || G.zone !== 'over')) continue;
        if (!nodeShows(G, n)) continue;
        const d = n.zone === G.zone ? Math.hypot(n.x - p.x, n.z - p.z) : Infinity;
        if (n.zone !== G.zone) {
            if (G.zone === 'over' && wanted && caveReady(G, n.zone)) cands.push({ kind: 'gate', zone: n.zone, x: W.L.mouth.x, z: W.L.mouth.z, score: Math.hypot(W.L.mouth.x - p.x, W.L.mouth.z - p.z) * 0.8 + 30 });
            if (G.zone === 'cave1' && n.zone === 'cave2' && wanted && caveReady(G, 'cave2')) cands.push({ kind: 'gate', zone: 'cave2', x: W.caves.cave1.far.x, z: W.caves.cave1.far.z, score: 20 });
            continue;
        }
        cands.push({ kind: 'node', id: n.id, x: n.x, z: n.z, score: d * (wanted ? 1 : 2.5) + (wanted ? 0 : 40) });
    }
    // friends who are out and not yet seen today
    if (G.zone === 'over') {
        for (const id of FRIEND_IDS) {
            if (B.visited[id] === G.day || B.ban['f' + id]) continue;
            const s = npcState(G, id);
            if (!s.present) continue;
            cands.push({ kind: 'npc', id, x: s.x, z: s.z, score: Math.hypot(s.x - p.x, s.z - p.z) * 0.7 - 15 });
        }
    }
    // with nothing wanted in sight, wander for common things (XP, gifts)
    if (!cands.length) {
        if (G.zone !== 'over') return { kind: 'warp' };
        for (const n of W.nodes) {
            if (n.zone !== 'over' || B.ban['n' + n.id] || !nodeShows(G, n)) continue;
            cands.push({ kind: 'node', id: n.id, x: n.x, z: n.z, score: Math.hypot(n.x - p.x, n.z - p.z) });
        }
    }
    if (!cands.length) return { kind: 'home', x: W.stations.door.x, z: W.stations.door.z + 2.5 };
    cands.sort((a, b) => a.score - b.score);
    return cands[0];
}
function caveReady(G, zone) {
    if (zone === 'cave1') return G.rank >= 1 && (spellOn(G, 'glowlight') || countItem(G, 'glowlight', 1, true) > 0);
    if (zone === 'cave2') return G.rank >= 3 && (spellOn(G, 'starlamp') || countItem(G, 'starlamp', 1, true) > 0) && (G.zone === 'cave1' || spellOn(G, 'glowlight') || countItem(G, 'glowlight', 1, true) > 0);
    return true;
}

// ------------------------------------------------------------------ the step
const NONE = { mx: 0, mz: 0, run: false, a: false };
export function botStep(G, B, dt = 1 / 120) {
    if (B.wait > 0) { B.wait -= dt; return NONE; }
    const W = world(G), p = G.player;
    // a new day resets the plan
    if (B.day !== G.day) { B.day = G.day; B.goal = null; B.path = null; }

    // bedtime
    if (G.zone === 'over' && atHome(G) && G.clock >= TIME.bedAfter) {
        const g = B.goal;
        if (!g || g.kind === 'home') {
            if (B.homeDone !== G.day * 100 + Math.floor(G.clock / 120)) { homeRoutine(G, B); B.homeDone = G.day * 100 + Math.floor(G.clock / 120); }
            const need = computeWants(G).need;
            const nightWork = G.rank >= 1 && G.clock < 24 * 60 && Object.keys(need).some((id) => ITEMS[id].when === 'night');
            if (!nightWork || G.clock >= 24 * 60) { act(G, { t: 'sleep' }); B.goal = null; return NONE; }
        }
    }

    if (!B.goal) {
        B.goal = chooseGoal(G, B);
        B.path = null; B.stuckT = 0; B.bestD = Infinity;
        if (B.goal.kind === 'warp') { act(G, { t: 'home' }); B.goal = null; return NONE; }
    }
    const g = B.goal;
    // a friend moves: follow
    if (g.kind === 'npc') {
        const s = npcState(G, g.id);
        if (!s.present) { B.goal = null; return NONE; }
        if (Math.hypot(s.x - g.x, s.z - g.z) > 3) { g.x = s.x; g.z = s.z; B.path = null; }
    }
    // arrived?
    const d = Math.hypot(g.x - p.x, g.z - p.z);
    const reach = g.kind === 'node' ? 1.6 : g.kind === 'npc' ? 2.4 : 2.2;
    if (d < reach) return arrive(G, B, g);

    // stuck?
    if (d < B.bestD - 0.3) { B.bestD = d; B.stuckT = 0; } else B.stuckT += dt;
    if (B.stuckT > 4) {
        B.ban[g.kind === 'node' ? 'n' + g.id : g.kind === 'npc' ? 'f' + g.id : 'x'] = true;
        B.goal = null;
        return NONE;
    }
    // follow the path
    if (!B.path) {
        const pts = findPath(W, G.zone, p.x, p.z, g.x, g.z);
        if (!pts) { B.ban[g.kind === 'node' ? 'n' + g.id : g.kind === 'npc' ? 'f' + g.id : 'x'] = true; B.goal = null; return NONE; }
        B.path = pts; B.pi = 0;
    }
    let wp = B.path[Math.min(B.pi, B.path.length - 1)];
    while (B.pi < B.path.length - 1 && Math.hypot(wp.x - p.x, wp.z - p.z) < 1.0) { B.pi++; wp = B.path[B.pi]; }
    if (B.pi >= B.path.length - 1) wp = { x: g.x, z: g.z };
    const dx = wp.x - p.x, dz = wp.z - p.z, l = Math.hypot(dx, dz) || 1;
    return { mx: dx / l, mz: dz / l, run: true, a: false };
}

function arrive(G, B, g) {
    const W = world(G);
    B.goal = null;
    if (g.kind === 'node') {
        if (G.near && G.near.kind === 'node' && G.near.id === g.id) return { ...NONE, a: true };
        B.ban['n' + g.id] = true;
        return NONE;
    }
    if (g.kind === 'npc') { visitFriend(G, B, g.id); B.wait = 0.5; return NONE; }
    if (g.kind === 'home') {
        homeRoutine(G, B);
        B.homeDone = G.day * 100 + Math.floor(G.clock / 120);
        B.wait = 0.5;
        return NONE;
    }
    if (g.kind === 'gate') {
        const spell = g.zone === 'cave2' ? 'starlamp' : 'glowlight';
        if (g.zone === 'cave2' && G.zone === 'over' && !spellOn(G, 'glowlight')) drink(G, 'glowlight');
        if (!spellOn(G, spell)) drink(G, spell);
        if (!gateOpen(G, g.zone).ok) { B.ban.x = true; return NONE; }
        if (G.near && G.near.kind === 'gate') return { ...NONE, a: true };
        B.ban.x = true;
    }
    void W;
    return NONE;
}
function drink(G, spell) {
    const k = Object.keys(G.bag).find((x) => parseKey(x).id === spell);
    if (k) act(G, { t: 'drink', key: k });
}

export { countCat, HEART };
