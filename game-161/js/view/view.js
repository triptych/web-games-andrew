// The three.js view: reads G every frame and turns sim events into effects. Never changes G.
// Sim tile (x, y) maps to world (x + 0.5, height, y + 0.5): tile corners sit on whole numbers.
// Everything is built from primitives and vertex colours, so there are no model or texture files.

import * as THREE from 'three';
import { T } from '../sim/data.js';
import { DAY_LEN } from '../config.js';
import { hash3 } from '../rng.js';

const TILE_COLOR = {
    [T.SEA]: 0x1d6f9c, [T.SAND]: 0xf2dca4, [T.GRASS]: 0x86c95c, [T.FOREST]: 0x5fa44a,
    [T.ROCK]: 0x8d817a, [T.LAVA]: 0xff6a1f, [T.ASH]: 0x4d4748, [T.RIVER]: 0x45b3ea,
};
const SEA_Y = -0.75;
const SEA_SHADES = [0xd6f6f4, 0x74dccf, 0x3fb9d8, 0x1f78a8];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o });

// shared geometry and materials for the little things
const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 7),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    sph: new THREE.SphereGeometry(0.5, 10, 8),
    ico: new THREE.IcosahedronGeometry(0.5, 0),
};
const M = {
    wall: mat(0xe9cf94), roof: mat(0xc2623b), wood: mat(0x8a5a35), soil: mat(0x6b4a2f), crop: mat(0x9fd04f),
    stone: mat(0x9a9aa0), red: mat(0xd2483a), gold: mat(0xffd36a, { emissive: 0x6b4a00 }), green: mat(0x6bb35a),
    plank: mat(0xb98a55), pink: mat(0xff9ec2), white: mat(0xffffff), skin: mat(0xf0c9a0), trunk: mat(0x6e4b2e),
    leaf: mat(0x3f8f3f), deer: mat(0xb07a45), bird: mat(0xffffff), turtle: mat(0x4f9d62), monkey: mat(0xd2823a),
};
const SHIRTS = [0xe85d5d, 0x5dade8, 0xf0c04a, 0x8bd16b, 0xc58be8, 0xff9a5c];

function part(geo, material, sx, sy, sz, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    return m;
}

