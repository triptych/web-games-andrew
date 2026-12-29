// Juice: sparks, shards of the tokens themselves, rings, beams, coins that bounce down the table, and score popups.
import { THREE, glowTex, paint, planeG, cylG, gold, X, Y } from './kit.js';
const MAX = 1400, BALLS = 70;
export class FX {
    constructor(scene, stage, layer) {
        this.stage = stage; this.n = 0; this.P = Array.from({ length: MAX }, () => ({ t: 0 })); this.next = 0; this.calm = false;
        const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.size = new Float32Array(MAX * 2);
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 2).setUsage(THREE.DynamicDrawUsage));
        this.mat = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 700 }, uArt: { value: null }, uHas: { value: 0 } },
            vertexShader: 'attribute vec4 aCol; attribute vec2 aSize; varying vec4 vC; varying float vK; uniform float uH; void main(){ vC = aCol; vK = aSize.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize.x * uH / -p.z; gl_Position = projectionMatrix * p; }',
            // kind 0 a soft spark (adds light), 1 a scrap of confetti, 2 a four-point star, 3 a bubble, 10 to 15 a token's own picture (the fraction is its turn)
            fragmentShader: `uniform sampler2D uArt; uniform float uHas; varying vec4 vC; varying float vK; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; if (vK > 9.5) { if (uHas < 0.5) discard; float n = floor(vK) - 10.0, a = fract(vK) * 6.2832, c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * p * 1.35; if (max(abs(q.x), abs(q.y)) > 0.98) discard; vec2 uv = (vec2(mod(n, 3.0), n < 2.5 ? 1.0 : 0.0) + vec2(q.x, -q.y) * 0.5 + 0.5) / vec2(3.0, 2.0); vec4 t = texture2D(uArt, uv); if (t.a < 0.1) discard; gl_FragColor = vec4(t.rgb * t.a * vC.a, t.a * vC.a); return; } float d = length(p), a; float solid = 0.0;
                if (vK < 0.5) a = pow(clamp(1.0 - d, 0.0, 1.0), 1.6) * 1.5; else if (vK < 1.5) { a = step(max(abs(p.x), abs(p.y) * 2.2), 0.85); solid = 1.0; } else if (vK < 2.5) { float s = clamp(1.0 - d, 0.0, 1.0) * (0.12 / (abs(p.x * p.y) + 0.05)); a = clamp(s, 0.0, 1.0); } else a = smoothstep(1.0, 0.9, d) * (0.15 + smoothstep(0.65, 0.9, d) * 0.8);
                if (a < 0.01) discard; vec3 c = vC.rgb * (solid > 0.5 ? 1.0 : 1.5); gl_FragColor = vec4(c * a * vC.a, solid * a * vC.a); }`,
        });
        this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 20; scene.add(this.points);
        const ringT = paint(128, 128, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.shadowColor = '#fff'; c.shadowBlur = 12; c.beginPath(); c.arc(64, 64, 48, 0, 7); c.stroke(); });
        const add = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), solid = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), beamT = paint(16, 64, (c) => { const q = c.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.42, 'rgba(255,255,255,.65)'); q.addColorStop(0.5, '#fff'); q.addColorStop(0.58, 'rgba(255,255,255,.65)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 16, 64); });
        const pool = (n, tex, mat = add) => Array.from({ length: n }, () => { const m = new THREE.Mesh(planeG(), mat(tex)); m.visible = false; m.renderOrder = 18; m.t = 0; scene.add(m); return m; }); this.rings = pool(26, ringT); this.beams = pool(44, beamT, solid); this.glows = pool(16, glowTex());
        this.balls = new THREE.InstancedMesh(cylG(), gold(), BALLS); this.balls.frustumCulled = false; this.balls.count = 0; this.B = []; scene.add(this.balls); this.o = new THREE.Object3D(); this.c = new THREE.Color();
        this.layer = layer; this.pops = []; this.live = [];
    }
    spark(x, y, z, { vx = 0, vy = 0, vz = 0, g = 0, drag = 1.5, life = 0.6, size = 0.2, color = 0xffffff, kind = 0, grow = 0, spin = 0 } = {}) { const p = this.P[this.next = (this.next + 1) % MAX]; this.c.set(color); Object.assign(p, { x, y, z, vx, vy, vz, g, drag, t: life, life, size, kind, grow, spin, r: this.c.r, gg: this.c.g, b: this.c.b }); }
    burst(x, y, color, n = 10, sp = 3, o = {}) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.35 + Math.random() * 0.75); this.spark(x, y, 0.35, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: Math.random() * sp * 0.6, g: 4, life: 0.35 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.16, color, kind: i % 3 === 0 ? 2 : 0, ...o }); } }
    confetti(x, y, n = 40, up = 7) { const C = [0xff4a62, 0xffd23a, 0x3fe06a, 0x4aa8ff, 0xb56bff, 0xffffff]; if (this.calm) n >>= 1; for (let i = 0; i < n; i++) this.spark(x + (Math.random() - 0.5) * 2, y, 0.8, { vx: (Math.random() - 0.5) * 7, vy: up * (0.4 + Math.random() * 0.8), vz: 1 + Math.random() * 3, g: 8, drag: 1.1, life: 1.4 + Math.random(), size: 0.08 + Math.random() * 0.07, color: C[i % 6], kind: 1 }); }
    use(pool) { let m = pool[0]; for (const q of pool) if (q.t < m.t) m = q; return m; }
    ring(x, y, color, r = 1, life = 0.4, z = 0.4) { const m = this.use(this.rings); m.position.set(x, y, z); m.material.color.set(color); m.r = r * 2.6; m.t = m.life = life; m.visible = true; }
    glow(x, y, color, r = 1, life = 0.3) { const m = this.use(this.glows); m.position.set(x, y, 0.45); m.material.color.set(color); m.r = r * 2; m.t = m.life = life; m.visible = true; }
    beam(x0, y0, x1, y1, color, w = 0.7, life = 0.35, delay = 0) { const m = this.use(this.beams); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.5); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); m.len = Math.hypot(x1 - x0, y1 - y0); m.w = w; m.material.color.set(color); m.t = m.life = life; m.delay = delay; m.visible = false; }
    /** A crooked spark of electricity. */
    bolt(x0, y0, x1, y1, color, delay = 0) { let px = x0, py = y0; const n = 4, L = Math.hypot(x1 - x0, y1 - y0); for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? (Math.random() - 0.5) * Math.min(0.9, L * 0.25) : 0, qx = x0 + (x1 - x0) * k - (y1 - y0) / (L || 1) * j, qy = y0 + (y1 - y0) * k + (x1 - x0) / (L || 1) * j; this.beam(px, py, qx, qy, color, 0.3, 0.28, delay); px = qx; py = qy; } }
    /** The pictures that shards are cut from. */
    art(t) { this.mat.uniforms.uArt.value = t; this.mat.uniforms.uHas.value = t ? 1 : 0; }
    /** A token breaks: little copies of its picture fly off. */
    shards(x, y, c, n = 3, sp = 4) { if (this.calm) n = 1; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.5 + Math.random() * 0.7); this.spark(x, y, 0.5, { vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2.5, vz: 2 + Math.random() * 3, g: 13, drag: 0.6, life: 0.7 + Math.random() * 0.35, size: 0.2 + Math.random() * 0.12, kind: 10 + c, spin: (Math.random() - 0.5) * 3 }); } }
    /** Coins that spill down the glass: the jackpot shower. Never silver, or they pass for the ball. */
    shower(n = 24, y = 4.6) { if (this.calm) n >>= 1; for (let i = 0; i < n && this.B.length < BALLS; i++) this.B.push({ x: (Math.random() - 0.5) * 6.4, y: y + Math.random() * 1.5, z: 0.9, vx: (Math.random() - 0.5) * 4, vy: 1 - Math.random() * 3, vz: Math.random() * 2, r: 0.1 + Math.random() * 0.08, t: 3 }); }
    /** Score text that floats up from the board. */
    pop(x, y, text, color = '#fff', big = 1) {
        let e = this.pops.pop(); if (!e) { if (this.live.length > 15) return; e = document.createElement('b'); this.layer.append(e); } const [px, py] = this.stage.toScreen(x, y, 0.6);
        e.textContent = text; e.style.color = color; e.style.fontSize = `${Math.round(15 * big)}px`; e.style.display = ''; const o = { e, x: Math.max(34, Math.min(this.stage.w - 34, px)), y: py, t: 0, life: 0.8 + big * 0.15, rot: (Math.random() - 0.5) * 8 }; this.live.push(o);
    }
    update(dt) {
        const { pos, col, size } = this; let n = 0;
        for (const p of this.P) {
            if (p.t <= 0) continue; p.t -= dt; const k = Math.max(0, p.t / p.life), d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz = p.vz * d - p.g * 0.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0.2, p.z + p.vz * dt);
            pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; col[n * 4] = p.r; col[n * 4 + 1] = p.gg; col[n * 4 + 2] = p.b; col[n * 4 + 3] = Math.min(1, k * 2); size[n * 2] = p.size * (1 + p.grow * (1 - k)) * (p.kind === 1 ? 0.6 + 0.4 * Math.abs(Math.sin(p.t * 9 + p.x)) : 1) * 2.2; size[n * 2 + 1] = p.kind >= 10 ? p.kind + ((((p.life - p.t) * p.spin * 0.3) % 1) + 1) % 1 * 0.999 : p.kind; n++;
        }
        this.geo.setDrawRange(0, n); this.points.visible = n > 0; if (n) for (const k of ['position', 'aCol', 'aSize']) this.geo.attributes[k].needsUpdate = true; this.mat.uniforms.uH.value = this.stage.renderer.domElement.height / (2 * Math.tan(this.stage.camera.fov * Math.PI / 360));
        for (const m of this.rings) if (m.t > 0) { m.t -= dt; const k = 1 - Math.max(0, m.t) / m.life; m.scale.setScalar(Math.max(0.01, m.r * (1 - (1 - k) ** 3))); m.material.opacity = (1 - k) * 0.9; m.visible = m.t > 0; }
        for (const m of this.glows) if (m.t > 0) { m.t -= dt; const k = Math.max(0, m.t) / m.life; m.scale.setScalar(m.r * (1.2 - k * 0.2)); m.material.opacity = k * (this.calm ? 0.2 : 0.45); m.visible = m.t > 0; }
        for (const m of this.beams) if (m.t > 0) { if (m.delay > 0) { m.delay -= dt; continue; } m.t -= dt; const k = Math.max(0, m.t) / m.life; m.scale.set(m.len + m.w * 0.3, m.w * (0.25 + k * 0.75), 1); m.material.opacity = k * (this.calm ? 0.45 : 0.85); m.visible = m.t > 0; }
        let j = 0; for (let i = this.B.length - 1; i >= 0; i--) { const b = this.B[i]; b.t -= dt; if (b.t <= 0 || b.y < -8) { this.B.splice(i, 1); continue; } b.vy -= 11 * dt; b.vz -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.z < 0.75) { b.z = 0.75; b.vz = Math.abs(b.vz) * 0.55 + Math.random() * 0.8; b.vx += (Math.random() - 0.5) * 2; } if (Math.abs(b.x) > 3.6) { b.vx *= -0.8; b.x = Math.sign(b.x) * 3.6; } }
        for (const b of this.B) { this.o.position.set(b.x, b.y, b.z); this.o.scale.set(b.r, b.r * 0.22, b.r); this.o.rotation.set(b.t * 7 + b.r * 90, b.t * 3, b.r * 50); this.o.updateMatrix(); this.balls.setMatrixAt(j++, this.o.matrix); } this.balls.count = j; if (j) this.balls.instanceMatrix.needsUpdate = true;
        for (let i = this.live.length - 1; i >= 0; i--) { const o = this.live[i]; o.t += dt; const k = o.t / o.life; if (k >= 1) { o.e.style.display = 'none'; this.pops.push(o.e); this.live.splice(i, 1); continue; } const s = k < 0.18 ? 0.4 + (k / 0.18) * 0.85 : 1.25 - Math.min(1, (k - 0.18) / 0.15) * 0.25; o.e.style.transform = `translate(${o.x}px,${o.y - 46 * (1 - (1 - k) ** 2)}px) translate(-50%,-50%) scale(${s}) rotate(${o.rot}deg)`; o.e.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }
    }
    clear() { for (const p of this.P) p.t = 0; this.B.length = 0; for (const o of this.live.splice(0)) { o.e.style.display = 'none'; this.pops.push(o.e); } }
}
export { X, Y };
