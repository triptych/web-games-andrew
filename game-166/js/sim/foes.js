// The Deepwood's foes and its three bosses. Pure.
//
// Every attack is telegraphed: a foe winds up for a fixed time with its danger area in f.tels
// ({ kind: 'circle' | 'line' | 'glow', x, y, r | ang, len, w, t, T }) before anything can hurt you,
// so a hit is always readable and always dodgeable. Foes notice you with a vision cone
// (FOES[kind].sight = [range, half-angle]) and line of sight; a noticed foe alerts its pack.

import { PLAYER, depthMul } from '../config.js';
import { FOES, BOSSES, CHAMPIONS } from './data.js';
import { T, tileAt, idx, W, H } from './dungeon.js';
import { moveCircle, angDiff, dist, lineClear, rayLen, freeSpotNear, roomAt, unstuck } from './world.js';
import { foeStatus, hurtPlayer, shoot, makeFoe, tangible, omen } from './combat.js';

const TAU = Math.PI * 2;

export function sees(G, f) {
    const p = G.p, def = FOES[f.kind] || BOSSES[f.kind];
    const [range, half] = def.sight || [10, Math.PI];
    const d = dist(f, p);
    if (d > range) return false;
    if (half < Math.PI && Math.abs(angDiff(Math.atan2(p.y - f.y, p.x - f.x), f.face)) > half) return false;
    return lineClear(G.run.map, f.x, f.y, p.x, p.y);
}

/** Distance field from the hero over walkable tiles (foes path round pillars with it). */
function flowField(G) {
    const R = G.run, p = G.p;
    const f = new Int16Array(W * H).fill(-1);
    const s = idx(p.x | 0, p.y | 0);
    f[s] = 0;
    const q = [s];
    for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i / W) | 0;
        if (f[i] > 28) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = idx(x + dx, y + dy);
            if (f[j] < 0 && R.map.tiles[j] === T.FLOOR) { f[j] = f[i] + 1; q.push(j); }
        }
    }
    return f;
}

function moveToward(G, f, tx, ty, speed, dt, fly = false) {
    const R = G.run;
    let ax = tx - f.x, ay = ty - f.y;
    if (!fly && !lineClear(R.map, f.x, f.y, tx, ty) && R.flow) {
        // step to the neighbouring tile closest to the hero
        const cx = f.x | 0, cy = f.y | 0;
        let best = null, bv = R.flow[idx(cx, cy)] < 0 ? 999 : R.flow[idx(cx, cy)];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const v = R.flow[idx(cx + dx, cy + dy)];
            if (v >= 0 && v < bv) { bv = v; best = [cx + dx + 0.5, cy + dy + 0.5]; }
        }
        if (best) { ax = best[0] - f.x; ay = best[1] - f.y; }
    }
    const l = Math.hypot(ax, ay);
    if (l < 0.05) return;
    const s = Math.min(l, speed * dt);
    moveCircle(R.map, f, ax / l * s, ay / l * s, f.r * 0.9, fly);
    f.face = Math.atan2(ay, ax);
}

const tel = (f, o) => { f.tels = [{ ...o, t: o.T }]; };

function inLine(p, t, extra = PLAYER.radius) {
    const dx = Math.cos(t.ang), dy = Math.sin(t.ang);
    const px = p.x - t.x, py = p.y - t.y;
    const along = px * dx + py * dy;
    if (along < -0.3 || along > t.len + 0.3) return false;
    return Math.abs(px * dy - py * dx) < t.w / 2 + extra;
}

