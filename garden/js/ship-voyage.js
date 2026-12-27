// What the Black Nocturne sails for. Every voyage five drowned lanterns burn
// out on the water: green ghost-lights on the broken masts of wrecks. Bring her
// broadside to bear and fire (Space): the lantern goes out, the wreck slides
// under and its chest bobs up, to be hauled aboard by sailing close. The haul
// fills the chest on her main hatch from one voyage to the next.
//
// ship.js owns the sailing; this file owns the guns, the wrecks, the chests and
// the line in the helm's display that points to the next of them.

import * as THREE from 'three';
import { TAU, clamp, lerp, damp, smoothstep, angleDiff, rng, store } from './util.js';
import { swellAt } from './boat.js';
import { S, V, Parts, sideX } from './ship-kit.js';
import { softDot } from './ship-textures.js';

const $ = (id) => document.getElementById(id);
export const WRECKS = 5;
const RELOAD = 3;            // seconds between broadsides
const GUNS = [-7.2, -4.9, -2.6, 2.0, 4.3, 6.6]; // the lower ports that fire, bow to stern
const V0 = 36, G = 14;       // a ball's speed and its fall (heavier than life, so you can see the arc)
const RANGE = 78;            // as far as the guns carry
const TRAVERSE = 0.5;        // how far a gun can be trained off the beam, radians
const HIT_R = 2.7, HIT_H = 6.8;
const HAUL_R = 11;           // a chest this near her side is hooked aboard
const DRAW_R = 40;           // nearer than this it drifts toward her (she turns too wide to circle in on it)
const HOLD = 25;             // chests that fill the one on the hatch to the brim

/** A pool of soft round sprites with their own size, colour and fade. */
class Puffs {
    constructor(scene, map, n, blending) {
        this.n = n;
        this.i = 0;
        this.live = 0;
        this.p = new Float32Array(n * 3);
        this.v = new Float32Array(n * 3);
        this.c = new Float32Array(n * 4);
        this.s = new Float32Array(n);
        this.d = Array.from({ length: n }, () => ({ age: 9, life: 0, size: 1, grow: 0, fall: 0, drag: 0, a: 1 }));
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
        g.setAttribute('color', new THREE.BufferAttribute(this.c, 4));
        g.setAttribute('aSize', new THREE.BufferAttribute(this.s, 1));
        const mat = new THREE.PointsMaterial({ size: 1, map, vertexColors: true, transparent: true, depthWrite: false, blending });
        mat.onBeforeCompile = (sh) => {
            sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float aSize;').replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;');
        };
        mat.customProgramCacheKey = () => 'ship-puffs';
        this.pts = new THREE.Points(g, mat);
        this.pts.frustumCulled = false;
        this.pts.renderOrder = 6; // after the sea and the wake
        this.pts.visible = false;
        scene.add(this.pts);
    }

    add(x, y, z, vx, vy, vz, col, { life = 1, size = 1, grow = 0, fall = 0, drag = 0, a = 1 } = {}) {
        const i = this.i++ % this.n;
        this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
        this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
        this.c[i * 4] = col[0]; this.c[i * 4 + 1] = col[1]; this.c[i * 4 + 2] = col[2]; this.c[i * 4 + 3] = 0;
        Object.assign(this.d[i], { age: 0, life, size, grow, fall, drag, a });
        this.live = Math.max(this.live, life);
        this.pts.visible = true;
    }

    update(dt) {
        if (!this.pts.visible) return;
        let any = false;
        for (let i = 0; i < this.n; i++) {
            const d = this.d[i];
            if (d.age >= d.life) {
                this.c[i * 4 + 3] = 0;
                this.s[i] = 0;
                continue;
            }
            any = true;
            d.age += dt;
            const k = Math.min(1, d.age / d.life), q = Math.exp(-d.drag * dt);
            this.v[i * 3 + 1] -= d.fall * dt;
            for (let j = 0; j < 3; j++) {
                this.v[i * 3 + j] *= q;
                this.p[i * 3 + j] += this.v[i * 3 + j] * dt;
            }
            this.s[i] = d.size + d.grow * (1 - Math.exp(-3 * k));
            this.c[i * 4 + 3] = d.a * (1 - k) * (1 - k * 0.3);
        }
        for (const n of ['position', 'color', 'aSize']) this.pts.geometry.attributes[n].needsUpdate = true;
        this.pts.visible = any;
    }
}

