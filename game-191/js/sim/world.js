// The deck itself: doors and cards, rooms coming into view, everything you can walk up to, waves, packs, traps and the job.

import { MECH, SCALE, PACK, ALIVE_CAP, isBossDeck } from '../config.js';
import { ENEMIES, ELITE_IDS, GRUNTS } from './data/enemies.js';
import { ITEMS, POWERUPS, SHOP_ITEMS } from './data/items.js';
import { WEAPON_IDS, WEAPONS } from './data/weapons.js';
import { ARRIVE, ARRIVE_DEEP, LOGS } from './data/story.js';
import { makeDeck, KEY_NAMES } from './gen.js';
import { emit, clearDeckState, indexDeck, makeGun, recalc, streakMult, clamp, alerted, inflate } from './state.js';
import { solidAt, SOLID, los, fields, passDoor } from './nav.js';
import { drop, scatter, rollItem, spawnFoe, hurtFoe, heal, explode, shot, wake, breakTank, breakWall, killFoe } from './combat.js';
import { note } from './quests.js';
import { known } from './data/unlocks.js';

const TAU = Math.PI * 2;
export const HOLD = { fuel: 0.5, socket: 0.6, beacon: 1.2, gen: 2.4, pod: 1.8, archive: 2.6, chest: 0.35, med: 0.8, fab: 0, gun: 0, lift: 0, npc: 0, board: 0, log: 0 };

export function enterDeck(G, deck) {
    const R = G.R, m = G.m, S = G.S;
    clearDeckState(G);
    G.L = makeDeck(R.seed, deck, R.alert || 0); G.deckNo = deck; indexDeck(G);
    G.phase = 'deck'; R.deckStat = { lost: 0, kills: G.P.stat.kill || 0 };
    G.pack = { t: PACK.first * (alerted(G, 4) ? 0.65 : 1), n: 0 };
    const s = G.L.objs.find((o) => o.k === 'liftup');
    Object.assign(m, { x: s.x, y: s.y, vx: 0, vy: 0, dashT: 0, dashCd: 0, inv: 1.2, pow: {}, hold: null, near: null, slow: 0, shield: S.shield, shieldT: 0, still: 0, hot: 0, dry: 0, carry: 0, spin: 0, idle: 9, quickT: 0 });
    m.buff = {}; R.fab = null;
    const rng = G.rng, sc = SCALE.elite(deck) * (alerted(G, 2) ? 2 : 1);
    for (const q of G.L.foes) {
        const boss = ENEMIES[q.k].boss, elite = q.warden || q.alpha || (!boss && q.k !== 'nest' && q.k !== 'watcher' && rng() < sc) ? rng.pick(ELITE_IDS) : null;
        const f = spawnFoe(G, q.k, q.x, q.y, { room: q.room, elite, warden: q.warden, job: q.job, alpha: q.alpha });
        if (q.k === 'choir') { f.lit = 1; const r = G.L.rooms[q.room]; for (const sx of [-1, 1]) spawnFoe(G, 'choir', r.x + r.w / 2 + sx * 5, r.y + r.h / 2 - 2, { room: q.room, main: f.id }); }
        if (boss && !f.main) G.bossFoe = f.id;
    }
    G.foes.forEach((f) => { f.brood = undefined; });
    const line = ARRIVE[deck] || ARRIVE_DEEP[deck % ARRIVE_DEEP.length];
    emit(G, 'deck', { deck, sector: G.L.sector, line });
    reveal(G, s.room);
}
export function reveal(G, room) {
    if (room < 0 || G.seen[room]) return;
    G.seen[room] = 1; const r = G.L.rooms[room];
    emit(G, 'reveal', { room });
    if (G.L.deck > 0) {
        if (r.role === 'vault') emit(G, 'bark', { id: 'vault' });
        if (G.L.doors.some((d) => d.lock === 9 && !d.unlocked && (d.a === room || d.b === room))) emit(G, 'bark', { id: 'secret' });
        if (G.foes.some((f) => f.room === room && f.warden)) emit(G, 'bark', { id: 'elite' });
        if (G.L.rooms.every((q) => G.seen[q.id])) { G.swept = true; emit(G, 'swept', {}); }
    }
}
export const doorPos = (d) => (d.v ? { x: d.x + 0.5, y: d.y + 1.5 } : { x: d.x + 1.5, y: d.y + 0.5 });

