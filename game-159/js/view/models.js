// Models: the Meshy-generated glTF pieces when they load, hand-built neon stand-ins when they don't. The game never waits
// on the network: make(kind) returns whichever is ready. Every model is fitted to stand on y = 0, centred on x/z,
// and faces -z (up the screen), the way the ship and towers shoot.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** w = the footprint (x/z) the piece may fill, in cells; ry = the quarter-turn a model came back with. */
export const FIT = {
    ship: { w: 1.7, ry: Math.PI / 2 }, head: { w: 1.55, ry: Math.PI }, body: { w: 1.25, ry: 0, em: 0x1fe08a }, mushroom: { w: 1.0, ry: 0, h: 1.15 },
    flea: { w: 1.3, ry: Math.PI / 2 }, spider: { w: 2.1, ry: Math.PI }, scorpion: { w: 1.8, ry: Math.PI },
    't-blaster': { w: 1.9, ry: Math.PI, h: 1.8 }, 't-rail': { w: 1.9, ry: 0, h: 2.3 }, 't-scatter': { w: 1.9, ry: -Math.PI / 2, h: 1.7 },
    't-cryo': { w: 1.8, ry: 0, h: 2.0 }, 't-arc': { w: 1.8, ry: 0, h: 2.4 }, 't-mortar': { w: 1.9, ry: -Math.PI / 2, h: 1.7 },
};
export const MODEL_KINDS = Object.keys(FIT);
const NEON = { cyan: 0x26f6ff, magenta: 0xff3fd0, yellow: 0xffd23a, violet: 0xa070ff, orange: 0xff8c3a, green: 0x5dff8f, ice: 0x9fe8ff };

function neon(color, em = 0.9, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: em, metalness: 0.3, roughness: 0.4, ...extra });
}
function glowify(mat) {
    if (mat.map) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0.32; }
    else { mat.emissive = mat.color.clone(); mat.emissiveIntensity = 0.4; }
    mat.metalness = Math.min(mat.metalness ?? 0, 0.55);
    mat.roughness = Math.max(mat.roughness ?? 0.6, 0.35);
    mat.userData.baseEm = mat.emissiveIntensity;
    return mat;
}

/** Flash a clone toward white: amount 0..1. Only works on a copy made with own = true. */
export function setFlash(obj, amount) {
    obj.traverse((o) => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m.userData.baseEm !== undefined) m.emissiveIntensity = m.userData.baseEm + amount * 1.6;
    });
}
/** Freeze-blue tint for a slowed pest, 0..1. */
export function setChill(obj, amount) {
    obj.traverse((o) => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m.userData.ownColor) m.color.copy(m.userData.ownColor).lerp(new THREE.Color(0x66ccff), amount * 0.6);
    });
}

// ------------------------------------------------------------------------------------------------ stand-ins

function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 12) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); return m; }
function sph(r, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); m.position.set(x, y, z); return m; }

function standIn(kind) {
    const g = new THREE.Group();
    const dark = neon(0x1a1030, 0.15, { metalness: 0.7, roughness: 0.3 });
    switch (kind) {
        case 'ship': {
            const hull = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 4), neon(NEON.cyan, 0.7)); hull.rotation.x = -Math.PI / 2; hull.rotation.z = Math.PI / 4; hull.position.y = 0.25; g.add(hull);
            g.add(box(1.2, 0.08, 0.36, neon(NEON.magenta, 0.9), 0, 0.2, 0.25)); g.add(sph(0.14, neon(NEON.yellow, 1.4), 0, 0.42, 0.05)); break;
        }
        case 'head': g.add(sph(0.5, neon(NEON.magenta, 0.8), 0, 0.5, 0)); g.add(sph(0.12, neon(NEON.yellow, 1.6), -0.2, 0.62, -0.38)); g.add(sph(0.12, neon(NEON.yellow, 1.6), 0.2, 0.62, -0.38)); g.add(cyl(0.04, 0.04, 0.5, neon(NEON.cyan, 1), -0.2, 1.0, -0.2)); g.add(cyl(0.04, 0.04, 0.5, neon(NEON.cyan, 1), 0.2, 1.0, -0.2)); break;
        case 'body': g.add(sph(0.44, neon(NEON.green, 0.7), 0, 0.46, 0)); g.add(box(0.9, 0.06, 0.2, neon(NEON.cyan, 0.9), 0, 0.46, 0)); break;
        case 'mushroom': g.add(cyl(0.12, 0.16, 0.4, neon(0xf5e8ff, 0.4), 0, 0.2, 0)); { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), neon(NEON.orange, 0.7)); cap.position.y = 0.38; g.add(cap); } g.add(sph(0.07, neon(0xffffff, 1.2), 0.15, 0.7, 0.1)); break;
        case 'flea': g.add(sph(0.32, neon(NEON.yellow, 0.8), 0, 0.45, 0)); g.add(cyl(0.02, 0.02, 0.5, neon(NEON.orange, 0.8), 0, 0.12, 0)); g.add(box(0.7, 0.04, 0.2, neon(NEON.cyan, 0.9), 0, 0.5, 0)); break;
        case 'spider': g.add(sph(0.4, neon(NEON.violet, 0.8), 0, 0.5, 0)); for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const l = box(0.7, 0.05, 0.05, neon(NEON.magenta, 0.9), sx * 0.55, 0.3, (i - 1.5) * 0.28); l.rotation.z = sx * 0.5; g.add(l); } g.add(sph(0.09, neon(0xff3030, 1.6), -0.14, 0.62, -0.34)); g.add(sph(0.09, neon(0xff3030, 1.6), 0.14, 0.62, -0.34)); break;
        case 'scorpion': g.add(box(0.5, 0.3, 0.9, neon(NEON.orange, 0.7), 0, 0.3, 0)); g.add(cyl(0.06, 0.06, 0.8, neon(NEON.magenta, 0.9), 0, 0.7, 0.4)); g.add(sph(0.12, neon(0xff3030, 1.6), 0, 1.05, 0.2)); g.add(box(0.9, 0.08, 0.12, neon(NEON.yellow, 0.9), 0, 0.3, -0.5)); break;
        default: {                                                    // towers: a base, a body and a coloured barrel
            const col = { 't-blaster': NEON.cyan, 't-rail': NEON.yellow, 't-scatter': NEON.magenta, 't-cryo': NEON.ice, 't-arc': NEON.violet, 't-mortar': NEON.orange }[kind] ?? NEON.cyan;
            g.add(cyl(0.7, 0.8, 0.25, dark, 0, 0.12, 0, 8)); g.add(cyl(0.4, 0.5, 0.5, neon(col, 0.5), 0, 0.5, 0, 8));
            const barrel = cyl(0.1, 0.12, 0.9, neon(col, 1.2), 0, 0.85, -0.35, 8); barrel.rotation.x = Math.PI / 2 - 0.3; g.add(barrel);
            g.add(sph(0.18, neon(0xffffff, 1.2), 0, 0.85, 0));
        }
    }
    return g;
}

