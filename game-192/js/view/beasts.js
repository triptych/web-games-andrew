// Everything that walks: the Stowaway and its kin (pale masks on dark limbs), Bosun the cat, and Six the repair bot.
// Bodies are merged shapes; legs are two-bone chains solved every frame so feet stay on the floor.

import { THREE, Build, paint } from './kit.js';

const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
const segGeo = (() => { const B = new Build(); B.add(new THREE.CylinderGeometry(0.55, 1, 1, 7).toNonIndexed(), 0, 0.5, 0, 1, 1, 1, 0xffffff); B.ball(0, 0, 0, 1.05, 0xffffff, 0, 0.12); return B; })();
function limb(mat, color) { const g = segGeo.done(), c = new THREE.Color(color), a = g.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); return new THREE.Mesh(g, mat); }
function place(m, ax, ay, az, bx, by, bz, r) { DIR.set(bx - ax, by - ay, bz - az); const l = DIR.length() || 0.001; m.position.set(ax, ay, az); m.quaternion.setFromUnitVectors(UP, DIR.multiplyScalar(1 / l)); m.scale.set(r, l, r); }

const KIT = {
    stow:  { s: 1.0, len: 0.7, girth: 0.29, legs: 6, reach: 1.12, neck: 0.66, mask: 0.31, body: 0x1c1629, bone: 0xf4ede0, glow: 0xb48cff, r: 0.062, ribs: 5, tail: 6 },
    skit:  { s: 0.52, len: 0.42, girth: 0.3, legs: 6, reach: 0.72, neck: 0.22, mask: 0.24, body: 0x2a2030, bone: 0xf0dcd0, glow: 0xff7a90, r: 0.06, ribs: 2, tail: 2 },
    shade: { s: 0.95, len: 0.7, girth: 0.2, legs: 4, reach: 1.05, neck: 0.95, mask: 0.21, body: 0x203848, bone: 0xc8f0ff, glow: 0x70d8ff, r: 0.05, ribs: 5, tail: 8 },
    drool: { s: 0.98, len: 0.55, girth: 0.46, legs: 4, reach: 0.78, neck: 0.42, mask: 0.24, body: 0x2c3022, bone: 0xe8e4b0, glow: 0xc8f040, r: 0.085, ribs: 3, tail: 2, sac: true },
    ram:   { s: 1.22, len: 0.8, girth: 0.46, legs: 4, reach: 0.82, neck: 0.36, mask: 0.4, body: 0x2c2422, bone: 0xe8d8b8, glow: 0xff9040, r: 0.12, ribs: 4, tail: 1, shield: true },
    queen: { s: 1.22, len: 0.95, girth: 0.38, legs: 6, reach: 1.02, neck: 0.72, mask: 0.29, body: 0x2a1622, bone: 0xfff2e2, glow: 0xff4a60, r: 0.078, ribs: 6, tail: 7, crown: true, sac: true },
};
const RESIST = { heat: 0xff7a30, shot: 0xb8c0cc, shock: 0x60b0ff, crush: 0xb08850 };

