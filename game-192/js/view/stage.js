// Renderer, camera, the sky outside, and the post chain (sanitize, bloom, vignette and grain).
import { THREE, U, D } from './kit.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { roundBloom } from '../../../lib/round-bloom.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// a NaN or infinite pixel would bloom into a flashing box
const Sanitize = { uniforms: { tDiffuse: { value: null } }, vertexShader: VS, fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); if (bad(c.r) || bad(c.g) || bad(c.b) || bad(c.a)) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 6.0), 1.0); }` };
const Final = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uHurt: { value: 0 }, uDawn: { value: 0 }, uGrain: { value: 0.035 } }, vertexShader: VS, fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uHurt, uDawn, uGrain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec2 c = vUv - 0.5; float d = dot(c, c); vec3 col = texture2D(tDiffuse, vUv).rgb; float l = dot(col, vec3(0.3, 0.59, 0.11));
        col *= mix(vec3(0.90, 1.02, 1.08), vec3(1.05, 1.0, 0.94), clamp(l * 2.0, 0.0, 1.0)); col *= 1.0 - d * 0.75; col = mix(col, vec3(0.7, 0.05, 0.05) * (0.2 + l), clamp(uHurt * smoothstep(0.05, 0.5, d) * 1.4, 0.0, 0.85));
        col += vec3(1.0, 0.62, 0.3) * uDawn * (0.10 + l * 0.7) * (1.0 - vUv.y * 0.5); col += (h(vUv * 871.0 + uT) - 0.5) * uGrain * sqrt(clamp(l, 0.0, 1.0)); gl_FragColor = vec4(max(col, vec3(0.0)), 1.0); }` };
const Sky = `varying vec2 vUv; uniform float uTime, uAsp; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } float fb(vec2 p){ return n(p)*0.5 + n(p*2.1)*0.25 + n(p*4.3)*0.125 + n(p*8.7)*0.06; }
    void main(){ vec2 p = (vUv - 0.5) * vec2(uAsp, 1.0); vec2 q = p + vec2(uTime * 0.0016, 0.0); float a = fb(q * 2.2 + 3.0), b = fb(q * 3.1 + a * 1.6 + 9.0);
        vec3 col = vec3(0.004, 0.007, 0.014) + vec3(0.02, 0.055, 0.075) * smoothstep(0.42, 0.85, b) + vec3(0.085, 0.022, 0.03) * smoothstep(0.5, 0.9, a) * smoothstep(0.3, 0.8, b);
        for (int i = 0; i < 3; i++) { float s = 26.0 + float(i) * 34.0; vec2 g = (p + vec2(uTime * 0.0014 * float(3 - i), 0.0)) * s, c = floor(g); float r = h(c + float(i) * 17.0); vec2 o = vec2(h(c + 3.3), h(c + 8.1)) * 0.7 + 0.15; float st = smoothstep(0.10, 0.0, length(fract(g) - o)) * step(0.86, r); col += st * (0.35 + 1.4 * h(c + 5.0)) * mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.8, 0.6), h(c + 1.0)); }
        vec2 k = p - vec2(uAsp * 0.36, 0.30); float R = 0.27, d = length(k); if (d < R) { vec3 N = vec3(k / R, sqrt(max(0.0, 1.0 - d * d / R / R))); float lit = clamp(dot(N, normalize(vec3(-0.7, 0.45, 0.35))), 0.0, 1.0), bands = fb(vec2(k.x * 3.0 + k.y * 2.0, (k.y + k.x * 0.25) * 17.0)); col = mix(vec3(0.16, 0.24, 0.27), vec3(0.42, 0.40, 0.34), bands) * lit * 0.62 + vec3(0.003, 0.006, 0.01); } col += vec3(0.05, 0.10, 0.13) * smoothstep(R + 0.05, R, d) * step(R, d) * clamp(0.6 - k.x * 2.0, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0); }`;

