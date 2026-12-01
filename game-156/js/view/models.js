// Models: the Meshy GLBs when they load, hand-built blocky stand-ins when they don't.
// The game never waits on the network for these: the stand-ins are what you see for the first
// frames, and `models.make(kind)` returns whichever is ready.

import * as THREE from 'three';

const SOFT_TINTS = [0xffffff, 0xffb4c8, 0xb4e8ff, 0xfff0a0, 0xc8ffc0, 0xe0c0ff];
const TINTS = [0xff5a7a, 0x4fd6ff, 0xffd23f, 0x8affb0, 0xc08bff, 0xff9d4d];

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const box = (w, h, d, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
    m.position.set(x, y, z);
    return m;
};
const cyl = (r0, r1, h, color, seg = 8, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), lambert(color));
    m.position.set(x, y, z);
    return m;
};

// ---------------------------------------------------------------- stand-ins (all face +z, feet at y = 0)
const BUILD = {
    hero() {
        const g = new THREE.Group();
        g.add(box(1.5, 0.12, 0.5, 0x222233, 0, 0.28, 0));          // board
        g.add(box(0.3, 0.2, 0.3, 0xff6a2b, 0, 0.25, -0.65));         // rocket
        g.add(box(0.5, 0.9, 0.35, 0xffd23f, 0, 0.95, 0));            // torso
        g.add(box(0.7, 0.8, 0.5, 0xff4f6a, 0, 1.0, -0.4));           // pizza bag
        g.add(box(0.36, 0.36, 0.36, 0xc58a5a, 0, 1.65, 0));          // head
        g.add(box(0.42, 0.14, 0.44, 0xdd2233, 0, 1.88, 0));          // cap
        g.add(box(0.18, 0.5, 0.2, 0x3b4a99, -0.15, 0.55, 0));
        g.add(box(0.18, 0.5, 0.2, 0x3b4a99, 0.15, 0.55, 0));
        return g;
    },
    van() {
        const g = new THREE.Group();
        g.add(box(2.6, 2.0, 5.2, 0x1d7a86, 0, 1.5, 0));
        g.add(box(2.4, 1.0, 1.6, 0x24a3b3, 0, 2.0, 1.6));
        g.add(box(2.2, 0.5, 0.3, 0xffd23f, 0, 1.4, 2.7));
        g.add(box(0.5, 0.5, 0.3, 0xff3b3b, -0.8, 1.9, 2.75));
        g.add(box(0.5, 0.5, 0.3, 0xff3b3b, 0.8, 1.9, 2.75));
        g.add(box(0.25, 1.1, 2.2, 0x14525a, 0, 3.1, -0.6));          // fin
        g.add(cyl(0.5, 0.5, 0.4, 0x111111, 10, -1.35, 0.5, 1.6)).rotation.z = Math.PI / 2;
        g.add(cyl(0.5, 0.5, 0.4, 0x111111, 10, 1.35, 0.5, 1.6)).rotation.z = Math.PI / 2;
        return g;
    },
    car() {
        const g = new THREE.Group();
        g.add(box(1.9, 0.8, 4.0, 0x2ec4b6, 0, 0.7, 0));
        g.add(box(1.6, 0.7, 2.0, 0x9be8df, 0, 1.4, -0.2));
        g.add(box(1.92, 0.12, 4.02, 0xff5a9c, 0, 0.75, 0));
        return g;
    },
    house() {
        const g = new THREE.Group();
        g.add(box(4.2, 2.6, 4.0, 0xffe2a8, 0, 1.3, 0));
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 4), lambert(0xe86a2b));
        roof.position.y = 3.4; roof.rotation.y = Math.PI / 4; g.add(roof);
        g.add(box(0.9, 1.5, 0.15, 0xffd23f, 0, 0.8, 2.05));          // the glowing door
        return g;
    },
    pizza() { const g = new THREE.Group(); g.add(box(0.9, 0.12, 0.9, 0xf4ece0, 0, 0.1, 0), box(0.5, 0.02, 0.5, 0xe0423a, 0, 0.17, 0)); return g; },
    hazard() { const g = new THREE.Group(); g.add(cyl(0.5, 0.45, 0.9, 0x2d7d46, 8, 0, 0.45, 0), cyl(0.05, 0.3, 0.8, 0xff7a1a, 8, 0, 1.3, 0)); return g; },
    cone() { const g = new THREE.Group(); g.add(cyl(0.4, 0.05, 1.0, 0xff7a1a, 8, 0, 0.5, 0), box(0.9, 0.08, 0.9, 0x333333, 0, 0.04, 0)); return g; },
    ramp() {
        // A wedge: low at the near (+z) end the courier arrives at, high at the far (-z) lip he launches from.
        const g = new THREE.Group();
        const sh = new THREE.Shape();
        sh.moveTo(2.2, 0); sh.lineTo(-2.2, 0); sh.lineTo(-2.2, 1.1); sh.closePath();   // (z, y) profile
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false });
        geo.translate(0, 0, -1.3);                       // centre across x (after the turn below)
        const wedge = new THREE.Mesh(geo, lambert(0xffd23f));
        wedge.rotation.y = -Math.PI / 2;                 // shape x (z) -> world z, extrusion -> world x
        g.add(wedge);
        // chevrons running up the slope
        const ang = Math.atan2(1.1, 4.4);
        for (let i = 0; i < 4; i++) {
            const c = box(2.62, 0.04, 0.36, i % 2 ? 0x222233 : 0xff3b3b, 0, 0, 0);
            const t = (i + 0.5) / 4;
            c.position.set(0, 1.1 * t + 0.03, 2.2 - 4.4 * t);
            c.rotation.x = ang;
            g.add(c);
        }
        g.add(box(2.64, 0.12, 0.3, 0xffffff, 0, 1.1, -2.1));
        return g;
    },
    oil() {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1.5, 14), new THREE.MeshBasicMaterial({ color: 0x0a0a14 }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.scale.set(1, 1.3, 1);
        const g = new THREE.Group(); g.add(m); return g;
    },
    coin() {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
        m.rotation.x = Math.PI / 2; g.add(m); return g;
    },
    box() {
        const g = new THREE.Group();
        g.add(box(1.1, 0.24, 1.1, 0xf4ece0, 0, 0.14, 0), box(1.1, 0.24, 1.1, 0xf4ece0, 0, 0.4, 0), box(0.5, 0.04, 0.5, 0xe0423a, 0, 0.54, 0));
        return g;
    },
    heart() {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshBasicMaterial({ color: 0xff3b6a }));
        const g = new THREE.Group(); g.add(m); return g;
    },
    palm() {
        const g = new THREE.Group();
        g.add(cyl(0.3, 0.2, 5, 0x7a4a2b, 6, 0, 2.5, 0));
        for (let i = 0; i < 5; i++) {
            const leaf = box(0.3, 0.1, 2.6, 0x1fa36b, 0, 5.1, 0);
            leaf.geometry.translate(0, 0, 1.2);
            leaf.rotation.y = (i / 5) * Math.PI * 2; leaf.rotation.x = 0.35;
            g.add(leaf);
        }
        return g;
    },
    lamp() {
        const g = new THREE.Group();
        g.add(cyl(0.12, 0.1, 5, 0x333344, 6, 0, 2.5, 0), box(0.9, 0.18, 0.4, 0xffe9a8, 0, 5.1, 0));
        return g;
    },
    tower() {
        const g = new THREE.Group();
        const h = 10;                    // the view scales it per building
        g.add(box(4, h, 4, 0x2a2a58, 0, h / 2, 0));
        for (let y = 1; y < h - 1; y += 1.6) g.add(box(3.2, 0.5, 0.1, 0xffe9a8, 0, y, 2.03));
        return g;
    },
    tree() {
        const g = new THREE.Group();
        g.add(cyl(0.3, 0.3, 2, 0x7a4a2b, 6, 0, 1, 0));
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), lambert(0x3aa653)); c.position.y = 3.2; g.add(c);
        return g;
    },
    pier() {
        const g = new THREE.Group();
        g.add(cyl(0.2, 0.2, 4, 0x6b4a2b, 6, -1.5, 2, 0), cyl(0.2, 0.2, 4, 0x6b4a2b, 6, 1.5, 2, 0), box(5, 0.3, 1.2, 0xb88a4a, 0, 4.1, 0), box(4, 1.5, 0.15, 0x32e6ff, 0, 5.2, 0));
        return g;
    },
};

