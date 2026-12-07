// PAGEFORGE — the three.js view. Reads G, never writes it; answers sim events with bounces and sparkles.
// Models are Meshy GLBs (models/*.glb, see models/README.md); direction arrows and element orbs are
// procedural, so the board reads clearly even if a model fails to load.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DX, DY, ELEMENTS, DIRECTIONAL } from '../sim/data.js';
import { TICK } from '../config.js';
import { fixedAt } from '../sim/game.js';

const MODEL_FILES = ['belt', 'crucible', 'fork', 'sieve', 'bridge', 'condenser', 'prism', 'source', 'altar'];
const FOOT = { belt: 0.98, crucible: 0.92, fork: 0.92, sieve: 0.92, bridge: 0.98, condenser: 0.92, prism: 0.9, source: 0.95, altar: 0.98 };

const tmp = new THREE.Vector3();

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        this.r.outputColorSpace = THREE.SRGBColorSpace;
        this.r.toneMapping = THREE.ACESFilmicToneMapping;
        this.r.toneMappingExposure = 1.1;
        this.r.setClearColor(0x000000, 0);
        this.scene = new THREE.Scene();
        this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        this.models = {};
        this.modelsOk = false;
        this.root = new THREE.Group(); this.scene.add(this.root);   // page content
        this.orbRoot = new THREE.Group(); this.scene.add(this.orbRoot);
        this.fxRoot = new THREE.Group(); this.scene.add(this.fxRoot);
        this.orbs = []; this.fx = []; this.parts = new Map(); this.bounce = new Map();
        this.page = null; this.lastTick = -1; this.lastRun = null; this.sigBoard = '';
        this.free = { left: 0, top: 0, right: 0, bottom: 0 };
        this.pitch = 58 * Math.PI / 180;
        this.w = 1; this.h = 1; this.time = 0; this.hover = null; this.tool = null;
        this.sinkLabels = [];

        this.scene.add(new THREE.HemisphereLight(0xfff1d6, 0x6b5a7a, 1.15));
        const sun = new THREE.DirectionalLight(0xffe7c2, 2.2); sun.position.set(-4, 9, 5); this.scene.add(sun);
        const fill = new THREE.DirectionalLight(0xb7c8ff, 0.7); fill.position.set(5, 4, -3); this.scene.add(fill);

        this.hoverMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.35, depthWrite: false }));
        this.hoverMesh.position.y = 0.035; this.hoverMesh.visible = false; this.scene.add(this.hoverMesh);

        this.arrowGeo = new THREE.ConeGeometry(0.13, 0.3, 3).rotateZ(-Math.PI / 2);  // points +x
        this.orbGeo = new THREE.SphereGeometry(0.15, 20, 14);
        this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.resize();
    }

    async loadModels(base = 'models/') {
        const loader = new GLTFLoader();
        await Promise.all(MODEL_FILES.map(n => loader.loadAsync(`${base}${n}.glb`).then((g) => {
            const obj = g.scene;
            const box = new THREE.Box3().setFromObject(obj);
            const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
            const k = (FOOT[n] || 0.9) / Math.max(size.x, size.z);
            const wrap = new THREE.Group();
            obj.position.set(-c.x, -box.min.y, -c.z);
            const inner = new THREE.Group(); inner.add(obj); inner.scale.setScalar(k);
            wrap.add(inner);
            wrap.userData.height = size.y * k;
            this.models[n] = wrap;
        }).catch(() => { /* a missing model falls back to a plain shape */ })));
        this.modelsOk = Object.keys(this.models).length > 0;
        this.sigBoard = '';       // rebuild with the real models
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.floor(vv ? vv.width : window.innerWidth)), h = Math.max(1, Math.floor(vv ? vv.height : window.innerHeight));
        this.w = w; this.h = h;
        this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.r.setSize(w, h, false);
        this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
        this.canvas.style.left = (vv ? vv.offsetLeft : 0) + 'px'; this.canvas.style.top = (vv ? vv.offsetTop : 0) + 'px';
        this.cam.aspect = w / h;
        this.fit();
    }

    /** Tell the view which part of the screen the board may use (CSS px from each edge). */
    setFree(f) { this.free = f; this.fit(); }

    fit() {
        const p = this.page;
        const cam = this.cam;
        const W = this.w, H = this.h;
        const bw = p ? p.w + 0.6 : 8, bh = p ? p.h + 0.6 : 6;
        const fr = this.free;
        const aw = Math.max(80, W - fr.left - fr.right), ah = Math.max(80, H - fr.top - fr.bottom);
        const pitch = W / H < 0.9 ? 70 * Math.PI / 180 : this.pitch;
        const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));  // from target toward camera
        const corners = [[-bw / 2, -bh / 2], [bw / 2, -bh / 2], [-bw / 2, bh / 2], [bw / 2, bh / 2]];
        const measure = (dist) => {
            cam.clearViewOffset(); cam.aspect = W / H; cam.updateProjectionMatrix();
            cam.position.copy(dir).multiplyScalar(dist); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            for (const [x, z] of corners) { tmp.set(x, 0, z).project(cam); x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); }
            return { w: (x1 - x0) / 2 * W, h: (y1 - y0) / 2 * H, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
        };
        let lo = 3, hi = 120;
        for (let i = 0; i < 30; i++) {
            const mid = (lo + hi) / 2, m = measure(mid);
            if (m.w > aw || m.h > ah) lo = mid; else hi = mid;
        }
        const m = measure(hi);
        // shift the picture so the board's centre sits in the middle of the free area
        const wantX = fr.left + aw / 2, wantY = fr.top + ah / 2;
        const haveX = (m.cx + 1) / 2 * W, haveY = (1 - m.cy) / 2 * H;
        const dx = wantX - haveX, dy = wantY - haveY;
        cam.setViewOffset(W, H, -dx, -dy, W, H);
        cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }

    // ---- building the page -------------------------------------------------------------

    setPage(G) {
        this.page = G.page || null; this.sigBoard = ''; this.lastTick = -1; this.lastRun = null;
        this.clearOrbs();
        this.rebuildStatic();
        this.fit();
    }

    rebuildStatic() {
        const p = this.page;
        while (this.root.children.length) { const c = this.root.children.pop(); c.traverse?.(o => { if (o.material?.map && o.userData.own) o.material.map.dispose(); }); }
        this.parts.clear(); this.sinkLabels = [];
        if (!p) return;
        const g = this.root;
        // parchment
        const tex = this.boardTex || (this.boardTex = new THREE.TextureLoader().load('art/board.webp', () => { this.boardTex.colorSpace = THREE.SRGBColorSpace; }));
        tex.colorSpace = THREE.SRGBColorSpace;
        const bw = p.w + 0.7, bh = p.h + 0.7;
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, color: 0xffffff });
        const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.12, bh), mat);
        base.position.y = -0.065;
        g.add(base);
        // grid
        const cv = document.createElement('canvas'); const S = 64; cv.width = p.w * S; cv.height = p.h * S;
        const c = cv.getContext('2d');
        for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
            const f = fixedAt(p, x, y);
            c.fillStyle = f === 'sink' ? 'rgba(255,210,110,0.28)' : f === 'source' ? 'rgba(120,200,255,0.25)' : ((x + y) & 1 ? 'rgba(90,60,30,0.08)' : 'rgba(255,255,255,0.05)');
            c.fillRect(x * S, y * S, S, S);
        }
        c.strokeStyle = 'rgba(80,50,25,0.45)'; c.lineWidth = 2;
        for (let x = 0; x <= p.w; x++) { c.beginPath(); c.moveTo(x * S, 0); c.lineTo(x * S, p.h * S); c.stroke(); }
        for (let y = 0; y <= p.h; y++) { c.beginPath(); c.moveTo(0, y * S); c.lineTo(p.w * S, y * S); c.stroke(); }
        const gt = new THREE.CanvasTexture(cv); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 4;
        const grid = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false }));
        grid.position.y = 0.002; grid.userData.own = true; g.add(grid);
        // walls
        for (const [x, y] of p.walls) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x7d6f63, roughness: 1 }));
            m.position.set(this.cx(x), 0.25, this.cz(y)); g.add(m);
        }
        // sources and sinks
        for (const s of p.sources) {
            const o = this.makeModel('source', 0xffe0a8);
            o.position.set(this.cx(s.x), 0, this.cz(s.y)); o.rotation.y = -s.d * Math.PI / 2; g.add(o);
            const first = s.seq[0];
            const orb = new THREE.Mesh(this.orbGeo, this.orbMat(first)); orb.position.set(this.cx(s.x), 0.9, this.cz(s.y)); orb.scale.setScalar(0.8); g.add(orb);
            if (s.seq.length > 1) { const o2 = new THREE.Mesh(this.orbGeo, this.orbMat(s.seq[1])); o2.position.set(this.cx(s.x) + 0.2, 0.75, this.cz(s.y)); o2.scale.setScalar(0.55); g.add(o2); }
            g.add(this.arrow(s.x, s.y, s.d, 0xfff3c4, 0.22));
        }
        p.sinks.forEach((s, i) => {
            const o = this.makeModel('altar', 0xffd68a);
            o.position.set(this.cx(s.x), 0, this.cz(s.y)); g.add(o);
            const sp = this.makeLabel(); sp.position.set(this.cx(s.x), 1.15, this.cz(s.y)); g.add(sp);
            this.sinkLabels.push({ sp, i, sig: '' });
        });
    }

    syncBoard(G) {
        const p = this.page; if (!p) return;
        const sig = G.board.map(c => c ? `${c.t}${c.d}${c.f || ''}` : '-').join(',');
        if (sig === this.sigBoard) return;
        this.sigBoard = sig;
        for (const o of this.parts.values()) this.root.remove(o);
        this.parts.clear();
        G.board.forEach((c, i) => {
            if (!c) return;
            const x = i % p.w, y = Math.floor(i / p.w);
            const o = new THREE.Group();
            const m = this.makeModel(c.t, 0xcccccc);
            m.rotation.y = -c.d * Math.PI / 2;
            o.add(m);
            if (DIRECTIONAL.has(c.t)) o.add(this.arrow(0, 0, c.d, c.t === 'belt' ? 0xfff0b0 : 0xffffff, c.t === 'belt' ? 0.1 : 0.42, true));
            if (c.t === 'sieve' && c.f) {
                const orb = new THREE.Mesh(this.orbGeo, this.orbMat(c.f)); orb.position.set(0, 0.95, 0); orb.scale.setScalar(0.7); o.add(orb);
            }
            o.position.set(this.cx(x), 0, this.cz(y));
            o.userData.base = o.position.clone();
            this.root.add(o); this.parts.set(i, o);
        });
    }

    makeModel(type, fallbackColor) {
        const src = this.models[type];
        if (src) return src.clone(true);
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, type === 'belt' ? 0.15 : 0.5, 0.8), new THREE.MeshStandardMaterial({ color: fallbackColor }));
        m.position.y = type === 'belt' ? 0.075 : 0.25;
        const g = new THREE.Group(); g.add(m); return g;
    }
    arrow(x, y, d, color, front, local = false) {
        const a = new THREE.Mesh(this.arrowGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthTest: false }));
        a.renderOrder = 5;
        const fx = DX[d] * front, fz = DY[d] * front;
        const h = local ? 0.5 : 0.18;
        a.position.set((local ? 0 : this.cx(x)) + fx, h + (local ? 0 : 0), (local ? 0 : this.cz(y)) + fz);
        a.rotation.y = -d * Math.PI / 2;
        if (!local) a.position.y = 0.45;
        return a;
    }
    orbMat(e) {
        this.mats = this.mats || {};
        const col = new THREE.Color(ELEMENTS[e]?.color || '#ffffff');
        return this.mats[e] || (this.mats[e] = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.1 }));
    }
    makeLabel() {
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
        sp.scale.set(1.5, 0.75, 1); sp.renderOrder = 9; sp.userData.cv = cv;
        return sp;
    }
    drawLabel(sp, lines) {
        const cv = sp.userData.cv, c = cv.getContext('2d');
        c.clearRect(0, 0, 256, 128);
        const h = 34 * lines.length + 14, y0 = 64 - h / 2;
        c.fillStyle = 'rgba(30,18,40,0.82)'; c.beginPath(); c.roundRect(8, y0, 240, h, 18); c.fill();
        lines.forEach((l, i) => {
            const y = y0 + 7 + i * 34 + 17;
            c.fillStyle = ELEMENTS[l.e]?.color || '#fff'; c.beginPath(); c.arc(40, y, 12, 0, 7); c.fill();
            c.fillStyle = l.done ? '#9dffb0' : '#fff'; c.font = 'bold 26px system-ui, sans-serif'; c.textBaseline = 'middle';
            c.fillText(`${l.got} / ${l.need}  ${ELEMENTS[l.e]?.name || l.e}`, 62, y + 1);
        });
        sp.material.map.needsUpdate = true;
    }

    cx(x) { return x - this.page.w / 2 + 0.5; }
    cz(y) { return y - this.page.h / 2 + 0.5; }

    /** Cell under a screen point (CSS px), or null off the board. */
    pick(clientX, clientY) {
        const p = this.page; if (!p) return null;
        const r = this.canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
        this.ray.setFromCamera(ndc, this.cam);
        const hit = this.ray.ray.intersectPlane(this.plane, tmp);
        if (!hit) return null;
        const x = Math.floor(tmp.x + p.w / 2), y = Math.floor(tmp.z + p.h / 2);
        return x >= 0 && y >= 0 && x < p.w && y < p.h ? { x, y } : null;
    }

    /** CSS px of a cell's centre (tests drive real clicks with it) */
    cellToClient(x, y) {
        tmp.set(this.cx(x), 0.2, this.cz(y)).project(this.cam);
        const r = this.canvas.getBoundingClientRect();
        return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height };
    }

    setHover(cell) {
        this.hover = cell;
        if (cell && this.page) { this.hoverMesh.visible = true; this.hoverMesh.position.set(this.cx(cell.x), 0.035, this.cz(cell.y)); } else this.hoverMesh.visible = false;
    }

    // ---- events -------------------------------------------------------------------------

    onEvent(e) {
        if (!this.page) return;
        if (e.type === 'mix' || e.type === 'split' || e.type === 'brewing') {
            const i = e.y * this.page.w + e.x; this.bounce.set(i, 1);
            if (e.type !== 'brewing') this.burst(this.cx(e.x), 0.7, this.cz(e.y), e.e ? ELEMENTS[e.e]?.color : '#ffffff', 10);
        } else if (e.type === 'deliver') this.burst(this.cx(e.x), 0.9, this.cz(e.y), ELEMENTS[e.e]?.color, 14);
        else if (e.type === 'place') this.bounce.set(e.y * this.page.w + e.x, 0.6);
        else if (e.type === 'pagewin') for (const s of this.page.sinks) this.burst(this.cx(s.x), 1, this.cz(s.y), '#ffe9a8', 36);
    }
    burst(x, y, z, color, n) {
        const col = new THREE.Color(color || '#fff');
        for (let i = 0; i < n; i++) {
            const m = new THREE.Mesh(this.orbGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true }));
            m.scale.setScalar(0.28 + (i % 3) * 0.08); m.position.set(x, y, z);
            const a = i * 2.399, up = 1.2 + (i % 4) * 0.5;
            this.fxRoot.add(m); this.fx.push({ m, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vy: up, vz: Math.sin(a) * (0.8 + (i % 3) * 0.4), life: 0.7 + (i % 3) * 0.12 });
        }
    }

    // ---- orbs ---------------------------------------------------------------------------

    clearOrbs() { for (const o of this.orbs) this.orbRoot.remove(o.m); this.orbs = []; }

    desired(G) {
        const p = G.page, cs = G.run.cs, out = [];
        G.board.forEach((c, i) => {
            if (!c) return;
            const s = cs[i], x = this.cx(i % p.w), z = this.cz(Math.floor(i / p.w));
            if (c.t === 'belt' || c.t === 'fork' || c.t === 'sieve') { if (s.item) out.push({ e: s.item, x, y: 0.34, z }); }
            else {
                s.held.forEach((e, k) => out.push({ e, x: x + (k ? 0.2 : -0.2), y: 0.62, z }));
                s.out.forEach((o, k) => out.push({ e: o.e, x: x + DX[o.dir] * 0.28, y: 0.55 + k * 0.01, z: z + DY[o.dir] * 0.28 }));
            }
        });
        return out;
    }

    syncOrbs(G) {
        const run = G.run;
        if (!run) { if (this.orbs.length) this.clearOrbs(); this.lastRun = null; this.lastTick = -1; return; }
        if (run !== this.lastRun) { this.clearOrbs(); this.lastRun = run; this.lastTick = -1; }
        if (run.tick === this.lastTick) return;
        const first = this.lastTick < 0; this.lastTick = run.tick;
        const want = this.desired(G);
        const free = this.orbs.filter(o => !o.dying);
        const claimed = new Set();
        for (const w of want) {
            let best = null, bd = 2.6;
            for (const o of free) {
                if (claimed.has(o) || o.e !== w.e) continue;
                const d = Math.hypot(o.m.position.x - w.x, o.m.position.z - w.z);
                if (d < bd) { bd = d; best = o; }
            }
            if (best) { claimed.add(best); best.tx = w.x; best.ty = w.y; best.tz = w.z; }
            else {
                // newly appeared: it came out of a source (or, on the first frame, just is)
                let sx = w.x, sz = w.z;
                if (!first) {
                    let sd = 1.9;
                    for (const s of G.page.sources) {
                        const px = this.cx(s.x), pz = this.cz(s.y), d = Math.hypot(px - w.x, pz - w.z);
                        if (d < sd) { sd = d; sx = px; sz = pz; }
                    }
                }
                const m = new THREE.Mesh(this.orbGeo, this.orbMat(w.e)); m.position.set(sx, w.y, sz); this.orbRoot.add(m);
                const o = { m, e: w.e, tx: w.x, ty: w.y, tz: w.z, dying: false, t: 0 };
                this.orbs.push(o); claimed.add(o);
            }
        }
        for (const o of free) if (!claimed.has(o)) {
            // delivered: glide into the nearest altar and vanish
            let bd = 1e9;
            for (const s of G.page.sinks) { const d = Math.hypot(this.cx(s.x) - o.m.position.x, this.cz(s.y) - o.m.position.z); if (d < bd) { bd = d; o.tx = this.cx(s.x); o.tz = this.cz(s.y); o.ty = 0.6; } }
            o.dying = true;
        }
    }

    // ---- frame --------------------------------------------------------------------------

    frame(G, dt) {
        this.time += dt;
        if (this.page && G.page !== this.page) { this.setPage(G); }   // the game moved on (contents page, another page)
        if (this.page && G.board) {
            this.syncBoard(G);
            this.syncOrbs(G);
            const speed = (G.run ? G.speed : 1);
            const k = 1 - Math.exp(-dt * (2.6 / TICK) * speed);
            for (let i = this.orbs.length - 1; i >= 0; i--) {
                const o = this.orbs[i], p = o.m.position;
                p.x += (o.tx - p.x) * k; p.z += (o.tz - p.z) * k;
                p.y += (o.ty + Math.sin(this.time * 4 + i) * 0.015 - p.y) * k;
                if (o.dying) { o.t += dt; o.m.scale.setScalar(Math.max(0, 1 - o.t * 4 / Math.max(0.3, speed * 0.6 + 0.4))); if (o.m.scale.x <= 0.02) { this.orbRoot.remove(o.m); this.orbs.splice(i, 1); } }
            }
            for (const [i, o] of this.parts) {
                const b = this.bounce.get(i) || 0;
                if (b > 0) this.bounce.set(i, Math.max(0, b - dt * 3));
                const s = 1 + Math.sin(b * Math.PI) * 0.14;
                o.scale.set(s, 1 + Math.sin(b * Math.PI) * 0.22, s);
            }
            for (const l of this.sinkLabels) {
                const sk = this.page.sinks[l.i], got = G.run ? G.run.got[l.i] : {};
                const lines = Object.keys(sk.need).map(e => ({ e, got: got[e] || 0, need: sk.need[e], done: (got[e] || 0) >= sk.need[e] }));
                const sig = JSON.stringify(lines);
                if (sig !== l.sig) { l.sig = sig; this.drawLabel(l.sp, lines); }
            }
        }
        for (let i = this.fx.length - 1; i >= 0; i--) {
            const f = this.fx[i]; f.life -= dt;
            f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt; f.vy -= 3 * dt;
            f.m.material.opacity = Math.max(0, f.life * 1.4); f.m.scale.multiplyScalar(0.985);
            if (f.life <= 0) { this.fxRoot.remove(f.m); f.m.material.dispose(); this.fx.splice(i, 1); }
        }
        this.r.render(this.scene, this.cam);
    }
}
