// What you hold and what you read in the garden under the well: the tin
// watering can in your hand (it dips at the pool, tips over a bed and shows how
// much water is left in it), and the small marks that float at the front of
// each bed (a drop: thirsty; a ring filling up: growing; a sparkle: ready).

import * as THREE from 'three';
import { Acc, limbGeometry, mat } from './forest-kit.js';
import { C } from './grotto-kit.js';
import { clamp, damp, smoothstep } from './util.js';

const V3 = THREE.Vector3;
const SIZE = 0.72;
export const POUR_T = 0.95, DIP_T = 0.8;

export class WateringCan {
    constructor(scene) {
        const acc = new Acc();
        const tin = C('#a9c9bd'), dark = C('#6f9488'), brass = C('#d8b060');
        const body = (v) => (v.y > 0.09 ? brass : v.y < -0.095 ? dark : tin);
        // an open drum: outside, rim and the inside wall, in one turning
        const drum = new THREE.LatheGeometry([[0, -0.1], [0.098, -0.1], [0.1, -0.09], [0.0885, 0.08], [0.092, 0.1], [0.08, 0.1], [0.078, 0.08], [0.086, -0.08], [0, -0.08]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
        acc.add(drum, mat(0, 0, 0, 0, 1), { colorFn: body });
        // the spout, away from you, and its rose
        acc.add(limbGeometry([new V3(0, -0.05, -0.08), new V3(0, 0.0, -0.2), new V3(0, 0.1, -0.31)], 0.026, 0.015, 8, 8), mat(0, 0, 0, 0, 1), { color: dark });
        acc.add(new THREE.CylinderGeometry(0.04, 0.016, 0.035, 12), mat(0, 0.115, -0.325, 0, 1, 1, 1, -0.75), { color: brass });
        // the handle over the top, front to back
        acc.add(new THREE.TorusGeometry(0.092, 0.009, 6, 16, Math.PI), mat(0, 0.09, 0, Math.PI / 2, 1, 1.15, 1), { color: brass });
        this.tin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide, emissive: 0x2c4a4a, emissiveIntensity: 0.4 });
        this.group = new THREE.Group();
        this.group.add(new THREE.Mesh(acc.build(), this.tin));
        this.water = new THREE.Mesh(new THREE.CircleGeometry(0.079, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5fe0cc }));
        this.group.add(this.water);
        this.group.scale.setScalar(SIZE);
        this.group.visible = false;
        this.level = 1;
        this.up = 0;
        this.pourT = this.dipT = 0;
        this.tip = new V3();
        this._o = new V3();
        this._e = new THREE.Euler();
        this._q = new THREE.Quaternion();
        scene.add(this.group);
    }

    pour() {
        this.pourT = POUR_T;
        this.dipT = 0;
    }

    dip() {
        this.dipT = DIP_T;
        this.pourT = 0;
    }

    /** `shown`: your hands are free to hold it. `fill` 0..1. `sway`: how briskly you are walking, 0..1. */
    update(dt, camera, shown, fill, bob, sway) {
        this.up = damp(this.up, shown ? 1 : 0, 6, dt);
        this.pourT = Math.max(0, this.pourT - dt);
        this.dipT = Math.max(0, this.dipT - dt);
        this.level = damp(this.level, fill, 5, dt);
        const g = this.group;
        g.visible = this.up > 0.02;
        if (!g.visible) return;
        const D = 0.62;
        const hh = Math.tan((camera.fov * Math.PI) / 360) * D, hw = hh * camera.aspect;
        const u = this.pourT > 0 ? 1 - this.pourT / POUR_T : 0;
        const tilt = this.pourT > 0 ? smoothstep(0, 0.22, u) * (1 - smoothstep(0.75, 1, u)) : 0;
        const v = this.dipT > 0 ? Math.sin((1 - this.dipT / DIP_T) * Math.PI) : 0;
        // held low on the right (closer in on a narrow screen), brought to the middle to pour
        const x = Math.min(0.36, hw * 0.68) * (1 - 0.45 * tilt) + Math.cos(bob) * 0.006 * sway;
        const y = -hh * 0.7 + 0.09 * tilt - 0.16 * v - 0.4 * (1 - this.up) + Math.abs(Math.sin(bob)) * 0.01 * sway;
        this._o.set(x, y, -D - 0.08 * tilt - 0.1 * v).applyQuaternion(camera.quaternion);
        g.position.copy(camera.position).add(this._o);
        g.quaternion.copy(camera.quaternion).multiply(this._q.setFromEuler(this._e.set(0.1 - 0.95 * tilt - 0.5 * v, 0.32 + 0.1 * tilt, 0.04 * Math.sin(bob) * sway, 'YXZ')));
        this.water.visible = this.level > 0.03;
        this.water.position.y = -0.075 + 0.15 * clamp(this.level, 0, 1);
        // the rose's mouth, for the water that comes out of it
        this.tip.set(0, 0.125, -0.34).multiplyScalar(SIZE).applyQuaternion(g.quaternion).add(g.position);
        return tilt;
    }
}