export function stepDoors(G, dt) {
    const m = G.m, L = G.L;
    for (const d of L.doors) {
        if (d.broken) continue;
        const c = doorPos(d), dist = Math.hypot(m.x - c.x, m.y - c.y);
        if (d.lock >= 1 && d.lock <= 4 && !d.unlocked && dist < 2.9) {
            if (G.R.keys?.[d.lock]) { d.unlocked = true; G.doorV++; emit(G, 'unlock', { id: d.id, key: d.lock, ...c }); if (d.lock === 4) note(G, 'vault'); }
            else if (!d.nag || G.t - d.nag > 4) { d.nag = G.t; emit(G, 'locked', { key: d.lock, name: KEY_NAMES[d.lock], ...c }); }
        }
        const can = passDoor(d);
        let want = can && dist < 3.3;
        if (can && !want) for (const f of G.foes) if (f.st !== 'sleep' && Math.abs(f.x - c.x) < 2.4 && Math.abs(f.y - c.y) < 2.4 && ENEMIES[f.k].speed) { want = true; break; }
        if (d.seal && d.on) {      // never shut on somebody
            const near = (e, r) => Math.abs(e.x - c.x) < (d.v ? 0.55 : 1.6) + r && Math.abs(e.y - c.y) < (d.v ? 1.6 : 0.55) + r;
            if (near(m, 0.9)) want = true;
        }
        if (want) { d.hold = 0.9; if (!d.on) { d.on = true; emit(G, 'door', { id: d.id, open: 1, ...c }); } }
        else if (d.on && (d.hold -= dt) <= 0) {
            const busy = G.foes.some((f) => Math.abs(f.x - c.x) < 1.9 && Math.abs(f.y - c.y) < 1.9) || (Math.abs(m.x - c.x) < (d.v ? 1.5 : 2.4) && Math.abs(m.y - c.y) < (d.v ? 2.4 : 1.5));
            if (busy) d.hold = 0.3; else { d.on = false; emit(G, 'door', { id: d.id, open: 0, ...c }); }
        }
        if (d.on && dist < 3.4) { reveal(G, d.a); reveal(G, d.b); }
    }
    const here = L.roomAt[(m.y | 0) * L.W + (m.x | 0)]; if (here >= 0) { G.here = here; reveal(G, here); }
}
const seal = (G, room, on) => { for (const d of G.L.doors) if ((d.a === room || d.b === room) && !d.broken) { d.seal = on; if (on) d.hold = 0; } G.doorV++; emit(G, 'seal', { room, on }); };

// ------------------------------------------------------------------ waves
function kindsFor(deck) { return GRUNTS.filter((k) => ENEMIES[k].deck <= deck && k !== 'watcher' && k !== 'weaver'); }
/** Put a group on the deck, rising out of vents: in one room, or out of sight on the way to the mech. */
export function wave(G, budget, { room = -1, pack = 0, triple = 0, mark = null } = {}) {
    const L = G.L, m = G.m, rng = G.rng, kinds = kindsFor(L.deck), spots = [];
    fields(G);
    for (let t = 0; t < 400 && spots.length < 14; t++) {
        const x = rng.int(1, L.W - 2), y = rng.int(1, L.H - 2), i = y * L.W + x, r = L.roomAt[i];
        if (L.tile[i] !== 1 || L.haz[i]) continue;
        const d = Math.hypot(x + 0.5 - m.x, y + 0.5 - m.y);
        if (room >= 0 ? r !== room || d < 3.6 : (G._small[i] < 11 || G._small[i] > 34 || los(G, x + 0.5, y + 0.5, m.x, m.y) || r === L.start)) continue;
        spots.push([x + 0.5, y + 0.5, r]);
    }
    if (!spots.length) return 0;
    let n = 0; const home = rng.pick(spots);
    while (budget >= 1 && n < 14 && G.foes.length < ALIVE_CAP) {
        const ok = kinds.filter((k) => ENEMIES[k].cost <= budget), k = rng() < 0.55 ? 'skitter' : rng.pick(ok);
        const s = pack ? [clamp(home[0] + rng() * 2 - 1, 1, L.W - 1), clamp(home[1] + rng() * 2 - 1, 1, L.H - 1), home[2]] : rng.pick(spots);
        if (solidAt(G, s[0], s[1])) { s[0] = home[0]; s[1] = home[1]; }
        const f = spawnFoe(G, k, s[0], s[1], { awake: 1, room: s[2], rise: 0.6 + n * 0.12, pack, triple, elite: rng() < SCALE.elite(L.deck) * (alerted(G, 2) ? 1.4 : 0.7) ? rng.pick(ELITE_IDS) : null });
        if (mark) f.wv = mark;
        budget -= ENEMIES[k].cost; n++;
    }
    emit(G, 'wave', { x: home[0], y: home[1], n, pack });
    return n;
}