export function updateFoes(G, dt) {
    const R = G.run, p = G.p;
    R.flowT = (R.flowT || 0) - dt;
    if (R.flowT <= 0 || !R.flow) { R.flowT = 0.25; R.flow = flowField(G); }
    const frenzy = omen(G, 'frenzy') ? 1.22 : 1;
    for (const f of R.foes) {
        if (f.hp <= 0) continue;
        foeStatus(G, f, dt);
        if (f.hp <= 0) continue;
        for (const t of f.tels || []) t.t = Math.max(0, t.t - dt);
        const def = f.boss ? BOSSES[f.kind] : FOES[f.kind];
        const fly = !!def.fly;
        // knockback
        if (Math.abs(f.kx) + Math.abs(f.ky) > 0.01) {
            moveCircle(R.map, f, f.kx * dt, f.ky * dt, f.r * 0.9, fly);
            const k = Math.exp(-9 * dt);
            f.kx *= k; f.ky *= k;
        }
        f.cd -= dt * frenzy;
        f.stT -= dt;
        if (f.boss) { updateBoss(G, f, dt); continue; }
        const speed = def.speed * (f.slow > 0 ? 0.5 : 1) * frenzy * (f.champ ? CHAMPIONS[f.champ].speed || 1 : 1);
        const d = dist(f, p);
        // ---- noticing the hero
        if (!f.aware) {
            if (sees(G, f) || d < 2.2 || (p.swingT > 0 && d < 3.5)) alertFoe(G, f, true);
        } else if (d > 15 && f.st !== 'stun') { f.aware = false; f.st = 'idle'; }
        if (f.st === 'idle' && f.aware) { f.st = 'chase'; }
        switch (f.st) {
            case 'idle': {
                if (f.stT <= 0) {
                    f.stT = G.rng.range(1.2, 2.6);
                    const s = freeSpotNear(R.map, G.rng, f.hx, f.hy, 0.5, 2.5, f.r);
                    f.wx = s.x; f.wy = s.y;
                }
                if (f.wx !== undefined && Math.hypot(f.wx - f.x, f.wy - f.y) > 0.2) moveToward(G, f, f.wx, f.wy, speed * 0.4, dt, fly);
                break;
            }
            case 'alert': if (f.stT <= 0) f.st = 'chase'; f.face = Math.atan2(p.y - f.y, p.x - f.x); break;
            case 'stun': if (f.stT <= 0) { f.st = 'chase'; f.cd = 0.6; } break;
            case 'recover': if (f.stT <= 0) f.st = 'chase'; break;
            default: AI[f.kind](G, f, dt, d, speed, fly);
        }
    }
    // separation, so packs don't stack into one sprite
    const L = R.foes;
    for (let i = 0; i < L.length; i++) {
        const a = L[i];
        if (a.hp <= 0) continue;
        for (let j = i + 1; j < L.length; j++) {
            const b = L[j];
            if (b.hp <= 0) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
            if (d >= m || d < 1e-6) continue;
            const push = m - d;
            // a boss stands its ground: the other takes the whole push
            const ka = a.boss ? 0 : b.boss ? 1 : 0.5, kb = b.boss ? 0 : a.boss ? 1 : 0.5;
            if (ka) moveCircle(R.map, a, -dx / d * push * ka, -dy / d * push * ka, a.r * 0.9, !!(FOES[a.kind] || BOSSES[a.kind]).fly);
            if (kb) moveCircle(R.map, b, dx / d * push * kb, dy / d * push * kb, b.r * 0.9, !!(FOES[b.kind] || BOSSES[b.kind]).fly);
        }
    }
    updateRings(G, dt);
    R.foes = R.foes.filter((f) => f.hp > 0);
}

export function alertFoe(G, f, shout) {
    if (f.aware) return;
    f.aware = true;
    f.st = 'alert'; f.stT = 0.35;
    if (shout) {
        G.events.push({ type: 'alert', x: f.x, y: f.y, kind: f.kind });
        for (const o of G.run.foes) if (o !== f && !o.aware && !o.boss && o.hp > 0 && dist(o, f) < 6) { o.aware = true; o.st = 'alert'; o.stT = 0.35 + G.rng() * 0.3; }
    }
}

