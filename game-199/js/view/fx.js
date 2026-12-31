// Flying brick pieces, dust and explosions: fixed pools, no allocation while playing.

import * as THREE from 'three';

const BITS = 280, PUFFS = 26;

function softDot() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
}

export class Fx {
    constructor(scene) {
        this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.next = 0; this.np = 0; this.colours = []; this.g = 12;
        this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), BITS);
        this.mesh.frustumCulled = false; this.mesh.castShadow = true;
        this.bits = Array.from({ length: BITS }, (_, i) => { this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.c.set(0xffffff)); return { life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: 0.2 }; });
        const map = softDot();
        this.puffs = Array.from({ length: PUFFS }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, life: 0, max: 1, size: 1, grow: 1, hot: false, v: new THREE.Vector3() }; });
        this.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false })); this.flash.visible = false; this.fl = 0; this.fr = 1;
        scene.add(this.mesh, this.flash);
    }
    skin(al, colours) { this.colours = colours; this.g = al.gravity; }

    burst(e, al) {
        const col = e.k === 'p' ? 0xf4efe2 : e.k === '=' ? 0xc98d55 : this.colours[e.k === 's' ? 10 : e.k === 't' ? 11 : al.skins[e.k === 'a' ? 0 : 1]];
        const n = e.k === '=' ? 14 : 9;
        for (let i = 0; i < n; i++) {
            const b = this.bits[this.next], id = this.next; this.next = (this.next + 1) % BITS;
            b.life = 0.9 + Math.random() * 0.7; b.s = 0.12 + Math.random() * 0.24;
            b.p.set(e.x + (Math.random() - 0.5) * e.w, e.y + (Math.random() - 0.5) * 0.8, e.z + (Math.random() - 0.5) * 0.8);
            b.v.set((Math.random() - 0.5) * 8, 1.5 + Math.random() * 5, (Math.random() - 0.35) * 7); b.r.set(Math.random() * 6, Math.random() * 6, 0);
            this.mesh.setColorAt(id, this.c.set(col).multiplyScalar(0.75 + Math.random() * 0.4));
        }
        this.mesh.instanceColor.needsUpdate = true;
        this.puff(e.x, e.y, e.z + 0.3, 1);
    }
    puff(x, y, z, n, hot = false) {
        for (let i = 0; i < n; i++) {
            const p = this.puffs[this.np]; this.np = (this.np + 1) % PUFFS;
            p.life = p.max = hot ? 0.55 : 0.7; p.size = hot ? 1.6 : 0.7; p.grow = hot ? 5 : 2.2; p.hot = hot; p.v.set((Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2);
            p.s.position.set(x + (Math.random() - 0.5) * n * 0.25, y + (Math.random() - 0.5) * 0.4, z); p.s.material.color.set(hot ? 0xff9a3c : 0xcfc4bb); p.s.visible = true;
        }
    }
    boom(e) { this.fl = 1; this.fr = e.r; this.flash.position.set(e.x, e.y, e.z); this.flash.material.color.set(e.src === 'tnt' ? 0xffb14a : 0xff8a3a); this.puff(e.x, e.y, e.z + 0.6, 6, true); }

    frame(dt) {
        let any = false;
        this.bits.forEach((b, i) => {
            if (b.life <= 0) return; any = true;
            b.life -= dt; b.v.y -= this.g * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.v.z * dt; b.r.y += b.v.x * dt;
            if (b.p.y < b.s / 2 && Math.abs(b.p.x) < 6.2) { b.p.y = b.s / 2; b.v.y *= -0.35; b.v.x *= 0.7; b.v.z *= 0.7; }
            this.o.position.copy(b.p); this.o.rotation.copy(b.r); this.o.scale.setScalar(b.life <= 0 ? 0 : b.s * Math.min(1, b.life * 3)); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
        });
        if (any) this.mesh.instanceMatrix.needsUpdate = true;
        for (const p of this.puffs) {
            if (p.life <= 0) continue;
            p.life -= dt; const k = Math.max(0, p.life / p.max); p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size + (1 - k) * p.grow); p.s.material.opacity = k * (p.hot ? 0.8 : 0.4); p.s.visible = p.life > 0;
        }
        this.fl = Math.max(0, this.fl - dt * 4); this.flash.visible = this.fl > 0; this.flash.scale.setScalar(this.fr * (1.05 - this.fl * 0.6)); this.flash.material.opacity = this.fl * 0.55;
    }
}
