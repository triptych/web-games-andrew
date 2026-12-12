// Chrome Dragon Dice: the three.js view. Reads G every frame and answers sim events with light, sparks and
// floating numbers; it never changes G.
//
// The tray is 12 × 8 world units (x left-right, z front-back, y up). The painted floor (art/floor-<tray>.webp) is
// drawn unlit so the airbrushed art shows as painted, with a shadow-catcher over it; wells are real holes cut in it.
// The dice are built from the very vertices and faces the physics uses (js/sim/dice.js), with a face atlas painted
// in code for every finish, and they reflect the tray's own backdrop (art/scene-<tray>.webp) through a PMREM map.
// The backdrop itself is a CSS layer behind the transparent canvas.
//
// Portrait screens look at the tray from the side, so its long axis runs up the screen.

import * as THREE from 'three';
import { TRAY } from '../config.js';
import { SHAPES } from '../sim/dice.js';
import { SKIN } from '../sim/data.js';
import { featsOf } from '../sim/game.js';
import { fmt, fmtX } from '../fmt.js';

const HW = TRAY.w / 2, HD = TRAY.d / 2;
const RIM_H = 0.75, RIM_T = 0.42;
const MAX_PARTICLES = 700;

// Each tray's lighting and neon.
const LOOK = {
    velvet: { neon: 0xffc35a, alt: 0xff5a7a, hemi: [0xffe2c0, 0x2a0810], key: 0xfff0dd, glow: 0x3ae0d0, rim: 0xd9dde6 },
    arcade: { neon: 0xff3fb4, alt: 0x37e6ff, hemi: [0xd0c0ff, 0x1a0830], key: 0xf0e8ff, glow: 0x37e6ff, rim: 0xe6e8f2 },
    grove: { neon: 0x38ffd0, alt: 0xb6ff5a, hemi: [0xbfffe8, 0x08200f], key: 0xe0fff4, glow: 0x30ffd8, rim: 0x9aa59a },
    forge: { neon: 0xff7a1a, alt: 0xffd23a, hemi: [0xffc49a, 0x200804], key: 0xffe0c0, glow: 0xff7a1a, rim: 0xc8c0c0 },
    cavern: { neon: 0xb86bff, alt: 0x4fe6ff, hemi: [0xd8c8ff, 0x0c0626], key: 0xeee6ff, glow: 0x7fe8ff, rim: 0xe0e6ff },
    void: { neon: 0xd84bff, alt: 0x37e6ff, hemi: [0xc8b8ff, 0x060418], key: 0xe8e0ff, glow: 0x9a4bff, rim: 0xd0d6f0 },
    lair: { neon: 0xffc83d, alt: 0x37e6ff, hemi: [0xffe8b0, 0x201004], key: 0xfff2d6, glow: 0xffb030, rim: 0xffd98a },
};
const ZONE_COL = { ember: 0xff6a10, gem: 0x5ff0ff };

