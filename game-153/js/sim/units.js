// Minions and assimilated defenders: who is on the field, how strong each is, and how they fight. Pure.
//
// A unit fights at a share of the probe's own damage and integrity (so a defender from the first planet still
// matters on the sixth); its level and its own tree add to that share. A fallen unit waits out a respawn timer.

import { ARENA, UNIT } from '../config.js';
import { S } from './stats.js';
import { DRONE_BY_ID, ROLES, SIGS } from './data/upgrades.js';
import { BOSS_BY_ID } from './data/planets.js';
import { hurt, emit, addCloud, densest, D2 } from './combat.js';

export function defStats(G, id) {
    const s = S(G), d = G.defenders[id], b = BOSS_BY_ID[id], R = ROLES[b.role];
    const t = d.tree || {};
    const lvl = 1 + 0.15 * (d.lvl - 1);
    const origin = 1 + 0.25 * b.planet + (b.warden ? 0.5 : 0);
    const haste = 1 + 0.08 * (t.haste | 0);
    return {
        dmg: s.dmg * R.dmg * lvl * origin * (1 + 0.2 * (t.might | 0)) * s.unitDmg,
        hp: s.maxHp * 0.35 * R.hp * lvl * origin * (1 + 0.2 * (t.guard | 0)) * s.unitHp,
        rate: R.rate * haste, spd: R.spd * haste, range: R.range,
        sig: b.sig, sigPow: 1 + 0.25 * (t.sig | 0), sigCd: SIGS[b.sig].cd * (1 - 0.05 * (t.sig | 0)), twice: !!t.ascend,
        role: b.role,
    };
}

export function droneStats(G, id) {
    const s = S(G), D = DRONE_BY_ID[id], lvl = G.drones[id]?.lvl | 0;
    const k = 1 + 0.2 * lvl;
    return {
        dmg: s.dmg * D.dmg * k * s.unitDmg, hp: s.maxHp * 0.35 * D.hp * k * s.unitHp,
        rate: D.rate, spd: D.spd, range: D.range, heal: (D.heal || 0) * (1 + 0.1 * lvl), role: D.role,
    };
}

const unitStats = (G, u) => (u.kind === 'def' ? defStats(G, u.ref) : u.kind === 'drone' ? droneStats(G, u.ref) : mite(G));
const mite = (G) => { const s = S(G); return { dmg: s.dmg * 0.3 * s.unitDmg, hp: s.maxHp * 0.08, rate: 1.5, spd: 4.5, range: 1.4, role: 'melee' }; };

/** Make G.units match what is owned and deployed, keeping every unit that stays. */
export function syncUnits(G) {
    const want = [];
    for (const id in G.drones) for (let i = 0; i < (G.drones[id].n | 0); i++) want.push(`drone:${id}:${i}`);
    for (const id in G.defenders) if (G.defenders[id].deployed) want.push(`def:${id}:0`);
    const keep = [];
    const have = new Map(G.units.map((u) => [u.key, u]));
    for (const key of want) {
        let u = have.get(key);
        if (!u) {
            const [kind, ref] = key.split(':');
            const a = G.rng() * Math.PI * 2;
            u = { uid: G.uid++, key, kind, ref, x: Math.cos(a) * 2, y: Math.sin(a) * 2, home: a, hp: 0, cd: 0, sigCd: 3, down: 0, hacked: 0, guard: 0, face: 1, tx: 0, ty: 0 };
            u.hp = unitStats(G, u).hp;
        }
        u.role = u.role || unitStats(G, u).role;
        keep.push(u);
    }
    for (const u of G.units) if (u.kind === 'mite') keep.push(u);
    G.units = keep;
    // spread the homes evenly
    const ring = G.units.filter((u) => u.kind !== 'mite');
    ring.forEach((u, i) => { u.home = (i / Math.max(1, ring.length)) * Math.PI * 2 + 0.3; });
}