/** A sea chest: banded box and lid. The lid's hinge is at the back (+z); open tips it over. */
function chest(P, mats, open = false) {
    const B = P;
    B.box('hullRed', 1.3, 0.55, 0.8, 0, 0.28, 0);
    for (const x of [-0.45, 0, 0.45]) B.box('trim', 0.1, 0.58, 0.86, x, 0.28, 0);
    B.box('trim', 1.36, 0.08, 0.86, 0, 0.04, 0);
    const hinge = new THREE.Matrix4().makeTranslation(0, 0.56, 0.4).multiply(new THREE.Matrix4().makeRotationX(open ? 1.75 : 0));
    const lid = (key, r, w, x) => B.add(key, new THREE.CylinderGeometry(r, r, w, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0), hinge.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, -0.4)));
    lid('hullRed', 0.4, 1.3, 0);
    for (const x of [-0.45, 0, 0.45]) lid('trim', 0.43, 0.1, x);
    B.box('trim', 0.2, 0.24, 0.08, 0, 0.5, -0.43);
    void mats;
}

/** The top of a drowned ship: a leaning mast with a yard and rags, ribs and planks awash, and the lantern. */
function wreckParts(P) {
    const foot = V(-0.9, -4, 0.4), top = V(0.7, 6.2, -0.2);
    P.rod('hull', foot, top, 0.42, 0.26, 8);
    P.tor('trim', 0.36, 0.05, 0.05, 2.0, 0.05, { rx: Math.PI / 2, seg: 12 });
    P.tor('trim', 0.33, 0.05, 0.4, 4.2, -0.07, { rx: Math.PI / 2, seg: 12 });
    P.rod('hull', V(-1.9, 4.5, 0.9), V(2.6, 3.9, -1.0), 0.16, 0.09, 6);
    P.rod('rope', V(-1.8, 4.5, 0.85), V(0.65, 6.0, -0.2), 0.03);
    P.rod('rope', V(2.5, 3.9, -0.95), V(0.65, 6.0, -0.2), 0.03);
    P.rod('rope', V(0.6, 5.6, -0.2), V(3.0, -0.3, 1.9), 0.035);
    // rags of black sail and a crimson one hanging from the yard
    for (const [x, w, h, key] of [[-1.3, 0.8, 1.9, 'black'], [-0.4, 0.7, 1.3, 'cloth'], [1.5, 0.9, 2.2, 'black']]) {
        const t = (x + 1.9) / 4.5;
        P.add(key, new THREE.PlaneGeometry(w, h, 1, 3), new THREE.Matrix4().compose(V(x, lerp(4.5, 3.9, t) - h / 2, lerp(0.9, -1.0, t)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.42, 0.1)), V(1, 1, 1)));
    }
    // ribs of the hull round it, and spars awash
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
        const z = -3 + i * 1.5, h = 1.1 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 0.26, w = 1.9 - Math.abs(i - 2) * 0.35;
        P.tube('hull', [V(s * w * 0.6, -1.4, z), V(s * w, -0.2, z), V(s * w * 1.02, h, z + 0.1)], 0.13, { seg: 5, n: 6 });
    }
    P.box('hull', 0.5, 0.12, 4.6, 2.3, 0.02, 0.6, 0.35, 0.02, 0.1);
    P.box('hull', 0.4, 0.12, 3.0, -2.5, 0.0, -1.2, -0.5, 0, -0.1);
    // the lantern at the masthead, in an iron cage, and a skull below it
    P.cone('iron', 0.62, 0.7, 0.75, 7.75, -0.22, { seg: 6 });
    P.cyl('iron', 0.5, 0.36, 0.14, 0.75, 6.28, -0.22, { seg: 6 });
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        P.rod('iron', V(0.75 + Math.sin(a) * 0.45, 6.3, -0.22 + Math.cos(a) * 0.45), V(0.75 + Math.sin(a) * 0.45, 7.45, -0.22 + Math.cos(a) * 0.45), 0.035, 0.035, 4);
    }
    P.sph('bone', 0.24, 0.55, 5.35, -0.45, 1, 1.15, 1);
    for (const x of [-0.09, 0.09]) P.sph('black', 0.06, 0.55 + x, 5.38, -0.66);
}