// ------------------------------------------------------------------ canvas textures
function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
const softDot = () => canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const starTex = () => canvasTex(64, 64, (g, w) => {
    const c = w / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,0.5)'); r.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (const a of [0, Math.PI / 2]) {
        g.save(); g.translate(c, c); g.rotate(a);
        g.beginPath(); g.moveTo(-c, 0); g.quadraticCurveTo(0, 2.5, c, 0); g.quadraticCurveTo(0, -2.5, -c, 0); g.fill();
        g.restore();
    }
});
/** A glowing rune circle, white on transparent (tinted by its material). */
function runeTex(seed) {
    let s = seed;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return canvasTex(256, 256, (g, w) => {
        const c = w / 2;
        g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
        g.shadowColor = '#fff'; g.shadowBlur = 8;
        g.lineWidth = 5; g.beginPath(); g.arc(c, c, c - 8, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 2.5; g.beginPath(); g.arc(c, c, c - 30, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(c, c, c * 0.42, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2, rr = c - 19;
            g.save(); g.translate(c + Math.cos(a) * rr, c + Math.sin(a) * rr); g.rotate(a + Math.PI / 2);
            g.lineWidth = 2.5; g.beginPath();
            const k = Math.floor(r() * 4);
            if (k === 0) { g.moveTo(-5, -6); g.lineTo(0, 6); g.lineTo(5, -6); }
            else if (k === 1) { g.moveTo(0, -7); g.lineTo(0, 7); g.moveTo(-5, -2); g.lineTo(5, 3); }
            else if (k === 2) { g.moveTo(-5, 6); g.lineTo(0, -6); g.lineTo(5, 6); g.moveTo(-3, 1); g.lineTo(3, 1); }
            else { g.arc(0, 0, 5, 0.3, Math.PI * 1.7); }
            g.stroke(); g.restore();
        }
        // a star sigil in the middle
        g.lineWidth = 3; g.beginPath();
        for (let i = 0; i <= 5; i++) {
            const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
            const x = c + Math.cos(a) * c * 0.38, y = c + Math.sin(a) * c * 0.38;
            if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
    });
}
const swirlTex = () => canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    const bg = g.createRadialGradient(c, c, 0, c, c, c);
    bg.addColorStop(0, 'rgba(255,255,255,0.9)'); bg.addColorStop(0.3, 'rgba(255,255,255,0.35)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) {
        g.lineWidth = 6; g.beginPath();
        for (let t = 0; t < 1; t += 0.02) {
            const a = arm * (Math.PI / 2) + t * 4.2, rr = 10 + t * (c - 16);
            const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
            if (t) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
    }
});
/** The inside of a well: dark stone at the top fading into the glow at the bottom. */
const shaftTex = (glow) => canvasTex(16, 256, (g, w, h) => {
    const col = '#' + new THREE.Color(glow).getHexString();
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#05070a'); gr.addColorStop(0.55, '#0a1014'); gr.addColorStop(1, col);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
});

/** A felt-like floor for when the painting can't be loaded. */
const fallbackFloor = (look) => canvasTex(512, 342, (g, w, h) => {
    const c = new THREE.Color(look.hemi[1]).multiplyScalar(2.2);
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
    gr.addColorStop(0, '#' + c.getHexString()); gr.addColorStop(1, '#05060a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
});

// ------------------------------------------------------------------ dice
/** Geometry of a die type, with each face mapped into its own cell of a square atlas. */
function dieGeometry(type) {
    const S = SHAPES[type];
    const F = S.faces.length, cols = Math.ceil(Math.sqrt(F)), rows = Math.ceil(F / cols);
    const pos = [], nor = [], uv = [], layout = [];
    const V = (i) => new THREE.Vector3(...S.verts[i]);
    S.faces.forEach((f, fi) => {
        const n = new THREE.Vector3(...f.n);
        const c = new THREE.Vector3();
        for (const i of f.v) c.add(V(i));
        c.divideScalar(f.v.length);
        // "down" points at the middle of the first edge, so a triangle sits on an edge and a square is level
        const down = V(f.v[0]).add(V(f.v[1])).multiplyScalar(0.5).sub(c).normalize();
        const up = down.clone().negate(), right = new THREE.Vector3().crossVectors(up, n);
        const p2 = f.v.map((i) => { const d = V(i).sub(c); return [d.dot(right), d.dot(up)]; });
        const rmax = Math.max(...p2.map(([x, y]) => Math.hypot(x, y)));
        const cell = { col: fi % cols, row: Math.floor(fi / cols), p2, rmax, value: f.value, verts: f.v };
        layout.push(cell);
        const toUV = ([x, y]) => [(cell.col + 0.5 + (x / rmax) * 0.47) / cols, 1 - (cell.row + 0.5 - (y / rmax) * 0.47) / rows];
        for (let k = 1; k < f.v.length - 1; k++) {
            for (const j of [0, k, k + 1]) {
                pos.push(...S.verts[f.v[j]]);
                nor.push(...f.n);
                uv.push(...toUV(p2[j]));
            }
        }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    return { geo, layout, cols, rows };
}

const PIPS = {
    1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};

/** The face atlas of one die type in one finish: an airbrushed fade on each face and its number (or pips). */
function dieAtlas(type, skin, info) {
    const S = SHAPES[type], sk = SKIN[skin] || SKIN.chrome;
    const size = 512, cw = size / info.cols, ch = size / info.rows;
    return canvasTex(size, size, (g) => {
        g.fillStyle = sk.base; g.fillRect(0, 0, size, size);
        info.layout.forEach((cell, fi) => {
            const cx = (cell.col + 0.5) * cw, cy = (cell.row + 0.5) * ch, s = (Math.min(cw, ch) * 0.47) / cell.rmax;
            g.save();
            g.beginPath();
            cell.p2.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy - y * s) : g.moveTo(cx + x * s, cy - y * s)));
            g.closePath();
            g.clip();
            // the airbrush: a soft fade from the edges into the middle, and a hot spot
            const R = cell.rmax * s;
            if (sk.rainbow) {
                const gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
                ['#ff7ad9', '#ffd36b', '#8fff9f', '#6fe7ff', '#b98cff'].forEach((col, i) => gr.addColorStop(i / 4, col));
                g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
            } else if (sk.fade) {
                const gr = g.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 1.05);
                gr.addColorStop(0, sk.base); gr.addColorStop(0.55, sk.base); gr.addColorStop(1, sk.fade);
                g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
            }
            // metal flake
            if (sk.metal > 0.3 && sk.id !== 'chrome' && sk.id !== 'gold') {
                for (let i = 0; i < 120; i++) {
                    g.fillStyle = `rgba(255,255,255,${0.05 + ((i * 37) % 10) / 60})`;
                    g.fillRect(cx - R + ((i * 97) % 100) / 100 * R * 2, cy - R + ((i * 61) % 100) / 100 * R * 2, 1.5, 1.5);
                }
            }
            const hl = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, 0, cx - R * 0.3, cy - R * 0.35, R * 0.7);
            hl.addColorStop(0, 'rgba(255,255,255,0.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = hl; g.fillRect(cx - R, cy - R, R * 2, R * 2);
            g.restore();
            // the ink
            g.fillStyle = sk.ink;
            g.strokeStyle = sk.ink === '#14161c' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)';
            g.textAlign = 'center'; g.textBaseline = 'middle';
            if (S.mode === 'vertex') {
                // a d4: each corner's number, standing up towards its corner
                cell.p2.forEach(([x, y], k) => {
                    const val = S.vertValues[cell.verts[k]];
                    g.save();
                    g.translate(cx + x * s * 0.56, cy - y * s * 0.56);
                    g.rotate(Math.atan2(x, y));
                    g.font = `900 ${Math.round(R * 0.42)}px "Arial Black", Impact, sans-serif`;
                    g.lineWidth = 3; g.strokeText(String(val), 0, 0); g.fillText(String(val), 0, 0);
                    g.restore();
                });
            } else if (type === 'd6') {
                const sp = R * 0.42, pr = R * 0.13;
                for (const [px, py] of PIPS[cell.value]) {
                    g.beginPath(); g.arc(cx + px * sp, cy + py * sp, pr, 0, Math.PI * 2); g.fill();
                    g.lineWidth = 2; g.stroke();
                }
            } else {
                const txt = String(cell.value);
                const fs = Math.round(R * (S.faces.length >= 12 ? (txt.length > 1 ? 0.62 : 0.78) : 0.85));
                g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
                const yOff = S.faces[0].v.length === 3 ? R * 0.12 : 0;   // a triangle's middle sits low
                g.lineWidth = 4; g.strokeText(txt, cx, cy + yOff); g.fillText(txt, cx, cy + yOff);
                if (txt === '6' || txt === '9') g.fillRect(cx - fs * 0.25, cy + yOff + fs * 0.46, fs * 0.5, Math.max(3, fs * 0.08));
            }
        });
    });
}

