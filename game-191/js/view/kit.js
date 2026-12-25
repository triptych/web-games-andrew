// Shared tools for the view: a geometry builder (primitives with a colour and a glow painted into the vertices, merged
// into one mesh), and the material patch that lights everything from the deck's baked light map and hides rooms nobody
// has seen yet. World units are deck tiles: sim (x, y) is world (x, 0, y).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const U = { uLM: { value: null }, uLMs: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uMech: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector4(0, 0, 0, 9) }, uCut2: { value: new THREE.Vector4(0, 0, 0, 9) } };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Matrix3(), V = new THREE.Vector3(), C = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const cache = new Map();
const cached = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };

/** Collects primitives; geometry() returns one BufferGeometry with color, aGlow and aSwing (leg phase, how far it swings, front weight). */
export class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.s = []; this.i = []; this.off = [0, 0, 0]; this.rotY = 0; }
    at(x = 0, y = 0, z = 0, ry = 0) { this.off = [x, y, z]; this.rotY = ry; return this; }
    add(geo, o = {}) {
        const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, c = 0x888888, g = 0, q = null, swing = null, front = 0, c2 = null } = o;
        if (q) Q.copy(q); else Q.setFromEuler(E.set(rx, ry, rz));
        M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz));
        if (this.rotY || this.off.some(Boolean)) M.premultiply(new THREE.Matrix4().makeRotationY(this.rotY).setPosition(...this.off));
        N.getNormalMatrix(M);
        const base = this.p.length / 3, pos = geo.attributes.position, nor = geo.attributes.normal, col = C.set(c), r = col.r, gg = col.g, b = col.b;
        const two = c2 !== null ? new THREE.Color(c2) : null; geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, yh = geo.boundingBox.max.y - y0 || 1;
        for (let i = 0; i < pos.count; i++) {
            const ly = (pos.getY(i) - y0) / yh;
            V.fromBufferAttribute(pos, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
            V.fromBufferAttribute(nor, i).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z);
            if (two) this.c.push(r + (two.r - r) * ly, gg + (two.g - gg) * ly, b + (two.b - b) * ly); else this.c.push(r, gg, b);
            this.g.push(g);
            if (swing) this.s.push(swing[0], swing[1] + (swing[2] - swing[1]) * ly, front); else this.s.push(0, 0, front);
        }
        const flip = sx * sy * sz < 0;
        if (geo.index) for (let i = 0; i < geo.index.count; i += 3) { const a = geo.index.getX(i), b2 = geo.index.getX(i + 1), d = geo.index.getX(i + 2); this.i.push(base + a, base + (flip ? d : b2), base + (flip ? b2 : d)); }
        else for (let i = 0; i < pos.count; i += 3) this.i.push(base + i, base + i + (flip ? 2 : 1), base + i + (flip ? 1 : 2));
        return this;
    }
    box(w, h, d, o = {}) { const b = o.b ?? Math.min(w, h, d) * 0.16; return this.add(b < 0.004 ? cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)) : cached(`r${w},${h},${d},${b}`, () => new RoundedBoxGeometry(w, h, d, o.seg || 1, b)), o); }
    ball(r, o = {}) { return this.add(cached(`s${o.seg || 12}`, () => new THREE.SphereGeometry(1, o.seg || 12, Math.ceil((o.seg || 12) * 0.7))), { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }
    cyl(r1, r2, h, o = {}) { return this.add(cached(`c${r1},${r2},${h},${o.seg || 12}`, () => new THREE.CylinderGeometry(r1, r2, h, o.seg || 12)), o); }
    torus(r, t, o = {}) { return this.add(cached(`t${r},${t},${o.seg || 16},${o.arc || 0}`, () => new THREE.TorusGeometry(r, t, 6, o.seg || 16, o.arc || Math.PI * 2)), o); }
    /** A tapered limb from a to b. */
    limb(a, b, r1, r2, o = {}) {
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
        return this.cyl(r2, r1, 1, { seg: 7, ...o, sy: l, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()) });
    }
    get empty() { return !this.p.length; }
    geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.g, 1)); g.setAttribute('aSwing', new THREE.Float32BufferAttribute(this.s, 3));
        g.setIndex(this.i); g.computeBoundingSphere(); return g;
    }
}