export function stepWaves(G, dt) {
    const L = G.L;
    if (L.deck <= 0) return;
    if (!isBossDeck(L.deck) && G.pack && G.pack.n < PACK.max + (alerted(G, 4) ? 3 : 0) && !G.ambush && (G.pack.t -= dt) <= 0) {
        G.pack.t = PACK.every * (alerted(G, 4) ? 0.7 : 1); G.pack.n++;
        if (wave(G, PACK.size(L.deck) * (alerted(G, 4) ? 1.35 : 1), { pack: 1 })) { emit(G, 'bark', { id: 'pack' }); }
    }
    for (const w of G.waves) if ((w.t -= dt) <= 0) { w.done = true; wave(G, w.n, { room: w.room, mark: w.mark, pack: w.pack }); }
    G.waves = G.waves.filter((w) => !w.done);
    const A = G.ambush;
    if (A) {
        A.t += dt;
        const left = G.foes.some((f) => f.wv === A.id) || G.waves.some((w) => w.mark === A.id);
        if (!left || A.t > 60) { seal(G, A.room, false); G.ambush = null; note(G, 'ambush'); emit(G, 'ambushover', {}); scatter(G, G.m.x, G.m.y, 'scrip', 18 * SCALE.scrip(L.deck)); drop(G, G.m.x, G.m.y, 'hull', 15); }
    }
    // the arena
    const b = G.bossFoe && G.foes.find((f) => f.id === G.bossFoe);
    if (b) {
        // the fight starts when she walks in, or with the first shot from outside; the doors shut once she is in
        const r = L.rooms[b.room], m = G.m, inside = m.x > r.x + 2 && m.y > r.y + 2 && m.x < r.x + r.w - 2 && m.y < r.y + r.h - 2;
        if (!G.bossId && (inside || G.bossCall)) {
            for (const f of G.foes) if (f.id === b.id || f.main === b.id) { f.st = 'hunt'; f.cd = 1.6 + G.rng(); }
            G.bossId = b.id; emit(G, 'boss', { k: b.k, name: ENEMIES[b.k].name, title: ENEMIES[b.k].title });
        }
        if (inside && G.bossId && !G.bossShut) { G.bossShut = 1; seal(G, b.room, true); }
    }
    if (G.bossFoe && !b) { G.bossFoe = 0; for (const d of L.doors) if (d.seal) d.seal = false; G.doorV++; }
    // bringing the lift up to pressure: it only counts while she stands by it
    const B = L.objs.find((o) => o.k === 'beacon' && o.on && !o.used);
    if (B) {
        const near = Math.hypot(G.m.x - B.x, G.m.y - B.y) < HOLD_R;
        if (near) B.t += dt;
        if ((B.w -= dt) <= 0) { B.w = 6.5; if (near && G.foes.filter((f) => f.wv === 'hold').length < 16) wave(G, 2.4 + L.deck * 0.85, { room: B.room, mark: 'hold' }); }
        if (B.t >= B.T) { B.used = true; L.objective.done++; note(G, 'hold'); emit(G, 'held', { x: B.x, y: B.y }); for (const f of G.foes) if (f.wv === 'hold' && !f.dead) f.stun = 2.5; }
    }
    // the job
    const O = L.objective;
    if (O && !G.live && O.done >= O.n) { G.live = true; emit(G, 'cleared', { deck: L.deck }); emit(G, 'bark', { id: isBossDeck(L.deck) ? 'boss' : 'done' }); }
}

