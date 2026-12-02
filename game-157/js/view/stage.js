// The stage: one WebGL renderer and one post chain shared by the road (world.js) and battles (battle.js).
//   RenderPass → Sanitize (non-finite → black, cap 6) → Bloom (threshold above 1: only real glows) →
//   Tilt-shift (two passes: a sharp horizontal band, blur growing above and below it) → Grade (warm tint, saturation,
//   vignette, a little grain) → OutputPass (ACES tone mapping, sRGB).
// Graphics "low" renders straight to the screen with no post.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Additive glows can overflow half-float targets to infinity; bloom would turn each into a square halo. */
const SanitizeShader = {
    uniforms: { tDiffuse: { value: null } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() {
            vec4 c = texture2D(tDiffuse, vUv);
            bvec4 bad = bvec4(!(c.r < 1e30 && c.r > -1e30), !(c.g < 1e30 && c.g > -1e30), !(c.b < 1e30 && c.b > -1e30), false);
            if (any(bad) || c.r != c.r || c.g != c.g || c.b != c.b) c = vec4(0.0, 0.0, 0.0, 1.0);
            gl_FragColor = vec4(clamp(c.rgb, 0.0, 6.0), c.a);
        }`,
};

/** Gaussian blur along one axis, weighted by distance from a sharp horizontal band (the tilt-shift look). */
const TiltShader = {
    uniforms: { tDiffuse: { value: null }, step: { value: new THREE.Vector2(1 / 512, 0) }, focus: { value: 0.45 }, band: { value: 0.12 }, amount: { value: 3.0 } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 step; uniform float focus; uniform float band; uniform float amount; varying vec2 vUv;
        void main() {
            float d = abs(vUv.y - focus);
            float k = smoothstep(band, band + 0.38, d) * amount;
            vec2 o = step * k;
            vec4 s = texture2D(tDiffuse, vUv) * 0.1633;
            s += (texture2D(tDiffuse, vUv - o) + texture2D(tDiffuse, vUv + o)) * 0.1531;
            s += (texture2D(tDiffuse, vUv - o * 2.0) + texture2D(tDiffuse, vUv + o * 2.0)) * 0.12245;
            s += (texture2D(tDiffuse, vUv - o * 3.0) + texture2D(tDiffuse, vUv + o * 3.0)) * 0.0918;
            s += (texture2D(tDiffuse, vUv - o * 4.0) + texture2D(tDiffuse, vUv + o * 4.0)) * 0.051;
            gl_FragColor = s;
        }`,
};

/** Warm grade, saturation, vignette and a whisper of grain; `hollow` drains colour toward grey for the curse. */
const GradeShader = {
    uniforms: {
        tDiffuse: { value: null }, time: { value: 0 }, sat: { value: 1.12 }, warm: { value: 0.06 }, vignette: { value: 0.42 },
        hollow: { value: 0 }, flash: { value: 0 }, flashColor: { value: new THREE.Color(1, 0.95, 0.8) },
    },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform float sat; uniform float warm; uniform float vignette;
        uniform float hollow; uniform float flash; uniform vec3 flashColor; varying vec2 vUv;
        float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
            vec4 c = texture2D(tDiffuse, vUv);
            float g = dot(c.rgb, vec3(0.299, 0.587, 0.114));
            c.rgb = mix(vec3(g), c.rgb, sat * (1.0 - hollow * 0.85));
            c.rgb *= vec3(1.0 + warm, 1.0 + warm * 0.35, 1.0 - warm * 0.6);
            vec2 q = vUv - 0.5;
            c.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
            c.rgb += (rnd(vUv * 731.0 + time) - 0.5) * 0.018;
            c.rgb = mix(c.rgb, flashColor, clamp(flash, 0.0, 1.0));
            gl_FragColor = vec4(max(c.rgb, vec3(0.0)), c.a);
        }`,
};

export class Stage {
    constructor(canvas, { quality = 'high' } = {}) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.setClearColor(0x12101a);
        this.scene = null;
        this.camera = null;
        this.quality = quality;
        this.focus = 0.45;
        this.band = 0.12;
        this.blur = 3.0;
        this.hollow = 0;
        this.flash = 0;
        this.time = 0;
        this._buildComposer();
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    _buildComposer() {
        const r = this.renderer;
        const size = r.getDrawingBufferSize(new THREE.Vector2());
        const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType });
        this.composer = new EffectComposer(r, target);
        this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
        this.composer.addPass(this.renderPass);
        this.composer.addPass(new ShaderPass(SanitizeShader));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.6, 1.05);
        this.composer.addPass(this.bloom);
        this.tiltH = new ShaderPass(TiltShader);
        this.tiltV = new ShaderPass(TiltShader);
        this.composer.addPass(this.tiltH);
        this.composer.addPass(this.tiltV);
        this.grade = new ShaderPass(GradeShader);
        this.composer.addPass(this.grade);
        this.composer.addPass(new OutputPass());
    }

    setQuality(q) { this.quality = q; this.resize(true); }

    resize(force = false) {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (!force && w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.25);
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h);
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(w, h);
        this.tiltH.uniforms.step.value.set(1 / (w * dpr), 0);
        this.tiltV.uniforms.step.value.set(0, 1 / (h * dpr));
        for (const cam of [this.camera, ...(this.cameras || [])]) if (cam) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
        this.onResize?.(w, h);
    }

    /** Point the stage at a scene and camera (the road or a battle). */
    show(scene, camera) {
        this.scene = scene;
        this.camera = camera;
        this.renderPass.scene = scene;
        this.renderPass.camera = camera;
        camera.aspect = this.w / this.h;
        camera.updateProjectionMatrix();
    }

    render(dt) {
        if (!this.scene || !this.camera) return;
        this.time += dt;
        this.flash = Math.max(0, this.flash - dt * 2.2);
        if (this.quality === 'low') {
            this.renderer.render(this.scene, this.camera);
            return;
        }
        for (const p of [this.tiltH, this.tiltV]) {
            p.uniforms.focus.value = this.focus;
            p.uniforms.band.value = this.band;
            p.uniforms.amount.value = this.blur;
        }
        const gu = this.grade.uniforms;
        gu.time.value = this.time % 100;
        gu.hollow.value = this.hollow;
        gu.flash.value = this.flash;
        this.composer.render(dt);
    }

    /** A brief full-screen flash (a Break, a restoration). */
    pulse(amount = 0.5, color = 0xfff3d6) { this.flash = Math.max(this.flash, amount); this.grade.uniforms.flashColor.value.set(color); }
}
