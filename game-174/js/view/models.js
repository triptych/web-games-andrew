// Low-poly models, drawn in immediate mode: every shape is a handful of boxes and pyramids sent straight to
// the rasterizer each frame, posed by the sim's state. No mesh files.
//
// A "frame" here is a position and a heading: (x, y, z, h), forward (sin h, cos h), right (cos h, -sin h).
// Local coordinates: lx to the right, ly up, lz forward.

import { EMIT, CULL, DOOR, NOFOG, NOLAMP } from './raster.js';

// The box's 6 faces as corner quads, each wound so (b - a) × (c - a) points outward. Corners: bit 0 = +x,
// bit 1 = +y, bit 2 = +z. The winding is checked once below rather than trusted.
const QUADS = [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]];
(function fixWinding() {
    const c = (i) => [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    for (const q of QUADS) {
        const [a, b, d] = [c(q[0]), c(q[1]), c(q[2])];
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const m = [0, 1, 2, 3].map((k) => c(q[k])).reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]);
        if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) q.reverse();
    }
})();

const CX = new Float32Array(8), CY = new Float32Array(8), CZ = new Float32Array(8);

/**
 * A box: centre (x, y, z) in world, half sizes (w, hgt, d) along local right, up, forward, heading h,
 * pitch p (nose up, about local x) and roll q (about local z). Colour 0..1.
 */
export function box(R, x, y, z, w, hgt, d, h, col, flags = 0, p = 0, q = 0) {
    const ch = Math.cos(h), sh = Math.sin(h), cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q);
    for (let i = 0; i < 8; i++) {
        let lx = (i & 1) ? w : -w, ly = (i & 2) ? hgt : -hgt, lz = (i & 4) ? d : -d;
        // roll about z, then pitch about x
        const rx = lx * cq - ly * sq, ry = lx * sq + ly * cq;
        lx = rx; ly = ry;
        const py = ly * cp + lz * sp, pz = -ly * sp + lz * cp;
        ly = py; lz = pz;
        CX[i] = x + lx * ch + lz * sh;
        CY[i] = y + ly;
        CZ[i] = z - lx * sh + lz * ch;
    }
    const r = col[0], g = col[1], b = col[2], f = flags | CULL;
    for (let k = 0; k < 6; k++) {
        const Q = QUADS[k];
        const a = Q[0], bb = Q[1], c = Q[2], d2 = Q[3];
        R.tri(CX[a], CY[a], CZ[a], CX[bb], CY[bb], CZ[bb], CX[c], CY[c], CZ[c], r, g, b, f);
        R.tri(CX[a], CY[a], CZ[a], CX[c], CY[c], CZ[c], CX[d2], CY[d2], CZ[d2], r, g, b, f);
    }
}

/** A pyramid / cone with n sides: base centre (x, y, z), radius rad, height hgt. */
export function cone(R, x, y, z, rad, hgt, n, col, flags = 0, rot = 0) {
    const tx = x, ty = y + hgt, tz = z;
    for (let i = 0; i < n; i++) {
        const a0 = rot + (i / n) * Math.PI * 2, a1 = rot + ((i + 1) / n) * Math.PI * 2;
        const x0 = x + Math.cos(a0) * rad, z0 = z + Math.sin(a0) * rad, x1 = x + Math.cos(a1) * rad, z1 = z + Math.sin(a1) * rad;
        R.tri(x0, y, z0, x1, y, z1, tx, ty, tz, col[0], col[1], col[2], flags);
    }
}

/** A flat quad from four world points (two triangles). */
export function quad(R, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, col, flags = 0) {
    R.tri(ax, ay, az, bx, by, bz, cx, cy, cz, col[0], col[1], col[2], flags);
    R.tri(ax, ay, az, cx, cy, cz, dx, dy, dz, col[0], col[1], col[2], flags);
}

/** An upright billboard rectangle facing heading h (for windows, signs, glows). */
export function panel(R, x, y, z, w, hgt, h, col, flags = 0) {
    const ch = Math.cos(h), sh = Math.sin(h);
    const ax = x - w * ch, az = z + w * sh, bx = x + w * ch, bz = z - w * sh;
    quad(R, ax, y - hgt, az, bx, y - hgt, bz, bx, y + hgt, bz, ax, y + hgt, az, col, flags);
}