function buildModel(kind) {
    const g = new THREE.Group();
    switch (kind) {
        case 'hut':
            g.add(part(GEO.cyl, M.wall, 0.62, 0.4, 0.62, 0, 0.2, 0));
            g.add(part(GEO.cone, M.roof, 0.84, 0.5, 0.84, 0, 0.62, 0));
            g.add(part(GEO.box, M.wood, 0.16, 0.24, 0.05, 0, 0.14, 0.31));
            break;
        case 'farm':
            g.add(part(GEO.box, M.soil, 0.92, 0.06, 0.92, 0, 0.03, 0));
            for (let i = -1; i <= 1; i++) g.add(part(GEO.box, M.crop, 0.78, 0.16, 0.12, 0, 0.12, i * 0.27));
            break;
        case 'lodge':
            g.add(part(GEO.box, M.wood, 0.66, 0.36, 0.5, 0, 0.18, 0));
            g.add(part(GEO.cone, M.roof, 0.95, 0.34, 0.8, 0, 0.5, 0)).rotation.y = Math.PI / 4;
            for (let i = 0; i < 3; i++) { const l = part(GEO.cyl, M.trunk, 0.1, 0.5, 0.1, 0.3, 0.07 + (i % 2) * 0.12, -0.1 + i * 0.1); l.rotation.z = Math.PI / 2; g.add(l); }
            break;
        case 'dock':
            g.add(part(GEO.box, M.plank, 0.9, 0.05, 0.5, 0, 0.1, 0));
            for (const sx of [-0.4, 0.4]) for (const sz of [-0.2, 0.2]) g.add(part(GEO.cyl, M.trunk, 0.07, 0.3, 0.07, sx, 0.05, sz));
            g.add(part(GEO.box, M.red, 0.18, 0.1, 0.12, 0.3, 0.2, 0));
            break;
        case 'shrine':
            for (const sx of [-0.28, 0.28]) g.add(part(GEO.cyl, M.red, 0.1, 0.8, 0.1, sx, 0.4, 0));
            g.add(part(GEO.box, M.red, 0.84, 0.1, 0.14, 0, 0.82, 0));
            g.add(part(GEO.box, M.red, 0.64, 0.07, 0.1, 0, 0.64, 0));
            g.add(part(GEO.ico, M.gold, 0.2, 0.2, 0.2, 0, 0.3, 0));
            break;
        case 'totem':
            g.add(part(GEO.box, M.stone, 0.4, 0.34, 0.4, 0, 0.17, 0));
            g.add(part(GEO.box, M.gold, 0.34, 0.3, 0.34, 0, 0.5, 0));
            g.add(part(GEO.box, M.stone, 0.4, 0.3, 0.4, 0, 0.8, 0));
            g.add(part(GEO.cone, M.red, 0.34, 0.26, 0.34, 0, 1.08, 0));
            for (const s of [-1, 1]) g.add(part(GEO.sph, M.white, 0.08, 0.08, 0.04, s * 0.09, 0.82, 0.2));
            break;
        case 'wall':
            g.add(part(GEO.box, M.stone, 0.92, 0.3, 0.3, 0, 0.15, 0));
            g.add(part(GEO.box, M.stone, 0.3, 0.3, 0.92, 0, 0.15, 0));
            break;
        case 'sanctuary':
            for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(part(GEO.sph, M.pink, 0.16, 0.16, 0.16, Math.cos(a) * 0.34, 0.12, Math.sin(a) * 0.34)); }
            g.add(part(GEO.cyl, M.stone, 0.08, 0.7, 0.08, -0.15, 0.35, 0));
            g.add(part(GEO.cyl, M.stone, 0.08, 0.7, 0.08, 0.15, 0.35, 0));
            g.add(part(GEO.box, M.stone, 0.44, 0.08, 0.1, 0, 0.72, 0));
            g.add(part(GEO.ico, M.green, 0.26, 0.26, 0.26, 0, 0.18, 0));
            break;
    }
    g.traverse((o) => { o.castShadow = false; });
    return g;
}

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x8fd3f4);
        this.scene.fog = new THREE.Fog(0x8fd3f4, 30, 90);
        this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

        this.hemi = new THREE.HemisphereLight(0xdff3ff, 0x6a5a40, 1);
        this.sun = new THREE.DirectionalLight(0xfff1d6, 2);
        this.moon = new THREE.DirectionalLight(0x8aa6ff, 0.3);
        this.scene.add(this.hemi, this.sun, this.moon);

        // sea: a clear sheet over the sea floor, plus a deep backdrop that reaches the horizon
        this.sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x35b4e4, transparent: true, opacity: 0.5, roughness: 0.2, metalness: 0.1 }));
        this.sea.rotation.x = -Math.PI / 2;
        this.scene.add(this.sea);
        const deep = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x14618f }));
        deep.rotation.x = -Math.PI / 2; deep.position.y = SEA_Y - 0.05;
        this.scene.add(deep);

        this.terrain = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
        this.scene.add(this.terrain);
        this.trunks = new THREE.InstancedMesh(GEO.cyl, M.trunk, 3000);
        this.crowns = new THREE.InstancedMesh(GEO.cone, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), 3000);
        this.trunks.count = this.crowns.count = 0;
        this.trunks.frustumCulled = this.crowns.frustumCulled = false;
        this.scene.add(this.trunks, this.crowns);
        this.buildings = new THREE.Group();
        this.scene.add(this.buildings);
        this.actors = new THREE.Group();
        this.scene.add(this.actors);

        // crater glow, and the rival's
        this.glow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
        this.glow.rotation.x = -Math.PI / 2;
        this.glowLight = new THREE.PointLight(0xff7a2a, 3, 12, 1.6);
        this.rglow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshBasicMaterial({ color: 0xff3a1a }));
        this.rglow.rotation.x = -Math.PI / 2;
        this.rlight = new THREE.PointLight(0xff3a1a, 2, 12, 1.6);
        this.scene.add(this.glow, this.glowLight, this.rglow, this.rlight);

        this.hover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.5, depthWrite: false }));
        this.hover.rotation.x = -Math.PI / 2;
        this.hover.visible = false;
        this.scene.add(this.hover);

        // the tutorial's marker: a ring on the tile and an arrow bobbing over it
        this.hintG = new THREE.Group();
        const hm = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.48, 24), hm);
        ring.rotation.x = -Math.PI / 2;
        this.hintArrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 10), hm);
        this.hintArrow.rotation.x = Math.PI;           // point down
        this.hintG.add(ring, this.hintArrow);
        this.hintG.visible = false;
        this.scene.add(this.hintG);

        // particles
        const MAXP = 800;
        this.P = { n: MAXP, pos: new Float32Array(MAXP * 3).fill(-100), col: new Float32Array(MAXP * 3), vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP), grav: new Float32Array(MAXP), next: 0 };
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.BufferAttribute(this.P.pos, 3));
        pg.setAttribute('color', new THREE.BufferAttribute(this.P.col, 3));
        this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
        this.points.frustumCulled = false;
        this.scene.add(this.points);

        this.raycaster = new THREE.Raycaster();
        this.cam = { x: 20, z: 20, yaw: 0.6, dist: 24, pitch: 0.78, tx: 20, tz: 20, tdist: 24 };
        this.ver = -1; this.n = 0;
        this.corner = null;
        this.villagers = []; this.animals = { deer: [], birds: [], turtles: [], monkeys: [] };
        this.gods = {};
        this.bombs = [];
        this.air = 0;                  // bombs in the air: the map doesn't change until they land
        this.shake = 0; this.rage = 0; this.smokeT = 0;
        this.attract = false;
        this.calm = false;
        this.forestTiles = []; this.beachTiles = [];
        this.counts = { trees: 0, buildings: 0, villagers: 0, animals: 0, gods: 0, bombs: 0 };
        this.w = this.h = 0;

        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h);          // also sets the canvas CSS size in px (no 100vh trap)
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    // ------------------------------------------------------------------ camera
    pan(dxPx, dyPx) {
        const c = this.cam, k = c.tdist * 0.0021;
        const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
        c.tx -= rx * dxPx * k; c.tz -= rz * dxPx * k;
        c.tx += fx * dyPx * k; c.tz += fz * dyPx * k;
        this.clampCam();
    }
    move(x, y, dt) {
        const c = this.cam, s = c.tdist * 0.9 * dt;
        const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
        c.tx += (rx * x - fx * y) * s; c.tz += (rz * x - fz * y) * s;
        this.clampCam();
    }
    turn(dir, dt) { this.cam.yaw += dir * dt * 1.6; }
    zoom(f) { this.cam.tdist = clamp(this.cam.tdist * f, 8, Math.max(24, this.n * 1.5)); }
    clampCam() { const n = this.n || 40; this.cam.tx = clamp(this.cam.tx, 0, n); this.cam.tz = clamp(this.cam.tz, 0, n); }
    /** Look at a tile (the crater, a bomb). */
    focus(x, y) { this.cam.tx = x + 0.5; this.cam.tz = y + 0.5; this.clampCam(); }

    // ------------------------------------------------------------------ picking
    /** The tile under a client pixel, or null. */
    pick(clientX, clientY) {
        if (!this.n) return null;
        const r = this.canvas.getBoundingClientRect();
        const nx = ((clientX - r.left) / r.width) * 2 - 1, ny = -((clientY - r.top) / r.height) * 2 + 1;
        this.camera.updateMatrixWorld();
        this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
        let p = null;
        const hit = this.raycaster.intersectObject(this.terrain)[0];
        if (hit && hit.point.y > -0.05) p = hit.point;
        else {                                       // water: aim at the surface, not the sea floor beneath it
            const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
            if (d.y >= -1e-4) return null;
            const t = (0 - o.y) / d.y;
            p = new THREE.Vector3(o.x + d.x * t, 0, o.z + d.z * t);
        }
        const x = Math.floor(p.x), y = Math.floor(p.z);
        return x >= 0 && y >= 0 && x < this.n && y < this.n ? { x, y } : null;
    }
    /** Client pixel of a tile's centre (the tests click with it). */
    tileToClient(x, y) {
        const v = new THREE.Vector3(x + 0.5, this.groundAt(x + 0.5, y + 0.5), y + 0.5).project(this.camera);
        const r = this.canvas.getBoundingClientRect();
        return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    }
    /** Mark a tile for the tutorial (null clears it). */
    setHint(tile) {
        this.hintTile = tile || null;
        this.hintG.visible = !!tile;
        if (tile) this.hintG.position.set(tile.x + 0.5, Math.max(0.06, this.groundAt(tile.x + 0.5, tile.y + 0.5)) + 0.06, tile.y + 0.5);
    }
    setHover(tile, ok) {
        if (!tile) { this.hover.visible = false; return; }
        this.hover.visible = true;
        this.hover.position.set(tile.x + 0.5, Math.max(0.06, this.groundAt(tile.x + 0.5, tile.y + 0.5)) + 0.05, tile.y + 0.5);
        this.hover.material.color.setHex(ok ? 0x66ff88 : 0xff6a5a);
    }

    // ------------------------------------------------------------------ the map
    groundAt(x, z) {
        if (!this.corner) return 0;
        const n = this.n, cx = clamp(x, 0, n - 1e-6), cz = clamp(z, 0, n - 1e-6);
        const ix = Math.floor(cx), iz = Math.floor(cz), fx = cx - ix, fz = cz - iz, W = n + 1;
        const a = this.corner[iz * W + ix], b = this.corner[iz * W + ix + 1], c = this.corner[(iz + 1) * W + ix], d = this.corner[(iz + 1) * W + ix + 1];
        return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
    }
    tileY(G, i) {
        const t = G.t[i];
        if (t === T.SEA) return SEA_Y;
        let y = 0.1 + (G.h[i] - 1) * 0.55;
        if (t === T.RIVER) y -= 0.1;
        if (t === T.LAVA) y -= 0.55;
        return y;
    }

    rebuild(G) {
        const n = G.n, W = n + 1;
        this.n = n; this.ver = G.ver;
        const ey = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) ey[i] = this.tileY(G, i);
        const corner = new Float32Array(W * W);
        for (let cz = 0; cz <= n; cz++) for (let cx = 0; cx <= n; cx++) {
            let s = 0, k = 0;
            for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
                const x = cx + dx, z = cz + dz;
                if (x < 0 || z < 0 || x >= n || z >= n) { s += SEA_Y; k++; continue; }
                s += ey[z * n + x]; k++;
            }
            corner[cz * W + cx] = s / k;
        }
        this.corner = corner;

        const pos = new Float32Array(n * n * 18), col = new Float32Array(n * n * 18);
        const c = new THREE.Color();
        let o = 0;
        this.forestTiles = []; this.beachTiles = [];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const i = y * n + x, t = G.t[i];
            c.setHex(TILE_COLOR[t]);
            const j = (hash3(G.seed, x, y) - 0.5) * 0.09;
            let r = c.r + j, g = c.g + j, b = c.b + j;
            if (t === T.SEA) { c.setHex(SEA_SHADES[this.nearLand(G, x, y)]); r = c.r; g = c.g; b = c.b; }
            if (t === T.ROCK) { const k = (G.h[i] - 2) * 0.07; r += k; g += k; b += k; }
            if (t === T.FOREST) this.forestTiles.push(i);
            if (t === T.SAND && !this.landLocked(G, x, y)) this.beachTiles.push(i);
            const h00 = corner[y * W + x], h10 = corner[y * W + x + 1], h01 = corner[(y + 1) * W + x], h11 = corner[(y + 1) * W + x + 1];
            // counter-clockwise seen from above, so the normals point up
            const quad = [[x, h00, y], [x + 1, h11, y + 1], [x + 1, h10, y], [x, h00, y], [x, h01, y + 1], [x + 1, h11, y + 1]];
            for (const q of quad) { pos[o] = q[0]; pos[o + 1] = q[1]; pos[o + 2] = q[2]; col[o] = r; col[o + 1] = g; col[o + 2] = b; o += 3; }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        this.terrain.geometry.dispose();
        this.terrain.geometry = geo;

        // trees: two or three per grove tile, on the ground
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
        const cc = new THREE.Color();
        let ti = 0;
        for (const i of this.forestTiles) {
            const x = i % n, y = (i - x) / n;
            const k = 2 + (hash3(G.seed, x, y + 5) > 0.5 ? 1 : 0);
            for (let a = 0; a < k && ti < 3000; a++) {
                const px = x + 0.2 + hash3(G.seed, x * 3 + a, y) * 0.6, pz = y + 0.2 + hash3(G.seed, x, y * 3 + a) * 0.6;
                const sc = 0.75 + hash3(G.seed, x + a, y + a) * 0.5, gy = this.groundAt(px, pz);
                p.set(px, gy + 0.2 * sc, pz); s.set(0.12 * sc, 0.4 * sc, 0.12 * sc);
                this.trunks.setMatrixAt(ti, m4.compose(p, q, s));
                p.set(px, gy + 0.7 * sc, pz); s.set(0.62 * sc, 1.05 * sc, 0.62 * sc);
                this.crowns.setMatrixAt(ti, m4.compose(p, q, s));
                cc.setHex(0x3f9a45).offsetHSL((hash3(G.seed, x - a, y) - 0.5) * 0.05, 0, (hash3(G.seed, x, y - a) - 0.5) * 0.1);
                this.crowns.setColorAt(ti, cc);
                ti++;
            }
        }
        this.trunks.count = this.crowns.count = ti;
        this.trunks.instanceMatrix.needsUpdate = this.crowns.instanceMatrix.needsUpdate = true;
        if (this.crowns.instanceColor) this.crowns.instanceColor.needsUpdate = true;
        this.counts.trees = ti;

        // buildings
        this.buildings.clear();
        for (const b of G.b) {
            const g = buildModel(b.k);
            g.position.set(b.x + 0.5, Math.max(0.05, this.groundAt(b.x + 0.5, b.y + 0.5)), b.y + 0.5);
            g.rotation.y = hash3(G.seed, b.x, b.y + 11) * Math.PI * 2 * (b.k === 'dock' || b.k === 'hut' ? 0.25 : 1);
            g.userData = { kind: b.k, id: b.id };
            this.buildings.add(g);
        }
        this.counts.buildings = G.b.length;

        // the two craters
        const cr = G.crater;
        this.glow.position.set(cr.x + 0.5, this.groundAt(cr.x + 0.5, cr.y + 0.5) + 0.04, cr.y + 0.5);
        this.glowLight.position.set(cr.x + 0.5, this.glow.position.y + 1, cr.y + 0.5);
        this.rglow.visible = this.rlight.visible = !!G.rivalAt;
        if (G.rivalAt) {
            this.rglow.position.set(G.rivalAt.x + 0.5, this.groundAt(G.rivalAt.x + 0.5, G.rivalAt.y + 0.5) + 0.04, G.rivalAt.y + 0.5);
            this.rlight.position.set(G.rivalAt.x + 0.5, this.rglow.position.y + 1, G.rivalAt.y + 0.5);
        }
        this.sea.position.set(n / 2, 0, n / 2);
    }
    /** 0 = surf (touches land), 1 and 2 = shallows, 3 = deep. */
    nearLand(G, x, y) {
        for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const a = x + dx, b = y + dy;
            if (a >= 0 && b >= 0 && a < G.n && b < G.n && G.t[b * G.n + a] !== T.SEA) return r - 1;
        }
        return 3;
    }
    landLocked(G, x, y) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = x + dx, b = y + dy;
            if (a >= 0 && b >= 0 && a < G.n && b < G.n && G.t[b * G.n + a] === T.SEA) return false;
        }
        return true;
    }

    /** Called when the game or its world changes completely (a new island). */
    reset(G) {
        this.ver = -1; this.air = 0;
        for (const b of this.bombs) this.scene.remove(b.mesh);
        this.bombs = [];
        for (const v of this.villagers) this.actors.remove(v.mesh);
        this.villagers = [];
        for (const k in this.animals) { for (const a of this.animals[k]) this.actors.remove(a.mesh); this.animals[k] = []; }
        for (const k in this.gods) { this.scene.remove(this.gods[k].mesh); delete this.gods[k]; }
        this.rebuild(G);
        this.cam.tx = this.cam.x = G.crater.x + 0.5; this.cam.tz = this.cam.z = G.crater.y + 0.5;
        this.cam.dist = this.cam.tdist = clamp(G.n * 0.6, 18, 30);
    }

    // ------------------------------------------------------------------ events
    emit(x, y, z, n, o = {}) {
        const P = this.P, { color = 0xffffff, speed = 1.5, life = 1, up = 1, spread = 1, grav = -1, jitter = 0.3 } = o;
        const c = new THREE.Color(color);
        for (let k = 0; k < n; k++) {
            const i = P.next; P.next = (P.next + 1) % P.n;
            const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
            P.pos[i * 3] = x + (Math.random() - 0.5) * jitter; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z + (Math.random() - 0.5) * jitter;
            P.vel[i * 3] = Math.cos(a) * s * spread; P.vel[i * 3 + 1] = (0.4 + Math.random()) * speed * up; P.vel[i * 3 + 2] = Math.sin(a) * s * spread;
            P.life[i] = P.max[i] = life * (0.6 + Math.random() * 0.6); P.grav[i] = grav;
            const v = 0.8 + Math.random() * 0.4;
            P.col[i * 3] = c.r * v; P.col[i * 3 + 1] = c.g * v; P.col[i * 3 + 2] = c.b * v;
        }
    }
    tileTop(x, y) { return Math.max(0, this.groundAt(x + 0.5, y + 0.5)); }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'terra') {
                const y = this.tileTop(e.x, e.y);
                if (e.k === 'raise') this.emit(e.x + 0.5, 0.05, e.y + 0.5, 22, { color: 0xbfe9ff, speed: 1.8, life: 0.9, grav: -4 });
                else if (e.k === 'river') this.emit(e.x + 0.5, y + 0.2, e.y + 0.5, 20, { color: 0x6fd0ff, speed: 1.2, life: 1.2, grav: -2 });
                else this.emit(e.x + 0.5, y + 0.2, e.y + 0.5, 14, { color: e.k === 'lift' ? 0xb8a89a : 0xb6f06a, speed: 1.2, life: 0.8, grav: -2 });
            } else if (e.type === 'build') this.emit(e.x + 0.5, this.tileTop(e.x, e.y) + 0.1, e.y + 0.5, 16, { color: 0xf0e0b0, speed: 1.4, life: 0.7, grav: -2 });
            else if (e.type === 'clear') this.emit(e.x + 0.5, this.tileTop(e.x, e.y) + 0.1, e.y + 0.5, 10, { color: 0xcfc6b8, speed: 1, life: 0.6, grav: -1 });
            else if (e.type === 'warn') { this.rage = e.big ? 6 : 3; this.shake = e.big ? 0.5 : 0.2; }
            else if (e.type === 'bomb' && G.rivalAt) this.launch(G, e);
            else if (e.type === 'strike') this.launchStrike(G, e);
            else if (e.type === 'birth') this.emit(G.crater.x + 0.5, 3, G.crater.y + 0.5, 6, { color: 0xffd0e8, speed: 1.2, life: 1.2, grav: 0.2 });
            else if (e.type === 'gift' || e.type === 'deal' || e.type === 'wish' || e.type === 'meet') {
                const g = this.gods[e.god];
                if (g) this.emit(g.mesh.position.x, g.mesh.position.y, g.mesh.position.z, 18, { color: 0xfff0a0, speed: 1.4, life: 1.2, grav: 0.4 });
            }
        }
    }
    launch(G, e) {
        const mesh = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
        mesh.scale.setScalar(0.5);
        const from = new THREE.Vector3(G.rivalAt.x + 0.5, 3, G.rivalAt.y + 0.5);
        const to = new THREE.Vector3(e.x + 0.5, this.tileTop(e.x, e.y) + 0.2, e.y + 0.5);
        this.scene.add(mesh);
        this.bombs.push({ mesh, from, to, t: 0, dur: 1.1, e });
        this.air++;
        this.emit(from.x, from.y, from.z, 24, { color: 0xff8a3a, speed: 2.2, life: 0.9, grav: -2 });
    }
    launchStrike(G, e) {
        const mesh = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: 0xffd24a }));
        mesh.scale.setScalar(0.7);
        const from = new THREE.Vector3(G.crater.x + 0.5, 3, G.crater.y + 0.5);
        const to = new THREE.Vector3(e.x + 0.5, 3, e.y + 0.5);
        this.scene.add(mesh);
        this.bombs.push({ mesh, from, to, t: 0, dur: 1.4, e: { result: 'strike', ...e }, arc: 3.2 });
        this.air++;
        this.emit(from.x, from.y, from.z, 30, { color: 0xffd24a, speed: 2.4, life: 0.9, grav: -2 });
    }
    impact(b) {
        const { to, e } = b;
        if (e.result === 'hit') { this.emit(to.x, to.y, to.z, 46, { color: 0xff6a1f, speed: 3, life: 1.1, grav: -5 }); this.emit(to.x, to.y, to.z, 22, { color: 0x333030, speed: 2, life: 1.8, grav: 0.3 }); this.shake = Math.max(this.shake, 0.25); }
        else if (e.result === 'totem') this.emit(to.x, to.y + 0.4, to.z, 30, { color: 0xffe27a, speed: 2.4, life: 0.9, grav: -2 });
        else if (e.result === 'strike') { this.emit(to.x, to.y, to.z, 60, { color: 0xffb03a, speed: 3.6, life: 1.3, grav: -4 }); this.shake = 0.4; }
        else this.emit(to.x, to.y, to.z, 30, { color: 0xffffff, speed: 1.6, life: 1.4, grav: 0.5 });   // steam / shield / tide
    }

    // ------------------------------------------------------------------ actors
    /** A walkable spot near a tile, or the tile itself. */
    wanderTarget(G, hx, hz, r) {
        for (let k = 0; k < 6; k++) {
            const x = hx + (Math.random() - 0.5) * 2 * r, z = hz + (Math.random() - 0.5) * 2 * r;
            const ix = Math.floor(x), iz = Math.floor(z);
            if (ix < 0 || iz < 0 || ix >= G.n || iz >= G.n) continue;
            const t = G.t[iz * G.n + ix];
            if (t !== T.SEA && t !== T.LAVA && t !== T.RIVER) return { x, z };
        }
        return { x: hx, z: hz };
    }
    syncList(list, want, make) {
        while (list.length < want) { const a = make(list.length); list.push(a); this.actors.add(a.mesh); }
        while (list.length > want) this.actors.remove(list.pop().mesh);
    }
    homeOf(G, i) {
        const huts = G.b.filter((b) => b.k === 'hut');
        if (huts.length) { const h = huts[i % huts.length]; return { x: h.x + 0.5, z: h.y + 0.5 }; }
        return { x: G.crater.x + 2.6, z: G.crater.y + 0.5 };
    }
    stepActors(G, dt, time) {
        const n = G.n;
        // villagers
        this.syncList(this.villagers, Math.min(60, G.pop), (i) => {
            const m = new THREE.Group();
            m.add(part(GEO.cyl, mat(SHIRTS[i % SHIRTS.length]), 0.16, 0.22, 0.16, 0, 0.14, 0));
            m.add(part(GEO.sph, M.skin, 0.15, 0.15, 0.15, 0, 0.33, 0));
            const home = this.homeOf(G, i);
            m.position.set(home.x, 0, home.z);
            return { mesh: m, i, tx: home.x, tz: home.z, wait: Math.random() * 2 };
        });
        for (const v of this.villagers) {
            const home = this.homeOf(G, v.i), p = v.mesh.position;
            const dx = v.tx - p.x, dz = v.tz - p.z, d = Math.hypot(dx, dz);
            if (d < 0.05) {
                v.wait -= dt;
                if (v.wait <= 0) { const t = this.wanderTarget(G, home.x, home.z, 1.8); v.tx = t.x; v.tz = t.z; v.wait = 1 + Math.random() * 3; }
            } else { const s = Math.min(d, 0.75 * dt); p.x += dx / d * s; p.z += dz / d * s; v.mesh.rotation.y = Math.atan2(dx, dz); }
            p.y = Math.max(0.04, this.groundAt(p.x, p.z)) + Math.abs(Math.sin(time * 9 + v.i)) * (d > 0.05 ? 0.03 : 0);
        }
        // animals
        const A = this.animals, F = G.fauna;
        this.syncList(A.deer, Math.min(24, F.deer), () => {
            const m = new THREE.Group();
            m.add(part(GEO.box, M.deer, 0.34, 0.2, 0.18, 0, 0.26, 0));
            m.add(part(GEO.box, M.deer, 0.12, 0.12, 0.12, 0.2, 0.4, 0));
            for (const [x, z] of [[-0.12, -0.06], [-0.12, 0.06], [0.12, -0.06], [0.12, 0.06]]) m.add(part(GEO.cyl, M.trunk, 0.04, 0.2, 0.04, x, 0.1, z));
            const t = this.randomTile(this.forestTiles, G);
            m.position.set(t.x, 0, t.z);
            return { mesh: m, tx: t.x, tz: t.z, wait: Math.random() * 3 };
        });
        for (const d of A.deer) {
            const p = d.mesh.position, dx = d.tx - p.x, dz = d.tz - p.z, dd = Math.hypot(dx, dz);
            if (dd < 0.05) { d.wait -= dt; if (d.wait <= 0) { const t = this.wanderTarget(G, p.x, p.z, 1.5); d.tx = t.x; d.tz = t.z; d.wait = 2 + Math.random() * 4; } }
            else { const s = Math.min(dd, 0.5 * dt); p.x += dx / dd * s; p.z += dz / dd * s; d.mesh.rotation.y = Math.atan2(-dz, dx); }
            p.y = Math.max(0.04, this.groundAt(p.x, p.z));
        }
        this.syncList(A.birds, Math.min(24, F.birds), (i) => {
            const m = new THREE.Group();
            m.add(part(GEO.sph, M.bird, 0.14, 0.1, 0.2));
            const w = part(GEO.box, M.bird, 0.34, 0.02, 0.1); m.add(w);
            const t = this.randomTile(this.forestTiles, G);
            return { mesh: m, wing: w, cx: t.x, cz: t.z, ph: i * 1.7, r: 0.8 + Math.random() * 1.2 };
        });
        for (const b of A.birds) {
            const a = time * 0.9 + b.ph;
            b.mesh.position.set(b.cx + Math.cos(a) * b.r, this.groundAt(b.cx, b.cz) + 2 + Math.sin(a * 2) * 0.2, b.cz + Math.sin(a) * b.r);
            b.mesh.rotation.y = -a;
            b.wing.rotation.z = Math.sin(time * 14 + b.ph) * 0.5;
        }
        this.syncList(A.turtles, Math.min(12, F.turtles), () => {
            const m = new THREE.Group();
            m.add(part(GEO.sph, M.turtle, 0.26, 0.14, 0.32, 0, 0.07, 0));
            m.add(part(GEO.sph, M.skin, 0.1, 0.08, 0.1, 0, 0.07, 0.17));
            const t = this.randomTile(this.beachTiles, G);
            m.position.set(t.x, Math.max(0.05, this.groundAt(t.x, t.z)), t.z);
            m.rotation.y = Math.random() * 6;
            return { mesh: m };
        });
        this.syncList(A.monkeys, Math.min(10, F.monkeys), () => {
            const m = new THREE.Group();
            m.add(part(GEO.sph, M.monkey, 0.16, 0.2, 0.16, 0, 0.12, 0));
            m.add(part(GEO.sph, M.monkey, 0.12, 0.12, 0.12, 0, 0.28, 0));
            const t = this.randomTile(this.forestTiles, G);
            m.position.set(t.x, this.groundAt(t.x, t.z) + 0.55, t.z);
            return { mesh: m, ph: Math.random() * 6 };
        });
        for (const mk of A.monkeys) mk.mesh.rotation.z = Math.sin(time * 3 + mk.ph) * 0.15;
        this.counts.villagers = this.villagers.length;
        this.counts.animals = A.deer.length + A.birds.length + A.turtles.length + A.monkeys.length;

        // gods: each arrives once met
        for (const id of Object.keys(G.gods)) {
            if (!G.gods[id].met) continue;
            if (!this.gods[id]) { this.gods[id] = this.makeGod(id); this.scene.add(this.gods[id].mesh); }
        }
        const cx = G.crater.x + 0.5, cz = G.crater.y + 0.5, R = Math.max(9, Math.sqrt(this.n) * 1.9);
        for (const [id, g] of Object.entries(this.gods)) {
            const a = time * g.speed + g.phase, m = g.mesh;
            if (id === 'sky') m.position.set(cx + Math.cos(a) * (R + 1), 5.5 + Math.sin(time * 0.7) * 0.3, cz + Math.sin(a) * (R + 1));
            else if (id === 'ocean') { m.position.set(cx + Math.cos(a) * R, -0.05, cz + Math.sin(a) * R); m.rotation.y = -a; }
            else if (id === 'land') { m.position.set(cx - R * 0.8, 0.2 + Math.sin(time) * 0.05, cz + R * 0.55); m.rotation.y = Math.sin(time * 0.3) * 0.3; }
            else m.position.set(cx + Math.cos(a) * (R - 2), 3.2 + Math.sin(time * 1.3) * 0.25, cz + Math.sin(a) * (R - 2));
        }
        this.counts.gods = Object.keys(this.gods).length;
    }
    randomTile(list, G) {
        if (!list.length) return { x: G.crater.x + 0.5, z: G.crater.y + 0.5 };
        const i = list[Math.floor(Math.random() * list.length)];
        return { x: (i % G.n) + 0.5, z: Math.floor(i / G.n) + 0.5 };
    }
    makeGod(id) {
        const g = new THREE.Group();
        const glow = (c, a) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: a, roughness: 0.6, flatShading: true });
        if (id === 'sky') {
            for (const [x, y, z, s] of [[0, 0, 0, 0.9], [0.6, -0.05, 0.1, 0.7], [-0.6, -0.05, 0, 0.7], [0.2, 0.3, 0, 0.55]]) g.add(part(GEO.sph, glow(0xffffff, 0.5), s, s * 0.7, s, x, y, z));
            g.add(part(GEO.sph, M.skin, 0.1, 0.1, 0.08, -0.15, 0.05, 0.42)); g.add(part(GEO.sph, M.skin, 0.1, 0.1, 0.08, 0.15, 0.05, 0.42));
        } else if (id === 'ocean') {
            for (let i = 0; i < 3; i++) { const f = part(GEO.cone, glow(0x3aa9e8, 0.3), 0.5, 1.2 - i * 0.25, 0.14, 0, 0.3, i * 0.9 - 0.9); f.rotation.z = -0.25; g.add(f); }
            g.add(part(GEO.box, glow(0x2e8fc9, 0.2), 0.9, 0.12, 2.8, 0, 0.1, 0));
        } else if (id === 'land') {
            g.add(part(GEO.ico, glow(0x6d9a58, 0.1), 2.2, 1.7, 2, 0, 0.9, 0));
            g.add(part(GEO.sph, glow(0xfff0b0, 0.6), 0.3, 0.3, 0.2, -0.5, 1.1, 0.95)); g.add(part(GEO.sph, glow(0xfff0b0, 0.6), 0.3, 0.3, 0.2, 0.5, 1.1, 0.95));
            for (let i = 0; i < 4; i++) g.add(part(GEO.sph, glow(0x9be07a, 0.2), 0.55, 0.3, 0.55, Math.cos(i * 1.6) * 0.8, 1.7, Math.sin(i * 1.6) * 0.6));
        } else {
            g.add(part(GEO.ico, glow(0xff9f45, 0.6), 0.9, 0.8, 1.1, 0, 0, 0));
            for (const s of [-1, 1]) { const e = part(GEO.cone, glow(0xff8a2a, 0.5), 0.3, 0.55, 0.2, s * 0.3, 0.5, 0.15); g.add(e); }
            g.add(part(GEO.cone, glow(0xffffff, 0.6), 0.3, 0.3, 1.4, 0, -0.1, -0.9)).rotation.x = Math.PI / 2;
        }
        return { mesh: g, phase: Math.random() * 6, speed: id === 'sky' ? 0.12 : id === 'ocean' ? 0.06 : 0.35 };
    }

    // ------------------------------------------------------------------ light and sky
    light(G, time) {
        const phase = ((G.ticks % DAY_LEN) + G.acc) / DAY_LEN;     // 0 = dawn
        const day = clamp(Math.sin(phase * Math.PI * 2) * 1.15 + 0.4, 0.14, 1);
        const sunA = phase * Math.PI * 2;
        this.sun.position.set(Math.cos(sunA) * 30 + this.cam.x, Math.max(6, Math.sin(sunA) * 30 + 8), 12 + this.cam.z);
        this.sun.intensity = 0.4 + 2.2 * day;
        const dusk = Math.max(0, 1 - Math.abs(phase - 0.5) * 10) + Math.max(0, 1 - Math.min(phase, 1 - phase) * 10);
        this.sun.color.setRGB(1, lerp(0.95, 0.62, dusk), lerp(0.85, 0.4, dusk));
        this.moon.position.set(-20 + this.cam.x, 22, -10 + this.cam.z);
        this.moon.intensity = 0.7 * (1 - day);
        this.hemi.intensity = 0.35 + 0.95 * day;
        const sky = new THREE.Color(0x0d1c3f).lerp(new THREE.Color(0x8fd3f4), day).lerp(new THREE.Color(0xff9a5a), dusk * 0.5);
        this.scene.background.copy(sky);
        this.scene.fog.color.copy(sky);
        this.sea.material.color.setRGB(lerp(0.05, 0.2, day), lerp(0.22, 0.7, day), lerp(0.4, 0.9, day));
        this.glowLight.intensity = 2.4 + (1 - day) * 2 + Math.sin(time * 5) * 0.4;
        this.rlight.intensity = 1.6 + this.rage * 1.2 + (1 - day) * 1.5 + Math.sin(time * 6) * 0.3;
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time) {
        this.resize();
        if (G.ver !== this.ver && this.air === 0) this.rebuild(G);
        if (!this.n) return;
        // camera
        const c = this.cam;
        if (this.attract) c.yaw += dt * 0.08;
        const k = 1 - Math.pow(0.0005, dt);
        c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.dist += (c.tdist - c.dist) * k;
        const gy = Math.max(0, this.groundAt(c.x, c.z)) + 0.4;
        const sh = this.shake * (this.calm ? 0 : 1);
        this.camera.position.set(c.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist + (Math.random() - 0.5) * sh, gy + Math.sin(c.pitch) * c.dist + (Math.random() - 0.5) * sh, c.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        if (this.attract) this.camera.position.y -= 0; 
        this.camera.lookAt(c.x + (this.attract ? Math.sin(c.yaw) * c.dist * 0.42 : 0), gy, c.z + (this.attract ? Math.cos(c.yaw) * c.dist * 0.42 : 0));
        this.scene.fog.near = c.dist * 1.6; this.scene.fog.far = c.dist * 5.5;
        this.shake = Math.max(0, this.shake - dt * 0.8);
        this.rage = Math.max(0, this.rage - dt * 0.5);

        if (this.hintG.visible) {
            const bob = this.calm ? 0 : Math.sin(time * 4) * 0.12;
            this.hintArrow.position.y = 0.95 + bob;
            this.hintG.scale.setScalar(this.calm ? 1 : 1 + Math.sin(time * 4) * 0.06);
        }
        this.light(G, time);
        this.sea.position.y = Math.sin(time * 0.8) * 0.03;
        this.stepActors(G, dt, time);

        // craters: glow pulse and smoke
        const pulse = 1 + Math.sin(time * 4) * 0.08;
        this.glow.scale.setScalar(pulse); this.rglow.scale.setScalar(pulse * (1 + this.rage * 0.2));
        this.smokeT -= dt;
        if (this.smokeT <= 0) {
            this.smokeT = 0.16;
            this.emit(G.crater.x + 0.5, this.glow.position.y + 0.1, G.crater.y + 0.5, 1, { color: 0xb9a89a, speed: 0.5, life: 3, up: 1.2, spread: 0.2, grav: 0.05 });
            if (Math.random() < 0.4) this.emit(G.crater.x + 0.5, this.glow.position.y + 0.1, G.crater.y + 0.5, 1, { color: 0xff9a3a, speed: 0.8, life: 1.2, up: 1.6, spread: 0.3, grav: -1 });
            if (G.rivalAt) this.emit(G.rivalAt.x + 0.5, this.rglow.position.y + 0.1, G.rivalAt.y + 0.5, 1 + (this.rage > 0 ? 2 : 0), { color: 0x3a3535, speed: 0.6, life: 3, up: 1.4, spread: 0.3, grav: 0.1 });
        }
        // bombs in flight
        for (let i = this.bombs.length - 1; i >= 0; i--) {
            const b = this.bombs[i];
            b.t += dt;
            const u = clamp(b.t / b.dur, 0, 1), arc = b.arc ?? 4;
            b.mesh.position.set(lerp(b.from.x, b.to.x, u), lerp(b.from.y, b.to.y, u) + Math.sin(u * Math.PI) * arc, lerp(b.from.z, b.to.z, u));
            if (Math.random() < 0.7) this.emit(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 1, { color: 0xff9a3a, speed: 0.3, life: 0.5, grav: 0, jitter: 0.1 });
            if (u >= 1) { this.impact(b); this.scene.remove(b.mesh); this.bombs.splice(i, 1); this.air--; }
        }
        this.counts.bombs = this.bombs.length;

        // particles
        const P = this.P;
        for (let i = 0; i < P.n; i++) {
            if (P.life[i] <= 0) continue;
            P.life[i] -= dt;
            if (P.life[i] <= 0) { P.pos[i * 3 + 1] = -100; continue; }
            P.vel[i * 3 + 1] += P.grav[i] * dt;
            P.pos[i * 3] += P.vel[i * 3] * dt; P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
        }
        this.points.geometry.attributes.position.needsUpdate = true;
        this.points.geometry.attributes.color.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
    }
}
