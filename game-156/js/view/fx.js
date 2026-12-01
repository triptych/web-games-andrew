// Particles: one InstancedMesh of small cubes. Chunky square sparks suit the low-res look.
// The view's own random numbers are fine here: effects never touch the simulation.

import * as THREE from 'three';

const MAX = 700;

export class Fx {
    constructor(scene) {
        this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), MAX);
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.mesh.frustumCulled = false;
        scene.add(this.mesh);
        this.ps = [];
        this.free = [];
        for (let i = 0; i < MAX; i++) { this.free.push(i); this.hide(i); this.mesh.setColorAt(i, new THREE.Color(0xffffff)); }
        this.m = new THREE.Matrix4();
        this.c = new THREE.Color();
        this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    }

    hide(i) { this.mesh.setMatrixAt(i, this.zero ?? new THREE.Matrix4().makeScale(0, 0, 0)); }

    add(x, y, z, vx, vy, vz, color, life, size, grav) {
        const i = this.free.pop();
        if (i === undefined) return;
        this.c.setHex(color);
        this.mesh.setColorAt(i, this.c);
        this.mesh.instanceColor.needsUpdate = true;
        this.ps.push({ i, x, y, z, vx, vy, vz, life, max: life, size, grav });
    }

    /** n cubes flying out from a point. `up` adds a little lift so the burst fountains. */
    burst(x, y, z, color, n = 10, speed = 6, life = 0.6, grav = 6) {
        for (let k = 0; k < n; k++) {
            const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
            const s = speed * (0.35 + Math.random() * 0.65);
            this.add(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s * 0.7 + speed * 0.25, Math.sin(a) * Math.cos(b) * s, color, life * (0.6 + Math.random() * 0.6), 0.14 + Math.random() * 0.2, grav);
        }
    }

    /** One soft puff that rises and fades: dust, smoke, a pizza's slipstream. */
    puff(x, y, z, color, size = 0.5) {
        this.add(x + (Math.random() - 0.5) * 0.3, y, z, (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, 1.5 + Math.random(), color, 0.35 + Math.random() * 0.25, 0.14 * size + 0.1, -1);
    }

    update(dt) {
        for (let k = this.ps.length - 1; k >= 0; k--) {
            const p = this.ps[k];
            p.life -= dt;
            if (p.life <= 0) { this.hide(p.i); this.free.push(p.i); this.ps.splice(k, 1); continue; }
            p.vy -= p.grav * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; }
            const s = p.size * Math.min(1, (p.life / p.max) * 2);
            this.m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
            this.mesh.setMatrixAt(p.i, this.m);
        }
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}
