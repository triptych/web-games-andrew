// The four that sit at the bottom of each sector. They pick from a short list of attacks, all of them marked on the floor
// or wound up in plain sight, and get a new one (and less patience) below half health.

import { MECH, SCALE } from '../config.js';
import { ENEMIES } from './data/enemies.js';
import { emit, angDiff, clamp, alerted } from './state.js';
import { move, collideObjs, solidAt } from './nav.js';
import { hurtMech, bolt, spawnFoe, hitObj } from './combat.js';
import { note } from './quests.js';
import { steer, speedOf } from './foes.js';

const TAU = Math.PI * 2;
const dmg = (G, f, k = 1) => ENEMIES[f.k].dmg * k * (1 + 0.035 * (G.L.deck - ENEMIES[f.k].deck) + (G.L.deck > 3 ? 0.12 * (G.L.deck / 3 - 1) : 0));
const turn = (f, a, dt, r) => { f.a += clamp(angDiff(f.a, a), -r * dt, r * dt); };
const warn = (G, f, x, y, r, T, k, o = {}) => G.zones.push({ k: 'warn', x, y, r, t: 0, T, dmg: dmg(G, f, k), by: ENEMIES[f.k].name, foe: 1, ...o });
const go = (G, f, st, T) => { f.st = st; f.t = 0; f.T = T; f.n = 0; f.did = 0; emit(G, 'bosswind', { x: f.x, y: f.y, k: f.k, st }); };
const rest = (f, s) => { f.st = 'hunt'; f.t = 0; f.cd = s; };

export function stepBoss(G, f, dt) {
    const m = G.m; f.t += dt;
    // it does not leave its room, and it does not sit there being shot from the door
    const r = G.L.rooms[f.room], out = m.x < r.x - 0.5 || m.y < r.y - 0.5 || m.x > r.x + r.w + 0.5 || m.y > r.y + r.h + 0.5;
    if (out && !f.court) { const cx = r.x + r.w / 2 + (f.main ? 4 : 0), cy = r.y + r.h / 2; f.st = 'hunt'; f.cd = 1; f.vx = clamp(cx - f.x, -4, 4); f.vy = clamp(cy - f.y, -4, 4); f.hp = Math.min(f.max, f.hp + f.max * 0.03 * dt); return; }
    if (f.shell > 0) {
        if (!f.closed) { f.closed = 1; f.stun = 0; emit(G, 'shell', { x: f.x, y: f.y, k: f.k, T: f.shell }); if (f.k === 'choir') G.foes.filter((q) => q.k === 'choir' && !q.dead).forEach((q, i) => { go(G, q, i ? 'nova' : 'volley', 0); q.t = i ? 1.8 - i * 1.8 : -0.8; }); else if (f.k === 'matriarch') { go(G, f, 'scream', 0); if (f.phase > 1) brood(G, f, 3, ['skitter', 'lurker']); } }
        if ((f.shell -= dt) <= 0) f.closed = 0;
    }
    if (!f.rage && (f.hp <= f.max * 0.5 || (alerted(G, 8) && f.hp < f.max)) && !f.main) {
        if (f.k === 'matriarch' && alerted(G, 10)) { const c = spawnFoe(G, 'broodguard', f.x + (f.x > r.x + r.w / 2 ? -6 : 6), f.y, { awake: 1, brood: 1, court: 1, rise: 1.4, room: f.room }); c.rage = 1; } f.rage = 1; f.stun = 0; emit(G, 'rage', { x: f.x, y: f.y, k: f.k }); G.zones.push({ k: 'ring', x: f.x, y: f.y, r: 1, sp: 11, t: 0, T: 1.6, dmg: dmg(G, f, 0.6), by: ENEMIES[f.k].name, foe: 1, gaps: 3, gw: 0.42, ga: G.rng() * TAU }); }
    AI[f.k](G, f, dt, m, Math.hypot(m.x - f.x, m.y - f.y), Math.atan2(m.y - f.y, m.x - f.x));
}
function pick(G, f, list) { let q; do q = G.rng.pick(list); while (q === f.last && list.length > 1); f.last = q; return q; }

