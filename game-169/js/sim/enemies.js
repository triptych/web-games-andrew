// The Gloom Armada's rank and file: what each ship is, how it flies and how it shoots. Pure.
//
// An enemy is plain data: { id, kind, x, y, vx, vy, hp, maxHp, r, t, mv: {...movement}, fireT, ... }.
// Movement kinds: line (straight, optional wobble), arc (a parabola from a side), hover (fly to a
// spot, stay, leave), dive (drop in, home on the player, then plunge), drift (slow fall and sway),
// strafe (dash between spots, then leave).

import { ENEMY } from '../config.js';
import { W, H, clamp, shoot, fan, ring, aimAt, emit, bulletSpeed, fireRate, ease } from './util.js';

/** The enemy catalogue. size is the sprite's drawn width in field px; r the hit circle. */
export const KINDS = {
    bat:    { name: 'Gloomling',    hp: 3,  r: 16, size: 46, score: 100, nova: 2 },
    manta:  { name: 'Swoopray',     hp: 5,  r: 19, size: 58, score: 150, nova: 3 },
    saucer: { name: 'Spinsaucer',   hp: 14, r: 22, size: 60, score: 300, nova: 5 },
    tusk:   { name: 'Tuskbomber',   hp: 40, r: 28, size: 78, score: 600, nova: 8 },
    gunship:{ name: 'Brickbuster',  hp: 60, r: 30, size: 84, score: 900, nova: 10 },
    mine:   { name: 'Grinmine',     hp: 6,  r: 16, size: 46, score: 200, nova: 3 },
    jelly:  { name: 'Wobblejelly',  hp: 16, r: 22, size: 60, score: 300, nova: 4 },
    jellet: { name: 'Jellybit',     hp: 3,  r: 13, size: 34, score: 100, nova: 2 },
    elite:  { name: 'Crescent Ace', hp: 24, r: 22, size: 64, score: 800, nova: 8 },
};

export function addEnemy(G, kind, props) {
    const K = KINDS[kind] || { hp: props.hp, r: props.r };      // a boss brings its own numbers
    const hp = Math.round(K.hp * (1 + G.sector * ENEMY.sectorHp) * 10) / 10;
    const e = {
        id: G.nid++, kind, x: 0, y: -40, vx: 0, vy: 0,
        hp, maxHp: hp, r: K.r, t: 0, fireT: 0.25 + G.rng() * 0.8, dead: false, entered: false,
        drop: null, mv: { kind: 'line', vx: 0, vy: 120 },
        ...props,
    };
    G.enemies.push(e);
    if (G.plan) G.plan.total++;
    return e;
}

