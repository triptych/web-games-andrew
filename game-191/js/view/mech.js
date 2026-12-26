// Dolly: a loader mech with reverse-jointed legs. Her feet are planted on the deck and step when the body has left them
// behind (two-bone IK for each leg), the hips follow the feet, and the torso turns on its own to aim.

import { THREE, Kit, paint, xray } from './kit.js';
import { WARHEADS } from '../sim/data/weapons.js';

let OR = 0xe8842c, OD = 0xb35c1c, CR = 0xe9dcc0;
const G1 = 0x747a86, G2 = 0x454a55, G3 = 0x292d36, AM = 0xffb648;
const L1 = 0.9, L2 = 0.98;
const HIP = 0.56, WIDE = 0.74;      // half the distance between the hips, and between the feet
/** The four she can be: main, dark, light, how broad, and what is bolted on. */
const RIDES = {
    loader: { c: [0xe8842c, 0xb35c1c, 0xe9dcc0], s: [1, 1, 1] },
    dozer: { c: [0x7088a4, 0x46586e, 0x9aaabc], s: [1.14, 1.02, 1.16], hips: (k) => { k.box(0.22, 0.85, 2.1, { b: 0.05, x: 0.72, y: -0.1, c: 0x5c7088 }); for (let i = 0; i < 5; i++) k.box(0.24, 0.16, 0.2, { b: 0.01, x: 0.72, y: 0.26, z: -0.84 + i * 0.42, c: 0x202228 }); k.box(0.3, 0.12, 2.16, { b: 0.02, x: 0.78, y: -0.5, c: 0x9aa0aa }); for (const z of [-0.5, 0.5]) k.limb([0.2, 0, z], [0.68, -0.1, z], 0.09, 0.09, { c: 0x747a86 }); }, top: (k) => { for (const z of [-0.45, 0.45]) { k.cyl(0.09, 0.09, 0.8, { x: -0.75, y: 1.5, z, c: 0x454a55 }); k.cyl(0.12, 0.09, 0.12, { x: -0.75, y: 1.92, z, c: 0x292d36 }); } } },
    courier: { c: [0xecbe34, 0xa87c18, 0xf4eee0], s: [0.86, 0.98, 0.84], top: (k) => { k.box(0.6, 0.5, 0.7, { b: 0.05, x: -0.95, y: 1.05, c: 0xc89a60 }); k.box(0.62, 0.08, 0.72, { b: 0, x: -0.95, y: 1.05, c: 0xff5a4a }); for (const z of [-0.62, 0.62]) k.box(0.75, 0.34, 0.05, { b: 0.02, x: -0.55, y: 1.4, z, rz: 0.35, c: 0xff5a4a }); k.box(0.9, 0.03, 0.22, { b: 0, x: 0, y: 1.31, c: 0xff5a4a }); } },
    welder: { c: [0x3fa890, 0x25695c, 0xe4ecea], s: [1, 1, 1], top: (k) => { k.box(0.18, 0.62, 0.95, { b: 0.06, x: 0.78, y: 1.28, rz: 0.5, c: 0x25695c }); for (const z of [-0.36, 0.36]) { k.cyl(0.16, 0.16, 0.95, { x: -0.98, y: 0.8, z, c: z > 0 ? 0xc84a3a : 0x3a9ac8 }); k.ball(0.16, { x: -0.98, y: 1.28, z, c: 0xc8ccd4 }); } k.torus(0.3, 0.05, { x: -0.3, y: 1.42, rx: Math.PI / 2, c: 0xa8c4ff, g: 2 }); k.ball(0.12, { x: -0.3, y: 1.5, c: 0xc8d8ff, g: 2.6 }); } },
};
const over = (m) => { m.renderOrder = 2; return m; };
const ghostly = xray({ color: 0x8a4a18 });
const mk = (f, mat, low) => { const k = new Kit(); f(k); const m = new THREE.Mesh(k.geometry(), mat); m.castShadow = !low; m.receiveShadow = !low; return m; };

