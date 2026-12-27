// Aurum's ring arm: a brass post on the plinth holds a ring out over the edge
// of the turning platform, as old carousels did. Ride past and click it (or
// press Space) to catch it; another drops into its place. Three in four are
// steel and the fourth is the brass one, which makes the whole machine light up.

import * as THREE from 'three';
import { TAU, clamp, angleDiff, smoothstep } from './util.js';
import { M } from './carousel-creatures.js';

const R_POST = 6.28, R_RING = 5.86;  // from the middle: outside the platform, and just over its edge
const Y_RING = 3.1;                  // about a rider's eye height
const AHEAD = 1.15, BEHIND = -0.12;  // the part of the circle, in radians before the ring, it can be caught from
const CYCLE = 4;                     // every fourth ring is the brass one

const _p = new THREE.Vector3(), _f = new THREE.Vector3();

export class RingArm {
    /** `angle` is where the post stands round the plinth; `centre` the middle of the machine. */
    constructor(world, batch, centre, angle) {
        this.angle = angle;
        this.served = 0;      // rings caught since the garden opened: decides which is brass
        this.t = 0;           // time since the arm was last emptied
        this.state = 'ready'; // 'ready' on the arm, 'caught' flying to the rider, 'empty' until the next drops
        const at = (r, y) => [Math.sin(angle) * r, y, Math.cos(angle) * r];
        batch.add('brass', new THREE.CylinderGeometry(0.035, 0.05, 2.95, 8), M(at(R_POST, 0.5 + 1.475)));
        batch.add('brass', new THREE.CylinderGeometry(0.11, 0.13, 0.1, 12), M(at(R_POST, 0.55)));
        batch.add('brass', new THREE.BoxGeometry(0.05, 0.05, R_POST - R_RING + 0.05), M(at((R_POST + R_RING) / 2, 3.38), [0, angle, 0]));
        batch.add('brass', new THREE.CylinderGeometry(0.012, 0.012, 0.13, 5), M(at(R_RING, 3.3)));
        // a griffin's head on the post, looking in at the riders
        batch.add('brass', new THREE.SphereGeometry(0.1, 12, 9), M(at(R_POST, 3.5)));
        batch.add('brass', new THREE.ConeGeometry(0.05, 0.16, 8).rotateX(-Math.PI / 2), M(at(R_POST - 0.13, 3.48), [0, angle, 0]));
        const ox = Math.cos(angle) * 0.055, oz = -Math.sin(angle) * 0.055;
        for (const s of [-1, 1]) {
            const [x, y, z] = at(R_POST + 0.02, 3.62);
            batch.add('brass', new THREE.ConeGeometry(0.03, 0.12, 6), M([x + ox * s, y, z + oz * s]));
        }
        this.steel = new THREE.MeshStandardMaterial({ color: 0xd8e4f0, emissive: 0x9fc4ff, emissiveIntensity: 0.1, roughness: 0.2, metalness: 0.8 });
        this.brass = new THREE.MeshStandardMaterial({ color: 0xffc040, emissive: 0xffa010, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.8 });
        this.mesh = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 8, 24), this.steel);
        this.mesh.castShadow = false;
        // it hangs across the way you come, so it reads as a ring from the saddle
        this.home = new THREE.Vector3(...at(R_RING, Y_RING)).add(centre);
        this.yaw = angle + Math.PI / 2;
        this.mesh.position.copy(this.home);
        this.mesh.rotation.y = this.yaw;
        world.root.add(this.mesh);
    }

    get isBrass() {
        return this.served % CYCLE === CYCLE - 1;
    }

    /** How far round the ring still is from a rider at world angle `a`: positive ahead, in radians. */
    ahead(a) {
        return angleDiff(a, this.angle);
    }

    reachable(a) {
        const d = this.ahead(a);
        return this.state === 'ready' && this.t > 0.3 && d > BEHIND && d < AHEAD;
    }

    /** Take it: returns { brass, left } where `left` is how many more until a brass one. */
    take() {
        const brass = this.isBrass;
        this.served++;
        this.state = 'caught';
        this.t = 0;
        this.from = this.mesh.position.clone();
        return { brass, left: CYCLE - 1 - (this.served % CYCLE) };
    }

    /** `inReach`: a rider could take it now, so it glints to say so. */
    update(dt, t, night, camera, inReach) {
        const m = this.mesh;
        this.t += dt;
        if (this.state === 'caught') {
            // to your hand, low in the view, and away
            const k = clamp(this.t / 0.5, 0, 1);
            camera.getWorldDirection(_f);
            _p.copy(camera.position).addScaledVector(_f, 0.75);
            _p.y -= 0.22;
            m.position.lerpVectors(this.from, _p, smoothstep(0, 0.7, k));
            m.rotation.y += dt * 14;
            m.scale.setScalar(k < 0.7 ? 1 - k * 0.6 : Math.max(0.001, (1 - k) / 0.3 * 0.58));
            if (k >= 1) {
                this.state = 'empty';
                this.t = 0;
                m.visible = false;
            }
            return;
        }
        if (this.state === 'empty') {
            if (this.t < 1.5) return;
            this.state = 'ready';
            this.t = 0;
            m.visible = true;
            m.material = this.isBrass ? this.brass : this.steel;
            m.position.copy(this.home);
        }
        const grow = smoothstep(0, 0.35, this.t);
        const glint = inReach ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
        m.scale.setScalar(Math.max(0.001, grow * (inReach ? 1.35 + glint * 0.25 : 1)));
        m.rotation.y = this.yaw + Math.sin(t * 1.3) * 0.15;
        m.material.emissiveIntensity = (m.material === this.brass ? 0.35 : 0.08) + night * 0.25 + (inReach ? (0.5 + glint * 0.9) * (1 - night * 0.5) : 0);
    }
}

export const RING_ANGLE = 0.13 * TAU; // round from the gap that faces the hub, clear of the lamps