/** World position of a local point in a frame. */
export function at(F, lx, ly, lz) {
    const ch = Math.cos(F.h), sh = Math.sin(F.h);
    return [F.x + lx * ch + lz * sh, F.y + ly, F.z - lx * sh + lz * ch];
}

/** A box placed by local coordinates in a frame. */
export function lbox(R, F, lx, ly, lz, w, hgt, d, col, flags = 0, dh = 0, p = 0, q = 0) {
    const [x, y, z] = at(F, lx, ly, lz);
    box(R, x, y, z, w, hgt, d, F.h + dh, col, flags, p, q);
}

// ------------------------------------------------------------------ the courier's car
const PAINT = [0.32, 0.45, 0.44], RUST = [0.42, 0.27, 0.18], DARK = [0.07, 0.07, 0.08], GLASS = [0.12, 0.16, 0.2];
const STEEL = [0.32, 0.32, 0.34], TYRE = [0.05, 0.05, 0.05];

/** The station wagon with its roof gun. F: frame of the car on the road; tur: turret angle; t: time. */
export function car(R, F, tur, t, { flash = 0, lamps = true, brake = false, cargo = 0, steer = 0 } = {}) {
    const bob = Math.sin(t * 13) * 0.015;
    // body
    lbox(R, F, 0, 0.62 + bob, 0, 0.95, 0.32, 2.2, PAINT);
    lbox(R, F, 0, 0.5 + bob, 2.05, 0.92, 0.2, 0.25, RUST);                  // nose
    lbox(R, F, 0, 0.5 + bob, -2.15, 0.93, 0.22, 0.12, RUST);               // tail
    lbox(R, F, 0, 1.18 + bob, -0.35, 0.86, 0.26, 1.45, PAINT);             // cabin
    lbox(R, F, 0, 1.2 + bob, 0.95, 0.8, 0.22, 0.12, GLASS, 0, 0, -0.5);    // windscreen
    lbox(R, F, 0.87, 1.2 + bob, -0.35, 0.02, 0.18, 1.2, GLASS);
    lbox(R, F, -0.87, 1.2 + bob, -0.35, 0.02, 0.18, 1.2, GLASS);
    // plates bolted on the doors, and a ram bar
    lbox(R, F, 0.97, 0.62 + bob, 0.3, 0.03, 0.22, 0.7, RUST);
    lbox(R, F, -0.97, 0.62 + bob, -0.6, 0.03, 0.22, 0.6, RUST);
    lbox(R, F, 0, 0.42, 2.36, 1.0, 0.1, 0.08, STEEL);
    // wheels
    for (const [wx, wz] of [[0.92, 1.35], [-0.92, 1.35], [0.92, -1.4], [-0.92, -1.4]]) {
        lbox(R, F, wx, 0.36, wz, 0.14, 0.34, 0.34, TYRE, 0, wz > 0 ? steer * 0.35 : 0);
    }
    // roof rack and crates
    lbox(R, F, 0, 1.47 + bob, -0.8, 0.8, 0.03, 0.7, DARK);
    for (let i = 0; i < Math.min(3, cargo); i++) lbox(R, F, -0.45 + i * 0.45, 1.67 + bob, -1.05, 0.2, 0.17, 0.22, [0.5, 0.38, 0.2]);
    // the gun: a ring, a box and a barrel, turned by tur
    lbox(R, F, 0, 1.55 + bob, 0.05, 0.32, 0.08, 0.32, DARK);
    const G = { x: 0, y: 0, z: 0, h: F.h + tur };
    [G.x, G.y, G.z] = at(F, 0, 1.75 + bob, 0.05);
    lbox(R, G, 0, 0, 0, 0.28, 0.14, 0.34, STEEL);
    lbox(R, G, 0, 0.02, 0.9, 0.05, 0.05, 0.62, DARK);
    lbox(R, G, 0.16, 0.12, -0.05, 0.05, 0.08, 0.12, [0.6, 0.5, 0.3], EMIT);  // sight lamp
    if (flash > 0) {
        const [mx, my, mz] = at(G, 0, 0.02, 1.62);
        box(R, mx, my, mz, 0.16 * flash, 0.16 * flash, 0.3 * flash, G.h, [1, 0.85, 0.5], EMIT | NOFOG);
    }
    // lamps
    const lc = lamps ? [1, 0.93, 0.7] : [0.2, 0.2, 0.18];
    lbox(R, F, 0.62, 0.66 + bob, 2.31, 0.16, 0.08, 0.02, lc, EMIT);
    lbox(R, F, -0.62, 0.66 + bob, 2.31, 0.16, 0.08, 0.02, lc, EMIT);
    const tl = brake ? [1, 0.15, 0.1] : [0.55, 0.06, 0.05];
    lbox(R, F, 0.7, 0.66 + bob, -2.28, 0.14, 0.06, 0.02, tl, EMIT);
    lbox(R, F, -0.7, 0.66 + bob, -2.28, 0.14, 0.06, 0.02, tl, EMIT);
    return G;
}

