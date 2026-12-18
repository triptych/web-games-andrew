// The fixed things on the beach: the hut on its stilts (whose inside is the workshop), the boulders and tide
// pools of the rocky point, driftwood, and marram grass on the dunes.

import * as THREE from 'three';
import { BEACH, SPAWN } from '../config.js';
import { ground, ROCKS, poolExposed } from '../sim/shore.js';
import { makeRng } from '../rng.js';

const W = (x, y, h) => new THREE.Vector3(x, h, -y);

/** The hut, in sim coordinates. The floor is level; the dune falls away under the front. */
export const HUT = (() => {
    const { x, y } = BEACH.hut;
    const w = 5.0, d = 3.6;
    return { x, y, w, d, x0: x - w / 2, x1: x + w / 2, yb: y - d / 2, yf: y + d / 2, floor: 2.3, wall: 2.35, ridge: 1.2,
        door: { x0: x - 0.45, x1: x + 0.45 }, win: { x0: x + 0.72, x1: x + 2.3, sill: 0.95, top: 2.05 } };
})();

function plankTexture(base, line, n = 8, seed = 1) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = makeRng(seed);
    const w = 256 / n;
    for (let i = 0; i < n; i++) {
        const k = 0.9 + r() * 0.2;
        g.fillStyle = shade(base, k);
        g.fillRect(i * w, 0, w, 256);
        // grain
        g.strokeStyle = shade(base, k * 0.86);
        g.lineWidth = 1;
        for (let j = 0; j < 6; j++) {
            g.beginPath();
            const gx = i * w + 3 + r() * (w - 6);
            g.moveTo(gx, 0);
            for (let yy = 0; yy <= 256; yy += 32) g.lineTo(gx + Math.sin(yy * 0.03 + j) * 1.5, yy);
            g.stroke();
        }
        g.fillStyle = line;
        g.fillRect(i * w, 0, 2, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
}
function shade(hex, k) {
    const c = new THREE.Color(hex);
    c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
    return '#' + c.getHexString();
}

/** A box from sim corners: x0..x1 along the shore, y0..y1 out to sea, h0..h1 up. Texture repeat by size. */
function box(mat, x0, x1, y0, y1, h0, h1) {
    const g = new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0);
    // scale the UVs so planks keep their width on every box
    const uv = g.attributes.uv, nrm = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
        const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i));
        const sx = ax > 0.5 ? y1 - y0 : x1 - x0;
        const sy = ay > 0.5 ? y1 - y0 : h1 - h0;
        uv.setXY(i, uv.getX(i) * sx * 0.5, uv.getY(i) * sy * 0.5);
    }
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2);
    return m;
}

export class Props {
    constructor(scene, view) {
        this.view = view;
        this.group = new THREE.Group();
        scene.add(this.group);
        this.buildHut();
        this.buildRocks();
        this.buildGrass();
        this.buildDriftwood();
    }

