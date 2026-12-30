// The little rowboat moored beside the dock: the one we arrived in. Climb back
// in and it sprouts wings, lifts off and follows the coast once around the island,
// then settles back at the dock and lets you step out again. Drag to look about on
// the way; a tap (or Esc) turns it for home, straight over the garden.

import * as THREE from 'three';
import { smoothstep, lerp, clamp, damp, angleDiff, TAU } from './util.js';
import { EYE } from './controls.js';

// the cut scene: the camera steps out to watch the boat transform (SHOW seconds, the change itself taking MORPH), then drops back into the seat
const SHOW = 8, SHOW_IN = 1.2, MORPH = 3.6, BOARD = 1.8, UNMORPH = 2.6, LEAVE = 1.6;
const LIFT = 1.4;       // how far it rises on its own before it takes off
const CRUISE = 26;      // height of the circuit above the sea
const SPEED = 9;        // metres a second round the circuit
const OFFING = 16;      // how far off the coast the circuit keeps
const HOME_Y = 46;      // the way home over the garden, clear of its towers
const HOME_SPEED = 19;
const SEAT = new THREE.Vector3(0, 0.95, 0.5);

const wrap = (a) => ((a % TAU) + TAU) % TAU;
const mixAngle = (a, b, k) => a + angleDiff(a, b) * k;

/** Pinch the ends of a hull shape into a bow and stern that sweep upward. */
function shape(x, y, z) {
    const zn = Math.abs(z) / 2;
    const w = 1 - 0.6 * smoothstep(0.25, 1, zn);
    return [x * w, y + 0.28 * zn ** 3, z];
}

function hullGeometry() {
    const g = new THREE.SphereGeometry(1, 24, 10, 0, TAU, Math.PI / 2, Math.PI / 2);
    g.scale(0.8, 0.55, 2.0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const [x, y, z] = shape(p.getX(i), p.getY(i), p.getZ(i));
        p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
}

function gunwale(mat) {
    const pts = [];
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU;
        const [x, y, z] = shape(Math.cos(a) * 0.8, 0, Math.sin(a) * 2.0);
        pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.045, 6, true), mat);
}

function oar(mat) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.4, 6).rotateZ(Math.PI / 2).translate(0.5, 0, 0), mat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.2).translate(1.95, 0, 0), mat);
    g.add(shaft, blade);
    return g;
}

/** One wing, spreading along +x: a fan of tapering feathers on a leading spar. */
function wing(mat, sparMat) {
    const g = new THREE.Group();
    const n = 8;
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const len = lerp(4.4, 2.2, t) * (1 - 0.08 * Math.sin(t * 3));
        const w = lerp(0.34, 0.26, t);
        const f = new THREE.Mesh(new THREE.BoxGeometry(len, 0.015, w).translate(len / 2, 0, 0), mat);
        f.rotation.y = 0.3 + t * 0.8; // swept back like a fan
        f.rotation.z = 0.07 - t * 0.05;
        f.position.set(0.05, 0.005 * i, 0.04 + t * 0.06);
        g.add(f);
        // the spar is the leading feather's own edge, so it can't stick out at its own angle
        if (i === 0) {
            const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, len * 0.96, 6).rotateZ(-Math.PI / 2).translate(len * 0.48, 0.02, -w / 2), sparMat);
            f.add(spar);
        }
    }
    return g;
}

// The same Gerstner swells the water shader draws (see water.js), so the hull can ride them.
const SWELLS = [[1.0, 0.35, 24.0, 0.17, 0.6], [0.55, 0.85, 13.0, 0.09, 0.6], [-0.45, 0.9, 7.5, 0.05, 0.5], [0.9, -0.45, 4.1, 0.025, 0.4]].map(([dx, dz, L, A, Q]) => {
    const l = Math.hypot(dx, dz), k = TAU / L;
    return { dx: dx / l, dz: dz / l, k, c: Math.sqrt(9.8 / k), A, Q };
});