// ------------------------------------------------------------------ particles
class Sparks {
    constructor(scene, tex) {
        const N = MAX_PARTICLES;
        this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N);
        this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N);
        this.grav = new Float32Array(N); this.base = new Float32Array(N * 4); this.size0 = new Float32Array(N);
        this.next = 0;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
        geo.setAttribute('col', new THREE.BufferAttribute(this.c, 4));
        geo.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
        this.mat = new THREE.ShaderMaterial({
            uniforms: { map: { value: tex }, scale: { value: 400 } },
            vertexShader: `attribute vec4 col; attribute float size; varying vec4 vC; uniform float scale;
                void main() { vC = col; vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `uniform sampler2D map; varying vec4 vC;
                void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb * t.rgb, vC.a * t.a); }`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        this.points = new THREE.Points(geo, this.mat);
        this.points.frustumCulled = false;
        scene.add(this.points);
        this.geo = geo;
    }
    emit(x, y, z, { n = 10, speed = 3, up = 2, color = 0xffffff, size = 0.35, life = 0.8, grav = -6, spread = 0.2 } = {}) {
        const col = new THREE.Color(color);
        for (let k = 0; k < n; k++) {
            const i = this.next; this.next = (this.next + 1) % MAX_PARTICLES;
            const a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.6);
            this.p[i * 3] = x + (Math.random() - 0.5) * spread; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
            this.v[i * 3] = Math.cos(a) * sp; this.v[i * 3 + 1] = up * (0.5 + Math.random()); this.v[i * 3 + 2] = Math.sin(a) * sp;
            this.max[i] = this.life[i] = life * (0.6 + Math.random() * 0.6);
            this.grav[i] = grav;
            this.base[i * 4] = col.r; this.base[i * 4 + 1] = col.g; this.base[i * 4 + 2] = col.b; this.base[i * 4 + 3] = 1;
            this.size0[i] = size * (0.6 + Math.random() * 0.8);
        }
    }
    update(dt) {
        for (let i = 0; i < MAX_PARTICLES; i++) {
            if (this.life[i] <= 0) { this.c[i * 4 + 3] = 0; this.s[i] = 0; continue; }
            this.life[i] -= dt;
            const k = Math.max(0, this.life[i] / this.max[i]);
            this.v[i * 3 + 1] += this.grav[i] * dt;
            for (let j = 0; j < 3; j++) { this.v[i * 3 + j] *= 1 - 1.2 * dt; this.p[i * 3 + j] += this.v[i * 3 + j] * dt; }
            this.c[i * 4] = this.base[i * 4]; this.c[i * 4 + 1] = this.base[i * 4 + 1]; this.c[i * 4 + 2] = this.base[i * 4 + 2];
            this.c[i * 4 + 3] = Math.min(1, k * 2);
            this.s[i] = this.size0[i] * (0.4 + 0.6 * k);
        }
        this.geo.attributes.position.needsUpdate = true;
        this.geo.attributes.col.needsUpdate = true;
        this.geo.attributes.size.needsUpdate = true;
    }
}

// ------------------------------------------------------------------ the view
export class View {
    constructor(canvas, { stage, popups } = {}) {
        this.canvas = canvas;
        this.stage = stage;
        this.popLayer = popups;
        this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
        this.quality = 'high';
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        this.loader = new THREE.TextureLoader();
        this.texCache = {};
        this.envCache = {};
        this.fallbackEnv = this.makeFallbackEnv();
        this.scene.environment = this.fallbackEnv;

        this.hemi = new THREE.HemisphereLight(0xffffff, 0x202020, 1.1);
        this.scene.add(this.hemi);
        this.key = new THREE.DirectionalLight(0xffffff, 2.2);
        this.key.position.set(-5, 14, 7);
        this.key.castShadow = true;
        this.key.shadow.mapSize.set(1024, 1024);
        Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 2, far: 40 });
        this.key.shadow.bias = -0.0008;
        this.key.shadow.radius = 4;
        this.scene.add(this.key);
        this.fireLight = new THREE.PointLight(0xff6a1a, 0, 22, 1.4);
        this.fireLight.position.set(0, 5, 0);
        this.scene.add(this.fireLight);

        this.dotTex = softDot();
        this.starTex = starTex();
        this.swirl = swirlTex();
        this.sparks = new Sparks(this.scene, this.starTex);
        this.trayGroup = new THREE.Group();
        this.scene.add(this.trayGroup);
        this.diceGroup = new THREE.Group();
        this.scene.add(this.diceGroup);

        this.dieGeo = {};
        this.mats = {};
        this.meshes = new Map();        // die id → mesh
        this.trayId = null;
        this.feats = [];                // { f, obj, flash, kind } per tray feature
        this.pops = [];
        this.shake = 0;
        this.calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        this.aimRing.rotation.x = -Math.PI / 2;
        this.aimRing.position.y = 0.03;
        this.scene.add(this.aimRing);
        this.raycaster = new THREE.Raycaster();
        this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.tmpV = new THREE.Vector3();
        this.stageLayers = stage ? [...stage.querySelectorAll('.layer')] : [];
        this.stageFront = 0;

        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    // ------------------------------------------------------------------ setup
    makeFallbackEnv() {
        const tex = canvasTex(256, 128, (g, w, h) => {
            const gr = g.createLinearGradient(0, 0, 0, h);
            gr.addColorStop(0, '#1b2a6b'); gr.addColorStop(0.35, '#d23c9a'); gr.addColorStop(0.5, '#ffb35a');
            gr.addColorStop(0.52, '#20123a'); gr.addColorStop(1, '#05040a');
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
        });
        return this.studioEnv(tex);
    }

    /**
     * A reflection map: the room's picture on a sphere, plus a few bright softboxes (white from above, neon from the
     * sides), so chrome has highlights to catch even in a dark room.
     */
    studioEnv(tex, look = LOOK.velvet) {
        const s = new THREE.Scene();
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
        sphere.material.color.setScalar(1.15);
        s.add(sphere);
        const geos = [];
        const panel = (col, k, x, y, z, w, hgt) => {
            const g = new THREE.PlaneGeometry(w, hgt);
            geos.push(g);
            const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
            m.position.set(x, y, z);
            m.lookAt(0, 0, 0);
            s.add(m);
        };
        panel(0xffffff, 3.2, 0, 42, 6, 34, 22);
        panel(0xffffff, 2.2, -32, 22, 26, 16, 9);
        panel(look.neon, 2.4, 36, 12, -12, 9, 22);
        panel(look.alt, 2.4, -36, 10, -22, 9, 22);
        panel(0xfff0d8, 1.6, 10, 18, -40, 26, 6);
        const env = this.pmrem.fromScene(s, 0.035).texture;
        sphere.geometry.dispose();
        for (const g of geos) g.dispose();
        return env;
    }

    /** A tray's backdrop as a reflection map (the dice mirror the room they are in). */
    envFor(id) {
        if (this.envCache[id]) return this.envCache[id];
        this.envCache[id] = this.fallbackEnv;
        this.loader.load(`art/scene-${id}.webp`, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.mapping = THREE.EquirectangularReflectionMapping;
            this.envCache[id] = this.studioEnv(tex, LOOK[id] || LOOK.velvet);
            tex.dispose();
            if (this.trayId === id) this.scene.environment = this.envCache[id];
        }, undefined, () => { /* keep the fallback */ });
        return this.envCache[id];
    }

    floorTex(id) {
        const key = 'floor-' + id;
        if (this.texCache[key]) return this.texCache[key];
        const tex = fallbackFloor(LOOK[id] || LOOK.velvet);
        this.texCache[key] = tex;
        this.loader.load(`art/floor-${id}.webp`, (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 4;
            this.texCache[key] = t;
            if (this.floorMat && this.trayId === id) { this.floorMat.map = t; this.floorMat.needsUpdate = true; }
            tex.dispose();                  // the felt stand-in is a different texture: free it, never refill it
        }, undefined, () => { /* keep the felt */ });
        return tex;
    }

    setQuality(q) {
        this.quality = q;
        this.renderer.shadowMap.enabled = q !== 'low';
        this.key.castShadow = q !== 'low';
        this.w = 0;                     // force a resize (pixel ratio)
        this.resize();
        for (const m of Object.values(this.mats)) m.needsUpdate = true;
        if (this.shadowMat) this.shadowMat.needsUpdate = true;
    }

    setInsets(ins) {
        const k = ['top', 'right', 'bottom', 'left'];
        if (k.every((s) => Math.round(ins[s] || 0) === this.insets[s])) return;
        for (const s of k) this.insets[s] = Math.round(ins[s] || 0);
        this.fit();
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 2);
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h);          // sets the canvas CSS size in px too (no 100vh trap)
        this.fit();
    }

    /** Frame the tray in the part of the screen the HUD and the shop leave free. */
    fit() {
        const W = this.w, H = this.h, ins = this.insets, cam = this.camera;
        if (!W || !H) return;
        const fw = Math.max(120, W - ins.left - ins.right), fh = Math.max(120, H - ins.top - ins.bottom);
        const portrait = fh > fw * 1.08;
        this.portrait = portrait;
        const el = portrait ? 1.0 : 0.95;
        const dir = portrait ? new THREE.Vector3(Math.cos(el), Math.sin(el), 0) : new THREE.Vector3(0, Math.sin(el), Math.cos(el));
        cam.aspect = W / H;
        cam.clearViewOffset();
        cam.updateProjectionMatrix();
        const pts = [];
        for (const x of [-HW - RIM_T, HW + RIM_T]) for (const z of [-HD - RIM_T, HD + RIM_T]) for (const y of [0, RIM_H]) pts.push(new THREE.Vector3(x, y, z));
        const bbox = (d) => {
            cam.position.copy(dir).multiplyScalar(d);
            cam.lookAt(0, 0, 0);
            cam.updateMatrixWorld();
            let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
            for (const p of pts) {
                const v = p.clone().project(cam);
                const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
                x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
            }
            return { x0, x1, y0, y1 };
        };
        let lo = 4, hi = 120;
        for (let i = 0; i < 30; i++) {
            const mid = (lo + hi) / 2, b = bbox(mid);
            if (b.x1 - b.x0 <= fw * 0.97 && b.y1 - b.y0 <= fh * 0.95) hi = mid; else lo = mid;
        }
        const b = bbox(hi);
        this.camDist = hi;
        this.camDir = dir;
        const cx = ins.left + fw / 2, cy = ins.top + fh / 2;
        this.offX = (b.x0 + b.x1) / 2 - cx;
        this.offY = (b.y0 + b.y1) / 2 - cy;
        cam.setViewOffset(W, H, this.offX, this.offY, W, H);
        cam.far = hi * 3;
        cam.updateProjectionMatrix();
        this.sparks.mat.uniforms.scale.value = (H * this.renderer.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    }

    // ------------------------------------------------------------------ the tray
    buildTray(G) {
        const id = G.tray, look = LOOK[id] || LOOK.velvet;
        this.trayId = id;
        this.look = look;
        for (const c of [...this.trayGroup.children]) {
            this.trayGroup.remove(c);
            c.traverse((o) => { o.geometry?.dispose(); });
        }
        this.feats = [];
        this.scene.environment = this.envFor(id);
        this.hemi.color.set(look.hemi[0]);
        this.hemi.groundColor.set(look.hemi[1]);
        this.key.color.set(look.key);
        this.setBackdrop(id);

        const feats = featsOf(G);
        // the floor, with a hole for every well
        const shape = new THREE.Shape();
        shape.moveTo(-HW, -HD); shape.lineTo(HW, -HD); shape.lineTo(HW, HD); shape.lineTo(-HW, HD); shape.closePath();
        for (const f of feats) if (f.kind === 'well') { const p = new THREE.Path(); p.absarc(f.x, -f.z, f.r, 0, Math.PI * 2, true); shape.holes.push(p); }
        const geo = new THREE.ShapeGeometry(shape, 40);
        const pa = geo.attributes.position, uva = geo.attributes.uv;
        for (let i = 0; i < pa.count; i++) uva.setXY(i, (pa.getX(i) + HW) / TRAY.w, (pa.getY(i) + HD) / TRAY.d);
        this.floorMat = new THREE.MeshBasicMaterial({ map: this.floorTex(id), color: 0xe4e4e4 });
        const floor = new THREE.Mesh(geo, this.floorMat);
        floor.rotation.x = -Math.PI / 2;
        this.trayGroup.add(floor);
        this.shadowMat = new THREE.ShadowMaterial({ opacity: 0.45, color: 0x000000 });
        const shadow = new THREE.Mesh(geo, this.shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.002;
        shadow.receiveShadow = true;
        this.trayGroup.add(shadow);
        // the chrome rim, with a neon strip along its inner edge
        const rimMat = new THREE.MeshStandardMaterial({ color: look.rim, metalness: 0.9, roughness: 0.22, envMapIntensity: 1.4 });
        const neonMat = new THREE.MeshBasicMaterial({ color: look.neon });
        this.neonMat = neonMat;
        const wall = (w, d, x, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, RIM_H + 0.25, d), rimMat);
            m.position.set(x, (RIM_H - 0.25) / 2, z);
            m.castShadow = true;
            this.trayGroup.add(m);
        };
        wall(TRAY.w + RIM_T * 2, RIM_T, 0, -HD - RIM_T / 2);
        wall(TRAY.w + RIM_T * 2, RIM_T, 0, HD + RIM_T / 2);
        wall(RIM_T, TRAY.d, -HW - RIM_T / 2, 0);
        wall(RIM_T, TRAY.d, HW + RIM_T / 2, 0);
        const strip = (w, d, x, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), neonMat);
            m.position.set(x, RIM_H + 0.005, z);
            this.trayGroup.add(m);
        };
        strip(TRAY.w + 0.1, 0.07, 0, -HD - 0.04); strip(TRAY.w + 0.1, 0.07, 0, HD + 0.04);
        strip(0.07, TRAY.d, -HW - 0.04, 0); strip(0.07, TRAY.d, HW + 0.04, 0);

        feats.forEach((f, i) => {
            const obj = this.buildFeature(f, i, look, id);
            this.trayGroup.add(obj.group);
            this.feats.push({ f, ...obj, flash: 0 });
        });
    }

    buildFeature(f, i, look, trayId) {
        const group = new THREE.Group();
        group.position.set(f.x, 0, f.z);
        const out = { group, kind: f.kind };
        if (f.kind === 'bumper') {
            const neon = i % 2 ? look.alt : look.neon;
            const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ebf2, metalness: 1, roughness: 0.12 });
            const base = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.92, f.r * 1.04, f.h * 0.72, 36), chrome);
            base.position.y = f.h * 0.36;
            base.castShadow = true;
            const glow = new THREE.MeshStandardMaterial({ color: neon, emissive: neon, emissiveIntensity: 0.7, metalness: 0.2, roughness: 0.3 });
            const ring = new THREE.Mesh(new THREE.TorusGeometry(f.r * 1.0, 0.075, 10, 44), glow);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = f.h * 0.42;
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.8, f.r * 0.95, f.h * 0.28, 36), glow);
            cap.position.y = f.h * 0.86;
            const top = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.62, 32), new THREE.MeshBasicMaterial({ map: this.starTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            top.rotation.x = -Math.PI / 2;
            top.position.y = f.h + 0.01;
            const halo = new THREE.Mesh(new THREE.CircleGeometry(f.r * 2.1, 40), new THREE.MeshBasicMaterial({ map: this.dotTex, color: neon, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
            halo.rotation.x = -Math.PI / 2;
            halo.position.y = 0.02;
            group.add(base, ring, cap, top, halo);
            Object.assign(out, { glow, halo, cap });
        } else if (f.kind === 'well') {
            const glowCol = trayId === 'void' ? 0x8a3bff : trayId === 'lair' ? 0xffa020 : look.glow;
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(f.r, f.r * 0.85, 3.2, 40, 1, true),
                new THREE.MeshBasicMaterial({ map: shaftTex(glowCol), side: THREE.BackSide }));
            shaft.position.y = -1.6;
            const bottom = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.86, 32), new THREE.MeshBasicMaterial({ color: glowCol }));
            bottom.rotation.x = -Math.PI / 2;
            bottom.position.y = -3.15;
            const rimCol = trayId === 'lair' ? 0xffcf5a : trayId === 'void' ? 0xd06bff : 0x8a96a0;
            const rimMat = trayId === 'void'
                ? new THREE.MeshBasicMaterial({ color: rimCol })
                : new THREE.MeshStandardMaterial({ color: rimCol, metalness: trayId === 'lair' ? 1 : 0.3, roughness: trayId === 'lair' ? 0.2 : 0.6 });
            const rim = new THREE.Mesh(new THREE.TorusGeometry(f.r + 0.04, 0.09, 10, 48), rimMat);
            rim.rotation.x = Math.PI / 2;
            rim.position.y = 0.03;
            const halo = new THREE.Mesh(new THREE.RingGeometry(f.r, f.r * 2.2, 48), new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
            halo.rotation.x = -Math.PI / 2;
            halo.position.y = 0.025;
            group.add(shaft, bottom, rim, halo);
            if (trayId === 'void') {
                const disc = new THREE.Mesh(new THREE.RingGeometry(f.r * 1.05, f.r * 2.4, 64), new THREE.MeshBasicMaterial({ map: this.swirl, color: 0xd070ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
                disc.rotation.x = -Math.PI / 2;
                disc.position.y = 0.04;
                group.add(disc);
                out.spin = disc;
            }
            Object.assign(out, { halo, bottom });
        } else if (f.kind === 'zone') {
            const col = ZONE_COL[f.look] || look.neon;
            const mat = new THREE.MeshBasicMaterial({ map: runeTex(i * 7919 + 13), color: col, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
            const disc = new THREE.Mesh(new THREE.PlaneGeometry(f.r * 2, f.r * 2), mat);
            disc.rotation.x = -Math.PI / 2;
            disc.position.y = 0.02;
            const under = new THREE.Mesh(new THREE.CircleGeometry(f.r, 40), new THREE.MeshBasicMaterial({ map: this.dotTex, color: col, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
            under.rotation.x = -Math.PI / 2;
            under.position.y = 0.015;
            group.add(under, disc);
            Object.assign(out, { mat, spin: disc, slow: true });
        } else if (f.kind === 'portal') {
            const mk = (col, r) => {
                const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: this.swirl, color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
                m.rotation.x = -Math.PI / 2;
                m.position.y = 0.03;
                return m;
            };
            const a = mk(look.neon, f.r * 1.15);
            const b = mk(look.alt, f.r * 0.9);
            b.position.set(f.tx - f.x, 0.03, f.tz - f.z);
            group.add(a, b);
            Object.assign(out, { spin: a, spin2: b });
        }
        return out;
    }

    setBackdrop(id) {
        if (!this.stageLayers.length) return;
        const next = this.stageLayers[1 - this.stageFront], cur = this.stageLayers[this.stageFront];
        next.style.backgroundImage = `url("art/scene-${id}.webp")`;
        next.classList.add('on');
        cur.classList.remove('on');
        this.stageFront = 1 - this.stageFront;
    }

    // ------------------------------------------------------------------ dice
    material(type, skin) {
        const key = type + ':' + skin;
        if (this.mats[key]) return this.mats[key];
        if (!this.dieGeo[type]) this.dieGeo[type] = dieGeometry(type);
        const sk = SKIN[skin] || SKIN.chrome;
        const m = new THREE.MeshPhysicalMaterial({
            map: dieAtlas(type, skin, this.dieGeo[type]),
            metalness: sk.metal, roughness: sk.rough,
            clearcoat: sk.metal < 0.9 ? 1 : 0, clearcoatRoughness: 0.08,
            emissive: new THREE.Color(sk.glow), emissiveIntensity: sk.glow === '#000000' ? 0 : 0.6,
            envMapIntensity: 1.25,
        });
        if (sk.rainbow) { m.iridescence = 1; m.iridescenceIOR = 1.6; }
        m.map.anisotropy = 4;
        this.mats[key] = m;
        return m;
    }

    syncDice(G) {
        const live = new Set();
        for (const b of G.dice) {
            live.add(b.id);
            const skin = G.up[b.type].skin;
            let m = this.meshes.get(b.id);
            if (!m || m.userData.type !== b.type) {
                if (m) this.diceGroup.remove(m);
                if (!this.dieGeo[b.type]) this.dieGeo[b.type] = dieGeometry(b.type);
                m = new THREE.Mesh(this.dieGeo[b.type].geo, this.material(b.type, skin));
                m.castShadow = true;
                const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dotTex, color: 0xffd36b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
                glow.scale.setScalar(SHAPES[b.type].R * 4);
                m.add(glow);
                m.userData = { type: b.type, skin, glow, flash: 0, flashCol: 0xffd36b };
                this.diceGroup.add(m);
                this.meshes.set(b.id, m);
            }
            if (m.userData.skin !== skin) { m.material = this.material(b.type, skin); m.userData.skin = skin; }
            m.position.set(b.pos[0], b.pos[1], b.pos[2]);
            m.quaternion.set(b.q[1], b.q[2], b.q[3], b.q[0]);
        }
        for (const [id, m] of this.meshes) {
            if (live.has(id)) continue;
            this.sparks.emit(m.position.x, m.position.y, m.position.z, { n: 18, color: 0xc8d0ff, speed: 3 });
            this.diceGroup.remove(m);
            this.meshes.delete(id);
        }
    }

    flashDie(id, col = 0xffd36b, k = 1) {
        const m = this.meshes.get(id);
        if (!m) return;
        m.userData.flash = Math.max(m.userData.flash, k);
        m.userData.flashCol = col;
        m.userData.glow.material.color.set(col);
    }

    // ------------------------------------------------------------------ helpers for the UI and input
    /** World → CSS px in the page. */
    project(x, y, z) {
        const v = this.tmpV.set(x, y, z).project(this.camera);
        const r = this.canvas.getBoundingClientRect();
        return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, behind: v.z > 1 };
    }

    /** A point on the screen → a spot in the tray ({ x, z }), or null if the tap missed the tray. */
    pick(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        const nd = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
        this.raycaster.setFromCamera(nd, this.camera);
        const hit = new THREE.Vector3();
        if (!this.raycaster.ray.intersectPlane(this.floorPlane, hit)) return null;
        if (Math.abs(hit.x) > HW + 0.6 || Math.abs(hit.z) > HD + 0.6) return null;
        return { x: Math.max(-HW, Math.min(HW, hit.x)), z: Math.max(-HD, Math.min(HD, hit.z)) };
    }

    pop(x, y, z, text, cls = '') {
        if (!this.popLayer) return;
        if (this.pops.length > 40) this.pops.shift().el.remove();
        const el = document.createElement('div');
        el.className = 'pop ' + cls;
        el.textContent = text;
        this.popLayer.appendChild(el);
        this.pops.push({ el, x, y, z, t: 0, life: cls.includes('big') ? 1.8 : 1.25 });
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const byId = (id) => G.dice.find((b) => b.id === id);
        for (const e of events) {
            switch (e.type) {
                case 'throw':
                    this.aimRing.position.x = e.aim.x; this.aimRing.position.z = e.aim.z;
                    this.aimRing.material.opacity = 0.9; this.aimRing.scale.setScalar(1);
                    break;
                case 'clack': {
                    if (e.s < 4) break;
                    const b = byId(e.id);
                    if (b) this.sparks.emit(b.pos[0], Math.max(0.1, b.pos[1] - 0.3), b.pos[2], { n: 3, speed: 2, up: 1.5, color: 0xfff2d0, size: 0.18, life: 0.35 });
                    break;
                }
                case 'bump': {
                    const F = this.feats[e.f];
                    if (F) F.flash = 1;
                    const col = F?.glow ? F.glow.color.getHex() : 0xff3fb4;
                    this.sparks.emit(e.x, 1.0, e.z, { n: 14, speed: 5, up: 2, color: col, size: 0.32, life: 0.6 });
                    break;
                }
                case 'well': {
                    const F = this.feats[e.f];
                    if (F) F.flash = 1;
                    const col = F?.bottom ? F.bottom.material.color.getHex() : 0x30ffd8;
                    this.sparks.emit(e.x, 0.1, e.z, { n: 36, speed: 1.6, up: 7, color: col, size: 0.4, life: 1.2, grav: -9, spread: 1 });
                    this.pop(e.x, 0.8, e.z, 'WISH!', 'wish');
                    break;
                }
                case 'warp': {
                    this.feats.forEach((F) => { if (F.kind === 'portal') F.flash = 1; });
                    this.sparks.emit(e.x, 0.4, e.z, { n: 20, speed: 3, up: 3, color: this.look.neon, size: 0.35 });
                    this.sparks.emit(e.tx, 1.5, e.tz, { n: 26, speed: 4, up: 2, color: this.look.alt, size: 0.4 });
                    break;
                }
                case 'lucky': {
                    const b = byId(e.id);
                    if (!b) break;
                    this.sparks.emit(b.pos[0], b.pos[1] + 0.3, b.pos[2], { n: 22, speed: 2.5, up: 3, color: 0xffd36b, size: 0.4, life: 1 });
                    this.pop(b.pos[0], b.pos[1] + 1, b.pos[2], 'LUCKY!', 'lucky');
                    this.flashDie(e.id, 0xffd36b, 1);
                    break;
                }
                case 'drop': {
                    const b = byId(e.id);
                    if (b) this.sparks.emit(b.pos[0], b.pos[1], b.pos[2], { n: 24, speed: 3, up: 1, color: 0xffffff, size: 0.35, life: 0.9, grav: -2 });
                    break;
                }
                case 'roll': this.onRoll(G, e); break;
                case 'dragonFire':
                    for (let i = 0; i < 6; i++) this.sparks.emit((Math.random() - 0.5) * TRAY.w, 0.2, (Math.random() - 0.5) * TRAY.d, { n: 10, speed: 1, up: 6, color: 0xff7a1a, size: 0.5, life: 1.4, grav: 1 });
                    break;
                case 'tray':
                    for (let i = 0; i < 8; i++) this.sparks.emit((Math.random() - 0.5) * TRAY.w, 0.3, (Math.random() - 0.5) * TRAY.d, { n: 8, speed: 2, up: 4, color: 0xffffff, size: 0.35, life: 1 });
                    break;
                case 'prestige':
                    for (let i = 0; i < 10; i++) this.sparks.emit((Math.random() - 0.5) * TRAY.w, 0.3, (Math.random() - 0.5) * TRAY.d, { n: 12, speed: 2, up: 8, color: 0xffd36b, size: 0.5, life: 1.6, grav: -4 });
                    break;
                default: break;
            }
        }
    }

    onRoll(G, R) {
        const byId = new Map(G.dice.map((b) => [b.id, b]));
        // which dice made the hand: the faces that repeat, or the run
        const hand = R.dice.filter((d) => !d.inWell);
        const counts = new Map();
        for (const d of hand) counts.set(d.face, (counts.get(d.face) || 0) + 1);
        let inCombo = () => false;
        const id = R.combo.id;
        if (/pair|twopair|three|full|four|five|many/.test(id)) inCombo = (d) => counts.get(d.face) >= 2;
        else if (/straight/.test(id)) {
            const vals = [...counts.keys()].sort((a, b) => a - b);
            let best = [], cur = [];
            for (const v of vals) { cur = cur.length && v === cur[cur.length - 1] + 1 ? [...cur, v] : [v]; if (cur.length > best.length) best = cur; }
            const set = new Set(best);
            inCombo = (d) => set.has(d.face);
        }
        const big = R.allSame || R.combo.mult >= 8;
        for (const d of R.dice) {
            const b = byId.get(d.id);
            if (!b) continue;
            const y = Math.max(0.6, b.pos[1] + SHAPES[d.type].R + 0.3);
            let tag = '';
            if (d.well > 1) tag = ` wish ${fmtX(d.well)}`;
            else if (d.zone > 1) tag = ` rune ${fmtX(d.zone)}`;
            if (d.warp > 1) tag += ` ★${fmtX(d.warp)}`;
            this.pop(b.pos[0], y, b.pos[2], '+' + fmt(d.value * R.gm) + tag, d.well > 1 ? 'wish' : d.zone > 1 ? 'rune' : '');
            if (!d.inWell && inCombo(d)) this.flashDie(d.id, R.allSame ? 0xffffff : 0xffd36b, 1);
            else if (d.zone > 1) this.flashDie(d.id, 0xff8a2a, 0.8);
            if (d.zone > 1) {
                const F = this.feats.find((f) => f.kind === 'zone' && (b.pos[0] - f.f.x) ** 2 + (b.pos[2] - f.f.z) ** 2 < f.f.r * f.f.r);
                if (F) F.flash = 1;
            }
            if (big && !d.inWell) this.sparks.emit(b.pos[0], b.pos[1] + 0.4, b.pos[2], { n: 14, speed: 3, up: 5, color: R.allSame ? 0xffffff : 0xffd36b, size: 0.42, life: 1.1 });
        }
        if (R.allSame) this.shake = 0.6;
        else if (R.combo.mult >= 5) this.shake = 0.25;
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time) {
        this.resize();
        if (G.tray !== this.trayId) this.buildTray(G);
        this.syncDice(G);
        const fire = G.dragon.fire > 0;
        // features
        for (const F of this.feats) {
            F.flash = Math.max(0, F.flash - dt * 2.5);
            if (F.kind === 'bumper') {
                F.glow.emissiveIntensity = 0.7 + F.flash * 2.5 + Math.sin(time * 3 + F.f.x) * 0.15;
                F.halo.material.opacity = 0.3 + F.flash * 0.6;
                F.cap.scale.y = 1 - F.flash * 0.35;
            } else if (F.kind === 'well') {
                F.halo.material.opacity = 0.12 + F.flash * 0.7 + Math.sin(time * 2) * 0.05;
            } else if (F.kind === 'zone') {
                F.mat.opacity = 0.55 + Math.sin(time * 2.2 + F.f.x) * 0.15 + F.flash * 0.45;
            }
            if (F.spin) F.spin.rotation.z += dt * (F.slow ? 0.25 : 1.6) * (1 + F.flash * 3);
            if (F.spin2) F.spin2.rotation.z -= dt * 1.4 * (1 + F.flash * 3);
        }
        if (this.neonMat) {
            const base = new THREE.Color(this.look.neon);
            if (fire) base.lerp(new THREE.Color(0xff5a10), 0.6 + Math.sin(time * 9) * 0.2);
            this.neonMat.color.copy(base);
        }
        // dice glow: combo flashes, and the dragon's fire on every die
        for (const [, m] of this.meshes) {
            const u = m.userData;
            u.flash = Math.max(0, u.flash - dt * 0.9);
            const fireGlow = fire ? 0.35 + Math.sin(time * 8 + m.id) * 0.1 : 0;
            if (fire && u.flash < fireGlow) u.glow.material.color.set(0xff6a1a);
            u.glow.material.opacity = Math.max(u.flash, fireGlow);
            u.glow.position.set(0, 0, 0);
        }
        // the dragon's fire: a flickering light and embers
        this.fireLight.intensity = fire ? 30 + Math.sin(time * 13) * 8 + Math.sin(time * 31) * 5 : Math.max(0, this.fireLight.intensity - dt * 60);
        if (fire && Math.random() < dt * 30) {
            this.sparks.emit((Math.random() - 0.5) * TRAY.w, 0.05, (Math.random() - 0.5) * TRAY.d, { n: 1, speed: 0.3, up: 2.5, color: Math.random() < 0.5 ? 0xff7a1a : 0xffc83d, size: 0.35, life: 1.6, grav: 0.6 });
        }
        this.aimRing.material.opacity = Math.max(0, this.aimRing.material.opacity - dt * 1.6);
        this.aimRing.scale.multiplyScalar(1 + dt * 1.2);
        this.sparks.update(dt);

        // camera, with a little shake on a big hand
        this.shake = Math.max(0, this.shake - dt);
        if (this.camDir) {
            this.camera.position.copy(this.camDir).multiplyScalar(this.camDist);
            if (this.shake > 0 && !this.calm) {
                const s = this.shake * 0.25;
                this.camera.position.x += (Math.random() - 0.5) * s;
                this.camera.position.y += (Math.random() - 0.5) * s;
            }
            this.camera.lookAt(0, 0, 0);
        }
        this.renderer.render(this.scene, this.camera);

        // floating numbers follow the dice they came from
        for (let i = this.pops.length - 1; i >= 0; i--) {
            const p = this.pops[i];
            p.t += dt;
            if (p.t >= p.life) { p.el.remove(); this.pops.splice(i, 1); continue; }
            const s = this.project(p.x, p.y + p.t * 1.1, p.z);
            const k = p.t / p.life;
            p.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%) scale(${(k < 0.12 ? 0.6 + k * 3.3 : 1).toFixed(3)})`;
            p.el.style.opacity = k > 0.7 ? ((1 - k) / 0.3).toFixed(3) : '1';
        }
    }

    info() { return { tray: this.trayId, dice: this.meshes.size, portrait: !!this.portrait, pops: this.pops.length, calls: this.renderer.info.render.calls }; }
}