export function addMite(G) {
    const a = G.rng() * Math.PI * 2;
    G.units.push({ uid: G.uid++, key: 'mite:' + G.uid, kind: 'mite', ref: 'mite', role: 'mite', x: Math.cos(a) * 1.5, y: Math.sin(a) * 1.5, home: a, hp: mite(G).hp, cd: 0, sigCd: 0, down: 0, hacked: 0, guard: 0, face: 1, life: 15, tx: 0, ty: 0 });
}

function pickTarget(G, u, st) {
    let best = null, bd = Infinity;
    const melee = st.range < 2;
    for (const e of G.enemies) {
        if (e.dead || (melee && e.flier)) continue;
        const pd = e.x * e.x + e.y * e.y;
        if (pd > ARENA.leash * ARENA.leash) continue;
        // tanks hold the line nearest the probe; the rest take what is nearest to them
        const d = st.role === 'tank' ? pd : D2(e, u);
        if (d < bd) { bd = d; best = e; }
    }
    return best;
}

function signature(G, u, st, t) {
    const p = st.sigPow, dmg = st.dmg;
    switch (st.sig) {
        case 'slam': for (const e of G.enemies) if (!e.dead && D2(e, u) < 9) { e.stun = Math.max(e.stun, 1.6); hurt(G, e, dmg * 1.8 * p, 'kinetic', 'unit'); } break;
        case 'cleave': for (const e of G.enemies) if (!e.dead && D2(e, u) < 6) hurt(G, e, dmg * 2 * p, 'kinetic', 'unit'); break;
        case 'pounce': {
            let big = t;
            for (const e of G.enemies) if (!e.dead && e.x * e.x + e.y * e.y < ARENA.leash ** 2 && e.hp > big.hp) big = e;
            u.x = big.x - 0.8; u.y = big.y; hurt(G, big, dmg * 5 * p, 'kinetic', 'unit'); break;
        }
        case 'heal': {
            const s = S(G);
            G.probe.hp = Math.min(s.maxHp, G.probe.hp + s.maxHp * 0.08 * p);
            for (const o of G.units) if (!o.down) o.hp = Math.min(unitStats(G, o).hp, o.hp + unitStats(G, o).hp * 0.25 * p);
            break;
        }
        case 'roar':
            for (const e of G.enemies) if (!e.dead && D2(e, u) < 36) { const d = Math.hypot(e.x - u.x, e.y - u.y) || 1; e.x -= ((e.x - u.x) / d) * Math.min(d - 1, 2); e.y -= ((e.y - u.y) / d) * Math.min(d - 1, 2); }
            u.guard = 4; break;
        case 'poison': addCloud(G, t.x, t.y, 2.5, dmg * 1.4 * p, 4); break;
        case 'volley': {
            const near = G.enemies.filter((e) => !e.dead).sort((a, b) => D2(a, u) - D2(b, u) || a.uid - b.uid).slice(0, 3);
            for (const e of near) { hurt(G, e, dmg * 1.6 * p, 'kinetic', 'unit'); emit(G, { type: 'ushot', x1: u.x, y1: u.y, x2: e.x, y2: e.y, unit: u.ref }); }
            break;
        }
        case 'freeze': t.stun = Math.max(t.stun, 2.5); hurt(G, t, dmg * 2.5 * p, 'energy', 'unit'); break;
        case 'beam': {
            const dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
            for (const e of G.enemies) {
                if (e.dead) continue;
                const rx = e.x - u.x, ry = e.y - u.y, along = rx * ux + ry * uy;
                if (along > 0 && along < 14 && Math.abs(rx * uy - ry * ux) < 0.8 + e.size * 0.5) hurt(G, e, dmg * 3 * p, 'energy', 'unit');
            }
            emit(G, { type: 'beam', x1: u.x, y1: u.y, x2: u.x + ux * 14, y2: u.y + uy * 14 }); break;
        }
        case 'mortar': { const c = densest(G, 2.2) || t; for (const e of G.enemies) if (!e.dead && D2(e, c) < 2.2 * 2.2) hurt(G, e, dmg * 3 * p, 'kinetic', 'unit'); emit(G, { type: 'boom', x: c.x, y: c.y }); break; }
        case 'hack': for (const e of G.enemies) if (!e.dead && D2(e, t) < 25) { e.stun = Math.max(e.stun, 2.5); hurt(G, e, dmg * 1.5 * p, 'energy', 'unit'); } break;
        case 'summon': addMite(G); addMite(G); break;
        case 'swarm': { const c = densest(G, 3.5) || t; addCloud(G, c.x, c.y, 3.5, dmg * 2 * p, 5); break; }
        default: break;
    }
}