export class Stage {
    constructor(canvas, quality = 'high') {
        this.canvas = canvas; this.quality = quality; const low = quality === 'low', r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setClearColor(0x010204);
        this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, 1, 1, 400);
        this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uAsp: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }', fragmentShader: Sky, depthWrite: false })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
        const c = this.composer = new EffectComposer(r); c.addPass(new RenderPass(this.scene, this.camera)); c.addPass(new ShaderPass(Sanitize)); this.bloom = roundBloom(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.95)); if (!low) c.addPass(this.bloom); this.final = new ShaderPass(Final); c.addPass(this.final); c.addPass(new OutputPass());
        this.x = 0; this.y = 0; this.zoom = 1; this.tx = 0; this.ty = 0; this.tz = 1; this.px = 0; this.py = 0; this.shake = 0; this.hurt = 0; this.dawn = 0; this.calm = false; this.safe = { l: 0, t: 0, r: 0, b: 0 }; this.v = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -D / 2); this.res = 1; this.slow = 0;
        this.resize();
    }
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height : innerHeight)); if (w === this.w && h === this.h) return;
        this.w = w; this.h = h; const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1.25 : 2) * this.res; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.sky.material.uniforms.uAsp.value = w / h;
    }
    /** Fewer pixels when frames run long, for good. */
    tune(raw) { if (raw > 0.2) return; this.slow = Math.max(0, this.slow + (raw > 0.032 ? raw : -raw * 0.7)); if (this.slow > 2.5 && this.res > 0.6) { this.slow = 0; this.res -= 0.2; if (this.res < 0.7) this.bloom.enabled = false; this.w = 0; this.resize(); } }
    /** World units a pixel covers at the cut face, at zoom 1: the whole ship inside the free part of the screen. */
    fit() { const s = this.safe, fw = Math.max(80, this.w - s.l - s.r), fh = Math.max(60, this.h - s.t - s.b); return Math.max(27.6 / fw, 14.0 / fh); }
    clampPan() { const e = Math.max(0, 1 - 1 / this.tz); this.tx = Math.max(-14 * e, Math.min(14 * e, this.tx)); this.ty = Math.max(-7 * e, Math.min(7 * e, this.ty)); }
    update(dt, time) {
        this.resize(); U.time.value = time; U.calm.value = this.calm ? 1 : 0; const k = 1 - Math.exp(-dt * 5); this.clampPan(); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k; this.zoom += (this.tz - this.zoom) * k;
        const C = this.camera, s = this.safe, wpp = this.fit() / this.zoom, dist = wpp * this.h / (2 * Math.tan(C.fov * Math.PI / 360)); this.shake = Math.max(0, this.shake - dt * 2.2); const q = this.calm ? 0 : this.shake * this.shake * 0.5;
        // the free rectangle's middle, not the screen's
        const ox = ((s.l + (this.w - s.r)) / 2 - this.w / 2) * wpp, oy = -((s.t + (this.h - s.b)) / 2 - this.h / 2) * wpp;
        const dx = this.calm ? 0 : this.px * 0.055 * dist, dy = 0.075 * dist + (this.calm ? 0 : this.py * 0.03 * dist), lx = this.x - ox + Math.sin(time * 71) * q, ly = this.y - oy + Math.cos(time * 83) * q;
        C.position.set(lx + dx, ly + dy, dist + D / 2); C.lookAt(lx, ly, D / 2); C.near = Math.max(0.5, dist - 20); C.far = dist + 60; C.updateProjectionMatrix(); C.updateMatrixWorld();
        this.hurt = Math.max(0, this.hurt - dt * 1.1); const u = this.final.uniforms; u.uT.value = time % 7; u.uHurt.value = this.hurt * (this.calm ? 0.5 : 1); u.uDawn.value = this.dawn; u.uGrain.value = this.calm ? 0.01 : 0.035;
    }
    toScreen(x, y, z = 0) { this.v.set(x, y, z).project(this.camera); return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h }; }
    toWorld(cx, cy) { const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera({ x: (cx - r.left) / this.w * 2 - 1, y: -(cy - r.top) / this.h * 2 + 1 }, this.camera); const p = this.ray.ray.intersectPlane(this.plane, this.v); return p ? { x: p.x, y: p.y } : null; }
    render() { this.composer.render(); }
}
