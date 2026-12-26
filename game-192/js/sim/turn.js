// The other side's turn. It is entirely fixed by the state, so running it on a copy is a perfect forecast.

import { ROOMS, EDGE, LINKS } from './data/ship.js';
import { KINDS, CAR_HP } from './data/rules.js';
import { emit, hurt, remove, barrier, nextStep, snare, catCaught, visible, clone, threatsIn, has, unlocked, sysCd, carry, stun } from './core.js';

export function spawn(G, kind, room, over = {}) {
    const K = KINDS[kind], hp = (over.hp ?? K.hp) + (G.extraHp || 0);
    const t = { id: G.nid++, kind, room, prev: null, hp, max: hp, claw: over.claw ?? K.claw, acts: over.acts ?? K.acts, stun: 0, shown: 0, brittle: 0, lure: null, lureT: 0, age: 0 };
    G.th.push(t);
    emit(G, 'spawn', { id: t.id, kind, room });
    return t;
}

/** One action of one creature. Returns false when it has nothing left to do this turn. */
function action(G, t) {
    const K = KINDS[t.kind];
    const bot = G.bots.find((b) => b.room === t.room && !b.out);
    if (bot) { bot.out = 3; emit(G, 'botlost', { room: t.room, id: t.id }); return true; }
    if (G.cat.room === t.room && (G.cat.state === 'home' || G.cat.state === 'lost')) { emit(G, 'pounce', { id: t.id, room: t.room }); catCaught(G, t.id); return true; }
    const goal = t.lure && t.lureT > 0 ? t.lure : 'med';
    if (t.room === goal) {
        if (goal !== 'med') { emit(G, 'listen', { id: t.id, room: t.room }); return false; }
        const dmg = Math.min(G.vit, K.bite);
        G.vit -= dmg; G.tally.hurt += dmg; G.stats.wounds += dmg;
        emit(G, 'attack', { id: t.id, dmg, vit: G.vit });
        return false;
    }
    const s = nextStep(G, t, goal);
    if (!s) { emit(G, 'wait', { id: t.id, room: t.room }); return false; }
    const b = barrier(G, s.e, t);
    if (b > 0) { claw(G, t, s.e, s.to); return true; }
    const from = t.room;
    t.prev = from; t.room = s.to;
    emit(G, 'move', { id: t.id, from, to: s.to, e: s.e.id });
    snare(G, t);
    return t.stun === 0;
}
function claw(G, t, e, to) {
    let n = t.claw;
    if (e.kind === 'shaft') { const c = G.cars[e.shaft]; c.hp = Math.max(0, c.hp - n); emit(G, 'claw', { id: t.id, room: t.room, to, e: e.id, left: c.hp }); if (!c.hp) emit(G, 'break', { e: e.id, room: t.room }); return; }
    const d = G.doors[e.id];
    if (d.crate) { const k = Math.min(d.crate, n); d.crate -= k; n -= k; }
    if (n > 0 && d.shut) d.hp = Math.max(0, d.hp - n);
    if (d.hp <= 0) d.shut = false;
    const left = barrier(G, e);
    emit(G, 'claw', { id: t.id, room: t.room, to, e: e.id, left });
    if (!left) emit(G, 'break', { e: e.id, room: t.room });
}

/** Rooms where something arrives at the end of this turn. */
export const arrivals = (G) => G.queue.filter((q) => q[0] === G.turn + 1);

