// The things lying on the beach, as small models, each with a glint that catches the eye now and then.
// Shapes are made in code from the find's kind and id; colours come from data/finds.js. Shown a little larger
// than life (×1.7) so a shell is something you can see from standing height.

import * as THREE from 'three';
import { FIND_BY_ID } from '../sim/data/finds.js';
import { ground, ROCKS } from '../sim/shore.js';
import { visible } from '../sim/game.js';
import { mergeGeos } from './props.js';

const SCALE = 1.7;
const geoCache = {}, matCache = {};

function shellFan(ribs = 14, w = 0.05, cup = 0.4) {
    const g = new THREE.SphereGeometry(w, 24, 8, Math.PI * 0.1, Math.PI * 0.8, 0, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const a = Math.atan2(z, x);
        const rib = 1 + 0.07 * Math.cos(a * ribs);
        p.setXYZ(i, x * rib, y * cup * rib, z * rib);
    }
    g.translate(0, 0, -w * 0.4);
    return g;
}
function spiral(len = 0.07, r = 0.024, turns = 4) {
    // a cone of stacked, shrinking tori: reads as a whorled shell
    const parts = [];
    for (let i = 0; i < turns; i++) {
        const k = 1 - i / turns;
        const t = new THREE.TorusGeometry(r * k, r * k * 0.55, 6, 14);
        t.rotateX(Math.PI / 2);
        t.translate(0, i * len / turns * 0.8, 0);
        parts.push(t);
    }
    const g = mergeGeos(parts);
    g.rotateZ(Math.PI / 2);
    return g;
}
function pebble(r, sx, sy, sz, seed = 1, detail = 1) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = 1 + 0.12 * Math.sin(x * 60 + seed) * Math.cos(z * 50 + seed * 2);
        p.setXYZ(i, x * sx * n, y * sy * n, z * sz * n);
    }
    g.computeVertexNormals();
    return g;
}
function heart(s) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -s);
    sh.bezierCurveTo(s * 1.3, -s * 0.2, s * 0.9, s * 0.9, 0, s * 0.45);
    sh.bezierCurveTo(-s * 0.9, s * 0.9, -s * 1.3, -s * 0.2, 0, -s);
    const g = new THREE.ExtrudeGeometry(sh, { depth: s * 0.35, bevelEnabled: true, bevelSize: s * 0.12, bevelThickness: s * 0.12, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    return g;
}

function makeGeo(id) {
    const f = FIND_BY_ID[id];
    switch (id) {
        case 'scallop': return shellFan(16, 0.05, 0.35);
        case 'cockle': return shellFan(20, 0.04, 0.6);
        case 'sanddollar': { const g = new THREE.CylinderGeometry(0.045, 0.045, 0.006, 24); return g; }
        case 'whelk': return spiral(0.08, 0.026, 5);
        case 'augur': return spiral(0.09, 0.012, 7);
        case 'moonsnail': { const g = new THREE.SphereGeometry(0.03, 16, 10); g.scale(1, 0.75, 1); return g; }
        case 'cowrie': { const g = new THREE.SphereGeometry(0.02, 14, 10); g.scale(1, 0.7, 1.5); return g; }
        case 'razor': { const g = new THREE.CapsuleGeometry(0.01, 0.12, 3, 8); g.rotateX(Math.PI / 2); g.scale(1.6, 0.6, 1); return g; }
        case 'mussel': { const g = new THREE.SphereGeometry(0.03, 14, 10); g.scale(0.7, 0.38, 1.5); return g; }
        case 'limpet': { const g = new THREE.ConeGeometry(0.028, 0.025, 16); g.translate(0, 0.012, 0); return g; }
        case 'hagstone': { const g = new THREE.TorusGeometry(0.03, 0.017, 10, 18); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.8); return g; }
        case 'heartstone': return heart(0.03);
        case 'driftwood': { const g = new THREE.CylinderGeometry(0.022, 0.03, 0.42, 8, 4); g.rotateZ(Math.PI / 2); bend(g, 0.05); return g; }
        case 'driftknot': return pebble(0.06, 1.2, 0.55, 0.8, 7, 1);
        case 'rope': { const g = new THREE.TorusKnotGeometry(0.035, 0.009, 48, 6, 2, 3); g.rotateX(Math.PI / 2); g.scale(1, 0.5, 1); return g; }
        case 'cork': { const g = new THREE.CylinderGeometry(0.03, 0.035, 0.05, 14); g.rotateZ(Math.PI / 2); return g; }
        case 'feather': { const g = new THREE.CapsuleGeometry(0.012, 0.11, 2, 6); g.rotateX(Math.PI / 2); g.scale(1.5, 0.15, 1); return g; }
        case 'seabean': { const g = new THREE.SphereGeometry(0.03, 14, 8); g.scale(1, 0.4, 1); return g; }
        case 'glassfloat': { const g = new THREE.SphereGeometry(0.11, 20, 14); g.translate(0, 0.09, 0); return g; }
        case 'marble': { const g = new THREE.SphereGeometry(0.014, 14, 10); return g; }
        case 'shard': return pebble(0.035, 1, 0.15, 0.8, 3, 0);
        case 'button': { const g = new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16); return g; }
        case 'coin': { const g = new THREE.CylinderGeometry(0.016, 0.016, 0.003, 20); return g; }
        case 'pipe': {
            const stem = new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6); stem.rotateZ(Math.PI / 2);
            const bowl = new THREE.CylinderGeometry(0.009, 0.007, 0.02, 10); bowl.translate(0.045, 0.008, 0);
            return mergeGeos([stem, bowl]);
        }
        case 'key': {
            const bow = new THREE.TorusGeometry(0.011, 0.003, 6, 14); bow.rotateX(Math.PI / 2); bow.translate(-0.03, 0, 0);
            const shaft = new THREE.CylinderGeometry(0.0028, 0.0028, 0.05, 6); shaft.rotateZ(Math.PI / 2);
            const bit = new THREE.BoxGeometry(0.008, 0.003, 0.012); bit.translate(0.022, 0, 0.007);
            return mergeGeos([bow, shaft, bit]);
        }
        case 'watch': {
            const c = new THREE.CylinderGeometry(0.02, 0.02, 0.008, 20);
            const r = new THREE.TorusGeometry(0.005, 0.0015, 5, 10); r.translate(0, 0, -0.024);
            return mergeGeos([c, r]);
        }
        case 'locket': return heart(0.016);
        case 'bottle': {
            const body = new THREE.CylinderGeometry(0.035, 0.035, 0.13, 16); body.rotateZ(Math.PI / 2);
            const neck = new THREE.CylinderGeometry(0.012, 0.02, 0.05, 12); neck.rotateZ(-Math.PI / 2); neck.translate(0.09, 0, 0);
            const g = mergeGeos([body, neck]); g.translate(0, 0.03, 0); return g;
        }
        default:
            if (f.kind === 'glass') return pebble(0.028, 1.1, 0.35, 0.85, id.length, 0);
            if (f.kind === 'stone') return pebble(0.035, 1, 0.55, 0.8, id.length, 1);
            return pebble(0.03, 1, 0.5, 1, 1, 1);
    }
}
function bend(g, k) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + k * Math.cos(p.getX(i) * 6));
    g.computeVertexNormals();
}

