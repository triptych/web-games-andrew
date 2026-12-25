// The renderer, the tilted camera that follows Dolly, a fixed pool of lights, and the post chain.

import { THREE, U } from './kit.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Zero the NaN and infinite pixels before the bloom blurs them into boxes (learnings.md, game-065 and game-144).
const SanitizeShader = {
    uniforms: { tDiffuse: { value: null } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
        void main(){ vec4 c = texture2D(tDiffuse, vUv); if (bad(c.r) || bad(c.g) || bad(c.b) || bad(c.a)) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 7.0), 1.0); }`,
};
const FinalShader = {
    uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uAb: { value: 0.002 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) }, uHurt: { value: 0 }, uCold: { value: 0 }, uGrain: { value: 0.03 } },
    vertexShader: VS,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uAb, uFlash, uHurt, uCold, uGrain; uniform vec3 uFlashCol; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
            vec2 c = vUv - 0.5; float d = dot(c, c), k = uAb * (0.3 + d * 4.0);
            vec3 col = vec3(texture2D(tDiffuse, vUv + c * k).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - c * k).b);
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            // split tone: shadows toward teal, lights toward lamp orange
            col = mix(col * vec3(0.93, 1.02, 1.08), col * vec3(1.05, 1.0, 0.94), clamp(l * 1.6, 0.0, 1.0));
            col = mix(col, vec3(l) * vec3(0.75, 0.95, 1.2), uCold * 0.6);
            col += uFlashCol * uFlash;
            col *= clamp(1.0 - d * 0.95, 0.0, 1.0);
            col = mix(col, vec3(0.85, 0.08, 0.05) * (0.25 + l), clamp(uHurt * smoothstep(0.1, 0.5, d) * 1.3, 0.0, 0.85));
            col += (hash(vUv * 900.0 + uT) - 0.5) * uGrain * sqrt(clamp(l, 0.0, 1.0)) * 1.6;
            gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }`,
};

const PITCH = 53 * Math.PI / 180;