// ------------------------------------------------------------------ things to walk up to
export const HOLD_R = 7;
const LABEL = { fuel: 'Pick up fuel cell', socket: 'Load the lift', beacon: 'Pressurise the lift', gen: 'Restart generator', pod: 'Open cold locker', archive: 'Pull the archive', med: 'Repair', fab: 'Fabricator', lift: 'Lift', chest: 'Open strongbox', npc: 'Talk', board: 'Records', log: 'Read' };
export function usable(G, o) {
    if (o.dead || o.used) return false;
    if (o.k === 'lift') return G.phase === 'topside' || G.live;
    if (o.k === 'fuel') return !G.m.carry && !G.m.put;
    if (o.k === 'socket') return !!G.m.carry;
    if (o.k === 'beacon') return !o.on;
    return o.k in HOLD;
}
export function labelOf(G, o) {
    if (o.k === 'gun') return `Take ${WEAPONS[o.g.id].name}`;
    if (o.k === 'lift') return G.phase === 'topside' ? `Take the lift to deck ${G.R.deck}` : 'Take the lift';
    return LABEL[o.k];
}
/** Use, with nothing in reach: the fuel cell goes down where she stands. */
function putDown(G) {
    const m = G.m, o = G.L.objs.find((q) => q.id === m.carry), r = G.L.roomAt[(m.y | 0) * G.L.W + (m.x | 0)]; m.carry = 0; m.put = 1; if (!o) return;
    o.used = false; o.x = m.x; o.y = m.y; if (r >= 0) o.room = r; emit(G, 'fuel', { x: m.x, y: m.y, on: 0 });
}
export function stepUse(G, inp, dt) {
    const m = G.m; let best = null, bd = 1e9;
    for (const o of G.L.objs) {
        if (o.dead) continue;
        const d = Math.hypot(o.x - m.x, o.y - m.y);
        if (!o.used && (o.k === 'locker' || o.k === 'footlocker') && d < 1.9) openLocker(G, o);
        if (o.k === 'key' && !o.used && d < G.S.pickup + 0.2) { o.used = true; gotKey(G, o.key, o); }
        if (o.k === 'tank' && o.live && d < 3.4 && !G.R.over && los(G, m.x, m.y, o.x, o.y)) breakTank(G, o);
        if (o.k === 'gun' && !o.g) rollGun(G, o);
        const reach = MECH.use + (SOLID[o.k] > 0.75 ? 0.35 : 0);
        if (d < reach && d < bd && usable(G, o)) { bd = d; best = o; }
    }
    m.near = best ? best.id : null; if (!inp.useHeld && !inp.use) m.put = 0;
    if (!best) { m.hold = null; if (inp.use && m.carry) putDown(G); return; }
    const T = HOLD[best.k];
    if (T === 0) { if (inp.use) act1(G, best); m.hold = null; return; }
    if (inp.useHeld || inp.use) {
        if (!m.hold || m.hold.id !== best.id) { m.hold = { id: best.id, t: 0, T }; begin(G, best); }
        m.hold.t += dt;
        if (m.hold.t >= T) { m.hold = null; act1(G, best); }
    } else m.hold = null;
}
function begin(G, o) {
    if (o.stir) return; o.stir = 1;
    const d = G.L.deck;
    if (o.k === 'gen') { emit(G, 'gen', { x: o.x, y: o.y, on: 0 }); wave(G, 3 + d * 1.1, { room: o.room }); }
    else if (o.k === 'archive') { emit(G, 'alarm', { x: o.x, y: o.y }); wave(G, 3 + d * 1.0, { room: o.room }); }
}
function rollGun(G, o) {
    const own = G.R.guns.map((g) => g.id), pool = WEAPON_IDS.filter((id) => !own.includes(id) && known(G.P, id)), g = makeGun(pool[Math.floor(o.roll * pool.length) % pool.length]);
    const lv = Math.min(10, Math.floor(G.L.deck * 0.8)); for (let i = 0; i < lv; i++) { const t = ['dmg', 'rate', 'eff'][Math.floor(((o.roll * 977 * (i + 1)) % 1) * 3)]; if (g[t] < 4) g[t]++; }
    o.g = g;
}
function act1(G, o) {
    const m = G.m, L = G.L, d = L.deck, R = G.R;
    if (o.k === 'gen') { o.used = true; L.objective.done += o.job ? 1 : 0; note(G, 'gen'); emit(G, 'gen', { x: o.x, y: o.y, on: 1 }); G.waves.push({ t: 1.2, n: 2 + d * 0.6, room: o.room }); }
    else if (o.k === 'pod') { o.used = true; L.objective.done++; note(G, 'pod'); R.scrip += Math.round(20 * SCALE.scrip(d)); emit(G, 'rescued', { x: o.x, y: o.y, who: o.who }); }
    else if (o.k === 'archive') { o.used = true; L.objective.done++; note(G, 'data'); emit(G, 'archive', { x: o.x, y: o.y }); }
    else if (o.k === 'fuel') { o.used = true; m.carry = o.id; emit(G, 'fuel', { x: o.x, y: o.y, on: 1 }); if (!o.told) { o.told = 1; G.waves.push({ t: 7, n: 2 + d * 0.3, pack: 1 }); } }       // one pack for each cell, once she has got moving
    else if (o.k === 'socket') { m.carry = 0; L.objective.done++; note(G, 'haul'); emit(G, 'loaded', { x: o.x, y: o.y }); if (L.objective.done >= L.objective.n) o.used = true; }
    else if (o.k === 'beacon') { o.on = 1; o.t = 0; o.w = 1; o.T = Math.min(42, 24 + d * 1.5); emit(G, 'holdon', { x: o.x, y: o.y, r: HOLD_R }); }
    else if (o.k === 'med') { if (m.hull >= G.S.hull - 1) { emit(G, 'say', { text: 'Dolly is in one piece. Come back when she isn’t.' }); return; } o.used = true; heal(G, (55 + d * 2) * (alerted(G, 7) ? 0.5 : 1)); }
    else if (o.k === 'chest') openChest(G, o);
    else if (o.k === 'log') { o.used = true; const first = !G.P.logs.includes(o.log); if (first) { G.P.logs.push(o.log); note(G, 'log'); G.P.cores++; G.P.stat.cores = (G.P.stat.cores || 0) + 1; } emit(G, 'log', { i: o.log, first, ...LOGS[o.log] }); }
    else if (o.k === 'fab') { if (!R.fab) R.fab = fabStock(G); emit(G, 'open', { screen: 'fab' }); }
    else if (o.k === 'npc' || o.k === 'board') emit(G, 'open', { screen: o.screen, who: o.who });
    else if (o.k === 'lift') emit(G, 'open', { screen: G.phase === 'topside' ? 'lift' : 'cleared' });
    else if (o.k === 'gun') {
        const g = o.g; emit(G, 'gun', { id: g.id, x: o.x, y: o.y });
        if (R.guns.length < 2) { R.guns.push(g); R.gi = 1; o.used = true; } else { o.g = R.guns[R.gi]; R.guns[R.gi] = g; }
    }
}
function fabStock(G) {
    const pool = SHOP_ITEMS.filter((id) => ITEMS[id].min <= G.L.deck), items = [];
    while (items.length < 3) { const id = G.rng.pick(pool); if (!items.some((q) => q.id === id)) items.push({ id, price: Math.round(ITEMS[id].buy * 1.25 * inflate(G)), n: 1 }); }
    return { items };
}
export function gotKey(G, key, at) { G.R.keys = G.R.keys || {}; G.R.keys[key] = 1; note(G, 'key'); emit(G, 'key', { key, name: KEY_NAMES[key], x: at.x, y: at.y }); if (key < 4) emit(G, 'bark', { id: 'key' }); }
function openLocker(G, o) {
    o.used = true; emit(G, 'locker', { x: o.x, y: o.y });
    const r = G.rng();
    if (o.k === 'footlocker') { if (r < 0.55) scatter(G, o.x, o.y, 'scrip', (7 + G.rng() * 9) * SCALE.scrip(G.L.deck)); else drop(G, o.x, o.y, 'item', 1, { id: G.rng.pick(['ration', 'ration', 'watch', 'plush', 'whisky', 'wiring'].filter((k) => ITEMS[k].min <= G.L.deck)) }); }
    else { drop(G, o.x, o.y, 'ammo', 45); if (r < 0.5) drop(G, o.x, o.y, 'cell', 25); if (r > 0.6) drop(G, o.x, o.y, 'rocket', 1); }
}
function openChest(G, o) {
    o.used = true; note(G, 'chest'); emit(G, 'chest', { x: o.x, y: o.y, tier: o.tier });
    const n = [0, 1, 1 + (G.rng() < 0.55 ? 1 : 0), 3][o.tier];
    for (let i = 0; i < n; i++) drop(G, o.x, o.y, 'item', 1, { id: rollItem(G, o.tier >= 3 ? 2.4 : o.tier === 2 ? 1.5 : 1) });
    scatter(G, o.x, o.y, 'scrip', [0, 14, 24, 50][o.tier] * SCALE.scrip(G.L.deck));
    if (o.tier === 3) for (let i = 0; i < 2 + Math.floor(G.L.deck / 4); i++) drop(G, o.x, o.y, 'core', 1);
    if (o.bait) {
        const id = G.nid++; G.ambush = { room: o.room, t: 0, id }; seal(G, o.room, true); emit(G, 'ambush', {});
        const b = 5 + G.L.deck * 1.3; G.waves.push({ t: 0.7, n: b, room: o.room, mark: id }, { t: 6.5, n: b * 0.8, room: o.room, mark: id });
    }
}