function makeMat(id) {
    const f = FIND_BY_ID[id];
    const c = new THREE.Color(f.color);
    if (f.kind === 'glass' || id === 'marble' || id === 'glassfloat' || id === 'bottle') {
        return new THREE.MeshStandardMaterial({ color: c, roughness: id === 'marble' ? 0.05 : 0.35, metalness: 0, transparent: true, opacity: 0.82, emissive: c.clone().multiplyScalar(0.18) });
    }
    if (['coin', 'watch', 'locket', 'button', 'key'].includes(id)) return new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.8 });
    if (id === 'mussel') return new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 });
    if (f.kind === 'stone' && id !== 'slate') return new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
}

export function findMesh(id) {
    const g = geoCache[id] || (geoCache[id] = makeGeo(id));
    const m = matCache[id] || (matCache[id] = makeMat(id));
    return new THREE.Mesh(g, m);
}

export class Finds {
    constructor(scene, view) {
        this.view = view;
        this.group = new THREE.Group();
        scene.add(this.group);
        this.map = new Map();       // u -> { obj, mesh, glint, born, item }
        this.flying = [];
        this.glintMat = new THREE.SpriteMaterial({ map: view.blob, color: 0xfff6dc, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    }

    reset() {
        for (const v of this.map.values()) this.group.remove(v.obj);
        this.map.clear();
    }

    make(it) {
        const f = FIND_BY_ID[it.id];
        const obj = new THREE.Group();
        const mesh = findMesh(it.id);
        mesh.scale.setScalar(SCALE);
        mesh.rotation.y = it.r;
        // half sunk in the sand; buried things only just show
        const box = new THREE.Box3().setFromObject(mesh);
        const ht = box.max.y - box.min.y;
        mesh.position.y = -box.min.y - ht * (it.buried ? 0.72 : 0.3);
        obj.add(mesh);
        const glint = new THREE.Sprite(this.glintMat);
        glint.position.y = 0.04;
        glint.scale.setScalar(0.001);
        obj.add(glint);
        const shiny = f.kind === 'glass' || f.kind === 'treasure' ? 1 : f.kind === 'shell' ? 0.6 : 0.35;
        obj.position.set(it.x, ground(it.x, it.y), -it.y);
        this.group.add(obj);
        const rec = { obj, mesh, glint, shiny, born: it.fresh ? this.view.t : -99, item: it, seed: (it.u * 2.618) % 1 };
        this.map.set(it.u, rec);
        return rec;
    }

    washup(e) { /* the next frame makes it, with born set */ }

    picked(e) {
        const rec = this.map.get(e.u);
        if (!rec) return;
        this.map.delete(e.u);
        this.flying.push({ rec, t: 0 });
    }

    frame(G, dt, time) {
        const live = new Set();
        for (const it of G.items) {
            live.add(it.u);
            const rec = this.map.get(it.u) || this.make(it);
            const vis = visible(G, it);
            rec.obj.visible = vis;
            if (!vis) continue;
            // washed in: it slides a little seaward with the backwash, then settles
            const age = time - rec.born;
            if (age < 1.4) rec.obj.position.z = -(it.y - (1.4 - age) * 0.6);
            else rec.obj.position.z = -it.y;
            // a glint every few seconds, more often for glass and treasure
            const tw = (time * (0.35 + rec.shiny * 0.25) + rec.seed * 7) % 1;
            const g = tw < 0.08 ? Math.sin((tw / 0.08) * Math.PI) : 0;
            const sunUp = Math.max(0.3, this.view.U.uSunDir.value.y);
            rec.glint.scale.setScalar(0.001 + g * (0.25 + rec.shiny * 0.25) * sunUp);
        }
        for (const [u, rec] of this.map) if (!live.has(u)) { this.group.remove(rec.obj); this.map.delete(u); }
        // picked things rise toward your hand and vanish
        const p = G.player;
        for (let i = this.flying.length - 1; i >= 0; i--) {
            const f = this.flying[i];
            f.t += dt;
            const k = Math.min(1, f.t / 0.6);
            const o = f.rec.obj;
            o.position.x += (p.x - o.position.x) * k * 0.2;
            o.position.z += (-p.y - o.position.z) * k * 0.2;
            o.position.y += dt * 1.2;
            o.scale.setScalar(Math.max(0.01, 1 - k));
            if (k >= 1) { this.group.remove(o); this.flying.splice(i, 1); }
        }
    }
}
