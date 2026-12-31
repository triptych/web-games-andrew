// The day: an auto-battle on one lane. Pure. Units refer to each other by id, so a battle saves as plain data.

import { LANE, ENCORE } from '../config.js';
import { rnd, range, int, pick } from '../rng.js';
import { GIRLS, MONS, waves } from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Half of a big monster's width: fighters stop at its edge, not inside it. */
export const bulk = (u) => (u.side === 1 ? Math.max(0, MONS[u.kind].size * (u.elite ? 1.45 : 1) * .34 - 30) : 0);
const reach = (u, t) => u.range + bulk(t) + bulk(u);
const SLOT = [[LANE.front, .3], [LANE.front - 30, .78], [LANE.back, .12], [LANE.back - 30, .6]];    // x, depth 0..1

export const levelMul = (lv) => 1 + .08 * (lv - 1);
export const starMul = (s) => 1 + .25 * (s - 1);
/** Monsters grow quickly while the squad is learning, then steadily, then without end after the Gala. */
const grow = (stage, a, b, c) => Math.pow(a, Math.min(stage, 12) - 1) * Math.pow(b, Math.max(0, Math.min(stage, 20) - 12)) * Math.pow(c, Math.max(0, stage - 20));
export const foeHp = (stage) => grow(stage, 1.2, 1.07, 1.12);
export const foeAtk = (stage) => grow(stage, 1.17, 1.04, 1.1);

/** A girl's numbers for a battle: level, stars, last night's morale and the row she stands in. */
export function girlStats(G, id, slot = -1) {
    const d = GIRLS[id], o = G.girls[id] || { lv: 1, star: 1 }, k = levelMul(o.lv) * starMul(o.star);
    const m = (G.morale[id] || 0), b = d.morale, on = (key) => (b.key === key ? b.v * m : 0);
    const back = slot >= 2;
    return {
        max: Math.round(d.hp * k * (1 + on('hp'))), atk: d.atk * k * (1 + on('atk')) * (back ? 1.06 : 1) * (G.treats.apple ? 1.15 : 1),
        int: d.int / (1 + on('aspd')), crit: d.crit + on('crit'), manaGain: 1 + on('mana'), guard: slot >= 0 && !back ? .88 : 1,
    };
}

export function startBattle(G) {
    const B = G.battle = { t: 0, stage: G.stage, wave: 0, mode: 'march', timer: 1.4, units: [], shots: [], zones: [], queue: [], nid: 1, scroll: 0, gold: 0, hurt: {}, want: {} };
    G.squad.forEach((id, slot) => {
        if (!id) return;
        const d = GIRLS[id], s = girlStats(G, id, slot), [x, y] = SLOT[slot];
        B.units.push({
            id: B.nid++, kind: id, side: 0, slot, x: x - 260, home: x, y, face: 1, hp: s.max, ...s, range: d.range, spd: d.spd, shot: d.shot, star: G.girls[id].star,
            mana: G.treats.lemon ? 50 : 0, ready: 0, cd: range(G, .1, .5), shield: 0, haste: 0, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'walk', pt: 0,
        });
    });
    G.phase = 'battle';
    G.events.push({ type: 'battle', stage: G.stage });
}

function spawnWave(G) {
    const B = G.battle, list = waves(B.stage)[B.wave];
    list.forEach(([kind, elite], i) => {
        const x = LANE.spawn + i * 75 + (MONS[kind].range > 200 ? 120 : 0);
        addFoe(G, kind, x, list.length === 1 ? .5 : .1 + .8 * ((i * .618 + .2) % 1), elite);
    });
    G.events.push({ type: 'wave', n: B.wave + 1, boss: list[0][1] || !!MONS[list[0][0]].boss, elite: !!list[0][1], name: MONS[list[0][0]].name });
}
function addFoe(G, kind, x, y, elite) {
    const B = G.battle, d = MONS[kind], h = foeHp(B.stage) * (elite ? 3 : 1), a = foeAtk(B.stage) * (elite ? 1.3 : 1);
    const max = Math.round(d.hp * h);
    B.units.push({
        id: B.nid++, kind, side: 1, slot: -1, x, y, face: -1, hp: max, max, atk: d.atk * a, int: d.int, crit: .05, guard: 1, range: d.range * (elite ? 1.2 : 1), spd: d.spd, shot: d.shot || null,
        big: !!(elite || d.boss), elite: !!elite, mana: 0, manaGain: 0, cd: range(G, .3, 1), sp: d.special ? d.special * .6 : elite ? 6 : 0,
        shield: 0, haste: 0, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'idle', pt: 0,
    });
}

