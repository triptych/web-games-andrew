// The Meshy models (assets/models/*.glb), each prepared once and cloned per use. Until a model has
// loaded (or if it never does), a primitive stand-in of the same size and colour is shown, so
// the game is playable from the first frame and offline-without-assets.
//
// Meshy exports Y-up, centred on the origin, about one unit across. prepare() fits each to its
// length in metres, stands it on y = 0, and turns its front to face −Z (the sim's yaw 0).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** len: largest dimension in metres; yaw: extra turn so the model's front faces −Z. */
export const MODELS = {
    skitter: { len: 1.3, yaw: Math.PI, color: 0x8a6f52 },
    spitter: { len: 1.7, yaw: Math.PI, color: 0x6f9a62 },
    brute: { len: 3.2, yaw: Math.PI, color: 0x4a4a52 },
    ray: { len: 2.6, yaw: Math.PI, color: 0x5d7fa8 },
    raider: { len: 1.85, yaw: Math.PI, color: 0x7a5a48 },
    heavy: { len: 2.15, yaw: Math.PI, color: 0x5a4a40 },
    sable: { len: 1.95, yaw: Math.PI, color: 0x8a3a2a },
    survivor: { len: 1.7, yaw: Math.PI, color: 0xc8b8a0 },
    pod: { len: 2.6, yaw: 0, color: 0xdedede },
    dropship: { len: 9, yaw: Math.PI, color: 0xb8bcc4 },
    tempest: { len: 1.6, yaw: 0, color: 0x7a8a9a },
    lantern: { len: 14, yaw: Math.PI / 2, color: 0xe8e8ea },
};

const ready = {};                  // name → prepared Object3D (template)
const waiting = {};                // name → [callbacks]
let loader = null;

export function loadModels(base = 'assets/models/') {
    loader = loader || new GLTFLoader();
    const jobs = Object.keys(MODELS).map((name) => new Promise((res) => {
        loader.load(base + name + '.glb', (gltf) => {
            ready[name] = prepare(name, gltf.scene);
            for (const cb of waiting[name] || []) cb(ready[name]);
            waiting[name] = [];
            res(true);
        }, undefined, () => res(false));
    }));
    return Promise.all(jobs);
}
export const modelReady = (name) => !!ready[name];

function prepare(name, root) {
    const M = MODELS[name];
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const s = M.len / Math.max(size.x, size.y, size.z);
    root.traverse((o) => {
        if (!o.isMesh) return;
        const old = o.material;
        const map = old.map || null;
        if (map) { map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter; }
        o.material = new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : M.color });
        old.dispose?.();
    });
    const centre = box.getCenter(new THREE.Vector3());
    const inner = new THREE.Group();
    root.position.set(-centre.x, -box.min.y, -centre.z);
    inner.add(root);
    inner.scale.setScalar(s);
    inner.rotation.y = M.yaw;
    const outer = new THREE.Group();
    outer.add(inner);
    outer.userData.height = size.y * s;
    return outer;
}

function standIn(name) {
    const M = MODELS[name];
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: M.color });
    let mesh;
    if (['raider', 'heavy', 'sable', 'survivor'].includes(name)) {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(M.len * 0.18, M.len * 0.2, M.len, 8), mat);
        mesh.position.y = M.len / 2;
    } else if (name === 'ray') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(M.len / 2, 0.3, 4), mat);
        mesh.rotation.x = Math.PI / 2; mesh.position.y = 0.2;
    } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(M.len * 0.6, M.len * 0.45, M.len), mat);
        mesh.position.y = M.len * 0.225;
    }
    g.add(mesh);
    return g;
}

/**
 * A placed model. Shows the stand-in until the GLB is ready, then swaps.
 * own materials (cloned) so it can flash and fade on its own.
 */
export class Prop {
    constructor(name, { ownMaterials = true } = {}) {
        this.name = name;
        this.root = new THREE.Group();
        this.body = null;
        this.mats = [];
        this.own = ownMaterials;
        this.flashT = 0; this.tint = null;
        this.set(ready[name] ? this.clone(ready[name]) : standIn(name));
        if (!ready[name]) (waiting[name] ||= []).push((tpl) => { if (!this.disposed) this.set(this.clone(tpl)); });
    }
    clone(tpl) {
        const c = tpl.clone(true);
        return c;
    }
    set(obj) {
        if (this.body) this.root.remove(this.body);
        this.body = obj;
        this.mats = [];
        obj.traverse((o) => {
            if (!o.isMesh) return;
            if (this.own) o.material = o.material.clone();
            this.mats.push(o.material);
        });
        this.root.add(obj);
    }
    /** Emissive flash (hit) or a steady glow (windup). */
    glow(color, amount) {
        for (const m of this.mats) { m.emissive?.setHex(color); if (m.emissive) m.emissiveIntensity = amount; }
    }
    fade(a) {
        for (const m of this.mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; }
    }
    dispose() {
        this.disposed = true;
        if (this.own) for (const m of this.mats) m.dispose();
        this.root.parent?.remove(this.root);
    }
}