// ------------------------------------------------------------------ the cockpit (first-person camera)
/** Where the driver's eyes are, in the car's frame: the left seat, under the roof. */
export const EYE = { x: -0.36, y: 1.3, z: 0.12 };

/**
 * The inside of the car around the driver: the hood through the windscreen, the dashboard with its two
 * gauges and Ivy's radio light, the pillars, the roof, the mirror and a steering wheel that turns with
 * the steering. Drawn instead of the car body when the camera is in the driver's seat.
 *
 * The cabin is self-lit (EMIT) at a level that follows the light outside, `lit`, so it reads as a dark
 * frame round the picture by day and night alike; only the hood outside the glass takes the world's light.
 */
export function cockpit(R, F, t, { steer = 0, speed = 0, fuel = 1, bob = 0, lit = 0.5, flash = 0, call = false } = {}) {
    const E = EMIT | NOFOG;
    const k = 0.35 + lit * 0.65 + flash * 0.5;
    const c = (r, g, b) => [r * k, g * k, b * k];
    const dash = c(0.1, 0.095, 0.09), trim = c(0.16, 0.15, 0.14), wheel = c(0.13, 0.12, 0.115), roof = c(0.075, 0.07, 0.068);
    // the hood, seen over the dash, and a wiper resting on it
    lbox(R, F, 0, 0.84 + bob, 1.7, 0.95, 0.08, 0.6, PAINT, NOLAMP);
    lbox(R, F, -0.2, 0.93 + bob, 1.14, 0.5, 0.01, 0.015, DARK, NOLAMP, 0.1);
    // the dashboard, its lip, and the door tops either side
    lbox(R, F, 0, 0.92 + bob, 0.86, 0.9, 0.08, 0.2, dash, E);
    lbox(R, F, 0, 1.0 + bob, 0.7, 0.9, 0.012, 0.04, trim, E);
    lbox(R, F, -0.88, 1.02 + bob, 0.15, 0.06, 0.08, 0.8, trim, E);
    lbox(R, F, 0.88, 1.02 + bob, 0.15, 0.06, 0.08, 0.8, trim, E);
    // the A-pillars lean back to the roof; the roof itself, closed over the driver's head
    lbox(R, F, -0.86, 1.25 + bob, 0.8, 0.06, 0.24, 0.05, roof, E, 0, 0.62);
    lbox(R, F, 0.86, 1.25 + bob, 0.8, 0.06, 0.24, 0.05, roof, E, 0, 0.62);
    lbox(R, F, 0, 1.8 + bob, 0.62, 1.0, 0.32, 0.1, roof, E);
    lbox(R, F, 0, 1.49 + bob, 0.6, 0.9, 0.012, 0.1, trim, E);
    // the mirror: a dark frame and a strip of grey glass
    lbox(R, F, 0.06, 1.4 + bob, 0.66, 0.09, 0.026, 0.01, trim, E);
    lbox(R, F, 0.06, 1.4 + bob, 0.648, 0.08, 0.018, 0.003, c(0.2, 0.23, 0.26), E);
    // the gauges in their housing: speed and fuel, warm and dim, with needles
    lbox(R, F, EYE.x, 1.06 + bob, 0.76, 0.14, 0.05, 0.06, dash, E);
    const gy = 1.055 + bob, gz = 0.695;
    for (const [gx, v, low] of [[-0.42, Math.min(1, speed / 40), false], [-0.3, fuel, fuel < 0.2]]) {
        const warn = low && Math.sin(t * 7) > 0;
        lbox(R, F, gx, gy, gz, 0.036, 0.026, 0.004, warn ? [0.7, 0.16, 0.08] : [0.34, 0.22, 0.08], E);
        const a = Math.PI * (0.88 - v * 0.76);
        const [x0, y0, z0] = at(F, gx, gy - 0.02, gz - 0.006);
        const [x1, y1, z1] = at(F, gx + Math.cos(a) * 0.03, gy - 0.02 + Math.sin(a) * 0.038, gz - 0.006);
        R.line(x0, y0, z0, x1, y1, z1, 255, 96, 64, 1);
    }
    // Ivy's radio in the middle of the dash: a slow teal pulse, or blinking amber while she waits on 104.1
    const blink = call && Math.sin(t * 9) > 0;
    lbox(R, F, 0.0, 0.975 + bob, 0.655, 0.05, 0.012, 0.004, blink ? [0.85, 0.5, 0.1] : [0.06, 0.3 + Math.sin(t * 2.2) * 0.1, 0.28], E);
    // the wheel: a ring of eight short bars, a spoke and a column, all turned by the steering
    const cx = EYE.x, cy = 0.97 + bob, cz = 0.58, r = 0.17, rot = -steer * 1.1;
    for (let i = 0; i < 8; i++) {
        const th = rot + (i / 8) * Math.PI * 2;
        lbox(R, F, cx + Math.cos(th) * r, cy + Math.sin(th) * r, cz, 0.074, 0.016, 0.016, wheel, E, 0, 0, th + Math.PI / 2);
    }
    lbox(R, F, cx, cy, cz + 0.01, r, 0.018, 0.012, wheel, E, 0, 0, rot);
    lbox(R, F, cx, cy, cz - 0.004, 0.035, 0.035, 0.01, trim, E, 0, 0, rot);
}