export class Stage {
    constructor(canvas, { quality = 'high' } = {}) {
        this.canvas = canvas; this.quality = quality; const low = quality === 'low';
        const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setClearColor(0x000104);
        r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(34, 1, 1, 160);
        const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.16; pm.dispose();
        this.hemi = new THREE.HemisphereLight(0x9cb8ff, 0x20150f, 0.22); this.scene.add(this.hemi);
        const k = this.key = new THREE.DirectionalLight(0xcfe0ff, 0.55); k.castShadow = !low; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.04; k.shadow.radius = 3;
        const sc = k.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 60; this.scene.add(k, k.target);
        this.lamp = new THREE.SpotLight(0xffdca0, 60, 17, 0.5, 0.65, 1.3); this.scene.add(this.lamp, this.lamp.target);
        this.glow = new THREE.PointLight(0xffc890, 9, 9, 1.4); this.scene.add(this.glow);
        this.lights = []; for (let i = 0; i < (low ? 3 : 6); i++) { const L = new THREE.PointLight(0xffaa66, 0, 11, 1.5); L.userData = { life: 0, max: 1, pow: 0 }; this.scene.add(L); this.lights.push(L); }

        const cmp = this.composer = new EffectComposer(r); cmp.addPass(new RenderPass(this.scene, this.camera)); cmp.addPass(new ShaderPass(SanitizeShader));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.45, 0.95); if (!low) cmp.addPass(this.bloom);
        this.final = new ShaderPass(FinalShader); cmp.addPass(this.final); cmp.addPass(new OutputPass());
        this.res = 1; this.slowT = 0; this.shake = 0; this.flash = 0; this.hurt = 0; this.cold = 0; this.calm = false; this.zoom = 1; this.zoomT = 1; this.fx = 0; this.fy = 0; this.kx = 0; this.ky = 0; this.v = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);
        this.resize();
    }
    /** Keep the frame rate: draw fewer pixels when frames run long, for good. */
    tune(raw) {
        this.slowT += raw > 0.03 && raw < 0.2 ? raw : -raw * 0.7; if (this.slowT < 0) this.slowT = 0;
        if (this.slowT > 2.5 && this.res > 0.55) { this.slowT = 0; this.res -= 0.2; if (this.res < 0.7) this.bloom.enabled = false; this.w = 0; this.resize(); }
    }
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h; const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 1.6) * this.res;
        this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2);
        this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
        // about 25 tiles across on a wide screen, 14 on a phone held upright
        const t = Math.tan(this.camera.fov * Math.PI / 360), across = w / h > 1 ? 25 : 14.5; this.dist = Math.max(across / (2 * t * this.camera.aspect), 13.5 / (2 * t));
    }
    snap(x, y) { this.fx = x; this.fy = y; }
    kick(s, flash = 0, col = 0xffffff) { if (this.calm) { s *= 0.25; flash *= 0.2; } this.shake = Math.min(1.1, this.shake + s); if (flash > this.flash) { this.flash = flash; this.final.uniforms.uFlashCol.value.set(col); } }
    light(x, y, h, color, pow, life = 0.2) { let L = this.lights[0]; for (const l of this.lights) if (l.userData.life < L.userData.life) L = l; L.position.set(x, h, y); L.color.set(color); L.userData = { life, max: life, pow }; L.intensity = pow; }
    /** Where a sim point is on the screen, in CSS px. */
    toScreen(x, y, h = 0) { this.v.set(x, h, y).project(this.camera); return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h, z: this.v.z }; }
    /** The deck position under a screen point, at gun height. */
    toWorld(sx, sy) { const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera({ x: ((sx - r.left) / this.w) * 2 - 1, y: -((sy - r.top) / this.h) * 2 + 1 }, this.camera); const p = this.ray.ray.intersectPlane(this.plane, this.v); return p ? { x: p.x, y: p.z } : null; }

    /** Keep the picture on the room: near a wall the view leans back toward the middle, so there is less black beyond it. */
    framed(m, r) {
        const t = Math.tan(this.camera.fov * Math.PI / 360), hh = this.dist * t / Math.sin(PITCH), hw = this.dist * t * this.camera.aspect;
        const fit = (v, a, n, half, lo, hi) => { const p = a - lo + half, q = a + n + hi - half; const w = p <= q ? Math.max(p, Math.min(q, v)) : a + n / 2; return v + Math.max(-half * 0.3, Math.min(half * 0.3, w - v)); };
        return r ? [fit(m.x, r.x, r.w, hw, 3, 3), fit(m.y, r.y, r.h, hh, 4, 2.5)] : [m.x, m.y];
    }
    /** Slide the view until Dolly stands inside the safe rectangle: the part of the screen no thumb or button covers. */
    inside(m, x, y) {
        const b = this.safe; if (!b) return [x, y];
        const wpp = 2 * this.dist * this.zoom * Math.tan(this.camera.fov * Math.PI / 360) / this.h;
        for (let i = 0; i < 3; i++) {
            const d = this.dist * this.zoom; this.camera.position.set(x, Math.sin(PITCH) * d, y + Math.cos(PITCH) * d); this.camera.lookAt(x, 0.4, y); this.camera.updateMatrixWorld();
            const p = this.toScreen(m.x, m.y, 0.8); x += (p.x < b.x0 ? p.x - b.x0 : p.x > b.x1 ? p.x - b.x1 : 0) * wpp; y += (p.y < b.y0 ? p.y - b.y0 : p.y > b.y1 ? p.y - b.y1 : 0) * wpp / Math.sin(PITCH);
        }
        return [x, y];
    }
    update(dt, time, m, look, room) {
        this.resize(); U.uTime.value = time;
        const lx = look ? Math.cos(m.aim) * look : 0, ly = look ? Math.sin(m.aim) * look : 0, [gx, gy] = this.framed(m, room), k = 1 - Math.exp(-dt * 4.5);
        this.kx += (lx - this.kx) * (1 - Math.exp(-dt * 3)); this.ky += (ly - this.ky) * (1 - Math.exp(-dt * 3));
        this.fx += (gx - this.fx) * k; this.fy += (gy - this.fy) * k; this.fx += (Math.max(m.x - 9, Math.min(m.x + 9, this.fx)) - this.fx) * 0.5; this.fy += (Math.max(m.y - 6, Math.min(m.y + 6, this.fy)) - this.fy) * 0.5;
        this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 1.6);
        this.shake = Math.max(0, this.shake - dt * 2.4); const s = this.shake * this.shake * 0.9, d = this.dist * this.zoom, [x, y] = this.inside(m, this.fx + this.kx, this.fy + this.ky);
        this.camera.position.set(x + Math.sin(time * 83) * s, Math.sin(PITCH) * d + Math.sin(time * 97) * s * 0.6, y + Math.cos(PITCH) * d + Math.cos(time * 71) * s); this.camera.lookAt(x + Math.sin(time * 83) * s * 0.7, 0.4, y + Math.cos(time * 71) * s * 0.7);
        const kx = Math.round(x * 2) / 2, ky = Math.round(y * 2) / 2; this.key.position.set(kx - 9, 24, ky - 12); this.key.target.position.set(kx, 0, ky);
        const c = Math.cos(m.aim), q = Math.sin(m.aim); this.lamp.position.set(m.x + c * 0.7, 2.1, m.y + q * 0.7); this.lamp.target.position.set(m.x + c * 9, 0.2, m.y + q * 9); this.glow.position.set(m.x, 4.6, m.y + 1.6);
        for (const l of this.lights) if (l.userData.life > 0) { l.userData.life -= dt; l.intensity = Math.max(0, l.userData.pow * l.userData.life / l.userData.max); } else l.intensity = 0;
        this.flash = Math.max(0, this.flash - dt * 3.4); this.hurt = Math.max(0, this.hurt - dt * 1.5);
        const u = this.final.uniforms; u.uT.value = time % 10; u.uFlash.value = this.flash; u.uHurt.value = Math.max(this.hurt, this.low || 0) * (this.calm ? 0.5 : 1); u.uCold.value += ((this.coldT || 0) - u.uCold.value) * Math.min(1, dt * 5); u.uAb.value = this.calm ? 0 : 0.002 + this.shake * 0.012; u.uGrain.value = this.calm ? 0.012 : 0.03;
    }
    render() { this.composer.render(); }
}
