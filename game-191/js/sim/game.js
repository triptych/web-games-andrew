// The simulation's front door: newGame, step, act, serialize, deserialize. Pure: no DOM, no clock, no Math.random.
//
// inp = { x, y (walk), aim (radians) or null, aimD (how far away the point aimed at is), fire, rocket, dash, use, useHeld }
// The view reads G and drains G.events. Nothing outside js/sim ever writes to G.

import { MECH, SCALE, FINAL_DECK } from '../config.js';
import { HAZ } from './gen.js';
import { emit, angDiff, clamp, curGun, gunStats } from './state.js';
import { move, collideObjs, solidAt } from './nav.js';
import { fireGun, doubleTap, fireRocket, stepShots, stepBolts, hurtFoe, hurtMech, hitObj } from './combat.js';
import { stepFoes, stepZones } from './foes.js';
import { stepDoors, stepUse, stepWaves, stepDrops, stepPals } from './world.js';
import { endRun } from './shop.js';

export { newGame, newProfile, serialize, deserialize, gunStats, curGun, warhead, streakMult, perkTags, inflate } from './state.js';
export { act, supplies, sellPrice, gunSell, deckCores, rerollCost, fresh } from './shop.js';
export { usable, labelOf, HOLD_R } from './world.js';
export { storyQuests } from './quests.js';

export function step(G, inp, dt) {
    if (G.phase !== 'topside' && G.phase !== 'deck') return;
    G.t += dt; G.R.t += G.phase === 'deck' ? dt : 0; G.deckT += dt;
    if (G.left) return;                                    // standing in the lift, choosing
    if (G.R.over) {                                        // the last few seconds
        G.R.over.t = (G.R.over.t || 0) + dt; stepShots(G, dt); stepBolts(G, dt); stepFoes(G, dt);
        if (G.R.over.t > 2.2) endRun(G);
        return;
    }
    stepMech(G, inp, dt);
    stepDoors(G, dt);
    stepUse(G, inp, dt);
    if (G.phase === 'deck') { stepShots(G, dt); stepFoes(G, dt); stepBolts(G, dt); stepZones(G, dt); stepPals(G, dt); stepWaves(G, dt); }
    stepDrops(G, dt);
}