// ------------------------------------------------------------------------------------------------ the library

export class Models {
    constructor() { this.src = new Map(); this.failed = []; }

    /** Loads every GLB it can; whatever fails stays a stand-in. Resolves when all have either arrived or failed. */
    async load(base = 'assets/models/', onProgress) {
        const loader = new GLTFLoader();
        let done = 0;
        await Promise.all(MODEL_KINDS.map(async (k) => {
            try {
                const gltf = await loader.loadAsync(`${base}${k}.glb`);
                const f = this._fit(gltf.scene, FIT[k]); f.userData.em = FIT[k].em; this.src.set(k, f);
            } catch (err) { this.failed.push(k); }
            onProgress?.(++done / MODEL_KINDS.length);
        }));
        return this;
    }

    has(kind) { return this.src.has(kind); }

    _fit(scene, fit) {
        const wrap = new THREE.Group();
        const inner = scene;
        inner.rotation.y = fit.ry || 0;
        wrap.add(inner);
        wrap.updateMatrixWorld(true);
        const box3 = new THREE.Box3().setFromObject(wrap);
        const size = box3.getSize(new THREE.Vector3()), c = box3.getCenter(new THREE.Vector3());
        const k = Math.min(fit.w / Math.max(size.x, size.z, 1e-6), (fit.h ?? 99) / Math.max(size.y, 1e-6));
        wrap.scale.setScalar(k);
        wrap.position.set(-c.x * k, -box3.min.y * k, -c.z * k);
        const holder = new THREE.Group(); holder.add(wrap);
        return holder;
    }

    /** A fresh copy. own = true clones the materials, so flash/chill on one copy never touches the others. */
    make(kind, { own = true } = {}) {
        const src = this.src.get(kind);
        if (!src) { const s = standIn(kind); s.traverse((o) => { if (o.isMesh) { o.material.userData.baseEm = o.material.emissiveIntensity; o.material.userData.ownColor = o.material.color.clone(); } }); return s; }
        const o = src.clone(true);
        o.traverse((m) => {
            if (!m.isMesh) return;
            m.material = glowify(own ? m.material.clone() : m.material);
            if (src.userData.em) { m.material.emissiveMap = null; m.material.emissive = new THREE.Color(src.userData.em); m.material.emissiveIntensity = 0.55; m.material.userData.baseEm = 0.55; }
            m.material.userData.ownColor = m.material.color.clone();
            m.frustumCulled = false;
        });
        return o;
    }

    /** One InstancedMesh for a swarm of the same piece (the body segments, the mushrooms). */
    instanced(kind, max) {
        const proto = this.make(kind, { own: false });
        proto.updateMatrixWorld(true);
        let mesh = null;
        proto.traverse((m) => { if (m.isMesh && !mesh) mesh = m; });
        const out = [];
        proto.traverse((m) => {
            if (!m.isMesh) return;
            const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
            const im = new THREE.InstancedMesh(g, m.material, max);
            im.count = 0; im.frustumCulled = false;
            im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            out.push(im);
        });
        return out;
    }
}