/** Where the muzzle is, for tracers. */
export function muzzle(F, tur) {
    const G = { x: 0, y: 0, z: 0, h: F.h + tur };
    [G.x, G.y, G.z] = at(F, 0, 1.75, 0.05);
    return at(G, 0, 0.02, 1.6);
}

// ------------------------------------------------------------------ the dead and the rest
const SKIN = [0.36, 0.38, 0.33], RAGS = [0.2, 0.19, 0.17], RAGS2 = [0.16, 0.17, 0.2];

/** A walking corpse. F faces where it walks; ph animates; kind: shambler, runner or brute. */
export function corpse(R, F, ph, kind, hurt = 0) {
    const big = kind === 'brute' ? 1.65 : 1;
    const lean = kind === 'runner' ? 0.45 : kind === 'brute' ? 0.15 : 0.25;
    const sp = kind === 'runner' ? 9 : kind === 'brute' ? 2.2 : 3.2;
    const sw = Math.sin(ph * sp), sw2 = Math.sin(ph * sp + Math.PI);
    const s = big;
    const cloth = (Math.floor(ph * 10) & 1) ? RAGS : RAGS2;
    const skin = hurt > 0 ? [0.8, 0.3, 0.25] : SKIN;
    // legs
    lbox(R, F, 0.13 * s, 0.42 * s, 0, 0.08 * s, 0.42 * s, 0.08 * s, cloth, 0, 0, sw * 0.5);
    lbox(R, F, -0.13 * s, 0.42 * s, 0, 0.08 * s, 0.42 * s, 0.08 * s, cloth, 0, 0, sw2 * 0.5);
    // torso, leaning
    lbox(R, F, 0, 1.12 * s, lean * 0.3 * s, 0.24 * s, 0.32 * s, 0.13 * s, cloth, 0, 0, lean);
    // arms reaching forward
    const reach = kind === 'runner' ? 0.4 : 1.2;
    lbox(R, F, 0.3 * s, 1.25 * s, 0.25 * s + lean * 0.3, 0.06 * s, 0.06 * s, 0.32 * s, skin, 0, 0.1, reach * 0.4 + sw * 0.25);
    lbox(R, F, -0.3 * s, 1.25 * s, 0.25 * s + lean * 0.3, 0.06 * s, 0.06 * s, 0.32 * s, skin, 0, -0.1, reach * 0.4 + sw2 * 0.25);
    // head, lolling
    lbox(R, F, Math.sin(ph * 1.3) * 0.04 * s, 1.58 * s, lean * 0.55 * s, 0.13 * s, 0.14 * s, 0.13 * s, skin, 0, Math.sin(ph) * 0.3, lean * 0.5, Math.sin(ph * 0.7) * 0.3);
    // eyes, faint
    const [ex, ey, ez] = at(F, 0, 1.6 * s, lean * 0.55 * s + 0.14 * s);
    R.dot(ex, ey, ez, 0.06, 160, 170, 120, 0.6);
}

