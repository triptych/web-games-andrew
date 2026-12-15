// The odd things on the road that are nobody's business but the view's: paper blowing across the tarmac, crows
// that lift off as you come, a pale deer with too many eyes, a moth the size of a dog, jellyfish drifting over the
// sea at dusk, a tortoise with a candle on its back, and lightning. None of it is in the sim: it spawns from the
// clock and Math.random, it never touches G, and the car passes through it. Sounds go out as cues for main.js.
//
// Everything lives in road coordinates of the current leg (s along, d across, y up) and is cleared on a new leg.

import { toWorld } from '../sim/track.js';
import { terrain } from './scene.js';
import { cone, quad, at, lbox } from './models.js';
import { EMIT, DOOR, NOFOG } from './raster.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// how often each thing turns up (seconds, while the car is moving), and where
const EVERY = {
    paper: (b) => (b === 'ruins' ? [1.5, 4] : b === 'choir' ? [2.5, 5] : [6, 14]),
    crows: () => [28, 55],
    deer: () => [38, 75],
    moths: () => [30, 60],
    jelly: () => [10, 22],
    tortoise: () => [45, 90],
};
const WHERE = {
    crows: (b) => b !== 'choir',
    deer: (b) => b === 'forest' || b === 'wastes' || b === 'coast',
    moths: (b, dark) => dark > 0.5 && b !== 'choir',
    jelly: (b, dark) => b === 'coast' && dark > 0.3,
    tortoise: (b) => b === 'desert' || b === 'wastes',
};

const BLACK = [0.05, 0.05, 0.06], SHELL = [0.27, 0.3, 0.19], WAX = [0.85, 0.82, 0.7];
const MOTH = [0.6, 0.53, 0.4];

/** A rotation by z (a), then x (c), then y (b), applied to a local vector. */
function rot(a, b, c, x, y, z) {
    let x1 = x * Math.cos(a) - y * Math.sin(a), y1 = x * Math.sin(a) + y * Math.cos(a), z1 = z;
    const y2 = y1 * Math.cos(c) - z1 * Math.sin(c), z2 = y1 * Math.sin(c) + z1 * Math.cos(c);
    return [x1 * Math.cos(b) + z2 * Math.sin(b), y2, -x1 * Math.sin(b) + z2 * Math.cos(b)];
}

export class Oddities {
    constructor() {
        this.list = [];
        this.cues = [];                 // { k, delay, vol, rate } for main.js to play
        this.flash = 0;                 // lightning, 0..1, read by the view as a tint
        this.reset();
    }

    reset() {
        this.list.length = 0;
        this.bolt = null;
        this.boltT = rnd(5, 12);
        this.t = {};
        for (const k of Object.keys(EVERY)) this.t[k] = rnd(0.3, 1) * EVERY[k]('')[1];
        this.t.paper = rnd(0.5, 3);
    }

    /**
     * Spawn, move and draw. c: { T, L, car, F (the car's frame), dt, time, dark, weather, biome, horizonY, final }.
     * Called after the world and the dead, before the car, so the depth buffer is full for the lightning.
     */
    frame(R, c) {
        const { dt, car, biome } = c;
        this.flash = Math.max(0, this.flash - dt * 5);
        if (car.v > 3) {
            for (const k of Object.keys(EVERY)) {
                if ((this.t[k] -= dt) > 0) continue;
                const [lo, hi] = EVERY[k](biome);
                this.t[k] = rnd(lo, hi);
                if (k === 'paper' || WHERE[k](biome, c.dark)) this.spawn(k, c);
            }
        }
        this.lightning(R, c);
        for (let i = this.list.length - 1; i >= 0; i--) {
            const o = this.list[i];
            o.age += dt;
            if (this.move(o, c) === false || o.s < car.s - 20 || o.s > car.s + 260) { this.list.splice(i, 1); continue; }
            this.draw(R, o, c);
        }
    }