export class Voyage {
    constructor(ship, { scene, ui, audio, quality }) {
        this.ship = ship;
        this.ui = ui;
        this.audio = audio;
        this.active = false;     // a voyage is under way
        this.show = 0;           // 0 = the wrecks are under, 1 = up
        this.count = store.get('shipVoyages', 0) | 0;
        this.hold = store.get('shipHaul', 0) | 0; // chests brought home, ever
        this.haul = 0;           // chests aboard on this voyage
        this.reload = 0;
        this.queue = [];         // guns still to go off in the rolling broadside
        this.side = 1;
        this.kick = 0;           // the ship's recoil, for her heel
        this.told = {};

        const low = quality.tier === 'low';
        const dot = softDot();
        this.smoke = new Puffs(scene, dot, low ? 90 : 200, THREE.NormalBlending);
        this.spark = new Puffs(scene, dot, low ? 80 : 160, THREE.AdditiveBlending);

        const mats = ship.mats;
        this.lantern = new THREE.MeshStandardMaterial({ color: 0x06140f, emissive: 0x6dffc8, emissiveIntensity: 2.6, roughness: 0.4 });
        this.halo = new THREE.SpriteMaterial({ map: dot, color: 0x5affc0, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
        this.gold = new THREE.SpriteMaterial({ map: dot, color: 0xffc45a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
        const wp = new Parts(), cp = new Parts();
        wreckParts(wp);
        chest(cp, mats);
        const flat = { castShadow: false, receiveShadow: false }; // out at sea, beyond the shadow map
        const wreck = wp.build(mats, flat), box = cp.build(mats, flat);
        this.wrecks = Array.from({ length: WRECKS }, (_, i) => {
            const g = i ? wreck.clone() : wreck, c = i ? box.clone() : box;
            const flame = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.4, 1), this.lantern);
            const halo = new THREE.Sprite(this.halo);
            flame.position.set(0.75, 6.85, -0.22);
            halo.position.copy(flame.position);
            halo.scale.setScalar(7);
            halo.renderOrder = 6;
            const glow = new THREE.Sprite(this.gold);
            glow.position.y = 0.6;
            glow.scale.setScalar(4.5);
            glow.renderOrder = 6;
            g.add(flame, halo);
            c.add(glow);
            g.visible = c.visible = false;
            scene.add(g, c);
            return { i, g, flame, halo, c, x: 0, z: 0, x0: 0, z0: 0, state: 'gone', hp: 0, sink: 0, chest: 'none', ct: 0, from: V(0, 0, 0) };
        });
        // the balls in flight
        this.balls = [];
        this.shot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6), mats.iron, 24);
        this.shot.count = 0;
        this.shot.frustumCulled = false;
        scene.add(this.shot);
        this._m = new THREE.Matrix4();
        this._w = V(0, 0, 0);
        this._hold();
        this._ui();
    }