export class Beast {
    constructor(kind, resist = []) {
        const K = this.K = KIT[kind]; this.kind = kind; this.mat = paint(1, kind === 'shade' ? 1 : 0);
        const g = this.g = new THREE.Group(), inner = this.inner = new THREE.Group(); g.add(inner); inner.scale.setScalar(K.s);
        const hip = this.hip = K.reach * 0.86, B = new Build(), n = 7;
        for (let i = 0; i < n; i++) { const t = i / (n - 1), x = (t - 0.5) * K.len * 1.5; B.ball(x, Math.sin(t * Math.PI) * 0.2, 0, K.girth * (0.72 + 0.6 * Math.sin(t * 2.5 + 0.7)), K.body, 0, 0.92, 0.8); }
        for (let i = 0; i < K.ribs; i++) { const x = (i / Math.max(1, K.ribs - 1) - 0.5) * K.len; B.ring(x, 0.02, 0, K.girth * 1.0, 0.02, 0x6a5f78, 0.0, 0.16, Math.PI / 2, 0); B.cone(x, K.girth * 1.05 + 0.1, 0, 0.055, 0.3, resist.length ? RESIST[resist[0]] : K.bone, resist.length ? 0.35 : 0.04, 0, 0, 0.5); }
        if (K.sac) { B.ball(-K.len * 0.62, 0.12, 0, K.girth * 1.12, K.glow, 0.55, 0.9, 0.9); for (let i = 0; i < 6; i++) B.ball(-K.len * 0.62 + Math.cos(i) * 0.25, 0.12 + Math.sin(i * 2) * 0.22, K.girth * 0.8, 0.07, 0xffffff, 0.5); }
        this.body = B.mesh(this.mat); inner.add(this.body);
        // tail: ribbons of beads
        this.tail = []; for (let i = 0; i < K.tail; i++) { const m = new Build().ball(0, 0, 0, K.girth * 0.46 * (1 - i / (K.tail + 1.5)), K.body).mesh(this.mat); inner.add(m); this.tail.push(m); }
        // neck and mask
        this.neck = [0, 1, 2, 3].map((i) => { const m = new Build().ball(0, 0, 0, K.girth * (0.6 - i * 0.07), K.body).mesh(this.mat); inner.add(m); return m; });
        const H = new Build(), r = K.mask;
        H.ball(0, 0, -r * 0.35, r * 0.95, K.body, 0, 1.15, 0.9); H.ball(0, -r * 0.1, 0.02, r * 0.86, K.bone, 0.3, 1.72, 0.46);
        for (const s of [-1, 1]) { H.ball(s * r * 0.36, r * 0.3, r * 0.34, r * 0.3, 0x050308, 0, 1.5, 0.42, s * 0.5); H.ball(s * r * 0.36, r * 0.22, r * 0.47, r * 0.055, K.glow, 3.2); }
        H.box(0, -r * 0.82, r * 0.36, r * 0.1, r * 0.78, 0.04, 0x050308, 0, 0.2, 0, 0.04); for (const k of [-1, 1]) H.box(k * r * 0.14, -r * 0.82, r * 0.37, r * 0.2, r * 0.035, 0.03, 0x050308, 0, 0.2); H.box(-r * 0.34, r * 0.82, r * 0.38, r * 0.05, r * 0.6, 0.02, 0x08060c, 0, 0, 0, -0.5);
        if (K.shield) { H.ball(0, r * 0.25, r * 0.1, r * 1.28, K.bone, 0.1, 1.05, 0.42); for (const s of [-1, 1]) H.cone(s * r * 1.05, r * 0.85, r * 0.2, r * 0.3, r * 1.1, 0xc8a878, 0, 0.5, 0, -s * 0.9); }
        if (K.crown) for (let i = -3; i < 4; i++) H.cone(i * r * 0.32, r * 1.55 - Math.abs(i) * r * 0.16, -r * 0.1, r * 0.1, r * 1.3, K.bone, 0.15, -0.2, 0, -i * 0.24);
        this.head = H.mesh(this.mat); inner.add(this.head);
        this.legs = []; const pairs = K.legs / 2;
        for (let i = 0; i < K.legs; i++) { const p = Math.floor(i / 2), s = i % 2 ? 1 : -1; this.legs.push({ a: limb(this.mat, K.body), b: limb(this.mat, K.body), c: limb(this.mat, 0x4a3f58), x: (pairs === 1 ? 0 : (p / (pairs - 1) - 0.5)) * K.len * 1.15, s, ph: (p * 0.5 + (s > 0 ? 0.5 : 0)) % 1, bend: p < pairs / 2 ? -1 : 1 }); const L = this.legs[i]; inner.add(L.a, L.b, L.c); }
        this.t = Math.random() * 9; this.walk = 0; this.gait = 0; this.face = 1; this.turn = 0; this.lunge = 0; this.hit = 0; this.still = 0; this.wake = 0;
    }
    /** speed: world units a second along the ground; 0 = standing. */
    update(dt, speed) {
        const K = this.K, frozen = this.still > 0; if (!frozen) this.t += dt;
        const go = Math.min(1, Math.abs(speed) / 2); this.gait += (go - this.gait) * Math.min(1, dt * 10); this.walk += frozen ? 0 : Math.abs(speed) * dt / (K.reach * K.s * 1.25);
        this.turn += ((this.face > 0 ? 0 : 1) - this.turn) * Math.min(1, dt * 9); this.inner.rotation.y = this.turn * Math.PI;
        this.lunge = Math.max(0, this.lunge - dt * 2.8); this.hit = Math.max(0, this.hit - dt * 5); this.mat.uniforms.uHit.value = this.hit; this.wake = Math.min(1, this.wake + dt * 2.5); this.inner.scale.setScalar(K.s * (0.2 + 0.8 * this.wake));
        const t = this.t, lg = Math.sin(this.lunge * Math.PI) * 0.45, br = Math.sin(t * 1.7) * 0.025, y = this.hip * (0.86 - lg * 0.2) + br + Math.abs(Math.sin(this.walk * Math.PI * 2)) * 0.05 * this.gait;
        this.body.position.set(lg * 0.6, y, 0); this.body.rotation.z = lg * 0.4 + Math.sin(t * 1.1) * 0.03;
        const nx = K.len * 0.72 + lg * 0.6, top = K.neck, lean = 0.42 + Math.sin(t * 0.8) * 0.1 + lg;
        this.neck.forEach((m, i) => { const k = (i + 1) / 4; m.position.set(nx + k * top * lean, y + 0.08 + Math.sin(k * 1.6) * top * (0.8 - lg * 0.8), 0); });
        const hx = nx + top * lean + K.mask * 0.35, hy = y + 0.1 + top * (0.86 - lg * 0.8); this.head.position.set(hx, hy, 0.05);
        // the mask looks out at you, whichever way the body goes
        const out = 0.75 + Math.sin(t * 0.6) * 0.2; this.head.rotation.set(0, (1 - this.turn * 2) * out - this.turn * Math.PI, Math.sin(t * 0.9) * 0.16);
        this.tail.forEach((m, i) => { const k = i + 1; m.position.set(-K.len * 0.75 - k * 0.14 + lg * 0.5, y + 0.05 + Math.sin(t * 2.2 - k * 0.55) * 0.05 * k + k * 0.035, Math.cos(t * 1.7 - k * 0.5) * 0.03 * k); });
        for (const L of this.legs) {
            const ph = (this.walk + L.ph) % 1, st = 0.36 * K.reach, lift = ph > 0.5 ? Math.sin((ph - 0.5) * 2 * Math.PI) * 0.22 * this.gait : 0, sw = (ph < 0.5 ? 0.5 - ph * 2 : (ph - 0.5) * 2 - 0.5) * 2 * st * this.gait;
            const ax = L.x + lg * 0.6, ay = y, az = L.s * K.girth * 0.55, fx = L.x * 1.55 + sw + (L.bend < 0 ? -0.08 : 0.1), fy = 0.03 + lift, fz = L.s * (K.girth + 0.22);
            const l = K.reach * 0.62, dx = fx - ax, dy = fy - ay, d = Math.min(Math.hypot(dx, dy), l * 1.98), h = Math.sqrt(Math.max(0, l * l - d * d / 4)), ux = dx / (d || 1), uy = dy / (d || 1), b = L.bend;
            const kx = ax + dx / 2 + -uy * h * b, ky = ay + dy / 2 + ux * h * b * 1; const ky2 = Math.max(ky, ay + 0.12);
            place(L.a, ax, ay, az, kx, ky2, (az + fz) / 2 + L.s * 0.08, K.r * 1.25); place(L.b, kx, ky2, (az + fz) / 2 + L.s * 0.08, fx, fy + 0.14, fz, K.r); place(L.c, fx, fy + 0.16, fz, fx + 0.09, fy - 0.02, fz, K.r * 0.7);
        }
    }
    free() { this.g.traverse((o) => o.geometry?.dispose()); this.mat.dispose(); }
}