// ------------------------------------------------------------------ picking up
export function stepDrops(G, dt) {
    const m = G.m, S = G.S, R = G.R;
    for (const d of G.drops) {
        d.t += dt; d.vx *= Math.exp(-5 * dt); d.vy *= Math.exp(-5 * dt);
        const dx = m.x - d.x, dy = m.y - d.y, l = Math.hypot(dx, dy);
        const need = { ammo: m.ammo < S.ammo, cell: m.bat < S.bat, hull: m.hull < S.hull, rocket: m.rk < S.rk, item: R.hold.length < S.hold }[d.k] ?? true;
        if (d.t > 0.35 && l < (d.k === 'key' ? Math.max(4, S.pickup) : S.pickup) && need && !R.over) { const k = 13 * dt / Math.max(l, 0.1); d.x += dx * Math.min(1, k); d.y += dy * Math.min(1, k); if (l < 0.75) { take(G, d); continue; } }
        else { const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt; if (!solidAt(G, nx, ny)) { d.x = nx; d.y = ny; } }
        if (d.k === 'item' && !need && l < 1.3 && !d.told) { d.told = 1; emit(G, 'bark', { id: 'full' }); }
    }
    G.drops = G.drops.filter((d) => !d.got);
}
export const addScrip = (G, n) => { const v = Math.max(1, Math.round(n * G.S.scrip * streakMult(G))); G.R.scrip += v; note(G, 'scrip', v); return v; };
function take(G, d) {
    const m = G.m, S = G.S, R = G.R; d.got = true;
    let n = d.n;
    if (d.k === 'scrip') n = addScrip(G, d.n);
    else if (d.k === 'ammo') m.ammo = Math.min(S.ammo, m.ammo + d.n);
    else if (d.k === 'cell') m.bat = Math.min(Math.max(S.bat, m.bat), m.bat + d.n);
    else if (d.k === 'hull') { heal(G, d.n * (alerted(G, 7) ? 0.5 : 1)); emit(G, 'pickup', { k: 'hull', x: d.x, y: d.y, n }); return; }
    else if (d.k === 'rocket') m.rk = Math.min(S.rk, m.rk + d.n);
    else if (d.k === 'core') { G.P.cores += d.n; G.P.stat.cores = (G.P.stat.cores || 0) + d.n; R.cores = (R.cores || 0) + d.n; }
    else if (d.k === 'key') { gotKey(G, d.key, d); return; }
    else if (d.k === 'item') { R.hold.push(d.id); note(G, 'item', 1, d.id); }
    else if (d.k === 'power') { m.pow[d.id] = POWERUPS[d.id].time; note(G, 'power'); }
    emit(G, 'pickup', { k: d.k, x: d.x, y: d.y, n, id: d.id });
}

