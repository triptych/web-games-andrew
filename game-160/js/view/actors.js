// Characters and props from Meshy models (assets/models/*.glb), each with a stand-in made of primitives that shows
// at once and stays if the model can't load. The models are static: walking is a bob and a sway, done here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as K from './look.js';

/** Height in world units, and the stand-in's colours [body, head, hat]. */
export const CAST = {
    apprentice: { h: 1.7, c: [0x4a7a3a, 0xf0c8a0, 0x7a5a3a] },
    orrin: { h: 1.95, c: [0x2a3a7a, 0xf0d0b0, 0x2a3a7a] },
    puck: { h: 0.55, c: [0xa07848, 0xc89868, null] },
    elowen: { h: 1.95, c: [0x5a8a3a, 0xb89a6a, null] },
    pip: { h: 0.95, c: [0x3a5a9a, 0xf0c8a0, 0xd83a2a] },
    sylas: { h: 1.9, c: [0x3a6a3a, 0xf0d0b0, null] },
    grubnik: { h: 1.15, c: [0x8a5a3a, 0x8ac84a, null] },
    nerissa: { h: 1.75, c: [0x4a8a8a, 0xf0d8c0, null] },
    cauldron: { h: 1.35, c: [0x2a2a30, 0x6ae05a, null], prop: true },
    alembic: { h: 1.9, c: [0x8aa8b8, 0xc87a3a, null], prop: true },
    kiln: { h: 2.0, c: [0x9a9088, 0x5a3a22, null], prop: true },
    fox: { h: 0.7, c: [0xe07a30, 0xf0f0f0, null] },
    rabbit: { h: 0.55, c: [0x9a7a5a, 0xc8a888, null] },
    heron: { h: 1.4, c: [0x9aa0a8, 0xf0f0f0, null] },
};

function standIn(name) {
    const d = CAST[name], [body, head, hat] = d.c, h = d.h;
    if (d.prop) return K.merge([K.part(K.cyl(0.55, 0.7, h * 0.7, 10), body, { y: h * 0.35 }), K.part(K.sph(0.4), head, { y: h * 0.8 })]);
    const p = [
        K.part(K.cyl(h * 0.13, h * 0.2, h * 0.62, 8), body, { y: h * 0.31 }),
        K.part(K.sph(h * 0.13, 10, 8), head, { y: h * 0.74 }),
    ];
    if (hat) p.push(K.part(K.cone(h * 0.15, h * 0.3, 8), hat, { y: h * 0.95 }));
    return K.merge(p);
}

const loader = new GLTFLoader();
const cache = {};
/** Load a model once; resolves to a normalised scene (feet at y=0, centred, h tall) or null. */
export function loadModel(name) {
    if (!cache[name]) {
        cache[name] = loader.loadAsync(`assets/models/${name}.glb`).then((gltf) => {
            const s = gltf.scene;
            s.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material) { o.material.side = THREE.FrontSide; o.material.metalness = 0; o.material.roughness = Math.max(0.6, o.material.roughness ?? 1); } } });
            const box = new THREE.Box3().setFromObject(s), size = new THREE.Vector3(), c = new THREE.Vector3();
            box.getSize(size); box.getCenter(c);
            const k = CAST[name].h / (size.y || 1);
            s.scale.setScalar(k);
            s.position.set(-c.x * k, -box.min.y * k, -c.z * k);
            const g = new THREE.Group(); g.add(s);
            return g;
        }).catch((err) => { console.warn('[models]', name, err?.message || err); return null; });
    }
    return cache[name];
}

/** An actor: a group you move; the model (or its stand-in) inside it bobs when walking. */
export class Actor {
    constructor(name, { shadows = false } = {}) {
        this.name = name;
        this.group = new THREE.Group();
        this.body = new THREE.Group();
        this.group.add(this.body);
        this.stand = new THREE.Mesh(standIn(name), new THREE.MeshLambertMaterial({ vertexColors: true }));
        this.stand.castShadow = shadows;
        this.body.add(this.stand);
        this.phase = Math.random() * 6;
        this.face = 0;
        this.loaded = false;
        loadModel(name).then((m) => {
            if (!m) return;
            const inst = m.clone(true);
            inst.traverse((o) => { if (o.isMesh) o.castShadow = shadows; });
            this.body.remove(this.stand);
            this.body.add(inst);
            this.loaded = true;
        });
    }
    /** Place at (x, y, z) facing `face` (radians, 0 = +z); walking 0..1 animates. */
    pose(x, y, z, face, walking, dt) {
        this.group.position.set(x, y, z);
        let d = face - this.face;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.face += d * Math.min(1, dt * 12);
        this.group.rotation.y = this.face;
        this.phase += dt * (walking ? 10 : 2);
        const bob = walking ? Math.abs(Math.sin(this.phase)) * 0.09 : Math.sin(this.phase) * 0.012;
        this.body.position.y = bob;
        this.body.rotation.z = walking ? Math.sin(this.phase) * 0.06 : 0;
        this.body.rotation.x = walking ? 0.06 : 0;
    }
}
