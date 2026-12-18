// Shared combat rules for the expedition: events, damage to the player, enemies and the pod,
// hitscan, projectiles and explosions. Pure.

import { PLAYER, CELL } from '../config.js';
import { rayGrid, rayCylinder, cellAt, los } from './world.js';
import { ENEMIES } from './data.js';

export function ev(E, type, data = {}) { E.events.push({ type, ...data }); }

/** Radio chatter from orbit: once per id per drop, or every time with force. */
export function radio(E, id, text, vo = null, who = 'brandt', force = false) {
    if (!force && E.said[id]) return;
    E.said[id] = E.t;
    ev(E, 'radio', { who, text, vo });
}

export function hurtPlayer(E, dmg, fx, fz, kind = 'hit', src = null) {
    const p = E.player;
    if (p.dead || E.phase === 'done' || dmg <= 0 || E.god) return;      // E.god: a test hook
    if (p.armor > 0) {
        const a = Math.min(p.armor, dmg * PLAYER.armorAbsorb);
        p.armor -= a; dmg -= a;
    }
    p.hp -= dmg;
    p.hurtT = 0.35;
    E.stats.taken += dmg;
    ev(E, 'hurt', { dmg, x: fx, z: fz, kind, src: src || kind });
    if (p.hp <= 0) {
        p.hp = 0; p.dead = true;
        ev(E, 'downed', {});
    }
}

export function healPlayer(E, n) {
    const p = E.player;
    p.hp = Math.min(PLAYER.hp, p.hp + n);
}

export function damageEnemy(E, e, dmg, from = 'player', kx = 0, kz = 0) {
    if (e.dead || !Number.isFinite(dmg)) return;
    e.hp -= dmg;
    e.hitT = 0.15;
    e.vx += kx; e.vz += kz;
    if (e.state === 'idle' || e.state === 'stun') e.alert = true;
    if (from === 'player') e.alert = true;
    ev(E, 'hit', { x: e.x, y: e.y + e.h * 0.6, z: e.z, id: e.id, dmg, faction: ENEMIES[e.type].faction });
    if (e.hp <= 0) {
        e.dead = true; e.hp = 0; e.deadT = 0;
        E.stats.kills++;
        ev(E, 'kill', { x: e.x, y: e.y, z: e.z, id: e.id, type: e.type });
        if (e.type === 'sable') {
            ev(E, 'boss_down', {});
            radio(E, 'sabledown', 'Not bad... for a lifeguard.', 'vo_sable_4', 'sable', true);
        }
        // drops: a little ammo or health now and then
        const r = E.rng();
        if (r < 0.22) E.pickups.push(newPickup(E, ENEMIES[e.type].faction === 'pirate' ? (E.rng() < 0.5 ? 'rivet' : 'shell') : 'health', e.x, e.z, e.y));
        else if (ENEMIES[e.type].faction === 'pirate' && r < 0.5) E.pickups.push(newPickup(E, 'salvage', e.x, e.z, e.y));
    }
}

export function newPickup(E, kind, x, z, y = null) {
    const c = cellAt(E.L, x, z);
    return { id: E.nextId++, kind, x, z, y: y ?? (c >= 0 ? E.L.floor[c] : 0), taken: false, bob: E.rng() * 6 };
}

/** The pod (rescue) can be hurt by creatures during the extraction hold. */
export function damagePod(E, dmg) {
    const o = E.pod;
    if (!o || E.phase === 'done') return;
    o.hp -= dmg;
    ev(E, 'pod_hit', { x: o.x, z: o.z });
    if (o.hp <= 0) {
        // the huddle breaks: one survivor is lost, the rest regroup
        const alive = E.spec.survivors.filter((sid) => !E.lost.includes(sid));
        if (alive.length) {
            const sid = alive[alive.length - 1];
            E.lost.push(sid);
            ev(E, 'survivor_lost', { sid });
            radio(E, 'lost' + sid, 'We lost one of the survivors! Keep them off the pod!', null, 'okafor', true);
        }
        o.hp = o.maxHp * 0.6;
    }
}

/** First thing a ray from (x,y,z) along unit d hits within range: { t, enemy|null, nx,ny,nz }. */
export function traceRay(E, x, y, z, dx, dy, dz, range, skipFaction = null) {
    const g = rayGrid(E, x, y, z, dx, dy, dz, range);
    let tBest = g ? g.t : range, hit = null;
    for (const e of E.enemies) {
        if (e.dead) continue;
        if (skipFaction && ENEMIES[e.type].faction === skipFaction) continue;
        const t = rayCylinder(x, y, z, dx, dy, dz, e.x, e.y, e.z, e.r + 0.08, e.h);
        if (t >= 0 && t < tBest) { tBest = t; hit = e; }
    }
    return { t: tBest, enemy: hit, wall: !hit && !!g, nx: g?.nx || 0, ny: g?.ny || 0, nz: g?.nz || 0 };
}