// ------------------------------------------------------------------ the six kinds
const AI = {
    slime(G, f, dt, d, speed) {
        const p = G.p, R = G.run;
        if (f.st === 'chase') {
            if (f.cd <= 0 && d < 7) {
                const ang = Math.atan2(p.y - f.y, p.x - f.x);
                const reach = Math.min(d, 2.6, rayLen(R.map, f.x, f.y, ang, 2.6, true) - 0.3);
                f.sx = f.x; f.sy = f.y;
                f.tx = f.x + Math.cos(ang) * Math.max(0, reach); f.ty = f.y + Math.sin(ang) * Math.max(0, reach);
                f.st = 'wind'; f.stT = 0.45; f.face = ang;
                tel(f, { kind: 'circle', x: f.tx, y: f.ty, r: f.big ? 1.15 : 0.85, T: 0.45 });
                G.events.push({ type: 'tele', kind: 'slime', x: f.x, y: f.y });
            } else moveToward(G, f, p.x, p.y, speed * 0.5, dt);
        } else if (f.st === 'wind') {
            if (f.stT <= 0) { f.st = 'hop'; f.stT = 0.4; }
        } else if (f.st === 'hop') {
            const k = 1 - Math.max(0, f.stT) / 0.4;
            const nx = f.sx + (f.tx - f.sx) * k, ny = f.sy + (f.ty - f.sy) * k;
            moveCircle(R.map, f, nx - f.x, ny - f.y, f.r * 0.9);
            f.z = Math.sin(Math.PI * k) * 0.7;
            if (f.stT <= 0) {
                f.z = 0;
                const t = f.tels?.[0];
                f.tels = [];
                G.events.push({ type: 'squish', x: f.x, y: f.y });
                if (t && dist(p, t) < t.r + PLAYER.radius) hurtPlayer(G, FOES.slime.dmg * (f.big ? 1.5 : 1), f, f);
                f.st = 'recover'; f.stT = 0.45; f.cd = G.rng.range(0.7, 1.2);
            }
        }
    },
    goblin(G, f, dt, d, speed) {
        const p = G.p, R = G.run;
        if (f.st === 'chase') {
            if (f.cd <= 0 && d < 1.9 && lineClear(R.map, f.x, f.y, p.x, p.y)) {
                f.ang = Math.atan2(p.y - f.y, p.x - f.x); f.face = f.ang;
                f.st = 'wind'; f.stT = 0.45;
                tel(f, { kind: 'line', x: f.x, y: f.y, ang: f.ang, len: 2.5, w: 0.9, T: 0.45 });
                G.events.push({ type: 'tele', kind: 'goblin', x: f.x, y: f.y });
            } else if (d > 1.3) moveToward(G, f, p.x, p.y, speed, dt);
        } else if (f.st === 'wind') {
            f.tels[0].x = f.x; f.tels[0].y = f.y;
            if (f.stT <= 0) { f.st = 'lunge'; f.stT = 0.2; f.hitDone = false; f.tels = []; }
        } else if (f.st === 'lunge') {
            moveCircle(R.map, f, Math.cos(f.ang) * 10 * dt, Math.sin(f.ang) * 10 * dt, f.r * 0.9);
            if (!f.hitDone && dist(f, p) < f.r + PLAYER.radius + 0.25) { f.hitDone = true; hurtPlayer(G, FOES.goblin.dmg, f, f); }
            if (f.stT <= 0) { f.st = 'recover'; f.stT = 0.55; f.cd = G.rng.range(0.9, 1.5); }
        }
    },
    slinger(G, f, dt, d, speed) {
        const p = G.p, R = G.run;
        const ang = Math.atan2(p.y - f.y, p.x - f.x);
        if (f.st === 'chase') {
            const clear = lineClear(R.map, f.x, f.y, p.x, p.y);
            if (f.cd <= 0 && clear && d < 9.5) {
                f.ang = ang; f.face = ang; f.st = 'wind'; f.stT = 0.55;
                tel(f, { kind: 'line', x: f.x, y: f.y, ang, len: Math.min(10, rayLen(R.map, f.x, f.y, ang, 10)), w: 0.35, T: 0.55 });
                G.events.push({ type: 'tele', kind: 'slinger', x: f.x, y: f.y });
            } else if (d > 6.5 || !clear) moveToward(G, f, p.x, p.y, speed, dt);
            else if (d < 3.6) {
                moveCircle(R.map, f, -Math.cos(ang) * speed * dt, -Math.sin(ang) * speed * dt, f.r * 0.9);
                f.face = ang;
            } else {
                const s = (f.id % 2 ? 1 : -1) * speed * 0.45 * dt;
                moveCircle(R.map, f, -Math.sin(ang) * s, Math.cos(ang) * s, f.r * 0.9);
                f.face = ang;
            }
        } else if (f.st === 'wind') {
            f.tels[0].x = f.x; f.tels[0].y = f.y;
            if (f.stT <= 0) {
                f.tels = [];
                shoot(G, { from: 'e', kind: 'rock', x: f.x, y: f.y, vx: Math.cos(f.ang) * 7.5, vy: Math.sin(f.ang) * 7.5, r: 0.2, life: 2.4, dmg: FOES.slinger.dmg });
                G.events.push({ type: 'shot', kind: 'rock', x: f.x, y: f.y });
                f.st = 'recover'; f.stT = 0.3; f.cd = G.rng.range(1.6, 2.3);
            }
        }
    },
    beetle(G, f, dt, d, speed) {
        const p = G.p, R = G.run;
        if (f.st === 'chase') {
            if (f.cd <= 0 && d < 9 && lineClear(R.map, f.x, f.y, p.x, p.y)) {
                f.ang = Math.atan2(p.y - f.y, p.x - f.x); f.face = f.ang;
                f.st = 'wind'; f.stT = 0.7;
                tel(f, { kind: 'line', x: f.x, y: f.y, ang: f.ang, len: rayLen(R.map, f.x, f.y, f.ang, 12), w: 1.0, T: 0.7 });
                G.events.push({ type: 'tele', kind: 'beetle', x: f.x, y: f.y });
            } else moveToward(G, f, p.x, p.y, speed, dt);
        } else if (f.st === 'wind') {
            if (f.stT <= 0) { f.st = 'charge'; f.stT = 1.3; f.hitDone = false; f.tels = []; }
        } else if (f.st === 'charge') {
            const hit = moveCircle(R.map, f, Math.cos(f.ang) * 11 * dt, Math.sin(f.ang) * 11 * dt, f.r * 0.9);
            if (!f.hitDone && dist(f, p) < f.r + PLAYER.radius + 0.15) {
                f.hitDone = true;
                if (hurtPlayer(G, FOES.beetle.dmg, f, f)) { f.st = 'recover'; f.stT = 0.7; f.cd = G.rng.range(1.8, 2.4); return; }
            }
            if (hit.hitX || hit.hitY) {
                f.st = 'stun'; f.stT = 1.6; f.cd = G.rng.range(1.8, 2.4);
                G.events.push({ type: 'bonk', x: f.x, y: f.y, ang: f.ang });
            } else if (f.stT <= 0) { f.st = 'recover'; f.stT = 0.6; f.cd = G.rng.range(1.8, 2.4); }
        }
    },
    wisp(G, f, dt, d, speed, fly) {
        const p = G.p, R = G.run;
        if (f.st === 'chase') {
            const orbit = Math.atan2(f.y - p.y, f.x - p.x) + (f.id % 2 ? 0.6 : -0.6) * dt * 2;
            const want = 4.6;
            moveToward(G, f, p.x + Math.cos(orbit) * want, p.y + Math.sin(orbit) * want, speed, dt, fly);
            f.face = Math.atan2(p.y - f.y, p.x - f.x);
            if (f.cd <= 0 && d < 9.5 && lineClear(R.map, f.x, f.y, p.x, p.y)) {
                f.st = 'wind'; f.stT = 0.6;
                tel(f, { kind: 'glow', x: f.x, y: f.y, r: 0.8, T: 0.6 });
                G.events.push({ type: 'tele', kind: 'wisp', x: f.x, y: f.y });
            }
        } else if (f.st === 'wind') {
            f.tels[0].x = f.x; f.tels[0].y = f.y;
            if (f.stT <= 0) {
                f.tels = [];
                const n = G.run.depth >= 3 ? 2 : 1;
                for (let k = 0; k < n; k++) {
                    const a = Math.atan2(p.y - f.y, p.x - f.x) + (n > 1 ? (k ? 0.5 : -0.5) : 0);
                    shoot(G, { from: 'e', kind: 'orb', x: f.x, y: f.y, vx: Math.cos(a) * 4.2, vy: Math.sin(a) * 4.2, r: 0.26, life: 3.8, home: 2.0, dmg: FOES.wisp.dmg });
                }
                G.events.push({ type: 'shot', kind: 'orb', x: f.x, y: f.y });
                f.st = 'recover'; f.stT = 0.4; f.cd = G.rng.range(2.2, 3.0);
            }
        }
    },
    hexer(G, f, dt, d, speed) {
        const p = G.p, R = G.run;
        f.t2 = (f.t2 || 0) - dt;
        if (f.st === 'chase') {
            if (d < 2.3 && f.t2 <= 0) {
                const s = freeSpotNear(R.map, G.rng, p.x, p.y, 5, 7, f.r);
                G.events.push({ type: 'blink', x: f.x, y: f.y, tx: s.x, ty: s.y });
                f.x = s.x; f.y = s.y; f.t2 = 4; f.cd = Math.max(f.cd, 0.6);
                return;
            }
            const clear = lineClear(R.map, f.x, f.y, p.x, p.y);
            if (f.cd <= 0 && clear && d < 10) {
                f.st = 'wind'; f.stT = 0.95; f.face = Math.atan2(p.y - f.y, p.x - f.x);
                tel(f, { kind: 'circle', x: p.x, y: p.y, r: 1.35, T: 0.95 });
                G.events.push({ type: 'tele', kind: 'hexer', x: f.x, y: f.y });
            } else if (d > 6.5 || !clear) moveToward(G, f, p.x, p.y, speed, dt);
            else if (d < 4) moveToward(G, f, f.x * 2 - p.x, f.y * 2 - p.y, speed * 0.8, dt);
            else f.face = Math.atan2(p.y - f.y, p.x - f.x);
        } else if (f.st === 'wind') {
            if (f.stT <= 0) {
                const t = f.tels[0];
                f.tels = [];
                G.events.push({ type: 'rune', x: t.x, y: t.y, r: t.r });
                if (dist(p, t) < t.r + PLAYER.radius) hurtPlayer(G, FOES.hexer.dmg, t, f);
                f.st = 'recover'; f.stT = 0.5; f.cd = G.rng.range(2.5, 3.3);
            }
        }
    },
};