/** Height of the sea surface at (x, z); amp is the shader's shallow-water damping. */
export function swellAt(x, z, t, amp) {
    // the shader pushes points sideways as well as up: undo that once to find the surface above (x, z)
    let ox = 0, oz = 0;
    for (const w of SWELLS) {
        const co = Math.cos(w.k * (w.dx * x + w.dz * z - w.c * t));
        ox += w.Q * w.A * amp * w.dx * co;
        oz += w.Q * w.A * amp * w.dz * co;
    }
    const px = x - ox, pz = z - oz;
    let y = 0;
    for (const w of SWELLS) y += w.A * amp * Math.sin(w.k * (w.dx * px + w.dz * pz - w.c * t));
    return y;
}

/** The swell at a vertex of the water's grid that rests at (x, z): the shader's own height for it. */
export function vertexSwell(x, z, t, amp) {
    let y = 0;
    for (const w of SWELLS) y += w.A * amp * Math.sin(w.k * (w.dx * x + w.dz * z - w.c * t));
    return y;
}

export class Boat {
    constructor(world, scene, camera, controls) {
        this.world = world;
        this.camera = camera;
        this.controls = controls;
        const { dock } = world.layout;
        this.home = { x: 2.9, z: dock.end - 5.2 };
        this.stand = { x: 0.9, z: this.home.z };
        this.bollard = { x: 1.5, y: dock.y + 0.3, z: dock.end - 1.2 };
        this.phase = 'idle';
        this.t = 0;          // time in the current phase
        this.u = 0;          // flight progress 0..1
        this.home2 = null;   // the short way home, once the rider has asked for it
        this.look = { yaw: 0, pitch: 0, t: 99 };  // where the rider has dragged the view, and how long ago
        this.inward = 0;     // 0 looking over the bow .. 1 looking at the island
        this.k = 0;          // transformation 0 (rowboat) .. 1 (flying boat)
        this.flap = 0;
        this._course = this._yaw = this._bank = 0;
        this._bob = this._bobP = this._bobR = 0;
        this.onDone = null;
        this.onPhase = null;
        this.onSight = null; // passing a landmark
        this.from = null;    // camera pose at the start of a blend
        this.pose = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0 };

        const m = world.mats;
        const hullMat = m.wood.clone();
        hullMat.side = THREE.DoubleSide;
        hullMat.color.set(0xb98a62);
        const paint = new THREE.MeshStandardMaterial({ color: 0x3f7f86, roughness: 0.6 });
        const feather = new THREE.MeshStandardMaterial({ color: 0xd8cfba, roughness: 0.75, emissive: 0x7fffe0, emissiveIntensity: 0 });
        this.featherMat = feather;
        this.haloMat = new THREE.MeshBasicMaterial({ color: 0x8ff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd890 });