const alive = (B, side) => B.units.filter((u) => u.side === side && u.hp > 0);
const byId = (B, id) => B.units.find((u) => u.id === id && u.hp > 0);
const say = (G, type, u, more) => G.events.push({ type, id: u.id, kind: u.kind, side: u.side, x: u.x, y: u.y, ...more });

/** Deal damage. Returns what landed. */
export function hurt(G, src, t, mult, o = {}) {
    if (t.hp <= 0) return 0;
    const B = G.battle, crit = o.crit || rnd(G) < src.crit;
    let d = src.atk * mult * range(G, .93, 1.07) * (crit ? 1.7 : 1) * (t.guard || 1);
    if (t.shield > 0) { const s = Math.min(t.shield, d); t.shield -= s; d -= s; }
    d = Math.max(1, Math.round(d));
    t.hp = Math.max(0, t.hp - d);
    if (src.side === 0) B.hurt[src.owner || src.kind] = (B.hurt[src.owner || src.kind] || 0) + d;
    if (t.side === 0 && !t.pet) gain(t, 4);
    say(G, 'hit', t, { n: d, crit, big: !!o.big, by: src.kind, fx: o.fx || null });
    if (t.hp <= 0) { say(G, 'ko', t, { big: !!t.big }); if (t.side === 1) { const g = Math.round((t.big ? 14 : 4) * (1 + .07 * B.stage)); B.gold += g; say(G, 'drop', t, { n: g }); } }
    return d;
}
function heal(G, t, n) {
    if (t.hp <= 0) return;
    n = Math.round(Math.min(n, t.max - t.hp));
    t.hp += n;
    say(G, 'heal', t, { n });
}
function gain(u, n) { if (u.side === 0 && !u.pet) u.mana = Math.min(100, u.mana + n * u.manaGain); }

/** Who a unit goes for: confused ones turn on their own side, divers pick the furthest, the rest the nearest. */
function target(G, u) {
    const B = G.battle;
    let foes = alive(B, u.conf > 0 ? u.side : 1 - u.side).filter((t) => t !== u);
    if (!foes.length) return null;
    const cur = foes.find((t) => t.id === u.tgt);
    if (cur && Math.abs(cur.x - u.x) <= reach(u, cur) + 30) return cur;
    const dive = MONS[u.kind]?.dive;
    let best = null, bd = Infinity;
    for (const t of foes) { const d = Math.abs(t.x - u.x) * (dive ? -1 : 1) + Math.abs(t.y - u.y) * 40; if (d < bd) { bd = d; best = t; } }
    u.tgt = best.id;
    return best;
}

function pose(u, p, t) { u.pose = p; u.pt = t; }

function strike(G, u) {
    const B = G.battle, t = byId(B, u.tgt);
    pose(u, 'hit', .26);
    if (!t) return;
    gain(u, 13);
    const mult = u.kind === 'roxy' ? range(G, .6, 1.6) : 1;
    if (u.shot) {
        const dur = clamp(Math.abs(t.x - u.x) / 900, .12, .6);
        B.shots.push({ id: B.nid++, by: u.id, tgt: t.id, look: u.shot, x0: u.x, y0: u.y, x: u.x, t: 0, dur, mult });
        say(G, 'shoot', u, { look: u.shot });
    } else {
        say(G, 'swing', u);
        hurt(G, u, t, mult);
    }
}

