// Surface effects: a particle pool (sparks, blood, ash, smoke, embers), tracers, a small pool of
// point lights (muzzle flashes, explosions, lightning), telegraph rings, lightning bolts, and the
// weather that follows the camera. Nothing here reads or writes the sim; fpsview feeds it events.

import * as THREE from 'three';

const MAX_P = 1400;

function dotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 16, 16);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    return t;
}

export class FX {
    constructor(scene) {
        this.scene = scene;
        this.dot = dotTexture();
        // ---------------------------------------------- particles: one Points, CPU-updated
        this.p = { x: new Float32Array(MAX_P), y: new Float32Array(MAX_P), z: new Float32Array(MAX_P), vx: new Float32Array(MAX_P), vy: new Float32Array(MAX_P), vz: new Float32Array(MAX_P), life: new Float32Array(MAX_P), max: new Float32Array(MAX_P), grav: new Float32Array(MAX_P), drag: new Float32Array(MAX_P) };
        this.n = 0; this.next = 0;
        const g = new THREE.BufferGeometry();
        this.pos = new Float32Array(MAX_P * 3);
        this.col = new Float32Array(MAX_P * 3);
        this.base = new Float32Array(MAX_P * 3);
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
        g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
        this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.35, map: this.dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
        this.points.frustumCulled = false;
        scene.add(this.points);
        // ---------------------------------------------- tracers: line segments that fade
        this.lines = [];
        // ---------------------------------------------- lights
        this.lights = [];
        for (let i = 0; i < 6; i++) {
            const l = new THREE.PointLight(0xffffff, 0, 14, 1.6);
            l.userData.t = 0;
            scene.add(l);
            this.lights.push(l);
        }
        // ---------------------------------------------- telegraph rings and other timed meshes
        this.timed = [];
        this.ringGeo = new THREE.RingGeometry(0.85, 1, 32);
        this.ringGeo.rotateX(-Math.PI / 2);
        this.discGeo = new THREE.CircleGeometry(1, 24);
        this.discGeo.rotateX(-Math.PI / 2);
    }