function stepMech(G, inp, dt) {
    const m = G.m, S = G.S, deck = G.phase === 'deck', free = m.pow.magnet > 0;
    for (const k in m.pow) if (m.pow[k] > 0 && (m.pow[k] -= dt) <= 0) { delete m.pow[k]; emit(G, 'powend', { id: k }); }
    for (const k of ['coil', 'watch', 'whisky']) if (m.buff[k] > 0 && (m.buff[k] -= dt) <= 0) delete m.buff[k];
    m.inv = Math.max(0, m.inv - dt); m.dashCd = Math.max(0, m.dashCd - dt); m.hitT += dt;
    m.fireT = Math.max(0, m.fireT - dt); m.rkT = Math.max(0, m.rkT - dt); m.idle += dt; m.quickT = Math.max(0, m.quickT - dt);
    m.spin = inp.fire && m.dashT <= 0 ? Math.min(1, m.spin + dt / 2) : Math.max(0, m.spin - dt * 2);
    if (inp.aim !== null && inp.aim !== undefined) { m.aim += clamp(angDiff(m.aim, inp.aim), -MECH.turn * 2.4 * dt, MECH.turn * 2.4 * dt); m.aimD = inp.aimD || 9; }

    // power and shield
    const cap = m.buff.wiring ? S.bat : S.bat * S.batFloor;
    if (m.bat < cap) m.bat = Math.min(cap, m.bat + S.batRegen * dt * (m.buff.wiring ? 1.6 : 1));
    if (m.shieldT > 0) m.shieldT -= dt;
    else if (m.shield < S.shield && (m.bat > 0.5 || free)) { const g = Math.min(S.shield - m.shield, MECH.shieldRate * dt); m.shield += g; if (!free) m.bat = Math.max(0, m.bat - g * MECH.shieldCost); }

    // walking and dashing
    let ix = inp.x || 0, iy = inp.y || 0; const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    // with a fuel cell in her arms a dash costs double, but she keeps hold of it: taking the dodge away made this the job that killed
    if (inp.dash && m.dashT <= 0 && m.dashCd <= 0) {
        const cost = S.dashCost * (m.carry ? 2 : 1);
        if (free || m.bat >= cost) {
            if (!free) m.bat -= cost;
            const a = l > 0.15 ? Math.atan2(iy, ix) : m.aim;
            m.dashT = MECH.dashTime; m.dashCd = S.dashCd; m.dashX = Math.cos(a); m.dashY = Math.sin(a); m.dashHit = []; m.inv = Math.max(m.inv, MECH.dashTime + 0.06);
            emit(G, 'dash', { x: m.x, y: m.y, a });
        } else if (!m.lowT || G.t - m.lowT > 3) { m.lowT = G.t; emit(G, 'lowbat', {}); }
    }
    let sp = S.speed * (m.pow.haste > 0 ? 1.25 : 1) * (m.buff.whisky > 0 ? 1.3 : 1) * (1 - (m.slow || 0)) * (m.carry ? 0.82 : 1);
    if (m.dashT > 0) {
        m.dashT -= dt; m.vx = m.dashX * MECH.dashSpeed; m.vy = m.dashY * MECH.dashSpeed;
        const dmg = S.dashDmg * SCALE.hp(Math.max(1, G.L.deck)) ** 0.75 * (m.buff.claw ? 2 : 1);
        for (const f of G.foes) if (!f.dead && !m.dashHit.includes(f.id) && Math.hypot(f.x - m.x, f.y - m.y) < f.r + MECH.radius + 0.25) { m.dashHit.push(f.id); emit(G, 'crush', { x: f.x, y: f.y }); hurtFoe(G, f, dmg, { x: m.x, y: m.y, src: 'dash', knock: 10 }); }
        if (deck && G.R.perks.hotfoot && (m.trail = (m.trail || 0) - dt) <= 0) { m.trail = 0.05; G.zones.push({ k: 'fire', x: m.x, y: m.y, r: 1.15, t: 0, T: 2.6, dmg: 9 * G.R.perks.hotfoot * SCALE.hp(G.L.deck) ** 0.65 }); }
        collideObjs(G, m, MECH.radius, (o) => ['crate', 'barrel', 'tank'].includes(o.k) && hitObj(G, o, 99));
        if (m.dashT <= 0) { m.vx *= 0.35; m.vy *= 0.35; }
    } else {
        const tx = ix * sp, ty = iy * sp, k = MECH.accel * dt, dx = tx - m.vx, dy = ty - m.vy, d = Math.hypot(dx, dy);
        if (d > k) { m.vx += dx / d * k; m.vy += dy / d * k; } else { m.vx = tx; m.vy = ty; }
    }
    const px = m.x, py = m.y, was = !solidAt(G, px, py);
    move(G, m, m.vx * dt, m.vy * dt, MECH.radius);
    collideObjs(G, m, MECH.radius * 0.92); move(G, m, 0, 0, MECH.radius);
    if (was && solidAt(G, m.x, m.y)) { m.x = px; m.y = py; }
    const went = Math.hypot(m.x - px, m.y - py); m.walk += went; m.moving = went > 0.6 * dt;
    if (m.moving && l > 0.1 && m.dashT <= 0) { const tr = MECH.turn * dt * Math.min(1, 0.25 + Math.hypot(m.vx, m.vy) / 5); m.face += clamp(angDiff(m.face, Math.atan2(m.vy, m.vx)), -tr, tr); }      // unhurried when she is
    m.still = m.moving ? 0 : m.still + dt;

    if (!deck) return;
    // what is on the floor
    const h = G.L.haz[(m.y | 0) * G.L.W + (m.x | 0)];
    if (h && !(m.dashT > 0)) {
        const live = h === HAZ.POOL || shockOn(G);
        if (live) { m.hz = (m.hz || 0) + dt; if (m.hz > 0.35) { m.hz = 0; hurtMech(G, (h === HAZ.POOL ? 6 : 10) * SCALE.dmg(G.L.deck) ** 0.6, { dot: 1, by: h === HAZ.POOL ? 'an acid pool' : 'a live floor' }); } }
    }
    // guns
    if (m.tap > 0 && (m.tap -= dt) <= 0) doubleTap(G);
    if (inp.fire && m.dashT <= 0) { let n = 0; while (m.fireT <= 0 && n++ < 3) fireGun(G, dt); }
    if (inp.rocket) fireRocket(G);
}
/** Shock floors breathe: three seconds safe, a second of warning, two seconds live. */
export const shockPhase = (G) => G.deckT % 5.5;
export const shockOn = (G) => shockPhase(G) > 3.7;
export { FINAL_DECK };
