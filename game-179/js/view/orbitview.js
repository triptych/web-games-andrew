// Orbit: Kessra below (the fal planet map on a sphere with an atmosphere rim and storm flashes),
// the Lantern (Meshy) holding station, the broken Aurelian Grace tumbling in pieces, and stars.
// The backdrop for the title, the ship screens, the debrief and the endings.

import * as THREE from 'three';
import { Prop } from './models.js';
import { retroTexture } from './stage.js';

const ATMO_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const ATMO_FS = `uniform vec3 color; uniform float power; varying vec3 vN; varying vec3 vV;
void main(){ float f = 1.0 - max(dot(vN, vV), 0.0); f = pow(clamp(f, 0.0, 1.0), power); gl_FragColor = vec4(color * f * 1.6, f); }`;

export class OrbitView {
    constructor(stage) {
        this.stage = stage;
        const scene = this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, stage.aspect, 0.5, 4000);

        // stars
        const N = 1800, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
            const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 1500;
            const s = Math.sqrt(1 - u * u);
            pos[i * 3] = Math.cos(a) * s * r; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = Math.sin(a) * s * r;
            const w = 0.5 + Math.random() * 0.5, tint = Math.random();
            col[i * 3] = w * (tint > 0.8 ? 1 : 0.85); col[i * 3 + 1] = w * 0.9; col[i * 3 + 2] = w * (tint < 0.3 ? 1 : 0.85);
        }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true }));
        scene.add(this.stars);

        // Kessra
        const tex = retroTexture('assets/art/planet.jpg', { repeat: false, nearest: false });
        tex.wrapS = THREE.RepeatWrapping;
        this.planet = new THREE.Mesh(new THREE.SphereGeometry(220, 64, 40), new THREE.MeshLambertMaterial({ map: tex }));
        this.planet.position.set(0, -260, -120);
        this.planet.rotation.z = 0.35;
        scene.add(this.planet);
        this.atmo = new THREE.Mesh(new THREE.SphereGeometry(232, 64, 40), new THREE.ShaderMaterial({
            vertexShader: ATMO_VS, fragmentShader: ATMO_FS, uniforms: { color: { value: new THREE.Color(0xff9a5a) }, power: { value: 2.6 } },
            transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
        }));
        this.atmo.position.copy(this.planet.position);
        scene.add(this.atmo);

        this.sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
        this.sun.position.set(-300, 160, 120);
        scene.add(this.sun);
        scene.add(new THREE.AmbientLight(0x30364a, 1.1));
        this.stormLight = new THREE.PointLight(0xbfd8ff, 0, 140, 1.2);
        scene.add(this.stormLight);

        // the Lantern, with its running light
        this.lantern = new Prop('lantern', { ownMaterials: false });
        this.ship = new THREE.Group();
        this.ship.add(this.lantern.root);
        this.lamp = new THREE.PointLight(0xffb060, 3, 30, 1.5);
        this.lamp.position.set(0, 4, 0);
        this.ship.add(this.lamp);
        scene.add(this.ship);
        this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060 }));
        this.beacon.position.set(0, 7.2, 0);
        this.ship.add(this.beacon);

        // the Aurelian Grace, in pieces
        this.debris = [];
        const hull = new THREE.MeshLambertMaterial({ color: 0xe8e4dc }), dark = new THREE.MeshLambertMaterial({ color: 0x2a2c34 }), gold = new THREE.MeshLambertMaterial({ color: 0xc8a050, emissive: 0x402000 });
        for (let k = 0; k < 26; k++) {
            const big = k < 5;
            const w = big ? 8 + Math.random() * 10 : 1 + Math.random() * 3;
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, w * (0.3 + Math.random() * 0.4), w * (0.4 + Math.random() * 0.6)), [hull, dark, gold][k % 7 === 0 ? 2 : k % 3 === 0 ? 1 : 0]);
            m.position.set(-40 - Math.random() * 120, -10 + Math.random() * 40, -60 - Math.random() * 140);
            m.userData.spin = new THREE.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2);
            m.userData.drift = new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.3);
            m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            scene.add(m);
            this.debris.push(m);
        }
        this.flashT = 2;
        this.shot = 'ship';            // ship | title | wide
    }

    setShot(shot) { this.shot = shot; }

    frame(dt, time) {
        this.stage.resize();
        const cam = this.camera;
        cam.aspect = this.stage.aspect;
        cam.updateProjectionMatrix();
        this.planet.rotation.y = time * 0.008;
        for (const d of this.debris) {
            d.rotation.x += d.userData.spin.x * dt; d.rotation.y += d.userData.spin.y * dt; d.rotation.z += d.userData.spin.z * dt;
            d.position.addScaledVector(d.userData.drift, dt);
        }
        // the Lantern holds station with a slow drift
        this.ship.position.set(Math.sin(time * 0.1) * 0.8, Math.sin(time * 0.23) * 0.5, 0);
        this.ship.rotation.set(Math.sin(time * 0.17) * 0.04, 0.5 + Math.sin(time * 0.05) * 0.1, Math.sin(time * 0.13) * 0.05);
        this.beacon.visible = Math.sin(time * 3) > 0.6;
        // storms flicker on the night side
        this.flashT -= dt;
        if (this.flashT <= 0) {
            this.flashT = 0.6 + Math.random() * 3;
            const a = Math.random() * 6.28, b = Math.random() * 0.6 - 0.1;
            this.stormLight.position.set(this.planet.position.x + Math.cos(a) * 225 * Math.cos(b), this.planet.position.y + 225 * Math.sin(b + 0.6), this.planet.position.z + Math.sin(a) * 225 * Math.cos(b));
            this.stormLight.intensity = 400;
        }
        this.stormLight.intensity *= Math.max(0, 1 - dt * 9);
        // camera: a slow orbit; portrait phones pull back so the ship stays in frame
        const narrow = this.stage.aspect < 1;
        const dist = (this.shot === 'title' ? 34 : this.shot === 'wide' ? 60 : 30) * (narrow ? 1.6 : 1);
        const a = time * 0.04 + (this.shot === 'title' ? 0.9 : 0.4);
        cam.position.set(Math.sin(a) * dist, 6 + Math.sin(time * 0.07) * 2, Math.cos(a) * dist);
        const look = this.shot === 'ship' && !narrow ? new THREE.Vector3(-6, -2, 0) : new THREE.Vector3(0, -3, 0);
        cam.lookAt(look);
        this.stage.begin();
        this.stage.draw(this.scene, cam);
    }
}
