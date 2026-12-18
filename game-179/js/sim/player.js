// The commander on the surface: Quake-style movement (ground friction, air control, jumping,
// stepping), the four guns, the away team's two abilities, and the use key. Pure.
// Movement is adapted from game-079 (VENDETTA OVERDRIVE).
//
// Input, one step's worth: { mx, my (strafe right / forward, -1..1), dyaw, dpitch (radians),
// fire, jump, use (held), reload, ab1, ab2 (edges), slot (-1 or 0..3), cycle (0, ±1) }.

import { PLAYER, STEP_UP, GUNS, AMMO_MAX } from '../config.js';
import { ABILITIES, ENEMIES } from './data.js';
import { moveBody, supportAt, inLiquid, cellAt, rayGrid } from './world.js';
import { ev, radio, hurtPlayer, healPlayer, traceRay, damageEnemy, spawnProj, explode } from './combat.js';

export const NO_INPUT = { mx: 0, my: 0, dyaw: 0, dpitch: 0, fire: false, jump: false, use: false, reload: false, ab1: false, ab2: false, slot: -1, cycle: 0 };

export function newPlayer(spec) {
    return {
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, r: PLAYER.radius, h: PLAYER.height,
        hp: Math.max(25, spec.hp ?? 100), armor: spec.armor || 0, ground: true, airT: 0,
        guns: spec.guns.slice(), cur: 0, switchT: 0, fireT: 0,
        ammo: { ...spec.ammo }, o2: spec.o2, o2Max: spec.o2,
        hurtT: 0, liqT: 0, dead: false, steady: 0,
        cds: (spec.abilities || []).map(() => 0),
        useT: 0, useTarget: null,
    };
}

export function aimDir(p) {
    const cp = Math.cos(p.pitch);
    return [Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp];
}
export const gunOf = (p) => GUNS.find((g) => g.id === p.guns[p.cur]);

function switchTo(E, slot) {
    const p = E.player;
    if (slot < 0 || slot >= p.guns.length || slot === p.cur) return;
    p.cur = slot; p.switchT = 0.3;
    ev(E, 'switch', { gun: p.guns[slot] });
}

export function stepPlayer(E, inp, dt) {
    const p = E.player;
    if (p.dead) return;
    // ------------------------------------------------ look
    p.yaw += inp.dyaw || 0;
    p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
    p.pitch = Math.max(-PLAYER.lookMaxPitch, Math.min(PLAYER.lookMaxPitch, p.pitch + (inp.dpitch || 0)));

    if (inp.slot >= 0) switchTo(E, inp.slot);
    if (inp.cycle && p.guns.length > 1) switchTo(E, (p.cur + inp.cycle + p.guns.length) % p.guns.length);

    // ------------------------------------------------ move (Quake: accelerate toward the wish velocity, friction on the ground)
    const speed = PLAYER.speed * (E.spec.abilities.includes('sonar') ? 1.1 : 1) * (E.player.useT > 0 ? 0.5 : 1);
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    let wx = c * (inp.mx || 0) + s * (inp.my || 0);
    let wz = s * (inp.mx || 0) - c * (inp.my || 0);
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    if (p.ground) {
        // friction first, then accelerate
        const sp = Math.hypot(p.vx, p.vz);
        if (sp > 0) {
            const drop = Math.max(sp, 1.5) * PLAYER.friction * dt;
            const k = Math.max(0, sp - drop) / sp;
            p.vx *= k; p.vz *= k;
        }
    }
    if (wl > 0.05) {
        const wishSpeed = speed * Math.min(1, wl);
        const ux = wx / Math.max(wl, 1e-6), uz = wz / Math.max(wl, 1e-6);
        // Quake's accelerate(): only add the speed missing along the wish direction (strafe-jumping falls out of this)
        const cur = p.vx * ux + p.vz * uz;
        const cap = p.ground ? wishSpeed : Math.min(wishSpeed, 1.4);
        const add = cap - cur;
        if (add > 0) {
            const acc = Math.min(add, (p.ground ? PLAYER.accelGround * wishSpeed : PLAYER.accelAir * 4) * dt);      // ground: Quake's accel × wishspeed
            p.vx += ux * acc; p.vz += uz * acc;
        }
    }
    // gusts (storm)
    if (E.gust.t > 0) { p.vx += E.gust.x * dt * (p.ground ? 1 : 0.6); p.vz += E.gust.z * dt * (p.ground ? 1 : 0.6); }

    if (inp.jump && p.ground) {
        p.vy = PLAYER.jump; p.ground = false; p.airT = 0;
        ev(E, 'jump', {});
    }
    if (!p.ground) p.airT += dt;
    p.vy -= PLAYER.gravity * dt;

    const hit = moveBody(E, p, p.vx * dt, p.vz * dt, STEP_UP);
    if (hit.hitX) p.vx = 0;
    if (hit.hitZ) p.vz = 0;
    p.y += p.vy * dt;
    const sup = supportAt(E, p.x, p.z, p.r);
    if (p.y <= sup.floor) {
        if (!p.ground && p.vy < -9) ev(E, 'land', { v: -p.vy });
        p.y = sup.floor;
        if (p.vy < 0) p.vy = 0;
        p.ground = true; p.airT = 0;
    } else if (p.ground && p.y - sup.floor < STEP_UP + 0.05 && p.vy <= 0) {
        p.y = sup.floor; p.vy = 0;
    } else p.ground = false;

    // creatures are solid
    for (const e of E.enemies) {
        if (e.dead) continue;
        const dx = p.x - e.x, dz = p.z - e.z, rr = e.r + p.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        if (p.y > e.y + e.h - 0.1 || p.y + p.h < e.y) continue;
        const d = Math.sqrt(d2);
        moveBody(E, p, dx / d * (rr - d) * 0.6, dz / d * (rr - d) * 0.6, STEP_UP);
    }

    // lava burns, toxic water stings
    if (inLiquid(E, p)) {
        p.liqT += dt;
        const lava = E.L.liquid[cellAt(E.L, p.x, p.z)] === 1;
        if (p.liqT >= 0.4) { p.liqT = 0; hurtPlayer(E, lava ? 9 : 4, p.x, p.z, lava ? 'lava' : 'toxic'); }
    } else p.liqT = 0.35;
    if (p.dead) return;

    // ------------------------------------------------ guns
    stepGun(E, inp, dt);
    // ------------------------------------------------ abilities
    if (inp.ab1) useAbility(E, 0);
    if (inp.ab2) useAbility(E, 1);
    for (let i = 0; i < p.cds.length; i++) p.cds[i] = Math.max(0, p.cds[i] - dt);
    p.steady = Math.max(0, p.steady - dt);
    if (p.hurtT > 0) p.hurtT -= dt;
    pickups(E);
}