export class Cat {
    constructor() {
        this.mat = paint(1); this.g = new THREE.Group(); const I = this.inner = new THREE.Group(); this.g.add(I); I.scale.setScalar(1.18);
        const O = 0xf08a34, S = 0xc9621c, Wh = 0xfff4e4, B = new Build();
        B.ball(0, 0, 0, 0.21, O, 0.05, 0.86, 0.85); B.ball(-0.17, 0.0, 0, 0.19, O, 0.05, 0.95, 0.9); B.ball(0.17, 0.01, 0, 0.18, O, 0.05, 0.95, 0.85); B.ball(0.24, -0.04, 0.02, 0.13, Wh, 0.05); for (let i = 0; i < 4; i++) B.ring(-0.24 + i * 0.12, 0.02, 0, 0.187, 0.02, S, 0.03, 0, Math.PI / 2);
        this.body = B.mesh(this.mat); I.add(this.body);
        const H = new Build(); H.ball(0, 0, 0, 0.185, O, 0.06, 0.92, 0.9); H.ball(0, -0.06, 0.12, 0.09, Wh, 0.06, 0.75, 0.8); H.ball(0, -0.025, 0.19, 0.022, 0xff8a90, 0.2);
        for (const s of [-1, 1]) { H.cone(s * 0.105, 0.19, 0, 0.075, 0.16, O, 0.05, 0, 0, -s * 0.25); H.cone(s * 0.105, 0.18, 0.025, 0.045, 0.11, 0xff9a90, 0.08, 0, 0, -s * 0.25); H.ball(s * 0.075, 0.035, 0.15, 0.042, 0xc8ff70, 0.85, 1.1, 0.5); H.ball(s * 0.075, 0.035, 0.172, 0.015, 0x101408, 0, 2.2, 0.6); for (const k of [-1, 1]) H.box(s * 0.19, -0.055 + k * 0.022, 0.13, 0.17, 0.007, 0.007, 0xffffff, 0.5, 0, 0, s * k * 0.12); }
        for (const x of [-0.06, 0, 0.06]) H.box(x, 0.13, 0.12, 0.02, 0.09, 0.03, S, 0, -0.6);
        this.head = H.mesh(this.mat); I.add(this.head); const C = new Build(); C.ring(0, 0, 0, 0.135, 0.022, 0x30c0b0, 0.5, 0, Math.PI / 2 - 0.4); C.ball(0.1, -0.12, 0.05, 0.035, 0x9affe0, 2.4); this.collar = C.mesh(this.mat); I.add(this.collar);
        this.legs = [[0.17, 1], [0.17, -1], [-0.2, 1], [-0.2, -1]].map(([x, s], i) => { const b = new Build(); b.cyl(0, -0.12, 0, 0.05, 0.24, O, 0.04); b.ball(0.02, -0.245, 0, 0.06, Wh, 0.06, 0.7); const m = b.mesh(this.mat); I.add(m); return { m, x, s, ph: [0, 0.5, 0.5, 0][i] }; });
        this.tail = [0, 1, 2, 3, 4, 5].map((i) => { const m = new Build().ball(0, 0, 0, 0.062 - i * 0.004, i === 5 ? Wh : i % 2 ? S : O, 0.05).mesh(this.mat); I.add(m); return m; });
        this.t = 0; this.walk = 0; this.gait = 0; this.face = 1; this.turn = 0; this.sit = 0; this.puff = 0; this.hit = 0;
    }
    update(dt, speed) {
        this.t += dt; const t = this.t, go = Math.min(1, Math.abs(speed) / 2); this.gait += (go - this.gait) * Math.min(1, dt * 12); this.walk += Math.abs(speed) * dt * 1.15;
        this.turn += ((this.face > 0 ? 0 : 1) - this.turn) * Math.min(1, dt * 11); this.inner.rotation.y = this.turn * Math.PI; this.puff = Math.max(0, this.puff - dt * 0.9); const pf = 1 + Math.min(1, this.puff) * 0.3;
        this.sit += ((go < 0.1 && this.puff <= 0 ? 1 : 0) - this.sit) * Math.min(1, dt * 5); const s = this.sit, y = 0.34 - s * 0.03 + Math.abs(Math.sin(this.walk * 6)) * 0.03 * this.gait;
        this.body.position.set(-0.02, y - s * 0.02, 0); this.body.rotation.z = s * 0.55; this.body.scale.setScalar(pf * (1 + Math.sin(t * 2.4) * 0.012));
        const hx = 0.33 - s * 0.1, hy = y + 0.2 + s * 0.14; this.head.position.set(hx, hy, 0.03); this.head.rotation.set(0, (1 - this.turn * 2) * (0.6 + this.gait * 0.4 + Math.sin(t * 0.7) * 0.3 * s) - this.turn * Math.PI, Math.sin(t * 0.5) * 0.1); this.collar.position.set(hx - 0.07, hy - 0.13, 0);
        for (const L of this.legs) { const a = Math.sin((this.walk * 1.0 + L.ph) * Math.PI * 2) * 0.75 * this.gait, back = L.x < 0; L.m.position.set(L.x + (back ? s * 0.12 : -s * 0.02), 0.27 - (back ? s * 0.06 : 0), L.s * 0.1); L.m.rotation.z = a + (back ? s * 1.1 : 0); }
        this.tail.forEach((m, i) => { const k = (i + 1) / 6, w = Math.sin(t * 2.1 - k * 2) * 0.12 * k; m.position.set(-0.32 - k * 0.2 + s * 0.05 + w * 0.5, y + 0.02 - s * 0.16 + k * k * (0.42 - s * 0.05), w + 0.02); });
        this.mat.uniforms.uHit.value = this.hit = Math.max(0, this.hit - dt * 5);
    }
}