/** A wraith: a tall pale shape that flickers and is only half there. */
export function wraith(R, F, ph) {
    const fl = 0.75 + Math.sin(ph * 17) * 0.15 + Math.sin(ph * 5.3) * 0.1;
    const c = [0.55 * fl, 0.65 * fl, 0.75 * fl];
    const f = EMIT | DOOR;
    const sway = Math.sin(ph * 2) * 0.2;
    lbox(R, F, 0, 1.0, 0, 0.32, 0.65, 0.12, c, f, 0, 0, sway);
    lbox(R, F, 0, 2.0, 0.05, 0.16, 0.2, 0.14, c, f, 0, 0, sway * 1.5);
    lbox(R, F, 0.45, 1.5, 0.25, 0.05, 0.05, 0.45, c, f, 0.3, 0.2);
    lbox(R, F, -0.45, 1.5, 0.25, 0.05, 0.05, 0.45, c, f, -0.3, 0.2);
    // the trailing hem
    lbox(R, F, 0, 0.25, -0.2, 0.25, 0.25, 0.3, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], f, 0, -0.3);
    const [ex, ey, ez] = at(F, 0, 2.05, 0.2);
    R.dot(ex, ey, ez, 0.12, 220, 240, 255, 0.9);
}

/** A drone: a body, four rotors, one red eye. */
export function drone(R, F, ph) {
    lbox(R, F, 0, 0, 0, 0.32, 0.1, 0.4, [0.14, 0.15, 0.17]);
    for (const [x, z] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
        lbox(R, F, x * 0.8, 0.05, z * 0.8, 0.12, 0.03, 0.12, [0.1, 0.1, 0.1]);
        lbox(R, F, x * 0.8, 0.1, z * 0.8, 0.28, 0.01, 0.04, [0.3, 0.3, 0.32], 0, ph * 40 + x);
    }
    lbox(R, F, 0, -0.02, 0.4, 0.07, 0.05, 0.03, [1, 0.12, 0.08], EMIT);
    const [ex, ey, ez] = at(F, 0, -0.02, 0.45);
    R.dot(ex, ey, ez, 0.35, 255, 40, 30, 0.6 + Math.sin(ph * 9) * 0.3);
}

/** A sentinel: a tall three-legged machine with a lamp for a head. */
export function sentinel(R, F, ph) {
    const M = [0.12, 0.13, 0.15], c = 0.5 + Math.sin(ph * 3) * 0.4;
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.3;
        lbox(R, F, Math.cos(a) * 0.9, 1.4, Math.sin(a) * 0.9, 0.12, 1.45, 0.12, M, 0, -a, 0, 0);
    }
    lbox(R, F, 0, 3.0, 0, 0.9, 0.45, 0.9, M);
    lbox(R, F, 0, 3.0, 0.92, 0.5, 0.12, 0.03, [1, 0.2 * c, 0.1], EMIT);
    lbox(R, F, 0, 3.7, 0, 0.08, 0.4, 0.08, M);
    const [ex, ey, ez] = at(F, 0, 3.0, 1.0);
    R.dot(ex, ey, ez, 0.8, 255, 50, 30, 0.5 * c);
}

