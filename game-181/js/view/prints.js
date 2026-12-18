// Footprints: each step leaves a small hollow in the sand. Dry sand keeps them; the wash smooths away the ones
// it runs over, and prints made in the water never last.

import * as THREE from 'three';
import { ground } from '../sim/shore.js';
import { swash, waterline } from '../sim/shore.js';

const MAX = 600;

function footTexture() {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 38, 2, 16, 38, 16);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(16, 38, 9, 20, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(9 + i * 3.6, 12 - Math.abs(i - 1) * 1.3, 2.2 - i * 0.25, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    return t;
}

export class Prints {
    constructor(scene, view) {
        this.view = view;
        const geo = new THREE.PlaneGeometry(0.15, 0.28).rotateX(-Math.PI / 2).rotateY(Math.PI);   // toes toward +z, the way you face
        const mat = new THREE.MeshBasicMaterial({ map: footTexture(), color: 0x6b5640, transparent: true, depthWrite: false, opacity: 0.2 });
        this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.mesh.count = 0;
        this.mesh.renderOrder = 1;
        this.mesh.frustumCulled = false;
        scene.add(this.mesh);
        this.list = [];
        this.side = 1;
        this.m4 = new THREE.Matrix4();
        this.q = new THREE.Quaternion();
        this.e = new THREE.Euler();
        this.v = new THREE.Vector3();
        this.s = new THREE.Vector3();
        this.dirty = false;
    }

    clear() { this.list.length = 0; this.dirty = true; }

    add(e, G) {
        if (e.surf === 'water') return;
        this.side = -this.side;
        const f = G.player.face;
        const ox = -Math.sin(f) * 0.11 * this.side, oy = Math.cos(f) * 0.11 * this.side;
        this.list.push({ x: e.x + ox, y: e.y + oy, f, life: 1 });
        if (this.list.length > MAX) this.list.shift();
        this.dirty = true;
    }

    frame(G, dt) {
        // the water erases what it covers
        const wl = waterline(G.sea);
        for (let i = this.list.length - 1; i >= 0; i--) {
            const p = this.list[i];
            if (p.y > wl - swash(p.x, this.view.waveT).run) { p.life -= dt * 1.6; this.dirty = true; }
            if (p.life <= 0) this.list.splice(i, 1);
        }
        if (!this.dirty) return;
        this.dirty = false;
        let n = 0;
        for (const p of this.list) {
            this.e.set(0, Math.atan2(Math.cos(p.f), -Math.sin(p.f)), 0);
            this.q.setFromEuler(this.e);
            this.v.set(p.x, ground(p.x, p.y) + 0.01, -p.y);
            const k = Math.max(0.01, p.life);
            this.s.set(k, 1, k);
            this.m4.compose(this.v, this.q, this.s);
            this.mesh.setMatrixAt(n++, this.m4);
        }
        this.mesh.count = n;
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}
