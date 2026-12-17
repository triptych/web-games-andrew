// Creatures and Corsairs. Pure. Every attack is telegraphed: a windup state the view shows (a
// rear-up, a glow, a screech) before damage, so the player always has a moment to answer.
//
// Walkers follow one shared flow field toward the player (or the pod during a rescue hold);
// fliers steer directly. States: idle → hunt → windup → (charge | swoop | shoot) → hunt; stun.

import { STEP_UP, CELL } from '../config.js';
import { ENEMIES } from './data.js';
import { moveBody, supportAt, cellAt, cellX, cellZ, los, flowField, flowNext } from './world.js';
import { ev, radio, hurtPlayer, spawnProj, damagePod, damageEnemy } from './combat.js';

export function spawnEnemy(E, type, x, z, opts = {}) {
    const D = ENEMIES[type];
    const c = cellAt(E.L, x, z);
    const fl = c >= 0 ? E.L.floor[c] : 0;
    const e = {
        id: E.nextId++, type, x, z, y: D.fly ? fl + 4.5 : fl, vx: 0, vy: 0, vz: 0, yaw: opts.yaw || 0,
        hp: D.hp * (opts.hpMul || 1), maxHp: D.hp * (opts.hpMul || 1), r: D.r, h: D.h, fly: !!D.fly,
        state: 'idle', t: 0, cd: 1 + E.rng() * 1.5, alert: !!opts.alert, hitT: 0, dead: false, deadT: 0,
        home: { x, z }, burst: 0, burstT: 0, strafe: E.rng() < 0.5 ? 1 : -1, strafeT: 0, leapT: 0,
        target: opts.target || 'player', seeT: E.rng() * 0.3, sees: false, stunT: 0, phase: 1, aimX: 0, aimZ: 0,
        wander: E.rng() * 6.28,
    };
    E.enemies.push(e);
    return e;
}

/** Refresh the shared walker field when the player changes cell (at most every 0.25 s). */
function refreshFlow(E, dt) {
    E.flowT -= dt;
    const pc = cellAt(E.L, E.player.x, E.player.z);
    if (pc >= 0 && (pc !== E.flowCell) && E.flowT <= 0) {
        E.flow = flowField(E, pc, false, E.flow);
        E.flowCell = pc;
        E.flowT = 0.25;
    }
}

