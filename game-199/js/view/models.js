// Geometry: a bevelled block that shows one cell of the painted atlas, planks, the bowling pin and the aiming dot.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function blockGeo(cell, B) {
    const g = new RoundedBoxGeometry(B.w, B.h, B.d, 2, 0.07), uv = g.attributes.uv, c = cell % 4, r = Math.floor(cell / 4);
    const clamp = (v) => Math.min(0.985, Math.max(0.015, v));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + clamp(uv.getX(i))) / 4, 1 - (r + 1 - clamp(uv.getY(i))) / 3);
    return g;
}

export function plankGeo(w, B) {
    const g = new RoundedBoxGeometry(w, B.h * 0.999, B.d, 2, 0.06), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getY(i) + p.getZ(i)) / 1.6, p.getX(i) / 3);      // the grain runs along the plank
    return g;
}

export function pinGeo() {
    const prof = [[0.001, 0], [0.12, 0], [0.15, 0.06], [0.2, 0.2], [0.21, 0.34], [0.18, 0.5], [0.12, 0.62], [0.09, 0.7], [0.09, 0.75], [0.12, 0.84], [0.115, 0.91], [0.07, 0.965], [0.001, 0.98]];
    const curve = new THREE.CatmullRomCurve3(prof.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const pts = curve.getPoints(36).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y - 0.49));
    const g = new THREE.LatheGeometry(pts, 20), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) + 0.49, red = (y > 0.63 && y < 0.68) || (y > 0.72 && y < 0.77); col.set(red ? [0.8, 0.03, 0.05] : [0.95, 0.93, 0.88], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}

export function flatGeo(r) { const g = new THREE.CircleGeometry(r, 14); g.rotateX(-Math.PI / 2); return g; }