    // ------------------------------------------------------------------ particles
    burst(x, y, z, n, { color = [1, 0.8, 0.4], speed = 6, up = 2, life = 0.6, grav = 12, drag = 1.5, spread = 1 } = {}) {
        const P = this.p;
        for (let k = 0; k < n; k++) {
            const i = this.next; this.next = (this.next + 1) % MAX_P;
            const a = Math.random() * Math.PI * 2, b = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7);
            const r = Math.sqrt(1 - b * b);
            P.x[i] = x + (Math.random() - 0.5) * 0.2 * spread; P.y[i] = y; P.z[i] = z + (Math.random() - 0.5) * 0.2 * spread;
            P.vx[i] = Math.cos(a) * r * s; P.vy[i] = b * s * 0.6 + up; P.vz[i] = Math.sin(a) * r * s;
            P.life[i] = P.max[i] = life * (0.6 + Math.random() * 0.6);
            P.grav[i] = grav; P.drag[i] = drag;
            this.base[i * 3] = color[0]; this.base[i * 3 + 1] = color[1]; this.base[i * 3 + 2] = color[2];
        }
        this.n = Math.min(MAX_P, this.n + n);
    }

    // ------------------------------------------------------------------ tracers
    tracer(a, b, color = 0x9fe8ff, life = 0.08) {
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
        const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
        const line = new THREE.Line(g, m);
        this.scene.add(line);
        this.lines.push({ line, t: life, max: life });
    }

    /** A jagged lightning bolt from the sky to (x, y, z). */
    bolt(x, y, z) {
        const pts = [];
        let px = x + (Math.random() - 0.5) * 6, pz = z + (Math.random() - 0.5) * 6;
        for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            pts.push(new THREE.Vector3(px + (x - px) * t + (k && k < 10 ? (Math.random() - 0.5) * 2.4 : 0), y + 45 * (1 - t), pz + (z - pz) * t + (k && k < 10 ? (Math.random() - 0.5) * 2.4 : 0)));
        }
        const g = new THREE.BufferGeometry().setFromPoints(pts);
        for (let w = 0; w < 2; w++) {
            const m = new THREE.LineBasicMaterial({ color: w ? 0x8fb8ff : 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
            const line = new THREE.Line(g, m);
            if (w) line.position.x += 0.15;
            this.scene.add(line);
            this.lines.push({ line, t: 0.25, max: 0.25, keepGeo: w === 1 });
        }
        this.light(x, y + 3, z, 0xbfd8ff, 60, 0.25, 40);
        this.burst(x, y + 0.2, z, 40, { color: [0.7, 0.85, 1], speed: 9, up: 4, life: 0.5 });
    }

    // ------------------------------------------------------------------ lights
    light(x, y, z, color, intensity, life, dist = 14) {
        let best = this.lights[0];
        for (const l of this.lights) if (l.userData.t < best.userData.t) best = l;
        best.position.set(x, y, z);
        best.color.setHex(color);
        best.distance = dist;
        best.userData.t = life; best.userData.max = life; best.userData.i = intensity;
        best.intensity = intensity;
    }

    // ------------------------------------------------------------------ telegraphs
    /** A pulsing ring on the ground that fills in over `t` seconds. */
    ring(x, y, z, r, t, color = 0xffd060) {
        const outer = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        const inner = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        outer.position.set(x, y + 0.08, z); outer.scale.setScalar(r);
        inner.position.set(x, y + 0.07, z); inner.scale.setScalar(0.01);
        this.scene.add(outer, inner);
        this.timed.push({ kind: 'ring', outer, inner, r, t, max: t });
    }

    /** A column (vent eruption, toxic cloud) for `t` seconds. */
    column(x, y, z, r, h, t, color, opacity = 0.5) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        m.position.set(x, y + h / 2, z);
        this.scene.add(m);
        this.timed.push({ kind: 'column', mesh: m, t, max: t, op: opacity });
    }

    sphere(x, y, z, r, t, color, opacity = 0.45) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
        m.position.set(x, y, z); m.scale.setScalar(r * 0.3);
        this.scene.add(m);
        this.timed.push({ kind: 'sphere', mesh: m, r, t, max: t, op: opacity });
    }

    // ------------------------------------------------------------------ frame
    update(dt) {
        const P = this.p;
        for (let i = 0; i < MAX_P; i++) {
            if (P.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
            P.life[i] -= dt;
            const d = Math.max(0, 1 - P.drag[i] * dt);
            P.vx[i] *= d; P.vz[i] *= d; P.vy[i] = P.vy[i] * d - P.grav[i] * dt;
            P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
            const k = Math.max(0, P.life[i] / P.max[i]);
            this.pos[i * 3] = P.x[i]; this.pos[i * 3 + 1] = P.y[i]; this.pos[i * 3 + 2] = P.z[i];
            this.col[i * 3] = this.base[i * 3] * k; this.col[i * 3 + 1] = this.base[i * 3 + 1] * k; this.col[i * 3 + 2] = this.base[i * 3 + 2] * k;
        }
        this.points.geometry.attributes.position.needsUpdate = true;
        this.points.geometry.attributes.color.needsUpdate = true;
        for (const l of this.lines) {
            l.t -= dt;
            l.line.material.opacity = Math.max(0, l.t / l.max);
            if (l.t <= 0) { this.scene.remove(l.line); if (!l.keepGeo) l.line.geometry.dispose(); l.line.material.dispose(); }
        }
        this.lines = this.lines.filter((l) => l.t > 0);
        for (const l of this.lights) {
            if (l.userData.t <= 0) { l.intensity = 0; continue; }
            l.userData.t -= dt;
            l.intensity = l.userData.i * Math.max(0, l.userData.t / l.userData.max);
        }
        for (const o of this.timed) {
            o.t -= dt;
            const k = Math.max(0, o.t / o.max);
            if (o.kind === 'ring') {
                o.inner.scale.setScalar(Math.max(0.01, o.r * (1 - k)));
                o.outer.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(o.t * 14));
            } else if (o.kind === 'column') o.mesh.material.opacity = o.op * Math.min(1, k * 3);
            else if (o.kind === 'sphere') { o.mesh.scale.setScalar(o.r * (1 - k * 0.6)); o.mesh.material.opacity = o.op * Math.min(1, k * 2); }
            if (o.t <= 0) {
                for (const m of [o.outer, o.inner, o.mesh]) {
                    if (!m) continue;
                    this.scene.remove(m);
                    if (m.geometry !== this.ringGeo && m.geometry !== this.discGeo) m.geometry.dispose();
                    m.material.dispose();
                }
            }
        }
        this.timed = this.timed.filter((o) => o.t > 0);
    }

    dispose() {
        for (const l of this.lines) { this.scene.remove(l.line); l.line.material.dispose(); }
        for (const o of this.timed) for (const m of [o.outer, o.inner, o.mesh]) if (m) { this.scene.remove(m); m.material.dispose(); }
        this.points.geometry.dispose(); this.points.material.dispose();
        this.dot.dispose();
        this.ringGeo.dispose(); this.discGeo.dispose();
        for (const l of this.lights) this.scene.remove(l);
    }
}

