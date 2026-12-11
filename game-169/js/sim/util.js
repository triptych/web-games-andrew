// Small helpers shared by the enemy, wave, boss and game modules. Pure.

import { FIELD, ENEMY } from '../config.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const W = FIELD.w;
export const H = FIELD.h;
export const TAU = Math.PI * 2;

/** Enemy bullet speed in this sector. */
export const bulletSpeed = (G, k = 1) => ENEMY.bulletSpeed * (1 + G.sector * ENEMY.sectorSpeed) * k;

/** How much more often enemies fire in this sector (and the early waves of the first are gentler). */
export const fireRate = (G) => (1 + G.sector * ENEMY.sectorFire) * (G.sector === 0 ? 0.55 + 0.09 * G.wave : 1);

/**
 * Fire one enemy bullet at angle `ang` (radians, 0 = right, π/2 = down).
 * k: 0 orb, 1 big orb, 2 needle, 3 star. o: { acc (speed ×/s), turn (rad/s), delay (s before it moves) }.
 */
export function shoot(G, x, y, ang, speed, k = 0, o = null) {
    if (G.ebullets.length >= ENEMY.maxBullets) return null;
    const b = { x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, k, r: k === 1 ? 9 : k === 3 ? 7 : 5, t: 0 };
    if (o) Object.assign(b, o);
    G.ebullets.push(b);
    return b;
}

/** n bullets spread over `spread` radians centred on `ang`. */
export function fan(G, x, y, ang, n, spread, speed, k = 0, o = null) {
    for (let i = 0; i < n; i++) {
        const a = n === 1 ? ang : ang - spread / 2 + (spread * i) / (n - 1);
        shoot(G, x, y, a, speed, k, o);
    }
}

/** n bullets in a full circle, the first at `rot`. */
export function ring(G, x, y, n, speed, rot = 0, k = 0, o = null) {
    for (let i = 0; i < n; i++) shoot(G, x, y, rot + (TAU * i) / n, speed, k, o);
}

/** The angle from (x, y) to the player. Straight down when the player is gone. */
export function aimAt(G, x, y) {
    const p = G.player;
    return p.alive ? Math.atan2(p.y - y, p.x - x) : Math.PI / 2;
}

export const emit = (G, ev) => { if (G.events.length < 600) G.events.push(ev); };

export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