// ------------------------------------------------------------------ bosses
function bossPhase(f) {
    const ph = BOSSES[f.kind].phases, frac = f.hp / f.maxHp;
    return frac < ph[2] ? 2 : frac < ph[1] ? 1 : 0;
}

function summon(G, f, kind, n, max) {
    const R = G.run;
    const alive = R.foes.filter((o) => o.summoned && o.hp > 0).length;
    for (let k = 0; k < Math.min(n, max - alive); k++) {
        const s = freeSpotNear(R.map, G.rng, f.x, f.y, 1.8, 3.5, 0.5);
        const m = makeFoe(G, kind, s.x, s.y, f.room);
        m.summoned = true; m.aware = true; m.st = 'alert'; m.stT = 0.5;
        m.hp = m.maxHp = Math.round(m.maxHp * 0.7);
        R.foes.push(m);
    }
    G.events.push({ type: 'summon', x: f.x, y: f.y, kind });
}

function updateBoss(G, f, dt) {
    const R = G.run, p = G.p, def = BOSSES[f.kind];
    if (f.st === 'sleep') { if (R.sealed) { f.st = 'intro'; f.stT = 1.4; f.aware = true; G.events.push({ type: 'boss', kind: f.kind, phase: 0, x: f.x, y: f.y }); } return; }
    const ph = bossPhase(f);
    if (ph !== f.phase) {
        f.phase = ph;
        f.tels = []; f.st = 'intro'; f.stT = 0.9;
        G.hitstop = Math.max(G.hitstop, 0.12);
        G.events.push({ type: 'boss', kind: f.kind, phase: ph, x: f.x, y: f.y });
        if (f.kind === 'troll' && ph === 1) summon(G, f, 'slime', 2, 3);
        if (f.kind === 'warden' && ph >= 1) R.dark = 1;
    }
    if (f.st === 'intro') { if (f.stT <= 0) { f.st = 'chase'; f.cd = 0.6; } return; }
    if (f.st === 'stun') { if (f.stT <= 0) { f.st = 'chase'; f.cd = 0.5; } return; }
    if (f.st === 'recover') { if (f.stT <= 0) f.st = 'chase'; return; }
    BOSS[f.kind](G, f, dt, dist(f, p), def.speed * (f.slow > 0 ? 0.7 : 1));
}

