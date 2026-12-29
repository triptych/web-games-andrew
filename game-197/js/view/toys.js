// The animatronics: sculpted figures with their painting projected on from the front, jointed in the vertex shader at neck and shoulders.
// Servos move them: targets change twelve times a second and a stiff spring chases, so they move like fairground machinery.
// A show has three beats (wind up, do it, take a bow), and travel() lets a toy leave its post to do the job itself.
import { THREE, group, load, ease, lerp, clamp01 } from './kit.js';

/** Joints in the figure's own units (one tall, centred): neck height, how wide the head is, shoulder x and y, lowest arm point. */
const JOINTS = {
    hen: [0.14, 1, 0.17, 0.07, -0.12], bear: [0.13, 1, 0.24, 0.08, -0.32], frog: [0.12, 1, 0.25, 0.08, -0.36], fox: [0.18, 1, 0.14, 0.13, -0.12], yeti: [0.15, 1, 0.27, 0.06, -0.32],
    octopus: [0.02, 0.25, 0.2, -0.06, -0.16], ghost: [0.07, 1, 0.17, 0.02, -0.14], mouse: [0.11, 1, 0.16, 0.06, -0.12], dragon: [0.12, 1, 0.2, 0.08, -0.08], cat: [0.05, 0.24, 0.2, -0.06, -0.12],
};
/** How each one stands about, performs and bows. h: head [nod, turn, tilt], a: arms [left, right], y: lift, s: stretch, r: spin. */
const MOVES = {
    hen: (p) => ({ y: Math.abs(Math.sin(p * 9.42)) * 0.3, s: 1 + Math.sin(p * 18.8) * 0.12, a: [1.1 * Math.sin(p * 40), 1.1 * Math.sin(p * 40)], h: [Math.sin(p * 18.8) * 0.3, 0, 0] }),
    bear: (p) => ({ a: [0.3, 1.5 * Math.sin(p * 12.5)], h: [-0.1, Math.sin(p * 6) * 0.4, 0.1], y: Math.abs(Math.sin(p * 12.5)) * 0.08 }),
    frog: (p) => ({ s: 1 + Math.sin(p * 25) * 0.08, h: [-0.35, Math.sin(p * 13) * 0.5, 0], a: [0.6, 0.6] }),
    fox: (p) => ({ r: p * 12.566, a: [1.2, 1.2], y: 0.12 * Math.sin(p * 3.14), h: [0, 0, Math.sin(p * 12) * 0.2] }),
    yeti: (p) => ({ a: [0.9 + Math.sin(p * 20) * 0.3, 0.9 - Math.sin(p * 20) * 0.3], h: [0.15, 0, Math.sin(p * 16) * 0.12] }),
    octopus: (p) => ({ a: [Math.sin(p * 45) * 0.8, -Math.sin(p * 45) * 0.8], y: Math.abs(Math.sin(p * 22)) * 0.1, h: [Math.sin(p * 45) * 0.15, 0, Math.sin(p * 11) * 0.25] }),
    ghost: (p) => ({ y: 0.35 * Math.sin(p * 3.14), a: [0.9, 0.9], h: [0, Math.sin(p * 9) * 0.6, 0], r: Math.sin(p * 6.28) * 0.5 }),
    mouse: (p) => ({ a: [1.4, 0.4 + Math.sin(p * 30) * 0.5], h: [-0.25, 0, 0], s: 1 + (p < 0.3 ? -0.1 : 0.06) }),
    dragon: (p) => ({ a: [Math.sin(p * 34) * 0.7, Math.sin(p * 34) * 0.7], h: [0.25 + Math.sin(p * 50) * 0.05, 0, 0], s: 1.06 }),
    cat: (p) => ({ a: [Math.sin(p * 26) * 0.7, 0.3], h: [0, 0, Math.sin(p * 13) * 0.2], y: Math.abs(Math.sin(p * 13)) * 0.12 }),
};
export const FOR = { sunny: 'hen', camp: 'bear', koi: 'frog', rink: 'fox', snow: 'yeti', deep: 'octopus', tea: 'ghost', moon: 'mouse', dragon: 'dragon', lucky: 'cat' };