/** The heart of the Choir: a slow turning crystal of cyan light, and its rings. */
export function heart(R, x, y, z, ph, hp) {
    const pulse = 0.75 + Math.sin(ph * 4) * 0.25, life = Math.max(0.2, hp);
    const c = [0.3 * pulse, 0.95 * pulse * life, 1 * pulse * life];
    const n = 6, rad = 3.2, hgt = 4.2;
    for (let i = 0; i < n; i++) {
        const a0 = ph * 0.4 + (i / n) * Math.PI * 2, a1 = ph * 0.4 + ((i + 1) / n) * Math.PI * 2;
        const x0 = x + Math.cos(a0) * rad, z0 = z + Math.sin(a0) * rad, x1 = x + Math.cos(a1) * rad, z1 = z + Math.sin(a1) * rad;
        const k = (i & 1) ? 0.75 : 1;
        R.tri(x0, y, z0, x1, y, z1, x, y + hgt, z, c[0] * k, c[1] * k, c[2] * k, EMIT);
        R.tri(x1, y, z1, x0, y, z0, x, y - hgt, z, c[0] * k * 0.7, c[1] * k * 0.7, c[2] * k * 0.7, EMIT);
    }
    for (let r = 0; r < 2; r++) {
        const rr = 5 + r * 1.6, yy = y + Math.sin(ph * 1.3 + r) * 1.2;
        for (let i = 0; i < 16; i++) {
            const a = ph * (r ? -0.8 : 0.6) + (i / 16) * Math.PI * 2;
            if (i % 2) box(R, x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, 0.25, 0.08, 0.5, -a, [0.2, 0.6 * life, 0.7 * life], EMIT);
        }
    }
}

/** Something to pick up: a jerry can, an ammo tin or a scrap bundle, turning slowly, with a glint. */
export function pickup(R, x, y, z, kind, t) {
    const h = t * 1.5, bob = Math.sin(t * 3) * 0.12;
    const yy = y + 0.6 + bob;
    if (kind === 'fuel') {
        box(R, x, yy, z, 0.28, 0.36, 0.14, h, [0.7, 0.12, 0.08]);
        box(R, x, yy + 0.42, z, 0.06, 0.06, 0.06, h, [0.2, 0.2, 0.2]);
    } else if (kind === 'ammo') {
        box(R, x, yy, z, 0.36, 0.2, 0.22, h, [0.28, 0.34, 0.18]);
        box(R, x, yy + 0.22, z, 0.12, 0.03, 0.05, h, [0.15, 0.15, 0.15]);
    } else {
        box(R, x, yy, z, 0.3, 0.18, 0.3, h, [0.48, 0.44, 0.38]);
        box(R, x, yy + 0.2, z, 0.18, 0.05, 0.36, h + 0.7, [0.6, 0.5, 0.3]);
    }
    const g = kind === 'fuel' ? [255, 120, 80] : kind === 'ammo' ? [200, 255, 120] : [255, 220, 140];
    R.dot(x, yy + 0.5, z, 0.5, g[0], g[1], g[2], 0.35 + Math.sin(t * 6) * 0.2);
}