// ------------------------------------------------------------------ the seven signature skills
const SKILLS = {
    bella(G, u, k) {
        const B = G.battle;
        for (const a of alive(B, 0)) { a.haste = 6; a.shield = Math.max(a.shield, a.max * .12 * k); say(G, 'buff', a); }
        for (const f of alive(B, 1)) if (Math.abs(f.x - u.x) < 210) hurt(G, u, f, 1.7 * k, { big: true, fx: 'star' });
    },
    sylvie(G, u, k) { for (let i = 0; i < 6; i++) G.battle.queue.push({ t: .12 * i, act: 'arrow', by: u.id, k }); },
    mimi(G, u, k) {
        const B = G.battle, front = nearest(B, u);
        const old = B.units.find((p) => p.pet && p.owner === 'mimi' && p.hp > 0);
        if (old) old.hp = 0;
        const x = front ? front.x - 70 : u.x + 160, max = Math.round(u.max * .8 * k);
        const cub = { id: B.nid++, kind: 'cub', pet: 12, owner: 'mimi', side: 0, slot: -1, x, y: .5, face: 1, hp: max, max, atk: u.atk * .8, int: .9, crit: u.crit, guard: .85, range: 95, spd: 190, shot: null, mana: 0, manaGain: 0, cd: .7, shield: 0, haste: u.haste, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'leap', pt: .6 };
        B.units.push(cub);
        G.events.push({ type: 'hoop', x: u.x + 90, y: u.y, to: x });
        for (const f of alive(B, 1)) if (Math.abs(f.x - x) < 170) hurt(G, u, f, 2.1 * k, { big: true, fx: 'bite' });
    },
    pip(G, u, k) {
        const B = G.battle, foes = alive(B, 1).filter((f) => f.x < LANE.w + 60);
        if (!foes.length) return;
        const far = foes.reduce((a, b) => (b.x > a.x ? b : a));
        G.events.push({ type: 'flip', id: u.id, from: u.x, to: far.x + 60 + bulk(far) });
        u.x = Math.min(LANE.w + 60, far.x + 60 + bulk(far)); u.face = -1; u.tgt = far.id;
        hurt(G, u, far, 2.5 * k, { big: true, fx: 'club' });
        for (const f of alive(B, 1)) if (f !== far && Math.abs(f.x - far.x) < 230) { hurt(G, u, f, 1.1 * k, { fx: 'club' }); }
        for (const f of alive(B, 1)) if (Math.abs(f.x - far.x) < 230) f.conf = f.big ? 1.2 : 3;
        G.events.push({ type: 'confetti', x: far.x, y: far.y });
    },
    luna(G, u, k) { for (let i = 0; i < 3; i++) G.battle.queue.push({ t: .35 + .4 * i, act: 'card', by: u.id, k, card: pick(G, ['sun', 'star', 'moon']), i }); },
    roxy(G, u, k) {
        const t = target(G, u);
        G.battle.queue.push({ t: .75, act: 'die', by: u.id, k, roll: int(G, 1, 6), x: t ? t.x : u.x + 300, y: t ? t.y : .5 });
        const q = G.battle.queue[G.battle.queue.length - 1];
        G.events.push({ type: 'die', from: u.x, x: q.x, y: q.y, roll: q.roll });
    },
    choco(G, u, k) {
        const B = G.battle, t = nearest(B, u), x = t ? t.x + 40 : u.x + 300;
        B.zones.push({ id: B.nid++, x, r: 230, t: 5, tick: 0, by: u.id, k });
        for (const a of alive(B, 0)) heal(G, a, u.atk * 1.1 * k);
        G.events.push({ type: 'cloud', x, r: 230 });
    },
};
function nearest(B, u) { let b = null; for (const f of alive(B, 1)) if (!b || Math.abs(f.x - u.x) < Math.abs(b.x - u.x)) b = f; return b; }

function cast(G, u, encore) {
    u.mana = 0; u.ready = 0; u.wind = 0; u.cd = Math.max(u.cd, .7);
    pose(u, 'ult', .95);
    G.ults++; if (encore) G.encores++;
    say(G, 'ult', u, { encore, star: u.star, name: GIRLS[u.kind].skill });
    SKILLS[u.kind](G, u, (encore ? ENCORE.bonus : 1) * (1 + .1 * (u.star - 1)));
}

/** The player's tap on a full bar. Between waves it waits, and goes off as the next wave arrives. */
export function encore(G, kind) {
    const u = G.battle?.units.find((q) => q.kind === kind && q.side === 0 && q.hp > 0);
    if (!u || u.mana < 100 || G.battle.want[kind]) return false;
    if (G.battle.mode === 'march' || (G.battle.mode === 'fight' && u.stun > 0)) { G.battle.want[kind] = true; say(G, 'queued', u); return true; }
    if (G.battle.mode !== 'fight') return false;
    cast(G, u, true);
    return true;
}

