// Shapes and paint. Everything in the ship is built from coloured primitives merged into one mesh a room, and lit by one
// shader that knows the room it is in: a lamp strip on the ceiling, soft dark in the corners, wet, frost, fire and alarm.

import * as THREE from 'three';
export { THREE };

export const W = 4.4, H = 3.2, D = 3.2, T = 0.17;      // room width, deck height, depth, half a wall
export const U = { time: { value: 0 }, calm: { value: 0 } };

const VS = `
attribute vec3 color; attribute float glow;
varying vec3 vC, vP, vN; varying float vG;
void main(){ vC = color; vG = glow; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `
varying vec3 vC, vP, vN; varying float vG;
uniform vec3 uMin, uMax, uLamp, uTint; uniform float uTime, uCalm, uWet, uFrost, uFire, uAlarm, uDim, uPick, uAct, uGhost, uHit;
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){
    vec3 N = normalize(vN), base = vC;
    vec3 mid = (uMin + uMax) * 0.5, half3 = (uMax - uMin) * 0.5;
    float len = max(half3.x - 0.9, 0.2);
    vec3 lp = vec3(clamp(vP.x, mid.x - len, mid.x + len), uMax.y - 0.12, mid.z + 0.2);
    vec3 L = lp - vP; float d2 = dot(L, L); L = normalize(L);
    float dif = dot(N, L) * 0.55 + 0.45; dif *= dif;
    // corners gather dark; a surface does not shade itself
    vec3 a = min(vP - uMin, uMax - vP); vec3 w = 1.0 - abs(N);
    float ao = 1.0;
    ao *= mix(1.0, mix(0.42, 1.0, smoothstep(0.0, 0.8, a.x)), w.x);
    ao *= mix(1.0, mix(0.36, 1.0, smoothstep(0.0, 0.9, a.y)), w.y);
    ao *= mix(1.0, mix(0.40, 1.0, smoothstep(0.0, 1.0, vP.z - uMin.z)), w.z);
    ao = mix(ao, 0.9, uAct);
    // painted metal: panels, seams and grime
    float wall = (1.0 - uAct) * step(0.9, N.z) * step(vP.z, uMin.z + 0.12);
    float grime = 0.72 + 0.42 * vn(vP.xy * 1.7 + vP.z) * (0.6 + 0.4 * vn(vP.xy * 7.0));
    base *= mix(1.0, grime, 1.0 - uAct * 0.7);
    vec2 pn = vec2(fract(vP.x / 1.1), fract((vP.y - uMin.y) / 0.95));
    base *= 1.0 - wall * 0.45 * max(step(pn.x, 0.03), step(pn.y, 0.035));
    base *= 1.0 - wall * 0.35 * smoothstep(0.7, 0.0, vP.y - uMin.y) ;
    float k = uDim;
    vec3 lit = uLamp * dif * 2.7 / (1.0 + 0.34 * d2) * k;
    vec3 V = normalize(vec3(0.0, 0.12, 1.0)), Hh = normalize(L + V);
    float sp = pow(clamp(dot(N, Hh), 0.0, 1.0), mix(22.0, 60.0, uWet)) * (0.18 + uWet * 1.1);
    vec3 amb = vec3(0.030, 0.040, 0.056) * (1.0 + 1.6 * clamp(N.z, 0.0, 1.0)) + uLamp * 0.035;
    vec3 col = base * (lit + amb) * ao;
    // a cold edge light from outside, so figures stand off the wall
    float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.5);
    col += (vec3(0.30, 0.44, 0.62) * (0.25 + 0.9 * uAct) + uLamp * 0.35 * uAct) * rim * (0.10 + 0.34 * uAct) * (0.5 + 0.5 * k);
    col += uLamp * sp * ao * 0.7 * k;
    // wet
    float fl = step(0.7, N.y) * (1.0 - uAct);
    float rp = vn(vP.xz * 5.0 + vec2(uTime * 0.8, -uTime * 0.5));
    col = mix(col, col * 0.62 + uLamp * fl * (0.10 + 0.55 * smoothstep(0.55, 0.9, rp)) * k, uWet);
    // frost creeps in from the edges
    float fr = uFrost * smoothstep(0.25, 0.75, vn(vP.xy * 3.0 + 7.0) * 0.7 + 0.55 * smoothstep(1.4, 0.0, min(a.x, a.y)) + uAct * 0.3);
    col = mix(col, vec3(0.55, 0.78, 0.95) * (0.22 + dot(lit, vec3(0.3)) * 0.5), fr * 0.85);
    // fire from the floor
    float fk = 0.75 + 0.25 * vn(vec2(uTime * 6.0, vP.x * 0.7)) * (1.0 - uCalm) ;
    col += base * vec3(2.6, 0.85, 0.16) * uFire * fk * ao * (0.35 + 1.4 * exp(-(vP.y - uMin.y) * 0.9));
    // alarm: red from the walls
    float pu = mix(0.55 + 0.45 * sin(uTime * 3.4), 0.7, uCalm);
    col = mix(col, col * vec3(1.25, 0.55, 0.5) + base * vec3(0.85, 0.06, 0.04) * pu * ao * 0.42, uAlarm);
    col += base * uTint;
    col += vC * vG * mix(0.55 + 0.45 * k, 1.0, uAct);
    col += vec3(0.10, 0.24, 0.20) * uPick * (0.25 + 0.75 * ao) * (0.4 + base);
    col = mix(col, vec3(1.0, 0.86, 0.74), uHit * 0.5);
    if (uGhost > 0.0) { col = mix(col, vec3(0.10, 0.30, 0.42) + rim * vec3(0.4, 0.9, 1.2), 0.75); }
    gl_FragColor = vec4(max(col, vec3(0.0)), uGhost > 0.0 ? 0.35 + rim * 0.6 : 1.0);
}`;

/** A material of its own for a room, or for something that walks about (act = 1). */
export function paint(act = 0, ghost = 0) {
    const u = { uMin: { value: new THREE.Vector3(-1, -1, -1) }, uMax: { value: new THREE.Vector3(1, 1, 1) }, uLamp: { value: new THREE.Color(1, 1, 1) }, uTint: { value: new THREE.Color(0, 0, 0) }, uTime: U.time, uCalm: U.calm };
    for (const k of ['uWet', 'uFrost', 'uFire', 'uAlarm', 'uPick', 'uHit']) u[k] = { value: 0 };
    u.uDim = { value: 1 }; u.uAct = { value: act }; u.uGhost = { value: ghost };
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: ghost > 0, depthWrite: !ghost });
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), C = new THREE.Color();
const cache = {};
const geo = (k, f) => (cache[k] ||= f().toNonIndexed());

/** Collects primitives into one geometry with colour and glow. */
export class Build {
    constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
    add(g, x, y, z, sx, sy, sz, color, glow = 0, rx = 0, ry = 0, rz = 0) {
        M.compose(V1.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), V2.set(sx, sy, sz));
        const h = g.clone().applyMatrix4(M), P = h.attributes.position.array, N = h.attributes.normal.array;
        C.set(color);
        for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(C.r, C.g, C.b); this.g.push(glow); }
        h.dispose(); return this;
    }
    box(x, y, z, sx, sy, sz, color, glow, rx, ry, rz) { return this.add(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, sx, sy, sz, color, glow, rx, ry, rz); }
    /** A cylinder standing up. */
    cyl(x, y, z, r, h, color, glow, rx, ry, rz) { return this.add(geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 14)), x, y, z, r, h, r, color, glow, rx, ry, rz); }
    cone(x, y, z, r, h, color, glow, rx, ry, rz) { return this.add(geo('cone', () => new THREE.ConeGeometry(1, 1, 12)), x, y, z, r, h, r, color, glow, rx, ry, rz); }
    ball(x, y, z, r, color, glow, sy = 1, sz = 1, rz = 0) { return this.add(geo('ball', () => new THREE.SphereGeometry(1, 16, 11)), x, y, z, r, r * sy, r * sz, color, glow, 0, 0, rz); }
    ring(x, y, z, r, t, color, glow, rx, ry, rz) { return this.add(geo('ring' + (t / r).toFixed(2), () => new THREE.TorusGeometry(1, t / r, 7, 26)), x, y, z, r, r, r, color, glow, rx, ry, rz); }
    done() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
        return g;
    }
    mesh(mat) { return new THREE.Mesh(this.done(), mat); }
}