function charge(G, f, dt, m, sp, T) {
    f.vx = Math.cos(f.a) * sp; f.vy = Math.sin(f.a) * sp;
    collideObjs(G, f, 1.2, (o) => ['crate', 'barrel', 'tank'].includes(o.k) && hitObj(G, o, 99));
    if (!f.did && Math.hypot(m.x - f.x, m.y - f.y) < f.r + MECH.radius) { f.did = 1; if (hurtMech(G, dmg(G, f), { x: f.x, y: f.y, by: ENEMIES[f.k].name })) { m.vx += Math.cos(f.a) * 18; m.vy += Math.sin(f.a) * 18; } }
    if (solidAt(G, f.x + Math.cos(f.a) * 1.5, f.y + Math.sin(f.a) * 1.5)) { f.vx = f.vy = 0; emit(G, 'slam', { x: f.x + Math.cos(f.a) * 1.4, y: f.y + Math.sin(f.a) * 1.4, r: 2.4, wall: 1 }); note(G, 'stunbrute'); return 'wall'; }
    return f.t > T ? 'end' : null;
}
const stand = (f, dt) => { f.vx *= Math.max(0, 1 - dt * 10); f.vy *= Math.max(0, 1 - dt * 10); };
function brood(G, f, n, kinds) {
    const have = G.foes.filter((q) => q.brood && !q.dead).length; emit(G, 'lay', { x: f.x, y: f.y });
    for (let i = 0; i < n && have + i < 14; i++) for (let t = 0; t < 8; t++) { const a = G.rng() * TAU, r = 4 + G.rng() * 4, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r; if (!solidAt(G, x, y) && G.L.roomAt[(y | 0) * G.L.W + (x | 0)] === f.room) { spawnFoe(G, G.rng.pick(kinds), x, y, { awake: 1, brood: 1, rise: 0.7, room: f.room }); break; } }
}