/** A dead car or a barricade across a lane. */
export function wreck(R, F, kind, seed) {
    if (kind === 'barricade') {
        const c = [0.5, 0.4, 0.22];
        lbox(R, F, 0, 0.5, 0, 1.6, 0.12, 0.12, c, 0, 0, 0, 0.2);
        lbox(R, F, 0, 0.5, 0, 1.6, 0.12, 0.12, [0.6, 0.6, 0.55], 0, 0, 0, -0.2);
        lbox(R, F, 1.3, 0.35, 0, 0.1, 0.35, 0.4, c);
        lbox(R, F, -1.3, 0.35, 0, 0.1, 0.35, 0.4, c);
        lbox(R, F, 0.9, 0.95, 0, 0.08, 0.08, 0.04, [1, 0.45, 0.1], EMIT);
        return;
    }
    const tones = [[0.3, 0.2, 0.15], [0.22, 0.24, 0.26], [0.35, 0.3, 0.22], [0.18, 0.2, 0.18]];
    const c = tones[seed & 3];
    lbox(R, F, 0, 0.42, 0, 0.9, 0.3, 2.1, c, 0, 0, 0, (seed & 4) ? 0.08 : -0.05);
    lbox(R, F, 0, 0.95, -0.3, 0.82, 0.25, 1.1, c);
    lbox(R, F, 0, 0.95, 0.75, 0.75, 0.2, 0.05, [0.05, 0.05, 0.06]);
    lbox(R, F, 0.9, 0.2, 1.3, 0.12, 0.2, 0.25, TYRE);
    lbox(R, F, -0.9, 0.2, -1.3, 0.12, 0.2, 0.25, TYRE);
}

export { EMIT, CULL, DOOR, NOFOG, NOLAMP };

// ------------------------------------------------------------------ the road's own trouble
const WOOD = [0.34, 0.25, 0.16], WOOD2 = [0.27, 0.2, 0.13], MESH = [0.42, 0.43, 0.44], TIN = [0.4, 0.26, 0.17];

/**
 * A gate across the road at frame F (its centre line), hinged at the tarmac's edges with a fence out to
 * the ditch either side. open 0 (shut) .. 1 (swung right back, away from the car); burst: rammed, so the
 * leaves hang crooked. kind: wood, mesh (chain-link) or tin.
 */
export function roadGate(R, F, kind, open, burst, n) {
    const H = 5.5, half = 5.5;
    const col = kind === 'wood' ? WOOD : kind === 'mesh' ? MESH : TIN;
    // posts and fence out to the ditch
    for (const sd of [-1, 1]) {
        lbox(R, F, sd * H, 1.05, 0, 0.16, 1.05, 0.16, kind === 'wood' ? WOOD2 : STEEL);
        for (let d = H + 2.7; d <= 13.6; d += 2.7) lbox(R, F, sd * d, 0.8, 0, 0.07, 0.8, 0.07, kind === 'wood' ? WOOD2 : STEEL);
        for (const y of kind === 'mesh' ? [1.5, 0.2] : [1.35, 0.75, 0.2]) lbox(R, F, sd * (H + 4.05), y, 0, 4.05, 0.04, 0.04, kind === 'wood' ? WOOD : STEEL);
        if (kind === 'mesh') for (let d = H + 0.5; d < 13.5; d += 0.9) {
            const [ax, ay, az] = at(F, sd * d, 0.2, 0), [bx, by, bz] = at(F, sd * (d + 0.9), 1.5, 0);
            R.line(ax, ay, az, bx, by, bz, 110, 112, 115, 0.8);
        }
    }
    // the two leaves: the right one hinged at +H swinging its free end forward, the left one mirrored
    const th = Math.min(1, open) * 1.45 + (burst ? 0.25 : 0);
    for (const sd of [-1, 1]) {
        const [hx, hy, hz] = at(F, sd * H, 0, 0);
        const L = { x: hx, y: hy, z: hz, h: F.h + sd * th };
        const mid = -sd * half / 2;
        const droop = burst ? sd * 0.12 : 0;
        if (kind === 'wood') {
            for (const y of [0.35, 0.85, 1.35]) lbox(R, L, mid, y - Math.abs(droop) * 2, 0, half / 2, 0.09, 0.05, WOOD, 0, 0, 0, droop);
            lbox(R, L, -sd * (half - 0.15), 0.85, 0, 0.08, 0.65, 0.06, WOOD2);
            lbox(R, L, mid, 0.85, 0, half / 2 + 0.1, 0.06, 0.04, WOOD2, 0, 0, 0, sd * 0.2);
        } else if (kind === 'mesh') {
            lbox(R, L, mid, 1.55, 0, half / 2, 0.04, 0.04, MESH, 0, 0, 0, droop);
            lbox(R, L, mid, 0.15, 0, half / 2, 0.04, 0.04, MESH, 0, 0, 0, droop);
            lbox(R, L, -sd * (half - 0.05), 0.85, 0, 0.04, 0.7, 0.04, MESH);
            for (let k = 0; k <= 10; k++) {
                const x0 = -sd * k * half / 10, x1 = -sd * Math.min(half, (k + 1) * half / 10);
                const [ax, ay, az] = at(L, x0, 0.15, 0), [bx, by, bz] = at(L, x1, 1.55, 0);
                R.line(ax, ay, az, bx, by, bz, 120, 122, 126, 0.75);
                const [cx, cy, cz] = at(L, x1, 0.15, 0), [dx, dy, dz] = at(L, x0, 1.55, 0);
                R.line(cx, cy, cz, dx, dy, dz, 120, 122, 126, 0.75);
            }
            if (sd === 1) { const [sx, sy, sz] = at(L, -half * 0.5, 1.0, -0.05); panel(R, sx, sy, sz, 0.5, 0.22, L.h, [0.55, 0.12, 0.08]); }
        } else {
            lbox(R, L, mid, 0.85, 0, half / 2, 0.68, 0.03, TIN, 0, 0, 0, droop);
            for (let k = 1; k < 8; k++) {
                const [ax, ay, az] = at(L, -sd * k * half / 8, 0.2, -0.04), [bx, by, bz] = at(L, -sd * k * half / 8, 1.5, -0.04);
                R.line(ax, ay, az, bx, by, bz, 70, 45, 30, 0.7);
            }
        }
    }
    // a chain and padlock while it is shut
    if (open < 0.05) { const [cx, cy, cz] = at(F, 0, 0.9, -0.05); box(R, cx, cy, cz, 0.08, 0.1, 0.04, F.h, [0.55, 0.5, 0.3]); }
}

