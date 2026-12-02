// Models: the Meshy figurines when they load, hand-built stand-ins when they don't. The game never waits on the
// network: make(kind) returns whichever is ready. Every model is fitted to stand on y = 0, centred, facing +z.
//
// The Hollowed look: every material gets a `uHollow` uniform (0 = full colour, 1 = ash grey with a violet rim).
// Foes are drawn at 1 and flow back to 0 when they are restored.

import * as THREE from 'three';

/** Target height in world units (a person is about 1.8) and a quarter-turn fix for models that came back sideways. */
export const FIT = {
    corwen: { h: 1.9 }, pell: { h: 1.75 }, marisol: { h: 1.8 }, ilo: { h: 1.85 }, kestrel: { h: 1.75 },
    vaskhar: { h: 2.3 }, thrall: { h: 1.85 }, hound: { h: 1.1 }, bird: { h: 0.9 }, scarecrow: { h: 1.9 },
    bull: { h: 1.7 }, toad: { h: 1.2 }, wraith: { h: 2.0 }, eel: { h: 2.2 }, troll: { h: 2.5 }, wisp: { h: 1.5 },
    bell: { h: 2.6 }, stag: { h: 2.1 }, moth: { h: 1.0 }, golem: { h: 2.3 }, wyrm: { h: 2.8 }, crab: { h: 1.1 },
    leviathan: { h: 3.0 },
};
export const MODEL_KINDS = Object.keys(FIT);