export function stepEnemies(E, dt) {
    refreshFlow(E, dt);
    const p = E.player;
    for (const e of E.enemies) {
        if (e.dead) { e.deadT += dt; fallDead(E, e, dt); continue; }
        const D = ENEMIES[e.type];
        e.hitT = Math.max(0, e.hitT - dt);
        e.cd -= dt;
        e.t += dt;
        // ------------------------------------------------ perception (staggered)
        e.seeT -= dt;
        if (e.seeT <= 0) {
            e.seeT = 0.3;
            const d = Math.hypot(p.x - e.x, p.z - e.z);
            e.sees = !p.dead && d < 45 && los(E, e.x, e.y + e.h * 0.8, e.z, p.x, p.y + 1.5, p.z);
            if (!e.alert && ((e.sees && d < 26) || d < 8 || (E.noise.t > 0 && Math.hypot(E.noise.x - e.x, E.noise.z - e.z) < 30))) {
                e.alert = true;
                ev(E, 'alert', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
                if (D.faction === 'pirate' && !E.said.pirates) radio(E, 'pirates', 'Pirate signatures on the scope. Multiple contacts.', 'vo_yuki_6', 'brandt');
            }
        }
        if (e.state === 'stun') {
            e.stunT -= dt;
            e.vx *= 0.9; e.vz *= 0.9;
            if (e.stunT <= 0) { e.state = 'hunt'; e.alert = true; }
            physics(E, e, 0, 0, dt);
            continue;
        }
        if (!e.alert) { idle(E, e, dt); continue; }
        if (e.state === 'idle') e.state = 'hunt';
        // what are we going for: the player, or the pod during a rescue hold
        const tgt = e.target === 'pod' && E.pod && E.phase === 'extract' ? { x: E.pod.x, y: E.pod.y, z: E.pod.z, pod: true } : { x: p.x, y: p.y, z: p.z };
        if (p.dead && !tgt.pod) { idle(E, e, dt); continue; }
        BEHAVIOUR[D.atk](E, e, D, tgt, dt);
    }
    separate(E);
    // corpses fade from the list after a while (the view keeps its own copy for the death anim)
    if (E.enemies.length > 60) E.enemies = E.enemies.filter((e) => !e.dead || e.deadT < 3);
}

function idle(E, e, dt) {
    e.wander += (E.rng() - 0.5) * dt * 2;
    const hx = e.home.x - e.x, hz = e.home.z - e.z;
    const back = Math.hypot(hx, hz) > 6;
    const dx = back ? hx : Math.sin(e.wander), dz = back ? hz : -Math.cos(e.wander);
    const l = Math.hypot(dx, dz) || 1;
    physics(E, e, dx / l * ENEMIES[e.type].speed * 0.25, dz / l * ENEMIES[e.type].speed * 0.25, dt);
}

/** Steering toward (tx, tz): straight if visible and near, else down the flow field. */
function steer(E, e, tx, tz, speed, direct = false) {
    let dx = tx - e.x, dz = tz - e.z;
    const d = Math.hypot(dx, dz);
    if (!direct && !e.fly && d > 4) {
        const field = e.target === 'pod' && E.phase === 'extract' && E.podFlow ? E.podFlow : E.flow;
        const c = cellAt(E.L, e.x, e.z);
        const n = field ? flowNext(E, field, c) : -1;
        if (n >= 0) { dx = cellX(E.L, n) - e.x; dz = cellZ(E.L, n) - e.z; }
    }
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l * speed, dz / l * speed];
}

/** A body drops to the floor when it dies: a Stormray shot out of the air, a Skitterling killed mid-leap. */
function fallDead(E, e, dt) {
    const c = cellAt(E.L, e.x, e.z);
    const sup = supportAt(E, e.x, e.z, e.r);
    const floor = sup.floor > -1e8 ? sup.floor : c >= 0 ? E.L.floor[c] : e.y;
    if (e.y <= floor) { e.y = floor; e.vy = 0; return; }
    e.vy = Math.max(-30, (e.vy || 0) - 20 * dt);
    e.y = Math.max(floor, e.y + e.vy * dt);
}

function physics(E, e, wx, wz, dt, accel = 14) {
    e.vx += (wx - e.vx) * Math.min(1, accel * dt);
    e.vz += (wz - e.vz) * Math.min(1, accel * dt);
    if (Math.hypot(e.vx, e.vz) > 0.3) e.yaw = Math.atan2(e.vx, -e.vz);
    if (e.fly) {
        const hit = moveBody(E, e, e.vx * dt, e.vz * dt, 100, true);
        if (hit.hitX) e.vx = 0; if (hit.hitZ) e.vz = 0;
        const c = cellAt(E.L, e.x, e.z), f = c >= 0 ? E.L.floor[c] : 0;
        const want = e.state === 'swoop' ? e.swoopY : f + 4.5;
        e.y += (Math.max(f + 0.4, want) - e.y) * Math.min(1, dt * (e.state === 'swoop' ? 6 : 2));
        return { hitX: hit.hitX, hitZ: hit.hitZ };
    }
    e.vy -= 20 * dt;
    const hit = moveBody(E, e, e.vx * dt, e.vz * dt, STEP_UP);
    e.y += e.vy * dt;
    const sup = supportAt(E, e.x, e.z, e.r);
    if (e.y <= sup.floor) { e.y = sup.floor; e.vy = 0; e.ground = true; }
    else if (e.ground && e.y - sup.floor < STEP_UP + 0.05 && e.vy <= 0) { e.y = sup.floor; e.vy = 0; }
    else e.ground = false;
    // a stuck walker hops
    if ((hit.hitX || hit.hitZ) && e.ground && Math.hypot(wx, wz) > 1 && E.rng() < dt * 2) e.vy = 6;
    return hit;
}