// ------------------------------------------------------------------ movement
function move(G, e, dt) {
    const m = e.mv, t = e.t;
    switch (m.kind) {
        case 'line': {
            e.vx = m.vx + (m.wob ? Math.cos(t * m.wf) * m.wob * m.wf : 0);
            e.vy = m.vy;
            break;
        }
        case 'arc': {            // from a side: x speed constant, y speed eases from vy0 to vy1
            e.vx = m.vx;
            e.vy = m.vy0 + (m.vy1 - m.vy0) * clamp(t / m.dur, 0, 1);
            break;
        }
        case 'hover': {          // fly to (tx, ty), hold, then leave
            if (t < m.inT) {
                const k = ease(t / m.inT), k0 = ease((t - dt) / m.inT);
                e.vx = ((m.tx - m.sx) * (k - k0)) / dt;
                e.vy = ((m.ty - m.sy) * (k - k0)) / dt;
            } else if (t < m.inT + m.stay) {
                e.vx = Math.cos((t - m.inT) * 1.3 + e.id) * 18;
                e.vy = Math.sin((t - m.inT) * 1.7 + e.id) * 8;
            } else {
                e.vx += (m.exitX || 0) * dt * 220;
                e.vy += (m.exitY ?? 1) * dt * 240;
            }
            break;
        }
        case 'dive': {           // drop to a line, track the player's x, then plunge
            if (t < m.inT) { e.vx = 0; e.vy = m.vy; }
            else if (t < m.inT + m.track) {
                const px = G.player.alive ? G.player.x : W / 2;
                e.vx += clamp((px - e.x) * 4 - e.vx, -900, 900) * dt * 3;
                e.vy *= Math.pow(0.08, dt);
                if (!e.lunged && t >= m.inT + m.track * 0.5) { e.lunged = true; enemyFire(G, e, 'lunge'); }
            } else { e.vy = Math.min(e.vy + 900 * dt, 520); e.vx *= Math.pow(0.2, dt); }
            break;
        }
        case 'drift': {
            e.vx = Math.sin(t * m.f + e.id) * m.sway;
            e.vy = m.vy;
            break;
        }
        case 'strafe': {         // drop in, then dash between random spots, then leave
            if (t < m.inT) { e.vx = 0; e.vy = (m.ty + 40) / m.inT; }
            else if (t < m.inT + m.stay) {
                if (e.dashT === undefined || e.dashT <= 0) {
                    e.goal = { x: 40 + G.rng() * (W - 80), y: m.ty + (G.rng() - 0.5) * 80 };
                    e.dashT = 0.9 + G.rng() * 0.5;
                }
                e.dashT -= dt;
                e.vx += ((e.goal.x - e.x) * 6 - e.vx) * dt * 5;
                e.vy += ((e.goal.y - e.y) * 6 - e.vy) * dt * 5;
            } else { e.vy = Math.min(e.vy + 600 * dt, 480); e.vx *= 0.98; }
            break;
        }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
}

// ------------------------------------------------------------------ firing
function enemyFire(G, e, why = 'timer') {
    const s = bulletSpeed(G), ang = aimAt(G, e.x, e.y);
    switch (e.kind) {
        case 'bat': shoot(G, e.x, e.y + 10, ang, s * 0.95, 0); break;
        case 'manta': if (why === 'lunge') fan(G, e.x, e.y + 12, ang, 3, 0.5, s, 2); break;
        case 'saucer': ring(G, e.x, e.y, 8 + G.sector * 2, s * 0.75, e.t * 0.7, 0); break;
        case 'tusk': fan(G, e.x, e.y + 22, Math.PI / 2, 5 + Math.min(2, G.sector), 1.0, s * 0.85, 1); break;
        case 'gunship':
            for (let i = 0; i < 3 + G.sector; i++) shoot(G, e.x - 14, e.y + 30, ang - 0.05, s * (1 + i * 0.12), 2);
            for (let i = 0; i < 3 + G.sector; i++) shoot(G, e.x + 14, e.y + 30, ang + 0.05, s * (1 + i * 0.12), 2);
            break;
        case 'jelly': fan(G, e.x, e.y + 10, ang, 2, 0.35, s * 0.7, 1); break;
        case 'jellet': if (G.sector >= 2) shoot(G, e.x, e.y, ang, s * 0.8, 0); break;
        case 'elite': for (let i = 0; i < 3; i++) shoot(G, e.x, e.y + 14, ang, s * (1.15 + i * 0.14), 2); break;
        default: break;
    }
    emit(G, { type: 'efire', kind: e.kind, x: e.x, y: e.y });
}

/** Seconds between shots for a kind (before the sector's fire rate). Infinity = never on a timer. */
const GAP = { bat: 2.6, manta: Infinity, saucer: 1.9, tusk: 1.5, gunship: 1.7, mine: Infinity, jelly: 2.2, jellet: 3.0, elite: 1.1 };

/** Called by game.js when an enemy dies, for the ones that do something about it. */
export function deathRattle(G, e) {
    if (e.kind === 'mine') ring(G, e.x, e.y, 10 + G.sector * 2, bulletSpeed(G) * 0.8, e.t, 0);
    if (e.kind === 'jelly') {
        for (const d of [-1, 1]) {
            addEnemy(G, 'jellet', { x: e.x + d * 14, y: e.y, mv: { kind: 'drift', vy: 70, sway: 60 * d, f: 2.4 } });
        }
    }
}

export function updateEnemies(G, dt) {
    const rate = fireRate(G);
    for (const e of G.enemies) {
        if (e.dead || e.kind === 'boss') continue;
        e.t += dt;
        move(G, e, dt);
        const inside = e.x > -10 && e.x < W + 10 && e.y > 10 && e.y < H - 120;
        if (inside) e.entered = true;
        // shoot only from the upper part of the field, and never point-blank
        if (inside && e.y < H * 0.68) {
            e.fireT -= dt * rate;
            if (e.fireT <= 0) { e.fireT = GAP[e.kind] * (0.8 + G.rng() * 0.4); enemyFire(G, e); }
        }
        if (e.kind === 'mine' && e.t > 7 && !e.dead) { e.hp = 0; e.blownUp = true; }
        // gone off the field: it got away
        if (e.entered && (e.y > H + 70 || e.y < -120 || e.x < -90 || e.x > W + 90)) { e.dead = true; e.escaped = true; }
        else if (!e.entered && e.t > 12) { e.dead = true; e.escaped = true; }
    }
}

/** Is the player's body touching this enemy? */
export const touches = (e, p, r) => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + r) ** 2;