function queued(G, q) {
    const B = G.battle, u = B.units.find((v) => v.id === q.by);
    if (q.act === 'arrow') {
        const foes = alive(B, 1);
        if (!foes.length || u.hp <= 0) return;
        const t = foes.reduce((a, b) => (b.hp < a.hp ? b : a));
        B.shots.push({ id: B.nid++, by: u.id, tgt: t.id, look: 'gold-arrow', x0: u.x, y0: u.y, x: u.x, t: 0, dur: .22, mult: .8 * q.k, crit: true });
        say(G, 'shoot', u, { look: 'gold-arrow' });
    } else if (q.act === 'card') {
        const card = q.card;
        let t = u;
        if (card === 'sun') { const al = alive(B, 0); if (al.length) { t = al.reduce((a, b) => (b.hp / b.max < a.hp / a.max ? b : a)); heal(G, t, u.atk * 5 * q.k); } }
        else if (card === 'star') { t = nearest(B, u); if (t) hurt(G, u, t, 2.7 * q.k, { big: true, fx: 'star' }); }
        else for (const a of alive(B, 0)) if (a !== u) gain(a, 20 * q.k);
        G.events.push({ type: 'card', card, i: q.i, x: (t || u).x, y: (t || u).y, id: u.id });
    } else if (q.act === 'die') {
        const jack = q.roll > 3, r = jack ? 300 : 210;
        for (const f of alive(B, 1)) if (Math.abs(f.x - q.x) < r) hurt(G, u, f, (jack ? 1.9 : 1.2 + .25 * q.roll) * q.k, { crit: jack, big: true, fx: 'boom' });
        if (jack) { const g = Math.round((8 + 3 * q.roll) * (1 + .08 * B.stage)); B.gold += g; G.events.push({ type: 'jackpot', x: q.x, y: q.y, n: g, roll: q.roll }); } else G.events.push({ type: 'roll', x: q.x, y: q.y, roll: q.roll });
    } else if (q.act === 'slam') {
        if (!u || u.hp <= 0) return;
        const d = MONS[u.kind];
        for (const a of alive(B, 0)) if (d.sweep || Math.abs(a.x - u.x) < 260) { hurt(G, u, a, d.sweep ? 1 : 1.5, { big: true, fx: 'boom' }); if (d.stun) a.stun = 1.2; if (d.spores) a.slow = 3.5; }
        if (d.adds && alive(B, 1).length < 4) for (let i = 0; i < (d.sweep ? 1 : 2); i++) addFoe(G, d.adds, u.x + 60 + i * 50, .2 + .6 * i, false);
        G.events.push({ type: 'slam', x: u.x - 100, y: u.y, kind: u.kind });
    }
}