// ---------------------------------------------------------------- GLB fitting
// How big each Meshy model should be in the world, and which way it faces.
//   h / len: fit the height or the longest side; face: radians to turn it so +z is "front".
const FIT = {
    hero: { h: 2.2, face: 0 },
    van: { h: 3.4, face: Math.PI / 2 },      // Meshy drew both vehicles side-on, nose toward -x
    car: { h: 1.9, face: Math.PI / 2 },
    house: { h: 4.6, face: 0 },
    pizza: { len: 0.95, face: 0 },
    hazard: { h: 1.5, face: 0 },
};

function fit(scene, spec) {
    const root = new THREE.Group();
    const inner = scene.clone(true);
    inner.rotation.y = spec.face || 0;
    root.add(inner);
    root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    const s = spec.h ? spec.h / size.y : spec.len / Math.max(size.x, size.y, size.z);
    inner.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const bb2 = new THREE.Box3().setFromObject(root);
    const c = bb2.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -bb2.min.y, -c.z);
    // crisp, low-res texture look
    inner.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (m?.map) { m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestMipmapNearestFilter; }
        if (m) {
            m.roughness = 1; m.metalness = 0; m.flatShading = false;
            // lift the shadows: the texture lights itself a little, like the unlit sprites of the era
            if (m.map && m.emissive) { m.emissiveMap = m.map; m.emissive.setHex(0x8a8a8a); }
            else m.emissive?.setHex(0x1a1020);
        }
    });
    return root;
}