const cache = new Map();
/** The mesh and paint (dev/art/toys.py says what is in the file) for a kind; null if they can't be had. */
export function figure(kind) {
    if (!cache.has(kind)) cache.set(kind, Promise.all([fetch(`art/toys/${kind}.bin`.replace(/^/, BASE)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))), load(BASE + `art/toys/${kind}.webp`)]).then(([b, map]) => {
        const v = new DataView(b), n = v.getUint32(4, true), m = v.getUint32(8, true), g = new THREE.BufferGeometry(), part = (T, at, len) => new T(b.slice(at, at + len * T.BYTES_PER_ELEMENT)), P = Float32Array.from(part(Int16Array, 12, n * 3), (q) => q / 32000), N4 = part(Int8Array, 12 + n * 6, n * 4), nn = new Float32Array(n * 3), uv = Float32Array.from(part(Int16Array, 12 + n * 10, n * 2), (q) => q / 32000); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) nn[i * 3 + c] = N4[i * 4 + c] / 127;
        g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('baked', new THREE.BufferAttribute(part(Uint8Array, 12 + n * 14, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(part(Uint16Array, 12 + n * 18, m), 1)); g.computeBoundingSphere(); return { g, map };
    }).catch((e) => { console.warn('[toy]', kind, e.message); return null; })); return cache.get(kind);
}
/** Pages in dev/ sit one folder down. */
const BASE = typeof location !== 'undefined' && location.pathname.includes('/dev/') ? '../' : '';

const GLSL = `uniform vec3 uHead; uniform vec2 uArm; uniform float uJ[5];
    mat3 rotE(vec3 r){ float a = cos(r.x), b = sin(r.x), c = cos(r.y), d = sin(r.y), e = cos(r.z), f = sin(r.z); return mat3(1.,0.,0., 0.,a,b, 0.,-b,a) * mat3(c,0.,-d, 0.,1.,0., d,0.,c) * mat3(e,f,0., -f,e,0., 0.,0.,1.); }
    void joint(inout vec3 p, inout vec3 n){ float ax = abs(p.x), hw = smoothstep(uJ[0] - 0.03, uJ[0] + 0.05, p.y) * (1.0 - smoothstep(uJ[1], uJ[1] + 0.04, ax)), aw = smoothstep(uJ[2], uJ[2] + 0.07, ax) * smoothstep(uJ[4] - 0.05, uJ[4] + 0.05, p.y) * (1.0 - hw);
        float s = sign(p.x), t = s * (s < 0.0 ? uArm.x : uArm.y) * aw, c = cos(t), k = sin(t); vec2 o = vec2(s * uJ[2], uJ[3]), q = p.xy - o; p.xy = o + mat2(c, k, -k, c) * q; n.xy = mat2(c, k, -k, c) * n.xy;
        mat3 R = rotE(uHead * hw); vec3 h = vec3(0.0, uJ[0], 0.0); p = h + R * (p - h); n = R * n; }`;