const NOISE = `
float bhHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bhNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bhHash(i), bhHash(i + vec3(1,0,0)), f.x), mix(bhHash(i + vec3(0,1,0)), bhHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(bhHash(i + vec3(0,0,1)), bhHash(i + vec3(1,0,1)), f.x), mix(bhHash(i + vec3(0,1,1)), bhHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/**
 * Light from the baked map, rooms fading in, and options: glow (vertex aGlow), wear (scuffs), rim (a coloured edge light),
 * vert (extra vertex code run on `transformed`), frag (extra code run on `outgoingLight`), pre (declarations for both).
 */
export function patch(mat, { glow = false, wear = 0, rim = 0, vpre = '', vert = '', fpre = '', frag = '', always = false, cut = false, uniforms = {} } = {}) {
    mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U, uniforms);
        s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vO; ${glow ? 'attribute float aGlow; varying float vGlow;' : ''}\nuniform float uTime;\n${vpre}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position; ${glow ? 'vGlow = aGlow;' : ''}\n${vert}`)
            .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 bhW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n bhW = instanceMatrix * bhW;\n#endif\n vW = (modelMatrix * bhW).xyz;`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vO; ${glow ? 'varying float vGlow;' : ''}\nuniform sampler2D uLM; uniform vec2 uLMs; uniform float uTime; uniform vec3 uMech; uniform vec4 uCut, uCut2;\n${wear ? NOISE : ''}\n${fpre}`)
            .replace('#include <color_fragment>', `#include <color_fragment>\n${cut ? CUT : ''}\n${wear ? `float bhN = bhNoise(vO * 5.0) * 0.6 + bhNoise(vO * 17.0) * 0.4; diffuseColor.rgb *= 1.0 - ${wear.toFixed(2)} * smoothstep(0.3, 0.95, bhN); diffuseColor.rgb += ${(wear * 0.35).toFixed(3)} * diffuseColor.rgb * 2.0 * smoothstep(0.8, 0.86, bhNoise(vO * vec3(26.0, 9.0, 13.0)));` : ''}`)
            .replace('#include <opaque_fragment>', `
                vec4 bhL = ${always ? 'vec4(0.45, 0.45, 0.5, 1.0)' : 'texture2D(uLM, vW.xz * uLMs)'};
                float bhShade = clamp(0.6 + normal.y * 0.0 + 0.4, 0.0, 1.0);
                outgoingLight += diffuseColor.rgb * bhL.rgb * bhShade;
                ${glow ? 'outgoingLight += vColor.rgb * vGlow;' : ''}
                ${rim ? `outgoingLight += (bhL.rgb * 0.5 + 0.12) * ${rim.toFixed(2)} * pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.5);` : ''}
                ${frag}
                outgoingLight *= smoothstep(0.02, 0.95, bhL.a);
                #include <opaque_fragment>`);
    };
    return mat;
}
/** The wall between the camera and the room Dolly is in is cut down to a low sill. x0, x1, the wall's north face, the height. */
const CUT = [1, 2].map((i) => { const u = i === 1 ? 'uCut' : 'uCut2'; return `if (vW.y > ${u}.w && vW.x > ${u}.x && vW.x < ${u}.y && vW.z > ${u}.z - 0.12 && vW.z < ${u}.z + 1.12) discard;`; }).join(' ');
/** What stands behind something: a flat shape in its own colour, drawn only where it is hidden. */
export function xray({ vpre = '', vert = '', color = 0xffa050, inst = false } = {}) {
    const m = new THREE.ShaderMaterial({ depthWrite: false, depthFunc: THREE.GreaterDepth, uniforms: { uLM: U.uLM, uLMs: U.uLMs, uTime: U.uTime, uCol: { value: new THREE.Color(color) } },
        vertexShader: `${vpre} varying vec3 vP; varying float vS; void main(){ vec3 transformed = position; vS = 1.0; ${vert} ${inst ? 'vS = iA.w; vec4 w = modelMatrix * instanceMatrix * vec4(transformed, 1.0);' : 'vec4 w = modelMatrix * vec4(transformed, 1.0);'} vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: 'uniform sampler2D uLM; uniform vec2 uLMs; uniform vec3 uCol; varying vec3 vP; varying float vS; void main(){ if (vP.y < 0.12 || vS < 0.5 || texture2D(uLM, vP.xz * uLMs).a < 0.6) discard; if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; gl_FragColor = vec4(uCol, 1.0); }' });
    return m;
}
/** The painted material almost everything built with a Kit uses. */
export const paint = (o = {}, p = {}) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35, ...o }), { glow: true, wear: 0.35, ...p });

export const texLoader = new THREE.TextureLoader();
export function tex(name, { srgb = true, repeat = true, aniso = 4 } = {}) {
    const t = texLoader.load(new URL(`../../art/${name}.webp`, import.meta.url).href);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
export const canvasTex = (w, h, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t; };
export { THREE, NOISE };
