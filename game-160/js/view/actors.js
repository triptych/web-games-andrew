// Characters and props from Meshy models (assets/models/*.glb), each with a stand-in made of primitives that shows
// at once and stays if the model can't load. The models are static: walking is a bob and a sway, done here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as K from './look.js';

/** Height in world units, and the stand-in's colours [body, head, hat]. */
export const CAST = {
    apprentice: { h: 1.7, c: [0x4a7a3a, 0xf0c8a0, 0x7a5a3a], rig: true },
    orrin: { h: 1.95, c: [0x2a3a7a, 0xf0d0b0, 0x2a3a7a], rig: true },
    puck: { h: 0.55, c: [0xa07848, 0xc89868, null] },
    elowen: { h: 1.95, c: [0x5a8a3a, 0xb89a6a, null], rig: true },
    pip: { h: 0.95, c: [0x3a5a9a, 0xf0c8a0, 0xd83a2a], rig: true },
    sylas: { h: 1.9, c: [0x3a6a3a, 0xf0d0b0, null], rig: true },
    grubnik: { h: 1.15, c: [0x8a5a3a, 0x8ac84a, null], rig: true },
    nerissa: { h: 1.75, c: [0x4a8a8a, 0xf0d8c0, null], rig: true },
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
            s.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(s, true), size = new THREE.Vector3(), c = new THREE.Vector3();
            box.getSize(size); box.getCenter(c);
            const k = CAST[name].h / (size.y || 1);
            const p0 = s.position.clone();    // scaling about the root's own position: measure from it
            s.scale.multiplyScalar(k);
            s.position.set(-(c.x - p0.x) * k, -(box.min.y - p0.y) * k, -(c.z - p0.z) * k);
            const g = new THREE.Group(); g.add(s);
            return g;
        }).catch((err) => { console.warn('[models]', name, err?.message || err); return null; });
    }
    return cache[name];
}

const clipCache = {};
/** The rigged cast's clips (Meshy armature-only GLBs, bound by bone name): { idle, walk, run }, each a clip or null. */
export function loadClips(name) {
    if (!CAST[name]?.rig) return Promise.resolve(null);
    clipCache[name] ||= Promise.all(['idle', 'walk', 'run'].map((k) => loader.loadAsync(`assets/models/${name}-${k}.glb`)
        .then((g) => pinHips(g.animations[0] || null)).catch(() => null)))
        .then(([idle, walk, run]) => (idle || walk ? { idle, walk, run } : null));
    return clipCache[name];
}
/** The game moves characters; a clip may only bob them. Hold the Hips' x and z at their first frame. */
function pinHips(clip) {
    if (!clip) return null;
    for (const t of clip.tracks) {
        if (!/(^|\.|\/)Hips\.position$/.test(t.name)) continue;
        const v = t.values;
        for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
    }
    return clip;
}

/** An actor: a group you move. A rigged model plays idle / walk / run clips; anything else (a stand-in, the owl,
 *  the animals, the devices) bobs when walking. */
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
        this.mixer = null;
        this.acts = null;       // { idle, walk, run }: AnimationActions
        this.w = { idle: 1, walk: 0, run: 0 };
        Promise.all([loadModel(name), loadClips(name)]).then(([m, clips]) => {
            if (!m) return;
            const inst = CAST[name].rig ? cloneSkinned(m) : m.clone(true);
            inst.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; if (o.isSkinnedMesh) o.frustumCulled = false; } });
            this.body.remove(this.stand);
            this.body.add(inst);
            this.loaded = true;
            if (clips) {
                this.mixer = new THREE.AnimationMixer(inst);
                this.acts = {};
                for (const k of ['idle', 'walk', 'run']) {
                    const clip = clips[k] || clips.walk || clips.idle;
                    const a = this.mixer.clipAction(clip);
                    a.setEffectiveWeight(this.w[k]);
                    a.time = Math.random() * clip.duration;     // a crowd shouldn't breathe in step
                    a.play();
                    this.acts[k] = a;
                }
            }
        });
    }
    get animated() { return !!this.mixer; }
    /** Place at (x, y, z) facing `face` (radians, 0 = +z). walking 0..1; speed (units/s) picks walk or run. */
    pose(x, y, z, face, walking, dt, speed = 0) {
        this.group.position.set(x, y, z);
        let d = face - this.face;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.face += d * Math.min(1, dt * 12);
        this.group.rotation.y = this.face;
        if (this.mixer) {
            const run = walking && speed > 7 ? 1 : 0;
            const target = { idle: walking ? 0 : 1, walk: walking ? 1 - run : 0, run };
            const k = Math.min(1, dt * 8);
            for (const n of ['idle', 'walk', 'run']) {
                this.w[n] += (target[n] - this.w[n]) * k;
                this.acts[n].setEffectiveWeight(this.w[n]);
            }
            // a short character takes quicker steps to keep up with the same walking speed
            const stride = Math.max(0.8, Math.min(1.8, 1.7 / CAST[this.name].h));
            this.acts.walk.timeScale = stride;
            this.acts.run.timeScale = stride;
            this.mixer.update(Math.min(dt, 0.1));
            this.body.position.y = 0; this.body.rotation.set(0, 0, 0);
            return;
        }
        this.phase += dt * (walking ? 10 : 2);
        const bob = walking ? Math.abs(Math.sin(this.phase)) * 0.09 : Math.sin(this.phase) * 0.012;
        this.body.position.y = bob;
        this.body.rotation.z = walking ? Math.sin(this.phase) * 0.06 : 0;
        this.body.rotation.x = walking ? 0.06 : 0;
    }
}
