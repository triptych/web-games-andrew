// What the xenos do. Every attack winds up in the open first (st 'wind'), so each one can be seen and answered.

import { MECH, SCALE, WAKE } from '../config.js';
import { ENEMIES, ELITES } from './data/enemies.js';
import { emit, angDiff, clamp, alerted } from './state.js';
import { fields, downhill, los, move, collideObjs, solidAt } from './nav.js';
import { hurtMech, hurtFoe, killFoe, wake, bolt, spawnFoe, hitObj, explode } from './combat.js';
import { note } from './quests.js';
import { stepBoss } from './bosses.js';

const TAU = Math.PI * 2;
export const speedOf = (G, f) => ENEMIES[f.k].speed * SCALE.speed(G.L.deck) * (f.elite ? ELITES[f.elite].speed || (f.elite2 && ELITES[f.elite2].speed) || 1 : 1);
export const dmgOf = (G, f, k = 1) => ENEMIES[f.k].dmg * SCALE.dmg(G.L.deck) * (f.elite ? 1.25 : 1) * k;
const face = (f, a, dt, rate = 9) => { f.a += clamp(angDiff(f.a, a), -rate * dt, rate * dt); };

/** Where a xeno wants to go when it wants the mech (or a decoy). */
function target(G, f) { let t = G.m, d = Math.hypot(t.x - f.x, t.y - f.y); for (const p of G.pals) if (p.k === 'decoy' && !p.dead) { const q = Math.hypot(p.x - f.x, p.y - f.y); if (q < 11) { t = p; d = q; } } return [t, d]; }

export function steer(G, f, tx, ty, sp, dt, direct) {
    let dx = tx - f.x, dy = ty - f.y;
    if (!direct) { const h = downhill(G, f.r > 0.95 ? G._big : G._small, f.x, f.y); if (h) { dx = h.x; dy = h.y; } else return false; }
    const l = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 9);
    f.vx += ((dx / l) * sp - f.vx) * k; f.vy += ((dy / l) * sp - f.vy) * k;
    if (Math.hypot(f.vx, f.vy) > 0.4) face(f, Math.atan2(f.vy, f.vx), dt);
    return true;
}
const brake = (f, dt, k = 10) => { f.vx -= f.vx * Math.min(1, dt * k); f.vy -= f.vy * Math.min(1, dt * k); };

