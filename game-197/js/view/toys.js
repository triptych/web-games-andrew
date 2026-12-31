// The animatronics: sculpted figures with their painting projected on from the front, jointed in the vertex shader at neck and shoulders.
// Servos move them: targets change twelve times a second and a stiff spring chases, so they move like fairground machinery.
// A show has three beats (wind up, do it, take a bow), and travel() lets a toy leave its post to do the job itself.
import { THREE, group, load, ease, lerp, clamp01 } from './kit.js';

/** Joints in the figure's own units (one tall, centred): neck height, how wide the head is, shoulder x and y, lowest arm point. */
const JOINTS = {
    hen: [0.14, 1, 0.17, 0.07, -0.12], bear: [0.073, 1, 0.13, 0.03, -0.15], frog: [0.073, 1, 0.185, 0.02, -0.14], fox: [0.079, 1, 0.12, 0.037, -0.09], yeti: [0.115, 1, 0.185, 0.07, -0.075],
    octopus: [0.02, 0.25, 0.2, -0.06, -0.16], ghost: [0.07, 1, 0.17, 0.02, -0.14], mouse: [0.11, 1, 0.16, 0.06, -0.12], dragon: [0.12, 1, 0.2, 0.08, -0.08], cat: [0.05, 0.24, 0.2, -0.06, -0.12],
};
/** Faces, in the painting's own fractions: both eyes [x, y], their size, the lid colours, the mouth. */
const FACE = {
    hen: [[0.445, 0.145], [0.558, 0.145], [0.036, 0.032], 0xf6f0ea, 0xf6f0ea, [0.5, 0.215]], bear: [[0.39, 0.252], [0.623, 0.252], [0.054, 0.039], 0x7a4028, 0x7a4028, [0.5, 0.375]], frog: [[0.317, 0.152], [0.675, 0.152], [0.078, 0.056], 0x5a9a48, 0x5a9a48, [0.505, 0.35]], fox: [[0.338, 0.225], [0.62, 0.225], [0.062, 0.042], 0xe8722a, 0xe8722a, [0.481, 0.325]], yeti: [[0.419, 0.19], [0.585, 0.19], [0.036, 0.036], 0x9cc4e4, 0x9cc4e4, [0.5, 0.29]],
    octopus: [[0.41, 0.27], [0.588, 0.27], [0.052, 0.064], 0xf092a2, 0xf092a2, [0.5, 0.375]], ghost: [[0.374, 0.278], [0.516, 0.278], [0.046, 0.05], 0xf4f0ee, 0xf4f0ee, [0.442, 0.372]], mouse: [[0.405, 0.235], [0.617, 0.235], [0.05, 0.052], 0x8c8c94, 0x8c8c94, [0.51, 0.335]], dragon: [[0.42, 0.178], [0.595, 0.178], [0.054, 0.05], 0xca343a, 0xca343a, [0.5, 0.288]], cat: [[0.385, 0.228], [0.685, 0.228], [0.07, 0.056], 0xf8f4f0, 0xf0a030, [0.535, 0.335]],
};
/** How wide each may open its mouth: small muzzles and beaks tear if they go all the way. */
const GAPE = { bear: 0.5, hen: 0.48, mouse: 0.5, dragon: 0.75 };
/** One more thing that moves: from this far out, below this height, on one side (0) or both (1), by this much. */
const TAIL = { fox: [0.12, -0.1, 0, 0.16], octopus: [0.27, -0.16, 1, 0.09], dragon: [0.13, -0.18, 1, 0.07] };
/** How far each may turn its head and swing its arms: the paint only holds up so far from the front. */
const REACH = { hen: [0.6, 1], bear: [0.6, 0.9], frog: [0.5, 0.8], fox: [0.6, 0.9], yeti: [0.55, 0.7], octopus: [0.45, 0.8], ghost: [0.4, 0.45], mouse: [0.5, 0.8], dragon: [0.75, 1], cat: [0.4, 0.38] };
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
    dragon: (p) => (p < 0.17 ? { a: [-0.3, -0.3], h: [-0.42, 0, 0], s: 1.13, y: 0.05 } : { a: [Math.sin(p * 34) * 0.7, Math.sin(p * 34) * 0.7], h: [0.3 + Math.sin(p * 50) * 0.05, 0, 0], s: 1.02 }),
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

