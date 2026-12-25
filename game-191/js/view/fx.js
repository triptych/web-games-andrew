// Shots, blasts, marks on the floor, sparks, smoke, stains and bits. Everything is pooled and instanced.

import { THREE, U, Kit, paint } from './kit.js';
import { WEAPONS, WARHEADS } from '../sim/data/weapons.js';
import { ENEMIES } from '../sim/data/enemies.js';
import { HOLD_R } from '../sim/game.js';
import { castRay } from '../sim/nav.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), TAU = Math.PI * 2;
const quadGeo = (attrs, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const out = { g }; for (const [k, s] of attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); out[k] = a; } g.instanceCount = 0; return out; };

/** A pool of soft round particles drawn as points. */
class Points {
    constructor(scene, n, add) {
        this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.l = new Float32Array(n * 4); this.c = new Float32Array(n * 4);
        const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); this.s = new Float32Array(n); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
        this.u = { uK: { value: 600 } };
        this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u, vertexShader: 'attribute vec4 col; attribute float size; varying vec4 vC; uniform float uK; void main(){ vC = col; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(300.0, size * uK / -mv.z); gl_Position = projectionMatrix * mv; if (size <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = clamp(1.0 - d, 0.0, 1.0); a = ${add ? 'a * a + 0.6 * smoothstep(0.55, 0.9, a)' : 'smoothstep(0.0, 0.7, a)'}; gl_FragColor = vec4(vC.rgb * ${add ? 'vC.a * a, 1.0' : '1.0, vC.a * a'}); }` }));
        this.m.frustumCulled = false; this.m.renderOrder = add ? 9 : 8; scene.add(this.m); this.col = new THREE.Color();
    }
    /** o: vx vy vz, size, grow, life, drag, g (gravity), a (alpha) */
    add(x, y, z, color, o = {}) {
        const i = this.i = (this.i + 1) % this.n, c = this.col.set(color); this.p.set([x, y, z], i * 3); this.v.set([o.vx || 0, o.vy || 0, o.vz || 0], i * 3); const life = o.life || 0.5; this.l.set([life, life, o.size || 0.3, o.grow || 0], i * 4); this.d.set([o.drag ?? 2, o.g || 0, o.a ?? 1, 0], i * 4); this.c.set([c.r, c.g, c.b, 1], i * 4);
    }
    update(dt) {
        const { p, v, l, d, c, s } = this;
        for (let i = 0; i < this.n; i++) { const L = i * 4, P = i * 3; if (l[L] <= 0) { s[i] = 0; continue; } l[L] -= dt; const k = Math.max(0, l[L] / l[L + 1]), f = Math.exp(-d[L] * dt); v[P] *= f; v[P + 1] = v[P + 1] * f - d[L + 1] * dt; v[P + 2] *= f; p[P] += v[P] * dt; p[P + 1] += v[P + 1] * dt; p[P + 2] += v[P + 2] * dt; if (p[P + 1] < 0.04) { p[P + 1] = 0.04; v[P + 1] *= -0.35; } l[L + 2] += l[L + 3] * dt; s[i] = l[L + 2] * (l[L + 3] ? 1 : 0.35 + 0.65 * k); c[L + 3] = k * d[L + 2]; }
        for (const a of ['position', 'col', 'size']) this.g.attributes[a].needsUpdate = true;
    }
}

const MARK = `uniform float uTime; uniform sampler2D uLM; uniform vec2 uLMs; varying vec2 vP; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying vec3 vC;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ float d = length(vU), k = vA.x, p = vA.y, w = 0.10 / max(0.6, vA.z), a = 0.0; vec3 c = vC; float an = atan(vU.y, vU.x);
 if (k < 0.5) { // a warning: rim, and a fill that arrives on time
   if (d > 1.0) discard; a = 0.13 + 0.42 * step(d, p) + smoothstep(1.0 - w, 1.0 - w * 0.5, d) * 1.2 + 0.25 * smoothstep(p - 0.12, p, d) * step(d, p); a *= 0.85 + 0.15 * sin(uTime * 22.0 * p); }
 else if (k < 1.5) { // a ring with gaps to stand in
   float r = abs(d - 0.9) / 0.1; if (r > 1.0) discard; float g = 1.0; for (int i = 0; i < 5; i++) { if (float(i) >= vB.x) break; float q = vB.z + float(i) / vB.x * 6.28318; float e = abs(mod(an - q + 3.14159, 6.28318) - 3.14159); if (e < vB.y) g = 0.0; } a = g * (1.0 - r * r) * 1.6; c = mix(c, vec3(1.0, 0.95, 0.8), g * smoothstep(0.7, 0.0, r) * 0.6); }
 else if (k < 2.5) { // web
   if (d > 1.0) discard; float sp = abs(fract(an / 6.28318 * 12.0) - 0.5); float ri = abs(fract(d * 5.0 - 0.1 * cos(an * 12.0)) - 0.5); a = (smoothstep(0.42, 0.5, sp) + smoothstep(0.38, 0.5, ri)) * 0.55 * p + 0.12; }
 else if (k < 3.5) { // liquid: acid, slag, fire
   float e = n(vU * 3.0 + vB.z * 9.0) * 0.45 + 0.62; if (d > e) discard; float q = n(vU * 4.0 * vA.z * 0.5 + uTime * vB.y); a = (0.55 + 0.6 * q) * p; c = mix(c * 0.55, c * 1.5 + 0.1, smoothstep(0.35, 0.8, q)); a *= smoothstep(e, e - 0.18, d) * 0.7 + 0.3; }
 else if (k < 4.5) { // shockwave
   float r = abs(d - 0.92) / 0.08; if (d > 1.0) discard; a = (1.0 - clamp(r, 0.0, 1.0)) * p + smoothstep(0.3, 1.0, d) * p * 0.25; }
 else if (k < 5.5) { // stain
   float e = 0.35 + 0.6 * n(vU * 2.6 + vB.z * 17.0) + 0.1 * n(vU * 9.0 + vB.z); if (d > e) discard; a = p * smoothstep(e, e - 0.2, d) * 0.85; }
 else if (k < 6.5) { // a lane: how a charge or a beam will go (long quad)
   float e = abs(vU.y); a = 0.16 + 0.8 * smoothstep(0.8, 1.0, e) + 0.35 * step(fract(vU.x * vB.x - uTime * 2.5), 0.35) * step(vU.x * 0.5 + 0.5, p); a *= smoothstep(1.0, 0.8, vU.x); }
 else { float e = min(0.14, 0.2 / vA.z), r = smoothstep(1.0, 1.0 - e, d) - smoothstep(1.0 - e, 1.0 - 2.0 * e, d); a = r * p; if (d > 1.0) discard; }
 a *= smoothstep(0.2, 0.8, texture2D(uLM, vP * uLMs).a);
 gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }`;