export function stepFoes(G, dt0) {
    const m = G.m, L = G.L;
    fields(G);
    const slow = m.buff.watch > 0 ? 0.5 : 1;
    // the weavers' shells first
    for (const f of G.foes) if (f.guard > 0) f.guard -= dt0;
    for (const w of G.foes) if (w.k === 'weaver' && !w.dead && w.st !== 'sleep' && !(w.frz > 0) && !(w.stun > 0)) for (const f of G.foes) if (f.k !== 'weaver' && !f.dead && f.st !== 'sleep' && Math.hypot(f.x - w.x, f.y - w.y) < ENEMIES.weaver.range) { f.guard = 0.25; f.gx = w.id; }
    const grid = new Map(), key = (x, y) => ((x >> 1) << 8) | (y >> 1);
    for (const f of G.foes) if (!f.dead && f.st !== 'sleep') { const k = key(f.x, f.y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(f); }

    for (const f of G.foes) {
        if (f.dead) continue;
        const E = ENEMIES[f.k];
        if (f.flash > 0) f.flash -= dt0;
        const [T, dist] = target(G, f);
        if (f.mark > 0) f.mark -= dt0;
        if (f.st === 'sleep') {
            if (E.boss) continue;                       // the big ones wait for somebody to walk in (world.js)
            f.look = (f.look || 0) - dt0;
            if (f.look <= 0 && dist < WAKE + 2) { f.look = 0.25; if (dist < (f.k === 'lurker' ? 8 : WAKE) && G.phase === 'deck' && los(G, f.x, f.y, m.x, m.y)) wake(G, f); }
            continue;
        }
        if (f.spawnT > 0) { f.spawnT -= dt0; continue; }
        if (f.burn > 0) { f.burn -= dt0; f.bt = (f.bt || 0) + dt0; if (f.bt > 0.25) { f.bt = 0; if (hurtFoe(G, f, f.burnD * 0.25 * 1.6, { src: 'burn' })) continue; } }
        if ((f.elite === 'mending' || f.elite2 === 'mending') && !(f.burn > 0)) f.hp = Math.min(f.max, f.hp + f.max * ELITES.mending.regen * dt0);
        if (f.frz > 0) { f.frz -= dt0; f.vx = f.vy = 0; knock(G, f, dt0); continue; }
        if (f.stun > 0) { f.stun -= dt0; brake(f, dt0); knock(G, f, dt0); continue; }
        const dt = dt0 * slow * (f.st === 'wind' && alerted(G, 6) ? 1.33 : 1);
        f.cd -= dt;
        if (f.alpha && !f.gone && f.hp < f.max * 0.5) { burrow(G, f); continue; }
        if (E.boss) { stepBoss(G, f, dt); if (!f.dead) knock(G, f, dt0); continue; }
        BRAIN[f.k](G, f, E, T, dist, dt);
        if (f.dead) continue;
        if (E.speed && f.st !== 'leap') {
            for (let cx = (f.x >> 1) - 1; cx <= (f.x >> 1) + 1; cx++) for (let cy = (f.y >> 1) - 1; cy <= (f.y >> 1) + 1; cy++) {
                const c = grid.get((cx << 8) | cy); if (!c) continue;
                for (const q of c) { if (q === f || q.dead) continue; const dx = f.x - q.x, dy = f.y - q.y, d = Math.hypot(dx, dy), min = (f.r + q.r) * 0.92; if (d < min && d > 1e-3) { const k = (min - d) / d * 0.35; f.x += dx * k; f.y += dy * k; } }
            }
            knock(G, f, dt0);
            // not standing inside Dolly
            const dx = f.x - m.x, dy = f.y - m.y, d = Math.hypot(dx, dy), min = f.r * 0.8 + MECH.radius * 0.72;
            if (d < min && d > 1e-3 && !(m.dashT > 0)) { const k = (min - d) / d; if (f.r > 0.95) { move(G, m, -dx * k, -dy * k, MECH.radius); } else { f.x += dx * k; f.y += dy * k; move(G, f, 0, 0, Math.min(0.8, f.r)); } }
        }
    }
    G.foes = G.foes.filter((f) => !f.dead);
}
/** An alpha that is losing goes into the vents once and comes up somewhere else you can walk to. */
function burrow(G, f) {
    const L = G.L; f.gone = 1; emit(G, 'burrow', { x: f.x, y: f.y });
    for (let t = 0; t < 500; t++) {
        const x = G.rng.int(2, L.W - 3), y = G.rng.int(2, L.H - 3), i = y * L.W + x, d = G._small[i];
        if (L.tile[i] !== 1 || L.haz[i] || !(d > 18 && d < 60) || G._big[i] < 0 || G._big[i] > 9000 || solidAt(G, x - 1, y) || solidAt(G, x + 1, y) || solidAt(G, x, y - 1) || solidAt(G, x, y + 1)) continue;
        f.x = x + 0.5; f.y = y + 0.5; f.room = L.roomAt[i]; break;
    }
    Object.assign(f, { vx: 0, vy: 0, kx: 0, ky: 0, st: 'hunt', cd: 1.5, burn: 0, spawnT: 1.2 }); f.hp = Math.min(f.max, f.hp + f.max * 0.12);
}
function knock(G, f, dt) {
    const kx = f.kx || 0, ky = f.ky || 0;
    const hit = move(G, f, (f.vx + kx) * dt, (f.vy + ky) * dt, Math.min(0.92, f.r));
    if (kx || ky) { const k = Math.exp(-7 * dt); f.kx = Math.abs(kx) < 0.05 ? 0 : kx * k; f.ky = Math.abs(ky) < 0.05 ? 0 : ky * k; }
    if (f.st !== 'leap' && !(f.k === 'brute' && f.st === 'charge')) collideObjs(G, f, Math.min(0.8, f.r * 0.8));
    return hit;
}
const bite = (G, f, T, k = 1) => { const by = ENEMIES[f.k].name; if (T === G.m) hurtMech(G, dmgOf(G, f, k), { x: f.x, y: f.y, by }); else T.hp -= dmgOf(G, f, k); };
const begin = (G, f, E, st = 'wind') => { f.st = st; f.t = 0; emit(G, 'wind', { x: f.x, y: f.y, k: f.k, id: f.id, T: E.wind }); };

const BRAIN = {
    skitter(G, f, E, T, d, dt) {
        const reach = f.r + MECH.radius + E.reach;
        if (f.st === 'wind') { brake(f, dt); f.t += dt; face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 14); if (f.t >= E.wind) { f.st = 'bite'; f.t = 0; const a = f.a; f.vx = Math.cos(a) * 9; f.vy = Math.sin(a) * 9; f.did = 0; } return; }
        if (f.st === 'bite') { f.t += dt; if (!f.did && d < reach + 0.15) { f.did = 1; bite(G, f, T); } if (f.t > 0.18) { f.st = 'hunt'; f.cd = E.cd * (0.8 + G.rng() * 0.5); } return; }
        if (d < reach + 0.7 && f.cd <= 0 && los(G, f.x, f.y, T.x, T.y)) { begin(G, f, E); return; }
        const see = d < 9 && los(G, f.x, f.y, T.x, T.y), sp = speedOf(G, f);
        if (f.cd > 0 && d < 2.6 && see) { const s = f.id % 2 ? 1 : -1, a = Math.atan2(f.y - T.y, f.x - T.x) + s * 0.9; steer(G, f, T.x + Math.cos(a) * 2.8, T.y + Math.sin(a) * 2.8, sp * 0.8, dt, true); return; }
        // a swarm comes in from the sides, not in a queue
        const w = see ? Math.sin(G.t * 2.1 + f.id * 1.7) * 0.7 : 0, a = Math.atan2(T.y - f.y, T.x - f.x) + w;
        steer(G, f, f.x + Math.cos(a), f.y + Math.sin(a), sp, dt, see);
    },
    spitter(G, f, E, T, d, dt) {
        const see = d < E.range && los(G, f.x, f.y, T.x, T.y);
        if (f.st === 'wind') { brake(f, dt); f.t += dt; face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 6); if (f.t >= E.wind) { f.st = 'hunt'; f.cd = E.cd * (0.85 + G.rng() * 0.4); const n = f.elite || G.L.deck >= 8 ? 3 : 1; for (let i = 0; i < n; i++) bolt(G, f.x + Math.cos(f.a) * 0.6, f.y + Math.sin(f.a) * 0.6, f.a + (i - (n - 1) / 2) * 0.26, 10.5, dmgOf(G, f), { by: E.name, life: Math.min(1.6, (d + 2) / 10.5), pool: 1.1, r: 0.3 }); emit(G, 'spit', { x: f.x, y: f.y }); } return; }
        const sp = speedOf(G, f);
        if (!see) { steer(G, f, T.x, T.y, sp, dt, false); return; }
        if (f.cd <= 0) { begin(G, f, E); return; }
        const a = Math.atan2(f.y - T.y, f.x - T.x), side = f.id % 2 ? 1 : -1;
        if (d < E.keep - 1) steer(G, f, f.x + Math.cos(a), f.y + Math.sin(a), sp, dt, true); else steer(G, f, f.x + Math.cos(a + side * 1.6), f.y + Math.sin(a + side * 1.6), sp * 0.6, dt, true);
        face(f, a + Math.PI, dt, 14);
    },
    lurker(G, f, E, T, d, dt) {
        if (f.st === 'wind') { brake(f, dt, 14); f.t += dt; if (f.t < E.wind * 0.65) { face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 8); f.lx = T.x; f.ly = T.y; } if (f.t >= E.wind) { f.st = 'leap'; f.t = 0; f.sx = f.x; f.sy = f.y; if (solidAt(G, f.lx, f.ly)) { f.lx = f.x; f.ly = f.y; } emit(G, 'leap', { x: f.x, y: f.y }); } return; }
        if (f.st === 'leap') { f.t += dt; const k = Math.min(1, f.t / 0.42); f.x = f.sx + (f.lx - f.sx) * k; f.y = f.sy + (f.ly - f.sy) * k; if (k >= 1) { f.st = 'hunt'; f.cd = E.cd * (0.8 + G.rng() * 0.5); f.vx = f.vy = 0; move(G, f, 0, 0, f.r); emit(G, 'land', { x: f.x, y: f.y }); if (Math.hypot(T.x - f.x, T.y - f.y) < 1.45) bite(G, f, T); f.stun = 0.35; } return; }
        const see = d < E.range && los(G, f.x, f.y, T.x, T.y);
        if (see && f.cd <= 0) { f.lx = T.x; f.ly = T.y; begin(G, f, E); return; }
        const sp = speedOf(G, f);
        if (see && d < 5) { const a = Math.atan2(f.y - T.y, f.x - T.x) + (f.id % 2 ? 1.1 : -1.1); steer(G, f, T.x + Math.cos(a) * 5, T.y + Math.sin(a) * 5, sp * 0.7, dt, true); } else steer(G, f, T.x, T.y, sp, dt, see);
    },
    bloater(G, f, E, T, d, dt) {
        if (f.st === 'wind') { brake(f, dt, 5); f.t += dt; if (f.t >= E.wind) { f.dead = true; emit(G, 'kill', { x: f.x, y: f.y, k: f.k, r: f.r }); explode(G, f.x, f.y, E.blast, 30 * SCALE.hp(G.L.deck) * 0.6, 'bloat'); } return; }
        if (d < f.r + MECH.radius + E.reach && los(G, f.x, f.y, T.x, T.y)) { begin(G, f, E); return; }
        steer(G, f, T.x, T.y, speedOf(G, f), dt, d < 8 && los(G, f.x, f.y, T.x, T.y));
    },
    brute(G, f, E, T, d, dt) {
        if (f.st === 'wind') { brake(f, dt, 14); f.t += dt; if (f.t < E.wind * 0.7) face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 5); if (f.t >= E.wind) { f.st = 'charge'; f.t = 0; f.did = 0; emit(G, 'charge', { x: f.x, y: f.y }); } return; }
        if (f.st === 'charge') {
            f.t += dt; f.vx = Math.cos(f.a) * 15; f.vy = Math.sin(f.a) * 15;
            if (!f.did && Math.hypot(G.m.x - f.x, G.m.y - f.y) < f.r + MECH.radius * 0.9 + 0.15) { f.did = 1; if (hurtMech(G, dmgOf(G, f), { x: f.x, y: f.y, by: E.name })) { G.m.vx += Math.cos(f.a) * 16; G.m.vy += Math.sin(f.a) * 16; } }
            collideObjs(G, f, 0.9, (o) => ['crate', 'barrel', 'tank'].includes(o.k) && hitObj(G, o, 99));
            for (const p of G.pals) if (p.hp && Math.hypot(p.x - f.x, p.y - f.y) < f.r + 0.6) p.hp -= 60;
            const px = f.x + Math.cos(f.a) * 1.25, py = f.y + Math.sin(f.a) * 1.25;
            if (solidAt(G, px, py)) { f.st = 'hunt'; f.vx = f.vy = 0; f.stun = 1.5; f.cd = E.cd; emit(G, 'slam', { x: px, y: py, r: 1.6, wall: 1 }); note(G, 'stunbrute'); } else if (f.t > 1.1) { f.st = 'hunt'; f.cd = E.cd; }
            return;
        }
        const see = d < E.range && los(G, f.x, f.y, T.x, T.y);
        if (see && f.cd <= 0 && d > 2.4) { begin(G, f, E); return; }
        if (d < f.r + MECH.radius + 0.5 && (f.mt = (f.mt || 0) - dt) <= 0) { f.mt = 1.3; G.zones.push({ k: 'warn', x: f.x + Math.cos(f.a) * 1.6, y: f.y + Math.sin(f.a) * 1.6, r: 1.7, t: 0, T: 0.42, dmg: dmgOf(G, f, 0.7), by: E.name, foe: 1 }); }
        steer(G, f, T.x, T.y, speedOf(G, f), dt, false); if (see) face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 2.2);
    },
    weaver(G, f, E, T, d, dt) {
        const sp = speedOf(G, f), see = d < 11 && los(G, f.x, f.y, T.x, T.y);
        if (see && d < E.keep) { const a = Math.atan2(f.y - T.y, f.x - T.x) + (f.id % 2 ? 0.5 : -0.5); steer(G, f, f.x + Math.cos(a), f.y + Math.sin(a), sp, dt, true); } else if (d > 10 || !see) steer(G, f, T.x, T.y, sp * 0.8, dt, false); else brake(f, dt, 3);
        face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 5);
        if (f.cd <= 0 && see) { f.cd = E.cd * 1.6; G.zones.push({ k: 'web', x: G.m.x, y: G.m.y, r: 1.9, t: 0, T: 4, wait: 0.7, dmg: 0, foe: 1 }); emit(G, 'web', { x: G.m.x, y: G.m.y }); }
    },
    stalker(G, f, E, T, d, dt) {
        f.vis = Math.max(0, (f.vis || 0) - dt);
        if (f.st === 'wind') { brake(f, dt); f.vis = 1.2; f.t += dt; face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 10); if (f.t >= E.wind) { f.st = 'bite'; f.t = 0; f.did = 0; f.vx = Math.cos(f.a) * 15; f.vy = Math.sin(f.a) * 15; } return; }
        if (f.st === 'bite') { f.t += dt; f.vis = 1.2; if (!f.did && d < f.r + MECH.radius + E.reach) { f.did = 1; bite(G, f, T); } if (f.t > 0.24) { f.st = 'hunt'; f.cd = E.cd * (0.9 + G.rng() * 0.5); } return; }
        const sp = speedOf(G, f), see = d < 10 && los(G, f.x, f.y, T.x, T.y);
        if (see && f.cd <= 0 && d < 4) { begin(G, f, E); return; }
        if (see && f.cd > 0) { const a = Math.atan2(f.y - T.y, f.x - T.x) + (f.id % 2 ? 0.6 : -0.6); steer(G, f, T.x + Math.cos(a) * 6, T.y + Math.sin(a) * 6, sp * 0.75, dt, true); } else steer(G, f, T.x, T.y, sp, dt, see);
    },
    watcher(G, f, E, T, d, dt) {
        const see = d < E.range && los(G, f.x, f.y, T.x, T.y); f.vx = f.vy = 0;
        if (f.st === 'burst') { f.t += dt; if (f.t > 0.16) { f.t = 0; f.n--; bolt(G, f.x + Math.cos(f.a) * 0.9, f.y + Math.sin(f.a) * 0.9, f.a, 16, dmgOf(G, f), { by: 'Watcher', k: 'shot', r: 0.2, life: 1.4 }); emit(G, 'spit', { x: f.x, y: f.y, gun: 1 }); if (f.n <= 0) { f.st = 'hunt'; f.cd = E.cd; } } return; }
        if (f.st === 'wind') { f.t += dt; if (f.t < E.wind * 0.75) face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 5); if (f.t >= E.wind) { f.st = 'burst'; f.t = 0.2; f.n = f.elite ? 5 : 3; } return; }
        if (see) { face(f, Math.atan2(T.y - f.y, T.x - f.x), dt, 3); if (f.cd <= 0) begin(G, f, E); } else f.a += dt * 0.5;
    },
    nest(G, f, E, T, d, dt) {
        f.vx = f.vy = 0;
        if (f.cd > 0) return;
        const kids = G.foes.filter((q) => q.brood === f.id && !q.dead).length;
        f.cd = E.cd * (kids > 4 ? 1.5 : 1);
        if (kids >= 6 || G.foes.length > 80) return;
        const n = 1 + (G.L.deck > 5 ? 1 : 0); emit(G, 'lay', { x: f.x, y: f.y });
        for (let i = 0; i < n; i++) { const a = G.rng() * TAU, x = f.x + Math.cos(a) * 1.9, y = f.y + Math.sin(a) * 1.9; if (!solidAt(G, x, y)) spawnFoe(G, G.L.deck > 6 && G.rng() < 0.25 ? 'spitter' : 'skitter', x, y, { awake: 1, brood: f.id, rise: 0.5, room: f.room }); }
    },
};