export function stepBattle(G, dt) {
    const B = G.battle;
    B.t += dt;
    for (const u of B.units) {
        if (u.pt > 0) { u.pt -= dt; }
        for (const k of ['haste', 'slow', 'conf', 'stun']) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt);
    }

    if (B.mode === 'march') {
        B.timer -= dt;
        B.scroll += 150 * dt;
        for (const u of alive(B, 0)) {
            const d = u.home - u.x;
            if (u.pet) { u.pet -= dt; if (u.pet <= 0) { u.hp = 0; say(G, 'poof', u); } continue; }
            u.x += clamp(d, -260 * dt, 260 * dt); u.face = 1;
            pose(u, 'walk', .1);
        }
        if (B.timer <= 0) { spawnWave(G); B.mode = 'fight'; }
        return;
    }
    if (B.mode !== 'fight') { B.timer -= dt; return; }

    for (const q of [...B.queue]) { q.t -= dt; if (q.t <= 0) { B.queue.splice(B.queue.indexOf(q), 1); queued(G, q); } }
    for (const z of B.zones) {
        z.t -= dt; z.tick -= dt;
        const hit = z.tick <= 0, by = B.units.find((u) => u.id === z.by);
        if (hit) z.tick = .5;
        for (const f of alive(B, 1)) if (Math.abs(f.x - z.x) < z.r) { f.slow = Math.max(f.slow, .3); if (hit) hurt(G, by, f, .28 * z.k, { fx: 'fizz' }); }
    }
    B.zones = B.zones.filter((z) => z.t > 0);
    for (const s of B.shots) {
        s.t += dt;
        const t = B.units.find((u) => u.id === s.tgt);
        s.x = s.x0 + (t.x - s.x0) * Math.min(1, s.t / s.dur);
        if (s.t >= s.dur) {
            s.done = true;
            const by = B.units.find((u) => u.id === s.by);
            if (t.hp > 0) { hurt(G, by, t, s.mult, { crit: s.crit, fx: s.look }); if (s.look === 'floss') t.slow = Math.max(t.slow, 1.8); if (s.look === 'hex' && t.side === 0) t.mana = Math.max(0, t.mana - 6); }
        }
    }
    B.shots = B.shots.filter((s) => !s.done);

    for (const u of [...B.units]) {
        if (u.hp <= 0) continue;
        if (u.pet) { u.pet -= dt; if (u.pet <= 0) { u.hp = 0; say(G, 'poof', u); continue; } }
        if (u.stun > 0) { pose(u, 'idle', .05); u.wind = 0; continue; }
        if (u.side === 0 && B.want[u.kind] && u.mana >= 100) { delete B.want[u.kind]; cast(G, u, true); continue; }
        gain(u, 3 * dt);
        if (u.mana >= 100) {
            if (!u.ready) say(G, 'ready', u);
            u.ready += dt;
            if (u.ready > ENCORE.window) { cast(G, u, false); continue; }
        }
        const pace = (u.haste > 0 ? 1.3 : 1) * (u.slow > 0 ? .5 : 1);
        u.cd -= dt * pace;
        if (u.sp > 0) { u.sp -= dt; if (u.sp <= 0) { const d = MONS[u.kind]; if (d.boss) { u.sp = d.special; B.queue.push({ t: .9, act: 'slam', by: u.id }); u.cd = Math.max(u.cd, 1.2); pose(u, 'hit', 1.2); say(G, 'telegraph', u); } else { u.sp = 7; u.haste = 3; say(G, 'buff', u); } } }
        if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) strike(G, u); continue; }
        if (u.pose === 'ult' && u.pt > 0) continue;
        const t = target(G, u);
        if (!t) { if (u.pt <= 0) pose(u, 'idle', .1); continue; }
        const dx = t.x - u.x;
        u.face = Math.abs(dx) < 4 ? u.face : Math.sign(dx);
        if (Math.abs(dx) > reach(u, t)) { u.x += Math.sign(dx) * u.spd * (u.slow > 0 ? .5 : 1) * dt; if (u.pt <= 0) pose(u, 'walk', .1); }
        else if (u.cd <= 0) { u.cd = u.int; u.wind = .2; u.tgt = t.id; pose(u, 'wind', .2); }
        else if (u.pt <= 0) pose(u, 'idle', .1);
    }
    // friends don't stand inside each other, whatever their depth
    for (const a of B.units) for (const b of B.units) if (a.id < b.id && a.hp > 0 && b.hp > 0 && a.side === b.side) {
        const d = b.x - a.x, gap = a.side ? 62 + (bulk(a) + bulk(b)) * .8 : LANE.gap;
        if (Math.abs(d) < gap) { const p = Math.min(140 * dt, (gap - Math.abs(d)) * 4 * dt) * (d < 0 || (!d && a.y > b.y) ? -1 : 1); a.x -= p; b.x += p; }
    }
    for (const u of B.units) if (u.side === 0) u.x = clamp(u.x, 60, LANE.w + 60); else u.x = clamp(u.x, 40, LANE.spawn + 600);

    if (!alive(B, 1).length) {
        B.shots = []; B.queue = []; B.zones = []; B.want = {};
        for (const u of B.units) if (u.pose !== 'ult') pose(u, 'joy', 1);
        B.units = B.units.filter((u) => u.side === 0);
        if (B.wave < 2) {
            B.wave++; B.mode = 'march'; B.timer = 2.4;
            for (const u of alive(B, 0)) if (!u.pet) heal(G, u, u.max * .12);
            G.events.push({ type: 'cleared', n: B.wave });
        } else { B.mode = 'won'; B.timer = 2.2; G.events.push({ type: 'won' }); }
    } else if (!alive(B, 0).some((u) => !u.pet)) { B.mode = 'lost'; B.timer = 1.8; G.events.push({ type: 'lost' }); }
    else if (B.t > 240) { B.mode = 'lost'; B.timer = 1.8; G.events.push({ type: 'lost', late: true }); }
}
