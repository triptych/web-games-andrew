// The gun in your hands: four procedural models in their own scene, drawn after the world with the
// depth buffer cleared so they never clip into rock. Bob while walking, kick on firing, sway with
// the look, dip on switching.

import * as THREE from 'three';
import { retroTexture } from './stage.js';

function mat(color, emissive = 0x000000, e = 0, map = null) {
    return new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: e, map });
}

function box(w, h, d, m, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    return o;
}
function cyl(r, len, m, x = 0, y = 0, z = 0, seg = 10) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
    o.rotation.x = Math.PI / 2;
    o.position.set(x, y, z);
    return o;
}

function buildGun(id) {
    const g = new THREE.Group();
    const tex = retroTexture('assets/art/tex_hull.png');
    const body = mat(0x8a909c, 0, 0, tex), dark = mat(0x22252d), hull = mat(0xe8e2d6, 0, 0, tex), orange = mat(0xd8742a, 0xff6a10, 0.25);
    const glove = mat(0x4a3a2e);
    const glow = { pistol: mat(0x7fe8ff, 0x3fd0ff, 1.2), shotgun: mat(0xffd27a, 0xffa020, 0.9), rifle: mat(0xa0ffb0, 0x40ff70, 0.9), lance: mat(0xff7a3a, 0xff4a10, 1.4) }[id];
    let muzzle = -0.55;
    if (id === 'pistol') {
        g.add(box(0.07, 0.075, 0.36, body, 0, 0.02, -0.16));          // slide
        g.add(box(0.064, 0.05, 0.3, dark, 0, -0.035, -0.14));         // frame
        g.add(box(0.02, 0.012, 0.3, orange, 0, 0.064, -0.16));        // sight rail
        g.add(box(0.074, 0.022, 0.1, glow, 0, 0.0, -0.05));           // charge cell
        g.add(cyl(0.03, 0.03, orange, 0, 0.02, -0.34));                // emitter ring
        g.add(cyl(0.02, 0.1, glow, 0, 0.02, -0.38));                   // arc coil
        const grip = box(0.058, 0.15, 0.08, dark, 0, -0.12, 0.0);
        grip.rotation.x = 0.25;
        g.add(grip);
        muzzle = -0.45;
    } else if (id === 'shotgun') {
        g.add(box(0.13, 0.12, 0.42, body, 0, 0, -0.1));
        g.add(cyl(0.035, 0.46, dark, -0.035, 0.03, -0.42));
        g.add(cyl(0.035, 0.46, dark, 0.035, 0.03, -0.42));
        g.add(box(0.11, 0.07, 0.2, hull, 0, -0.07, -0.3));
        g.add(box(0.08, 0.16, 0.12, dark, 0, -0.12, 0.08));
        g.add(box(0.02, 0.05, 0.18, glow, 0.07, 0.02, -0.15));
        muzzle = -0.66;
    } else if (id === 'rifle') {
        g.add(box(0.1, 0.13, 0.55, body, 0, 0, -0.18));
        g.add(cyl(0.025, 0.4, dark, 0, 0.02, -0.62));
        g.add(box(0.06, 0.18, 0.09, hull, 0, -0.14, -0.22));
        g.add(box(0.05, 0.05, 0.2, glow, 0, 0.09, -0.1));
        g.add(box(0.08, 0.14, 0.12, dark, 0, -0.12, 0.08));
        muzzle = -0.82;
    } else {
        g.add(cyl(0.075, 0.6, hull, 0, 0, -0.25, 12));
        for (let k = 0; k < 4; k++) g.add(cyl(0.085, 0.04, glow, 0, 0, -0.1 - k * 0.13, 12));
        g.add(cyl(0.04, 0.2, dark, 0, 0, -0.62));
        g.add(box(0.08, 0.16, 0.12, dark, 0, -0.13, 0.05));
        g.add(box(0.14, 0.05, 0.3, orange, 0, 0.08, -0.2));
        muzzle = -0.72;
    }
    // the commander's gloved hand on the grip
    g.add(box(0.1, 0.09, 0.13, glove, 0.005, -0.16, 0.05));
    g.add(box(0.11, 0.12, 0.16, glove, 0.01, -0.24, 0.1));
    g.userData.muzzle = muzzle;
    g.userData.glow = glow;
    return g;
}

export class ViewModel {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
        this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x302820, 1.3));
        this.sun = new THREE.DirectionalLight(0xffffff, 1.2);
        this.sun.position.set(1, 2, 1);
        this.scene.add(this.sun);
        this.guns = {};
        for (const id of ['pistol', 'shotgun', 'rifle', 'lance']) {
            const g = buildGun(id);
            g.visible = false;
            this.scene.add(g);
            this.guns[id] = g;
        }
        this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.scene.add(this.flash);
        this.cur = null; this.kick = 0; this.bob = 0; this.dip = 0; this.sway = { x: 0, y: 0 }; this.flashT = 0;
    }
    setGun(id) {
        if (this.cur === id) return;
        if (this.cur) this.guns[this.cur].visible = false;
        this.cur = id; this.guns[id].visible = true; this.dip = 1;
    }
    fire(id) {
        const k = { pistol: 0.6, shotgun: 1.4, rifle: 0.35, lance: 1.8 }[id] || 0.6;
        this.kick = Math.min(2, this.kick + k);
        this.flashT = 0.06;
        this.flash.material.color.setHex({ pistol: 0x9fe8ff, shotgun: 0xffd080, rifle: 0xb0ffc0, lance: 0xff9050 }[id]);
    }
    update(dt, { speed = 0, ground = true, look = { x: 0, y: 0 }, aspect = 1, t = 0 }) {
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        this.bob += dt * (ground ? speed * 1.1 : 0);
        this.kick = Math.max(0, this.kick - dt * 7);
        this.dip = Math.max(0, this.dip - dt * 4);
        this.sway.x += (-look.x * 0.6 - this.sway.x) * Math.min(1, dt * 10);
        this.sway.y += (-look.y * 0.6 - this.sway.y) * Math.min(1, dt * 10);
        const g = this.guns[this.cur];
        if (!g) return;
        const amp = Math.min(1, speed / 9);
        const bx = Math.sin(this.bob) * 0.018 * amp, by = -Math.abs(Math.cos(this.bob)) * 0.016 * amp;
        // narrow phones: pull the gun in so it stays on screen
        const side = aspect < 1 ? 0.13 : 0.24;
        g.position.set(side + bx + this.sway.x * 0.08, -0.25 + by - this.dip * 0.25 + this.sway.y * 0.05 + Math.sin(t * 1.6) * 0.004, -0.66 + this.kick * 0.07);
        g.rotation.set(this.kick * 0.12 + this.sway.y * 0.2, 0.1 + this.sway.x * 0.2, 0);
        this.flashT -= dt;
        this.flash.material.opacity = this.flashT > 0 ? 1 : 0;
        this.flash.position.set(g.position.x, g.position.y + 0.03, g.position.z + g.userData.muzzle);
        this.flash.rotation.z = t * 37;
        g.userData.glow.emissiveIntensity = 0.8 + Math.sin(t * 6) * 0.3 + this.kick * 0.5;
    }
}