// ------------------------------------------------------------------ marks on the floor
export function stepZones(G, dt) {
    const m = G.m; m.slow = 0;
    for (const z of G.zones) {
        z.t += dt;
        const d = Math.hypot(m.x - z.x, m.y - z.y);
        if (z.k === 'warn') { if (z.t >= z.T) { emit(G, 'slam', { x: z.x, y: z.y, r: z.r, kind: z.kind }); if (d < z.r + MECH.radius * 0.5) hurtMech(G, z.dmg, { x: z.x, y: z.y, by: z.by }); if (z.leave) G.zones.push({ k: z.leave, x: z.x, y: z.y, r: z.r * 0.8, t: 0, T: 4, dmg: 9, foe: 1 }); } }
        else if (z.k === 'ring') {
            z.r += z.sp * dt;
            if (!z.hit && Math.abs(d - z.r) < 0.55) { const a = Math.atan2(m.y - z.y, m.x - z.x); let gap = false; for (let i = 0; i < (z.gaps || 0); i++) if (Math.abs(angDiff(a, z.ga + (i / z.gaps) * TAU)) < z.gw) gap = true; if (!gap && !(m.dashT > 0)) { z.hit = 1; hurtMech(G, z.dmg, { x: z.x, y: z.y, by: z.by }); } }
        }
        else if (z.k === 'web') { if (z.t > z.wait && d < z.r + 0.3) m.slow = Math.max(m.slow, 0.5); }
        else if (z.foe) { if (d < z.r + 0.2 && !(m.dashT > 0) && !G.R.over) { m.dot = (m.dot || 0) + dt; if (m.dot > 0.4) { m.dot = 0; hurtMech(G, z.dmg * SCALE.dmg(G.L.deck), { x: z.x, y: z.y, dot: 1, by: z.k === 'slag' ? 'molten slag' : 'acid' }); } } }
        else if (z.k === 'fire') { z.tick = (z.tick || 0) + dt; if (z.tick > 0.25) { z.tick = 0; for (const f of G.foes) if (!f.dead && Math.hypot(f.x - z.x, f.y - z.y) < z.r + f.r * 0.6) hurtFoe(G, f, z.dmg * 0.5, { src: 'burn', burn: z.dmg * 0.4 }); } }
    }
    G.zones = G.zones.filter((z) => z.t < z.T);
}
export { killFoe };
