// The guide: where to go next for today's errands and the rank trial, and what a click on the world means.
// Pure, like the rest of the sim. The view draws an arrow toward nextGoal(G) and the HUD names it; a click goes
// through pickAt() and act({ t: 'goto' }).

import { countItem, nodeShows, npcState, trialStatus, autoPick, deviceOpen, gateOpen, spellOn, world } from './game.js';
import { ITEMS, RECIPE, DEVICES } from './data/items.js';
import { FRIENDS, FRIEND_IDS } from './data/friends.js';

const DEVICE_AT = { mortar: 'the mortar', cauldron: 'the cauldron', alembic: 'the alembic', kiln: 'the Moon Kiln' };

/** The nearest node of an item showing now, in this zone or through a cave gate; null if none. */
function nearestNode(G, itemId, pred = null) {
    const W = world(G), p = G.player;
    let best = null, bd = Infinity;
    for (const n of W.nodes) {
        if (pred ? !pred(ITEMS[n.item]) : n.item !== itemId) continue;
        if (!nodeShows(G, n)) continue;
        let d, goal;
        if (n.zone === G.zone) { d = Math.hypot(n.x - p.x, n.z - p.z); goal = { kind: 'node', id: n.id, item: n.item, x: n.x, z: n.z }; }
        else {
            const g = gateGoal(G, n.zone);
            if (!g) continue;
            d = Math.hypot(g.x - p.x, g.z - p.z) + 40;   // a cave trip costs more than the walk
            goal = { ...g, item: n.item };
        }
        if (d < bd) { bd = d; best = goal; }
    }
    return best;
}

/** The way toward another zone from this one, or null if it can't be entered yet (rank). */
function gateGoal(G, zone) {
    const W = world(G);
    if (zone === G.zone) return null;
    if (G.zone === 'over') {
        // into Glimmerdeep (and on down to the Grotto from there)
        if (G.rank < 1 || (zone === 'cave2' && G.rank < 3)) return null;
        const lit = spellOn(G, 'glowlight') || countItem(G, 'glowlight', 1, true) > 0;
        if (!lit) return null;
        return { kind: 'gate', id: 'cave1', x: W.L.mouth.x, z: W.L.mouth.z, via: 'Glimmerdeep' };
    }
    if (G.zone === 'cave1' && zone === 'cave2') {
        if (!gateOpen(G, 'cave2').ok && !(G.rank >= 3 && countItem(G, 'starlamp', 1, true) > 0)) return null;
        const C = W.caves.cave1;
        return { kind: 'gate', id: 'cave2', x: C.far.x, z: C.far.z, via: 'the Grotto' };
    }
    // back up and out
    const C = W.caves[G.zone];
    return { kind: 'gate', id: G.zone === 'cave1' ? 'over' : 'cave1up', x: C.entry.x, z: C.entry.z, via: G.zone === 'cave1' ? 'Cragside' : 'Glimmerdeep' };
}

/** A station at the tower, reached from wherever you are (out of a cave first). */
function homeGoal(G, station) {
    if (G.zone !== 'over') return gateGoal(G, 'over');
    const s = world(G).stations[station];
    return { kind: station === 'orrin' ? 'master' : 'station', id: station, x: s.x, z: s.z };
}

/** How to get one more of an item: a node to pick, a device to craft at, or null. depth guards recipe chains. */
function obtain(G, id, minQ, depth = 0) {
    const it = ITEMS[id];
    if (!it || depth > 3) return null;
    if (it.kind === 'raw') return nearestNode(G, id);
    const r = RECIPE[id];
    if (!r || !G.recipesKnown.includes(id) || !deviceOpen(G, r.device)) return null;
    if (DEVICES[r.device].time && G.devices[r.device]) return null;            // busy: wait for it
    if (autoPick(G, r, true)) return { ...homeGoal(G, r.device), craft: id };
    // short of something: the first missing named ingredient, then a slot filled by category
    for (const nd of r.need) {
        if (typeof nd === 'string') {
            if (countItem(G, nd) > 0) continue;
            const g = obtain(G, nd, 1, depth + 1);
            if (g) return g;
        }
    }
    for (const nd of r.need) {
        if (typeof nd === 'string' || nd.cat === 'heirloom') continue;
        const g = nearestNode(G, null, (x) => x.cat === nd.cat && x.kind === 'raw');
        if (g) return g;
    }
    return null;
}

const need = (n, it) => `${n}× ${it.name}`;
const whose = (post) => (post.from === 'orrin' ? "Orrin's errand" : `${FRIENDS[post.from].name.split(' ')[0]}'s errand`);

/**
 * The next place to go for the errands and the trial, or null. { kind, id, x, z, zone, text, why }:
 * kind is 'node', 'station', 'master', 'gate' or 'npc', like findNear, so arriving can act on it.
 */
