// The tokens: instanced plastic shapes with the machine's own art on top, and the specials, ghosts, eggs and ice on them.
import { THREE, HUES, slab, poly, box, plastic, chrome, gold, planeG, sphereG, cylG, X, Y, load, paint, glowTex, ease } from './kit.js';
const CAP = 100, NIL = new THREE.Matrix4().makeScale(0, 0, 0);
const SHAPES = [() => poly(24, 0.43, 0.5), () => poly(5, 0.475, 0.42, Math.PI / 2, 0.8), () => poly(6, 0.455, 0.26, Math.PI / 6), () => box(0.8, 0.8, 0.17), () => poly(4, 0.545, 0.3, 0), () => poly(8, 0.445, 0.22, Math.PI / 8)];
/** Merge a few simple geometries into one with vertex colours, so a ghost or an egg is a single instanced mesh. */
export function merge(parts) {
    const P = [], N = [], C = [], c = new THREE.Color(); for (const [g0, color, m] of parts) { const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m); g.computeVertexNormals(); c.set(color); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); C.push(c.r, c.g, c.b); } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o;
}
const M = (x, y, z, sx, sy = sx, sz = sx, rz = 0, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));

export class Tokens {
    constructor(scene) {
        this.map = new Map(); this.dying = []; this.o = new THREE.Object3D(); this.c = new THREE.Color(); const sh = !0, I = (g, m, order = 0, shadow = false) => { const x = new THREE.InstancedMesh(g, m, CAP); x.frustumCulled = false; x.count = 0; x.renderOrder = order; x.castShadow = shadow && sh; scene.add(x); return x; };
        const pale = (h) => new THREE.Color(h).lerp(new THREE.Color(0xffffff), 0.62), vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, envMapIntensity: 0.9 });
        this.body = SHAPES.map((f, i) => I(slab(f(), 0.2, 0.075, 3, 8), [new THREE.MeshStandardMaterial({ color: i === 5 ? 0xf6f0ff : HUES[i], roughness: 0.28, envMapIntensity: 1 }), new THREE.MeshStandardMaterial({ color: i === 5 ? 0xb9aede : HUES[i], roughness: 0.22, envMapIntensity: 1.1, emissive: HUES[i], emissiveIntensity: i === 5 ? 0.02 : 0.12 })], 0, true));
        this.face = SHAPES.map((f, i) => { const s = i === 3 ? 0.31 : 0.33, g = i === 3 ? new THREE.ShapeGeometry(box(0.62, 0.62, 0.13), 6) : new THREE.CircleGeometry(s + (i === 4 ? 0 : 0.0), 24); return I(g, new THREE.MeshStandardMaterial({ color: pale(HUES[i]), roughness: 0.45, envMapIntensity: 0.5 }), 1); });
        this.art = SHAPES.map((f, i) => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (uv.getX(k) + i % 3) / 3, (uv.getY(k) + (i < 3 ? 1 : 0)) / 2); return I(g, new THREE.MeshBasicMaterial({ color: CSSC(i), transparent: true, alphaTest: 0.04, depthWrite: false, toneMapped: false }), 4); });
        this.shadow = I(planeG(), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0, transparent: true, opacity: 0.55, depthWrite: false }), 1);
        // lanes: a bright double arrow. bump: a small pop bumper. silver: a steel ball with a halo
        const ar = new THREE.Shape(); [[-0.46, 0], [-0.24, 0.2], [-0.24, 0.075], [0.24, 0.075], [0.24, 0.2], [0.46, 0], [0.24, -0.2], [0.24, -0.075], [-0.24, -0.075], [-0.24, -0.2]].forEach(([x, y], k) => (k ? ar.lineTo(x, y) : ar.moveTo(x, y)));
        this.plate = I(new THREE.CircleGeometry(0.33, 28), new THREE.MeshBasicMaterial({ color: 0x1a1030, toneMapped: false }), 2); this.chev = I((() => { const q = new THREE.Shape(); [[0.1, 0], [-0.03, 0.17], [-0.12, 0.17], [0.0, 0], [-0.12, -0.17], [-0.03, -0.17]].forEach(([x, y], k) => (k ? q.lineTo(x, y) : q.moveTo(x, y))); return new THREE.ShapeGeometry(q); })(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 6);
        this.arrow = I(slab(ar, 0.06, 0.02, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.3 }), 5); this.arrowB = I(slab(ar, 0.03, 0.085, 1), new THREE.MeshStandardMaterial({ color: 0x14101e, roughness: 0.5 }), 4);
        this.bumpG = I(merge([[new THREE.CylinderGeometry(0.4, 0.46, 0.1, 24), 0xffffff, M(0, 0, 0.3, 1, 1, 1, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.4, 0.05, 8, 28), 0xffc24a, M(0, 0, 0.36, 1)], [new THREE.CylinderGeometry(0.3, 0.34, 0.16, 24), 0xffffff, M(0, 0, 0.42, 1, 1, 1, 0, Math.PI / 2)]]), vc, 5, true); this.bumpC = I(slab(poly(5, 0.25, 0.3, Math.PI / 2, 0.5), 0.05, 0.03, 2), new THREE.MeshStandardMaterial({ roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.06 }), 6);
        this.steel = I(sphereG(), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, metalness: 0.62, roughness: 0.18, emissive: 0xb8c4dc, emissiveIntensity: 0.4 }), 5, true); this.halo = I(planeG(), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 3);
        const body = new THREE.LatheGeometry([[0, 0.46], [0.16, 0.43], [0.28, 0.3], [0.33, 0.08], [0.35, -0.2], [0.38, -0.38], [0.24, -0.3], [0, -0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 18), eye = new THREE.SphereGeometry(1, 40, 28);
        this.ghost = I(merge([[body, 0xf4f0ff, M(0, 0, 0.32, 1)], [eye, 0x2a1f48, M(-0.11, 0.12, 0.6, 0.055, 0.085, 0.04)], [eye, 0x2a1f48, M(0.11, 0.12, 0.6, 0.055, 0.085, 0.04)], [eye, 0x2a1f48, M(0, -0.03, 0.635, 0.05, 0.055, 0.03)], [eye, 0xff9ab8, M(-0.2, 0.0, 0.56, 0.06, 0.035, 0.03)], [eye, 0xff9ab8, M(0.2, 0.0, 0.56, 0.06, 0.035, 0.03)]]), vc, 4, true);
        const spots = [[0.1, 0.18, 0.1], [-0.18, 0.05, 0.08], [0.16, -0.15, 0.09], [-0.08, -0.26, 0.07], [-0.05, 0.32, 0.06]]; this.egg = I(merge([[eye, 0xffe9c4, M(0, -0.02, 0.32, 0.35, 0.44, 0.34)], ...spots.map(([x, y, r]) => { const z = 0.32 + 0.34 * Math.sqrt(Math.max(0, 1 - (x / 0.35) ** 2 - ((y + 0.02) / 0.44) ** 2)); return [eye, 0x3ac07a, M(x, y, z - 0.01, r, r, 0.03)]; }), [new THREE.TorusGeometry(0.36, 0.06, 8, 24), 0xc08a3a, M(0, -0.3, 0.16, 1, 0.45, 1)]]), vc, 4, true);
        this.ice = I(slab((() => { const q = box(0.98, 0.98, 0.1); q.holes.push(poly(9, 0.43, 0.12, 0.3, 0.88) instanceof THREE.Shape ? poly(9, 0.43, 0.12, 0.3, 0.88) : box(0.6, 0.6, 0.12)); return q; })(), 0.36, 0.05, 2), new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.55, roughness: 0.08, envMapIntensity: 2, depthWrite: false, emissive: 0x4ab0e0, emissiveIntensity: 0.12 }), 7);
        this.pick = new THREE.Mesh((() => { const s = box(1.06, 1.06, 0.26); s.holes.push(box(0.92, 0.92, 0.2)); return new THREE.ShapeGeometry(s, 6); })(), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true })); this.pick.visible = false; this.pick.renderOrder = 9; scene.add(this.pick); this.pick2 = this.pick.clone(); this.pick2.material = this.pick.material.clone(); this.pick2.material.color.set(0xffd23a); scene.add(this.pick2);
        this.lists = [...this.body, ...this.face, ...this.art, this.shadow, this.plate, this.chev, this.arrow, this.arrowB, this.bumpG, this.bumpC, this.steel, this.halo, this.ghost, this.egg, this.ice];
    }
    async dress(m) { this.id = m.id; const t = await load(`art/tokens/${m.id}.webp`); if (this.id !== m.id) { t?.dispose(); return; } this.tex?.dispose(); this.tex = t; for (const a of this.art) { a.material.map = t; a.visible = !!t; a.material.needsUpdate = true; } }
    /** Match the board exactly, with no animation. */
    dim = 1;
    reset(G) { this.gmap = G.map; this.map.clear(); this.dying.length = 0; G.cells.forEach((t, i) => { if (t) this.add(t, i % 7, Math.floor(i / 7)); }); }
    add(t, c, r) { const o = { id: t.id, c: t.c, sp: t.sp, ice: t.ice, k: t.k, x: c + 0.5, y: r + 0.5, z: 0, s: 1, sx: 1, sy: 1, rot: 0, tip: 0, glow: 0, born: Math.random() * 9 }; this.map.set(t.id, o); return o; }
    get(id) { return this.map.get(id); }
    kill(id) { const o = this.map.get(id); if (o) { this.map.delete(id); this.dying.push(o); } return o; }
    frame(time, calm) {
        const { o, c } = this; if (this.dimmed !== this.dim) { this.dimmed = this.dim; for (const q of [...this.face, ...this.art]) { q.material.userData.base ??= q.material.color.clone(); q.material.color.copy(q.material.userData.base).multiplyScalar(this.dim); } } for (const l of this.lists) l.count = 0; const add = (m, mat) => { if (m.count < CAP) m.setMatrixAt(m.count++, mat); };
        const m = new THREE.Matrix4(), v = this.v ??= new THREE.Vector3();
        const local = (x, y, z, s, rz = 0) => m.compose(v.set(x, y, z), this.q ??= new THREE.Quaternion(), this.vs ??= new THREE.Vector3(1, 1, 1)).makeRotationZ(rz).scale(this.vs.set(s, s, s)).setPosition(x, y, z).premultiply(o.matrix);
        const draw = (t) => {
            if (t.s <= 0.01) return; o.position.set(X(t.x), Y(t.y), 0.06 + t.z); if (this.gmap && t.y > 0 && this.gmap[Math.floor(t.y) * 7 + Math.floor(t.x)] === '#') o.position.z -= 0.7; o.rotation.set(t.tip, t.tilt || 0, t.rot); o.scale.set(t.s * t.sx, t.s * t.sy, t.s); if (t.pair) { const p = 0.5 + 0.5 * Math.sin(time * 7); o.scale.multiplyScalar(1 + 0.07 * p); this.halo.setColorAt(this.halo.count, c.setRGB(1, 0.85, 0.4).multiplyScalar(0.5 + p)); o.updateMatrix(); add(this.halo, local(0, 0, 0.02, 2.0)); } o.updateMatrix(); const bob = Math.sin(time * 2.4 + t.born);
            if (t.z < 3) add(this.shadow, local(0.05, -0.08, 0.005 - t.z, 1.12));
            if (t.k === 'boo') { o.rotation.z = bob * 0.12; o.position.y += bob * 0.03; o.updateMatrix(); add(this.ghost, o.matrix); return; } if (t.k === 'egg') { o.rotation.z = bob * 0.1; o.updateMatrix(); add(this.egg, o.matrix); return; }
            if (t.sp === 'silver') { add(this.steel, local(0, 0, 0.4, 0.38)); this.halo.setColorAt(this.halo.count, c.setHSL((time * 0.25 + t.born) % 1, 1, 0.55)); add(this.halo, local(0, 0, 0.12, 1.75)); return; }
            const b = this.body[t.c]; b.setColorAt(b.count, c.setScalar((1 + t.glow * 0.55) * this.dim)); add(b, o.matrix);
            if (t.sp === 'bump') { add(this.bumpG, o.matrix); this.bumpC.setColorAt(this.bumpC.count, c.set(HUES[t.c])); add(this.bumpC, local(0, 0, 0.5 + 0.02 * bob, 1 + 0.06 * bob)); }
            else if (t.sp === 'h' || t.sp === 'v') add(this.plate, local(0, 0, 0.28, 1)); // no picture under a lane: the arrow has to read at a glance
            else { add(this.face[t.c], local(0, 0, 0.278, 1)); add(this.art[t.c], local(0, 0, 0.286, t.c === 4 ? 0.6 : 0.66)); }
            if (t.sp === 'h' || t.sp === 'v') { const rz = t.sp === 'v' ? Math.PI / 2 : 0, s = 1 + 0.05 * Math.sin(time * 6 + t.born); add(this.arrowB, local(0, 0, 0.3, s, rz)); add(this.arrow, local(0, 0, 0.34, s, rz)); if (!calm) for (let k = 0; k < 4; k++) { const f = ((time * 1.1 + (k >> 1) * 0.5) % 1), d = (k & 1 ? -1 : 1) * (0.05 + f * 0.62), a = rz + (k & 1 ? Math.PI : 0); this.chev.setColorAt(this.chev.count, c.set(HUES[t.c]).lerp(this.white ??= new THREE.Color(0xffffff), 0.35).multiplyScalar(Math.sin(f * 3.14) * 1.3)); add(this.chev, local(Math.cos(rz) * d, Math.sin(rz) * d, 0.41, 0.75, a)); } this.halo.setColorAt(this.halo.count, c.set(HUES[t.c])); add(this.halo, local(0, 0, 0.01, 1.4)); }
            if (t.ice) add(this.ice, local(0, 0, 0, 1));
        };
        if (!this.hide) for (const t of this.map.values()) draw(t); for (const t of this.dying) draw(t);
        for (const l of this.lists) { l.instanceMatrix.needsUpdate = l.count > 0; if (l.instanceColor) l.instanceColor.needsUpdate = true; }
        const p = 1 + 0.03 * Math.sin(time * 8); this.pick.scale.setScalar(p); this.pick2.scale.setScalar(1 + 0.05 * Math.sin(time * 5)); this.pick2.material.opacity = 0.65 + 0.35 * Math.sin(time * 5);
    }
    mark(mesh, i) { mesh.visible = i !== null && i !== undefined; if (mesh.visible) mesh.position.set(X(i % 7 + 0.5), Y(Math.floor(i / 7) + 0.5), 0.42); }
}
const CSSC = () => 0xf4f4f4;
export { NIL, ease };