const MARK_VERT = /* glsl */ `
attribute vec3 iPos; attribute vec4 iState; attribute vec3 iCol;
varying vec2 vP; varying vec4 vS; varying vec3 vC;
void main() {
    vP = position.xy * 2.0; vS = iState; vC = iCol;
    vec4 mv = viewMatrix * vec4(iPos, 1.0);
    mv.xy += position.xy * 0.46;
    gl_Position = projectionMatrix * mv;
}`;
// iState: how grown (0..1), how much water is in the soil (0..1), 0 bed / 1 ready, how solid
const MARK_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vP; varying vec4 vS; varying vec3 vC;
void main() {
    if (vS.w < 0.01) discard;
    float r = length(vP), aa = 0.045;
    float disc = 1.0 - smoothstep(0.86 - aa, 0.86 + aa, r);
    vec3 col = vec3(0.006, 0.03, 0.032);
    float a = disc * 0.72;
    float ring = smoothstep(0.66 - aa, 0.66, r) * (1.0 - smoothstep(0.82, 0.82 + aa, r));
    if (vS.z > 0.5) {
        // ready: a four-pointed sparkle that turns its light up and down
        vec2 q = abs(vP) / (0.62 + 0.05 * sin(uTime * 3.0));
        float star = 1.0 - smoothstep(0.92, 1.06, pow(q.x, 0.55) + pow(q.y, 0.55));
        col = mix(col, vC, ring);
        col = mix(col, vC * 0.6 + 0.5, star);
        a = max(a, max(ring, star));
    } else {
        // the ring fills clockwise from the top as the plant grows
        float ang = atan(vP.x, vP.y) / 6.2831853;
        ang = ang < 0.0 ? ang + 1.0 : ang;
        col = mix(col, ang < vS.x ? vC : vC * 0.12, ring);
        // the drop: full while there is water in the soil, an outline that asks for some when there is none
        vec2 p = vP * 1.55 + vec2(0.0, 0.16);
        float body = length(p) - 0.42;
        float tipd = max(abs(p.x) * 0.86 + p.y * 0.5 - 0.42, -p.y);
        float d = min(body, tipd);
        float inside = 1.0 - smoothstep(-aa, aa, d);
        float line = inside * smoothstep(-0.17, -0.11, d);
        float dry = 1.0 - smoothstep(0.0, 0.08, vS.y);
        float lvl = 1.0 - smoothstep(-0.02, 0.02, p.y - mix(-0.42, 0.8, vS.y));
        vec3 wc = vec3(0.05, 0.42, 1.0);
        col = mix(col, wc * mix(1.0, 0.75 + 0.55 * sin(uTime * 3.4), dry), max(line, inside * lvl * step(0.01, vS.y)));
        a = max(a, max(ring, line));
    }
    gl_FragColor = vec4(col, a * vS.w);
}`;

/** One draw call for all the marks: a billboard for each bed. */
export class BedMarks {
    constructor(scene, n) {
        this.n = n;
        const plane = new THREE.PlaneGeometry(1, 1);
        const g = new THREE.InstancedBufferGeometry();
        g.index = plane.index;
        g.setAttribute('position', plane.attributes.position);
        this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        this.state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        this.col = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        g.setAttribute('iPos', this.pos);
        g.setAttribute('iState', this.state);
        g.setAttribute('iCol', this.col);
        g.instanceCount = n;
        this.mat = new THREE.ShaderMaterial({ vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } } });
        this.mesh = new THREE.Mesh(g, this.mat);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 5;
        scene.add(this.mesh);
    }

    tint(i, color) {
        this.col.setXYZ(i, color.r, color.g, color.b);
        this.col.needsUpdate = true;
    }

    set(i, x, y, z, grown, water, ready, solid) {
        this.pos.setXYZ(i, x, y, z);
        this.state.setXYZW(i, grown, water, ready ? 1 : 0, solid);
    }

    flush(t) {
        this.mat.uniforms.uTime.value = t;
        this.pos.needsUpdate = this.state.needsUpdate = true;
    }
}
