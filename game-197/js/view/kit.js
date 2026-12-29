// Shared materials, geometry and small helpers for the machine's models.
import * as THREE from 'three';
import { W, H } from '../sim/board.js';
export { THREE };
/** Board units → world: x right, y up the table, z towards the player. */
export const X = (bx) => bx - W / 2, Y = (by) => H / 2 - by;

/** Six token colours, in order: red yellow green blue purple white. */
export const HUES = [0xff2340, 0xffc400, 0x1fc24a, 0x1f8cff, 0x9a3cff, 0xf2ecff];
export const CSS = ['#ff4a62', '#ffd23a', '#3fe06a', '#4aa8ff', '#b56bff', '#fbf6ff'];

const cache = new Map();
/** A moulded-plastic material, one per colour and finish. */
export function plastic(color, { rough = 0.32, metal = 0, glow = 0, env = 0.9 } = {}) {
    const k = [color, rough, metal, glow, env].join(); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : 0, emissiveIntensity: glow, envMapIntensity: env })); return cache.get(k);
}
export const chrome = () => plastic(0xe8eef6, { rough: 0.12, metal: 1, env: 1.5 }), gold = () => plastic(0xffc24a, { rough: 0.22, metal: 1, env: 1.4 }), rubber = (c = 0x20222c) => plastic(c, { rough: 0.8, env: 0.4 });
/** Its own material, for things whose glow changes. */
export const lampMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.1, envMapIntensity: 0.8 });

const geo = new Map(), G = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
export const sphereG = () => G('s', () => new THREE.SphereGeometry(1, 24, 16)), cylG = (n = 24) => G('c' + n, () => new THREE.CylinderGeometry(1, 1, 1, n)), coneG = () => G('k', () => new THREE.ConeGeometry(1, 1, 24)), planeG = () => G('p', () => new THREE.PlaneGeometry(1, 1)), torusG = (t) => G('t' + t, () => new THREE.TorusGeometry(1, t, 10, 36)), capG = () => G('cap', () => new THREE.CapsuleGeometry(1, 1, 6, 14));

/** Add a mesh: put(parent, geometry, material, [x, y, z], scale, rotation). */
export function put(p, g, m, at = [0, 0, 0], s = 1, rot = null) {
    const o = new THREE.Mesh(g, m); o.position.set(...at); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); if (rot) o.rotation.set(...rot); p.add(o); return o;
}
export const ball = (p, c, at, s, o) => put(p, sphereG(), typeof c === 'number' ? plastic(c, o) : c, at, s);
/** A cylinder standing up the z axis, like a post in the playfield. */
export const post = (p, c, at, r, h, n) => put(p, cylG(n), typeof c === 'number' ? plastic(c) : c, at, [r, h, r], [Math.PI / 2, 0, 0]);
export function group(p, at = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...at); p.add(g); return g; }

/** An extruded shape with a soft bevel, face up the z axis. */
export function slab(shape, depth, bevel = 0.05, seg = 3, curve = 10) { return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }); }
/** A rounded polygon, or a blobby star when inner < 1. */
export function poly(n, r, round = 0.3, turn = 0, inner = 1) {
    const P = [], m = inner < 1 ? n * 2 : n; for (let i = 0; i < m; i++) { const a = turn + (i / m) * Math.PI * 2, q = i % 2 && inner < 1 ? r * inner : r; P.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
    const s = new THREE.Shape(); P.forEach((p, i) => { const a = P[(i + m - 1) % m], b = P[(i + 1) % m], u = p.clone().lerp(a, round), v = p.clone().lerp(b, round); if (!i) s.moveTo(u.x, u.y); else s.lineTo(u.x, u.y); s.quadraticCurveTo(p.x, p.y, v.x, v.y); }); s.closePath(); return s;
}
export function box(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }

/** Paint a texture on a canvas. */
export function paint(w, h, f, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let glowT; export const glowTex = () => (glowT ??= paint(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));

const loader = new THREE.TextureLoader();
/** Load a picture; the promise never rejects, and a missing one leaves a plain colour. */
export const load = (url) => new Promise((ok) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));

export const ease = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k * k, io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
export const lerp = (a, b, k) => a + (b - a) * k, clamp01 = (x) => Math.max(0, Math.min(1, x));