// ---------------------------------------------------------------- the Hollowed shader patch
function hollowify(mat) {
    if (mat.userData.hollow) return mat;
    const u = { value: 0 };
    mat.userData.hollow = u;
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uHollow = u;
        sh.fragmentShader = 'uniform float uHollow;\n' + sh.fragmentShader.replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>
            {
                float g = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
                vec3 ash = vec3(g * 0.78 + 0.05) * vec3(0.92, 0.9, 1.0);
                // a faint violet glow where the surface turns away from the eye
                vec3 n = normalize(vNormal);
                float rim = 1.0 - clamp(abs(n.z), 0.0, 1.0);
                ash += vec3(0.32, 0.22, 0.5) * rim * rim * 0.7;
                gl_FragColor.rgb = mix(gl_FragColor.rgb, ash, clamp(uHollow, 0.0, 1.0));
            }`);
    };
    mat.customProgramCacheKey = () => 'hollow';
    return mat;
}

/** Set how Hollowed an object is, 0..1. Only works on a copy made with { hollow } or { own: true }. */
export function setHollow(obj, v) {
    obj.traverse((o) => {
        if (!o.isMesh) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) if (m.userData.hollow) m.userData.hollow.value = v;
    });
}

/** Tint a copy (multiplies the texture), for colour variants that share a model. */
export function setTint(obj, hex) {
    const c = new THREE.Color(hex);
    obj.traverse((o) => { if (o.isMesh && o.material.color) o.material.color.copy(c); });
}

/** Flash a copy toward white (hit) or a colour; amount 0..1. */
export function setFlash(obj, amount, hex = 0xffffff) {
    obj.traverse((o) => {
        if (!o.isMesh || !o.material.emissive) return;
        o.material.emissive.setHex(hex);
        o.material.emissiveIntensity = amount;
    });
}

// ---------------------------------------------------------------- stand-ins (feet at y = 0, facing +z)
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
function part(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    return m;
}
const SPH = new THREE.SphereGeometry(0.5, 14, 10);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const CONE = new THREE.ConeGeometry(0.5, 1, 12);
const BOX = new THREE.BoxGeometry(1, 1, 1);

const PERSON = {
    corwen: [0x2c3a6a, 0xd8c8b0, 0xdedede], pell: [0xd9a63a, 0xe8c0a0, 0xc8a060], marisol: [0x2f7d8a, 0xc89070, 0x222222],
    ilo: [0xcbb894, 0x6a4a34, 0x999999], kestrel: [0x5a2a4a, 0xf0d0c0, 0x7a3a2a], vaskhar: [0x5a5560, 0x9a9aa0, 0x222222],
    thrall: [0x777a80, 0xb0a090, 0x555555], scarecrow: [0x4a6a3a, 0xd8c090, 0xc8a040], troll: [0x6a8a5a, 0x7a9a6a, 0x445533],
    wraith: [0x3a4a6a, 0xcfd8e8, 0x222233], wisp: [0x9fffb0, 0xeaffea, 0xffffff],
};
function person(k) {
    const [body, skin, hair] = PERSON[k];
    const g = new THREE.Group();
    const big = k === 'troll' ? 1.3 : 1;
    g.add(part(CONE, body, 0, 0.55, 0, 0.75 * big, 1.1, 0.6 * big));          // robe / body
    g.add(part(CYL, body, 0, 1.15, 0, 0.42 * big, 0.5, 0.32 * big));
    g.add(part(SPH, skin, 0, 1.55, 0, 0.36 * big, 0.4, 0.36 * big));          // head
    g.add(part(SPH, hair, 0, 1.66, -0.04, 0.38 * big, 0.26, 0.38 * big));
    if (k === 'corwen' || k === 'ilo') g.add(part(CYL, 0xd8d0b0, 0.38, 0.95, 0.05, 0.05, 1.9, 0.05)); // staff
    if (k === 'corwen') g.add(part(CONE, hair, 0, 1.36, 0.14, 0.22, 0.32, 0.12));                        // beard
    if (k === 'pell') g.add(part(BOX, 0xcccccc, 0.4, 1.0, 0.1, 0.06, 1.1, 0.12));                        // sword
    if (k === 'marisol') g.add(part(CYL, 0x777777, 0.38, 1.1, 0.05, 0.04, 2.2, 0.04));                   // harpoon
    if (k === 'kestrel') g.add(part(new THREE.TorusGeometry(0.5, 0.03, 6, 16, Math.PI), 0x5a3a20, 0.4, 1.05, 0.05, 1, 1.3, 1)).rotation.z = Math.PI / 2;
    if (k === 'vaskhar') for (let i = 0; i < 5; i++) g.add(part(CONE, 0x111111, Math.cos(i * 1.25) * 0.18, 1.86, Math.sin(i * 1.25) * 0.18, 0.06, 0.22, 0.06));
    if (k === 'thrall') g.add(part(CYL, 0x8a7a66, 0.42, 1.1, 0.1, 0.04, 2.0, 0.04));
    if (k === 'wisp') { g.children.forEach((c) => c.material.emissive?.setHex(0x55aa66)); g.scale.setScalar(0.8); }
    return g;
}
function quad(color, { len = 1.2, h = 0.9, horns = false, antlers = false } = {}) {
    const g = new THREE.Group();
    g.add(part(SPH, color, 0, h * 0.62, 0, 0.7, 0.6, len));
    for (const [x, z] of [[-0.2, 0.35], [0.2, 0.35], [-0.2, -0.35], [0.2, -0.35]]) g.add(part(CYL, color, x, h * 0.25, z * len, 0.12, h * 0.5, 0.12));
    g.add(part(SPH, color, 0, h * 0.85, len * 0.55, 0.42, 0.4, 0.5));
    if (horns) { g.add(part(CONE, 0xeeeedd, -0.25, h * 1.05, len * 0.55, 0.1, 0.4, 0.1)); g.add(part(CONE, 0xeeeedd, 0.25, h * 1.05, len * 0.55, 0.1, 0.4, 0.1)); }
    if (antlers) for (const s of [-1, 1]) g.add(part(CYL, 0x8a6a4a, s * 0.22, h * 1.25, len * 0.5, 0.04, 0.8, 0.04)).rotation.z = s * 0.5;
    return g;
}
function serpent(color, n = 7, r = 0.3) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        g.add(part(SPH, color, Math.sin(t * 4) * 0.4, 0.3 + t * 2, -0.3 + t * 0.4, r * (1.4 - t * 0.6) * 2, r * 2, r * 2));
    }
    g.add(part(CONE, 0xffffff, 0, 2.5, 0.3, 0.2, 0.3, 0.2));
    return g;
}
function flyer(color, span = 1.6) {
    const g = new THREE.Group();
    g.add(part(SPH, color, 0, 0.6, 0, 0.35, 0.35, 0.6));
    g.add(part(BOX, color, -span / 2, 0.65, 0, span * 0.8, 0.04, 0.5));
    g.add(part(BOX, color, span / 2, 0.65, 0, span * 0.8, 0.04, 0.5));
    return g;
}
const BUILD = {
    hound: () => quad(0x6a5040, { len: 1.1, h: 0.8 }), bull: () => quad(0x6a4a30, { len: 1.5, h: 1.2, horns: true }),
    stag: () => quad(0x9a5a30, { len: 1.3, h: 1.3, antlers: true }), toad: () => { const g = new THREE.Group(); g.add(part(SPH, 0x6a7a40, 0, 0.5, 0, 1.3, 0.9, 1.2)); g.add(part(SPH, 0xffcc44, -0.3, 0.95, 0.4, 0.2, 0.2, 0.2), part(SPH, 0xffcc44, 0.3, 0.95, 0.4, 0.2, 0.2, 0.2)); return g; },
    bird: () => flyer(0x222228, 1.6), moth: () => flyer(0xb8e8b0, 1.8),
    eel: () => serpent(0x8a9a80), wyrm: () => serpent(0xf0f4ff, 9, 0.4), leviathan: () => serpent(0x4a6a7a, 9, 0.5),
    bell: () => { const g = new THREE.Group(); g.add(part(CYL, 0x6a4a2a, -1, 1.3, 0, 0.15, 2.6, 0.15), part(CYL, 0x6a4a2a, 1, 1.3, 0, 0.15, 2.6, 0.15), part(BOX, 0x6a4a2a, 0, 2.6, 0, 2.3, 0.2, 0.2)); g.add(part(new THREE.CylinderGeometry(0.35, 0.7, 1.2, 16), 0xb08a4a, 0, 1.8, 0)); return g; },
    golem: () => { const g = new THREE.Group(); g.add(part(BOX, 0x9ac8e8, 0, 1.2, 0, 1.2, 1.2, 0.8), part(BOX, 0x9ac8e8, 0, 2.0, 0, 0.6, 0.5, 0.5), part(BOX, 0x8ab8d8, -0.85, 1.0, 0, 0.45, 1.2, 0.45), part(BOX, 0x8ab8d8, 0.85, 1.0, 0, 0.45, 1.2, 0.45), part(BOX, 0x7aa8c8, -0.3, 0.3, 0, 0.45, 0.6, 0.45), part(BOX, 0x7aa8c8, 0.3, 0.3, 0, 0.45, 0.6, 0.45)); return g; },
    crab: () => { const g = new THREE.Group(); g.add(part(SPH, 0xc84a2a, 0, 0.5, 0, 1.4, 0.6, 1.0), part(SPH, 0xd85a3a, -0.8, 0.7, 0.5, 0.4, 0.3, 0.5), part(SPH, 0xd85a3a, 0.8, 0.7, 0.5, 0.4, 0.3, 0.5)); return g; },
};
for (const k of Object.keys(PERSON)) BUILD[k] = () => person(k);

function standIn(kind) {
    const g = (BUILD[kind] || BUILD.thrall)();
    return fitGroup(g, FIT[kind] || { h: 1.8 });
}

function fitGroup(obj, spec) {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(obj);
    inner.rotation.y = spec.face || 0;
    root.add(inner);
    root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    inner.scale.setScalar(spec.h / Math.max(0.001, size.y));
    root.updateMatrixWorld(true);
    const bb2 = new THREE.Box3().setFromObject(root);
    const c = bb2.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -bb2.min.y, -c.z);
    root.updateMatrixWorld(true);
    const s2 = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    root.userData.size = { w: s2.x, h: s2.y, d: s2.z };
    return root;
}

// ---------------------------------------------------------------- the loader
export class Models {
    constructor() {
        this.glb = {};
        this.state = { loaded: 0, failed: 0, total: 0, done: false };
    }

    /** Load every GLB; resolves when each has loaded or failed. Never throws. */
    async load(base = 'assets/models/', kinds = MODEL_KINDS) {
        let GLTFLoader;
        try { ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')); } catch { this.state.failed = kinds.length; this.state.done = true; return this.state; }
        const loader = new GLTFLoader();
        this.state.total = kinds.length;
        await Promise.all(kinds.map((k) => new Promise((res) => {
            const timer = setTimeout(() => { this.state.failed++; res(); }, 30000);
            loader.load(base + k + '.glb', (gltf) => {
                clearTimeout(timer);
                try {
                    gltf.scene.traverse((o) => {
                        if (!o.isMesh) return;
                        o.castShadow = true;
                        const m = o.material;
                        if (m) { m.roughness = 0.85; m.metalness = 0; m.side = THREE.FrontSide; if (m.map) m.map.anisotropy = 4; }
                    });
                    this.glb[k] = fitGroup(gltf.scene, FIT[k]);
                    this.state.loaded++;
                } catch (e) { console.warn('[models]', k, e); this.state.failed++; }
                res();
            }, undefined, () => { clearTimeout(timer); this.state.failed++; res(); });
        })));
        this.state.done = true;
        return this.state;
    }

    has(kind) { return !!this.glb[kind]; }

    /**
     * A fresh copy. `own` clones materials (needed for tint, flash or hollow on this copy alone);
     * `hollow` (0..1) implies own and patches the shader.
     */
    make(kind, { own = false, hollow = null, tint = null } = {}) {
        const src = this.glb[kind];
        const obj = src ? src.clone(true) : standIn(kind);
        obj.userData.size = (src || obj).userData.size;
        obj.userData.kind = kind;
        if (own || hollow !== null || tint !== null) {
            obj.traverse((o) => {
                if (!o.isMesh) return;
                o.castShadow = true;
                o.material = hollowify(o.material.clone());
            });
            if (tint !== null) setTint(obj, tint);
            if (hollow !== null) setHollow(obj, hollow);
        }
        return obj;
    }
}