export function spawnProj(E, o) {
    E.proj.push({ id: E.nextId++, life: 4, grav: 0, splash: 0, r: 0.25, ...o });
    ev(E, 'proj', { kind: o.kind, x: o.x, y: o.y, z: o.z });
}

/** Area damage. Enemies always; the player only from enemy blasts (or very close to their own). */
export function explode(E, x, y, z, radius, dmg, owner, kind = 'blast') {
    ev(E, 'explode', { x, y, z, r: radius, kind });
    if (owner !== 'enemy') {
        for (const e of E.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - x, e.y + e.h / 2 - y, e.z - z);
            if (d > radius + e.r) continue;
            if (!los(E, x, y + 0.2, z, e.x, e.y + e.h / 2, e.z)) continue;
            const f = 1 - Math.max(0, d - e.r) / radius;
            const k = 8 * f / Math.max(0.5, d);
            damageEnemy(E, e, dmg * (0.35 + 0.65 * f), owner, (e.x - x) * k, (e.z - z) * k);
        }
    }
    const p = E.player;
    const d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z);
    if (d < radius && (owner === 'enemy' || d < radius * 0.35)) {
        const f = 1 - d / radius;
        hurtPlayer(E, dmg * f * (owner === 'enemy' ? 1 : 0.3), x, z, kind);
        p.vx += (p.x - x) / Math.max(0.5, d) * 6 * f;
        p.vz += (p.z - z) / Math.max(0.5, d) * 6 * f;
        p.vy += 3 * f;
    }
    if (owner === 'enemy' && E.pod && Math.hypot(E.pod.x - x, E.pod.z - z) < radius) damagePod(E, dmg * 0.6);
}

/** Move projectiles; hit rock, the player or enemies. */
export function stepProjectiles(E, dt) {
    const p = E.player;
    for (const b of E.proj) {
        if (b.dead) continue;
        b.life -= dt;
        if (b.life <= 0) { b.dead = true; if (b.splash) explode(E, b.x, b.y, b.z, b.splash, b.dmg, b.owner, b.kind); continue; }
        b.vy -= b.grav * dt;
        const sx = b.vx * dt, sy = b.vy * dt, sz = b.vz * dt;
        const len = Math.hypot(sx, sy, sz) || 1e-6;
        const ux = sx / len, uy = sy / len, uz = sz / len;
        let tHit = len, what = null;
        const g = rayGrid(E, b.x, b.y, b.z, ux, uy, uz, len);
        if (g) { tHit = g.t; what = 'wall'; }
        if (b.owner === 'enemy') {
            const t = rayCylinder(b.x, b.y, b.z, ux, uy, uz, p.x, p.y, p.z, p.r + b.r, p.h);
            if (t >= 0 && t < tHit) { tHit = t; what = 'player'; }
            if (E.sentries) for (const s of E.sentries) {
                const ts = rayCylinder(b.x, b.y, b.z, ux, uy, uz, s.x, s.y, s.z, 0.5 + b.r, 1.1);
                if (ts >= 0 && ts < tHit) { tHit = ts; what = s; }
            }
        } else {
            for (const e of E.enemies) {
                if (e.dead) continue;
                const t = rayCylinder(b.x, b.y, b.z, ux, uy, uz, e.x, e.y, e.z, e.r + b.r, e.h);
                if (t >= 0 && t < tHit) { tHit = t; what = e; }
            }
        }
        b.x += ux * tHit; b.y += uy * tHit; b.z += uz * tHit;
        if (!what) continue;
        b.dead = true;
        if (b.splash) { explode(E, b.x - ux * 0.2, b.y - uy * 0.2, b.z - uz * 0.2, b.splash, b.dmg, b.owner, b.kind); continue; }
        if (what === 'player') hurtPlayer(E, b.dmg, b.x - ux, b.z - uz, b.kind, b.src);
        else if (what !== 'wall' && what.type) damageEnemy(E, what, b.dmg, b.owner, ux * 2, uz * 2);
        else if (what !== 'wall' && what.life !== undefined) { what.hp -= b.dmg; }
        ev(E, 'impact', { x: b.x, y: b.y, z: b.z, kind: b.kind });
    }
    E.proj = E.proj.filter((b) => !b.dead);
}

export const nearCell = (E, x, z) => cellAt(E.L, x, z);
export { CELL };