const GLSL = `uniform vec3 uHead; uniform vec2 uArm; uniform float uJ[5]; uniform vec4 uTail; uniform float uWag;
    mat3 rotE(vec3 r){ float a = cos(r.x), b = sin(r.x), c = cos(r.y), d = sin(r.y), e = cos(r.z), f = sin(r.z); return mat3(1.,0.,0., 0.,a,b, 0.,-b,a) * mat3(c,0.,-d, 0.,1.,0., d,0.,c) * mat3(e,f,0., -f,e,0., 0.,0.,1.); }
    void joint(inout vec3 p, inout vec3 n){ float ax = abs(p.x), hw = smoothstep(uJ[0] - 0.03, uJ[0] + 0.05, p.y) * (1.0 - smoothstep(uJ[1], uJ[1] + 0.04, ax)), aw = smoothstep(uJ[2] - 0.005, uJ[2] + 0.022, ax) * smoothstep(uJ[4] - 0.05, uJ[4] + 0.05, p.y) * (1.0 - hw);
        float s = sign(p.x), t = s * (s < 0.0 ? uArm.x : uArm.y) * aw, c = cos(t), k = sin(t); vec2 o = vec2(s * uJ[2], uJ[3]), q = p.xy - o; p.xy = o + mat2(c, k, -k, c) * q; n.xy = mat2(c, k, -k, c) * n.xy;
        float tx = uTail.z > 0.5 ? ax : p.x, tw = uTail.w == 0.0 ? 0.0 : smoothstep(uTail.x, uTail.x + 0.07, tx) * (1.0 - smoothstep(uTail.y - 0.05, uTail.y + 0.02, p.y)) * smoothstep(-0.43, -0.37, p.y); { float a = uWag * uTail.w * tw * (uTail.z > 0.5 ? s : 1.0), c1 = cos(a), k1 = sin(a); vec2 b = vec2(s * uTail.x, -0.36); p.xy = b + mat2(c1, k1, -k1, c1) * (p.xy - b); }
        mat3 R = rotE(uHead * hw); vec3 h = vec3(0.0, uJ[0], 0.0); p = h + R * (p - h); n = R * n; }`;