    spawn(k, { car, L, biome }) {
        const side = Math.random() < 0.5 ? -1 : 1;
        if (k === 'paper') {
            const wind = Math.random() < 0.5 ? -1 : 1;
            for (let i = 0, n = Math.random() < 0.4 ? 3 : 1; i < n; i++) {
                this.list.push({
                    k, age: 0, life: rnd(7, 11), s: car.s + rnd(10, 35), d: -wind * rnd(3, 12), y: rnd(0.4, 2.4),
                    vs: rnd(-2, 2), vd: wind * rnd(3, 7), vy: rnd(-0.2, 0.6),
                    a: rnd(0, 6), b: rnd(0, 6), c: rnd(0, 6), wa: rnd(3, 9), wb: rnd(-3, 3), wc: rnd(2, 7),
                    col: biome === 'choir' ? [0.75, 0.82, 0.8] : pick([[0.8, 0.78, 0.7], [0.62, 0.61, 0.58], [0.74, 0.7, 0.58]]),
                });
            }
        } else if (k === 'crows') {
            const s = car.s + rnd(50, 75), d = rnd(-3.5, 3.5), birds = [];
            for (let i = 0, n = 5 + Math.floor(Math.random() * 5); i < n; i++) {
                birds.push({ s: s + rnd(-2.5, 2.5), d: d + rnd(-2, 2), y: 0, h: rnd(0, 6.3), ph: rnd(0, 6), vs: 0, vd: 0, vy: 0, hop: rnd(1, 4) });
            }
            this.list.push({ k, age: 0, s, d, birds, up: false });
        } else if (k === 'deer') {
            this.list.push({ k, age: 0, s: car.s + rnd(70, 100), d: side * rnd(7.5, 11), flee: 0, eyes: 2 + Math.floor(rnd(3, 7)) });
        } else if (k === 'moths') {
            this.list.push({ k: 'swarm', age: 0, life: 9, s: car.s, d: 0, ph: rnd(0, 6) });
            if (Math.random() < 0.6) this.list.push({ k: 'moth', age: 0, s: car.s + rnd(35, 55), d: -side * 16, dir: side, y: rnd(2.2, 3.8), ph: rnd(0, 6) });
        } else if (k === 'jelly') {
            for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
                this.list.push({ k, age: 0, s: car.s + rnd(70, 150), d: L.sea * rnd(16, 45), y: rnd(5, 13), ph: rnd(0, 6), hue: Math.random() });
            }
        } else if (k === 'tortoise') {
            this.list.push({ k, age: 0, s: car.s + rnd(60, 80), d: side * rnd(5.8, 7.2), dir: Math.random() < 0.5 ? -1 : 1 });
        }
    }

    /** Advance one thing; false removes it. */
    move(o, { car, dt, L }) {
        switch (o.k) {
            case 'paper':
                o.s += o.vs * dt; o.d += o.vd * dt;
                o.y = Math.max(0.05, o.y + (o.vy + Math.sin(o.age * 2.3 + o.a) * 0.8) * dt);
                o.a += o.wa * dt; o.b += o.wb * dt; o.c += o.wc * dt;
                return o.age < o.life && Math.abs(o.d) < 30;
            case 'crows':
                if (!o.up && car.s > o.s - 20) {
                    o.up = true;
                    this.cues.push({ k: 'crows', delay: 0, vol: 0.8, rate: rnd(0.9, 1.1) });
                    for (const b of o.birds) { b.vs = rnd(2, 9); b.vd = (b.d - car.d >= 0 ? 1 : -1) * rnd(3, 9); b.vy = rnd(2.5, 5); }
                }
                for (const b of o.birds) {
                    if (o.up) { b.s += b.vs * dt; b.d += b.vd * dt; b.y += b.vy * dt; b.vy += dt * 0.6; }
                    else if ((b.hop -= dt) < 0) { b.hop = rnd(1, 4); b.h += rnd(-1.5, 1.5); }
                }
                return !o.up || o.age < 60 && o.birds.some((b) => b.y < 30);
            case 'deer':
                if (!o.flee && car.s > o.s - 16) o.flee = 1;
                if (o.flee) { o.d += Math.sign(o.d) * 9 * dt; o.flee += dt; }
                return Math.abs(o.d) < 45;
            case 'swarm':
                o.s = car.s; o.d = car.d;
                return o.age < o.life;
            case 'moth':
                o.d += o.dir * 3.2 * dt;
                o.s += 0.6 * dt;
                return Math.abs(o.d) < 20;
            case 'jelly':
                o.s += 0.4 * dt; o.y += Math.sin(o.age * 0.7 + o.ph) * 0.15 * dt;
                return true;
            case 'tortoise':
                o.s += o.dir * 0.08 * dt;
                return true;
        }
        return true;
    }

    draw(R, o, { T, L, time, dark, car }) {
        switch (o.k) {
            case 'paper': {
                const P = toWorld(T, o.s, o.d);
                const y = P.y + Math.max(0, terrain(L, o.s, o.d)) + o.y;
                const u = rot(o.a, o.b, o.c, 0.3, 0, 0), v = rot(o.a, o.b, o.c, 0, 0, 0.21);
                quad(R, P.x - u[0] - v[0], y - u[1] - v[1], P.z - u[2] - v[2], P.x + u[0] - v[0], y + u[1] - v[1], P.z + u[2] - v[2],
                    P.x + u[0] + v[0], y + u[1] + v[1], P.z + u[2] + v[2], P.x - u[0] + v[0], y - u[1] + v[1], P.z - u[2] + v[2], o.col);
                // a few lines of print
                if (Math.random() < 0.7) R.line(P.x - u[0] * 0.6, y - u[1] * 0.6, P.z - u[2] * 0.6, P.x + u[0] * 0.6, y + u[1] * 0.6, P.z + u[2] * 0.6, 60, 60, 60, 0.35);
                break;
            }
            case 'crows':
                for (const b of o.birds) {
                    const P = toWorld(T, b.s, b.d);
                    const g = P.y + terrain(L, b.s, b.d);
                    const h = o.up ? P.h + Math.atan2(b.vd, b.vs) : b.h;
                    const F = { x: P.x, y: g + b.y, z: P.z, h };
                    lbox(R, F, 0, 0.18, 0, 0.1, 0.1, 0.22, BLACK);
                    lbox(R, F, 0, 0.3, 0.22, 0.065, 0.065, 0.08, BLACK);
                    lbox(R, F, 0, 0.2, -0.27, 0.07, 0.02, 0.1, BLACK, 0, 0, 0.3);
                    if (o.up) {
                        const f = Math.sin(time * 18 + b.ph) * 0.9;
                        for (const sd of [-1, 1]) {
                            const [ax, ay, az] = at(F, 0, 0.22, 0.12), [bx, by, bz] = at(F, 0, 0.22, -0.14);
                            const [cx, cy, cz] = at(F, sd * 0.6 * Math.cos(f), 0.22 + 0.6 * Math.sin(f), -0.04);
                            R.tri(ax, ay, az, bx, by, bz, cx, cy, cz, BLACK[0], BLACK[1], BLACK[2]);
                        }
                    } else {
                        // pecking
                        const peck = Math.max(0, Math.sin(time * 5 + b.ph * 3)) * 0.06;
                        lbox(R, F, 0, 0.27 - peck, 0.33, 0.02, 0.02, 0.05, [0.15, 0.13, 0.1]);
                    }
                }
                break;
            case 'deer': {
                const P = toWorld(T, o.s, o.d);
                const g = P.y + terrain(L, o.s, o.d);
                const run = o.flee ? Math.sin(o.flee * 14) : 0;
                const face = o.flee ? P.h + (o.d > 0 ? Math.PI / 2 : -Math.PI / 2) : P.h + Math.atan2(car.d - o.d, car.s - o.s);
                const F = { x: P.x, y: g + Math.abs(run) * 0.25, z: P.z, h: face };
                const fl = NOFOG | (dark > 0.45 ? EMIT : 0), k = dark > 0.45 ? 0.72 : 1;
                const PALE = [0.62 * k, 0.6 * k, 0.56 * k];
                lbox(R, F, 0, 1.05, 0, 0.2, 0.22, 0.55, PALE, fl);
                for (const [lx, lz, ph] of [[-0.13, 0.42, 0], [0.13, 0.42, 1], [-0.13, -0.42, 1], [0.13, -0.42, 0]]) {
                    lbox(R, F, lx, 0.45, lz, 0.04, 0.42, 0.04, PALE, fl, 0, 0, (ph ? run : -run) * 0.5);
                }
                lbox(R, F, 0, 1.42, 0.5, 0.08, 0.25, 0.08, PALE, fl, 0, 0, -0.45);
                lbox(R, F, 0, 1.68, 0.66, 0.09, 0.09, 0.17, PALE, fl);
                // antlers: too many tines, bone-pale
                for (const sd of [-1, 1]) {
                    const [ax, ay, az] = at(F, sd * 0.06, 1.76, 0.6);
                    let px = ax, py = ay, pz = az;
                    for (let j = 1; j <= 4; j++) {
                        const [qx, qy, qz] = at(F, sd * (0.06 + j * 0.13), 1.76 + j * 0.16, 0.6 - j * 0.05);
                        R.line(px, py, pz, qx, qy, qz, 205, 195, 175, 0.9);
                        const [tx, ty, tz] = at(F, sd * (0.04 + j * 0.13), 1.9 + j * 0.16, 0.66 - j * 0.04);
                        R.line(qx, qy, qz, tx, ty, tz, 205, 195, 175, 0.8);
                        px = qx; py = qy; pz = qz;
                    }
                }
                // and too many eyes, which catch the light
                const glow = 0.35 + dark * 0.65;
                for (let j = 0; j < o.eyes; j++) {
                    const row = j >> 1, sd = j & 1 ? 1 : -1;
                    const [ex, ey, ez] = at(F, sd * (0.05 + row * 0.015), 1.72 - row * 0.05, 0.82);
                    R.dot(ex, ey, ez, 2.2, 215, 240, 170, glow);
                }
                break;
            }
            case 'swarm': {
                // small moths battering the headlights
                const P = toWorld(T, car.s, car.d);
                for (let j = 0; j < 7; j++) {
                    const fs = 3 + ((j * 1.7 + o.ph) % 4.5) + Math.sin(time * 3 + j) * 0.4;
                    const fd = Math.sin(time * (2 + j * 0.3) + j * 2 + o.ph) * 1.3;
                    const fy = 0.75 + Math.abs(Math.sin(time * (4 + j * 0.5) + j)) * 0.9;
                    const W = toWorld(T, car.s + fs, car.d + fd);
                    R.dot(W.x, P.y + fy, W.z, 1.1, 235, 225, 200, Math.min(1, o.age, o.life - o.age) * 0.85);
                }
                break;
            }
            case 'moth': {
                const P = toWorld(T, o.s, o.d);
                const g = P.y + Math.max(0, terrain(L, o.s, o.d));
                const y = g + o.y + Math.sin(o.age * 2.1 + o.ph) * 0.5;
                const F = { x: P.x, y, z: P.z, h: P.h + o.dir * Math.PI / 2 };
                const f = Math.sin(time * 9 + o.ph) * 0.75;
                const mf = NOFOG | (dark > 0.45 ? EMIT : 0), mk = dark > 0.45 ? 0.85 : 1;
                const wing = [MOTH[0] * mk, MOTH[1] * mk, MOTH[2] * mk];
                lbox(R, F, 0, 0, 0, 0.12, 0.12, 0.4, [0.4 * mk, 0.34 * mk, 0.26 * mk], mf);
                for (const sd of [-1, 1]) {
                    const cx = Math.cos(f), sy = Math.sin(f);
                    const [ax, ay, az] = at(F, sd * 0.08, 0, 0.3), [bx, by, bz] = at(F, sd * 0.08, 0, -0.25);
                    const [cx2, cy2, cz2] = at(F, sd * 1.25 * cx, 1.25 * sy, -0.45), [dx, dy, dz] = at(F, sd * 1.1 * cx, 1.1 * sy, 0.5);
                    quad(R, ax, ay, az, bx, by, bz, cx2, cy2, cz2, dx, dy, dz, wing, mf);
                    const [ex, ey, ez] = at(F, sd * 0.7 * cx, 0.7 * sy + 0.02, 0.05);
                    R.dot(ex, ey, ez, 3, 255, 150, 70, 0.75);
                }
                break;
            }
            case 'jelly': {
                const P = toWorld(T, o.s, o.d);
                const y = P.y + o.y;
                const pulse = 0.65 + Math.sin(time * 1.6 + o.ph) * 0.15;
                const col = o.hue < 0.5 ? [0.55, 0.35, 0.75] : [0.3, 0.6, 0.7];
                cone(R, P.x, y, P.z, pulse, 0.75 - (pulse - 0.65), 7, col, EMIT | DOOR, o.ph);
                for (let j = 0; j < 6; j++) {
                    const a = (j / 6) * Math.PI * 2 + o.ph;
                    let px = P.x + Math.cos(a) * pulse * 0.6, py = y, pz = P.z + Math.sin(a) * pulse * 0.6;
                    for (let q = 1; q <= 3; q++) {
                        const w = Math.sin(time * 2 + j + q) * 0.25;
                        const nx = px + w, ny = y - q * 0.9, nz = pz + w * 0.5;
                        R.line(px, py, pz, nx, ny, nz, col[0] * 255, col[1] * 255, col[2] * 255, 0.6 - q * 0.12);
                        px = nx; py = ny; pz = nz;
                    }
                }
                break;
            }
            case 'tortoise': {
                const P = toWorld(T, o.s, o.d);
                const g = P.y + terrain(L, o.s, o.d);
                const F = { x: P.x, y: g, z: P.z, h: P.h + (o.dir > 0 ? 0 : Math.PI) };
                cone(R, P.x, g + 0.08, P.z, 0.42, 0.32, 7, SHELL, 0, o.s);
                lbox(R, F, 0, 0.12, 0.45, 0.08, 0.07, 0.1, [0.36, 0.34, 0.24]);
                lbox(R, F, 0, 0.48, 0, 0.035, 0.09, 0.035, WAX);
                const fl = 0.8 + Math.sin(time * 23) * 0.2;
                const [fx, fy, fz] = at(F, 0, 0.62, 0);
                R.dot(fx, fy, fz, 4 * fl, 255, 190, 90, 0.9);
                break;
            }
        }
    }

    // ------------------------------------------------------------------ lightning
    lightning(R, { dt, dark, weather, biome, horizonY }) {
        const rate = weather === 'rain' ? [6, 18] : weather === 'fog' ? [25, 50] : weather === 'ash' ? [22, 45]
            : biome === 'choir' ? [9, 20] : dark > 0.5 ? [35, 80] : [60, 120];
        if ((this.boltT -= dt) <= 0) {
            this.boltT = rnd(rate[0], rate[1]);
            const dist = rnd(0.15, 1);
            const bright = (weather === 'rain' ? 0.6 : 0.4) * (1.25 - dist) * (0.5 + dark * 0.5);
            this.flash = Math.max(this.flash, bright);
            this.bolt = weather === 'fog' ? null : this.makeBolt(R, horizonY, dist);
            this.boltLife = 0.32;
            this.flickered = false;
            this.cues.push({ k: 'thunder', delay: 0.3 + dist * 2.8, vol: 1.15 - dist * 0.75, rate: rnd(0.85, 1.05) });
        }
        if (this.boltLife > 0) {
            this.boltLife -= dt;
            if (!this.flickered && this.boltLife < 0.18) { this.flickered = true; this.flash = Math.max(this.flash, 0.3); }
            if (this.bolt && (this.boltLife > 0.2 || this.boltLife < 0.12)) {
                // far away: 1/z of 1/700, so anything on the ground hides it and only the sky shows it
                const iz = 1 / 700;
                for (const [x0, y0, x1, y1, w] of this.bolt) {
                    R.line2(x0, y0, iz, x1, y1, iz, 235, 240, 255, 0.9 * w);
                    R.line2(x0 + 1, y0, iz, x1 + 1, y1, iz, 190, 205, 255, 0.5 * w);
                }
            }
        }
    }

    makeBolt(R, horizonY, dist) {
        const segs = [];
        const x = rnd(0.1, 0.9) * R.W, bottom = horizonY + 2, top = -4;
        const walk = (x0, y0, len, w, depth) => {
            let px = x0, py = y0;
            const step = (bottom - top) / 14;
            for (let i = 0; i < len && py < bottom; i++) {
                const nx = px + rnd(-1, 1) * step * 0.7, ny = py + step * rnd(0.6, 1.2);
                segs.push([px, py, nx, Math.min(bottom, ny), w]);
                if (depth < 2 && Math.random() < 0.22) walk(nx, ny, 3 + Math.floor(Math.random() * 4), w * 0.5, depth + 1);
                px = nx; py = ny;
            }
        };
        walk(x, top, 40, 1 - dist * 0.4, 0);
        return segs;
    }
}