function face(e, tx, tz) { e.yaw = Math.atan2(tx - e.x, -(tz - e.z)); }

/** Hit the target in melee reach. */
function strike(E, e, tgt, dmg) {
    if (tgt.pod) damagePod(E, dmg);
    else hurtPlayer(E, dmg, e.x, e.z, e.type);
    ev(E, 'enemy_attack', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
}

function sentryNear(E, e) {
    for (const s of E.sentries) if (Math.hypot(s.x - e.x, s.z - e.z) < 2.2) return s;
    return null;
}

const BEHAVIOUR = {
    melee(E, e, D, tgt, dt) {
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        const dy = Math.abs(tgt.y - e.y);
        e.leapT -= dt;
        let [wx, wz] = steer(E, e, tgt.x, tgt.z, D.speed, d < 6 && e.sees);
        // weave a little so a pack doesn't queue in a line
        const side = Math.sin(E.t * 3 + e.id) * 0.35;
        wx += -wz * side * 0.3; wz += wx * side * 0.3;
        if (d < D.reach + (tgt.pod ? 1.2 : 0) && dy < 1.6) {
            wx *= 0.2; wz *= 0.2;
            if (e.cd <= 0) { e.cd = D.cd; strike(E, e, tgt, D.dmg); }
        } else if (d > 3 && d < 7 && e.leapT <= 0 && e.ground && e.sees && !tgt.pod) {
            e.leapT = 2.5 + E.rng() * 2;
            e.vy = 5.5; e.vx = (tgt.x - e.x) / d * 12; e.vz = (tgt.z - e.z) / d * 12;
            ev(E, 'leap', { id: e.id, x: e.x, y: e.y, z: e.z });
            return physics(E, e, e.vx, e.vz, dt, 0.5);
        }
        const s = sentryNear(E, e);
        if (s && e.cd <= 0) { e.cd = D.cd; s.hp -= D.dmg; }
        physics(E, e, wx, wz, dt, e.ground ? 14 : 1);
    },

    spit(E, e, D, tgt, dt) {
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        if (e.state === 'windup') {
            face(e, tgt.x, tgt.z);
            physics(E, e, 0, 0, dt);
            if (e.t >= 0.55) {
                e.state = 'hunt';
                lob(E, e, tgt, { kind: 'spit', dmg: D.dmg, speed: 15, grav: 12, splash: 2.2 });
            }
            return;
        }
        let wx = 0, wz = 0;
        if (!e.sees || d > D.range * 0.85) [wx, wz] = steer(E, e, tgt.x, tgt.z, D.speed);
        else if (d < 8) [wx, wz] = steer(E, e, e.x * 2 - tgt.x, e.z * 2 - tgt.z, D.speed, true);
        if (e.sees && d < D.range && e.cd <= 0) {
            e.cd = D.cd + E.rng(); e.state = 'windup'; e.t = 0;
            ev(E, 'windup', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
        }
        physics(E, e, wx, wz, dt);
    },

    charge(E, e, D, tgt, dt) {
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        if (e.state === 'windup') {
            face(e, tgt.x, tgt.z);
            physics(E, e, 0, 0, dt);
            e.aimX = (tgt.x - e.x) / (d || 1); e.aimZ = (tgt.z - e.z) / (d || 1);
            if (e.t >= 0.9) { e.state = 'charge'; e.t = 0; ev(E, 'charge', { id: e.id, x: e.x, y: e.y, z: e.z }); }
            return;
        }
        if (e.state === 'charge') {
            const hit = physics(E, e, e.aimX * 14, e.aimZ * 14, dt, 30);
            const pd = Math.hypot(tgt.x - e.x, tgt.z - e.z);
            if (pd < e.r + 0.9 && Math.abs(tgt.y - e.y) < 2) {
                strike(E, e, tgt, D.dmg);
                if (!tgt.pod) { E.player.vx += e.aimX * 12; E.player.vz += e.aimZ * 12; E.player.vy += 4; }
                e.state = 'hunt'; e.cd = D.cd;
            } else if (hit.hitX || hit.hitZ) {
                e.state = 'stun'; e.stunT = 1.2; e.cd = D.cd;
                ev(E, 'thud', { x: e.x, y: e.y, z: e.z });
            } else if (e.t > 1.3) { e.state = 'hunt'; e.cd = D.cd; }
            return;
        }
        const [wx, wz] = steer(E, e, tgt.x, tgt.z, D.speed, d < 5 && e.sees);
        if (d < D.reach && e.cd <= 0) { e.cd = 1.4; strike(E, e, tgt, D.dmg * 0.6); }
        else if (e.sees && d < 13 && d > 3.5 && e.cd <= 0) {
            e.state = 'windup'; e.t = 0;
            ev(E, 'windup', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
        }
        physics(E, e, wx, wz, dt);
    },

    swoop(E, e, D, tgt, dt) {
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        if (e.state === 'windup') {
            physics(E, e, e.vx * 0.5, e.vz * 0.5, dt);
            face(e, tgt.x, tgt.z);
            if (e.t >= 0.6) {
                e.state = 'swoop'; e.t = 0;
                e.aimX = (tgt.x - e.x) / (d || 1); e.aimZ = (tgt.z - e.z) / (d || 1);
                e.swoopY = tgt.y + 0.9;
            }
            return;
        }
        if (e.state === 'swoop') {
            physics(E, e, e.aimX * 15, e.aimZ * 15, dt, 20);
            if (Math.hypot(tgt.x - e.x, tgt.z - e.z) < D.reach && Math.abs(tgt.y + 0.9 - e.y) < 1.8) {
                strike(E, e, tgt, D.dmg);
                e.state = 'hunt'; e.cd = D.cd;
            } else if (e.t > 1.3) { e.state = 'hunt'; e.cd = D.cd * 0.5; }
            return;
        }
        // circle the target
        const a = Math.atan2(e.x - tgt.x, e.z - tgt.z) + dt * 0.9 * e.strafe;
        const rx = tgt.x + Math.sin(a) * 10, rz = tgt.z + Math.cos(a) * 10;
        const [wx, wz] = steer(E, e, rx, rz, D.speed, true);
        if (e.sees && e.cd <= 0 && d < 16) {
            e.state = 'windup'; e.t = 0;
            ev(E, 'windup', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
        }
        physics(E, e, wx, wz, dt, 3);
    },

    blaster(E, e, D, tgt, dt) { gunner(E, e, D, tgt, dt, { burst: 3, gap: 0.16, speed: 30, keep: [9, 22] }); },

    grenade(E, e, D, tgt, dt) {
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        if (e.state === 'windup') {
            face(e, tgt.x, tgt.z);
            physics(E, e, 0, 0, dt);
            if (e.t >= 0.7) { e.state = 'hunt'; lob(E, e, tgt, { kind: 'grenade', dmg: D.dmg, speed: 17, grav: 16, splash: 3.6 }); }
            return;
        }
        let wx = 0, wz = 0;
        if (!e.sees || d > D.range) [wx, wz] = steer(E, e, tgt.x, tgt.z, D.speed);
        else if (d < 9) [wx, wz] = steer(E, e, e.x * 2 - tgt.x, e.z * 2 - tgt.z, D.speed, true);
        if (e.sees && d < D.range && e.cd <= 0) {
            e.cd = D.cd + E.rng(); e.state = 'windup'; e.t = 0;
            ev(E, 'windup', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
        }
        physics(E, e, wx, wz, dt);
    },

    boss(E, e, D, tgt, dt) {
        const frac = e.hp / e.maxHp;
        if (e.phase === 1 && frac < 0.66) { e.phase = 2; callRaiders(E, e, 1); }
        if (e.phase === 2 && frac < 0.33) { e.phase = 3; callRaiders(E, e, 1); radio(E, 'sableRage', 'Next time, I won\'t miss.', 'vo_sable_5', 'sable', true); }
        const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        // dash sideways every few seconds
        e.strafeT -= dt;
        if (e.strafeT <= 0 && e.sees) {
            e.strafeT = 2.4 + E.rng() * 1.5; e.strafe = -e.strafe;
            const sx = -(tgt.z - e.z) / (d || 1) * e.strafe, sz = (tgt.x - e.x) / (d || 1) * e.strafe;
            e.vx = sx * 13; e.vz = sz * 13;
            ev(E, 'dash', { id: e.id, x: e.x, y: e.y, z: e.z });
        }
        if (e.phase === 3 && e.cd <= 0 && e.sees && E.rng() < 0.3) {
            e.cd = 2.2;
            lob(E, e, tgt, { kind: 'grenade', dmg: 24, speed: 18, grav: 16, splash: 3.6 });
            return physics(E, e, e.vx, e.vz, dt, 2);
        }
        gunner(E, e, D, tgt, dt, { burst: 2 + e.phase, gap: 0.14, speed: 34, keep: [8, 20], accel: 4 });
    },
};

function callRaiders(E, e, n) {
    ev(E, 'boss_call', { x: e.x, z: e.z });
    radio(E, 'sableCall' + e.phase, 'Corsairs! Cut them down!', 'vo_sable_2', 'sable', true);
    for (let k = 0; k < n; k++) {
        const a = k / n * 6.28 + E.rng();
        const x = e.x + Math.sin(a) * 6, z = e.z + Math.cos(a) * 6;
        const c = cellAt(E.L, x, z);
        if (c < 0 || E.L.solid[c]) continue;
        spawnEnemy(E, k === 0 && e.phase === 3 ? 'heavy' : 'raider', x, z, { alert: true });
    }
}

/** Ranged pirates: keep a distance band, strafe, fire bursts when they can see you. */
function gunner(E, e, D, tgt, dt, o) {
    const d = Math.hypot(tgt.x - e.x, tgt.z - e.z);
    e.strafeT -= dt;
    if (e.strafeT <= 0) { e.strafeT = 1 + E.rng() * 1.5; if (E.rng() < 0.5) e.strafe = -e.strafe; }
    let wx, wz;
    if (!e.sees || d > o.keep[1]) [wx, wz] = steer(E, e, tgt.x, tgt.z, D.speed);
    else {
        const ux = (tgt.x - e.x) / (d || 1), uz = (tgt.z - e.z) / (d || 1);
        const back = d < o.keep[0] ? -1 : 0.15;
        wx = (ux * back - uz * e.strafe * 0.8) * D.speed;
        wz = (uz * back + ux * e.strafe * 0.8) * D.speed;
    }
    if (e.burst > 0) {
        e.burstT -= dt;
        face(e, tgt.x, tgt.z);
        if (e.burstT <= 0) {
            e.burst--; e.burstT = o.gap;
            shoot(E, e, D, tgt, o.speed);
        }
    } else if (e.sees && d < D.range && e.cd <= 0) {
        e.cd = D.cd + 0.6 + E.rng() * 1.2;
        e.burst = o.burst; e.burstT = 0.35;           // the first shot waits: the muzzle glows (telegraph)
        ev(E, 'windup', { id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
    }
    physics(E, e, wx, wz, dt, o.accel || 10);
}

function shoot(E, e, D, tgt, speed) {
    const sx = e.x, sy = e.y + e.h * 0.75, sz = e.z;
    // lead the target a little, miss a little
    const p = E.player;
    const lead = tgt.pod ? 0 : 0.15;
    const dist = Math.hypot(tgt.x - sx, tgt.z - sz);
    const miss = 1.5 + dist * 0.14 + (p.ground ? 0 : 1);       // keep moving, keep jumping
    const tx = tgt.x + (tgt.pod ? 0 : p.vx * lead) + (E.rng() - 0.5) * miss;
    const tz = tgt.z + (tgt.pod ? 0 : p.vz * lead) + (E.rng() - 0.5) * miss;
    const ty = tgt.y + 1.1 + (E.rng() - 0.5) * 0.8;
    const dx = tx - sx, dy = ty - sy, dz = tz - sz, l = Math.hypot(dx, dy, dz) || 1;
    spawnProj(E, { owner: 'enemy', kind: 'blaster', x: sx + dx / l * 0.6, y: sy, z: sz + dz / l * 0.6, vx: dx / l * speed, vy: dy / l * speed, vz: dz / l * speed, dmg: D.dmg, r: 0.18, src: e.type });
    ev(E, 'enemy_fire', { id: e.id, type: e.type, x: sx, y: sy, z: sz });
}

/** A ballistic lob that lands at the target's feet. */
function lob(E, e, tgt, o) {
    const sx = e.x, sy = e.y + e.h * 0.8, sz = e.z;
    const dx = tgt.x - sx, dz = tgt.z - sz, dh = Math.hypot(dx, dz) || 1;
    const t = Math.max(0.5, dh / o.speed);
    const vy = ((tgt.y + 0.3) - sy + 0.5 * o.grav * t * t) / t;
    spawnProj(E, { owner: 'enemy', kind: o.kind, x: sx, y: sy, z: sz, vx: dx / t, vy, vz: dz / t, dmg: o.dmg, grav: o.grav, splash: o.splash, r: 0.3, life: t + 1.5, tx: tgt.x, tz: tgt.z, src: e.type });
    ev(E, 'enemy_fire', { id: e.id, type: e.type, x: sx, y: sy, z: sz });
    ev(E, 'lob', { kind: o.kind, x: tgt.x, y: tgt.y, z: tgt.z, r: o.splash, t });     // the landing ring: dodge it
}

/** Push overlapping enemies apart (cheap: n is small). */
function separate(E) {
    const list = E.enemies;
    for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.fly) continue;
        for (let j = i + 1; j < list.length; j++) {
            const b = list[j];
            if (b.dead || b.fly) continue;
            const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r;
            const d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr || d2 < 1e-6) continue;
            const d = Math.sqrt(d2), push = (rr - d) * 0.5;
            moveBody(E, a, -dx / d * push, -dz / d * push, STEP_UP);
            moveBody(E, b, dx / d * push, dz / d * push, STEP_UP);
        }
    }
}

/** Deployed sentries (Reyes): shoot the nearest visible enemy. */
export function stepSentries(E, dt) {
    for (const s of E.sentries) {
        s.life -= dt; s.fireT -= dt;
        if (s.life <= 0 || s.hp <= 0) { s.dead = true; ev(E, 'sentry_down', { x: s.x, z: s.z }); continue; }
        if (s.fireT > 0) continue;
        let best = null, bd = 26;
        for (const e of E.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - s.x, e.z - s.z);
            if (d < bd && los(E, s.x, s.y + 1, s.z, e.x, e.y + e.h * 0.5, e.z)) { bd = d; best = e; }
        }
        if (!best) continue;
        s.fireT = 0.2;
        s.yaw = Math.atan2(best.x - s.x, -(best.z - s.z));
        damageEnemy(E, best, 8, 'sentry');
        ev(E, 'sentry_fire', { x: s.x, y: s.y + 1, z: s.z, tx: best.x, ty: best.y + best.h * 0.5, tz: best.z });
    }
    E.sentries = E.sentries.filter((s) => !s.dead);
}

export { CELL };