// ==================================================================== guns

function stepGun(E, inp, dt) {
    const p = E.player;
    const held = p.heldFire;
    p.heldFire = !!inp.fire;
    p.fireT = Math.max(0, p.fireT - dt);
    tryFire(E, inp, dt, held);
}

function tryFire(E, inp, dt, held) {
    const p = E.player, g = gunOf(p);
    if (p.switchT > 0) { p.switchT -= dt; return; }
    if (!inp.fire || p.fireT > 0 || E.player.useT > 0) return;
    if (g.ammo && (p.ammo[g.ammo] || 0) <= 0) {
        ev(E, 'empty', { gun: g.id });
        p.fireT = 0.3;
        // fall back to the pistol
        switchTo(E, 0);
        return;
    }
    fire(E, g);
}

export function fire(E, g) {
    const p = E.player;
    p.fireT = g.rate;
    if (g.ammo) p.ammo[g.ammo]--;
    const eyeY = p.y + PLAYER.eye;
    const [dx, dy, dz] = aimDir(p);
    E.stats.shots++;
    ev(E, 'fire', { gun: g.id, x: p.x, y: eyeY, z: p.z });
    E.noise = { x: p.x, z: p.z, t: 0.5 };
    if (g.kind === 'proj') {
        spawnProj(E, { owner: 'player', kind: 'lance', x: p.x + dx * 0.6, y: eyeY - 0.15 + dy * 0.6, z: p.z + dz * 0.6, vx: dx * g.speed, vy: dy * g.speed, vz: dz * g.speed, dmg: g.dmg, splash: g.splash, r: 0.2 });
        return;
    }
    // screen-right and screen-up vectors for spread
    const rx = Math.cos(p.yaw), rz = Math.sin(p.yaw);
    const ux = -Math.sin(p.yaw) * Math.sin(p.pitch), uy = Math.cos(p.pitch), uz = Math.cos(p.yaw) * Math.sin(p.pitch);
    const spread = g.spread * (p.steady > 0 ? 0.4 : 1) * (p.ground ? 1 : 1.4);
    const tracers = [];
    for (let k = 0; k < g.pellets; k++) {
        const a = (E.rng() - 0.5) * 2 * spread, b = (E.rng() - 0.5) * 2 * spread;
        let ex = dx + rx * a + ux * b, ey = dy + uy * b, ez = dz + rz * a + uz * b;
        const l = Math.hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
        const h = traceRay(E, p.x, eyeY, p.z, ex, ey, ez, g.range);
        if (h.enemy) {
            const head = (eyeY + ey * h.t) > h.enemy.y + h.enemy.h * 0.8;
            damageEnemy(E, h.enemy, g.dmg * (head ? 1.5 : 1), 'player', ex * g.kick, ez * g.kick);
            E.stats.hits++;
        } else if (h.wall) ev(E, 'impact', { x: p.x + ex * h.t, y: eyeY + ey * h.t, z: p.z + ez * h.t, nx: h.nx, ny: h.ny, nz: h.nz, kind: 'bullet' });
        if (k < 3) tracers.push([p.x + ex * h.t, eyeY + ey * h.t, p.z + ez * h.t]);
    }
    ev(E, 'tracer', { gun: g.id, ends: tracers });
}

