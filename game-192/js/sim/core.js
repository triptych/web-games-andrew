// State, questions about the state, and the ways it can be changed. Pure: no DOM, no renderer, no clock, no Math.random.

import { ROOMS, ROOM_IDS, EDGES, EDGE, LINKS, SHAFTS, hops } from './data/ship.js';
import { SYS, KINDS, DOOR_HP, GRILLE_HP, CAR_HP, CARRY, TURRET_AMMO, HOLD } from './data/rules.js';

export const other = (e, room) => (e.a === room ? e.b : e.a);
export const has = (G, up) => !!G.up[up];
export const unlocked = (G, sys) => G.mode === 'long' || G.night >= (SYS[sys]?.night ?? 1);
export const carry = (G) => CARRY + (has(G, 'battery') ? 2 : 0);
export const doorMax = (G, e) => (e.kind === 'grille' ? GRILLE_HP : DOOR_HP) + (has(G, 'doors') ? 1 : 0);
export const holdMax = (G) => HOLD + (has(G, 'doors') ? 1 : 0);
/** Doors the motors are holding shut now. The two ways that are always shut at midnight have their own bolts. */
export const held = (G) => EDGES.filter((e) => e.kind !== 'shaft' && !e.shut && G.doors[e.id].shut && !G.doors[e.id].jam).length;
export const ammoMax = (G) => TURRET_AMMO + (has(G, 'ammo') ? 2 : 0);
export const sysCost = (G, s) => (s === 'airlock' && has(G, 'seals') ? 1 : SYS[s].cost);
export const sysCd = (G, s) => Math.max(1, SYS[s].cd - (s === 'airlock' && has(G, 'seals') ? 2 : 0) - (s === 'water' && has(G, 'pumps') ? 1 : 0) - (s === 'lure' && has(G, 'voice') ? 1 : 0));
export const threat = (G, id) => G.th.find((t) => t.id === id);
export const threatsIn = (G, room) => G.th.filter((t) => t.room === room);
export const emit = (G, type, o = {}) => { if (G.events) G.events.push({ type, ...o }); };

/** Fresh doors, lifts, crates and charges for a night. */
export function resetShip(G) {
    G.doors = {}; G.rooms = {}; G.ammo = {}; G.cd = {};
    for (const e of EDGES) if (e.kind !== 'shaft') G.doors[e.id] = { shut: !!e.shut, hp: doorMax(G, e), crate: 0 };
    for (const id of ROOM_IDS) {
        G.rooms[id] = { wet: 0, fire: 0, vine: 0, crates: ROOMS[id].crates, off: 0, armed: 0 };
        if (ROOMS[id].sys.includes('turret')) G.ammo[id] = ammoMax(G);
    }
    G.cars = { A: { at: 0, hp: CAR_HP }, B: { at: 0, hp: CAR_HP } };
}

/** How much stands in the way between two rooms, for a creature (or for the cat and the bot when t is null). */
export function barrier(G, e, t = null) {
    if (e.kind === 'shaft') { const c = G.cars[e.shaft]; return c.hp > 0 && (c.at === e.i || c.at === e.i + 1) ? c.hp : 0; }
    const d = G.doors[e.id];
    if (e.kind === 'grille' && t && KINDS[t.kind].small) return d.crate;
    return (d.shut ? d.hp : 0) + d.crate;
}
export const isOpen = (G, e) => barrier(G, e) === 0;

/** Can the cameras (or the cat) see it? */
export function visible(G, t) {
    if (!KINDS[t.kind].hidden || t.shown > 0 || t.stun > 0) return true;
    const R = G.rooms[t.room];
    return R.wet > 0 || R.fire > 0 || t.room === 'med' || (G.cat.state === 'home' && hops(G.cat.room, t.room) <= 1);
}

/** Cheapest ways from a room, counted in actions, the way creature t counts them. */
export function flood(G, from, t) {
    const claw = t.claw, dist = { [from]: 0 }, prev = {}, done = new Set();
    for (;;) {
        let a = null;
        for (const id of ROOM_IDS) if (id in dist && !done.has(id) && (a === null || dist[id] < dist[a])) a = id;
        if (a === null) return { dist, prev };
        done.add(a);
        for (const { e, to } of LINKS[a]) {
            const b = barrier(G, e, t);
            if (b > 0 && !claw) continue;
            const d = dist[a] + 1 + (b > 0 ? Math.ceil(b / claw) : 0) + (G.rooms[to].fire ? 4 : 0);
            if (!(to in dist) || d < dist[to]) { dist[to] = d; prev[to] = { e, from: a }; }
        }
    }
}
/** The next step toward a room: { e, to, cost } or null when it cannot get any nearer. */
export function nextStep(G, t, goal) {
    const f = flood(G, t.room, t);
    if (!(goal in f.dist)) {
        // it cannot get there: go as near as it can and wait at the door
        let best = t.room;
        for (const id in f.dist) if (hops(id, goal) < hops(best, goal)) best = id;
        goal = best;
    }
    if (goal === t.room) return null;
    let to = goal;
    while (f.prev[to].from !== t.room) to = f.prev[to].from;
    return { e: f.prev[to].e, to, cost: f.dist[goal], goal };
}

