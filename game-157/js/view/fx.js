// Particles: a pool of soft additive sprites for sparks, spell bursts, restoration motes and shatters.

import * as THREE from 'three';

export const KIND_COLOR = {
    blade: 0xfff0d0, spear: 0xe8f0ff, bow: 0xf0e0c0, staff: 0xffe6b0, dagger: 0xd8d0ff,
    fire: 0xff7a2a, frost: 0x9fe4ff, storm: 0xfff27a, light: 0xffe9a0, shadow: 0xb07aff, earth: 0xc99a5a, tide: 0x4fc4ff,
    hollow: 0xb4a6d8, heal: 0x8cf09a, restore: 0xc9ffd4, break: 0xffcf5a, ember: 0xffa24a,
};

function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export class FX {
    constructor(scene, n = 420) {
        this.scene = scene;
        const tex = glowTexture();
        this.pool = [];
        for (let i = 0; i < n; i++) {
            const m = new THREE.SpriteMaterial({ map: tex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
            const s = new THREE.Sprite(m);
            s.visible = false;
            scene.add(s);
            this.pool.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grav: 0, size: 1, grow: 0 });
        }
        this.next = 0;
    }

    spawn(x, y, z, { color = 0xffffff, vx = 0, vy = 0, vz = 0, life = 0.8, size = 0.4, grav = 0, grow = 0, glow = 1.6 } = {}) {
        const p = this.pool[this.next];
        this.next = (this.next + 1) % this.pool.length;
        p.s.position.set(x, y, z);
        p.s.visible = true;
        const c = new THREE.Color(color).multiplyScalar(glow);
        p.s.material.color.copy(c);
        p.life = life; p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.grav = grav; p.size = size; p.grow = grow;
        p.s.scale.setScalar(size);
        return p;
    }

    burst(pos, color, n = 24, speed = 3, opts = {}) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * Math.PI;
            const v = speed * (0.4 + Math.random() * 0.8);
            this.spawn(pos.x, pos.y, pos.z, { color, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 1, vz: Math.sin(a) * Math.cos(e) * v, life: 0.5 + Math.random() * 0.5, size: 0.25 + Math.random() * 0.3, grav: -4, ...opts });
        }
    }

    /** Motes rising gently: a restoration or a heal. */
    rise(pos, color, n = 30, spread = 0.8) {
        for (let i = 0; i < n; i++) {
            this.spawn(pos.x + (Math.random() - 0.5) * spread, pos.y + Math.random() * 1.6, pos.z + (Math.random() - 0.5) * spread,
                { color, vy: 0.8 + Math.random() * 1.4, vx: (Math.random() - 0.5) * 0.3, vz: (Math.random() - 0.5) * 0.3, life: 1 + Math.random() * 0.9, size: 0.18 + Math.random() * 0.2 });
        }
    }

    /** A glowing ball that flies from a to b over `dur` seconds, trailing sparks. */
    bolt(a, b, color, dur = 0.35) {
        const p = this.spawn(a.x, a.y, a.z, { color, life: dur, size: 0.7, glow: 2.4 });
        p.vx = (b.x - a.x) / dur; p.vy = (b.y - a.y) / dur; p.vz = (b.z - a.z) / dur;
        p.trail = color;
    }

    update(dt) {
        for (const p of this.pool) {
            if (!p.s.visible) continue;
            p.life -= dt;
            if (p.life <= 0) { p.s.visible = false; p.trail = null; continue; }
            p.vy += p.grav * dt;
            p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
            const k = p.life / p.max;
            p.s.material.opacity = Math.min(1, k * 2);
            p.s.scale.setScalar(p.size * (1 + p.grow * (1 - k)));
            if (p.trail && Math.random() < 0.8) this.spawn(p.s.position.x, p.s.position.y, p.s.position.z, { color: p.trail, life: 0.3, size: 0.3, grav: 0 });
        }
    }
}