    /** The open chest on the main hatch: its heap of gold grows with every chest brought home. */
    _hold() {
        const P = new Parts(), g = (this.holdGroup = new THREE.Group());
        chest(P, this.ship.mats, true);
        g.add(P.build(this.ship.mats));
        this.heap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc64a, roughness: 0.35, metalness: 0.7, emissive: 0x8a4a00, emissiveIntensity: 0.35, flatShading: true }));
        this.heap.position.y = 0.5;
        g.add(this.heap);
        g.position.set(0, S.DECK + 0.25, -3.0);
        g.rotation.y = Math.PI / 2; // it opens to port, toward the gangplank
        this.ship.group.add(g);
        this._fill();
    }

    _fill() {
        const k = clamp((this.hold + this.haul) / HOLD, 0, 1);
        this.heap.visible = k > 0;
        this.heap.scale.set(1.15, 0.15 + 0.75 * Math.sqrt(k), 0.68);
    }

    // ------------------------------------------------------------ the voyage

    /** Out at sea with the helm in hand: light this voyage's lanterns. */
    begin() {
        if (this.active) return;
        this.active = true;
        this.haul = 0;
        this.reload = 0;
        this.told = {};
        this.lastBears = 0;
        const s = this.ship, r = rng(`nocturne-${this.count}`), turn = this.count % 2 ? -1 : 1;
        const a0 = Math.atan2(s.o.x, s.o.z);
        const r0 = Math.min(s.ringR, Math.hypot(s.pos.x, s.pos.z)), span = s.maxR - 45 - (r0 + 75);
        for (const w of this.wrecks) {
            // the first lies a little off her course; the rest string out along the coast, near and far by turns
            let a = a0 + turn * (0.1 + w.i * 0.27 + r.range(-0.03, 0.03));
            let R = w.i ? r0 + 75 + span * (w.i % 2 ? r.range(0.45, 1) : r.range(0, 0.45)) : r0 + 95;
            for (let tries = 0; tries < 12 && !s.openWater(Math.sin(a) * R, Math.cos(a) * R, 16); tries++) {
                a += turn * 0.05;
                R = Math.min(s.maxR - 45, R + 8);
            }
            Object.assign(w, { x0: Math.sin(a) * R, z0: Math.cos(a) * R, a, state: 'lit', hp: [1, 2, 3, 3, 4][w.i], sink: 0, chest: 'none', phase: r.range(0, TAU), drift: w.i > 2 ? 9 : 0 });
            w.x = w.x0;
            w.z = w.z0;
            w.g.rotation.y = r.range(0, TAU);
            w.c.visible = false;
        }
        this._fill();
    }

    /** Back at the berth: the haul goes into the hold for good. Returns what to say about it, or ''. */
    end() {
        if (!this.active) return '';
        this.active = false;
        this.show = 0;
        this.queue.length = 0;
        this.balls.length = 0;
        this.shot.count = 0;
        for (const w of this.wrecks) {
            w.state = 'gone';
            w.chest = 'none';
            w.g.visible = w.c.visible = false;
        }
        const n = this.haul;
        this.haul = 0;
        if (n) {
            this.count++;
            this.hold += n;
            store.set('shipVoyages', this.count);
            store.set('shipHaul', this.hold);
        }
        this._fill();
        return n ? `${n} ${n === 1 ? 'chest' : 'chests'} brought home, ${this.hold} in her hold` : '';
    }

    get left() { return this.wrecks.reduce((n, w) => n + (w.state === 'lit' || w.chest === 'afloat' ? 1 : 0), 0); }

    /** What to make for next: a chest in the water if one is near, else the nearest lantern. */
    goal() {
        let best = null, bd = Infinity;
        const { x, z } = this.ship.pos;
        for (const w of this.wrecks) {
            const chest = w.chest === 'afloat';
            if (w.state !== 'lit' && !chest) continue;
            const p = chest ? w.c.position : w;
            const d = Math.hypot(p.x - x, p.z - z), k = d - (chest ? 40 : 0);
            if (k < bd) {
                bd = k;
                best = { w, chest, x: p.x, z: p.z, d };
            }
        }
        return best;
    }

    /** The lantern the guns can reach now, and on which side (1 = starboard). */
    bears() {
        let best = null;
        for (const w of this.wrecks) {
            if (w.state !== 'lit') continue;
            const l = this.ship.local(w.x, w.z), d = Math.hypot(l.x, l.z);
            if (d > RANGE || Math.abs(Math.atan2(l.z, Math.abs(l.x))) > TRAVERSE) continue;
            if (!best || d < best.d) best = { w, d, side: l.x < 0 ? -1 : 1 };
        }
        return best;
    }

    /** What the helmsman looks at: the wreck the guns bear on, and for a moment after the shot to see it told. */
    glance(dt) {
        const b = this.bears();
        if (b) {
            this._eye = b.w;
            this._eyeT = 1.6;
        } else if ((this._eyeT = (this._eyeT ?? 0) - dt) <= 0) this._eye = null;
        return this._eye;
    }

    /** Would the hull at (x, z, yaw) run into a wreck it isn't already leaving? */
    rams(x, z, yaw) {
        if (!this.active) return false;
        const s = this.ship;
        const gap = (w, px, pz, ry) => {
            const ax = Math.sin(ry), az = Math.cos(ry);
            const t = clamp((w.x - px) * ax + (w.z - pz) * az, -11, 11);
            return Math.hypot(w.x - px - ax * t, w.z - pz - az * t);
        };
        return this.wrecks.some((w) => {
            if (w.state !== 'lit') return false;
            const d = gap(w, x, z, yaw);
            return d < 6 && d < gap(w, s.pos.x, s.pos.z, s.yaw);
        });
    }

    // -------------------------------------------------------------- the guns

    /** A rolling broadside from the side that bears (or the one you are looking over). */
    fire() {
        if (!this.active || !this.ship.sailing || this.reload > 0) return false;
        const b = this.bears(), look = this.ship.lookYaw;
        this.side = b ? b.side : Math.abs(look) > 0.35 ? (look > 0 ? -1 : 1) : this._nearSide();
        this.reload = RELOAD;
        GUNS.forEach((z, i) => this.queue.push({ z, t: i * 0.085, side: this.side, w: b?.w }));
        return true;
    }

    _nearSide() {
        const g = this.goal();
        return g ? (this.ship.local(g.x, g.z).x < 0 ? -1 : 1) : this.side;
    }

    _shoot({ z, side, w }) {
        const s = this.ship, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
        const m = s.toWorld(side * (sideX(z, 1.05) + 0.5), 1.05, z, V(0, 0, 0));
        let off = 0, R = 52;
        if (w) {
            const dx = w.x - m.x, dz = w.z - m.z;
            off = Math.atan2(dx * n + dz * c, Math.max(0.1, side * (dx * c - dz * n)));
            R = clamp(Math.hypot(dx, dz), 8, RANGE + 8);
        }
        off = clamp(off, -TRAVERSE, TRAVERSE) + (Math.random() - 0.5) * 0.05;
        const lx = side * Math.cos(off), lz = Math.sin(off);
        const dx = lx * c + lz * n, dz = -lx * n + lz * c;
        const el = 0.5 * Math.asin(clamp((R * G) / (V0 * V0), 0, 1)) + (Math.random() - 0.5) * 0.05;
        const h = V0 * Math.cos(el);
        if (this.balls.length < 24) this.balls.push({ x: m.x, y: m.y, z: m.z, vx: dx * h, vy: V0 * Math.sin(el), vz: dz * h, t: 0 });
        const lit = lerp(0.82, 0.26, this.night), col = [lit, lit * 0.98, lit * 0.95];
        for (let i = 0; i < 7; i++) {
            const v = 3 + i * 2.2;
            this.smoke.add(m.x + dx * 0.4, m.y, m.z + dz * 0.4, dx * v + (Math.random() - 0.5) * 1.6, 0.6 + Math.random(), dz * v + (Math.random() - 0.5) * 1.6, col, { life: 1.6 + Math.random() * 1.2, size: 1, grow: 3.4, drag: 2.6, fall: -0.3, a: 0.55 });
        }
        for (let i = 0; i < 3; i++) this.spark.add(m.x + dx * i * 0.7, m.y, m.z + dz * i * 0.7, dx * 5, 0, dz * 5, [1, 0.62, 0.22], { life: 0.16, size: 3 - i * 0.6, a: 1 });
        this.kick = clamp(this.kick + side * 0.012, -0.05, 0.05);
        this._boom(0.8 + Math.random() * 0.35, 1);
    }

    _balls(dt, t) {
        const steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
        for (let q = 0; q < steps; q++) {
            for (let i = this.balls.length - 1; i >= 0; i--) {
                const b = this.balls[i];
                b.vy -= G * h;
                b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
                b.t += h;
                const w = this.wrecks.find((e) => e.state === 'lit' && b.y < HIT_H && Math.hypot(e.x - b.x, e.z - b.z) < HIT_R);
                if (w) this._strike(w, b);
                else if (this.ship.world.island.heightAt(b.x, b.z) > b.y) this._splash(b, true);
                else if (b.y < swellAt(b.x, b.z, t, 1)) this._splash(b, false);
                else if (b.t < 6) continue;
                this.balls.splice(i, 1);
            }
        }
        this.shot.count = this.balls.length;
        this.balls.forEach((b, i) => this.shot.setMatrixAt(i, this._m.makeTranslation(b.x, b.y, b.z)));
        if (this.balls.length) this.shot.instanceMatrix.needsUpdate = true;
    }

    _splash(b, land) {
        const lit = lerp(0.9, 0.35, this.night), col = land ? [lit * 0.5, lit * 0.42, lit * 0.32] : [lit * 0.9, lit, lit];
        for (let i = 0; i < 9; i++) {
            const a = Math.random() * TAU, v = Math.random() * 1.6;
            this.smoke.add(b.x, Math.max(0.2, b.y), b.z, Math.sin(a) * v, 4 + Math.random() * 6, Math.cos(a) * v, col, { life: 0.8 + Math.random() * 0.5, size: 0.5, grow: 0.9, fall: 12, a: 0.8 });
        }
        this._hiss(0.05);
    }

    _strike(w, b) {
        for (let i = 0; i < 6; i++) this.smoke.add(b.x, b.y, b.z, (Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7, [0.16, 0.11, 0.08], { life: 0.9, size: 0.5, fall: 11, a: 0.95 });
        this._boom(1.7, 0.35);
        w.hp--;
        if (w.hp > 0 || w.state !== 'lit') return;
        w.state = 'sunk';
        this.told.sunk = true;
        w.sink = 0;
        for (let i = 0; i < 26; i++) {
            const a = Math.random() * TAU, v = 2 + Math.random() * 5;
            this.spark.add(w.x, 6.6, w.z, Math.sin(a) * v, 1 + Math.random() * 6, Math.cos(a) * v, [0.35, 1, 0.75], { life: 1 + Math.random(), size: 0.9, fall: 3, drag: 0.8 });
        }
        this._chime([79, 74, 67]);
        w.chest = 'afloat';
        w.ct = 0;
        this._say('chest', 'The lantern is out, and a chest has come up · sail close to haul it aboard', 7000);
    }

    // ------------------------------------------------------------- each frame

    update(dt, t, night) {
        this.night = night;
        const s = this.ship;
        this.kick = damp(this.kick, 0, 2.2, dt);
        this.smoke.update(dt);
        this.spark.update(dt);
        if (!this.active) return;
        this.reload = Math.max(0, this.reload - dt);
        for (let i = this.queue.length - 1; i >= 0; i--) {
            if ((this.queue[i].t -= dt) > 0) continue;
            this._shoot(this.queue.splice(i, 1)[0]);
        }
        this._balls(dt, t);
        // the wrecks rise when the helm is yours, and slip under when she turns for home
        this.show = damp(this.show, s.mode === 'sail' ? 1 : 0, 1.6, dt);
        const pulse = 0.85 + 0.15 * Math.sin(t * 2.1);
        this.lantern.emissiveIntensity = lerp(2.4, 4, night) * pulse;
        this.halo.opacity = lerp(0.5, 0.42, night) * pulse * this.show;
        this.gold.opacity = lerp(0.4, 0.75, night) * pulse;
        for (const w of this.wrecks) {
            if (w.drift && w.state === 'lit') {
                const k = Math.sin(t * 0.12 + w.phase) * w.drift;
                w.x = w.x0 + Math.cos(w.a) * k;
                w.z = w.z0 - Math.sin(w.a) * k;
            }
            if (w.state === 'sunk') {
                w.sink += dt;
                w.halo.visible = w.flame.visible = false;
                if (w.sink > 4) w.state = 'gone';
            } else w.halo.visible = w.flame.visible = true;
            const up = w.state === 'lit' ? this.show : 1;
            w.g.visible = w.state !== 'gone' && up > 0.03;
            if (w.g.visible) {
                const down = (1 - up) * 10 + Math.min(1, w.sink / 4) ** 2 * 11;
                w.g.position.set(w.x, swellAt(w.x, w.z, t, 1) * 0.5 - down, w.z);
                w.g.rotation.x = Math.sin(t * 0.5 + w.phase) * 0.03 + w.sink * 0.09;
                w.g.rotation.z = Math.cos(t * 0.43 + w.phase) * 0.03;
            }
            this._chest(w, dt, t);
        }
        if (s.sailing) this._teach();
    }

    _chest(w, dt, t) {
        const s = this.ship, c = w.c;
        c.visible = w.chest === 'haul' || (w.chest === 'afloat' && w.ct > 0.8);
        if (w.chest === 'none') return;
        w.ct += dt;
        if (w.chest === 'afloat') {
            // it comes up as the wreck goes down
            const rise = smoothstep(0.8, 2.4, w.ct);
            c.position.set(w.x, swellAt(w.x, w.z, t, 1) - 0.25 - (1 - rise) * 2.5, w.z);
            c.rotation.set(Math.sin(t * 1.1 + w.phase) * 0.14, w.phase + t * 0.15, Math.cos(t * 0.9) * 0.12);
            c.scale.setScalar(1.5);
            const dx = s.pos.x - w.x, dz = s.pos.z - w.z, d = Math.hypot(dx, dz);
            if (s.sailing && rise === 1 && d < DRAW_R && d > 1) {
                w.x += (dx / d) * 2.6 * dt;
                w.z += (dz / d) * 2.6 * dt;
            }
            const l = s.local(w.x, w.z);
            const near = Math.hypot(l.x, Math.max(0, Math.abs(l.z) - 10));
            if (s.sailing && rise === 1 && near < HAUL_R) {
                w.chest = 'haul';
                w.ct = 0;
                w.from.copy(c.position);
            }
        } else {
            // swung aboard on a line and into the hold
            const k = Math.min(1, w.ct / 1.1), to = s.toWorld(0, S.DECK + 0.8, -3, this._w);
            c.position.lerpVectors(w.from, to, smoothstep(0, 1, k));
            c.position.y += Math.sin(k * Math.PI) * 4.5;
            c.scale.setScalar(lerp(1.5, 0.8, k));
            if (k < 1) return;
            w.chest = 'none';
            this.haul++;
            this._fill();
            for (let i = 0; i < 22; i++) {
                const a = Math.random() * TAU, v = 1 + Math.random() * 2.5;
                this.spark.add(to.x, to.y, to.z, Math.sin(a) * v, 3 + Math.random() * 4, Math.cos(a) * v, [1, 0.75, 0.25], { life: 0.9 + Math.random() * 0.5, size: 0.4, fall: 8 });
            }
            this._chime([74, 78, 81, 86]);
            const n = this.left;
            if (n) this.ui.hint(`Chest aboard · ${this.haul} of ${WRECKS} · ${n === 1 ? 'one more waits' : `${n} more wait`} out there`, 4500);
            else {
                this.ui.hint('Every drowned lantern is out and her hold is full · take her home to bank the haul', 9000);
                // she salutes, both sides
                for (const side of [-1, 1]) GUNS.forEach((z, i) => this.queue.push({ z, side, t: 0.9 + i * 0.14 }));
                this.audio?.shipBell?.();
            }
        }
    }

    _say(key, text, ms) {
        if (this.told[key]) return;
        this.told[key] = true;
        this.ui.hint(text, ms);
    }

    /** One hint at a time, when it is wanted: what the lights are, then when to fire. */
    _teach() {
        if (this.told.sunk || this.count > 1 || this.ship.t < 8) return;
        if (this.bears()) this._say('bears', matchMedia('(pointer: coarse)').matches ? 'She bears! Tap Fire to give the wreck a broadside' : 'She bears! Press Space to give the wreck a broadside', 6000);
        else {
            const g = this.goal();
            if (g && g.d < 60) this._say('turn', 'The guns are in her sides · turn until the lantern lies off her beam · View (C) steps back to show you both', 8000);
        }
    }

    // ------------------------------------------------------------ the display

    _ui() {
        this.el = { goal: $('helm-goal'), arrow: $('helm-arrow'), text: $('helm-goal-text'), fire: $('helm-fire'), haul: $('helm-haul') };
        this.el.fire?.addEventListener('click', () => this.fire());
        this._last = {};
    }

    _set(key, val, fn) {
        if (this._last[key] === val) return;
        this._last[key] = val;
        fn(val);
    }

    hud(camYaw) {
        const e = this.el;
        if (!e.goal) return;
        const on = this.active && this.ship.sailing;
        this._set('on', on, (v) => { e.goal.hidden = !v; if (e.fire) e.fire.disabled = !v; });
        if (!on) return;
        const g = this.goal(), b = this.bears();
        if (g) {
            const want = Math.atan2(-(g.x - this.ship.pos.x), -(g.z - this.ship.pos.z));
            this._set('rot', Math.round((-angleDiff(camYaw, want) * 180) / Math.PI / 3) * 3, (v) => (e.arrow.style.transform = `rotate(${v}deg)`));
        }
        this._set('arrow', !!g, (v) => (e.arrow.hidden = !v));
        const txt = !g ? 'Hold full · take her home' : g.chest ? `Chest · ${Math.round(g.d / 5) * 5} m` : b ? `Lantern · ${b.side < 0 ? 'port' : 'starboard'} guns bear` : `Drowned lantern · ${Math.round(g.d / 5) * 5} m`;
        this._set('text', txt, (v) => (e.text.textContent = v));
        this._set('haul', `${this.haul}/${WRECKS}`, (v) => (e.haul.textContent = v));
        this._set('bears', !!b, (v) => (e.goal.classList.toggle('bears', v), e.fire?.classList.toggle('bears', v)));
        this._set('load', Math.round((1 - this.reload / RELOAD) * 20) * 5, (v) => (e.fire?.style.setProperty('--load', `${v}%`), e.fire?.classList.toggle('loading', v < 100)));
    }

    // ----------------------------------------------------------------- sounds

    get _ok() { return this.audio?.ctx && this.audio.sfx && !this.audio.muted; }

    /** A gun: a thump that drops, and the noise of the powder after it. */
    _boom(pitch, vol) {
        if (!this._ok) return;
        const { ctx, noise, sfx } = this.audio, t = ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(130 * pitch, t);
        o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
        g.gain.setValueAtTime(0.26 * vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g).connect(sfx);
        o.start(t);
        o.stop(t + 0.55);
        this._burst(t, 'lowpass', 900 * pitch, 0.7, 0.2 * vol, 0.9, noise);
    }

    _hiss(vol) {
        if (this._ok) this._burst(this.audio.ctx.currentTime, 'bandpass', 1500, 0.8, vol, 0.5, this.audio.noise);
    }

    _burst(t, type, freq, q, vol, len, noise) {
        const { ctx, sfx } = this.audio;
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        n.buffer = noise;
        f.type = type;
        f.frequency.setValueAtTime(freq, t);
        f.frequency.exponentialRampToValueAtTime(freq * 0.25, t + len);
        f.Q.value = q;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        n.connect(f).connect(g).connect(sfx);
        n.start(t, Math.random() * 1.5);
        n.stop(t + len);
    }

    _chime(notes) {
        if (!this._ok) return;
        const t = this.audio.ctx.currentTime;
        notes.forEach((n, i) => this.audio._bell(440 * 2 ** ((n - 69) / 12), t + i * 0.09, 0.035));
    }

    /** Timber on rock or on a wreck. */
    thud() {
        this._boom(0.6, 0.6);
        this.audio?.shipCreak?.(1);
    }
}
