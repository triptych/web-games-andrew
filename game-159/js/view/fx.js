// Effects: a pool of additive particles, a pool of beams (tower tracers, lightning), a pool of shockwave rings and the
// mortar shells in flight. Everything is pooled: nothing is allocated while the game runs. Colours above 1 are HDR, so
// the bloom pass picks them up.

import * as THREE from 'three';

const MAX_P = 2600;
const tmp = new THREE.Color();

export class Fx {
    constructor(scene) {
        this.scene = scene;
        // ---- particles
        this.n = 0;
        this.pos = new Float32Array(MAX_P * 3); this.col = new Float32Array(MAX_P * 3);
        this.size = new Float32Array(MAX_P); this.alpha = new Float32Array(MAX_P);
        this.vel = new Float32Array(MAX_P * 3); this.life = new Float32Array(MAX_P); this.ttl = new Float32Array(MAX_P);
        this.grav = new Float32Array(MAX_P); this.size0 = new Float32Array(MAX_P); this.col0 = new Float32Array(MAX_P * 3);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
        g.setDrawRange(0, 0);
        this.mat = new THREE.ShaderMaterial({
            uniforms: { scale: { value: 600 } },
            vertexShader: `attribute float size; attribute vec3 color; attribute float alpha; uniform float scale; varying vec3 vC; varying float vA;
                void main() { vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.0, size * scale / max(0.1, -mv.z)); }`,
            fragmentShader: `varying vec3 vC; varying float vA;
                void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = clamp(1.0 - d, 0.0, 1.0); a *= a; gl_FragColor = vec4(vC * a * vA, a * vA); }`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        this.points = new THREE.Points(g, this.mat);
        this.points.frustumCulled = false;
        scene.add(this.points);

        // ---- beams: unit boxes along z, stretched between two points
        const bg = new THREE.BoxGeometry(1, 1, 1);
        this.beams = [];
        for (let i = 0; i < 64; i++) {
            const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
            m.visible = false; m.frustumCulled = false; scene.add(m);
            this.beams.push({ m, life: 0, ttl: 1, w: 0.1, col: new THREE.Color() });
        }
        // ---- rings
        const rg = new THREE.RingGeometry(0.86, 1, 48); rg.rotateX(-Math.PI / 2);
        this.rings = [];
        for (let i = 0; i < 16; i++) {
            const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
            m.visible = false; m.frustumCulled = false; scene.add(m);
            this.rings.push({ m, life: 0, ttl: 1, r0: 0.3, r1: 3 });
        }
        // ---- mortar shells
        const sg = new THREE.SphereGeometry(0.22, 10, 8);
        this.shells = [];
        for (let i = 0; i < 8; i++) {
            const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.4), toneMapped: false }));
            m.visible = false; scene.add(m);
            this.shells.push({ m, life: 0, ttl: 1, a: new THREE.Vector3(), b: new THREE.Vector3(), h: 4 });
        }
    }

    /** One particle. */
    spawn(x, y, z, vx, vy, vz, hex, size, life, grav = 0, hdr = 2) {
        if (this.n >= MAX_P) return;
        const i = this.n++;
        this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
        this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
        tmp.set(hex);
        this.col0[i * 3] = tmp.r * hdr; this.col0[i * 3 + 1] = tmp.g * hdr; this.col0[i * 3 + 2] = tmp.b * hdr;
        this.size0[i] = size; this.life[i] = life; this.ttl[i] = life; this.grav[i] = grav;
    }

    /** A burst of `n` sparks around a point, in world coordinates (x, z on the floor, y up). */
    burst(x, y, z, hex, n = 16, speed = 4, size = 0.28, life = 0.6, grav = 6, hdr = 2) {
        for (let k = 0; k < n; k++) {
            const a = Math.random() * Math.PI * 2, up = Math.random() * 0.9 + 0.1, s = speed * (0.35 + Math.random() * 0.75);
            this.spawn(x, y, z, Math.cos(a) * s * (1 - up * 0.5), up * s * 0.9, Math.sin(a) * s * (1 - up * 0.5), hex, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.7), grav, hdr);
        }
    }

    beam(a, b, hex, width = 0.12, ttl = 0.12, hdr = 2.5) {
        const s = this.beams.find((q) => q.life <= 0);
        if (!s) return;
        s.life = s.ttl = ttl; s.w = width;
        s.col.set(hex).multiplyScalar(hdr);
        const len = a.distanceTo(b) || 0.01;
        s.m.position.copy(a).add(b).multiplyScalar(0.5);
        s.m.scale.set(width, width, len);
        s.m.lookAt(b);
        s.m.visible = true;
        s.m.material.color.copy(s.col);
    }

    ring(x, z, hex, r0 = 0.3, r1 = 3, ttl = 0.5, hdr = 2.5) {
        const s = this.rings.find((q) => q.life <= 0);
        if (!s) return;
        s.life = s.ttl = ttl; s.r0 = r0; s.r1 = r1;
        s.m.position.set(x, 0.08, z);
        s.m.material.color.set(hex).multiplyScalar(hdr);
        s.m.visible = true;
    }

    shell(a, b, ttl, height = 5) {
        const s = this.shells.find((q) => q.life <= 0);
        if (!s) return;
        s.life = s.ttl = ttl; s.a.copy(a); s.b.copy(b); s.h = height; s.m.visible = true;
    }

    update(dt, camera, height) {
        // particles: compact the live ones to the front
        const fov = THREE.MathUtils.degToRad(camera.fov);
        this.mat.uniforms.scale.value = (height * 0.5) / Math.tan(fov / 2) * (window.devicePixelRatio > 1 ? 1 : 1);
        let w = 0;
        for (let i = 0; i < this.n; i++) {
            const life = this.life[i] - dt;
            if (life <= 0) continue;
            const k = w++;
            if (k !== i) {
                for (let c = 0; c < 3; c++) { this.pos[k * 3 + c] = this.pos[i * 3 + c]; this.vel[k * 3 + c] = this.vel[i * 3 + c]; this.col0[k * 3 + c] = this.col0[i * 3 + c]; }
                this.size0[k] = this.size0[i]; this.ttl[k] = this.ttl[i]; this.grav[k] = this.grav[i];
            }
            this.life[k] = life;
            this.vel[k * 3 + 1] -= this.grav[k] * dt;
            this.pos[k * 3] += this.vel[k * 3] * dt; this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt; this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
            if (this.pos[k * 3 + 1] < 0.02 && this.grav[k] > 0) { this.pos[k * 3 + 1] = 0.02; this.vel[k * 3 + 1] *= -0.3; }
            const u = life / this.ttl[k];
            this.alpha[k] = Math.min(1, u * 2.2);
            this.size[k] = this.size0[k] * (0.4 + 0.6 * u);
            this.col[k * 3] = this.col0[k * 3]; this.col[k * 3 + 1] = this.col0[k * 3 + 1]; this.col[k * 3 + 2] = this.col0[k * 3 + 2];
        }
        this.n = w;
        const g = this.points.geometry;
        g.setDrawRange(0, w);
        for (const a of ['position', 'color', 'size', 'alpha']) g.attributes[a].needsUpdate = true;

        for (const s of this.beams) {
            if (s.life <= 0) continue;
            s.life -= dt;
            if (s.life <= 0) { s.m.visible = false; continue; }
            const u = s.life / s.ttl;
            s.m.material.opacity = u;
            s.m.scale.x = s.m.scale.y = s.w * (0.3 + 0.7 * u);
        }
        for (const s of this.rings) {
            if (s.life <= 0) continue;
            s.life -= dt;
            if (s.life <= 0) { s.m.visible = false; continue; }
            const u = 1 - s.life / s.ttl, r = s.r0 + (s.r1 - s.r0) * (1 - (1 - u) * (1 - u));
            s.m.scale.set(r, 1, r);
            s.m.material.opacity = (1 - u) * 0.9;
        }
        for (const s of this.shells) {
            if (s.life <= 0) continue;
            s.life -= dt;
            if (s.life <= 0) { s.m.visible = false; continue; }
            const u = 1 - s.life / s.ttl;
            s.m.position.lerpVectors(s.a, s.b, u);
            s.m.position.y += Math.sin(u * Math.PI) * s.h;
        }
    }
}