/** Weather that follows the camera: rain streaks, ash, embers or spores. */
export class Weather {
    constructor(scene, biome, dot) {
        this.kind = { storm: 'rain', ash: 'ash', volcanic: 'ember', marsh: 'spore' }[biome];
        const N = this.kind === 'rain' ? 1400 : 700;
        this.N = N;
        const g = new THREE.BufferGeometry();
        this.pos = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) { this.pos[i * 3] = (Math.random() - 0.5) * 50; this.pos[i * 3 + 1] = Math.random() * 25; this.pos[i * 3 + 2] = (Math.random() - 0.5) * 50; }
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
        const color = { rain: 0x9fb4d8, ash: 0xb0a8a0, ember: 0xff8a3a, spore: 0xa8ffcf }[this.kind];
        const size = { rain: 0.09, ash: 0.16, ember: 0.14, spore: 0.18 }[this.kind];
        this.mat = new THREE.PointsMaterial({ color, size, map: dot, transparent: true, opacity: 0.8, depthWrite: false, blending: this.kind === 'ember' || this.kind === 'spore' ? THREE.AdditiveBlending : THREE.NormalBlending });
        this.points = new THREE.Points(g, this.mat);
        this.points.frustumCulled = false;
        scene.add(this.points);
        this.speed = { rain: 26, ash: 1.8, ember: -1.5, spore: -0.4 }[this.kind];
        this.cx = 0; this.cz = 0;
    }
    update(dt, cam, storm, wind) {
        const P = this.pos, N = this.N;
        const fall = this.speed * (0.6 + storm * 0.8);
        const wx = (wind?.x || 0) * 0.6 + (this.kind === 'rain' ? 3 + storm * 6 : 0.8), wz = (wind?.z || 0) * 0.6;
        for (let i = 0; i < N; i++) {
            let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
            y -= fall * dt; x += wx * dt; z += wz * dt;
            if (this.kind === 'spore' || this.kind === 'ash') { x += Math.sin(y * 0.7 + i) * dt * 0.5; }
            // wrap into a 50 m box round the camera
            const rx = x - cam.x, rz = z - cam.z;
            if (rx > 25) x -= 50; else if (rx < -25) x += 50;
            if (rz > 25) z -= 50; else if (rz < -25) z += 50;
            if (y < cam.y - 8) y += 30; else if (y > cam.y + 22) y -= 30;
            P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
        }
        this.points.geometry.attributes.position.needsUpdate = true;
        this.mat.opacity = 0.45 + storm * 0.45;
    }
    dispose() { this.points.parent?.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
}