export class Models {
    constructor() {
        this.glb = {};          // kind -> fitted template
        this.state = { loaded: 0, failed: 0, total: 0 };
        this.cache = {};
    }

    /** Start loading the GLBs; resolves when every one has loaded or failed. Never throws. */
    async load(base = 'assets/models/') {
        let GLTFLoader;
        try { ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')); } catch { this.state.failed = Object.keys(FIT).length; return this.state; }
        const loader = new GLTFLoader();
        const kinds = Object.keys(FIT);
        this.state.total = kinds.length;
        await Promise.all(kinds.map((k) => new Promise((res) => {
            const timer = setTimeout(() => { this.state.failed++; res(); }, 20000);
            loader.load(base + k + '.glb', (gltf) => {
                clearTimeout(timer);
                try { this.glb[k] = fit(gltf.scene, FIT[k]); this.state.loaded++; } catch { this.state.failed++; }
                res();
            }, undefined, () => { clearTimeout(timer); this.state.failed++; res(); });
        })));
        return this.state;
    }

    has(kind) { return !!this.glb[kind]; }

    /** A fresh copy of a model. `own` clones the materials too, so a tint or a flash stays on this copy. */
    make(kind, { own = false, tint = null } = {}) {
        const src = this.glb[kind];
        let obj;
        if (src) {
            obj = src.clone(true);
            if (own || tint !== null) {
                obj.traverse((o) => {
                    if (o.isMesh) { o.material = o.material.clone(); if (tint !== null && o.material.color) o.material.color.setHex(SOFT_TINTS[tint % SOFT_TINTS.length]); }
                });
            }
        } else {
            const b = BUILD[kind] || BUILD.hazard;
            obj = b();
            if (tint !== null && (kind === 'car' || kind === 'house')) {
                const t = new THREE.Color(TINTS[tint % TINTS.length]);
                obj.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.getHex() !== 0x9be8df) o.material.color.lerp(t, 0.5); });
            }
        }
        return obj;
    }
}

export { TINTS };