export function stepUnits(G, dt) {
    const s = S(G);
    for (const u of G.units) {
        const st = unitStats(G, u);
        if (u.down > 0) {
            u.down -= dt;
            if (u.down <= 0) {
                u.down = 0; u.hp = st.hp;
                u.x = Math.cos(u.home) * 1.6; u.y = Math.sin(u.home) * 1.6;
                emit(G, { type: 'urise', x: u.x, y: u.y, unit: u.ref });
            }
            continue;
        }
        if (u.kind === 'mite') { u.life -= dt; if (u.life <= 0) u.hp = -1; }
        if (u.hp <= 0) {
            emit(G, { type: 'udie', x: u.x, y: u.y, unit: u.ref, kind: u.kind });
            if (u.kind === 'mite') { u.gone = 1; continue; }
            u.down = (u.kind === 'def' ? UNIT.respawn : UNIT.droneRespawn) * s.respawn;
            continue;
        }
        u.hp = Math.min(st.hp, u.hp);
        if (u.guard > 0) u.guard -= dt;
        if (u.hacked > 0) { u.hacked -= dt; continue; }
        if (st.heal) {
            u.healT = (u.healT || 0) - dt;
            if (u.healT <= 0) {
                u.healT = 1;
                G.probe.hp = Math.min(s.maxHp, G.probe.hp + s.maxHp * st.heal);
                for (const o of G.units) if (!o.down && o !== u && D2(o, u) < 36) o.hp += unitStats(G, o).hp * st.heal * 2;
                emit(G, { type: 'heal', x: u.x, y: u.y });
            }
        }
        const t = pickTarget(G, u, st);
        let gx, gy;
        if (t) {
            const d = Math.hypot(t.x - u.x, t.y - u.y);
            u.cd -= dt * st.rate;
            if (d > st.range + t.size * 0.5) { gx = t.x; gy = t.y; }
            else {
                gx = u.x; gy = u.y;
                if (u.cd <= 0) {
                    u.cd = 1;
                    hurt(G, t, st.dmg, 'kinetic', 'unit');
                    emit(G, st.range > 2 ? { type: 'ushot', x1: u.x, y1: u.y, x2: t.x, y2: t.y, unit: u.ref } : { type: 'swing', x: t.x, y: t.y, unit: u.ref });
                }
            }
            if (u.kind === 'def') {
                u.sigCd -= dt;
                if (u.sigCd <= 0) {
                    u.sigCd = st.sigCd;
                    signature(G, u, st, t);
                    if (st.twice && !t.dead) signature(G, u, st, t);
                    emit(G, { type: 'sig', sig: st.sig, x: u.x, y: u.y, unit: u.ref });
                }
            }
        } else {
            const r = st.role === 'tank' ? 3 : st.role === 'ranged' || st.role === 'support' ? 2.4 : 3.4;
            gx = Math.cos(u.home + G.t * 0.05) * r; gy = Math.sin(u.home + G.t * 0.05) * r;
            u.cd = Math.max(0, u.cd - dt);
        }
        const dx = gx - u.x, dy = gy - u.y, dd = Math.hypot(dx, dy);
        if (dd > 0.05) {
            const m = Math.min(dd, st.spd * dt);
            u.x += (dx / dd) * m; u.y += (dy / dd) * m;
            if (Math.abs(dx) > 0.02) u.face = dx > 0 ? 1 : -1;
        }
        u.tx = gx; u.ty = gy;
    }
    if (G.units.some((u) => u.gone)) G.units = G.units.filter((u) => !u.gone);
}

export { unitStats };
