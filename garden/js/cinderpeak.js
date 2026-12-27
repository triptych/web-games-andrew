// Cinderpeak as the garden sees it: the mountain out at sea, the cove at its
// foot, the walking world for the cove, and the picking for its few things to
// click (the cart, the dais). main.js owns the comings and goings.

import * as THREE from 'three';
import { Mountain } from './volcano.js';
import { buildCove } from './volcano-cove.js';
import { DAIS, PAD, VC, volcanoHeight, volcanoShore } from './volcano-data.js';
import { NavGrid } from './nav.js';

const CELL = 4;
const REACH = 0.5;        // the walker's own radius and a bit: how far outside a cell its colliders are looked up from
const TOP_H = 6;          // how high up the slopes round the cove you can scramble

/** Ground you can stand on: the shelf, the beach and the feet of the slopes, not the walls or the mountain. */
const footing = (x, z) => x > DAIS.x - 60 && x < DAIS.x + 60 && z > DAIS.z - 46 && z < PAD.z1 + 14 && volcanoHeight(x, z) < TOP_H;

export class Cinderpeak {
    /** @param {object} env { world, scene, sky, quality, water } */
    constructor(env) {
        const { world, scene, sky, quality, water } = env;
        this.sky = sky;
        this.mountain = new Mountain({ scene, sky, quality });
        scene.add(this.mountain.group);
        water.addRegion(this.mountain.waterData(quality.tier === 'low' ? 256 : 512));
        this.cove = buildCove({ world, mats: world.mats, mountain: this.mountain, quality });
        this.cart = this.cove.cart;
        this.dais = this.cove.dais;
        this.spawn = this.cove.spawn;
        this.platformStand = this.cove.platformStand;
        this.cartPos = this.cove.cartPos;

        // the walking world for the controls
        const floors = this.cove.boxFloors;
        const grid = new Map();
        for (const c of this.cove.colliders) {
            const i0 = Math.floor((c.x - c.r - REACH) / CELL), i1 = Math.floor((c.x + c.r + REACH) / CELL);
            const j0 = Math.floor((c.z - c.r - REACH) / CELL), j1 = Math.floor((c.z + c.r + REACH) / CELL);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
                const k = i * 7919 + j;
                if (!grid.has(k)) grid.set(k, []);
                grid.get(k).push(c);
            }
        }
        const empty = [];
        this.world = {
            ui: world.ui, layout: null,
            // (the controls and the nav grid read ground below the sea as a place no one can walk)
            island: { heightAt: (x, z) => (footing(x, z) ? volcanoHeight(x, z) : -5), shoreAt: (x, z) => volcanoShore(x, z) },
            walkHeight: (x, z) => {
                let h = volcanoHeight(x, z);
                for (const f of floors) {
                    if (f.circle ? (x - f.x) ** 2 + (z - f.z) ** 2 < f.r * f.r : x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) if (f.y > h) h = f.y;
                }
                return h;
            },
            onDeck: () => false,
            collidersNear: (x, z) => grid.get(Math.floor(x / CELL) * 7919 + Math.floor(z / CELL)) ?? empty,
            onArrive: null,
        };
        // clicks find their way round the booth, the posts and the boulders
        const nav = this.world.nav = new NavGrid(this.world, 62);
        nav.x0 += DAIS.x;
        nav.z0 += DAIS.z + 8;
        this.trimmed = [];
    }

    /**
     * From the cove the garden is 800 m off and lost in the haze, but it was still drawn whole when you
     * turned to look at the sea. This takes everything in it that the haze hides, or that would be no
     * more than a few pixels, off the camera's layer (as lod.js does for the little things), and puts it back.
     */
    trim(scene, on) {
        for (const o of this.trimmed) o.layers.enable(0);
        this.trimmed.length = 0;
        if (!on) return;
        const haze = scene.fog?.density ? Math.exp(-((scene.fog.density * 700) ** 2)) : 1;
        const c = new THREE.Vector3(), s = new THREE.Vector3(), box = new THREE.Sphere();
        scene.traverse((o) => {
            if (!(o.isMesh || o.isSprite || o.isPoints) || o.layers.mask !== 1) return;
            const g = o.geometry;
            if (!g?.attributes.position) return;
            o.getWorldScale(s);
            const k = Math.max(s.x, s.y, s.z);
            let size;
            if (o.isSprite) {
                o.getWorldPosition(c);
                size = k;
            } else {
                if (o.isInstancedMesh && !o.boundingSphere) o.computeBoundingSphere();
                if (!g.boundingSphere) g.computeBoundingSphere();
                box.copy(o.isInstancedMesh ? o.boundingSphere : g.boundingSphere).applyMatrix4(o.matrixWorld);
                c.copy(box.center);
                size = box.radius;
                if (o.isInstancedMesh) {
                    // many small things spread wide: judge by the largest one
                    const e = o.instanceMatrix.array;
                    let m = 0;
                    for (let i = 0; i < o.count * 16; i += 16) m = Math.max(m, Math.hypot(e[i], e[i + 1], e[i + 2]), Math.hypot(e[i + 4], e[i + 5], e[i + 6]));
                    size = Math.min(size, g.boundingSphere.radius * k * m);
                }
            }
            // everything of the mountain's own is nearer than this
            const far = DAIS.z - c.z;
            const lost = haze < 0.03 && far > 700 && size < 160 && !o.material.isShaderMaterial && o.material.fog !== false;
            if (far < 420 || (!lost && size > 0.0042 * far)) return;
            o.layers.disable(0);
            this.trimmed.push(o);
        });
    }

    /** What a ray from the camera hits among the cove's few clickable things: { type, t, point }. */
    pick(ray) {
        const o = ray.ray.origin, d = ray.ray.direction;
        let best = null;
        const hit = ray.intersectObject(this.cart.group, true)[0];
        if (hit && hit.distance < 60) best = { type: 'cart', t: hit.distance };
        // the dais: a disc, with the column of light above it
        const dd = this.dais;
        const dy = dd.y + 1.6;
        if (Math.abs(d.y) > 1e-4) {
            const t = (dy - o.y) / d.y;
            if (t > 0 && t < 60 && Math.hypot(o.x + d.x * t - dd.x, o.z + d.z * t - dd.z) < 1.7 && (!best || t < best.t)) best = { type: 'dais', t };
        }
        // the ground, marched
        for (let t = 0.5; t < 90; t += t < 25 ? 0.4 : 1) {
            const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t;
            if (y < this.world.walkHeight(x, z)) {
                if (best && best.t < t) return best;
                let lo = Math.max(0.5, t - 1), hi = t;
                for (let i = 0; i < 8; i++) {
                    const m = (lo + hi) / 2;
                    if (o.y + d.y * m < this.world.walkHeight(o.x + d.x * m, o.z + d.z * m)) hi = m; else lo = m;
                }
                return { type: 'ground', t: hi, point: new THREE.Vector3(o.x + d.x * hi, o.y + d.y * hi, o.z + d.z * hi) };
            }
        }
        return best;
    }

    update(dt, t, camPos) {
        this.mountain.update(dt, t, camPos);
    }
}

export { DAIS, VC };