export const GUNS = {
    autocannon: (k, g) => { k.box(0.75, 0.34, 0.34, { x: 0.25, c: G2 }); k.cyl(0.21, 0.21, 0.3, { x: 0.7, rz: Math.PI / 2, c: OD }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.cyl(0.045, 0.045, 0.72 + g.dmg * 0.05, { x: 1.12 + g.dmg * 0.025, y: Math.sin(a) * 0.12, z: Math.cos(a) * 0.12, rz: Math.PI / 2, seg: 6, c: G1 }); } k.cyl(0.19, 0.19, 0.08, { x: 1.35, rz: Math.PI / 2, c: G3 }); k.cyl(0.24, 0.24, 0.3, { x: 0.15, y: -0.28, rx: Math.PI / 2, c: OR }); },
    scattergun: (k, g) => { k.box(0.7, 0.4, 0.42, { x: 0.25, c: OD }); for (const z of [-0.13, 0.13]) { k.cyl(0.13, 0.12, 0.85 + g.dmg * 0.04, { x: 0.95, z, rz: Math.PI / 2, c: G1 }); k.cyl(0.155, 0.155, 0.1, { x: 1.36, z, rz: Math.PI / 2, c: G3 }); } k.box(0.4, 0.14, 0.5, { x: 0.8, y: -0.16, c: 0x7a5636 }); },
    flamer: (k, g) => { k.box(0.6, 0.3, 0.3, { x: 0.2, c: G2 }); k.cyl(0.2, 0.2, 0.62, { x: 0.15, y: 0.28, rz: Math.PI / 2, c: 0xc84a22 }); k.cyl(0.14, 0.14, 0.5, { x: 0.2, y: -0.28, rz: Math.PI / 2, c: OR }); k.cyl(0.07, 0.07, 0.7, { x: 0.8, rz: Math.PI / 2, c: G1 }); k.cyl(0.18, 0.1, 0.24 + g.dmg * 0.03, { x: 1.2, rz: -Math.PI / 2, c: G3 }); k.ball(0.07, { x: 1.28, y: -0.12, c: 0xffa040, g: 3 }); },
    pulse: (k, g) => { k.box(0.9, 0.3, 0.36, { x: 0.3, c: 0x2f7f86 }); k.box(0.7, 0.12, 0.2, { x: 0.35, y: 0.2, c: CR }); k.cyl(0.08, 0.1, 0.7, { x: 1, rz: Math.PI / 2, c: G1 }); for (let i = 0; i < 2 + g.dmg; i++) k.torus(0.13, 0.025, { x: 0.78 + i * 0.12, ry: Math.PI / 2, seg: 10, c: 0x70f0ff, g: 2 }); k.ball(0.09, { x: 1.36, c: 0x9ffaff, g: 3 }); },
    arc: (k, g) => { k.box(0.6, 0.36, 0.36, { x: 0.2, c: OR }); k.cyl(0.16, 0.16, 0.3, { x: 0.62, rz: Math.PI / 2, c: G3 }); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5; k.limb([0.7, Math.sin(a) * 0.12, Math.cos(a) * 0.12], [1.2 + g.dmg * 0.03, Math.sin(a) * 0.2, Math.cos(a) * 0.2], 0.045, 0.025, { c: G1 }); k.ball(0.055, { x: 1.22 + g.dmg * 0.03, y: Math.sin(a) * 0.2, z: Math.cos(a) * 0.2, c: 0xa8c4ff, g: 3 }); } k.ball(0.1, { x: 0.85, c: 0xc8d8ff, g: 2.4 }); },
    riveter: (k, g) => { k.box(0.8, 0.4, 0.36, { x: 0.25, c: 0xd8a030 }); k.cyl(0.13, 0.13, 0.75 + g.dmg * 0.05, { x: 0.95, rz: Math.PI / 2, c: G1 }); k.cyl(0.18, 0.15, 0.16, { x: 1.36 + g.dmg * 0.025, rz: Math.PI / 2, c: G3 }); k.cyl(0.24, 0.24, 0.34, { x: 0.1, y: 0.3, rx: Math.PI / 2, c: G2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.ball(0.05, { x: 0.1 + Math.cos(a) * 0.17, y: 0.3 + Math.sin(a) * 0.17, z: 0.18, seg: 6, c: 0xffa050, g: 1.6 }); } k.cyl(0.05, 0.05, 0.5, { x: 0.7, y: -0.2, rz: Math.PI / 2, c: 0xff7a30, g: 0.8 }); },
    saw: (k, g) => { k.box(0.7, 0.2, 0.5, { x: 0.15, c: 0xb03a2c }); k.box(0.95, 0.07, 0.62, { b: 0.02, x: 0.6, y: 0.1, c: G2 }); k.box(0.95, 0.07, 0.62, { b: 0.02, x: 0.6, y: -0.1, c: G2 }); const R = 0.4 + g.dmg * 0.02; k.cyl(R, R, 0.05, { x: 0.95, seg: 20, c: 0xd8dce4 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.box(0.12, 0.05, 0.08, { b: 0, x: 0.95 + Math.cos(a) * (R + 0.03), z: Math.sin(a) * (R + 0.03), ry: -a + 0.5, c: 0xffe0a0, g: 0.4 }); } k.cyl(0.1, 0.1, 0.12, { x: 0.95, c: 0xffb040, g: 1.2 }); },
    rail: (k, g) => { k.box(0.6, 0.34, 0.36, { x: 0.15, c: G2 }); for (const y of [-0.11, 0.11]) k.box(1.35 + g.dmg * 0.06, 0.09, 0.2, { b: 0.02, x: 0.95, y, c: 0x6a5a90 }); for (let i = 0; i < 4; i++) k.box(0.08, 0.36, 0.28, { b: 0.02, x: 0.5 + i * 0.3, c: G3 }); k.box(1.2, 0.05, 0.06, { b: 0, x: 0.95, c: 0xe0b0ff, g: 2.6 }); },
};

export class Mech {
    constructor(scene, low, ride = 'loader') {
        const Q = RIDES[ride] || RIDES.loader; [OR, OD, CR] = Q.c; this.ride = ride;
        this.scene = scene; this.low = low; const mat = this.mat = paint({ roughness: 0.5, metalness: 0.3 }, { wear: 0.42, rim: 0.7, frag: '' });
        this.root = new THREE.Group(); scene.add(this.root);
        // hips
        this.hips = new THREE.Group(); this.root.add(this.hips);
        this.hips.add(mk((k) => { k.box(0.62, 0.36, 0.86, { c: G2 }); k.cyl(0.36, 0.42, 0.26, { y: 0.24, c: G3 }); k.torus(0.4, 0.05, { y: 0.32, rx: Math.PI / 2, c: OR }); for (const z of [-1, 1]) k.cyl(0.24, 0.24, 0.24, { rx: Math.PI / 2, z: z * 0.52, c: OD }); }, mat, low));
        // torso: a big friendly drum with one round window
        this.torso = new THREE.Group(); this.root.add(this.torso);
        this.torso.add(mk((k) => {
            k.box(1.16, 1.12, 1.16, { b: 0.3, seg: 3, y: 0.62, c: OR });
            k.box(1.21, 0.34, 1.21, { b: 0.12, seg: 2, y: 0.42, c: CR }); k.box(0.9, 0.16, 1.02, { b: 0.07, y: 1.2, c: OD });
            k.cyl(0.47, 0.5, 0.16, { x: 0.6, y: 0.72, rz: -Math.PI / 2, seg: 22, c: G3 }); k.torus(0.45, 0.07, { x: 0.68, y: 0.72, ry: Math.PI / 2, seg: 24, c: G1 });
            k.ball(0.4, { x: 0.58, y: 0.72, sx: 0.42, seg: 18, c: AM, g: 1.15 }); k.ball(0.09, { x: 0.74, y: 0.87, z: 0.14, c: 0xfff4d8, g: 2 });
            for (const z of [-1, 1]) { k.box(0.5, 0.42, 0.3, { b: 0.1, seg: 2, x: -0.02, y: 0.95, z: z * 0.78, c: CR }); k.cyl(0.2, 0.2, 0.22, { x: 0, y: 0.7, z: z * 0.78, rx: Math.PI / 2, c: G2 }); }
            k.box(0.4, 0.75, 0.9, { b: 0.1, x: -0.68, y: 0.6, c: G2 }); for (const z of [-0.26, 0.26]) { k.cyl(0.13, 0.13, 0.7, { x: -0.86, y: 0.68, z, c: G1 }); k.cyl(0.1, 0.08, 0.14, { x: -0.86, y: 1.08, z, c: G3 }); k.cyl(0.07, 0.07, 0.03, { x: -0.86, y: 0.3, z, c: 0x70e8ff, g: 2 }); }
            k.cyl(0.025, 0.035, 0.6, { x: -0.3, y: 1.5, z: -0.3, c: G3 }); k.ball(0.07, { x: -0.3, y: 1.82, z: -0.3, c: 0xff5a3a, g: 2.4 });
            k.box(0.02, 0.2, 0.3, { b: 0, x: 0.6, y: 0.2, z: 0.4, c: 0x7a4a2a }); k.box(0.3, 0.02, 0.5, { b: 0, x: 0, y: 1.29, z: 0.1, c: CR }); k.box(0.08, 0.03, 0.4, { b: 0, x: -0.12, y: 1.29, z: 0.1, c: OD });
            for (const z of [-0.34, 0.34]) { k.cyl(0.08, 0.1, 0.12, { x: 0.5, y: 1.14, z, rz: -Math.PI / 2, c: G3 }); k.ball(0.07, { x: 0.56, y: 1.14, z, c: 0xfff0c8, g: 3 }); }
        }, mat, low));
        // left arm: the loader claw she came with; right arm: whatever Rivet bolted on
        this.armL = new THREE.Group(); this.armL.position.set(0.05, 0.62, -0.95); this.torso.add(this.armL);
        this.armL.add(mk((k) => { k.limb([0, 0, 0], [0.12, -0.42, -0.12], 0.15, 0.12, { c: G1 }); k.limb([0.12, -0.42, -0.12], [0.62, -0.42, -0.05], 0.15, 0.13, { c: OR }); k.box(0.24, 0.3, 0.34, { x: 0.72, y: -0.42, z: -0.04, c: G2 }); for (const z of [-0.13, 0.13]) k.limb([0.8, -0.42, z - 0.04], [1.1, -0.45, z * 0.7 - 0.04], 0.07, 0.04, { c: YELLOW }); }, mat, low));
        this.armR = new THREE.Group(); this.armR.position.set(0.05, 0.6, 0.96); this.torso.add(this.armR); this.gun = new THREE.Group(); this.gun.position.set(0.1, -0.12, 0.02); this.armR.add(this.gun);
        this.armR.add(mk((k) => { k.limb([-0.05, 0.1, 0], [0.1, -0.12, 0.02], 0.17, 0.16, { c: G1 }); }, mat, low));
        this.pod = new THREE.Group(); this.pod.position.set(-0.1, 1.32, -0.62); this.torso.add(this.pod);
        this.legs = [-1, 1].map((s) => {
            const g = { s, x: 0, z: 0, y: 0, t: 1, fx: 0, fz: 0, tx: 0, tz: 0, yaw: 0 };
            g.thigh = mk((k) => { k.limb([0, 0, 0], [0, L1, 0], 0.17, 0.13, { c: OR }); k.box(0.26, 0.56, 0.28, { b: 0.05, y: L1 * 0.45, x: 0.06, c: CR }); k.ball(0.17, { y: L1, c: G2, seg: 10 }); }, mat, low);
            g.shin = mk((k) => { k.limb([0, 0, 0], [0, L2, 0], 0.12, 0.09, { c: G1 }); k.box(0.3, 0.52, 0.3, { b: 0.06, y: L2 * 0.42, x: 0.05, c: OD }); k.cyl(0.04, 0.04, 0.5, { y: L2 * 0.45, x: -0.14, c: 0xc8ccd4 }); }, mat, low);
            g.foot = mk((k) => { k.box(0.76, 0.17, 0.5, { b: 0.05, y: 0.09, x: 0.06, c: G2 }); k.box(0.26, 0.14, 0.52, { b: 0.04, y: 0.12, x: 0.36, c: YELLOW }); k.cyl(0.12, 0.14, 0.16, { y: 0.2, c: G3 }); }, mat, low);
            scene.add(g.thigh, g.shin, g.foot); return g;
        });
        if (Q.hips) this.hips.add(mk(Q.hips, mat, low)); if (Q.top) this.torso.add(mk(Q.top, mat, low));
        this.torso.scale.set(...Q.s); this.hips.scale.set(1, 1, Q.s[2]);
        // a fuel cell hugged to the front
        this.cargo = new THREE.Group(); this.cargo.position.set(1.05, 0.12, 0); this.cargo.add(mk((k) => { k.cyl(0.36, 0.36, 1.1, { rx: Math.PI / 2, c: 0xd8a030 }); for (const z of [-0.5, 0.5]) k.cyl(0.4, 0.4, 0.14, { rx: Math.PI / 2, z, c: G3 }); k.torus(0.37, 0.05, { c: 0x7dffb0, g: 2.4 }); }, mat, low)); this.torso.add(this.cargo);
        // behind a wall she still shows
        const all = []; for (const o of [this.root, ...this.legs.flatMap((l) => [l.thigh, l.shin, l.foot])]) o.traverse((q) => { if (q.isMesh) all.push(q); });
        for (const q of all) { q.renderOrder = 2; const x = new THREE.Mesh(q.geometry, ghostly); x.renderOrder = 1; q.add(x); }
        this.vx = this.vy = this.lx = this.ly = 0; this.gait = 0; this.bob = 0; this.y = 1.5; this.recoil = 0; this.podKick = 0; this.sway = 0; this.lean = [0, 0]; this.gunKey = ''; this.podKey = ''; this.onStep = null; this.dead = 0;
        // the shield, a shell that lights where it is hit
        this.shU = { uHit: { value: 0 }, uOn: { value: 0 }, uCol: { value: new THREE.Color(0x62c8ff) }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uTime: { value: 0 } };
        this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.55, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.shU, vertexShader: 'varying vec3 vN, vP, vV; void main(){ vN = normalize(normalMatrix * normal); vP = normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: `uniform float uHit, uOn, uTime; uniform vec3 uCol, uDir; varying vec3 vN, vP, vV; void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), 2.6); vec3 q = abs(fract(vP * 5.0) - 0.5); float g = smoothstep(0.42, 0.5, max(q.x, max(q.y, q.z))); float h = uHit * smoothstep(0.1, 0.9, dot(vP, uDir)); gl_FragColor = vec4(uCol * (f * (0.13 * uOn + uHit) + g * (h * 1.2 + 0.05 * uOn) + h * 0.5), 1.0); }` }));
        this.shield.position.y = 1.5; this.root.add(this.shield);
        this.drones = [0, 1, 2].map(() => { const d = mk((k) => { k.ball(0.2, { c: OR, sy: 0.75 }); k.torus(0.22, 0.03, { rx: Math.PI / 2, c: G3 }); k.ball(0.09, { x: 0.15, c: 0x9fe8ff, g: 2.6 }); k.cyl(0.03, 0.03, 0.2, { x: 0.24, y: -0.08, rz: Math.PI / 2, c: G1 }); }, mat, low); scene.add(d); d.visible = false; return d; });
    }
    setGun(g) { const key = `${g.id}${g.dmg}${g.sig}`; if (key === this.gunKey) return; this.gunKey = key; this.gun.children.forEach((c) => c.geometry.dispose()); this.gun.clear(); this.gun.add(over(mk((k) => { GUNS[g.id](k, g); if (g.sig) { k.torus(0.26, 0.035, { x: 0.42, ry: Math.PI / 2, c: 0xffe070, g: 2.4 }); } }, this.mat, this.low))); }
    setPod(wh, rack) { const key = `${wh}${rack}`; if (key === this.podKey) return; this.podKey = key; this.pod.children.forEach((c) => c.geometry.dispose()); this.pod.clear(); const n = wh === 'swarm' ? 9 : rack > 1 ? 6 : 4, w = n === 9 ? 3 : 2, h = n / w; this.pod.add(over(mk((k) => { k.box(0.78, 0.14 + h * 0.2, 0.14 + w * 0.22, { b: 0.05, c: G2 }); for (let i = 0; i < n; i++) { const y = (Math.floor(i / w) - (h - 1) / 2) * 0.2, z = ((i % w) - (w - 1) / 2) * 0.21; k.cyl(0.085, 0.085, 0.1, { x: 0.38, y, z, rz: Math.PI / 2, c: G3 }); k.ball(0.065, { x: 0.41, y, z, seg: 8, c: WARHEADS[wh].color, g: 0.8 }); } k.box(0.3, 0.2, 0.2, { x: -0.1, y: -0.24, c: G1 }); }, this.mat, this.low))); }

    dispose() { this.scene.remove(this.root); for (const o of [...this.legs.flatMap((l) => [l.thigh, l.shin, l.foot]), ...this.drones]) { this.scene.remove(o); o.geometry.dispose(); } this.root.traverse((q) => q.geometry?.dispose()); this.mat.dispose(); }

    place(m) { this.lx = m.x; this.ly = m.y; this.vx = this.vy = 0; for (const l of this.legs) { const c = Math.cos(m.face), s = Math.sin(m.face); l.x = l.fx = l.tx = m.x - s * l.s * WIDE; l.z = l.fz = l.tz = m.y + c * l.s * WIDE; l.t = 1; l.y = 0; l.yaw = m.face; } }

    update(dt, time, G) {
        const m = G.m;
        // the speed she really has: against a wall the legs stand still, whatever the stick says
        if (dt > 0) { const ax = (m.x - this.lx) / dt, ay = (m.y - this.ly) / dt, q = Math.min(1, dt * 18); if (Math.hypot(ax, ay) < 40) { this.vx += (ax - this.vx) * q; this.vy += (ay - this.vy) * q; } } this.lx = m.x; this.ly = m.y; const vx = this.vx, vy = this.vy;
        const sp = Math.hypot(vx, vy), down = !!G.R.over; this.setGun(G.R.guns[G.R.gi]); this.setPod(G.R.wh, G.R.rt.rack);
        this.dead += ((down ? 1 : 0) - this.dead) * Math.min(1, dt * (down ? 2.5 : 20)); const D = this.dead;
        this.root.position.set(m.x, 0, m.y);
        // feet
        const c = Math.cos(m.face), s = Math.sin(m.face), dash = m.dashT > 0;
        // How hard she is walking, 0 to 1. A foot is planted `half` metres ahead of the hip and stays there until it is that far
        // behind: long strides at any speed, only slower, lower and quieter ones when she is in no hurry.
        this.gait += (Math.min(1, sp / 6) - this.gait) * Math.min(1, dt * 6); const w = this.gait, half = 0.62 + 0.4 * w, dur = dash ? 0.09 : 0.44 - 0.23 * w, lift = 0.24 + 0.2 * w, go = sp > 0.3, ux = go ? vx / sp : 0, uz = go ? vy / sp : 0, H = half * Math.min(1, sp / 0.9);
        for (const l of this.legs) { l.hx = m.x - s * l.s * WIDE; l.hz = m.y + c * l.s * WIDE; l.along = (l.x - l.hx) * ux + (l.z - l.hz) * uz; l.off = Math.hypot(l.x - l.hx, l.z - l.hz); }
        for (const l of this.legs) {
            const o = this.legs[l.s < 0 ? 1 : 0];
            if (l.t >= 1) {
                const last = o.t >= 1 && l.along <= o.along, stood = Math.abs(l.along - o.along) < half * 0.5;        // from a stand the first step comes at once
                const due = go ? (last && l.along < (stood ? -0.08 : -H * 0.92)) || (o.t > 0.6 && l.along < -H * 1.1) || l.off > half + 0.45 : l.off > 0.16 && o.t >= 1 && l.off >= o.off;
                if (due) { l.t = 0; l.fx = l.x; l.fz = l.z; }
            }
            if (l.t < 1) {
                l.t = Math.min(1, l.t + dt / dur); const k = l.t * l.t * (3 - 2 * l.t), wx = l.hx + ux * H, wz = l.hz + uz * H; l.x = l.fx + (wx - l.fx) * k; l.z = l.fz + (wz - l.fz) * k; l.y = Math.sin(Math.PI * l.t ** 0.85) * (dash ? 0.12 : lift);
                let dy = m.face + l.s * 0.1 - l.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); l.yaw += dy * k; if (l.t >= 1) { l.y = 0; if (sp > 0.6) { this.bob = -0.1 * w * w; this.onStep?.(l.x, l.z, w); } }
            }
        }
        const air = this.legs.reduce((q, l) => q + l.y, 0);
        this.bob += (0 - this.bob) * Math.min(1, dt * 9); const breathe = Math.sin(time * 1.9) * 0.018;
        const Y = (dash ? 1.2 : 1.46 - 0.06 * w) + this.bob + air * 0.09 + breathe - D * 0.88;
        this.y += (Y - this.y) * Math.min(1, dt * 16);
        // the body leans into a turn of speed
        this.lean[0] += (vx * 0.022 - this.lean[0]) * Math.min(1, dt * 7); this.lean[1] += (vy * 0.022 - this.lean[1]) * Math.min(1, dt * 7);
        this.hips.position.y = this.y; this.hips.rotation.set(0, -m.face, 0);
        this.sway += ((this.legs[0].y - this.legs[1].y) * (0.04 + 0.13 * w * w) - this.sway) * Math.min(1, dt * (12 + 14 * w));
        this.recoil += (0 - this.recoil) * Math.min(1, dt * 14); this.podKick += (0 - this.podKick) * Math.min(1, dt * 8);
        this.torso.position.set(0, this.y + 0.24, 0); this.torso.rotation.set(0, 0, 0); this.torso.rotateOnWorldAxis(X, this.lean[1] + this.sway * c); this.torso.rotateOnWorldAxis(Z, -this.lean[0] - this.sway * s); this.torso.rotateY(-m.aim); if (D > 0.01) this.torso.rotateZ(-0.55 * D);
        this.gun.position.x = 0.1 - this.recoil * 0.28; this.armR.rotation.z = -D * 0.8; this.armL.rotation.z = Math.sin(time * 1.3) * 0.05 - D * 0.9 + (dash ? -0.4 : 0) + (m.carry ? 0.35 : 0); this.pod.position.x = -0.1 - this.podKick * 0.3;
        for (const l of this.legs) {
            A.set(m.x - s * l.s * HIP, this.y, m.y + c * l.s * HIP); B.set(l.x, l.y + 0.24, l.z); D3.subVectors(B, A); let d = D3.length(); const max = L1 + L2 - 0.02; if (d > max) { D3.multiplyScalar(max / d); B.addVectors(A, D3); d = max; }
            const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); D3.normalize();
            // the knee goes backwards, as on a bird
            K.set(-c, 0.15, -s).addScaledVector(D3, -(-c * D3.x + 0.15 * D3.y - s * D3.z)).normalize(); KN.copy(A).addScaledVector(D3, a).addScaledVector(K, h);
            bone(l.thigh, A, KN, c, s); bone(l.shin, KN, B, c, s); l.foot.position.set(B.x, B.y - 0.24, B.z); l.foot.rotation.set(0, -l.yaw, 0);
        }
        const S = this.shU, on = m.pow.ward > 0 ? 3 : m.shield > 1 ? 0.5 + 0.5 * m.shield / G.S.shield : 0; S.uOn.value += (on - S.uOn.value) * Math.min(1, dt * 6); S.uHit.value = Math.max(0, S.uHit.value - dt * 3.2); S.uCol.value.set(m.pow.ward > 0 ? 0xffe08a : 0x62c8ff); this.shield.visible = S.uOn.value > 0.02 || S.uHit.value > 0.02;
        const nd = G.R.perks.drone || 0; this.drones.forEach((d, i) => { d.visible = i < nd && !down; if (d.visible) { const a = time * 0.9 + i * 2.1; d.position.set(m.x + Math.cos(a) * 1.25, 2.5 + Math.sin(time * 2.3 + i) * 0.12, m.y + Math.sin(a) * 1.25); d.rotation.y = -m.aim; } });
        this.cargo.visible = !!m.carry;
        const flash = m.inv > 0.05 && m.hitT < 0.3 && !down && Math.sin(time * 60) > 0; this.mat.emissive.setHex(flash ? 0x802010 : 0);
    }
    hit(a) { this.shU.uHit.value = 1; this.shU.uDir.value.set(Math.cos(a), 0.1, Math.sin(a)); }
}
const YELLOW = 0xe6b437;
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), A = new THREE.Vector3(), B = new THREE.Vector3(), D3 = new THREE.Vector3(), K = new THREE.Vector3(), KN = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), MM = new THREE.Matrix4();
function bone(mesh, a, b, c, s) { T1.subVectors(b, a).normalize(); K.set(c, 0, s); T2.crossVectors(K, T1).normalize(); K.crossVectors(T1, T2).normalize(); MM.makeBasis(K, T1, T2); mesh.quaternion.setFromRotationMatrix(MM); mesh.position.copy(a); }