    buildHut() {
        const H = HUT, F = H.floor, g = this.group;
        const outer = new THREE.MeshStandardMaterial({ map: plankTexture('#9cc3cf', '#6f97a4', 8, 3), roughness: 0.85 });
        const inner = new THREE.MeshStandardMaterial({ map: plankTexture('#c9a77a', '#8f6f4a', 7, 4), roughness: 0.8 });
        const trim = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 });
        const roofM = new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.9 });
        const postM = new THREE.MeshStandardMaterial({ map: plankTexture('#8d7f6c', '#6b5f50', 3, 5), roughness: 0.95 });
        const t = 0.09;
        this.hutMats = { outer, inner, trim };
        // posts down into the dune
        for (const [px, py] of [[H.x0 + 0.15, H.yf - 0.15], [H.x1 - 0.15, H.yf - 0.15], [H.x0 + 0.15, H.yb + 0.15], [H.x1 - 0.15, H.yb + 0.15], [H.x, H.yf - 0.15], [H.x, H.yb + 0.15]]) {
            g.add(box(postM, px - 0.1, px + 0.1, py - 0.1, py + 0.1, ground(px, py) - 0.5, F));
        }
        // floor
        const floorM = new THREE.MeshStandardMaterial({ map: plankTexture('#a88a64', '#6e5638', 10, 6), roughness: 0.85 });
        g.add(box(floorM, H.x0, H.x1, H.yb, H.yf, F - 0.12, F));
        // walls: two layers, painted boards outside and bare wood inside
        const wallSeg = (x0, x1, y0, y1, h0, h1) => {
            const dx = x1 - x0 > y1 - y0;
            g.add(box(outer, x0, x1, y0, y1, F + h0, F + h1));
            // the inner skin sits just inside
            if (dx) { const yy = y0 < H.y ? [y1, y1 + 0.012] : [y0 - 0.012, y0]; g.add(box(inner, x0 + (x0 <= H.x0 ? t : 0), x1 - (x1 >= H.x1 ? t : 0), yy[0], yy[1], F + h0, F + h1)); }
            else { const xx = x0 < H.x ? [x1, x1 + 0.012] : [x0 - 0.012, x0]; g.add(box(inner, xx[0], xx[1], y0 + t, y1 - t, F + h0, F + h1)); }
        };
        const Wh = H.wall;
        // back and sides
        wallSeg(H.x0, H.x1, H.yb, H.yb + t, 0, Wh);
        wallSeg(H.x0, H.x0 + t, H.yb, H.yf, 0, Wh);
        wallSeg(H.x1 - t, H.x1, H.yb, H.yf, 0, Wh);
        // the front, round the door and the window
        const fy0 = H.yf - t, fy1 = H.yf, D = H.door, Wn = H.win;
        wallSeg(H.x0, D.x0, fy0, fy1, 0, Wh);
        wallSeg(D.x0, D.x1, fy0, fy1, 2.0, Wh);
        wallSeg(D.x1, Wn.x0, fy0, fy1, 0, Wh);
        wallSeg(Wn.x0, Wn.x1, fy0, fy1, 0, Wn.sill);
        wallSeg(Wn.x0, Wn.x1, fy0, fy1, Wn.top, Wh);
        wallSeg(Wn.x1, H.x1, fy0, fy1, 0, Wh);
        // gable ends
        for (const [y0, y1] of [[H.yb, H.yb + t], [H.yf - t, H.yf]]) {
            const shape = new THREE.Shape();
            shape.moveTo(-H.w / 2, 0); shape.lineTo(H.w / 2, 0); shape.lineTo(0, H.ridge); shape.closePath();
            const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
            const m = new THREE.Mesh(geo, outer);
            m.position.set(H.x, F + Wh, -y1);
            g.add(m);
        }
        // the roof: two slabs
        const half = Math.hypot(H.w / 2 + 0.3, H.ridge);
        const ang = Math.atan2(H.ridge, H.w / 2);
        for (const s of [-1, 1]) {
            const geo = new THREE.BoxGeometry(half, 0.08, H.d + 0.5);
            const m = new THREE.Mesh(geo, roofM);
            m.position.set(H.x + s * (half / 2) * Math.cos(ang) - s * 0.15, F + Wh + H.ridge / 2 + 0.04, -H.y);
            m.rotation.z = -s * ang;
            g.add(m);
            const ceil = new THREE.Mesh(new THREE.BoxGeometry(half, 0.02, H.d - 0.1), inner);
            ceil.position.copy(m.position); ceil.position.y -= 0.07; ceil.rotation.z = m.rotation.z;
            g.add(ceil);
        }
        // trim round the window and the door
        const Wn2 = H.win;
        g.add(box(trim, Wn2.x0 - 0.06, Wn2.x1 + 0.06, H.yf, H.yf + 0.03, F + Wn2.sill - 0.08, F + Wn2.sill));
        g.add(box(trim, Wn2.x0 - 0.06, Wn2.x1 + 0.06, H.yf, H.yf + 0.03, F + Wn2.top, F + Wn2.top + 0.07));
        g.add(box(trim, Wn2.x0 - 0.06, Wn2.x0, H.yf, H.yf + 0.03, F + Wn2.sill, F + Wn2.top));
        g.add(box(trim, Wn2.x1, Wn2.x1 + 0.06, H.yf, H.yf + 0.03, F + Wn2.sill, F + Wn2.top));
        // glazing bars
        const mid = (Wn2.x0 + Wn2.x1) / 2;
        g.add(box(trim, mid - 0.025, mid + 0.025, H.yf - 0.06, H.yf - 0.02, F + Wn2.sill, F + Wn2.top));
        g.add(box(trim, Wn2.x0, Wn2.x1, H.yf - 0.06, H.yf - 0.02, F + 1.45, F + 1.49));
        // the door, standing open against the wall, and a deck with steps down to the sand
        const doorM = new THREE.MeshStandardMaterial({ map: plankTexture('#d8705a', '#a5503e', 5, 7), roughness: 0.75 });
        const door = box(doorM, 0, 0.9, 0, 0.05, 0, 2.0);
        door.position.set(D.x0 - 0.03, F + 1.0, -(H.yf + 0.5));
        door.rotation.y = Math.PI / 2;
        g.add(door);
        const deckY1 = H.yf + 0.85;
        g.add(box(floorM, H.x0 + 0.2, H.x1 - 0.2, H.yf, deckY1, F - 0.1, F));
        for (const px of [H.x0 + 0.3, D.x0 - 0.1, D.x1 + 0.1, H.x1 - 0.3]) g.add(box(postM, px - 0.06, px + 0.06, deckY1 - 0.12, deckY1, ground(px, deckY1) - 0.3, F + 0.9));
        g.add(box(trim, H.x0 + 0.24, D.x0 - 0.04, deckY1 - 0.1, deckY1 - 0.04, F + 0.85, F + 0.92));
        g.add(box(trim, D.x1 + 0.04, H.x1 - 0.24, deckY1 - 0.1, deckY1 - 0.04, F + 0.85, F + 0.92));
        // steps from the deck to the beach at the door spot
        const foot = BEACH.door;
        const steps = 7;
        const h0 = ground(foot.x, foot.y), y0 = deckY1;
        for (let i = 0; i < steps; i++) {
            const k = (i + 1) / steps;
            const yy = y0 + (foot.y - y0) * k;
            const hh = F + (h0 - F) * k;
            g.add(box(floorM, D.x0 - 0.05, D.x1 + 0.05, yy - 0.16, yy + 0.16, hh - 0.06, hh));
            g.add(box(postM, D.x0 - 0.08, D.x0 - 0.02, yy - 0.04, yy + 0.04, ground(D.x0, yy) - 0.2, hh));
            g.add(box(postM, D.x1 + 0.02, D.x1 + 0.08, yy - 0.04, yy + 0.04, ground(D.x1, yy) - 0.2, hh));
        }
        // a lamp in the window, lit in the evening (the workshop turns it on)
        this.windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(Wn2.x1 - Wn2.x0, Wn2.top - Wn2.sill),
            new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, depthWrite: false }));
        this.windowGlow.position.set(mid, F + (Wn2.sill + Wn2.top) / 2, -(H.yf - 0.3));
        g.add(this.windowGlow);
    }

    buildRocks() {
        const r = makeRng(2024);
        const geoBase = new THREE.IcosahedronGeometry(1, 3);
        this.rocks = [];
        const rockM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false });
        for (const b of ROCKS.boulders) {
            const geo = geoBase.clone();
            const pos = geo.attributes.position;
            const cols = [];
            const s1 = r() * 10, s2 = r() * 10;
            for (let i = 0; i < pos.count; i++) {
                const v = new THREE.Vector3().fromBufferAttribute(pos, i);
                const n = 1 + 0.18 * Math.sin(v.x * 2.3 + s1) * Math.cos(v.z * 2.1 + s2) + 0.1 * Math.sin(v.y * 4 + v.x * 3 + s1);
                v.multiplyScalar(n);
                v.y = v.y > 0 ? v.y * (b.h / b.r) : v.y * 0.5;
                // flatten the top a little: worn by the sea
                if (v.y > b.h / b.r * 0.8) v.y = b.h / b.r * 0.8 + (v.y - b.h / b.r * 0.8) * 0.4;
                pos.setXYZ(i, v.x, v.y, v.z);
                const hgt = v.y;
                const c = new THREE.Color(0x77736c).lerp(new THREE.Color(0x9b968c), Math.max(0, Math.sin(v.x * 5 + v.z * 3) * 0.5 + 0.3));
                // dark and weedy at the foot, barnacled pale band above it
                if (hgt < 0.25) c.lerp(new THREE.Color(0x3b4426), 0.75 - hgt);
                else if (hgt < 0.55) c.lerp(new THREE.Color(0xc9c2b2), 0.35);
                cols.push(c.r, c.g, c.b);
            }
            geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
            geo.computeVertexNormals();
            const m = new THREE.Mesh(geo, rockM);
            m.scale.set(b.r, b.r, b.r * (0.8 + r() * 0.4));
            m.rotation.y = r() * 6.28;
            m.position.set(b.x, ground(b.x, b.y) - 0.15, -b.y);
            this.group.add(m);
            this.rocks.push(m);
        }
        // the tide pools: still clear water in a hollow ringed with stones
        const poolWater = new THREE.MeshStandardMaterial({ color: 0x4f8f8c, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1, depthWrite: false });
        const poolBed = new THREE.MeshStandardMaterial({ color: 0x6b6a52, roughness: 1 });
        const stoneM = new THREE.MeshStandardMaterial({ color: 0x6e6a62, roughness: 0.95 });
        this.pools = [];
        for (const p of ROCKS.pools) {
            const h = ground(p.x, p.y);
            const bed = new THREE.Mesh(new THREE.CircleGeometry(p.r, 28), poolBed);
            bed.rotation.x = -Math.PI / 2;
            bed.position.set(p.x, h + 0.008, -p.y);
            const water = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.97, 28), poolWater);
            water.rotation.x = -Math.PI / 2;
            water.position.set(p.x, h + 0.06, -p.y);
            water.renderOrder = 2;
            this.group.add(bed, water);
            const n = 9 + Math.floor(p.r * 5);
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + r() * 0.3;
                const s = 0.18 + r() * 0.22;
                const st = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), stoneM);
                st.scale.y = 0.6;
                st.position.set(p.x + Math.cos(a) * p.r, h + s * 0.2, -(p.y + Math.sin(a) * p.r));
                this.group.add(st);
            }
            this.pools.push({ p, water });
        }
    }

    buildGrass() {
        // tufts of marram: a few thin leaning blades
        const blade = new THREE.ConeGeometry(0.025, 0.7, 3, 1, true);
        blade.translate(0, 0.35, 0);
        const parts = [];
        for (let i = 0; i < 7; i++) {
            const b = blade.clone();
            b.rotateZ((i - 3) * 0.13);
            b.rotateY(i * 0.9);
            b.scale(1, 0.7 + (i % 3) * 0.2, 1);
            parts.push(b);
        }
        const tuft = mergeGeos(parts);
        const mat = new THREE.MeshStandardMaterial({ color: 0x9a9a5c, roughness: 0.9, side: THREE.DoubleSide });
        this.grassU = { uTime: { value: 0 } };
        mat.onBeforeCompile = (sh) => {
            sh.uniforms.uTime = this.grassU.uTime;
            sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
                float sway = sin(uTime * 1.7 + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.2) * 0.08 * position.y;
                transformed.x += sway; transformed.z += sway * 0.4;`);
        };
        const r = makeRng(55);
        const pts = [];
        for (let i = 0; i < 2400; i++) {
            const x = -4 + r() * 272, y = BEACH.duneToe - 1.2 - r() * r() * 30;
            if (Math.abs(x - HUT.x) < 3.4 && y > HUT.yb - 1.5) continue;     // not under the hut
            if (Math.abs(x - BEACH.door.x) < 1.2 && y > BEACH.duneToe - 4) continue;
            pts.push([x, y, 0.7 + r() * 0.8, r() * 6.28]);
        }
        const inst = new THREE.InstancedMesh(tuft, mat, pts.length);
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        pts.forEach(([x, y, s, a], i) => {
            e.set(0, a, 0); q.setFromEuler(e);
            m4.compose(new THREE.Vector3(x, ground(x, y) - 0.05, -y), q, new THREE.Vector3(s, s, s));
            inst.setMatrixAt(i, m4);
        });
        this.group.add(inst);
    }

    buildDriftwood() {
        // a few big old logs above the wrack line, for company
        const r = makeRng(91);
        const mat = new THREE.MeshStandardMaterial({ color: 0xb5aa98, roughness: 0.95 });
        for (let i = 0; i < 6; i++) {
            const x = 30 + i * 32 + r() * 18, y = -16.5 - r() * 2.2;
            const len = 2 + r() * 3;
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13 + r() * 0.1, 0.18 + r() * 0.12, len, 9), mat);
            log.rotation.z = Math.PI / 2;
            log.rotation.y = r() * 3;
            log.position.set(x, ground(x, y) + 0.1, -y);
            this.group.add(log);
        }
    }

    frame(G, dt, time) {
        this.grassU.uTime.value = time;
        for (const { p, water } of this.pools) water.visible = poolExposed(p, G.sea, 0);
        const evening = this.view.mode === 'workshop' ? 1 : G.clock > 0.9 ? (G.clock - 0.9) * 6 : 0;
        this.windowGlow.material.opacity = Math.min(0.55, evening * 0.55);
        this.windowGlow.visible = this.view.mode !== 'workshop';
    }
}

/** Merge geometries (positions and normals only, all non-indexed). */
export function mergeGeos(list) {
    const ps = [], ns = [];
    for (let g of list) {
        if (g.index) g = g.toNonIndexed();
        g.computeVertexNormals();
        ps.push(...g.attributes.position.array);
        ns.push(...g.attributes.normal.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
    return out;
}