export class Toy {
    constructor(parent, kind, at, scale) {
        this.kind = kind; this.scale = scale; this.home = new THREE.Vector3(...at); this.g = group(parent, at); this.p = group(this.g); this.u = { uHead: { value: new THREE.Vector3() }, uArm: { value: new THREE.Vector2() }, uJ: { value: JOINTS[kind] } }; this.hit = this.show = this.showT = this.lean = 0; this.t = Math.random() * 9; this.look = this.lookT = this.tick = 0; this.w = { nx: 0, ny: 0, nz: 0, l: 0, r: 0, y: 0, s: 1, spin: 0 }; this.v = { ...this.w }; this.path = null; this.eager = 0;
        this.ready = figure(kind).then((f) => { if (!f) return; const m = new THREE.MeshStandardMaterial({ map: f.map, color: f.map ? 0xffffff : 0xffc0d0, roughness: 0.62, envMapIntensity: 0.55, emissive: 0xffffff, emissiveMap: f.map, emissiveIntensity: 0.32, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = GLSL + '\nattribute vec4 baked; varying vec4 vBaked;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 jp = position, jn = normal; joint(jp, jn); vec3 objectNormal = jn;').replace('#include <begin_vertex>', 'vec3 transformed = jp; vBaked = baked;'); const mix = (t) => `vec4 ${t} = mix(vec4(pow(vBaked.rgb, vec3(2.2)), 1.0), texture2D(${t === 'sampledDiffuseColor' ? 'map' : 'emissiveMap'}, vMapUv), smoothstep(0.3, 0.7, vBaked.a));`; s.fragmentShader = 'varying vec4 vBaked;\n' + s.fragmentShader.replace('#include <map_fragment>', `${mix('sampledDiffuseColor')} diffuseColor *= sampledDiffuseColor;`).replace('#include <emissivemap_fragment>', `${mix('emissiveColor')} totalEmissiveRadiance *= emissiveColor.rgb;`); }; const o = this.mesh = new THREE.Mesh(f.g, m); o.castShadow = true; o.scale.setScalar(2.15); o.position.y = 0.05; this.p.add(o); });
        this.g.scale.setScalar(scale);
    }
    poke(k = 1) { this.hit = Math.min(1.5, this.hit + k); }
    perform(t = 2.4) { this.show = this.showT = t; this.hit = 0.6; }
    say(t = 0.8) { this.talk = t; }
    /** Leave the post: points are world [x, y, z, scale], then home again. */
    travel(points, dur, back = 0.5) { this.path = { P: [[this.g.position.x, this.g.position.y, this.g.position.z, 1], ...points], t: 0, dur, back }; }
    get mouth() { return [this.g.position.x, this.g.position.y + 0.3 * this.scale, this.g.position.z + 0.45 * this.scale]; }
    /** eager: 0 to 1, how close it is to being fed enough. */
    update(dt, time, turn = 0, eager = 0) {
        this.t += dt; const t = this.t, w = this.w, v = this.v; this.hit = Math.max(0, this.hit - dt * 2.2); this.show = Math.max(0, this.show - dt); this.talk = Math.max(0, (this.talk || 0) - dt); this.eager += (eager - this.eager) * Math.min(1, dt * 4); const h = this.hit, e = this.eager > 0.7 ? (this.eager - 0.7) / 0.3 : 0;
        if ((this.lookT -= dt) < 0) { this.lookT = 1.2 + Math.random() * 2.5; this.look = (Math.random() - 0.5) * 0.8 + turn * 0.4; }
        if ((this.tick -= dt) < 0) {
            this.tick = 0.083; Object.assign(w, { nx: Math.sin(t * 1.3) * 0.06 + (this.talk ? Math.sin(t * 24) * 0.12 : 0), ny: this.look, nz: Math.sin(t * 0.9) * 0.07 + Math.sin(t * 24) * h * 0.14, l: 0.12 + Math.sin(t * 1.7) * 0.12 + h * 0.8, r: 0.12 + Math.sin(t * 1.7 + 1) * 0.12 + h * 0.8, y: Math.sin(t * 2.4) * 0.02 + h * 0.08, s: 1 + Math.sin(t * 2.4) * 0.012, spin: 0 });
            // nearly fed: it leans in and rattles
            if (e) { w.nx += 0.22 * e; w.nz += Math.sin(t * 31) * 0.09 * e; w.y += Math.abs(Math.sin(t * 9)) * 0.06 * e; w.l += e * 0.35; w.r += e * 0.35; }
            if (this.show > 0) { const p = 1 - this.show / this.showT; if (p < 0.18) Object.assign(w, { s: 0.82, y: -0.06, nx: 0.3, l: -0.3, r: -0.3 }); else if (p < 0.84) { const m = MOVES[this.kind]((p - 0.18) / 0.66); Object.assign(w, { nx: m.h[0], ny: m.h[1], nz: m.h[2], l: m.a[0], r: m.a[1], y: m.y || 0, s: m.s || 1, spin: m.r || 0 }); } else Object.assign(w, { nx: 0.75, ny: 0, nz: 0, l: 0.7, r: -0.35, y: 0, s: 0.95, spin: MOVES[this.kind](1).r || 0 }); }
        }
        const k = Math.min(1, dt * 20); for (const q in v) v[q] += (w[q] - v[q]) * (q === 'spin' && !this.show ? 1 : k);
        this.u.uHead.value.set(v.nx, v.ny, v.nz); this.u.uArm.value.set(v.l, v.r); this.p.position.y = v.y; this.p.scale.set(1 + (1 - v.s) * 0.6, v.s, 1 + (1 - v.s) * 0.6); this.p.rotation.y = v.spin + Math.sin(t * 0.7) * 0.1;
        if (this.path) { const q = this.path; q.t += dt; if (q.t < q.dur) { const L = q.P.length - 1, u = (q.t / q.dur) * L, i = Math.min(L - 1, Math.floor(u)), f = ease.io(clamp01(u - i)); this.g.position.set(...[0, 1, 2].map((c) => lerp(q.P[i][c], q.P[i + 1][c], f))); this.g.scale.setScalar(this.scale * lerp(q.P[i][3] ?? 1, q.P[i + 1][3] ?? 1, f)); } else { const f = clamp01((q.t - q.dur) / q.back), a = q.P[q.P.length - 1], s = ease.io(f); this.g.position.set(lerp(a[0], this.home.x, s), lerp(a[1], this.home.y, s) + Math.sin(f * 3.14) * 0.6, lerp(a[2], this.home.z, s)); this.g.scale.setScalar(this.scale * lerp(a[3] ?? 1, 1, s)); if (f >= 1) { this.path = null; this.g.position.copy(this.home); } } }
    }
}
