// Renderer, the view up the table, lights and the post chain. The camera fits the whole machine into whatever room the controls leave.
import { glowTex, THREE, load } from './kit.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { roundBloom } from '../../../lib/round-bloom.js';

const Sanitize = {     // NaN and infinite pixels become black before the bloom can smear them into boxes (learnings.md, game-144)
    uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
        void main(){ vec4 c = texture2D(tDiffuse, vUv); if (bad(c.r) || bad(c.g) || bad(c.b)) c = vec4(0.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 6.0), 1.0); }`,
};
export const TILT = 0.47;             // how far the table leans away from you (radians)

/** A small arcade to reflect: dark walls, neon strips, a warm ceiling lamp. */
function neonRoom() {
    const s = new THREE.Scene(), add = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
    // the classic airbrushed-chrome sky: pale above, a dark horizon, warm floor. Without it a steel ball reflects a dark room and looks black
    const g = new THREE.SphereGeometry(30, 24, 24), P = g.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Color(), stops = [[-1, 0x8a5a6a, 0.75], [-0.15, 0x3a2038, 0.4], [0.02, 0x100c20, 0.3], [0.12, 0x9ab4f0, 1.0], [1, 0xf4f8ff, 1.5]];
    for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 30; let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++; const [a, p, u] = stops[k], [b, q, v] = stops[k + 1], t = Math.max(0, Math.min(1, (y - a) / (b - a))); c.set(p).multiplyScalar(u).lerp(new THREE.Color(q).multiplyScalar(v), t); C.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    add(0xffffff, 9, 0, 6, 7, 7, 0.4, 2.4); add(0xff4fa0, 7, -8, 1, 3, 0.3, 7, 1.2); add(0x3fe0ff, 7, 8, 1, 3, 0.3, 7, 1.2); add(0xffb45a, 5, 0, -7, 6, 9, 0.3, 1.4); add(0x7a5cff, 4, 0, 2, -8, 12, 1, 0.3); add(0xffffff, 5, -3, 3, 9, 1.2, 1.2, 0.2); return s;
}

/** Steps down for slow machines, mildest first: shadows less often, softer edges, no bloom, then fewer pixels. */
const EASE = [{ shade: 1, aa: 4, bloom: true, res: 1 }, { shade: 3, aa: 4, bloom: true, res: 1 }, { shade: 3, aa: 2, bloom: false, res: 1 }, { shade: 4, aa: 2, bloom: false, res: 0.85 }, { shade: 6, aa: 0, bloom: false, res: 0.7 }];

export class Stage {
    constructor(canvas, { quality = 'high' } = {}) {
        this.canvas = canvas; const low = this.low = quality === 'low', r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: low, powerPreference: 'high-performance' });
        r.debug.checkShaderErrors = false; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.setClearColor(0x07050d); r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(26, 1, 1, 120);
        const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(neonRoom(), 0.03).texture; this.scene.environmentIntensity = 0.55; pm.dispose();
        this.hemi = new THREE.HemisphereLight(0xfff0ff, 0x40305a, 0.75); this.scene.add(this.hemi);
        const k = this.key = new THREE.DirectionalLight(0xfff2e0, 1.9); k.position.set(-5, 6, 13); k.castShadow = !low; k.shadow.mapSize.set(1536, 1536); k.shadow.bias = -0.0008; k.shadow.normalBias = 0.03; k.shadow.radius = 4; const c = k.shadow.camera; c.left = -7; c.right = 7; c.top = 11; c.bottom = -9; c.near = 1; c.far = 40; this.scene.add(k);
        this.pool = Array.from({ length: low ? 2 : 4 }, () => { const L = new THREE.PointLight(0xffffff, 0, 9, 1.4); L.userData = { t: 0, max: 1, pow: 0 }; this.scene.add(L); return L; });
        if (!low) {
            const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), cmp = this.composer = new EffectComposer(r, rt); cmp.addPass(new RenderPass(this.scene, this.camera)); cmp.addPass(new ShaderPass(Sanitize));
            this.bloom = roundBloom(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 1.2)); cmp.addPass(this.bloom); cmp.addPass(new OutputPass());
        }
        this.setRoom([]);
        this.shake = 0; this.sx = 0; this.lean = 0; this.res = 1; this.slow = 0; this.gi = 1; this.giT = 1; this.punch = 0; this.lift = 0; this.keep = 0; this.eyeK = 0; this.eyeAt = [0, 0]; this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.v = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.25); this.dist = 30; this.at = [0, 0]; this.box = [[-4.35, 4.9, 0], [4.35, 4.9, 0], [-4.5, -7, 0], [4.5, -7, 0], [-4.4, 9, 2], [4.4, 9, 2]];
        this.resize();
    }
    /** The arcade behind the machine, with whatever has been bought for it standing about. */
    async setRoom(props, id = null, tint = null) {
        const key = this.roomKey = [id, ...props].join(), at = { jukebox: [18, 742, 372], gumball: [262, 700, 250], bear: [1120, 752, 235], greenlamp: [385, 610, 170], lavalamp: [915, 640, 190], popcorn: [960, 760, 330], claw: [1190, 742, 420] }, img = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; }), [bg, own, ...P] = await Promise.all([img(id ? `art/rooms/${id}.webp` : 'art/room.webp'), id ? img(`art/theme/${id}.webp`) : null, ...props.map((p) => img(`art/props/${p}.webp`))]); if (!bg || this.roomKey !== key) return;
        const c = document.createElement('canvas'); c.width = 1376; c.height = 768; const g = c.getContext('2d'); g.drawImage(bg, 0, 0, 1376, 768); if (tint) { g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.16; g.fillStyle = tint; g.fillRect(0, 0, 1376, 768); g.globalCompositeOperation = 'soft-light'; g.fillRect(0, 0, 1376, 768); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } const stand = (i, x, y, h, back = false) => { if (!i) return; const w = i.width * h / i.height; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + w / 2, y - 5, w * 0.5, 11, 0, 0, 7); g.fill(); g.filter = 'blur(1.1px) brightness(.74)'; if (back) { g.save(); g.translate(2 * x + w, 0); g.scale(-1, 1); } g.drawImage(i, x, y - h, w, h); if (back) g.restore(); g.filter = 'none'; }; stand(own, 352, 716, 208); stand(own, 958, 690, 150, true); props.map((p, i) => [at[p], P[i]]).filter(([a, i]) => a && i).sort((a, b) => a[0][1] - b[0][1]).forEach(([[x, y, h], i]) => { const w = i.width * h / i.height; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + w / 2, y - 4, w * 0.5, 11, 0, 0, 7); g.fill(); g.filter = `blur(${y > 730 ? 1.6 : 2.4}px) brightness(${y > 730 ? 0.62 : 0.55}) saturate(.9)`; g.drawImage(i, x, y - h, w, h); g.filter = 'none'; });
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.room?.dispose(); this.room = t; this.scene.background = t; this.scene.backgroundIntensity = 0.62; this.cover();
    }
    /** Life in the room: neighbour machines that flicker, dust in the lamplight, somebody walking past, neon that answers a jackpot. */
    air(dt, time) {
        if (!this.dust) { const n = 70, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) P.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 22, -3 - Math.random() * 8], i * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color: 0xffe2b0, size: 0.32, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); this.dust.frustumCulled = false; const plane = (c, w, h, x, y, z, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(x, y, z); this.scene.add(m); return m; }; this.scene.add(this.dust); this.glims = [[0xff5a7a, -13.5, 3.2], [0x4ac8ff, 13, 3.4], [0xffb03a, 17.5, 2.6], [0xb06aff, -18, 2.8], [0x5affa0, 9.6, 3.0]].map(([c, x, y], i) => plane(c, 6, 5, x, y, -9, 0.2 + i * 0.01)); this.shade = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 13), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0, transparent: true, opacity: 0.0, depthWrite: false })); this.scene.add(this.shade); this.walk = 6; }
        const P = this.dust.geometry.attributes.position; if (!this.calm) for (let i = 0; i < P.count; i++) { P.array[i * 3] += Math.sin(time * 0.3 + i) * dt * 0.25; P.array[i * 3 + 1] += dt * (0.12 + (i % 5) * 0.03); if (P.array[i * 3 + 1] > 11) P.array[i * 3 + 1] = -11; } P.needsUpdate = true;
        this.neon = Math.max(0, (this.neon || 0) - dt * 0.5); if (this.party > 0 || this.scene.backgroundIntensity !== 0.62) { this.party = Math.max(0, (this.party || 0) - dt * 0.45); this.scene.backgroundIntensity = 0.62 + this.party * (0.35 + 0.3 * Math.sin(time * 14)); if (!this.party) this.scene.backgroundIntensity = 0.62; } this.glims.forEach((m, i) => { const f = this.calm ? 0.75 : 0.62 + 0.24 * Math.sin(time * (1.1 + i * 0.37) + i * 2) + (Math.sin(time * (7 + i * 3)) > 0.93 ? 0.3 : 0); m.material.opacity = 0.11 * f + this.neon * 0.5; });
        if (!this.calm) { this.walk -= dt; if (this.walk < -9) { this.walk = 9 + Math.random() * 14; this.way = Math.random() < 0.5 ? -1 : 1; } if (this.walk < 0) { const k = -this.walk / 9; this.shade.position.set((k * 46 - 23) * (this.way || 1), -1 + Math.abs(Math.sin(k * 26)) * 0.18, -7); this.shade.material.opacity = 0.62 * Math.sin(k * 3.14); } else this.shade.material.opacity = 0; }
    }
    /** Slide the view up or down the table (world units), to stay with the ball. */
    follow(dy) { this.panned = 0.5; if (this.base) this.atT = [this.base[0], this.base[1] + dy]; }
    /** Lean the camera in on a spot (world x, y) for a moment. */
    look(x, y, amount = 0.22, t = 0.9) { if (!this.calm) this.eye = { x, y, amount, t, life: t }; }
    cover() { const t = this.room; if (!t) return; const a = this.w / this.h, b = 16 / 9; if (a > b) { t.repeat.set(1, b / a); t.offset.set(0, (1 - b / a) / 2); } else { t.repeat.set(a / b, 1); t.offset.set((1 - a / b) / 2, 0); } }
    /** Room for the controls, in px on each side, and the machine's own corners. */
    frame(pad, corners = this.box, glide = false) { this.pad = pad; this.box = corners; const d = this.dist, a = this.at; this.fit(); this.base = [...this.atT]; if (glide) { this.dist = d; this.at = a; } }
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height : innerHeight)); if (w === this.w && h === this.h) return false;
        this.w = w; this.h = h; const d = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2) * this.res; this.renderer.setPixelRatio(d); this.renderer.setSize(w, h); if (this.composer) { this.composer.setPixelRatio(d); this.composer.setSize(w, h); } this.camera.aspect = w / h; this.cover(); this.fit(); return true;
    }
    place(d, x, y) { const c = this.camera; c.position.set(x, y - Math.sin(TILT) * d, Math.cos(TILT) * d); c.up.set(0, 1, 0); c.lookAt(x, y, 0); c.updateMatrixWorld(); }
    /** Find the distance and centre that put every corner inside the free rectangle. */
    fit() {
        const c = this.camera, { l, r, t, b } = this.pad, fw = Math.max(60, this.w - l - r), fh = Math.max(60, this.h - t - b); c.clearViewOffset(); c.updateProjectionMatrix(); let d = 32, x = 0, y = 0;
        for (let i = 0; i < 24; i++) {
            this.place(d, x, y); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of this.box) { this.v.set(...p).project(c); x0 = Math.min(x0, this.v.x); x1 = Math.max(x1, this.v.x); y0 = Math.min(y0, this.v.y); y1 = Math.max(y1, this.v.y); }
            const k = Math.max((x1 - x0) / 2 * this.w / fw, (y1 - y0) / 2 * this.h / fh), hh = d * Math.tan(c.fov * Math.PI / 360); x += (x0 + x1) / 2 * hh * c.aspect * 0.9; y += (y0 + y1) / 2 * hh * 0.9; d *= 1 + (k - 1) * 0.85;
        }
        this.dist = this.distT = d; this.at = [x, y]; this.atT = [x, y]; c.setViewOffset(this.w, this.h, -(l - r) / 2, -(t - b) / 2, this.w, this.h); this.place(d, x, y);
    }
    /**
     * Too slow? Give up what is missed least first, and keep a step only if it helped: a browser or screen that runs at 30 a second
     * looks just like a slow machine, and blurring the picture does nothing for it. raw: seconds since the last frame.
     */
    tune(raw, loading = false) {
        if (this.locked || !this.warmed) return; if (loading || raw > 0.25 || document.hidden) { this.rest = 2; this.sum = this.num = 0; return; } if ((this.rest = (this.rest ?? 3) - raw) > 0) return;
        this.sum = (this.sum || 0) + raw; this.num = (this.num || 0) + 1; if (this.num < 40 || this.sum < 1.5) return; const avg = this.sum / this.num; this.sum = this.num = 0;
        if (this.tried) { const gain = this.tried.avg / avg; this.best = Math.max(this.best || 1, gain); this.poor = gain > 1.12 ? 0 : (this.poor || 0) + 1; if (gain > 1.12) this.kept = this.level; this.tried = null; if (this.poor >= 2) { this.ease(this.kept || 0); this.locked = true; return; } }
        if (avg < 0.0245) { this.kept = this.level; this.poor = 0; return; } if ((this.level || 0) >= EASE.length - 1) { this.ease(this.poor ? this.kept || 0 : this.level); this.locked = true; return; } this.tried = { avg }; this.ease((this.level || 0) + 1); this.rest = 0.6;
    }
    ease(n) { this.level = n; const e = EASE[n]; this.shadeN = e.shade; this.renderer.shadowMap.autoUpdate = e.shade === 1; if (this.composer) for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== e.aa) { t.samples = e.aa; t.dispose(); } if (this.bloom) this.bloom.enabled = e.bloom; const q = Math.max(e.res, Math.min(1, 0.85 / Math.min(window.devicePixelRatio || 1, 2))); if (q !== this.res) { this.res = q; this.w = 0; this.resize(); } }
    /** Build every shader before the first picture, off the main thread where the browser can, so the game never stops to do it. */
    async warm() { const t = this.composer?.renderTarget1 || null; try { this.renderer.setRenderTarget(t); const p = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null); await Promise.race([p, new Promise((ok) => setTimeout(ok, 8000))]); } catch (e) { console.warn('[warm]', e.message); this.renderer.setRenderTarget(null); } this.warmed = true; }
    kick(s, side = 0) { if (this.calm) s *= 0.2; this.shake = Math.min(1, this.shake + s); this.sx += side; }
    light(x, y, z, color, pow, life = 0.25) { let L = this.pool[0]; for (const l of this.pool) if (l.userData.t < L.userData.t) L = l; L.position.set(x, y, z); L.color.set(color); L.userData = { t: life, max: life, pow: pow * (this.calm ? 0.15 : 0.38) }; }
    toScreen(x, y, z = 0) { this.v.set(x, y, z).project(this.camera); return [(this.v.x + 1) / 2 * this.w, (1 - this.v.y) / 2 * this.h]; }
    /** Screen px → where that ray meets the token tops, in world x and y. */
    toTable(px, py) { const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera({ x: ((px - r.left) / r.width) * 2 - 1, y: 1 - ((py - r.top) / r.height) * 2 }, this.camera); return this.ray.ray.intersectPlane(this.plane, this.v) ? [this.v.x, this.v.y] : null; }
    update(dt, time) {
        this.short = this.h < 500; this.air(dt, time);
        this.resize(); this.shake = Math.max(0, this.shake - dt * 2.6); this.sx *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 6); this.gi += (this.giT - this.gi) * Math.min(1, dt * 5);
        const q = 1 - Math.exp(-dt * 5); this.dist += (this.distT - this.dist) * q; this.at = [this.at[0] + (this.atT[0] - this.at[0]) * q, this.at[1] + (this.atT[1] - this.at[1]) * q]; const s = this.shake ** 2 * 0.5; if (this.eye) { this.eye.t -= dt; if (this.eye.t <= 0) this.eye = null; else this.eyeAt = [this.eye.x, this.eye.y]; } this.eyeK += ((this.eye?.amount || 0) - this.eyeK) * Math.min(1, dt * 6); const ax = this.at[0] + (this.eyeAt[0] - this.at[0]) * Math.min(1, this.eyeK * 2), ay = this.at[1] + (this.eyeAt[1] - this.at[1]) * Math.min(1, this.eyeK * 2); this.place(this.dist * (1 - this.punch * 0.03) * (1 - this.eyeK), ax + (this.sway = (this.sway || 0) * Math.exp(-dt * 6)) * 6 + Math.sin(time * 71) * s + this.sx * Math.cos(time * 30), ay + Math.sin(time * 87) * s);
        // the scoreboard is in the picture or out of it, never cut through the digits
        if (this.keep > 0) this.keep -= dt; { const land = this.w > this.h * 1.05; let want = 0; this.panned = Math.max(0, (this.panned || 0) - dt); if (land && (this.eyeK > 0.015 || this.panned > 0) && !this.calm) { const [e0, e1] = this.edges ??= this.where?.() ?? [{ x: 0, y: 8.95, z: 1 }, { x: 0, y: 7, z: 1 }], t = this.toScreen(e0.x, e0.y, e0.z)[1], b = this.toScreen(e1.x, e1.y, e1.z)[1], per = (this.toScreen(0, 6, 0)[1] - this.toScreen(0, 7, 0)[1]) || 40; if (t < 6 && b > -4) want = this.keep > 0 || b > (b - t) * 0.6 ? (6 - t) / per : -(b + 6) / per; } this.lift += (want - this.lift) * Math.min(1, dt * 9); if (Math.abs(this.lift) > 0.003) { const c = this.camera; c.position.y += this.lift; c.updateMatrixWorld(); } }
        for (const l of this.pool) { const u = l.userData; u.t = Math.max(0, u.t - dt); l.intensity = u.pow * (u.t / u.max); }
        this.hemi.intensity = 0.75 * this.gi; this.key.intensity = 1.9 * this.gi; this.scene.environmentIntensity = 0.55 * this.gi;
    }
    render() { if (this.mute || !this.warmed) return; if (this.shadeN > 1 && (this.shadeI = (this.shadeI || 0) + 1) % this.shadeN === 0) this.renderer.shadowMap.needsUpdate = true; if (this.composer && this.res > 0) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
}