function ring(G, f, n, speed, dmgK, kind, off = 0) {
    for (let k = 0; k < n; k++) {
        const a = off + (k / n) * TAU;
        shoot(G, { from: 'e', kind, x: f.x + Math.cos(a) * f.r, y: f.y + Math.sin(a) * f.r, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 0.22, life: 3.2, dmg: BOSSES[f.kind].dmg * dmgK });
    }
    G.events.push({ type: 'shot', kind, x: f.x, y: f.y, n });
}

const BOSS = {
    troll(G, f, dt, d, speed) {
        const p = G.p, R = G.run, def = BOSSES.troll;
        const fast = f.phase === 2 ? 1.3 : 1;
        f.t2 -= dt; f.t3 -= dt;
        if (f.st === 'chase') {
            if (f.phase === 2 && f.t3 <= 0) {
                f.st = 'roots'; f.stT = 0.85; f.t3 = 4.5;
                const a = Math.atan2(p.y - f.y, p.x - f.x);
                f.tels = [-0.4, 0, 0.4].map((o) => ({ kind: 'line', x: f.x, y: f.y, ang: a + o, len: rayLen(R.map, f.x, f.y, a + o, 10), w: 0.85, t: 0.85, T: 0.85 }));
                G.events.push({ type: 'tele', kind: 'roots', x: f.x, y: f.y });
            } else if (d < 3.3 && f.cd <= 0) {
                const a = Math.atan2(p.y - f.y, p.x - f.x);
                f.face = a; f.st = 'slam'; f.stT = f.phase === 2 ? 0.65 : 0.85;
                tel(f, { kind: 'circle', x: f.x + Math.cos(a) * 1.3, y: f.y + Math.sin(a) * 1.3, r: 2.3, T: f.stT });
                G.events.push({ type: 'tele', kind: 'slam', x: f.x, y: f.y });
            } else if (f.t2 <= 0 && d > 3.5) {
                f.st = 'jumpw'; f.stT = 0.9; f.t2 = f.phase === 2 ? 4 : 5.5;
                const s = { x: p.x, y: p.y };
                tel(f, { kind: 'circle', x: s.x, y: s.y, r: 2.1, T: 1.45 });
                f.sx = f.x; f.sy = f.y; f.tx = s.x; f.ty = s.y;
                G.events.push({ type: 'tele', kind: 'jump', x: f.x, y: f.y });
            } else moveToward(G, f, p.x, p.y, speed * fast, dt);
        } else if (f.st === 'slam' || f.st === 'land') {
            if (f.stT <= 0) {
                const t = f.tels[0];
                f.tels = [];
                G.events.push({ type: 'slam', x: t.x, y: t.y, r: t.r });
                if (dist(p, t) < t.r + PLAYER.radius) hurtPlayer(G, def.dmg, t, f);
                if (f.phase >= 1) ring(G, { ...f, x: t.x, y: t.y, r: 0.5 }, f.phase === 2 ? 14 : 10, 5.2, 0.55, 'thorn', G.rng() * TAU);
                f.st = 'recover'; f.stT = 0.8 / fast; f.cd = 1.2 / fast;
            }
        } else if (f.st === 'jumpw') {
            if (f.stT <= 0) { f.st = 'air'; f.stT = 0.55; }
        } else if (f.st === 'air') {
            const k = 1 - Math.max(0, f.stT) / 0.55;
            f.x = f.sx + (f.tx - f.sx) * k; f.y = f.sy + (f.ty - f.sy) * k;
            f.z = Math.sin(Math.PI * k) * 2;
            if (f.stT <= 0) { f.z = 0; unstuck(R.map, f, f.r * 0.9); f.st = 'land'; f.stT = 0; }
        } else if (f.st === 'roots') {
            if (f.stT <= 0) {
                const hitAny = f.tels.some((t) => inLine(p, t));
                G.events.push({ type: 'roots', lines: f.tels.map((t) => ({ x: t.x, y: t.y, ang: t.ang, len: t.len })) });
                f.tels = [];
                if (hitAny) hurtPlayer(G, def.dmg * 0.9, f, f);
                f.st = 'recover'; f.stT = 0.5;
            }
        }
    },
    gearmother(G, f, dt, d, speed) {
        const p = G.p, R = G.run, def = BOSSES.gearmother;
        f.t2 -= dt; f.t3 -= dt; f.t4 = (f.t4 ?? 4) - dt; f.spin = (f.spin || 0) + dt * 0.9;
        if (f.st === 'chase') {
            const a = Math.atan2(p.y - f.y, p.x - f.x);
            f.face = a;
            if (f.phase >= 1 && f.t3 <= 0) {
                f.st = 'cwind'; f.stT = 0.9; f.t3 = 5; f.ang = a;
                tel(f, { kind: 'line', x: f.x, y: f.y, ang: a, len: rayLen(R.map, f.x, f.y, a, 14), w: 2.0, T: 0.9 });
                G.events.push({ type: 'tele', kind: 'gearcharge', x: f.x, y: f.y });
            } else if (f.phase === 2 && f.t4 <= 0) {
                f.st = 'wwind'; f.stT = 0.6; f.t4 = 3.2;
                tel(f, { kind: 'glow', x: f.x, y: f.y, r: 2, T: 0.6 });
                G.events.push({ type: 'tele', kind: 'furnace', x: f.x, y: f.y });
            } else if (f.cd <= 0) {
                f.st = 'vwind'; f.stT = 0.5;
                tel(f, { kind: 'glow', x: f.x, y: f.y, r: 1.6, T: 0.5 });
                G.events.push({ type: 'tele', kind: 'volley', x: f.x, y: f.y });
            } else if (f.t2 <= 0) {
                f.t2 = 7;
                summon(G, f, 'beetle', 2, 3);
            } else {
                // keep 3-5 tiles from the hero
                if (d > 5) moveToward(G, f, p.x, p.y, speed, dt);
                else if (d < 3) moveToward(G, f, f.x * 2 - p.x, f.y * 2 - p.y, speed, dt);
            }
        } else if (f.st === 'vwind') {
            if (f.stT <= 0) { f.tels = []; ring(G, f, 8, 4.6, 0.7, 'gear', f.spin); f.st = 'recover'; f.stT = 0.3; f.cd = f.phase ? 2.0 : 2.4; }
        } else if (f.st === 'cwind') {
            if (f.stT <= 0) { f.tels = []; f.st = 'charge'; f.stT = 1.4; f.hitDone = false; }
        } else if (f.st === 'charge') {
            const hit = moveCircle(R.map, f, Math.cos(f.ang) * 12 * dt, Math.sin(f.ang) * 12 * dt, f.r * 0.9);
            if (!f.hitDone && dist(f, p) < f.r + PLAYER.radius + 0.1) { f.hitDone = true; hurtPlayer(G, def.dmg * 1.2, f, f); }
            if (hit.hitX || hit.hitY) { f.st = 'stun'; f.stT = 2.2; G.events.push({ type: 'bonk', x: f.x, y: f.y, ang: f.ang, boss: true }); }
            else if (f.stT <= 0) { f.st = 'recover'; f.stT = 0.6; }
        } else if (f.st === 'wwind') {
            if (f.stT <= 0) {
                f.tels = [];
                R.rings.push({ x: f.x, y: f.y, r: f.r, speed: 4.2, w: 0.6, dmg: def.dmg * 0.8, hit: false, life: 2.6 });
                G.events.push({ type: 'wave', x: f.x, y: f.y });
                f.st = 'recover'; f.stT = 0.4;
            }
        }
    },
    warden(G, f, dt, d, speed) {
        const p = G.p, R = G.run, def = BOSSES.warden;
        f.t2 -= dt; f.t3 -= dt; f.t4 = (f.t4 ?? 3) - dt;
        if (f.st === 'chase') {
            const a = Math.atan2(p.y - f.y, p.x - f.x);
            f.face = a;
            if (f.phase === 2 && f.t3 <= 0) {
                f.st = 'bwind'; f.stT = 1.0; f.t3 = 6.5; f.ang = a; f.dir = (f.id + R.kills) % 2 ? 1 : -1;
                tel(f, { kind: 'line', x: f.x, y: f.y, ang: a - f.dir * 0.6, len: 11, w: 0.9, T: 1.0 });
                f.ang = a - f.dir * 0.6;
                G.events.push({ type: 'tele', kind: 'beam', x: f.x, y: f.y });
            } else if (f.phase >= 1 && f.t4 <= 0) {
                f.st = 'rwind'; f.stT = 1.0; f.t4 = 4.2;
                f.tels = [0, 1, 2].map((k) => {
                    const o = k === 0 ? { x: p.x, y: p.y } : freeSpotNear(R.map, G.rng, p.x, p.y, 1.5, 3, 0.3);
                    return { kind: 'circle', x: o.x, y: o.y, r: 1.3, t: 1.0, T: 1.0 };
                });
                G.events.push({ type: 'tele', kind: 'runes', x: f.x, y: f.y });
                if (f.t2 <= 0) { f.t2 = 8; summon(G, f, 'wisp', 2, 3); }
            } else if (f.cd <= 0) {
                f.st = 'owind'; f.stT = 0.6;
                tel(f, { kind: 'glow', x: f.x, y: f.y, r: 1.3, T: 0.6 });
                G.events.push({ type: 'tele', kind: 'orbs', x: f.x, y: f.y });
            } else {
                f.blinkT = (f.blinkT ?? 3.5) - dt;
                if (f.blinkT <= 0) {
                    f.blinkT = 3.5;
                    const s = freeSpotNear(R.map, G.rng, p.x, p.y, 3.5, 5, 0.8);
                    G.events.push({ type: 'blink', x: f.x, y: f.y, tx: s.x, ty: s.y });
                    f.x = s.x; f.y = s.y;
                } else {
                    const orbit = Math.atan2(f.y - p.y, f.x - p.x) + dt * 0.7;
                    moveToward(G, f, p.x + Math.cos(orbit) * 4.5, p.y + Math.sin(orbit) * 4.5, speed, dt, true);
                }
            }
        } else if (f.st === 'owind') {
            if (f.stT <= 0) {
                f.tels = [];
                const a = Math.atan2(p.y - f.y, p.x - f.x);
                for (const o of [-0.55, 0, 0.55]) shoot(G, { from: 'e', kind: 'orb', x: f.x, y: f.y, vx: Math.cos(a + o) * 4.4, vy: Math.sin(a + o) * 4.4, r: 0.28, life: 4, home: 1.6, dmg: def.dmg * 0.6 });
                G.events.push({ type: 'shot', kind: 'orb', x: f.x, y: f.y, n: 3 });
                f.st = 'recover'; f.stT = 0.35; f.cd = f.phase ? 3.2 : 2.6;
            }
        } else if (f.st === 'rwind') {
            if (f.stT <= 0) {
                for (const t of f.tels) {
                    G.events.push({ type: 'rune', x: t.x, y: t.y, r: t.r });
                    if (dist(p, t) < t.r + PLAYER.radius) { hurtPlayer(G, def.dmg * 0.8, t, f); break; }
                }
                f.tels = [];
                f.st = 'recover'; f.stT = 0.4;
            }
        } else if (f.st === 'bwind') {
            if (f.stT <= 0) { f.st = 'beam'; f.stT = 3.0; f.tels = [{ kind: 'beam', x: f.x, y: f.y, ang: f.ang, len: 11, w: 0.9, t: 0, T: 1 }]; G.events.push({ type: 'beam', x: f.x, y: f.y }); }
        } else if (f.st === 'beam') {
            f.ang += f.dir * 1.0 * dt;
            const b = f.tels[0];
            b.x = f.x; b.y = f.y; b.ang = f.ang;
            b.len = rayLen(R.map, f.x, f.y, f.ang, 11);
            if (inLine(p, b)) hurtPlayer(G, def.dmg * 0.7, f, f);
            if (f.stT <= 0) { f.tels = []; f.st = 'recover'; f.stT = 0.6; }
        }
    },
};

/** Furnace waves: rings that grow outward; leap or dash through them. */
function updateRings(G, dt) {
    const R = G.run, p = G.p;
    for (const r of R.rings) {
        r.r += r.speed * dt; r.life -= dt;
        if (!r.hit && Math.abs(dist(p, r) - r.r) < r.w / 2 + PLAYER.radius && !p.air) {
            if (hurtPlayer(G, r.dmg, r, null)) r.hit = true;
        }
    }
    R.rings = R.rings.filter((r) => r.life > 0);
}

export { roomAt, tangible, tileAt };
