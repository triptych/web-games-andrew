// Time of day and weather: the sky dome, sun and moon light, fog, stars, clouds, fireflies and rain.
import * as THREE from 'three';
import * as K from './look.js';

// hour → [sky top, horizon, light colour, light strength, ambient strength]
const KEYS = [
    [0, 0x060a20, 0x141c3c, 0x7a8ac8, 0.25, 0.32],
    [4.5, 0x0a1030, 0x2a2848, 0x7a8ac8, 0.22, 0.3],
    [6, 0x5a7ab8, 0xf4c0a0, 0xffd0a8, 1.0, 0.66],
    [8, 0x4a92e0, 0xcfe4f4, 0xfff4e0, 1.4, 0.82],
    [16, 0x4a8ee0, 0xd8e8ec, 0xfff4e0, 1.4, 0.82],
    [18.5, 0x4a5aa0, 0xf4a070, 0xffc080, 1.0, 0.62],
    [20, 0x1a2052, 0x5a3e6a, 0x9a8ad0, 0.4, 0.38],
    [21.5, 0x080c26, 0x18203e, 0x7a8ac8, 0.25, 0.32],
    [24, 0x060a20, 0x141c3c, 0x7a8ac8, 0.25, 0.32],
];
const _a = new THREE.Color(), _b = new THREE.Color();
function sample(hour) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hour) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = (hour - A[0]) / (B[0] - A[0]);
    const mix = (k) => _a.set(A[k]).lerp(_b.set(B[k]), t).clone();
    return { top: mix(1), horizon: mix(2), light: mix(3), sun: A[4] + (B[4] - A[4]) * t, amb: A[5] + (B[5] - A[5]) * t };
}
const GREY = new THREE.Color(0x8a9098);