export class Bot {
    constructor() {
        this.mat = paint(1); this.g = new THREE.Group(); const I = this.inner = new THREE.Group(); this.g.add(I); const B = new Build();
        B.box(0, 0.36, 0, 0.5, 0.34, 0.4, 0xf0d060, 0.05); B.box(0, 0.55, 0, 0.42, 0.06, 0.34, 0x50565e); B.box(0.0, 0.33, 0.205, 0.3, 0.07, 0.01, 0x30343c); B.box(-0.17, 0.42, 0.21, 0.05, 0.1, 0.01, 0xe06a3a, 0.1); for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) B.cyl(x, 0.13, z, 0.13, 0.09, 0x282c32, 0, Math.PI / 2);
        I.add(B.mesh(this.mat)); const H = new Build(); H.cyl(0, 0.08, 0, 0.03, 0.18, 0x8a929a); H.ball(0, 0.24, 0, 0.13, 0xf0d060, 0.05, 0.85); H.ball(0.0, 0.25, 0.1, 0.065, 0x9ae8ff, 2.2, 1, 0.5); this.head = H.mesh(this.mat); this.head.position.y = 0.55; I.add(this.head); this.face = 1; this.t = 0;
    }
    update(dt, speed) { this.t += dt; this.head.rotation.y = Math.sin(this.t * 0.9) * 0.7; this.inner.rotation.z = -speed * 0.02; this.inner.position.y = Math.abs(speed) > 0.1 ? Math.abs(Math.sin(this.t * 22)) * 0.02 : 0; }
}
