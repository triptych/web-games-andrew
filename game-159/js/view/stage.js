// The stage: one WebGL renderer, one scene, one camera, and the arcade post chain:
//   RenderPass → Sanitize (non-finite → black, capped) → Bloom (threshold above 1: only real glows) → Output (tone map,
//   sRGB) → CRT (barrel curve, chromatic fringe, scanlines, shadow mask, vignette, a little flicker).
// Graphics "low" renders straight to the screen with no post. The canvas is sized in px from visualViewport.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { W, H } from '../config.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Additive glows can overflow half-float targets to infinity; bloom would turn each into a square halo. */
const SanitizeShader = {
    uniforms: { tDiffuse: { value: null } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() {
            vec4 c = texture2D(tDiffuse, vUv);
            if (!(c.r < 1e30 && c.r > -1e30) || !(c.g < 1e30 && c.g > -1e30) || !(c.b < 1e30 && c.b > -1e30)) c = vec4(0.0, 0.0, 0.0, 1.0);
            gl_FragColor = vec4(clamp(c.rgb, 0.0, 8.0), 1.0);
        }`,
};

const CrtShader = {
    uniforms: {
        tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(800, 600) },
        curve: { value: 0.1 }, scan: { value: 0.22 }, aberr: { value: 1.0 }, vignette: { value: 0.45 }, flash: { value: 0 }, flashColor: { value: new THREE.Color(1, 1, 1) },
    },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform vec2 res; uniform float curve; uniform float scan; uniform float aberr;
        uniform float vignette; uniform float flash; uniform vec3 flashColor; varying vec2 vUv;
        float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
            vec2 cc = vUv - 0.5;
            float r2 = dot(cc, cc);
            vec2 uv = 0.5 + cc * (1.0 + curve * r2);
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
            vec2 px = vec2(aberr / res.x, 0.0) * (0.5 + 2.0 * r2 * 4.0);
            vec3 c = vec3(texture2D(tDiffuse, uv + px).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - px).b);
            float line = 0.5 + 0.5 * cos(uv.y * res.y * 3.14159);
            c *= 1.0 - scan * line * (1.0 - clamp(dot(c, vec3(0.33)), 0.0, 1.0) * 0.5);
            float tri = mod(floor(uv.x * res.x), 3.0);
            c *= 1.0 - 0.07 * vec3(tri == 0.0 ? 0.0 : 1.0, tri == 1.0 ? 0.0 : 1.0, tri == 2.0 ? 0.0 : 1.0);
            c *= 1.0 + 0.012 * sin(time * 60.0);
            float v = smoothstep(0.85, 0.25, length(cc) * (1.0 + vignette));
            c *= mix(1.0 - vignette, 1.0, v);
            c += (rnd(uv * res + time) - 0.5) * 0.018;
            c = mix(c, flashColor, clamp(flash, 0.0, 1.0));
            gl_FragColor = vec4(max(c, 0.0), 1.0);
        }`,
};

export class Stage {
    constructor(canvas, { gfx = 'high', crt = true, bloom = true } = {}) {
        this.canvas = canvas;
        this.gfx = gfx; this.crtOn = crt; this.bloomOn = bloom;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: gfx === 'high', powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
        this.clock = new THREE.Clock();
        this.width = 800; this.height = 600;
        this.shake = 0; this.flashAmt = 0;
        this.fitInfo = { top: 0.1, bottom: 0.14 };       // the fractions of the screen kept clear for the HUD and the controls
        this.target = new THREE.Vector3(0, 0, 0);
        this.bgTex = null;
        this._build();
    }

    _build() {
        const r = this.renderer;
        this.composer = null;
        if (this.gfx === 'low') return;
        const c = this.composer = new EffectComposer(r);
        c.addPass(new RenderPass(this.scene, this.camera));
        this.sanitize = new ShaderPass(SanitizeShader); c.addPass(this.sanitize);
        this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 1.05);
        c.addPass(this.bloom);
        c.addPass(new OutputPass());
        this.crt = new ShaderPass(CrtShader); c.addPass(this.crt);
    }

    /** The backdrop painting, scaled to cover the screen (like CSS background-size: cover) and dimmed. */
    setBackground(tex) {
        tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        this.bgTex = tex; this.scene.background = tex; this.scene.backgroundIntensity = 0.5;
        this._coverBg();
    }
    _coverBg() {
        const t = this.bgTex; if (!t?.image) return;
        const ta = t.image.width / t.image.height, sa = this.width / this.height;
        if (sa > ta) { t.repeat.set(1, ta / sa); t.offset.set(0, (1 - ta / sa) / 2); } else { t.repeat.set(sa / ta, 1); t.offset.set((1 - sa / ta) / 2, 0); }
    }

    setOptions({ crt, bloom, gfx }) {
        if (crt !== undefined) this.crtOn = crt;
        if (bloom !== undefined) this.bloomOn = bloom;
        if (gfx !== undefined && gfx !== this.gfx) { this.gfx = gfx; this._build(); this.resize(this.width, this.height); }
    }

    /** Size from the visual viewport in px (never 100vw/100vh: on a phone those include the browser bars). */
    resize(w, h) {
        w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
        this.width = w; this.height = h;
        const dpr = Math.min(window.devicePixelRatio || 1, this.gfx === 'low' ? 1 : 2);
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h, false);
        this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
        this.camera.aspect = w / h;
        this.composer?.setPixelRatio(dpr); this.composer?.setSize(w, h);
        if (this.crt) this.crt.uniforms.res.value.set(w * dpr, h * dpr);
        this._coverBg();
        this.fit();
    }

    /** Pull the camera back until the whole playfield (plus its towers) sits inside the clear part of the screen. */
    fit() {
        const cam = this.camera, a = cam.aspect;
        const pitch = THREE.MathUtils.degToRad(a < 0.6 ? 70 : a < 0.8 ? 64 : 56);
        const corners = [];
        for (const x of [-W / 2 - 0.6, W / 2 + 0.6]) for (const [z, y] of [[-H / 2 - 0.4, 0], [H / 2 + 0.6, 0], [-H / 2, 2.2], [H / 2, 0.4]]) corners.push(new THREE.Vector3(x, y, z));
        const { top, bottom } = this.fitInfo;
        const yTop = 1 - top * 2, yBot = -1 + bottom * 2;
        const centre = new THREE.Vector3(0, 0, 0.5);
        cam.clearViewOffset();
        const extent = (d) => {
            cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d).add(centre);
            cam.lookAt(centre); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
            let maxX = 0, maxY = -9, minY = 9;
            for (const c of corners) { const v = c.clone().project(cam); maxX = Math.max(maxX, Math.abs(v.x)); maxY = Math.max(maxY, v.y); minY = Math.min(minY, v.y); }
            return { maxX, maxY, minY };
        };
        let lo = 10, hi = 160;
        for (let i = 0; i < 24; i++) {
            const d = (lo + hi) / 2, e = extent(d);
            if (e.maxX <= 0.97 && e.maxY - e.minY <= yTop - yBot) hi = d; else lo = d;
        }
        const e = extent(hi);
        // shift the picture so the field sits in the middle of the clear band rather than of the screen
        const shift = ((yTop + yBot) / 2 - (e.maxY + e.minY) / 2);
        cam.setViewOffset(this.width, this.height, 0, shift * this.height / 2, this.width, this.height);
        this.camBase = { d: hi, pitch, centre, shiftY: shift, pos: cam.position.clone() };
    }

    /** Screen px → the cell under it on the field plane (y = 0), or null. */
    pick(px, py) {
        const rect = this.canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(((px - rect.left) / rect.width) * 2 - 1, -((py - rect.top) / rect.height) * 2 + 1);
        const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
        const hit = new THREE.Vector3();
        if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
        return { x: hit.x + W / 2, y: hit.z + H / 2 };
    }

    /** World → screen px (for floating score popups). */
    project(x, y, z = 0) {
        const v = new THREE.Vector3(x - W / 2, z, y - H / 2).project(this.camera);
        return { x: (v.x + 1) / 2 * this.width, y: (1 - v.y) / 2 * this.height, behind: v.z > 1 };
    }

    kick(amount) { this.shake = Math.min(1.4, this.shake + amount); }
    flash(amount = 0.5, color = 0xffffff) { this.flashAmt = Math.max(this.flashAmt, amount); this.crt?.uniforms.flashColor.value.set(color); }

    render(dt, t, shakeOn = true) {
        this.shake = Math.max(0, this.shake - dt * 2.8);
        this.flashAmt = Math.max(0, this.flashAmt - dt * 2.5);
        const cam = this.camera;
        if (this.camBase) {
            const s = shakeOn ? this.shake * this.shake : 0;
            cam.position.copy(this.camBase.pos).add(new THREE.Vector3((Math.random() - 0.5) * s * 0.7, (Math.random() - 0.5) * s * 0.4, (Math.random() - 0.5) * s * 0.7));
        }
        if (this.composer) {
            this.bloom.enabled = this.bloomOn;
            this.crt.enabled = this.crtOn;
            this.crt.uniforms.time.value = t % 100;
            this.crt.uniforms.flash.value = this.flashAmt;
            this.composer.render(dt);
        } else this.renderer.render(this.scene, cam);
    }
}