export class Sky {
    constructor(scene, { shadows = false } = {}) {
        this.scene = scene;
        this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({
            uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } },
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 uTop; uniform vec3 uHor; varying vec3 vP; void main(){ float t = smoothstep(-0.05, 0.55, vP.y); gl_FragColor = vec4(mix(uHor, uTop, t), 1.0); }',
            side: THREE.BackSide, depthWrite: false, fog: false,
        }));
        this.dome.renderOrder = -10;
        scene.add(this.dome);
        this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a5040, 0.6);
        scene.add(this.hemi);
        this.sun = new THREE.DirectionalLight(0xffffff, 1.2);
        this.sun.castShadow = shadows;
        if (shadows) {
            this.sun.shadow.mapSize.set(2048, 2048);
            const c = this.sun.shadow.camera; c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.near = 1; c.far = 140;
            this.sun.shadow.bias = -0.0006;
            this.sun.shadow.normalBias = 0.04;
        }
        scene.add(this.sun, this.sun.target);
        // the sun and moon discs
        this.disc = new THREE.Mesh(new THREE.CircleGeometry(30, 20), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, transparent: true }));
        scene.add(this.disc);
        // stars
        const sp = [];
        for (let i = 0; i < 700; i++) {
            const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, y = Math.abs(u) * 0.9 + 0.08, r = Math.sqrt(1 - y * y);
            sp.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800);
        }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
        this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
        scene.add(this.stars);
        // clouds
        this.clouds = new THREE.Group();
        const cg = K.merge([K.part(K.ico(10, 1), 0xffffff, { sy: 0.45 }), K.part(K.ico(8, 1), 0xffffff, { x: 10, y: -1, sy: 0.4 }), K.part(K.ico(7, 1), 0xffffff, { x: -9, y: -1, sy: 0.4 })]);
        this.cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, fog: false, depthWrite: false });
        for (let i = 0; i < 16; i++) {
            const c = new THREE.Mesh(cg, this.cloudMat);
            c.position.set(Math.random() * 900 - 250, 90 + Math.random() * 40, Math.random() * 900 - 250);
            c.scale.setScalar(0.8 + Math.random() * 1.2);
            c.rotation.y = Math.random() * 6;
            this.clouds.add(c);
        }
        scene.add(this.clouds);
        // fireflies around the player at night
        const F = 140;
        this.ffPos = new Float32Array(F * 3); this.ffSeed = new Float32Array(F * 4);
        for (let i = 0; i < F; i++) { this.ffSeed.set([Math.random() * 50 - 25, Math.random() * 50 - 25, 0.6 + Math.random() * 2.4, Math.random() * 6.28], i * 4); }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(this.ffPos, 3));
        this.ffMat = new THREE.PointsMaterial({ color: 0xe8ff8a, size: 0.32, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: dotTexture() });
        this.fireflies = new THREE.Points(fg, this.ffMat);
        this.fireflies.frustumCulled = false;
        scene.add(this.fireflies);
        // rain
        const R = 1400;
        this.rainPos = new Float32Array(R * 6);
        for (let i = 0; i < R; i++) { const x = Math.random() * 60 - 30, y = Math.random() * 30, z = Math.random() * 60 - 30; this.rainPos.set([x, y, z, x + 0.05, y - 0.7, z], i * 6); }
        const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
        this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8c0d8, transparent: true, opacity: 0.45 }));
        this.rain.frustumCulled = false;
        scene.add(this.rain);
        this.night = 0;
        this.state = null;
    }

    /** Set the sky for an hour (0–24, may be past 24) and weather, centred on the focus point. */
    update({ hour, weather, focus, cam, dt, time, zone, caveFog, caveLight, glow }) {
        const scene = this.scene;
        const h = ((hour % 24) + 24) % 24;
        const S = sample(h);
        const wet = weather === 'rain' ? 0.6 : weather === 'cloudy' ? 0.35 : weather === 'mist' ? 0.3 : 0;
        S.top.lerp(GREY, wet); S.horizon.lerp(GREY, wet * 0.8);
        if (wet) { S.top.multiplyScalar(1 - wet * 0.35); S.horizon.multiplyScalar(1 - wet * 0.25); }
        this.night = h >= 20.5 || h < 5 ? 1 : h >= 19 ? (h - 19) / 1.5 : h < 6.5 ? 1 - (h - 5) / 1.5 : 0;
        const inCave = zone !== 'over';
        this.dome.visible = this.stars.visible = this.clouds.visible = this.disc.visible = !inCave;
        this.dome.position.copy(cam);
        this.stars.position.copy(cam);
        this.dome.material.uniforms.uTop.value.copy(S.top);
        this.dome.material.uniforms.uHor.value.copy(S.horizon);
        this.stars.material.opacity = this.night * (1 - wet);
        this.cloudMat.opacity = 0.55 + wet * 0.4;
        this.cloudMat.color.copy(S.horizon).lerp(new THREE.Color(0xffffff), 0.5 - this.night * 0.3);
        for (const c of this.clouds.children) { c.position.x += dt * 1.5; if (c.position.x > 650) c.position.x = -250; }
        // the sun goes over from east to west; at night the moon lights from the other side
        const sunA = ((h - 6) / 12) * Math.PI;
        const up = Math.sin(sunA);
        const dir = up > -0.1 ? new THREE.Vector3(Math.cos(sunA), Math.max(0.25, up), 0.35) : new THREE.Vector3(-Math.cos(sunA + Math.PI), 0.7, -0.4);
        dir.normalize();
        this.sun.position.copy(focus).addScaledVector(dir, 70);
        this.sun.target.position.copy(focus);
        this.sun.color.copy(S.light);
        this.sun.intensity = S.sun * (1 - wet * 0.55);
        this.hemi.intensity = S.amb * (1 - wet * 0.2) * 1.15;
        this.hemi.color.copy(S.horizon).lerp(new THREE.Color(0xffffff), 0.4);
        this.disc.position.copy(cam).addScaledVector(dir, 700);
        this.disc.lookAt(cam);
        this.disc.material.color.set(up > -0.1 ? 0xfff2c8 : 0xe8eeff);
        this.disc.material.opacity = 1 - wet;
        this.disc.scale.setScalar(up > -0.1 ? 1 : 0.7);
        // fog
        const fogCol = S.horizon.clone().lerp(S.top, 0.25);
        let near = 60, far = 260;
        if (weather === 'mist') { near = 6; far = 70; fogCol.lerp(new THREE.Color(0xd8dde4), 0.5 - this.night * 0.4); }
        else if (weather === 'rain') { near = 25; far = 150; }
        if (inCave) {
            fogCol.set(caveFog); near = 8; far = 38;
            this.hemi.intensity = 0.32; this.hemi.color.set(caveLight); this.hemi.groundColor.set(0x101018);
            this.sun.intensity = 0.15;
        } else this.hemi.groundColor.set(0x5a5040).lerp(new THREE.Color(0x0a0a18), this.night);
        scene.fog.color.copy(fogCol); scene.fog.near = near; scene.fog.far = far;
        scene.background = fogCol;
        // fireflies: night, outdoors, not in the rain
        const ffOn = !inCave && weather !== 'rain' ? this.night : 0;
        this.ffMat.opacity = ffOn * (0.6 + Math.sin(time * 3) * 0.2);
        this.fireflies.visible = ffOn > 0.01;
        if (this.fireflies.visible) {
            for (let i = 0; i < this.ffPos.length / 3; i++) {
                const s = this.ffSeed, o = i * 4;
                this.ffPos[i * 3] = focus.x + s[o] + Math.sin(time * 0.4 + s[o + 3]) * 2;
                this.ffPos[i * 3 + 1] = focus.y + s[o + 2] + Math.sin(time * 0.9 + s[o + 3] * 2) * 0.4;
                this.ffPos[i * 3 + 2] = focus.z + s[o + 1] + Math.cos(time * 0.35 + s[o + 3]) * 2;
            }
            this.fireflies.geometry.attributes.position.needsUpdate = true;
        }
        // rain
        this.rain.visible = !inCave && weather === 'rain';
        if (this.rain.visible) {
            const P = this.rainPos;
            for (let i = 0; i < P.length; i += 6) {
                P[i + 1] -= dt * 26; P[i + 4] -= dt * 26;
                if (P[i + 4] < -2) { P[i + 1] += 32; P[i + 4] += 32; }
            }
            this.rain.position.set(focus.x, focus.y, focus.z);
            this.rain.geometry.attributes.position.needsUpdate = true;
        }
        void glow;
        return { night: this.night, wet };
    }
}

let _dot = null;
export function dotTexture() {
    if (_dot) return _dot;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    _dot = new THREE.CanvasTexture(c);
    return _dot;
}