// ------------------------------------------------------------------ hurting things
export function hurt(G, t, dmg, type) {
    if (!t || t.hp <= 0) return;
    if (t.brittle) { dmg += 2; t.brittle = 0; }
    if (t.kind === 'stow' && G.resist.includes(type)) dmg -= 1;
    dmg = Math.max(0, Math.min(dmg, t.hp));
    t.hp -= dmg; t.shown = 1;
    if (t.kind === 'stow') G.dmgBy[type] = (G.dmgBy[type] || 0) + dmg;
    emit(G, 'hurt', { id: t.id, kind: t.kind, room: t.room, dmg, by: type, hp: t.hp });
    if (t.hp <= 0) remove(G, t, 'die');
}
export function remove(G, t, how) {
    G.th = G.th.filter((x) => x !== t);
    G.stats[how === 'eject' ? 'ejected' : 'killed']++;
    if (t.kind === 'stow') G.tally.drove = 1;
    emit(G, how, { id: t.id, kind: t.kind, room: t.room });
}
export function stun(G, t, n) { if (t.hp > 0 && t.stun < n) { t.stun = n; emit(G, 'stun', { id: t.id, room: t.room, n }); } }

/** Move a creature by force. Vines snare it on the way in. */
export function shove(G, t, e, to) {
    const from = t.room;
    t.prev = from; t.room = to; t.via = e.id;
    emit(G, 'shove', { id: t.id, from, to, e: e.id });
    snare(G, t);
}
export function snare(G, t) {
    const R = G.rooms[t.room];
    if (R.vine > 0) { R.vine = 0; emit(G, 'snare', { id: t.id, room: t.room }); stun(G, t, KINDS[t.kind].heavy ? 1 : 2); }
}
export function burn(G, room, n) { const R = G.rooms[room]; R.fire = n; R.wet = 0; R.vine = 0; emit(G, 'fire', { room, n }); }

/** The cat is caught: he always gets away, and it always costs him one. */
export function catCaught(G, by) {
    const c = G.cat, from = c.room;
    c.lives--; G.tally.cat = 1;
    if (c.state === 'lost') { c.state = 'vents'; c.room = 'quarters'; emit(G, 'catlost', { from, to: 'quarters', lives: c.lives, by, stray: true }); return; }
    c.room = threatsIn(G, 'med').length ? 'chapel' : 'med';
    if (c.lives <= 0 && c.state === 'home') { c.state = 'spent'; c.room = 'med'; }
    c.paws = 0;
    emit(G, 'catlost', { from, to: c.room, lives: c.lives, by });
}

/** Rooms the cat can reach. He knows a way round every shut door, but not past a creature or a crate. */
export function catReach(G) {
    const c = G.cat, max = 2 + (has(G, 'collar') ? 1 : 0) + (c.care === 'feed' ? 1 : 0), d = { [c.room]: 0 }, q = [c.room];
    while (q.length) {
        const a = q.shift(); if (d[a] >= max) continue;
        for (const { e, to } of LINKS[a]) {
            if (to in d || (G.doors[e.id]?.crate) || G.rooms[to].fire || G.th.some((t) => t.room === to && visible(G, t))) continue;
            d[to] = d[a] + 1; q.push(to);
        }
    }
    delete d[c.room];
    return d;
}
export function botReach(G, bot) {
    const d = { [bot.room]: 0 }, q = [bot.room];
    while (q.length) {
        const a = q.shift(); if (d[a] >= 3) continue;
        for (const { e, to } of LINKS[a]) if (!(to in d) && isOpen(G, e)) { d[to] = d[a] + 1; q.push(to); }
    }
    return d;
}
/** What is broken in a room: doors and systems. */
export function broken(G, room) {
    const out = [];
    if (G.rooms[room].off) out.push(room);
    for (const { e } of LINKS[room]) if (e.kind === 'shaft' ? G.cars[e.shaft].hp <= 0 : G.doors[e.id].hp <= 0 || (e.kind === 'grille' && G.doors[e.id].hp < 2)) out.push(e.id);
    return [...new Set(out)];
}
/** Where a crate dropped down a shaft from this room would land. */
export function dropTo(G, room) {
    for (const s in SHAFTS) {
        const L = SHAFTS[s].rooms, i = L.indexOf(room); if (i < 0) continue;
        const c = G.cars[s];
        if (c.hp > 0 && c.at === i) return null;
        for (let k = i + 1; k < L.length; k++) if (k === L.length - 1 || (c.hp > 0 && c.at === k + 1) || G.th.some((t) => t.room === L[k])) return { shaft: s, room: L[k] };
    }
    return null;
}

// ------------------------------------------------------------------ copies
export function clone(G) {
    const { events, hist, check, rng, ...rest } = G;
    const H = JSON.parse(JSON.stringify(rest));
    H.events = []; H.rngState = rng ? rng.state() : G.rngState;
    return H;
}
export { EDGE };
