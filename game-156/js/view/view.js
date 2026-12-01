// The three.js view: reads G every frame and turns sim events into effects. Never changes G.
//
// Sim → world: sideways x stays x, forward `dist` runs along -z (the camera looks down -z), up is y.
// The picture is drawn at a low resolution and scaled up with nearest-neighbour: a 1991 arcade cabinet.

import * as THREE from 'three';
import { ROAD, SIDE_X, THROW, KINDS, BOSS, COMBO } from '../config.js';
import { DISTRICTS } from '../sim/data/districts.js';
import { Fx } from './fx.js';

const LONG_SIDE = 540;                    // pixels on the long side of the game picture
const hash = (n) => { let h = Math.imul(n | 0, 374761393) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const SOFT_TINTS = [0xffffff, 0xffb4c8, 0xb4e8ff, 0xfff0a0, 0xc8ffc0, 0xe0c0ff];

function canvasTex(w, h, draw, repeat = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
}

export class View {
    constructor(canvas, models) {
        this.canvas = canvas;
        this.models = models;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0xff7a59, 40, 170);
        this.camera = new THREE.PerspectiveCamera(64, 1, 0.3, 700);
        this.calm = false;                // set by the Calm-effects setting or prefers-reduced-motion
        this.popup = null;                // (text, screenX, screenY, cls) => void, set by main
        this.look = null;
        this.shake = 0;
        this.t = 0;
        this.spin = 0;
        this.flameT = 0;
        this.frameId = 0;
        this.map = { house: new Map(), haz: new Map(), pick: new Map(), shot: new Map(), warn: new Map() };
        this.propPool = [];
        this.lampPool = [];
        this.propKind = '';

        // ---- lights
        this.hemi = new THREE.HemisphereLight(0xffc8e0, 0x2a1a44, 1.25);
        this.sunLight = new THREE.DirectionalLight(0xfff0d0, 1.6);
        this.sunLight.position.set(6, 12, 10);
        this.scene.add(this.hemi, this.sunLight);

        // ---- sky + sun
        this.skyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
            vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;
                void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0);
                  vec3 c = h < 0.22 ? mix(low, mid, h / 0.22) : mix(mid, top, clamp((h - 0.22) / 0.6, 0.0, 1.0));
                  gl_FragColor = vec4(c, 1.0);
                  #include <colorspace_fragment>
                }`,
        });
        this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), this.skyMat);
        this.sky.renderOrder = -10;
        this.scene.add(this.sky);
        this.sunTex = canvasTex(256, 256, (g, w, h) => {
            g.clearRect(0, 0, w, h);
            const grad = g.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, '#fff6c8'); grad.addColorStop(1, '#ff6a8a');
            g.fillStyle = grad;
            g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
            g.globalCompositeOperation = 'destination-out';
            for (let i = 0; i < 8; i++) g.fillRect(0, h * 0.5 + i * 15, w, 3 + i * 1.6);   // the stripes of a retro sun
        }, false);
        this.sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: this.sunTex, transparent: true, fog: false, depthWrite: false, toneMapped: false }));
        this.sunMesh.renderOrder = -9;
        this.scene.add(this.sunMesh);

        // ---- the road and the ground
        this.roadTex = canvasTex(64, 128, (g, w, h) => {
            g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#e8e8f0';
            g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);                 // edge lines
            g.fillStyle = '#ffd23f';
            for (const lx of [w / 3, (2 * w) / 3]) g.fillRect(lx - 1.5, 6, 3, h * 0.42);   // lane dashes
            for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        });
        this.road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.half * 2, 420), new THREE.MeshBasicMaterial({ map: this.roadTex, color: 0x2c2c44 }));
        this.road.rotation.x = -Math.PI / 2;
        this.road.position.y = 0.01;
        this.scene.add(this.road);
        this.roadTex.repeat.set(1, 420 / 14);

        this.walkTex = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#c9c3d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#9d97b0'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); });
        this.walkTex.repeat.set(3, 420 / 4);
        this.walks = [-1, 1].map((s) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 420), new THREE.MeshBasicMaterial({ map: this.walkTex, color: 0xffffff }));
            m.rotation.x = -Math.PI / 2; m.position.set(s * (ROAD.half + 2.7), 0.04, 0);
            this.scene.add(m); return m;
        });
        this.groundTex = null;
        this.ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.position.y = -0.05;
        this.scene.add(this.ground);

        // ---- the courier
        this.hero = new THREE.Group();
        this.heroBody = models.make('hero', { own: true });
        this.heroBody.rotation.y = Math.PI;                     // models face +z; the courier faces away from the camera
        this.hero.add(this.heroBody);
        this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2b, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.flame.rotation.x = Math.PI / 2; this.flame.position.set(0, 0.35, 1.6);
        this.hero.add(this.flame);
        this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
        this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.06;
        this.scene.add(this.hero, this.shadow);
        this.heroBody.userData.swapped = !models.has('hero');

        // ---- the boss
        this.boss = null;
        this.bossHolder = new THREE.Group();
        this.scene.add(this.bossHolder);

        this.fx = new Fx(this.scene);
        this.tmpV = new THREE.Vector3();
        this.setLook(DISTRICTS[0].look);
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    // ------------------------------------------------------------------ setup
    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        const pr = Math.min(1, LONG_SIDE / Math.max(w, h));
        this.renderer.setPixelRatio(pr);
        this.renderer.setSize(w, h);                       // also sets the canvas CSS size in px (no 100vh trap)
        this.camera.aspect = w / h;
        this.portrait = h > w;
        this.camera.updateProjectionMatrix();
    }

    setLook(look) {
        this.look = look;
        const c = (v) => new THREE.Color(v);
        this.skyMat.uniforms.top.value.copy(c(look.skyTop));
        this.skyMat.uniforms.mid.value.copy(c(look.skyMid));
        this.skyMat.uniforms.low.value.copy(c(look.skyLow));
        this.scene.fog.color.copy(c(look.fog));
        this.renderer.setClearColor(c(look.skyLow));
        this.road.material.color.copy(c(look.road));
        this.hemi.color.copy(c(look.skyMid)).lerp(new THREE.Color(0xffffff), 0.55);
        this.hemi.groundColor.copy(c(look.ground)).multiplyScalar(0.55);
        this.sunLight.color.copy(c(look.sun));
        this.sunMesh.material.color.copy(c(look.sun));
        const g = c(look.ground), g2 = g.clone().multiplyScalar(0.8);
        const glow = look.prop === 'tower';
        this.groundTex?.dispose();
        this.groundTex = canvasTex(64, 64, (ctx, w, h) => {
            ctx.fillStyle = '#' + g.getHexString(); ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#' + g2.getHexString(); ctx.fillRect(0, 0, w / 2, h / 2); ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
            if (glow) { ctx.fillStyle = look.glow; ctx.fillRect(0, 0, w, 2); ctx.fillRect(0, 0, 2, h); }
        });
        this.groundTex.repeat.set(52, 52);
        this.ground.material.map = this.groundTex;
        this.ground.material.needsUpdate = true;
        this.rebuildProps(look.prop);
        this.clearObjects();
    }

    rebuildProps(kind) {
        for (const p of this.propPool) this.scene.remove(p.obj);
        for (const p of this.lampPool) this.scene.remove(p.obj);
        this.propPool = []; this.lampPool = [];
        this.propKind = kind;
        for (let k = 0; k < 18; k++) {
            for (const s of [-1, 1]) {
                const obj = this.models.make(kind === 'pier' ? 'pier' : kind);
                this.scene.add(obj);
                this.propPool.push({ obj, k, side: s });
            }
        }
        for (let k = 0; k < 14; k++) {
            for (const s of [-1, 1]) {
                const obj = this.models.make('lamp');
                this.scene.add(obj);
                this.lampPool.push({ obj, k, side: s });
            }
        }
    }

    clearObjects() {
        for (const m of Object.values(this.map)) { for (const e of m.values()) this.scene.remove(e.obj); m.clear(); }
        if (this.boss) { this.bossHolder.remove(this.boss); this.boss = null; }
    }

    /** The GLBs finished loading: swap the stand-ins for them. */
    refreshModels() {
        this.hero.remove(this.heroBody);
        this.heroBody = this.models.make('hero', { own: true });
        this.heroBody.rotation.y = Math.PI;
        this.hero.add(this.heroBody);
        this.rebuildProps(this.propKind);
        this.clearObjects();
    }

    toScreen(x, y, z) {
        this.tmpV.set(x, y, z).project(this.camera);
        return { x: (this.tmpV.x * 0.5 + 0.5) * this.w, y: (-this.tmpV.y * 0.5 + 0.5) * this.h };
    }

    say(text, x, y, z, cls = '') {
        if (!this.popup) return;
        const s = this.toScreen(x, y, -z);
        this.popup(text, s.x, s.y, cls);
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const p = G.p;
        const hx = p.x, hz = -G.dist;
        for (const e of events) {
            switch (e.type) {
                case 'district': this.setLook(DISTRICTS[e.index].look); this.shake = 0; break;
                case 'throw': this.fx.burst(hx, 1.2, hz - 1, 0xffffff, 6, 5, 0.3); break;
                case 'deliver': {
                    const gx = e.x, gz = -e.z;
                    this.fx.burst(gx, 1.2, gz, 0xffd23f, 22, 9, 0.8, 7);
                    this.fx.burst(gx, 1.2, gz, 0xff4f6a, 14, 8, 0.8, 7);
                    this.fx.burst(gx, 1.2, gz, 0xffffff, 8, 6, 0.7, 7);
                    this.say(`+${e.pts}${e.perfect ? ' PERFECT!' : ''}`, gx, 3.4, e.z, e.perfect ? 'perfect' : 'good');
                    this.shake = Math.max(this.shake, 0.12);
                    break;
                }
                case 'missed': this.say('MISSED', e.x * 0.8, 2.4, e.z, 'bad'); break;
                case 'crash':
                    this.fx.burst(hx, 0.8, hz, 0xffa24a, 26, 10, 0.7, 12);
                    this.fx.burst(hx, 0.8, hz, 0xffffff, 12, 8, 0.6, 12);
                    this.shake = 0.7;
                    break;
                case 'smash':
                    this.fx.burst(e.x, 0.9, -e.z, 0xff8a2b, 24, 12, 0.7, 14);
                    this.shake = Math.max(this.shake, 0.22);
                    this.say('SMASH!', e.x, 2.4, e.z, 'smash');
                    break;
                case 'hop': this.say('HOP', e.x, 2.2, e.z, 'tiny'); break;
                case 'near': this.say('CLOSE!', e.x, 2.0, e.z, 'tiny'); break;
                case 'ollie': this.fx.burst(hx, 0.2, hz, 0xffffff, 8, 4, 0.4, 0); break;
                case 'land': this.fx.burst(hx, 0.1, hz, 0xc8c8e0, e.big ? 18 : 8, e.big ? 8 : 4, 0.5, 2); if (e.big) this.shake = Math.max(this.shake, 0.3); break;
                case 'trick': this.spin = 1; this.say(['KICKFLIP', 'HEELFLIP', 'SHOVE-IT', '360!'][e.n % 4] + ` +${e.pts}`, hx, 3.6, G.dist + 4, 'trick'); break;
                case 'ramp': this.fx.burst(hx, 0.3, hz, 0xffd23f, 14, 7, 0.6, 3); break;
                case 'slip': this.say('SLIPPERY!', hx, 2.6, G.dist + 3, 'bad'); break;
                case 'pickup': {
                    const col = e.kind === 'coin' ? 0xffd23f : e.kind === 'heart' ? 0xff3b6a : 0xffffff;
                    this.fx.burst(e.x, e.y, -e.z, col, e.kind === 'coin' ? 6 : 14, 6, 0.5, 3);
                    if (e.kind === 'box') this.say('+3 PIZZAS', e.x, 2.4, e.z, 'tiny');
                    if (e.kind === 'heart') this.say('+1 HEART', e.x, 2.4, e.z, 'tiny');
                    break;
                }
                case 'heat': this.shake = Math.max(this.shake, 0.4); this.fx.burst(hx, 0.6, hz + 1, 0xff8a2b, 30, 12, 0.9, 8); break;
                case 'bosshit': this.fx.burst(e.x, 2.2, -e.z + 2, 0xff4f6a, 16, 9, 0.7, 9); this.shake = Math.max(this.shake, 0.25); break;
                case 'bossdown':
                    for (let i = 0; i < 5; i++) this.fx.burst(e.x + (i - 2) * 0.9, 1.6 + (i % 2), -e.z, i % 2 ? 0xffd23f : 0xff4f6a, 40, 16, 1.2, 10);
                    this.fx.burst(e.x, 2, -e.z, 0xffffff, 40, 14, 0.9, 10);
                    this.shake = 1;
                    break;
                case 'torp': this.fx.burst(e.x, 1.4, -(G.dist + BOSS.ahead) + 2, 0x7fd6ff, 6, 5, 0.4, 0); break;
                default: break;
            }
        }
    }

    // ------------------------------------------------------------------ per frame
    frame(G, dt, time) {
        this.resize();
        this.frameId++;
        this.t = time;
        const p = G.p;
        const D = DISTRICTS[G.district];
        const dist = G.dist;
        const heat = G.heat > 0;

        // the road, ground and sky follow the courier; their textures scroll
        this.road.position.z = -dist;
        this.roadTex.offset.y = (dist / 14) % 1;
        this.walks.forEach((w) => { w.position.z = -dist; });
        this.walkTex.offset.y = (dist / 4) % 1;
        this.ground.position.z = -dist;
        this.groundTex.offset.y = (dist / 8) % 1;
        this.groundTex.offset.x = 0;

        // ---- camera
        const ease = 1 - Math.exp(-dt * 7);
        this.camX = (this.camX ?? 0) + (p.x * 0.5 - (this.camX ?? 0)) * ease;
        const boss = G.boss;
        const back = this.portrait ? 10.5 : 8.4;
        const camY = this.portrait ? 4.8 : 3.8;
        const sh = this.calm ? 0 : this.shake;
        const sx = (Math.sin(time * 91) + Math.sin(time * 57)) * 0.12 * sh;
        const sy = (Math.sin(time * 77) + Math.cos(time * 63)) * 0.1 * sh;
        this.camera.position.set(this.camX + sx, camY + sy + p.h * 0.35, -dist + back);
        this.camera.lookAt(this.camX * 0.7, 1.4 + p.h * 0.2, -dist - 14 - (boss ? 6 : 0));
        const targetFov = (this.portrait ? 74 : 64) + (heat ? 9 : 0) + Math.max(0, G.speed - D.speed) * 0.12;
        this.camera.fov += (targetFov - this.camera.fov) * ease;
        this.camera.updateProjectionMatrix();
        this.shake = Math.max(0, this.shake - dt * 2.2);
        this.sky.position.copy(this.camera.position);
        this.sunMesh.position.set(this.camera.position.x, this.camera.position.y + 42, this.camera.position.z - 420);

        // ---- the courier
        const hero = this.hero;
        hero.position.set(p.x, p.h, -dist);
        this.spin = Math.max(0, this.spin - dt * 2.2);
        hero.rotation.set(Math.max(-0.5, Math.min(0.5, -p.vy * 0.02)), this.spin > 0 ? (1 - this.spin) * Math.PI * 2 : 0, -p.lean * 0.4);
        hero.visible = p.invuln <= 0 || Math.floor(time * 18) % 2 === 0;
        this.shadow.position.set(p.x, 0.06, -dist);
        this.shadow.scale.setScalar(Math.max(0.4, 1 - p.h * 0.18));
        this.shadow.material.opacity = 0.4 * Math.max(0.2, 1 - p.h * 0.18);
        this.flameT += dt;
        const f = (heat ? 2.1 : 0.7) * (0.8 + Math.sin(this.flameT * 60) * 0.2);
        this.flame.scale.set(1, f, 1);
        this.flame.material.color.setHex(heat ? 0x6fe0ff : 0xff8a2b);
        if (!this.heroBody.userData.swapped) { /* GLB stays as it is */ }
        if (heat) this.fx.puff(p.x, 0.5 + p.h, -dist + 1.4, 0x6fe0ff, 1);
        if (p.h < 0.05 && G.speed > 4) this.fx.puff(p.x, 0.1, -dist + 0.9, 0xc8c8e0, 0.25);

        // ---- the road's props
        this.updateProps(dist);

        // ---- sim objects
        this.syncHouses(G);
        this.syncHazards(G);
        this.syncPickups(G);
        this.syncShots(G);
        this.syncBoss(G, dt);

        this.fx.update(dt);
        this.renderer.render(this.scene, this.camera);
    }

    updateProps(dist) {
        const kind = this.propKind;
        const spacing = kind === 'tower' ? 18 : 15;
        const base = Math.floor(dist / spacing);
        for (const pr of this.propPool) {
            const idx = base + pr.k;
            const z = -idx * spacing;
            const r = hash(idx * 2 + (pr.side > 0 ? 1 : 0));
            const far = (kind === 'tower' ? 20 : 15) + r * 14;
            pr.obj.position.set(pr.side * far, kind === 'pier' ? -0.5 : 0, z);
            const s = kind === 'tower' ? 1 : 0.8 + r * 0.7;
            pr.obj.scale.set(s, kind === 'tower' ? 0.8 + r * 2.2 : s, s);
            pr.obj.rotation.y = r * 6;
        }
        const ls = 22;
        const lb = Math.floor(dist / ls);
        for (const lp of this.lampPool) {
            const idx = lb + lp.k;
            lp.obj.position.set(lp.side * (ROAD.half + 0.5), 0, -idx * ls - (lp.side > 0 ? 11 : 0));
            lp.obj.rotation.y = lp.side > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
    }

    // generic pool sync: `list` of sim objects with .id, `make(item)` → Object3D, `upd(entry, item)`
    sync(map, list, make, upd) {
        const f = this.frameId;
        for (const item of list) {
            let e = map.get(item.id);
            if (!e) { e = { obj: make(item), f }; this.scene.add(e.obj); map.set(item.id, e); }
            e.f = f;
            upd(e, item);
        }
        for (const [k, e] of map) if (e.f !== f) { this.scene.remove(e.obj); map.delete(k); }
    }

    syncHouses(G) {
        const dist = G.dist;
        this.sync(this.map.house, G.houses, (h) => {
            const g = new THREE.Group();
            const body = this.models.make('house', { tint: h.tint });
            body.rotation.y = h.side < 0 ? Math.PI / 2 : -Math.PI / 2;
            body.position.x = h.side * 3.4;
            g.add(body);
            // the order marker: a beam and a ring on the doorstep
            const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
            beam.position.set(0, 2.5, 0);
            const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
            ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
            const mark = new THREE.Group(); mark.add(beam, ring); mark.name = 'mark';
            mark.position.set(h.side * -1.6, 0, 0);
            g.add(mark);
            g.userData = { beam, ring, mark };
            return g;
        }, (e, h) => {
            e.obj.position.set(h.x, 0, -h.z);
            const { beam, ring, mark } = e.obj.userData;
            const ahead = h.z - dist;
            const live = h.want && !h.done && !h.missed;
            mark.visible = h.want && !h.missed || h.done;
            if (h.done) {
                mark.visible = true;
                ring.material.color.setHex(0x6fff9a); beam.material.color.setHex(0x6fff9a);
                beam.material.opacity = Math.max(0, 0.35 - (dist - h.z) * 0.03);
            } else if (live) {
                const inRange = ahead >= THROW.minAhead && ahead <= THROW.maxAhead;
                const sweet = ahead >= THROW.sweetLo && ahead <= THROW.sweetHi;
                const c = sweet ? 0x6fff9a : inRange ? 0xffd23f : 0xff9d4d;
                ring.material.color.setHex(c); beam.material.color.setHex(c);
                const pulse = 1 + Math.sin(this.t * 8 + h.id) * (sweet ? 0.25 : 0.1);
                ring.scale.setScalar(pulse * (sweet ? 1.25 : 1));
                beam.material.opacity = (inRange ? 0.42 : 0.2) * Math.min(1, Math.max(0, (ahead - 0.5) / 4));
            }
        });
    }

    syncHazards(G) {
        this.sync(this.map.haz, G.hazards, (h) => {
            let obj;
            if (h.kind === 'cone' || h.kind === 'barrel') { obj = this.models.make('hazard'); if (h.kind === 'barrel') obj.scale.setScalar(0.85); }
            else if (h.kind === 'car') { obj = this.models.make('car', { tint: h.tint }); obj.rotation.y = h.vz > 0 || h.id % 2 ? Math.PI : 0; }
            else if (h.kind === 'truck') { obj = this.models.make('car', { tint: h.tint }); obj.scale.set(1.25, 1.45, 1.7); obj.rotation.y = h.id % 2 ? Math.PI : 0; }
            else if (h.kind === 'torp') obj = this.makeTorp();
            else obj = this.models.make(h.kind);
            const g = new THREE.Group(); g.add(obj); g.userData.kind = h.kind;
            return g;
        }, (e, h) => {
            e.obj.position.set(h.x, 0, -h.z);
            e.obj.visible = !h.dead;
            if (h.kind === 'torp') e.obj.rotation.z = Math.sin(this.t * 30 + h.id) * 0.1;
        });
    }

    makeTorp() {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshLambertMaterial({ color: 0x7fd6ff, flatShading: true }));
        body.scale.set(0.9, 0.8, 2.1); body.position.y = 1.0;
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.0, 4), new THREE.MeshLambertMaterial({ color: 0x2f8fc4, flatShading: true }));
        tail.rotation.x = -Math.PI / 2; tail.position.set(0, 1.0, -1.9);
        const eyeM = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
        const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), eyeM), e2 = e1.clone();
        e1.position.set(-0.45, 1.25, 1.1); e2.position.set(0.45, 1.25, 1.1);
        g.add(body, tail, e1, e2);
        return g;
    }

    syncPickups(G) {
        this.sync(this.map.pick, G.pickups, (q) => {
            let obj;
            if (q.kind === 'coin') obj = this.models.make('coin');
            else if (q.kind === 'heart') obj = this.models.make('heart');
            else {
                obj = new THREE.Group();
                const a = this.models.make('pizza'); const b = this.models.make('pizza');
                b.position.y = 0.16; b.rotation.y = 0.5; a.scale.setScalar(1.25); b.scale.setScalar(1.25);
                const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
                glow.position.y = 0.02;
                obj.add(a, b, glow);
            }
            const g = new THREE.Group(); g.add(obj); g.userData.obj = obj;
            return g;
        }, (e, q) => {
            e.obj.visible = !q.got;
            const bob = Math.sin(this.t * 4 + q.id) * 0.12;
            e.obj.position.set(q.x, (q.y || 0.8) + bob, -q.z);
            e.obj.userData.obj.rotation.y = this.t * 3 + q.id;
        });
    }

    syncShots(G) {
        this.sync(this.map.shot, G.shots, () => { const g = new THREE.Group(); const m = this.models.make('pizza'); m.scale.setScalar(1.4); g.add(m); g.userData.m = m; return g; }, (e, s) => {
            let x, y, z;
            if (s.kind === 'order') {
                const k = Math.min(1, s.t / s.T);
                x = s.sx + (s.tx - s.sx) * k;
                z = s.sz + (s.tz - s.sz) * k;
                y = s.sh + (0.9 - s.sh) * k + Math.sin(k * Math.PI) * 1.8;
            } else { x = s.x; z = s.z; y = s.y; }
            e.obj.position.set(x, y, -z);
            e.obj.userData.m.rotation.y = this.t * 18;
            e.obj.userData.m.rotation.x = 0.4;
            if (Math.random() < 0.5) this.fx.puff(x, y, -z, 0xffffff, 0.2);
        });
    }

    syncBoss(G, dt) {
        const b = G.boss;
        // warnings: red lane bars where torpedoes are about to come from
        const warns = b && b.warns ? b.warns.map((w, i) => ({ id: i, x: w.x, t: w.t })) : [];
        this.sync(this.map.warn, warns, () => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 26), new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
            m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); g.userData.m = m; return g;
        }, (e, w) => {
            e.obj.position.set(w.x, 0.09, -(G.dist + 17));
            e.obj.userData.m.material.opacity = 0.2 + 0.35 * (Math.floor(this.t * 14) % 2);
        });
        if (!b) { if (this.boss) { this.bossHolder.remove(this.boss); this.boss = null; } return; }
        if (!this.boss) {
            this.boss = this.models.make('van', { own: true });
            const s = 2.45 + G.district * 0.14;
            this.boss.scale.setScalar(s);
            // the villain stays vivid in the haze
            this.boss.traverse((o) => { if (o.isMesh) o.material.fog = false; });
            this.bossHolder.add(this.boss);
        }
        const bob = Math.sin(this.t * 14) * 0.05;
        this.boss.position.set(b.x, bob, -b.z);
        this.boss.rotation.z = Math.sin(this.t * 3) * 0.04 + (b.state === 'dying' ? b.t * 0.8 : 0);
        this.boss.rotation.x = b.state === 'dying' ? -b.t * 0.4 : 0;
        const flash = b.flash > 0 ? 1 : 0;
        this.boss.traverse((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(flash ? 1 : 0.54, flash ? 0.7 : 0.54, flash ? 0.7 : 0.54); });
        if (b.state === 'dying' && Math.random() < 0.6) this.fx.burst(b.x + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, -b.z, 0xff8a2b, 6, 8, 0.7, 8);
        if (b.state !== 'dying') this.fx.puff(b.x, 0.6, -b.z - 3, 0x555566, 0.6);
    }
}
