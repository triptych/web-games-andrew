// The three.js view. Reads G every frame and turns simulation events into effects; never changes G.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LANE, BRICK, CELL, BALL_IDS } from '../config.js';
import { alley, laneEnv } from '../sim/game.js';
import { solveAngle, track, gateX } from '../sim/lane.js';
import { blockGeo, plankGeo, pinGeo, flatGeo } from './models.js';
import { Fx } from './fx.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const CAP = 72;

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        r.outputColorSpace = THREE.SRGBColorSpace;
        r.toneMapping = THREE.NeutralToneMapping;
        r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 260);
        const pm = new THREE.PMREMGenerator(r);
        this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.45;
        pm.dispose();

        this.hemi = new THREE.HemisphereLight(0xffffff, 0x40304a, 1.1); this.scene.add(this.hemi);
        const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
        sun.position.set(-7, 18, 2); sun.target.position.set(0, 0, -14); sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
        Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 20, bottom: -16, near: 1, far: 50 });
        this.scene.add(sun, sun.target);

        this.calm = false; this.free = null; this.loader = new THREE.TextureLoader(); this.texs = new Map(); this.alleyId = '';
        this.dolly = 0; this.shake = 0; this.angleKey = ''; this.angle = 0; this.power = null; this.time = 0; this.glow = 0;
        this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.v = new THREE.Vector3();
        this.buildLane(); this.buildWall(); this.buildAim(); this.buildBalls();
        this.fx = new Fx(this.scene);
        this.resize();
        addEventListener('resize', () => this.resize());
        window.visualViewport?.addEventListener('resize', () => this.resize());
    }

    tex(name, { wrap = false, srgb = true, as = name } = {}) {
        if (!this.texs.has(as)) {
            const t = this.loader.load(new URL(`../../art/${name}.webp`, import.meta.url).href);
            if (srgb) t.colorSpace = THREE.SRGBColorSpace;
            if (wrap) t.wrapS = t.wrapT = wrap === 'mirror' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
            t.anisotropy = 8;
            this.texs.set(as, t);
        }
        return this.texs.get(as);
    }

    // ------------------------------------------------------------------ the alley
    buildLane() {
        const len = 44, zc = -12;
        this.floorMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.05 });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(LANE.half * 2, len), this.floorMat);
        floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); floor.receiveShadow = true;
        this.ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 240), new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }));
        this.ground.rotation.x = -Math.PI / 2; this.ground.position.set(0, -0.62, -20);
        this.backMat = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false });
        this.back = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), this.backMat); this.back.position.z = -46;
        this.sideMat = new THREE.MeshStandardMaterial({ roughness: 0.5, color: 0x6a6a78 });      // the lanes next door
        for (const s of [-1, 1]) for (const n of [1, 2]) { const m = new THREE.Mesh(floor.geometry, this.sideMat); m.rotation.x = -Math.PI / 2; m.position.set(s * n * 13.4, -0.35, zc); this.scene.add(m); }
        this.scene.add(floor, this.ground, this.back);
        this.railMat = new THREE.MeshStandardMaterial({ color: 0x2a2c3a, roughness: 0.4, metalness: 0.5 });
        this.neonMat = new THREE.MeshBasicMaterial({ toneMapped: false });
        for (const s of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, len), this.railMat); rail.position.set(s * (LANE.half + 0.1), 0.02, zc); rail.receiveShadow = true;
            const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, len - 0.4, 4, 8), this.neonMat); tube.rotation.x = Math.PI / 2; tube.position.set(s * (LANE.half + 0.1), 0.74, zc);
            this.scene.add(rail, tube);
        }
        // the arrows every bowling lane has, and the foul line
        const mark = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
        const tri = new THREE.Shape(); tri.moveTo(0, 0.7); tri.lineTo(0.24, -0.4); tri.lineTo(0, -0.2); tri.lineTo(-0.24, -0.4);
        const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(tri), mark, 7);
        for (let i = 0; i < 7; i++) { this.o.position.set((i - 3) * 1.5, 0.012, -3 - (3 - Math.abs(i - 3)) * 1.1); this.o.rotation.set(-Math.PI / 2, 0, 0); this.o.updateMatrix(); arrows.setMatrixAt(i, this.o.matrix); }
        const foul = new THREE.Mesh(new THREE.PlaneGeometry(LANE.half * 2, 0.12), mark); foul.rotation.x = -Math.PI / 2; foul.position.set(0, 0.012, 1.4);
        this.scene.add(arrows, foul);
        this.posts = new THREE.Group(); this.scene.add(this.posts);
    }

    setAlley(G) {
        const al = alley(G);
        if (al.id !== this.alleyId) {
            this.alleyId = al.id;
            const f = this.tex(`floor-${al.id}`, { wrap: true }); f.repeat.set(2, 7.4);
            this.floorMat.map = this.sideMat.map = f; this.sideMat.needsUpdate = true; this.floorMat.roughness = al.id === 'ice' ? 0.12 : al.id === 'neon' ? 0.22 : 0.55; this.floorMat.needsUpdate = true;
            this.backMat.map = this.tex(`back-${al.id}`); this.backMat.needsUpdate = true;
            this.neonMat.color.set(al.neon); this.clear = new THREE.Color(0xffffff).lerp(this.col.set(al.neon), 0.35);
            this.ground.material.color.set(al.ground); this.renderer.setClearColor(al.fog);
            this.sun.color.set(al.light); this.fx.skin(al, this.skinColour);
        }
        const stone = this.tex(`floor-${al.id}`, { wrap: true, as: `post-${al.id}` }); stone.repeat.set(2, 0.8);
        this.posts.traverse((c) => { if (c.isMesh) { c.geometry.dispose(); if (c.material !== this.neonMat) c.material.dispose(); } });
        this.posts.clear();
        for (const p of G.lane) {
            let m;
            if (p.k === 'pillar') {
                m = new THREE.Group();
                const body = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.92, p.r, 1.9, 20), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.6 }));
                const cap = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.92, 0.07, 8, 28), this.neonMat); cap.rotation.x = Math.PI / 2; cap.position.y = 0.95;
                const ring = cap.clone(); ring.position.y = -0.9; ring.scale.setScalar(1.1);
                m.add(body, cap, ring); m.position.set(p.x, 0.95, p.z);
            } else {
                m = new THREE.Group();
                const bar = new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.1, 0.4), new THREE.MeshStandardMaterial({ color: 0xd9dcec, roughness: 0.3, metalness: 0.6 }));
                const glow = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.96, 0.14, 0.46), this.neonMat); m.add(bar, glow); m.position.set(0, 0.6, p.z);
            }
            m.traverse((c) => { if (c.isMesh && c.material !== this.neonMat) c.castShadow = c.receiveShadow = true; });
            m.userData.p = p; this.posts.add(m);
        }
    }

    // ------------------------------------------------------------------ bricks
    buildWall() {
        this.skinColour = [0xff4f9e, 0x2fd0b4, 0xb84a38, 0xd9a443, 0x9fd4f5, 0xe2dcff, 0x7d9a4c, 0xe0bd6c, 0x9a4fe0, 0xc9ccd4, 0x6a7285, 0xe0342b];
        const atlas = this.tex('bricks'); atlas.anisotropy = 4;
        const mat = (o = {}) => new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.5, metalness: 0.05, ...o });
        const inst = (geo, m, n = CAP) => { const i = new THREE.InstancedMesh(geo, m, n); i.count = 0; i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.setColorAt(0, this.col.set(0xffffff)); this.scene.add(i); return i; };
        this.block = this.skinColour.map((_, i) => inst(blockGeo(i, BRICK), mat(i < 2 ? { emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.2 } : i === 4 ? { roughness: 0.18 } : {})));
        const wood = new THREE.MeshStandardMaterial({ map: this.tex('floor-yard', { wrap: true }), roughness: 0.7 });
        this.plank = new Map(); this.newPlank = (n) => { if (!this.plank.has(n)) this.plank.set(n, inst(plankGeo(n * CELL.w - (CELL.w - BRICK.w), BRICK), wood, 12)); return this.plank.get(n); };
        this.pins = inst(pinGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }));
    }

    drawWall(G) {
        const al = alley(G), all = [...this.block, this.pins, ...this.plank.values()];
        for (const m of all) m.count = 0;
        for (const b of G.bricks) {
            const m = b.k === 'p' ? this.pins : b.k === '=' ? this.newPlank(b.n) : this.block[b.k === 's' ? 10 : b.k === 't' ? 11 : al.skins[b.k === 'a' ? 0 : 1]];
            if (m.count >= m.instanceMatrix.count) continue;
            const i = m.count++;
            this.o.position.set(b.x, b.y, b.z); this.o.quaternion.set(b.qx, b.qy, b.qz, b.qw); this.o.scale.setScalar(1); this.o.updateMatrix();
            m.setMatrixAt(i, this.o.matrix);
            const k = b.k === 's' && b.hp < 2 ? 0.55 : b.k === 't' ? 1 + (this.calm ? 0 : Math.sin(this.time * 4 + b.id) * 0.12) + (b.fuse ? 1 : 0) : 1;
            m.setColorAt(i, this.col.setRGB(k, k, k));
        }
        for (const m of [...this.block, this.pins, ...this.plank.values()]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }

    // ------------------------------------------------------------------ aiming and balls
    buildAim() {
        this.dotMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
        this.dots = new THREE.InstancedMesh(flatGeo(0.13), this.dotMat, 60); this.dots.frustumCulled = false; this.dots.renderOrder = 2;
        this.ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
        this.ring = new THREE.Group();
        const a = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 32), this.ringMat), b = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), this.ringMat);
        a.renderOrder = b.renderOrder = 5; this.ring.add(a, b);
        this.scene.add(this.dots, this.ring);
    }

    buildBalls() {
        const holes = new THREE.MeshStandardMaterial({ color: 0x06060a, roughness: 0.9 });
        this.ballMat = {};
        for (const id of BALL_IDS) {
            const t = this.tex(`ball-${id}`, { wrap: 'mirror' }); t.repeat.set(2, 1);
            this.ballMat[id] = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.16, metalness: id === 'heavy' ? 0.55 : 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6, ...(id === 'blast' ? { emissiveMap: t, emissive: 0xff7a2a, emissiveIntensity: 0.9 } : {}) });
        }
        const geo = new THREE.SphereGeometry(1, 40, 28);
        this.ballMesh = [0, 1, 2].map(() => {
            const g = new THREE.Group(), s = new THREE.Mesh(geo, this.ballMat.classic); s.castShadow = true; g.add(s);
            for (const [x, y] of [[-0.16, 0.28], [0.16, 0.28], [0, 0]]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), holes); const d = this.v.set(x, y, 0.92).normalize(); h.position.copy(d).multiplyScalar(1.004); h.lookAt(d.clone().multiplyScalar(2)); g.add(h); }
            g.userData.s = s; g.visible = false; this.scene.add(g); return g;
        });
    }

    drawBalls(G) {
        const list = G.phase === 'aim' ? null : G.balls.filter((b) => !b.done);
        this.ballMesh.forEach((m, i) => {
            const b = list ? list[i] : i === 0 && G.shots > 0 ? this.rest(G) : null;
            m.visible = !!b; if (!b) return;
            m.userData.s.material = this.ballMat[b.type]; m.scale.setScalar(b.r); m.position.set(b.x, b.y, b.z); m.quaternion.set(b.qx, b.qy, b.qz, b.qw);
        });
    }
    rest(G) {
        const r = { classic: 0.55, heavy: 0.69, blast: 0.56, split: 0.53 }[G.ball], q = this.o.quaternion.setFromEuler(new THREE.Euler(-0.75, 0.3, 0));
        return { type: G.ball, r, x: 0, y: r + (this.power === null ? 0 : Math.sin(this.time * 40) * 0.015), z: LANE.start + (this.power === null ? 0 : this.power * 0.5), qx: q.x, qy: q.y, qz: q.z, qw: q.w };
    }

    drawAim(G, show) {
        const on = show && G.phase === 'aim' && G.shots > 0;
        this.dots.visible = this.ring.visible = on; if (!on) return;
        const env = laneEnv(G), key = `${G.aim}|${G.hook}|${G.ball}|${this.alleyId}`;
        if (key !== this.angleKey) { this.angleKey = key; this.angle = solveAngle(G.aim, G.hook, G.ball, env); }
        const pts = [], t = track(this.angle, G.hook, this.power ?? 0.94, G.ball, env, G.clock, pts), n = t.hitAt || pts.length / 2;
        let c = 0;
        for (let i = 1; i < n && c < 60; i++) {
            const k = i / n, s = 1.15 - k * 0.35 + (this.calm ? 0 : Math.max(0, Math.sin(k * 14 - this.time * 7)) * 0.25);
            this.o.position.set(pts[i * 2], 0.03, pts[i * 2 + 1]); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(s); this.o.updateMatrix(); this.dots.setMatrixAt(c++, this.o.matrix);
        }
        this.dotMat.color.copy(t.hit ? this.col.set(0xff5a4a) : this.clear); this.ringMat.color.copy(this.dotMat.color);      // red: something is in the way
        this.dots.count = c; this.dots.instanceMatrix.needsUpdate = true;
        this.ring.visible = t.ok && !t.hit; this.ring.position.set(t.x, 0.6, LANE.wall + 0.75); this.ring.scale.setScalar(this.calm ? 1.1 : 1.1 + Math.sin(this.time * 5) * 0.06);
        this.aimX = t.x;
    }

    /** Where on the wall is the finger pointing? x in lane units, or null. */
    pointAt(cx, cy) {
        const r = this.canvas.getBoundingClientRect();
        this.v.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position);
        const c = this.camera.position, face = LANE.wall + 0.5;
        let t = (face - c.z) / this.v.z, y = c.y + this.v.y * t;
        if (!(t > 0)) return null;
        if (y >= 0) return c.x + this.v.x * t;
        t = -c.y / this.v.y;                                     // a point on the lane: carry the line on to the wall
        const x = c.x + this.v.x * t, z = c.z + this.v.z * t;
        return (x * (LANE.start - face)) / Math.max(4, LANE.start - z);
    }
    project(x, y, z) { this.v.set(x, y, z).project(this.camera); return { x: (this.v.x + 1) / 2 * this.w, y: (1 - this.v.y) / 2 * this.h }; }

    // ------------------------------------------------------------------ camera
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(w, h) < 600 ? 2 : 1.75));
        this.renderer.setSize(w, h);
    }

    /** The part of the screen the controls leave free, in px: the lane is framed inside it. */
    setFree(rect) { this.free = rect; }

    aimCamera() {
        const f = this.free || { l: 0, t: 0, r: this.w, b: this.h }, fw = Math.max(60, f.r - f.l), fh = Math.max(60, f.b - f.t), asp = fw / fh;
        const k = ease(this.dolly), wide = asp > 1.2;
        const y = lerp(wide ? 7.2 : 6.4, wide ? 4.6 : 5.2, k), z = lerp(wide ? 21 : 15, wide ? -3 : -1, k), D = z - LANE.wall;
        const top = Math.atan((lerp(7.4, 7.8, k) - y) / D), bot = Math.atan((-0.8 - y) / lerp(z - LANE.start + 0.4, D - 5, k));
        const pitch = (top + bot) / 2, half = Math.max((top - bot) / 2 + 0.01, Math.atan((LANE.half + 0.7) / (D - 0.5) / asp));
        const cam = this.camera;
        cam.position.set(0, y, z); cam.rotation.set(pitch, 0, 0);
        if (this.shake > 0 && !this.calm) { const s = this.shake * 0.25; cam.position.x += Math.sin(this.time * 71) * s; cam.position.y += Math.sin(this.time * 93) * s; }
        cam.fov = (Math.atan(Math.tan(half) * this.h / fh) * 360) / Math.PI; cam.aspect = this.w / this.h;
        cam.setViewOffset(this.w, this.h, this.w / 2 - (f.l + f.r) / 2, this.h / 2 - (f.t + f.b) / 2, this.w, this.h);
        cam.updateMatrixWorld();
        // the painting always reaches the edges of the screen, and the best of it (a third of the way down) sits in the strip of sky
        const reach = z + 46, corner = this.v.set(0, 1, 0.5).unproject(cam).sub(cam.position), up = (corner.y / -corner.z) * reach;
        const side = this.v.set(1, 0, 0.5).unproject(cam).sub(cam.position), halfW = Math.abs(side.x / side.z) * reach + 3;
        const topY = y + up + 1, seen = topY + 0.62, H = Math.max(seen / 0.66, ((halfW * 2) / 16) * 9);
        this.back.scale.setScalar(H / 9); this.back.position.y = topY + Math.max(0, H * 0.36 - seen / 2) - H / 2;
    }

    // ------------------------------------------------------------------ frame
    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'wall') this.setAlley(G);
            else if (e.type === 'break') { this.fx.burst(e, alley(G)); this.shake = Math.min(1, this.shake + 0.12); }
            else if (e.type === 'boom') { this.fx.boom(e); this.shake = 1; }
            else if (e.type === 'crack') this.fx.puff(e.x, e.y, e.z + 0.5, 3);
            else if (e.type === 'bounce') this.fx.puff(e.x, 0.6, e.z, 3);
        }
    }

    frame(G, dt, { aiming = false, power = null } = {}) {
        this.time += dt; this.power = power;
        this.resize();
        const want = !this.calm && (G.phase === 'crash' || (G.phase === 'roll' && G.balls[0]?.z < -9) || G.phase === 'won') ? 1 : 0;
        this.dolly += (want - this.dolly) * Math.min(1, dt * (want ? 3.2 : 2.6)); if (Math.abs(want - this.dolly) < 0.002) this.dolly = want;
        this.shake = Math.max(0, this.shake - dt * 2.6);
        this.aimCamera();
        for (const m of this.posts.children) if (m.userData.p.k === 'gate') m.position.x = gateX(m.userData.p, G.clock);
        this.drawWall(G); this.drawBalls(G); this.drawAim(G, aiming); this.fx.frame(dt, this.camera);
        this.renderer.render(this.scene, this.camera);
    }
}