// ------------------------------------------------------------------ using what is in the hold
export function useItem(G, i) {
    const R = G.R, m = G.m, S = G.S, id = R.hold[i];
    if (!id) return { ok: false };
    if (G.phase !== 'deck' || R.over) { if (!['jelly', 'datacore', 'plush', 'ration', 'foam', 'cell', 'drum', 'rack'].includes(id)) return { ok: false, why: 'Save it for the decks' }; }
    const no = (why) => ({ ok: false, why });
    const full = 'Dolly doesn’t need that right now';
    if (id === 'foam' || id === 'ration') { if (m.hull >= S.hull - 0.5) return no(full); heal(G, id === 'foam' ? 45 : 12); }
    else if (id === 'cell') { if (m.bat >= S.bat - 0.5) return no(full); m.bat = Math.min(S.bat, m.bat + 60); }
    else if (id === 'drum') { if (m.ammo >= S.ammo - 0.5) return no(full); m.ammo = Math.min(S.ammo, m.ammo + 120); }
    else if (id === 'rack') { if (m.rk >= S.rk) return no(full); m.rk = Math.min(S.rk, m.rk + 3); }
    else if (id === 'coil') m.buff.coil = 12;
    else if (id === 'scanner') { if (G.mapped) return no('This deck is mapped already'); G.mapped = true; emit(G, 'mapped', {}); }
    else if (id === 'sentry') G.pals.push({ k: 'sentry', x: m.x, y: m.y, t: 0, T: 25, a: m.aim, f: 0, hp: 120 });
    else if (id === 'mine') G.pals.push({ k: 'mine', x: m.x, y: m.y, t: 0, T: 90 });
    else if (id === 'cryo') { emit(G, 'boom', { x: m.x, y: m.y, r: 7, src: 'cryo' }); for (const f of G.foes) if (Math.hypot(f.x - m.x, f.y - m.y) < 7 + f.r) { if (f.st === 'sleep') wake(G, f, true); f.frz = ENEMIES[f.k].boss ? 0.8 : 4; } }
    else if (id === 'charge') {
        let best = null, bd = 5.5; for (const d of G.L.doors) if (d.lock && !d.unlocked) { const c = doorPos(d), q = Math.hypot(c.x - m.x, c.y - m.y); if (q < bd) { bd = q; best = d; } }
        if (!best) return no('Nothing locked within reach'); const c = doorPos(best);
        if (best.lock === 4) note(G, 'vault'); breakWall(G, best); explode(G, c.x, c.y, 4, 90 * SCALE.hp(G.L.deck) ** 0.7, 'charge');
    }
    else if (id === 'decoy') G.pals.push({ k: 'decoy', x: m.x + Math.cos(m.aim) * 1.5, y: m.y + Math.sin(m.aim) * 1.5, t: 0, T: 9, hp: 220 * SCALE.dmg(G.L.deck) });
    else if (id === 'projector') m.pow.ward = Math.max(m.pow.ward || 0, 5);
    else if (id === 'gland') { if (m.buff.gland) return no('Already rubbed on'); m.buff.gland = 1; m.hull = Math.max(1, m.hull - 8); }
    else if (id === 'jelly') { R.hullUp += 12; recalc(G); heal(G, 999); }
    else if (id === 'egg') G.pals.push({ k: 'pet', x: m.x, y: m.y, t: 0, T: 40, f: 0, a: 0 });
    else if (id === 'claw') { if (m.buff.claw) return no('Already bolted on'); m.buff.claw = 1; }
    else if (id === 'wiring') { if (m.buff.wiring) return no('Already spliced in'); m.buff.wiring = 1; }
    else if (id === 'datacore') { G.P.cores += 2; G.P.stat.cores = (G.P.stat.cores || 0) + 2; }
    else if (id === 'watch') m.buff.watch = 8;
    else if (id === 'whisky') m.buff.whisky = 20;
    else if (id === 'plush') m.plush++;
    else if (id === 'reactor') { m.rk = S.rk; m.buff.reactor = 4; }
    else if (id === 'idol') wave(G, PACK.size(G.L.deck) * 2.2, { triple: 1 });
    R.hold.splice(i, 1); note(G, 'use', 1, id); emit(G, 'use', { id, x: m.x, y: m.y });
    return { ok: true };
}