const MARKV = `varying vec2 vP; attribute vec4 iT, iA, iB; attribute vec3 iC; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying vec3 vC; void main(){ vU = position.xz; vA = iA; vB = iB; vC = iC; float c = cos(iB.w), s = sin(iB.w); vec2 q = position.xz * iT.zw; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); vP = iT.xy + q; gl_Position = projectionMatrix * viewMatrix * vec4(iT.x + q.x, 0.03 + iA.w * 0.001, iT.y + q.y, 1.0); }`;
class Marks {
    constructor(scene, n, order, add) { this.n = n; this.q = quadGeo([['iT', 4], ['iA', 4], ['iB', 4], ['iC', 3]], n); this.i = 0; this.m = new THREE.Mesh(this.q.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: U, vertexShader: MARKV, fragmentShader: MARK, polygonOffset: true, polygonOffsetFactor: -4 })); this.m.frustumCulled = false; this.m.renderOrder = order; scene.add(this.m); this.c = new THREE.Color(); }
    begin() { this.i = 0; }
    add(kind, x, y, rx, ry, p, color, { rot = 0, b0 = 0, b1 = 0, b2 = 0 } = {}, at = -1) { const i = at >= 0 ? at : this.i++; if (i >= this.n) return; const q = this.q; q.iT.setXYZW(i, x, y, rx, ry); q.iA.setXYZW(i, kind, p, rx, i % 20); q.iB.setXYZW(i, b0, b1, b2, rot); this.c.set(color); q.iC.setXYZ(i, this.c.r, this.c.g, this.c.b); }
    end(n = this.i) { const q = this.q; q.g.instanceCount = Math.min(n, this.n); for (const k of ['iT', 'iA', 'iB', 'iC']) q[k].needsUpdate = true; this.m.visible = n > 0; }
}
/** Bright streaks between two points: bullets, beams, lightning. */
class Streaks {
    constructor(scene, n) {
        this.n = n; const q = this.q = quadGeo([['iF', 4], ['iE', 4], ['iC', 4]], n); this.i = 0;
        this.m = new THREE.Mesh(q.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 iF, iE, iC; varying vec2 vU; varying vec4 vC; void main(){ vU = position.xz; vC = iC; vec4 a = viewMatrix * vec4(iF.xyz, 1.0), b = viewMatrix * vec4(iE.xyz, 1.0); vec2 d = b.xy - a.xy; float l = length(d); d = l > 0.0001 ? d / l : vec2(1.0, 0.0); vec2 q = vec2(-d.y, d.x); vec4 p = mix(a, b, position.x * 0.5 + 0.5); p.xy += q * position.z * iF.w + d * position.x * iF.w; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float e = 1.0 - abs(vU.y); float a = e * e; a *= smoothstep(1.0, 0.75, abs(vU.x)); gl_FragColor = vec4((vC.rgb * a * 1.4 + vec3(1.0) * pow(e, 5.0) * 0.9) * vC.a, 1.0); }' }));
        this.m.frustumCulled = false; this.m.renderOrder = 10; scene.add(this.m); this.c = new THREE.Color();
    }
    begin() { this.i = 0; }
    add(x1, y1, h1, x2, y2, h2, w, color, a = 1) { const i = this.i; if (i >= this.n) return; this.i++; const q = this.q; q.iF.setXYZW(i, x1, h1, y1, w); q.iE.setXYZW(i, x2, h2, y2, 0); this.c.set(color); q.iC.setXYZW(i, this.c.r, this.c.g, this.c.b, a); }
    end() { this.q.g.instanceCount = this.i; this.m.visible = this.i > 0; for (const k of ['iF', 'iE', 'iC']) this.q[k].needsUpdate = true; }
}
const BOLT = { acid: 0xb6f04a, slag: 0xff8a20, shot: 0xffe066, orb: 0xa890ff }, GH = 0.95;
const bloodOf = (k) => ({ stalker: 0x4a90d0, weaver: 0x8a50d0, choir: 0x8a78e0, slagmaw: 0xff7a18, bloater: 0xff9020, watcher: 0xd0a030, nest: 0xc02050, matriarch: 0xc02040, broodguard: 0x9ac030 }[k] || 0x5fbf50);

export class Fx {
    constructor(scene, stage, low) {
        this.scene = scene; this.stage = stage; this.low = low; const q = low ? 0.5 : 1;
        this.hot = new Points(scene, Math.round(1500 * q), true); this.smoke = new Points(scene, Math.round(420 * q), false);
        this.stains = new Marks(scene, low ? 90 : 220, 1); this.sN = 0; this.sI = 0; this.marks = new Marks(scene, 160, 4); this.waves = new Marks(scene, 40, 7, true); this.streaks = new Streaks(scene, 500);
        this.wv = []; this.lines = []; this.q = q;
        // bits of shell and crate
        const chunk = new Kit(); chunk.add(new THREE.TetrahedronGeometry(0.16), { c: 0xffffff }); this.gN = low ? 60 : 160; this.gibs = new THREE.InstancedMesh(chunk.geometry(), paint(), this.gN); this.gibs.frustumCulled = false; this.gibs.castShadow = !low; scene.add(this.gibs); this.gb = Array.from({ length: this.gN }, () => ({ l: 0 })); this.gi = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color(); for (let i = 0; i < this.gN; i++) this.gibs.setColorAt(i, this.c);
        const rk = new Kit(); rk.cyl(0.1, 0.1, 0.55, { rz: Math.PI / 2, c: 0xe8dcc0 }).cyl(0, 0.1, 0.22, { rz: -Math.PI / 2, x: 0.38, c: 0xff5030, g: 0.8 }).box(0.16, 0.02, 0.4, { b: 0, x: -0.2, c: 0x9a3020 }).box(0.16, 0.4, 0.02, { b: 0, x: -0.2, c: 0x9a3020 }).ball(0.09, { x: -0.3, c: 0xffc060, g: 3 });
        this.rockets = new THREE.InstancedMesh(rk.geometry(), paint(), 40); this.rockets.frustumCulled = false; scene.add(this.rockets);
        const b = new Kit(); b.ball(1, { c: 0xffffff, g: 1.25, seg: 12 }); this.balls = new THREE.InstancedMesh(b.geometry(), paint({ roughness: 1 }), 260); this.balls.frustumCulled = false; scene.add(this.balls); for (let i = 0; i < 260; i++) this.balls.setColorAt(i, this.c);
        // instance colour multiplies the painted white, glow included
        this.lob = []; this.fuse = [];
        const sw = new Kit(); sw.cyl(0.34, 0.34, 0.05, { seg: 18, c: 0xe0e4ec, g: 0.35 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; sw.box(0.14, 0.05, 0.1, { b: 0, x: Math.cos(a) * 0.36, z: Math.sin(a) * 0.36, ry: -a + 0.6, c: 0xffd080, g: 1.2 }); } sw.cyl(0.1, 0.1, 0.08, { c: 0xff8030, g: 1.6 }); this.saws = new THREE.InstancedMesh(sw.geometry(), paint({ metalness: 0.7, roughness: 0.3 }), 40); this.saws.frustumCulled = false; this.saws.renderOrder = 3; scene.add(this.saws);
    }
    clear() { this.sN = this.sI = 0; this.stains.end(0); this.wv.length = this.lines.length = this.lob.length = this.fuse.length = 0; for (const g of this.gb) g.l = 0; }
    stain(x, y, r, color, a = 0.75) { const i = this.sI; this.sI = (i + 1) % this.stains.n; this.sN = Math.min(this.stains.n, this.sN + 1); this.stains.add(5, x, y, r, r, a, color, { rot: rnd(TAU), b2: rnd() }, i); this.stains.end(this.sN); }
    wave(x, y, r, color, T = 0.35) { this.wv.push({ x, y, r, c: color, t: 0, T }); }
    line(x1, y1, h1, x2, y2, h2, w, color, T) { this.lines.push({ x1, y1, h1, x2, y2, h2, w, c: color, t: 0, T }); }
    burst(x, h, y, n, color, sp, o = {}) { n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) { const a = o.a !== undefined ? o.a + rnd(-1, 1) * (o.arc || 0.5) : rnd(TAU), s = sp * rnd(0.3, 1); this.hot.add(x, h, y, color, { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(0.5, 1) * (o.up ?? sp * 0.5), size: (o.size || 0.2) * rnd(0.6, 1.3), life: (o.life || 0.4) * rnd(0.5, 1.2), drag: o.drag ?? 3, g: o.g ?? 9 }); } }
    puff(x, h, y, n, color, sp, o = {}) { n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) { const a = rnd(TAU), s = sp * rnd(); this.smoke.add(x + Math.cos(a) * 0.2, h, y + Math.sin(a) * 0.2, color, { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(o.up ?? 1.2), size: (o.size || 0.6) * rnd(0.7, 1.3), grow: o.grow ?? 1.4, life: (o.life || 0.9) * rnd(0.6, 1.2), a: o.a ?? 0.4, drag: 2.2, g: -0.3 }); } }
    gib(x, h, y, n, color, sp, size = 1) { n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) { const g = this.gb[this.gi], a = rnd(TAU), s = sp * rnd(0.3, 1); Object.assign(g, { x, y: h, z: y, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(3, 7.5), l: rnd(1.4, 2.6), r: rnd(6), r2: rnd(6), w: rnd(-14, 14), s: size * rnd(0.6, 1.7) }); this.gibs.setColorAt(this.gi, this.c.set(color).multiplyScalar(rnd(0.6, 1.1))); this.gi = (this.gi + 1) % this.gN; } this.gibs.instanceColor.needsUpdate = true; }
    boom(x, y, r, src, color) {
        const cold = src === 'cryo', S = this.stage, k = Math.min(1.6, r / 2.8);
        if (src === 'tracer' || r < 1.3) { this.burst(x, 0.8, y, 8, 0xffb050, 6, { size: 0.3, life: 0.25 }); this.wave(x, y, r, 0xffb060, 0.18); S.light(x, y, 1.4, 0xffa050, 12, 0.12); return; }
        const c1 = cold ? 0xc8f4ff : src === 'foe' || src === 'bloat' ? 0xffc040 : 0xffd890, c2 = cold ? 0x58c8ff : 0xff6a1a;
        for (let i = 0; i < 26 * k * this.q; i++) { const a = rnd(TAU), d = rnd(r * 0.55); this.hot.add(x + Math.cos(a) * d, rnd(0.3, 1.6), y + Math.sin(a) * d, i % 3 ? c2 : c1, { vx: Math.cos(a) * rnd(6), vz: Math.sin(a) * rnd(6), vy: rnd(4), size: rnd(0.7, 1.7) * k, grow: 1, life: rnd(0.18, 0.5), drag: 4, g: -2, a: 0.8 }); }
        this.burst(x, 0.8, y, 26 * k, c1, 13, { size: 0.22, life: 0.6, up: 7 }); if (!cold) this.puff(x, 0.9, y, 12 * k, 0x2a2622, r * 1.1, { size: 1.3 * k, life: 1.7, a: 0.5 }); else this.puff(x, 0.5, y, 14, 0xc0ecff, r * 1.6, { size: 1.2, a: 0.3 });
        this.wave(x, y, r * 1.12, c1, 0.34); this.wave(x, y, r * 0.7, 0xffffff, 0.2); this.stain(x, y, r * 0.8, cold ? 0x9ad8f0 : 0x0a0807, cold ? 0.4 : 0.8); S.light(x, y, 2.4, c2, 60 * k, 0.32); S.kick(0.3 * k + 0.12, src === 'charge' || r > 4 ? 0.16 : 0.05, c1);
        void color;
    }
    splat(x, y, k, r = 0.5, big = 1) { const c = bloodOf(k); this.burst(x, 0.6 + r * 0.4, y, 10 * big, c, 6 + r * 3, { size: 0.24, life: 0.5, up: 5, g: 14 }); this.stain(x, y, r * 1.5 + 0.35, c === 0xff7a18 ? 0x5a2408 : new THREE.Color(c).multiplyScalar(0.38), 0.8); }

    onEvent(e, G) {
        const S = this.stage, m = G.m;
        switch (e.type) {
            case 'shoot': {
                const c = WEAPONS[e.k]?.color || 0xffe08a, dx = Math.cos(e.a), dy = Math.sin(e.a), h = e.k === 'drone' ? 2.3 : GH + 0.55;
                if (e.k === 'flamer') { if (Math.random() < 0.3) S.light(e.x + dx * 2, e.y + dy * 2, 1.4, 0xff7a20, 26, 0.16); return; }
                this.hot.add(e.x + dx * 0.25, h, e.y + dy * 0.25, c, { size: e.k === 'scattergun' ? 1.7 : e.k === 'rail' ? 2 : 0.95, life: 0.06, g: 0 }); S.light(e.x + dx, e.y + dy, 1.6, c, e.k === 'rail' ? 50 : e.k === 'scattergun' ? 34 : 15, 0.09);
                this.burst(e.x + dx * 0.3, h, e.y + dy * 0.3, e.k === 'scattergun' ? 9 : 2, c, 9, { a: e.a, arc: 0.4, size: 0.13, life: 0.2, up: 1 });
                if (e.k === 'autocannon' && Math.random() < 0.6) { const g = this.gb[this.gi]; Object.assign(g, { x: e.x - dx, y: 1.5, z: e.y - dy, vx: -dy * 3 + rnd(-1, 1), vz: dx * 3 + rnd(-1, 1), vy: 4, l: 0.7, r: 0, r2: 0, w: 20, s: 0.45 }); this.gibs.setColorAt(this.gi, this.c.set(0xd8a040)); this.gibs.instanceColor.needsUpdate = true; this.gi = (this.gi + 1) % this.gN; }
                if (e.k === 'scattergun') S.kick(0.16); else if (e.k === 'rail') S.kick(0.3); break;
            }
            case 'arc': for (let i = 1; i < e.pts.length; i++) { const [a, b] = [e.pts[i - 1], e.pts[i]], X = (p) => p.x ?? p[0], Y = (p) => p.y ?? p[1]; let px = X(a), py = Y(a), ph = i === 1 ? 1.5 : 0.8; const L = Math.hypot(X(b) - px, Y(b) - py), n = Math.max(2, Math.ceil(L / 0.8)); const sx = px, sy = py, sh = ph; for (let j = 1; j <= n; j++) { const t = j / n, o = j < n ? 0.36 : 0, qx = sx + (X(b) - sx) * t + rnd(-o, o), qy = sy + (Y(b) - sy) * t + rnd(-o, o), qh = sh + (0.8 - sh) * t + rnd(-o, o); this.line(px, py, ph, qx, qy, qh, 0.13, e.col || 0x9ab8ff, 0.12); px = qx; py = qy; ph = qh; } this.burst(X(b), 0.8, Y(b), 4, 0xc0d4ff, 6, { size: 0.14, life: 0.2 }); S.light(X(b), Y(b), 1.4, 0x8aa8ff, 16, 0.1); } break;
            case 'rail': this.line(e.x, e.y, 1.4, e.x2, e.y2, 1, e.big ? 0.9 : 0.34, 0xd9a8ff, e.big ? 0.5 : 0.34); if (e.big) S.kick(0.45, 0.15, 0xe0c0ff); this.line(e.x, e.y, 1.4, e.x2, e.y2, 1, 0.12, 0xffffff, 0.2); { const n = Math.hypot(e.x2 - e.x, e.y2 - e.y); for (let i = 0; i < n * 1.6; i++) { const t = rnd(); this.hot.add(e.x + (e.x2 - e.x) * t, 1.2, e.y + (e.y2 - e.y) * t, 0xc890ff, { vx: rnd(-1, 1), vy: rnd(-1, 1), vz: rnd(-1, 1), size: 0.24, life: rnd(0.3, 0.8), g: 0 }); } } this.burst(e.x2, 1, e.y2, 12, 0xe8c8ff, 9); break;
            case 'spark': this.burst(e.x, GH, e.y, 5, WEAPONS[e.k]?.color || 0xffd890, 6, { size: 0.13, life: 0.25 }); break;
            case 'hit': if (e.src === 'burn') return; this.burst(e.x, 0.7, e.y, e.crit ? 9 : e.block ? 4 : 3, e.block ? 0xe0e8ff : bloodOf(e.k), e.block ? 8 : 5, { size: e.crit ? 0.28 : 0.18, life: 0.28 }); break;
            case 'immune': this.burst(e.x, 1.4, e.y, 2, 0xc8c0ff, 5, { size: 0.12 }); break;
            case 'kill': { const E = ENEMIES[e.k], n = e.boss ? 60 : 4 + e.r * 7; this.splat(e.x, e.y, e.k, e.r, e.boss ? 5 : 1 + e.r * 0.6); this.gib(e.x, 0.7, e.y, n, e.k === 'watcher' ? 0x9a8040 : 0x2c3444, 6 + e.r * 2, 0.7 + e.r * 0.5); this.puff(e.x, 0.6, e.y, 3, bloodOf(e.k), 1.5, { size: 0.5 + e.r * 0.5, a: 0.22, life: 0.6 }); if (e.elite) { this.wave(e.x, e.y, 2.4, 0xffe0a0); S.light(e.x, e.y, 2, E.color, 26, 0.25); } if (e.r > 1) S.kick(0.18); break; }
            case 'nestdead': this.boom(e.x, e.y, 3.2, 'foe'); this.splat(e.x, e.y, 'nest', 2, 4); S.kick(0.5, 0.12, 0xff6080); break;
            case 'bossdead': for (let i = 0; i < 7; i++) this.later(i * 0.16, () => this.boom(e.x + rnd(-2, 2), e.y + rnd(-2, 2), rnd(2, 3.4), 'foe')); S.kick(1, 0.5, 0xffe0c0); this.wave(e.x, e.y, 14, 0xffe0a0, 0.9); break;
            case 'boom': this.boom(e.x, e.y, e.r, e.src, e.color); break;
            case 'wallbreak': this.boom(e.x, e.y, 3, 'charge'); this.gib(e.x, 1, e.y, 34, 0x8a8078, 9, 2); this.puff(e.x, 0.8, e.y, 22, 0x8a8478, 5, { size: 1.6, life: 2.2, a: 0.55 }); S.kick(0.6); break;
            case 'fuse': this.fuse.push({ x: e.x, y: e.y, r: e.r, t: 0, T: e.T }); this.hot.add(e.x, 0.9, e.y, 0xffffff, { size: 2.2, life: e.T, g: 0 }); S.light(e.x, e.y, 1.6, 0xff5030, 34, e.T + 0.05); break;
            case 'shards': this.wave(e.x, e.y, e.r, 0xb8f0ff, 0.28); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; this.line(e.x, e.y, 0.8, e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 0.7, 0.16, 0xa0e8ff, 0.18); } this.burst(e.x, 0.8, e.y, 22, 0xc8f6ff, 12, { size: 0.24, life: 0.4 }); this.puff(e.x, 0.5, e.y, 5, 0xc0ecff, 3, { a: 0.3 }); break;
            case 'flare': this.wave(e.x, e.y, e.r, 0xff8a30, 0.3); this.burst(e.x, 0.6, e.y, 20, 0xff9030, e.r * 3, { size: 0.5, life: 0.35, g: 0, up: 2 }); break;
            case 'backhand': this.burst(e.x, 1, e.y, 8, 0xb0ffc0, 8, { size: 0.24 }); break;
            case 'burrow': this.puff(e.x, 0.3, e.y, 14, 0x6a6058, 3, { size: 1, a: 0.5 }); this.wave(e.x, e.y, 3, 0xffa020, 0.4); break;
            case 'alphadead': this.boom(e.x, e.y, 2.6, 'foe'); this.wave(e.x, e.y, 6, 0xffb030, 0.6); S.kick(0.5, 0.12, 0xffc060); break;
            case 'held': this.wave(e.x, e.y, 11, 0x7dffb0, 0.9); this.burst(e.x, 1.6, e.y, 34, 0x9fffc8, 9); S.kick(0.5, 0.15, 0x9fffc8); break;
            case 'holdon': this.wave(e.x, e.y, e.r, 0xffc060, 0.7); S.kick(0.25); break;
            case 'loaded': this.wave(e.x, e.y, 5, 0x7dffb0, 0.6); this.burst(e.x, 1, e.y, 22, 0x9fffc8, 7); S.kick(0.25); break;
            case 'fuel': this.wave(e.x, e.y, 1.8, 0x7dffb0, 0.3); if (!e.on) S.kick(0.12); break;
            case 'crate': this.gib(e.x, 0.6, e.y, 11, 0xa8764a, 6, 1.2); this.puff(e.x, 0.4, e.y, 5, 0x9a8a70, 2, { a: 0.35 }); break;
            case 'tank': this.gib(e.x, 1, e.y, 16, 0x9fffe0, 6, 0.9); this.burst(e.x, 1, e.y, 18, 0x60ffc0, 7, { size: 0.25 }); this.stain(e.x, e.y, 1.7, 0x1f6a52, 0.6); break;
            case 'clang': this.burst(e.x, 0.8, e.y, 3, e.glass ? 0x9fffe0 : 0xffd080, 5, { size: 0.12, life: 0.2 }); break;
            case 'splat': { const c = BOLT[e.k] || BOLT.acid; this.burst(e.x, 0.8, e.y, 7, c, 5, { size: 0.2, life: 0.3 }); if (e.k === 'acid') this.stain(e.x, e.y, 0.5, 0x3a5210, 0.6); break; }
            case 'slam': this.wave(e.x, e.y, e.r * 1.2, e.kind === 'lob' ? 0xffa040 : 0xff8060, 0.32); this.puff(e.x, 0.3, e.y, 8, 0x6a6058, e.r * 1.4, { size: 1, a: 0.4 }); this.burst(e.x, 0.3, e.y, 12, 0xffa860, 8, { size: 0.2 }); S.kick(Math.min(0.55, 0.14 + e.r * 0.08)); break;
            case 'land': this.wave(e.x, e.y, 1.3, 0xff9ac8, 0.22); this.puff(e.x, 0.2, e.y, 3, 0x6a6058, 1.6, { a: 0.3 }); break;
            case 'leap': this.puff(e.x, 0.2, e.y, 3, 0x6a6058, 1.4, { a: 0.3 }); break;
            case 'lob': this.lob.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, T: e.T, t: 0 }); break;
            case 'lay': this.burst(e.x, 1.2, e.y, 8, 0xff6a90, 4, { size: 0.24 }); break;
            case 'wake': if (Math.random() < 0.5) this.hot.add(e.x, 1.9, e.y, 0xff6a5a, { size: 0.5, life: 0.35, g: 0, vy: 1.5 }); break;
            case 'sing': this.wave(e.x, e.y, e.big ? 12 : 6, 0xa890ff, 0.6); break;
            case 'shell': this.wave(e.x, e.y, 13, 0xb8a0ff, 0.9); this.burst(e.x, 2, e.y, 30, 0xc8b0ff, 13, { size: 0.3, life: 0.8 }); S.kick(0.7, 0.15, 0xb8a0ff); break;
            case 'rage': this.wave(e.x, e.y, 9, 0xff4a3a, 0.7); S.kick(0.6, 0.12, 0xff5040); break;
            case 'dash': { const a = e.a + Math.PI; for (const s of [-0.35, 0.35]) this.burst(e.x - Math.sin(e.a) * s, 1.1, e.y + Math.cos(e.a) * s, 12, 0x70e0ff, 11, { a, arc: 0.35, size: 0.34, life: 0.3, up: 1, g: 0 }); this.puff(e.x, 0.3, e.y, 6, 0x8a8a90, 2.4, { a: 0.35 }); S.light(e.x, e.y, 1.3, 0x60d0ff, 22, 0.2); break; }
            case 'crush': this.burst(e.x, 0.7, e.y, 9, 0xffe0a0, 9, { size: 0.24 }); S.kick(0.14); break;
            case 'rocket': this.puff(e.x, 1.6, e.y, 7, 0xb0a89c, 2.2, { size: 0.7, a: 0.45 }); S.light(e.x, e.y, 2, WARHEADS[e.wh].color, 26, 0.14); S.kick(0.13); break;
            case 'hurt': S.hurt = Math.min(1, S.hurt + (e.hull ? 0.28 + e.n * 0.012 : 0.08)); S.kick(e.hull ? Math.min(0.6, 0.16 + e.n * 0.012) : 0.1); if (e.hull) this.burst(m.x, 1.3, m.y, 9, 0xffa040, 7, { size: 0.18 }); break;
            case 'shieldbreak': this.wave(e.x, e.y, 2.4, 0x62c8ff, 0.3); this.burst(e.x, 1.4, e.y, 18, 0x80d8ff, 8, { size: 0.2 }); break;
            case 'thorns': this.wave(e.x, e.y, 3.2, 0x9ac0ff, 0.25); break;
            case 'saved': this.wave(m.x, m.y, 7, 0xffe090, 0.6); S.kick(0.5, 0.4, 0xffe0a0); break;
            case 'mechdown': this.boom(e.x, e.y, 3, 'foe'); this.gib(e.x, 1.4, e.y, 24, 0xe8842c, 7, 1.6); this.later(0.5, () => this.boom(e.x + 0.6, e.y, 2, 'foe')); this.later(1, () => this.boom(e.x - 0.5, e.y + 0.4, 2.4, 'foe')); S.kick(0.9, 0.3, 0xff8040); break;
            case 'heal': for (let i = 0; i < 12; i++) this.hot.add(e.x + rnd(-0.9, 0.9), rnd(0.2, 1.6), e.y + rnd(-0.9, 0.9), 0x5affa0, { vy: rnd(1.5, 3), size: 0.24, life: rnd(0.4, 0.9), g: 0 }); break;
            case 'pickup': { const c = { scrip: 0xffc84a, ammo: 0xffd060, cell: 0x60d8ff, hull: 0x5affa0, rocket: 0xff7a50, core: 0xff6ab0, item: 0xb48aff, power: 0xffffff }[e.k] || 0xffffff; this.burst(e.x, 0.8, e.y, e.k === 'scrip' ? 4 : 12, c, 4, { size: 0.18, life: 0.35, g: 0, up: 3 }); if (e.k === 'power' || e.k === 'core') this.wave(e.x, e.y, 2.2, c); break; }
            case 'key': this.wave(e.x, e.y, 2.6, 0xffe080, 0.5); this.burst(e.x, 1, e.y, 20, 0xffe090, 6, { size: 0.2, g: 0 }); break;
            case 'chest': case 'locker': this.burst(e.x, 0.8, e.y, 18, 0xffe080, 6, { size: 0.2, up: 7 }); if (e.tier === 3) this.wave(e.x, e.y, 4, 0xffd040, 0.5); break;
            case 'unlock': this.wave(e.x, e.y, 2.8, 0x7fffd8, 0.4); break;
            case 'gen': if (e.on) { this.wave(e.x, e.y, 6, 0x7dffb0, 0.6); this.burst(e.x, 2, e.y, 26, 0x9fffc8, 8); S.kick(0.25, 0.1, 0x9fffc8); } break;
            case 'archive': case 'rescued': this.wave(e.x, e.y, 4, e.type === 'rescued' ? 0x9fe8ff : 0x9fb8ff, 0.5); this.puff(e.x, 1, e.y, 10, 0xd0f0ff, 2.5, { a: 0.3 }); break;
            case 'use': this.wave(e.x, e.y, 2, 0xc8a0ff, 0.3); break;
            case 'poof': this.puff(e.x, 0.6, e.y, 6, 0x8a8a90, 1.6); break;
            case 'wave': this.puff(e.x, 0.2, e.y, 6, 0x5a5a60, 1.6, { a: 0.4 }); break;
        }
    }
    later(t, fn) { (this.q2 ||= []).push({ t, fn }); }

    update(dt, time, G) {
        if (this.q2) { for (const q of this.q2) if ((q.t -= dt) <= 0) q.fn(); this.q2 = this.q2.filter((q) => q.t > 0); }
        this.hot.u.uK.value = this.smoke.u.uK.value = this.stage.renderer.domElement.height / (2 * Math.tan(this.stage.camera.fov * Math.PI / 360));
        const K = this.marks, m = G.m; K.begin();
        for (const z of G.zones) {
            const p = z.t / z.T, fade = Math.min(1, (z.T - z.t) * 2.5);
            if (z.k === 'warn') K.add(0, z.x, z.y, z.r, z.r, p, 0xff4a30); else if (z.k === 'ring') K.add(1, z.x, z.y, z.r / 0.9, z.r / 0.9, 1, G.L.sector === 1 ? 0xff8a20 : G.L.sector === 2 ? 0x9a80ff : 0xff4a6a, { b0: z.gaps, b1: z.gw, b2: z.ga });
            else if (z.k === 'web') K.add(2, z.x, z.y, z.r, z.r, (z.t > z.wait ? 1 : 0.35) * fade, 0xd8b0ff); else { const c = z.k === 'acid' ? 0xa4e030 : z.k === 'slag' ? 0xff7a18 : 0xff8a28; K.add(3, z.x, z.y, z.r * 1.15, z.r * 1.15, fade * Math.min(1, z.t * 5), c, { b1: z.k === 'fire' ? 2.4 : 0.7, b2: (z.x * 7.3 + z.y * 3.1) % 1 }); if (z.k === 'fire' && Math.random() < dt * 14) this.hot.add(z.x + rnd(-1, 1) * z.r * 0.7, 0.2, z.y + rnd(-1, 1) * z.r * 0.7, 0xff8a30, { vy: rnd(1.5, 3.5), size: 0.4, life: 0.4, g: 0 }); }
        }
        for (const q of this.fuse) { q.t += dt; K.add(0, q.x, q.y, q.r, q.r, Math.min(1, q.t / q.T), 0xffb020); } this.fuse = this.fuse.filter((q) => q.t < q.T);
        for (const o of G.L.objs) if (o.k === 'beacon' && o.on && !o.used) { const on = Math.hypot(m.x - o.x, m.y - o.y) < HOLD_R; K.add(7, o.x, o.y, HOLD_R + 0.1, HOLD_R + 0.1, on ? 0.75 : 0.35 + 0.35 * Math.sin(time * 9), on ? 0x7dffb0 : 0xff6a3a); }
        for (const f of G.foes) {
            if (f.st === 'sleep') continue;
            if (f.k === 'lurker' && f.st === 'wind') K.add(0, f.lx, f.ly, 1.15, 1.15, f.t / 0.6, 0xff7ab8);
            else if ((f.k === 'brute' || f.k === 'broodguard') && (f.st === 'wind' || f.st === 'charge')) { const l = f.k === 'brute' ? 9 : 12, p = Math.min(1, f.t / 0.85); K.add(6, f.x + Math.cos(f.a) * l / 2, f.y + Math.sin(f.a) * l / 2, l / 2, f.r, p, 0xff5a40, { rot: f.a, b0: l * 0.6 }); }
            else if (f.k === 'watcher' && f.st === 'wind') this.aimLine = f;
            else if (f.k === 'weaver') for (const g of G.foes) if (g.gx === f.id && g.guard > 0) this.line(f.x, f.y, 1.6, g.x, g.y, 0.8, 0.05, 0xb070ff, dt * 1.01);
            if (f.k === 'watcher' && (f.st === 'wind' || f.st === 'burst')) this.line(f.x, f.y, 1.2, f.x + Math.cos(f.a) * 13, f.y + Math.sin(f.a) * 13, 1, 0.045, 0xffd040, dt * 1.01);
            if (f.bm > 0) { const l = castRay(G, f.x, f.y, Math.cos(f.a), Math.sin(f.a), 26); if (f.bm < 0.5) K.add(6, f.x + Math.cos(f.a) * l / 2, f.y + Math.sin(f.a) * l / 2, l / 2, 0.95, Math.min(1, f.t / 0.9), 0xb090ff, { rot: f.a, b0: 14 }); else { this.line(f.x, f.y, 2.2, f.x + Math.cos(f.a) * l, f.y + Math.sin(f.a) * l, 0.9, 1.1, 0x9a78ff, dt * 1.01); this.line(f.x, f.y, 2.2, f.x + Math.cos(f.a) * l, f.y + Math.sin(f.a) * l, 0.9, 0.45, 0xffffff, dt * 1.01); this.stage.kick(dt * 2.4); } }
            if (f.burn > 0 && Math.random() < dt * 9) this.hot.add(f.x + rnd(-f.r, f.r), rnd(0.4, 1), f.y + rnd(-f.r, f.r), 0xff8a30, { vy: 2, size: 0.42, life: 0.4, g: 0 });
        }
        for (const p of G.pals) if (p.k === 'mine') K.add(7, p.x, p.y, 1.6, 1.6, 0.5 + 0.3 * Math.sin(time * 6), 0xff5040);
        const pw = Object.keys(m.pow)[0]; if (pw) K.add(7, m.x, m.y, 1.5, 1.5, 0.9, { quad: 0xff5a3a, haste: 0xffd23a, ward: 0x62d8ff, magnet: 0xb488ff }[pw]);
        K.end();
        const W = this.waves; W.begin(); for (const w of this.wv) { w.t += dt; const k = Math.min(1, w.t / w.T), r = w.r * (0.25 + 0.75 * (1 - (1 - k) ** 3)); W.add(4, w.x, w.y, r, r, (1 - k) * 1.1, w.c); } this.wv = this.wv.filter((w) => w.t < w.T); W.end();
        // shots
        const T = this.streaks; T.begin();
        let ns = 0;
        for (const s of G.shots) {
            if (s.k === 'saw') { if (ns < 40) { const o = this.o; o.position.set(s.x, 0.95, s.y); o.rotation.set(0.12, -time * 34 - ns, 0); o.scale.setScalar(1.25); o.updateMatrix(); this.saws.setMatrixAt(ns++, o.matrix); } const v = Math.hypot(s.vx, s.vy) || 1; T.add(s.x - s.vx / v * 1.1, s.y - s.vy / v * 1.1, 0.95, s.x, s.y, 0.95, 0.3, 0xffb060, 0.55); continue; }
            if (s.k === 'flamer') { if (Math.random() < 0.75) this.hot.add(s.x + rnd(-0.15, 0.15), 1 + rnd(0.4), s.y + rnd(-0.15, 0.15), s.t < 0.12 ? 0xffe0a0 : s.t < 0.3 ? 0xff9030 : 0xe04010, { vx: s.vx * 0.3, vz: s.vy * 0.3, vy: rnd(0.8), size: 0.35 + s.t * 2.4, grow: 1.5, life: 0.2, g: -2, a: 0.6 }); continue; }
            const v = Math.hypot(s.vx, s.vy) || 1, l = Math.min(1.5, v * s.t), hh = s.k === 'drone' ? 1.6 : GH + 0.3; T.add(s.x - s.vx / v * l, s.y - s.vy / v * l, hh, s.x, s.y, hh, s.k === 'pulse' ? 0.2 : s.burst ? 0.24 : 0.15, s.col, 1);
        }
        this.saws.count = ns; this.saws.visible = ns > 0; this.saws.instanceMatrix.needsUpdate = true;
        for (const l of this.lines) { l.t += dt; const a = Math.max(0, 1 - l.t / l.T * 0.9); T.add(l.x1, l.y1, l.h1, l.x2, l.y2, l.h2, l.w * (0.5 + a * 0.5), l.c, a); } this.lines = this.lines.filter((l) => l.t < l.T); T.end();
        // rockets, bolts, lobbed slag
        const o = this.o; let n = 0; for (const r of G.rockets) { if (n >= 40) break; const a = Math.atan2(r.vy, r.vx); o.position.set(r.x, 1.3, r.y); o.rotation.set(0, -a, 0); o.scale.setScalar(r.wh === 'swarm' ? 0.8 : 1.2); o.updateMatrix(); this.rockets.setMatrixAt(n++, o.matrix); const c = WARHEADS[r.wh].color; this.hot.add(r.x - Math.cos(a) * 0.4, 1.3, r.y - Math.sin(a) * 0.4, c, { size: 0.5, life: 0.12, g: 0 }); if (Math.random() < 0.8) this.smoke.add(r.x - Math.cos(a) * 0.5, 1.3, r.y - Math.sin(a) * 0.5, 0xa09890, { size: 0.3, grow: 1.2, life: 0.55, a: 0.4, g: -0.2, vx: rnd(-0.4, 0.4), vz: rnd(-0.4, 0.4) }); } this.rockets.count = n; this.rockets.visible = n > 0; this.rockets.instanceMatrix.needsUpdate = true;
        n = 0; for (const b of G.bolts) { if (n >= 250) break; const s = b.r * (1.1 + Math.sin(time * 24 + n) * 0.12); o.position.set(b.x, 0.95, b.y); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); this.balls.setMatrixAt(n, o.matrix); this.balls.setColorAt(n++, this.c.set(BOLT[b.k] || BOLT.acid)); if (Math.random() < dt * 26) this.hot.add(b.x, 0.95, b.y, BOLT[b.k] || BOLT.acid, { size: b.r * 1.3, life: 0.28, g: 1 }); }
        for (const l of this.lob) { l.t += dt; const k = Math.min(1, l.t / l.T); if (n < 260) { o.position.set(l.x + (l.tx - l.x) * k, 2 + Math.sin(k * Math.PI) * 5 - k * 1.6, l.y + (l.ty - l.y) * k); o.scale.setScalar(0.42); o.updateMatrix(); this.balls.setMatrixAt(n, o.matrix); this.balls.setColorAt(n++, this.c.set(G.L.sector === 1 ? 0xff8a20 : 0xb6f04a)); } } this.lob = this.lob.filter((l) => l.t < l.T);
        this.balls.count = n; this.balls.visible = n > 0; this.balls.instanceMatrix.needsUpdate = true; this.balls.instanceColor.needsUpdate = true;
        n = 0; for (const g of this.gb) { if (g.l > 0) { g.l -= dt; g.vy -= 20 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < 0.08) { g.y = 0.08; g.vy *= -0.38; g.vx *= 0.6; g.vz *= 0.6; g.w *= 0.5; } g.r += g.w * dt; o.position.set(g.x, g.y, g.z); o.rotation.set(g.r, g.r2, g.r * 0.6); o.scale.setScalar(g.s * Math.min(1, g.l * 2.5)); } else o.scale.setScalar(0.0001); o.updateMatrix(); this.gibs.setMatrixAt(n++, o.matrix); } this.gibs.instanceMatrix.needsUpdate = true;
        if (G.phase === 'deck' && !this.low && Math.random() < dt * 9) this.hot.add(m.x + rnd(-13, 13), rnd(0.3, 2.6), m.y + rnd(-9, 9), [0xffe0b0, 0xff9040, 0xa0e0ff, 0xff7090][G.L.sector], { vx: rnd(-0.3, 0.3), vy: rnd(0.05, 0.4), vz: rnd(-0.3, 0.3), size: 0.09, life: 3, g: 0, drag: 0, a: 0.6 });
        this.hot.update(dt); this.smoke.update(dt);
    }
}