export function endTurn(G) {
    emit(G, 'enemy', { turn: G.turn });
    for (const t of G.th.slice()) {
        if (!G.th.includes(t)) continue;
        t.age++;
        if (t.stun > 0) { t.stun--; emit(G, 'stunned', { id: t.id, room: t.room, left: t.stun }); }
        else for (let i = 0; i < t.acts && G.vit > 0; i++) if (!action(G, t)) break;
        if (KINDS[t.kind].acid && t.room !== 'med' && ROOMS[t.room].sys.length && !G.rooms[t.room].off) { G.rooms[t.room].off = 1; emit(G, 'acid', { room: t.room, id: t.id }); }
        if (t.kind === 'queen' && t.age % 3 === 0 && G.th.length < 8) spawn(G, 'skit', t.room, {});
        if (t.lureT > 0 && --t.lureT === 0) t.lure = null;
        if (G.vit <= 0) break;
    }
    if (G.vit <= 0) { G.phase = 'dead'; emit(G, 'dead', {}); return; }

    // the cat finds his own way home the first time: one room a turn, only through open doors, never toward trouble
    if (G.cat.state === 'lost') strayWalk(G);

    for (const id in G.rooms) {
        const R = G.rooms[id];
        if (R.armed) {
            R.armed = 0; emit(G, 'cycle', { room: id });
            if (G.cat.room === id && G.cat.state !== 'none') catCaught(G, 0);
            for (const t of threatsIn(G, id)) { if (t.hp <= 5) remove(G, t, 'eject'); else { emit(G, 'cling', { id: t.id, room: id }); hurt(G, t, 3, 'crush'); } }
        }
        if (R.fire > 0) { for (const t of threatsIn(G, id)) hurt(G, t, 1, 'heat'); R.fire--; if (!R.fire) emit(G, 'fireout', { room: id }); }
        if (R.wet > 0) R.wet--;
    }
    for (const t of G.th) if (t.shown > 0) t.shown--;
    for (const k in G.cd) if (--G.cd[k] <= 0) delete G.cd[k];
    for (const b of G.bots) if (b.out > 0 && --b.out === 0) { b.room = 'shop'; emit(G, 'botback', { room: 'shop' }); }

    G.turn++;
    for (const q of G.queue.filter((x) => x[0] === G.turn)) spawn(G, q[1], q[2], q[3]);
    G.queue = G.queue.filter((q) => q[0] > G.turn);
    G.power = G.maxPower + Math.min(carry(G), G.power);
    G.cat.paws = G.maxPaws;
    const quiet = !G.th.length && !G.queue.length && G.cat.state !== 'lost';
    const docked = !G.dock || !threatsIn(G, 'star').length || G.turn > G.len + 6;
    if (quiet || (G.turn > G.len && docked)) { if (quiet && G.turn <= G.len) G.tally.early = 1; G.over = true; emit(G, 'dawn', { early: quiet }); return; }
    if (G.turn > G.len) emit(G, 'blocked', {});
    emit(G, 'turn', { turn: G.turn, power: G.power });
}

function strayWalk(G) {
    const c = G.cat, dist = { med: 0 }, q = ['med'];
    while (q.length) { const a = q.shift(); for (const { e, to } of LINKS[a]) if (!(to in dist) && barrier(G, e) === 0) { dist[to] = dist[a] + 1; q.push(to); } }
    if (!(c.room in dist)) return;
    const step = LINKS[c.room].filter((l) => barrier(G, l.e) === 0 && l.to in dist && dist[l.to] < dist[c.room] && !G.rooms[l.to].fire && !threatsIn(G, l.to).length && !LINKS[l.to].some((m) => threatsIn(G, m.to).length && barrier(G, m.e) === 0))[0];
    if (!step) { emit(G, 'cathides', { room: c.room }); return; }
    emit(G, 'cat', { from: c.room, to: step.to });
    c.room = step.to;
    if (c.room === 'med') { c.state = 'home'; c.trust = Math.max(c.trust, 1); G.tally.found = 1; emit(G, 'catfound', {}); }
}

/** What the end of this turn will bring, as the events it will cause, without what the cameras cannot see. */
export function forecast(G, keepHidden = false) {
    const H = clone(G);
    const dark = new Set(keepHidden ? [] : G.th.filter((t) => !visible(G, t)).map((t) => t.id));
    endTurn(H);
    return { events: H.events.filter((e) => !dark.has(e.id)), after: H };
}
export { EDGE, CAR_HP, has, unlocked, sysCd, stun };
