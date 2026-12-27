// The brass lift at the far end of the Works: a cage in a lattice shaft that
// really goes down. Walk in, the gate folds shut, the needle over it swings
// from WORKS to FOUNDRY and the car sinks through the floor into a brick
// shaft; the Robot Foundry (foundry.js) picks the ride up from there. Coming
// back it rises out of the same shaft, opens its gate and lets you out.

import * as THREE from 'three';
import { Batch, xf, under } from './materials.js';
import { canvas, toTexture } from './textures.js';
import { clamp, lerp } from './util.js';

export const LIFT_R = 26.9;     // the car's middle, from the hall's centre
export const CAR_W = 3.2;
export const HOLE = CAR_W + 0.12; // the opening in the floor
const SHAFT = 16;               // how far down the brickwork goes
const GATE_T = 0.75, RISE_T = 2.3, RISE = 9;
const EYE = 1.65;
const LEAVES = 11;

export const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function dialTexture() {
    const c = canvas(320, 200), ctx = c.getContext('2d');
    ctx.fillStyle = '#1d140c';
    ctx.fillRect(0, 0, 320, 200);
    ctx.strokeStyle = '#d9b46a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(160, 178, 118, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(160 + Math.cos(a) * 104, 178 + Math.sin(a) * 104);
        ctx.lineTo(160 + Math.cos(a) * 118, 178 + Math.sin(a) * 118);
        ctx.stroke();
    }
    ctx.font = '700 30px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'left';
    ctx.fillText('WORKS', 14, 28, 130);
    ctx.fillStyle = '#ff9a6a';
    ctx.textAlign = 'right';
    ctx.fillText('FOUNDRY', 306, 28, 150);
    return toTexture(c);
}