/** Things that fight on your side: sentries, mines, decoys, the pet, the shoulder drone. */
export function stepPals(G, dt) {
    const m = G.m, near = (x, y, r) => { let b = null, bd = r * r; for (const f of G.foes) if (!f.dead && f.st !== 'sleep' && !(f.spawnT > 0) && !(f.k === 'choir' && !f.lit)) { const d = (f.x - x) ** 2 + (f.y - y) ** 2; if (d < bd && los(G, x, y, f.x, f.y)) { bd = d; b = f; } } return b; };
    const D = Math.max(1, G.L.deck), hp = SCALE.hp(D), pal = SCALE.pal(D), up = G.R.perks.uplink ? 1.4 : 1;
    for (const p of G.pals) {
        p.t += dt; if (p.t > p.T || p.hp <= 0) { p.dead = true; emit(G, 'poof', { x: p.x, y: p.y, k: p.k }); continue; }
        if (p.k === 'mine') { if (p.t > 0.6 && G.foes.some((f) => !f.dead && f.st !== 'sleep' && Math.hypot(f.x - p.x, f.y - p.y) < 1.6 + f.r)) { p.dead = true; explode(G, p.x, p.y, 3.4, 110 * hp ** 0.7, 'mine'); } }
        else if (p.k === 'sentry') { const f = near(p.x, p.y, 11); p.f -= dt; if (f) { p.a = Math.atan2(f.y - p.y, f.x - p.x); if (p.f <= 0) { p.f = 0.14 / up; shot(G, p.x + Math.cos(p.a) * 0.6, p.y + Math.sin(p.a) * 0.6, p.a, { sp: 34, dmg: 8 * pal, life: 0.35, knock: 0.6, col: 0xffe08a, k: 'autocannon', src: 'pal' }); emit(G, 'shoot', { x: p.x, y: p.y, a: p.a, k: 'sentry' }); } } }
        else if (p.k === 'pet') { const f = near(p.x, p.y, 9); const t = f || m, d = Math.hypot(t.x - p.x, t.y - p.y); p.f -= dt; if (d > (f ? 1.1 : 2)) { const a = Math.atan2(t.y - p.y, t.x - p.x); p.a = a; const nx = p.x + Math.cos(a) * 8 * dt, ny = p.y + Math.sin(a) * 8 * dt; if (!solidAt(G, nx, ny)) { p.x = nx; p.y = ny; } } else if (f && p.f <= 0) { p.f = 0.5; hurtFoe(G, f, 20 * pal, { x: p.x, y: p.y, src: 'pal', knock: 1 }); } if (Math.hypot(m.x - p.x, m.y - p.y) > 16) { p.x = m.x; p.y = m.y; } }
    }
    G.pals = G.pals.filter((p) => !p.dead);
    const n = G.R.perks.drone || 0;
    if (n && G.phase === 'deck' && (m.droneT -= dt) <= 0) { const f = near(m.x, m.y, 9); if (f) { m.droneT = 0.42 / n / up; const a = Math.atan2(f.y - m.y, f.x - m.x); shot(G, m.x, m.y, a, { sp: 32, dmg: 6 * pal, life: 0.4, knock: 0.3, col: 0x9fe8ff, k: 'drone', src: 'pal' }); emit(G, 'shoot', { x: m.x, y: m.y, a, k: 'drone' }); } else m.droneT = 0.15; }
}
export { killFoe };
