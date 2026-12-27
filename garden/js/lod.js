// Leaves out what is too small to see. The garden has several hundred little
// meshes (a rod's reel, a bucket's handles, a lamp on a ship across the island)
// and each costs a draw call, twice with its shadow, however far off it is.
// Every so often this looks at them and takes the ones that would cover a couple
// of pixels off the camera's layer, a batch at a time.
//
// It uses layers and not `visible`, which belongs to whatever owns the mesh, and
// a layer does not reach a mesh's children, so nothing big vanishes with a part.

import * as THREE from 'three';

const MAX_R = 0.9;         // meshes with a radius above this (m) are never dropped
const FAR = 260;           // drop beyond this many radii (about 2 px on a 1080p screen)
const MIN_D = 24;          // and never nearer than this
const PER_FRAME = 160;

export class DetailCull {
    constructor(scene) {
        this.items = [];
        const s = new THREE.Vector3();
        scene.updateMatrixWorld(true);
        scene.traverse((o) => {
            if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled || o.layers.mask !== 1 || !o.geometry?.attributes.position) return;
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            const b = o.geometry.boundingSphere;
            o.getWorldScale(s);
            const r = b.radius * Math.max(s.x, s.y, s.z);
            if (r > 0 && r < MAX_R) this.items.push({ o, d2: Math.max(MIN_D, r * FAR + r) ** 2, off: false });
        });
        this.i = 0;
        this.dropped = 0;
    }

    update(cam) {
        const { items } = this;
        for (let k = Math.min(PER_FRAME, items.length); k > 0; k--) {
            const it = items[this.i];
            this.i = (this.i + 1) % items.length;
            const e = it.o.matrixWorld.elements;
            const d2 = (e[12] - cam.x) ** 2 + (e[13] - cam.y) ** 2 + (e[14] - cam.z) ** 2;
            const off = d2 > it.d2;
            if (off === it.off) continue;
            it.off = off;
            this.dropped += off ? 1 : -1;
            if (off) it.o.layers.disable(0);
            else it.o.layers.enable(0);
        }
    }

    /** Put everything back (another camera is about to look at the garden). */
    reset() {
        if (!this.dropped) return;
        this.dropped = 0;
        for (const it of this.items) if (it.off) it.o.layers.enable(0), (it.off = false);
    }
}