        const g = (this.group = new THREE.Group());
        g.name = 'rowboat';
        const add = (mesh) => {
            mesh.castShadow = mesh.receiveShadow = true;
            g.add(mesh);
            return mesh;
        };
        const hull = add(new THREE.Mesh(hullGeometry(), hullMat));
        hull.position.y = 0.35;
        const rim = add(gunwale(paint));
        rim.position.y = 0.35;
        const floor = add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 1.8), m.darkWood));
        floor.position.y = 0.02;
        for (const z of [-0.85, 0.15, 0.95]) {
            const seat = add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.3), m.wood));
            seat.position.set(0, 0.24, z);
        }
        // oars rest in their locks, blades trailing in the water
        for (const s of [-1, 1]) {
            const o = oar(m.wood);
            o.position.set(s * 0.74, 0.5, 0.15);
            o.scale.x = s;
            o.rotation.set(0, 0.5, -0.2);
            g.add(o);
            o.children.forEach((c) => (c.castShadow = true));
            const lock = add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 5, 8), m.iron));
            lock.position.set(s * 0.76, 0.42, 0.15);
        }
        // a bow lantern
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), lampMat);
        const bowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 6), m.brass);
        bowPost.position.set(0, 0.7, 1.72);     // (low, so it isn't in the way of the view from the seat)
        lantern.position.set(0, 0.85, 1.72);
        g.add(bowPost, lantern);

        // wings stay folded away until the transformation
        this.wings = [-1, 1].map((s) => {
            const pivot = new THREE.Group();
            pivot.position.set(s * 0.72, 0.5, -0.5);
            pivot.scale.x = s;
            const w = wing(feather, m.brass);
            w.traverse((o) => (o.castShadow = true));
            pivot.add(w);
            pivot.visible = false;
            g.add(pivot);
            return { pivot, w };
        });
        // a ring of light the boat floats on once it leaves the water
        const halo = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.5, 40).rotateX(-Math.PI / 2).scale(1, 1, 2.1), this.haloMat);
        halo.position.y = -0.35;
        halo.renderOrder = 3;
        g.add(halo);
        this.halo = halo;

        // mooring line from the bow to the dock bollard
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }));
        scene.add(rope);
        this.rope = rope;

        scene.add(g);
        this._circuit();
        this.group.position.set(this.home.x, 0, this.home.z);
        this._pose(0);
        this._place(0, 0, 0, 0, 0);
        this._rope();
    }

    get busy() {
        return this.phase !== 'idle';
    }

    get flying() {
        return this.phase === 'flight';
    }

    /** Climb in (the caller must already be standing on the dock). */
    board() {
        if (this.busy) return;
        const c = this.controls;
        c.enabled = false;
        c.route = null;
        c.vel.set(0, 0);
        c.keys.clear();
        this.from = { pos: this.camera.position.clone(), yaw: c.yaw, pitch: c.pitch };
        this._sparked = this.hurry = false;
        this._go('show');
    }

    /** A tap or Esc: hurry the cut scene along, or turn for home by the short way over the garden. */
    skip() {
        if (this.phase === 'show') this.hurry = true;
        if (this.phase !== 'flight' || this.home2 || this.u > 0.93) return;
        const p = this.path.getPointAt(this.u), v = this.path.getTangentAt(this.u), h = this.home;
        const far = Math.hypot(p.x - h.x, p.z - h.z);
        const up = Math.min(HOME_Y, 10 + far);
        const curve = new THREE.CubicBezierCurve3(p, p.clone().addScaledVector(v, Math.min(30, far * 0.4)).setY(up), new THREE.Vector3(h.x, up * 1.25, h.z + Math.min(14, far * 0.2)), new THREE.Vector3(h.x, LIFT, h.z));
        const len = curve.getLength(), T = clamp(len / HOME_SPEED, 5, 16);
        this.home2 = { curve, T, t: 0, s: 0, m: Math.min(2.5, (this._speed(this.u) * T) / len) };
        this.onPhase?.('homeward');
    }

    /** Drop everything (the rider has travelled away by the map): a plain rowboat at the dock again. */
    abort() {
        if (!this.busy) return;
        this.phase = 'idle';
        this.k = this.flap = this._yaw = 0;
        this.home2 = null;
        this.controls.enabled = true;
    }

    /** The rider's input. A drag looks about, a tap or Esc lands. Listens first, so the Esc that closes a panel doesn't. */
    bind(canvas, ui) {
        let d = null;
        canvas.addEventListener('pointerdown', (e) => {
            if (this.busy && !d) d = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, phase: this.phase };
        });
        canvas.addEventListener('pointermove', (e) => {
            if (!d || e.pointerId !== d.id) return;
            if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 7) d.moved = true;
            if (d.moved && this.phase === 'flight') {
                const s = this.controls.sensitivity * (e.pointerType === 'touch' ? 1.25 : 1);
                this.look.yaw = clamp(this.look.yaw - (e.clientX - d.x) * s, -2.8, 2.8);
                this.look.pitch = clamp(this.look.pitch - (e.clientY - d.y) * s, -0.8, 0.9);
                this.look.t = 0;
            }
            d.x = e.clientX;
            d.y = e.clientY;
        });
        const end = (e) => {
            if (!d || e.pointerId !== d.id) return;
            // (a press that began before the boat was flying isn't a request to land)
            const tap = e.type === 'pointerup' && !d.moved && d.phase === this.phase;
            d = null;
            if (tap && !ui.blocking) this.skip();
        };
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
        addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.busy && !e.repeat && !ui.open && !ui.cardGame) this.skip();
        }, true);
    }

    _go(phase) {
        this.phase = phase;
        this.t = 0;
        this.onPhase?.(phase);
    }

    // ------------------------------------------------------------- flight path

    /**
     * The way round: out from the dock, then along the coast a little way off it
     * (out round the headlands and in across the bays, never cutting a corner), and home.
     */
    _circuit() {
        const { world, home } = this, L = world.layout, N = 72;
        const shore = [];
        for (let i = 0; i < N; i++) {
            const a = (i / N) * TAU, sx = Math.sin(a), sz = Math.cos(a);
            let r = 300;
            while (r > 60 && world.island.heightAt(sx * r, sz * r) < 0) r -= 2;
            shore.push(r);
        }
        // the piers, the galleon at her berth and the clock tower's islet stand further out
        for (const [x, z, r] of [[L.pier.bx, L.pier.bz, 2], [L.wharf.bx, L.wharf.bz, 4], [L.wharf.berth.x, L.wharf.berth.z, 14], [L.islet.x, L.islet.z, L.islet.r]]) {
            const i = Math.round((Math.atan2(x, z) / TAU) * N + N) % N;
            shore[i] = Math.max(shore[i], Math.hypot(x, z) + r);
        }
        const over = (list, w, f) => list.map((_, i) => f(Array.from({ length: 2 * w + 1 }, (_, k) => list[(i + k - w + N) % N])));
        const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
        let r = over(shore, 4, (a) => Math.max(...a) + OFFING);
        r = over(over(r, 2, mean), 2, mean);
        const pts = [[home.x, LIFT, home.z], [home.x, LIFT + 1.5, home.z + 12], [home.x + 1, 11, home.z + 32]].map((p) => new THREE.Vector3(...p));
        for (let i = 1; i < N - 1; i += 2) {
            const a = (i / N) * TAU;
            pts.push(new THREE.Vector3(Math.sin(a) * r[i], LIFT + CRUISE + 2 * Math.sin(a * 5), Math.cos(a) * r[i]));
        }
        for (const p of [[home.x - 2, 12, home.z + 34], [home.x, LIFT + 2.5, home.z + 12], [home.x, LIFT, home.z]]) pts.push(new THREE.Vector3(...p));
        this.path = new THREE.CatmullRomCurve3(pts);
        this.path.arcLengthDivisions = 800;
        this.length = this.path.getLength();
        // the landmarks along the way, by how far round the circuit you pass them
        this.sights = [];
        const p = new THREE.Vector3();
        for (const l of world.landmarks) {
            let best = null;
            for (let u = 0.06; u < 0.92; u += 0.005) {
                this.path.getPointAt(u, p);
                const d = Math.hypot(p.x - l.x, p.z - l.z);
                if (!best || d < best.d) best = { u, d, name: l.name };
            }
            if (best.d < 75) this.sights.push(best);
        }
        this.sights.sort((a, b) => a.u - b.u);
    }

    /** Metres a second at u: gently away from the dock, gently back in. */
    _speed(u) {
        return SPEED * lerp(0.25, 1, smoothstep(0, 0.05, u)) * lerp(1, 0.25, smoothstep(0.95, 1, u));
    }

    /** Where the boat is `ds` metres on from where it is now. */
    _along(ds, out) {
        const h = this.home2;
        if (!h) return this.path.getPointAt(clamp(this.u + ds / this.length, 0, 1), out);
        return h.curve.getPointAt(clamp(h.s + ds / h.curve.getLength(), 0, 1), out);
    }

    /** Bring the bow round towards `to`, easing in and never faster than `rate` radians a second. */
    _turn(to, rate, dt) {
        this._yaw += clamp(angleDiff(this._yaw, to) * (1 - Math.exp(-dt * 1.8)), -rate * dt, rate * dt);
    }

    _pose(dt) {
        const g = this.group;
        const pose = this.pose;
        const p = this._p ??= new THREE.Vector3();
        if (this.phase === 'flight') {
            const [a, b, c, d] = (this._pts ??= [0, 1, 2, 3].map(() => new THREE.Vector3()));
            this._along(-3, a);
            this._along(3, b);
            const h = this.home2, u = h ? h.s : this.u;
            // level with the dock at both ends, the bow along the way between them
            const w = h ? 1 - smoothstep(0.55, 0.93, u) : smoothstep(0.02, 0.07, u) * (1 - smoothstep(0.92, 0.985, u));
            const level = h ? u > 0.5 : u < 0.03 || u > 0.95;
            const dx = b.x - a.x, dz = b.z - a.z;
            if (Math.hypot(dx, dz) > 0.8) this._course = Math.atan2(dx, dz);
            this._turn(level ? 0 : this._course, h ? 1.4 : 0.8, dt);
            // lean into the turn
            this._along(-9, c);
            this._along(9, d);
            const bend = angleDiff(Math.atan2(b.x - c.x, b.z - c.z), Math.atan2(d.x - b.x, d.z - b.z));
            this._bank = damp(this._bank, clamp(-bend * 1.2, -0.2, 0.2), 1.5, dt);
            this._along(0, p);
            this._place(p.x, p.y, p.z, this._yaw, this._bank * w, 0.04 * w * Math.sin(this.t * 0.7));
        } else {
            const lift = LIFT * smoothstep(0.45, 1, this.k);
            this._turn(0, 1.4, dt);   // the last of the swing round
            this._place(this.home.x, lift, this.home.z, this._yaw, 0);
        }
        g.updateMatrixWorld(true);
        pose.pos.copy(SEAT);
        g.localToWorld(pose.pos);
        pose.roll = g.rotation.z * 0.5;
    }

    _place(x, y, z, yaw, roll, pitch = 0) {
        const g = this.group;
        const bob = this._bob;
        g.position.set(x, y + bob, z);
        g.rotation.set(pitch + this._bobP, yaw, roll + this._bobR, 'YXZ');
    }

    _rope() {
        const g = this.group;
        const rope = this.rope;
        const bow = new THREE.Vector3(0, 0.55, 1.7);
        g.localToWorld(bow);
        const to = new THREE.Vector3(this.bollard.x, this.bollard.y, this.bollard.z);
        const mid = bow.clone().add(to).multiplyScalar(0.5);
        rope.position.copy(mid);
        rope.scale.y = bow.distanceTo(to);
        rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(bow).normalize());
        rope.visible = this.k < 0.02;
    }

    // ----------------------------------------------------------------- update

    /** Idle bobbing, the wing flap and the transformation; drives the camera while aboard. */
    update(dt, t) {
        this._float(dt, t);
        const fly = this.phase === 'flight' ? 1 : 0;
        this.flap = lerp(this.flap, fly, 1 - Math.exp(-dt * 1.2));
        this._advance(dt);
        const beat = Math.floor((t * 1.7) / TAU + 0.25);
        if (this.flap > 0.3 && beat !== this._beat) this.onPhase?.('wingbeat');
        this._beat = beat;
        this._transform(t, dt);
        this._pose(dt);
        this._rope();
        if (this.busy) this._camera(dt);
    }

    /** Ride the swell: sit on the water at the hull's four corners, and bob gently once airborne. */
    _float(dt, t) {
        const { x, z } = this.home;
        const d = this.world.island.heightAt(x, z);
        const s0 = smoothstep(0, 0.3, THREE.MathUtils.clamp(-d / 12, 0, 1));
        const amp = lerp(0.25, 1, s0);
        const at = (lx, lz) => swellAt(x + lx, z + lz, t, amp);
        const bow = at(0, 1.7), stern = at(0, -1.7), port = at(-0.75, 0), star = at(0.75, 0);
        const rest = 0.1; // the hull floats a little proud of the surface so the swell never washes over the gunwale
        const air = smoothstep(0.3, 1, this.k);
        const wantY = lerp((bow + stern + port + star) / 4 + rest, Math.sin(t * 1.3) * 0.05, air);
        const wantP = lerp(-Math.atan2(bow - stern, 3.4), Math.sin(t * 1.1 + 1) * 0.02, air);
        const wantR = lerp(Math.atan2(star - port, 1.5), Math.sin(t * 0.9) * 0.03, air);
        const f = 1 - Math.exp(-dt * 8);
        this._bob = lerp(this._bob, wantY, f);
        this._bobP = lerp(this._bobP, wantP, f);
        this._bobR = lerp(this._bobR, wantR, f);
    }

    _advance(dt) {
        this.t += dt * (this.phase === 'show' && this.hurry ? 4 : 1);
        const ph = this.phase;
        if (ph === 'show') {
            const m = (this.t - SHOW_IN) / MORPH;
            this.k = smoothstep(0, 1, m);
            if (m > 0 && !this._sparked) {
                this._sparked = true;
                this.onPhase?.('transform');
            }
            if (this.t >= SHOW) {
                // the camera drops from where the cut scene left it into the seat
                const r = this.camera.rotation;
                this.from = { pos: this.camera.position.clone(), yaw: r.y, pitch: r.x };
                this._go('board');
            }
        } else if (ph === 'board') {
            if (this.t >= BOARD) {
                this.u = 0;
                this.home2 = null;
                this._course = this._yaw = this._bank = this.inward = 0;
                this.look = { yaw: 0, pitch: 0, t: 99 };
                this._seen = 0;
                this._go('flight');
            }
        } else if (ph === 'flight') {
            const h = this.home2;
            if (h) {
                // off at the speed it was flying, and easing to a stop over the mooring
                h.t = Math.min(h.T, h.t + dt);
                const x = h.t / h.T;
                h.s = h.m * x * (1 - x) * (1 - x) + x * x * (3 - 2 * x);
                if (x >= 1) this._go('unmorph');
            } else {
                this.u = Math.min(1, this.u + (dt * this._speed(this.u)) / this.length);
                const next = this.sights[this._seen];
                if (next && this.u >= next.u - 0.035) {   // (it comes into view a little before you draw level)
                    this._seen++;
                    this.onSight?.(next.name);
                }
                if (this.u >= 1) this._go('unmorph');
            }
        } else if (ph === 'unmorph') {
            this.k = 1 - smoothstep(0, 1, this.t / UNMORPH);
            if (this.t >= UNMORPH) {
                this.k = 0;
                this.home2 = null;
                this._yaw = 0;
                this._go('leave');
            }
        } else if (ph === 'leave' && this.t >= LEAVE) {
            const c = this.controls;
            c.teleport(this.stand.x, this.stand.z, 0);
            c.vel.set(0, 0);
            this.phase = 'idle';
            c.enabled = true;
            this.onDone?.();
        }
    }

    _transform(t, dt) {
        const k = this.k;
        const open = smoothstep(0.1, 0.75, k);
        const beat = Math.sin(t * 1.7) * 0.16 * this.flap;
        for (const { pivot, w } of this.wings) {
            pivot.visible = open > 0.01;
            pivot.scale.y = pivot.scale.z = lerp(0.2, 1, open);
            pivot.scale.x = Math.sign(pivot.scale.x || 1) * lerp(0.2, 1, open);
            // from hanging against the hull out to a gentle upward sweep
            pivot.rotation.z = lerp(-1.5, 0.22, open) + beat;
            w.rotation.y = lerp(0.5, 0, open);
        }
        // the glow is for the cut scene: from the seat it only washes out the wings and draws a band over the sea
        this._show = damp(this._show ?? 1, this.phase === 'flight' ? 0.12 : 1, 1.5, dt);
        this.featherMat.emissiveIntensity = k * 0.35 * this._show;
        this.haloMat.opacity = k * 0.5 * (this._show - 0.12) * (0.8 + 0.2 * Math.sin(t * 3));
        this.halo.scale.setScalar(1 + 0.04 * Math.sin(t * 3));
    }

    /** Camera from the rider's seat: blends in on boarding, looks inward on the circuit, blends out. */
    _camera(dt) {
        const cam = this.camera;
        const seat = this.pose.pos;
        const g = this.group;
        const bowYaw = g.rotation.y + Math.PI;
        let yaw = bowYaw, pitch = -0.1;
        if (this.phase === 'flight' || this.phase === 'unmorph') {
            // turn to face the island across the water (and a little ahead), then back to the bow for landing
            const u = this.phase === 'flight' ? this.u : 1;
            const want = this.home2 ? 0 : smoothstep(0.04, 0.12, u) * (1 - smoothstep(0.88, 0.96, u));
            this.inward = damp(this.inward, want, this.home2 ? 1.2 : 4, dt);
            const dx = -seat.x, dz = -seat.z;
            const inYaw = mixAngle(Math.atan2(-dx, -dz), bowYaw, 0.22);
            yaw = mixAngle(bowYaw, inYaw, this.inward);
            // on the way home over the garden, look down at it
            const down = this.home2 && this.phase === 'flight' ? 0.35 * Math.sin(Math.PI * this.home2.s) : 0;
            pitch = lerp(-0.1 - down, Math.atan2(5 - seat.y, Math.hypot(dx, dz)), this.inward);
            // wherever the rider has dragged the view, for a few seconds, and then back
            const l = this.look;
            l.t += dt;
            if (l.t > 4 || this.phase !== 'flight') {
                l.yaw = damp(l.yaw, 0, 1.5, dt);
                l.pitch = damp(l.pitch, 0, 1.5, dt);
            }
            yaw += l.yaw;
            pitch = clamp(pitch + l.pitch, -1.2, 1);
        }
        let k = 1, from = null, toPos = seat, toYaw = yaw, toPitch = pitch;
        if (this.phase === 'show') {
            // a slow orbit round the boat from the sea side, easing out of the player's own view
            const e = smoothstep(0, 1, this.t / SHOW);
            const a = 0.25 + 1.25 * e; // from the open-water side swinging round to the bow, so the dock isn't in the way
            const hover = LIFT * smoothstep(0.45, 1, this.k);
            const look = new THREE.Vector3(this.home.x, 0.9 + hover, this.home.z);
            const pos = new THREE.Vector3(look.x + Math.cos(a) * 7.5, 3.6 + 1.4 * e + hover * 0.5, look.z + Math.sin(a) * 7.5);
            const dx = look.x - pos.x, dy = look.y - pos.y, dz = look.z - pos.z;
            const sYaw = Math.atan2(-dx, -dz), sPitch = Math.atan2(dy, Math.hypot(dx, dz));
            const kIn = smoothstep(0, 1, this.t / SHOW_IN);
            cam.position.lerpVectors(this.from.pos, pos, kIn);
            cam.rotation.set(lerp(this.from.pitch, sPitch, kIn), mixAngle(this.from.yaw, sYaw, kIn), 0, 'YXZ');
            return;
        }
        if (this.phase === 'board') {
            from = this.from;
            k = smoothstep(0, 1, this.t / BOARD);
        } else if (this.phase === 'leave') {
            from = this.from;
            k = smoothstep(0, 1, this.t / LEAVE);
            const s = this.stand;
            toPos = new THREE.Vector3(s.x, this.world.walkHeight(s.x, s.z) + EYE, s.z);
            toYaw = 0;
            toPitch = -0.05;
            from = { pos: seat.clone(), yaw, pitch }; // the boat is at rest, so the seat is a fixed start
        }
        if (from) {
            cam.position.lerpVectors(from.pos, toPos, k);
            cam.rotation.set(lerp(from.pitch, toPitch, k), mixAngle(from.yaw, toYaw, k), 0, 'YXZ');
            if (this.phase === 'board') {
                // the seat pose is moving with the boat, so blend toward the live one
                cam.position.lerpVectors(from.pos, seat, k);
                cam.rotation.set(lerp(from.pitch, pitch, k), mixAngle(from.yaw, yaw, k), 0, 'YXZ');
            }
        } else {
            cam.position.copy(seat);
            cam.rotation.set(pitch, yaw, this.pose.roll, 'YXZ');
        }
    }
}