// ==================================================================== abilities

function useAbility(E, i) {
    const p = E.player;
    const id = E.spec.abilities[i];
    if (!id || p.cds[i] > 0) return;
    const A = ABILITIES[id];
    p.cds[i] = A.cd;
    ev(E, 'ability', { id, x: p.x, z: p.z });
    if (id === 'stim') { healPlayer(E, 45); p.steady = 6; }
    else if (id === 'sentry') {
        E.sentries.push({ x: p.x + Math.sin(p.yaw) * 1.2, y: p.y, z: p.z - Math.cos(p.yaw) * 1.2, life: 20, hp: 120, fireT: 0, yaw: p.yaw });
    } else if (id === 'sonar') E.sonarT = 8;
    else if (id === 'forecast') { E.lullT = 10; radio(E, 'lull' + Math.floor(E.t), 'Window in the storm. Ten seconds. Go.', null, 'brandt', true); }
    else if (id === 'barrage') {
        const [dx, dy, dz] = aimDir(p);
        const g = rayGrid(E, p.x, p.y + PLAYER.eye, p.z, dx, dy, dz, 80);
        const t = g ? g.t : 40;
        // land it on the ground under the aim point (a strike with no height made NaN damage)
        let x = p.x + dx * t, z = p.z + dz * t;
        let c = cellAt(E.L, x, z);
        for (let back = t; (c < 0 || E.L.solid[c]) && back > 0; back -= 0.5) { x = p.x + dx * back; z = p.z + dz * back; c = cellAt(E.L, x, z); }
        const y = c >= 0 ? E.L.floor[c] : p.y;
        E.strikes.push({ x, y, z, t: 1.0, kind: 'barrage', dmg: 150, r: 5.5 });
        ev(E, 'strike_warn', { x, y, z, t: 1.0, r: 5.5, kind: 'barrage' });
    } else if (id === 'calm') {
        for (const e of E.enemies) {
            if (e.dead || ENEMIES[e.type].faction !== 'fauna') continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) < 16) { e.state = 'stun'; e.stunT = 5; }
        }
    }
}

// ==================================================================== pickups

const PICK = {
    health: { r: 1.2 }, medkit: { r: 1.2 }, armor: { r: 1.2 }, shell: { r: 1.2 }, rivet: { r: 1.2 }, cell: { r: 1.2 },
    salvage: { r: 1.3 }, spore: { r: 1.3 }, fuel: { r: 1.3 }, datapad: { r: 1.3 },
};

function pickups(E) {
    const p = E.player;
    for (const k of E.pickups) {
        if (k.taken) continue;
        if (Math.abs(k.x - p.x) > 1.4 || Math.abs(k.z - p.z) > 1.4) continue;
        if (Math.hypot(k.x - p.x, k.z - p.z) > PICK[k.kind].r || Math.abs(p.y - k.y) > 1.6) continue;
        if (k.kind === 'health' && p.hp >= PLAYER.hp) continue;
        if (k.kind === 'armor' && p.armor >= 100) continue;
        if (['shell', 'rivet', 'cell'].includes(k.kind) && (p.ammo[k.kind] || 0) >= AMMO_MAX[k.kind]) continue;
        k.taken = true;
        let label = '';
        switch (k.kind) {
            case 'health': healPlayer(E, 25); label = '+25 health'; break;
            case 'armor': p.armor = Math.min(100, p.armor + 50); label = '+50 armour'; break;
            case 'shell': p.ammo.shell = Math.min(AMMO_MAX.shell, (p.ammo.shell || 0) + 8); label = '+8 shells'; break;
            case 'rivet': p.ammo.rivet = Math.min(AMMO_MAX.rivet, (p.ammo.rivet || 0) + 40); label = '+40 rivets'; break;
            case 'cell': p.ammo.cell = Math.min(AMMO_MAX.cell, (p.ammo.cell || 0) + 4); label = '+4 cells'; break;
            case 'medkit': E.loot.med += 2; label = '+2 med supplies'; break;
            case 'salvage': E.loot.materials += 1; label = '+1 materials'; break;
            case 'spore': E.loot.samples += E.spec.abilities.includes('calm') ? 2 : 1; label = 'Spore sample'; break;
            case 'fuel': E.loot.fuel += 6; label = '+6 fuel'; break;
            case 'datapad': E.loot.intel += 1; label = '+1 intel'; break;
        }
        ev(E, 'pickup', { kind: k.kind, x: k.x, y: k.y, z: k.z, label });
    }
    E.pickups = E.pickups.filter((k) => !k.taken);
}

export { explode };
