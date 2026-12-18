// You: a beachcomber in a straw hat and rolled-up trousers. Built from capsules, posed every frame: a walk
// whose stride follows how far you actually moved, a slower wading walk, kneeling to pick something up.

import * as THREE from 'three';
import { ground } from '../sim/shore.js';

const cap = (r, len, mat) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
    m.geometry.translate(0, -len / 2 - r * 0.4, 0);     // pivot at the top
    return m;
};

export class Walker {
    constructor(scene, view) {
        this.view = view;
        const skin = new THREE.MeshStandardMaterial({ color: 0xd9a17c, roughness: 0.75 });
        const shirt = new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.9 });
        const trousers = new THREE.MeshStandardMaterial({ color: 0x3f5370, roughness: 0.9 });
        const straw = new THREE.MeshStandardMaterial({ color: 0xd8c288, roughness: 0.85 });
        const band = new THREE.MeshStandardMaterial({ color: 0x8a4f3a, roughness: 0.8 });
        const hair = new THREE.MeshStandardMaterial({ color: 0x4a3223, roughness: 0.9 });
        const bag = new THREE.MeshStandardMaterial({ color: 0xb89b6e, roughness: 0.95 });

        this.root = new THREE.Group();
        this.hips = new THREE.Group();
        this.root.add(this.hips);
        // legs: thigh (trousers), shin (rolled trousers to mid-calf, then skin), foot
        this.legs = [-1, 1].map((s) => {
            const hip = new THREE.Group();
            hip.position.set(0.1 * s, 0, 0);
            const thigh = cap(0.075, 0.33, trousers);
            const knee = new THREE.Group();
            knee.position.y = -0.44;
            const shin = cap(0.06, 0.3, skin);
            const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.075, 0.12, 10), trousers);
            roll.position.y = -0.04;
            const ankle = new THREE.Group();
            ankle.position.y = -0.4;
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.22), skin);
            foot.position.set(0, -0.02, 0.06);
            ankle.add(foot);
            knee.add(shin, roll, ankle);
            hip.add(thigh, knee);
            this.hips.add(hip);
            return { hip, knee, ankle };
        });
        // torso, leaning from the hips
        this.spine = new THREE.Group();
        this.hips.add(this.spine);
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 4, 12), shirt);
        torso.scale.set(1.12, 1, 0.78);
        torso.position.y = 0.3;
        const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.06, 4, 10), trousers);
        pelvis.scale.set(1.1, 1, 0.8);
        pelvis.position.y = 0.02;
        this.spine.add(torso, pelvis);
        // a canvas satchel on a strap
        const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.08), bag);
        satchel.position.set(0.19, 0.06, 0.06);
        satchel.rotation.z = 0.15;
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 4, 20, Math.PI * 0.9), bag);
        strap.position.set(0.02, 0.36, 0);
        strap.rotation.set(0, Math.PI / 2, 0.75);
        this.spine.add(satchel, strap);
        // head, hair, hat
        this.neck = new THREE.Group();
        this.neck.position.y = 0.62;
        this.spine.add(this.neck);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), skin);
        head.scale.set(0.92, 1.05, 0.98);
        head.position.y = 0.12;
        const hr = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
        hr.position.set(0, 0.13, -0.012);
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hair);
        bun.position.set(0, 0.11, -0.12);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.015, 24), straw);
        brim.position.y = 0.2;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.1, 18), straw);
        crown.position.y = 0.26;
        const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.127, 0.127, 0.025, 18), band);
        hb.position.y = 0.225;
        this.hat = new THREE.Group();
        this.hat.add(brim, crown, hb);
        this.hat.rotation.x = -0.08;
        this.neck.add(head, hr, bun, this.hat);
        // arms
        this.arms = [-1, 1].map((s) => {
            const sh = new THREE.Group();
            sh.position.set(0.2 * s, 0.53, 0);
            const upper = cap(0.05, 0.24, shirt);
            const elbow = new THREE.Group();
            elbow.position.y = -0.31;
            const fore = cap(0.042, 0.22, skin);
            const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), skin);
            hand.position.y = -0.3;
            elbow.add(fore, hand);
            sh.add(upper, elbow);
            this.spine.add(sh);
            return { sh, elbow, s };
        });
        this.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        scene.add(this.root);

        // a soft shadow on the sand
        this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({ map: view.blob, color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
        this.shadow.rotation.x = -Math.PI / 2;
        this.shadow.renderOrder = 1;
        scene.add(this.shadow);

        this.phase = 0;
        this.face = 0;
        this.kneel = 0;
        this.lastX = null; this.lastY = 0;
    }

    visible(on) { this.root.visible = on; this.shadow.visible = on; }

    frame(G, dt, time) {
        const p = G.player;
        if (this.lastX === null) { this.lastX = p.x; this.lastY = p.y; this.face = p.face; }
        const moved = Math.hypot(p.x - this.lastX, p.y - this.lastY);
        this.lastX = p.x; this.lastY = p.y;
        if (moved > 1) this.phase = 0;      // a jump: a new morning
        const wading = p.depth > 0.05;
        const stride = wading ? 0.6 : 0.72;
        if (moved < 1) this.phase += (moved / stride) * Math.PI;
        // turn smoothly toward where you're facing
        let d = p.face - this.face;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.face += d * Math.min(1, dt * 10);
        const kneelGoal = p.kneel > 0 ? 1 : 0;
        this.kneel += (kneelGoal - this.kneel) * Math.min(1, dt * 9);
        const speed = moved / Math.max(dt, 1e-4);
        const walk = Math.min(1, speed / 1.6) * (1 - this.kneel);

        const gh = ground(p.x, p.y);
        this.root.position.set(p.x, gh, -p.y);
        this.root.rotation.y = Math.atan2(Math.cos(this.face), -Math.sin(this.face));   // local +z → (cos f, sin f) in the sim
        const ph = this.phase;
        const bob = Math.abs(Math.sin(ph)) * 0.035 * walk;
        const K = this.kneel;
        this.hips.position.y = 0.9 + bob - K * 0.42;
        this.spine.rotation.x = 0.05 * walk + K * 0.45 + (wading ? 0.06 : 0);
        this.spine.rotation.y = Math.sin(ph) * 0.12 * walk;
        this.neck.rotation.x = -K * 0.1 + Math.sin(time * 0.6) * 0.02;
        this.neck.rotation.y = Math.sin(time * 0.31) * 0.12 * (1 - walk);
        const lift = wading ? 1.4 : 1;
        this.legs.forEach((L, i) => {
            const s = i ? 1 : -1;
            // the foot sits sin(φ) ahead of the hip, so it travels forward while cos(φ) > 0: that is the swing, when the
            // knee bends to lift it; while cos(φ) < 0 it is planted and the leg straightens and pushes back
            const a = Math.sin(ph + (i ? Math.PI : 0));
            const swing = a * 0.48 * walk;
            const bend = Math.max(0, Math.cos(ph + (i ? Math.PI : 0))) * 0.75 * walk * lift;
            // kneel: one knee down, one foot planted
            const kHip = i ? -1.55 : -0.25, kKnee = i ? 1.45 : 2.0;
            L.hip.rotation.x = -swing * (1 - K) + kHip * K;
            L.knee.rotation.x = bend * (1 - K) + kKnee * K;
            L.ankle.rotation.x = -bend * 0.3 * (1 - K) + (i ? 0.1 : -0.7) * K;
            L.hip.rotation.z = s * 0.03;
        });
        this.arms.forEach((A, i) => {
            const a = Math.sin(ph + (i ? 0 : Math.PI));
            const reach = i === 1 ? K : K * 0.3;
            A.sh.rotation.x = -a * 0.42 * walk - reach * 1.1 + 0.05;
            A.sh.rotation.z = A.s * (0.08 + 0.05 * (1 - walk));
            A.elbow.rotation.x = -(0.25 + 0.2 * walk) * (1 - reach) - reach * 0.2;
        });
        this.shadow.position.set(p.x, gh + 0.015, -p.y);
        this.shadow.scale.setScalar(0.9 + K * 0.2);
    }
}