export class WorksLift {
    /** @param {import('./works.js').Works} works @param {Batch} batch the hall's static batch */
    constructor(works, batch, signTex) {
        this.works = works;
        this.ride = null;
        const m = works.mats, scene = works.scene, r = LIFT_R, w = CAR_W, h = w / 2 + 0.25;
        const CEIL = works.ceil;
        // it faces the shaft in the middle of the hall (+z)
        const base = xf(0, 0, -r);
        const at = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => under(base, xf(x, y, z, ry, sx, sy, sz, rx, rz));
        const fixed = (geo, mat, matrix) => {
            const o = new THREE.Mesh(geo, mat);
            o.matrixAutoUpdate = false;
            o.matrix.copy(matrix);
            scene.add(o);
            return o;
        };

        // the lattice, up into the ceiling
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) batch.add('iron', new THREE.BoxGeometry(0.3, CEIL, 0.3), at(dx * h, CEIL / 2, dz * h));
        for (let y = 3.6; y < CEIL; y += 3.6) {
            for (const dz of [-1, 1]) batch.add('iron', new THREE.BoxGeometry(h * 2, 0.16, 0.16), at(0, y, dz * h));
            for (const dx of [-1, 1]) batch.add('iron', new THREE.BoxGeometry(0.16, 0.16, h * 2), at(dx * h, y, 0));
            if (y > 4) for (const dx of [-1, 1]) batch.add('iron', new THREE.BoxGeometry(0.1, Math.hypot(h * 2, 3.6), 0.1), at(dx * h, y - 1.8, 0, 0, 1, 1, 1, Math.atan2(h * 2, 3.6) * (Math.round(y / 3.6) % 2 ? 1 : -1)));
        }
        // the brick shaft under the floor, lit by a ladder of lamps that slide past as you ride
        const wall = new THREE.PlaneGeometry(HOLE, SHAFT);
        const uv = wall.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (HOLE / 5.2 / 12), uv.getY(i) * (SHAFT / 5 / 16));
        // (the pit's brick shows its back faces, so the planes face away from the car)
        for (const [x, z, ry] of [[0, -HOLE / 2, Math.PI], [0, HOLE / 2, 0], [-HOLE / 2, 0, -Math.PI / 2], [HOLE / 2, 0, Math.PI / 2]]) batch.add('pitWall', wall, at(x, -SHAFT / 2, z, ry));
        for (let y = -1.6; y > -SHAFT; y -= 2.2) {
            batch.add('iron', new THREE.BoxGeometry(HOLE, 0.1, 0.04), at(0, y - 0.7, HOLE / 2 - 0.02));
            for (const x of [-1.15, 1.15]) batch.add('lamp', new THREE.BoxGeometry(0.1, 0.34, 0.04), at(x, y, HOLE / 2 - 0.02));
        }
        fixed(new THREE.PlaneGeometry(HOLE, HOLE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.36, 0.12) }), at(0, -SHAFT + 0.02, 0));
        // an iron lip round the opening
        for (const s of [-1, 1]) {
            batch.add('iron', new THREE.BoxGeometry(HOLE + 0.24, 0.1, 0.12), at(0, -0.02, s * (HOLE / 2 + 0.06)));
            batch.add('iron', new THREE.BoxGeometry(0.12, 0.1, HOLE), at(s * (HOLE / 2 + 0.06), -0.02, 0));
        }
        // a hazard stripe across the threshold
        fixed(new THREE.PlaneGeometry(w, 0.4).rotateX(-Math.PI / 2), m.stripe, at(0, 0.03, h + 0.3));

        // the car, which moves
        const car = new Batch(), here = (x, y, z) => xf(x, y, z);
        car.add('grate', new THREE.BoxGeometry(w - 0.02, 0.1, w - 0.02), here(0, -0.03, 0));
        car.add('iron', new THREE.BoxGeometry(w, 0.16, w), here(0, 3.15, 0));
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) car.add('brass', new THREE.BoxGeometry(0.12, 3.1, 0.12), here(dx * (w / 2 - 0.06), 1.55, dz * (w / 2 - 0.06)));
        const bar = new THREE.CylinderGeometry(0.025, 0.025, 3.0, 5);
        for (let i = 1; i < 12; i++) {
            const t = -w / 2 + (i / 12) * w;
            for (const dx of [-1, 1]) car.add('brass', bar, here(dx * (w / 2 - 0.06), 1.55, t));
            car.add('brass', bar, here(t, 1.55, -w / 2 + 0.06));
        }
        for (const y of [1.05, 2.25]) {
            for (const dx of [-1, 1]) car.add('brass', new THREE.BoxGeometry(0.05, 0.05, w - 0.24), here(dx * (w / 2 - 0.06), y, 0));
            car.add('brass', new THREE.BoxGeometry(w - 0.24, 0.05, 0.05), here(0, y, -w / 2 + 0.06));
        }
        car.add('lamp', new THREE.SphereGeometry(0.16, 10, 8), here(0, 2.95, 0));
        this.car = new THREE.Group();
        this.car.add(car.build(m, { castShadow: false, receiveShadow: false }));
        this.car.position.z = -r;
        // the gate: leaves that fold to one side, on two rails
        this.gate = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m.brass, LEAVES + 3);
        this.gate.frustumCulled = false;
        this.car.add(this.gate);
        const light = new THREE.PointLight(0xffd8a0, 5, 8, 1.6);
        light.position.set(0, 2.6, 0);
        this.car.add(light);
        scene.add(this.car);

        // the dial over the gate says where the car is
        batch.add('bronze', new THREE.BoxGeometry(1.78, 1.13, 0.06), at(0, 3.85, h + 0.15));
        fixed(new THREE.PlaneGeometry(1.66, 1.01), new THREE.MeshBasicMaterial({ map: dialTexture(), color: 0xd8d8d8 }), at(0, 3.85, h + 0.19));
        const pivot = new THREE.Group();
        pivot.matrixAutoUpdate = false;
        pivot.matrix.copy(at(0, 3.45, h + 0.21));
        this.needle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.01).translate(0, 0.26, 0), new THREE.MeshBasicMaterial({ color: 0xff5a30 }));
        pivot.add(this.needle);
        scene.add(pivot);
        fixed(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshBasicMaterial({ map: signTex('▼ The Foundry', 'Robots, made below') }), at(0, 4.85, h + 0.19));

        // click anywhere in the car to walk in
        const hit = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, w), new THREE.MeshBasicMaterial());
        hit.visible = false;
        hit.matrixAutoUpdate = false;
        hit.matrix.copy(at(0, 1.6, 0));
        hit.matrixWorld.copy(hit.matrix);
        hit.userData.kind = 'lift';
        scene.add(hit);
        this.hit = hit;
        // the car's walls, so you go in through the gate
        for (const sx of [-1, 1]) for (let zz = -h; zz <= h + 0.01; zz += 0.5) works.colliders.push({ x: sx * (w / 2), z: -r + zz, r: 0.22 });
        for (let xx = -h; xx <= h + 0.01; xx += 0.5) works.colliders.push({ x: xx, z: -r - w / 2, r: 0.22 });
        this.setGate(1);
        this.setCar(0);
    }

    /** 1 open, 0 shut. */
    setGate(open) {
        this.gateOpen = open;
        const width = lerp(CAR_W - 0.24, 0.55, open), right = CAR_W / 2 - 0.12, z = CAR_W / 2 - 0.05;
        for (let i = 0; i < LEAVES; i++) this.gate.setMatrixAt(i, xf(right - (i / (LEAVES - 1)) * width, 1.5, z, 0, 0.03, 2.8, 0.03));
        [0.14, 1.5, 2.86].forEach((y, i) => this.gate.setMatrixAt(LEAVES + i, xf(right - width / 2, y, z, 0, width, 0.045, 0.04)));
        this.gate.instanceMatrix.needsUpdate = true;
    }

    /** The car's floor height (0 at the Works). */
    setCar(y) {
        this.y = y;
        this.car.position.y = y;
        // left is WORKS, right is FOUNDRY
        this.needle.rotation.z = lerp(0.95, -0.95, clamp(-y / RISE, 0, 1));
    }

    /**
     * Ride: 'down' calls `done` once the car is well under way (the screen fades from there);
     * 'up' brings the car up from the shaft and walks you out in front of it. With reduced
     * motion asked for there is no ride, only the fade.
     */
    start(dir, controls, sound, done) {
        const out = this.works.liftOut;
        this.stop();
        if (stillMotion()) {
            if (dir === 'up') controls.teleport(out.x, out.z, out.yaw);
            done?.();
            return;
        }
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        controls.teleport(0, -LIFT_R, dir === 'up' ? Math.PI : controls.yaw);
        controls.seated = true;
        this.controls = controls;
        this.sound = sound;
        this.ride = { dir, t: 0, done, yaw0: controls.yaw };
        if (dir === 'up') {
            this.setGate(0);
            this.setCar(-RISE);
            sound.motor(true);
        } else sound.gate();
        this._camera();
    }

    /** Leaving the hall, or the ride is over: everything back where it was. */
    stop() {
        if (!this.ride) return;
        this.ride = null;
        this.controls.seated = false;
        this.sound.motor(false);
        this.setGate(1);
        this.setCar(0);
    }

    _camera() {
        const c = this.controls;
        c.camera.position.set(0, this.y + EYE, -LIFT_R);
        c.camera.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
    }

    update(dt) {
        const r = this.ride;
        if (!r) return;
        r.t += dt;
        if (r.dir === 'down') {
            this.setGate(1 - clamp(r.t / GATE_T, 0, 1));
            // turn to face the gate unless they are looking round for themselves
            if (!r.looked && this.controls.look?.moved) r.looked = true;
            if (!r.looked) {
                const d = Math.atan2(Math.sin(Math.PI - this.controls.yaw), Math.cos(Math.PI - this.controls.yaw));
                this.controls.yaw += d * (1 - Math.exp(-dt * 4));
            }
            const q = Math.max(0, r.t - GATE_T);
            if (q > 0 && !r.moving) {
                r.moving = true;
                this.sound.motor(true);
            }
            this.setCar(-Math.min(SHAFT - 3, q < 1 ? 1.8 * q * q : 1.8 + 3.6 * (q - 1)));
            this._camera();
            if (q > 1.5 && r.done) {
                const done = r.done;
                r.done = null;
                done();
            }
        } else {
            const q = clamp(r.t / RISE_T, 0, 1);
            this.setCar(-RISE * (1 - q) * (1 - q));
            this._camera();
            if (q >= 1) {
                if (!r.rang) {
                    r.rang = true;
                    this.sound.motor(false);
                    this.sound.ding();
                    this.sound.gate();
                }
                this.setGate(clamp((r.t - RISE_T) / GATE_T, 0, 1));
                if (r.t > RISE_T + GATE_T) {
                    const c = this.controls, out = this.works.liftOut;
                    this.stop();
                    c.route = null;
                    c.walkTo([{ x: out.x, z: out.z }]); // any key or tap takes over
                }
            }
        }
    }
}