const AI = {
    broodguard(G, f, dt, m, d, a) {
        const fast = f.rage ? 0.78 : 1;
        if (f.st === 'hunt') { turn(f, a, dt, 3); if (d > 3.4) steer(G, f, m.x, m.y, speedOf(G, f) * (f.rage ? 1.15 : 1), dt, false); else stand(f, dt); if (f.cd <= 0) { const q = pick(G, f, ['charge', 'pound', 'fan', ...(f.rage ? ['brood', 'triple'] : ['brood'])]); go(G, f, q, 0); if (q === 'triple') { f.st = 'charge'; f.n = 2; } } return; }
        if (f.st === 'charge') { stand(f, dt); if (f.t < 0.6 * fast) turn(f, a, dt, 5); if (f.t > 0.8 * fast) { f.st = 'charging'; f.t = 0; f.did = 0; emit(G, 'charge', { x: f.x, y: f.y }); } return; }
        if (f.st === 'charging') { const r = charge(G, f, dt, m, 17, 1.2); if (r) { if (f.n > 0) { f.n--; f.st = 'charge'; f.t = 0.15; } else { rest(f, 1.1 * fast); if (r === 'wall') f.stun = 1.7; } } return; }
        if (f.st === 'pound') { stand(f, dt); if (!f.did) { f.did = 1; warn(G, f, f.x, f.y, 4.6, 0.85 * fast, 1, { kind: 'big' }); } if (f.t > 0.85 * fast && f.n === 0) { f.n = 1; G.zones.push({ k: 'ring', x: f.x, y: f.y, r: 4, sp: 9, t: 0, T: 1.4, dmg: dmg(G, f, 0.7), by: ENEMIES[f.k].name, foe: 1, gaps: f.rage ? 2 : 3, gw: 0.5, ga: G.rng() * TAU }); } if (f.t > 1.5 * fast) rest(f, 1 * fast); return; }
        if (f.st === 'fan') { stand(f, dt); turn(f, a, dt, 2.2); const k = Math.floor((f.t - 0.6) / 0.42); if (k >= f.n && f.n < (f.rage ? 4 : 3)) { f.n++; const c = 7; for (let i = 0; i < c; i++) bolt(G, f.x + Math.cos(f.a) * 1.7, f.y + Math.sin(f.a) * 1.7, f.a + (i - (c - 1) / 2) * 0.24 + (f.n % 2) * 0.12, 9.5, dmg(G, f, 0.5), { by: ENEMIES[f.k].name, r: 0.3 }); emit(G, 'spit', { x: f.x, y: f.y }); } if (f.t > 2.4) rest(f, 0.9 * fast); return; }
        if (f.st === 'brood') { stand(f, dt); if (f.t > 0.6 && !f.did) { f.did = 1; brood(G, f, f.rage ? 6 : 4, ['skitter']); } if (f.t > 1.2) rest(f, 1.4 * fast); return; }
        rest(f, 1);
    },
    slagmaw(G, f, dt, m, d, a) {
        const fast = f.rage ? 0.75 : 1;
        if (f.st === 'hunt') { turn(f, a, dt, 2.4); if (d > 5) steer(G, f, m.x, m.y, speedOf(G, f), dt, false); else stand(f, dt); if (f.cd <= 0) go(G, f, pick(G, f, ['rings', 'lob', 'spray', ...(f.rage ? ['spiral'] : []), ...(d < 6 ? ['stomp'] : [])]), 0); return; }
        stand(f, dt);
        if (f.st === 'rings') { const k = Math.floor((f.t - 0.6) / (0.75 * fast)), N = f.rage ? 4 : 3; if (k >= f.n && f.n < N) { f.n++; const c = 22, hole = a + (G.rng() - 0.5) * 1.6; for (let i = 0; i < c; i++) { const b = (i / c) * TAU + f.n * 0.14; if (Math.abs(angDiff(b, hole)) < 0.42 || Math.abs(angDiff(b, hole + Math.PI)) < 0.42) continue; bolt(G, f.x + Math.cos(b) * 2, f.y + Math.sin(b) * 2, b, 6.6, dmg(G, f, 0.55), { k: 'slag', by: ENEMIES[f.k].name, r: 0.38, life: 4 }); } emit(G, 'spit', { x: f.x, y: f.y, big: 1 }); } if (f.t > 0.6 + N * 0.75 * fast + 0.5) rest(f, 1.1 * fast); return; }
        if (f.st === 'lob') { const N = f.rage ? 9 : 6; const k = Math.floor((f.t - 0.3) / 0.22); if (k >= f.n && f.n < N) { f.n++; const lead = f.n % 3 === 0 ? 0 : 3.4; const x = m.x + m.vx * 0.5 + (G.rng() - 0.5) * lead * 2, y = m.y + m.vy * 0.5 + (G.rng() - 0.5) * lead * 2; if (!solidAt(G, x, y)) warn(G, f, x, y, 1.9, 1.05, 0.8, { leave: 'slag', kind: 'lob', fx: f.x, fy: f.y }); emit(G, 'lob', { x: f.x, y: f.y, tx: x, ty: y, T: 1.05 }); } if (f.t > 2.8) rest(f, 0.9 * fast); return; }
        if (f.st === 'spray') { if (f.t < 0.7) turn(f, a - 0.9, dt, 7); else if (f.t < 2.4) { f.a += dt * (f.rage ? 1.35 : 1.1); f.n += dt * 16; while (f.n >= 1) { f.n--; bolt(G, f.x + Math.cos(f.a) * 2, f.y + Math.sin(f.a) * 2, f.a + (G.rng() - 0.5) * 0.12, 13, dmg(G, f, 0.45), { k: 'slag', by: ENEMIES[f.k].name, r: 0.32, life: 1.05 }); } } else rest(f, 1.2 * fast); return; }
        if (f.st === 'spiral') { if (f.t > 0.6 && f.t < 3.6) { f.n += dt * 11; while (f.n >= 1) { f.n--; f.sp = (f.sp || 0) + 0.37; for (const q of [0, Math.PI]) bolt(G, f.x + Math.cos(f.sp + q) * 2, f.y + Math.sin(f.sp + q) * 2, f.sp + q, 7, dmg(G, f, 0.45), { k: 'slag', by: ENEMIES[f.k].name, r: 0.32, life: 3.4 }); } } if (f.t > 4) rest(f, 1.3); return; }
        if (f.st === 'stomp') { if (!f.did) { f.did = 1; warn(G, f, f.x, f.y, 5, 0.8, 1, { kind: 'big', leave: 'slag' }); } if (f.t > 1.4) rest(f, 1); return; }
        rest(f, 1);
    },
    // three bodies, one life: the first holds the health bar, the light goes round
    choir(G, f, dt, m, d, a) {
        const trio = G.foes.filter((q) => q.k === 'choir' && !q.dead).sort((p, q) => p.id - q.id), me = trio.indexOf(f), lead = trio[0];
        if (f === lead) { f.lt = (f.lt || 0) + dt; if (f.lt > (f.rage ? 4.5 : 6)) { f.lt = 0; const on = trio.findIndex((q) => q.lit); trio.forEach((q, i) => { q.lit = i === (on + 1 + (G.rng() < 0.5 ? 1 : 0)) % trio.length ? 1 : 0; }); if (!trio.some((q) => q.lit)) trio[0].lit = 1; const l = trio.find((q) => q.lit); emit(G, 'lit', { x: l.x, y: l.y }); } }
        const rage = lead.rage, fast = (rage ? 0.8 : 1) * (f.lit ? 1 : 1.5);
        if (f.st === 'hunt') {
            const r = G.L.rooms[f.room], ca = G.t * 0.32 + (me / Math.max(1, trio.length)) * TAU, tx = r.x + r.w / 2 + Math.cos(ca) * (r.w / 2 - 4.5), ty = r.y + r.h / 2 + Math.sin(ca) * (r.h / 2 - 4.5);
            const dx = tx - f.x, dy = ty - f.y; if (Math.hypot(dx, dy) > 0.8) steer(G, f, tx, ty, speedOf(G, f), dt, true); else stand(f, dt); turn(f, a, dt, 6);
            if (f.cd <= 0) go(G, f, pick(G, f, f.lit ? ['volley', 'nova', 'lunge'] : ['volley', 'beam', ...(rage ? ['lunge'] : [])]), 0); return;
        }
        if (f.st === 'volley') { stand(f, dt); turn(f, a, dt, 5); const k = Math.floor((f.t - 0.45) / 0.24); if (k >= f.n && f.n < (rage ? 5 : 4)) { f.n++; for (const o of [-0.16, 0.16]) bolt(G, f.x + Math.cos(f.a), f.y + Math.sin(f.a), f.a + o, 11, dmg(G, f, 0.42), { k: 'orb', by: ENEMIES[f.k].name, r: 0.28 }); emit(G, 'spit', { x: f.x, y: f.y }); } if (f.t > 1.8) rest(f, (1.6 + G.rng()) * fast); return; }
        if (f.st === 'nova') { stand(f, dt); if (f.t > 0.8 && !f.did) { f.did = 1; G.zones.push({ k: 'ring', x: f.x, y: f.y, r: 1, sp: 8, t: 0, T: 2.4, dmg: dmg(G, f, 0.75), by: ENEMIES[f.k].name, foe: 1, gaps: 4, gw: 0.36, ga: G.rng() * TAU }); emit(G, 'sing', { x: f.x, y: f.y }); } if (f.t > 1.5) rest(f, 1.8 * fast); return; }
        if (f.st === 'beam') { stand(f, dt); if (f.t < 0.9) { turn(f, a, dt, 3); f.bm = 0.01; } else if (f.t < 1.5) { f.bm = 1; const px = m.x - f.x, py = m.y - f.y, t = px * Math.cos(f.a) + py * Math.sin(f.a); if (t > 0 && Math.abs(px * Math.sin(f.a) - py * Math.cos(f.a)) < 0.95) hurtMech(G, dmg(G, f, 0.8), { x: f.x, y: f.y, by: ENEMIES[f.k].name }); } else { f.bm = 0; rest(f, (1.8 + G.rng()) * fast); } return; }
        if (f.st === 'lunge') { if (f.t < 0.6) { stand(f, dt); turn(f, a, dt, 7); } else { const r = charge(G, f, dt, m, 19, 1.15); if (r) { rest(f, 1.5 * fast); if (r === 'wall') f.stun = 1.4; } } return; }
        rest(f, 1);
    },
    matriarch(G, f, dt, m, d, a) {
        const fast = f.rage ? 0.75 : 1;
        if (f.st === 'hunt') { turn(f, a, dt, 2); if (d > 6) steer(G, f, m.x, m.y, speedOf(G, f) * (f.rage ? 1.2 : 1), dt, false); else stand(f, dt); if (f.cd <= 0) go(G, f, pick(G, f, ['stab', 'eggs', 'scream', 'rain', ...(f.rage ? ['charge', 'spokes', 'charge'] : ['spokes'])]), 0); return; }
        if (f.st === 'stab') { stand(f, dt); turn(f, a, dt, 3); const N = f.rage ? 7 : 5, k = Math.floor((f.t - 0.2) / (0.34 * fast)); if (k >= f.n && f.n < N) { f.n++; warn(G, f, m.x + m.vx * 0.32, m.y + m.vy * 0.32, 1.75, 0.62, 0.95, { kind: 'stab' }); } if (f.t > 0.2 + N * 0.34 * fast + 0.7) rest(f, 1 * fast); return; }
        stand(f, dt);
        if (f.st === 'eggs') { if (f.t > 0.7 && !f.did) { f.did = 1; brood(G, f, f.rage ? 6 : 5, ['skitter', 'skitter', 'skitter', 'lurker', 'spitter']); } if (f.t > 1.3) rest(f, 1.6 * fast); return; }
        if (f.st === 'scream') { const N = f.rage ? 4 : 3, k = Math.floor((f.t - 0.9) / 0.85); if (k >= f.n && f.n < N) { f.n++; G.zones.push({ k: 'ring', x: f.x, y: f.y, r: 2, sp: 8.5, t: 0, T: 2.6, dmg: dmg(G, f, 0.7), by: ENEMIES[f.k].name, foe: 1, gaps: 3, gw: 0.4, ga: a + (G.rng() - 0.5) * 1.8 }); emit(G, 'sing', { x: f.x, y: f.y, big: 1 }); } if (f.t > 0.9 + N * 0.85 + 0.5) rest(f, 1.2 * fast); return; }
        if (f.st === 'rain') { const N = f.rage ? 18 : 12, r = G.L.rooms[f.room], k = Math.floor((f.t - 0.3) / 0.13); if (k >= f.n && f.n < N) { f.n++; const near = f.n % 3 === 0, x = near ? m.x : r.x + 1.5 + G.rng() * (r.w - 3), y = near ? m.y : r.y + 1.5 + G.rng() * (r.h - 3); if (!solidAt(G, x, y)) { warn(G, f, x, y, 1.8, 1.15, 0.75, { leave: 'acid', kind: 'lob' }); emit(G, 'lob', { x: f.x, y: f.y, tx: x, ty: y, T: 1.15 }); } } if (f.t > 0.3 + N * 0.13 + 0.9) rest(f, 1 * fast); return; }
        if (f.st === 'spokes') { if (f.t > 0.7 && f.t < 3.4) { f.n += dt * 8; while (f.n >= 1) { f.n--; f.sp = (f.sp || 0) + 0.13; for (let i = 0; i < 5; i++) bolt(G, f.x + Math.cos(f.sp + i * TAU / 5) * 2.6, f.y + Math.sin(f.sp + i * TAU / 5) * 2.6, f.sp + i * TAU / 5, 7.5, dmg(G, f, 0.42), { by: ENEMIES[f.k].name, r: 0.32, life: 3 }); } } if (f.t > 3.8) rest(f, 1.2 * fast); return; }
        if (f.st === 'charge') { if (f.t < 0.75) turn(f, a, dt, 4); if (f.t > 0.95) { f.st = 'charging'; f.t = 0; f.did = 0; emit(G, 'charge', { x: f.x, y: f.y }); } return; }
        if (f.st === 'charging') { const r = charge(G, f, dt, m, 18, 1.3); if (r) { rest(f, 1); if (r === 'wall') f.stun = 1.8; } return; }
        rest(f, 1);
    },
};
export { SCALE, move };
