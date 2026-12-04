// The two caves: rock walls from the cellular-automata grid, a floor, crystals, stalagmites and the way out.
import * as THREE from 'three';
import * as K from './look.js';
import { buildNodes } from './world3d.js';
import { paintMaterial } from './paint.js';

const LOOK = {
    cave1: { floor: 0x3a3440, wall: 0x4a4250, wallTop: 0x5a5262, crystal: [0x9a7ae8, 0x6ae0d0, 0xe0c8ff], fog: 0x0a0812, light: 0x9a8ad0 },
    cave2: { floor: 0x1c2638, wall: 0x2a3450, wallTop: 0x3a4870, crystal: [0x8ab8ff, 0xd0e8ff, 0xff9a6a], fog: 0x04060e, light: 0x6a8aff },
};

export function buildCave(W, zone, { shadows = false, uniforms = null, tex = null } = {}) {
    const C = W.caves[zone], P = LOOK[zone];
    const root = new THREE.Group();
    root.name = zone;
    root.visible = false;
    const plain = uniforms ? paintMaterial(uniforms, { detail: tex }) : new THREE.MeshLambertMaterial({ vertexColors: true });
    const rockMat = uniforms ? paintMaterial(uniforms, { fade: true, detail: tex }) : plain;
    // floor
    const floor = new THREE.Mesh(K.merge([K.part(new THREE.PlaneGeometry(C.size + 40, C.size + 40, 1, 1), P.floor, { rx: -Math.PI / 2, m: 'rock' })]), plain);
    floor.position.set(C.size / 2, 0, C.size / 2);
    floor.receiveShadow = shadows;
    root.add(floor);
    // walls: a block for every rock cell that borders open floor (the rest is darkness)
    const walls = [];
    const open = (i, j) => i >= 0 && j >= 0 && i < C.w && j < C.h && C.grid[j * C.w + i] === 0;
    for (let j = 0; j < C.h; j++) for (let i = 0; i < C.w; i++) {
        if (C.grid[j * C.w + i] === 0) continue;
        let border = false;
        for (let dj = -1; dj <= 1 && !border; dj++) for (let di = -1; di <= 1; di++) if (open(i + di, j + dj)) { border = true; break; }
        if (border) walls.push({ i, j });
    }
    const wallGeo = K.merge([
        K.part(K.lumpy(1.25, 1, { seed: 90, amp: 0.28, flat: true }), P.wall, { y: 1.2, sy: 1.6, jitter: 0.12, m: 'rock', shade: 0.45 }),
        K.part(K.lumpy(0.9, 1, { seed: 91, amp: 0.3, flat: true }), P.wallTop, { y: 3.2, x: 0.3, jitter: 0.12, m: 'rock' }),
    ]);
    // walls dither away near the camera, so the rock between the lens and the apprentice never hides them
    const wm = new THREE.InstancedMesh(wallGeo, rockMat, walls.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    walls.forEach((w, k) => {
        const h = Math.sin(w.i * 12.9 + w.j * 78.2) * 43758.5;
        const r = h - Math.floor(h);
        p.set((w.i + 0.5) * C.cell, -0.2, (w.j + 0.5) * C.cell);
        e.set(0, r * 6.28, 0); q.setFromEuler(e);
        s.set(1.0 + r * 0.3, 1.2 + r * 1.2, 1.0 + r * 0.3);
        m.compose(p, q, s); wm.setMatrixAt(k, m);
    });
    wm.receiveShadow = shadows;
    root.add(wm);
    // crystals that glow
    const cg = K.merge([K.part(K.cyl(0, 0.22, 1.4, 5), 0xffffff, { y: 0.6 }), K.part(K.cyl(0, 0.15, 0.9, 5), 0xffffff, { x: 0.25, y: 0.4, rz: -0.4 }), K.part(K.cyl(0, 0.12, 0.7, 5), 0xffffff, { x: -0.2, y: 0.3, rz: 0.5 })]);
    const cm = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }), C.crystals.length);
    const col = new THREE.Color();
    C.crystals.forEach((c, k) => {
        p.set(c.x, 0, c.z); e.set(0, c.rot, 0); q.setFromEuler(e); s.setScalar(c.s);
        m.compose(p, q, s); cm.setMatrixAt(k, m);
        cm.setColorAt(k, col.set(P.crystal[Math.floor(c.hue * P.crystal.length)]));
    });
    root.add(cm);
    // a few real lights among the crystals
    const lights = [];
    for (let k = 0; k < Math.min(5, C.crystals.length); k++) {
        const c = C.crystals[Math.floor((k / 5) * C.crystals.length)];
        const L = new THREE.PointLight(P.crystal[k % P.crystal.length], 6, 16, 1.6);
        L.position.set(c.x, 1.5, c.z);
        root.add(L); lights.push(L);
    }
    // stalagmites
    const sg = K.merge([K.part(K.cone(0.55, 1, 9, ), P.wallTop, { y: 0.5, jitter: 0.1, m: 'rock', shade: 0.4 }), K.part(K.cone(0.3, 0.6, 7), P.wall, { x: 0.4, y: 0.3, z: 0.2, m: 'rock' })]);
    const sm = new THREE.InstancedMesh(sg, rockMat, C.colliders.length);
    C.colliders.forEach((c, k) => { p.set(c.x, 0, c.z); q.identity(); s.set(1, c.h, 1); m.compose(p, q, s); sm.setMatrixAt(k, m); });
    sm.castShadow = shadows;
    root.add(sm);
    // the way out: a shaft of daylight; in Glimmerdeep, a glowing crack going down
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color: zone === 'cave1' ? 0xfff0c0 : 0x9ad0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    shaft.position.set(C.entry.x, 7, C.entry.z);
    root.add(shaft);
    if (zone === 'cave1') {
        const crack = new THREE.Mesh(new THREE.CircleGeometry(1.6, 14), new THREE.MeshBasicMaterial({ color: 0x5a8aff }));
        crack.rotation.x = -Math.PI / 2;
        crack.position.set(C.far.x, 0.03, C.far.z);
        crack.scale.set(1, 0.45, 1);
        root.add(crack);
        const glow = new THREE.PointLight(0x6a9aff, 8, 12, 1.5);
        glow.position.set(C.far.x, 1, C.far.z);
        root.add(glow);
    }
    const nodes = buildNodes(W, zone, root, plain);
    return { root, nodes, fog: P.fog, light: P.light, lights };
}