/** A pothole: a ragged dark hole in the tarmac with a lighter broken rim, a puddle in the rain. */
export function hole(R, F, r, n, wet) {
    // A pale broken lip, a dark pit (a sky-lit puddle in rain), and a few chunks of asphalt kicked up
    // around it: flat on the road it would be a sliver from the chase camera, the chunks catch the light.
    const N = 7, rim = [0.42, 0.4, 0.37], pit = wet ? [0.22, 0.27, 0.32] : [0.02, 0.02, 0.025];
    const pts = [];
    for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, k = 0.75 + ((n >> (i * 2)) & 3) * 0.12;
        pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k * 1.25]);
    }
    const [cx, cy, cz] = at(F, 0, 0.03, 0);
    for (const [col, sc, up, fl] of [[rim, 1.35, 0.03, 0], [pit, 1, 0.06, wet ? EMIT : 0]]) {
        for (let i = 0; i < N; i++) {
            const [ax, , az] = at(F, pts[i][0] * sc, 0, pts[i][1] * sc), [bx, , bz] = at(F, pts[(i + 1) % N][0] * sc, 0, pts[(i + 1) % N][1] * sc);
            R.tri(cx, cy - 0.03 + up, cz, bx, cy - 0.03 + up, bz, ax, cy - 0.03 + up, az, col[0], col[1], col[2], fl);
        }
    }
    for (let i = 0; i < N; i += 2) {
        const [px, pz] = pts[i], k = 1.5 + ((n >> i) & 1) * 0.25, w = 0.22 * r;
        const tx = -pz, tz = px, tl = Math.hypot(tx, tz) || 1;
        const [ax, ay, az] = at(F, px * k + (tx / tl) * w, 0.02, pz * k + (tz / tl) * w);
        const [bx, by, bz] = at(F, px * k - (tx / tl) * w, 0.02, pz * k - (tz / tl) * w);
        const [hx, hy, hz] = at(F, px * (k - 0.2), 0.22, pz * (k - 0.2));
        R.tri(ax, ay, az, bx, by, bz, hx, hy, hz, 0.3, 0.29, 0.27, 0);
    }
}