export class Toy {
    constructor(parent, kind, at, scale) {
        this.kind = kind; this.scale = scale; this.home = new THREE.Vector3(...at); this.g = group(parent, at); this.p = group(this.g); this.u = { uHead: { value: new THREE.Vector3() }, uArm: { value: new THREE.Vector2() }, uJ: { value: JOINTS[kind] }, uTail: { value: new THREE.Vector4(...(TAIL[kind] || [9, -9, 0, 0])) }, uWag: { value: 0 }, uEye: { value: (() => { const [a, b, r] = FACE[kind]; return [new THREE.Vector4(a[0], 1 - a[1], ...r), new THREE.Vector4(b[0], 1 - b[1], ...r)]; })() }, uLid: { value: [new THREE.Color(FACE[kind][3]), new THREE.Color(FACE[kind][4])] }, uMouth: { value: new THREE.Vector2(FACE[kind][5][0], 1 - FACE[kind][5][1]) }, uBlink: { value: 0 }, uOpen: { value: 0 }, uGlow: { value: 0 }, uTeeth: { value: ['fox', 'yeti', 'cat', 'ghost'].includes(kind) ? 1 : 0 } }; this.blink = 1 + Math.random() * 3; this.jaw = 0; this.hit = this.show = this.showT = this.lean = 0; this.t = Math.random() * 9; this.look = this.lookT = this.tick = 0; this.w = { nx: 0, ny: 0, nz: 0, l: 0, r: 0, y: 0, s: 1, spin: 0 }; this.v = { ...this.w }; this.path = null; this.eager = 0;
        this.ready = figure(kind).then((f) => { if (!f) return; const m = new THREE.MeshStandardMaterial({ map: f.map, color: f.map ? 0xffffff : 0xffc0d0, roughness: 0.5, envMapIntensity: 0.8, emissive: 0xffffff, emissiveMap: f.map, emissiveIntensity: 0.22 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = GLSL + '\nattribute vec4 baked; varying vec4 vBaked; uniform vec2 uMouth; uniform float uOpen;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 jp = position, jn = normal; { vec2 q = uv - uMouth; float j = smoothstep(0.004, -0.02, q.y) * smoothstep(-0.13, -0.05, q.y) * smoothstep(0.12, 0.04, abs(q.x)) * step(0.4, baked.a) * smoothstep(0.0, 0.1, position.z); jp.y -= j * uOpen * 0.016; jp.z += j * uOpen * 0.004; } joint(jp, jn); vec3 objectNormal = jn;').replace('#include <begin_vertex>', 'vec3 transformed = jp; vBaked = baked;'); const mix = (t) => `vec4 ${t} = mix(vec4(pow(vBaked.rgb, vec3(2.2)), 1.0), texture2D(${t === 'sampledDiffuseColor' ? 'map' : 'emissiveMap'}, vMapUv), smoothstep(0.3, 0.7, vBaked.a));`; s.fragmentShader = `varying vec4 vBaked; uniform vec4 uEye[2]; uniform vec3 uLid[2]; uniform vec2 uMouth; uniform float uBlink, uOpen, uGlow, uTeeth;\n            vec3 faceOn(vec3 c, vec2 fuv){ if (vBaked.a < 0.4) return c; for (int i = 0; i < 2; i++) { vec2 q = (fuv - uEye[i].xy) / uEye[i].zw; float e = 1.0 - smoothstep(0.95, 1.08, length(q)), lid = smoothstep(1.12 - uBlink * 2.3 - 0.06, 1.12 - uBlink * 2.3 + 0.06, q.y); vec3 l = uLid[i] * (0.82 + 0.18 * q.y); if (uBlink > 0.9) l = mix(l, uLid[i] * 0.25, smoothstep(0.16, 0.06, abs(q.y + 0.35 - 0.3 * q.x * q.x))); if (uBlink > 0.01) c = mix(c, l, e * lid); } vec2 m = (fuv - uMouth) / vec2(0.056, 0.004 + 0.046 * uOpen); m.y += 0.8; if (uOpen > 0.03) { float k = 1.0 - smoothstep(0.85, 1.0, length(m)); vec3 in3 = mix(vec3(0.07, 0.005, 0.012), vec3(0.2, 0.02, 0.03), smoothstep(0.5, -0.4, m.y)); in3 = mix(in3, vec3(0.86, 0.24, 0.28) * (0.8 + 0.3 * smoothstep(0.9, 0.0, abs(m.x))), smoothstep(-0.12, -0.3, m.y + 0.25 * m.x * m.x)); in3 = mix(in3, vec3(1.0, 0.98, 0.93), smoothstep(0.66, 0.72, m.y + 0.2 * m.x * m.x) * step(0.35, uOpen) * (1.0 - uGlow) * uTeeth); in3 += vec3(1.4, 0.5, 0.08) * uGlow; c = mix(c, vec3(0.12, 0.02, 0.02), (1.0 - smoothstep(1.0, 1.14, length(m))) * 0.6); c = mix(c, in3, k); } return c; }\n` + s.fragmentShader.replace('#include <map_fragment>', `${mix('sampledDiffuseColor')} sampledDiffuseColor.rgb = faceOn(sampledDiffuseColor.rgb, vMapUv); diffuseColor *= sampledDiffuseColor;`).replace('#include <emissivemap_fragment>', `${mix('emissiveColor')} emissiveColor.rgb = faceOn(emissiveColor.rgb, vMapUv); totalEmissiveRadiance *= emissiveColor.rgb;`); }; const o = this.mesh = new THREE.Mesh(f.g, m); o.castShadow = true; o.scale.setScalar(2.15); o.position.y = 0.05; this.p.add(o); });
        this.g.scale.setScalar(scale);
    }
    poke(k = 1) { this.hit = Math.min(1.5, this.hit + k); }
    perform(t = 2.4) { this.show = this.showT = t; this.hit = 0.6; }
    /** Something happened over there: it looks, for a moment. */
    glance(dx, dy) { if (this.show > 0 || this.seeT > 0.5) return; this.seeT = 1.1; this.see = [Math.max(-0.75, Math.min(0.75, dx * 0.28)), Math.max(-0.15, Math.min(0.42, -dy * 0.07))]; }
    /** The ball is coming past: it flinches away from it. */
    duck(dx) { if (this.duckT > 0 || this.show > 0) return; this.duckT = 0.7; this.duckS = Math.sign(dx) || 1; this.hit = Math.max(this.hit, 0.45); }
    /** It steps towards the player for its big moment. */
    forward(k, t) { this.near = { k, t, T: t }; }
    say(t = 0.8) { this.talk = t; }
    /** Leave the post: points are world [x, y, z, scale], then home again. */
    travel(points, dur, back = 0.5) { this.path = { P: [[this.g.position.x, this.g.position.y, this.g.position.z, 1], ...points], t: 0, dur, back }; }
    get mouth() { const [mx, my] = FACE[this.kind][5], k = this.scale * 2.15; return [this.g.position.x + (mx - 0.5) * k * 0.9, this.g.position.y + (0.5 - my) * k + 0.05 * this.scale - 0.05, this.g.position.z + 0.45 * this.scale]; }
    /** eager: 0 to 1, how close it is to being fed enough. */
    update(dt, time, turn = 0, eager = 0) {
        this.t += dt; const t = this.t, w = this.w, v = this.v; this.hit = Math.max(0, this.hit - dt * 2.2); this.show = Math.max(0, this.show - dt); this.talk = Math.max(0, (this.talk || 0) - dt); this.eager += (Math.min(1, eager) - this.eager) * Math.min(1, dt * 4); const h = this.hit, e = this.eager > 0.7 ? (this.eager - 0.7) / 0.3 : 0;
        // blinks now and then, talks when it has something to say
        if ((this.blink -= dt) < -0.16) this.blink = 1.4 + Math.random() * 3.4; this.u.uBlink.value = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / 0.16) * Math.PI) ** 0.5 : 0; const speak = this.talk > 0 || (this.show > 0 && this.show < this.showT * 0.86); this.jaw += ((speak ? 0.35 + 0.65 * Math.abs(Math.sin(t * 13)) : h > 0.3 ? 0.8 : 0) - this.jaw) * Math.min(1, dt * 22); this.u.uOpen.value = this.jaw * (GAPE[this.kind] ?? 0.85); if (this.kind === 'dragon') { const q = this.show > 0 ? 1 - this.show / this.showT : 0, g = this.show > 0 ? (q < 0.32 ? Math.min(1, q * 4) : q < 0.8 ? 0.8 + 0.2 * Math.sin(t * 40) : 0) : 0; this.u.uGlow.value += (g - this.u.uGlow.value) * Math.min(1, dt * 9); if (q > 0.3 && q < 0.8 && this.show > 0) this.jaw = 1; } this.u.uWag.value = Math.sin(t * (this.show > 0 ? 9 : 2.6)) * (this.show > 0 ? 1.6 : 1);
        this.seeT = Math.max(0, (this.seeT || 0) - dt); this.duckT = Math.max(0, (this.duckT || 0) - dt); if ((this.lookT -= dt) < 0) { this.lookT = 1.2 + Math.random() * 2.5; this.look = (Math.random() - 0.5) * 0.8 + turn * 0.4; }
        if ((this.tick -= dt) < 0) {
            this.tick = 0.083; Object.assign(w, { nx: Math.sin(t * 1.3) * 0.06 + (this.talk ? Math.sin(t * 24) * 0.12 : 0), ny: this.look, nz: Math.sin(t * 0.9) * 0.07 + Math.sin(t * 24) * h * 0.14, l: 0.12 + Math.sin(t * 1.7) * 0.12 + h * 0.8, r: 0.12 + Math.sin(t * 1.7 + 1) * 0.12 + h * 0.8, y: Math.sin(t * 2.4) * 0.02 + h * 0.08, s: 1 + Math.sin(t * 2.4) * 0.012, spin: 0 });
            if (this.kind === 'dragon') { w.l += 0.28 * Math.sin(t * 4); w.r += 0.28 * Math.sin(t * 4); } else if (this.kind === 'cat') w.l += 0.32 + 0.4 * Math.sin(t * 3); else if (this.kind === 'yeti') w.r += Math.max(0, Math.sin(t * 0.8) - 0.6) * 2.2; else if (this.kind === 'ghost') w.y += 0.05 * Math.sin(t * 1.6); if (this.face !== null && this.face !== undefined) { w.ny = this.face; w.nx = 0.32; }
            if (this.seeT > 0) { w.ny = this.see[0]; w.nx = this.see[1]; w.nz += this.see[0] * 0.18; } if (this.duckT > 0.25) Object.assign(w, { s: 0.86, y: -0.05, nx: 0.3, nz: -this.duckS * 0.28, ny: this.duckS * 0.5, l: 0.8, r: 0.8 });
            // nearly fed: it leans in and rattles
            if (e) { w.nx += 0.22 * e; w.nz += Math.sin(t * 31) * 0.09 * e; w.y += Math.abs(Math.sin(t * 9)) * 0.06 * e; w.l += e * 0.35; w.r += e * 0.35; }
            if (this.show > 0) { const p = 1 - this.show / this.showT; if (p < 0.18) { const q = p / 0.18, j = Math.sin(t * 34) * q; Object.assign(w, { s: 0.94 - 0.26 * q, y: -0.03 - 0.08 * q, nx: 0.12 + 0.3 * q, nz: j * 0.14, ny: j * 0.12, l: -0.2 - 0.5 * q, r: -0.2 - 0.5 * q }); } else if (p < 0.84) { const m = MOVES[this.kind]((p - 0.18) / 0.66); Object.assign(w, { nx: m.h[0], ny: m.h[1], nz: m.h[2], l: m.a[0], r: m.a[1], y: m.y || 0, s: m.s || 1, spin: m.r || 0 }); } else Object.assign(w, { nx: 0.75, ny: 0, nz: 0, l: 0.7, r: -0.35, y: 0, s: 0.95, spin: MOVES[this.kind](1).r || 0 }); }
        }
        if (this.face !== null && this.face !== undefined) { w.ny = this.face; w.nx = 0.35; }
        { const [q, z] = REACH[this.kind], lim = (x, m) => m * Math.tanh(x / m); w.ny = lim(w.ny, q); w.nx = lim(w.nx, 0.5); w.nz = lim(w.nz, 0.3); w.l = lim(w.l, z); w.r = lim(w.r, z); }
        const k = Math.min(1, dt * 20); for (const q in v) v[q] += (w[q] - v[q]) * (q === 'spin' && !this.show ? 1 : k);
        this.u.uHead.value.set(v.nx, v.ny, v.nz); this.u.uArm.value.set(v.l, v.r); this.p.position.y = v.y; this.p.scale.set(1 + (1 - v.s) * 0.6, v.s, 1 + (1 - v.s) * 0.6); this.p.rotation.y = v.spin + Math.sin(t * 0.7) * 0.1;
        if (this.near) { const N = this.near; N.t -= dt; const u = 1 - N.t / N.T, q = N.t <= 0 ? 0 : N.k * Math.min(1, u * 4, (1 - u) * 5); this.p.scale.multiplyScalar(1 + q); this.p.position.y -= q * 0.25; this.p.position.z = q * 1.6; if (N.t <= 0) { this.near = null; this.p.position.z = 0; } }
        // it leans into where it is going, bounces on each step and lands with a squash
        const ox = this.g.position.x, oy = this.g.position.y;
        if (this.path) { const q = this.path; q.t += dt; if (q.t < q.dur) { const L = q.P.length - 1, u = (q.t / q.dur) * L, i = Math.min(L - 1, Math.floor(u)), f = ease.io(clamp01(u - i)); this.g.position.set(...[0, 1, 2].map((c) => lerp(q.P[i][c], q.P[i + 1][c], f))); this.g.scale.setScalar(this.scale * lerp(q.P[i][3] ?? 1, q.P[i + 1][3] ?? 1, f)); } else { const f = clamp01((q.t - q.dur) / q.back), a = q.P[q.P.length - 1], s = ease.io(f); this.g.position.set(lerp(a[0], this.home.x, s), lerp(a[1], this.home.y, s) + Math.sin(f * 3.14) * 0.6, lerp(a[2], this.home.z, s)); this.g.scale.setScalar(this.scale * lerp(a[3] ?? 1, 1, s)); if (f >= 1) { this.path = null; this.g.position.copy(this.home); this.land = 1; } } }
        { const go = this.path && dt > 0, vx = go ? (this.g.position.x - ox) / dt : 0, sp = go ? Math.min(1, Math.hypot(vx, (this.g.position.y - oy) / dt) / 7) : 0; this.tilt = (this.tilt || 0) + (Math.max(-0.42, Math.min(0.42, -vx * 0.05)) - (this.tilt || 0)) * Math.min(1, dt * 11); this.g.rotation.z = this.tilt; this.land = Math.max(0, (this.land || 0) - dt * 3.2); if (sp > 0.05) this.p.position.y += Math.abs(Math.sin(t * 13)) * 0.13 * sp; const sq = Math.sin(this.land * 3.14 * 2) * this.land * 0.24 + (sp > 0.05 ? (Math.abs(Math.sin(t * 13)) - 0.5) * 0.12 * sp : 0); this.p.scale.y *= 1 + sq; this.p.scale.x *= 1 - sq * 0.6; }
    }
}