export function nextGoal(G) {
    const st = trialStatus(G);
    const out = (g, text, why) => (g ? { ...g, zone: G.zone, text, why } : null);
    // 1. ready to rank up
    if (st && st.ready) return out(homeGoal(G, 'orrin'), G.zone === 'over' ? 'Talk to Master Orrin' : `Head out to ${homeGoal(G, 'orrin').via}`, `${st.rank.name} trial`);
    // 2. an errand you can hand in
    for (const p of G.board) {
        if (p.done || countItem(G, p.item, p.minQ) < p.n) continue;
        return out(homeGoal(G, 'board'), G.zone === 'over' ? `Deliver ${need(p.n, ITEMS[p.item])}` : `Head out to ${homeGoal(G, 'board').via}`, whose(p));
    }
    // 3. what the errands and the trial still want, in that order
    const wants = [];
    for (const p of G.board) if (!p.done) wants.push({ id: p.item, n: p.n, minQ: p.minQ, why: whose(p) });
    if (st) {
        const t = st.rank.trial;
        if (t.brew && !G.brewed[t.brew]) wants.push({ id: t.brew, n: 1, minQ: 1, why: `${st.rank.name} trial` });
        for (const [id, n] of Object.entries(t.give || {})) wants.push({ id, n, minQ: 1, why: `${st.rank.name} trial` });
    }
    // the closest thing that moves any of them on (a cave or the workshop counts as a little further)
    let best = null, bd = Infinity;
    const p = G.player;
    for (const w of wants) {
        const have = countItem(G, w.id, w.minQ);
        if (have >= w.n) continue;
        const g = obtain(G, w.id, w.minQ);
        if (!g) continue;
        const d = Math.hypot(g.x - p.x, g.z - p.z) + (g.kind === 'gate' ? 40 : 0);
        if (d >= bd) continue;
        bd = d;
        const it = ITEMS[w.id];
        let text;
        if (g.kind === 'node') text = g.item === w.id ? `Pick ${it.name} (${have}/${w.n})` : `Pick ${ITEMS[g.item].name} for ${it.name}`;
        else if (g.craft) text = G.zone === 'over' ? `Make ${ITEMS[g.craft].name} at ${DEVICE_AT[RECIPE[g.craft].device]}` : `Head out to ${g.via}`;
        else if (g.kind === 'gate') text = `Go to ${g.via} for ${ITEMS[g.item]?.name || it.name}`;
        else text = it.name;
        best = out(g, text, w.why);
    }
    if (best) return best;
    return null;
}

/** What a click near (x, z) means: the nearest thing you can use within reach of the spot, or null for plain ground. */
export function pickAt(G, x, z) {
    const W = world(G);
    let best = null, bd = Infinity;
    const take = (d, r, o) => { if (d < r && d < bd) { bd = d; best = o; } };
    for (const n of W.nodes) {
        if (n.zone !== G.zone || Math.abs(n.x - x) > 3 || Math.abs(n.z - z) > 3) continue;
        if (nodeShows(G, n)) take(Math.hypot(n.x - x, n.z - z), 1.4, { kind: 'node', id: n.id, x: n.x, z: n.z });
    }
    if (G.zone === 'over') {
        for (const id of FRIEND_IDS) {
            const s = npcState(G, id);
            if (s.present) take(Math.hypot(s.x - x, s.z - z), 1.6, { kind: 'npc', id, x: s.x, z: s.z });
        }
        for (const [id, s] of Object.entries(W.stations)) {
            if (id === 'alembic' && !deviceOpen(G, 'alembic') && !G.devices.alembic) continue;
            if (id === 'kiln' && !deviceOpen(G, 'kiln') && !G.devices.kiln) continue;
            take(Math.hypot(s.x - x, s.z - z), 1.6, { kind: id === 'orrin' ? 'master' : 'station', id, x: s.x, z: s.z });
        }
        take(Math.hypot(W.L.mouth.x - x, W.L.mouth.z - z), 2.5, { kind: 'gate', id: 'cave1', x: W.L.mouth.x, z: W.L.mouth.z });
    } else {
        const C = W.caves[G.zone];
        take(Math.hypot(C.entry.x - x, C.entry.z - z), 2.5, { kind: 'gate', id: G.zone === 'cave1' ? 'over' : 'cave1up', x: C.entry.x, z: C.entry.z });
        if (G.zone === 'cave1') take(Math.hypot(C.far.x - x, C.far.z - z), 2.5, { kind: 'gate', id: 'cave2', x: C.far.x, z: C.far.z });
    }
    return best;
}

/** Everything a click could land on, for picking on screen (the view projects these and takes the closest). */
export function pickables(G, range = 45) {
    const W = world(G), p = G.player, list = [];
    for (const n of W.nodes) {
        if (n.zone !== G.zone || Math.abs(n.x - p.x) > range || Math.abs(n.z - p.z) > range) continue;
        if (nodeShows(G, n)) list.push({ kind: 'node', id: n.id, x: n.x, z: n.z, h: 0.3 });
    }
    if (G.zone === 'over') {
        for (const id of FRIEND_IDS) {
            const s = npcState(G, id);
            if (s.present && Math.hypot(s.x - p.x, s.z - p.z) < range) list.push({ kind: 'npc', id, x: s.x, z: s.z, h: id === 'pip' || id === 'grubnik' ? 0.6 : 1.1 });
        }
        const o = W.stations.orrin;
        if (Math.hypot(o.x - p.x, o.z - p.z) < range) list.push({ kind: 'master', id: 'orrin', x: o.x, z: o.z, h: 1.1 });
    }
    return list;
}
